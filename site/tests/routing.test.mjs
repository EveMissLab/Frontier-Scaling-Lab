import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {deskModel} from '../src/lib/desk-model.mjs';
import {snapshot} from '../src/lib/desk-source.mjs';
import {routingModel,exampleDirectory} from '../src/lib/routing-model.mjs';
import {official,issue,receive,saveResult} from '../src/lib/routing-source.mjs';
import {mockSession,scenario} from '../scripts/routing-rehearsal.mjs';
import {digest} from '../src/lib/news-registry.mjs';
import {makeRequest} from '../src/lib/review-governance.mjs';

const ctx=official(),data=ctx.data,desk=deskModel(data),blank=desk.blank;
const [zh,en,otherZh,otherEn]=data.rows.map(r=>r.slot);
const real=routingModel(data,ctx.directory,desk);
const run=(dir,d=blank())=>routingModel(data,dir,desk).plan(d);
const demo=()=>exampleDirectory(ctx.directory.creators);
const assign=(d,slot,action)=>{
  Object.assign(d.items.find(i=>i.slot===slot),{mark:'checked',action,note:'PRIVATE 本機審查理由'});
  return d;
};
test('P5E snapshots still open and the actual plan groups vacancies without naming anyone',()=>{
  assert.equal(data.snapshot_sha256,'e6cf01ad59a127624daa7d09e2ccf9b2e0431d54c192f36d3cf5317e3a471470');
  const d=blank(),p=real.plan(d);
  assert.deepEqual(p.counts,{assigned:0,waiting:4,escalated:10});
  assert.equal(p.tasks.length,14);
  assert.equal(p.exceptions.length,3);
  assert.deepEqual(p.exceptions.map(x=>x.slots.length).sort(),[2,4,4]);
  assert.ok(p.tasks.every(t=>!t.actor));
  assert.equal(p.release_authorized,false);
  assert.equal(p.simulation,false);
  assert.equal(p.tasks.find(t=>t.slot===en&&t.action==='recommend').requires.includes('parent'),true);
  assert.deepEqual(d,blank());
});
test('demo assignments balance role, capacity, and order independent of roster order',()=>{
  const dir=demo(),d=blank(),p=run(dir,d);
  assert.deepEqual(p.counts,{assigned:10,waiting:4,escalated:0});
  assert.ok(p.simulation);
  dir.reviewers.reverse();
  assert.deepEqual(run(dir,d),p);
  const loads=p.tasks.filter(t=>t.actor).reduce((m,t)=>m.set(t.actor,(m.get(t.actor)||0)+1),new Map());
  assert.deepEqual([...loads.values()],[2,2,2,2,2]);
});
test('one capacity slot per person leaves five staffing exceptions, with no overbooking',()=>{
  const dir=demo();dir.capacity=1;
  const p=run(dir);
  assert.deepEqual(p.counts,{assigned:5,waiting:4,escalated:5});
  assert.ok(p.exceptions.every(e=>e.reason==='capacity'));
});
test('avoid a greedy dead end with a constrained reviewer',()=>{
  const dir=demo(),people=dir.reviewers.filter(x=>x.role==='text');
  dir.creators[otherEn].push(people[1].id);
  dir.creators[otherZh].push(people[1].id);
  const p=run(dir);
  assert.equal(p.counts.assigned,10);
  for(const t of p.tasks.filter(t=>t.action==='text'&&[otherEn,otherZh].includes(t.slot)))
    assert.equal(t.actor,people[0].id);
});
test('augmenting paths match the exhaustive optimum on all 256 two-reviewer eligibility matrices',()=>{
  const base=demo(),people=base.reviewers.filter(r=>r.role==='text');
  const slots=[zh,en,otherZh,otherEn];
  for(let mask=0;mask<256;mask++){
    const dir=structuredClone(base),valid=(i,j)=>Boolean(mask&(1<<(2*i+j)));
    slots.forEach((s,i)=>people.forEach((p,j)=>{if(!valid(i,j))dir.creators[s].push(p.id);}));
    const optimum=(i,a,b)=>i===4?0:Math.max(optimum(i+1,a,b),a&&valid(i,0)?1+optimum(i+1,a-1,b):0,
      b&&valid(i,1)?1+optimum(i+1,a,b-1):0);
    const tasks=run(dir).tasks.filter(t=>t.action==='text'&&t.actor);
    assert.equal(tasks.length,optimum(0,2,2));
    for(const t of tasks)assert.ok(!dir.creators[t.slot].includes(t.actor));
  }
});
test('translation reviewers need independent enrollment',()=>{
  const d=demo();d.fidelity=[];
  const p=run(d);
  assert.deepEqual(p.counts,{assigned:8,waiting:4,escalated:2});
  assert.equal(p.exceptions[0].reason,'independent');
});
test('no creator may review, irrespective of role',()=>{
  const d=demo();d.creators[zh]=d.reviewers.map(r=>r.id);
  const p=run(d);
  assert.ok(p.tasks.filter(t=>t.slot===zh).every(t=>!t.actor));
  assert.ok(p.exceptions.every(e=>e.reason==='conflict'));
});
for(const [name,change] of Object.entries({
  duplicate:x=>x.reviewers.push(x.reviewers[0]),role:x=>x.reviewers[0].role='admin',
  zero:x=>x.capacity=0,unbounded:x=>x.capacity=Infinity,partial:x=>delete x.creators[en],
  decimal:x=>x.capacity=1.1,identity:x=>x.reviewers[0].id='UPPER'
}))test('invalid directory rejected · '+name,()=>{const dir=demo();change(dir);assert.throws(()=>run(dir));});
test('one human case pauses that subject and one resolution restores its pending tasks',()=>{
  const d=blank();Object.assign(d.items[1],{mark:'escalate',action:'recommend',note:'PRIVATE 原由'});
  const p=run(demo(),d);
  assert.deepEqual(p.counts,{assigned:7,waiting:3,escalated:1});
  assert.equal(p.tasks.filter(t=>t.slot===en).length,1);
  assert.doesNotMatch(JSON.stringify(p),/PRIVATE|原由|note|public_key|signature/);
  const pending=real.resolve(d,en,'supplement','缺少出處');
  assert.equal(pending.items[1].mark,'follow');
  const next=real.resolve(pending,en,'resume','來源已核對');
  assert.equal(next.items[1].mark,'open');assert.equal(next.items[1].action,'');
  assert.match(next.items[1].note,/PRIVATE 原由[\s\S]*缺少出處[\s\S]*來源已核對/);
  assert.equal(run(demo(),next).counts.assigned,10);
  assert.deepEqual(d.items[2],next.items[2]);assert.equal(d.items[1].mark,'escalate');
  assert.deepEqual(desk.parse(desk.serialize(next)),next);
});
test('a human request for revision becomes an unsigned working opinion only',()=>{
  const d=blank();d.items[1].mark='escalate';
  const next=real.resolve(d,en,'revise','補上定義');
  const tasks=run(demo(),next).tasks.filter(t=>t.slot===en);
  assert.equal(tasks.length,1);assert.equal(tasks[0].action,'changes');
  assert.equal(tasks[0].role,'text');assert.equal(ctx.log.events.length,4);
});
test('adjudication requires an existing issue and bounded, explicit rationale',()=>{
  const d=blank();assert.throws(()=>real.resolve(d,zh,'resume','ok'));
  d.items[0].mark='follow';
  for(const reason of ['','   ','X'.repeat(2001),'\u202e',null])assert.throws(()=>real.resolve(d,zh,'resume',reason));
  assert.throws(()=>real.resolve(d,zh,'publish','why'));
  assert.throws(()=>real.resolve(d,'unknown','resume','ok'));
  d.items[0].note='X'.repeat(1999);
  assert.throws(()=>real.resolve(d,zh,'resume','ok'));assert.equal(d.items[0].note.length,1999);
});
test('premature or inapplicable decisions become human cases, never implicit approvals',()=>{
  for(const action of ['recommend','reopen','revoke']){
    const p=run(demo(),assign(blank(),zh,action));
    const task=p.tasks.find(t=>t.slot===zh);
    assert.equal(task.state,'escalated');assert.equal(task.reason,'prerequisite');
  }
  const d=blank();d.items[1].mark='checked';
  assert.equal(real.plan(d).tasks.find(t=>t.slot===en).reason,'incomplete');
});
test('no official ticket with an empty roster even with a checked request and valid evidence',()=>{
  assert.throws(()=>issue(ctx,assign(blank(),zh,'text'),zh,digest('evidence')));
});
test('proposed or unselected actions cannot produce tickets',()=>{
  const s=mockSession();
  const d=assign(s.draft,zh,'text');
  d.items[0].mark='open';assert.throws(()=>issue(s.ctx,d,zh,digest('evidence')));
  d.items[0].mark='checked';assert.throws(()=>issue(s.ctx,d,en,digest('evidence')));
  assert.throws(()=>issue(s.ctx,d,zh,'0'.repeat(64)));
});
test('P5D reply returns a newly bound working draft, preserving unrelated opinions and local notes',()=>{
  const s=mockSession(),d=assign(s.draft,zh,'text');
  Object.assign(d.items[3],{mark:'follow',note:'私人筆記'});
  const ticket=issue(s.ctx,d,zh,digest('external'));
  assert.equal(ticket.request.statement.actor,s.plan().tasks.find(t=>t.slot===zh&&t.action==='text').actor);
  assert.doesNotMatch(JSON.stringify(ticket),/PRIVATE|私人筆記/);
  const reply=s.sign(ticket),next=receive(s.ctx,d,ticket,reply);
  assert.equal(next.log.events.length,5);assert.equal(s.ctx.log.events.length,4);
  assert.equal(next.plan.tasks.some(t=>t.slot===zh&&t.action==='text'),false);
  assert.equal(next.draft.items[0].mark,'open');assert.equal(next.draft.items[0].action,'');
  assert.equal(next.draft.items[0].note,d.items[0].note);
  assert.deepEqual(next.draft.items[3],d.items[3]);
  assert.notEqual(next.draft.snapshot_sha256,d.snapshot_sha256);
  assert.throws(()=>deskModel(s.ctx.data).validate(next.draft));
  assert.equal(next.receipt.release_authorized,false);
});
for(const [why,alter] of Object.entries({
  scope:x=>x.ticket.request.statement.scope='elsewhere',
  actor:x=>x.ticket.request.statement.actor='other',
  evidence:x=>x.ticket.request.statement.evidence_sha256=digest('other'),
  note:x=>x.draft.items[0].note='different',
  unrelated:x=>x.draft.items[1].mark='escalate',
  version:x=>x.draft.items[1].revision++,
  forged:x=>x.response.signature='AAAA',
  extra:x=>x.response.approved=true,
  crossed:x=>x.response.statement.slot=en,
  wrongtask:x=>x.ticket.slot=otherEn,
  policy:x=>x.ticket.request.statement.policy_sha256=digest('changed')
}))test('reject reply before changing any file · '+why,()=>{
  const s=mockSession(),draft=assign(s.draft,zh,'text'),ticket=issue(s.ctx,draft,zh,digest('test')),response=s.sign(ticket);
  alter({ticket,draft,response});
  assert.throws(()=>receive(s.ctx,draft,ticket,response));
  assert.equal(s.ctx.log.events.length,4);
});
test('an independently valid signature from a different role cannot replace this request',()=>{
  const s=mockSession(),d=assign(s.draft,zh,'text');
  const ticket=issue(s.ctx,d,zh,digest('one'));
  const actor=s.plan().tasks.find(t=>t.slot===zh&&t.action==='rights').actor;
  const request=makeRequest(s.ctx.log,s.ctx.policy,zh,'rights',actor,digest('two'));
  assert.throws(()=>receive(s.ctx,d,ticket,s.sign({request})));
});
test('replay and stale tickets fail after one accepted response',()=>{
  const s=mockSession(),old=assign(s.draft,zh,'text'),t=issue(s.ctx,old,zh,digest('old')),rep=s.sign(t);
  s.advance(zh,'text');
  assert.throws(()=>receive(s.ctx,s.draft,t,rep));
  assert.throws(()=>receive(s.ctx,old,t,rep));
});
test('status and authority after parent withdrawal and reopening follow signed P5D history',()=>{
  const s=mockSession();
  for(const a of ['text','rights','recommend'])s.advance(zh,a);
  for(const a of ['text','rights','fidelity','recommend'])s.advance(en,a);
  assert.equal(s.plan().tasks.filter(t=>[zh,en].includes(t.slot)).length,0);
  s.advance(zh,'withdraw');
  assert.equal(s.plan().tasks.find(t=>t.slot===en).reason,'parent_hold');
  const before=s.draft.items[1].binding_sha256;
  s.advance(zh,'reopen');
  assert.notEqual(s.draft.items[1].binding_sha256,before);
  assert.equal(s.plan().tasks.find(t=>t.slot===en).reason,'adjudicate');
  assert.equal(s.draft.items[1].mark,'escalate');
  assert.equal(s.ctx.data.rows[1].revision,2);
});
test('simulation is stable across new ephemeral signing keys and empty live policy stays untouched',()=>{
  const a=scenario();assert.deepEqual(a,scenario());
  assert.ok(a.simulation&&!a.release_authorized);assert.ok(a.signed_returns>=9);
  assert.doesNotMatch(JSON.stringify(a),/public_key|private_key|signature|PRIVATE/);
  assert.equal(snapshot().reviewers,0);
});
test('a new staging directory cannot replace an existing one',()=>{
  const root=mkdtempSync(join(tmpdir(),'p5f-save-')),output=join(root,'return');
  try{
    const s=mockSession(),r=s.advance(zh,'text');
    saveResult(output,r);assert.throws(()=>saveResult(output,r));
    for(const f of ['governance','draft','plan','receipt'])
      assert.deepEqual(JSON.parse(readFileSync(join(output,f+'.json'))),r[f==='governance'?'log':f]);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('offline CLI emits no notes, refuses authority, malformed input and overwrites',()=>{
  const root=mkdtempSync(join(tmpdir(),'p5f-cli-')),output=join(root,'plan.json'),input=join(root,'draft.json');
  const cli=(...args)=>spawnSync(process.execPath,['scripts/routing-ops.mjs',...args],{encoding:'utf8'});
  try{
    const d=assign(blank(),zh,'text');writeFileSync(input,desk.serialize(d));
    const ok=cli('plan',input,output);
    assert.equal(ok.status,0,ok.stderr);
    assert.deepEqual(JSON.parse(readFileSync(output)),real.plan(d));
    assert.doesNotMatch(readFileSync(output,'utf8'),/PRIVATE/);
    assert.equal(cli('plan',input,output).status,1);
    assert.equal(cli('request',input,zh,digest('x'),output+'.json').status,1);
    writeFileSync(input,Buffer.from([255,254]));
    assert.equal(cli('plan',input,output+'.json').status,1);
    assert.ok(!existsSync(output+'.json'));
  }finally{rmSync(root,{recursive:true,force:true});}
});
