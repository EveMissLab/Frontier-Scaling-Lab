import { catalog, variants } from '../lib/site.mjs';
export const prerender = true;
export function GET() {
  const lines = ['# ASIRight.org', '', '> P2B development preview only; not a live publication or certification.', '', 'Source repository: ' + catalog.repository, 'Sister site: ' + catalog.sister, '', 'Intended site routes (relative to this preview):'];
  for (const { lang, route, href } of variants()) lines.push('- [' + route.title[lang] + '](' + href + ')');
  lines.push('', 'Manifest: /ai/manifest.json', 'Research inventory summary: /research/index.json (aggregate candidates only).', 'Original manuscript reader previews: /papers/index.json (two selected sources; no translation or production approval).', 'No empirical evaluations, scores or news editions are published in P2B.', '');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
