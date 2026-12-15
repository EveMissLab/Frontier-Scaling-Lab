import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pages,labels} from '../../release/candidate/copy.mjs';
import config from '../../release/beta-scope.json' with {type:'json'};
import {renderPage,notFound} from './candidate-render.mjs';
import {selectItems,readCandidates,exact} from './candidate-selection.mjs';
import {digest} from './news-registry.mjs';
import {manifest} from './site.mjs';
import {registry} from './translation-catalog.mjs';
import {publicResources,checkArtifact,sha} from './beta-preflight.mjs';
import {startPreview} from '../../scripts/preview-http.mjs';

export const scope=config;
const assets=['candidate.css','search.js','favicon.svg'];
const headers={'x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff',
  'referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
const json=x=>JSON.stringify(x,null,2)+'\n';
const makePath=(id,lang)=>'/'+(lang==='en'?'':'zh/')+(id==='home'?'':id+'/');
const keyFor=p=>p.slice(1)+(p.endsWith('/')?'index.html':'');
const publicUrl=k=>'/'+k.replace(/(^|\/)index\.html$/,'$1');
const endpoints=['/ai/manifest.json','/.well-known/agent-map.json','/llms.txt','/search/index.json'];

function validateScope(s){
  exact(s,['stage','release_authorized','labels_sha256','pages','assets','items']);
  assert.equal(s.stage,'P5B');
  assert.equal(s.release_authorized,false);
  assert.equal(s.labels_sha256,digest(labels));
  assert.deepEqual(pages.map(p=>p.id),['home','research','methodology','about','search']);
  assert.deepEqual(s.pages,pages.map(p=>({id:p.id,sha256:digest(p)})),'candidate copy needs new pins');
  exact(s.assets,assets);
}
export function buildCandidate(s=scope,sources=readCandidates()){
  validateScope(s);
  const chosen=selectItems(sources,s.items);
  const files=new Map();
  function add(key,data){
    assert.ok(!files.has(key),'duplicate output');
    const bytes=Buffer.from(data);
    if(!assets.includes(key)||key==='favicon.svg')checkArtifact(key,bytes);
    files.set(key,bytes);
  }
  for(const key of assets){
    const path=(key==='favicon.svg'?'../../public/':'../../release/candidate/')+key;
    const bytes=readFileSync(new URL(path,import.meta.url));
    assert.equal(sha(bytes),s.assets[key],'unpinned static asset');
    add(key,bytes);
  }
  const shell=['en','zh-Hant'].flatMap(language=>pages.map(p=>({
    id:p.id,language,href:makePath(p.id,language),...p[language==='en'?'en':'zh']
  })));
  const selected=chosen.map(e=>({id:'read/'+e.id,language:e.language,href:makePath('read/'+e.id,e.language),
    title:e.title,lead:e.summary,sections:[[e.kind,e.attribution]]}));
  const all=[...shell,...selected];
  const records=all.filter(p=>p.id!=='search').map(p=>({
    language:p.language,href:p.href,title:p.title,
    passages:[p.lead,...p.sections.map(([heading,body])=>heading+' — '+body)]
  }));
  for(const page of all)add(keyFor(page.href),renderPage(page,shell,records));
  const routes=shell.map(({id,language,href})=>({id,language,href}));
  const publications=chosen.map((e,i)=>({id:e.id,kind:e.kind,language:e.language,href:selected[i].href,
    source_sha256:e.source_sha256,excerpt_sha256:digest(e)}));
  const model={schema_version:1,site:'ASIRight.org',stage:'P5B',status:'unpublished_candidate',
    production_ready:false,release_authorized:false,routes,publications,endpoints};
  add('ai/manifest.json',json(model));
  add('.well-known/agent-map.json',json({manifest:'/ai/manifest.json',search:'/search/index.json',
    status:model.status,action_endpoints:[]}));
  add('search/index.json',json({schema_version:1,scope:'this_edition_only',records}));
  add('llms.txt','# ASIRight.org\n\nUnpublished bilingual site candidate. Read-only.\n\n'+
    all.map(p=>'- ['+p.language+'] '+p.href).join('\n')+'\n\n/ai/manifest.json\n');
  add('404.html',notFound);
  add('_headers','/*\n'+Object.entries(headers).map(([k,v])=>'  '+k+': '+v+'\n').join(''));
  add('robots.txt','User-agent: *\nDisallow: /\n');
  const exposed=[...files.keys()].filter(k=>!['_headers','404.html'].includes(k)).map(publicUrl);
  const withheld=publicResources(manifest()).filter(p=>!exposed.includes(p));
  const absent=[...new Set([...withheld,...registry.records.map(t=>t.download_url),
    ...withheld.filter(p=>p.endsWith('/')).flatMap(p=>[p+'index.html',p.slice(0,-1)]),
    '/_headers','/.env','/feed.xml','/sitemap-index.xml','/sitemap.xml',
    '/inventory/catalog.json','/news/registry.json','/news/reports.json','/translations/registry.json',
    '/release/beta-scope.json','/beta-receipts/preflight.json','/isolation-receipts/receipt.json',
    '/security-reports/receipt.json','/search.js.map','/dist/','/missing/','/zh/missing/'])];
  assert.ok(absent.every(p=>!exposed.includes(p)));
  for(const [key,bytes] of files){
    if(!key.endsWith('.html'))continue;
    const text=bytes.toString();
    assert.ok(text.includes('name="robots" content="noindex, nofollow"'));
    for(const [,link] of text.matchAll(/(?:href|src)="([^"]+)"/g)){
      assert.ok(exposed.includes(link)||link==='#main-content'||link==='https://agiright.org/','unlisted link in '+key);
    }
  }
  const counts={};
  for(const r of sources)counts[r.kind]=(counts[r.kind]??0)+1;
  return {files,model,exposed,absent,withheld,counts,scope_sha256:digest(s)};
}
export function fileManifest(files){
  return [...files.keys()].sort().map(path=>({path,bytes:files.get(path).length,sha256:sha(files.get(path))}));
}
export function assertExact(expected,actual){
  assert.equal(actual.size,expected.size,'candidate file count changed');
  for(const [key,bytes] of expected)assert.ok(bytes.equals(actual.get(key)??Buffer.alloc(0)) && actual.has(key),
    'candidate file missing or changed: '+key);
}
export function candidateServer(files){
  return startPreview(files,new Map([['/*',headers]]));
}
export async function inspectHttp({files,exposed,absent,withheld}){
  const {server,origin}=await candidateServer(files);
  let requests=0;
  try{
    for(const path of [...exposed,...absent]){
      const missing=absent.includes(path);
      const bytes=files.get(missing?'404.html':keyFor(path));
      for(const method of ['GET','HEAD']){
        const res=await fetch(origin+path+'?isolation=1',{method,redirect:'error',signal:AbortSignal.timeout(5000)});
        assert.equal(res.status,missing?404:200,path);
        for(const [name,value] of Object.entries(headers))assert.equal(res.headers.get(name),value);
        assert.equal(res.headers.get('content-disposition'),null);
        assert.equal(Number(res.headers.get('content-length')),bytes.length);
        const response=Buffer.from(await res.arrayBuffer());
        assert.ok(method==='HEAD'?response.length===0:response.equals(bytes),'unexpected response: '+path);
        requests++;
      }
    }
  }finally{await new Promise(resolve=>server.close(resolve));}
  return {loopback:true,present:exposed.length,absent:absent.length,excluded_preview:withheld.length,requests};
}
