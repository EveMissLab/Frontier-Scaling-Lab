import assert from 'node:assert/strict';
import {deadlineModel} from '../src/lib/deadline-model.mjs';
import {deskModel} from '../src/lib/desk-model.mjs';
import {routingModel,exampleDirectory} from '../src/lib/routing-model.mjs';

export function rehearseDeadlines(ctx){
  const desk=deskModel(ctx.data),d=desk.blank(),dir=exampleDirectory(ctx.directory.creators);
  const m=deadlineModel(ctx.data,dir,desk,routingModel);
  const start=Date.parse('2026-12-15T01:00:00.000Z'),time=h=>start+h*3600000;
  const w=m.start(d,start,'1'.repeat(32));
  const [a,b]=m.inspect(w,d,start).items;
  const steps=[];
  const record=(name,state,h,draft=d)=>{
    const v=m.inspect(state,draft,time(h));
    steps.push({name,hours:h,counts:v.counts,overdue:v.overdue,items:v.items.length,
      events:state.events.length,unassigned:v.unassigned,waiting:v.waiting});
    return v.items.find(t=>t.key===a.key);
  };
  record('start',w,0);
  const x=m.act(w,d,a.key,a.actor,'accept','',time(1));
  const y=m.act(w,d,b.key,b.actor,'note','fixture',time(2));
  const joined=m.merge(x,y,d,time(3));
  assert.deepEqual(joined,m.merge(y,x,d,time(3)));
  assert.deepEqual(joined,m.merge(joined,y,d,time(3)));
  assert.throws(()=>m.merge(x,m.act(w,d,a.key,a.actor,'forward','other',time(1)),d,time(3)));
  record('merge',joined,3);
  assert.equal(record('warning',joined,42).status,'warning');
  assert.equal(record('due',joined,48).lane,'editor');
  const back=m.act(joined,d,a.key,'editor','return','fixture',time(49));
  assert.equal(record('return',back,49).due,a.due);
  assert.equal(record('final',back,72).lane,'final');
  const hold=structuredClone(d);hold.items[0].mark='follow';
  const frozen=m.sync(back,hold,time(73));
  assert.equal(record('paused',frozen,83,hold).due,null);
  const resumed=m.sync(frozen,d,time(85));
  const item=record('resume',resumed,85);
  assert.equal(item.due,a.due+12*3600000);
  assert.equal(item.lane,'final');
  const fresh=m.parse(m.serialize(resumed,d,time(100)),d,time(100));
  assert.deepEqual(fresh,resumed);
  assert.equal(record('reopen',fresh,100).lane,'final');
  return {stage:'P5G',simulation:true,started_at:new Date(start).toISOString(),limits:w.limits,steps,
    conflict_rejected:true,duplicate_idempotent:true,release_authorized:false,notifications:0};
}
