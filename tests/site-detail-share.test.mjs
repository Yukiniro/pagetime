process.env.TZ = 'America/New_York';

const { after, before, test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const { createServer } = await import('vite');
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { parseHTML } = await import('linkedom');
const { fileURLToPath } = await import('node:url');
const { addDays, midnight } = await import('../src/model.mjs');
const { formatSiteShare } = await import('../src/site-ledger.mjs');

const { window } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>');
const memory = new Map([['pagetime-language', 'en']]);
const localStorage = {
  getItem: key => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => memory.set(String(key), String(value)),
  removeItem: key => memory.delete(key),
  clear: () => memory.clear(),
  key: index => [...memory.keys()][index] ?? null,
  get length() { return memory.size; },
};
window.localStorage = localStorage;
const pageLocation = {
  protocol: 'http:',
  href: 'http://127.0.0.1:4174/',
  hostname: '127.0.0.1',
  host: '127.0.0.1:4174',
  origin: 'http://127.0.0.1:4174',
  pathname: '/',
  search: '',
  hash: '',
};
window.location = pageLocation;

const previous = {
  window: globalThis.window,
  document: globalThis.document,
  HTMLElement: globalThis.HTMLElement,
  Element: globalThis.Element,
  Node: globalThis.Node,
  location: globalThis.location,
  localStorage: globalThis.localStorage,
  getComputedStyle: globalThis.getComputedStyle,
  ResizeObserver: globalThis.ResizeObserver,
  IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
};

let server;
let SiteDetailPanel;

const minute = 60_000;
const now = new Date(2026, 9, 22, 16).getTime();
const today = midnight(now);
const allSites = 100 * minute;
const siteMs = 40 * minute;
const hostMs = 10 * minute;

const row = {
  domain: 'example.com',
  ms: siteMs,
  visits: 4,
  hosts: [
    { domain: 'example.com', ms: siteMs - hostMs },
    { domain: 'm.example.com', ms: hostMs },
  ],
};

const detail = {
  hourDays: 1,
  days: [{ at: today, ms: siteMs, recorded: true }],
  hours: Array.from({ length: 24 }, (_, hour) => ({ hour, ms: hour === 9 ? hostMs : 0 })),
};

const sessions = [
  { domain: 'm.example.com', site: 'example.com', start: today + 9 * 3_600_000, end: today + 9 * 3_600_000 + hostMs },
];

before(async () => {
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.HTMLElement = window.HTMLElement;
  globalThis.Element = window.Element;
  globalThis.Node = window.Node;
  globalThis.location = pageLocation;
  globalThis.localStorage = localStorage;
  globalThis.getComputedStyle = () => ({ fontFamily: 'Test Font' });
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  };
  window.Element.prototype.getAnimations = () => [];
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const react = (await import('@vitejs/plugin-react')).default;
  server = await createServer({
    configFile: false,
    root: fileURLToPath(new URL('../', import.meta.url)),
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
    cacheDir: '/tmp/pagetime-detail-share-vite',
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true },
    appType: 'custom',
    ssr: { external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-i18next', 'i18next', 'i18next-browser-languagedetector'] },
  });
  ({ SiteDetailPanel } = await server.ssrLoadModule('/src/site-detail-panel.jsx'));
});

after(async () => {
  await server?.close();
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  }
});

function mount() {
  const host = window.document.createElement('div');
  window.document.body.append(host);
  return { host, root: createRoot(host) };
}

async function render(props) {
  const view = mount();
  await React.act(async () => { view.root.render(React.createElement(SiteDetailPanel, props)); });
  return view;
}

async function unmount(view) {
  await React.act(async () => { view.root.unmount(); });
  view.host.remove();
}

function text(view) {
  return view.host.textContent;
}

function shareText(view) {
  return view.host.querySelector('[data-share="all"] strong').textContent;
}

const actions = {
  busy: false,
  listField: 'ignored',
  alreadyListed: false,
  scopeHost: 'example.com',
  listLimit: false,
  onListAdd() {},
  onViewVisits() {},
  onDelete() {},
};

const panelProps = {
  siteKey: 'example.com',
  row,
  detail,
  sessions,
  now,
  day: today,
  dayCount: 1,
  rangeLabel: 'Today',
  rangeTotal: allSites,
  onSelectDay() {},
  ...actions,
};

test('the ledger share and the detail share use one formatter', () => {
  assert.equal(formatSiteShare(siteMs, allSites), '40.0%');
  assert.equal(formatSiteShare(hostMs, siteMs), '25.0%');
  assert.equal(formatSiteShare(siteMs, 0), '—');
  assert.equal(formatSiteShare(0, allSites), '0%');
  assert.equal(formatSiteShare(siteMs, siteMs), '100.0%');
});

test('40 minutes of a 100-minute range is 40.0% of all sites and the 10-minute host is 25% within the site', async () => {
  const view = await render(panelProps);
  const body = text(view);
  assert.equal(view.host.querySelector('.detail-range').textContent, 'Today');
  assert.equal(shareText(view), '40.0%');
  assert.equal(body.includes('Share of all sites'), true);
  assert.equal(body.includes('40 min'), true);
  assert.equal(body.includes('100.0%'), false);
  assert.equal(body.includes('100%'), false);
  const allAt = body.indexOf('Share of all sites');
  const withinAt = body.indexOf('Within this site');
  const hostAt = body.indexOf('m.example.com, 10 min, 25% of this site');
  const sessionsAt = body.indexOf("Today's active sessions");
  const visitsAt = body.indexOf('View visits');
  assert.equal(allAt >= 0 && withinAt > allAt && hostAt > withinAt && sessionsAt > hostAt && visitsAt > sessionsAt, true);
  assert.equal(body.includes('Share of this site'), true);
  assert.equal(body.includes('Subdomain breakdown'), false);
  assert.equal(body.includes('View visits'), true);
  assert.equal(body.includes("Delete this site's records"), true);
  assert.equal(body.includes('Stop recording this site'), true);
  await unmount(view);
});

test('a full-range denominator stays 40.0% when the open site is the only filtered row', async () => {
  const view = await render(panelProps);
  assert.equal(shareText(view), formatSiteShare(siteMs, allSites));
  assert.equal(shareText(view) === formatSiteShare(siteMs, siteMs), false);
  await unmount(view);
});

test('the whole range reads 100.0% and an empty range reads a dash', async () => {
  const only = await render({ ...panelProps, rangeTotal: siteMs });
  assert.equal(shareText(only), '100.0%');
  await unmount(only);

  const empty = await render({ ...panelProps, rangeTotal: 0 });
  assert.equal(shareText(empty), '—');
  assert.equal(text(empty).includes('100'), false);
  assert.equal(text(empty).includes('NaN'), false);
  await unmount(empty);

  const visitsOnly = await render({
    ...panelProps,
    rangeTotal: allSites,
    row: { ...row, ms: 0, hosts: row.hosts.map(host => ({ ...host, ms: 0 })) },
  });
  assert.equal(shareText(visitsOnly), '0%');
  await unmount(visitsOnly);
});

test('a multi-day detail keeps the share and omits the session list', async () => {
  const view = await render({ ...panelProps, dayCount: 7, rangeLabel: 'Last 7 days' });
  const body = text(view);
  assert.equal(view.host.querySelector('.detail-range').textContent, 'Last 7 days');
  assert.equal(shareText(view), '40.0%');
  assert.equal(view.host.querySelector('.session-list') === null, true);
  assert.equal(body.includes("Today's active sessions"), false);
  assert.equal(body.includes('Within this site'), true);
  assert.equal(body.indexOf('Share of all sites') < body.indexOf('View visits'), true);
  await unmount(view);
});

test('the sheet uses the unfiltered range total', () => {
  const app = readFileSync(new URL('../src/app.jsx', import.meta.url), 'utf8');
  const sheet = app.slice(app.indexOf('<SiteDetailSheet'), app.indexOf('</TooltipProvider>'));
  assert.match(sheet, /rangeLabel=\{chip\}/);
  assert.match(sheet, /rangeTotal=\{stats\?\.ms \?\? 0\}/);
  assert.doesNotMatch(sheet, /focusSummary/);
  const panel = readFileSync(new URL('../src/site-detail-panel.jsx', import.meta.url), 'utf8');
  assert.match(panel, /formatSiteShare\(row\?\.ms \|\| 0, rangeTotal\)/);
  assert.match(panel, /siteMs=\{row\?\.ms \|\| 0\}/);
  const charts = readFileSync(new URL('../src/charts.jsx', import.meta.url), 'utf8');
  assert.match(charts, /siteMs>0\?siteMs:hosts\.reduce/);
});
