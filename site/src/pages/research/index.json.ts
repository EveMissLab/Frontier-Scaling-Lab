import summary from '../../data/research-inventory-summary.json';
export const prerender = true;
export function GET() {
  return new Response(JSON.stringify(summary,null,2)+'\n',{headers:{'Content-Type':'application/json; charset=utf-8'}});
}
