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
// Light and dark keep the prototype hues, then shift within each hue so the
// five ranks and the gray stay distinct on that theme's canvas.
const timelineLight = {
  ranks: ['#0C93CF', '#1F8A5B', '#0B6B62', '#6D76E0', '#A67C12'],
  other: '#5E6773',
};

const timelineDark = {
  ranks: ['#38BDF8', '#34D399', '#67E8F9', '#A5B4FC', '#FBBF24'],
  other: '#94A3B8',
};

export function timelineSwatchesFor(isDark) {
  return isDark ? timelineDark : timelineLight;
}
