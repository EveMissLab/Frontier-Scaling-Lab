import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdirSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const dir='desk-output',page=join(dir,'Review.html'),proof=join(dir,'receipt.json');
mkdirSync(dir,{recursive:true});
assert.ok(lstatSync(dir).isDirectory());
rmSync(proof,{force:true});
const [mode,...rest]=process.argv.slice(2);
assert.ok(!rest.length&&['--build','--check','--require-release'].includes(mode));
if(mode==='--build')rmSync(page,{force:true});
const {default:log}=await import('../review/governance.json',{with:{type:'json'}});
const {compareGitHistory}=await import('../src/lib/governance-source.mjs');
const {snapshot}=await import('../src/lib/desk-source.mjs');
const {deskHtml}=await import('../src/lib/desk-render.mjs');
const {deskModel}=await import('../src/lib/desk-model.mjs');
const {digest}=await import('../src/lib/news-registry.mjs');
const {sha}=await import('../src/lib/beta-preflight.mjs');
const {verifyIsolation,buildReviewEdition}=await import('../src/lib/review-edition.mjs');
const {fileManifest,inspectHttp}=await import('../src/lib/candidate-site.mjs');
const {readBundle}=await import('./preview-http.mjs');
const source_commit=execFileSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'}).trim();
compareGitHistory(log,source_commit);
const data=snapshot(),model=deskModel(data),empty=model.blank();
assert.deepEqual(model.parse(model.serialize(empty)),empty);
const bytes=Buffer.from(deskHtml(data));
if(mode==='--build')writeFileSync(page,bytes,{flag:'wx'});
assert.ok(lstatSync(page).isFile()&&readFileSync(page).equals(bytes),'rebuild the review console');
const beta=verifyIsolation(readBundle('dist-beta')),review=buildReviewEdition();
assert.equal(data.dossier_sha256,digest(review.dossier));
const absent=['/Review.html','/desk-output/Review.html','/desk-output/receipt.json',
  '/governance-work/ASIRight-P5E-'+data.snapshot_sha256.slice(0,10)+'.json',
  '/governance-work/request.json','/desk-browser/review-390.png'];
const probe=edition=>inspectHttp({...edition,exposed:[],absent,withheld:[]});
const probes=await Promise.all([probe(beta),probe(review)]);
const protected_requests=probes.reduce((n,v)=>n+v.requests,0);
assert.equal(protected_requests,absent.length*4);
const receipt={stage:'P5E',schema_version:1,source_commit,workflow_run:process.env.GITHUB_RUN_ID??null,
  snapshot_sha256:data.snapshot_sha256,queue_sha256:data.queue_sha256,batch_sha256:data.batch_sha256,
  ledger_sha256:data.ledger_sha256,policy_sha256:data.policy_sha256,dossier_sha256:data.dossier_sha256,
  public_manifest_sha256:digest(fileManifest(beta.files)),review_manifest_sha256:digest(fileManifest(review.files)),
  page_sha256:sha(bytes),page_bytes:bytes.length,subjects:data.rows.length,verified_revision_pairs:data.changes.length,
  reviewers:data.reviewers,signed_events:log.events.filter(e=>e.action!=='register').length,
  protected_requests,verification:'PASS',decision:'HOLD',release:'BLOCKED',
  release_authorized:false,production_ready:false,deployment_actions:0};
writeFileSync(proof,JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(receipt));
if(mode==='--require-release')process.exitCode=2;
