import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = file => readFile(new URL(file, root), 'utf8');

async function sourceFiles(dirs) {
  const found = [];
  for (const dir of dirs) {
    const names = await readdir(new URL(`${dir}/`, root), { recursive: true });
    for (const name of names) if (/\.(?:[cm]?[jt]sx?|html)$/.test(name)) found.push(`${dir}/${name}`);
  }
  return found;
}

const PRODUCT = ['src', 'website', 'entrypoints'];

export function choiceViolations(source, file = 'fixture') {
  const hits = [];
  const say = why => `${file}: ${why} Use DropdownMenu from @app/components/ui/dropdown-menu. tests/source-contracts.test.mjs`;
  if (/<select(?=[\s/>])/.test(source)) hits.push(say('native <select> is not a choice menu.'));
  if (/<Select(?=[\s/>])/.test(source)) hits.push(say('Select is not a choice menu.'));
  if (/from\s+['"][^'"]*(?:\/ui\/select|@base-ui\/react\/select)['"]/.test(source)) hits.push(say('do not import a Select module.'));
  if (/createElement\(\s*['"]select['"]/.test(source)) hits.push(say('createElement("select") is not a choice menu.'));
  return hits;
}

function matchDelim(source, openIndex, open, close) {
  let depth = 0;
  let quote = '';
  let escape = false;
  let line = false;
  let block = false;
  for (let i = openIndex; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];
    if (line) { if (ch === '\n') line = false; continue; }
    if (block) { if (ch === '*' && next === '/') { block = false; i++; } continue; }
    if (quote) {
      if (escape) { escape = false; continue; }
      if (ch === '\\') { escape = true; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '/' && next === '/') { line = true; i++; continue; }
    if (ch === '/' && next === '*') { block = true; i++; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

export function camelCaseJsxFunctions(source) {
  const bad = [];
  const re = /\bfunction\s+([A-Za-z_$][\w$]*)\s*(?:<[^;{}()]*>)?\s*\(/g;
  for (let match = re.exec(source); match; match = re.exec(source)) {
    const name = match[1];
    const parenAt = match.index + match[0].length - 1;
    const parenEnd = matchDelim(source, parenAt, '(', ')');
    if (parenEnd < 0) continue;
    let bodyAt = parenEnd + 1;
    while (source[bodyAt] && /\s/.test(source[bodyAt])) bodyAt++;
    if (source[bodyAt] !== '{') continue;
    const end = matchDelim(source, bodyAt, '{', '}');
    if (end < 0) continue;
    const body = source.slice(bodyAt, end + 1);
    if (/return\s*\(?\s*</.test(body) && !/^[A-Z]/.test(name)) bad.push(name);
  }
  return bad;
}

export function rootAliasImports(source) {
  return [...source.matchAll(/(?:from|import)\s*\(?\s*['"]@\/[^'"]*['"]/g)].map(match => match[0]);
}

export function displayedDateCalls(source) {
  return [...source.matchAll(/\btoLocale(?:Date|Time)String\b/g)].map(match => match[0]);
}

const DATE_FILES = new Set(['src/i18n.js', 'website/i18n.js']);
const RECORDING = /browser\.(?:webNavigation|idle|tabs\.onActivated|tabs\.onUpdated)\b/;

function localeCodes(names) {
  return names.filter(name => name.endsWith('.json') && !name.includes('/')).map(name => name.replace(/\.json$/, '')).sort();
}

function languageList(source, file) {
  const block = source.match(/export const languages = \[([\s\S]*?)\];/);
  assert.ok(block, `${file}: languages list`);
  return [...block[1].matchAll(/\['([^']+)'/g)].map(match => match[1]).sort();
}

function importedLocales(source) {
  return [...source.matchAll(/from ['"]\.\/locales\/([^'"]+)\.json['"]/g)].map(match => match[1]).sort();
}

test('the convention checks reject a select, a camelCase component, an @/ import, and a displayed date call', () => {
  const sample = "import { Select } from '@app/components/ui/select';\nimport x from '@/alias';\nfunction badWidget(){ return <select />; }\nexport function Format(){ return <span>{new Date().toLocaleDateString()}</span>; }";
  assert.ok(choiceViolations(sample).length >= 2);
  assert.deepEqual(camelCaseJsxFunctions(sample), ['badWidget']);
  assert.deepEqual(rootAliasImports(sample), ["from '@/alias'"]);
  assert.deepEqual(displayedDateCalls(sample), ['toLocaleDateString']);
});

test('choice menus use DropdownMenu, not Select or a native select', async () => {
  const files = [...await sourceFiles(PRODUCT), 'index.html', 'home.html'];
  const hits = [];
  for (const file of files) hits.push(...choiceViolations(await read(file), file));
  assert.deepEqual(hits, []);
});

test('JSX function components use PascalCase identifiers', async () => {
  const hits = [];
  for (const file of await sourceFiles(PRODUCT)) {
    if (!/\.[jt]sx$/.test(file)) continue;
    for (const name of camelCaseJsxFunctions(await read(file))) {
      hits.push(`${file}: function ${name} returns JSX and must be PascalCase. tests/source-contracts.test.mjs`);
    }
  }
  assert.deepEqual(hits, []);
});

test('source imports use @app and not the WXT @/ root alias', async () => {
  const hits = [];
  for (const file of await sourceFiles(PRODUCT)) {
    for (const spec of rootAliasImports(await read(file))) hits.push(`${file}: ${spec}. Import @app/*. tests/source-contracts.test.mjs`);
  }
  assert.deepEqual(hits, []);
});

test('displayed dates and times go through src/i18n.js or website/i18n.js', async () => {
  const hits = [];
  for (const file of await sourceFiles(PRODUCT)) {
    if (DATE_FILES.has(file)) continue;
    for (const call of displayedDateCalls(await read(file))) hits.push(`${file}: ${call}. tests/source-contracts.test.mjs`);
  }
  assert.deepEqual(hits, []);
});

test('every locale file is imported and listed by that surface i18n.js', async () => {
  for (const [dir, file] of [['src/locales/', 'src/i18n.js'], ['website/locales/', 'website/i18n.js']]) {
    const codes = localeCodes(await readdir(new URL(dir, root)));
    const source = await read(file);
    assert.deepEqual(importedLocales(source), codes, `${file} imports`);
    assert.deepEqual(languageList(source, file), codes, `${file} languages. tests/source-contracts.test.mjs`);
  }
  const extension = languageList(await read('src/i18n.js'), 'src/i18n.js');
  const website = languageList(await read('website/i18n.js'), 'website/i18n.js');
  assert.deepEqual(website, extension);
});

test('activity listeners stay in the extension background', async () => {
  const hits = [];
  for (const file of await sourceFiles(PRODUCT)) {
    if (file === 'entrypoints/background.ts') continue;
    if (RECORDING.test(await read(file))) hits.push(`${file}: recording listeners belong in entrypoints/background.ts. tests/source-contracts.test.mjs`);
  }
  assert.match(await read('entrypoints/background.ts'), /browser\.webNavigation\.onCommitted/);
  assert.deepEqual(hits, []);
});

test('the empty preview and the extension dashboard mount src/main.jsx, and home.html mounts the website', async () => {
  const script = html => html.match(/<script type="module"[^>]*src="([^"]+)"/)[1];
  assert.equal(script(await read('index.html')), '/src/main.jsx', 'index.html is the empty ledger at /. tests/source-contracts.test.mjs');
  assert.equal(script(await read('home.html')), '/website/main.jsx', 'home.html only mounts the website. tests/source-contracts.test.mjs');
  assert.equal(script(await read('entrypoints/dashboard/index.html')), '../../src/main.jsx', 'the extension dashboard mounts the same app. tests/source-contracts.test.mjs');
});
