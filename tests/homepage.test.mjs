import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';

const client = new URL('../dist/client/', import.meta.url);

test('preview ships an independent homepage, dashboard and bilingual product images', async () => {
  const entries = [];
  for (const name of ['home.html', 'index.html']) {
    const html = await readFile(new URL(name, client), 'utf8');
    assert.match(html, /id="root"/);
    const entry = html.match(/<script type="module"[^>]*src="([^"]+)"/)[1];
    await access(new URL(`.${entry}`, client));
    entries.push(entry);
  }
  assert.notEqual(entries[0], entries[1], 'The website must not replace the dashboard entry');
  const code = await readFile(new URL(`.${entries[0]}`, client), 'utf8');
  const images = [...code.matchAll(/"(\/assets\/[^"\s]+\.webp)"/g)].map(match => match[1]);
  assert.equal(images.length, 3, 'Chinese and English dashboards and the shared timeline must be packaged');
  assert.ok(images.some(path => /\/dashboard-en-/.test(path)), 'The English product image is available');
  assert.ok(images.some(path => /\/dashboard-(?!en-)/.test(path)), 'The Chinese product image is available');
  for (const path of images) {
    const image = await readFile(new URL(`.${path}`, client));
    assert.equal(image.toString('ascii', 0, 4), 'RIFF');
    assert.equal(image.toString('ascii', 8, 12), 'WEBP');
  }
});


test('all frontend component filenames use kebab-case', async () => {
  for (const dir of ['src', 'entrypoints', 'website']) {
    const files = await readdir(new URL(`../${dir}/`, import.meta.url), { recursive: true });
    for (const file of files.filter(name => /\.[jt]sx$/.test(name))) {
      assert.match(file.split('/').at(-1), /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[jt]sx$/, `${file}: component filenames are kebab-case. tests/homepage.test.mjs`);
    }
  }
});

test('homepage introduces features before privacy and retains all three trust statements', async () => {
  const previous = globalThis.document;
  globalThis.document = { documentElement: {}, title: '' };
  const server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL('../', import.meta.url)),
    resolve: { alias: { '@app': fileURLToPath(new URL('../src', import.meta.url)) } },
    plugins: [react()],
    cacheDir: '/tmp/pagetime-homepage-vite',
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    ssr: { external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-i18next', 'i18next', 'i18next-browser-languagedetector'] },
  });
  try {
    const { default: i18n } = await server.ssrLoadModule('/website/i18n.js');
    await i18n.changeLanguage('en');
    const { Home } = await server.ssrLoadModule('/website/home.jsx');
    const html = renderToStaticMarkup(React.createElement(I18nextProvider, { i18n }, React.createElement(Home)));
    const { document } = parseHTML(`<html><body>${html}</body></html>`);
    const sections = [...document.querySelectorAll('main > section')]
      .map(section => section.classList.contains('home-product') ? 'product' : section.id)
      .filter(id => ['product', 'features', 'privacy', 'install', 'faq'].includes(id));
    assert.deepEqual(sections, ['product', 'features', 'privacy', 'install', 'faq']);
    assert.deepEqual([...document.querySelectorAll('#privacy h2')].map(heading => heading.textContent), ['Stored locally', 'No account needed', 'Open source']);
    const page = () => parseHTML(`<html><body>${renderToStaticMarkup(React.createElement(I18nextProvider, { i18n }, React.createElement(Home)))}</body></html>`).document;
    const faqQuestions = doc => [...doc.querySelectorAll('#faq [data-slot="accordion-trigger"]')].map(node => node.textContent.trim());
    assert.deepEqual(faqQuestions(document), [
      'Which browsers are supported?',
      'Do I need an account or have to upload my records?',
      'Does it read page contents or record private windows?',
      'Does it keep counting after I step away?',
      'Can I still look up every visit from a month ago?',
      'Can I export and restore my records?',
      'Why are there no records just after installation?',
    ]);
    const timing = document.querySelector('#faq .home-faq-links a');
    assert.equal(timing.textContent, 'Timing rules and privacy notes');
    assert.equal(timing.getAttribute('href'), 'https://github.com/Yukiniro/pagetime/blob/main/docs/timing.md');
    assert.equal(timing.getAttribute('target'), '_blank');
    const installCopy = () => page().querySelector('#install .home-section-heading p').textContent;
    assert.match(installCopy(), /Install the current version from the GitHub ZIP/);
    assert.match(installCopy(), /has not caught up with this version/);
    const dashboardSrc = () => page().querySelector('.home-dashboard').getAttribute('src');
    assert.match(dashboardSrc(), /dashboard-en\.webp/, 'English uses the English product image. tests/homepage.test.mjs');
    for (const code of ['zh-CN', 'zh-TW']) {
      await i18n.changeLanguage(code);
      const src = dashboardSrc();
      assert.match(src, /\/dashboard\.webp$/, `${code} uses the Chinese product image. tests/homepage.test.mjs`);
      assert.doesNotMatch(src, /dashboard-en/, code);
      if (code === 'zh-CN') assert.match(installCopy(), /尚未跟上这个版本/);
    }
    await i18n.changeLanguage('zh-CN');
    const zh = page();
    assert.deepEqual(faqQuestions(zh), [
      '支持哪些浏览器？',
      '需要账号或上传浏览记录吗？',
      '会读取网页内容或记录无痕浏览吗？',
      '离开之后，还会计时吗？',
      '一个月前的每一次打开，还能查到吗？',
      '记录可以导出和恢复吗？',
      '为什么刚安装时没有历史记录？',
    ]);
    const zhTiming = zh.querySelector('#faq .home-faq-links a');
    assert.equal(zhTiming.textContent, '计时规则与隐私说明');
    assert.equal(zhTiming.getAttribute('href'), 'https://github.com/Yukiniro/pagetime/blob/main/docs/timing.zh-CN.md');
    await i18n.changeLanguage('ja');
    assert.match(dashboardSrc(), /dashboard-en\.webp/, 'non-Chinese locales use the English product image. tests/homepage.test.mjs');
  } finally {
    await server.close();
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});
