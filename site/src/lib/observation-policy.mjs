// Evidence classes are disjoint, not an ordinal capability scale.
export const evidenceClasses=Object.freeze({
  provider_assertion:{en:'Manufacturer assertion',zh:'製造商聲明'},
  recorded_public_assertion:{en:'Retrospectively recorded public assertion',zh:'回溯收錄的公開聲明'},
  unmeasured_definition:{en:'Unmeasured indicator definition',zh:'未測量指標定義'},
  conditional_scenario:{en:'Conditional scenario configuration',zh:'條件情境設定'},
  synthetic_configuration:{en:'Synthetic configuration',zh:'合成情境設定'},
  synthetic_validation:{en:'Synthetic validation receipt',zh:'合成驗證回執'},
  synthetic_summary:{en:'Synthetic summary only',zh:'合成驗證摘要'},
  finite_fixture_summary:{en:'Finite mathematical fixture summary',zh:'有限數學案例摘要'},
  independently_measured:{en:'Independently measured observation',zh:'獨立實測觀測'}
});
const hex40=/^[a-f0-9]{40}$/,hex64=/^[a-f0-9]{64}$/;
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const knownMissing=new Set(['not_measured','not_assessed','unclassified']);
export const isFiniteNumber=x=>typeof x==='number'&&Number.isFinite(x);
export const count=x=>Number.isSafeInteger(x)&&x>=0;
export function dateOnly(s){
  assert(typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s,'invalid calendar date');
  return s;
}
export function httpsUrl(s){
  assert(typeof s==='string','invalid source URL');
  const u=new URL(s);
  assert(u.protocol==='https:'&&!u.username&&!u.password,'invalid source URL');
  return s;
}
export function validateIndicator(row){
  assert(typeof row.id==='string'&&typeof row.label_zh==='string'&&row.label_zh.length>0,'invalid indicator identity');
  assert(knownMissing.has(row.status)&&row.value===null,'unmeasured definitions must retain null, never zero');
  return row;
}
export function validateSourcePlan(plan,actualPaths){
  assert(plan?.schema_version==='1.0.0'&&plan.source_repo==='EveMissLab/Frontier-Scaling-Lab'&&hex40.test(plan.source_commit)&&hex40.test(plan.source_tree),'invalid source identity');
  assert(Array.isArray(plan.entries)&&plan.entries.length>0,'missing source inventory');
  const paths=new Set(),ids=new Set();
  for(const e of plan.entries){
    assert(/^(data|validation)\/(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]+\.jsonl?$/.test(e.path)&&!e.path.split('/').some(s=>s==='.'||s==='..')&&!paths.has(e.path),'invalid or duplicate source path');
    assert(hex40.test(e.git_blob_sha)&&count(e.bytes)&&e.bytes>0&&typeof e.candidate_class==='string','invalid source metadata');
    paths.add(e.path);
    if(e.preview){
      assert(/^[a-z0-9-]+$/.test(e.preview.id)&&!ids.has(e.preview.id)&&Object.hasOwn(evidenceClasses,e.preview.evidence_class)&&e.preview.evidence_class!=='independently_measured','invalid preview selection');
      ids.add(e.preview.id);
    }
  }
  if(actualPaths)assert(JSON.stringify([...paths].sort())===JSON.stringify([...actualPaths].sort()),'incomplete source snapshot coverage');
  assert(Array.isArray(plan.expected_missing)&&plan.expected_missing.length===2,'missing receipt declaration');
  for(const m of plan.expected_missing)assert(/^validation\/[a-zA-Z0-9_.-]+\.json$/.test(m.path)&&paths.has(m.summary_path)&&!paths.has(m.path),'missing receipt state differs from fixed inventory');
  return true;
}
export function validateObservationProjection(index){
  assert(index?.schema_version==='1.0.0'&&index.stage==='P3A'&&index.production_ready===false&&index.independent_verification_performed===false,'invalid observation boundary');
  assert(hex40.test(index.source_commit)&&index.counts.independent_measurements===0,'unexpected independent measurement');
  assert(index.sources.every(s=>hex40.test(s.git_blob_sha)&&hex64.test(s.sha256)&&count(s.bytes)&&s.external_rechecked===false&&Object.hasOwn(evidenceClasses,s.evidence_class)&&s.evidence_class!=='independently_measured'),'invalid selected provenance');
  const sources=new Map(index.sources.map(s=>[s.id,s]));
  assert(sources.size===index.sources.length,'duplicate selected source');
  const validSource=(id,kind)=>sources.has(id)&&sources.get(id).evidence_class===kind;
  for(const c of index.indicator_catalogs){
    assert(validSource(c.source_id,'unmeasured_definition')&&c.entries.every(r=>validateIndicator(r)),'invalid indicator catalog');
    assert(c.entries.length===c.count&&new Set(c.entries.map(r=>r.id)).size===c.count,'indicator count mismatch');
  }
  for(const a of index.assertions){
    assert(validSource(a.source_id,a.evidence_class)&&['provider_assertion','recorded_public_assertion'].includes(a.evidence_class)&&a.independently_measured===false,'assertion scope violation');
    httpsUrl(a.source_url);
    if(a.evidence_class==='provider_assertion')assert(a.value!==null&&isFiniteNumber(a.value)&&typeof a.unit==='string'&&a.state==='asserted','manufacturer assertion unit/state');
    else{
      dateOnly(a.event_effective_on);dateOnly(a.published_on);dateOnly(a.first_captured_on);
      assert(a.published_on<=a.first_captured_on,'capture precedes publication');
      if(a.price)assert(a.price.currency==='USD'&&a.price.unit==='per_million_tokens'&&/^\d+(?:\.\d+)?$/.test(a.price.input)&&/^\d+(?:\.\d+)?$/.test(a.price.output),'invalid historical price quote');
    }
  }
  for(const s of index.scenarios)assert(validSource(s.source_id,s.evidence_class)&&['conditional_scenario','synthetic_configuration'].includes(s.evidence_class)&&s.measured_value===null&&s.estimated_value===null,'scenario cannot become a measurement or computed estimate');
  for(const r of index.validation_receipts)assert(validSource(r.source_id,r.evidence_class)&&['synthetic_validation','synthetic_summary','finite_fixture_summary'].includes(r.evidence_class)&&r.scientific_certification===false&&r.reexecuted_by_site===false,'validation receipt scope violation');
  assert(index.missing_receipts.every(m=>m.full_available===false&&m.summary_available===true&&m.certification==='not_established'),'summary cannot replace missing full receipt');
  const totalIndicators=index.indicator_catalogs.reduce((n,c)=>n+c.count,0);
  assert(index.counts.indicator_definitions===totalIndicators&&index.counts.unmeasured_indicators===totalIndicators&&index.counts.recorded_assertions===index.assertions.length&&index.counts.scenario_configurations===index.scenarios.length&&index.counts.validation_receipts===index.validation_receipts.length&&index.counts.missing_full_receipts===index.missing_receipts.length,'projection count mismatch');
  return index;
}
