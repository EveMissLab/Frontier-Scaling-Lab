import test from 'node:test';
import assert from 'node:assert/strict';
import {digest} from '../src/lib/news-registry.mjs';
import {registry} from '../src/lib/translation-catalog.mjs';
import {selectItems, readCandidates} from '../src/lib/candidate-selection.mjs';

function example(id,kind='research',parents=[]){
  const excerpt={id,kind,language:kind==='translation'?'en':'zh-Hant',title:'Test article',
    summary:'Only this excerpt may be shown.',attribution:'Example editor',source_sha256:digest(id)};
  return {id,kind,sha256:excerpt.source_sha256,state:'approved',current:true,rights:true,
    approved:true,parents,excerpt,reviewed_sha256:digest(excerpt),private_notes:'unpublished memo'};
}
const pin=r=>({id:r.id,sha256:digest(r.excerpt)});
const select=(...rows)=>selectItems(rows,rows.map(pin));
const ref=r=>({id:r.id,sha256:r.sha256});
test('a reviewed excerpt requires independent selection and contains only exact fields',()=>{
  const a=example('first'),b=example('second');
  assert.deepEqual(selectItems([a,b],[]),[]);
  assert.deepEqual(selectItems([a,b],[pin(b)]),[b.excerpt]);
  assert.doesNotMatch(JSON.stringify(select(a)),/unpublished memo/);
});
test('all release conditions require exact values and the current source digest',()=>{
  for(const bad of [{current:false},{approved:false},{approved:1},{rights:'true'},{state:'withdrawn'},
    {state:'draft'},{state:'rejected'},{sha256:digest('different')},{reviewed_sha256:null},{kind:'support'}]){
    assert.throws(()=>select({...example('sample'),...bad}));
  }
});
test('scope cannot self-approve, add fields or select unknown, stale or duplicate records',()=>{
  const r=example('example'),p=pin(r);
  for(const invalid of [[{...p,approved:true}],[{...p,id:'missing'}],[{...p,sha256:digest('other')}],[p,p]]){
    assert.throws(()=>selectItems([r],invalid));
  }
  assert.throws(()=>selectItems([r,r],[]));
  for(const patch of [{body:'full text'},{language:'fr'},{title:'  '},{id:'../escape'},{kind:'feed'}]){
    const s=example('example');Object.assign(s.excerpt,patch);s.reviewed_sha256=digest(s.excerpt);
    assert.throws(()=>select(s));
  }
});
test('re-pinning a changed excerpt cannot reuse the earlier editorial review',()=>{
  const a=example('a');a.excerpt.summary='A different text';
  assert.throws(()=>select(a));
});
test('an English excerpt needs the selected, current original at the exact source revision',()=>{
  const a=example('original'),t=example('english','translation',[ref(a)]);
  assert.deepEqual(select(t,a),[t.excerpt,a.excerpt]);
  assert.throws(()=>select(t));assert.throws(()=>select({...t,parents:[]},a));
  assert.throws(()=>select({...t,parents:[{id:a.id,sha256:digest('stale')}]},a));
  assert.throws(()=>select(t,{...a,state:'withdrawn'}));
});
test('report dependencies must be distinct selected event revisions',()=>{
  const e=example('event-one','event'),r=example('weekly','report',[ref(e)]);
  assert.equal(select(e,r).length,2);
  for(const parents of [[],[ref(r)],[ref(e),ref(e)],[{...ref(e),sha256:digest('old')}]]){
    assert.throws(()=>select(e,{...r,parents}));
  }
  assert.throws(()=>select(r));
});
test('the current input inventory has no approved excerpt and every selection is refused',()=>{
  const rows=readCandidates();
  assert.equal(rows.length,133+registry.records.length);
  assert.equal(rows.filter(r=>r.approved).length,0);
  assert.deepEqual(selectItems(rows,[]),[]);
  for(const r of rows)assert.throws(()=>selectItems(rows,[{id:r.id,sha256:r.sha256}]),/ineligible/);
});
