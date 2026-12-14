import { catalog, variants } from '../lib/site.mjs';
export const prerender = true;
export function GET() {
  const lines = ['# ASIRight.org', '', '> P1 development preview only; not a live publication or certification.', '', 'Source repository: ' + catalog.repository, 'Sister site: ' + catalog.sister, '', 'Intended site routes (relative to this preview):'];
  for (const { lang, route, href } of variants()) lines.push('- [' + route.title[lang] + '](' + href + ')');
  lines.push('', 'Manifest: /ai/manifest.json', 'No empirical evaluations, scores or news editions are published in P1.', '');
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
