import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { parseHTML } from 'linkedom';
import { fileURLToPath } from 'node:url';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { openLedger, recentVisits } from '../src/ledger.mjs';
import { viewFromLedger, viewFromSnapshot } from '../src/ledger-view.mjs';
import { addDays, midnight, visitInHour } from '../src/model.mjs';
import { presetRange, visitEmptyKind } from '../src/range.mjs';
import { resetTrendCharts, trendCharts } from './helpers/echarts-click-mock.mjs';

const MINUTE = 60_000;
const oct = (day, hour = 0, minute = 0) => new Date(2026, 9, day, hour, minute).getTime();
const root = fileURLToPath(new URL('..', import.meta.url));
const start = oct(18);
const end = oct(19);
const today = oct(18);

function snapshot(extra = []) {
  return {
    enabled: true,
    since: start,
    visits: [
      { domain: 'news.example', at: oct(18, 16, 0) },
      { domain: 'www.github.com', at: oct(18, 16, 12) },
      { domain: 'github.com', at: oct(18, 16, 40) },
      { domain: 'mail.example', at: oct(18, 15, 50) },
      { domain: 'maps.example', at: oct(18, 17, 0) },
      ...extra,
    ],
    spans: [
      { domain: 'news.example', start: oct(18, 16, 0), end: oct(18, 16, 20) },
      { domain: 'www.github.com', start: oct(18, 16, 12), end: oct(18, 16, 18) },
      { domain: 'github.com', start: oct(18, 16, 40), end: oct(18, 16, 50) },
      { domain: 'mail.example', start: oct(18, 15, 50), end: oct(18, 15, 55) },
      { domain: 'maps.example', start: oct(18, 17, 0), end: oct(18, 17, 10) },
    ],
  };
}

const range = (hour = null, site = '') => ({ start, end, today, site, hour });

function hoursOf(visits) {
  return visits.map(visit => new Date(visit.at).getHours());
}

test('a single day\'s hour keeps that hour\'s raw hostnames and leaves the day totals', () => {
  const data = snapshot();
  const open = viewFromSnapshot(data, range());
  const hour = viewFromSnapshot(data, range(16));
  assert.deepEqual(hour.visits.map(visit => visit.domain), ['github.com', 'www.github.com', 'news.example']);
  assert.deepEqual(hour.visits.map(visit => visit.site), ['github.com', 'github.com', 'news.example']);
  assert.deepEqual(hoursOf(hour.visits), [16, 16, 16]);
  assert.equal(hour.visitCount, 3);
  assert.equal(hour.visits.some(visit => visit.at === oct(18, 17, 0) || visit.at === oct(18, 15, 50)), false);
  assert.equal(hour.hosts.includes('maps.example'), true);
  assert.deepEqual(hour.stats, open.stats);
  assert.deepEqual(hour.hourRows, open.hourRows);
  assert.deepEqual(hour.days.map(day => day.ms), open.days.map(day => day.ms));
});

test('a site filter on that hour keeps every merged hostname', () => {
  const hour = viewFromSnapshot(snapshot(), range(16, 'github.com'));
  assert.deepEqual(hour.visits.map(visit => visit.domain), ['github.com', 'www.github.com']);
  assert.equal(hour.visits.some(visit => visit.domain === 'news.example'), false);
  assert.equal(hour.visitCount, 2);
});

test('an hour lists every visit in that hour', () => {
  const crowded = Array.from({ length: 201 }, (_, index) => ({ domain: 'news.example', at: oct(18, 16, 0) + index * 1000 }));
  const later = { domain: 'maps.example', at: oct(18, 17, 0) };
  const hour = viewFromSnapshot(snapshot([...crowded, later]), range(16));
  assert.equal(hour.visitCount, 204);
  assert.equal(hour.visits.length, 204);
  assert.equal(Math.min(...hour.visits.map(visit => visit.at)), oct(18, 16, 0));
  assert.equal(hour.visits.some(visit => visit.at === later.at), false);
  assert.equal(hoursOf(hour.visits).every(hourOf => hourOf === 16), true);
});

test('the ledger view narrows the same hour and keeps day totals', () => {
  const domains = [
    { id: 1, host: 'news.example' },
    { id: 2, host: 'www.github.com' },
    { id: 3, host: 'github.com' },
    { id: 4, host: 'mail.example' },
    { id: 5, host: 'maps.example' },
  ];
  const visits = [
    { domainId: 3, at: oct(18, 16, 40) },
    { domainId: 2, at: oct(18, 16, 12) },
    { domainId: 1, at: oct(18, 16, 0) },
    { domainId: 4, at: oct(18, 15, 50) },
    { domainId: 5, at: oct(18, 17, 0) },
  ];
  const days = domains.map(row => ({ date: '2026-10-18', domainId: row.id, ms: 5 * MINUTE, visits: 1 }));
  const hours = [{ date: '2026-10-18', hour: 16, domainId: 3, ms: 10 * MINUTE }];
  const base = { state: { enabled: true, since: start }, domains, days, hours, spans: [], cursor: null, lastEnd: null };
  const query = { start, end, today, now: end };
  const open = viewFromLedger({ ...base, visits }, query);
  const hour = viewFromLedger({ ...base, visits }, { ...query, hour: 16 });
  const filtered = viewFromLedger({ ...base, visits }, { ...query, hour: 16, site: 'github.com' });
  assert.deepEqual(hour.visits.map(visit => visit.domain), ['github.com', 'www.github.com', 'news.example']);
  assert.deepEqual(filtered.visits.map(visit => visit.domain), ['github.com', 'www.github.com']);
  assert.equal(hour.visitCount, 3);
  assert.equal(open.visitCount, 5);
  assert.equal(hour.stats.ms, open.stats.ms);
  assert.equal(hour.stats.visits, open.stats.visits);
  assert.deepEqual(hour.hourRows, open.hourRows);
  assert.deepEqual(hour.days.map(day => [day.ms, day.visits]), open.days.map(day => [day.ms, day.visits]));
});

test('recent visits apply the hour before the limit', async () => {
  const db = openLedger({ indexedDB: new IDBFactory(), IDBKeyRange });
  try {
    await db.visits.bulkAdd([
      { domainId: 1, at: oct(18, 16, 0) },
      { domainId: 2, at: oct(18, 16, 12) },
      { domainId: 3, at: oct(18, 16, 40) },
      { domainId: 4, at: oct(18, 15, 50) },
      { domainId: 5, at: oct(18, 17, 0) },
    ]);
    const ids = new Set([1, 2, 3, 4, 5]);
    const hour = await recentVisits(db, start, end, ids, 200, 16);
    assert.deepEqual(hour.map(visit => visit.at), [oct(18, 16, 40), oct(18, 16, 12), oct(18, 16, 0)]);
    const capped = await recentVisits(db, start, end, ids, 2, 16);
    assert.deepEqual(capped.map(visit => visit.at), [oct(18, 16, 40), oct(18, 16, 12)]);
    const all = await recentVisits(db, start, end, ids, 5);
    assert.deepEqual(all.map(visit => visit.at), [oct(18, 17, 0), oct(18, 16, 40), oct(18, 16, 12), oct(18, 16, 0), oct(18, 15, 50)]);
    const github = await recentVisits(db, start, end, new Set([2, 3]), 200, 16);
    assert.deepEqual(github.map(visit => visit.domainId), [3, 2]);
    const ignored = await recentVisits(db, start, end, ids, 5, 24);
    assert.equal(ignored[0].at, oct(18, 17, 0));
  } finally {
    db.close();
  }
});

test('an hour on a day past detail retention stays the expired empty state', () => {
  const now = oct(18, 16);
  const old = addDays(midnight(now), -40);
  const oldEnd = addDays(old, 1);
  assert.equal(visitEmptyKind({ end: oldEnd, days: [{ at: old, ms: MINUTE, visits: 4 }], filtered: true }, now), 'expired');
  assert.equal(visitEmptyKind({ end: addDays(midnight(now), 1), days: [{ at: midnight(now), ms: MINUTE, visits: 3 }], filtered: true }, now), 'none');
});

test('a repeated fallback hour matches both copies, and a skipped hour matches nothing', () => {
  const script = `
    import assert from 'node:assert/strict';
    import { visitInHour } from './src/model.mjs';
    const early = Date.parse('2026-11-01T05:30:00Z');
    const late = Date.parse('2026-11-01T06:30:00Z');
    const after = Date.parse('2026-11-01T07:30:00Z');
    const beforeJump = Date.parse('2026-03-08T06:30:00Z');
    const afterJump = Date.parse('2026-03-08T07:00:00Z');
    assert.equal(new Date(early).getHours(), 1);
    assert.equal(new Date(late).getHours(), 1);
    assert.equal(new Date(after).getHours(), 2);
    assert.equal(visitInHour(early, 1), true);
    assert.equal(visitInHour(late, 1), true);
    assert.equal(visitInHour(after, 1), false);
    assert.equal(visitInHour(after, 2), true);
    assert.equal(new Date(beforeJump).getHours() === 2, false);
    assert.equal(new Date(afterJump).getHours() === 2, false);
    assert.equal(visitInHour(beforeJump, 2), false);
    assert.equal(visitInHour(afterJump, 2), false);
    assert.equal(visitInHour(early, 24), false);
    assert.equal(visitInHour(early, 1.5), false);
    assert.equal(visitInHour(Number.NaN, 1), false);
  `;
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: root,
    env: { ...process.env, TZ: 'America/New_York' },
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(visitInHour(oct(18, 16, 0), 16), true);
  assert.equal(visitInHour(oct(18, 17, 0), 16), false);
});

test('opening the hour does not change the date range or the overview site filter', () => {
  const app = readFileSync(new URL('../src/app.jsx', import.meta.url), 'utf8');
  const open = app.slice(app.indexOf('const openHourVisits'), app.indexOf('const openSite'));
  assert.match(open, /goRecords\(filterSite, hour\)/);
  assert.match(open, /headingRef\.current\?\.focus\(\)/);
  assert.doesNotMatch(open, /setRange|setFilterSite/);
  assert.match(app, /onOpenHour=\{openHourVisits\}/);
  assert.match(app, /hour: visitHour/);
  assert.match(app, /visitHour !== null/);
  assert.match(app, /onViewVisits=\{\(\) => \{ goRecords\(selected\); setSelected\(null\); \}\}/);
  const search = app.slice(app.indexOf('records-search'), app.indexOf('records-hour'));
  assert.match(search, /setSite\(''\)/);
  assert.doesNotMatch(search, /setVisitHour/);
  const overview = readFileSync(new URL('../src/overview.jsx', import.meta.url), 'utf8');
  assert.match(overview, /Hour cells are not a filter/);
  assert.match(overview, /onOpenHour=\{onOpenHour\}/);
});

describe('single-day heatmap hour opens visits', () => {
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
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };
  let server;
  let Heatmap;
  let i18n;

  before(async () => {
    globalThis.window = window;
    globalThis.document = window.document;
    globalThis.HTMLElement = window.HTMLElement;
    globalThis.Element = window.Element;
    globalThis.Node = window.Node;
    globalThis.localStorage = window.localStorage;
    globalThis.getComputedStyle = () => ({ fontFamily: 'Test Font' });
    globalThis.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    server = await createServer({
      configFile: false,
      root,
      resolve: { alias: { 'echarts/core': fileURLToPath(new URL('./helpers/echarts-click-mock.mjs', import.meta.url)) } },
      plugins: [{
        name: 'stub-echarts-parts',
        resolveId(id) {
          if (id === 'echarts/charts' || id === 'echarts/components' || id === 'echarts/renderers') return `\0${id}`;
        },
        load(id) {
          if (id === '\0echarts/charts') return 'export const BarChart = {}; export const CustomChart = {}; export const HeatmapChart = {};';
          if (id === '\0echarts/components') return 'export const GridComponent = {}; export const TooltipComponent = {}; export const VisualMapComponent = {};';
          if (id === '\0echarts/renderers') return 'export const CanvasRenderer = {};';
        },
      }],
      optimizeDeps: { noDiscovery: true },
      server: { middlewareMode: true },
      appType: 'custom',
      ssr: { external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-i18next', 'i18next', 'i18next-browser-languagedetector'] },
    });
    ({ Heatmap } = await server.ssrLoadModule('/src/charts.jsx'));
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

  async function render(props) {
    resetTrendCharts();
    const host = window.document.createElement('div');
    window.document.body.append(host);
    const rootNode = createRoot(host);
    await React.act(async () => { rootNode.render(React.createElement(Heatmap, props)); });
    return {
      host,
      async unmount() {
        await React.act(async () => { rootNode.unmount(); });
        host.remove();
      },
    };
  }

  async function fire(chart, dataIndex, value) {
    await React.act(async () => { chart.fire('click', { componentType: 'series', dataIndex, value }); });
  }

  function cellHit(hour, { active = false } = {}) {
    const chart = trendCharts().at(-1);
    const data = chart.option.series[0].data;
    const dataIndex = data.findIndex(point => point[0] === hour && (!active || point[2] > 0));
    assert.equal(dataIndex >= 0, true);
    return { chart, dataIndex, value: data[dataIndex] };
  }

  const dayProps = (opened, chosen) => ({
    rows: [{ date: '2026-10-18', hour: 16, ms: 20 * MINUTE, site: 'github.com' }],
    since: start,
    start,
    end,
    today,
    onSelectDay: () => chosen.push('day'),
    onOpenHour: hour => opened.push(hour),
  });

  test('canvas, keyboard, and the busiest hour open that hour and leave the day list closed', async () => {
    const opened = [];
    const chosen = [];
    const view = await render(dayProps(opened, chosen));
    try {
      const className = view.host.querySelector('.heatmap-chart')?.className ?? '';
      assert.equal(className.includes('heatmap-day'), true);
      assert.equal(className.includes('is-selectable'), true);
      assert.equal(view.host.querySelector('#heatmap-days') == null, true);
      const empty = cellHit(0);
      await fire(empty.chart, empty.dataIndex, empty.value);
      assert.deepEqual(opened, []);
      assert.deepEqual(chosen, []);
      const hit = cellHit(16);
      await fire(hit.chart, hit.dataIndex, hit.value);
      assert.deepEqual(opened, [16]);
      assert.equal(view.host.querySelector('#heatmap-days') == null, true);

      const keyboard = await render(dayProps(opened, chosen));
      try {
        const button = [...keyboard.host.querySelectorAll('button.timeline-segment')].find(item => item.textContent.includes('16:00'));
        assert.ok(button);
        assert.equal(button.textContent.startsWith('View visits in this hour'), true);
        assert.equal(button.getAttribute('aria-controls'), null);
        await React.act(async () => { button.click(); });
        assert.deepEqual(opened, [16, 16]);
      } finally {
        await keyboard.unmount();
      }

      const peak = await render(dayProps(opened, chosen));
      try {
        const button = [...peak.host.querySelectorAll('button.heatmap-peak')].find(item => (item.getAttribute('aria-label') ?? '').includes('16:00'));
        assert.ok(button);
        assert.equal((button.getAttribute('aria-label') ?? '').startsWith('View visits in this hour'), true);
        assert.equal(button.getAttribute('aria-controls'), null);
        assert.equal(button.textContent.includes('16:00'), true);
        await React.act(async () => { button.click(); });
        assert.deepEqual(opened, [16, 16, 16]);
        assert.deepEqual(chosen, []);
      } finally {
        await peak.unmount();
      }

      await React.act(async () => { await i18n.changeLanguage('zh-CN'); });
      const chinese = [...view.host.querySelectorAll('button.timeline-segment')].map(item => item.textContent).join('\n');
      assert.equal(chinese.includes('查看这一小时的访问记录'), true);
    } finally {
      await React.act(async () => { await i18n.changeLanguage('en'); });
      await view.unmount();
    }
  });

  test('a single day without the hour callback stays non-interactive', async () => {
    const view = await render({
      rows: [{ date: '2026-10-18', hour: 16, ms: 20 * MINUTE, site: 'github.com' }],
      since: start, start, end, today,
    });
    try {
      const chart = trendCharts().at(-1);
      assert.equal(chart.listenerCount('click'), 0);
      assert.equal(view.host.querySelector('button.timeline-segment') == null, true);
      assert.equal(view.host.querySelector('button.heatmap-peak') == null, true);
      assert.equal((view.host.textContent ?? '').includes('16:00'), true);
    } finally {
      await view.unmount();
    }
  });

  test('a multi-day cell still lists the days in the average', async () => {
    const week = presetRange('7d', oct(18));
    const opened = [];
    const chosen = [];
    const view = await render({
      rows: [{ date: '2026-10-14', hour: 9, ms: 20 * MINUTE, site: 'github.com' }],
      since: week.start,
      start: week.start,
      end: week.end,
      today: oct(18),
      onSelectDay: () => chosen.push('day'),
      onOpenHour: hour => opened.push(hour),
    });
    try {
      const hit = cellHit(9, { active: true });
      await fire(hit.chart, hit.dataIndex, hit.value);
      assert.deepEqual(opened, []);
      assert.equal(view.host.querySelector('#heatmap-days') != null, true);
      assert.equal((view.host.querySelector('button.heatmap-peak')?.getAttribute('aria-label') ?? '').includes('Show the days in this average'), true);
      assert.deepEqual(chosen, []);
    } finally {
      await view.unmount();
    }
  });
});
