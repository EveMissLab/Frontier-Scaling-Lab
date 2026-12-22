// Recompute the two cited fixtures with the exact code that accompanied the papers.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {digest} from '../src/lib/news-registry.mjs';
import {sha} from '../src/lib/beta-preflight.mjs';

const commit='3e7a2009883a9ba3f8c202a30eaf50537c71551b';
const specs=[
  ['experiment','baseline','9b0e0d7a35d3dbf43cc51894ca63a76f5b02dc178726cd8f4e932e46795f38b2'],
  ['fiber','bounds','056b78f6338fecef63bdbd95a11a02c25f522f50e796fc29041c1600941af477']
];

export function validateReplay({baseline,bounds}){
  const baseline_sha256=digest(baseline),bounds_sha256=digest(bounds);
  assert.equal(baseline_sha256,'85aad6925b4173c6f9a0f69a58b760a9584e7c8adbec9393a67257790f342bf4');
  assert.equal(bounds_sha256,'c01f4bec47b7f1b85d122b8550da7a002bc40715899d572f5e896af9b370137b');
  assert.equal(baseline.evidence_level,'synthetic_fixture_only');
  assert.equal(bounds.evidence_level,'finite_mathematical_fixture_only');
  const obs=baseline.records.map(r=>r.observation);
  assert.deepEqual(obs.map(x=>x.id),['E01','E02','E03','E04']);
  assert.deepEqual([obs[0].continuous_jump,obs[0].binary_jump,obs[3].joint_score],['1/8','1','1/2']);
  const all=Object.values(bounds.cases).map(x=>x.certificate);
  const endpoints=name=>{
    const c=bounds.cases[name].certificate;
    return [c.lower.value,c.upper.value];
  };
  assert.deepEqual(endpoints('balanced_marginals'),['0','1']);
  assert.deepEqual(endpoints('bounded_error'),['1/2','1']);
  assert.equal(bounds.cases.incompatible.certificate.status,'inconsistent');
  return {commit,baseline_sha256,bounds_sha256,controls:obs.length,contracts:all.length,
    endpoint_certificates:all.filter(c=>c.lower && c.upper).length*2,
    inconsistency_certificates:all.filter(c=>c.status==='inconsistent').length};
}

export function replay(){
  const root=mkdtempSync(join(tmpdir(),'asiright-review-'));
  try{
    const folder='fsl_rai_gse';
    mkdirSync(join(root,folder));
    for(const [name,,pin] of specs){
      const path=folder+'/'+name+'.py';
      const bytes=execFileSync('git',['cat-file','blob',commit+':'+path],{timeout:10000});
      assert.equal(sha(bytes),pin,'fixture source mismatch');
      writeFileSync(join(root,path),bytes,{flag:'wx'});
    }
    const reports={};
    for(const [name,key] of specs){
      const file=key+'.json';
      const runner="import runpy,sys,os; sys.path.insert(0,os.getcwd()); runpy.run_module('fsl_rai_gse."+name+"',run_name='__main__')";
      for(const mode of ['--output','--verify']){
        execFileSync('python',['-I','-B','-c',runner,mode,file],{cwd:root,timeout:30000});
      }
      reports[key]=JSON.parse(readFileSync(join(root,file),'utf8'));
    }
    return {reports,receipt:validateReplay(reports)};
  }finally{rmSync(root,{recursive:true,force:true});}
}
