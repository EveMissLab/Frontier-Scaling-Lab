# ASIRight P2D — Research discovery and historical archive

Status: bounded engineering preview, stacked on P2C. No deployment or scientific/translation/production approval.

## Discovery contract

Two localized search pages (/search/ and /zh/search/) with local deterministic NFKC normalization, case folding, punctuation/whitespace tokenization, literal AND terms, title/identifier/body weighted scoring, deterministic tie-break, bounded query and result size. Filters: series, record type, content language and review state. No third-party API, query collection or external network call. Static initial records remain visible without JavaScript. UI hides/reorders pre-rendered records rather than interpreting user queries as HTML or regular expressions. CJK substring matching, not a semantic or morphological search engine; no fuzzy synonym expansion, embedding or ranking claim.

Public search corpus: four manuscript reading views (two pinned Traditional Chinese originals and two eligible AI-assisted English drafts), seven series aggregate records and four translation revision metadata records = 15 records. Full text is only the same selected material already available in reader previews; no hidden raw original candidates or obsolete translation bodies. Source identity and translation fidelity checks run during index construction. Aggregate series metadata remains provisional. The internal 124-record candidate catalog has a separate maintainer-only terminal search; no candidate publication approval is inferred.

## Archive contract

Seven series summaries, two canonical source snapshots and four translation revisions, with explicit dates, source/translation digests, predecessor links, original and current eligible draft download links. Historical r1 metadata has no obsolete body download. One source-declared relationship: RAI-GSE-06 explicitly names P00–P05 as its prerequisite range, of which P00 is a member; the evidence excerpt and source digest are retained. This is not an independently verified theorem/proof dependency. No automatic graph inference or cross-repository research import.

Machine-readable endpoints /search/index.json and /archive/index.json, linked from the manifest, agent map and llms.txt. Internal catalog and unselected document hashes/paths remain absent from dist. Existing original/translation hashes and source files unchanged. No new dependency or lock change. Thirty interface routes including two new search pages; eight machine-readable endpoints.

## Acceptance

Node search/index/metadata negative tests; repeat deterministic index construction; explicit selected text matching and non-exposure tests; maintainer CLI search. Both OSes run inventory, reader, translation, discovery, build and static-output validation. Linux Chromium tests search interaction (English and Chinese full-text queries, intersected facets, no-result and restored state), archive anchors/history and all page viewports. No automatic publication, DNS change or merge. Current stage is limited to selected material and does not index the full text of all 117 candidate manuscripts. Production dependency policy remains blocked by four Moderate findings, and existing FSL missing validation receipts remain an integration blocker.

Next P3: read-only approved observation and evidence projection; never substitute synthetic fixtures or missing values for measured results.
