import { catalog, variants } from '../lib/site.mjs';
export const prerender = true;
export function GET() {
  const lines = ['# ASIRight.org', '', '> P3B development preview only; not a live publication or certification.', '', 'Source repository: ' + catalog.repository, 'Sister site: ' + catalog.sister, '', 'Intended site routes (relative to this preview):'];
  for (const { lang, route, href } of variants()) lines.push('- [' + route.title[lang] + '](' + href + ')');
  lines.push('', 'Manifest: /ai/manifest.json', 'Research inventory summary: /research/index.json (aggregate candidates only).', 'Original and English draft reader previews: /papers/index.json (two selected sources; no production approval).', 'Translation registry: /translations/index.json (source-bound draft revisions; no independent semantic review).', 'Local discovery index: /search/index.json (selected full texts and series/revision metadata only).', 'Historical archive: /archive/index.json (no obsolete translation downloads).', 'Observation index: /observatory/index.json (pinned source records, null definitions, scenarios and validation boundaries; no independent measurements).', 'Indicator explorer: /observatory/indicators/index.json (definition coverage and missingness, contextual numeric assertions only).', 'No empirical evaluations, scores or news editions are published in P3B.', '');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
