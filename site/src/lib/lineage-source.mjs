// Read-only comparisons. Actual lineage always starts from the pinned P5G desk.
import assert from 'node:assert/strict';
import {digest} from './news-registry.mjs';
import {checkHistory,replayLedger,projectQueue,syncLedger} from './review-governance.mjs';
import {checkAnchor,checkFidelityRoster,verifyPolicy} from './governance-source.mjs';
import {official} from './routing-source.mjs';
import checkpoint from '../../review/lineage-p5g.json' with {type:'json'};
import demo from '../../fixtures/lineage-simulation.json' with {type:'json'};

const pin='e6cf01ad59a127624daa7d09e2ccf9b2e0431d54c192f36d3cf5317e3a471470';
const closed=q=>q.missing.includes('new_revision');
const fields=['title','summary','attribution'];
const checks=q=>q.slot.endsWith('/en')?['text','rights','fidelity','recommend']:['text','rights','recommend'];
const slots=s=>s.paper+'/'+s.language;
const pick=d=>d.rows.map(r=>r.excerpt);

export function priorDesk(){
  const {snapshot_sha256,...base}=checkpoint;
  assert.equal(snapshot_sha256,pin);assert.equal(digest(base),pin);
  return structuredClone(checkpoint);
}

// Reconstruct both ends from the append-only ledger, never from carried opinions.
export function reviewFrame({log,policy,fidelity,excerpts}){
  checkFidelityRoster(log.events,fidelity);
  const states=replayLedger(log,policy);
  const sources=[...states.values()].map(s=>s.subject);
  const queue=projectQueue(log,sources,policy);
  assert.equal(excerpts.length,states.size);
  assert.equal(new Set(excerpts.map(e=>e.id)).size,states.size);
  const rows=new Map();
  for(const q of queue){
    const subject=states.get(q.slot).subject,excerpt=excerpts.find(x=>x.id===subject.id);
    assert.ok(excerpt&&excerpt.language===subject.language&&excerpt.source_sha256===subject.source_sha256);
    assert.equal(digest(excerpt),subject.excerpt_sha256);
    assert.ok(fields.every(k=>typeof excerpt[k]==='string'&&excerpt[k].trim()));
    rows.set(q.slot,{q,subject,excerpt});
  }
  return {log,policy,fidelity,excerpts,rows};
}

function timeline(frame){
  return frame.log.events.map((e,i)=>{
    const {q}=frame.rows.get(e.slot),hash=digest(e),action=e.action;
    const binding=action==='register'||action==='reopen';
    const active=binding?q.binding_sha256===hash:q.decisions[action]?.event_sha256===hash;
    let state='history';
    if(active){
      state=binding?'binding':closed(q)?'closed':
        action==='recommend'&&q.status==='parent_hold'?'suspended':'active';
    }
    return {index:i+1,slot:e.slot,revision:e.revision,action,actor:e.actor??null,state,
      event_sha256:hash,previous_sha256:e.previous_sha256,evidence_sha256:e.evidence_sha256??null,
      binding_sha256:binding?hash:e.binding_sha256,parent_binding_sha256:e.parent_binding_sha256??null};
  });
}

function decision(q,action,events){
  const ref=q.decisions[action]?.event_sha256;
  if(!ref)return null;
  const event=events.get(ref);
  assert.ok(event&&event.slot===q.slot&&event.action===action);
  return event.index;
}

function compare(before,after,simulation){
  checkHistory(before.log,after.log);
  assert.equal(before.rows.size,after.rows.size);
  const history=timeline(after),events=new Map(history.map(e=>[e.event_sha256,e]));
  const totals={retained:0,retired:0,suspended:0,added:0,pending:0,closed:0};
  const rows=[];
  for(const excerpt of after.excerpts){
    const slot=slots([...after.rows.values()].find(r=>r.subject.id===excerpt.id).subject);
    const a=before.rows.get(slot),b=after.rows.get(slot);
    assert.ok(a&&b);
    const x=a.q,y=b.q;
    const edits=fields.filter(k=>a.excerpt[k]!==b.excerpt[k]).map(field=>({
      field,before:a.excerpt[field],after:b.excerpt[field]}));
    const changed=Object.keys(a.subject).filter(k=>digest(a.subject[k])!==digest(b.subject[k]));
    const linked=x.parent_binding_sha256!==y.parent_binding_sha256;
    const parentGate=x.missing.includes('parent')!==y.missing.includes('parent');
    const newBinding=x.binding_sha256!==y.binding_sha256;
    const reopened=history.slice(before.log.events.length).some(e=>e.slot===slot&&e.action==='reopen');
    const kind=changed.length?'direct':linked?'linked':newBinding?(reopened?'reopened':'rebound'):
      x.tip_sha256!==y.tip_sha256?(closed(y)?'closed':'progress'):parentGate?'dependency':'same';
    const decisions=checks(y).map(action=>{
      const from=decision(x,action,events),to=decision(y,action,events);
      const current=to!==null&&!closed(y);
      const suspended=current&&action==='recommend'&&y.status==='parent_hold';
      const outcome=suspended?'suspended':current?(to===from?'retained':'added'):
        from!==null&&!closed(x)?'retired':closed(y)?'closed':'pending';
      totals[outcome]++;
      return {action,from,to,outcome};
    });
    rows.push({slot,kind,prior:x.revision,current:y.revision,from_status:x.status,status:y.status,
      prior_binding:x.binding_sha256,binding:y.binding_sha256,parent_binding:y.parent_binding_sha256,
      prior_tip:x.tip_sha256,tip:y.tip_sha256,from_id:x.id,id:y.id,changed,linked,parentGate,edits,decisions,
      missing:y.missing,review:kind!=='same',parent:slot.endsWith('/en')?b.subject.paper+'/zh-Hant':null});
  }
  return {stage:'P5H',schema_version:1,simulation,from_ledger:digest(before.log),to_ledger:digest(after.log),
    from_events:before.log.events.length,to_events:history.length,totals,rows,timeline:history,
    release_authorized:false,production_ready:false,notifications:0};
}

// External comparisons are forecasts only. Re-verify both logs even if the caller supplies projections.
export function compareFrames(before,after){
  return compare(reviewFrame(before),reviewFrame(after),true);
}

function bind(d,f){
  const {snapshot_sha256,...rest}=d;
  assert.equal(snapshot_sha256,digest(rest));
  assert.equal(d.ledger_sha256,digest(f.log));assert.equal(d.policy_sha256,digest(f.policy));
  assert.equal(d.batch_sha256,digest(pick(d)));assert.equal(d.release_authorized,false);
  assert.equal(d.rows.length,f.rows.size);
  for(const r of d.rows){
    const {q,subject}=f.rows.get(r.slot);
    for(const k of ['id','binding_sha256','revision','parent_binding_sha256','tip_sha256','status','missing','excerpt_sha256'])
      assert.deepEqual(r[k],q[k]);
    assert.equal(r.paper,subject.paper);assert.equal(r.language,subject.language);
    assert.equal(r.version,subject.version);assert.equal(r.source_sha256,subject.source_sha256);
    assert.equal(digest(r.excerpt),q.excerpt_sha256);
  }
}

function initialLog(log){
  checkAnchor(log);
  return {schema_version:1,events:log.events.slice(0,4)};
}

export function reviewHistory(ctx=official()){
  const base=priorDesk(),live=official(ctx.log);
  verifyPolicy(ctx.policy);assert.deepEqual(ctx.data,live.data);
  const initial=reviewFrame({log:initialLog(ctx.log),policy:{schema_version:1,reviewers:[]},fidelity:[],excerpts:pick(base)});
  const current=reviewFrame({...live,fidelity:live.directory.fidelity,excerpts:pick(live.data)});
  bind(base,initial);bind(live.data,current);
  const report=compare(initial,current,false);
  for(const r of report.rows){
    const a=base.rows.find(s=>s.slot===r.slot),b=live.data.rows.find(s=>s.slot===r.slot);
    r.controls=['upstream','unassigned'].filter(k=>digest(a[k])!==digest(b[k]));
    if(base.policy_sha256!==live.data.policy_sha256)r.controls.push('policy');
    if(r.controls.length){r.review=true;if(r.kind==='same')r.kind='controls';}
  }
  return {...report,from_snapshot:base.snapshot_sha256,to_snapshot:live.data.snapshot_sha256};
}

export function propose(input,slot,field,text){
  const before=reviewFrame(input);
  assert.ok(fields.includes(field)&&before.rows.has(slot));
  assert.ok(typeof text==='string'&&text.trim()&&text.length<=4000&&
    !/[\x00-\x1f\x7f-\x9f\ud800-\udfff\u202a-\u202e\u2066-\u2069]/u.test(text));
  const target=before.rows.get(slot),excerpts=structuredClone(before.excerpts);
  const row=excerpts.find(e=>e.id===target.subject.id);
  assert.notEqual(row[field],text);row[field]=text;
  const items=[...before.rows.values()].map(v=>v===target?{...v.subject,excerpt_sha256:digest(row)}:v.subject);
  const log=syncLedger(before.log,items,before.policy);
  return reviewFrame({...before,log,excerpts});
}

export function previewChange(ctx,slot,field,text){
  const current=official(ctx.log);
  const before=reviewFrame({...current,fidelity:current.directory.fidelity,excerpts:pick(current.data)});
  return compare(before,propose(before,slot,field,text),true);
}

// A sealed, ineligible demo roster is confined to this read-only, verified fixture.
export function examples(){
  assert.ok(demo.simulation);
  assert.equal(digest(demo),'97f6e25220740de621026b48416ed4054c620487273d31194d73017cddd401ec');
  const data=priorDesk(),[zh,en]=data.rows.map(r=>r.slot);
  const root=initialLog(official().log);
  const at=n=>reviewFrame({policy:demo.policy,fidelity:demo.fidelity,excerpts:pick(data),
    log:{schema_version:1,events:[...root.events,...demo.events.slice(0,n)]}});
  const start=at(0),signed=at(7);
  const title=propose(signed,zh,'title','分數突然跳升，代表能力提升嗎？');
  const english=propose(signed,en,'title','Does a score jump imply a gain in ability?');
  const revert=propose(title,zh,'title',data.rows[0].excerpt.title);
  return {signed:compare(start,signed,true),title:compare(signed,title,true),english:compare(signed,english,true),
    withdraw:compare(signed,at(8),true),reopen:compare(signed,at(10),true),revert:compare(signed,revert,true)};
}
