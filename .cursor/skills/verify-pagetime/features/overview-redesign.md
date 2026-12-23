# 新版概览外观与悬停联动

The overview follows the selected capsule layout: a segmented date range, circular period buttons, a date caption, large tabular KPI figures, capsule chart tabs, a gapped rounded share bar, a site ledger with color dots and share tracks, and a collapsed hour heatmap. Hovering a share segment, its legend, or a ledger row highlights the matching share segment. Existing range, compare, search, sort, expand, custom dates, and heatmap click behavior stay.

## How to get to it (user POV)

Open the preview or the extension dashboard. The first screen is Overview.

## Driving it with Playwright

Preview origin is the URL `launch` printed, or the extension `dashboard.html`. Language is already English. Do not write sample rows.

1. Wait until `[data-status="empty"]` or `[data-status="ready"]` exists. The date control is `getByRole('radiogroup', { name: /^Date range/ })` with radios `Today`, `Last 7 days`, `Last 30 days`, and `Custom`. Each radio has the same width, and the selected pill is centered on the checked radio. `Previous period` and `Next period` are circular buttons beside it. A date caption is visible.
2. On `empty`, stop the ready-ledger steps. Do not seed the preview.
3. When status is `ready`: the primary figure is `Total active time` or `<domain> active time`. Chart tabs are `Site share` and the trend label. The share bar segments are rounded and separated. Each share label still shows duration and percent.
4. Hover a named share segment. The matching ledger row and legend entry highlight, and the other segments dim. Click the named segment. `Site details` opens and the filter chip does not appear. Close the dialog.
5. Hover a ledger row. The matching share segment highlights. Click the row to filter. The date row shows `Filtered to <domain>`. Click `Clear filter`.
6. `Active hours` starts collapsed (`aria-expanded="false"`). Open it. Filter a site and assert the heading includes that domain.
7. At 1440, 375, and 320, in light and dark, `document.documentElement.scrollWidth` equals `clientWidth`. Repeat with reduced motion.

## Gotchas

- An empty preview has no KPI, share bar, or ledger row. Report the ready-ledger steps as not run.
- Duration stays the ledger format from `formatDuration`, not a clock `h:mm` reading.
- Custom range, KPI compare lines, ledger search, sort, and expand remain on the page.
