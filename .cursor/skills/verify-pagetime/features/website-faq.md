# Website FAQ: idle counting and 31-day visit details

Surface: preview at `/home.html`. Doctor is in `../SKILL.md`. The homepage shell, images, and installation dialog stay in `website-homepage.md` and `website-content.md`. This journey only checks the FAQ.

## Journey

1. Open `/home.html`. Select English with the first `.home-language` trigger. The menu item is `English`.
2. Click `FAQ` in `Main navigation`. The page reaches `#faq`.
3. Confirm these seven questions, in this order:
   - Which browsers are supported?
   - Do I need an account or have to upload my records?
   - Does it read page contents or record private windows?
   - Does it keep counting after I step away?
   - Can I still look up every visit from a month ago?
   - Can I export and restore my records?
   - Why are there no records just after installation?
4. Open `Does it keep counting after I step away?`. The answer says active time counts the foreground page, time past the idle threshold you set is not counted, the time before that threshold still counts, an unmuted tab that is playing sound can keep counting through “Keep counting while audio plays”, and page text is not read. It does not name IndexedDB, storage keys, or content scripts.
5. Open `Can I still look up every visit from a month ago?`. Only one answer stays open. The answer says each visit is kept for the last 31 days, including today, earlier days still show day totals on the overview, and those days were recorded. It does not say an older day was never recorded.
6. Open `Which browsers are supported?`. The answer still points at the release ZIP and the steps above. It does not present a store listing as the already-synced main install path.
7. Open `Why are there no records just after installation?`. Recording starts after installation, old browser history is not imported, and the product illustrations are separate from your records.
8. `Timing rules and privacy notes` points at `https://github.com/Yukiniro/pagetime/blob/main/docs/timing.md` and opens in a new tab. `Ask on GitHub` remains.
9. Switch the first `.home-language` menu to `简体中文`. Open `离开之后，还会计时吗？` and `一个月前的每一次打开，还能查到吗？`. The answers state the same idle-threshold and audible-switch rules, the last 31 days including today, and that earlier days still have day totals because those days were recorded. `计时规则与隐私说明` points at `docs/timing.zh-CN.md`.
10. At an actual 375px width, open the active-time answer. It wraps inside the viewport, and the document does not overflow horizontally. The new answers do not promise a productivity score, site blocking, or account sync.
11. Reload `/` and confirm `[data-status="empty"]`. FAQ copy does not write a ledger.

Evidence: English and Chinese screenshots with each new answer open, the closed seven-question list, the 375px wrapped answer, and `result.txt` quoting the observed answer text.
