import { papers } from '../../lib/reader-catalog.mjs';
import { translationIndex } from '../../lib/translation-catalog.mjs';
export const prerender=true;
export function GET(){return new Response(JSON.stringify(translationIndex(papers),null,2)+'\n',{headers:{'Content-Type':'application/json; charset=utf-8'}});}
