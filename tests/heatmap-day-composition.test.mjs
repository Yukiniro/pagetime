import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { parseHTML } from 'linkedom';
import { fileURLToPath } from 'node:url';
import { dateKey } from '../src/model.mjs';
import { weekdayHourDays, weekHourMatrix } from '../src/heatmap.mjs';
import { dayCount, presetRange, singleDayRange } from '../src/range.mjs';
import { resetTrendCharts, trendCharts } from './helpers/echarts-click-mock.mjs';

const MINUTE = 60_000;
const oct = (day, hour = 0) => new Date(2026, 9, day, hour).getTime();
const root = fileURLToPath(new URL('..', import.meta.url));
const wednesdayDates = [7, 14, 21, 28];
const wednesdayMinutes = [10, 20, 30, 40];

function hourRow(day, minutes, site = 'github.com') {
  return { date: `2026-10-${String(day).padStart(2, '0')}`, hour: 22, ms: minutes * MINUTE, site };
}

const fourRows = wednesdayDates.map((day, index) => hourRow(day, wednesdayMinutes[index]));

test('four Wednesdays at 22:00 are 10, 20, 30, and 40 minutes and average 25', () => {
  const today = oct(30);
  const range = presetRange('30d', today);
  const matrix = weekHourMatrix(fourRows, range.start, range.end, range.start, 0, today);
  const cell = matrix.cells.find(item => item.weekday === 3 && item.hour === 22);
  const days = weekdayHourDays(fourRows, range.start, range.end, range.start, today, 3, 22);
  assert.equal(cell.days, 4);
  assert.equal(cell.average, 25 * MINUTE);
  assert.deepEqual(days.map(day => day.date), ['2026-10-07', '2026-10-14', '2026-10-21', '2026-10-28']);
  assert.deepEqual(days.map(day => day.ms), wednesdayMinutes.map(count => count * MINUTE));
  assert.equal(days.length, cell.days);
  assert.equal(days.reduce((sum, day) => sum + day.ms, 0), cell.ms);
});

test('a weekday with no hour rows stays in the list at zero and is not outside the window', () => {
  const today = oct(30);
  const range = presetRange('30d', today);
  const rows = [hourRow(14, 20), hourRow(21, 30), hourRow(28, 40), { date: '2026-09-30', hour: 22, ms: 50 * MINUTE }, { date: '2026-11-04', hour: 22, ms: 50 * MINUTE }];
  const days = weekdayHourDays(rows, range.start, range.end, range.start, today, 3, 22);
  assert.deepEqual(days.map(day => [day.date, day.ms]), [
    ['2026-10-07', 0],
    ['2026-10-14', 20 * MINUTE],
    ['2026-10-21', 30 * MINUTE],
    ['2026-10-28', 40 * MINUTE],
  ]);
  assert.equal(days.some(day => day.date === '2026-09-30' || day.date === '2026-11-04'), false);
  const otherHour = [{ date: '2026-10-07', hour: 21, ms: 15 * MINUTE }, { date: '2026-10-07', hour: 22.5, ms: 15 * MINUTE }, { date: '2026-10-07', hour: 22, ms: 0 }];
  assert.equal(weekdayHourDays(otherHour, range.start, range.end, range.start, today, 3, 22)[0].ms, 0);
  const split = [{ date: '2026-10-14', hour: 22, ms: 10 * MINUTE }, { date: '2026-10-14', hour: 22, ms: 5 * MINUTE }];
  assert.equal(weekdayHourDays(split, range.start, range.end, range.start, today, 3, 22)[1].ms, 15 * MINUTE);
  assert.deepEqual(weekdayHourDays(fourRows, range.start, range.end, range.start, today, 7, 22), []);
  assert.deepEqual(weekdayHourDays(fourRows, range.start, range.end, range.start, today, 3, 24), []);
});

test('a site filter keeps only that site on each day and still lists every weekday in the window', () => {
  const today = oct(30);
  const range = presetRange('30d', today);
  const rows = fourRows.flatMap(row => [row, { ...row, ms: 90 * MINUTE, site: 'youtube.com' }]);
  const filtered = weekdayHourDays(rows, range.start, range.end, range.start, today, 3, 22, 'github.com');
  const all = weekdayHourDays(rows, range.start, range.end, range.start, today, 3, 22);
  assert.deepEqual(filtered.map(day => day.ms), wednesdayMinutes.map(count => count * MINUTE));
  assert.equal(all[0].ms, 100 * MINUTE);
  assert.equal(all.length, filtered.length);
  const quiet = weekdayHourDays([{ date: '2026-10-07', hour: 22, ms: 90 * MINUTE, site: 'youtube.com' }], range.start, range.end, range.start, today, 3, 22, 'github.com');
  assert.equal(quiet[0].ms, 0);
  assert.equal(quiet.length, 4);
});

test('the day list stays inside a narrow panel when motion is reduced', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.heatmap-chart-frame\s*\{[^}]*min-width:\s*0/);
  assert.match(css, /\.heatmap-days\s*\{[^}]*min-width:\s*0/);
  assert.match(css, /\.heatmap-day-choice,\s*\.heatmap-day-quiet\s*\{[^}]*width:\s*100%/);
  assert.match(css, /\.heatmap-chart\.is-selectable canvas\s*\{[^}]*cursor:\s*pointer/);
  const reduce = css.slice(css.indexOf('@media(prefers-reduced-motion:reduce)'));
  assert.equal(reduce.includes('heatmap-days'), false);
  assert.equal(reduce.includes('heatmap-peaks'), false);
});

const { window } = parseHTML('<!doctype html><html><body></body></html>');
const store = new Map([['pagetime-language', 'en']]);
window.localStorage = {
  getItem: key => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: key => store.delete(key),
};
window.location = { protocol: 'http:', href: 'http://127.0.0.1/', pathname: '/', search: '', hash: '' };
const previous = {
  window: globalThis.window,
  document: globalThis.document,
  HTMLElement: globalThis.HTMLElement,
  Element: globalThis.Element,
  Node: globalThis.Node,
  location: globalThis.location,
  localStorage: globalThis.localStorage,
  getComputedStyle: globalThis.getComputedStyle,
  matchMedia: globalThis.matchMedia,
  ResizeObserver: globalThis.ResizeObserver,
  IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
};

let server;
let Heatmap;
let Overview;
let i18n;
let formatDate;

describe('heatmap day composition', () => {
  before(async () => {
    globalThis.window = window;
    globalThis.document = window.document;
    globalThis.HTMLElement = window.HTMLElement;
    globalThis.Element = window.Element;
    globalThis.Node = window.Node;
    globalThis.location = window.location;
    globalThis.localStorage = window.localStorage;
    globalThis.getComputedStyle = () => ({ fontFamily: 'Test Font', opacity: '1', transform: 'none', width: '0px' });
    globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    globalThis.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    const react = (await import('@vitejs/plugin-react')).default;
    server = await createServer({
      configFile: false,
      root,
      resolve: {
        alias: {
          '@app': fileURLToPath(new URL('../src', import.meta.url)),
          'echarts/core': fileURLToPath(new URL('./helpers/echarts-click-mock.mjs', import.meta.url)),
        },
      },
      plugins: [react(), {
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
      cacheDir: '/tmp/pagetime-heatmap-days-vite',
      optimizeDeps: { noDiscovery: true },
      server: { middlewareMode: true },
      appType: 'custom',
      ssr: { external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-i18next', 'i18next', 'i18next-browser-languagedetector'] },
    });
    ({ Heatmap } = await server.ssrLoadModule('/src/charts.jsx'));
    ({ Overview } = await server.ssrLoadModule('/src/overview.jsx'));
    ({ default: i18n, formatDate } = await server.ssrLoadModule('/src/i18n.js'));
    await i18n.changeLanguage('en');
  });

  after(async () => {
    await i18n?.changeLanguage('en');
    await server?.close();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });

  async function render(type, props) {
    resetTrendCharts();
    const host = window.document.createElement('div');
    window.document.body.append(host);
    const rootNode = createRoot(host);
    await React.act(async () => { rootNode.render(React.createElement(type, props)); });
    return {
      host,
      async rerender(next) {
        await React.act(async () => { rootNode.render(React.createElement(type, next)); });
      },
      async unmount() {
        await React.act(async () => { rootNode.unmount(); });
        host.remove();
      },
    };
  }

  function dayText(at) {
    return formatDate(at, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  }

  function choices(host) {
    return [...host.querySelectorAll('#heatmap-days button')];
  }

  function choice(host, minutes) {
    return choices(host).find(button => button.textContent.includes(`· ${minutes} min`));
  }

  async function fire(chart, dataIndex, value) {
    await React.act(async () => { chart.fire('click', { componentType: 'series', dataIndex, value }); });
  }

  function cellHit(hour, value) {
    const chart = trendCharts().at(-1);
    const data = chart.option.series[0].data;
    const dataIndex = data.findIndex(point => point[0] === hour && point[2] === value);
    assert.equal(dataIndex >= 0, true);
    return { chart, dataIndex, value: data[dataIndex] };
  }

  const month = () => {
    const today = oct(30);
    const range = presetRange('30d', today);
    return { today, ...range, since: range.start };
  };

  test('opening the cell lists the four days, and pointer, keyboard, and the busiest hour choose the same day', async () => {
    const { today, start, end, since } = month();
    const chosen = [];
    const props = {
      rows: fourRows,
      since,
      start,
      end,
      today,
      onSelectDay: at => chosen.push(singleDayRange(at, today, since)),
    };
    const view = await render(Heatmap, props);
    try {
      assert.equal(view.host.querySelector('#heatmap-days') == null, true);
      assert.equal(view.host.querySelector('#heatmap-average')?.textContent.includes('average'), true);
      assert.ok(view.host.textContent.includes('Average 25 min'));
      const chart = trendCharts().at(-1);
      assert.equal(chart.option.series.length, 1);
      assert.equal(view.host.querySelector('.heatmap-chart')?.className.includes('is-selectable'), true);
      const empty = chart.option.series[0].data.findIndex(point => point[2] === 0);
      await fire(chart, empty, chart.option.series[0].data[empty]);
      await fire(chart, 1.5, null);
      await React.act(async () => { chart.fire('click', { componentType: 'xAxis', dataIndex: 0 }); });
      assert.equal(view.host.querySelector('#heatmap-days') == null, true);
      assert.equal(chosen.length, 0);

      const hit = cellHit(22, 25 * MINUTE);
      await fire(hit.chart, hit.dataIndex, hit.value);
      const listed = view.host.querySelector('#heatmap-days');
      assert.ok(listed);
      const text = listed.textContent;
      assert.ok(text.includes('Days in this average'));
      assert.ok(text.includes('Wednesday 22:00–23:00'));
      assert.ok(text.includes('Each day of this weekday in the selected range'));
      for (const [day, minutes] of wednesdayDates.map((day, index) => [day, wednesdayMinutes[index]])) {
        assert.ok(text.includes(dayText(oct(day))));
        assert.ok(text.includes(`· ${minutes} min`));
      }
      assert.equal(text.includes('25 min'), false);
      assert.equal(text.includes('Average'), false);
      assert.equal(choices(view.host).length, 4);
      assert.equal(chosen.length, 0);
      const forty = oct(28);
      await React.act(async () => { choice(view.host, 40).click(); });
      assert.equal(chosen.length, 1);
      assert.equal(chosen[0].preset, 'custom');
      assert.equal(dateKey(chosen[0].start), '2026-10-28');
      assert.equal(dayCount(chosen[0].start, chosen[0].end), 1);
      assert.equal(chosen[0].start, forty);

      const keyboard = await render(Heatmap, props);
      try {
        const button = [...keyboard.host.querySelectorAll('button.timeline-segment')].find(item => item.textContent.includes('22:00–23:00'));
        assert.ok(button);
        assert.ok(button.textContent.includes('Show the days in this average'));
        await React.act(async () => { button.click(); });
        assert.equal(chosen.length, 1);
        await React.act(async () => { choice(keyboard.host, 40).click(); });
        assert.equal(chosen[1].start, forty);
      } finally {
        await keyboard.unmount();
      }

      const peak = await render(Heatmap, props);
      try {
        const button = [...peak.host.querySelectorAll('button.heatmap-peak')].find(item => item.textContent.includes('22:00–23:00'));
        assert.ok(button);
        assert.ok(button.getAttribute('aria-label').includes('Show the days in this average'));
        assert.ok(button.textContent.includes('Average 25 min'));
        await React.act(async () => { button.click(); });
        assert.equal(chosen.length, 2);
        await React.act(async () => { choice(peak.host, 40).click(); });
        assert.equal(chosen[2].start, forty);
        assert.equal(chosen[0].preset, chosen[2].preset);
      } finally {
        await peak.unmount();
      }

      await React.act(async () => { await i18n.changeLanguage('zh-CN'); });
      const chinese = view.host.querySelector('#heatmap-days')?.textContent ?? '';
      assert.ok(chinese.includes('构成这个平均的日子'));
      assert.ok(chinese.includes('10 分钟'));
      assert.ok(chinese.includes('40 分钟'));
      assert.equal(chinese.includes('25 分钟'), false);
    } finally {
      await React.act(async () => { await i18n.changeLanguage('en'); });
      await view.unmount();
    }
  });

  test('a day with no duration is listed and is not a button', async () => {
    const { today, start, end, since } = month();
    const view = await render(Heatmap, {
      rows: [hourRow(14, 20), hourRow(21, 30), hourRow(28, 40)],
      since, start, end, today,
      onSelectDay() { throw new Error('a zero day was chosen'); },
    });
    try {
      const hit = cellHit(22, (90 * MINUTE) / 4);
      await fire(hit.chart, hit.dataIndex, hit.value);
      const quiet = [...view.host.querySelectorAll('#heatmap-days li')].find(item => item.textContent.includes(dayText(oct(7))));
      assert.ok(quiet);
      assert.equal(quiet.querySelector('button') == null, true);
      assert.ok(quiet.textContent.includes('· 0 min'));
      assert.equal(choices(view.host).length, 3);
    } finally {
      await view.unmount();
    }
  });

  test('a single-day hour does not open a list or change the range', async () => {
    const today = oct(30);
    const day = oct(28);
    let called = 0;
    const view = await render(Heatmap, {
      rows: [hourRow(28, 40)],
      since: oct(1),
      start: day,
      end: oct(29),
      today,
      onSelectDay() { called += 1; },
    });
    try {
      const chart = trendCharts().at(-1);
      assert.equal(chart.listenerCount('click'), 0);
      assert.equal(chart.option.yAxis.data.length, 1);
      assert.equal(view.host.querySelector('.heatmap-chart')?.className.includes('is-selectable'), false);
      assert.equal(view.host.querySelector('button') == null, true);
      assert.equal(view.host.querySelector('#heatmap-days') == null, true);
      assert.equal(view.host.querySelector('#heatmap-day')?.textContent.includes('this day'), true);
      chart.fire('click', { componentType: 'series', dataIndex: 22, value: [22, 0, 40 * MINUTE] });
      assert.equal(called, 0);
    } finally {
      await view.unmount();
    }
  });

  test('choosing today uses the today preset', async () => {
    const today = oct(28);
    const range = presetRange('7d', today);
    const chosen = [];
    const view = await render(Heatmap, {
      rows: [hourRow(28, 40)],
      since: range.start,
      start: range.start,
      end: range.end,
      today,
      onSelectDay: at => chosen.push(singleDayRange(at, today, range.start)),
    });
    try {
      const hit = cellHit(22, 40 * MINUTE);
      await fire(hit.chart, hit.dataIndex, hit.value);
      assert.equal(choices(view.host).length, 1);
      await React.act(async () => { choice(view.host, 40).click(); });
      assert.equal(chosen.length, 1);
      assert.equal(chosen[0].preset, 'today');
      assert.equal(dateKey(chosen[0].start), '2026-10-28');
    } finally {
      await view.unmount();
    }
  });

  test('opening the list leaves the share denominator, and choosing a day keeps the filter on that day\'s row', async () => {
    const { today, start, end, since } = month();
    const hour = 5 * 60 * MINUTE;
    const stats = {
      rows: [
        { domain: 'github.com', ms: hour, visits: 4 },
        { domain: 'youtube.com', ms: hour, visits: 4 },
      ],
      ms: hour * 2,
      visits: 8,
    };
    const chosen = [];
    const base = {
      preset: '30d',
      stats,
      trendDays: [{ at: today, ms: hour, visits: 4, recorded: true }],
      hourRows: fourRows.flatMap(row => [row, { ...row, ms: 90 * MINUTE, site: 'youtube.com' }]),
      since,
      start,
      end,
      today,
      rangeLabel: 'Last 30 days',
      chartMode: 'share',
      trendLabel: 'Last 30 days',
      filterSite: 'github.com',
      onFilter() {},
      openSite() {},
      onSelectDay: at => chosen.push(at),
    };
    const view = await render(Overview, base);
    try {
      assert.equal(view.host.querySelector('#chart-tab-share')?.getAttribute('aria-selected'), 'true');
      assert.equal(view.host.textContent.includes('Filtered to github.com'), true);
      await React.act(async () => { view.host.querySelector('.heatmap-toggle').click(); });
      const figures = () => view.host.querySelector('.ledger-figures').textContent;
      assert.ok(figures().includes('Last 30 days'));
      assert.ok(figures().includes('Share of all sites'));
      assert.ok(figures().includes('50.0%'));
      assert.ok(figures().includes('5 hr 0 min'));
      const hit = cellHit(22, 25 * MINUTE);
      await fire(hit.chart, hit.dataIndex, hit.value);
      const listed = view.host.querySelector('#heatmap-days').textContent;
      assert.ok(listed.includes('· 10 min'));
      assert.ok(listed.includes('· 40 min'));
      assert.equal(listed.includes('1 hr 30 min'), false);
      assert.equal(chosen.length, 0);
      assert.ok(figures().includes('50.0%'));
      assert.ok(figures().includes('5 hr 0 min'));
      assert.equal(figures().includes('22:00'), false);
      assert.equal(view.host.querySelector('#chart-tab-share')?.getAttribute('aria-selected'), 'true');
      assert.equal(view.host.querySelector('.primary-hours'), null);
      await React.act(async () => { choice(view.host, 40).click(); });
      assert.deepEqual(chosen, [oct(28)]);
      assert.ok(figures().includes('Last 30 days'));
      assert.ok(figures().includes('50.0%'));
      assert.equal(figures().includes('22:00'), false);
      assert.equal(view.host.textContent.includes('Filtered to github.com'), true);

      const dayStart = oct(28);
      await view.rerender({
        ...base,
        stats: {
          rows: [
            { domain: 'github.com', ms: 40 * MINUTE, visits: 1 },
            { domain: 'youtube.com', ms: 60 * MINUTE, visits: 1 },
          ],
          ms: 100 * MINUTE,
          visits: 2,
        },
        start: dayStart,
        end: oct(29),
        rangeLabel: 'Oct 28',
        preset: 'custom',
      });
      assert.equal(view.host.textContent.includes('Filtered to github.com'), true);
      assert.equal(view.host.querySelector('#heatmap-day') == null, false);
      assert.equal(view.host.querySelector('#heatmap-average') == null, true);
      assert.equal(view.host.querySelector('#heatmap-days') == null, true);
      assert.equal(view.host.querySelector('#chart-tab-share')?.getAttribute('aria-selected'), 'true');
      assert.equal(view.host.querySelector('.primary-hours'), null);
      assert.ok(view.host.querySelector('.chart-caption').textContent.includes('Oct 28'));
      assert.ok(view.host.querySelector('.chart-caption').textContent.includes('Share of all sites'));
      assert.ok(view.host.querySelector('.share-list').textContent.includes('40.0%'));
      const rowChart = trendCharts().at(-1);
      assert.equal(rowChart.option.yAxis.data.length, 1);
      assert.equal(rowChart.listenerCount('click'), 0);
      const slot = rowChart.option.series[0].data.find(point => point[0] === 22);
      assert.equal(slot[2], 40 * MINUTE);
    } finally {
      await view.unmount();
    }
  });
});
