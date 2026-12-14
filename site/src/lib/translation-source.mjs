import { readFileSync, lstatSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import MarkdownIt from 'markdown-it';
import { paperFor, papers } from './reader-catalog.mjs';
import { readPaper } from './reader-source.mjs';
import { registry, translationFor } from './translation-catalog.mjs';
import { assessTranslation, validateRevision } from './translation-policy.mjs';
import { renderPaper } from './paper-renderer.mjs';

const assert=(ok,message)=>{if(!ok)throw Error(message);};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function inside(root,path){
  const r=relative(root,path);
  return r!==''&&!isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+(process.platform==='win32'?'\\':'/'));
}
export function verifyTranslationBytes(record,bytes){
  assert(Buffer.isBuffer(bytes)&&bytes.length===record.translation.bytes&&sha(bytes)===record.translation.sha256,'translation byte identity mismatch: '+record.id);
  const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
  assert(!text.startsWith('\uFEFF')&&!text.includes('\r')&&Buffer.from(text,'utf8').equals(bytes),'translation requires canonical UTF-8 LF bytes');
  assert(text.startsWith('# '+record.title+'\n'),'translation title mismatch');
  return text;
}
export function readTranslationRevision(record,siteDir=process.cwd()){
  validateRevision(record,registry.policy);
  const root=realpathSync(siteDir),folder=realpathSync(resolve(root,'translations')),path=resolve(root,record.path);
  assert(inside(root,folder)&&inside(folder,path)&&lstatSync(path).isFile()&&inside(folder,realpathSync(path)),'invalid translation file path');
  const bytes=readFileSync(path);
  return {record,bytes,text:verifyTranslationBytes(record,bytes)};
}
export function readTranslation(id,revision,siteDir=process.cwd()){
  const p=paperFor(id),x=translationFor(p);
  assert(x?.preview_eligible===true&&x.record.revision===revision,'translation unavailable, stale or unselected: '+id);
  const original=readPaper(id,siteDir);
  assert(assessTranslation(x.record,original.paper,registry.policy).source_current,'source binding changed');
  const draft=readTranslationRevision(x.record,siteDir);
  const fidelity=compareTranslation(original.text,draft.text,p.original_title,x.record.title);
  return {...draft,paper:p,state:x.state,original,fidelity};
}
function structure(text){
  const md=new MarkdownIt({html:false,linkify:false}),tokens=md.parse(text,{});
  const code=[],tables=[],headings=[];let table=null,row=null,cell=null;
  function scan(t){
    if(t.type==='code_inline'||t.type==='code_block'||t.type==='fence')code.push({type:t.type,info:t.info??'',content:t.content});
    for(const c of t.children??[])scan(c);
  }
  for(const t of tokens){
    if(t.type==='heading_open')headings.push(t.tag);
    if(t.type==='table_open'){table=[];tables.push(table);}
    if(t.type==='tr_open'){row=[];table.push(row);}
    if(t.type==='th_open'||t.type==='td_open'){cell={type:t.type,numbers:[]};row.push(cell);}
    if(t.type==='inline'&&cell)cell.numbers.push(...(t.content.match(/\d+(?:[./]\d+)*/g)??[]));
    if(t.type==='td_close'||t.type==='th_close')cell=null;
    if(t.type==='tr_close')row=null;
    if(t.type==='table_close')table=null;
    scan(t);
  }
  const references=[...text.matchAll(/https?:\/\/[^\s<>()]+/g)].map(x=>x[0]);
  return {code,tables,headings,references};
}
export function compareTranslation(original,draft,sourceTitle,draftTitle){
  const a=renderPaper(original,sourceTitle),b=renderPaper(draft,draftTitle);
  const sa=structure(original),sb=structure(draft);
  assert(same(a.math,b.math),'translation formula identity/order mismatch');
  assert(same(sa.code,sb.code),'translation code block/inline code mismatch');
  assert(same(sa.headings,sb.headings),'translation heading structure mismatch');
  assert(same(sa.tables,sb.tables),'translation table shape/numeric tokens mismatch');
  assert(same(sa.references,sb.references),'translation reference URL mismatch');
  return {formulas:a.math.length,inline_math:a.inlineCount,display_math:a.displayCount,sections:a.headings.length,
    code_units:sa.code.length,table_rows:sa.tables.reduce((n,t)=>n+t.length,0),references:sa.references.length,
    structural_match:true,semantic_review:false};
}
export function verifyCurrentTranslations(siteDir=process.cwd()){
  const receipts=[];
  for(const r of registry.records)readTranslationRevision(r,siteDir);
  assert(registry.records.every(r=>papers.some(p=>p.id===r.paper_id)),'translation for unselected paper');
  for(const p of papers){
    const x=translationFor(p);
    assert(x?.preview_eligible,'current translation preview unavailable: '+p.id);
    const result=readTranslation(p.id,x.record.revision,siteDir);
    receipts.push({id:x.record.id,state:x.state,source_sha256:p.source_sha256,translation_sha256:x.record.translation.sha256,
      bytes:result.bytes.length,...result.fidelity});
  }
  return receipts;
}
