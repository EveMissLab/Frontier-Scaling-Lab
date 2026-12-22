import { papers } from '../../../lib/reader-catalog.mjs';
import { readPaper } from '../../../lib/reader-source.mjs';
export const prerender=true;
export function getStaticPaths(){return papers.map(p=>({params:{id:p.id}}));}
export function GET({params}) {
  const {paper,bytes}=readPaper(params.id);
  return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'text/plain; charset=utf-8','Content-Disposition':'attachment; filename="'+paper.id+'.md"','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});
}
