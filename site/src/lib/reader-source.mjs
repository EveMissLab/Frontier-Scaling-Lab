// Build-only source retrieval from fixed Git blobs, never web input paths.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { paperFor, papers } from './reader-catalog.mjs';
import { verifyBytes } from './research-inventory.mjs';
const repo='EveMissLab/Frontier-Scaling-Lab',commit='3e7a2009883a9ba3f8c202a30eaf50537c71551b';
const requireValue=(ok,message)=>{if(!ok)throw Error(message);};
export function validateReaderSelection(inventory,selection=papers){
  requireValue(inventory.source_repo===repo&&inventory.source_commit===commit,'inventory source mismatch');
  requireValue(Array.isArray(selection)&&selection.length>0&&selection.length<=10,'invalid preview selection size');
  const ids=new Set(),paths=new Set();
  for(const p of selection){
    requireValue(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id)&&!ids.has(p.id)&&!paths.has(p.path),'duplicate or invalid preview identity');
    requireValue(p.source_repo===repo&&p.source_commit===commit&&/^[0-9a-f]{40}$/.test(p.git_blob_sha)&&/^[0-9a-f]{64}$/.test(p.source_sha256),'invalid source pin');
    requireValue(p.review_scope==='reader_engineering_preview_only'&&p.production_approved===false&&p.translation_status==='not_translated'&&p.content_language==='zh-Hant','preview boundary violated');
    const record=inventory.records.find(r=>r.id===p.id);
    requireValue(record?.kind==='research_candidate'&&record.approved_for_site===false&&record.publication_status==='draft','not a candidate record');
    const s=record.source;
    for(const [a,b] of [[s.repo,p.source_repo],[s.commit,p.source_commit],[s.path,p.path],[s.git_blob_sha,p.git_blob_sha],[s.source_sha256,p.source_sha256],[s.bytes,p.bytes],[s.url,p.source_url],[record.metadata.original_title?.value,p.original_title]])requireValue(a===b,'preview record differs from canonical inventory: '+p.id);
    requireValue(p.download_url==='/papers/'+p.id+'/source.md','invalid download path');
    ids.add(p.id);paths.add(p.path);
  }
  return true;
}
export function readPaper(id,siteDir=process.cwd()){
  const p=paperFor(id);
  validateReaderSelection(JSON.parse(readFileSync(resolve(siteDir,'inventory/catalog.json'),'utf8')));
  const git=args=>execFileSync('git',['-C',siteDir,...args],{encoding:'buffer',maxBuffer:2*1024*1024});
  const listed=git(['ls-tree','--full-tree','-z',p.source_commit,'--',p.path]).toString('utf8');
  requireValue(listed==='100644 blob '+p.git_blob_sha+'\t'+p.path+'\0','pinned source tree entry mismatch: '+id);
  const bytes=git(['cat-file','blob',p.git_blob_sha]),proof=verifyBytes(p,bytes);
  requireValue(proof.source_sha256===p.source_sha256,'source SHA-256 mismatch: '+id);
  return {paper:p,bytes,text:proof.decoded};
}
