import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, hrefFor, canonicalFor, htmlLang, otherLang, variants, manifest, ui } from '../src/lib/site.mjs';
test('exact bilingual route pairs and unique paths', () => {
  assert.deepEqual(catalog.locales, ['en','zh']);
  const items = variants();
  assert.equal(items.length, 292);
  assert.equal(new Set(items.map(x => x.href)).size, items.length);
  for (const x of items) assert.ok(items.some(y => y.route.slug === x.route.slug && y.lang === otherLang(x.lang)));
});
test('route paths and canonical host', () => {
  assert.equal(hrefFor('', 'en'), '/');
  assert.equal(hrefFor('', 'zh'), '/zh/');
  assert.equal(hrefFor('news/weekly','zh'), '/zh/news/weekly/');
  assert.equal(canonicalFor('news/weekly','zh'), 'https://asiright.org/zh/news/weekly/');
  assert.throws(() => hrefFor('evaluation','en'));
  assert.throws(() => hrefFor('','de'));
  assert.equal(htmlLang('zh'), 'zh-Hant');
});
test('complete localized editorial fields and UI keys', () => {
  for (const item of catalog.routes) for (const key of ['title','description','body','kicker']) for (const lang of catalog.locales) assert.ok(item[key][lang].trim(), item.slug + ':' + key + ':' + lang);
  for (const item of [...catalog.domains,...catalog.evidence]) for (const key of ['title','description']) for (const lang of catalog.locales) assert.ok(item[key][lang].trim());
  assert.deepEqual(Object.keys(ui.en).sort(),Object.keys(ui.zh).sort());
  for (const lang of catalog.locales) for (const key of catalog.nav) assert.ok(ui[lang][key]);
});
test('exact four news periods, no evaluation route', () => {
  assert.deepEqual(catalog.routes.filter(x => x.kind === 'period').map(x => x.slug), ['news/weekly','news/monthly','news/quarterly','news/annual']);
  assert.ok(!catalog.routes.some(x => x.slug.startsWith('evaluation')));
});
test('manifest is bounded and consistent with route catalog', () => {
  const m = manifest();
  assert.equal(m.stage,'P6');
  assert.equal(m.report_archive,'/news/reports/archive/index.json');
  assert.equal(m.report_index,'/news/reports/index.json');
  assert.equal(m.news_index,'/news/index.json');
  assert.equal(m.capabilities.periodic_news,'four_period_edition_engine_preview');
  assert.equal(m.history_index,'/observatory/history/index.json');
  assert.equal(m.capabilities.historical_observatory,'retrospective_capture_aware_preview');
  assert.equal(hrefFor('observatory/history','zh'),'/zh/observatory/history/');
  assert.equal(m.indicator_index,'/observatory/indicators/index.json');
  assert.equal(m.capabilities.indicator_explorer,'definition_coverage_only');
  assert.equal(hrefFor('observatory/indicators','zh'),'/zh/observatory/indicators/');
  assert.equal(m.observation_index,'/observatory/index.json');
  assert.equal(m.capabilities.observatory,'bounded_read_only_evidence_preview');
  assert.equal(m.research_search,'/search/index.json');
  assert.equal(m.research_archive,'/archive/index.json');
  assert.equal(m.translation_registry,'/translations/index.json');
  assert.ok(m.routes.filter(r=>r.id.startsWith('papers/')).every(r=>r.language==='en'?(r.translation_status==='draft'?r.content_language==='en':r.content_language==='zh-Hant'&&r.translation_status==='not_translated'):r.content_language==='zh-Hant'&&r.translation_status==='original'));
  assert.equal(m.paper_reader,'/papers/index.json');
  assert.equal(m.research_inventory,'/research/index.json');
  assert.equal(m.capabilities.research_catalog,'full_open_research_library_131');
  assert.equal(m.status,'live_open_research_library');
  assert.equal(m.production_ready,false);
  assert.equal(m.capabilities.evaluation,'deferred');
  assert.deepEqual(m.routes.map(x => x.href),variants().map(x => x.href));
  assert.ok(m.routes.every(x => x.status === 'live'));
});
test('source URLs remain separate from intended publication origin', () => {
  assert.equal(new URL(catalog.repository).hostname,'github.com');
  assert.equal(new URL(catalog.sister).hostname,'agiright.org');
  assert.equal(new URL(catalog.intendedOrigin).hostname,'asiright.org');
  assert.equal(catalog.productionReady,false);
});
