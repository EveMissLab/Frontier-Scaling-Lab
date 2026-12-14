import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { papers, readerIndex, paperFor } from '../src/lib/reader-catalog.mjs';
import { readPaper } from '../src/lib/reader-source.mjs';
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
  assert.ok(page.includes('noindex, nofollow'),file+': preview guard');
  assert.ok(page.includes('href="'+canonicalFor(route.slug,lang)+'"'),file+': canonical');
  if(route.kind==='paper'){
    assert.ok(!/<link[^>]+rel="alternate"[^>]+hreflang=/.test(page),file+': untranslated alternate');
    const p=paperFor(route.paperId),r=renderPaper(readPaper(p.id).text,p.original_title);
    assert.ok(page.includes('data-paper-id="'+p.id+'"')&&page.includes('lang="zh-Hant"'),file+': manuscript identity');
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
assert.equal(htmlFiles.length,items.length+1,'expected 28 content pages and 404');
assert.ok(read('404.html').includes('noindex, nofollow'));
assert.ok(read('robots.txt').includes('Disallow: /'));
assert.ok(read('_headers').includes('X-Robots-Tag: noindex, nofollow'));
assert.ok(!existsSync(join(dist,'evaluation'))&&!existsSync(join(dist,'zh/evaluation')));
assert.deepEqual(JSON.parse(read('ai/manifest.json')),manifest());
const map=JSON.parse(read('.well-known/agent-map.json'));
assert.deepEqual(map.routes,manifest().routes);
assert.deepEqual(map.action_endpoints,[]);
assert.equal(map.research_inventory,'/research/index.json');
assert.equal(map.paper_reader,'/papers/index.json');
assert.deepEqual(JSON.parse(read('papers/index.json')),readerIndex());
for(const p of papers){const bytes=readFileSync(join(dist,p.download_url.slice(1)));assert.ok(bytes.equals(readPaper(p.id).bytes),'original download differs '+p.id);assert.equal(createHash('sha256').update(bytes).digest('hex'),p.source_sha256);}
const rawPaths=walk(dist).map(f=>relative(dist,f).replaceAll('\\','/')).filter(f=>f.endsWith('.md')).sort();
assert.deepEqual(rawPaths,papers.map(p=>p.download_url.slice(1)).sort(),'unexpected manuscript downloads');
assert.ok(read('_headers').includes('Content-Disposition: attachment'));
assert.deepEqual(JSON.parse(read('research/index.json')),inventorySummary);
assert.equal(inventorySummary.counts.approved_for_site,0);
assert.equal(inventorySummary.limits.individual_records_projected,false);
for(const file of ['research/index.html','zh/research/index.html','archive/index.html','zh/archive/index.html'])assert.ok(read(file).includes('id="research-inventory"'),file);
assert.equal(map.status,'preview_not_published');
assert.ok(read('llms.txt').includes('not a live publication'));
for(const f of walk(dist)){
  const rel=relative(dist,f).replaceAll('\\','/');
  assert.ok(!/(^|\/)(inventory|source-plan\.json|catalog\.json)(\/|$)/.test(rel),'internal inventory leaked: '+rel);
  if(/\.(html|json|js|txt|css|map)$/.test(rel)){
    const body=readFileSync(f,'utf8');
    for(const r of internalInventory.records){if(papers.some(p=>p.id===r.id))continue;assert.ok(!body.includes(r.source.source_sha256)&&!body.includes(r.source.git_blob_sha)&&!body.includes(r.source.path),'unselected source record leaked: '+rel+' '+r.id);}
  }
  assert.ok(!/(^|\/)(\.env(?:\.|$)|\.git(?:\/|$)|\.dev\.vars)/.test(rel),rel);
}
console.log(JSON.stringify({status:'PASS',pages:items.length,not_found_pages:1,internal_links_checked:links,machine_readable_endpoints:5,inventory_aggregate_only:true,reader_previews:papers.length,original_downloads_verified:papers.length,production_ready:false}));
