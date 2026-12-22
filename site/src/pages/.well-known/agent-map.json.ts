import { catalog, manifest } from '../../lib/site.mjs';
export const prerender = true;
export function GET() {
  return new Response(JSON.stringify({ schema_version: '0.1.0', status: 'live_open_research_library', intended_origin: catalog.intendedOrigin, manifest: '/ai/manifest.json', discovery: '/llms.txt', research_inventory: '/research/index.json', paper_reader: '/papers/index.json', translation_registry: '/translations/index.json', research_search: '/search/index.json', research_archive: '/archive/index.json', observation_index: '/observatory/index.json', indicator_index: '/observatory/indicators/index.json', history_index: '/observatory/history/index.json', news_index: '/news/index.json', report_index: '/news/reports/index.json', report_archive: '/news/reports/archive/index.json', routes: manifest().routes, action_endpoints: [] }, null, 2) + '\n', { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
