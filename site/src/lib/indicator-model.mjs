// Pure, deterministic P3B model. Definition coverage is not capability.
export const missingStates=['not_measured','not_assessed','unclassified'];
export const stateLabels={
  not_measured:{en:'Not measured',zh:'未測量'},
  not_assessed:{en:'Not assessed',zh:'未評估'},
  unclassified:{en:'Unclassified',zh:'未分類'}
};
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const count=n=>Number.isSafeInteger(n)&&n>=0;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function coverage(rows){
  const status_counts=Object.fromEntries(missingStates.map(s=>[s,0]));
  for(const r of rows){
    assert(missingStates.includes(r.status)&&r.value===null,'P3B accepts null definitions only');
    status_counts[r.status]++;
  }
  return {denominator:rows.length,denominator_unit:'indicator_definitions',status_counts,
    available_measurements:0,unavailable_values:rows.length,
    available_fraction:rows.length?0:null,unavailable_fraction:rows.length?1:null,
    capability_score:null};
}
function group(rows,key){
  const map=new Map();
  for(const r of rows){const id=r[key];if(!map.has(id))map.set(id,[]);map.get(id).push(r);}
  return [...map].sort(([a],[b])=>cmp(a,b)).map(([id,subset])=>({id,...coverage(subset)}));
}
export function buildIndicatorModel(index){
  assert(index?.stage==='P3A'&&index.production_ready===false&&index.counts.independent_measurements===0,'requires bounded P3A observation projection');
  const records=[];
  const sources=new Map(index.sources.map(s=>[s.id,s]));
  for(const cat of index.indicator_catalogs){
    const s=sources.get(cat.source_id);
    assert(s?.evidence_class==='unmeasured_definition'&&/^[a-f0-9]{64}$/.test(s.sha256),'invalid indicator source');
    assert(cat.count===cat.entries.length,'catalog denominator mismatch');
    for(const e of cat.entries){
      records.push({key:cat.id+'/'+e.id,id:e.id,catalog:cat.id,catalog_version:cat.version,label_zh:e.label_zh,
        label_language:'zh-Hant',dimension:e.dimension??'unspecified',role:e.role??'unspecified',
        value:e.value,status:e.status,unit:null,source_id:cat.source_id,source_sha256:s.sha256,
        source_url:s.repository_url,evidence_class:'unmeasured_definition',production_approved:false});
    }
    const c=coverage(records.filter(r=>r.catalog===cat.id));
    for(const state of missingStates)assert(c.status_counts[state]===(cat.status_counts[state]??0),'catalog status denominator mismatch');
  }
  assert(new Set(records.map(r=>r.key)).size===records.length&&records.length===index.counts.indicator_definitions,'duplicate or inconsistent indicator count');
  const groups={catalogs:group(records,'catalog'),dimensions:group(records.filter(r=>r.catalog==='DCQ-ORIIT'),'dimension'),roles:group(records.filter(r=>r.catalog==='DCQ-ORIIT'),'role')};
  // Only source-declared launch quote has a commensurate price denomination. The
  // two manufacturer values have different units and are shown separately.
  const vendor_cards=index.assertions.filter(a=>a.evidence_class==='provider_assertion').map(a=>{
    assert(Number.isSafeInteger(a.value)&&a.value>=0&&typeof a.unit==='string'&&!a.independently_measured,'invalid vendor assertion');
    return {id:a.id,value:a.value,unit:a.unit,source_id:a.source_id,source_url:a.source_url,recorded_at:a.recorded_at,
      subject:a.subject,claim:a.claim,limit:a.limit,evidence_class:a.evidence_class,independently_measured:false,chart_kind:'individual_value'};
  });
  const price_cards=index.assertions.filter(a=>a.price).map(a=>{
    assert(a.price.currency==='USD'&&a.price.unit==='per_million_tokens'&&a.price.service==='api'&&a.price.validity==='historical_launch_quote_only','price context mismatch');
    const rows=[{id:'input',value_decimal:a.price.input},{id:'output',value_decimal:a.price.output}].map(r=>{
      assert(typeof r.value_decimal==='string'&&/^\d+(?:\.\d+)?$/.test(r.value_decimal),'invalid price decimal');
      const value=Number(r.value_decimal);assert(Number.isFinite(value)&&value>=0,'invalid price value');
      return {...r,value};
    });
    const maximum=Math.max(...rows.map(r=>r.value));
    assert(maximum>0,'price chart requires positive scale');
    return {id:a.id,subject:a.subject,source_id:a.source_id,source_url:a.source_url,event_effective_on:a.event_effective_on,published_on:a.published_on,first_captured_on:a.first_captured_on,
      currency:'USD',unit:'per_million_tokens',service:'api',validity:'historical_launch_quote_only',evidence_class:a.evidence_class,
      independently_measured:false,scale:{min:0,max:maximum},rows,limit:a.limit};
  });
  return {schema_version:'1.0.0',stage:'P3B',status:'indicator_definition_explorer_preview',production_ready:false,
    source_commit:index.source_commit,source_observation_stage:index.stage,
    coverage:coverage(records),groups,records,vendor_cards,price_cards,
    limits:{missing_values_imputed:false,capability_score_computed:false,provider_ranking:false,current_price_claim:false,independent_measurements:0,indicator_units:'not_defined_in_selected_projection',role_dimension_scope:'DCQ-ORIIT only'}};
}
export function normalizeIndicatorQuery(value){return [...String(value??'')].slice(0,120).join('').normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\p{Z}\s]+/gu,' ').trim();}
export function filterIndicators(rows,filters={}){
  const query=normalizeIndicatorQuery(filters.query),terms=query.split(' ').filter(Boolean).slice(0,10);
  const matched=rows.filter(r=>{
    for(const k of ['catalog','dimension','role','status'])if(filters[k]&&r[k]!==filters[k])return false;
    const hay=normalizeIndicatorQuery(r.catalog+' '+r.id+' '+r.label_zh+' '+r.dimension+' '+r.role+' '+r.status);
    return terms.every(t=>hay.includes(t));
  });
  return {records:matched,coverage:coverage(matched)};
}
export function validateIndicatorModel(model){
  assert(model?.schema_version==='1.0.0'&&model.stage==='P3B'&&model.production_ready===false&&Array.isArray(model.records)&&model.records.length<=1000,'invalid indicator model');
  assert(model.limits.missing_values_imputed===false&&model.limits.capability_score_computed===false&&model.limits.provider_ranking===false&&model.limits.current_price_claim===false,'invalid indicator limits');
  assert(model.records.every(r=>typeof r.key==='string'&&r.key===r.catalog+'/'+r.id&&r.unit===null&&r.label_language==='zh-Hant'&&r.evidence_class==='unmeasured_definition'&&r.production_approved===false),'indicator provenance mismatch');
  assert(new Set(model.records.map(r=>r.key)).size===model.records.length,'duplicate indicator key');
  const actual=coverage(model.records);
  assert(JSON.stringify(actual)===JSON.stringify(model.coverage),'coverage denominator mismatch');
  assert(JSON.stringify(group(model.records,'catalog'))===JSON.stringify(model.groups.catalogs),'catalog group mismatch');
  assert(JSON.stringify(group(model.records.filter(r=>r.catalog==='DCQ-ORIIT'),'dimension'))===JSON.stringify(model.groups.dimensions),'dimension group mismatch');
  assert(JSON.stringify(group(model.records.filter(r=>r.catalog==='DCQ-ORIIT'),'role'))===JSON.stringify(model.groups.roles),'role group mismatch');
  for(const card of model.vendor_cards)assert(card.chart_kind==='individual_value'&&card.independently_measured===false&&Number.isSafeInteger(card.value)&&card.value>=0&&typeof card.unit==='string','invalid individual assertion');
  for(const card of model.price_cards){
    assert(card.currency==='USD'&&card.unit==='per_million_tokens'&&card.service==='api'&&card.validity==='historical_launch_quote_only'&&card.independently_measured===false,'invalid price scope');
    assert(card.rows.length===2&&card.rows[0].id==='input'&&card.rows[1].id==='output'&&card.rows.every(r=>/^\d+(?:\.\d+)?$/.test(r.value_decimal)&&Number(r.value_decimal)===r.value&&Number.isFinite(r.value)&&r.value>=0),'invalid price row');
    assert(card.scale.min===0&&card.scale.max===Math.max(...card.rows.map(r=>r.value))&&card.scale.max>0,'invalid price scale');
  }
  return model;
}
