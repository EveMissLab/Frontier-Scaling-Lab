# ASIRight P4B — Weekly and monthly edition engine

Engineering preview stacked on P4A (#29). The event registry remains unchanged.

## Immutable inputs

Two internal r1 draft specs and selection snapshots in site/news/reports.json: 2026-W50 (closed window) and 2026-12 (interim window). Both use the P4A registry pinned at f260c4784e7355b7cf87f4bee7ae3d29e9cf996c, and retrospective replay as-of 2026-12-14T22:00:00Z (2026-12-15 06:00 Asia/Taipei). The generation record uses the first draft commit time, 2026-12-14T22:22:05Z. This later registry is a replay input; it does not establish that the registry existed at the earlier cutoff. The five day-only captures are conservatively unavailable until the local day ends; no approved events exist. Both drafts are blocked, not published or evidence of no global events. W50 predates capture start; December has partial capture coverage.

## Edition contract

Reconstruct facts from exact approved event revisions with source IDs, metadata hashes, source-reported status and evidence limits. Monthly comparisons use selected event revisions directly, never concatenated weekly prose. Editorial analysis is separate, explicitly authored and references exact selected revision hashes. Empty analysis allowed. Do not infer capability trends from counts. Each edition stores source registry commit/digest, selection snapshot/digest, coverage, generation and cutoff dates, predecessor and correction reason. Recomputed digest binds report contents; append-only ledger check preserves prior entries and review events. Independent report reviewer (distinct from report author) approves/rejects/withdraws exact report digest. Event approval and report approval are separate; neither enables publication. Reviewer identities are repository declarations, not signed credentials. Synthetic positive cases are tests only.

## Operation and projection

reports:prepare reads a supplied JSON spec and prints a proposed ledger entry and reconstructed draft, without writing. reports:inspect reconstructs a known draft. reports:check verifies pinned source/selection and previous ledger, emits internal JSON receipts. Public /news/reports/index.json and bilingual hub/period pages show aggregate readiness and review states only. No unpublished draft content in dist, but public Git history and CI artifacts are not confidential. No automatic generation, collection, publishing, new dependency, deployment or DNS change. Existing release and research integration blockers remain. Next P4C: quarter/year engine, cross-period archive and report revision linkage.
