# 站点详情抽屉与点选过滤

The detail sheet is a right-hand drawer about `min(360px, 92%)` wide, with a circular close control, the site color dot and name, the range, a large duration figure, the share of all sites, and 24 hour bars. The existing bottom-sheet breakpoint and interactions stay the same.

A ranking row filters the overview to that site. The caret opens a drawer with that site's time, its share of all sites in the current range, and its visits. A merged site lists the distribution within that site underneath. A single local day also lists that day's active sessions after the share. A multi-day range leaves that list out. Closing the drawer clears the open site and leaves the filter.

## Sub-features

- Filter: the row button `Filter to <domain>` toggles `filterSite`. A status chip reads `Filtered to <domain>` and offers `Clear filter`. The expanded Active hours heatmap follows this filter; that journey is [heatmap-site-filter.md](heatmap-site-filter.md).
- Drawer: `Details for <domain>` opens a dialog `Site details`. The dialog description and `.detail-range` are the current range chip. Close is `Close details`. The first screen shows that chip, the site’s active time, and `[data-share="all"]` labeled `Share of all sites`. The collapsed comparison with the previous period is [site-detail-period-compare.md](site-detail-period-compare.md). The percentage is the same string as that site’s ledger `.rank-share` for this range: 40 minutes of a 100-minute range is `40.0%`. Filtering to the site does not change it, so it is not `100.0%` unless the site is the whole range. When the range has no active time the figure is `—`. A merged site then shows `Within this site` and `Share of this site`; a hostname with 10 minutes of that 40-minute site reads `25%` of this site. `Subdomain breakdown` is gone. On a single local day, session rows follow that share. Today uses the heading `Today's active sessions`. A single earlier day that still has session rows uses a heading that contains that date. A single day past detail retention leaves the session heading and the list out. A multi-day range (Last 7 days, Last 30 days, or any longer custom span) leaves the session heading, the list, and the empty line out. Totals, daily trend, time of day, and the within-site distribution stay. `View visits` stays after the share.
- Daily trend: one local day shows the 7 local days ending on that day, the same window as the overview trend tab. A multi-day range shows that whole span. Time of day stays on the selected range. A day before recording started stays `Not recorded` when it has no time. Clicking a recorded bar in this trend is [detail-trend-day-click.md](detail-trend-day-click.md).
- Time of day: on a single local day that still lists sessions, clicking an hour bar filters that list. The chip and clear control are [detail-hour-filter.md](detail-hour-filter.md). A multi-day range and a single day past detail retention leave those bars unclickable. This journey does not click them.
- From the drawer, `View visits` goes to Visit history with the search filled by that site. This journey stops before `Delete this site's records` and before `Stop recording this site` / `Add to whitelist`.

## How to get to it (user POV)

Overview, after at least one recorded site. The site ledger is under the chart. The row body filters. The icon button at the end of the row opens details. The drawer is on the right when the viewport is wider than 760px, and a bottom sheet at or below that (`NARROW_DRAWER` in `src/site-detail-panel.jsx`).

## Driving it with Playwright

This journey needs a rank row. On the extension, load the built dashboard only after a real visit has been recorded in that same profile (see Gotchas). Language is English. Viewport 1280×800 so the drawer is the right-hand sheet.

1. Assert `[data-status="ready"]`. If the status is `empty`, stop and fail with the Gotcha. Do not insert a host.
2. Click `getByRole('button', { name: 'Filter to <domain>' })` for a domain that is visible (the e2e visit host is `a.test`). Assert `getByRole('button', { name: 'Filter to <domain>', pressed: true })` and a status whose text is `Filtered to <domain>`.
3. Choose `Last 7 days` in `getByRole('radiogroup', { name: /^Date range/ })`. The chip still says `Filtered to <domain>` (the filter key is kept and recomputed for the new range).
4. Click `getByRole('button', { name: 'Details for <domain>' })`. Assert `getByRole('dialog')` contains heading `Site details`, the domain text, heading `Daily trend`, and heading `Time of day`. `.detail-range` is `Last 7 days`. `[data-share="all"]` includes `Share of all sites`, and its `strong` text equals that domain’s `.rank-share` in the ledger. If another site in the range has active time, that figure is not `100.0%` and not `100%`. When the dialog shows `Within this site`, it also shows `Share of this site` and does not show `Subdomain breakdown`. Assert the dialog text does not include `Today's active sessions`, `Active sessions on`, `No active sessions today`, or `No active sessions on`. Screenshot the open drawer.
5. Click `getByRole('button', { name: 'Close details' })`. The dialog is gone. Focus returns to `Details for <domain>`. The status `Filtered to <domain>` is still there, and the date radiogroup is still `Last 7 days`. Choose `Today` in `getByRole('radiogroup', { name: /^Date range/ })`. Open the drawer again. `.detail-range` is `Today`, `[data-share="all"]` still matches that day’s ledger `.rank-share`, and the dialog contains `Today's active sessions` after `Share of all sites`. Close it. The status `Filtered to <domain>` is still there.
6. Click `Clear filter`. The status chip is gone and the filter button is not pressed.
7. Open the drawer again and click `View visits`. The heading is `Visit history`, and the searchbox `Search sites` has the domain.
8. Reopen the drawer. At 375 and 320 pixels wide, in light and in Dark, `document.documentElement.scrollWidth` is not greater than `clientWidth`. `.detail-range`, `Share of all sites`, and `Close details` are visible. With `emulateMedia({ reducedMotion: 'reduce' })`, open the drawer again. The same range, duration, and share are visible without waiting for motion.

## Gotchas

- A fresh preview stays on `[data-status="empty"]` and has no `Filter to` button. That is a failed precondition, not a cue to seed `pagetime-preview` or IndexedDB. Paging to an earlier day, and the dated session heading, need rows that are already in the ledger. Do not insert them for this journey.
- Producing the row means browsing an http(s) page in the extension profile until the dashboard shows it. `tests/e2e/timing.spec.mjs` maps `a.test` to `127.0.0.1` and waits until the service worker cursor domain is `a.test`. Copy that launch, including headed Chromium. Accruing the visit needs the window focused (`xdotool`); the e2e starts `openbox` when the display has no `_NET_ACTIVE_WINDOW`.
- Do not click `Delete this site's records` or the alertdialog button `Delete records`. The e2e test `deleting a site from the dashboard removes it from the ranking and the detail list` owns that path.
- At or below 760px the dialog is a bottom sheet. A screenshot from the 1280-wide viewport does not prove the narrow layout.
- The filter button's accessible name is the `aria-label` (`Filter to <domain>`), not the visible duration text.
