import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {deskModel} from '../src/lib/desk-model.mjs';
import {exampleDirectory,routingModel} from '../src/lib/routing-model.mjs';
import {official} from '../src/lib/routing-source.mjs';
import {deadlineModel} from '../src/lib/deadline-model.mjs';
import {rehearseDeadlines} from '../scripts/deadline-rehearsal.mjs';

const ctx=official(),desk=deskModel(ctx.data),draft=desk.blank();
const live=deadlineModel(ctx.data,ctx.directory,desk,routingModel);
const dir=exampleDirectory(ctx.directory.creators);
const engine=deadlineModel(ctx.data,dir,desk,routingModel);
const at=Date.parse('2026-12-15T01:00:00Z'),hour=3600000,batch='b'.repeat(32);
const start=(d=draft,t=at,limits=engine.defaults)=>engine.start(d,t,batch,limits);
const initial=start(),view=(h,w=initial,d=draft)=>engine.inspect(w,d,at+h*hour);
const rows=view(0).items,one=rows[0],two=rows[1];
const act=(w,key,from,verb,h,why='協作說明',d=draft)=>engine.act(w,d,key,from,verb,why,at+h*hour);
const first=w=>w.items.find(t=>t.key===one.key);

test('no clock is invented for a missing worker or a dependency',()=>{
  const p=live.inspect(null,draft,at);
  assert.deepEqual(p.counts,{ready:0,warning:0,editor:0,final:0,paused:0});
  assert.equal(p.unassigned,10);assert.equal(p.waiting,4);assert.equal(p.items.length,0);
  assert.throws(()=>live.start(draft,at,batch));
  assert.equal(rows.length,10);
  assert.ok(rows.every(r=>r.actor&&r.action!=='recommend'));
  assert.equal(engine.inspect(null,draft,at).unstarted,10);
});
for(const [ms,state,level] of [[0,'ready',0],[42*hour-1,'ready',0],[42*hour,'warning',0],
  [48*hour-1,'warning',0],[48*hour,'editor',1],[72*hour-1,'editor',1],[72*hour,'final',2],[400*hour,'final',2]]){
  test('boundary in UTC milliseconds · '+ms,()=>{
    const p=engine.inspect(initial,draft,at+ms);
    assert.equal(p.counts[state],10);
    assert.ok(p.items.every(i=>i.level===level&&i.due===at+48*hour));
    assert.equal(p.overdue,ms>=48*hour?10:0);
    assert.equal(p.release_authorized,false);
  });
}
test('custom hours, host time zones and delayed reopening use elapsed time',()=>{
  const w=start(draft,at,{hours:12,warn:2,grace:3});
  assert.equal(view(10,w).counts.warning,10);assert.equal(view(15,w).counts.final,10);
  assert.equal(one.due,Date.parse('2026-12-17T09:00:00+08:00'));
  assert.equal(engine.taipei(at),'2026-12-15 09:00');
  assert.equal(engine.taipei(Date.parse('2026-12-31T16:30Z')),'2027-01-01 00:30');
});
test('ticks are idempotent, jumping over both thresholds preserves due and the original assignment',()=>{
  const copy=structuredClone(initial);
  for(const h of [42,48,49,72,100])assert.deepEqual(view(h),view(h));
  assert.deepEqual(initial,copy);
  const x=first(view(78));assert.equal(x.actor,one.actor);assert.equal(x.lane,'final');
  assert.equal(x.due,one.due);assert.equal(x.level,2);
});
for(const [name,patch] of Object.entries({negative:{hours:-5},tiny:{hours:0},huge:{hours:721},equal:{warn:48},
  late:{warn:58},bad:{warn:'5'},decimal:{warn:3.2},noGrace:{grace:0},excess:{grace:169},extra:{publish:true}})){
  test('invalid deadline policy · '+name,()=>assert.throws(()=>start(draft,at,{...engine.defaults,...patch})));
}
test('acknowledgment, escalation, return and final review never reset a deadline',()=>{
  let w=act(initial,one.key,one.actor,'accept',1,'');
  assert.ok(first(view(1,w)).accepted);
  assert.throws(()=>act(w,one.key,one.actor,'accept',2,''));
  w=act(w,one.key,one.actor,'forward',2);
  assert.equal(first(view(3,w)).lane,'editor');
  w=act(w,one.key,'editor','return',4);
  assert.equal(first(view(4,w)).lane,one.actor);
  assert.equal(first(view(48,w)).lane,'editor');
  w=act(w,one.key,'editor','return',49);
  assert.equal(first(view(50,w)).lane,one.actor);
  assert.equal(first(view(50,w)).overdue,true);
  assert.equal(first(view(72,w)).lane,'final');
  w=act(w,one.key,'final','return',75);
  assert.equal(first(view(80,w)).lane,one.actor);
  assert.equal(first(view(80,w)).due,one.due);
  assert.equal(first(view(80,w)).overdue,true);
  assert.equal(first(view(80,w)).history.length,5);
  assert.equal(view(80,w).counts.final,9);
});
test('a higher stage is never downgraded by a later threshold',()=>{
  let w=act(initial,one.key,one.actor,'forward',1);
  w=act(w,one.key,'editor','forward',2);
  assert.equal(first(view(48,w)).lane,'final');
  assert.throws(()=>act(w,one.key,'final','forward',3));
});
test('a reviewer named editor cannot act as the editorial queue',()=>{
  const d=structuredClone(dir);
  d.reviewers.find(p=>p.role==='text').id='editor';
  const e=deadlineModel(ctx.data,d,desk,routingModel),w=e.start(draft,at,batch);
  const t=e.inspect(w,draft,at).items.find(t=>t.actor==='reviewer/editor');
  assert.ok(t);assert.throws(()=>e.act(w,draft,t.key,'editor','return','x',at));
});
test('wrong actor, invalid transitions, stale messages and silent returns are refused',()=>{
  for(const tuple of [['unassigned','accept',1,''],[one.actor,'publish',1,'x'],[one.actor,'return',1,'x'],
    [one.actor,'forward',1,'  '],[one.actor,'forward',1,'\u202e'],[one.actor,'note',1,'a'.repeat(501)],
    [one.actor,'accept',49,''],['editor','return',49,'']])
    assert.throws(()=>act(initial,one.key,...tuple));
  const w=act(initial,one.key,one.actor,'note',2);
  assert.throws(()=>act(w,one.key,one.actor,'note',1));
  assert.throws(()=>view(1,w));
  assert.throws(()=>act(initial,'missing',one.actor,'accept',1));
});
test('a P5F hold pauses only assigned work, resuming keeps the time already spent',()=>{
  const d=structuredClone(draft);d.items[0].mark='follow';
  const paused=engine.sync(initial,d,at+12*hour);
  const v=view(90,paused,d);
  assert.equal(v.counts.paused,2);assert.equal(v.counts.final,8);
  assert.equal(first(v).due,null);
  assert.throws(()=>act(paused,one.key,one.actor,'note',99,'x',d));
  const back=engine.sync(paused,draft,at+100*hour);
  assert.equal(first(view(100,back)).due,at+136*hour);
  assert.equal(first(view(136,back)).lane,'editor');
  assert.equal(view(136,back).counts.final,8);
  assert.equal(first(view(160,back)).lane,'final');
});
test('private notes stay outside timelines, including after P5F decisions and batch undo',()=>{
  const d=structuredClone(draft);
  d.items[0].note='PRIVATE 本機筆記';
  const same=engine.sync(initial,d,at+4*hour);
  assert.deepEqual(same,initial);
  d.items[0].mark='checked';d.items[0].action='changes';
  const w=engine.sync(same,d,at+10*hour);
  assert.equal(view(10,w,d).items.find(t=>t.action==='changes').due,at+58*hour);
  assert.doesNotMatch(engine.serialize(w,d,at+12*hour),/PRIVATE|本機筆記|signature|public_key/);
  assert.throws(()=>view(15,w,draft));
});
test('a changed P5F allocation preserves the elapsed time and clears acceptance by the old actor',()=>{
  const d=structuredClone(draft);d.items[0].mark='follow';
  const newPlan=routingModel(ctx.data,dir,desk).plan(d);
  const switched=rows.find(x=>newPlan.tasks.some(t=>t.slot===x.slot&&t.action===x.action&&t.actor&&'reviewer/'+t.actor!==x.actor));
  assert.ok(switched);
  const accepted=act(initial,switched.key,switched.actor,'accept',1,'');
  const w=engine.sync(accepted,d,at+3*hour);
  const fresh=view(4,w,d).items.find(x=>x.key===switched.key);
  assert.equal(fresh.accepted,false);assert.equal(fresh.due,switched.due);
  assert.throws(()=>act(w,switched.key,switched.actor,'accept',4,'',d));
});
test('two collaborators can independently update different tasks, converge and safely repeat an import',()=>{
  const a=act(initial,one.key,one.actor,'forward',2,'由編輯核對');
  const b=act(initial,two.key,two.actor,'note',3,'補充意見');
  const combine=(x,y)=>engine.merge(x,y,draft,at+5*hour);
  const merged=combine(a,b);
  assert.deepEqual(merged,combine(b,a));
  assert.deepEqual(merged,combine(merged,a));
  assert.deepEqual(merged,combine(merged,merged));
  assert.equal(first(view(6,merged)).lane,'editor');
  assert.equal(view(6,merged).items.filter(t=>t.history.length).length,2);
  assert.deepEqual(combine(merged,initial),merged);
  const serialized=engine.serialize(merged,draft,at+5*hour);
  assert.deepEqual(engine.parse(serialized.replaceAll('\n','\r\n'),draft,at+5*hour),merged);
});
test('conflicting edits of one task never overwrite either copy or partially merge another task',()=>{
  const a=act(initial,one.key,one.actor,'note',1,'A');
  let b=act(initial,one.key,one.actor,'note',1,'B');
  b=act(b,two.key,two.actor,'forward',2);
  const old=structuredClone(a);
  assert.throws(()=>engine.merge(a,b,draft,at+5*hour),/衝突/);
  assert.deepEqual(a,old);
  assert.throws(()=>engine.merge(a,engine.start(draft,at,'c'.repeat(32)),draft,at+5*hour));
  assert.throws(()=>engine.merge(a,start(draft,at+1),draft,at+5*hour));
});
test('deadlines and manual decisions are scoped to this revision and this simulation',()=>{
  const wire=engine.serialize(initial,draft,at);
  assert.throws(()=>live.parse(wire,draft,at));
  assert.throws(()=>engine.parse(wire,draft,at-1));
  const changed=structuredClone(ctx.data);changed.snapshot_sha256='e'.repeat(64);
  assert.throws(()=>deadlineModel(changed,dir,deskModel(changed),routingModel).parse(wire,draft,at));
  assert.throws(()=>engine.parse(wire.replace('"format":','"format": "fake", "format":'),draft,at));
  assert.throws(()=>engine.parse(wire+' '.repeat(600000),draft,at));
});
for(const [name,mutate] of Object.entries({
  publication:w=>w.approved=true,batch:w=>w.batch='x',role:w=>w.events[0].from='editor',
  signature:w=>w.events[0].signature='fake',future:w=>w.events[0].at+=6*hour,
  seq:w=>w.events[0].seq=8,action:w=>w.events[0].verb='recommend',
  control:w=>w.events[0].reason='\u202e',wrong:w=>w.events[0].key='unknown',
  limits:w=>w.limits.grace=0,version:w=>w.snapshot_sha256='a'.repeat(64),
  incomplete:w=>w.periods=[],epoch:w=>w.events[0].period=7,duplicate:w=>w.events.push(w.events[0])
})){
  test('malformed collaboration file rejected · '+name,()=>{
    const w=act(initial,one.key,one.actor,'note',2);mutate(w);
    assert.throws(()=>engine.parse(JSON.stringify(w,null,2)+'\n',draft,at+4*hour));
  });
}
test('CLI shows the actual empty roster and blocks sample import or overwrite',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'p5g-')),path=join(tmp,'draft.json'),output=join(tmp,'report.json');
  const cli=(...args)=>spawnSync(process.execPath,['scripts/deadline-ops.mjs',...args],{encoding:'utf8'});
  try{
    const d=structuredClone(draft);d.items[1].note='PRIVATE 本機筆記';
    writeFileSync(path,desk.serialize(d));
    const result=cli('status',path,'-',new Date(at).toISOString(),output);
    assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(readFileSync(output)).unassigned,10);
    assert.doesNotMatch(readFileSync(output,'utf8'),/PRIVATE/);
    assert.equal(cli('status',path,'-',new Date(at).toISOString(),output).status,1);
    const sample=join(tmp,'sample.json');writeFileSync(sample,engine.serialize(initial,draft,at));
    assert.equal(cli('status',path,sample,new Date(at).toISOString(),output+'.json').status,1);
    assert.equal(cli('start',path,new Date(at).toISOString(),output+'.json').status,1);
    assert.equal(existsSync(output+'.json'),false);
  }finally{rmSync(tmp,{recursive:true,force:true});}
});
test('timeline proof is repeatable and leaves the real roster empty',()=>{
  const proof=rehearseDeadlines(ctx);
  assert.deepEqual(proof,rehearseDeadlines(ctx));assert.ok(proof.simulation);
  assert.equal(proof.release_authorized,false);assert.equal(proof.conflict_rejected,true);
  assert.equal(official().data.reviewers,0);
});
