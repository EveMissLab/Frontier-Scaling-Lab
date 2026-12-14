import registry from '../../translations/registry.json' with {type:'json'};
import { assessTranslation, latestRevision, validateRegistry } from './translation-policy.mjs';
validateRegistry(registry);
export { registry };
export function translationFor(paper){
  const record=latestRevision(registry,paper.id);
  if(!record)return null;
  return {record,...assessTranslation(record,paper,registry.policy)};
}
export function translationIndex(papers){
  const entries=papers.map(p=>{
    const x=translationFor(p);
    if(!x)return {paper_id:p.id,state:'not_translated',source_current:null,preview_eligible:false,translation_review:false};
    const r=x.record;
    return {
      paper_id:p.id,id:r.id,locale:r.locale,revision:r.revision,title:r.title,state:x.state,lifecycle:x.lifecycle,source_current:x.source_current,
      preview_eligible:x.preview_eligible,production_approved:false,scientific_review:false,translation_review:x.state==='reviewed',
      source:{...r.source},translation:{...r.translation},previous_revision:r.previous_revision,
      events:r.events.map(e=>({id:e.id,type:e.type,date:e.date,source_sha256:e.source_sha256,translation_sha256:e.translation_sha256,actor:e.actor,scope:e.scope??null})),
      download:x.preview_eligible?r.download_url:null,
      interfaces:{en:'/papers/'+p.id+'/',zh:'/zh/papers/'+p.id+'/'},
      current_source:{commit:p.source_commit,version:p.version,sha256:p.source_sha256},
    };
  });
  return {schema_version:'1.0.0',stage:'P2C',status:'translation_engineering_preview_only',production_ready:false,scientific_review:false,
    review_policy:'explicit_independent_reviewer_required; repository declarations are not signatures',
    counts:{records:entries.length,draft:entries.filter(e=>e.state==='draft').length,reviewed:entries.filter(e=>e.state==='reviewed').length,
      stale:entries.filter(e=>e.state==='stale').length,eligible_previews:entries.filter(e=>e.preview_eligible).length},
    records:entries,history:registry.records.map(r=>({id:r.id,paper_id:r.paper_id,locale:r.locale,revision:r.revision,previous_revision:r.previous_revision,source_sha256:r.source.sha256,translation_sha256:r.translation.sha256,bytes:r.translation.bytes,created_on:r.translation.created_on,method:r.translation.method,active:entries.some(e=>e.id===r.id)}))};
}
