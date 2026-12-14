# ASIRight P3C — Historical evidence timeline and vintage-aware comparison

Engineering preview stacked on P3B (#27). No independent external verification, new research measurement, production approval or live news publication.

## Source contract

Select two already-inventoried JSON files at FSL commit 3e7a2009883a9ba3f8c202a30eaf50537c71551b:
- data/official_ai_history_2024_2026_v0.9.json (newly selected for P3C);
- data/verified_release_and_price_vintage_2026-11-07.json (existing P3A selection).

Verify pinned Git tree, regular blob, byte length, UTF-8, SHA-256, JSON schema identity and domain constraints. External URLs and assertions remain source-reported, not freshly fetched. No external page bytes or payload digests exist in this projection. 49 event records, 38 source identifiers, 33 distinct URLs; five anchor assertions link to existing events (four same-event/same-source overlaps and one supplementary access-context assertion). Do not count anchors twice or treat matching records from the same source as independent corroboration. No change to P3A or P3B input projections.

## Temporal contract

Preserve publisher calendar date (day precision) of the event, recorded article/subsection publication date, FSL first-capture date and unknown validity end. The capture calendar is Asia/Taipei; no fabricated time of day or UTC conversion. Inclusive cutoff modes:
- captured: event, publication and first capture all on/before cutoff;
- retrospective: event on/before cutoff, with later capture disclosed.

The pinned catalog was first captured on 2026-11-07. At 2025-12-31 the captured view is empty while the retrospective view includes 29 selected events. Empty means no eligible recorded data, not no real-world events. Counts by event year are 9, 20, 20 across 2024–2026; they do not represent full-year field coverage or an intelligence trend.

## Evidence comparison boundary

Six source-recorded historical API point quotes, separate input/cache/output fields, USD per million tokens, preserved decimal strings and null cached price when absent. No interpolation, continuous validity, current availability, matched task cost, provider ranking or causal intelligence trend. Source-declared limitations are displayed. UI labels bilingual; recorded claims remain original English, avoiding unreviewed translations. No news editions backfilled.

## Implementation and acceptance

New bilingual /observatory/history/ views and machine-readable /observatory/history/index.json, manifest and agent map. Local cutoff/provider/kind/year filters, explicit late-capture warning and year-count chart. 34 interface pages, eleven machine-readable endpoints. Static initial contents visible without JavaScript; no external network query, no new dependency. The static leak guard grants a narrow explicit exception for the newly selected history catalog only. CI checks the pinned source identity, temporal boundaries, anchor associations, price contexts, deterministic digest and real Chromium filter interactions. P3A and P3B outputs remain unchanged.

Prior four Moderate dependency findings, missing RAI-GSE full receipts, translation/scientific review and release approval remain unresolved. No merge, deployment or DNS change. Next P4A: separate dated global AI news registry, source and revision policy, no fabricated historical news editions.
