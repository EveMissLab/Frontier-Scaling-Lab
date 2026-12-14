import { papers } from '../../../../../lib/reader-catalog.mjs';
import { translationFor } from '../../../../../lib/translation-catalog.mjs';
import { readTranslation } from '../../../../../lib/translation-source.mjs';
export const prerender=true;
export function getStaticPaths(){
  return papers.flatMap(p=>{const x=translationFor(p);return x?.preview_eligible?[{params:{id:p.id,revision:'r'+x.record.revision}}]:[];});
}
export function GET({params}){
  const match=/^r([1-9][0-9]*)$/.exec(params.revision);
  if(!match)throw Error('Invalid translation revision');
  const {record,bytes}=readTranslation(params.id,Number(match[1]));
  return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'text/plain; charset=utf-8','Content-Disposition':'attachment; filename="'+record.id+'.md"','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});
}
