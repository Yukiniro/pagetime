# PageTime feature map

Drive one file per journey. Selectors assume English (`pagetime-language` = `en`). Launch and cleanup are in `../SKILL.md`.

| Feature | File | Surface |
| --- | --- | --- |
| 官网首页与安装说明 | [website-homepage.md](website-homepage.md) | Preview at `/home.html`. Marketing illustrations are separate from the empty dashboard at `/`. |
| 官网内容、FAQ 与中英产品图 | [website-content.md](website-content.md) | Preview at `/home.html`. Ten page locales and Chinese/English text-bearing artwork. |
| 官网常见问题：离开后是否计时，以及 31 天访问明细 | [website-faq.md](website-faq.md) | Preview at `/home.html`. Seven questions. The two new answers stay in plain language and keep the timing-doc link. |
| PageTime 品牌图标 | [brand-mark.md](brand-mark.md) | Preview and extension. Empty ledger is sufficient. |
| 一页账本概览与日期范围 | [overview-range.md](overview-range.md) | Preview or extension. KPI, chart, and heatmap need a non-empty ledger. |
| 当前范围的站点占比 | [site-share.md](site-share.md) | Preview or extension. The share bar needs day totals. An empty preview has no bar. |
| 站点占比账本 | [site-ledger.md](site-ledger.md) | Preview or extension. Search, sort, share, and expand need a non-empty ledger. An empty preview has no rows. |
| 概览顶栏、阅读顺序与可中断过渡 | [overview-shell.md](overview-shell.md) | Preview or extension. An empty ledger still shows the top bar and the date control. |
| 新版概览外观与悬停联动 | [overview-redesign.md](overview-redesign.md) | Preview or extension. Capsule date range, KPI, share bar, ledger, and collapsed heatmap. An empty preview has no ready ledger. |
| 浅色 / 深色双主题与顶栏记录状态 | [theme-topbar.md](theme-topbar.md) | Preview or extension. Empty ledger is sufficient. Checks the capsule top bar, light and dark appearance, the recording dot, and 320px / 375px in all ten languages. |
| 自定义日期不能早于记录开始日 | [custom-range-since.md](custom-range-since.md) | Preview or extension. An empty ledger's `since` is today. |
| 日期范围前后翻页与单日占比 | [range-shift.md](range-shift.md) | Preview or extension. Chart steps need a non-empty ledger. |
| 每个范围都先看站点占比 | [timeline-day-copy.md](timeline-day-copy.md) | Preview or extension. A past day still needs its day totals. |
| 站点详情抽屉、全站占比与站内分布 | [site-detail.md](site-detail.md) | Extension after a real visit. An empty preview has no rank row. The first screen shows the range, the site’s time, and its share of all sites. A single day shows that day's sessions and its 7-day trend. A multi-day range leaves the session list out. |
| 详情内与上一周期的占比变化 | [site-detail-period-compare.md](site-detail-period-compare.md) | Extension after a real visit on a fresh profile. An empty preview has no rank row. The section stays collapsed until opened. A fresh profile has no previous recorded day, so the change is a dash. |
| 站点过滤时活跃时段跟着过滤 | [heatmap-site-filter.md](heatmap-site-filter.md) | Preview or extension with hour rows. An empty preview has no rank row. |
| 活跃时段每格是平均时长 | [heatmap-average.md](heatmap-average.md) | Preview or extension with hour rows. An empty preview does not mount Active hours. The 20-minute readings are in `tests/heatmap-average-copy.test.mjs`. A single local day is [heatmap-single-day.md](heatmap-single-day.md). |
| 点开多日热力格子列出构成平均的那些天 | [heatmap-day-composition.md](heatmap-day-composition.md) | Preview or extension with hour rows on a multi-day range. An empty preview does not mount Active hours. The four-Wednesday reading is in `tests/heatmap-day-composition.test.mjs`. |
| 单日本地日的活跃时段只留一行 | [heatmap-single-day.md](heatmap-single-day.md) | Preview or extension. Today or another one-day range. An empty day shows the heatmap empty line and no cells. |
| 单日热力的某一小时打开访问记录 | [heatmap-hour-visits.md](heatmap-hour-visits.md) | Preview or extension with a single-day heatmap that has duration. An empty preview does not mount Active hours. The three-site reading is in `tests/heatmap-hour-visits.test.mjs`. |
| 占比色块或文字打开站点详情 | [timeline-click.md](timeline-click.md) | Preview or extension with day totals. The text button is the keyboard path. An empty ledger has no segments. |
| 点趋势柱跳到那一天 | [trend-day-click.md](trend-day-click.md) | Preview or extension with a multi-day trend. An empty ledger has no bars. |
| 详情抽屉按日趋势点柱跳到那一天 | [detail-trend-day-click.md](detail-trend-day-click.md) | Preview or extension with a site detail drawer. An empty ledger has no rank row. |
| 单日详情点时段柱过滤活跃时段 | [detail-hour-filter.md](detail-hour-filter.md) | Preview or extension with a single-day site detail drawer. An empty ledger has no rank row. An empty hour is the full column and a keyboard button. Multi-day and past-retention days leave the hour chart unclickable. |
| 设置页记录范围（黑名单 / 白名单） | [recording-scope.md](recording-scope.md) | Preview (`pagetime-preview-settings`) or extension settings message. |
| 设置页名单过滤 | [list-filter.md](list-filter.md) | Preview (`pagetime-preview-settings`) or extension settings message. Pure frontend filter on the current mode's list. |
| 设置页底部文档链接 | [settings-docs.md](settings-docs.md) | Preview or extension. Links open repository docs; no request is made by the page. |
| 导出 JSON / CSV | [export.md](export.md) | Preview or extension. The file is a blob download in the page. A short summary sits beside the saved-file status. |
| 从备份恢复 | [restore.md](restore.md) | Extension. Preview disables the control and does not write preview storage. |
| 恢复前预览备份摘要 | [restore-summary.md](restore-summary.md) | Extension. A file is checked before the confirm; only a valid backup opens it, with a read-only summary. |
| 工具栏 popup | [toolbar-popup.md](toolbar-popup.md) | Extension. The toolbar icon opens `popup.html`. |
| popup 父规则覆盖 | [popup-parent-rule.md](popup-parent-rule.md) | Extension. A parent list entry covers the current host. |
| popup 站点名打开详情 | [popup-site-detail.md](popup-site-detail.md) | Extension. The popup site name opens today's detail drawer. |
| popup 站点名单状态 | [popup-list-status.md](popup-list-status.md) | Extension. The popup status line names a blacklist or whitelist exclusion for the current site. |
| popup 当前站点图标 | [popup-site-icon.md](popup-site-icon.md) | Extension. A current site shows `SiteIcon` beside the name. No site shows no icon. |
| popup 今日前几名 | [popup-top-sites.md](popup-top-sites.md) | Extension. Up to five of today's top sites under the total, in dashboard order; a row opens that site's detail. No data renders no list. |
| 新版 320px 小窗外观 | [popup-redesign.md](popup-redesign.md) | Extension. Compact 320px card: brand row, site panel, hour sparkline, top sites, and the three actions. Light and dark. |
| 站点图标 | [site-favicon.md](site-favicon.md) | Preview shows packaged SVG or the globe and never calls `_favicon`. Extension site details and visits use the browser favicon cache after a real https visit. |
| 访问记录空状态：无匹配与明细已过期 | [visit-expired-empty.md](visit-expired-empty.md) | Extension with day totals older than 31 days. `tests/e2e/visit-expired.spec.mjs` seeds them. |
| 访问记录按天分段并可按小时收窄 | [visit-days.md](visit-days.md) | Preview for the empty list and the hour control. The crowded-range reading is in `tests/visit-days.test.mjs`. |
| 新版访问记录、设置与详情抽屉外观 | [records-settings-detail.md](records-settings-detail.md) | Preview or extension. Empty ledger is enough for Visits and Settings. The drawer needs a rank row. Light and dark both apply. |
