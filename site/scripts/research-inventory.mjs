import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { buildInventory, projectSummary, validatePlan } from '../src/lib/research-inventory.mjs';

const repo=fileURLToPath(new URL('../../',import.meta.url));
const planPath=new URL('../inventory/source-plan.json',import.meta.url);
const plan=JSON.parse(readFileSync(planPath,'utf8'));
const [mode]=process.argv.slice(2);
if(!['--write','--check'].includes(mode)||process.argv.length!==3)throw Error('Usage: node scripts/research-inventory.mjs --write|--check');
const git=(args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:32*1024*1024,encoding:'buffer'});
validatePlan(plan);
const actualCommit=git(['rev-parse','--verify',plan.source_commit+'^{commit}']).toString('utf8').trim();
if(actualCommit!==plan.source_commit)throw Error('commit identity mismatch');
const actualTree=git(['rev-parse',plan.source_commit+'^{tree}']).toString('utf8').trim();
if(actualTree!==plan.source_tree)throw Error('tree identity mismatch');
const entries=new Map();
for(const row of git(['ls-tree','-r','-z',plan.source_commit,'--','docs','LICENSE','NOTICE']).toString('utf8').split('\0').filter(Boolean)){
  const match=row.match(/^(\d+) (blob|tree|commit) ([0-9a-f]{40})\t(.+)$/);
  if(!match)throw Error('unrecognized Git tree entry');
  entries.set(match[4],{mode:match[1],type:match[2],sha:match[3]});
}
const snapshotPaths=[...entries.keys()].filter(p=>p.startsWith('docs/')&&p.endsWith('.md'));
const readBlob=entry=>{
  const treeEntry=entries.get(entry.path);
  if(!treeEntry||treeEntry.type!=='blob'||!['100644','100755'].includes(treeEntry.mode)||treeEntry.sha!==entry.git_blob_sha)throw Error('not a regular pinned source blob: '+entry.path);
  return git(['cat-file','blob',entry.git_blob_sha]);
};
const catalog=buildInventory(plan,readBlob,snapshotPaths);
const summary=projectSummary(catalog);
const destinations=[
  [new URL('../inventory/catalog.json',import.meta.url),catalog],
  [new URL('../src/data/research-inventory-summary.json',import.meta.url),summary],
];
const receipts=[];
for(const [url,data] of destinations){
  const bytes=Buffer.from(JSON.stringify(data,null,2)+'\n','utf8');
  if(mode==='--write'){mkdirSync(new URL('.',url),{recursive:true});writeFileSync(url,bytes);}
  else {
    const actual=readFileSync(url);
    if(!actual.equals(bytes)){
      // Normalized equality is diagnostic only; never use it as acceptance.
      const crlfOnly=Buffer.from(actual.toString('utf8').replace(/\r\n/g,'\n'),'utf8').equals(bytes);
      throw Error('inventory snapshot differs: '+url.pathname+'; expected_sha256='+createHash('sha256').update(bytes).digest('hex')+'; actual_sha256='+createHash('sha256').update(actual).digest('hex')+'; actual_bytes='+actual.length+'; CRLF_only='+crlfOnly);
    }
  }
  receipts.push({file:url.pathname.split('/').at(-1),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
console.log(JSON.stringify({status:'PASS',mode,source_commit:plan.source_commit,counts:summary.counts,series:summary.series,receipts,metadata:{titles:catalog.records.filter(r=>r.metadata.original_title).length,source_english_titles:catalog.records.filter(r=>r.metadata.source_provided_english_title).length,declared_languages:catalog.records.filter(r=>r.metadata.source_language).length,declared_versions:catalog.records.filter(r=>r.metadata.declared_version).length,declared_dates:catalog.records.filter(r=>r.metadata.declared_date).length},source_bytes_verified:catalog.records.length,license_blobs_verified:catalog.license_reference.length}));
