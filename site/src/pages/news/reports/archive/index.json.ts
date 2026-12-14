import {buildArchiveIndex} from '../../../../lib/report-source.mjs';
export const prerender=true;
export function GET(){return new Response(JSON.stringify(buildArchiveIndex(),null,2)+'\n',{headers:{'Content-Type':'application/json; charset=utf-8'}});}
