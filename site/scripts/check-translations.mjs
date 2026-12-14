import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { verifyCurrentTranslations } from '../src/lib/translation-source.mjs';
import { registry, translationFor } from '../src/lib/translation-catalog.mjs';
import { papers } from '../src/lib/reader-catalog.mjs';
import { assessTranslation, assertAppendOnlyRegistry } from '../src/lib/translation-policy.mjs';

const args=process.argv.slice(2),opts={};
for(let i=0;i<args.length;i+=2){
  if(!['--history-commit','--against-commit'].includes(args[i])||opts[args[i]]||!/^[a-f0-9]{40}$/.test(args[i+1]??''))throw Error('Expected explicit Git commit SHA');
  opts[args[i]]=args[i+1];
}
const git=a=>execFileSync('git',['-C',process.cwd(),...a],{encoding:'buffer',maxBuffer:4*1024*1024});
const receipts=verifyCurrentTranslations();
let history=null,comparison=null;
if(opts['--history-commit']){
  const commit=opts['--history-commit'];
  const previous=JSON.parse(git(['show',commit+':site/translations/registry.json']).toString('utf8'));
  assertAppendOnlyRegistry(previous,registry);
  history={commit,historical_revisions:previous.records.length,status:'PASS'};
}
if(opts['--against-commit']){
  const commit=opts['--against-commit'];
  if(git(['rev-parse','--verify',commit+'^{commit}']).toString('utf8').trim()!==commit)throw Error('Commit mismatch');
  comparison=papers.map(p=>{
    const r=translationFor(p).record;
    const line=git(['ls-tree','--full-tree','-z',commit,'--',p.path]).toString('utf8');
    const match=/^100(?:644|755) blob ([a-f0-9]{40})\t/.exec(line);
    if(!match)return {id:p.id,state:'unavailable',reason:'original pinned path absent or not a regular blob'};
    const bytes=git(['cat-file','blob',match[1]]);
    const current={...p,source_commit:commit,source_sha256:createHash('sha256').update(bytes).digest('hex')};
    return {id:p.id,...assessTranslation(r,current,registry.policy),compared_source_sha256:current.source_sha256};
  });
}
const blocked=comparison?.some(x=>!x.preview_eligible)??false;
console.log(JSON.stringify({status:blocked?'BLOCKED':'PASS',scope:'translation_structure_and_source_binding_only',records:receipts,
  history,comparison,reviewed:receipts.filter(r=>r.state==='reviewed').length,production_approved:0}));
if(blocked)process.exitCode=1;
