import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {buildReports,buildReportIndex,readReportLedger,resolveRegistry} from '../src/lib/report-source.mjs';
import {assertAppendOnlyReports} from '../src/lib/report-model.mjs';
import {digest} from '../src/lib/news-registry.mjs';
const ledger=readReportLedger(),reports=buildReports(),index=buildReportIndex();
assert.deepEqual(buildReports(),reports);assert.deepEqual(buildReportIndex(),index);
assert.equal(reports.length,2);assert.ok(reports.every(r=>r.review_state==='blocked_no_eligible_events'&&!r.publication_approved&&r.published_at===null));
const args=process.argv.slice(2);let history=null;
if(args.length){assert.equal(args.length,2);assert.equal(args[0],'--history-commit');assert.match(args[1],/^[a-f0-9]{40}$/);
 const prior=JSON.parse(execFileSync('git',['-C',process.cwd(),'show',args[1]+':site/news/reports.json'],{encoding:'utf8',maxBuffer:1024*1024}));
 assertAppendOnlyReports(prior,ledger,resolveRegistry);history={commit:args[1],status:'PASS'};}
const receipt={status:'PASS',scope:'unpublished_edition_reconstruction_and_review_policy',counts:index.counts,ledger_sha256:digest(ledger),projection_sha256:digest(index),history,
 editions:reports.map(r=>({id:r.id,as_of:r.as_of,window:r.window,coverage:r.coverage,status:r.review_state,registry_sha256:r.registry_sha256,selection_sha256:r.selection_sha256,report_sha256:r.report_sha256})),publication_enabled:false};
mkdirSync('observation-receipts',{recursive:true});
writeFileSync('observation-receipts/report-index.json',JSON.stringify(index,null,2)+'\n');
writeFileSync('observation-receipts/report-drafts.json',JSON.stringify(reports,null,2)+'\n');
writeFileSync('observation-receipts/report-receipt.json',JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt));
