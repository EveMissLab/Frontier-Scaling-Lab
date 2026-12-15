import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const dir='routing-receipts';
mkdirSync(dir,{recursive:true});
assert.ok(lstatSync(dir).isDirectory());
for(const name of ['receipt','schedule','rehearsal'])rmSync(join(dir,name+'.json'),{force:true});
const [mode,...rest]=process.argv.slice(2);
assert.ok(!rest.length&&['--check','--require-release'].includes(mode));
const {official,schedule}=await import('../src/lib/routing-source.mjs');
const {deskModel}=await import('../src/lib/desk-model.mjs');
const {deskHtml}=await import('../src/lib/desk-render.mjs');
const {compareGitHistory}=await import('../src/lib/governance-source.mjs');
const {scenario}=await import('./routing-rehearsal.mjs');
const {sha}=await import('../src/lib/beta-preflight.mjs');
const {digest}=await import('../src/lib/news-registry.mjs');
const {readBundle}=await import('./preview-http.mjs');
const {buildReviewEdition,verifyIsolation}=await import('../src/lib/review-edition.mjs');
const {inspectHttp,fileManifest}=await import('../src/lib/candidate-site.mjs');

const source_commit=execFileSync('git',['rev-parse','--verify','HEAD'],{encoding:'utf8'}).trim();
const ctx=official(),data=ctx.data;
compareGitHistory(ctx.log,source_commit);
const plan=schedule(ctx,deskModel(data).blank());
assert.equal(plan.simulation,false);assert.equal(plan.release_authorized,false);
const rehearsal=scenario();
assert.ok(rehearsal.simulation&&!rehearsal.release_authorized&&rehearsal.signed_returns===9);
const html='desk-output/Review.html',bytes=Buffer.from(deskHtml(data));
assert.ok(lstatSync(html).isFile()&&readFileSync(html).equals(bytes),'rebuild the review console');
const prior=JSON.parse(readFileSync('desk-output/receipt.json','utf8'));
assert.equal(prior.stage,'P5E');assert.equal(prior.source_commit,source_commit);
assert.equal(prior.workflow_run,process.env.GITHUB_RUN_ID??null);
assert.equal(prior.page_sha256,sha(bytes));assert.equal(prior.snapshot_sha256,data.snapshot_sha256);
assert.equal(prior.queue_sha256,data.queue_sha256);assert.equal(prior.release_authorized,false);
assert.equal(prior.verification,'PASS');assert.equal(prior.release,'BLOCKED');
const editions=[verifyIsolation(readBundle('dist-beta')),buildReviewEdition()];
const absent=['/routing-receipts/receipt.json','/routing-receipts/schedule.json','/routing-receipts/rehearsal.json',
  '/governance-work/ticket.json','/governance-work/return/plan.json','/governance-work/return/governance.json',
  '/governance-work/return/draft.json','/governance-work/return/receipt.json','/routing-browser/routing-1280.png'];
const probes=await Promise.all(editions.map(e=>inspectHttp({...e,exposed:[],absent,withheld:[]})));
const protected_requests=probes.reduce((n,p)=>n+p.requests,0);
assert.equal(protected_requests,absent.length*4);
const receipt={stage:'P5F',schema_version:1,source_commit,workflow_run:process.env.GITHUB_RUN_ID??null,
  snapshot_sha256:data.snapshot_sha256,queue_sha256:data.queue_sha256,ledger_sha256:data.ledger_sha256,
  policy_sha256:data.policy_sha256,page_sha256:sha(bytes),page_bytes:bytes.length,
  public_manifest_sha256:digest(fileManifest(editions[0].files)),review_manifest_sha256:digest(fileManifest(editions[1].files)),
  plan_sha256:digest(plan),rehearsal_sha256:digest(rehearsal),rehearsal_signed_returns:rehearsal.signed_returns,
  subjects:data.rows.length,reviewers:data.reviewers,signed_events:prior.signed_events,protected_requests,
  counts:plan.counts,exception_groups:plan.exceptions.length,verification:'PASS',decision:'HOLD',release:'BLOCKED',
  release_authorized:false,production_ready:false,deployment_actions:0};
const write=(name,x)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(x,null,2)+'\n',{flag:'wx'});
write('schedule',plan);write('rehearsal',rehearsal);write('receipt',receipt);
console.log(JSON.stringify(receipt));
if(mode==='--require-release')process.exitCode=2;
