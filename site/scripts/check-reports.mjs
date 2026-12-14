import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {buildReports,buildReportIndex,buildArchive,buildArchiveIndex,readReportLedger,resolveRegistry} from '../src/lib/report-source.mjs';
import {assertAppendOnlyReports,reportDigest,validateReportLedger} from '../src/lib/report-model.mjs';
import {buildReportArchive,projectReportArchive} from '../src/lib/report-archive.mjs';
import {digest} from '../src/lib/news-registry.mjs';
import pins from '../news/report-history-pins.json' with {type:'json'};

const ledger=readReportLedger(),reports=buildReports(),index=buildReportIndex();
const archive=buildReportArchive(reports),projection=projectReportArchive(archive);
assert.deepEqual(buildReports(),reports);
assert.deepEqual(buildReportIndex(),index);
assert.deepEqual(buildArchive(),archive);
assert.deepEqual(buildArchiveIndex(),projection);
assert.deepEqual(reports.map(r=>r.kind),['weekly','monthly','quarterly','annual']);
assert.ok(reports.every(r=>r.review_state==='blocked_no_eligible_events'&&!r.publication_approved&&
  r.published_at===null&&reportDigest(r)===r.report_sha256&&r.selection.excluded.not_yet_available===5));
assert.equal(archive.counts.cross_period_comparisons,6);
assert.equal(archive.counts.overlapping_windows,6);
assert.equal(archive.counts.distinct_selected_events,0);
assert.equal(archive.counts.published_editions,0);
assert.equal(projection.counts.editions,index.counts.draft_editions);
assert.deepEqual(archive.calendar_breakdowns.map(b=>b.intervals.length),[3,4]);

function checkHistory(commit){
  assert.match(commit,/^[a-f0-9]{40}$/);
  const prior=JSON.parse(execFileSync('git',['show',commit+':site/news/reports.json'],{encoding:'utf8',maxBuffer:1024*1024}));
  assertAppendOnlyReports(prior,ledger,resolveRegistry);
  const previous=validateReportLedger(prior,resolveRegistry);
  const hashes=previous.map(r=>({id:r.id,sha256:r.report_sha256}));
  assert.deepEqual(reports.slice(0,previous.length).map(r=>({id:r.id,sha256:r.report_sha256})),hashes);
  return {commit,status:'PASS',ledger_sha256:digest(prior),reports:hashes};
}
const baseline=checkHistory(pins.baseline_commit);
assert.deepEqual(baseline.reports,pins.reports);
const args=process.argv.slice(2);
if(args.length){assert.equal(args.length,2);assert.equal(args[0],'--history-commit');}
const history=args.length?checkHistory(args[1]):null;
const receipt={
  status:'PASS',scope:'unpublished_edition_reconstruction_and_review_policy',counts:index.counts,
  ledger_sha256:digest(ledger),projection_sha256:digest(index),baseline,history,
  archive_sha256:archive.archive_sha256,archive_projection_sha256:digest(projection),archive_counts:archive.counts,
  editions:reports.map(r=>({id:r.id,as_of:r.as_of,window:r.window,coverage:r.coverage,status:r.review_state,
    registry_sha256:r.registry_sha256,selection_sha256:r.selection_sha256,report_sha256:r.report_sha256})),
  publication_enabled:false
};
mkdirSync('observation-receipts',{recursive:true});
for(const [name,record] of Object.entries({'report-index':index,'report-drafts':reports,
  'report-archive':archive,'report-archive-index':projection,'report-receipt':receipt})){
  writeFileSync('observation-receipts/'+name+'.json',JSON.stringify(record,null,2)+'\n');
}
console.log(JSON.stringify(receipt));
