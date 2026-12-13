import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { parseHTML } from 'linkedom';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { openLedger, recentVisits } from '../src/ledger.mjs';
import { viewFromLedger, viewFromSnapshot } from '../src/ledger-view.mjs';
import { addDays, dateKey, midnight } from '../src/model.mjs';
import { presetRange, visitEmptyKind } from '../src/range.mjs';
import { groupVisitsByDay } from '../src/visit-days.mjs';

const now = new Date(2026, 11, 12, 18, 0, 0).getTime();
const today = midnight(now);
const at = (offset, hour = 0, minute = 0, second = 0) => {
  const date = new Date(addDays(today, offset));
  date.setHours(hour, minute, second, 0);
  return date.getTime();
};
const dayKey = offset => dateKey(at(offset));
const hosts = ['news.example', 'github.com', 'www.github.com', 'gist.github.com', 'mail.example'];
const domains = hosts.map((host, index) => ({ id: index + 1, host }));
const idOf = new Map(domains.map(row => [row.host, row.id]));

function buildVisits() {
  const visits = [];
  const noon = at(0, 12, 0, 0);
  for (let index = 0; index < 198; index += 1) visits.push({ domain: 'news.example', at: noon + index * 1000 });
  visits.push({ domain: 'github.com', at: noon + 198 * 1000 }, { domain: 'github.com', at: noon + 199 * 1000 });
  const previous = at(-1, 12, 0, 0);
  for (let index = 0; index < 140; index += 1) visits.push({ domain: 'news.example', at: previous + index * 1000 });
  visits.push({ domain: 'www.github.com', at: previous + 140 * 1000 }, { domain: 'www.github.com', at: previous + 141 * 1000 });
  visits.push(
    { domain: 'github.com', at: at(-25, 22, 10) },
    { domain: 'www.github.com', at: at(-25, 22, 40) },
    { domain: 'gist.github.com', at: at(-25, 22, 55) },
    { domain: 'news.example', at: at(-25, 22, 30) },
    { domain: 'github.com', at: at(-25, 21, 5) },
    { domain: 'github.com', at: at(-25, 23, 15) },
    { domain: 'news.example', at: at(-25, 10, 0) },
    { domain: 'mail.example', at: at(-25, 9, 0) },
  );
  return visits;
}

const visits = buildVisits();
const expiredDay = { date: dayKey(-40), domainId: idOf.get('news.example'), ms: 60_000, visits: 4 };
const dayRows = (() => {
  const rows = new Map();
  for (const visit of visits) {
    const date = dateKey(visit.at);
    const key = `${date}|${visit.domain}`;
    const row = rows.get(key) ?? { date, domainId: idOf.get(visit.domain), ms: 1_000, visits: 0 };
    row.visits += 1;
    rows.set(key, row);
  }
  return [...rows.values(), expiredDay];
})();
const ledgerVisits = visits.map(visit => ({ domainId: idOf.get(visit.domain), at: visit.at }));
const snapshot = {
  enabled: true,
  since: at(-45),
  visits,
  spans: [{ domain: 'news.example', start: at(-40, 10, 0), end: at(-40, 10, 30) }],
};
const last30 = presetRange('30d', today);
const query30 = { start: last30.start, end: last30.end, today, now };
const day25 = at(-25);
const dayQuery = { start: day25, end: addDays(day25, 1), today, now };
const state = { enabled: true, since: at(-45) };

function ledgerView(rows, range) {
  return viewFromLedger({
    state, domains, days: dayRows, hours: [], spans: [], visits: rows, cursor: null, lastEnd: null,
  }, { ...range, now });
}

function domainsOn(view, offset) {
  const group = groupVisitsByDay(view.visits).find(item => item.date === dayKey(offset));
  return group ? group.visits.map(visit => visit.domain) : null;
}

test('visit days stay newest first when the rows arrive out of order', () => {
  const groups = groupVisitsByDay([
    { domain: 'a.example', at: at(-1, 9) },
    { domain: 'b.example', at: at(0, 8) },
    { domain: 'c.example', at: at(0, 18) },
  ]);
  assert.deepEqual(groups.map(group => group.date), [dayKey(0), dayKey(-1)]);
  assert.deepEqual(groups[0].visits.map(visit => visit.domain), ['c.example', 'b.example']);
  assert.deepEqual(groupVisitsByDay(null), []);
});

test('a 30-day list keeps the day that the latest 200 would drop, and skips an expired day total', () => {
  const open = viewFromSnapshot(snapshot, query30);
  assert.equal(open.visitCount, 350);
  assert.equal(open.visits.length, 350);
  const groups = groupVisitsByDay(open.visits);
  assert.deepEqual(groups.map(group => group.date), [dayKey(0), dayKey(-1), dayKey(-25)]);
  assert.equal(groups[0].visits.length, 200);
  assert.equal(groups[1].visits.length, 142);
  assert.deepEqual(groups[2].visits.map(visit => visit.domain), [
    'github.com', 'gist.github.com', 'www.github.com', 'news.example', 'github.com', 'github.com', 'news.example', 'mail.example',
  ]);
  assert.equal(open.visits.slice(0, 200).some(visit => dateKey(visit.at) === dayKey(-25)), false);
  assert.equal(groups.some(group => group.date === dayKey(-40)), false);
  const wide = viewFromSnapshot(snapshot, { start: at(-40), end: addDays(today, 1), today, now });
  assert.equal(wide.visits.length, 350);
  assert.equal(groupVisitsByDay(wide.visits).some(group => group.date === dayKey(-40)), false);
});

test('narrowing that day to 22:00 leaves only that hour, and github search stays inside the day', () => {
  const hour = viewFromSnapshot(snapshot, { ...dayQuery, hour: 22 });
  assert.deepEqual(domainsOn(hour, -25), ['gist.github.com', 'www.github.com', 'news.example', 'github.com']);
  assert.equal(hour.visitCount, 4);
  assert.equal(hour.visits.every(visit => new Date(visit.at).getHours() === 22), true);
  assert.equal(groupVisitsByDay(hour.visits).length, 1);
  const both = viewFromSnapshot(snapshot, { ...dayQuery, hour: 22, search: 'github' });
  assert.deepEqual(domainsOn(both, -25), ['gist.github.com', 'www.github.com', 'github.com']);
  assert.equal(both.visits.some(visit => visit.domain === 'news.example'), false);
  const found = viewFromSnapshot(snapshot, { ...query30, search: 'github' });
  assert.equal(found.visitCount, 9);
  assert.equal(found.visits.length, 9);
  assert.equal(found.visits.every(visit => visit.domain.includes('github')), true);
  const old = groupVisitsByDay(found.visits).find(group => group.date === dayKey(-25));
  assert.deepEqual(old.visits.map(visit => visit.domain), ['github.com', 'gist.github.com', 'www.github.com', 'github.com', 'github.com']);
  assert.equal(groupVisitsByDay(found.visits).every(group => group.visits.every(visit => visit.domain.includes('github'))), true);
});

test('an empty day inside retention says there is no match, and an expired day does not invent rows', () => {
  const quiet = viewFromSnapshot(snapshot, { start: at(-3), end: addDays(at(-3), 1), today, now });
  assert.equal(quiet.visits.length, 0);
  assert.equal(visitEmptyKind({ end: addDays(at(-3), 1), days: quiet.days, filtered: false }, now), 'none');
  const expired = viewFromSnapshot(snapshot, { start: at(-40), end: addDays(at(-40), 1), today, now });
  assert.equal(expired.visits.length, 0);
  assert.equal(visitEmptyKind({ end: addDays(at(-40), 1), days: expired.days, filtered: true }, now), 'expired');
  assert.equal(groupVisitsByDay(expired.visits).length, 0);
});

test('the ledger query returns the older day and still counts an expired day total without a row', async () => {
  const db = openLedger({ indexedDB: new IDBFactory(), IDBKeyRange });
  try {
    await db.visits.bulkAdd(ledgerVisits);
    const ids = new Set(domains.map(row => row.id));
    const loaded = await recentVisits(db, query30.start, query30.end, ids, null, null);
    const open = ledgerView(loaded, query30);
    assert.equal(loaded.length, 350);
    assert.equal(open.visitCount, 350);
    assert.deepEqual(domainsOn(open, -25), [
      'github.com', 'gist.github.com', 'www.github.com', 'news.example', 'github.com', 'github.com', 'news.example', 'mail.example',
    ]);
    const capped = await recentVisits(db, query30.start, query30.end, ids, 200, null);
    assert.equal(capped.length, 200);
    assert.equal(capped.some(row => dateKey(row.at) === dayKey(-25)), false);
    const dayRowsLoaded = await recentVisits(db, dayQuery.start, dayQuery.end, ids, null, null);
    const dayOpen = ledgerView(dayRowsLoaded, dayQuery);
    const hourRows = await recentVisits(db, dayQuery.start, dayQuery.end, ids, null, 22);
    const hour = ledgerView(hourRows, { ...dayQuery, hour: 22 });
    assert.deepEqual(domainsOn(hour, -25), ['gist.github.com', 'www.github.com', 'news.example', 'github.com']);
    assert.equal(hour.visitCount, 4);
    assert.equal(hour.stats.visits, dayOpen.stats.visits);
    assert.equal(hour.stats.ms, dayOpen.stats.ms);
    const githubIds = new Set([idOf.get('github.com'), idOf.get('www.github.com'), idOf.get('gist.github.com')]);
    const foundRows = await recentVisits(db, query30.start, query30.end, githubIds, null, null);
    const found = ledgerView(foundRows, { ...query30, search: 'github' });
    assert.equal(found.visitCount, 9);
    assert.equal(found.visits.length, 9);
    assert.deepEqual(domainsOn(found, -25), ['github.com', 'gist.github.com', 'www.github.com', 'github.com', 'github.com']);
    const wideRows = await recentVisits(db, at(-40), addDays(today, 1), ids, null, null);
    const wide = ledgerView(wideRows, { start: at(-40), end: addDays(today, 1), today });
    assert.equal(wide.visits.length, 350);
    assert.equal(wide.visitCount, 354);
    assert.equal(groupVisitsByDay(wide.visits).some(group => group.date === dayKey(-40)), false);
    const expiredRows = await recentVisits(db, at(-40), addDays(at(-40), 1), ids, null, null);
    const expired = ledgerView(expiredRows, { start: at(-40), end: addDays(at(-40), 1), today });
    assert.equal(expired.visits.length, 0);
    assert.equal(expired.visitCount, 4);
    assert.equal(visitEmptyKind({ end: addDays(at(-40), 1), days: expired.days, filtered: false }, now), 'expired');
  } finally {
    db.close();
  }
});

test('the visit page keeps the heatmap hour and does not cap the list', () => {
  const app = readFileSync(new URL('../src/app.jsx', import.meta.url), 'utf8');
  const hook = readFileSync(new URL('../src/use-ledger.js', import.meta.url), 'utf8');
  assert.match(app, /VisitDayTable/);
  assert.match(app, /VisitHourMenu/);
  assert.match(app, /onOpenHour=\{openHourVisits\}/);
  assert.match(app, /hour: visitHour/);
  assert.doesNotMatch(app, /records\.limited|VISIT_LIST_LIMIT/);
  assert.match(hook, /recentVisits\(db, range\.start, range\.end, ids, null, range\.hour\)/);
  assert.doesNotMatch(hook, /VISIT_LIST_LIMIT/);
  const search = app.slice(app.indexOf('records-search'), app.indexOf('records-hour'));
  assert.match(search, /setSite\(''\)/);
  assert.doesNotMatch(search, /setVisitHour/);
});

describe('visit day table and hour menu', { concurrency: 1 }, () => {
  const { window } = parseHTML('<!doctype html><html><body></body></html>');
  const store = new Map([['pagetime-language', 'en']]);
  window.localStorage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key),
  };
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    HTMLElement: globalThis.HTMLElement,
    Element: globalThis.Element,
    Node: globalThis.Node,
    localStorage: globalThis.localStorage,
    getComputedStyle: globalThis.getComputedStyle,
    ResizeObserver: globalThis.ResizeObserver,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };
  let server;
  let VisitDayTable;
  let VisitHourMenu;
  let visitHourLabel;
  let i18n;
  const rootDir = fileURLToPath(new URL('..', import.meta.url));

  before(async () => {
    for (const name of ['FocusEvent', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'TouchEvent']) {
      if (typeof window[name] !== 'function') window[name] = class extends window.Event {};
    }
    globalThis.window = window;
    globalThis.document = window.document;
    globalThis.HTMLElement = window.HTMLElement;
    globalThis.Element = window.Element;
    globalThis.Node = window.Node;
    globalThis.localStorage = window.localStorage;
    globalThis.getComputedStyle = () => ({ fontFamily: 'Test Font' });
    globalThis.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
    globalThis.requestAnimationFrame = callback => setTimeout(callback, 0);
    globalThis.cancelAnimationFrame = id => clearTimeout(id);
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    server = await createServer({
      configFile: false,
      root: rootDir,
      plugins: [react()],
      resolve: { alias: { '@app': path.join(rootDir, 'src') } },
      optimizeDeps: { noDiscovery: true },
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
      ssr: { external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-i18next', 'i18next', 'i18next-browser-languagedetector'] },
    });
    ({ VisitDayTable, VisitHourMenu, visitHourLabel } = await server.ssrLoadModule('/src/visit-records.jsx'));
    ({ default: i18n } = await server.ssrLoadModule('/src/i18n.js'));
    await i18n.changeLanguage('en');
  });

  after(async () => {
    await server?.close();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });

  async function render(node) {
    const host = window.document.createElement('div');
    window.document.body.append(host);
    const rootNode = createRoot(host);
    await React.act(async () => { rootNode.render(node); });
    return {
      host,
      async unmount() {
        await React.act(async () => { rootNode.unmount(); });
        host.remove();
      },
    };
  }

  test('a day heading keeps the raw hostname and view action, newest day first', async () => {
    const rows = [
      { domain: 'gist.github.com', site: 'gist.github.com', at: at(-1, 9, 30) },
      { domain: 'www.github.com', site: 'github.com', at: at(0, 15, 0) },
      { domain: 'news.example', site: 'news.example', at: at(0, 14, 0) },
    ];
    const opened = [];
    const view = await render(React.createElement(VisitDayTable, {
      visits: rows,
      onOpen: domain => opened.push(domain),
    }));
    try {
      const dates = [...view.host.querySelectorAll('[data-day]')].map(row => row.getAttribute('data-day'));
      assert.deepEqual(dates, [dayKey(0), dayKey(-1)]);
      const names = [...view.host.querySelectorAll('.site-link > span:not(.site-icon)')].map(node => node.textContent);
      assert.deepEqual(names, ['www.github.com', 'news.example', 'gist.github.com']);
      const viewButtons = [...view.host.querySelectorAll('button')].map(node => node.textContent);
      assert.equal(viewButtons.filter(text => text.includes('View')).length, 3);
      assert.equal(view.host.querySelector('select') == null, true);
      const button = [...view.host.querySelectorAll('button')].find(node => node.textContent.includes('View'));
      await React.act(async () => { button.click(); });
      assert.deepEqual(opened, ['github.com']);
      await React.act(async () => { await i18n.changeLanguage('zh-CN'); });
      const chinese = [...view.host.querySelectorAll('button')].map(node => node.textContent).join('\n');
      assert.equal(chinese.includes('查看'), true);
    } finally {
      await React.act(async () => { await i18n.changeLanguage('en'); });
      await view.unmount();
    }
  });

  test('the hour menu names the selected hour and does not use a native select', async () => {
    const chosen = [];
    const view = await render(React.createElement(VisitHourMenu, { hour: null, onHour: hour => chosen.push(hour) }));
    try {
      const trigger = [...view.host.querySelectorAll('button')].find(node => (node.getAttribute('aria-label') ?? '').startsWith('Hour:'));
      assert.equal(trigger == null, false);
      assert.equal(trigger.getAttribute('aria-label'), 'Hour: All hours');
      assert.equal(trigger.textContent.includes('Hour'), true);
      assert.equal(view.host.querySelector('select') == null, true);
      await React.act(async () => { trigger.click(); });
      const label = visitHourLabel(22, (key, options) => i18n.t(key, options));
      const item = [...window.document.querySelectorAll('[data-slot="dropdown-menu-radio-item"]')].find(node => node.textContent === label);
      assert.equal(item == null, false);
      assert.equal(item.textContent, label);
      await React.act(async () => { item.click(); });
      assert.deepEqual(chosen, [22]);
      const selected = await render(React.createElement(VisitHourMenu, { hour: 22, onHour: () => {} }));
      try {
        const label = visitHourLabel(22, (key, options) => i18n.t(key, options));
        const selectedTrigger = [...selected.host.querySelectorAll('button')].find(node => (node.getAttribute('aria-label') ?? '').includes('22:00'));
        assert.equal(selectedTrigger == null, false);
        assert.equal(selectedTrigger.getAttribute('aria-label'), i18n.t('records.hourLabel', { hour: label }));
      } finally {
        await selected.unmount();
      }
    } finally {
      await view.unmount();
    }
  });
});
