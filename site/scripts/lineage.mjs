import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const dir='lineage-receipts';
mkdirSync(dir,{recursive:true});
assert.ok(lstatSync(dir).isDirectory());
for(const name of ['receipt','comparison','scenarios'])rmSync(join(dir,name+'.json'),{force:true});
const [mode,...rest]=process.argv.slice(2);
assert.ok(!rest.length&&['--check','--require-release'].includes(mode));
const {official,schedule}=await import('../src/lib/routing-source.mjs');
const {deskModel}=await import('../src/lib/desk-model.mjs');
const {deskHtml}=await import('../src/lib/desk-render.mjs');
const {compareGitHistory}=await import('../src/lib/governance-source.mjs');
const {priorDesk,reviewHistory,examples}=await import('../src/lib/lineage-source.mjs');
const {transferDraft}=await import('../src/lib/lineage-model.mjs');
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
const comparison=reviewHistory(ctx),scenarios=examples(),base=priorDesk();
assert.equal(comparison.simulation,false);assert.equal(comparison.release_authorized,false);
assert.equal(comparison.to_snapshot,data.snapshot_sha256);assert.equal(comparison.to_ledger,data.ledger_sha256);
assert.equal(comparison.timeline.length,ctx.log.events.length);
const priorDeskModel=deskModel(base),draft=priorDeskModel.blank();
for(const [i,item] of draft.items.entries())Object.assign(item,{mark:'checked',action:'text',note:'PRIVATE '+i});
const migration=transferDraft(deskModel,base,data,comparison,priorDeskModel.serialize(draft));
const copied=deskModel(data).parse(migration.text);
for(const item of copied.items){
  const old=draft.items.find(i=>i.slot===item.slot);
  assert.equal(old.note,item.note);
  assert.equal(item.action,migration.recheck.includes(item.slot)?'':old.action);
}
assert.equal(Object.keys(scenarios).length,6);
for(const sample of Object.values(scenarios))assert.ok(sample.simulation&&!sample.release_authorized);
assert.equal(scenarios.signed.totals.added,7);
assert.equal(scenarios.title.totals.retired,7);assert.equal(scenarios.english.totals.retained,3);
assert.equal(scenarios.withdraw.totals.suspended,1);assert.equal(scenarios.reopen.totals.retired,7);
assert.equal(scenarios.revert.totals.retired,7);
assert.doesNotMatch(JSON.stringify({comparison,scenarios}),/PRIVATE|private_key|public_key|signature/);
const html='desk-output/Review.html',bytes=Buffer.from(deskHtml(data));
assert.ok(lstatSync(html).isFile()&&readFileSync(html).equals(bytes),'rebuild the review console');
const prior=JSON.parse(readFileSync('deadline-receipts/receipt.json','utf8'));
assert.equal(prior.stage,'P5G');assert.equal(prior.source_commit,source_commit);
assert.equal(prior.workflow_run,process.env.GITHUB_RUN_ID??null);
assert.equal(prior.page_sha256,sha(bytes));assert.equal(prior.snapshot_sha256,data.snapshot_sha256);
assert.equal(prior.queue_sha256,data.queue_sha256);assert.equal(prior.release_authorized,false);
assert.equal(prior.verification,'PASS');assert.equal(prior.release,'BLOCKED');
assert.equal(prior.plan_sha256,digest(plan));assert.equal(prior.ledger_sha256,data.ledger_sha256);
assert.equal(prior.policy_sha256,data.policy_sha256);assert.equal(prior.decision,'HOLD');
assert.equal(prior.unassigned,plan.counts.escalated);assert.equal(prior.waiting,plan.counts.waiting);
const agenda=JSON.parse(readFileSync('deadline-receipts/agenda.json','utf8'));
assert.equal(prior.agenda_sha256,digest(agenda));assert.equal(agenda.snapshot_sha256,data.snapshot_sha256);
assert.equal(agenda.simulation,false);assert.equal(prior.signed_events,ctx.log.events.filter(e=>e.action!=='register').length);
const editions=[verifyIsolation(readBundle('dist-beta')),buildReviewEdition()];
const absent=['/lineage-receipts/receipt.json','/lineage-receipts/comparison.json','/lineage-receipts/scenarios.json',
  '/review/lineage-p5g.json','/fixtures/lineage-simulation.json','/governance-work/migration/draft.json',
  '/governance-work/migration/report.json','/governance-work/migration/receipt.json','/lineage-browser/lineage-390.png'];
const probes=await Promise.all(editions.map(e=>inspectHttp({...e,exposed:[],absent,withheld:[]})));
const protected_requests=probes.reduce((n,p)=>n+p.requests,0);
assert.equal(protected_requests,absent.length*4);
const receipt={stage:'P5H',schema_version:1,source_commit,workflow_run:process.env.GITHUB_RUN_ID??null,
  snapshot_sha256:data.snapshot_sha256,queue_sha256:data.queue_sha256,ledger_sha256:data.ledger_sha256,
  policy_sha256:data.policy_sha256,page_sha256:sha(bytes),page_bytes:bytes.length,
  public_manifest_sha256:digest(fileManifest(editions[0].files)),review_manifest_sha256:digest(fileManifest(editions[1].files)),
  plan_sha256:digest(plan),comparison_sha256:digest(comparison),scenarios_sha256:digest(scenarios),
  baseline_sha256:base.snapshot_sha256,agenda_sha256:prior.agenda_sha256,scenarios:Object.keys(scenarios).length,
  subjects:data.rows.length,reviewers:data.reviewers,signed_events:prior.signed_events,protected_requests,
  events:comparison.to_events,totals:comparison.totals,drafts_retained:migration.retained.length,
  recheck:migration.recheck,notifications:0,verification:'PASS',decision:'HOLD',release:'BLOCKED',
  release_authorized:false,production_ready:false,deployment_actions:0};
const write=(name,x)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(x,null,2)+'\n',{flag:'wx'});
write('comparison',comparison);write('scenarios',scenarios);write('receipt',receipt);
console.log(JSON.stringify(receipt));
if(mode==='--require-release')process.exitCode=2;
