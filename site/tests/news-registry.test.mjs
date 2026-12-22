import test from 'node:test';
import assert from 'node:assert/strict';
import {readNewsRegistry,buildNewsIndex} from '../src/lib/news-source.mjs';
import {validateNewsRegistry,assertAppendOnlyNews,revisionDigest,selectNewsWindow,projectNews,digest} from '../src/lib/news-registry.mjs';
import {periodWindow,captureUpperBound,eventPlacement,instant,validDay} from '../src/lib/news-periods.mjs';
const registry=readNewsRegistry(),copy=()=>structuredClone(registry),as_of='2026-12-16T00:00:00Z';
const select=(r=registry,options={})=>selectNewsWindow(r,{kind:'weekly',id:'2026-W50',as_of,...options});
function approve(r,e=r.events[0],revision=e.revisions.at(-1),action='approve',at='2026-12-15T16:00:00Z'){
 r.reviewers=['fixture-editor'];e.review_events.push({id:'test-'+e.id+'-'+revision.revision+'-'+action,revision:revision.revision,action,actor:'fixture-editor',reason:'Synthetic test only, not a real approval',at,binding_sha256:revisionDigest(e,revision,r.sources)});
 return r;
}
test('five source-inspected candidates, no authorized reviewers or editions',()=>{
 assert.equal(registry.sources.length,5);assert.equal(registry.events.length,5);assert.equal(registry.reviewers.length,0);assert.deepEqual(registry.editions,[]);
 assert.ok(registry.sources.every(s=>s.external_payload_sha256===null&&!s.raw_payload_retained));
 assert.ok(registry.events.every(e=>e.review_events.length===0&&!e.revisions[0].independent_confirmation));
});
test('deterministic aggregate index excludes candidate content',()=>{
 const n=buildNewsIndex();assert.deepEqual(n,buildNewsIndex());assert.equal(n.counts.candidate_events,5);assert.equal(n.counts.approved_events,0);assert.equal(n.counts.published_editions,0);
 const s=JSON.stringify(n);for(const e of registry.events){assert.ok(!s.includes(e.id));assert.ok(!s.includes(e.revisions[0].title.en));}for(const x of registry.sources)assert.ok(!s.includes(x.url));
 assert.deepEqual(n.events,[]);assert.deepEqual(n.editions,[]);assert.equal(n.periods.length,4);
});
test('ISO weeks cross years and reject nonexistent week 53',()=>{
 const w=periodWindow('weekly','2026-W53');assert.equal(w.start,'2026-12-28');assert.equal(w.end_exclusive,'2027-01-04');
 assert.equal(periodWindow('weekly','2026-W01').start,'2025-12-29');assert.throws(()=>periodWindow('weekly','2025-W53'));
});
test('month quarter year windows handle leap day and rollover',()=>{
 assert.equal(periodWindow('monthly','2024-02').end_exclusive,'2024-03-01');
 assert.equal(periodWindow('monthly','2026-12').end_exclusive,'2027-01-01');
 assert.equal(periodWindow('quarterly','2026-Q4').end_exclusive,'2027-01-01');
 assert.equal(periodWindow('annual','2026').end_exclusive,'2027-01-01');
 for(const [k,v] of [['monthly','2026-13'],['quarterly','2026-Q5'],['annual','26']])assert.throws(()=>periodWindow(k,v));
});
test('half-open boundaries distinguish day labels and UTC instants',()=>{
 const w=periodWindow('weekly','2026-W50');
 assert.equal(eventPlacement({occurred_on:'2026-12-07',occurred_at:null},w).inside,true);
 assert.equal(eventPlacement({occurred_on:'2026-12-14',occurred_at:null},w).inside,false);
 assert.deepEqual(eventPlacement({occurred_on:'2026-12-14',occurred_at:'2026-12-14T07:59:59+08:00'},w),{inside:true,basis:'utc_instant'});
 assert.equal(eventPlacement({occurred_on:null,occurred_at:null},w).basis,'unknown_event_date');
});
test('calendar-day capture available only after day ends',()=>{
 assert.equal(new Date(captureUpperBound(registry.sources[0])).toISOString(),'2026-12-15T16:00:00.000Z');
 assert.equal(select(registry,{as_of:'2026-12-15T15:59:59Z'}).excluded.not_yet_available,5);
 assert.equal(select().excluded.not_approved,4);assert.equal(select().excluded.outside_period,1);
});
test('all actual windows have zero eligible events until review',()=>{
 for(const [kind,id] of [['weekly','2026-W50'],['weekly','2026-W51'],['monthly','2026-12'],['quarterly','2026-Q4'],['annual','2026']])assert.deepEqual(select(registry,{kind,id}).eligible_event_refs,[]);
});
test('synthetic independent approval binds exact revision and source digest',()=>{
 const r=approve(copy());const x=select(r);
 assert.equal(x.eligible_event_refs.length,1);assert.equal(x.eligible_event_refs[0].revision,1);assert.equal(x.eligible_event_refs[0].placement_basis,'publisher_calendar_day_label_not_utc_instant');
 assert.equal(x.publication_approved,false);assert.equal(projectNews(r).counts.approved_events,1);assert.deepEqual(projectNews(r).events,[]);
});
test('invalid reviewer, self-approval and early review fail',()=>{
 const a=approve(copy());a.reviewers=[];assert.throws(()=>validateNewsRegistry(a),/unauthorized/);
 const b=approve(copy());b.events[0].review_events[0].actor=b.events[0].revisions[0].author;b.reviewers=[b.events[0].revisions[0].author];assert.throws(()=>validateNewsRegistry(b),/unauthorized/);
 const c=approve(copy(),undefined,undefined,'approve','2026-12-15T15:59:59Z');assert.throws(()=>validateNewsRegistry(c),/before available/);
});
test('source or revision changes invalidate approval digest',()=>{
 const a=approve(copy());a.events[0].revisions[0].summary.en+=' Changed.';assert.throws(()=>validateNewsRegistry(a),/digest/);
 const b=approve(copy());b.sources[0].document_kind+=' changed';assert.throws(()=>validateNewsRegistry(b),/digest/);
});
test('withdrawal is cutoff-aware and preserves earlier approval',()=>{
 const r=approve(copy());approve(r,r.events[0],r.events[0].revisions[0],'withdraw','2026-12-17T00:00:00Z');
 assert.equal(select(r).eligible_event_refs.length,1);assert.equal(select(r,{as_of:'2026-12-17T00:00:00Z'}).eligible_event_refs.length,0);
 assert.equal(r.events[0].review_events.length,2);
});
test('correction creates unapproved revision and preserves earlier as-of view',()=>{
 const r=approve(copy()),e=r.events[0],prior=e.revisions[0];e.revisions.push({...structuredClone(prior),revision:2,previous_revision:1,correction_reason:'Synthetic clarification',created_on:'2026-12-16'});
 assert.equal(assertAppendOnlyNews(registry,r),true);assert.equal(select(r).eligible_event_refs[0].revision,1);
 assert.equal(select(r,{as_of:'2026-12-17T00:00:00Z'}).eligible_event_refs.length,0);
});
test('append-only rejects historical mutation and deletion',()=>{
 const a=copy();a.sources[0].document_kind+=' changed';assert.throws(()=>assertAppendOnlyNews(registry,a),/historical source/);
 const b=copy();b.events[0].revisions[0].title.en+=' changed';assert.throws(()=>assertAppendOnlyNews(registry,b),/historical revision/);
 const c=copy();c.events.pop();assert.throws(()=>assertAppendOnlyNews(registry,c),/event removed/);
});
test('unknown and future occurrence are not silently assigned',()=>{
 const r=copy(),v=r.events[0].revisions[0];v.occurred_on=null;v.date_precision='unknown';v.event_date_basis='unknown';approve(r);
 assert.equal(select(r).excluded.unknown_event_date,1);
 const f=copy();f.events[0].revisions[0].occurred_on='2026-12-20';approve(f);
 assert.equal(select(f,{kind:'weekly',id:'2026-W51'}).excluded.future_occurrence,1);
});
test('orphan source, duplicate event and invented editions rejected',()=>{
 const a=copy();a.events[0].revisions[0].source_refs=['missing'];assert.throws(()=>validateNewsRegistry(a),/orphan/);
 const b=copy();b.events.push({...structuredClone(b.events[0]),id:'duplicate-subject'});assert.throws(()=>validateNewsRegistry(b),/duplicate event identity/);
 const c=copy();c.editions.push({id:'fake'});assert.throws(()=>validateNewsRegistry(c),/no editions/);
});
test('rights and external verification cannot be promoted',()=>{
 const a=copy();a.sources[0].external_payload_sha256='a'.repeat(64);assert.throws(()=>validateNewsRegistry(a),/unsupported source/);
 const b=copy();b.sources[0].url='javascript:alert(1)';assert.throws(()=>validateNewsRegistry(b),/invalid source URL/);
 const c=copy();c.events[0].revisions[0].independent_confirmation=true;assert.throws(()=>validateNewsRegistry(c),/promotion/);
});
test('invalid dates and timestamps rejected; digest key-order stable',()=>{
 assert.equal(validDay('2024-02-29'),true);assert.equal(validDay('2026-02-29'),false);assert.throws(()=>instant('2026-12-15T00:00:00'));
 assert.throws(()=>instant('2026-02-30T00:00:00Z'));assert.equal(digest({a:1,b:2}),digest({b:2,a:1}));
});
