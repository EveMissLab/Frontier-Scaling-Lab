# ASIRight.org — P1 development preview

Independent static Astro site inside Frontier-Scaling-Lab. Not a production site; no deployment or DNS changes. P0 blueprint is in ../docs/asiright/.

## Build and verification

Node 22.16.0, npm 10.9.2; lockfile v3. From this directory:
```sh
npm ci
npm test
npm run build
npm run verify:build
npm run preview
# Linux with google-chrome (or CHROME_BIN):
npm run test:browser
```

24 paired English / Traditional Chinese routes (12 per language), one generic 404, three machine-readable preview endpoints. Four news periods have honest empty states. Research-domain links navigate to named sections; paper imports, observation values, search, news editions and evaluation are not implemented. No canonical research bytes or private material are copied.

The dependency graph is derived from the existing AGIRight lockfile at commit 823a275bb9b8cdce218a6ef902a111c1b40ce85a (lock blob 1935a4a689f5eec1a21b9b7438736e65753c88f4), with only the root package identity/version/engine changed. Dependency names/ranges and locked integrity records are preserved. Original UI components and CSS follow the P0 reference design; no AGIRight source component is copied. License and NOTICE of this repository apply to this site code, subject to third-party dependency licenses.

Separate workflow builds Linux/Windows and runs a real Chromium responsive smoke on Linux. Browser test checks all 24 pages at 390 and 1280 CSS pixels; captures four homepage screenshots. No deploy credentials, routes, worker binding or publication schedule. The preview blocks indexing via HTML metadata, robots.txt and static headers; this is not access control. Use only approved content in a preview.

P1 uses directory-form trailing-slash URLs, intended self canonical links and explicit en/zh-Hant counterparts; do not enable a production sitemap or remove noindex until a separate publication gate. Cloudflare config is a non-deploying scaffold: no custom routes, workers.dev or preview URLs. Do not run wrangler deploy until P5 approval.
