# 新版 320px 小窗外观

The toolbar popup is a 320px ledger card. The top row is the page-and-clock mark, `PageTime`, and `Data stays on this device`. The current site sits in a rounded panel with a recording dot, `SiteIcon`, the site name, and the status line. `This site today` and the large figure sit beside a 132×44 hour sparkline. Today's total is one row. Up to five top sites use a color dot, a relative bar, and the time. Three wrapped actions sit above `Open overview →`. Light and dark both use the shared tokens. A page with no site shows today's total and no sparkline.

## Sub-features

- Width: `document.documentElement.scrollWidth` stays at most 320. Action labels wrap.
- Brand: `.popup-brand-mark img` is the packaged page-and-clock icon, not a gradient square. The local note is `Data stays on this device`.
- Site card: `.popup-site-card` holds the recording dot, the 24px `SiteIcon` slot, the heading, and `.popup-status`. Recording uses a mint dot. Pause uses a gray dot and `data-paused="true"`. A list exclusion uses a hollow dot.
- Hours: a current site shows `svg.popup-spark`. `about:blank` has no sparkline. The large figure stays `[data-figure="site"]` or `[data-figure="total"]`.
- Top sites: rows keep `.popup-top-name` and `.popup-top-time`. A color dot and a thin bar replace the row icon. No data today renders no `.popup-top`.
- Actions: `Don't record this site`, `Pause recording`, and the `Toolbar badge` switch stay. `Open overview →` focuses an existing dashboard tab.
- Theme: Settings `Light` then `Dark` set `main[data-theme]`. Paused figures use the gray paused color.

## How to get to it (user POV)

Install the extension, leave an http page active, and click the PageTime toolbar icon.

## Driving it with Playwright

Extension only. Fresh profile. Language is English. Drive the popup through `tests/e2e/popup-cdp.mjs`, as in [toolbar-popup.md](toolbar-popup.md).

1. Open the popup on a local http page. Width is 320. The brand mark, `PageTime`, and the local note are visible. The heading is the site. `.popup-site-card` and `svg.popup-spark` are present. Status is `Recording browsing activity`.
2. Confirm `Don't record this site`, `Pause recording`, the `Toolbar badge` switch, and `Open overview →`.
3. Activate `about:blank` and reopen. The heading is `Today's total`. There is no sparkline and no site icon.
4. Pause recording. `data-paused` is `true` and the status is `Recording paused`. Resume afterwards.
5. Set Appearance to Dark, reopen, and read `main[data-theme="dark"]`. Set Light and read `light`.

## Gotchas

- Do not navigate the active tab to `popup.html`.
- Do not seed IndexedDB. A real visit is what puts a site and hours on screen.
- Do not click `Clear data`.
- Existing journeys still cover the list, parent rule, site icon, site detail, and top sites.
