import {buildNewsIndex} from '../../lib/news-source.mjs';
export const prerender=true;
export function GET(){return new Response(JSON.stringify(buildNewsIndex(),null,2)+'\n',{headers:{'Content-Type':'application/json; charset=utf-8'}});}
