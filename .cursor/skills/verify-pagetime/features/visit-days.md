# 访问记录按本地日分段，并可按小时收窄

Visit history groups visits by local day. The newest day is first. Inside a day, visits group by local hour, newest hour first, and stay newest-first inside the hour. Each row shows the visit time, a site color dot, the raw hostname, and View. Site capsules sit with the page title. The selected capsule filters that site. The count is every matching visit in the selected range. The list does not stop at the latest 200.

An hour control on this page narrows the list to one clock hour, such as 22:00–23:00. Site search and that hour apply together. The hour a single-day heatmap cell already applies uses the same control and the same status. Clearing the status removes only the hour. Search does not clear the hour.

A range with no matching visits shows `No matching visits`. A range past detail retention shows `Visit details are kept for the last 31 days only. Day totals are still on the overview.` Day totals are not turned into visit rows.

## Sub-features

- Days: on a ready ledger, open Visits. Each day is a heading, newest first. A row's site text is the raw hostname. View opens that site.
- Reach: a visit older than the newest 200 in the selected range is still in its day, and that day shows every matching visit. The count matches the range. This reading is in `tests/visit-days.test.mjs`. An empty preview cannot hold it. Do not seed `pagetime-preview`.
- Hour: the Hour button opens the clock hours. Choosing one shows a status for that hour and `Clear filter`. Rows outside the hour are gone. The date radiogroup stays.
- Search: a search for `github` leaves rows whose raw hostname contains github, including more than one on the same day. The hour stays if it was set.
- Empty: today with no visits, or a search that matches nothing inside retention, reads `No matching visits`.
- Expired: a custom range entirely older than 31 days reads the 31-day line. No visit row is invented from the day total. The preview cannot hold that day. The reading is in `tests/visit-days.test.mjs`. Do not seed `pagetime-preview`.

## How to get to it (user POV)

Open Visits. The date control is the same one as Overview. The hour control sits with the site search.

## Driving it with Playwright

Language is English. Viewport 1280×800.

1. Pin English. Open `Visits`. The heading is `Visit history`. There is no text `Showing the latest 200`.
2. If the ledger has no visits, the list has no `[data-day]` headings and no visit rows. That is an empty ledger, not a cue to seed storage. The 30-day section, the 22:00 hour, the github search, and the 40-day expired line are in `tests/visit-days.test.mjs`. Continue with the empty-list steps below.
3. The empty line is `No matching visits`.
4. The button whose name starts `Hour:` opens a menu. Choose a `22:00` item. A status shows that hour and `Clear filter`. The empty line stays `No matching visits`. The date radiogroup is unchanged.
5. `Clear filter` on that status removes the status. The date radiogroup stays. The Hour button stays.
6. Return to Overview. The date radiogroup is unchanged.

## Gotchas

- An empty preview has no visits to group. Do not write `pagetime-preview` or IndexedDB to manufacture the older day. Report those steps as covered by `tests/visit-days.test.mjs`.
- The heatmap hour entry stays in [heatmap-hour-visits.md](heatmap-hour-visits.md). This page's hour control is the same hour. Clearing it does not clear a site filter that was already on.
- The count can still be the day-total count when the range reaches past detail retention and the visit list is empty. That is the existing expired empty state.
- Do not click `Clear data` or a delete confirm.
