import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { papers } from '../src/lib/reader-catalog.mjs';
import { registry, translationFor, translationIndex } from '../src/lib/translation-catalog.mjs';
import { assessTranslation, validateRevision, validateRegistry, latestRevision, assertAppendOnlyRegistry } from '../src/lib/translation-policy.mjs';
import { readTranslation, readTranslationRevision, verifyTranslationBytes, compareTranslation, verifyCurrentTranslations } from '../src/lib/translation-source.mjs';

const copy=x=>structuredClone(x);
const draft=()=>copy(registry.records[0]);
const policy=()=>({...registry.policy,approved_reviewers:['reviewer-fixture']});
function event(r,type,actor,extra={}){
  return {id:r.id+'-'+type,type,actor,date:'2026-12-15',source_sha256:r.source.sha256,translation_sha256:r.translation.sha256,...extra};
}
function requested(r){r.events.push(event(r,'review_requested',r.translation.author));return r;}
const translatedPapers=papers.filter(p=>translationFor(p));
const upgradedPapers=translatedPapers.filter(p=>latestRevision(registry,p.id).revision>=2);
const source=papers.find(p=>p.id===registry.records[0].paper_id);
test('actual registry retains append-only revisions and current drafts',()=>{
  assert.equal(validateRegistry(registry),true);assert.ok(registry.records.length>=6);assert.equal(registry.policy.approved_reviewers.length,0);
  assert.ok(translatedPapers.length>=4);
  for(const p of translatedPapers){const r=latestRevision(registry,p.id);assert.ok(r.revision>=1);assert.equal(translationFor(p).state,'draft');}
});
test('all historical and current translation bytes match recorded digests',()=>{
  for(const r of registry.records){const f=readTranslationRevision(r);assert.equal(f.bytes.length,r.translation.bytes);assert.equal(createHash('sha256').update(f.bytes).digest('hex'),r.translation.sha256);}
});
test('r2 adds exactly standalone notice, r1 body retained',()=>{
  assert.ok(upgradedPapers.length>=2);
  for(const p of upgradedPapers){const a=registry.records.find(r=>r.paper_id===p.id&&r.revision===1),b=latestRevision(registry,p.id);
    const before=readTranslationRevision(a).text,after=readTranslationRevision(b).text;
    assert.match(after,/AI-assisted English translation draft \(revision 2\)/);assert.ok(after.includes(a.source.sha256));
    assert.equal(after.replace(/^> \*\*AI-assisted English translation draft \(revision 2\)\.\*\*[^\n]*\n\n/m,''),before);
    assert.equal(b.previous_revision,a.id);
  }
});
test('active translation and original bindings verify',()=>{
  const r=verifyCurrentTranslations();assert.equal(r.length,translatedPapers.length);assert.ok(r.reduce((n,x)=>n+x.formulas,0)>=80);assert.ok(r.every(x=>x.state==='draft'&&x.structural_match&&!x.semantic_review));
});
test('obsolete revision cannot be projected as current download',()=>{
  for(const p of upgradedPapers){assert.throws(()=>readTranslation(p.id,1),/unavailable/);assert.equal(readTranslation(p.id,2).state,'draft');}
  for(const p of translatedPapers){const r=latestRevision(registry,p.id);assert.equal(readTranslation(p.id,r.revision).state,'draft');}
});
test('changed original hash or version becomes stale',()=>{
  for(const patch of [{source_sha256:'0'.repeat(64)},{version:'v9.0.0'},{path:'docs/changed.md'}]){
    const x=assessTranslation(draft(),{...source,...patch},registry.policy);assert.equal(x.state,'stale');assert.equal(x.preview_eligible,false);
  }
});
test('same bytes and version at another commit are not stale',()=>{
  assert.equal(assessTranslation(draft(),{...source,source_commit:'a'.repeat(40)},registry.policy).state,'draft');
});
test('absent or mismatched source is unavailable',()=>{
  for(const p of [null,{...source,id:'other'}])assert.equal(assessTranslation(draft(),p,registry.policy).state,'unavailable');
});
test('translation byte modification fails verification',()=>{
  const r=latestRevision(registry,source.id),f=readTranslationRevision(r);
  const changed=Buffer.from(f.bytes);changed[changed.length-2]^=1;
  assert.throws(()=>verifyTranslationBytes(r,changed),/byte identity/);
});
test('review request does not equal acceptance',()=>{
  const r=requested(draft());assert.equal(validateRevision(r,policy()),'review_requested');
});
test('only authorized independent reviewer can accept',()=>{
  const r=requested(draft());r.events.push(event(r,'review_accepted','reviewer-fixture',{scope:'translation_fidelity',note:'Synthetic review decision for unit test only'}));
  assert.equal(validateRevision(r,policy()),'reviewed');
  assert.throws(()=>validateRevision(r,registry.policy),/independent authorized/);
  r.events.at(-1).actor=r.translation.author;
  assert.throws(()=>validateRevision(r,{...policy(),approved_reviewers:[r.translation.author]}),/independent authorized/);
});
test('acceptance requires request and correct scope',()=>{
  const r=draft();r.events.push(event(r,'review_accepted','reviewer-fixture',{scope:'translation_fidelity',note:'fixture'}));assert.throws(()=>validateRevision(r,policy()));
  const a=requested(draft());a.events.push(event(a,'review_accepted','reviewer-fixture',{scope:'scientific',note:'fixture'}));assert.throws(()=>validateRevision(a,policy()));
});
test('review events bind both hashes',()=>{
  for(const key of ['source_sha256','translation_sha256']){
    const r=requested(draft());r.events[1][key]='0'.repeat(64);assert.throws(()=>validateRevision(r,policy()),/hash mismatch/);
  }
});
test('change request and withdrawal prevent preview; stale overrides past review',()=>{
  const r=requested(draft());r.events.push(event(r,'changes_requested','reviewer-fixture',{scope:'translation_fidelity',note:'fixture'}));
  assert.equal(assessTranslation(r,source,policy()).preview_eligible,false);
  const w=draft();w.events.push(event(w,'withdrawn',w.translation.author,{note:'fixture'}));assert.equal(assessTranslation(w,source,policy()).state,'withdrawn');
  const a=requested(draft());a.events.push(event(a,'review_accepted','reviewer-fixture',{scope:'translation_fidelity',note:'fixture'}));
  assert.equal(assessTranslation(a,{...source,version:'v9.0.0'},policy()).state,'stale');
});
test('duplicate and invalid predecessor rejection',()=>{
  const a=copy(registry);a.records.push(copy(a.records[0]));assert.throws(()=>validateRegistry(a),/duplicate/);
  const b=copy(registry);b.records.find(r=>r.revision===2).previous_revision=null;assert.throws(()=>validateRegistry(b),/predecessor/);
});
test('history append-only check rejects revision rewrite or event replacement',()=>{
  const old={...copy(registry),records:copy(registry.records.filter(r=>r.revision===1))};
  assert.equal(assertAppendOnlyRegistry(old,registry),true);
  const changed=copy(registry);changed.records[0].title='changed';assert.throws(()=>assertAppendOnlyRegistry(old,changed),/rewritten/);
  const changedEvent=copy(registry);changedEvent.records[0].events[0].id='changed-event';assert.throws(()=>assertAppendOnlyRegistry(old,changedEvent),/events rewritten/);
});
test('formula substitutions or reordered expressions fail',()=>{
  assert.throws(()=>compareTranslation('# A\n\nText $x$ then $y$.\n','# B\n\nText $y$ then $x$.\n','A','B'),/formula identity/);
});
test('code, table values, heading structure and URLs are compared',()=>{
  assert.throws(()=>compareTranslation('# A\n\n~~~py\nx=1\n~~~\n','# B\n\n~~~py\nx=2\n~~~\n','A','B'),/code block/);
  assert.throws(()=>compareTranslation('# A\n\n|x|y|\n|-|-|\n|a|1/2|\n','# B\n\n|x|y|\n|-|-|\n|b|1/3|\n','A','B'),/table shape/);
  assert.throws(()=>compareTranslation('# A\n\n## H\n','# B\n\n### H\n','A','B'),/heading structure/);
  assert.throws(()=>compareTranslation('# A\n\nhttps://example.com/a\n','# B\n\nhttps://example.com/b\n','A','B'),/URL mismatch/);
});
test('structural equality does not assert semantic review',()=>{
  const x=compareTranslation('# A\n\nStatement one. $x$\n','# B\n\nStatement two. $x$\n','A','B');
  assert.equal(x.structural_match,true);assert.equal(x.semantic_review,false);
});
test('public translation index labels active drafts and historical revisions',()=>{
  const x=translationIndex(papers);assert.deepEqual(x.counts,{records:papers.length,draft:translatedPapers.length,reviewed:0,stale:0,eligible_previews:translatedPapers.length});
  assert.equal(x.history.length,registry.records.length);assert.equal(x.history.filter(r=>r.active).length,translatedPapers.length);assert.equal(x.production_ready,false);
  const drafts=x.records.filter(r=>r.state==='draft');assert.equal(drafts.length,translatedPapers.length);
  assert.ok(drafts.every(r=>r.revision>=1&&!r.translation_review&&!r.production_approved&&r.download.endsWith('/r'+r.revision+'.md')));
});
