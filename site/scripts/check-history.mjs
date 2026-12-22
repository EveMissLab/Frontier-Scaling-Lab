import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync,writeFileSync } from 'node:fs';
import { buildHistory } from '../src/lib/history-source.mjs';
import { filterHistory } from '../src/lib/history-model.mjs';
const model=buildHistory();
assert.deepEqual(model,buildHistory());
const historical=filterHistory(model.events,{cutoff:'2025-12-31',mode:'retrospective'});
const captured=filterHistory(model.events,{cutoff:'2025-12-31',mode:'captured'});
assert.equal(historical.summary.event_count,29);assert.equal(captured.summary.event_count,0);
const receipt={status:'PASS',scope:'repository_source_identity_and_temporal_projection_only',counts:model.counts,cutoff:model.catalog_cutoff,
  historical_2025_cutoff:historical.summary.event_count,captured_2025_cutoff:captured.summary.event_count,
  projection_sha256:createHash('sha256').update(JSON.stringify(model)).digest('hex')};
mkdirSync('observation-receipts',{recursive:true});
writeFileSync('observation-receipts/history-index.json',JSON.stringify(model,null,2)+'\n');
writeFileSync('observation-receipts/history-receipt.json',JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt));
