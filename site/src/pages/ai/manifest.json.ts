import { manifest } from '../../lib/site.mjs';
export const prerender = true;
export function GET() {
  return new Response(JSON.stringify(manifest(), null, 2) + '\n', { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
