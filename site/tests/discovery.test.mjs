import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { buildDiscovery } from '../src/lib/discovery-source.mjs';
import { normalizeSearch, queryTerms, safeDiscoveryHref, validateDiscoveryIndex, searchRecords } from '../src/lib/discovery-search.mjs';
import { papers } from '../src/lib/reader-catalog.mjs';
import { readPaper } from '../src/lib/reader-source.mjs';
import { registry, translationFor } from '../src/lib/translation-catalog.mjs';
import { readTranslation } from '../src/lib/translation-source.mjs';

const data=buildDiscovery(),{index,archive}=data,records=index.records;
const find=opts=>searchRecords(records,opts);
const activeDrafts=papers.filter(p=>translationFor(p)?.preview_eligible);
const fslDrafts=activeDrafts.filter(p=>p.series==='FSL');
const raiGseDrafts=activeDrafts.filter(p=>p.series==='RAI-GSE');
const raiGseRevisions=registry.records.filter(r=>r.paper_id.startsWith('rai-gse-'));
const expectedViews=papers.length+activeDrafts.length;
const expectedRevisions=registry.records.length;
const expectedRecords=expectedViews+8+expectedRevisions;
test('discovery projection is deterministic and explicit',()=>{
  assert.deepEqual(buildDiscovery(),data);assert.equal(validateDiscoveryIndex(index),index);
  assert.deepEqual(index.counts,{records:expectedRecords,manuscript_views:expectedViews,series:8,translation_revision_metadata:expectedRevisions});
});
test('Unicode normalization and bounded literal queries',()=>{
  assert.equal(normalizeSearch('ＦＡＲＫＡＳ　RAI–GSE'),'farkas rai gse');
  assert.deepEqual(queryTerms('Farkas FARKAS'),['farkas']);
  assert.equal([...queryTerms('a'.repeat(1000))[0]].length,160);
  assert.equal(queryTerms(Array.from({length:20},(_,i)=>'x'+i).join(' ')).length,12);
});
test('English full-text discovery, including non-title terms',()=>{
  const r=find({query:'Ｆａｒｋａｓ',kind:'manuscript',language:'en'});
  assert.ok(r.records.some(x=>x.id==='rai-gse-06-english'));
  assert.ok(find({query:'normal cone',kind:'manuscript',language:'en'}).total>=1);
});
test('Traditional Chinese full-text discovery',()=>{
  const r=find({query:'相容世界',kind:'manuscript',language:'zh-Hant'});
  assert.ok(r.records.some(x=>x.id==='rai-gse-06-original'));
  assert.ok(find({query:'活躍約束組',kind:'manuscript',language:'zh-Hant'}).total>=1);
});
test('AND terms and case normalization',()=>{
  assert.equal(find({query:'Farkas nonexistingterm',kind:'manuscript'}).total,0);
  assert.ok(find({query:'farkas certificate',language:'en',kind:'manuscript'}).total>=1);
});
test('series, type, language and status facets compose',()=>{
  assert.equal(find({series:'RAI-GSE'}).total,38+1+raiGseDrafts.length+raiGseRevisions.length);
  assert.equal(find({kind:'series'}).total,8);
  assert.equal(find({series:'RAI-GSE',kind:'revision',language:'en',status:'historical'}).total,2);
  assert.equal(find({series:'FSL',kind:'manuscript'}).total,29+fslDrafts.length);
  assert.equal(find({status:'reviewed'}).total,0);
});
test('stable ranking, empty result and bounded limit',()=>{
  assert.deepEqual(find({query:'RAI-GSE-06'}),find({query:'RAI-GSE-06'}));
  assert.equal(find({}).records[0].kind,'manuscript');
  assert.equal(find({limit:2}).records.length,2);
  assert.equal(find({limit:2}).total,expectedRecords);
  assert.equal(find({query:'zzz-nonexistent-query-token-999'}).total,0);
});
test('index validates local navigation and rejects unsafe or duplicate record',()=>{
  for(const v of ['//example.com','https://example.com','/papers/../x/','/archive/#a?x=1'])assert.equal(safeDiscoveryHref(v),false);
  assert.equal(safeDiscoveryHref('/zh/papers/rai-gse-00/'),true);
  for(const change of [r=>r.href.en='//example.com',r=>r.production_approved=true,r=>r.id=records[1].id]){
    const x=structuredClone(index);change(x.records[0]);assert.throws(()=>validateDiscoveryIndex(x));
  }
});
test('search text is grounded in original and eligible draft content',()=>{
  for(const id of ['rai-gse-00','rai-gse-06']){
    const p=papers.find(x=>x.id===id);
    const o=records.find(r=>r.id===p.id+'-original');
    assert.equal(o.search_text,readPaper(p.id).text);
    const t=translationFor(p),d=records.find(r=>r.id===p.id+'-english');
    assert.equal(d.search_text,readTranslation(p.id,t.record.revision).text);
    assert.equal(d.translation_sha256,t.record.translation.sha256);
  }
});
test('archive retains 131 original snapshots and append-only translation revisions',()=>{
  assert.deepEqual(archive.counts,{series:8,canonical_snapshots:131,translation_revisions:expectedRevisions,declared_relations:1});
  assert.equal(archive.timeline.length,131+expectedRevisions);
  assert.equal(archive.timeline.filter(x=>x.active).length,expectedViews);
  const historical=archive.timeline.filter(x=>x.status==='historical');
  assert.ok(historical.length>=2);
  for(const r of historical){assert.equal(r.download,null);assert.equal(r.href,null);}
  for(const r of archive.timeline.filter(x=>x.id.endsWith('-r2')))assert.ok(archive.timeline.some(x=>x.id===r.previous_revision));
});
test('one declared prerequisite relation is grounded in original source',()=>{
  const r=archive.relations[0],p=papers.find(x=>x.id===r.from);
  assert.equal(r.to,'rai-gse-00');assert.equal(r.evidence_source_sha256,p.source_sha256);
  assert.ok(readPaper(p.id).text.includes(r.evidence_excerpt));assert.equal(r.claim,'source_declared_not_independently_verified');
});
test('support documents remain outside research discovery projection',()=>{
  const internal=JSON.parse(readFileSync(new URL('../inventory/catalog.json',import.meta.url),'utf8'));
  const output=JSON.stringify(data);
  for(const r of internal.records.filter(r=>!papers.some(p=>p.id===r.id))){
    assert.ok(!output.includes(r.source.source_sha256));assert.ok(!output.includes(r.source.git_blob_sha));
  }
  assert.equal(index.scope.candidate_records_individually_exposed,131);assert.equal(index.scope.historical_translation_bodies_exposed,0);
});
test('maintainer inventory search is separate and covers 139 records',()=>{
  const raw=execFileSync(process.execPath,['scripts/search-inventory.mjs'],{encoding:'utf8'});
  const all=JSON.parse(raw);assert.equal(all.total,139);assert.equal(all.scope,'maintainer_only_candidate_metadata');
  const sub=JSON.parse(execFileSync(process.execPath,['scripts/search-inventory.mjs','','RAI-GSE'],{encoding:'utf8'}));
  assert.equal(sub.total,38);assert.ok(sub.records.every(r=>!r.approved_for_site));
});
