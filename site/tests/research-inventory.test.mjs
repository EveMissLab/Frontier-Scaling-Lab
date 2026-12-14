import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { validatePlan, verifyBytes, buildInventory, projectSummary } from '../src/lib/research-inventory.mjs';

const readJSON=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const plan=readJSON('../inventory/source-plan.json'),inventory=readJSON('../inventory/catalog.json'),summary=readJSON('../src/data/research-inventory-summary.json');
const hash=(algorithm,b)=>createHash(algorithm).update(b).digest('hex');
const fixture=(path,bytes)=>({path,bytes:bytes.length,git_blob_sha:hash('sha1',Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes]))});
function miniature(bytes=Buffer.from('---\ntitle: "原始研究"\nenglish_title: "Source title"\nlanguage: "zh-TW"\nversion: "v1.2"\ndate: "2026-12-01"\n---\n# 原始研究\n\nBody $x$.\n')){
 const lic=Buffer.from('test license\n'), notice=Buffer.from('test notice\n');
 const records=[{...fixture('docs/TEST_v1.2_2026-12-01.md',bytes),id:'fsl-test',series:'FSL',domain_candidate:'frontier-observatory',kind:'research_candidate'}];
 const p={...plan,entries:records,license_reference:[fixture('LICENSE',lic),fixture('NOTICE',notice)]};
 const content=new Map([[records[0].path,bytes],['LICENSE',lic],['NOTICE',notice]]);
 return {p,read:entry=>content.get(entry.path),path:records[0].path};
}
test('actual fixed plan has complete 124 unique records',()=>{
 assert.equal(validatePlan(plan,inventory.records.map(r=>r.source.path)),true);
 assert.equal(plan.entries.length,124);
 assert.equal(new Set(plan.entries.map(e=>e.id)).size,124);
 assert.equal(plan.entries.filter(e=>e.kind==='support').length,7);
});
test('duplicate identities and paths rejected',()=>{
 const x=structuredClone(plan);x.entries[1].id=x.entries[0].id;assert.throws(()=>validatePlan(x),/duplicate stable id/);
 const y=structuredClone(plan);y.entries[1].path=y.entries[0].path;assert.throws(()=>validatePlan(y),/duplicate source path/);
});
test('invalid paths and unexpected source repository rejected',()=>{
 for(const p of ['docs/../secret.md','/docs/paper.md','docs/a.md?x=1','site/private.md','docs\\secret.md']){
  const x=structuredClone(plan);x.entries[0].path=p;assert.throws(()=>validatePlan(x),/source path/);
 }
 const x=structuredClone(plan);x.source_repo='outside/private';assert.throws(()=>validatePlan(x),/source identity/);
});
test('coverage mismatch fails closed',()=>{
 assert.throws(()=>validatePlan(plan,plan.entries.slice(1).map(x=>x.path)),/coverage mismatch/);
 assert.throws(()=>validatePlan(plan,[...plan.entries.map(x=>x.path),'docs/unreviewed.md']),/coverage mismatch/);
});
test('raw source identity detects byte tampering',()=>{
 const b=Buffer.from('abc\n'),e=fixture('docs/test.md',b);
 assert.equal(verifyBytes(e,b).source_sha256,hash('sha256',b));
 assert.throws(()=>verifyBytes(e,Buffer.from('abd\n')),/Git blob mismatch/);
 assert.throws(()=>verifyBytes(e,Buffer.from('abc')),/byte length mismatch/);
});
test('fatal UTF-8 validation and exact BOM/CRLF preservation',()=>{
 const bad=Buffer.from([0xff,0xfe]);assert.throws(()=>verifyBytes(fixture('docs/test.md',bad),bad));
 const b=Buffer.from('\uFEFF# 測試\r\n$x$\r\n','utf8'),p=verifyBytes(fixture('docs/test.md',b),b);
 assert.equal(p.bom,true);assert.equal(p.crlf_count,2);assert.equal(p.source_sha256,hash('sha256',b));
 assert.equal(Buffer.from(p.decoded,'utf8').equals(b),true);
});
test('source-provided metadata is literal with provenance, not publication',()=>{
 const f=miniature(),x=buildInventory(f.p,f.read,[f.path]).records[0];
 assert.equal(x.metadata.original_title.value,'原始研究');assert.equal(x.metadata.original_title.origin,'frontmatter:title');
 assert.equal(x.metadata.source_provided_english_title.value,'Source title');
 assert.equal(x.metadata.source_language,'zh-Hant');
 assert.equal(x.metadata.declared_version.value,'v1.2');
 assert.equal(x.metadata.filename_date.value,'2026-12-01');
 assert.equal(x.metadata.metadata_review,'pending');assert.equal(x.approved_for_site,false);
 assert.equal(x.evidence_status,'unreviewed');assert.equal(x.translations.en,'unreviewed');
});
test('missing language and English titles are not guessed',()=>{
 const f=miniature(Buffer.from('# 研究候選\n\n## 內容\nBody\n')),m=buildInventory(f.p,f.read,[f.path]).records[0].metadata;
 assert.equal(m.original_title.value,'研究候選');assert.equal(m.source_language,null);assert.equal(m.source_provided_english_title,null);
 assert.equal(m.declared_date,null);assert.equal(m.filename_date.origin,'filename');
});
test('raw markup and YAML-like values not interpreted',()=>{
 const f=miniature(Buffer.from('---\ntitle: !eval something\nenglish_title: {command: run}\n---\n# <script>not executed</script>\n\n## body\n')),m=buildInventory(f.p,f.read,[f.path]).records[0].metadata;
 assert.equal(m.original_title.value,'<script>not executed</script>');
 assert.equal(m.source_provided_english_title,null);
});
test('actual catalog record identities agree with source plan',()=>{
 const p=new Map(plan.entries.map(e=>[e.id,e]));let bytes=0;
 for(const r of inventory.records){
  const e=p.get(r.id);assert.ok(e);assert.equal(r.source.path,e.path);assert.equal(r.source.bytes,e.bytes);assert.equal(r.source.git_blob_sha,e.git_blob_sha);assert.equal(r.source.commit,plan.source_commit);
  assert.match(r.source.source_sha256,/^[0-9a-f]{64}$/);assert.equal(r.source.utf8,true);assert.equal(r.approved_for_site,false);assert.equal(r.publication_status,'draft');
  bytes+=r.source.bytes;
 }
 assert.equal(bytes,2270232);assert.equal(inventory.license_reference.length,2);
});
test('aggregate projection exact, no per-record fields or claims',()=>{
 assert.deepEqual(projectSummary(inventory),summary);
 assert.equal(summary.counts.source_documents,124);assert.equal(summary.counts.research_candidates,117);assert.equal(summary.counts.support_documents,7);
 assert.equal(summary.counts.approved_for_site,0);assert.equal(summary.counts.full_texts_published,0);assert.equal(summary.counts.reviewed_translations,0);
 assert.equal(summary.limits.individual_records_projected,false);assert.equal(summary.series.length,7);
 for(const key of ['records','source_sha256','git_blob_sha','original_title','source_path'])assert.equal(JSON.stringify(summary).includes('"'+key+'"'),false);
});
test('approval cannot be smuggled through P2A projection',()=>{
 const x=structuredClone(inventory);x.records[0].approved_for_site=true;assert.throws(()=>projectSummary(x),/prohibits publishing/);
 const y=structuredClone(inventory);y.records[0].publication_status='published';assert.throws(()=>projectSummary(y),/prohibits publishing/);
});
