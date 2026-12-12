<p align="center"><img src="assets/branding/pagetime-logo.png" width="96" alt="PageTime"></p>

# PageTime

[English](README.md) · [简体中文](README.zh-CN.md)

See where your browsing time goes. PageTime records visits and active browsing time on this device. For today, the last 7 days, the last 30 days, or a custom range, the ledger shows active time and each site's share.

[Download the GitHub ZIP](https://github.com/Yukiniro/pagetime/releases/latest) · [Website](https://pagetime.yukiniro.workers.dev/home.html)

![PageTime ledger with the top bar, active time, and site share for the selected range](website/assets/dashboard-en.webp)

*Example data, not a capture of real browsing records. After you install, the ledger starts empty.*

## Features

- See active time and site share for today, the last 7 days, the last 30 days, or a custom range. Switch the chart to the daily trend.
- Use active hours to see the habit, and visit history to check a specific time.
- Check today's activity and top sites from the toolbar popup; pause or resume recording.
- Control recording with an allowlist or blocklist, export JSON / CSV, and restore a valid JSON backup.
- Choose from ten interface languages and system, light, or dark themes.

## Install and use

For desktop Chrome and Edge, install the current version from the [GitHub ZIP](https://github.com/Yukiniro/pagetime/releases/latest). The [Chrome Web Store listing](https://chromewebstore.google.com/detail/pagetime/mgkjfbmfjjinomnajdllibjbgjbdhipj) has not caught up with this version.

1. Download the pagetime extension ZIP from GitHub Releases and unzip it into a permanent folder.
2. Open `chrome://extensions` or `edge://extensions` and turn on Developer mode.
3. Choose “Load unpacked” and select that folder. Pin PageTime to the toolbar and start browsing to begin recording.

Click the toolbar icon for today's activity and select “Open dashboard” for the full ledger. PageTime does not import browsing history from before installation.

When updating a manually loaded version, replace the files in the same folder and reload the extension to keep its identity and local records.

## Privacy

No account or data upload. Records stay on your device and contain hostnames and activity, not full URLs, page titles, or page content. Site icons use bundled assets or the browser favicon cache without fetching remote icons.

The overview groups `www.`, `m.`, and `mobile.` prefixes while storage keeps each original hostname. See [Timing rules](docs/timing.md), [Privacy](PRIVACY.md), and [Permissions](docs/permissions.md) for measurement and retention details. Export a backup before deleting records or uninstalling.

## Development and contributions

Use Node.js 24 and npm:

```sh
npm ci
npm run dev:extension
npm run typecheck
npm run build:preview
npm test
npm run build
npm run verify-build
```

Run `npm run dev` for the empty dashboard at `/` and the website at `/home.html`. See the [development guide (Chinese)](docs/development.md), [contributor instructions](AGENTS.md), and [release guide (Chinese)](docs/releasing.md). Ordinary PRs require a Changeset; documentation-only changes may use an empty Changeset.

## License

[Apache-2.0](LICENSE) · Copyright 2026 Yukiniro. See [NOTICE](NOTICE) for notices.
