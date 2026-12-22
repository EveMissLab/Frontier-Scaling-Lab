# ASIRight P1A — Dependency security and publication baseline

Status: candidate migration observed on Linux; committed-lock cross-platform CI pending at authoring. Preview only; no public deployment or security certification.

## Three observed audit snapshots

| Locked graph | Direct dependencies | Low | Moderate | High | Critical | Total | Decision |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| P1 inherited Astro 5 | 7 | 1 | 2 | 12 | 1 | 16 | reject release |
| Reduced Astro 5 candidate | 4 | 1 | 3 | 3 | 1 | 8 | reject migration |
| Registry-current stable candidate | 4 | 0 | 4 | 0 | 0 | 4 | preview candidate; release blocked |

Counts are npm audit's package-level vulnerability entries at the observed date, not independent exploit counts or proof of runtime reachability. Baseline Astro 5 has a critical entry (e.g. advisory https://github.com/advisories/GHSA-26w7-cxv4-gfx2). The 7.x candidate is selected based on the actual registry response and observed audit/build, not the automated audit fix suggestion alone. No npm audit fix --force.

- Inherited and reduced audit: https://github.com/EveMissLab/Frontier-Scaling-Lab/actions/runs/49259664032
- Stable-version diagnostic and Linux build/browser: https://github.com/EveMissLab/Frontier-Scaling-Lab/actions/runs/49259959983
- Candidate artifact: https://github.com/EveMissLab/Frontier-Scaling-Lab/actions/runs/49259959983/artifacts/16737023441

## Committed dependency baseline

Node v24.22.3, npm 11.19.1 on resolution runner; exact stable direct dependencies Astro 7.5.1, @tailwindcss/vite 4.3.5, tailwindcss 4.3.5, GSAP 3.15.1. Removed @astrojs/sitemap, ajv, ajv-formats (not imported in P1). Lockfile v3, 296 non-root package entries including six bundled dependencies. Lock bytes reconstructed from runner output and independently digest-checked: SHA-256 6398ca2d6f97f4e76cfd2560f4579a82b3352e68ec47c832739ebf9a9f30d094, 148709 bytes. package.json adds only security command scripts and description after the candidate; lock bytes retained exactly. Registry origin and SHA-512 integrity checked for unbundled entries and enclosing package for bundled entries. Node pin updated; no site UI components changed in this migration.

Candidate Linux build passed with lifecycle scripts disabled: 24 bilingual pages, 406 internal link checks, three machine-readable endpoints, 48 browser viewport checks, four screenshot captures. Committed P1A adds policy tests and fresh CI; candidate diagnostic is not the final cross-platform acceptance.

## Residual moderate chain

The four reported package entries are astro, svgo, css-select and css-what, linked through transitive dependencies. The underlying reported css-what advisories are:
- https://github.com/advisories/GHSA-4x64-245j-54h4
- https://github.com/advisories/GHSA-2xp8-p559-r942
- https://github.com/advisories/GHSA-9j36-46c5-8qff

No claim of safe reachability or exploit absence. Avoid untrusted SVG/selectors and arbitrary external markup ingestion in preview. Future P2 content pipeline needs its own sanitization and provenance design. No developer server exposed to the public. P5 requires a separate risk decision and a fresh audit. Current dependency release gate is zero known findings, with no waiver.

## Permanent gates

- npm run security:check: all-lock audit, direct version exactness, trusted registry, integrity and bundled-parent verification; fail closed for errors, inconsistent metadata or any High/Critical. Low/Moderate findings remain in the receipt and are marked PASS_WITH_RESIDUAL for preview only.
- npm run security:release: same gate, additionally blocks any known severity. It never deploys or authorizes other release requirements.
- CI runs dependency-security before Linux/Windows installation and tests. npm ci uses --ignore-scripts and --no-audit (audit performed by explicit prior job). Security JSON and browser artifacts retained. No automatic dependency commits, force fixes, deployment credentials or production routes.
- Audit receipts carry observed time, exact lock digest, Node/npm, severity counts and package-level advisory references. Registry outage is BLOCKED, never zero findings. Audit results can change over time.
- P1A scope deliberately excludes FSL research certificates. Existing main/P0/P1 offline regression errors for missing RAI_GSE_P02.json and RAI_GSE_P30_full.json remain an integration blocker; authoritative research owner must restore or regenerate the missing records. No fabrication, skip or test weakening.
- The earlier two diagnostic workflow versions are retained in Git history only; final diff removes the temporary resolution workflow. No live domain, preview URL or public publishing enabled. P1A does not merge P0/P1 or approve release.
