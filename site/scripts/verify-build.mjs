import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { papers, readerIndex, paperFor } from '../src/lib/reader-catalog.mjs';
import { readPaper } from '../src/lib/reader-source.mjs';
import { translationFor, translationIndex } from '../src/lib/translation-catalog.mjs';
import { readTranslation } from '../src/lib/translation-source.mjs';
import { buildDiscovery } from '../src/lib/discovery-source.mjs';
import { buildObservatory } from '../src/lib/observation-source.mjs';
import { buildHistory, historyPaths } from '../src/lib/history-source.mjs';
import { assertNewsSourceIsolation } from './news-disclosure.mjs';
import { buildNewsIndex, readNewsRegistry } from '../src/lib/news-source.mjs';
import { buildReportIndex, buildReports, buildArchiveIndex, buildArchive } from '../src/lib/report-source.mjs';
import { validateHistoryModel } from '../src/lib/history-model.mjs';
import { buildIndicatorExplorer } from '../src/lib/indicator-source.mjs';
import { validateIndicatorModel } from '../src/lib/indicator-model.mjs';
import { validateObservationProjection } from '../src/lib/observation-policy.mjs';
import { validateDiscoveryIndex } from '../src/lib/discovery-search.mjs';
import { renderPaper } from '../src/lib/paper-renderer.mjs';
import { catalog, variants, canonicalFor, htmlLang, hrefFor, manifest } from '../src/lib/site.mjs';
const inventorySummary = JSON.parse(readFileSync('src/data/research-inventory-summary.json','utf8'));
const internalInventory = JSON.parse(readFileSync('inventory/catalog.json','utf8'));
const dist = resolve('dist');
const read = p => readFileSync(join(dist,p),'utf8');
function walk(dir) {
  return readdirSync(dir,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(join(dir,x.name)):[join(dir,x.name)]);
}
const items=variants();
let links=0;
for(const {lang,route,href,path} of items){
  const file=path?path+'/index.html':'index.html';
  const page=read(file);
  assert.ok(page.includes('lang="'+htmlLang(lang)+'"'),file+': lang');
  assert.ok(page.includes('index, follow'),file+': live search index tag');
  assert.ok(page.includes('href="'+canonicalFor(route.slug,lang)+'"'),file+': canonical');
  if(route.kind==='paper'){
    assert.ok(!/<link[^>]+rel="alternate"[^>]+hreflang=/.test(page),file+': untranslated alternate');
    const p=paperFor(route.paperId),t=translationFor(p),translated=lang==='en'&&t?.preview_eligible;
    const draft=translated?readTranslation(p.id,t.record.revision):null;
    const r=renderPaper(draft?draft.text:readPaper(p.id).text,draft?draft.record.title:p.original_title);
    const article=page.match(/<article\b[^>]*data-paper-id="[^"]+"[^>]*>/)?.[0]??'';
    assert.ok(article.includes('data-paper-id="'+p.id+'"')&&article.includes('lang="'+route.content_languages[lang]+'"')&&article.includes('data-content-state="'+route.translation_statuses[lang]+'"'),file+': manuscript identity');
    if(draft){assert.ok(article.includes('data-translation-revision="'+draft.record.id+'"'),file+': draft revision');assert.ok(page.includes('AI-assisted English translation draft'),file+': draft disclosure');assert.ok(page.includes('href="'+draft.record.download_url+'"'),file+': draft download');}
    else assert.ok(!article.includes('data-translation-revision='),file+': original not a translation');
    assert.equal((page.match(/<math(?:\s|>)/g)||[]).length,r.math.length,file+': math count');
    assert.ok(page.includes('href="'+p.download_url+'"'),file+': download');
    for(const h of r.headings)assert.ok(page.includes('id="'+h.id+'"')&&page.includes('href="#'+h.id+'"'),file+': contents');
  } else for(const l of catalog.locales) assert.ok(page.includes('hreflang="'+htmlLang(l)+'"') && page.includes('href="'+canonicalFor(route.slug,l)+'"'),file+': alternate');
  assert.equal((page.match(/<h1(?:\s|>)/g)||[]).length,1,file+': h1 count');
  assert.ok(page.includes('id="main-content"'),file+': main');
  for(const match of page.matchAll(/href="(\/[^"#?]*)(?:#([^"]*))?"/g)){
    const [,url,fragment]=match;
    if(url.startsWith('//')) continue;
    const rel=url.replace(/^\//,'');
    const target=url.endsWith('/')?rel+'index.html':rel;
    assert.ok(existsSync(join(dist,target)),file+': missing '+url);
    if(fragment && target.endsWith('.html')) assert.ok(read(target).includes('id="'+fragment+'"'),file+': missing anchor '+fragment);
    links++;
  }
}
const htmlFiles=walk(dist).filter(p=>p.endsWith('.html')).map(p=>relative(dist,p).replaceAll('\\','/'));
assert.equal(htmlFiles.length,items.length+1,'expected 34 content pages and 404');
assert.ok(read('404.html').includes('noindex, nofollow'));
assert.ok(read('robots.txt').includes('Allow: /')&&read('robots.txt').includes('Sitemap: https://asiright.org/sitemap.xml'));
assert.ok(!read('_headers').split('/papers/')[0].includes('noindex'),'global _headers must allow HTML indexing');
assert.ok(read('_headers').includes('X-Robots-Tag: noindex, nofollow'),'raw .md downloads must keep noindex');
const sitemapXml=read('sitemap.xml');
for(const {lang,route} of items)assert.ok(sitemapXml.includes('<loc>'+canonicalFor(route.slug,lang)+'</loc>'),'sitemap missing '+route.slug);
assert.ok(!existsSync(join(dist,'evaluation'))&&!existsSync(join(dist,'zh/evaluation')));
assert.deepEqual(JSON.parse(read('ai/manifest.json')),manifest());
const map=JSON.parse(read('.well-known/agent-map.json'));
assert.deepEqual(map.routes,manifest().routes);
assert.deepEqual(map.action_endpoints,[]);
assert.equal(map.research_inventory,'/research/index.json');
assert.equal(map.paper_reader,'/papers/index.json');
assert.equal(map.translation_registry,'/translations/index.json');
assert.equal(map.research_search,'/search/index.json');
assert.equal(map.research_archive,'/archive/index.json');
assert.equal(map.observation_index,'/observatory/index.json');
assert.equal(map.indicator_index,'/observatory/indicators/index.json');
assert.equal(map.history_index,'/observatory/history/index.json');
assert.equal(map.news_index,'/news/index.json');
assert.equal(map.report_index,'/news/reports/index.json');
const reportIndex=buildReportIndex(),internalReports=buildReports();
const reportArchive=buildArchiveIndex(),privateArchive=buildArchive();
assert.equal(map.report_archive,'/news/reports/archive/index.json');
assert.equal(map.report_archive,manifest().report_archive);
assert.ok(read('llms.txt').includes(map.report_archive));
assert.deepEqual(JSON.parse(read(map.report_archive.slice(1))),reportArchive);
assert.equal(reportArchive.counts.periods,4);
assert.equal(reportArchive.counts.cross_period_comparisons,6);
assert.equal(reportArchive.counts.overlapping_windows,6);
assert.equal(reportArchive.counts.published_editions,0);
assert.equal(reportArchive.limits.publication_enabled,false);
const publicNewsFiles=walk(join(dist,'news')).map(f=>relative(join(dist,'news'),f).replaceAll('\\','/')).sort();
assert.deepEqual(publicNewsFiles,['index.html','index.json','reports/index.json','reports/archive/index.json',
  ...reportIndex.periods.map(p=>p.kind+'/index.html')].sort(),'unexpected news file or edition route');
assert.deepEqual(JSON.parse(read('news/reports/index.json')),reportIndex);
assert.equal(reportIndex.counts.draft_editions,4);assert.equal(reportIndex.counts.blocked_editions,4);assert.equal(reportIndex.counts.published_editions,0);
const news=buildNewsIndex(),internalNews=readNewsRegistry();
assert.deepEqual(JSON.parse(read('news/index.json')),news);
assert.equal(news.counts.published_editions,0);assert.equal(news.counts.approved_events,0);
for(const prefix of ['','zh/']){
  const hub=read(prefix+'news/index.html');assert.ok(hub.includes('id="news-registry-preview"'));
  assert.equal((hub.match(/data-news-count=/g)||[]).length,5);
  assert.ok(hub.includes('id="report-engine-summary"')&&hub.includes('data-report-total-drafts="true">4<'));
  assert.ok(hub.includes('data-report-total-blocked="true">4<'));
  for(const file of ['news/index.html',...news.periods.map(p=>'news/'+p.kind+'/index.html')]){
    const html=read(prefix+file);
    assert.ok(html.includes('id="report-archive-summary"')&&html.includes('href="'+map.report_archive+'"'),prefix+file);
    const totals=reportArchive.counts;
    for(const [key,n] of Object.entries({periods:totals.periods,closed:totals.latest_closed,interim:totals.latest_interim,
      pairs:totals.cross_period_comparisons,overlap:totals.overlapping_windows})){
      assert.ok(html.includes('data-archive-count="'+key+'">'+n+'<'),prefix+file+' '+key);
    }
  }
  for(const period of news.periods){const page=read(prefix+'news/'+period.kind+'/index.html');assert.ok(page.includes('data-news-period="'+period.kind+'"')&&page.includes('data-published-editions="true">0<'));const rp=reportIndex.periods.find(x=>x.kind===period.kind);assert.ok(page.includes('data-report-engine="'+rp.engine_ready+'"')&&page.includes('data-report-drafts="true">'+rp.drafts+'<')&&page.includes('data-report-blocked="true">'+rp.blocked+'<'));}
}
const history=buildHistory();
assert.deepEqual(validateHistoryModel(JSON.parse(read('observatory/history/index.json'))),history);
for(const prefix of ['','zh/']){
  const page=read(prefix+'observatory/history/index.html');
  assert.ok(page.includes('id="history-explorer"')&&page.includes('id="history-form"'));
  assert.equal((page.match(/data-history-event=/g)||[]).length,49);
  assert.equal((page.match(/data-history-anchor=/g)||[]).length,5);
  assert.equal((page.match(/data-history-price=/g)||[]).length,6);
  assert.equal((page.match(/data-history-source-file=/g)||[]).length,2);
  assert.ok(read(prefix+'observatory/index.html').includes('href="/'+prefix+'observatory/history/"'));
}
const indicators=buildIndicatorExplorer();
assert.deepEqual(validateIndicatorModel(JSON.parse(read('observatory/indicators/index.json'))),indicators);
for(const prefix of ['','zh/']){
  const page=read(prefix+'observatory/indicators/index.html');
  assert.ok(page.includes('id="indicator-explorer"')&&page.includes('id="indicator-form"'));
  assert.equal((page.match(/data-indicator-key=/g)||[]).length,92);
  assert.equal((page.match(/data-group-id=/g)||[]).length,17);
  assert.equal((page.match(/data-vendor-value=/g)||[]).length,2);
  assert.equal((page.match(/data-price-card=/g)||[]).length,1);
  assert.ok(read(prefix+'observatory/index.html').includes('href="/'+prefix+'observatory/indicators/"'));
}
const observation=buildObservatory();
assert.deepEqual(validateObservationProjection(JSON.parse(read('observatory/index.json'))),observation.index);
for(const prefix of ['','zh/']){
  const page=read(prefix+'observatory/index.html'),evidence=read(prefix+'experiments/index.html');
  assert.equal((page.match(/data-null-value="true"/g)||[]).length,92);
  assert.equal((page.match(/data-observation-class=/g)||[]).length,7);
  assert.equal((page.match(/data-scenario-id=/g)||[]).length,5);
  assert.equal((page.match(/data-observation-source=/g)||[]).length,9);
  assert.equal((evidence.match(/data-evidence-receipt=/g)||[]).length,3);
  assert.equal((evidence.match(/data-missing-receipt=/g)||[]).length,2);
}
const discovery=buildDiscovery();
assert.deepEqual(validateDiscoveryIndex(JSON.parse(read('search/index.json'))),discovery.index);
assert.deepEqual(JSON.parse(read('archive/index.json')),discovery.archive);
for(const lang of ['en','zh']){
  const prefix=lang==='zh'?'zh/':'';
  const searchPage=read(prefix+'search/index.html'),archivePage=read(prefix+'archive/index.html');
  assert.ok(searchPage.includes('id="discovery-search"')&&searchPage.includes('id="discovery-form"'));
  for(const r of discovery.index.records)assert.ok(searchPage.includes('data-discovery-id="'+r.id+'"'),'missing search record '+r.id);
  for(const r of [...discovery.archive.series,...discovery.archive.timeline,...discovery.archive.relations])assert.ok(archivePage.includes('id="'+r.id+'"'),'missing archive anchor '+r.id);
}
assert.deepEqual(JSON.parse(read('translations/index.json')),translationIndex(papers));
assert.deepEqual(JSON.parse(read('papers/index.json')),readerIndex());
for(const p of papers){const bytes=readFileSync(join(dist,p.download_url.slice(1)));assert.ok(bytes.equals(readPaper(p.id).bytes),'original download differs '+p.id);assert.equal(createHash('sha256').update(bytes).digest('hex'),p.source_sha256);}
const rawPaths=walk(dist).map(f=>relative(dist,f).replaceAll('\\','/')).filter(f=>f.endsWith('.md')).sort();
const draftPaths=[];
for(const p of papers){const t=translationFor(p);if(!t?.preview_eligible)continue;const draft=readTranslation(p.id,t.record.revision),path=t.record.download_url.slice(1);const b=readFileSync(join(dist,path));assert.ok(b.equals(draft.bytes),'draft download differs '+p.id);assert.equal(createHash('sha256').update(b).digest('hex'),t.record.translation.sha256);draftPaths.push(path);}
assert.deepEqual(rawPaths,[...papers.map(p=>p.download_url.slice(1)),...draftPaths].sort(),'unexpected manuscript or historical translation downloads');
assert.ok(!existsSync(join(dist,'translations/registry.json')),'internal translation registry leaked');
assert.ok(read('_headers').includes('Content-Disposition: attachment'));
assert.deepEqual(JSON.parse(read('research/index.json')),inventorySummary);
assert.equal(inventorySummary.counts.approved_for_site,0);
assert.equal(inventorySummary.limits.individual_records_projected,false);
for(const file of ['research/index.html','zh/research/index.html','archive/index.html','zh/archive/index.html'])assert.ok(read(file).includes('id="research-inventory"'),file);
assert.equal(map.status,'live_open_research_library');
assert.ok(read('llms.txt').includes('Official open research publication surface'));
for(const f of walk(dist)){
  const rel=relative(dist,f).replaceAll('\\','/');
  assert.ok(!/(^|\/)(inventory|observation-receipts|source-inventory\.json|source-plan\.json|catalog\.json)(\/|$)/.test(rel),'internal inventory leaked: '+rel);
  if(/\.(html|json|js|txt|css|map)$/.test(rel)){
    const body=readFileSync(f,'utf8');
    assert.ok(!body.includes(privateArchive.archive_sha256)&&!body.includes('shared_different_revision')&&!body.includes('calendar_breakdowns'),'internal report archive leaked: '+rel);
    if(!/^(?:zh\/)?(?:papers\/|search\/)/.test(rel)){
      assertNewsSourceIsolation(rel,body,internalNews.sources,history);
    }
    for(const r of internalReports)assert.ok(![r.id,r.report_sha256,r.selection_sha256,r.title.en,r.title.zh,r.registry_commit,r.registry_sha256].some(value=>body.includes(value)),'unpublished report leaked: '+rel+' '+r.id);
    for(const e of internalNews.events)for(const v of e.revisions)assert.ok(!body.includes(e.id)&&!body.includes(v.title.en)&&!body.includes(v.title.zh)&&!body.includes(v.summary.en)&&!body.includes(v.summary.zh),'unapproved news record leaked: '+rel+' '+e.id);
    if(!/^(?:zh\/)?(?:papers\/|search\/)/.test(rel)){
      for(const r of observation.inventory.records.filter(x=>!x.selected_for_preview&&!historyPaths.includes(x.path)))assert.ok(!body.includes(r.sha256)&&!body.includes(r.git_blob_sha)&&!body.includes(r.path),'unselected observation source leaked: '+rel+' '+r.path);
      for(const r of internalInventory.records){if(papers.some(p=>p.id===r.id))continue;assert.ok(!body.includes(r.source.source_sha256)&&!body.includes(r.source.git_blob_sha)&&!body.includes(r.source.path),'unselected source record leaked: '+rel+' '+r.id);}
    }
  }
  assert.ok(!/(^|\/)(\.env(?:\.|$)|\.git(?:\/|$)|\.dev\.vars)/.test(rel),rel);
}
console.log(JSON.stringify({status:'PASS',pages:items.length,not_found_pages:1,internal_links_checked:links,machine_readable_endpoints:14,archive_comparisons:reportArchive.counts.cross_period_comparisons,report_drafts:reportIndex.counts.draft_editions,blocked_report_drafts:reportIndex.counts.blocked_editions,news_candidates:news.counts.candidate_events,published_news_editions:news.counts.published_editions,historical_events:history.counts.events,historical_source_records:history.counts.source_records,indicator_definitions:indicators.records.length,indicator_groups:indicators.groups.catalogs.length+indicators.groups.dimensions.length+indicators.groups.roles.length,observation_sources:observation.index.counts.selected_sources,unmeasured_indicators:observation.index.counts.unmeasured_indicators,missing_full_receipts:observation.index.counts.missing_full_receipts,discovery_records:discovery.index.counts.records,archive_timeline:discovery.archive.timeline.length,declared_relations:discovery.archive.relations.length,inventory_aggregate_only:true,reader_previews:papers.length,original_downloads_verified:papers.length,translation_downloads_verified:draftPaths.length,production_ready:false}));
