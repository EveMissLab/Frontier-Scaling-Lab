import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { catalog, variants, canonicalFor, htmlLang, hrefFor, manifest } from '../src/lib/site.mjs';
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
assert.equal(map.status,'preview_not_published');
assert.ok(read('llms.txt').includes('not a live publication'));
for(const f of walk(dist)){
  const rel=relative(dist,f).replaceAll('\\','/');
  assert.ok(!/(^|\/)(\.env(?:\.|$)|\.git(?:\/|$)|\.dev\.vars)/.test(rel),rel);
}
console.log(JSON.stringify({status:'PASS',pages:items.length,not_found_pages:1,internal_links_checked:links,machine_readable_endpoints:3,production_ready:false}));
