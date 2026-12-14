import test from 'node:test';
import assert from 'node:assert/strict';
import {assertNewsSourceIsolation} from '../scripts/news-disclosure.mjs';
const source={url:'https://example.org/updates/',id:'private-candidate-source'};
const history={sources:[{id:'historical',url:source.url}],events:[{source_url:source.url},{source_url:source.url}]};
const model=JSON.stringify(history);
const link='<a href="'+source.url+'">Reference</a>';
const html='<section id="history-explorer" data-model="'+model.replaceAll('"','&quot;')+'">'+link+link+'</section>';
const verify=(rel,body)=>assertNewsSourceIsolation(rel,body,[source],history);
test('only pinned historical references may repeat a URL shared with the news registry',()=>{
  verify('observatory/history/index.json',model);
  for(const prefix of ['','zh/'])verify(prefix+'observatory/history/index.html',html);
  for(const rel of ['news/index.html','zh/news/annual/index.html','news/reports/archive/index.json','bundle.js']){
    assert.throws(()=>verify(rel,source.url),/candidate source URL/);
  }
});
test('a single extra link, displaced URL or candidate identity still fails on history pages',()=>{
  const page='observatory/history/index.html';
  assert.throws(()=>verify(page,html+link),/candidate source URL/);
  assert.throws(()=>verify(page,html.replace(link,source.url)),/historical link/);
  assert.throws(()=>verify(page,html+source.id),/candidate source ID/);
  assert.throws(()=>verify('observatory/history/index.json',model+source.url),/candidate source URL/);
});
