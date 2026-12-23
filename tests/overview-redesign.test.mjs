import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the overview date control is a segmented range with circular period buttons', () => {
  const source = read('src/range-control.jsx');
  assert.match(source, /<Seg/);
  assert.match(source, /className="range"/);
  assert.match(source, /role="radiogroup"|label=\{t\('range.label'/);
  assert.match(source, /PRESETS = \['today', '7d', '30d', 'custom'\]/);
  assert.match(source, /IconButton/);
  assert.match(source, /className="range-caption ui-slide"/);
  assert.match(source, /if \(value === 'custom'\) openCustom\(\)/);
  const kit = read('src/ui-kit.css');
  assert.match(kit, /\.ui-seg \{[^}]*grid-auto-columns: minmax\(min-content, 1fr\)/);
  assert.match(kit, /\.ui-seg button \{[^}]*justify-content: center/);
  assert.match(kit, /\.ui-seg button \{[^}]*text-align: center/);
});

test('overview share segments keep duration, percent, and a gapped capsule bar', () => {
  const chart = read('src/site-share-chart.jsx');
  const css = read('src/overview.css');
  assert.match(chart, /share-percent/);
  assert.match(chart, /duration\(part\.ms\)/);
  assert.match(chart, /style=\{\{ width: `\$\{part\.width\}%`/);
  assert.match(css, /\.share-bar[\s\S]*gap: 3px/);
  assert.match(css, /\.share-segment[\s\S]*border-radius: 999px/);
  assert.match(css, /scaleY\(1\.22\)/);
});

test('the site ledger uses rank color dots, a share track, and a details control', () => {
  const overview = read('src/overview.jsx');
  assert.match(overview, /className="rank-dot"/);
  assert.match(overview, /className="rank-share-track"/);
  assert.match(overview, /t\('ranking.details'\)/);
  assert.match(overview, /colorsFor\(rows, timelineSwatchesFor\(isDark\)\)/);
  assert.match(overview, /shouldRecord\(row\.domain, settings\)/);
  assert.match(read('src/site-share-chart.jsx'), /flexGrow: part\.width/);
  assert.match(read('src/site-share-chart.jsx'), /part\.width > 0/);
  assert.match(read('src/overview.css'), /\.share-segment[\s\S]*min-width: 0/);
  assert.match(overview, /t\('kpi.totalTime'\)/);
  assert.match(overview, /t\('kpi.siteTime'/);
  assert.match(overview, /<Trend days=\{trendDays\} className="primary-trend" isDark=\{isDark\} onSelectDay=\{onSelectDay\} \/>/);
  assert.match(overview, /translate3d\(\$\{tab\.offsetLeft\}px, \$\{tab\.offsetTop\}px, 0\)/);
  assert.doesNotMatch(overview, /indicatorFrame/);
});

test('overview trend bars are gray and heatmap cells use the mint to sky scale', () => {
  const charts = read('src/charts.jsx');
  const trend = charts.slice(charts.indexOf('export function Trend'), charts.indexOf('export function SiteTrend'));
  assert.match(trend, /#E3E8EE/);
  assert.match(trend, /#2A313A/);
  assert.match(charts, /primary-trend/);
  assert.match(charts, /#38BDF8/);
  assert.match(charts, /scaleX=1\.18/);
  assert.match(charts, /Math\.abs\(shape\.height\)/);
  const heatmap = charts.slice(charts.indexOf('export function Heatmap'), charts.indexOf('export function Timeline'));
  assert.match(heatmap, /#34D399/);
  assert.match(heatmap, /borderRadius:6/);
  const css = read('src/overview.css');
  assert.match(css, /#D6F4E8, #34D399, #0EA5E9/);
});
