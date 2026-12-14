// Build-time read-only adapters. No Python execution, external fetch, or inferred data.
import plan from '../../observatory/source-plan.json' with {type:'json'};
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { verifyBytes } from './research-inventory.mjs';
import { validateSourcePlan,validateIndicator,validateObservationProjection,dateOnly,httpsUrl,count } from './observation-policy.mjs';
export { plan };
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const sha=b=>createHash('sha256').update(b).digest('hex');
const url=path=>'https://github.com/'+plan.source_repo+'/blob/'+plan.source_commit+'/'+path;
const order=(a,b)=>a<b?-1:a>b?1:0;
function asJSON(text,path){
  if(path.endsWith('.jsonl'))return text.split(/\r?\n/).filter(l=>l.trim()).map(l=>JSON.parse(l));
  return JSON.parse(text);
}
function inventory(siteDir){
  const git=args=>execFileSync('git',['-C',siteDir,...args],{encoding:'buffer',maxBuffer:32*1024*1024});
  assert(git(['rev-parse','--verify',plan.source_commit+'^{commit}']).toString().trim()===plan.source_commit,'commit mismatch');
  assert(git(['rev-parse',plan.source_commit+'^{tree}']).toString().trim()===plan.source_tree,'tree mismatch');
  const entries=new Map();
  for(const s of git(['ls-tree','--full-tree','-r','-z',plan.source_commit,'--','data','validation']).toString('utf8').split('\0').filter(Boolean)){
    const m=/^(\d+) (blob|tree|commit) ([a-f0-9]{40})\t(.+)$/.exec(s);assert(m,'invalid tree entry');
    entries.set(m[4],{mode:m[1],type:m[2],sha:m[3]});
  }
  validateSourcePlan(plan,[...entries.keys()].filter(p=>/\.jsonl?$/.test(p)));
  const selected=new Map(),records=[];
  for(const e of plan.entries){
    const t=entries.get(e.path);
    assert(t?.type==='blob'&&['100644','100755'].includes(t.mode)&&t.sha===e.git_blob_sha,'pinned regular blob mismatch '+e.path);
    const b=git(['cat-file','blob',e.git_blob_sha]),{decoded,...proof}=verifyBytes(e,b);
    const parsed=asJSON(decoded,e.path);
    const r={path:e.path,git_blob_sha:e.git_blob_sha,bytes:e.bytes,sha256:proof.source_sha256,utf8:proof.utf8,candidate_class:e.candidate_class,selected_for_preview:Boolean(e.preview)};
    records.push(r);
    if(e.preview)selected.set(e.preview.id,{meta:{id:e.preview.id,evidence_class:e.preview.evidence_class,path:e.path,git_blob_sha:e.git_blob_sha,bytes:e.bytes,sha256:r.sha256,repository_url:url(e.path),external_rechecked:false},data:parsed});
  }
  for(const m of plan.expected_missing)assert(!entries.has(m.path)&&entries.has(m.summary_path),'receipt availability differs from pinned tree');
  return {records,selected};
}
export function buildObservatory(siteDir=process.cwd()){
  const {records,selected}=inventory(siteDir);
  const get=(id,schemaKey,schema)=>{const row=selected.get(id);assert(row,'missing source adapter '+id);if(schemaKey)assert(row.data[schemaKey]===schema,'source schema mismatch '+id);return row.data;};
  const vendor=get('vendor-ledger');
  const vendorFields={'hardware.peak_flops_per_gpu':'BF16_dense_peak_FLOP_per_second_per_GPU','site.gpu_count':'GPUs_in_vendor_reference_design'};
  assert(Array.isArray(vendor)&&vendor.length===2,'vendor ledger shape');
  const assertions=vendor.map(r=>{
    assert(r.source_kind==='manufacturer'&&r.state==='asserted'&&Object.hasOwn(vendorFields,r.field)&&Number.isSafeInteger(r.value),'unexpected vendor evidence');
    assert(typeof r.recorded_at==='string'&&Number.isFinite(Date.parse(r.recorded_at)),'invalid recording time');
    return {id:r.id,source_id:'vendor-ledger',evidence_class:'provider_assertion',independently_measured:false,subject:r.scenario_id,field:r.field,value:r.value,unit:vendorFields[r.field],state:r.state,recorded_at:r.recorded_at,source_url:httpsUrl(r.source_url),claim:r.note,limit:'Vendor reference; not observed sustained performance or commissioned capacity.'};
  });
  const vint=get('historical-vintage','schema','fsl/vintage-catalog/0.8.3');
  assert(vint.calendar_timezone==='Asia/Taipei'&&vint.catalog_checked_on==='2026-11-07'&&Array.isArray(vint.assertions)&&vint.assertions.length===5,'vintage catalog mismatch');
  for(const r of vint.assertions){
    assert(r.source_grade==='provider_primary'&&r.evidence_status==='public_page_read_now','unexpected source grade');
    const item={id:r.assertion_id,source_id:'historical-vintage',evidence_class:'recorded_public_assertion',independently_measured:false,subject:r.subject_id,kind:r.kind,
      event_effective_on:dateOnly(r.event_effective_on),published_on:dateOnly(r.published_on),first_captured_on:dateOnly(r.first_captured_on),effective_until:r.effective_until===null?null:dateOnly(r.effective_until),
      source_grade:r.source_grade,source_evidence_status:r.evidence_status,source_url:httpsUrl(r.source_url),claim:r.claim_summary,limit:'FSL retrospective record only; source not re-fetched by ASIRight, not current availability or capability.'};
    if(r.price){assert(r.kind==='price_quote'&&r.price.service==='api','price context');item.price={currency:'USD',unit:'per_million_tokens',service:'api',input:r.price.input_usd_per_million,output:r.price.output_usd_per_million,validity:'historical_launch_quote_only'};}
    assertions.push(item);
  }
  const dcq=get('dcq-oriit','schema_version','0.2'),rrao=get('rrao','version','0.25.0');
  assert(dcq.catalog_id==='DCQ-ORIIT'&&dcq.entries.length===80&&rrao.catalog_id==='RRAO'&&rrao.axes.length===12,'indicator catalog mismatch');
  const catalogs=[{id:'DCQ-ORIIT',version:dcq.schema_version,source_id:'dcq-oriit',source_status:dcq.status,entries:dcq.entries.map(r=>validateIndicator({id:r.id,label_zh:r.label_zh,dimension:r.dimension,role:r.role,value:r.value,status:r.status}))},
    {id:'RRAO',version:rrao.version,source_id:'rrao',source_status:rrao.status,entries:rrao.axes.map(r=>validateIndicator({id:r.id,label_zh:r.label_zh,value:r.value,status:r.status}))}];
  for(const c of catalogs){
    c.count=c.entries.length;
    c.status_counts=Object.fromEntries([...new Set(c.entries.map(r=>r.status))].sort(order).map(s=>[s,c.entries.filter(r=>r.status===s).length]));
  }
  for(const [role,n] of Object.entries(dcq.role_counts))assert(dcq.entries.filter(r=>r.role===role).length===n,'role count mismatch');
  for(const [dimension,n] of Object.entries(dcq.dimensions))assert(dcq.entries.filter(r=>r.dimension===dimension).length===n,'dimension count mismatch');
  const sc=get('reference-scenarios','schema','fsl/scenario/0.1'),ad=get('adaptive-scenarios','schema_version','fsl-adaptive/0.2');
  assert(sc.scenarios.length===2&&ad.data_classification==='synthetic'&&ad.hypotheses.length===3,'scenario source mismatch');
  const scenarios=sc.scenarios.map(r=>{
    assert(['reference_simulation','counterfactual'].includes(r.kind)&&Number.isSafeInteger(r.target_year),'invalid scenario kind');
    return {id:r.id,source_id:'reference-scenarios',evidence_class:'conditional_scenario',kind:r.kind,target_year:r.target_year,as_of:dateOnly(sc.as_of),description:r.description,measured_value:null,estimated_value:null};
  });
  for(const r of ad.hypotheses)scenarios.push({id:r.id,source_id:'adaptive-scenarios',evidence_class:'synthetic_configuration',kind:'hypothesis_configuration',target_year:null,as_of:dateOnly(ad.baseline.as_of),description:r.description,measured_value:null,estimated_value:null});
  const synthetic=get('dcq-synthetic','validation_kind','synthetic'),p02=get('rai-gse-p02-summary','evidence_level','synthetic_fixture_only'),p30=get('rai-gse-p30-summary','evidence_level','finite_mathematical_fixture_only');
  assert(synthetic.scientific_certification==='not_performed'&&count(synthetic.passed)&&synthetic.tests.length===synthetic.passed&&new Set(synthetic.tests).size===synthetic.passed,'synthetic receipt mismatch');
  assert(p02.version==='0.3.0'&&p30.version==='3.1.0','summary version mismatch');
  const declaredHash=s=>{assert(typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),'invalid declared full-report hash');return s;};
  const receipts=[{id:'dcq-synthetic',source_id:'dcq-synthetic',evidence_class:'synthetic_validation',record_kind:'synthetic_acceptance_record',source_reported_passed:synthetic.passed,
    source_limitations:synthetic.limitations,scientific_certification:false,reexecuted_by_site:false},
    {id:'rai-gse-p02-summary',source_id:'rai-gse-p02-summary',evidence_class:'synthetic_summary',record_kind:'summary_only',version:p02.version,declared_full_report_sha256:declaredHash(p02.full_report_sha256),full_report_available:false,source_case_count:p02.cases.length,source_test_counts:p02.test_counts,scientific_certification:false,reexecuted_by_site:false},
    {id:'rai-gse-p30-summary',source_id:'rai-gse-p30-summary',evidence_class:'finite_fixture_summary',record_kind:'summary_only',version:p30.version,declared_full_report_sha256:declaredHash(p30.full_report_sha256),full_report_available:false,source_counts:p30.counts,source_test_counts:p30.tests,scientific_certification:false,reexecuted_by_site:false}];
  const missing=plan.expected_missing.map(m=>({path:m.path,summary_path:m.summary_path,summary_url:url(m.summary_path),full_available:false,summary_available:true,certification:'not_established'}));
  const countsByClass={};for(const r of records)countsByClass[r.candidate_class]=(countsByClass[r.candidate_class]??0)+1;
  const totalIndicators=catalogs.reduce((n,c)=>n+c.count,0);
  const index=validateObservationProjection({schema_version:'1.0.0',stage:'P3A',status:'bounded_read_only_observation_preview',production_ready:false,independent_verification_performed:false,source_repository:'https://github.com/'+plan.source_repo,source_commit:plan.source_commit,source_tree:plan.source_tree,
    counts:{source_files:records.length,data_files:records.filter(r=>r.path.startsWith('data/')).length,validation_files:records.filter(r=>r.path.startsWith('validation/')).length,source_bytes:records.reduce((n,r)=>n+r.bytes,0),selected_sources:selected.size,
      unselected_sources:records.length-selected.size,indicator_definitions:totalIndicators,unmeasured_indicators:totalIndicators,recorded_assertions:assertions.length,scenario_configurations:scenarios.length,validation_receipts:receipts.length,missing_full_receipts:missing.length,independent_measurements:0},
    candidate_file_classes:countsByClass,sources:[...selected.values()].map(x=>x.meta),indicator_catalogs:catalogs,assertions,scenarios,validation_receipts:receipts,missing_receipts:missing,
    limits:{scope:'nine selected FSL sources only; other files inventoried but not scientifically reviewed or projected individually',external_sources_rechecked:false,current_price_claims:false,computed_scenario_estimates:false,missing_value_imputation:false,provider_ranking:false,global_intelligence_score:false,source_receipts_reexecuted:false}});
  return {index,inventory:{schema_version:'1.0.0',source_commit:plan.source_commit,source_tree:plan.source_tree,records,missing_receipts:missing,inventory_scope:'byte_identity_and_parse_only'}};
}
