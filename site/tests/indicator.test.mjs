import test from 'node:test';
import assert from 'node:assert/strict';
import {buildObservatory} from '../src/lib/observation-source.mjs';
import {buildIndicatorExplorer} from '../src/lib/indicator-source.mjs';
import {buildIndicatorModel,validateIndicatorModel,coverage,filterIndicators,normalizeIndicatorQuery} from '../src/lib/indicator-model.mjs';
const index=buildObservatory().index,model=buildIndicatorExplorer();
const copy=()=>structuredClone(model);
test('deterministic indicator projection retains all definitions',()=>{
 assert.deepEqual(buildIndicatorExplorer(),model);assert.equal(model.records.length,92);
 assert.equal(validateIndicatorModel(model),model);
 assert.ok(model.records.every(r=>r.value===null&&r.unit===null&&r.production_approved===false));
});
test('coverage has explicit denominator and no capability score',()=>{
 assert.deepEqual(model.coverage,{denominator:92,denominator_unit:'indicator_definitions',status_counts:{not_measured:48,not_assessed:17,unclassified:27},available_measurements:0,unavailable_values:92,available_fraction:0,unavailable_fraction:1,capability_score:null});
});
test('catalog-specific denominators and status totals',()=>{
 const d=model.groups.catalogs.find(g=>g.id==='DCQ-ORIIT'),r=model.groups.catalogs.find(g=>g.id==='RRAO');
 assert.equal(d.denominator,80);assert.deepEqual(d.status_counts,{not_measured:36,not_assessed:17,unclassified:27});
 assert.equal(r.denominator,12);assert.equal(r.status_counts.not_measured,12);
});
test('DCQ dimensions and roles partition exactly 80 definitions independently',()=>{
 assert.equal(model.groups.dimensions.length,11);assert.equal(model.groups.roles.length,4);
 for(const group of [model.groups.dimensions,model.groups.roles])assert.equal(group.reduce((n,g)=>n+g.denominator,0),80);
 assert.equal(model.groups.roles.find(g=>g.id==='measurement').denominator,36);
 assert.ok(model.records.filter(r=>r.catalog==='RRAO').every(r=>r.dimension==='unspecified'&&r.role==='unspecified'));
});
test('combined filters recalculate denominator and preserve null',()=>{
 const out=filterIndicators(model.records,{catalog:'DCQ-ORIIT',role:'measurement',status:'not_measured'});
 assert.equal(out.records.length,36);assert.equal(out.coverage.denominator,36);assert.equal(out.coverage.available_fraction,0);
 assert.ok(out.records.every(r=>r.value===null));
 assert.equal(filterIndicators(model.records,{catalog:'RRAO',dimension:'L'}).coverage.available_fraction,null);
});
test('query supports Unicode normalization and Chinese original label',()=>{
 assert.equal(normalizeIndicatorQuery('ＲＴＡ－０１'),'rta 01');
 assert.equal(filterIndicators(model.records,{query:'ＲＴＡ－０１'}).records.length,1);
 assert.equal(filterIndicators(model.records,{query:'來源忠實度',catalog:'RRAO'}).records.length,1);
 assert.equal([...normalizeIndicatorQuery('a'.repeat(1000))].length,120);
});
test('empty denominators yield null fractions rather than zero',()=>{
 const r=filterIndicators(model.records,{query:'unmatched-indicator-xyz'}).coverage;
 assert.equal(r.denominator,0);assert.equal(r.available_fraction,null);assert.equal(r.unavailable_fraction,null);assert.equal(r.capability_score,null);
});
test('numeric substitution and invalid missing state rejected',()=>{
 const r=model.records[0];for(const value of [0,1,undefined,NaN])assert.throws(()=>coverage([{...r,value}]),/null/);
 assert.throws(()=>coverage([{...r,status:'measured'}]),/null/);
});
test('projection preserves source identity and selected records exactly',()=>{
 for(const r of model.records){
  const c=index.indicator_catalogs.find(c=>c.id===r.catalog),e=c.entries.find(e=>e.id===r.id),s=index.sources.find(s=>s.id===r.source_id);
  assert.equal(r.value,e.value);assert.equal(r.label_zh,e.label_zh);assert.equal(r.status,e.status);assert.equal(r.source_sha256,s.sha256);assert.equal(r.source_url,s.repository_url);
 }
});
test('different manufacturer units never share a comparison axis',()=>{
 assert.equal(model.vendor_cards.length,2);assert.equal(new Set(model.vendor_cards.map(v=>v.unit)).size,2);
 assert.deepEqual(model.vendor_cards.map(v=>v.value),[4000000000000000,40000]);
 assert.ok(model.vendor_cards.every(v=>v.chart_kind==='individual_value'&&!v.independently_measured));
});
test('historical quote uses same currency/unit and zero-based scale',()=>{
 assert.equal(model.price_cards.length,1);const p=model.price_cards[0];
 assert.equal(p.currency,'USD');assert.equal(p.unit,'per_million_tokens');assert.equal(p.validity,'historical_launch_quote_only');assert.equal(p.independently_measured,false);
 assert.deepEqual(p.rows,[{id:'input',value_decimal:'3',value:3},{id:'output',value_decimal:'15',value:15}]);assert.deepEqual(p.scale,{min:0,max:15});
});
test('model rejects false coverage, duplicate ID and incompatible price contexts',()=>{
 const x=copy();x.coverage.denominator--;assert.throws(()=>validateIndicatorModel(x),/coverage/);
 const y=copy();y.records[0].key=y.records[1].key;assert.throws(()=>validateIndicatorModel(y));
 const z=copy();z.price_cards[0].validity='current';assert.throws(()=>validateIndicatorModel(z),/price scope/);
 const a=copy();a.price_cards[0].scale.min=1;assert.throws(()=>validateIndicatorModel(a),/scale/);
});
test('model rejects group drift and capability promotion',()=>{
 const x=copy();x.groups.dimensions[0].denominator++;assert.throws(()=>validateIndicatorModel(x),/dimension group/);
 const y=copy();y.limits.capability_score_computed=true;assert.throws(()=>validateIndicatorModel(y),/limits/);
 const z=structuredClone(index);z.counts.independent_measurements=1;assert.throws(()=>buildIndicatorModel(z),/bounded/);
});
