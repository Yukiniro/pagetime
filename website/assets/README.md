# Homepage image assets

Captured from the preview dashboard on main `41de08c9f2ee3e8d39eb76664b7de7fa293a4411` (the ledger after the one-row single-day heatmap). These are static example visuals. The ledger was filled only in the browser session that took the screenshots. Nothing here is a real browsing record, and the pictures are not written into the extension.

Light theme. The overview and the active-hours figure use a 1280×1700 viewport at device scale 2. The site-ledger figure uses viewport width 720 so the rows stay readable in the feature column. Example range: 18–24 October 2026. Recording since 11 October 2026. Sites: github.com, youtube.com, notion.so, developer.mozilla.org, wxt.dev. 24 October totals 4 hours 32 minutes, the same day and total as the homepage caption.

- `dashboard.webp`: 2560×2196, lossless WebP. Chinese overview. Light top bar, custom range 10/18–10/24, site share selected, one searchable site ledger, active hours collapsed. No side column and no “今日时间线”.
- `dashboard-en.webp`: 2560×2116, lossless WebP. The same overview in English. No side column and no “Today's timeline”.
- `ledger.webp` and `ledger-en.webp`: 1360×654, lossless WebP. The site ledger alone: heading, search, and five rows with share and visit counts. The feature section uses this picture. It is not a crop of two ranking columns.
- `timeline.webp` and `timeline-en.webp`: 2400×654, lossless WebP. 24 October 2026 with Active hours open. One row of that day’s hours. Not the weekday average chart, and not the removed timeline band. Hour cells are not a control.

Chinese locales (`zh-CN`, `zh-TW`) use the Chinese files. Every other locale uses the English files. No website asset is copied into `public/` or imported by an extension entrypoint.
