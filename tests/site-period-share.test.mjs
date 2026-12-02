process.env.TZ = 'America/New_York';

const { test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { IDBFactory, IDBKeyRange } = await import('fake-indexeddb');
const { commitTick, openLedger, readDomains, readHead } = await import('../src/ledger.mjs');
const { compareFromSnapshot, windowSiteShare, windowTotals } = await import('../src/ledger-view.mjs');
const { compareBlocks, customRange, presetRange, previousWindow } = await import('../src/range.mjs');
const { formatSharePoints, readSitePeriodShare, sitePeriodShareFromSnapshot, siteShareResult } = await import('../src/site-period-share.mjs');

const at = (month, day, hour = 0, minute = 0, second = 0) => new Date(2026, month - 1, day, hour, minute, second).getTime();
const MIN = 60_000;
const now = at(10, 19, 15, 20);
const today = presetRange('today', at(10, 19));

test('percentage points are a signed one-decimal difference, not a percent', () => {
  assert.equal(formatSharePoints(20), '+20.0');
  assert.equal(formatSharePoints(-20), '−20.0');
  assert.equal(formatSharePoints(0), '0.0');
  assert.equal(formatSharePoints(0.04), '0.0');
  assert.equal(formatSharePoints(Number.NaN), '—');
  assert.equal(formatSharePoints(20).includes('%'), false);
});

test('20 of 100 then 40 of 100 is +20 points, and equal time with a smaller total is still a share change', () => {
  const grown = siteShareResult({ siteMs: 40 * MIN, totalMs: 100 * MIN }, { siteMs: 20 * MIN, totalMs: 100 * MIN }, null);
  assert.equal(grown.status, 'ready');
  assert.equal(grown.points, 20);
  assert.equal(formatSharePoints(grown.points), '+20.0');
  assert.notEqual(grown.points, 100);

  const sameTime = siteShareResult({ siteMs: 40 * MIN, totalMs: 100 * MIN }, { siteMs: 40 * MIN, totalMs: 200 * MIN }, null);
  assert.equal(sameTime.previous.ms, sameTime.current.ms);
  assert.equal(sameTime.previous.ms, 40 * MIN);
  assert.equal((sameTime.previous.ms * 100) / sameTime.previous.total, 20);
  assert.equal((sameTime.current.ms * 100) / sameTime.current.total, 40);
  assert.equal(sameTime.points, 20);
});

test('a missing site in a recorded period is 0%, and a zero all-sites total is not a change', () => {
  const absent = siteShareResult({ siteMs: 40 * MIN, totalMs: 100 * MIN }, { siteMs: 0, totalMs: 100 * MIN }, null);
  assert.equal(absent.status, 'ready');
  assert.equal(absent.previous.ms, 0);
  assert.equal(absent.previous.total, 100 * MIN);
  assert.equal(absent.points, 40);

  const empty = siteShareResult({ siteMs: 40 * MIN, totalMs: 0 }, { siteMs: 40 * MIN, totalMs: 200 * MIN }, null);
  assert.equal(empty.status, 'empty');
  assert.equal(empty.points, undefined);
  assert.equal(empty.current.total, 0);
  assert.equal(empty.previous.total, 200 * MIN);

  const neither = siteShareResult({ siteMs: 0, totalMs: 0 }, { siteMs: 0, totalMs: 0 }, null);
  assert.equal(neither.status, 'empty');
  assert.equal(neither.points, undefined);
});

test('a previous period before recording started has no figures, and visit retention does not block the share', () => {
  const since = siteShareResult(null, null, 'since');
  assert.equal(since.status, 'since');
  assert.equal(since.previous, undefined);
  assert.equal(since.points, undefined);

  const early = siteShareResult(null, null, 'notStarted');
  assert.equal(early.status, 'empty');
  assert.equal(early.current, undefined);

  const later = at(11, 20, 15);
  const blocks = compareBlocks(previousWindow(customRange('2026-10-01', '2026-11-20'), later), { since: at(1, 1), now: later });
  assert.equal(blocks.ms, null);
  assert.equal(blocks.visits, 'retention');
  const share = siteShareResult({ siteMs: 40 * MIN, totalMs: 100 * MIN }, { siteMs: 20 * MIN, totalMs: 100 * MIN }, blocks.ms);
  assert.equal(share.points, 20);
});

test('the all-sites total ignores a site filter, including a merged www host', () => {
  const rows = {
    domains: [{ id: 1, host: 'www.a.test' }, { id: 2, host: 'b.test' }],
    days: [
      { date: '2026-10-11', domainId: 1, ms: 40 * MIN, visits: 1 },
      { date: '2026-10-11', domainId: 2, ms: 60 * MIN, visits: 1 },
    ],
    hours: [],
    visits: [],
  };
  const bounds = { start: at(10, 11), end: at(10, 12) };
  const share = windowSiteShare(rows, bounds, 'a.test');
  assert.equal(share.siteMs, 40 * MIN);
  assert.equal(share.totalMs, 100 * MIN);
  assert.deepEqual(windowTotals(rows, bounds, { site: 'a.test' }), { ms: 40 * MIN, visits: 1, sites: 1 });
  assert.equal(windowTotals(rows, bounds).ms, 100 * MIN);
});

const hourRows = {
  enabled: true,
  since: at(10, 1),
  visits: [],
  spans: [
    { domain: 'a.test', start: at(10, 18, 10), end: at(10, 18, 10, 20) },
    { domain: 'b.test', start: at(10, 18, 10, 20), end: at(10, 18, 11, 40) },
    { domain: 'a.test', start: at(10, 18, 15), end: at(10, 18, 15, 30) },
    { domain: 'a.test', start: at(10, 19, 9), end: at(10, 19, 9, 40) },
    { domain: 'b.test', start: at(10, 19, 9, 40), end: at(10, 19, 10, 40) },
    { domain: 'a.test', start: at(10, 19, 15), end: at(10, 19, 15, 25) },
  ],
};

test('a range that includes today stops both periods at the current hour and keeps the all-sites denominator', () => {
  const share = sitePeriodShareFromSnapshot(hourRows, { ...today, focus: 'a.test' }, 'a.test', now);
  assert.equal(share.window.cutoff, at(10, 19, 15));
  assert.equal(share.share.status, 'ready');
  assert.equal(share.share.previous.ms, 20 * MIN);
  assert.equal(share.share.previous.total, 100 * MIN);
  assert.equal(share.share.current.ms, 40 * MIN);
  assert.equal(share.share.current.total, 100 * MIN);
  assert.equal(share.share.points, 20);
  assert.notEqual(share.share.current.total, share.share.current.ms);

  const kpi = compareFromSnapshot(hourRows, { ...today, focus: 'a.test' }, now);
  assert.equal(kpi.summary.ms.percent, 100);
  assert.equal(kpi.summary.ms.diff, 20 * MIN);
  const unfiltered = compareFromSnapshot(hourRows, today, now);
  assert.equal(unfiltered.summary.ms.diff, 0);
});

test('equal active time can still move from 20% of all sites to 40%', () => {
  const data = {
    enabled: true,
    since: at(10, 1),
    visits: [],
    spans: [
      { domain: 'a.test', start: at(10, 10, 9), end: at(10, 10, 9, 40) },
      { domain: 'b.test', start: at(10, 10, 10), end: at(10, 10, 12, 40) },
      { domain: 'a.test', start: at(10, 11, 9), end: at(10, 11, 9, 40) },
      { domain: 'b.test', start: at(10, 11, 10), end: at(10, 11, 11) },
    ],
  };
  const share = sitePeriodShareFromSnapshot(data, customRange('2026-10-11', '2026-10-11'), 'a.test', now);
  assert.equal(share.window.cutoff, null);
  assert.equal(share.share.previous.ms, 40 * MIN);
  assert.equal(share.share.current.ms, 40 * MIN);
  assert.equal(share.share.previous.total, 200 * MIN);
  assert.equal(share.share.current.total, 100 * MIN);
  assert.equal(share.share.points, 20);
});

test('a site that is absent from a recorded period is 0% when other sites have time', () => {
  const data = {
    enabled: true,
    since: at(10, 1),
    visits: [],
    spans: [
      { domain: 'b.test', start: at(10, 12, 9), end: at(10, 12, 10, 40) },
      { domain: 'a.test', start: at(10, 13, 9), end: at(10, 13, 9, 40) },
      { domain: 'b.test', start: at(10, 13, 10), end: at(10, 13, 11) },
    ],
  };
  const share = sitePeriodShareFromSnapshot(data, customRange('2026-10-13', '2026-10-13'), 'a.test', now).share;
  assert.equal(share.status, 'ready');
  assert.equal(share.previous.ms, 0);
  assert.equal(share.previous.total, 100 * MIN);
  assert.equal(share.points, 40);
});

test('a zero all-sites total, a period before recording, and the first hour of today are not share changes', () => {
  const quiet = {
    enabled: true,
    since: at(10, 1),
    visits: [],
    spans: [{ domain: 'a.test', start: at(10, 14, 9), end: at(10, 14, 9, 40) }],
  };
  const empty = sitePeriodShareFromSnapshot(quiet, customRange('2026-10-15', '2026-10-15'), 'a.test', now);
  assert.equal(empty.window.cutoff, null);
  assert.equal(empty.share.status, 'empty');
  assert.equal(empty.share.current.total, 0);
  assert.equal(empty.share.previous.total, 40 * MIN);
  assert.equal(empty.share.points, undefined);

  const fresh = sitePeriodShareFromSnapshot({ ...hourRows, since: at(10, 19, 8) }, today, 'a.test', now);
  assert.equal(fresh.share.status, 'since');
  assert.equal(fresh.share.current, undefined);

  const early = sitePeriodShareFromSnapshot(hourRows, today, 'a.test', at(10, 19, 0, 20));
  assert.equal(early.share.status, 'empty');
  assert.equal(early.share.current, undefined);
  assert.equal(early.window.cutoff, at(10, 19));
});

const ledger = () => openLedger({ indexedDB: new IDBFactory(), IDBKeyRange });
const tick = async (db, args) => commitTick(db, { expect: await readHead(db), cursor: null, span: null, visit: null, ...args });

test('readSitePeriodShare uses the stored hour cut and ignores a focus filter', async () => {
  const db = ledger();
  await tick(db, { now: at(10, 1, 8) });
  const span = (domain, start, minutes) => tick(db, { now: start + minutes * MIN, span: { domain, start, end: start + minutes * MIN } });
  await span('a.test', at(10, 18, 10), 20);
  await span('b.test', at(10, 18, 10, 20), 80);
  await span('a.test', at(10, 18, 15), 30);
  await span('a.test', at(10, 19, 9), 40);
  await span('b.test', at(10, 19, 9, 40), 60);
  await span('a.test', at(10, 19, 15), 25);
  const head = await readHead(db);
  const domains = await readDomains(db);
  const days = await db.days.toArray();
  const share = await readSitePeriodShare(db, {
    range: { ...today, focus: 'a.test' },
    site: 'a.test',
    now,
    since: head.state.since,
    domains,
    days,
    segment: { domain: 'a.test', start: at(10, 19, 14, 50), end: at(10, 19, 15, 10) },
  });
  assert.equal(share.window.cutoff, at(10, 19, 15));
  assert.equal(share.share.previous.ms, 20 * MIN);
  assert.equal(share.share.previous.total, 100 * MIN);
  assert.equal(share.share.current.ms, 50 * MIN);
  assert.equal(share.share.current.total, 110 * MIN);
  assert.equal(share.share.status, 'ready');

  const blocked = await readSitePeriodShare(db, {
    range: today,
    site: 'a.test',
    now,
    since: at(10, 19, 8),
    domains,
    days,
    segment: null,
  });
  assert.equal(blocked.share.status, 'since');
  assert.equal(blocked.share.points, undefined);
});
