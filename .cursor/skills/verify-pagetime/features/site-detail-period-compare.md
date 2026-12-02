# 详情内与上一周期的占比变化

Site details keep a comparison with the previous period collapsed until it is opened. The first screen still shows the selected range and that site's live share of all sites. The comparison uses the same previous period as the KPI lines. When the range includes today, both periods stop at the current whole hour and the comparison says `As of HH:00`. The change is in percentage points. It is not colored and it does not say whether the change is good or bad. The ranking does not grow a per-row comparison.

On a fresh profile the first recorded day is today, so yesterday cannot be compared. The opened section shows `—` and one sentence. Do not insert earlier rows to manufacture a numeric change. The 20.0% → 40.0% and +20.0 percentage-point cases are covered by `tests/site-period-share.test.mjs`.

## How to get to it (user POV)

Overview, after at least one recorded site, on a profile whose recording started today. Open `Details for <domain>` from the site ledger. The comparison control is under the live share.

## Driving it with Playwright

This journey needs a rank row. On the extension, load the built dashboard only after a real visit has been recorded in that same fresh profile (see Gotchas). Language is English. Viewport 1280×800 so the drawer is the right-hand sheet.

1. Assert `[data-status="ready"]`. If the status is `empty`, stop and fail with the Gotcha. Do not insert a host.
2. Assert `[data-compare="ms"]` is present. Its text does not include `percentage points`.
3. Click `getByRole('button', { name: 'Details for <domain>' })`. In `getByRole('dialog')`, `.detail-range` is `Today` and `[data-share="all"]` includes `Share of all sites`. The button `vs previous period` has `aria-expanded="false"`. `#period-share-panel` is absent. Screenshot the collapsed drawer.
4. Press `Enter` on `vs previous period`. `aria-expanded` is `true` and `#period-share-panel` is visible. `[data-period-share="change"]` is `—`. There is one `[data-period-share="reason"]`, and its text is either `The previous period starts before the first recorded day.` or `One of these periods has no active time.` The panel text does not include `percentage points`, `better`, or `worse`. `[data-share="all"]` is outside `#period-share-panel`. When the local hour is 1 or later, `[data-period-share="as-of"]` matches `/As of \d{2}:00/`, and `.detail-range` does not include `As of`. Screenshot the open comparison.
5. Press `Enter` again. `#period-share-panel` is gone and `aria-expanded` is `false`.
6. Click `Close details`. The dialog is gone. The site ledger text does not include `vs previous period` or `percentage points`. `[data-compare="ms"]` is still present.
7. Open the drawer again. At 375 and 320 pixels wide, in light and in Dark, `document.documentElement.scrollWidth` is not greater than `clientWidth`. `vs previous period`, `.detail-range`, and `Close details` are visible. With `emulateMedia({ reducedMotion: 'reduce' })`, open the comparison again. The same dash and one reason are visible without waiting for motion.

## Gotchas

- A fresh preview stays on `[data-status="empty"]` and has no `Details for` button. That is a failed precondition, not a cue to seed `pagetime-preview` or IndexedDB.
- Producing the row means browsing an http(s) page in a fresh extension profile until the dashboard shows it. `tests/e2e/timing.spec.mjs` maps `a.test` to `127.0.0.1` and waits until the service worker cursor domain is `a.test`. Copy that launch, including headed Chromium. Accruing the visit needs the window focused (`xdotool`); the e2e starts `openbox` when the display has no `_NET_ACTIVE_WINDOW`.
- A profile that already has a recorded day before today can show numbers instead of `—`. This journey expects a fresh profile. Do not write sample rows to force either result.
- Do not click `Delete this site's records` or `Stop recording this site`.
- At or below 760px the dialog is a bottom sheet. A screenshot from the 1280-wide viewport does not prove the narrow layout.
