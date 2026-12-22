import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {snapshot,prepare} from './desk-source.mjs';
import {deskModel} from './desk-model.mjs';
import {digest} from './news-registry.mjs';
import {registry} from './translation-catalog.mjs';
import {stageReturn} from './governance-source.mjs';
import {replayLedger} from './review-governance.mjs';
import {routingModel} from './routing-model.mjs';
import ledger from '../../review/governance.json' with {type:'json'};
import policy from '../../review/reviewers.json' with {type:'json'};

export function directoryFor(log,roster,fidelity,simulation){
  const states=replayLedger(log,roster);
  return {capacity:2,simulation,fidelity:[...fidelity],
    reviewers:roster.reviewers.map(({id,role})=>({id,role})),
    creators:Object.fromEntries([...states].map(([id,s])=>[id,[...s.subject.creators]]))};
}

// Sole operational context. Never take a roster, eligibility list or signed log from the browser.
export function official(log=ledger){
  const data=snapshot(log);
  const directory=directoryFor(log,policy,registry.policy.approved_reviewers,false);
  return {data,log,policy,directory,accept:response=>official(stageReturn(log,policy,response))};
}

export function schedule(ctx,draft){
  const {data,directory,log,policy}=ctx;
  assert.equal(data.ledger_sha256,digest(log));assert.equal(data.policy_sha256,digest(policy));
  assert.deepEqual(directory,directoryFor(log,policy,directory.fidelity,directory.simulation));
  return routingModel(data,directory,deskModel(data)).plan(draft);
}

// Only this item's explicit working opinion may be prepared. The other assignments are for reading.
export function issue(ctx,draft,slot,evidence){
  const plan=schedule(ctx,draft),picked=draft.items.find(v=>v.slot===slot);
  assert.ok(picked&&picked.mark==='checked'&&picked.note.trim()&&picked.action);
  const task=plan.tasks.find(t=>t.slot===slot&&t.action===picked.action);
  assert.ok(task?.state==='assigned'&&task.actor);
  const request=prepare(ctx.data,draft,slot,task.actor,evidence,ctx.log,ctx.policy,ctx.directory.fidelity);
  return {format:'ASIRight/P5F/ticket/1',simulation:plan.simulation,slot,draft_sha256:digest(draft),
    plan_sha256:digest(plan),request,release_authorized:false};
}

export function receive(ctx,draft,ticket,response){
  const {slot,request}=ticket;
  // Recompute the actual actor and exact P5D statement against the still-current working copy.
  const expected=issue(ctx,draft,slot,request.statement.evidence_sha256);
  assert.deepEqual(ticket,expected);
  assert.deepEqual(Object.keys(response).sort(),['signature','statement']);
  assert.deepEqual(response.statement,expected.request.statement);
  const next=ctx.accept(response);
  assert.equal(next.directory.simulation,ctx.directory.simulation);
  const model=deskModel(next.data),rebased=model.blank(),recheck=[];
  for(const [i,v] of rebased.items.entries()){
    const prior=draft.items[i];
    assert.equal(v.slot,prior.slot);
    v.note=prior.note;
    if(v.slot===slot)continue;
    // A changed parent, binding, tip or dependency invalidates a pending opinion on that partner.
    const before=ctx.data.rows[i],after=next.data.rows[i];
    if(v.binding_sha256!==prior.binding_sha256||v.tip_sha256!==prior.tip_sha256||
       before.status!==after.status||before.missing.includes('parent')!==after.missing.includes('parent')){
      if(prior.mark!=='open'||prior.note||prior.action||v.binding_sha256!==prior.binding_sha256){
        v.mark='escalate';recheck.push(v.slot);
      }
    }else{
      v.mark=prior.mark;v.action=prior.action;
    }
  }
  const plan=schedule(next,model.validate(rebased));
  const receipt={stage:'P5F',schema_version:1,simulation:plan.simulation,slot,action:response.statement.action,
    actor:response.statement.actor,evidence_sha256:response.statement.evidence_sha256,
    prior_sha256:digest(ctx.log),ledger_sha256:digest(next.log),response_sha256:digest(response),
    snapshot_sha256:next.data.snapshot_sha256,plan_sha256:digest(plan),draft_sha256:digest(rebased),recheck,
    release_authorized:false,production_ready:false,deployment_actions:0};
  return {log:next.log,draft:rebased,plan,receipt};
}

export function saveResult(dir,result){
  mkdirSync(dir,{mode:0o700});
  try{
    // Receipt is last. An incomplete staging directory is never a valid return.
    for(const [name,obj] of Object.entries({governance:result.log,draft:result.draft,plan:result.plan,receipt:result.receipt})){
      writeFileSync(join(dir,name+'.json'),JSON.stringify(obj,null,2)+'\n',{flag:'wx',mode:0o600});
    }
  }catch(e){rmSync(dir,{recursive:true,force:true});throw e;}
}
