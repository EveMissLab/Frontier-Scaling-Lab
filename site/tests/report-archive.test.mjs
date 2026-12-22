import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {actual,clone,fixture,registry,spec} from './report-fixtures.mjs';
import {buildReports,buildArchive,buildArchiveIndex,resolveRegistry} from '../src/lib/report-source.mjs';
import {buildReportArchive,compareReportSnapshots,projectReportArchive} from '../src/lib/report-archive.mjs';
import {makeReport,reportDigest,validateReportLedger} from '../src/lib/report-model.mjs';
import {digest,revisionDigest} from '../src/lib/news-registry.mjs';
import pins from '../news/report-history-pins.json' with {type:'json'};

const periods={weekly:'2026-W50',monthly:'2026-12',quarterly:'2026-Q4',annual:'2026'};
const prepare=(registry,kind,patch={})=>makeReport(registry,spec({kind,period_id:periods[kind],...patch}));
const four=r=>Object.keys(periods).map(kind=>prepare(r,kind));
const analysis=(kind,refs)=>({kind,text:{en:'Synthetic evidence only.',zh:'僅供測試。'},event_refs:refs});
const resign=d=>({...d,report_sha256:reportDigest(d)});
const afterYear={as_of:'2027-01-05T00:00:00Z',generated_at:'2027-01-05T01:00:00Z'};
function corrected(){
  const r=fixture(5),e=r.events[0];
  const v={...clone(e.revisions[0]),revision:2,previous_revision:1,correction_reason:'Fixture correction',created_on:'2026-12-16'};
  v.summary.en='Revised fixture.';
  e.revisions.push(v);
  e.review_events.push({...e.review_events[0],id:'fixture-correction',revision:2,at:'2026-12-16T16:00:00Z',binding_sha256:revisionDigest(e,v,r.sources)});
  return r;
}
test('P4B prefix and both legacy hashes survive the four-period extension',()=>{
  const prior=JSON.parse(execFileSync('git',['show',pins.baseline_commit+':site/news/reports.json'],{encoding:'utf8'}));
  assert.equal(prior.editions.length,2);
  assert.deepEqual(prior.editions,actual.editions.slice(0,2));
  const legacy=validateReportLedger(prior,resolveRegistry);
  assert.deepEqual(legacy.map(r=>({id:r.id,sha256:reportDigest(r)})),pins.reports);
  assert.deepEqual(buildReports().slice(0,2),legacy);
});
test('real snapshots replay without inventing an observation, edition approval or trend',()=>{
  const reports=buildReports(),a=buildArchive();
  assert.deepEqual(a,buildArchive());
  assert.deepEqual(reports.map(x=>x.period_id),Object.values(periods));
  assert.deepEqual(reports.map(x=>x.window.start),['2026-12-07','2026-12-01','2026-10-01','2026-01-01']);
  assert.ok(reports.every(x=>!x.sections.editorial_analysis.length&&reportDigest(x)===x.report_sha256));
  assert.match(reports[2].title.zh,/季報/);assert.match(reports[3].title.zh,/年報/);
  assert.deepEqual(a.counts,{editions:4,periods:4,superseded_editions:0,latest_closed:1,latest_interim:3,
    cross_period_comparisons:6,overlapping_windows:6,selected_event_occurrences:0,distinct_selected_events:0,distinct_selected_revisions:0,published_editions:0});
  assert.ok(a.comparisons.every(c=>c.same_cutoff&&c.same_registry&&c.counts.distinct_event_ids===0));
});
test('archive projection contains only aggregate state in all four periods',()=>{
  const index=buildArchiveIndex(),body=JSON.stringify(index);
  assert.deepEqual(index.periods.map(p=>p.kind),Object.keys(periods));
  assert.ok(index.periods.every(p=>p.editions===1&&p.latest_periods===1&&p.published_editions===0));
  assert.equal(index.limits.capability_score,null);assert.equal(index.limits.publication_enabled,false);
  assert.equal(index.counts.distinct_selected_events,undefined);
  const populated=JSON.stringify(projectReportArchive(buildReportArchive(four(fixture(5)))));
  assert.equal(populated,body);
  for(const r of buildReports())for(const s of [r.id,r.report_sha256,r.selection_sha256,r.title.zh,r.registry_commit])assert.ok(!body.includes(s));
  for(const e of registry.events)assert.ok(!populated.includes(e.id));
});
test('overlapping snapshots count 19 appearances as five identities and five revisions',()=>{
  const reports=four(fixture(5)),a=buildReportArchive(reports);
  assert.deepEqual(reports.map(r=>r.sections.facts.length),[4,5,5,5]);
  assert.equal(a.counts.selected_event_occurrences,19);assert.equal(a.counts.distinct_selected_events,5);
  assert.equal(a.counts.distinct_selected_revisions,5);
  const c=compareReportSnapshots(reports[0],reports[3]);
  assert.deepEqual(c.counts,{left:4,right:5,shared_event_ids:4,distinct_event_ids:5,same_revision:4,different_revision:0});
  assert.deepEqual(c.right_only,[registry.events[4].id]);
  assert.deepEqual(compareReportSnapshots(reports[3],reports[0]).left_only,c.right_only);
});
test('a revised event stays one identity, with both exact version hashes',()=>{
  const left=prepare(fixture(5),'monthly'),right=prepare(corrected(),'annual',afterYear);
  const c=compareReportSnapshots(left,right);
  assert.equal(c.same_cutoff,false);assert.equal(c.same_registry,false);
  assert.equal(c.counts.shared_event_ids,5);assert.equal(c.counts.same_revision,4);
  assert.equal(c.counts.different_revision,1);
  const [diff]=c.shared_different_revision;
  assert.deepEqual([diff.event_id,diff.left_revision,diff.right_revision],[registry.events[0].id,1,2]);
  assert.notEqual(diff.left_sha256,diff.right_sha256);
  const a=buildReportArchive([left,right]);
  assert.equal(a.counts.distinct_selected_events,5);assert.equal(a.counts.distinct_selected_revisions,6);
});
test('an earlier cutoff in the same registry cannot borrow a later correction',()=>{
  const r=corrected(),c=compareReportSnapshots(prepare(r,'quarterly'),prepare(r,'annual',afterYear));
  assert.equal(c.same_registry,true);assert.equal(c.same_cutoff,false);
  assert.equal(c.shared_different_revision[0].left_revision,1);
});
test('quarterly and annual hypotheses cite two distinct selected revisions',()=>{
  const r=fixture(2),refs=prepare(r,'quarterly').selection.eligible_event_refs;
  const a=analysis('trend_hypothesis',refs);
  for(const kind of ['annual','quarterly']){
    const report=prepare(r,kind,{analysis:[a]});
    assert.deepEqual(report.sections.editorial_analysis,[a]);assert.equal(report.publication_approved,false);
  }
  for(const kind of ['weekly','monthly'])assert.throws(()=>prepare(r,kind,{analysis:[a]}),/trend hypothesis/);
  assert.throws(()=>prepare(r,'quarterly',{analysis:[analysis(a.kind,refs.slice(0,1))]}),/trend hypothesis/);
  assert.throws(()=>prepare(r,'quarterly',{analysis:[analysis(a.kind,[refs[0],refs[0]])]}),/duplicate analysis/);
});
test('annual research questions cannot cite missing or superseded versions',()=>{
  const r=corrected(),refs=prepare(r,'annual').selection.eligible_event_refs;
  const agenda=analysis('research_agenda',refs);
  assert.equal(prepare(r,'annual',{analysis:[agenda]}).sections.editorial_analysis.length,1);
  assert.throws(()=>prepare(r,'quarterly',{analysis:[agenda]}),/annual scope/);
  assert.throws(()=>prepare(r,'annual',{...afterYear,analysis:[agenda]}),/unselected revision/);
  assert.throws(()=>prepare(r,'annual',{analysis:[analysis('research_agenda',[])]}),/invalid analysis/);
});
test('a cross-year ISO week overlaps each calendar year only on its own side',()=>{
  const w=prepare(registry,'weekly',{...afterYear,period_id:'2026-W53'});
  const old=prepare(registry,'annual',afterYear),next=prepare(registry,'annual',{...afterYear,period_id:'2027'});
  const split='2027-01-01T00:00:00.000Z';
  assert.deepEqual(compareReportSnapshots(w,old).window_overlap,{start_at:'2026-12-28T00:00:00.000Z',end_exclusive_at:split});
  assert.deepEqual(compareReportSnapshots(w,next).window_overlap,{start_at:split,end_exclusive_at:'2027-01-04T00:00:00.000Z'});
  assert.equal(compareReportSnapshots(old,next).window_overlap,null);
  const q=prepare(registry,'quarterly',afterYear);
  assert.equal(buildReportArchive([old,next,q]).counts.overlapping_windows,1);
});
test('equivalent offset timestamps and exact UTC year boundary agree',()=>{
  const a=prepare(registry,'annual',{...afterYear,as_of:'2027-01-01T08:00:00+08:00'});
  const q=prepare(registry,'quarterly',{...afterYear,as_of:'2027-01-01T00:00:00Z'});
  assert.equal(a.coverage.timing,'closed_period');assert.equal(compareReportSnapshots(a,q).same_cutoff,true);
  assert.equal(prepare(registry,'annual',{...afterYear,as_of:'2026-12-31T23:59:59.999Z'}).coverage.timing,'interim_period');
});
test('quarter and year retain empty calendar bins and share exact references',()=>{
  const a=buildReportArchive(four(fixture(5)));
  const [q,y]=a.calendar_breakdowns;
  assert.deepEqual(q.intervals.map(b=>b.period_id),['2026-10','2026-11','2026-12']);
  assert.deepEqual(y.intervals.map(b=>b.period_id),['2026-Q1','2026-Q2','2026-Q3','2026-Q4']);
  assert.deepEqual(y.intervals.map(b=>b.event_refs.length),[0,0,0,5]);
  assert.deepEqual(q.intervals[2].event_refs,y.intervals[3].event_refs);
  assert.deepEqual(q.intervals.map(b=>b.timing),['closed_period','closed_period','interim_period']);
  assert.ok(q.intervals[2].event_refs.every(x=>x.placement_basis==='publisher_calendar_day_label_not_utc_instant'));
  assert.deepEqual(q.intervals[2].event_refs.map(x=>x.calendar_day),['2026-12-10','2026-12-10','2026-12-11','2026-12-11','2026-12-14']);
});
test('UTC instant crosses month boundary while a publisher date retains its label',()=>{
  const r=fixture(2),e=r.events[0],v=e.revisions[0];
  Object.assign(v,{date_precision:'instant',occurred_on:'2026-12-01',occurred_at:'2026-12-01T01:00:00+08:00',event_date_basis:'explicit_event_timestamp'});
  e.review_events[0].binding_sha256=revisionDigest(e,v,r.sources);
  const [q]=buildReportArchive([prepare(r,'quarterly')]).calendar_breakdowns;
  assert.deepEqual(q.intervals.map(b=>b.event_refs.length),[0,1,1]);
  assert.equal(q.intervals[1].event_refs[0].calendar_day,'2026-11-30');
  assert.equal(q.intervals[1].event_refs[0].placement_basis,'utc_instant');
});
test('future subperiods are separate from elapsed empty windows',()=>{
  const r=prepare(registry,'annual',{as_of:'2026-05-02T00:00:00Z'});
  const [y]=buildReportArchive([r]).calendar_breakdowns;
  assert.deepEqual(y.intervals.map(x=>x.timing),['closed_period','interim_period','future_period','future_period']);
});
test('a correction retains lineage but only the latest edition contributes counts',()=>{
  const r=fixture(5),first=prepare(r,'annual'),q=prepare(r,'quarterly');
  const last=prepare(corrected(),'annual',{...afterYear,edition:2,previous_edition_sha256:first.report_sha256,correction_reason:'Fixture'});
  const a=buildReportArchive([first,q,last]);
  assert.equal(a.lineage[2].previous_id,first.id);assert.equal(a.lineage[2].previous_sha256,first.report_sha256);
  assert.deepEqual(a.latest_ids,[q.id,last.id]);assert.equal(a.counts.superseded_editions,1);
  assert.equal(a.counts.cross_period_comparisons,1);assert.equal(a.counts.selected_event_occurrences,10);
  assert.deepEqual(a.calendar_breakdowns.map(x=>x.edition_id),[q.id,last.id]);
  assert.equal(compareReportSnapshots(first,last).counts.different_revision,1);
  assert.throws(()=>buildReportArchive([last]),/lineage/);
  assert.throws(()=>buildReportArchive([first,resign({...last,previous_edition_sha256:'a'.repeat(64)})]),/lineage/);
});
test('digest mismatch, repeated identity, duplicate fact and changed selection fail closed',()=>{
  const [w,m]=four(fixture(5));
  assert.throws(()=>compareReportSnapshots({...w,author:'changed'},m),/digest/);
  assert.throws(()=>buildReportArchive([w,w]),/identity/);
  const dup=clone(w);dup.sections.facts.push(dup.sections.facts[0]);
  assert.throws(()=>buildReportArchive([resign(dup)]),/duplicate selected/);
  const changed=clone(w);changed.sections.facts[0].revision_sha256='a'.repeat(64);
  assert.throws(()=>compareReportSnapshots(resign(changed),m),/selection/);
  assert.throws(()=>buildReportArchive([resign({...m,id:w.id})]),/identity/);
});
test('tampered archive and non-numeric aggregate payloads cannot be projected',()=>{
  const a=buildArchive();a.counts.editions='unpublished draft';
  assert.throws(()=>projectReportArchive(a),/archive digest/);
  const {archive_sha256,...body}=a;
  assert.throws(()=>projectReportArchive({...body,archive_sha256:digest(body)}),/aggregate/);
});
test('read-only archive CLI returns bound results and rejects incomplete or unknown IDs',()=>{
  const run=(...args)=>spawnSync(process.execPath,['scripts/report-archive.mjs',...args],{encoding:'utf8'});
  const a=buildArchive(),[w,,q]=a.latest_ids;
  assert.deepEqual(JSON.parse(run().stdout),a);
  assert.deepEqual(JSON.parse(run(w,q).stdout),a.comparisons.find(x=>x.left.id===w&&x.right.id===q));
  for(const args of [[w],[w,w],[w,'unknown'],[w,q,'extra']]){
    const result=run(...args);assert.notEqual(result.status,0);assert.equal(result.stdout,'');
  }
});
