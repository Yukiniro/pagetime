process.env.TZ = 'America/New_York';

const { after, before, test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { createServer } = await import('vite');
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { parseHTML } = await import('linkedom');
const { fileURLToPath } = await import('node:url');
const { midnight } = await import('../src/model.mjs');
const { presetRange, previousWindow } = await import('../src/range.mjs');
const { siteShareResult } = await import('../src/site-period-share.mjs');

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

const previousGlobals = {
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
const now = new Date(2026, 9, 19, 15, 20).getTime();
const today = midnight(now);

function shareFor(current, previous, block = null) {
  return {
    window: previousWindow(presetRange('today', today), now),
    share: siteShareResult(current, previous, block),
  };
}

const grown = shareFor({ siteMs: 40 * minute, totalMs: 100 * minute }, { siteMs: 20 * minute, totalMs: 100 * minute });
const sameTime = shareFor({ siteMs: 40 * minute, totalMs: 100 * minute }, { siteMs: 40 * minute, totalMs: 200 * minute });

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
    cacheDir: '/tmp/pagetime-period-share-vite',
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true },
    appType: 'custom',
    ssr: { external: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react-i18next', 'i18next', 'i18next-browser-languagedetector'] },
  });
  ({ SiteDetailPanel } = await server.ssrLoadModule('/src/site-detail-panel.jsx'));
});

after(async () => {
  await server?.close();
  for (const [key, value] of Object.entries(previousGlobals)) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  }
});

function mount() {
  const host = window.document.createElement('div');
  window.document.body.append(host);
  return { host, root: createRoot(host) };
}

const actions = {
  busy: false,
  listField: 'ignored',
  alreadyListed: false,
  scopeHost: 'a.test',
  listLimit: false,
  onListAdd() {},
  onViewVisits() {},
  onDelete() {},
};

function props(extra = {}) {
  return {
    siteKey: 'a.test',
    row: { domain: 'a.test', ms: 50 * minute, visits: 2, hosts: [{ domain: 'a.test', ms: 50 * minute }] },
    detail: null,
    sessions: [],
    now,
    day: today,
    dayCount: 1,
    rangeLabel: 'Today',
    rangeTotal: 100 * minute,
    periodShare: grown,
    onSelectDay() {},
    ...actions,
    ...extra,
  };
}

async function render(extra) {
  const view = mount();
  await React.act(async () => { view.root.render(React.createElement(SiteDetailPanel, props(extra))); });
  return view;
}

async function unmount(view) {
  await React.act(async () => { view.root.unmount(); });
  view.host.remove();
}

function textOf(view, selector) {
  return view.host.querySelector(selector)?.textContent ?? '';
}

async function openCompare(view) {
  const button = view.host.querySelector('.period-share-toggle');
  assert.equal(button?.tagName, 'BUTTON');
  await React.act(async () => { button.click(); });
}

test('the comparison stays collapsed and the live share is not the cut figure', async () => {
  const view = await render();
  try {
    const button = view.host.querySelector('.period-share-toggle');
    assert.equal(button.tagName, 'BUTTON');
    assert.equal(button.getAttribute('aria-expanded'), 'false');
    assert.equal(button.textContent, 'vs previous period');
    assert.equal(view.host.querySelector('#period-share-panel'), null);
    assert.equal(textOf(view, '.detail-range'), 'Today');
    assert.equal(textOf(view, '[data-share="all"] strong'), '50.0%');
    assert.equal(view.host.textContent.includes('As of'), false);
    assert.equal(view.host.textContent.includes('percentage points'), false);
  } finally {
    await unmount(view);
  }
});

test('20 of 100 then 40 of 100 reads 20.0% → 40.0% and +20.0 percentage points', async () => {
  const view = await render();
  try {
    await openCompare(view);
    assert.equal(view.host.querySelector('.period-share-toggle').getAttribute('aria-expanded'), 'true');
    const panel = view.host.querySelector('#period-share-panel');
    assert.equal(panel.textContent.includes('As of'), true);
    assert.equal(panel.textContent.includes('15:00'), true);
    assert.equal(textOf(view, '.detail-range').includes('As of'), false);
    assert.equal(view.host.querySelector('#period-share-panel [data-share="all"]'), null);
    assert.equal(textOf(view, '[data-share="all"] strong'), '50.0%');
    assert.equal(textOf(view, '[data-period-share="previous"] strong'), '20 min');
    assert.equal(textOf(view, '[data-period-share="current"] strong'), '40 min');
    assert.equal(textOf(view, '[data-period-share="previous-share"]'), '20.0%');
    assert.equal(textOf(view, '[data-period-share="current-share"]'), '40.0%');
    assert.equal(textOf(view, '[data-period-share="change"]'), '20.0% → 40.0%');
    assert.equal(textOf(view, '[data-period-share="points"]'), '+20.0 percentage points');
    assert.equal(textOf(view, '[data-period-share="points"]').includes('%'), false);
    assert.equal(panel.textContent.includes('+100%'), false);
    assert.equal(panel.textContent.includes('+20%'), false);
    assert.equal(panel.textContent.includes('better'), false);
    assert.equal(panel.textContent.includes('worse'), false);
    const points = view.host.querySelector('[data-period-share="points"]');
    assert.equal(points.className.includes('destructive'), false);
    await React.act(async () => { view.host.querySelector('.period-share-toggle').click(); });
    assert.equal(view.host.querySelector('#period-share-panel'), null);
  } finally {
    await unmount(view);
  }
});

test('unchanged time still shows the share moving from 20.0% to 40.0%', async () => {
  const view = await render({ periodShare: sameTime });
  try {
    await openCompare(view);
    const previous = view.host.querySelector('[data-period-share="previous"]');
    const current = view.host.querySelector('[data-period-share="current"]');
    assert.equal(previous.querySelector('strong').textContent, '40 min');
    assert.equal(current.querySelector('strong').textContent, '40 min');
    assert.equal(textOf(view, '[data-period-share="previous-share"]'), '20.0%');
    assert.equal(textOf(view, '[data-period-share="current-share"]'), '40.0%');
    assert.equal(textOf(view, '[data-period-share="points"]'), '+20.0 percentage points');
    assert.notEqual(textOf(view, '[data-period-share="current-share"]'), '100.0%');
  } finally {
    await unmount(view);
  }
});

test('a missing site reads 0%, and a zero total or an unrecorded previous period reads a dash and one sentence', async () => {
  const absent = await render({
    periodShare: shareFor({ siteMs: 40 * minute, totalMs: 100 * minute }, { siteMs: 0, totalMs: 100 * minute }),
  });
  try {
    await openCompare(absent);
    assert.equal(textOf(absent, '[data-period-share="previous-share"]'), '0%');
    assert.notEqual(textOf(absent, '[data-period-share="previous-share"]'), '0.0%');
    assert.equal(textOf(absent, '[data-period-share="points"]'), '+40.0 percentage points');
  } finally {
    await unmount(absent);
  }

  const empty = await render({
    periodShare: shareFor({ siteMs: 0, totalMs: 0 }, { siteMs: 40 * minute, totalMs: 200 * minute }),
  });
  try {
    await openCompare(empty);
    assert.equal(textOf(empty, '[data-period-share="change"]'), '—');
    assert.equal(textOf(empty, '[data-period-share="reason"]'), 'One of these periods has no active time.');
    assert.equal(empty.host.querySelectorAll('[data-period-share="reason"]').length, 1);
    assert.equal(empty.host.querySelector('[data-period-share="points"]'), null);
    assert.equal(textOf(empty, '[data-period-share="current-share"]'), '—');
    assert.equal(textOf(empty, '[data-period-share="previous-share"]'), '20.0%');
    assert.equal(empty.host.textContent.includes('NaN'), false);
    assert.equal(empty.host.textContent.includes('+100%'), false);
  } finally {
    await unmount(empty);
  }

  const since = await render({ periodShare: shareFor(null, null, 'since') });
  try {
    await openCompare(since);
    assert.equal(textOf(since, '[data-period-share="change"]'), '—');
    assert.equal(textOf(since, '[data-period-share="reason"]'), 'The previous period starts before the first recorded day.');
    assert.equal(since.host.querySelector('[data-period-share="previous"]'), null);
    assert.equal(since.host.querySelector('[data-period-share="points"]'), null);
    assert.equal(textOf(since, '[data-share="all"] strong'), '50.0%');
  } finally {
    await unmount(since);
  }
});

test('without a comparison result the section is absent, and another site starts collapsed', async () => {
  const view = await render({ periodShare: null });
  try {
    assert.equal(view.host.querySelector('.period-share'), null);
    assert.equal(textOf(view, '[data-share="all"] strong'), '50.0%');
  } finally {
    await unmount(view);
  }

  const open = await render();
  try {
    await openCompare(open);
    assert.equal(open.host.querySelector('#period-share-panel') == null, false);
    await React.act(async () => { open.root.render(React.createElement(SiteDetailPanel, props({ siteKey: 'b.test' }))); });
    assert.equal(open.host.querySelector('.period-share-toggle').getAttribute('aria-expanded'), 'false');
    assert.equal(open.host.querySelector('#period-share-panel'), null);
  } finally {
    await unmount(open);
  }
});
