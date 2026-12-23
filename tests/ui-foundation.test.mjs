import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getChartTheme, timelineSwatchesFor } from '../src/theme.mjs';

function channel(hex, index) {
  const value = Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function contrast(a, b) {
  const luminance = hex => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
  const [hi, lo] = [luminance(a), luminance(b)].sort((left, right) => right - left);
  return (hi + 0.05) / (lo + 0.05);
}

function lab(hex) {
  const r = channel(hex, 0);
  const g = channel(hex, 1);
  const b = channel(hex, 2);
  const x = r * 0.4124564 + g * 0.3575761 + b * 0.1804375;
  const y = r * 0.2126729 + g * 0.7151522 + b * 0.072175;
  const z = r * 0.0193339 + g * 0.119192 + b * 0.9503041;
  const f = t => (t > 0.008856 ? Math.cbrt(t) : (7.787 * t) + 16 / 116);
  const fx = f(x / 0.95047);
  const fy = f(y);
  const fz = f(z / 1.08883);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

function deltaE(a, b) {
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

function variables(css, selector) {
  const found = {};
  const pattern = new RegExp(`${selector}\\s*\\{([^}]*)\\}`, 'g');
  for (const match of css.matchAll(pattern)) {
    for (const part of match[1].split(';')) {
      const split = part.indexOf(':');
      if (split === -1) continue;
      const name = part.slice(0, split).trim();
      if (name) found[name] = part.slice(split + 1).trim();
    }
  }
  return found;
}

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');

test('light and dark ledger tokens follow the dual-theme canvas', () => {
  const styles = read('src/styles.css');
  const light = variables(styles, ':root');
  const dark = variables(styles, 'html\\.dark');
  assert.equal(light['--page'], '#EEF1F5');
  assert.equal(light['--surface'], '#FFFFFF');
  assert.equal(light['--panel'], '#F6F8FA');
  assert.equal(light['--ink'], '#15181D');
  assert.equal(light['--ink-mid'], '#5E6773');
  assert.equal(light['--line'] || light['--border'], 'var(--border)');
  assert.equal(light['--hover'], '#F2F6F9');
  assert.equal(light['--chip'], '#F1F4F7');
  assert.equal(light['--seg-bg'], '#F1F3F6');
  assert.equal(light['--track'], '#EEF1F4');
  assert.equal(light['--mint'], '#34D399');
  assert.equal(light['--card-radius'], '22px');
  assert.equal(dark['--page'], '#0C0E11');
  assert.equal(dark['--surface'], '#1D2127');
  assert.equal(dark['--panel'], '#1D2127');
  assert.equal(dark['--ink'], '#F3F5F8');
  assert.equal(dark['--ink-mid'], '#A3ABB6');
  assert.equal(dark['--hover'], '#22272E');
  assert.equal(dark['--chip'], '#232830');
  assert.equal(dark['--mint'], '#34D399');
  // Prototype faint ink (#98A1AD / #6F7884) is below 4.5 on the card, so both
  // stay in the same gray family and move just far enough to stay readable.
  assert.notEqual(light['--ink-soft'], '#98A1AD');
  assert.notEqual(dark['--ink-soft'], '#6F7884');
  assert.ok(contrast(light['--ink'], '#FFFFFF') >= 7);
  assert.ok(contrast(light['--ink-soft'], '#FFFFFF') >= 4.5);
  assert.ok(contrast(light['--ink-soft'], light['--page']) >= 4.5);
  assert.ok(contrast(dark['--ink-soft'], '#16191E') >= 4.5);
  assert.ok(contrast(dark['--ink-soft'], dark['--page']) >= 4.5);
  assert.ok(contrast(light['--blue'], '#FFFFFF') >= 4.5);
  assert.ok(contrast(dark['--blue'], '#16191E') >= 4.5);
});

test('rank colors keep the sky, mint, teal, violet, and amber families apart on each canvas', () => {
  const light = timelineSwatchesFor(false);
  const dark = timelineSwatchesFor(true);
  assert.deepEqual(light.ranks, ['#0D99D8', '#1AA371', '#0E8F86', '#7B86F1', '#B98500']);
  assert.deepEqual(dark.ranks, ['#38BDF8', '#34D399', '#41D8CB', '#818CF8', '#FBBF24']);
  assert.equal(light.other, '#7E8996');
  assert.equal(dark.other, '#646C74');
  for (const [swatches, background] of [[light, getChartTheme(false).timeline], [dark, getChartTheme(true).timeline]]) {
    const colors = [...swatches.ranks, swatches.other];
    assert.equal(new Set(colors).size, colors.length);
    for (const color of colors) assert.ok(contrast(color, background) >= 3, `${color} on ${background}`);
    for (let i = 0; i < colors.length; i += 1) {
      for (let j = i + 1; j < colors.length; j += 1) {
        assert.ok(deltaE(colors[i], colors[j]) >= 25, `${colors[i]} ${colors[j]}`);
      }
    }
  }
});

test('the top bar is a wrapping capsule row and reduced motion stops the recording pulse', () => {
  const styles = read('src/styles.css');
  const kit = read('src/ui-kit.css');
  const chrome = read('src/dashboard-chrome.jsx');
  const masthead = styles.slice(styles.indexOf('.masthead{'));
  assert.match(masthead, /\.masthead\{[^}]*flex-wrap:wrap/);
  assert.match(masthead, /\.masthead\{[^}]*min-width:0/);
  assert.match(styles, /\.masthead \.nav-item\[aria-current=page\]\{[^}]*background:var\(--chip\)/);
  assert.match(styles, /\.masthead \.nav-item\[aria-current=page\]\{[^}]*font-weight:600/);
  assert.match(styles, /\.masthead \.record-status\{[^}]*border-radius:999px/);
  assert.match(styles, /\.masthead-title\{[^}]*clip:rect\(0,0,0,0\)/);
  assert.match(styles, /@media\(prefers-reduced-motion:reduce\)[\s\S]*\.status-dot,\.record-dot\{animation:none\}/);
  assert.doesNotMatch(styles, /html,body,\.app-shell/);
  assert.match(styles, /\.app-shell,\.masthead,\.workspace\{transition:background-color 300ms ease/);
  assert.match(kit, /animation:\s*pt-breathe 2\.2s/);
  assert.match(kit, /\.status-dot\.hollow[\s\S]*background:\s*transparent/);
  assert.match(kit, /prefers-reduced-motion:\s*reduce[\s\S]*animation:\s*none !important/);
  assert.match(chrome, /className="masthead-title"/);
  assert.match(chrome, /RecordDot/);
  assert.match(chrome, /t\('actions\.pause'\)/);
  assert.match(chrome, /t\('actions\.resume'\)/);
  assert.match(chrome, /t\('status\.since'/);
  assert.match(chrome, /t\('status\.recordingShort'\)/);
  assert.match(chrome, /t\('status\.pausedShort'\)/);
  assert.match(chrome, /aria-label=\{action\}/);
  assert.doesNotMatch(chrome, /action-button/);
  assert.doesNotMatch(chrome, /ShieldCheck/);
  assert.match(styles, /\.app-shell\{[^}]*border-radius:var\(--card-radius\)/);
  assert.match(styles, /html:has\(\.app-shell\) body\{padding:20px\}/);
  assert.equal(chrome.includes('src/overview.jsx'), false);
});

test('shared kit and both entries expose the segment, icon button, and mint switch', () => {
  const kit = read('src/ui-kit.jsx');
  const css = read('src/ui-kit.css');
  const switchSource = read('src/components/ui/switch.tsx');
  assert.match(kit, /export function RecordDot/);
  assert.match(kit, /export function Seg/);
  assert.match(kit, /export function IconButton/);
  assert.match(kit, /role="radiogroup"/);
  assert.match(css, /transition:\s*transform 280ms cubic-bezier\(\.34,\s*1\.4,\s*\.64,\s*1\)/);
  assert.match(css, /@keyframes pt-slide/);
  assert.match(css, /@keyframes pt-drawer/);
  assert.match(css, /\.ui-row:hover/);
  assert.match(switchSource, /var\(--mint\)/);
  assert.match(switchSource, /cubic-bezier\(\.34,1\.4,\.64,1\)/);
  assert.match(switchSource, /data-checked:translate-x-4/);
  assert.doesNotMatch(css, /data-checked\] \[data-slot="switch-thumb"\]/);
  assert.match(read('src/main.jsx'), /ui-kit\.css/);
  assert.match(read('src/popup-main.jsx'), /ui-kit\.css/);
});
