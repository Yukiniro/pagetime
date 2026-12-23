# 浅色 / 深色双主题与顶栏记录状态

The dashboard sits on the page canvas as one rounded card. Appearance stays Follow system, Light, or Dark. The top bar is the brand, capsule navigation for Overview, Visits, and Settings, the local note, and one compact recording-status capsule. The page heading stays available as `Browsing overview` even when it is visually hidden. Recording shows a mint dot and `Recording`. Paused shows a still gray dot and `Paused`. The capsule itself is the pause or resume control, named `Pause recording` or `Resume recording`. Reduced motion turns the breathing pulse off. The top bar does not scroll sideways at 320px or 375px in any of the ten languages.

## How to get to it (user POV)

Open the preview or the extension dashboard. The top bar is the first row. Appearance is in Settings.

## Driving it with Playwright

Preview origin is the URL `launch` printed. Language is already English. Do not write sample rows. Do not click `Clear data`.

1. At 1440×900 the heading is `Browsing overview`. `getByRole('navigation', { name: 'Main navigation' })` contains `Overview`, `Visits`, and `Settings`. The current page button is `Overview`. The local note is `Data stays on this device`. The status capsule shows `Recording` and its accessible name is `Pause recording`. Its `title` includes `Since`. There is no separate outlined pause button. `.brand img` is the 22px page-and-clock mark. `.app-shell` is the rounded card on the page canvas. `document.documentElement.scrollWidth` equals `clientWidth`.
2. Repeat at 375×812 and 320×700. The same controls stay inside the viewport and the document does not scroll sideways.
3. For each of `zh-CN`, `zh-TW`, `en`, `ja`, `ko`, `de`, `es`, `fr`, `pt-BR`, and `ru`, set `pagetime-language` and reload at 320px and 375px. `scrollWidth` equals `clientWidth`. Do not assert translated strings beyond the absence of horizontal overflow.
4. Open Settings and set Appearance to Dark. `document.documentElement` has class `dark`. The heading, navigation, local note, and recording status stay visible. Set Appearance to Light. The `dark` class is gone. Set Appearance back to Follow system before leaving Settings.
5. With `emulateMedia({ reducedMotion: 'reduce' })`, the recording dot's computed `animation-name` is `none`. Without reduced motion, a live recording dot uses an animation.

## Gotchas

- An empty preview still shows the top bar. Do not seed `pagetime-preview`.
- The hollow dot is for a site that is not recorded. The empty dashboard has no current site, so this journey checks live and paused only.
- Popup layout is a later change. This journey stays on the dashboard and the homepage is [website-homepage.md](website-homepage.md).
