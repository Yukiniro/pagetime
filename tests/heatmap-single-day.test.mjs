import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { parseHTML } from 'linkedom';
import { fileURLToPath } from 'node:url';
import { heatmapView } from '../src/heatmap.mjs';
import { addDays } from '../src/model.mjs';
import { presetRange } from '../src/range.mjs';
import { resetTrendCharts, trendCharts } from './helpers/echarts-click-mock.mjs';

const MINUTE = 60_000;
const oct = (day, hour = 0) => new Date(2026, 9, day, hour).getTime();
const root = fileURLToPath(new URL('..', import.meta.url));
const wednesday = { date: '2026-10-07', hour: 9, ms: 20 * MINUTE, site: 'github.com' };
const since = oct(1);
const today = oct(18);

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

function cell(view, hour) {
  return view.cells.find(item => item.hour === hour);
}

test('one local day is that day\'s 24 hours, and the cell value is the hour total', () => {
  const day = oct(7);
  const rows = [
    wednesday,
    { date: '2026-10-07', hour: 14, ms: 40 * MINUTE, site: 'github.com' },
    { date: '2026-10-08', hour: 9, ms: 90 * MINUTE, site: 'github.com' },
  ];
  const view = heatmapView(rows, day, oct(8), since, 0, today);
  assert.equal(view.kind, 'day');
  assert.equal(view.weekdays.length, 1);
  assert.equal(view.weekdays[0], 3);
  assert.equal(view.cells.length, 24);
  assert.equal(cell(view, 9).ms, 20 * MINUTE);
  assert.equal(cell(view, 9).value, 20 * MINUTE);
  assert.equal(cell(view, 14).value, 40 * MINUTE);
  assert.equal(cell(view, 0).value, 0);
  assert.equal(view.cells.every(item => item.row === 0 && item.value === item.ms), true);
  assert.equal(view.cells.some(item => item.ms === 90 * MINUTE), false);
});

test('today and a paged single day use the same one-row shape', () => {
  const todayRange = presetRange('today', today);
  const yesterday = addDays(today, -1);
  const rows = [{ date: '2026-10-17', hour: 11, ms: 15 * MINUTE }];
  const todayView = heatmapView([], todayRange.start, todayRange.end, since, 1, today);
  assert.equal(todayView.kind, 'empty');
  assert.equal(todayView.cells.length, 0);
  const yesterdayView = heatmapView(rows, yesterday, today, since, 1, today);
  assert.equal(yesterdayView.kind, 'day');
  assert.equal(yesterdayView.cells.length, 24);
  assert.equal(yesterdayView.weekdays.length, 1);
  assert.equal(cell(yesterdayView, 11).value, 15 * MINUTE);
});

test('last 7 days, last 30 days, and a multi-day custom range stay the weekday chart', () => {
  const rows = [wednesday];
  for (const range of [presetRange('7d', today), presetRange('30d', today), { start: oct(7), end: oct(9) }]) {
    const view = heatmapView(rows, range.start, range.end, since, 1, today);
    assert.equal(view.kind, 'week');
    assert.equal(view.weekdays.length, 7);
    assert.equal(view.cells.length, 7 * 24);
  }
  const twoDays = heatmapView(rows, oct(7), oct(9), since, 1, today);
  const wednesdayHour = twoDays.cells.find(item => item.weekday === 3 && item.hour === 9);
  assert.equal(wednesdayHour.days, 1);
  assert.equal(wednesdayHour.value, wednesdayHour.average);
  assert.equal(wednesdayHour.value, 20 * MINUTE);
  const month = presetRange('30d', today);
  const across = heatmapView(rows, month.start, month.end, since, 0, today);
  const averaged = across.cells.find(item => item.weekday === 3 && item.hour === 9);
  assert.ok(averaged.days > 1);
  assert.equal(averaged.ms, 20 * MINUTE);
  assert.equal(averaged.value, averaged.ms / averaged.days);
});

test('a single day with no active time, including a filtered site, draws no cells', () => {
  const day = oct(7);
  assert.equal(heatmapView([], day, oct(8), since, 0, today).kind, 'empty');
  assert.equal(heatmapView([{ date: '2026-10-07', hour: 9, ms: 0 }], day, oct(8), since, 0, today).kind, 'empty');
  const other = heatmapView([wednesday], day, oct(8), since, 0, today, 'youtube.com');
  assert.equal(other.kind, 'empty');
  assert.equal(other.cells.length, 0);
  const own = heatmapView([wednesday, { date: '2026-10-07', hour: 9, ms: 50 * MINUTE, site: 'youtube.com' }], day, oct(8), since, 0, today, 'github.com');
  assert.equal(own.kind, 'day');
  assert.equal(cell(own, 9).value, 20 * MINUTE);
});

test('a spring-forward local day is still one row of 24 hours', () => {
  const script = `
    import assert from 'node:assert/strict';
    import { heatmapView } from './src/heatmap.mjs';
    const day = new Date(2026, 2, 8).getTime();
    const next = new Date(2026, 2, 9).getTime();
    const rows = [{ date: '2026-03-08', hour: 1, ms: 1_800_000 }, { date: '2026-03-08', hour: 3, ms: 1_800_000 }];
    const view = heatmapView(rows, day, next, day, 0, day);
    assert.equal(view.kind, 'day');
    assert.equal(view.weekdays.length, 1);
    assert.equal(view.cells.length, 24);
    assert.equal(view.cells.find(cell => cell.hour === 2).ms, 0);
    assert.equal(view.cells.find(cell => cell.hour === 1).value, 1_800_000);
    assert.equal(view.cells.every(cell => cell.value === cell.ms), true);
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: root,
    env: { ...process.env, TZ: 'America/New_York' },
    encoding: 'utf8',
    timeout: 8_000,
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test('the single-day row fits the panel width and the week chart keeps its minimum', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.heatmap-chart\{height:268px;min-width:640px\}/);
  assert.match(css, /\.heatmap-chart\.heatmap-day\{height:112px;width:100%;min-width:0\}/);
  assert.match(css, /@media\(max-width:760px\)\{\.heatmap-chart\{height:248px;min-width:560px\}\.heatmap-chart\.heatmap-day\{height:96px;min-width:0\}/);
});

describe('single-day heatmap copy', () => {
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

  test('a single day reads as that day\'s hours and does not say average', async () => {
    const day = oct(7);
    const view = await render({
      rows: [
        wednesday,
        { date: '2026-10-07', hour: 14, ms: 40 * MINUTE, site: 'github.com' },
        { date: '2026-10-08', hour: 9, ms: 90 * MINUTE },
      ],
      since, start: day, end: oct(8), today,
    });
    const shown = view.host.textContent;
    assert.equal(view.host.querySelector('#heatmap-day')?.textContent, "Each cell is this day's active time for that hour.");
    assert.equal(view.host.querySelector('#heatmap-average') == null, true);
    assert.equal(view.host.querySelector('.heatmap-day')?.getAttribute('aria-describedby'), 'heatmap-day');
    const label = view.host.querySelector('.heatmap-chart')?.getAttribute('aria-label') ?? '';
    assert.equal(label.startsWith('Active hours on '), true);
    assert.equal(label.toLowerCase().includes('average'), false);
    assert.equal(shown.toLowerCase().includes('average'), false);
    assert.equal(shown.includes('1 day'), false);
    assert.equal(shown.includes('20 min'), true);
    assert.equal(shown.includes('Light 0 min, dark 40 min'), true);
    assert.equal(shown.includes('90 min'), false);
    assert.equal(view.host.querySelectorAll('.heatmap-peaks li').length, 2);
    const chart = trendCharts().at(-1).option;
    assert.equal(chart.yAxis.data.length, 1);
    assert.equal(chart.series[0].data.length, 24);
    assert.equal(chart.series[0].data.find(point => point[0] === 9)[2], 20 * MINUTE);
    assert.equal(chart.series[0].data.find(point => point[0] === 14)[2], 40 * MINUTE);
    assert.equal(chart.visualMap.max, 40 * MINUTE);
    const tip = chart.tooltip.formatter({ value: [14, 0, 40 * MINUTE] });
    assert.equal(tip.toLowerCase().includes('average'), false);
    assert.equal(tip.includes('40 min'), true);
    await view.unmount();
  });

  test('a single day with no active time shows the empty line and no grid', async () => {
    const view = await render({ rows: [], since, start: oct(7), end: oct(8), today });
    assert.equal(view.host.querySelector('.heatmap-empty')?.textContent, 'No active browsing in this range');
    assert.equal(view.host.querySelector('.heatmap-chart') == null, true);
    assert.equal(view.host.querySelector('#heatmap-average') == null, true);
    assert.equal(view.host.querySelector('.heatmap-peaks') == null, true);
    assert.equal(view.host.textContent.includes('Monday'), false);
    assert.equal(trendCharts().length, 0);
    await view.unmount();
  });

  test('last 7 days keeps the seven-row average chart', async () => {
    const range = presetRange('7d', today);
    const view = await render({
      rows: [{ date: '2026-10-14', hour: 9, ms: 20 * MINUTE }],
      since, start: range.start, end: range.end, today,
    });
    const shown = view.host.textContent;
    assert.equal(view.host.querySelector('#heatmap-average')?.textContent.startsWith('Each cell is the average'), true);
    assert.equal(view.host.querySelector('#heatmap-day') == null, true);
    assert.equal(view.host.querySelector('.heatmap-day') == null, true);
    const label = view.host.querySelector('.heatmap-chart')?.getAttribute('aria-label') ?? '';
    assert.equal(label.startsWith('Active hours by weekday and hour'), true);
    assert.equal(shown.includes('Average'), true);
    const chart = trendCharts().at(-1).option;
    assert.equal(chart.yAxis.data.length, 7);
    assert.equal(chart.series[0].data.length, 7 * 24);
    await view.unmount();
  });
});
