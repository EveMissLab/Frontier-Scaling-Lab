// Read-only verification over the P5C input, editorial log and both site editions.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const dir='governance-receipts';
mkdirSync(dir,{recursive:true});
assert.ok(lstatSync(dir).isDirectory(),'invalid governance receipt directory');
for(const file of ['receipt','queue'])rmSync(join(dir,file+'.json'),{force:true});
const [mode,...extra]=process.argv.slice(2);
assert.ok(!extra.length && ['--check','--require-release'].includes(mode),'invalid verification mode');
const {default:log}=await import('../review/governance.json',{with:{type:'json'}});
const {default:policy}=await import('../review/reviewers.json',{with:{type:'json'}});
const {compareGitHistory,governanceReport}=await import('../src/lib/governance-source.mjs');
const {verifyIsolation,buildReviewEdition}=await import('../src/lib/review-edition.mjs');
const {readBundle}=await import('./preview-http.mjs');
const {inspectHttp,fileManifest}=await import('../src/lib/candidate-site.mjs');
const {digest}=await import('../src/lib/news-registry.mjs');
const rev=name=>execFileSync('git',['rev-parse','--verify',name],{encoding:'utf8'}).trim();
const source_commit=rev('HEAD');
const requested=process.env.ASIRIGHT_GOVERNANCE_BASE;
if(process.env.GITHUB_ACTIONS==='true')assert.ok(requested,'missing workflow comparison base');
// The first push to a new GitHub branch uses an all-zero before SHA.
const history_base=requested==='0'.repeat(40)?rev('HEAD^'):(requested||source_commit);
const previous_events=compareGitHistory(log,history_base);
const queue=governanceReport(log,policy);
assert.equal(queue.decision,'HOLD');
assert.deepEqual(queue.eligible_pins,[]);
const review=buildReviewEdition();
const beta=verifyIsolation(readBundle('dist-beta'));
assert.equal(queue.dossier_sha256,digest(review.dossier));
const restricted=['/review/governance.json','/review/reviewers.json','/governance-receipts/queue.json',
  '/governance-receipts/receipt.json','/governance-work/response.json','/governance-work/request.json'];
const probe=edition=>inspectHttp({...edition,exposed:[],absent:restricted,withheld:[]});
const [publicProbe,reviewProbe]=await Promise.all([probe(beta),probe(review)]);
const protected_requests=publicProbe.requests+reviewProbe.requests;
assert.equal(protected_requests,restricted.length*4);
const receipt={stage:'P5D',schema_version:1,source_commit,workflow_run:process.env.GITHUB_RUN_ID??null,
  history_base,previous_events,events:log.events.length,registrations:log.events.filter(e=>e.action==='register').length,
  reviewers:policy.reviewers.length,signed_events:log.events.filter(e=>e.action!=='register').length,
  current_subjects:queue.subjects.length,recommended:queue.subjects.filter(q=>q.recommended).length,
  eligible_pins:queue.eligible_pins.length,protected_requests,
  batch_sha256:queue.batch_sha256,dossier_sha256:queue.dossier_sha256,queue_sha256:digest(queue),
  ledger_sha256:queue.ledger_sha256,policy_sha256:queue.policy_sha256,
  public_manifest_sha256:digest(fileManifest(beta.files)),review_manifest_sha256:digest(fileManifest(review.files)),
  verification:'PASS',decision:queue.decision,release:'BLOCKED',release_authorized:false,
  production_ready:false,deployment_actions:0};
const write=(name,obj)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(obj,null,2)+'\n',{flag:'wx'});
write('queue',queue);
write('receipt',receipt);
console.log(JSON.stringify(receipt));
if(mode==='--require-release')process.exitCode=2;
