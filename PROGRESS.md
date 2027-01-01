T0705-08 design tokens synced to RULES.md; no existing page styles changed.
T0705-04 merged T0705-04/07/08 wan-rules PRs; main is on WAN constitution v1.2 and design tokens, pending tag v2026.07.05-wan-rules-v1.2.
T0705-04 tag v2026.07.05-wan-rules-v1.2 pushed; main check_wan_constitution.sh PASS.
T0705-13 wan-rules v1.3 synced to CLAUDE.md.
T0705-15 rules slimmed: archived audit items to docs/archive, rewrote BJT entitlement/language/payment/security/architecture notes where applicable.

T0706-04 WAN 宪法 v1.4 已同步到 CLAUDE.md，MERGE_GATE 宪法版本校验保持启用；bjt 新题 mode 门禁在 bjt repo 落地。

T0706-24 WAN 宪法 v1.5 已同步到 CLAUDE.md；新增域名/API入口切换三同步与手动权益 entitlement_log 留痕红线。

T0707-14 WAN 宪法 v1.6 已同步到 CLAUDE.md，FREEZE.md 冻结区同步到仓库根目录；新增冻结区、任务三分类、CC 交付六栏规则。
M0731-22 JapanUsedCars GEO full pack drafted: llms.txt English-first, AI bot robots Allow, FAQ placeholder block, FAQPage JSON-LD, and commercial title/meta prepared for Draft PR.
M0731-26 PR #19 FAQ placeholders replaced with Wan-supplied final English answers; auction inspection sheet trust note and llms.txt facts added on original branch.
M0731-31 JapanUsedCars inquiry form drafted: fake alert replaced with real POST to shared inquiry Worker, Turnstile added, failure path shows fallback email/WhatsApp, no GA added because the page uses first-party beacon only.
JUC-0822-01 JapanUsedCars GEO acquisition pages drafted: added how-it-works, pricing, FAQ, and cases pages; homepage entry, sitemap, and llms.txt synchronized.
JUC-1113-01 JapanUsedCars first-inquiry pack drafted (B内容): fixed translated schema.org @type on /ru/ (ContactPoint) plus three tokenised FAQPage types, added CI gate for schema type names; floating WhatsApp + email dock on every page; new guides /new-zealand/, /hong-kong/ (Traditional Chinese), /auction-sheet/ with home entries, sitemap and llms.txt. Open debts logged: no OG share image, example vehicles have no photos, /cases/ still template-only, zh-Hans master copy for I18N-SSOT not yet created.
JUC-1113-02 JapanUsedCars share image (C包装): Wan-supplied OG image added as assets/og-image.jpg (1200x630); og:image + twitter card injected on every page by the builder, with a CI gate.
# HB-431 · 2026-11-28 · News candidate, not published

Added EN/RU News list and record-driven articles within existing templates/locales/facts, plus navigation/footer, sitemap and llms entries. First article uses approved BR-2026-059 EN and HB-431 RU text, author CATALINA JAPAN K.K.; only existing email/WhatsApp contacts. Existing facts, copy, homepage forms and scripts preserved.

Baseline validator passed twice. News tests and non-Latin-related diagnostic checks pass; official validator remains blocked by approved KEBS/QISJ/CoR/author Latin names. No allowlist relaxation or skipped CI checks. Requires coordinator resolution before production approval. No merge/deploy to production; rollback anchor is base ec3e4a0264f4262a00ba02a7c152e2477a1b9033, revert only this task when eventually released.

HB-431 2026-11-28 resume: approved full-name Latin exceptions KEBS/QISJ/CoR/CATALINA JAPAN K.K. reuse entity decoding and exact boundaries; WhatsApp already exact. Decode existing left/right arrow entities rather than treating entity names as English. Full English sentence and concatenated-name negative probes pass. npm test, constitution v1.19 and all 22 approved-preview files byte parity pass. Wan 13:51 JST “过” binds preview f6d35b09 and unchanged site output; production release pending CI/merge, rollback ec3e4a0.

HB-783 2026-12-11: added zh-hans/zh-hant home only (/zh-hans/, /zh-hant/) from row-supplied Simplified text + OpenCC s2twp; three Japan-registration tags and English FAQ heading tail omitted via registry omit blocks; other pages and news stay en+ru; EN/RU output changes limited to language switch, hreflang, sitemap. Preview pending Wan.

Duet-1211-54 (2026-12-11, B content): verified company-source copy candidate only; localized qualification / operator identity / partner-rental wording as applicable. No production release, price, payment, entitlement, form, configuration or data changes. Await final-copy approval.

Muse-1213-23: USS November news EN/RU candidate; second-review precision fixes applied throughout body/FAQ. Not published.

Muse-1215-13: Approved Civic EP3 / Land Cruiser 70 December article EN/RU; exact build date, EPA/customs distinction and no fixed duty rate. Content candidate; publication verification pending.

HB-923: replace seller CIF quotations with C&F excluding marine insurance across existing languages, metadata and WhatsApp prefill; correct only the specified December 2001 article; preserve destination tax rules, fees, deposits, forms and layout.

Muse-1225-JUCGEO1 (2026-12-26, B content): four C&F reference-price news articles EN/RU (X-Trail to Bristol, Prado to Dar es Salaam, Vezel for Burundi, C-HR for Zimbabwe). Text reviewed (Duet); numbers identical EN/RU. No program, price-list, payment or form changes.
- HB-1084（2026-12-29）：新增问答页类型（facts.answers，每页一问，带 FAQ 结构化数据），首批 2 页：/answers/japanese-car-auction-agent-fees/、/answers/cost-to-ship-used-car-japan-to-dar-es-salaam/（英文 + /zh-hans/）。代购费写法统一为「落槌价不到 100 万日元 5 万，100 万及以上 10 万」：12-08 新闻（英、俄）、其直答、usa/fees。相关旧新闻页加回链。回滚：revert 本 PR 合并提交。
HB-1110 2027-01-01 代购费（5 万／10 万，另加 10% 消费税）写上收费页、首页、FAQ、llms.txt 和代购费问答页；首页加 3 句直答（英俄简繁日）。付款、退款、表单未改。回退：revert 本 PR。
