import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildDiscovery } from '../src/lib/discovery-source.mjs';
import { searchRecords } from '../src/lib/discovery-search.mjs';
const a=buildDiscovery(),b=buildDiscovery();
assert.deepEqual(a,b);
assert.equal(a.index.scope.candidate_records_individually_exposed,0);
assert.equal(a.archive.timeline.filter(x=>x.kind==='translation_revision'&&!x.active&&x.download!==null).length,0);
assert.equal(searchRecords(a.index.records,{query:'相容世界',kind:'manuscript',language:'zh-Hant'}).total,1);
assert.equal(searchRecords(a.index.records,{query:'Farkas',kind:'manuscript',language:'en'}).total,1);
console.log(JSON.stringify({status:'PASS',scope:a.index.scope,index:a.index.counts,archive:a.archive.counts,
  index_sha256:createHash('sha256').update(JSON.stringify(a.index)).digest('hex'),archive_sha256:createHash('sha256').update(JSON.stringify(a.archive)).digest('hex')}));
