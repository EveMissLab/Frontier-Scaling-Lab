# ASIRight.org — P5A public beta preflight

Independent static Astro site inside Frontier-Scaling-Lab. Not a production site; no deployment or DNS changes. P0 blueprint and P1/P1A receipts are in ../docs/asiright/.

## Build and verification

Node 24.22.3 (see .nvmrc), npm 11.19.1 in the resolution runner, lockfile v3. From this directory:
```sh
npm run security:check
npm run inventory:check # requires source commit in local Git object database; use full checkout
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run reader:check
npm run translation:check
# Optional: check append-only history and compare the pinned source paths at an explicit Git revision
# npm run translation:check -- --history-commit <commit> --against-commit <commit>
npm run discovery:check
npm run observatory:check
npm run indicators:check
npm run history:check
npm run news:check
npm run reports:check
npm run build
npm run verify:build
npm run beta:preflight
# To check the production hold separately, npm run beta:release-check exits 2 in P5A.
npm run preview
# Linux with google-chrome (or CHROME_BIN) and Traditional Chinese system fonts
# CI installs fonts-noto-cjk and sets ASIRIGHT_CHECK_CJK=1 to check actual browser fonts.
npm run test:browser
# Stricter future deployment gate (currently expected to block):
npm run security:release
```

P1A supersedes P1's inherited Astro 5/Node 22 lock. Registry-current stable Astro 7.5.1, Tailwind 4.3.5 and GSAP 3.15.1 are pinned exactly, with the resolved registry lock digest recorded in the P1A receipt. Removed unused sitemap, Ajv and Ajv formats. No forced major audit fix, no install lifecycle scripts. The preview audit gate fails closed on unavailable or inconsistent audit data, invalid lock provenance or High/Critical findings. A successful preview audit with residual findings does not authorize deployment. Production dependency gate requires zero known findings under the current policy; no exception has been granted. See the raw and derived audit reports in GitHub Actions artifacts. Four Moderate package findings remain at the candidate observation date; avoid importing untrusted SVG/selectors or exposing dev/build servers until the remaining chain is resolved or separately reviewed.

34 routes (17 per language, including two Chinese originals and two English draft reader pages), one generic 404, fourteen machine-readable preview endpoints. Four news periods have honest empty states. Research-domain links navigate to named sections; P2A adds a fixed-source candidate inventory: 124 tracked Markdown files (117 research candidates, 7 supporting docs) at FSL commit 3e7a2009883a9ba3f8c202a30eaf50537c71551b. `inventory/source-plan.json` is the explicit selection and `inventory/catalog.json` the verified internal index. `src/data/research-inventory-summary.json` is the aggregate inventory projection into the preview, at `/research/index.json` and the bilingual research/archive pages. Use `npm run inventory:write` only to regenerate against the pinned plan; check exact bytes before commit. No automatic cross-repository import, body publication or translation approval. P2B separately selects two already-public RAI-GSE originals for engineering preview only, with source-byte downloads, inert Markdown/MathML, and the /papers/index.json endpoint. P2C adds two full English AI-assisted draft translations under site/translations/en, bound to original source identity and immutable revision hashes in translations/registry.json. English readers show explicitly labeled drafts, Chinese readers show the original. Source and translation downloads remain separate; /translations/index.json describes revision and review state. No reviewed translations or production approval. No hreflang publication equivalence is asserted for these draft readers. Unselected manuscripts, private material, reviewed translations, search, observation values, news editions and evaluation are not included. No production publication approval.

Original UI components and CSS follow the P0 reference design; no AGIRight source component is copied. License and NOTICE of this repository apply to this site code, subject to third-party dependency licenses. Original dependency graph provenance remains documented in the P1 handoff/history.

Separate workflow first audits the lock, then builds Linux/Windows and runs a Chromium responsive smoke on Linux. Browser test checks all 34 pages at 390 and 1280 CSS pixels; checks native MathML dimensions in reader pages and captures four homepage and eight reader screenshots. No deploy credentials, routes, worker binding or publication schedule. The preview blocks indexing via HTML metadata, robots.txt and static headers; this is not access control. Use only approved content in a preview.

Directory-form trailing-slash URLs, intended self canonical links and explicit en/zh-Hant counterparts; do not enable a production sitemap or remove noindex until a separate publication gate. Cloudflare config is a non-deploying scaffold: no custom routes, workers.dev or preview URLs. Do not run wrangler deploy until P5 approval.

## P2D discovery and historical archive

/search/ and /zh/search/ use bounded in-browser literal search and series/type/language/status filters over selected original and eligible draft full texts plus aggregate series and revision metadata. No server search, external API, user-query storage or automatic new source import. No-JS fallback lists the available preview entries. /search/index.json and /archive/index.json are deterministic build-time projections, not the internal candidate inventory. Historical r1 translation bodies stay out of dist. /archive/ and /zh/archive/ show source hashes, version timeline, predecessor links and one explicitly declared prerequisite-range relation; not a scientific dependency graph.

Maintainer-only metadata search of all 124 candidate/support records: npm run inventory:search -- "query" "RAI-GSE" (series optional). The command never enters the public bundle. Scope stays preview-only; no additional individual candidate publication or reviewed translation. No new dependencies.

## P3A evidence projection

Pinned 77 JSON/JSONL data and validation blobs; nine explicitly selected source adapters. Source-plan classifications are provisional. Original blob identity, UTF-8 bytes, JSON syntax and SHA-256 verified on every inventory check. Selected indicator definitions remain null; external claims and historical prices are labeled as FSL-recorded assertions, not reverified or current. Scenario configurations are not estimates or measurements. Validation summaries cannot replace missing full receipts. No Python research execution or external fetch. /observatory/index.json plus bilingual observatory and experiments views; internal inventory report stays outside dist. npm run observatory:check writes deterministic receipts under observation-receipts/. Production gates unchanged.

## P3B indicator explorer

/observatory/indicators/ and its zh-Hant counterpart use the pinned P3A projection only. Local literal ID/Chinese label search and catalog/dimension/role/status filters recompute definition-count denominators; empty fractions are null. All indicator values and unspecified units remain null. Count charts show source states, not capabilities. DCQ-ORIIT dimension/role distributions are kept separate from RRAO. Two manufacturer assertions have separate unit cards. One historical launch API quote has a shared zero-based USD-per-million-tokens scale, not current pricing or a model comparison. The deterministic machine endpoint is /observatory/indicators/index.json. No added dependencies, new measurements or ranking.

## P3C historical timeline

Two pinned FSL JSON files, 49 recorded event entries, 38 source IDs (33 distinct URLs), five vintage anchors linked without double-counting. Local date cutoff, retrospective or capture-aware perspective and provider/kind/year facets. Event dates, source publication and first-capture dates are distinct day-resolution labels. Quotes are isolated historical API points, no interpolation or current-price assertion. The history JSON contains recorded claims, not newly verified provider content. No global coverage, capability trend or backfilled news edition. The original P3A and P3B projections remain unchanged. One additional inventoried source is explicitly selected by P3C; all other unselected source details stay outside dist.

## P4A news registry

Five source-inspected candidates, no approved events or editions. Candidate content stays out of dist (not confidential in this public development repository). UTC half-open report windows and explicit date precision. `npm run news:window -- weekly 2026-W50 2026-12-16T00:00:00Z` is a selection receipt, not a publication. No automated collection. Historical catalog remains separate.

## P4B edition engine

Weekly and monthly edition specs and frozen selection snapshots are in site/news/reports.json. Reconstruct from the exact pinned Git registry, verify source/selection SHA-256, distinguish closed and interim windows, retain exclusions, and require separate report approval. `npm run reports:inspect -- weekly-2026-w50-r1` returns a reconstructed engineering draft (JSON), never publishes. `npm run reports:check` writes deterministic receipts. The initial two drafts were blocked because no event is eligible at their conservative cutoff. The pinned registry is a retrospective replay input, not evidence that this registry existed at the earlier cutoff. No automatic generation or publication; no unpublished content in dist. Full Git history is required. P4C extends the same contract to quarters and years.
To prepare a new ledger entry without writing or publishing, run `npm run reports:prepare -- path/to/spec.json`. The spec uses a full registry commit, explicit cutoff and generation timestamp, author, period and edition number, predecessor digest/correction reason (null for r1), and explicitly sourced analysis (empty array is allowed). Output includes the exact ledger entry and reconstructed draft. Append via reviewed Git change; do not overwrite prior entries.

## P4C periodic archive

Four blocked drafts share a retrospective cutoff. The quarterly timeline uses three months and the annual timeline uses four quarters. Cross-period comparisons use the latest revision of each report window. The archive distinguishes event identities, cited revisions and total appearances. Review actions never enable publication.

Run the following from the site directory with full Git history. The first three commands only print internal JSON. The last writes five report files under `observation-receipts/` for cross-platform comparison.

```sh
npm run reports:inspect -- annual-2026-r1
npm run reports:archive
npm run reports:archive -- weekly-2026-w50-r1 quarterly-2026-q4-r1
npm run reports:check -- --history-commit 772100c74065b7670b233a3e0d34cb5e681df053
```

The bilingual news pages and `/news/reports/archive/index.json` expose aggregate archive state only. Counts of overlapping windows describe the calendar. Empty selections do not measure the frequency of real events. See [P4C implementation and acceptance](../docs/asiright/ASIRIGHT_P4C_PERIODIC_ARCHIVE_2026-12-15.md).

## P5A offline beta preflight

Run the build and audit above in the same full checkout. The development preview remains unindexed. `npm run beta:preflight` verifies the dependency receipt against the current Git commit, CI run, raw audit and lock bytes. It checks the output file inventory, expected static host configuration, attachment headers, loopback GET/HEAD behavior and an offline cutover/rollback model. It writes an internal release decision, a per-platform file manifest and a comparable contract to `beta-receipts/`. A successful preflight can carry a blocked release. `npm run beta:release-check` additionally requires release authorization and exits 2 for that hold. An invalid preflight exits 1. Neither command deploys.

The offline Python workflow reconstructs the exact historical regression inputs only in its disposable checkout. From the repository root, `python -m scripts.replay_rai_gse` checks the replay in a temporary directory. Use `--restore-missing` in a clean, disposable checkout before running the original Python suite there. This writes missing fixture files under validation and refuses to overwrite conflicting bytes. No restoration changes the published source pin.

[Beta checks, approval boundaries and rollback procedure](../docs/asiright/ASIRIGHT_P5A_BETA_PREFLIGHT_2026-12-15.md)

The parity job compares the complete build manifest and release decision plus five P4C report receipts byte for byte. The three plain-text files copied from `public/` use LF on both platforms. The comparison uses the original output digests without post-build line-ending conversions.

## P5B isolated beta candidate

The Astro development preview above remains P5A. Its full-text search, research readers, drafts and raw downloads stay in `dist/`. For content-isolation tests, use a full Git checkout and Node 24 in this directory. The following commands work before dependency installation.

```sh
npm run candidate:build
npm run candidate:verify
# Expected exit code 2 for a valid, unpublished candidate
npm run candidate:release-check
```

The independent output is `dist-beta/`. `release/beta-scope.json` pins the bilingual interface and explicitly selects zero publication excerpts. A digest selects bytes and conveys no editorial approval. Verification reconstructs the complete expected tree, rejects extra or changed files and checks loopback responses. The internal receipts are in `isolation-receipts/`. A previous output with unexpected contents is preserved for inspection and blocks replacement.

For the combined browser checks, build the P5A preview as above and run `npm run test:browser -- --with-candidate`. CI compares both candidate receipts byte for byte on Linux and Windows. The candidate artifact includes the hidden `.well-known/` directory. Neither build command changes the Worker or publishes a site.

[Selection, exclusions and acceptance procedure](../docs/asiright/ASIRIGHT_P5B_CONTENT_ISOLATION_2026-12-15.md)

## P5C · Editorial review

Run `npm run candidate:build`, then `npm run review:check` and `npm run review:preview` with Node 24, Python 3.12 and full Git history. The loopback server adds four bilingual research summaries to the reading and search experience. Only the review edition serves those pages. [Review notes, evidence and remaining decisions](../docs/asiright/ASIRIGHT_P5C_EDITORIAL_REVIEW_2026-12-15.md)

## P5D · Review decisions and version history

Run `npm run governance:ops -- status` for the four current submissions. After `npm run candidate:build`, run `npm run governance:check` to verify source bindings, prior history, reviewer decisions and the isolation of both editions. [Roles, signed responses, version changes and limits](../docs/asiright/ASIRIGHT_P5D_REVIEW_GOVERNANCE_2026-12-15.md)

## P5E · Offline bilingual review console

Run `npm run candidate:build` and `npm run desk:build` before the combined browser checks. Open `desk-output/Review.html` locally to compare the four summaries, flag exceptions and save a private working draft. `npm run desk:check` verifies the console and its isolation. Keep draft files outside the repository or in the ignored `governance-work/` directory. [Review workflow, limits and unsigned P5D handoff](../docs/asiright/ASIRIGHT_P5E_REVIEW_CONSOLE_2026-12-15.md)

## P5F · Review assignments, exceptions and signed returns

Build the P5E-compatible console with `npm run candidate:build` and `npm run desk:build`. Run `npm run routing:check` for the current plan, signed rehearsal and isolation checks. Use the local console to inspect assignments and record dispositions. A separate CLI stages verified P5D returns in a new private directory. [Workflow, simulation and scope](../docs/asiright/ASIRIGHT_P5F_REVIEW_ROUTING_2026-12-15.md)

## P5G · Offline collaboration and review deadlines

Run `npm run deadlines:check` after the P5F check. Open the schedule panel in `desk-output/Review.html` to rehearse the 42, 48 and 72 hour transitions. Share one common work file privately, keep personal drafts separate and resolve divergent handoffs before exchanging further updates. [Clock rules, privacy, verification and CLI](../docs/asiright/ASIRIGHT_P5G_REVIEW_DEADLINES_2026-12-15.md)

## P5H · Version comparison and decision history

Run `npm run lineage:check` after the deadline check. The offline version panel compares the pinned P5G checkpoint to the verified current queue. Inspect linked decision histories, rehearse six changes and save a separate copy of a compatible private draft. [Migration rules, proposal preview and CLI](../docs/asiright/ASIRIGHT_P5H_REVIEW_LINEAGE_2026-12-15.md)
