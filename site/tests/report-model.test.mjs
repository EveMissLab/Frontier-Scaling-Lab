import test from 'node:test';
import assert from 'node:assert/strict';
import {buildReports,buildReportIndex,readReportLedger,resolveRegistry} from '../src/lib/report-source.mjs';
import {makeReport,reportDigest,validateReportLedger,assertAppendOnlyReports,projectReportIndex} from '../src/lib/report-model.mjs';
import {readNewsRegistry} from '../src/lib/news-source.mjs';
import {revisionDigest} from '../src/lib/news-registry.mjs';
const actual=readReportLedger(),base=actual.editions[0].spec,registry=readNewsRegistry();
const clone=x=>structuredClone(x);
const spec=(patch={})=>({...clone(base),as_of:'2026-12-16T00:00:00Z',generated_at:'2026-12-16T01:00:00Z',...patch});
function fixture(n=1){
 const r=clone(registry);r.reviewers=['fixture-event-editor'];
 for(const e of r.events.slice(0,n)){const v=e.revisions[0];e.review_events.push({id:'fixture-'+e.id,revision:1,action:'approve',actor:'fixture-event-editor',reason:'Synthetic test only',at:'2026-12-15T16:00:00Z',binding_sha256:revisionDigest(e,v,r.sources)});}
 return r;
}
function entry(r,s){const x=makeReport(r,s);return {spec:s,expected_registry_sha256:x.registry_sha256,selection_snapshot:x.selection};}
function ledger(r,s=spec()){return {schema_version:'1.0.0',registry_id:'asiright-report-ledger',publication_enabled:false,reviewers:[],editions:[entry(r,s)],review_events:[]};}
function review(l,r,action='approve',at='2026-12-16T02:00:00Z'){
 const d=validateReportLedger(l,()=>r)[0];l.reviewers=['fixture-report-editor'];l.review_events.push({id:'fixture-'+action,edition_id:d.id,action,actor:'fixture-report-editor',reason:'Synthetic only',at,binding_sha256:d.report_sha256});return l;
}
test('actual two drafts reconstruct deterministically from pinned registry',()=>{
 const r=buildReports();assert.deepEqual(r,buildReports());assert.equal(r.length,2);assert.ok(r.every(x=>x.review_state==='blocked_no_eligible_events'&&x.sections.facts.length===0&&x.sections.sources.length===0&&x.published_at===null));
 assert.ok(r.every(x=>x.selection.excluded.not_yet_available===5));assert.equal(r[0].coverage.timing,'closed_period');assert.equal(r[1].coverage.timing,'interim_period');
 assert.equal(r[0].coverage.capture_started_after_window,true);assert.equal(r[1].coverage.capture_started_inside_window,true);
});
test('index is aggregate-only and quarterly annual remain deferred',()=>{
 const i=buildReportIndex();assert.equal(i.counts.draft_editions,2);assert.equal(i.counts.blocked_editions,2);assert.equal(i.counts.published_editions,0);assert.deepEqual(i.editions,[]);
 assert.deepEqual(i.periods.map(p=>p.engine_ready),[true,true,false,false]);for(const r of buildReports())assert.ok(!JSON.stringify(i).includes(r.id));
});
test('weekly factual sections include only exact approved revision and linked source',()=>{
 const r=fixture(),d=makeReport(r,spec());assert.equal(d.sections.facts.length,1);assert.equal(d.sections.sources.length,1);assert.equal(d.sections.facts[0].event_id,r.events[0].id);assert.equal(d.sections.facts[0].revision_sha256,d.selection.eligible_event_refs[0].revision_sha256);assert.equal(d.sections.category_counts[0].count,1);assert.deepEqual(d.sections.editorial_analysis,[]);assert.equal(d.status,'draft');assert.equal(reportDigest(d),d.report_sha256);
});
test('monthly compares direct event revisions rather than weekly report text',()=>{
 const r=fixture(2),s=spec({kind:'monthly',period_id:'2026-12'}),first=makeReport(r,s);
 assert.equal(first.sections.facts.length,2);
 s.analysis=[{kind:'comparison',text:{en:'Fixture comparison only.',zh:'僅測試比較。'},event_refs:first.selection.eligible_event_refs.map(({event_id,revision,revision_sha256})=>({event_id,revision,revision_sha256}))}];
 const d=makeReport(r,s);assert.equal(d.sections.editorial_analysis.length,1);assert.equal(d.sections.facts.length,2);assert.equal(d.coverage.timing,'interim_period');assert.equal(d.publication_approved,false);
});
test('analysis cannot cite an unselected event or mismatched revision',()=>{
 const r=fixture(),d=makeReport(r,spec()),ref=d.selection.eligible_event_refs[0];
 const a={kind:'technical_interpretation',text:{en:'Test.',zh:'測試。'},event_refs:[{event_id:ref.event_id,revision:2,revision_sha256:ref.revision_sha256}]};
 assert.throws(()=>makeReport(r,spec({analysis:[a]})),/unselected revision/);
 a.event_refs=[{event_id:'unknown',revision:1,revision_sha256:ref.revision_sha256}];assert.throws(()=>makeReport(r,spec({analysis:[a]})),/unselected revision/);
});
test('empty or one-event comparison and weekly comparison cannot pass',()=>{
 const r=fixture(),d=makeReport(r,spec()),ref=d.selection.eligible_event_refs[0],a={kind:'comparison',text:{en:'Test.',zh:'測試。'},event_refs:[ref]};
 assert.throws(()=>makeReport(r,spec({analysis:[a]})),/comparison needs/);
 assert.throws(()=>makeReport(r,spec({kind:'monthly',period_id:'2026-12',analysis:[a]})),/comparison needs/);
});
test('future generation and unsupported periods rejected',()=>{
 assert.throws(()=>makeReport(registry,spec({generated_at:'2026-12-15T00:00:00Z'})),/generated before/);
 assert.throws(()=>makeReport(registry,spec({kind:'quarterly',period_id:'2026-Q4'})),/P4B supports/);
 assert.throws(()=>makeReport(registry,spec({period_id:'2026-W52'})),/cutoff before/);
});
test('registry digest or selection snapshot tampering blocks reconstruction',()=>{
 const l=clone(actual);l.editions[0].expected_registry_sha256='a'.repeat(64);assert.throws(()=>validateReportLedger(l,resolveRegistry),/registry digest mismatch/);
 const m=clone(actual);m.editions[0].selection_snapshot.excluded.not_yet_available=0;assert.throws(()=>validateReportLedger(m,resolveRegistry),/selection snapshot mismatch/);
});
test('separate report review can approve fixture but never publish',()=>{
 const r=fixture(),l=review(ledger(r),r),d=validateReportLedger(l,()=>r)[0];assert.equal(d.review_state,'approved');assert.equal(d.publication_approved,false);
 const i=projectReportIndex([d]);assert.equal(i.counts.approved_editions,1);assert.equal(i.counts.published_editions,0);assert.deepEqual(i.editions,[]);
});
test('blocked empty reports cannot be approved',()=>{
 const r=registry,l=ledger(r);review(l,r);assert.throws(()=>validateReportLedger(l,()=>r),/invalid report review transition/);
});
test('report self-approval, wrong digest and early review rejected',()=>{
 const r=fixture(),a=review(ledger(r),r);a.review_events[0].actor=base.author;a.reviewers=[base.author];assert.throws(()=>validateReportLedger(a,()=>r),/unauthorized/);
 const b=review(ledger(r),r);b.review_events[0].binding_sha256='a'.repeat(64);assert.throws(()=>validateReportLedger(b,()=>r),/digest mismatch/);
 const c=review(ledger(r),r,'approve','2026-12-16T00:30:00Z');assert.throws(()=>validateReportLedger(c,()=>r),/unauthorized/);
});
test('withdrawal retains earlier decision and removes approval',()=>{
 const r=fixture(),l=review(ledger(r),r);review(l,r,'withdraw','2026-12-16T03:00:00Z');assert.equal(validateReportLedger(l,()=>r)[0].review_state,'withdrawn');assert.equal(l.review_events.length,2);
});
test('new edition binds predecessor and does not inherit prior approval',()=>{
 const r=fixture(),l=review(ledger(r),r),prev=validateReportLedger(l,()=>r)[0];
 l.editions.push(entry(r,spec({edition:2,previous_edition_sha256:prev.report_sha256,correction_reason:'Fixture correction',as_of:'2026-12-17T00:00:00Z',generated_at:'2026-12-17T01:00:00Z'})));
 const editions=validateReportLedger(l,()=>r);assert.equal(editions[0].review_state,'approved');assert.equal(editions[1].review_state,'draft');
 const b=clone(l);b.editions[1].spec.previous_edition_sha256='a'.repeat(64);assert.throws(()=>validateReportLedger(b,()=>r),/broken edition chain/);
});
test('append-only ledger rejects edited or removed historical entries',()=>{
 assert.equal(assertAppendOnlyReports(actual,clone(actual),resolveRegistry),true);
 const l=clone(actual);l.editions[0].spec.generated_at='2026-12-14T22:23:05Z';assert.throws(()=>assertAppendOnlyReports(actual,l,resolveRegistry),/history changed/);
 const m=clone(actual);m.editions.pop();assert.throws(()=>assertAppendOnlyReports(actual,m,resolveRegistry),/history changed/);
});
test('production switch, duplicate edition and invalid Git pin fail closed',()=>{
 const a=clone(actual);a.publication_enabled=true;assert.throws(()=>validateReportLedger(a,resolveRegistry),/invalid report ledger/);
 const b=clone(actual);b.editions.push(clone(b.editions[0]));assert.throws(()=>validateReportLedger(b,resolveRegistry),/duplicate edition/);
 assert.throws(()=>resolveRegistry('HEAD'),/full Git SHA/);
});
