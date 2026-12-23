import { formatSiteShare, orderSites, siteShareWidth } from './site-ledger.mjs';
import { colorsFor } from './timeline-colors.mjs';

export const SHARE_LIMIT = 5;

// Rank colors follow the current order: the first site is sky, then mint, teal,
// violet, and amber. A site past the fifth shares the neutral gray.
export function shareColor(domain, swatches, rows) {
  const colors = colorsFor(rows ?? [{ domain, ms: 1, visits: 0 }], swatches ?? {});
  return colors.get(domain) ?? swatches?.other ?? '';
}

function part(key, kind, domain, ms, total, color) {
  return {
    key,
    kind,
    domain,
    ms,
    width: siteShareWidth(ms, total),
    label: formatSiteShare(ms, total),
    color,
  };
}

// `total` is the selected range's active time for every site. Widths use that
// denominator directly; they are not scaled to the longest site.
export function siteShareParts(rows, total, { focus = '', swatches } = {}) {
  const safeTotal = total > 0 && Number.isFinite(total) ? total : 0;
  if (!safeTotal) return { total: 0, parts: [] };
  const ranked = orderSites(Array.isArray(rows) ? rows : [], 'time').filter(row => row?.ms > 0 && typeof row.domain === 'string' && row.domain);
  const colors = colorsFor(ranked, swatches ?? {});
  const other = swatches?.other ?? '';
  if (focus) {
    const siteMs = ranked.find(row => row.domain === focus)?.ms ?? 0;
    return {
      total: safeTotal,
      parts: [
        part(focus, 'site', focus, siteMs, safeTotal, colors.get(focus) ?? other),
        part('rest', 'rest', '', Math.max(0, safeTotal - siteMs), safeTotal, other),
      ],
    };
  }
  const named = ranked.slice(0, SHARE_LIMIT);
  const namedMs = named.reduce((sum, row) => sum + row.ms, 0);
  const parts = named.map(row => part(row.domain, 'site', row.domain, row.ms, safeTotal, colors.get(row.domain) ?? other));
  const otherMs = Math.max(0, safeTotal - namedMs);
  if (otherMs > 0) parts.push(part('other', 'other', '', otherMs, safeTotal, other));
  return { total: safeTotal, parts };
}
