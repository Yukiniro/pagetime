# 单日本地日的活跃时段只留一行

When the selected range covers one local day, Active hours is that day's 24 hours as one row. The other six weekday rows are not drawn. Each cell is that day's active duration for that hour. The note, the legend, and the busiest-hour list do not say average and do not count other days. Today, a previous or next step that lands on one day, and a trend bar that opens one day all use this row. Last 7 days, last 30 days, and a custom range of more than one local day stay the weekday-by-hour chart, including its average wording. A single day with no active time shows `No active browsing in this range` and does not draw a row of empty cells. A filtered site with no hour rows still uses the clear-filter empty state.

## Sub-features

- Today, with active time: `#active-hours-panel` has `#heatmap-day` reading `Each cell is this day's active time for that hour.` The graphic's label starts `Active hours on` and does not include `average`. The legend starts `Light` and does not include `average`. There is no `#heatmap-average`. The chart is one row (`.heatmap-day`), not seven weekday rows.
- A past single day, from `Previous period` or from a trend bar: the same one-row chart, still without `average`.
- Last 7 days or last 30 days: `#heatmap-average` is back, the graphic's label starts `Active hours by weekday and hour`, and the legend includes `average`.
- Today, or a past single day, with no active time: the panel text is `No active browsing in this range`. There is no heatmap graphic and no weekday row.
- Narrow width: at 375px the one-row chart stays inside the panel (`min-width: 0` on `.heatmap-day`) so the 24 hours can be read without the week chart's 560px minimum.

## How to get to it (user POV)

Overview, after the ledger is ready. The default range is today. The heatmap toggle is under the site ledger.

## Driving it with Playwright

Language is English. Start at viewport 1280×800, then repeat the today row at 375×800. Do not click a heatmap cell.

1. If `[data-status="empty"]`, stop. The steps below need a ready ledger. Do not write `pagetime-preview` or IndexedDB.
2. Click `getByRole('button', { name: 'Active hours' })`. If today has active time, assert `#heatmap-day` has the sentence above, the graphic's label starts `Active hours on`, and the legend starts `Light` without `average`. `#heatmap-average` is absent. If today has no active time, assert the panel shows `No active browsing in this range` and `.heatmap-chart` is absent.
3. Click `Previous period`. The range is one past day. Assert the same one-row rule: either `#heatmap-day` or the empty line, and not seven weekday rows. `Next period` returns to today.
4. Choose `Last 7 days` in `getByRole('radiogroup', { name: /^Date range/ })`. Assert `#heatmap-average` and a graphic whose label starts `Active hours by weekday and hour`. Choose `Last 30 days` and assert the same average chart. Choose `Today` again.
5. Set the viewport to 375×800, open Active hours if it closed, and assert the one-row chart or the empty line is inside the panel without a horizontal page overflow. The week chart's minimum width does not apply to `.heatmap-day`.

## Gotchas

- A fresh preview stays on `[data-status="empty"]` and does not mount Active hours. That is a failed precondition, not a cue to seed `pagetime-preview` or IndexedDB. Report the ready steps as not run.
- The multi-day average wording stays in [heatmap-average.md](heatmap-average.md). This journey is the single-day shape.
- A filtered site with no hour rows still shows `No active time to chart` from [heatmap-site-filter.md](heatmap-site-filter.md), not a row of empty cells.
- Do not click a heatmap cell in this journey. A click on this one-row chart does not change the date range. Listing the days in an average belongs to the multi-day chart. Entering an hour's visits is [heatmap-hour-visits.md](heatmap-hour-visits.md).
