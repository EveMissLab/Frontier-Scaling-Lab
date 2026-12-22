// Read-only inspection. No review server output is written to a site directory.
import assert from 'node:assert/strict';
import {mkdirSync,lstatSync,rmSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';

const dir='review-receipts';
mkdirSync(dir,{recursive:true});
assert.ok(lstatSync(dir).isDirectory(),'invalid receipt directory');
for(const file of ['receipt','dossier','manifest'])rmSync(join(dir,file+'.json'),{force:true});
const [mode,...extra]=process.argv.slice(2);
assert.ok(!extra.length && ['--check','--serve','--require-release'].includes(mode),'unknown review option');
const {verifyIsolation,buildReviewEdition}=await import('../src/lib/review-edition.mjs');
const {readBundle}=await import('./preview-http.mjs');
const {fileManifest,inspectHttp,candidateServer}=await import('../src/lib/candidate-site.mjs');
const {digest}=await import('../src/lib/news-registry.mjs');
const {replay}=await import('./review-replay.mjs');
const base=verifyIsolation(readBundle('dist-beta'));
const review=buildReviewEdition(),{dossier,files,model}=review;
assert.equal(dossier.decision,'HOLD');
assert.equal(dossier.release_authorized,false);
assert.equal(model.publications.length,0);
const fixtures=replay().receipt;
assert.ok(dossier.sources.every(s=>s.commit===fixtures.commit));
const http=await inspectHttp(review);
const drafts=model.routes.filter(p=>p.id.startsWith('review/'));
const excluded=[...drafts.flatMap(p=>[p.href,p.href+'index.html']),'/review/proposals.json',
  '/review-receipts/receipt.json','/review-receipts/manifest.json','/review-receipts/dossier.json'];
const public_http=await inspectHttp({...base,files:readBundle('dist-beta'),absent:[...base.absent,...excluded]});
verifyIsolation(readBundle('dist-beta'));
const list=fileManifest(files);
const receipt={stage:'P5C',schema_version:1,source_commit:execFileSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'}).trim(),
  workflow_run:process.env.GITHUB_RUN_ID??null,verification:'PASS',decision:dossier.decision,
  release:'BLOCKED',release_authorized:false,production_ready:false,deployment_actions:0,
  public_manifest_sha256:review.base_sha256,manifest_sha256:digest(list),dossier_sha256:digest(dossier),
  batch_sha256:dossier.batch_sha256,public_excerpts:base.model.publications.length,
  draft_excerpts:drafts.length,review_pages:model.routes.length,review_files:list.length,
  search_records:JSON.parse(files.get('search/index.json')).records.length,fixtures,http,public_http};
const write=(file,obj)=>writeFileSync(join(dir,file+'.json'),JSON.stringify(obj,null,2)+'\n',{flag:'wx'});
write('dossier',dossier);
write('manifest',list);
write('receipt',receipt);
console.log(JSON.stringify(receipt));
if(mode==='--require-release')process.exitCode=2;
if(mode==='--serve'){
  const {server,origin}=await candidateServer(files);
  console.log('Editorial review on loopback only. Ctrl+C to stop.\n'+origin+'/zh/research/\n'+origin+'/research/');
  process.once('SIGINT',()=>{server.close();server.closeAllConnections();});
}
