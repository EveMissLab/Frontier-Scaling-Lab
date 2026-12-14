import {buildIndicatorExplorer} from '../../../lib/indicator-source.mjs';
export const prerender=true;
export function GET(){return new Response(JSON.stringify(buildIndicatorExplorer(),null,2)+'\n',{headers:{'Content-Type':'application/json; charset=utf-8'}});}
