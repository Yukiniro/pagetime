import { daysBetween, hoursBetween } from './ledger.mjs';
import { windowSiteShare, windowSiteShareFromSnapshot } from './ledger-view.mjs';
import { addDays, dateKey, midnight } from './model.mjs';
import { compareBlocks, previousWindow } from './range.mjs';

// One decimal percentage-point difference. Positive keeps "+", negative uses a minus sign.
// This is the later share minus the earlier share, not a percent change of the site's own time.
export function formatSharePoints(points) {
  if (!Number.isFinite(points)) return '—';
  const scaled = Math.round(points * 10);
  const sign = scaled > 0 ? '+' : scaled < 0 ? '−' : '';
  return `${sign}${(Math.abs(scaled) / 10).toFixed(1)}`;
}

const sideOf = side => ({ ms: side?.siteMs || 0, total: side?.totalMs || 0 });

// `block` is compareBlocks().ms: 'since', 'notStarted', or null.
// A missing site in a period that has active time is 0, which is comparable.
// A zero all-sites total, or a previous period before recording started, is not a percentage-point change.
export function siteShareResult(current, previous, block) {
  if (block === 'since') return { status: 'since' };
  if (block) return { status: 'empty' };
  const sides = { previous: sideOf(previous), current: sideOf(current) };
  if (!(sides.previous.total > 0) || !(sides.current.total > 0)) return { status: 'empty', ...sides };
  const previousShare = (sides.previous.ms * 100) / sides.previous.total;
  const currentShare = (sides.current.ms * 100) / sides.current.total;
  return { status: 'ready', ...sides, points: currentShare - previousShare };
}

function shareOf(window, current, previous, block) {
  return { window, share: siteShareResult(current, previous, block) };
}

// Preview twin of readSitePeriodShare. `range.focus` is ignored: the denominator is every site.
export function sitePeriodShareFromSnapshot(data, range, site, now) {
  const window = previousWindow({ start: range.start, end: range.end }, now);
  const block = compareBlocks(window, { since: data.since, now }).ms;
  if (block) return shareOf(window, null, null, block);
  return shareOf(
    window,
    windowSiteShareFromSnapshot(data, window.current, site),
    windowSiteShareFromSnapshot(data, window.previous, site),
    null,
  );
}

// One site's share of all active time, for the selected range and the equal period just before it.
// Reads stored rows only. A site filter on `range` does not change the all-sites total.
export async function readSitePeriodShare(db, { range, site, now, since, domains, days, segment }) {
  const window = previousWindow(range, now);
  const block = compareBlocks(window, { since, now }).ms;
  if (block) return shareOf(window, null, null, block);
  const totals = async ({ start, end }, wholeDays) => {
    const cutDay = midnight(end);
    const cut = cutDay < end;
    const [ownDays, hours] = await Promise.all([
      wholeDays ?? (cutDay > start ? daysBetween(db, dateKey(start), dateKey(addDays(cutDay, -1))) : []),
      cut ? hoursBetween(db, dateKey(cutDay), dateKey(cutDay)) : [],
    ]);
    return windowSiteShare({ domains, days: ownDays, hours, segment }, { start, end }, site);
  };
  const [current, previous] = await Promise.all([totals(window.current, days), totals(window.previous)]);
  return shareOf(window, current, previous, null);
}
