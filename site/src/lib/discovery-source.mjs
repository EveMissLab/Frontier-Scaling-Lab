// Build/server only. The public projection must not consume the internal candidate catalog.
import summary from '../data/research-inventory-summary.json' with {type:'json'};
import { papers } from './reader-catalog.mjs';
import { readPaper } from './reader-source.mjs';
import { translationFor, translationIndex } from './translation-catalog.mjs';
import { readTranslation } from './translation-source.mjs';
import { validateDiscoveryIndex } from './discovery-search.mjs';

const pair=(en,zh)=>({en,zh});
const slug=s=>s.toLowerCase().replace(/[^a-z0-9-]+/g,'-');
const archiveHref=id=>pair('/archive/#'+id,'/zh/archive/#'+id);
const titleFor=(p,t)=>pair(t?.record.title??p.navigation_title_en,p.original_title);
const labels={
  'ASTT':pair('ASTT — AI substitution transition','ASTT — AI 替代過渡期研究'),
  'DAS-ARL':pair('DAS-ARL — Deep attention spectrum','DAS-ARL — 深度注意力光譜'),
  'DCQ-ORIIT':pair('DCQ-ORIIT — Recursive intelligence improvement','DCQ-ORIIT — 遞迴智能改進'),
  'DRC':pair('DRC — Representation research','DRC — 表徵研究'),
  'FSL':pair('FSL — Frontier Scaling Lab','FSL — 前沿智能尺度研究'),
  'RAI-GSE':pair('RAI-GSE — Global-spectrum intelligence evolution','RAI-GSE — 全域光譜智能演化研究'),
  'SDIEB':pair('SDIEB — Intelligence expansion and demand','SDIEB — 智能擴張與需求研究')
};
function requireValue(ok,message){if(!ok)throw Error(message);}
function record(data){return {...data,production_approved:false};}
export function buildDiscovery(){
  const records=[],timeline=[],relations=[],originals=new Map();
  const series=summary.series.map(s=>{
    const id='series-'+slug(s.series),title=labels[s.series];
    requireValue(title,'unrecognized series');
    const description=pair(
      s.research_candidates+' research candidates; '+s.support_documents+' supporting documents. Aggregate inventory only.',
      s.research_candidates+' 份研究候選、'+s.support_documents+' 份輔助文件。僅為彙總索引。');
    records.push(record({id,kind:'series',series:s.series,language:'und',status:'candidate',title,summary:description,href:archiveHref(id),search_text:title.en+' '+title.zh}));
    return {...s,id,title,description};
  });
  const translations=translationIndex(papers);
  for(const p of papers){
    const original=readPaper(p.id),t=translationFor(p);
    originals.set(p.id,original);
    const title=titleFor(p,t),canonicalId=p.id+'-original';
    records.push(record({id:canonicalId,kind:'manuscript',paper_id:p.id,series:p.series,language:'zh-Hant',status:'original',
      title:pair(p.navigation_title_en,p.original_title),summary:pair(p.status_en,p.source_status),
      href:pair('/zh/papers/'+p.id+'/','/zh/papers/'+p.id+'/'),search_text:original.text,source_sha256:p.source_sha256,version:p.version}));
    timeline.push({id:canonicalId,paper_id:p.id,kind:'original',series:p.series,date:p.date,version:p.version,status:'original',active:true,
      title:pair(p.navigation_title_en,p.original_title),source_sha256:p.source_sha256,artifact_sha256:p.source_sha256,href:pair('/zh/papers/'+p.id+'/','/zh/papers/'+p.id+'/'),download:p.download_url});
    if(t?.preview_eligible){
      const draft=readTranslation(p.id,t.record.revision);
      records.push(record({id:p.id+'-english',kind:'manuscript',paper_id:p.id,series:p.series,language:'en',status:t.state,title,
        summary:pair('English translation '+t.state+'; '+p.status_en,'英文譯文 '+t.state+'；'+p.source_status),
        href:pair('/papers/'+p.id+'/','/papers/'+p.id+'/'),search_text:draft.text,source_sha256:p.source_sha256,translation_sha256:t.record.translation.sha256,version:t.record.id}));
    }
    for(const h of translations.history.filter(h=>h.paper_id===p.id)){
      const current=t?.record.id===h.id,status=current?t.state:'historical',active=Boolean(current&&t.preview_eligible);
      const description=pair('English translation revision '+h.revision+'; '+status+'. Metadata only.','英文譯文第 '+h.revision+' 版；'+status+'。僅為歷史資料。');
      const title=pair(p.navigation_title_en+' · r'+h.revision,p.original_title+' · 英文 r'+h.revision);
      records.push(record({id:h.id,kind:'revision',paper_id:p.id,series:p.series,language:'en',status,title,summary:description,href:archiveHref(h.id),search_text:h.id+' '+h.method+' '+h.created_on,version:'r'+h.revision}));
      timeline.push({id:h.id,paper_id:p.id,kind:'translation_revision',series:p.series,date:h.created_on,version:'r'+h.revision,status,active,
        title,source_sha256:h.source_sha256,artifact_sha256:h.translation_sha256,previous_revision:h.previous_revision,
        href:active?pair('/papers/'+p.id+'/','/papers/'+p.id+'/'):null,download:active?t.record.download_url:null});
    }
  }
  // Only the explicitly stated prerequisite range is represented, not inferred scientific dependency.
  const later=originals.get('rai-gse-06'),earlier=originals.get('rai-gse-00');
  if(later&&earlier){
    const header=later.text.split(/\r?\n/).slice(0,12).find(line=>line.includes('前置：P00–P05'));
    requireValue(header,'declared prerequisite evidence changed');
    relations.push({id:'rai-gse-06-prerequisite-range-rai-gse-00',from:'rai-gse-06',to:'rai-gse-00',type:'declared_prerequisite_range_member',
      evidence_source_sha256:later.paper.source_sha256,evidence_excerpt:header,claim:'source_declared_not_independently_verified',
      description:pair('RAI-GSE-06 names P00–P05 as prerequisites; P00 is one member of that range. This is not a verified proof dependency.',
        'RAI-GSE-06 自述前置為 P00–P05；P00 是該範圍中的一篇，並非已驗證的證明依賴。')});
  }
  timeline.sort((a,b)=>a.date>b.date?-1:a.date<b.date?1:a.id<b.id?-1:a.id>b.id?1:0);
  const index={schema_version:'1.0.0',stage:'P2D',status:'bounded_discovery_preview',production_ready:false,
    scope:{candidate_records_individually_exposed:0,full_text_scope:'two selected originals and their eligible English drafts',historical_translation_bodies_exposed:0,external_imports:0},
    counts:{records:records.length,manuscript_views:records.filter(x=>x.kind==='manuscript').length,series:series.length,translation_revision_metadata:records.filter(x=>x.kind==='revision').length},
    records};
  validateDiscoveryIndex(index);
  const archive={schema_version:'1.0.0',stage:'P2D',status:'bounded_archive_preview',production_ready:false,
    source_commit:summary.source_commit,candidate_totals:summary.counts,series,timeline,relations,
    counts:{series:series.length,canonical_snapshots:timeline.filter(x=>x.kind==='original').length,translation_revisions:timeline.filter(x=>x.kind==='translation_revision').length,declared_relations:relations.length},
    limits:{historical_translation_downloads:false,unselected_candidate_metadata:false,scientific_review:false,external_imports:0}};
  return {index,archive};
}
