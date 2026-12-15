// Test-only principals. Never imported by the CLI or embedded in the offline page.
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {digest} from '../src/lib/news-registry.mjs';
import {readDossier,proposals} from '../src/lib/editorial-review.mjs';
import {connectDossier,checkFidelityRoster} from '../src/lib/governance-source.mjs';
import {projectQueue,appendDecision,syncLedger} from '../src/lib/review-governance.mjs';
import {deskModel} from '../src/lib/desk-model.mjs';
import {routingModel,exampleDirectory} from '../src/lib/routing-model.mjs';
import {official,directoryFor,schedule,issue,receive} from '../src/lib/routing-source.mjs';

let seed;
export function mockSession(){
  seed??=official();
  const sources=connectDossier(readDossier(),proposals);
  const dir=exampleDirectory(seed.directory.creators),keys=new Map();
  const policy={schema_version:1,reviewers:dir.reviewers.map(r=>{
    const pair=generateKeyPairSync('ed25519');keys.set(r.id,pair.privateKey);
    return {...r,public_key:pair.publicKey.export({type:'spki',format:'der'}).toString('base64')};
  })};
  function context(log){
    checkFidelityRoster(log.events,dir.fidelity);
    const q=projectQueue(log,sources,policy);
    const {snapshot_sha256:old,...base}=structuredClone(seed.data);
    base.policy_sha256=digest(policy);base.ledger_sha256=digest(log);base.queue_sha256=digest(q);
    base.reviewers=policy.reviewers.length;
    for(const row of base.rows){
      const state=q.find(x=>x.slot===row.slot);
      for(const k of ['revision','binding_sha256','parent_binding_sha256','tip_sha256','status','missing'])row[k]=state[k];
      row.unassigned=[];
    }
    const data={...base,snapshot_sha256:digest(base)};
    const directory=directoryFor(log,policy,dir.fidelity,true);
    return {data,directory,log,policy,accept:({statement,signature})=>{
      const signed=appendDecision(log,policy,{...statement,signature});
      return context(syncLedger(signed,sources,policy));
    }};
  }
  const ctx=context(seed.log);
  const s={ctx,draft:deskModel(ctx.data).blank(),
    plan:()=>schedule(s.ctx,s.draft),
    sign:({request})=>({statement:structuredClone(request.statement),signature:sign(null,
      Buffer.from(request.signing_utf8),keys.get(request.statement.actor)).toString('base64')}),
    advance(slot,action){
      const d=structuredClone(s.draft);
      Object.assign(d.items.find(i=>i.slot===slot),{mark:'checked',action,note:'PRIVATE fixture'});
      const ticket=issue(s.ctx,d,slot,digest(['fixture',slot,action]));
      const result=receive(s.ctx,d,ticket,s.sign(ticket));
      s.ctx=context(result.log);s.draft=result.draft;
      assert.deepEqual(s.plan(),result.plan);
      return result;
    }};
  return s;
}

export function scenario(){
  const s=mockSession(),[zh,en]=s.ctx.data.rows.map(r=>r.slot),steps=[];
  const record=(event,slot=null,actor=null)=>{
    const p=s.plan();
    steps.push({event,slot,actor,counts:p.counts,
      pair:s.ctx.data.rows.slice(0,2).map((r,i)=>({revision:r.revision,status:r.status,mark:s.draft.items[i].mark})),
      exceptions:p.exceptions});
  };
  const advance=(slot,action)=>{
    const r=s.advance(slot,action);
    record(action,slot,r.receipt.actor);
  };
  record('initial');
  s.draft.items[1].mark='escalate';record('escalate',en);
  const engine=routingModel(s.ctx.data,s.ctx.directory,deskModel(s.ctx.data));
  s.draft=engine.resolve(s.draft,en,'supplement','fixture');record('supplement',en);
  s.draft=engine.resolve(s.draft,en,'resume','fixture');record('resume',en);
  for(const action of ['text','rights','recommend'])advance(zh,action);
  for(const action of ['text','rights','fidelity','recommend'])advance(en,action);
  assert.equal(s.ctx.data.rows[1].status,'recommended');
  advance(zh,'withdraw');assert.equal(s.ctx.data.rows[1].status,'parent_hold');
  advance(zh,'reopen');assert.equal(s.draft.items[1].mark,'escalate');
  assert.ok(s.ctx.data.rows.slice(0,2).every(r=>r.revision===2&&r.status==='pending'));
  return {stage:'P5F',simulation:true,steps,signed_returns:steps.filter(x=>x.actor).length,
    real_assignments:0,release_authorized:false,deployment_actions:0};
}
