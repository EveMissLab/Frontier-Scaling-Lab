import assert from 'node:assert/strict';
import { papers } from '../src/lib/reader-catalog.mjs';
import { readPaper } from '../src/lib/reader-source.mjs';
import { renderPaper } from '../src/lib/paper-renderer.mjs';
const receipts=papers.map(p=>{
  const {bytes,text}=readPaper(p.id),r=renderPaper(text,p.original_title);
  assert.equal(bytes.length,p.bytes);
  assert.ok(r.headings.length>0&&r.math.length===r.inlineCount+r.displayCount);
  assert.equal((r.html.match(/<math(?:\s|>)/g)||[]).length,r.math.length);
  return {id:p.id,bytes:p.bytes,sha256:p.source_sha256,inline_math:r.inlineCount,display_math:r.displayCount,sections:r.headings.length};
});
console.log(JSON.stringify({status:'PASS',scope:'reader_engineering_preview_only',papers:receipts,production_approved:0}));
