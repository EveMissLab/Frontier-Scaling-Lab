// P2C lifecycle: immutable translation revisions, hash-bound review events.
// Actor IDs/allowlist are repository policy declarations, not authenticated signatures.
const hex64=/^[a-f0-9]{64}$/;
const hex40=/^[a-f0-9]{40}$/;
const paperId=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const nonempty=s=>typeof s==='string'&&s.trim().length>0;
const validDate=s=>typeof s==='string'&&datePattern.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;

export function validatePolicy(policy){
  assert(policy?.stage==='P2C'&&policy.publication_approved===false&&Array.isArray(policy.approved_reviewers),'invalid translation preview policy');
  assert(policy.approved_reviewers.every(nonempty)&&new Set(policy.approved_reviewers).size===policy.approved_reviewers.length,'invalid reviewer allowlist');
}
export function validateRevision(r,policy){
  validatePolicy(policy);
  assert(r&&paperId.test(r.paper_id)&&r.locale==='en'&&Number.isSafeInteger(r.revision)&&r.revision>=1,'invalid translation identity');
  assert(r.id===r.paper_id+'-en-r'+r.revision,'invalid revision ID');
  assert(r.previous_revision===(r.revision===1?null:r.paper_id+'-en-r'+(r.revision-1)),'invalid predecessor');
  assert(r.path==='translations/en/'+r.paper_id+'/r'+r.revision+'.md'&&r.download_url==='/papers/'+r.paper_id+'/translations/en/r'+r.revision+'.md','invalid translation path');
  assert(r.production_approved===false&&r.scientific_review===false&&nonempty(r.title),'translation scope violation');
  const s=r.source,t=r.translation;
  assert(s?.repo==='EveMissLab/Frontier-Scaling-Lab'&&hex40.test(s.commit)&&/^docs\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.md$/.test(s.path)&&!s.path.split('/').some(x=>x==='.'||x==='..')&&nonempty(s.version)&&hex64.test(s.sha256),'invalid original binding');
  assert(t&&hex64.test(t.sha256)&&Number.isSafeInteger(t.bytes)&&t.bytes>0&&t.bytes<=100000&&t.encoding==='UTF-8'&&nonempty(t.author)&&nonempty(t.method)&&validDate(t.created_on),'invalid translation bytes/metadata');
  assert(Array.isArray(r.events)&&r.events.length>0,'translation history missing');
  let state=null,lastDate='',ids=new Set();
  for(const [i,e] of r.events.entries()){
    assert(nonempty(e.id)&&!ids.has(e.id)&&nonempty(e.actor)&&validDate(e.date)&&e.date>=lastDate,'invalid review event identity/order');
    assert(e.source_sha256===s.sha256&&e.translation_sha256===t.sha256,'review event hash mismatch');
    ids.add(e.id);lastDate=e.date;
    if(i===0){
      assert(e.type==='draft_created'&&e.actor===t.author&&e.date===t.created_on,'missing draft origin');
      state='draft';continue;
    }
    const independent=policy.approved_reviewers.includes(e.actor)&&e.actor!==t.author;
    if(e.type==='review_requested'){
      assert(state==='draft'&&e.actor===t.author,'invalid review request transition');
      state='review_requested';
    }else if(e.type==='review_accepted'||e.type==='changes_requested'){
      assert(state==='review_requested'&&independent&&e.scope==='translation_fidelity'&&nonempty(e.note),'independent authorized translation review required');
      state=e.type==='review_accepted'?'reviewed':'changes_requested';
    }else if(e.type==='withdrawn'){
      assert(['draft','review_requested','reviewed','changes_requested'].includes(state)&&(e.actor===t.author||independent)&&nonempty(e.note),'invalid withdrawal');
      state='withdrawn';
    }else throw Error('unknown translation event');
  }
  return state;
}
export function assessTranslation(r,currentSource,policy){
  const lifecycle=validateRevision(r,policy);
  if(!currentSource||currentSource.id!==r.paper_id)return {state:'unavailable',lifecycle,source_current:false,preview_eligible:false};
  const same=currentSource.source_repo===r.source.repo&&currentSource.path===r.source.path&&currentSource.version===r.source.version&&currentSource.source_sha256===r.source.sha256;
  if(!same)return {state:'stale',lifecycle,source_current:false,preview_eligible:false};
  return {state:lifecycle,lifecycle,source_current:true,preview_eligible:['draft','review_requested','reviewed'].includes(lifecycle)};
}
export function validateRegistry(registry){
  assert(registry?.schema_version==='1.0.0'&&Array.isArray(registry.records)&&registry.records.length>0,'invalid translation registry');
  validatePolicy(registry.policy);
  const ids=new Set(),eventIds=new Set(),byId=new Map();
  for(const r of registry.records){
    validateRevision(r,registry.policy);
    assert(!ids.has(r.id),'duplicate translation revision');
    ids.add(r.id);byId.set(r.id,r);
    for(const e of r.events){assert(!eventIds.has(e.id),'duplicate registry event');eventIds.add(e.id);}
  }
  for(const r of registry.records){
    if(r.revision===1)continue;
    const p=byId.get(r.previous_revision);
    assert(p&&p.paper_id===r.paper_id&&p.locale===r.locale&&p.revision===r.revision-1&&p.translation.created_on<=r.translation.created_on,'missing or invalid predecessor revision');
    assert(p.translation.sha256!==r.translation.sha256||p.source.sha256!==r.source.sha256||p.source.version!==r.source.version||p.source.path!==r.source.path,'empty translation revision');
  }
  return true;
}
export function latestRevision(registry,id){
  validateRegistry(registry);
  return registry.records.filter(r=>r.paper_id===id&&r.locale==='en').sort((a,b)=>b.revision-a.revision)[0]??null;
}

export function assertAppendOnlyRegistry(previous,next){
  validateRegistry(previous);validateRegistry(next);
  for(const r of previous.records){
    const n=next.records.find(x=>x.id===r.id);
    assert(n,'historical translation revision removed: '+r.id);
    const {events:before,...immutableBefore}=r;
    const {events:after,...immutableAfter}=n;
    assert(JSON.stringify(immutableBefore)===JSON.stringify(immutableAfter),'historical revision rewritten: '+r.id);
    assert(after.length>=before.length&&JSON.stringify(after.slice(0,before.length))===JSON.stringify(before),'historical review events rewritten: '+r.id);
  }
  return true;
}
