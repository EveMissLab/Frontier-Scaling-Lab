import { readFileSync, lstatSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import { registry } from './translation-catalog.mjs';
import { validateRevision } from './translation-policy.mjs';

const assert=(ok,message)=>{if(!ok)throw Error(message);};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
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
