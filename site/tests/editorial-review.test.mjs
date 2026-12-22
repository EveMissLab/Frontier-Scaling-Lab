import test from 'node:test';
import assert from 'node:assert/strict';
import {digest} from '../src/lib/news-registry.mjs';
import {buildCandidate,scope,fileManifest,inspectHttp} from '../src/lib/candidate-site.mjs';
import {readCandidates,selectItems} from '../src/lib/candidate-selection.mjs';
import {readDossier,prepareBatch,verifyPreviewSources,proposals} from '../src/lib/editorial-review.mjs';
import {buildReviewEdition,verifyIsolation} from '../src/lib/review-edition.mjs';

const ids=['rai-gse-00','rai-gse-00-en-r2','rai-gse-06','rai-gse-06-en-r2'];
const changed=fn=>{const x=structuredClone(proposals);fn(x);return x;};
const sources=readCandidates();

test('two exact source pairs, real pending decisions and no accepted excerpts',()=>{
  const d=readDossier();
  assert.deepEqual(d.entries.map(e=>e.id),ids);
  assert.deepEqual(d.entries.map(e=>e.language),['zh-Hant','en','zh-Hant','en']);
  assert.ok(d.entries.every(e=>e.excerpt_sha256===digest(proposals.find(x=>x.id===e.id))));
  assert.deepEqual(d.entries.map(e=>e.parent_excerpt_sha256),[null,digest(proposals[0]),null,digest(proposals[2])]);
  assert.equal(d.entries.filter(e=>e.blockers.includes('translation_fidelity')).length,2);
  assert.equal(d.entries.filter(e=>e.blockers.includes('item_rights')).length,4);
  assert.equal(d.entries.filter(e=>e.blockers.includes('independent_reviewer_unassigned')).length,2);
  assert.equal(d.release_authorized,false);
  assert.equal(d.decision,'HOLD');
  assert.throws(()=>selectItems(sources,d.pins),/ineligible/);
  for(const pin of d.pins)assert.throws(()=>buildCandidate({...scope,items:[pin]}),/ineligible/);
});

for(const [name,change] of Object.entries({
  'lost original':x=>x.shift(),
  'extra supporting document':x=>x.push({...x[0],id:'support'}),
  'duplicate':x=>x[2]=x[0],
  'wrong parent':x=>[x[1],x[3]]=[x[3],x[1]],
  'stale revision':x=>x[1].id='rai-gse-00-en-r1',
  'locale swap':x=>x[2].language='en',
  'false approval':x=>x[0].production_approved=true,
  'forged rights':x=>x[1].rights=true,
  'changed source':x=>x[0].source_sha256='0'.repeat(64),
  'changed translation':x=>x[3].source_sha256=x[1].source_sha256,
  'changed numeral':x=>x[0].summary=x[0].summary.replace('1/8','1/7'),
  'missing caveat':x=>x[3].summary=x[3].summary.slice(0,-45),
  'repurposed credit':x=>x[0].attribution='anonymous'
}))test('dossier rejects '+name,()=>assert.throws(()=>readDossier(changed(change))));

test('a source or translation substitution fails before any reviewer handoff',()=>{
  assert.throws(()=>verifyPreviewSources(proposals,()=>{throw Error('missing pinned source');}),/missing pinned source/);
  assert.throws(()=>verifyPreviewSources(proposals,undefined,()=>({bytes:Buffer.from('changed')})),/translation bytes/);
});
test('publication handoff cannot promote a pair with only one decision or changed upstream text',()=>{
  const d=readDossier();
  const rows=structuredClone(sources);
  for(const e of proposals){
    const row=rows.find(r=>r.id===e.id);
    Object.assign(row,{state:'approved',approved:true,rights:true,excerpt:e,reviewed_sha256:digest(e)});
  }
  assert.deepEqual(prepareBatch(proposals,rows),d.pins);
  for(const fn of [
    r=>r[0].approved=false,r=>r[1].current=false,r=>r[2].rights=false,r=>r[3].state='withdrawn',
    r=>r[1].parents[0].sha256='a'.repeat(64),
    r=>r[1].parents=structuredClone(r[3].parents),
    r=>{r[0].excerpt.summary+='!';r[0].reviewed_sha256=digest(r[0].excerpt);}
  ]){
    const copy=structuredClone(rows);
    fn(ids.map(id=>copy.find(r=>r.id===id)));
    assert.throws(()=>prepareBatch(proposals,copy));
  }
});
test('only the review edition carries draft material, correctly paired and searchable',()=>{
  const shadow=buildReviewEdition(),{files,model}=shadow;
  assert.equal(model.routes.length,14);
  assert.equal(files.size,24);
  assert.equal(model.status,'editorial_review_only');
  assert.deepEqual(model.publications,[]);
  assert.equal(model.release_authorized,false);
  assert.equal(model.production_ready,false);
  const index=JSON.parse(files.get('search/index.json'));
  assert.equal(index.records.length,12);
  for(const r of model.routes){
    const html=files.get(r.href.slice(1)+'index.html').toString();
    const other=model.routes.find(o=>o.language!==r.language && r.id===o.id);
    assert.ok(html.includes('class="lang" href="'+other.href+'"'));
    assert.ok(html.includes('data-edition="review"'));
    assert.ok(html.includes('noindex, nofollow'));
    const local=proposals.filter(e=>e.language===r.language);
    if(r.id==='research'||r.id==='search')for(const item of local)assert.ok(html.includes(item.title));
    if(r.id.startsWith('review/')){
      const item=local.find(e=>e.id.startsWith(r.id.split('/')[1]));
      assert.ok(html.includes(item.summary));
      assert.ok(html.includes(item.attribution));
      assert.ok(index.records.some(x=>x.href===r.href&&x.passages.includes(item.summary)));
    }
    for(const o of proposals.filter(e=>e.language!==r.language))assert.ok(!html.includes(o.summary));
  }
  for(const b of files.values())assert.doesNotMatch(b.toString(),/r1\.md|source\.md|review_events|\.git\b|previous_revision|draft_created|[a-f0-9]{64}/i);
});
test('unchanged P5B tree rejects review-only payloads, extra files and missing files',()=>{
  const old=buildCandidate(),shadow=buildReviewEdition();
  assert.equal(digest(fileManifest(old.files)),'98846ed87100902340ba346880459d32f18585c8c76a81e1efe51947ab7ead73');
  verifyIsolation(old.files);
  assert.throws(()=>verifyIsolation(shadow.files));
  for(const key of ['zh/research/index.html','search/index.json','llms.txt','ai/manifest.json','index.html']){
    const mixed=new Map(old.files);
    mixed.set(key,shadow.files.get(key));assert.throws(()=>verifyIsolation(mixed));
    mixed.delete(key);assert.throws(()=>verifyIsolation(mixed));
  }
});
test('review HTTP serves only the expected edition and excludes all underlying downloads',async()=>{
  const r=buildReviewEdition();
  const h=await inspectHttp(r);
  assert.equal(h.present,22);
  assert.ok(h.absent>=105);
  assert.equal(h.requests,2*(h.present+h.absent));
  for(const p of ['/papers/rai-gse-00/source.md','/papers/rai-gse-06/translations/en/r2.md','/review/proposals.json'])
    assert.ok(r.absent.includes(p));
});
