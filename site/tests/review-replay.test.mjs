import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,existsSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {replay,validateReplay} from '../scripts/review-replay.mjs';

test('fixed-source experiments regenerate both pinned reports and reject partial evidence',()=>{
  const {reports,receipt}=replay();
  assert.equal(receipt.endpoint_certificates,14);
  assert.equal(receipt.inconsistency_certificates,1);
  assert.equal(receipt.controls,4);
  assert.equal(receipt.contracts,8);
  assert.deepEqual(validateReplay(reports),receipt);
  for(const change of [
    v=>v.baseline.records.pop(),
    v=>v.baseline.records[0].observation.continuous_jump='1',
    v=>v.bounds.cases.bounded_error.certificate.lower.value='1/4',
    v=>v.bounds.cases.incompatible.certificate.status='point',
    v=>v.bounds.cases.bounded_error.certificate.lower.dual[0]='1',
    v=>v.bounds.evidence_level='empirical'
  ]){
    const r=structuredClone(reports);change(r);
    assert.throws(()=>validateReplay(r));
  }
});

test('the review command clears stale success and fails closed without the public candidate',()=>{
  const dir=mkdtempSync(join(process.cwd(),'review-test-'));
  const proof=join(dir,'review-receipts');
  try{
    mkdirSync(proof);
    for(const option of ['--publish','--check']){
      for(const file of ['receipt','dossier','manifest'])writeFileSync(join(proof,file+'.json'),'{}');
      const r=spawnSync(process.execPath,[resolve('scripts/editorial.mjs'),option],{cwd:dir,encoding:'utf8'});
      assert.equal(r.status,1);
      for(const file of ['receipt','dossier','manifest'])assert.equal(existsSync(join(proof,file+'.json')),false);
      assert.equal(existsSync(join(dir,'dist-beta')),false);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
