import test from 'node:test';
import assert from 'node:assert/strict';
import {digest} from '../src/lib/news-registry.mjs';
import {scope,buildCandidate,assertExact,inspectHttp} from '../src/lib/candidate-site.mjs';

const get=(files,key)=>JSON.parse(files.get(key));
const sample=()=>{
  const excerpt={id:'isolation-example',kind:'research',language:'en',source_sha256:digest('exact bytes'),
    title:'Reviewed test item',summary:'A <script>alert(1)</script> in plain text.',attribution:'Test source'};
  const row={id:excerpt.id,kind:excerpt.kind,sha256:excerpt.source_sha256,reviewed_sha256:digest(excerpt),
    state:'approved',approved:true,current:true,rights:true,excerpt,parents:[],private_notes:'DRAFT_CANARY_X1'};
  return {row,pin:{id:row.id,sha256:row.reviewed_sha256}};
};
test('candidate builds only pinned bilingual copy, never the preview output or feed',()=>{
  const {files}=buildCandidate(),m=get(files,'ai/manifest.json');
  assert.equal(m.routes.length,10);assert.equal(m.production_ready,false);
  assert.equal(m.release_authorized,false);assert.equal(m.publications.length,0);
  assert.deepEqual(get(files,'.well-known/agent-map.json').action_endpoints,[]);
  assert.equal(get(files,'search/index.json').records.length,8);
  for(const page of m.routes){
    const html=files.get(page.href.slice(1)+'index.html').toString();
    assert.ok(html.includes('lang="'+page.language+'"'));
    assert.ok(html.includes('noindex, nofollow'));assert.ok(html.includes('id="main-content"'));
    assert.ok(!html.includes('hreflang='));
  }
  for(const key of files.keys())assert.doesNotMatch(key,/^(?:papers|archive|translations|news|observatory|feed|sitemap|_astro|beta-receipts)\b|\.md$|\.map$/);
  for(const bytes of files.values())assert.doesNotMatch(bytes.toString(),/rai-gse-|P5A|review_events|event-anthropic|2026-w50|\.md\b|github\.com/i);
});
test('scope rejects approvals, unpinned copy, missing pages and changed assets',()=>{
  for(const change of [x=>x.release_authorized=true,x=>x.deploy=true,x=>x.pages.pop(),
    x=>x.pages[0].sha256='0'.repeat(64),x=>x.assets['candidate.css']='f'.repeat(64),x=>x.items.push({id:'rogue'})]){
    const s=structuredClone(scope);change(s);assert.throws(()=>buildCandidate(s));
  }
});
test('an opted-in excerpt reaches only its declared locale and selected index, not private notes',()=>{
  const {row,pin}=sample(),{files}=buildCandidate({...scope,items:[pin]},[row]);
  const m=get(files,'ai/manifest.json'),[p]=m.publications;
  const html=files.get(p.href.slice(1)+'index.html').toString();
  assert.equal(p.language,'en');
  assert.match(html,/&lt;script&gt;/);
  assert.ok(get(files,'search/index.json').records.some(x=>x.href===p.href));
  assert.ok(files.get('search/index.html').toString().includes(p.href));
  assert.ok(!files.has('zh/'+p.href.slice(1)+'index.html'));
  assert.ok(!files.get('zh/search/index.html').toString().includes(p.href));
  for(const [key,bytes] of files){
    assert.ok(!bytes.toString().includes(row.private_notes));
    if(key.endsWith('.html'))assert.ok(!bytes.toString().includes('<script>alert'));
  }
});
test('unselected source changes have zero effect on every candidate byte',()=>{
  const {row}=sample();
  const a=buildCandidate(scope,[row]);
  row.private_notes='unreleased';row.excerpt.title='SECRET';row.state='withdrawn';
  assertExact(a.files,buildCandidate(scope,[row]).files);
});
test('explicitly detect hidden, changed, missing and same-count swapped output files',()=>{
  const {files}=buildCandidate();
  for(const key of ['index.html','zh/index.html','candidate.css','search.js','ai/manifest.json','search/index.json','404.html','favicon.svg','_headers']){
    const modified=new Map(files);modified.set(key,Buffer.concat([files.get(key),Buffer.from('poison')]));
    assert.throws(()=>assertExact(files,modified));
  }
  for(const key of ['.env','papers/hidden/source.md','feed.xml','news/index.json','search.map','private.json']){
    const extra=new Map(files);extra.set(key,Buffer.from('secret'));
    assert.throws(()=>assertExact(files,extra));extra.delete('index.html');
    assert.throws(()=>assertExact(files,extra));
  }
});
test('HTTP probes exercise every withheld preview route and both historical translations',async()=>{
  const built=buildCandidate();
  const check=await inspectHttp(built);
  assert.equal(check.excluded_preview,38);
  assert.ok(check.absent>check.excluded_preview);
  assert.equal(check.requests,2*(check.present+check.absent));
});
test('search displays short descriptions but can also match individual sections',()=>{
  const {files}=buildCandidate(),html=files.get('search/index.html').toString();
  const {records}=get(files,'search/index.json');
  const research=records.find(r=>r.href==='/research/');
  assert.ok(research.passages.some(s=>s.includes('Recursive improvement')));
  assert.match(html,/<p>Each question points to a different way of observing change\.<\/p>/);
  assert.doesNotMatch(html,/<p>Each question[^<]+Recursive/);
});
