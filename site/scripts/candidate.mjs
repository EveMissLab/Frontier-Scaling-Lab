// Standalone, offline candidate only. There is no publication option.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,renameSync,lstatSync} from 'node:fs';
import {dirname,join} from 'node:path';

const output='dist-beta',proof='isolation-receipts';
const stat=path=>lstatSync(path,{throwIfNoEntry:false});
const write=(path,obj)=>writeFileSync(path,JSON.stringify(obj,null,2)+'\n',{flag:'wx'});
mkdirSync(proof,{recursive:true});
assert.ok(stat(proof).isDirectory(),'invalid receipt folder');
for(const name of ['receipt.json','manifest.json'])rmSync(join(proof,name),{force:true});
const [mode,...extra]=process.argv.slice(2);
assert.ok(!extra.length && ['--build','--verify','--require-release'].includes(mode),'invalid candidate option');
const {assertExact,buildCandidate,fileManifest,inspectHttp}=await import('../src/lib/candidate-site.mjs');
const {readBundle}=await import('./preview-http.mjs');
const {checkExclusions}=await import('../src/lib/candidate-audit.mjs');
const {digest}=await import('../src/lib/news-registry.mjs');

const built=buildCandidate();
const source_commit=execFileSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'}).trim();
const owned=join(proof,'previous-output.json');
if(mode==='--build'){
  checkExclusions(built.files,built.model);
  // Replace only a complete, byte-identical previous generated tree. A foreign
  // or modified directory needs inspection and must never be recursively cleared.
  const previous=stat(output);
  if(previous){
    assert.ok(previous.isDirectory() && stat(owned)?.isFile(),'unrecognized candidate directory');
    assert.deepEqual(fileManifest(readBundle(output)),JSON.parse(readFileSync(owned,'utf8')),'prior build has changed');
  }
  const work=mkdtempSync(join(proof,'stage-'));
  const next=join(work,'next'),backup=join(work,'prior');
  let complete=false;
  try{
    for(const [name,bytes] of built.files){
      const path=join(next,name);
      mkdirSync(dirname(path),{recursive:true});
      writeFileSync(path,bytes,{flag:'wx'});
    }
    assertExact(built.files,readBundle(next));
    write(join(work,'created.json'),fileManifest(built.files));
    if(previous)renameSync(output,backup);
    try{
      renameSync(next,output);
      renameSync(join(work,'created.json'),owned);
      complete=true;
    }catch(e){
      if(stat(output))renameSync(output,next);
      if(previous)renameSync(backup,output);
      throw e;
    }
  }finally{if(complete||!stat(backup))rmSync(work,{recursive:true,force:true});}
}
const files=readBundle(output);
assertExact(built.files,files);
const fingerprints=checkExclusions(files,built.model);
const http=await inspectHttp({...built,files});
const list=fileManifest(files);
const result={stage:'P5B',schema_version:1,source_commit,workflow_run:process.env.GITHUB_RUN_ID??null,
  isolation:'PASS',release:'BLOCKED',release_authorized:false,production_ready:false,
  deployment_actions:0,scope_sha256:built.scope_sha256,manifest_sha256:digest(list),
  files:list.length,site_pages:built.model.routes.length,endpoint_count:built.model.endpoints.length,
  reviewed_excerpts:built.model.publications.length,source_counts:built.counts,restricted_markers:fingerprints,http,
  scope:'candidate_only_no_live_infrastructure_or_editorial_approval'};
write(join(proof,'manifest.json'),list);
write(join(proof,'receipt.json'),result);
console.log(JSON.stringify(result));
if(mode==='--require-release')process.exitCode=2;
