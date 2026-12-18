import { canonicalFor, variants } from '../lib/site.mjs';

export const prerender = true;

export function GET() {
  const lastmod = '2026-12-18';
  const urls = variants().map(({ lang, route }) => {
    const loc = canonicalFor(route.slug, lang);
    const priority = route.slug === '' ? '1.0' : route.kind === 'paper' ? '0.8' : '0.9';
    return `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod><priority>${priority}</priority></url>`;
  });
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
