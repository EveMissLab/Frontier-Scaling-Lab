import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHistory,historyPaths } from '../src/lib/history-source.mjs';
import { filterHistory,validateHistoryModel,summarizeHistory } from '../src/lib/history-model.mjs';
import { buildObservatory } from '../src/lib/observation-source.mjs';
const model=buildHistory(),copy=()=>structuredClone(model);
const select=(cutoff,mode='captured',filters={})=>filterHistory(model.events,{cutoff,mode,...filters});
test('deterministic pinned history and source identities',()=>{
 assert.deepEqual(buildHistory(),model);assert.equal(validateHistoryModel(model),model);
 assert.deepEqual(model.source_files.map(s=>s.path),historyPaths);
 const base=buildObservatory();for(const s of model.source_files){
  const r=base.inventory.records.find(x=>x.path===s.path);assert.equal(s.sha256,r.sha256);assert.equal(s.git_blob_sha,r.git_blob_sha);
 }
});
test('49 events, 38 source IDs and 33 distinct URLs',()=>{
 assert.deepEqual(model.counts,{events:49,source_records:38,distinct_source_urls:33,anchors:5,price_quotes:6,external_sources_rechecked:0,independent_measurements:0});
 assert.deepEqual(model.summary.by_year,[{id:'2024',count:9},{id:'2025',count:20},{id:'2026',count:20}]);
 assert.equal(model.summary.denominator_unit,'selected_catalog_event_records');assert.equal(model.summary.global_event_coverage,null);assert.equal(model.summary.capability_score,null);
});
test('strict capture-aware cutoff excludes later-discovered history',()=>{
 assert.equal(select('2025-12-31').summary.event_count,0);
 assert.equal(select('2026-11-06').summary.event_count,0);
 assert.equal(select('2026-11-07').summary.event_count,49);
 assert.equal(select('2026-12-31').summary.event_count,49);
});
test('retrospective cutoff allows later capture but preserves all three dates',()=>{
 const r=select('2025-12-31','retrospective');assert.equal(r.summary.event_count,29);
 assert.ok(r.events.every(e=>e.first_captured_on==='2026-11-07'));
 assert.equal(select('2024-02-14','retrospective').summary.event_count,0);
 assert.equal(select('2024-02-15','retrospective').summary.event_count,1);
});
test('publication and event dates are distinct; retirement not backdated',()=>{
 const e=model.events.find(e=>e.kind==='model_retirement');
 assert.equal(e.published_on,'2026-04-22');assert.equal(e.occurred_on,'2026-10-23');
 assert.equal(select('2026-04-22','retrospective',{kind:'model_retirement'}).events.length,0);
 assert.equal(select('2026-10-23','retrospective',{kind:'model_retirement'}).events.length,1);
});
test('filters use scoped denominators and never infer unobserved coverage',()=>{
 const a=select('2025-12-31','retrospective',{provider:'anthropic',kind:'api_price_quote'});
 assert.equal(a.events.length,2);assert.equal(a.summary.price_quote_count,2);
 assert.equal(select('2026-11-07','captured',{year:'2024'}).events.length,9);
 const z=summarizeHistory([]);assert.equal(z.event_count,0);assert.equal(z.capability_score,null);assert.equal(z.global_event_coverage,null);
});
test('five vintage anchors are not independent confirmation or extra events',()=>{
 assert.equal(model.anchors.filter(a=>a.relation==='same_event_same_source').length,4);
 assert.equal(model.anchors.filter(a=>a.relation==='supplemental_same_source_context').length,1);
 for(const a of model.anchors){const e=model.events.find(e=>e.id===a.event_id);assert.equal(a.source_url,e.source_url);assert.equal(a.counts_as_event,false);assert.equal(a.independent_confirmation,false);}
});
test('six price points retain direction, context and missing cached prices',()=>{
 const quotes=model.events.filter(e=>e.price);
 assert.equal(quotes.length,6);assert.ok(quotes.some(e=>e.price.cached_input===null));assert.ok(quotes.some(e=>e.price.cached_input!==null));
 const p=quotes.find(e=>e.id==='2024-anthropic-sonnet35-api-rate').price;
 assert.equal(p.uncached_input,'3');assert.equal(p.output,'15');assert.equal(p.cached_input,null);
 assert.ok(quotes.every(e=>e.price.unit==='per_million_tokens'&&e.price.currency==='USD'&&!e.price.current_price&&!e.price.continuous_series&&!e.price.matched_task_cost&&e.price.effective_until===null));
});
test('date validation and invalid filter states fail closed',()=>{
 for(const d of ['2026-02-30','2026-00-01','2026-11-07T00:00:00Z'])assert.throws(()=>select(d));
 assert.throws(()=>select('2026-11-07','fake'));assert.throws(()=>select('2026-11-07','captured',{provider:'unknown'}));
});
test('duplicate events and orphan source references are rejected',()=>{
 const a=copy();a.events.push(a.events[0]);assert.throws(()=>validateHistoryModel(a),/duplicate event/);
 const b=copy();b.events[0].source_id='missing';assert.throws(()=>validateHistoryModel(b),/source binding/);
});
test('external verification and independent measurements cannot be promoted',()=>{
 const a=copy();a.sources[0].external_rechecked=true;assert.throws(()=>validateHistoryModel(a),/verification boundary/);
 const b=copy();b.events[0].independently_measured=true;assert.throws(()=>validateHistoryModel(b),/evidence boundary/);
 const c=copy();c.sources[0].external_payload_sha256='a'.repeat(64);assert.throws(()=>validateHistoryModel(c),/verification boundary/);
});
test('price interpolation and invented validity are rejected',()=>{
 const a=copy();a.events.find(e=>e.price).price.current_price=true;assert.throws(()=>validateHistoryModel(a),/price evidence/);
 const b=copy();b.events.find(e=>e.price).price.cached_input='unknown';assert.throws(()=>validateHistoryModel(b),/price evidence/);
 const c=copy();c.events[0].effective_until='2027-01-01';assert.throws(()=>validateHistoryModel(c),/event evidence/);
});
test('anchor promotion, count drift and capability trend are rejected',()=>{
 const a=copy();a.anchors[0].counts_as_event=true;assert.throws(()=>validateHistoryModel(a),/anchor/);
 const b=copy();b.summary.by_year[0].count++;assert.throws(()=>validateHistoryModel(b),/summary denominator/);
 const c=copy();c.limits.capability_trend_computed=true;assert.throws(()=>validateHistoryModel(c),/history boundary/);
});
