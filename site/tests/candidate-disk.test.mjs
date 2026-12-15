import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {checkExclusions} from '../src/lib/candidate-audit.mjs';
import {buildCandidate} from '../src/lib/candidate-site.mjs';

test('known excluded fingerprints fail in any public file without echoing the matched data',()=>{
  const {files,model}=buildCandidate();
  assert.ok(checkExclusions(files,model)>100);
  for(const marker of ['rai-gse-00','/papers/rai-gse-06/source.md','event-deepmind-alphafold-kinome',
    'monthly-2026-12-r1','rai-gse-06-en-r1','cbd4d56c1979875e226335094d372e71579bb8544c9002bf005d214c9cb76dcb']){
    const changed=new Map(files);changed.set('candidate.css',Buffer.from('/* '+marker+' */'));
    assert.throws(()=>checkExclusions(changed,model),e=>e.message.includes('restricted material')&&!e.message.includes(marker));
  }
});
test('a clean build never reads the engineering dist, stale success cannot survive a failed check',()=>{
  const cwd=mkdtempSync(join(process.cwd(),'candidate-test-'));
  const run=arg=>spawnSync(process.execPath,[resolve('scripts/candidate.mjs'),arg],{cwd,encoding:'utf8'});
  const proof=join(cwd,'isolation-receipts/receipt.json');
  const trap=join(cwd,'dist/private.md');
  try{
    mkdirSync(join(cwd,'dist'));writeFileSync(trap,'PRIVATE_INPUT');
    assert.equal(run('--verify').status,1);
    for(const option of ['--build','--build','--verify']){
      const r=run(option);assert.equal(r.status,0,r.stderr);
    }
    const result=run('--require-release');
    assert.equal(result.status,2,result.stderr);
    assert.equal(JSON.parse(readFileSync(proof)).release_authorized,false);
    const leak=join(cwd,'dist-beta/extra.md');
    writeFileSync(leak,'unexpected file');
    assert.equal(run('--verify').status,1);
    assert.equal(existsSync(proof),false);
    assert.equal(run('--build').status,1);
    assert.equal(readFileSync(leak,'utf8'),'unexpected file');
    assert.equal(readFileSync(trap,'utf8'),'PRIVATE_INPUT');
  }finally{rmSync(cwd,{recursive:true,force:true});}
});
