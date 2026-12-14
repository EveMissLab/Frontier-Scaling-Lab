// Explicit two-source selection; raw pinned Git bytes, no external retrieval.
import plan from '../../observatory/source-plan.json' with {type:'json'};
import { execFileSync } from 'node:child_process';
import { verifyBytes } from './research-inventory.mjs';
import { buildHistoryModel } from './history-model.mjs';
export const historyPaths=Object.freeze(['data/official_ai_history_2024_2026_v0.9.json','data/verified_release_and_price_vintage_2026-11-07.json']);
export function buildHistory(siteDir=process.cwd()){
  const git=args=>execFileSync('git',['-C',siteDir,...args],{encoding:'buffer',maxBuffer:2*1024*1024});
  if(git(['rev-parse',plan.source_commit+'^{tree}']).toString().trim()!==plan.source_tree)throw Error('history source tree mismatch');
  const selected=historyPaths.map(path=>{
    const e=plan.entries.find(r=>r.path===path);
    if(!e)throw Error('history source not inventoried');
    const listed=git(['ls-tree','--full-tree','-z',plan.source_commit,'--',path]).toString('utf8');
    if(listed!=='100644 blob '+e.git_blob_sha+'\t'+path+'\0')throw Error('history source blob mismatch');
    const bytes=git(['cat-file','blob',e.git_blob_sha]),proof=verifyBytes(e,bytes);
    return {data:JSON.parse(proof.decoded),meta:{path,git_blob_sha:e.git_blob_sha,sha256:proof.source_sha256,bytes:bytes.length,source_commit:plan.source_commit,
      repository_url:'https://github.com/'+plan.source_repo+'/blob/'+plan.source_commit+'/'+path,external_rechecked:false}};
  });
  return buildHistoryModel(selected[0].data,selected[1].data,selected.map(s=>s.meta),plan.source_commit);
}
