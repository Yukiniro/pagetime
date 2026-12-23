# 新版访问记录、设置与详情抽屉外观

Visits, Settings, and the site detail drawer follow the dual-theme prototype. Visits shows the page title and a short range note, site capsules, the existing search and hour controls, day headings, and hour groups. Settings stays about 680px wide, grouped under Recording, Appearance, Lists, and Data, with hairlines between rows. Appearance is a three-way capsule: Follow system, Light, and Dark. The site detail drawer is about `min(360px, 92%)` wide on the right, slides in over about 280ms, and drops that offset when motion is reduced. Existing recording, list, export, restore, share, compare, session, trend, visit, and delete controls stay.

## Sub-features

- Visits: heading `Visit history`, the range note, capsules `All` plus any sites in the current list, search `Search sites`, and the `Hour:` control. An empty preview shows `No matching visits`.
- Settings: kickers `Recording`, `Appearance`, `Lists`, and `Data`. `Browsing records` still holds the audio switch and the idle threshold. Appearance radios are `Follow system`, `Light`, and `Dark`. Docs links stay last.
- Drawer: `Site details`, `Close details`, `.detail-range`, `[data-share="all"]`, 24 hour bars, `View visits`. Closing returns focus to the opener.

## How to get to it (user POV)

Open Visits or Settings from the top bar. Open a site detail from a ranking row when the ledger has one.

## Driving it with Playwright

Language is English. Viewport 1280×800. Do not seed `pagetime-preview`. Do not click `Clear data` or a delete confirm.

1. Open `Visits`. The heading is `Visit history`. The note includes the current range chip. `All` is a pressed capsule. Search and `Hour:` stay. The empty line is `No matching visits`. Screenshot light, then set Appearance to Dark and screenshot again.
2. Open `Settings`. The kickers `Recording`, `Appearance`, `Lists`, and `Data` are visible. The Appearance radiogroup offers `Follow system`, `Light`, and `Dark`. `Keep counting while audio plays`, `Idle threshold`, recording scope, export, restore, `Clear data`, and the two docs links stay. Screenshot light and dark.
3. If a rank row exists, open `Details for <domain>`. The dialog is `Site details`. `.detail-range` and `[data-share="all"]` stay. There are 24 hour bars. `Close details` returns focus. Screenshot light and dark. If the ledger is empty, stop after Visits and Settings and report the drawer as covered by `tests/records-settings-detail-redesign.test.mjs`.
4. With `emulateMedia({ reducedMotion: 'reduce' })`, open the drawer again when a row exists. The range, duration, and share stay visible.

## Gotchas

- An empty preview has no visit rows and no rank row. Do not write storage to manufacture them.
- Appearance is the Settings radiogroup, not a dropdown.
- Do not click `Delete this site's records`, `Stop recording this site`, or `Add to whitelist`.
