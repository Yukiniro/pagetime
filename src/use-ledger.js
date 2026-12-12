import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { isExtension, watchLedgerError } from './data.js';
import { daysBetween, hoursBetween, openLedger, readDomains, readEarliestRecordedRows, readHead, recentVisits, siteDays, siteHours, spansBetween } from './ledger.mjs';
import { readComparison } from './compare.mjs';
import { compareFromSnapshot, detailSeriesArgs, siteSeries, siteSeriesFromSnapshot, VISIT_LIST_LIMIT, viewFromLedger, viewFromSnapshot } from './ledger-view.mjs';
import { readSitePeriodShare, sitePeriodShareFromSnapshot } from './site-period-share.mjs';
import { addDays, dateKey, openCredit } from './model.mjs';
import { customRangeSince, timelineDay, trendWindow } from './range.mjs';
import { siteOf } from './site.mjs';

let db;

// Re-runs whenever the background commits a change to a range this query read. The dashboard never writes.
function useExtensionLedger(range) {
  const [attempt, setAttempt] = useState(0);
  const [marker, setMarker] = useState();
  useEffect(() => watchLedgerError(setMarker), []);
  // Date-range refetches keep the previous result until IndexedDB answers. The key marks that result stale.
  const rangeKey = `${range.start}|${range.end}|${range.hour ?? ''}|${attempt}`;
  const result = useLiveQuery(async () => {
    try {
      db ??= openLedger();
      const { browser } = await import('wxt/browser');
      const [domains, head, stored] = await Promise.all([readDomains(db), readHead(db), browser.storage.session.get('session')]);
      const ids = new Set(domains.filter(row => range.site ? siteOf(row.host) === range.site : row.host.includes(range.search)).map(row => row.id));
      const cursor = head.cursor?.session === stored.session ? head.cursor : null;
      const now = Date.now();
      const displayFrom = dateKey(range.start);
      const displayTo = dateKey(addDays(range.end, -1));
      // A single day keeps a 7-day trend ending on that day. A longer range charts itself.
      // Extra trend rows stay out of the main view, so rankings and visits keep the selected range.
      // `focus` limits the bars to one merged site. It does not change the visit list or ranking totals.
      const trend = trendWindow(range, range.today);
      const chartDay = timelineDay(range, range.today);
      const fetchFrom = dateKey(Math.min(range.start, trend.start, range.today));
      const fetchTo = dateKey(Math.max(addDays(range.end, -1), addDays(trend.end, -1), range.today));
      const [allDays, hours, spans, visits] = await Promise.all([
        daysBetween(db, fetchFrom, fetchTo),
        hoursBetween(db, displayFrom, displayTo),
        spansBetween(db, chartDay, addDays(chartDay, 1)),
        recentVisits(db, range.start, range.end, ids, VISIT_LIST_LIMIT, range.hour),
      ]);
      const rows = {
        state: head.state,
        domains,
        days: allDays,
        hours,
        spans,
        visits,
        cursor,
        lastEnd: head.lastEnd,
      };
      const detailIds = range.detail ? domains.filter(row => siteOf(row.host) === range.detail).map(row => row.id) : [];
      // Daily bars follow the trend tab. Hour buckets stay on the selected range.
      const detailArgs = range.detail ? detailSeriesArgs(range, now) : null;
      const [detailDays, detailHours] = detailArgs ? await Promise.all([
        Promise.all(detailIds.map(id => siteDays(db, id, detailArgs.dayFrom, detailArgs.dayTo))),
        Promise.all(detailIds.map(id => siteHours(db, id, displayFrom, displayTo))),
      ]) : [[], []];
      const trendDays = viewFromLedger({
        ...rows,
        days: allDays,
        hours: [],
        visits: [],
      }, {
        start: trend.start,
        end: trend.end,
        today: range.today,
        search: '',
        site: range.focus || '',
        now,
      }).days;
      const segment = (head.state?.enabled ?? true) ? openCredit(cursor, head.lastEnd, now) : null;
      const since = head.state?.since ?? now;
      const compare = await readComparison(db, { range, now, since, domains, days: allDays, segment });
      const periodShare = range.detail
        ? await readSitePeriodShare(db, { range, site: range.detail, now, since, domains, days: allDays, segment })
        : null;
      // When the recording start is missing, the custom-range bound is the earliest stored local day.
      const recordingSince = head.state?.since;
      const rangeSince = customRangeSince(
        recordingSince,
        Number.isFinite(recordingSince) ? undefined : await readEarliestRecordedRows(db),
        now,
      );
      return {
        rangeKey,
        compare,
        periodShare,
        rangeSince,
        view: viewFromLedger(rows, { ...range, now }),
        trendDays,
        detail: detailArgs ? siteSeries({
          domains, days: detailDays.flat(), hours: detailHours.flat(), state: head.state, cursor, lastEnd: head.lastEnd,
        }, detailArgs) : null,
        detailSite: range.detail || '',
      };
    } catch (error) {
      console.error('PageTime could not read the ledger', error);
      return { rangeKey, error: 'read' };
    }
  }, [range.start, range.end, range.today, range.search, range.site, range.detail, range.focus, range.hour, attempt]);
  const settled = result?.rangeKey === rangeKey;
  return {
    view: result?.view,
    compare: result?.compare,
    periodShare: result?.periodShare ?? null,
    rangeSince: result?.rangeSince,
    trendDays: result?.trendDays,
    detail: result?.detail ?? null,
    detailSite: result?.detailSite ?? '',
    pending: !settled,
    error: (settled ? result?.error : undefined) ?? (marker ? 'save' : undefined),
    apply() {},
    retry: () => setAttempt(n => n + 1),
  };
}

function usePreviewLedger(range) {
  const [data, setData] = useState(null);
  const now = Date.now();
  const trend = trendWindow(range, range.today);
  return {
    rangeSince: data ? customRangeSince(data.since, data, now) : undefined,
    view: data ? viewFromSnapshot(data, range) : undefined,
    compare: data ? compareFromSnapshot(data, range, now) : undefined,
    periodShare: data && range.detail ? sitePeriodShareFromSnapshot(data, range, range.detail, now) : null,
    trendDays: data ? viewFromSnapshot(data, { start: trend.start, end: trend.end, today: range.today, site: range.focus || '' }).days : undefined,
    detail: data && range.detail ? siteSeriesFromSnapshot(data, detailSeriesArgs(range, now)) : null,
    detailSite: range.detail || '',
    pending: !data,
    error: undefined,
    apply: setData,
    retry() {},
  };
}

export const useLedger = isExtension ? useExtensionLedger : usePreviewLedger;
