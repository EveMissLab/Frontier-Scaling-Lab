import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {readNewsRegistry,buildNewsIndex} from '../src/lib/news-source.mjs';
import {assertAppendOnlyNews,digest,selectNewsWindow} from '../src/lib/news-registry.mjs';
const r=readNewsRegistry(),index=buildNewsIndex();
assert.deepEqual(buildNewsIndex(),index);
assert.equal(index.counts.candidate_events,5);assert.equal(index.counts.approved_events,0);
assert.equal(index.counts.published_editions,0);
const args=process.argv.slice(2);
let history=null;
if(args.length){
 assert.equal(args.length,2);assert.equal(args[0],'--history-commit');assert.match(args[1],/^[a-f0-9]{40}$/);
 const previous=JSON.parse(execFileSync('git',['-C',process.cwd(),'show',args[1]+':site/news/registry.json'],{encoding:'utf8',maxBuffer:1024*1024}));
 assertAppendOnlyNews(previous,r);history={commit:args[1],status:'PASS'};
}
const windows=[['weekly','2026-W50'],['weekly','2026-W51'],['monthly','2026-12'],['quarterly','2026-Q4'],['annual','2026']].map(([kind,id])=>selectNewsWindow(r,{kind,id,as_of:'2026-12-16T00:00:00Z'}));
assert.ok(windows.every(w=>w.eligible_event_refs.length===0&&!w.publication_approved));
const receipt={status:'PASS',scope:'editorial_registry_and_period_selection_only',counts:index.counts,registry_sha256:digest(r),projection_sha256:digest(index),history,
 synthetic_cutoff_checks:windows.map(w=>({kind:w.window.kind,id:w.window.id,excluded:w.excluded,eligible:w.eligible_event_refs.length})),publication_approved:false};
mkdirSync('observation-receipts',{recursive:true});
writeFileSync('observation-receipts/news-index.json',JSON.stringify(index,null,2)+'\n');
writeFileSync('observation-receipts/news-receipt.json',JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt));
