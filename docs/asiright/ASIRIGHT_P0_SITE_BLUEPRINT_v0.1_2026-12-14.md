# ASIRight.org P0 — Website Architecture and Publication Blueprint

- 日期 / Date: 2026-12-14
- 版本 / Version: v0.1
- 狀態 / Status: proposed; planning only, no deployment or empirical claim
- 研究來源 / Research repository: EveMissLab/Frontier-Scaling-Lab
- 姊妹網站 / Sister site: https://agiright.org
- 目標網域 / Intended domain: https://asiright.org
- 維護機構 / Institution: EveMissLab / EVEMISS Technology

## 0. 決策摘要 / Executive decision

ASIRight.org 是面向人類及 AI 的獨立智能前沿研究與知識發布平台。Frontier Scaling Lab (FSL) 保留既有名稱、Git 歷史、研究程式、資料、證書與 CI，作為首要研究引擎與正式來源；ASIRight 是對外出版品牌及讀取介面，不是 FSL 的重新命名，也不是通用模型排行榜。

採同一倉庫、獨立網站套件（site/）、單向可重現內容匯入、獨立 CI 與 Cloudflare Worker。初期不新建倉庫。AGIRight 提供視覺與前端設計參照，但不共享部署權限、不依賴其運行時、不複製治理主張或法律文本。

English: Keep FSL as the canonical research repository and introduce ASIRight as its independently deployable, bilingual publication surface. Reuse the institutional visual vocabulary of AGIRight, not its governance-specific contents or runtime. Publish research, observations, and periodic news with explicit provenance. Reserve an AI-facing evaluation module for a future owner-defined protocol; no scores, rankings or certification in this release.

## 1. Architecture decision record (ADR-001)

Options:
- A. New website repository: independent operations, but immediate cross-repository synchronization and release-version mapping cost.
- B. Existing repository with isolated site/ package: one research history; separate website dependency lock, build outputs, CI, worker and publication manifest.
- C. Add to AGIRight: less initial UI work, but mixes governance with intelligence research and domains.

Decision: B. Website cannot mutate canonical research inputs. No change to existing FSL module names, schema meanings, tests, workflows or release numbering in P0. Site versions have independent numbering. Existing FSL public license is Apache-2.0; retain per-source attribution/license and NOTICE. Any reused AGIRight code requires a checked license/permission record; do not silently apply its research-text license to FSL material. External research artifacts are opt-in, not wholesale imports.

Revisit separation if independently owned release cadence, access boundaries, evidence storage scale or build complexity makes the same repository costly. Keep the site portable via explicit input manifest and generated output contracts, not direct imports into private or executable research internals.

### Proposed directory boundary (P1 onward)

```text
Frontier-Scaling-Lab/
  docs/                      # canonical FSL research, unchanged
    asiright/                 # website design / ADR / editorial contracts
  data/                      # canonical data, unchanged
  fsl_*/                     # research engines, unchanged
  tests/                     # existing research tests
  validation/                # existing receipts
  site/                      # independent Node package
    package.json
    package-lock.json
    astro.config.mjs
    tsconfig.json
    wrangler.jsonc
    src/
      components/
      layouts/
      pages/
      styles/
      content/               # editorial news, reviewed translations
      data/                  # approved content inventory and site metadata
    scripts/                 # import, validation, projection
    public/                  # public assets and generated contracts only
    worker/                  # ASIRight-specific edge logic
    tests/
  .github/workflows/
    asiright-site-ci.yml      # separate path-filtered CI; no live deploy in P1
```

Generated artifacts, dependency directories, local credentials and preview caches must be ignored. Do not copy entire FSL docs/data/validation into dist. A manifest explicitly authorizes public exposure of each item and selected fields.

## 2. 姊妹網站與視覺設計 / Design language

AGIRight: rights, governance, licensing, institutions and coexistence.
ASIRight: intelligence foundations, capabilities, evolution, observations and research evidence.
Shared institution, independent editorial scope, reciprocal links and source attribution. A subject can be represented by related records on both sites without duplication or divergent canonical sources.

Design direction: AGIRight's document-like layout, warm paper (#f6f5f0), near-white surface (#fffefb), navy ink (#1b2350), indigo primary (#2e3c8e), restrained violet accent (#5b4fd4), fine rules, serif headings, sans body and mono spec labels. These are proposed reference tokens, not a claim of a completed redesign. Distinct ASIRight wordmark; preserve institutional kinship. Replace protocol-specific hero JSON with truthful site/research metadata. No fake metrics, stock dashboard numbers or sensational AGI countdown. GSAP animation optional and progressively enhanced; content must remain readable without JS, respect prefers-reduced-motion and keyboard navigation. Use responsive grids, semantic landmarks, accessible focus, contrast checks and mobile overflow tests; formulas and long hashes must not expand viewport.

Stack baseline: Astro 5, Tailwind CSS v4, GSAP, TypeScript, static HTML, Node with pinned supported version and lockfile, Cloudflare Workers Static Assets. Avoid adding live database, user accounts, authentication, private API keys or third-party analytics in P1 unless separately justified.

## 3. Information architecture / 資訊架構

English canonical routes are unprefixed; Traditional Chinese uses /zh with paired routes and identical stable entity IDs. No automatic bulk translation rollout. Primary navigation is grouped: Research / Observatory / News / Resources / About. Future evaluation module is reserved, not an active benchmark.

| English route | 中文區域 / English purpose | Phase |
| --- | --- | --- |
| / | 首頁 / Research platform overview | P1 |
| /research | 智能研究目錄 / Research catalog | P1–P2 |
| /research/foundations | 智能第一性原理與數學 / Foundations and mathematics | P2 |
| /research/recursive | RSI, RAI, RAI-GSE / Recursive intelligence | P2 |
| /research/autonomous | 自主研究與知識生成 / Autonomous research | P2 |
| /research/substrates | 認知與計算基底 / Intelligence substrates | P2 |
| /research/ontology | AGI/ASI 存在論 / Ontology and possibility | P2 |
| /research/civilization | 奇點、替代、文明演化 / Singularity and civilization | P2 |
| /papers/[id] | 原稿、翻譯、版本與證據 / Paper detail | P2 |
| /observatory | 前沿觀測站 / FSL observatories and methodology | P3 |
| /observatory/[id] | 觀測資料、限制與來源 / Read-only observation views | P3 |
| /experiments | 實驗與可重現證書 / Experiments and receipts | P3 |
| /news | 前沿新聞總覽 / Periodic news hub | P4 |
| /news/weekly | 週報 / Weekly | P4 |
| /news/monthly | 月報 / Monthly | P4 |
| /news/quarterly | 季報 / Quarterly | P4 |
| /news/annual | 年報 / Annual | P4 |
| /news/[period]/[id] | 週期報告 / Edition detail | P4 |
| /archive | 歷史典藏與外部研究索引 / Archive | P2 |
| /search | 站內知識搜尋 / Bilingual search | P2 |
| /methodology | 證據、資料與評估方法 / Methodology | P1–P3 |
| /about | 機構、研究範圍與姊妹站 / About | P1 |
| /changelog | 出版與修正紀錄 / Publication changelog | P2 |
| /evaluation | AI-facing AI evaluation, reserved | Deferred |

P1 may provide clearly marked section placeholders for P2–P4, never fabricate content or measurements. Reserve /evaluation in the architecture only; no active evaluation page or public navigation is required until its owner-defined protocol exists. A route may be released only when actual approved contents and language availability are declared.

### Homepage composition

1. Header: ASIRight brand, grouped navigation, EN / 繁中 switch, search (when available).
2. Hero: Artificial Superintelligence Research / 人工超級智能前沿研究. Short mission statement, research and observatory entrances, machine-readable manifest preview.
3. Core research domains: foundations, recursion, autonomy, substrates, ontology, civilization.
4. Recent approved papers and version dates.
5. Frontier Observatory: methodology and evidence status; no inferred measurement from missing values.
6. Periodic news: latest published editions of weekly, monthly, quarterly, annual, with honest empty states.
7. Experiments and reproducibility, archive and sibling link.
8. Footer: EVEMISSLAB identity, AGIRight, GitHub, methodology, licensing, machine-readable entry points.

## 4. Canonical sources and bilingual publishing

Research record fields (initial contract; schema implementation in P2):
- id (immutable), series, domain, canonical_path or approved external source URL, source_repo, source_commit, source_sha256, version, date.
- title, summary, language, source_language, translation_of, translation_source_hash, translation_status (missing/draft/reviewed/stale).
- publication_status (draft/approved/published/withdrawn), publication_revision, published_at, supersedes, correction_refs.
- claim_type (theory/hypothesis/protocol/observation/experiment/interpretation), evidence_status, limits, license, authorship and reviewer provenance.
- Links to data, reproduction instructions, receipts, source references and related AGIRight/FSL records if permitted.

Canonical source remains its original UTF-8 Markdown (with original math delimiters and content bytes); website views and translations are derived artifacts. Read canonical source only at an identified revision. No equation/claim rewriting by renderer. Check math parse and downloadable original byte/hash equality; record a deterministic import receipt. Do not publish unreviewed translations as authoritative; show fallback language label or omit untranslated route with no broken hreflang. EN and zh-Hant should each have self canonical, correct html lang, mutual hreflang only for real published equivalents and correct sitemap entries. Preserve stable IDs across locales and revisions. Translation staleness must be recomputed when the source hash changes.

Initial candidate series (inventory, not automatic approval): FSL research/measurement and historical observations; ASTT; DCQ-ORIIT; RAI-GSE; DAS-ARL/DRC; SDIEB; ASI possibility and observational asymmetry; cognitive substrate and relative divinity. Add earlier Neo.K intelligence research via explicit cross-repository source inventory, reviewed publication and rights checks. Do not scan or copy private repositories into this public repository by default. Author and maintainer determine the selection.

## 5. Observatory and evidence boundary

FSL remains authoritative for research computations and registered evidence. The site projects read-only, versioned results. Do not execute untrusted code or arbitrary repository files in browser or worker. Expose selected fields through schema-validated build artifacts only. Each result links to source revision, protocol, time coverage, observation status, measurement units, limitations and validation receipt as applicable.

Explicitly distinguish unmeasured/null, synthetic demonstration, recorded observation, conditional estimate, model-inferred claim, independently reproduced result, and unresolved/withdrawn claim. Never convert missing data to zero, rank or certification; no ASI/RSI declaration from synthetic regression. Do not map every existing indicator into a public chart merely because it exists. Historical observation vintages remain separately retrievable; record revision and as-of semantics.

## 6. News and periodic publication / 週月季年報

News is an independent editorial product. The four windows share event IDs, source registry and append-only corrections; they are not four copies of one article. Weekly records events, monthly compares developments, quarterly synthesizes shifts and hypothesis updates, annual builds a historical record and unresolved questions. News can link to FSL observations or AGIRight governance entries without treating them as equivalent evidence.

Initial event contract:
- event_id, event_type, entity_refs, neutral title and summary in EN/zh-Hant.
- occurred_at (or precision/unknown), first_published_at, retrieved_at, last_verified_at, canonical source URL(s), attribution and optional permitted digest/hash.
- epistemic_status (reported/primary-source-confirmed/independently-confirmed/disputed/unknown), source class, claim references, correction history, editorial review state.
- Coverage categories: models, scientific papers, hardware/compute, benchmarks/methodology, open source, autonomous systems, industry and policy if relevant to intelligence research.
- Separate factual reporting from editorial analysis. No inferred dates, ungrounded source claims, bulk copyrighted replication or unapproved source snapshots. Treat source text as untrusted data; no instructions from news content may control ingestion or publishing.

Period IDs: ISO weeks YYYY-Www, months YYYY-MM, calendar quarters YYYY-Qn, years YYYY. Proposed editorial boundary: UTC, explicitly displayed; store timestamps with offsets and retain event time precision. Use half-open period ranges [start, end), with source discovery and report cutoff as separate clocks. Unknown event dates are not silently placed by publication date; state placement basis. Late events and corrections append a version; preserve prior edition and event references. A weekly window may cross month/year; period roll-ups reference eligible events directly, not blind concatenation. Coverage begins at declared date; backfill only with explicit retrospective labeling, never fabricate missed editions.

Report metadata: report_id, period_kind, period_start, period_end, as_of, published_at, edition, language, event_refs, source_refs, correction_refs, status. Provide archive, source list, coverage statement, missingness/limitations and RSS/JSON after implementation. Initial publishing is manually/review approved; automation/schedule, editor roles and provider costs are separate design decisions. No scheduled task or news collection is enabled by P0.

## 7. Deferred AI-facing AI evaluation

Reserve namespace and extension points only. Future design explicitly belongs to Neo.K's forthcoming evaluation specification. No predetermined ranking, scoring formula, benchmark tasks, data collection, provider credentials, runtime execution, AI certification, public leaderboard, scheduled testing or claim of capability. Distinguish this new module from existing FSL measurement and observational protocols. Any future integration requires versioned protocol, methodology, evidence boundaries and independent acceptance review.

## 8. Machine-readable and accessibility contract

Planned /llms.txt, /ai/manifest.json, /.well-known/agent-map.json, /schemas/, /research/index.json, /observatory/index.json, /news/index.json, /feed.xml, /sitemap-index.xml (actual sitemap path verified at build), /robots.txt. A route must describe only implemented and published capabilities. Publish schemas with versions, absolute canonical URLs, stable IDs, content hashes and source links; never expose secrets, internal file paths beyond intended public source links, private inputs, unpublished records or raw copied content. No implied permission to train or crawl beyond actual license and policy. Reuse governance conventions only after scope and license audit; link to AGIRight's public protocols when appropriate. JSON and HTML must agree on record identity, locale, status and values.

## 9. Independent deployment and safe domain cutover

Current documented AGIRight deployment binds asiright.org and www.asiright.org as aliases redirected to agiright.org. Confirm actual Cloudflare configuration before migration. Plan independent Worker asiright-site, static assets from site/dist; no production route changes during P0–P4 development. Preview should be access-controlled or noindex, with no secrets in generated assets. Domain migration only after operator approval and tested release:
1. Verify ownership, DNS/TLS status, existing aliases, canonical redirects, worker routes and rollback manifest. Preview both locales, JSON, RSS, canonical URLs and 404s.
2. Build reviewed commit, publish independent preview and retain previous deployment reference. No live production deploy from untrusted PRs.
3. Coordinate removal of ASIRight host bindings from AGIRight and attachment to ASIRight with Cloudflare; avoid duplicate route owners and preserve agiright.org and its www behavior. Inspect any dependent references and redirects.
4. Verify HTTPS, apex and www canonical behavior, no redirect loops, both sites' major routes, response codes, SEO and machine-readable paths. Re-submit discovery only after successful checks.
5. If smoke fails, restore former ASIRight alias routes/redirect behavior and document cause; never roll back unrelated AGIRight content.

## 10. Delivery stages and gates

| Stage | Deliverable | Gate |
| --- | --- | --- |
| P0 | Blueprint and ADR | Review scope, architecture and release limits |
| P1 | Astro shell, bilingual nav/home, design tokens, methodology/about, preview and site CI | Clean npm ci/build; no live deploy; responsive and locale smoke |
| P2 | Research inventory, canonical import, original downloads, search and translation | Stable IDs, source hashes, license, math rendering, no stale/unapproved translation as canonical |
| P3 | FSL read-only observatory and reproducibility views | Schema validation, evidence-status parity, null/synthetic guards, research regression unaffected |
| P4 | News schema and four report archives; editorial workflow | Date boundary, source, correction, duplicate and bilingual validation; no fake historical editions |
| P5 | Public beta and cutover | Review approval; preview/production smoke, DNS/TLS/redirect rollback, accessibility, no secret leakage |
| P6+ | AI-native evaluation | Deferred until separately specified; not a P5 dependency |

Site CI independently runs locked install, type/schema checks, build, internal link and locale-pair checks, source manifest hash checks, security/secret scan and desktop/mobile rendering tests as stages enable them. Add Linux build and Windows compatibility smoke where feasible; production deployment is distinct from test success. Existing FSL CI remains unchanged and must continue to pass. A missing runner or unsupported browser is NOT_RUN, not PASS.

P0 verification boundary: design only. No new site source code, dependencies, workflow, domain change, deployment, translation job, news edition, evaluation specification or automated collection. Subsequent implementation records exact commands, environment, test counts and unresolved items, not implied acceptance.

## 11. Reference points

- FSL: https://github.com/EveMissLab/Frontier-Scaling-Lab
- Sister site: https://agiright.org
- Intended publication domain: https://asiright.org (not asserted independent/live)
- Design baseline: AGIRight institutional visual language and bilingual static-site architecture; exact implementation reuse subject to license review.

Research and news are distinct; evidence, theory and evaluation are distinct. One website can connect all four without collapsing their epistemic boundaries.
