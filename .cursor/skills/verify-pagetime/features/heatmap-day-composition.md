# 点开多日热力格子列出构成平均的那些天

On a multi-day Active hours chart, a cell that has duration opens the days in that average. The list is every day of that weekday in the selected range, with that hour's active duration on that day. A day with no duration in that hour is shown and is not a button. Choosing a day with duration sets the range the same way a trend bar does: today uses the Today preset, and any other day is a one-day custom range. The primary chart then opens on that day's site share. A site filter that is already on stays on, and an open site detail stays open. Until a day is chosen, the share chart still uses the whole multi-day range. A cell whose average is 0 does not change the range. A single-day row has no such list. Choosing an hour does not change the date range; opening that hour's visits is [heatmap-hour-visits.md](heatmap-hour-visits.md). The overview chart and the KPI figures do not gain an hour filter.

The pointer click on the canvas, the keyboard button, and the on-page busiest-hour button open the same list. The four-Wednesday reading (10, 20, 30, and 40 minutes, not only the 25-minute average) is in `tests/heatmap-day-composition.test.mjs`. This journey checks that the list is on the page and that choosing a day changes the range.

## Sub-features

- Busiest hour: on Last 30 days, activate a `Busiest hours` button whose name includes `Average`. `#heatmap-days` is visible and names `Days in this average`. It lists days and durations. The date radiogroup still starts with `Date range: Last 30 days`. The selected tab is `Site share`. `.ledger-figures` does not name that hour.
- Keyboard: focus a `button.timeline-segment` inside `.heatmap-chart-frame` whose name includes `Show the days in this average` and press Enter. The same `#heatmap-days` list opens. The date radiogroup is unchanged.
- Choose a day: activate a `#heatmap-days button`. The date radiogroup changes to that day. The selected tab is `Site share`. The chart is not a timeline.
- Empty cell: a cell with no duration does not change the date radiogroup. The canvas hit is covered by `tests/heatmap-day-composition.test.mjs`, because the cells are not DOM nodes.
- Filter: with `Filtered to <domain>` showing, choosing a day leaves that status in place. The heatmap becomes that day's one row (`#heatmap-day`), not seven weekday rows.
- Single day: on Today, `#heatmap-days` is absent. Activating an hour does not change `Date range: Today`; that hour's visits are a separate journey.
- Narrow width: at 375px the open day list stays inside the panel and the page does not gain a horizontal scrollbar.

## How to get to it (user POV)

Overview, after the ledger is ready. Open `Last 30 days`, then `Active hours` under the site ledger. This is the weekday-by-hour chart, not the single-day row and not the primary chart.

## Driving it with Playwright

Language is English. Start at viewport 1280×800, then repeat the open list at 375×800.

1. If `[data-status="empty"]`, stop. The steps below need a ready ledger with hour rows on a multi-day range. Do not write `pagetime-preview` or IndexedDB.
2. Choose `Last 30 days` in `getByRole('radiogroup', { name: /^Date range/ })`. Click `getByRole('button', { name: 'Active hours' })`. If the panel shows `No active browsing in this range`, stop. That is a failed precondition.
3. Click a `button.heatmap-peak` whose accessible name includes `Show the days in this average`. Assert `#heatmap-days` is visible, its heading includes `Days in this average`, and it contains at least one `button.heatmap-day-choice`. `.range-control .range` still starts with `Date range: Last 30 days`. The selected tab is `Site share`. `.ledger-figures` text does not include the hour span from that peak (for example `22:00`).
4. Focus `button.timeline-segment` inside `.heatmap-chart-frame` for the same hour and press Enter. `#heatmap-days` stays, and `.range-control .range` is unchanged. Do not mouse-click that segment: it is drawn for the keyboard, and pointer events pass through to the chart.
5. Click one `button.heatmap-day-choice`. `.range-control .range` changes to that day. The selected tab is `Site share`. `.primary-hours` is absent.
6. If `Filtered to <domain>` was showing before the choice, it is still showing, and `#heatmap-day` is present.
7. Set the viewport to 375×800, return to `Last 30 days` if the previous step left a single day, open Active hours and a peak again, and assert `#heatmap-days` is inside the panel and `document.documentElement.scrollWidth` is not greater than the viewport width.
8. Choose `Today`. `#heatmap-days` is absent. The date radiogroup starts with `Date range: Today`.

## Gotchas

- A fresh preview stays on `[data-status="empty"]` and does not mount Active hours. That is a failed precondition, not a cue to seed `pagetime-preview` or IndexedDB. Report the ready steps as not run. The 10, 20, 30, and 40 minute list is asserted in `tests/heatmap-day-composition.test.mjs`.
- The average wording stays in [heatmap-average.md](heatmap-average.md). The one-row chart stays in [heatmap-single-day.md](heatmap-single-day.md). This journey is the multi-day list and the day it opens.
- Choosing a day replaces the range. It does not filter the primary chart or the KPI figures by hour.
- A single-day hour does not change the range and does not open the day list. Opening that hour's visits is [heatmap-hour-visits.md](heatmap-hour-visits.md). Do not build that path here.
- Do not click `Clear data` or a delete confirm.
