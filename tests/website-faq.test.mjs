import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';

const codes = ['de', 'en', 'es', 'fr', 'ja', 'ko', 'pt-BR', 'ru', 'zh-CN', 'zh-TW'];
const keys = ['browsers', 'privacy', 'history', 'active', 'retention', 'backup', 'empty'];

test('every website locale answers idle counting and 31-day visit details in plain language', async () => {
  const files = (await readdir(new URL('../website/locales/', import.meta.url)))
    .filter(name => name.endsWith('.json'))
    .map(name => name.replace(/\.json$/, ''))
    .sort();
  assert.deepEqual(files, [...codes].sort());
  const locales = Object.fromEntries(await Promise.all(codes.map(async code => [
    code,
    JSON.parse(await readFile(new URL(`../website/locales/${code}.json`, import.meta.url), 'utf8')),
  ])));
  for (const code of codes) {
    const faq = locales[code].home.faq;
    assert.deepEqual(Object.keys(faq).filter(key => keys.includes(key)), keys, `${code}: faq item order`);
    for (const key of keys) {
      assert.equal(typeof faq[key].question, 'string', `${code} ${key} question`);
      assert.equal(typeof faq[key].answer, 'string', `${code} ${key} answer`);
      assert.ok(faq[key].question.trim(), `${code} ${key} question`);
      assert.ok(faq[key].answer.trim(), `${code} ${key} answer`);
    }
    assert.match(faq.retention.answer, /31/, `${code}: retention names 31 days`);
    const added = `${faq.active.answer}\n${faq.retention.answer}`;
    assert.doesNotMatch(added, /IndexedDB|DETAIL_DAYS|content script|localStorage|pagetime-ledger/, code);
    assert.doesNotMatch(added, /那天没记过|沒記過|never recorded/i, code);
    assert.doesNotMatch(added, /productivity score|cloud sync|账号同步|帳號同步|评分|評分|拦截|攔截/, code);
    assert.match(faq.browsers.answer, /ZIP|zip/, `${code}: install answer still points at the ZIP`);
    assert.doesNotMatch(faq.browsers.answer, /Chrome Web Store|应用商店|應用商店|Chrome ウェブストア|Chrome 웹 스토어/, code);
  }

  const en = locales.en.home.faq;
  assert.match(en.active.answer, /foreground/);
  assert.match(en.active.answer, /idle threshold/);
  assert.match(en.active.answer, /before that threshold still is/);
  assert.match(en.active.answer, /Keep counting while audio plays/);
  assert.match(en.active.answer, /not muted/);
  assert.match(en.active.answer, /Page text is not read/);
  assert.match(en.retention.answer, /last 31 days, including today/);
  assert.match(en.retention.answer, /day totals on the overview/);
  assert.match(en.retention.answer, /those days were recorded/);
  assert.match(en.empty.answer, /does not import your old browser history/);
  assert.match(en.empty.answer, /product illustrations are separate/);
  assert.equal(en.browsers.answer, 'PageTime supports desktop Chrome and Edge. Download the release ZIP and follow the installation steps above.');

  const zh = locales['zh-CN'].home.faq;
  assert.match(zh.active.answer, /前台正在浏览/);
  assert.match(zh.active.answer, /空闲判定时间/);
  assert.match(zh.active.answer, /达到这个时间之前的那段仍会计入/);
  assert.match(zh.active.answer, /播放音频时继续计时/);
  assert.match(zh.active.answer, /未被静音/);
  assert.match(zh.active.answer, /不读取页面正文/);
  assert.match(zh.retention.answer, /最近 31 天（含今天）/);
  assert.match(zh.retention.answer, /概览查看日汇总/);
  assert.match(zh.retention.answer, /那些天记过/);
  assert.match(zh.empty.answer, /不会导入浏览器以前的历史记录/);
  assert.match(zh.empty.answer, /产品示意图/);
  assert.equal(zh.browsers.answer, '支持桌面版 Chrome 和 Edge。下载发布页的 ZIP 扩展包，按照上方步骤安装即可。');
});
