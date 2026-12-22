// Synthetic reviews are confined to cloned test registries.
import {readReportLedger} from '../src/lib/report-source.mjs';
import {readNewsRegistry} from '../src/lib/news-source.mjs';
import {revisionDigest} from '../src/lib/news-registry.mjs';
const actual=readReportLedger(),base=actual.editions[0].spec,registry=readNewsRegistry();
const clone=x=>structuredClone(x);
const spec=(patch={})=>({...clone(base),as_of:'2026-12-16T00:00:00Z',generated_at:'2026-12-16T01:00:00Z',...patch});
function fixture(n=1){
 const r=clone(registry);r.reviewers=['fixture-event-editor'];
 for(const e of r.events.slice(0,n)){const v=e.revisions[0];e.review_events.push({id:'fixture-'+e.id,revision:1,action:'approve',actor:'fixture-event-editor',reason:'Synthetic test only',at:'2026-12-15T16:00:00Z',binding_sha256:revisionDigest(e,v,r.sources)});}
 return r;
}
export {actual,base,clone,fixture,registry,spec};
