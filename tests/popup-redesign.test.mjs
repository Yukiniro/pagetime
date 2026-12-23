import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addDays, dateKey, midnight } from '../src/model.mjs';
import { popupSiteHours, popupToday } from '../src/popup-model.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = path => readFileSync(join(root, path), 'utf8');

const now = new Date(2026, 9, 20, 15, 10, 0).getTime();
const today = midnight(now);
const key = dateKey(now);
const domains = [
  { id: 1, host: 'github.com' },
  { id: 2, host: 'www.github.com' },
  { id: 3, host: 'news.example' },
];
const hours = [
  { date: key, hour: 9, domainId: 1, ms: 120_000 },
  { date: key, hour: 9, domainId: 2, ms: 30_000 },
  { date: key, hour: 14, domainId: 1, ms: 60_000 },
  { date: key, hour: 15, domainId: 3, ms: 45_000 },
  { date: dateKey(addDays(today, -1)), hour: 15, domainId: 1, ms: 9_999_000 },
];
const cursor = { domain: 'www.github.com', since: now - 10_000 };
const lastEnd = now - 10_000;

test('today site hours merge grouped hosts, ignore other days, and credit the open cursor', () => {
  const buckets = popupSiteHours({ host: 'www.github.com', domains, hours, cursor, lastEnd, now, enabled: true });
  assert.equal(buckets.length, 24);
  assert.equal(buckets[9], 150_000);
  assert.equal(buckets[14], 60_000);
  assert.equal(buckets[15], 10_000);
  assert.equal(buckets.reduce((sum, ms) => sum + ms, 0), 220_000);
  const paused = popupSiteHours({ host: 'www.github.com', domains, hours, cursor, lastEnd, now, enabled: false });
  assert.equal(paused[15], 0);
  assert.equal(paused.reduce((sum, ms) => sum + ms, 0), 210_000);
  assert.deepEqual(popupSiteHours({ host: null, domains, hours, cursor, lastEnd, now }), Array.from({ length: 24 }, () => 0));
  const figures = popupToday({ host: 'www.github.com', domains, days: [{ date: key, domainId: 1, ms: 210_000, visits: 1 }], cursor, lastEnd, now, enabled: true });
  assert.equal(figures.site, 'github.com');
  assert.equal(figures.siteMs, 220_000);
});

test('the redesigned popup keeps the 320px card, brand mark, sparkline, and switch semantics', () => {
  const popup = read('src/popup.jsx');
  const css = read('src/popup.css');
  assert.match(popup, /src="\/icon\/48\.png"/);
  assert.match(popup, /t\('localNote'\)/);
  assert.match(popup, /RecordDot state=\{recordDotState\(status\)\}/);
  assert.match(popup, /popupSiteHours/);
  assert.match(popup, /className="popup-spark"/);
  assert.match(popup, /#34D399/);
  assert.match(popup, /#38BDF8/);
  assert.match(popup, /role="switch"/);
  assert.match(popup, /aria-checked=\{settings\.badge \? 'true' : 'false'\}/);
  assert.match(popup, /t\('popup\.siteTodayLabel'\)/);
  assert.match(popup, /t\('popup\.open'\)/);
  assert.doesNotMatch(popup, /linear-gradient\(135deg/);
  assert.match(css, /width: 320px/);
  assert.match(css, /border-radius: 18px/);
  assert.match(css, /\.popup-figure \{[^}]*font-size: 28px;/);
  assert.match(css, /\.popup-spark \{[^}]*width: 132px;[^}]*height: 44px;/);
  assert.match(css, /\.popup\[data-paused="true"\] \.popup-figure/);
  assert.match(css, /color: var\(--paused\)/);
  assert.doesNotMatch(css, /#b42331|#ef4444|\b(?:red|crimson)\b/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.popup-top \.popup-top-row:hover \{ transform: none; \}/);
  const model = read('src/popup-model.mjs');
  assert.match(model, /export function popupSiteHours/);
  assert.doesNotMatch(model, /ledgerTx|bulkPut|storage/);
});

test('popup redesign copy exists in every locale', () => {
  for (const locale of ['de', 'en', 'es', 'fr', 'ja', 'ko', 'pt-BR', 'ru', 'zh-CN', 'zh-TW']) {
    const popup = JSON.parse(read(`src/locales/${locale}.json`)).popup;
    for (const key of ['siteTodayLabel', 'hours', 'open', 'totalOnly']) {
      assert.equal(typeof popup[key], 'string', `${locale} popup.${key}`);
      assert.ok(popup[key].length > 0);
    }
    assert.equal(popup.total, undefined, locale);
  }
});
