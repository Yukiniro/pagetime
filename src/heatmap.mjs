import { addDays, dateKey, midnight } from './model.mjs';
import { dayCount } from './range.mjs';

// firstDay is 1 (Monday) … 7 (Sunday). Prefer getWeekInfo(); older engines expose weekInfo. Unknown tags fall back to Monday.
export function weekStartOf(locale) {
  try {
    const info = new Intl.Locale(locale);
    const first = (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay;
    if (first >= 1 && first <= 7) return first % 7;
  } catch { /* invalid locale tag */ }
  return 1;
}

// Average active milliseconds for each weekday × hour.
// `from` and `to` are local midnights, `to` exclusive. A day counts when it is inside that range,
// on or after the local day of `since`, and on or before `today`. `weekStart` is 0 (Sunday) … 6 (Saturday).
// `site` is the merged ranking key. An empty site sums every row. A set site keeps `row.site === site`,
// the same match as dayHourTotals. Weekday denominators stay the days in the window.
export function weekHourMatrix(rows, from, to, since, weekStart, today, site = '') {
  const startDay = Math.max(midnight(from), midnight(since));
  const lastDay = Math.min(midnight(today), addDays(midnight(to), -1));
  const counts = Array(7).fill(0);
  const included = new Set();
  for (let at = startDay; at <= lastDay; at = addDays(at, 1)) {
    included.add(dateKey(at));
    counts[new Date(at).getDay()] += 1;
  }
  const sums = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const row of rows) {
    if (!row || !included.has(row.date) || !Number.isInteger(row.hour) || row.hour < 0 || row.hour > 23 || !(row.ms > 0)) continue;
    if (site && row.site !== site) continue;
    const [year, month, day] = row.date.split('-').map(Number);
    sums[new Date(year, month - 1, day).getDay()][row.hour] += row.ms;
  }
  const first = Number.isInteger(weekStart) && weekStart >= 0 && weekStart <= 6 ? weekStart : 1;
  const weekdays = Array.from({ length: 7 }, (_, index) => (first + index) % 7);
  const cells = [];
  weekdays.forEach((weekday, row) => {
    for (let hour = 0; hour < 24; hour += 1) {
      const ms = sums[weekday][hour];
      const days = counts[weekday];
      cells.push({ weekday, hour, row, ms, days, average: days ? ms / days : 0 });
    }
  });
  return { weekdays, cells };
}

// True when the heatmap window has active milliseconds. `site` uses the weekHourMatrix match.
export function heatmapHasActivity(rows, from, to, since, today, site = '') {
  return weekHourMatrix(rows ?? [], from, to, since, 0, today, site).cells.some(cell => cell.ms > 0);
}

// The local days of `weekday` inside the same window as weekHourMatrix, oldest first.
// Each day carries that hour's active milliseconds. A day with no such rows has ms 0:
// it still counts in the average, and it is not a day to enter. `site` uses the weekHourMatrix match.
export function weekdayHourDays(rows, from, to, since, today, weekday, hour, site = '') {
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return [];
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return [];
  const startDay = Math.max(midnight(from), midnight(since));
  const lastDay = Math.min(midnight(today), addDays(midnight(to), -1));
  const days = [];
  const byDate = new Map();
  for (let at = startDay; at <= lastDay; at = addDays(at, 1)) {
    if (new Date(at).getDay() !== weekday) continue;
    const date = dateKey(at);
    const day = { at, date, ms: 0 };
    days.push(day);
    byDate.set(date, day);
  }
  for (const row of rows ?? []) {
    if (!row || row.hour !== hour || !(row.ms > 0)) continue;
    if (site && row.site !== site) continue;
    const day = byDate.get(row.date);
    if (!day) continue;
    day.ms += row.ms;
  }
  return days;
}

// The chart to draw for the selected range. `from` and `to` are the range's local midnights, `to` exclusive.
// One local day is that day's 24 hours, and `value` is that hour's active milliseconds.
// Any longer range stays the weekday × hour chart, and `value` is the weekday average.
// A single day with no active milliseconds is `empty`: the chart shows the existing empty line and no cells.
export function heatmapView(rows, from, to, since, weekStart, today, site = '') {
  const matrix = weekHourMatrix(rows, from, to, since, weekStart, today, site);
  if (dayCount(from, to) !== 1) {
    return { kind: 'week', weekdays: matrix.weekdays, cells: matrix.cells.map(cell => ({ ...cell, value: cell.average })) };
  }
  const weekday = new Date(midnight(from)).getDay();
  const cells = matrix.cells.filter(cell => cell.weekday === weekday).map(cell => ({ ...cell, row: 0, value: cell.ms }));
  if (!cells.some(cell => cell.ms > 0)) return { kind: 'empty', weekdays: [], cells: [] };
  return { kind: 'day', weekdays: [weekday], cells };
}
