import { dateKey, midnight } from './model.mjs';

// Local days, newest first. Each day stays newest-first. Input order is not kept.
export function groupVisitsByDay(visits) {
  const ordered = [...(visits ?? [])].filter(visit => Number.isFinite(visit?.at)).sort((a, b) => b.at - a.at);
  const groups = [];
  for (const visit of ordered) {
    const at = midnight(visit.at);
    const last = groups.at(-1);
    if (last && last.at === at) last.visits.push(visit);
    else groups.push({ at, date: dateKey(at), visits: [visit] });
  }
  return groups;
}
