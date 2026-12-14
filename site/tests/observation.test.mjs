import test from 'node:test';
import assert from 'node:assert/strict';
import { buildObservatory,plan } from '../src/lib/observation-source.mjs';
import { validateObservationProjection,validateSourcePlan,validateIndicator,dateOnly,httpsUrl } from '../src/lib/observation-policy.mjs';
const {index,inventory}=buildObservatory();
const copy=()=>structuredClone(index);
test('fixed source inventory covers every tracked data and validation JSON/JSONL blob',()=>{
 assert.equal(inventory.records.length,77);assert.equal(index.counts.data_files,38);assert.equal(index.counts.validation_files,39);
 assert.equal(index.counts.source_bytes,936963);assert.equal(index.sources.length,9);
 assert.ok(inventory.records.every(r=>r.utf8&&/^[a-f0-9]{64}$/.test(r.sha256)));
 assert.deepEqual(buildObservatory(),{index,inventory});
});
test('source plan rejects duplicate, traversal, incomplete coverage and measurement promotion',()=>{
 const a=structuredClone(plan);a.entries.push(a.entries[0]);assert.throws(()=>validateSourcePlan(a),/duplicate/);
 const b=structuredClone(plan);b.entries[0].path='data/../bad.json';assert.throws(()=>validateSourcePlan(b),/path/);
 assert.throws(()=>validateSourcePlan(plan,plan.entries.slice(1).map(e=>e.path)),/coverage/);
 const c=structuredClone(plan);c.entries.find(e=>e.preview).preview.evidence_class='independently_measured';assert.throws(()=>validateSourcePlan(c),/selection/);
});
test('DCQ and RRAO preserve all 92 null definitions and original status counts',()=>{
 assert.equal(index.counts.unmeasured_indicators,92);assert.equal(index.counts.independent_measurements,0);
 const [dcq,rrao]=index.indicator_catalogs;
 assert.equal(dcq.count,80);assert.deepEqual(dcq.status_counts,{not_assessed:17,not_measured:36,unclassified:27});
 assert.equal(rrao.count,12);assert.deepEqual(rrao.status_counts,{not_measured:12});
 assert.ok(index.indicator_catalogs.every(c=>c.entries.every(r=>r.value===null)));
});
test('unmeasured definitions cannot be coerced to zero or assessed',()=>{
 const r=index.indicator_catalogs[0].entries[0];
 for(const v of [0,1,NaN,undefined])assert.throws(()=>validateIndicator({...r,value:v}),/null/);
 assert.throws(()=>validateIndicator({...r,status:'measured'}),/null/);
 const x=copy();x.indicator_catalogs[0].entries[0].value=0;assert.throws(()=>validateObservationProjection(x),/null/);
});
test('vendor statements retain exact safe-integer values and contextual units',()=>{
 const a=index.assertions.filter(a=>a.evidence_class==='provider_assertion');
 assert.equal(a.length,2);assert.deepEqual(a.map(x=>x.value),[4000000000000000,40000]);
 assert.ok(a.every(x=>x.state==='asserted'&&!x.independently_measured));
 assert.equal(a[0].unit,'BF16_dense_peak_FLOP_per_second_per_GPU');assert.equal(a[1].unit,'GPUs_in_vendor_reference_design');
});
test('historical assertions preserve separate clocks and launch-only pricing',()=>{
 const a=index.assertions.filter(a=>a.evidence_class==='recorded_public_assertion');
 assert.equal(a.length,5);assert.ok(a.every(x=>x.first_captured_on==='2026-11-07'&&!x.independently_measured));
 const p=a.find(x=>x.price);assert.deepEqual(p.price,{currency:'USD',unit:'per_million_tokens',service:'api',input:'3',output:'15',validity:'historical_launch_quote_only'});
 assert.ok(a.some(x=>x.event_effective_on!==x.published_on));
});
test('dates and HTTPS source references fail closed',()=>{
 assert.throws(()=>dateOnly('2026-02-30'),/date/);assert.throws(()=>dateOnly('2026-13-01'),/date/);
 for(const u of ['http://example.com','javascript:alert(1)','https://u:p@example.com'])assert.throws(()=>httpsUrl(u));
 const x=copy();x.assertions.find(a=>a.evidence_class==='recorded_public_assertion').first_captured_on='2000-01-01';assert.throws(()=>validateObservationProjection(x),/capture/);
});
test('recorded assertions never become independent measurements',()=>{
 const x=copy();x.assertions[0].independently_measured=true;assert.throws(()=>validateObservationProjection(x),/scope/);
 const y=copy();y.assertions[0].evidence_class='independently_measured';assert.throws(()=>validateObservationProjection(y),/scope/);
});
test('five scenarios remain configuration only; no measured or estimated values',()=>{
 assert.equal(index.scenarios.length,5);assert.equal(index.scenarios.filter(s=>s.evidence_class==='conditional_scenario').length,2);
 assert.equal(index.scenarios.filter(s=>s.evidence_class==='synthetic_configuration').length,3);
 for(const k of ['measured_value','estimated_value']){const x=copy();x.scenarios[0][k]=0;assert.throws(()=>validateObservationProjection(x),/scenario/);}
});
test('synthetic receipt reports existing 29 checks, not a new scientific evaluation',()=>{
 const r=index.validation_receipts.find(x=>x.id==='dcq-synthetic');assert.equal(r.source_reported_passed,29);
 assert.equal(r.scientific_certification,false);assert.equal(r.reexecuted_by_site,false);
 const x=copy();x.validation_receipts[0].scientific_certification=true;assert.throws(()=>validateObservationProjection(x),/receipt/);
});
test('summary cannot stand in for missing full receipt',()=>{
 assert.equal(index.missing_receipts.length,2);
 assert.ok(index.missing_receipts.every(x=>!x.full_available&&x.summary_available));
 for(const r of index.validation_receipts.filter(r=>r.record_kind==='summary_only'))assert.equal(r.full_report_available,false);
 const x=copy();x.missing_receipts[0].full_available=true;assert.throws(()=>validateObservationProjection(x),/summary/);
});
test('unselected source details never enter preview projection',()=>{
 const output=JSON.stringify(index);
 for(const r of inventory.records.filter(r=>!r.selected_for_preview)){
  assert.ok(!output.includes(r.path));assert.ok(!output.includes(r.git_blob_sha));assert.ok(!output.includes(r.sha256));
 }
 assert.equal(index.counts.unselected_sources,68);
});
test('projection refuses inconsistent counts and selected evidence class',()=>{
 const x=copy();x.counts.unmeasured_indicators--;assert.throws(()=>validateObservationProjection(x),/count/);
 const y=copy();y.sources[0].evidence_class='independently_measured';assert.throws(()=>validateObservationProjection(y),/provenance/);
 assert.equal(validateObservationProjection(index),index);
});
