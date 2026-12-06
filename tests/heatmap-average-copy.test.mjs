import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { parseHTML } from 'linkedom';
import { fileURLToPath } from 'node:url';
import { weekHourMatrix } from '../src/heatmap.mjs';
import { getChartTheme } from '../src/theme.mjs';
import { resetTrendCharts, trendCharts } from './helpers/echarts-click-mock.mjs';

const MINUTE = 60_000;
const oct = (day, hour = 0) => new Date(2026, 9, day, hour).getTime();
// Oct 1–28 2026 is 28 days, four of each weekday. Oct 7 is a Wednesday.
const from = oct(1);
const today = oct(28);
const to = oct(29);
const since = from;
const wednesday = { date: '2026-10-07', hour: 9 };

const { window } = parseHTML('<!doctype html><html><body></body></html>');
const store = new Map();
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

describe('heatmap average copy', () => {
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
      root: fileURLToPath(new URL('../', import.meta.url)),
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
    const root = createRoot(host);
    await React.act(async () => { root.render(React.createElement(Heatmap, props)); });
    return {
      host,
      async unmount() {
        await React.act(async () => { root.unmount(); });
        host.remove();
      },
    };
  }

  function option() {
    return trendCharts().at(-1).option;
  }

  test('four days totaling 80 minutes read and color as a 20 minute average', async () => {
    const rows = [{ ...wednesday, ms: 80 * MINUTE }];
    const cell = weekHourMatrix(rows, from, to, since, 0, today).cells.find(item => item.weekday === 3 && item.hour === 9);
    assert.equal(cell.days, 4);
    assert.equal(cell.ms, 80 * MINUTE);
    assert.equal(cell.average, 20 * MINUTE);
    const view = await render({ rows, since, start: from, end: to, today });
    const shown = view.host.textContent;
    assert.equal(view.host.querySelector('#heatmap-average')?.textContent, 'Each cell is the average active time for that weekday and hour in the selected range, across the days of that weekday that fall in the range.');
    assert.equal(view.host.querySelector('.heatmap-chart')?.getAttribute('aria-describedby'), 'heatmap-average');
    assert.equal(view.host.querySelector('.heatmap-peaks')?.getAttribute('class'), 'heatmap-peaks');
    assert.equal(view.host.querySelector('.heatmap-peaks')?.getAttribute('aria-hidden'), null);
    assert.equal(view.host.querySelectorAll('button').length, 0);
    assert.ok(shown.includes('Average 20 min'));
    assert.ok(shown.includes('4 days'));
    assert.equal(shown.includes('1 hr 20 min'), false);
    assert.equal(shown.includes('80 min'), false);
    assert.ok(shown.includes('Light 0 min average, dark 20 min average'));
    assert.ok(view.host.querySelector('.heatmap-chart')?.getAttribute('aria-label').startsWith('Active hours by weekday and hour'));
    const chart = option();
    const point = chart.series[0].data.find(item => item[2] === 20 * MINUTE);
    assert.ok(point);
    assert.equal(chart.series[0].data.some(item => item[2] === 80 * MINUTE), false);
    assert.equal(chart.visualMap.min, 0);
    assert.equal(chart.visualMap.max, 20 * MINUTE);
    assert.equal(chart.visualMap.inRange.color[0], getChartTheme(false).heatmapLow);
    assert.equal(chart.visualMap.inRange.color[1], getChartTheme(false).heatmapHigh);
    const tip = chart.tooltip.formatter({ value: point });
    assert.ok(tip.includes('Average 20 min'));
    assert.ok(tip.includes('4 days'));
    assert.equal(tip.includes('1 hr 20 min'), false);
    await view.unmount();
  });

  test('one day of 20 minutes stays a 20 minute average and names that one day', async () => {
    const day = oct(7);
    const rows = [{ ...wednesday, ms: 20 * MINUTE }];
    const cell = weekHourMatrix(rows, day, oct(8), since, 0, day).cells.find(item => item.weekday === 3 && item.hour === 9);
    assert.equal(cell.days, 1);
    assert.equal(cell.average, 20 * MINUTE);
    const view = await render({ rows, since, start: day, end: oct(8), today: day });
    const shown = view.host.textContent;
    assert.ok(shown.includes('Average 20 min'));
    assert.ok(shown.includes('1 day'));
    assert.equal(shown.includes('4 days'), false);
    assert.ok(shown.includes('Light 0 min average, dark 20 min average'));
    await view.unmount();
  });

  test('a range with no active time keeps the empty line and the light end of the scale', async () => {
    const view = await render({ rows: [], since, start: from, end: to, today });
    const shown = view.host.textContent;
    assert.ok(shown.includes('No active browsing in this range'));
    assert.equal(shown.includes('100%'), false);
    assert.ok(shown.includes('Light 0 min average, dark 0 min average'));
    const chart = option();
    assert.ok(chart.series[0].data.every(item => item[2] === 0));
    assert.equal(chart.visualMap.max, 1);
    assert.equal(chart.visualMap.inRange.color[0], getChartTheme(false).heatmapLow);
    assert.equal(chart.visualMap.inRange.color[1], getChartTheme(false).heatmapHigh);
    await view.unmount();
  });

  test('a site filter colors and reads only that site\'s average', async () => {
    const rows = [
      { ...wednesday, ms: 80 * MINUTE, site: 'github.com' },
      { ...wednesday, ms: 160 * MINUTE, site: 'youtube.com' },
    ];
    const view = await render({ rows, since, start: from, end: to, today, site: 'github.com' });
    const shown = view.host.textContent;
    assert.ok(shown.includes('Average 20 min'));
    assert.ok(shown.includes('4 days'));
    assert.equal(shown.includes('40 min'), false);
    assert.equal(shown.includes('1 hr 20 min'), false);
    assert.equal(shown.includes('2 hr 40 min'), false);
    const chart = option();
    assert.equal(chart.visualMap.max, 20 * MINUTE);
    assert.equal(chart.series[0].data.some(item => item[2] === 40 * MINUTE || item[2] === 60 * MINUTE || item[2] === 160 * MINUTE), false);
    await view.unmount();
  });

  test('Chinese copy names the 20 minute average and the one day, not the 80 minute total', async () => {
    await i18n.changeLanguage('zh-CN');
    try {
      const four = await render({ rows: [{ ...wednesday, ms: 80 * MINUTE }], since, start: from, end: to, today });
      const fourText = four.host.textContent;
      assert.ok(fourText.includes('每格是所选范围内该星期几、该小时的平均活跃时长，按范围内实际出现的那些天计算。'));
      assert.ok(fourText.includes('平均 20 分钟'));
      assert.ok(fourText.includes('涉及 4 天'));
      assert.equal(fourText.includes('1 小时 20 分钟'), false);
      assert.ok(fourText.includes('浅色平均 0 分钟，深色平均 20 分钟'));
      await four.unmount();
      const day = oct(7);
      const one = await render({ rows: [{ ...wednesday, ms: 20 * MINUTE }], since, start: day, end: oct(8), today: day });
      const oneText = one.host.textContent;
      assert.ok(oneText.includes('平均 20 分钟'));
      assert.ok(oneText.includes('涉及 1 天'));
      assert.equal(oneText.includes('1 小时 20 分钟'), false);
      await one.unmount();
    } finally {
      await i18n.changeLanguage('en');
    }
  });
});

test('the average line and the busiest list stay in the page when motion is reduced', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const charts = readFileSync(new URL('../src/charts.jsx', import.meta.url), 'utf8');
  const heatmap = charts.slice(charts.indexOf('export function Heatmap'), charts.indexOf('export function Timeline'));
  assert.match(heatmap, /id="heatmap-average"/);
  assert.match(heatmap, /className="heatmap-peaks"/);
  assert.doesNotMatch(heatmap, /sr-only|<button|onClick|onSelectSite/);
  assert.equal(css.includes('.heatmap-note{display:none'), false);
  assert.equal(css.includes('.heatmap-peaks{display:none'), false);
  const reduce = css.slice(css.indexOf('@media(prefers-reduced-motion:reduce)'));
  assert.equal(reduce.includes('heatmap-note'), false);
  assert.equal(reduce.includes('heatmap-peaks'), false);
});
