import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const storeNotes = {
  en: 'has not caught up with this version',
  'zh-CN': '尚未跟上这个版本',
  'zh-TW': '尚未跟上這個版本',
  ja: 'まだ追いついていません',
  ko: '아직 따라오지 못했습니다',
  de: 'noch nicht auf diesem Stand',
  es: 'todavía no está al día con esta versión',
  fr: 'pas encore à jour avec cette version',
  'pt-BR': 'ainda não acompanhou esta versão',
  ru: 'ещё не соответствует этой версии',
};

test('the readmes describe the current ledger and recommend the GitHub ZIP', () => {
  const en = read('README.md');
  const zh = read('README.zh-CN.md');
  for (const text of [en, zh]) {
    assert.doesNotMatch(text, /时间线|timeline/i);
    assert.match(text, /https:\/\/github\.com\/Yukiniro\/pagetime\/releases\/latest/);
    assert.match(text, /https:\/\/chromewebstore\.google\.com\/detail\/pagetime\/mgkjfbmfjjinomnajdllibjbgjbdhipj/);
    assert.doesNotMatch(text, /按小时|by the hour|hour by hour/i);
  }
  assert.match(en, /\[Download the GitHub ZIP\]\(https:\/\/github\.com\/Yukiniro\/pagetime\/releases\/latest\)/);
  assert.doesNotMatch(en, /\[Install from the Chrome Web Store\]/);
  assert.match(en, /has not caught up with this version/);
  assert.match(en, /website\/assets\/dashboard-en\.webp/);
  assert.match(en, /top bar, active time, and site share/);
  assert.match(en, /Example data, not a capture of real browsing records/);
  assert.match(en, /does not import browsing history/);
  assert.match(en, /not full URLs, page titles, or page content/);
  assert.match(en, /site share/);
  assert.match(en, /daily trend/);
  assert.match(en, /active hours/);
  assert.match(en, /visit history/);
  assert.match(en, /toolbar popup/);
  assert.match(en, /allowlist or blocklist/);
  assert.match(en, /ten interface languages/);
  assert.match(en, /chrome:\/\/extensions/);
  assert.match(en, /edge:\/\/extensions/);
  assert.match(en, /Load unpacked/);

  assert.match(zh, /\[下载 GitHub ZIP\]\(https:\/\/github\.com\/Yukiniro\/pagetime\/releases\/latest\)/);
  assert.doesNotMatch(zh, /\[从 Chrome 应用商店安装\]/);
  assert.match(zh, /尚未跟上这个版本/);
  assert.match(zh, /website\/assets\/dashboard\.webp/);
  assert.doesNotMatch(zh, /dashboard-en\.webp/);
  assert.match(zh, /顶栏、所选范围的活跃时长和站点占比/);
  assert.match(zh, /示例数据，不是真实浏览记录/);
  assert.match(zh, /安装后的账本从空开始/);
  assert.match(zh, /不会被导入/);
  assert.match(zh, /不保存完整网址、标题或页面正文/);
  assert.match(zh, /站点占比/);
  assert.match(zh, /每日趋势/);
  assert.match(zh, /活跃时段/);
  assert.match(zh, /访问记录/);
  assert.match(zh, /工具栏小窗/);
  assert.match(zh, /黑名单或白名单/);
  assert.match(zh, /十种界面语言/);
  assert.match(zh, /加载已解压的扩展程序/);
});

test('website install copy uses the same GitHub ZIP recommendation', () => {
  for (const [code, note] of Object.entries(storeNotes)) {
    const home = JSON.parse(read(`website/locales/${code}.json`)).home;
    assert.match(home.install.description, /ZIP/, code);
    assert.ok(home.install.description.includes(note), `${code}: ${home.install.description}`);
    assert.match(home.install.getDescription, /GitHub/, code);
    assert.match(home.install.openDescription, /Chrome/, code);
    assert.match(home.install.loadDescription, /PageTime/, code);
    assert.match(home.setup.update, /\S/, code);
  }
});

test('the product contract no longer treats the store as the primary install', () => {
  const contract = read('docs/product-contract.md');
  assert.doesNotMatch(contract, /primary entry|manual alternative/);
  assert.match(contract, /recommends the GitHub ZIP for desktop Chrome and Edge/);
  assert.match(contract, /not the install path for the current version/);
  assert.match(contract, /Publishing that listing is separate from the GitHub ZIP release/);
});

test('the store listing draft matches the ledger and is not a submission', () => {
  const draft = read('docs/store-listing-draft.md');
  assert.match(draft, /不提交商店/);
  assert.match(draft, /GitHub ZIP/);
  assert.doesNotMatch(draft, /时间线|timeline/i);
  const shorts = [
    'Track visits and active browsing time on your device. See site share, daily trends, and active hours.',
    '在本机记录访问和活跃浏览时长，查看站点占比、每日趋势与活跃时段。',
  ];
  for (const text of shorts) {
    assert.ok(draft.includes(text), text);
    assert.ok([...text].length <= 132, `${[...text].length} chars: ${text}`);
  }
  assert.match(draft, /not full URLs, page titles, or page content/);
  assert.match(draft, /不保存完整网址、页面标题或正文/);
  assert.match(draft, /Visit history is where you check a specific time/);
  assert.match(draft, /访问记录用来核对具体时刻/);
});
