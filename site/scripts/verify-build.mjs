import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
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
  for(const l of catalog.locales) assert.ok(page.includes('hreflang="'+htmlLang(l)+'"') && page.includes('href="'+canonicalFor(route.slug,l)+'"'),file+': alternate');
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
assert.equal(htmlFiles.length,items.length+1,'expected 24 content pages and 404');
assert.ok(read('404.html').includes('noindex, nofollow'));
assert.ok(read('robots.txt').includes('Disallow: /'));
assert.ok(read('_headers').includes('X-Robots-Tag: noindex, nofollow'));
assert.ok(!existsSync(join(dist,'evaluation'))&&!existsSync(join(dist,'zh/evaluation')));
assert.deepEqual(JSON.parse(read('ai/manifest.json')),manifest());
const map=JSON.parse(read('.well-known/agent-map.json'));
assert.deepEqual(map.routes,manifest().routes);
assert.deepEqual(map.action_endpoints,[]);
assert.equal(map.research_inventory,'/research/index.json');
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
    for(const r of internalInventory.records)assert.ok(!body.includes(r.source.source_sha256)&&!body.includes(r.source.git_blob_sha)&&!body.includes(r.source.path),'unapproved source record leaked: '+rel+' '+r.id);
  }
  assert.ok(!/(^|\/)(\.env(?:\.|$)|\.git(?:\/|$)|\.dev\.vars)/.test(rel),rel);
}
console.log(JSON.stringify({status:'PASS',pages:items.length,not_found_pages:1,internal_links_checked:links,machine_readable_endpoints:4,inventory_aggregate_only:true,source_records_projected:0,production_ready:false}));
