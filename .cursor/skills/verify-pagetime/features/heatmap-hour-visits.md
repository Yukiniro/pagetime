# 单日热力的某一小时打开访问记录

When the selected range is already one local day, an Active hours cell with duration opens Visit history for that day and that hour. The click does not change the date range, and the overview chart and the KPI figures do not gain an hour filter. Visit rows keep the raw hostname. If a site filter is already on, the visit list uses that merged site: every raw hostname of the site is included, and other sites are not. A status on Visit history names the hour, such as `16:00–17:00`, with `Clear filter`. Clearing it removes only the hour. A day past detail retention shows the existing expired empty line, not a blank that looks like a day with no visits. Returning to Overview leaves the date range and the site filter in place. A cell with no duration does nothing. A multi-day cell still lists the days in its average. Visit history then groups that hour by local day and lists every visit in the hour. Day sections and the hour control on the visit page are in [visit-days.md](visit-days.md).

The three-site reading (only the 16:00–17:00 rows, raw hostnames, and the merged `github.com` filter) is in `tests/heatmap-hour-visits.test.mjs`. This journey checks that the hour is a way into Visit history and that coming back keeps the range and the site filter.

## Sub-features

- Hour: on a single day with active time, activate a `Busiest hours` button or a `button.timeline-segment` inside `.heatmap-chart-frame` whose name starts `View visits in this hour`. The heading is `Visit history`. `.range-control .range` is unchanged. A status shows that hour and `Clear filter`.
- Rows: when that hour has visits, each visited-at time falls in the hour, and the site text on the `.records-row` is the raw hostname.
- Filter: with `Filtered to <domain>` showing before the hour, the visit search names that site. Other sites in the hour stay out. The three-host reading is in the unit test.
- Clear: `Clear filter` on the hour status removes the hour. The date radiogroup stays. A site search that was carried in stays.
- Back: `Overview` again. The date radiogroup is the same single day. `Filtered to <domain>` is still there when it was on before.
- Empty hour: a cell with no duration is not a button and does not open Visit history.
- Past retention: a single day older than 31 days still shows that day's share and that hour's duration. Visit history shows `Visit details are kept for the last 31 days only. Day totals are still on the overview.` The preview cannot hold that day without seeding; the empty-line reading is in the unit test.
- Multi-day: `Last 7 days` still opens `#heatmap-days` and does not open Visit history.

## How to get to it (user POV)

Overview, on today or any other one-day range, after the ledger is ready. Open `Active hours` under the site ledger. This is the one-row chart, not the weekday average.

## Driving it with Playwright

Language is English. Viewport 1280×800.

1. If `[data-status="empty"]`, stop. The steps below need a ready ledger with hour rows on one local day. Do not write `pagetime-preview` or IndexedDB.
2. The date radiogroup is one day (`Date range: Today`, or a one-day custom range). Click `getByRole('button', { name: 'Active hours' })`. If the panel shows `No active browsing in this range`, stop. That is a failed precondition.
3. Click a `button.heatmap-peak` whose accessible name starts `View visits in this hour`. The heading is `Visit history`. `.range-control .range` is unchanged. A status shows the same hour and `Clear filter`. `#heatmap-days` is absent.
4. If the visit list has rows, each visited-at time falls inside that hour, and the site text on the `.records-row` is a hostname, not a merged label that dropped a raw host.
5. If `Filtered to <domain>` was showing, the visit search field contains that domain. Click `Overview`. The same status and the same date radiogroup are still there.
6. Open Visit history again if the previous step left Overview. Click the hour status's `Clear filter`. The status is gone. `.range-control .range` is unchanged.
7. Return to Overview, open `Last 7 days`, and open Active hours. A `button.heatmap-peak` whose name includes `Show the days in this average` opens `#heatmap-days` and does not change the heading to `Visit history`.

## Gotchas

- A fresh preview stays on `[data-status="empty"]` and does not mount Active hours. That is a failed precondition, not a cue to seed `pagetime-preview` or IndexedDB. Report the ready steps as not run. The 16:00 three-site list, the merged-host filter, and the 40-day expired line are asserted in `tests/heatmap-hour-visits.test.mjs`.
- The one-row chart stays in [heatmap-single-day.md](heatmap-single-day.md). The multi-day day list stays in [heatmap-day-composition.md](heatmap-day-composition.md). This journey is the hour that opens Visit history.
- Choosing the hour does not change the date range and does not filter the overview chart or the KPI figures.
- `Clear filter` on the hour status is not the overview site-filter chip. The site filter stays when you return.
- A crowded hour lists every visit in that hour. A missing older row in that hour is a failure of this entry. Day sections are in [visit-days.md](visit-days.md).
- Do not click `Clear data` or a delete confirm.

The visit list no longer stops at the latest 200 rows. An older visit in the selected hour stays in this entry's list. Grouping those rows by local day, and choosing the hour from the visit page, are [visit-days.md](visit-days.md).
