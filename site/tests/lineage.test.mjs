import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {official} from '../src/lib/routing-source.mjs';
import {deskModel} from '../src/lib/desk-model.mjs';
import {digest} from '../src/lib/news-registry.mjs';
import {priorDesk,reviewFrame,compareFrames,reviewHistory,examples,propose} from '../src/lib/lineage-source.mjs';
import {transferDraft} from '../src/lib/lineage-model.mjs';
import fixture from '../fixtures/lineage-simulation.json' with {type:'json'};

const ctx=official(),data=ctx.data,old=priorDesk(),desk=deskModel(old);
const plan=reviewHistory(ctx),demo=examples(),[zh,en,second]=old.rows.map(r=>r.slot);
const item=(p,slot)=>p.rows.find(v=>v.slot===slot);
test('P5G and the current P5D projection agree, zero approvals inferred',()=>{
  assert.deepEqual(old,data);
  assert.equal(plan.timeline.length,4);assert.ok(plan.timeline.every(e=>e.action==='register'));
  assert.ok(plan.rows.every(r=>r.kind==='same'&&r.prior===1&&r.current===1));
  assert.equal(plan.totals.pending,14);assert.equal(plan.totals.retained,0);
  assert.equal(plan.simulation,false);assert.equal(plan.release_authorized,false);
});
test('a changed title expires the original and linked English decisions only',()=>{
  assert.equal(item(demo.title,zh).kind,'direct');
  assert.equal(item(demo.title,en).kind,'linked');
  assert.equal(item(demo.title,second).kind,'same');
  assert.equal(demo.title.totals.retired,7);
});
test('an English change leaves all three original decisions intact',()=>{
  assert.equal(demo.english.totals.retained,3);
  assert.equal(demo.english.totals.retired,4);
  assert.equal(item(demo.english,en).kind,'direct');
  assert.equal(item(demo.english,zh).kind,'same');
});
test('withdrawal suspends the English recommendation but not three independent decisions',()=>{
  assert.equal(demo.withdraw.totals.retained,3);
  assert.equal(demo.withdraw.totals.suspended,1);
  assert.equal(demo.withdraw.totals.retired,3);
  assert.equal(item(demo.withdraw,en).kind,'dependency');
});
test('reopen without prose changes still requires fresh signatures in both languages',()=>{
  assert.equal(demo.reopen.totals.retired,7);
  assert.equal(item(demo.reopen,zh).kind,'reopened');
  assert.equal(item(demo.reopen,en).kind,'linked');
  assert.equal(item(demo.reopen,zh).edits.length,0);
});
test('restoring identical words cannot resurrect a formerly signed recommendation',()=>{
  assert.equal(demo.revert.totals.retired,7);
  assert.equal(item(demo.revert,zh).current,3);
  assert.equal(item(demo.revert,zh).kind,'rebound');
});

const frame=(n=7)=>({log:{schema_version:1,events:[...ctx.log.events,...fixture.events.slice(0,n)]},
  policy:fixture.policy,fidelity:fixture.fidelity,excerpts:old.rows.map(r=>r.excerpt)});
test('the signed comparison has seven independent decision references and stable redacted results',()=>{
  assert.deepEqual(demo,examples());assert.equal(demo.signed.totals.added,7);
  assert.doesNotMatch(JSON.stringify({demo,plan}),/public_key|private_key|signature|PRIVATE/);
  for(const p of [plan,...Object.values(demo)]){
    assert.equal(Object.values(p.totals).reduce((a,b)=>a+b),14);
    assert.equal(p.to_events,p.timeline.length);assert.equal(p.release_authorized,false);
    for(const r of p.rows)for(const d of r.decisions){
      for(const n of [d.from,d.to])if(n){
        const e=p.timeline[n-1];assert.equal(e.slot,r.slot);assert.equal(e.action,d.action);
        assert.equal(e.index,n);assert.match(e.event_sha256,/^[0-9a-f]{64}$/);
        assert.match(e.evidence_sha256,/^[0-9a-f]{64}$/);
      }
      if(d.outcome==='retained')assert.ok(d.from&&d.from===d.to);
    }
  }
});
test('reopen creates a new version binding at the correct event and rebinds the dependent English slot',()=>{
  const r=demo.reopen.timeline;
  assert.equal(r[12].action,'reopen');assert.equal(r[12].state,'binding');
  assert.equal(r[13].parent_binding_sha256,r[12].event_sha256);
  assert.equal(r[13].revision,2);
  assert.ok(r.slice(4,11).every(e=>e.state==='history'));
  assert.equal(demo.withdraw.timeline[10].state,'suspended');
  assert.equal(demo.withdraw.timeline[10].event_sha256,r[10].event_sha256);
});
test('a later decision keeps other existing signatures on that binding',()=>{
  const p=compareFrames(frame(6),frame(7));
  assert.equal(p.totals.retained,6);assert.equal(p.totals.added,1);
  assert.equal(item(p,zh).review,false);assert.equal(item(p,en).kind,'progress');
});
test('the English parent prerequisite changes when the original recommendation arrives',()=>{
  const p=compareFrames(frame(2),frame(3));
  assert.equal(item(p,en).kind,'dependency');assert.equal(item(p,en).parentGate,true);
  assert.equal(item(p,en).review,true);assert.equal(item(p,second).review,false);
});
test('approval of original text alone does not invalidate unchanged dependent work',()=>{
  const p=compareFrames(frame(0),frame(1));
  assert.equal(item(p,en).kind,'same');assert.equal(item(p,en).review,false);
});
test('the verifier never accepts rollback or forks with a different event prefix',()=>{
  assert.throws(()=>compareFrames(frame(),frame(4)));
  const source=frame();
  const a=propose(source,zh,'title','測試甲'),b=propose(source,zh,'title','測試乙');
  assert.throws(()=>compareFrames(a,b));
});
for(const [name,mutate] of Object.entries({
  signature:x=>x.log.events[4].signature='X'+x.log.events[4].signature.slice(1)+'x',
  evidence:x=>x.log.events[5].evidence_sha256='a'.repeat(64),
  actor:x=>x.log.events[4].actor='demo-editor',
  previous:x=>x.log.events[6].previous_sha256='b'.repeat(64),
  registration:x=>x.log.events[0].subject.version='v42',
  language:x=>x.excerpts[1].language='zh-Hant',title:x=>x.excerpts[0].title+='!',
  missing:x=>x.excerpts.pop(),duplicate:x=>x.excerpts[0]=x.excerpts[1],
  fidelity:x=>x.fidelity=[],unknown:x=>x.log.events[6].approved=true,
  parent:x=>x.log.events[3].parent_binding_sha256='0'.repeat(64),
  roster:x=>x.policy.reviewers.pop(),permutation:x=>x.log.events.reverse(),
  incomplete:x=>x.log.events.pop()
})){
  test('refuse inconsistent inputs · '+name,()=>{
    const a=structuredClone(frame(10));mutate(a);
    assert.throws(()=>reviewFrame(a));
  });
}
for(const field of ['title','summary','attribution']){
  for(const row of old.rows){
    test('proposed '+field+' · '+row.slot+' is scoped to its exact bilingual dependencies',()=>{
      const before=frame(),after=propose(before,row.slot,field,'測試 Test 甲');
      const p=compareFrames(before,after);
      const changed=p.rows.filter(r=>r.review);
      assert.equal(changed.length,row.language==='en'?1:2);
      assert.ok(changed.every(r=>r.slot.startsWith(row.paper+'/')));
      assert.equal(item(p,row.slot).edits[0].before,row.excerpt[field]);
      assert.equal(item(p,row.slot).edits[0].after,'測試 Test 甲');
      assert.ok(p.simulation&&!p.release_authorized);
      assert.deepEqual(before,frame());
    });
  }
}
test('invalid proposals and same-value edits never create a registration',()=>{
  for(const value of ['',null,'  ','A'.repeat(4001),'x\u0000','a\u202e','line\nbreak','\ud800',old.rows[0].excerpt.title])
    assert.throws(()=>propose(frame(),zh,'title',value));
  assert.throws(()=>propose(frame(),zh,'id','x'));
  assert.throws(()=>propose(frame(),'n/a','summary','x'));
});
const rawDraft=()=>{
  const d=desk.blank();
  for(const v of d.items)Object.assign(v,{note:'PRIVATE — 舊筆記',action:'rights',mark:'checked'});
  return desk.serialize(d);
};
test('P5G draft roundtrip preserves all four intentions, never imports task clocks or roles',()=>{
  const raw=rawDraft(),out=transferDraft(deskModel,old,data,plan,raw.replaceAll('\n','\r\n'));
  assert.equal(out.text,raw);assert.equal(out.retained.length,4);assert.deepEqual(out.recheck,[]);
  assert.doesNotMatch(out.text,/simulation|signature|release_authorized|actor|limits/);
});
test('new bindings retain notes, discard changed pending actions and preserve unaffected slots',()=>{
  // Isolate the private field mapper from the signed examples using a distinct in-memory target.
  const target=structuredClone(data),p=structuredClone(plan);
  for(const i of [0,1]){
    const r=target.rows[i],key=digest([r.slot,'changed']);
    r.revision++;r.tip_sha256=key;r.binding_sha256=key;
    if(i===1)r.parent_binding_sha256=target.rows[0].binding_sha256;
    Object.assign(p.rows[i],{kind:i?'linked':'direct',binding:key,tip:key,current:2,review:true});
  }
  const raw=rawDraft(),out=transferDraft(deskModel,old,target,p,raw),d=deskModel(target).parse(out.text);
  assert.deepEqual(out.recheck,[zh,en]);assert.equal(out.retained.length,2);
  for(const v of d.items.slice(0,2)){
    assert.equal(v.note,'PRIVATE — 舊筆記');assert.equal(v.mark,'escalate');assert.equal(v.action,'');
  }
  assert.deepEqual(d.items.slice(2),desk.parse(raw).items.slice(2));
  assert.throws(()=>desk.parse(out.text));assert.equal(raw,rawDraft());
});
test('only pinned migration is usable, damaged drafts, altered destinations, clocks and scenarios fail',()=>{
  const raw=rawDraft();
  for(const invalid of ['{}',raw.replace('"mark":','"mark":"open","mark":'),raw.replace('PRIVATE','\u202e'),
    raw.replace(old.snapshot_sha256,'a'.repeat(64)),JSON.stringify({format:'ASIRight/P5G/work/1'}),'a'.repeat(70000)])
    assert.throws(()=>transferDraft(deskModel,old,data,plan,invalid));
  for(const p of [...Object.values(demo),{...plan,to_snapshot:'x'},{...plan,to_ledger:''},{...plan,release_authorized:true}])
    assert.throws(()=>transferDraft(deskModel,old,data,p,raw));
  const changed=structuredClone(data);changed.rows[0].tip_sha256='f'.repeat(64);
  assert.throws(()=>transferDraft(deskModel,old,changed,plan,raw));
  for(const key of ['snapshot_sha256','ledger_sha256','policy_sha256','queue_sha256']){
    const copy=structuredClone(data);copy[key]='a'.repeat(64);
    assert.throws(()=>reviewHistory({...ctx,data:copy}));
  }
});
test('CLI writes only fresh outputs, rejects stale or invalid files and never logs notes',()=>{
  const tmp=mkdtempSync(join(tmpdir(),'p5h-')),input=join(tmp,'draft.json'),out=join(tmp,'migration');
  const cli=(expected,...args)=>{
    const r=spawnSync(process.execPath,['scripts/lineage-ops.mjs',...args],{encoding:'utf8'});
    assert.equal(r.status,expected,r.stderr);assert.doesNotMatch(r.stdout+r.stderr,/PRIVATE/);
  };
  try{
    writeFileSync(input,rawDraft());
    cli(0,'migrate',input,out);
    assert.equal(readFileSync(join(out,'draft.json'),'utf8'),rawDraft());
    for(const file of ['report','receipt'])assert.doesNotMatch(readFileSync(join(out,file+'.json'),'utf8'),/PRIVATE/);
    cli(1,'migrate',input,out);assert.equal(readFileSync(input,'utf8'),rawDraft());
    cli(0,'report',out+'.json');assert.deepEqual(JSON.parse(readFileSync(out+'.json')),plan);
    cli(1,'report',out+'.json');
    writeFileSync(input,'替換標題\r\n');
    cli(0,'propose',en,'title',input,out+'-edit.json');
    const p=JSON.parse(readFileSync(out+'-edit.json'));
    assert.ok(p.simulation&&item(p,en).kind==='direct'&&item(p,zh).kind==='same');
    writeFileSync(input,Buffer.from([255,254]));
    cli(1,'migrate',input,out+'-bad');assert.equal(existsSync(out+'-bad'),false);
    cli(1,'report','prohibited-lineage-output.json');
    assert.equal(existsSync('prohibited-lineage-output.json'),false);
  }finally{rmSync(tmp,{recursive:true,force:true});}
});
test('even an inconsistent carry instruction cannot mask a changed prerequisite or upstream hold',()=>{
  for(const key of ['status','missing','upstream','unassigned']){
    const changed=structuredClone(data);
    changed.rows[1][key]=key==='status'?'parent_hold':['new'];
    assert.throws(()=>transferDraft(deskModel,old,changed,plan,rawDraft()));
  }
});
test('a valid signed ledger from a simulation cannot serve as an official checkpoint',()=>{
  assert.throws(()=>reviewHistory({...ctx,log:frame().log,policy:frame().policy}));
  assert.throws(()=>reviewHistory({...ctx,policy:frame().policy}));
  assert.throws(()=>reviewHistory({...ctx,log:frame().log}));
});
