# ASIRight P1 — Foundation handoff

Status: implementation candidate, pending CI acceptance. P0 remains a separate draft PR; P1 is stacked on the P0 head. This document does not assert that runtime tests passed.

- Original Astro/Tailwind/GSAP components; institutional visual reference from AGIRight.
- 12 English and 12 zh-Hant static routes from one data catalog, four news-period empty states, explicit preview statuses.
- Separate package and lockfile, read-only source links, bilingual path and metadata contracts, minimal machine-readable manifest, discovery and agent map.
- Noindex preview and no domain routes, no live deployment. No evaluation route; no research or news import.
- CI: locked installation, Node contract tests, Astro build and generated-HTML/machine-readable link checks on Linux/Windows; Chromium responsive smoke on Linux.
- Local npm registry access was unavailable in the authoring environment. Build/browser acceptance remains dependent on the actual CI result. Do not infer PASS from file creation or a synthetic test.
- Decisions: use trailing-slash directory output for static hosting; reserve search and paper-level catalog for P2; defer sitemap until publication; use 390/1280 viewport checks and reduced-motion browser tests. P0's proposed route names are preserved semantically, with trailing slash normalization.
- Next: review P1 CI and screenshot artifacts, correct any defects, then merge in dependency order (P0 before P1) or retarget P1 to main once P0 is merged; P2 starts after acceptance. No merge or cutover in this round.
