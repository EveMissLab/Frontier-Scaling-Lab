import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const dir='deadline-receipts';
mkdirSync(dir,{recursive:true});
assert.ok(lstatSync(dir).isDirectory());
for(const name of ['receipt','agenda','rehearsal'])rmSync(join(dir,name+'.json'),{force:true});
const [mode,...rest]=process.argv.slice(2);
assert.ok(!rest.length&&['--check','--require-release'].includes(mode));
const {official,schedule}=await import('../src/lib/routing-source.mjs');
const {deskModel}=await import('../src/lib/desk-model.mjs');
const {deskHtml}=await import('../src/lib/desk-render.mjs');
const {compareGitHistory}=await import('../src/lib/governance-source.mjs');
const {rehearseDeadlines}=await import('./deadline-rehearsal.mjs');
const {deadlineModel}=await import('../src/lib/deadline-model.mjs');
const {routingModel}=await import('../src/lib/routing-model.mjs');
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
const rehearsal=rehearseDeadlines(ctx);
assert.ok(rehearsal.simulation&&!rehearsal.release_authorized&&rehearsal.steps.length===9);
const desk=deskModel(data),engine=deadlineModel(data,ctx.directory,desk,routingModel);
// Fixed comparison instant for unscheduled work. CI never starts a real clock.
const agenda=engine.inspect(null,desk.blank(),Date.parse(rehearsal.started_at));
assert.equal(agenda.simulation,false);assert.equal(agenda.release_authorized,false);
assert.equal(agenda.unstarted,plan.counts.assigned);assert.equal(agenda.unassigned,plan.counts.escalated);
assert.equal(agenda.waiting,plan.counts.waiting);assert.equal(agenda.items.length,0);
const html='desk-output/Review.html',bytes=Buffer.from(deskHtml(data));
assert.ok(lstatSync(html).isFile()&&readFileSync(html).equals(bytes),'rebuild the review console');
const prior=JSON.parse(readFileSync('routing-receipts/receipt.json','utf8'));
assert.equal(prior.stage,'P5F');assert.equal(prior.source_commit,source_commit);
assert.equal(prior.workflow_run,process.env.GITHUB_RUN_ID??null);
assert.equal(prior.page_sha256,sha(bytes));assert.equal(prior.snapshot_sha256,data.snapshot_sha256);
assert.equal(prior.queue_sha256,data.queue_sha256);assert.equal(prior.release_authorized,false);
assert.equal(prior.verification,'PASS');assert.equal(prior.release,'BLOCKED');
assert.equal(prior.plan_sha256,digest(plan));assert.equal(prior.ledger_sha256,data.ledger_sha256);
assert.equal(prior.policy_sha256,data.policy_sha256);assert.equal(prior.decision,'HOLD');
const editions=[verifyIsolation(readBundle('dist-beta')),buildReviewEdition()];
const absent=['/deadline-receipts/receipt.json','/deadline-receipts/agenda.json','/deadline-receipts/rehearsal.json',
  '/governance-work/work.json','/governance-work/status.json','/governance-work/merged.json','/deadline-browser/deadline-390.png'];
const probes=await Promise.all(editions.map(e=>inspectHttp({...e,exposed:[],absent,withheld:[]})));
const protected_requests=probes.reduce((n,p)=>n+p.requests,0);
assert.equal(protected_requests,absent.length*4);
const receipt={stage:'P5G',schema_version:1,source_commit,workflow_run:process.env.GITHUB_RUN_ID??null,
  snapshot_sha256:data.snapshot_sha256,queue_sha256:data.queue_sha256,ledger_sha256:data.ledger_sha256,
  policy_sha256:data.policy_sha256,page_sha256:sha(bytes),page_bytes:bytes.length,
  public_manifest_sha256:digest(fileManifest(editions[0].files)),review_manifest_sha256:digest(fileManifest(editions[1].files)),
  plan_sha256:digest(plan),rehearsal_sha256:digest(rehearsal),agenda_sha256:digest(agenda),rehearsal_steps:rehearsal.steps.length,
  subjects:data.rows.length,reviewers:data.reviewers,signed_events:prior.signed_events,protected_requests,
  counts:agenda.counts,unassigned:agenda.unassigned,waiting:agenda.waiting,unstarted:agenda.unstarted,
  overdue:agenda.overdue,notifications:0,verification:'PASS',decision:'HOLD',release:'BLOCKED',
  release_authorized:false,production_ready:false,deployment_actions:0};
const write=(name,x)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(x,null,2)+'\n',{flag:'wx'});
write('agenda',agenda);write('rehearsal',rehearsal);write('receipt',receipt);
console.log(JSON.stringify(receipt));
if(mode==='--require-release')process.exitCode=2;
