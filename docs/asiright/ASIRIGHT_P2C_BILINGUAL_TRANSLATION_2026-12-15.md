# ASIRight P2C — Bilingual translation and canonical version consistency

Status: engineering preview, not production publication or independent scientific/semantic review. Stacked on P2B (#23).

## Actual translation assets

Two full English AI-assisted drafts for the selected public-source RAI-GSE-00 and RAI-GSE-06 manuscripts. The Chinese originals remain unchanged and authoritative at FSL commit 3e7a2009883a9ba3f8c202a30eaf50537c71551b.

| Paper | Original version | Active draft | Active SHA-256 |
| --- | --- | --- | --- |
| RAI-GSE-00 | v0.1.0 | rai-gse-00-en-r2 | fc60d9f2dfef07969deebf71c0fbb969d99b48f8ba642ed194eca4d84fbfdb53 |
| RAI-GSE-06 | v0.7.0 | rai-gse-06-en-r2 | 5b0c0964d38ea0e5f68f457f481d3b39655983cc64f9e4afec85f1fb39ebd7fc |

r1 is retained as a historical draft. r2 adds only a standalone AI-assisted draft/provenance notice to the same translation body. Two active drafts, four retained revisions, no reviewed translation. UTF-8 LF checkout rules and SHA-256 byte identity are enforced. Draft download paths are versioned, separate from original source download; only active eligible drafts are projected. No new external or private source imports.

## Revision and review model

- Registry records bind a logical paper ID, original repo/path/commit/version/hash, independent translation revision, exact UTF-8 byte length/hash, author/method and event ledger. Predecessor must exist; duplicate IDs, missing predecessors and empty revisions are rejected. Historical bytes and review-event prefixes are checked; append-only comparison against an explicit previous Git registry is available and CI uses the pinned P2C baseline 65a92a4e03d4022cea97d885cbb1413d1c733688. Preserve that object for future CI or migrate the history anchor explicitly when squashing.
- Lifecycle: draft -> review_requested -> reviewed or changes_requested; withdrawal allowed under policy. No acceptance without an explicit request, allowed independent reviewer identity, translation_fidelity scope, note and matching source and translation digests. This is repository policy evidence, not authenticated reviewer signatures. Current reviewer allowlist is empty; no actual acceptance event. Synthetic review fixtures only.
- Stale if the activated canonical source repo/path/version/hash differs; missing source is unavailable. Identical source bytes/version/path across another commit remain current; origin commit stays recorded. Old review cannot move to changed translation bytes or a new source hash. No silent fallback to an older draft revision; stale/withdrawn/changes-requested are ineligible. Preview routes fall back to the original if no eligible current draft, while current selected translation verification fails closed until repaired.
- Optional explicit Git commit comparison checks the selected source paths and bytes at that revision. It does not discover a new version under another path automatically; activating a new canonical revision requires a reviewed identity mapping. No remote fetch or periodic monitoring.

## Structural vs semantic fidelity

Use the existing bounded renderer and Markdown parser. Compare the exact sequence and display/inline kind of TeX expressions, code units, heading levels, table shape and numeric tokens, literal reference URLs. Independent prose/terminology/claim review is still required. A synthetic changed-meaning example deliberately passes structural comparison and remains unreviewed. Do not treat mathematical rendering, matching code or hashes as proof of the claims.

## Website contract

English reader displays the English draft, zh-Hant reader displays the original. Visible draft status, source/translation hashes and revision, original download and separate draft download, machine-readable /translations/index.json and reader index language-specific metadata. No hreflang equivalence on draft paper pages, no indexing, no production deployment. Source candidate inventory remains aggregate-only, no remaining 115 research candidates released. Existing dependency lock unchanged. Prior four Moderate dependency findings and two missing FSL RAI-GSE certificates remain release/integration blockers.

Final CI acceptance is separate from authoring. P2D: approved local search and historical archive, preserving language and evidence distinctions.
