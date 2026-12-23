export function resolveTheme(preference, systemDark) {
  if (preference === 'light' || preference === 'dark') return preference;
  return systemDark ? 'dark' : 'light';
}

export function applyDocumentTheme(isDark) {
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
}

const light = {
  label: '#676D76',
  labelMid: '#5E6773',
  labelStrong: '#15181D',
  axis: '#EBEEF2',
  split: '#EBEEF2',
  bar: '#0C93CF',
  heatmapLow: '#F1F4F7',
  heatmapHigh: '#0C93CF',
  cell: '#FFFFFF',
  emphasis: '#0C93CF',
  timeline: '#F6F8FA',
  tooltipBg: '#16181D',
  tooltipBorder: '#16181D',
  tooltipText: '#FFFFFF',
};

const dark = {
  label: '#A3ABB6',
  labelMid: '#A3ABB6',
  labelStrong: '#F3F5F8',
  axis: '#272C34',
  split: '#272C34',
  bar: '#38BDF8',
  heatmapLow: '#222830',
  heatmapHigh: '#38BDF8',
  cell: '#16191E',
  emphasis: '#F3F5F8',
  timeline: '#1D2127',
  tooltipBg: '#0A0C0F',
  tooltipBorder: '#272C34',
  tooltipText: '#F8FAFC',
};

export function getChartTheme(isDark) {
  return isDark ? dark : light;
}

// Five rank colors plus one neutral gray for every site outside the legend.
// Light keeps the prototype sky, mint, teal, violet, and amber order, then
// shifts within each hue just far enough for 3:1 contrast and deltaE 25.
// Dark keeps the prototype mint, violet, and amber, with a small teal shift
// so mint and teal stay apart.
const timelineLight = {
  ranks: ['#0D99D8', '#1AA371', '#0E8F86', '#7B86F1', '#B98500'],
  other: '#7E8996',
};

const timelineDark = {
  ranks: ['#38BDF8', '#34D399', '#41D8CB', '#818CF8', '#FBBF24'],
  other: '#646C74',
};

export function timelineSwatchesFor(isDark) {
  return isDark ? timelineDark : timelineLight;
}
