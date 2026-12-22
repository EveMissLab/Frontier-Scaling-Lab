import assert from 'node:assert/strict';
import inventory from '../../inventory/catalog.json' with {type:'json'};
import {registry} from './translation-catalog.mjs';
import {readNewsRegistry} from './news-source.mjs';
import {buildReports} from './report-source.mjs';

// Defense in depth. Exact reconstruction is required even if no known marker matches.
export function checkExclusions(files,model){
  const selected=new Set(model.publications.map(p=>p.id));
  const markers=new Set();
  const add=(...values)=>{
    for(const s of values)if(typeof s==='string' && s.length>=5)markers.add(s.toLowerCase());
  };
  for(const r of inventory.records)if(!selected.has(r.id)){
    add(r.id,r.source.source_sha256,r.source.path,r.source.git_blob_sha,r.metadata.original_title?.value);
  }
  for(const r of registry.records)if(!selected.has(r.id)){
    add(r.id,r.title,r.path,r.download_url,r.translation.sha256);
  }
  const news=readNewsRegistry();
  for(const s of news.sources)add(s.id,s.url);
  for(const e of news.events)if(!selected.has(e.id)){
    add(e.id,e.subject);
    for(const rev of e.revisions)add(rev.title.en,rev.title.zh,rev.summary.en,rev.summary.zh);
  }
  for(const r of buildReports())if(!selected.has(r.id))add(r.id,r.report_sha256,r.title.en,r.title.zh);
  for(const bytes of files.values()){
    const text=bytes.toString('utf8').toLowerCase();
    for(const marker of markers)assert.ok(!text.includes(marker),'restricted material detected in candidate');
  }
  return markers.size;
}
