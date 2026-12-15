import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync,existsSync,writeFileSync,readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {readCandidates} from '../src/lib/candidate-selection.mjs';
import {proposals,readDossier} from '../src/lib/editorial-review.mjs';
import {digest} from '../src/lib/news-registry.mjs';
import {syncLedger,projectQueue} from '../src/lib/review-governance.mjs';
import {connectDossier,governanceReport,checkAnchor,verifyPolicy,eligiblePins,
  compareGitHistory,stageReturn} from '../src/lib/governance-source.mjs';
import ledger from '../review/governance.json' with {type:'json'};
import policy from '../review/reviewers.json' with {type:'json'};

const dossier=readDossier();
const items=connectDossier(dossier,proposals);
const registered={schema_version:1,events:[]};
test('four real submissions match the editorial ledger with no authorization or synthetic actors',()=>{
  assert.deepEqual(syncLedger(registered,items,policy),ledger);
  assert.equal(ledger.events.length,4);
  assert.equal(policy.reviewers.length,0);
  verifyPolicy(policy);
  checkAnchor(ledger);
  const q=governanceReport(ledger,policy);
  assert.equal(q.subjects.length,4);
  assert.equal(q.batch_sha256,digest(proposals));
  assert.deepEqual(q.eligible_pins,[]);
  assert.equal(q.production_ready,false);
  assert.equal(q.release_authorized,false);
  for(const s of q.subjects){
    assert.equal(s.status,'pending');assert.ok(!s.recommended);
    assert.ok(s.upstream.includes('item_rights'));
    assert.equal(s.missing.includes('fidelity'),s.slot.endsWith('/en'));
    assert.equal(s.excerpt_sha256,dossier.entries.find(d=>d.id===s.id).excerpt_sha256);
  }
  const text=JSON.stringify(q);
  for(const e of proposals)assert.ok(!text.includes(e.summary));
  assert.doesNotMatch(text,/private_key|public_key|"signature"/);
});
test('roster changes and replacement genesis cannot authorize a proposal',()=>{
  const p=structuredClone(policy);
  p.reviewers.push({id:'external',role:'editor',public_key:'fake'});
  assert.throws(()=>verifyPolicy(p));
  assert.throws(()=>governanceReport(ledger,p));
  const bad=structuredClone(ledger);
  bad.events[0].subject.excerpt_sha256=digest('changed');
  assert.throws(()=>checkAnchor(bad));
  assert.throws(()=>checkAnchor(registered));
  assert.throws(()=>stageReturn(ledger,policy,{statement:bad.events[0],signature:'bad'}));
});
test('source adapter rejects false authority, switched English parents and stale versions',()=>{
  for(const fn of [
    d=>d.release_authorized=true,d=>d.production_ready=true,d=>d.entries[1].parent_excerpt_sha256=d.entries[2].excerpt_sha256,
    d=>d.sources[0].revision=3,d=>d.entries[2].id='unknown',d=>d.sources[0].state='withdrawn',
    d=>d.entries[0].source_sha256=digest('different'),d=>d.entries.pop(),d=>d.batch_sha256=digest('wrong')
  ]){
    const d=structuredClone(dossier);fn(d);
    assert.throws(()=>connectDossier(d,proposals));
  }
});
test('no positive P5D projection can substitute for upstream rights and P5C decisions',()=>{
  const q=projectQueue(ledger,items,policy);
  for(const e of q){e.recommended=true;e.status='recommended';e.missing=[];}
  assert.deepEqual(eligiblePins(q,dossier,proposals,readCandidates()),[]);
  const hypothetical=structuredClone(dossier);
  hypothetical.entries.forEach(e=>e.blockers=[]);
  hypothetical.decision='ELIGIBLE_FOR_SCOPE_REVIEW';
  assert.throws(()=>eligiblePins(q,hypothetical,proposals,readCandidates()));
  const sources=structuredClone(readCandidates());
  for(const e of proposals){
    const row=sources.find(r=>r.id===e.id);
    Object.assign(row,{state:'approved',approved:true,rights:true,excerpt:e,reviewed_sha256:digest(e)});
  }
  assert.deepEqual(eligiblePins(q,hypothetical,proposals,sources),dossier.pins);
  const cross=structuredClone(sources);
  cross.find(x=>x.id===proposals[1].id).parents[0]={id:proposals[2].id,sha256:proposals[2].source_sha256};
  assert.throws(()=>eligiblePins(q,hypothetical,proposals,cross));
  assert.deepEqual(eligiblePins(q.slice(1),hypothetical,proposals,sources),[]);
  q[0].recommended=false;
  assert.deepEqual(eligiblePins(q,hypothetical,proposals,sources),[]);
});
test('Git comparison rejects missing history, a rewritten event and an invalid commit reference',()=>{
  const old=structuredClone(ledger);
  old.events[0].subject.version='altered';
  assert.throws(()=>compareGitHistory(ledger,'main'));
  assert.throws(()=>compareGitHistory(ledger,'z'.repeat(40)));
  assert.throws(()=>compareGitHistory(ledger,'f'.repeat(40),()=>{throw Error('missing history');}));
  assert.throws(()=>compareGitHistory(ledger,'f'.repeat(40),()=>old));
  assert.equal(compareGitHistory(ledger,'f'.repeat(40),()=>ledger),4);
});
test('CLI refuses publication and removes prior receipts even when the next run fails',()=>{
  const dir=mkdtempSync(join(process.cwd(),'gov-test-'));
  const proof=join(dir,'governance-receipts');
  try{
    mkdirSync(proof);
    for(const option of ['--release','--check']){
      for(const name of ['queue','receipt'])writeFileSync(join(proof,name+'.json'),'{}');
      const r=spawnSync(process.execPath,[resolve('scripts/governance.mjs'),option],{cwd:dir,encoding:'utf8'});
      assert.equal(r.status,1);
      for(const name of ['queue','receipt'])assert.equal(existsSync(join(proof,name+'.json')),false);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('offline staging never overwrites the worktree or creates a real signature',()=>{
  const dir=mkdtempSync(join(process.cwd(),'gov-test-'));
  const out=join(dir,'new.json');
  const cli=(...args)=>spawnSync(process.execPath,['scripts/governance-ops.mjs',...args],{encoding:'utf8'});
  try{
    const r=cli('sync',out);
    assert.equal(r.status,0,r.stderr);
    assert.deepEqual(JSON.parse(readFileSync(out)),ledger);
    assert.equal(cli('sync',out).status,1);
    assert.equal(cli('request','rai-gse-00/en','text','unknown',digest('evidence'),join(dir,'x.json')).status,1);
    assert.equal(cli('apply',out,join(dir,'y.json')).status,1);
    assert.equal(existsSync(join(dir,'x.json')),false);
    assert.equal(existsSync(join(dir,'y.json')),false);
    assert.deepEqual(JSON.parse(readFileSync('review/governance.json')),ledger);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('imported fidelity events require the independent translator roster even outside the application CLI',async()=>{
  const {checkFidelityRoster}=await import('../src/lib/governance-source.mjs');
  const rows=[{action:'register'},{action:'fidelity',actor:'peer'}];
  assert.throws(()=>checkFidelityRoster(rows,[]),/independent translator/);
  checkFidelityRoster(rows,['peer']);
});
test('the trusted source and review queue agree on every excerpt version',()=>{
  const q=projectQueue(ledger,items,policy);
  const simulation=structuredClone(dossier);
  simulation.entries.forEach(e=>e.blockers=[]);
  simulation.decision='ELIGIBLE_FOR_SCOPE_REVIEW';
  for(const e of q){e.recommended=true;e.status='recommended';e.missing=[];}
  q[0].excerpt_sha256=digest('stale');
  assert.deepEqual(eligiblePins(q,simulation,proposals,readCandidates()),[]);
});
