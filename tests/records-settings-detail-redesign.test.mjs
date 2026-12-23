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
import { addDays, dateKey, midnight } from '../src/model.mjs';

const now = new Date(2026, 11, 12, 18, 0, 0).getTime();
const today = midnight(now);
const at = (hour, minute = 0) => {
  const date = new Date(today);
  date.setHours(hour, minute, 0, 0);
  return date.getTime();
};

test('the redesign keeps visits, settings, and the drawer on the shared tokens', () => {
  const pages = readFileSync(new URL('../src/pages.css', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../src/app.jsx', import.meta.url), 'utf8');
  const panel = readFileSync(new URL('../src/site-detail-panel.jsx', import.meta.url), 'utf8');
  const records = readFileSync(new URL('../src/visit-records.jsx', import.meta.url), 'utf8');
  assert.match(pages, /max-width:\s*680px/);
  assert.match(pages, /min\(360px,\s*92%\)/);
  assert.match(pages, /280ms/);
  assert.match(pages, /#F3F5F8/);
  assert.match(pages, /prefers-reduced-motion:\s*reduce/);
  assert.match(pages, /border-radius:\s*12px/);
  assert.match(app, /VisitSiteFilter/);
  assert.match(app, /settings-page/);
  assert.match(app, /<Seg /);
  assert.match(app, /settings\.group\.recording/);
  assert.match(records, /records-hour-block/);
  assert.match(records, /records-dot/);
  assert.match(panel, /detail-figure/);
  assert.match(panel, /detail-hour-bar/);
  assert.match(panel, /detail-panel-btn/);
  assert.doesNotMatch(panel, /\bHourChart\b/);
  const overview = app.slice(app.indexOf("page === 'overview'"), app.indexOf("page === 'records'"));
  assert.doesNotMatch(overview, /VisitSiteFilter|settings-page/);
});

describe('visit rows, site capsules, and the detail hour bars', { concurrency: 1 }, () => {
  const { window } = parseHTML('<!doctype html><html><body></body></html>');
  const store = new Map([['pagetime-language', 'en']]);
  window.localStorage = {
    getItem: key => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key),
  };
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const previous = {
    window: globalThis.window,
    document: globalThis.document,
    HTMLElement: globalThis.HTMLElement,
    Element: globalThis.Element,
    Node: globalThis.Node,
    localStorage: globalThis.localStorage,
    getComputedStyle: globalThis.getComputedStyle,
    ResizeObserver: globalThis.ResizeObserver,
    matchMedia: globalThis.matchMedia,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };
  let server;
  let VisitDayTable;
  let VisitSiteFilter;
  let SiteDetailPanel;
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
    globalThis.matchMedia = window.matchMedia;
    globalThis.requestAnimationFrame = callback => setTimeout(callback, 0);
    globalThis.cancelAnimationFrame = id => clearTimeout(id);
    window.Element.prototype.getAnimations = () => [];
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    server = await createServer({
      configFile: false,
      root: rootDir,
      plugins: [react(), {
        name: 'stub-echarts-parts',
        resolveId(id) {
          if (id === 'echarts/core' || id === 'echarts/charts' || id === 'echarts/components' || id === 'echarts/renderers') return `\0${id}`;
        },
        load(id) {
          if (id === '\0echarts/core') return 'export function init(){return {setOption(){},on(){},off(){},dispose(){},resize(){},getZr(){return {on(){},off(){}}}};} export function use(){}';
          if (id === '\0echarts/charts') return 'export const BarChart = {}; export const CustomChart = {}; export const HeatmapChart = {};';
          if (id === '\0echarts/components') return 'export const GridComponent = {}; export const TooltipComponent = {}; export const VisualMapComponent = {};';
          if (id === '\0echarts/renderers') return 'export const CanvasRenderer = {};';
        },
      }],
      resolve: { alias: { '@app': path.join(rootDir, 'src'), 'echarts/core': path.join(rootDir, 'tests/helpers/echarts-click-mock.mjs') } },
      optimizeDeps: { noDiscovery: true },
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
      ssr: { external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-i18next', 'i18next', 'i18next-browser-languagedetector'] },
    });
    ({ VisitDayTable, VisitSiteFilter } = await server.ssrLoadModule('/src/visit-records.jsx'));
    ({ SiteDetailPanel } = await server.ssrLoadModule('/src/site-detail-panel.jsx'));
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

  test('a day lists hour groups and a site capsule can be chosen', async () => {
    const rows = [
      { domain: 'www.github.com', site: 'github.com', at: at(15, 4) },
      { domain: 'news.example', site: 'news.example', at: at(14, 10) },
    ];
    const opened = [];
    const chosen = [];
    const table = await render(React.createElement(VisitDayTable, {
      visits: rows,
      onOpen: domain => opened.push(domain),
      hourRows: [
        { date: dateKey(today), hour: 15, ms: 120_000, site: 'github.com' },
        { date: dateKey(today), hour: 14, ms: 60_000, site: 'news.example' },
      ],
    }));
    const filter = await render(React.createElement(VisitSiteFilter, {
      sites: ['github.com', 'news.example'],
      selected: 'github.com',
      onSelect: name => chosen.push(name),
    }));
    try {
      assert.equal(table.host.querySelector('[data-day]')?.getAttribute('data-day'), dateKey(today));
      assert.deepEqual([...table.host.querySelectorAll('[data-hour]')].map(node => node.getAttribute('data-hour')), ['15', '14']);
      assert.equal(table.host.querySelectorAll('.records-row').length, 2);
      assert.equal(table.host.querySelector('.records-hour-total')?.textContent.includes('min') || table.host.querySelector('.records-hour-total')?.textContent.includes('Under'), true);
      const row = table.host.querySelector('.records-row');
      await React.act(async () => { row.click(); });
      assert.deepEqual(opened, ['github.com']);
      const all = [...filter.host.querySelectorAll('.records-site')].find(node => node.textContent === 'All');
      const github = [...filter.host.querySelectorAll('.records-site')].find(node => node.textContent === 'github.com');
      assert.equal(all.getAttribute('aria-pressed'), 'false');
      assert.equal(github.getAttribute('aria-pressed'), 'true');
      await React.act(async () => { github.click(); });
      assert.deepEqual(chosen, ['']);
    } finally {
      await table.unmount();
      await filter.unmount();
    }
  });

  test('the detail first screen keeps the share landmark and 24 hour bars', async () => {
    const view = await render(React.createElement(SiteDetailPanel, {
      siteKey: 'github.com',
      row: { domain: 'github.com', ms: 40 * 60_000, visits: 3, hosts: [{ domain: 'github.com', ms: 40 * 60_000 }] },
      detail: {
        hourDays: 1,
        days: [{ at: today, ms: 40 * 60_000, recorded: true }],
        hours: Array.from({ length: 24 }, (_, hour) => ({ hour, ms: hour === 10 ? 40 * 60_000 : 0 })),
      },
      sessions: [{ domain: 'github.com', site: 'github.com', start: at(10), end: at(10, 40) }],
      day: today,
      now,
      dayCount: 1,
      rangeLabel: 'Today',
      rangeTotal: 100 * 60_000,
      onSelectDay() {},
      busy: false,
      listField: 'ignored',
      alreadyListed: false,
      scopeHost: 'github.com',
      listLimit: false,
      onListAdd() {},
      onViewVisits() {},
      onDelete() {},
    }));
    try {
      assert.equal(view.host.querySelector('.detail-range')?.textContent, 'Today');
      assert.equal(view.host.querySelector('.detail-figure') == null, false);
      assert.equal(view.host.querySelector('[data-share="all"] strong')?.textContent, '40.0%');
      assert.equal(view.host.querySelectorAll('.detail-hour-bar').length, 24);
      assert.equal(view.host.querySelectorAll('.detail-hour-bar.is-peak').length, 1);
      assert.equal(view.host.querySelector('.detail-hour-ticks')?.textContent, '06121823');
      assert.equal(view.host.textContent.includes('View visits'), true);
      assert.equal(view.host.textContent.includes("Delete this site's records"), true);
      assert.equal(view.host.querySelector('.detail-panel-btn') == null, false);
    } finally {
      await view.unmount();
    }
  });
});
