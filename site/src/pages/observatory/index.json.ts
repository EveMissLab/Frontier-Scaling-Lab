import {buildObservatory} from '../../lib/observation-source.mjs';
export const prerender=true;
export function GET(){return new Response(JSON.stringify(buildObservatory().index,null,2)+'\n',{headers:{'Content-Type':'application/json; charset=utf-8'}});}
