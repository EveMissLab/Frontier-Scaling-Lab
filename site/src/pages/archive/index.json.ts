import { buildDiscovery } from '../../lib/discovery-source.mjs';
export const prerender=true;
export function GET(){return new Response(JSON.stringify(buildDiscovery().archive,null,2)+'\n',{headers:{'Content-Type':'application/json; charset=utf-8'}});}
