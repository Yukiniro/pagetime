# 活跃时段每格是平均时长

The Active hours block stays collapsed until it is opened. On a range of more than one local day, a line states that each cell is the average active time for that weekday and hour in the selected range, across the days of that weekday that fall in the range. The legend maps the light end to an average of 0 and the dark end to the highest average. The busiest hours stay listed on the page as the weekday, the hour span, the average duration, and how many of those weekdays fall in the range. That list is visible text, so a keyboard or screen reader reads it without hovering the chart. The same line, legend, and list stay readable when motion is reduced. A multi-day range with no active time keeps `No active browsing in this range` and does not show 100% or paint a dark cell. The average, the light-to-dark direction, and a site filter that counts only that site stay as they are. A single local day is a different chart: [heatmap-single-day.md](heatmap-single-day.md). Clicking a cell does not filter by hour. Opening a cell that has duration lists the days in that average; that journey is [heatmap-day-composition.md](heatmap-day-composition.md).

The 4-day / 80-minute reading is asserted in `tests/heatmap-average-copy.test.mjs`. This journey checks that the multi-day wording is on the page.

## Sub-features

- Expanded, on Last 7 days, with hour rows: `#active-hours-panel` contains the paragraph `Each cell is the average active time for that weekday and hour in the selected range, across the days of that weekday that fall in the range.` The graphic's label starts `Active hours by weekday and hour` and its description is that same paragraph. The legend starts `Light` and includes `average`. A heading `Busiest hours` and `ul.heatmap-peaks` are visible (not visually hidden). The list text includes `Average` and `day`.
- Keyboard: activate `Active hours` with the keyboard. Do not hover the chart. The paragraph, the legend, and `Busiest hours` are still in the panel.
- Reduced motion: with `prefers-reduced-motion: reduce`, the same paragraph, legend, and list are visible.
- No active time in a multi-day range: the panel shows `No active browsing in this range`. It does not show `100%`. The graphic stays. A single day with no active time drops the graphic; that check is in [heatmap-single-day.md](heatmap-single-day.md).
- Filtered, no hour rows: unchanged from [heatmap-site-filter.md](heatmap-site-filter.md). This journey does not replace that empty state.

## How to get to it (user POV)

Overview, after the ledger is ready. The heatmap toggle is under the site ledger.

## Driving it with Playwright

Language is English. Viewport 1280×800. Do not hover the heatmap.

1. If `[data-status="empty"]`, stop. The steps below need a ready ledger. Do not write `pagetime-preview` or IndexedDB.
2. Open `getByRole('radiogroup', { name: /^Date range/ })` and choose `Last 7 days`, so the chart is the weekday-by-hour average and not the single-day row. Click `getByRole('button', { name: 'Active hours' })` (keyboard: focus it and press Enter). Assert `#heatmap-average` has the paragraph above, `#active-hours-panel .heatmap-legend` starts with `Light` and includes `average`, and `getByRole('heading', { name: 'Busiest hours' })` is visible. `ul.heatmap-peaks` is visible and its text includes `Average`.
3. The graphic's accessible description equals `#heatmap-average`. Do not hover.
4. `page.emulateMedia({ reducedMotion: 'reduce' })`, then assert the same paragraph and `Busiest hours` are still visible.
5. Do not click a heatmap cell.

## Gotchas

- A fresh preview stays on `[data-status="empty"]` and does not mount Active hours. That is a failed precondition, not a cue to seed `pagetime-preview` or IndexedDB. Report the ready steps as not run.
- The legend still starts with `Light`. The word `average` is in that same line.
- `Busiest hours` is a heading in the panel, not a tooltip. Hover is not the check.
- Do not click a heatmap cell in this journey. On this multi-day chart, opening one lists the days in the average and does not filter by hour. See [heatmap-day-composition.md](heatmap-day-composition.md). A single-day hour opens visits in [heatmap-hour-visits.md](heatmap-hour-visits.md).
