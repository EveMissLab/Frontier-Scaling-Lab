// P5C is a separate memory-only projection. It is never passed to the P5B disk writer.
import assert from 'node:assert/strict';
import {pages} from '../../release/candidate/copy.mjs';
import {buildCandidate,assertExact,fileManifest} from './candidate-site.mjs';
import {renderPage} from './candidate-render.mjs';
import {checkArtifact} from './beta-preflight.mjs';
import {proposals,readDossier} from './editorial-review.mjs';
import {digest} from './news-registry.mjs';

const baseline='716dce7ec4bcdd8ccbd1396101d63af4deb7c398ca17eee83b06bdc0edf50de5';
const index=p=>p.slice(1)+'index.html';
const json=v=>JSON.stringify(v,null,2)+'\n';
export function verifyIsolation(publicFiles){
  const base=buildCandidate();
  assert.deepEqual(base.model.publications,[]);
  assert.equal(digest(fileManifest(base.files)),baseline,'P5B baseline changed');
  assertExact(base.files,publicFiles);
  return base;
}

export function buildReviewEdition(){
  const dossier=readDossier();
  const base=buildCandidate();
  assert.deepEqual(base.model.publications,[]);
  assert.equal(digest(fileManifest(base.files)),baseline,'P5B baseline changed');
  const files=new Map(base.files);
  const shell=base.model.routes.map(route=>{
    const copy=pages.find(p=>p.id===route.id);
    return {...route,edition:'review',...copy[route.language==='en'?'en':'zh']};
  });
  const drafts=proposals.map((e,i)=>{
    const paper=dossier.sources[Math.floor(i/2)];
    const en=e.language==='en',id='review/'+paper.id;
    const sections=en?[
      ['Research summary',e.summary],
      ['Review status','The Traditional Chinese manuscript is authoritative. The English draft awaits independent review. Publication and reuse of this summary are pending.']
    ]:[
      ['研究摘要',e.summary],
      ['審閱狀態','本文依繁體中文原稿整理。摘要文案與使用權仍待審核，英文草稿也尚待獨立校閱。']
    ];
    return {id,language:e.language,href:(en?'/':'/zh/')+id+'/',code:paper.id.slice(-2),
      title:e.title,lead:e.attribution,sections,edition:'review',draft:true};
  });
  const all=[...shell,...drafts];
  const routes=all.map(({id,language,href})=>({id,language,href}));
  const records=all.filter(p=>p.id!=='search').map(p=>({
    language:p.language,href:p.href,title:p.title,
    passages:p.draft?[p.sections[0][1],p.lead,p.sections[1][1]]:
      [p.lead,...p.sections.map(([h,b])=>h+' — '+b)]
  }));
  const status='editorial_review_only';
  const model={...base.model,stage:'P5C',status,routes,review_only:true};
  const write=(key,value)=>{
    const b=Buffer.from(value);
    checkArtifact(key,b);
    files.set(key,b);
  };
  for(const page of all)write(index(page.href),renderPage(page,all,records));
  write('ai/manifest.json',json(model));
  write('.well-known/agent-map.json',json({manifest:'/ai/manifest.json',search:'/search/index.json',status,action_endpoints:[]}));
  write('search/index.json',json({schema_version:1,scope:status,records}));
  write('llms.txt','# ASIRight.org\n\nEditorial review only. Unpublished drafts. No publication approval.\n\n'+
    all.map(p=>'- ['+p.language+'] '+p.href).join('\n')+'\n\n/ai/manifest.json\n');
  const exposed=[...base.exposed,...drafts.map(p=>p.href)];
  const absent=[...base.absent,'/review/proposals.json','/review-receipts/dossier.json','/review-receipts/receipt.json',
    ...drafts.flatMap(p=>[p.href.slice(0,-1),p.href+'source.md',p.href.replace('/review/','/read/')])];
  assert.equal(new Set([...absent,...exposed]).size,absent.length+exposed.length);
  assert.equal(files.size,base.files.size+drafts.length);
  for(const p of all){
    const html=files.get(index(p.href)).toString();
    assert.ok(html.includes('data-edition="review"') && html.includes('noindex, nofollow'));
    for(const [,link] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
      assert.ok(exposed.includes(link)||link==='#main-content'||link==='https://agiright.org/','unlisted review link');
    }
  }
  return {files,model,exposed,absent,withheld:base.withheld,dossier,base_sha256:baseline};
}
