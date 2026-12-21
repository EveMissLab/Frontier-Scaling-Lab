// P2A: byte-preserving, fixed-source inventory. Node-only; never import into a client bundle.
import { createHash } from 'node:crypto';
const sha = (algorithm, data) => createHash(algorithm).update(data).digest('hex');
const pathPattern = /^docs\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.md$/;
const hex40 = /^[0-9a-f]{40}$/;
const stableId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const familySet = new Set(['FSL','ASTT','DAS-ARL','DRC','DCQ-ORIIT','FCRTGIH','RAI-GSE','SDIEB']);
const domains = new Set(['civilization','substrates','recursive','ontology','frontier-observatory']);
const repository='EveMissLab/Frontier-Scaling-Lab';
const sorted = values => [...values].sort((a,b)=>a<b?-1:a>b?1:0);
const assert = (condition, message) => { if (!condition) throw Error(message); };

export function validatePlan(plan, snapshotPaths) {
  assert(plan?.schema_version==='1.0.0' && plan.source_repo===repository && hex40.test(plan.source_commit) && hex40.test(plan.source_tree),'invalid plan source identity');
  assert(typeof plan.inventory_id==='string' && stableId.test(plan.inventory_id),'invalid inventory identity');
  assert(plan.selection_status==='candidate_inventory_not_publication_approval','invalid selection boundary');
  assert(Array.isArray(plan.entries) && plan.entries.length>0,'empty inventory');
  const ids=new Set(),paths=new Set();
  for(const entry of plan.entries){
    assert(stableId.test(entry.id) && !ids.has(entry.id),'invalid or duplicate stable id: '+entry.id);
    assert(pathPattern.test(entry.path) && !entry.path.split('/').some(x=>x==='.'||x==='..') && !paths.has(entry.path),'invalid or duplicate source path: '+entry.path);
    assert(hex40.test(entry.git_blob_sha) && Number.isSafeInteger(entry.bytes) && entry.bytes>0,'invalid blob metadata: '+entry.path);
    assert(familySet.has(entry.series) && domains.has(entry.domain_candidate),'unknown series/domain candidate');
    assert(['research_candidate','support'].includes(entry.kind),'invalid candidate kind');
    ids.add(entry.id);paths.add(entry.path);
  }
  if(snapshotPaths!==undefined)assert(JSON.stringify(sorted(paths))===JSON.stringify(sorted(snapshotPaths)),'source snapshot coverage mismatch');
  assert(Array.isArray(plan.license_reference) && plan.license_reference.length===2,'license reference required');
  assert(JSON.stringify(sorted(plan.license_reference.map(x=>x.path)))===JSON.stringify(['LICENSE','NOTICE']),'license reference paths');
  for(const entry of plan.license_reference)assert(hex40.test(entry.git_blob_sha)&&Number.isSafeInteger(entry.bytes)&&entry.bytes>0,'invalid license reference blob');
  return true;
}

export function verifyBytes(entry, bytes) {
  assert(Buffer.isBuffer(bytes),'source reader must return raw Buffer');
  assert(bytes.length===entry.bytes,'byte length mismatch: '+entry.path);
  const blob=sha('sha1',Buffer.concat([Buffer.from('blob '+bytes.length+'\0','utf8'),bytes]));
  assert(blob===entry.git_blob_sha,'Git blob mismatch: '+entry.path);
  // Preserve exact bytes. Text extraction never re-encodes the source.
  const decoded=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
  return {source_sha256:sha('sha256',bytes),utf8:true,bom:decoded.charCodeAt(0)===0xfeff,crlf_count:(decoded.match(/\r\n/g)||[]).length,decoded};
}

// Only simple scalar metadata and first heading. No YAML evaluation, Markdown rendering,
// remote fetch, shell interpolation, arbitrary code or inferred English translation.
function scalar(value){
  const s=value.trim();
  if(!s||s.length>600||/^[|>{}\[\]&*!]/.test(s))return null;
  if(s.startsWith('"')&&s.endsWith('"')){try{const v=JSON.parse(s);return typeof v==='string'&&v.length<=600?v:null;}catch{return null;}}
  if(s.startsWith("'")&&s.endsWith("'"))return s.slice(1,-1).replaceAll("''","'");
  return s;
}
function sourceValue(value,origin){return value===null||value===undefined?null:{value,origin};}
function metadata(text,path){
  const rows=text.replace(/^\uFEFF/,'').split(/\r?\n/);
  const fields=new Map();
  let start=0;
  if(rows[0]==='---'){
    const end=rows.slice(1,121).findIndex(x=>x==='---');
    if(end>=0){
      start=end+2;
      for(let i=1;i<end+1;i++){
        const m=rows[i].match(/^([a-zA-Z][a-zA-Z0-9_]*):[ \t]*(.*)$/);
        if(!m)continue;
        const key=m[1].toLowerCase(),value=scalar(m[2]);
        if(fields.has(key))fields.set(key,null);
        else fields.set(key,value);
      }
    }
  }
  const fromField=key=>sourceValue(fields.get(key),'frontmatter:'+key);
  let heading=null,english=null,versionLine=null,dateLine=null,fence=null;
  for(const row of rows.slice(start,Math.min(start+100,rows.length))){
    const f=row.match(/^\s{0,3}(\x60{3,}|~{3,})/);
    if(f){if(!fence)fence=f[1][0];else if(f[1][0]===fence)fence=null;continue;}
    if(fence)continue;
    if(/^##\s/.test(row))break;
    const h=row.match(/^#\s+(.+?)\s*#*\s*$/);
    if(!heading&&h)heading=sourceValue(h[1].slice(0,600),'first_h1');
    const e=row.match(/^\s*(?:-\s+)?English:\s*(.+)$/i);
    if(!english&&e)english=sourceValue(e[1].slice(0,600),'explicit_english_label');
    const v=row.match(/(?:版本|Version)\s*[:：]\s*(v?\d+(?:\.\d+){1,3})\b/i);
    if(!versionLine&&v)versionLine=sourceValue(v[1],'header_version_label');
    const d=row.match(/(?:日期|Date)\s*[:：]\s*(\d{4}-\d{2}-\d{2})/i);
    if(!dateLine&&d)dateLine=sourceValue(d[1],'header_date_label');
  }
  const file=path.split('/').at(-1);
  const fv=file.match(/_v(\d+(?:\.\d+){1,3})(?:_|\.md$)/);
  const fd=file.match(/_(\d{4}-\d{2}-\d{2})\.md$/);
  const declaredLang=fromField('language');
  const normalized=declaredLang?({'zh-tw':'zh-Hant','zh-hant':'zh-Hant','en':'en','en-us':'en','en-gb':'en'}[declaredLang.value.toLowerCase()]??null):null;
  return {
    original_title:fromField('title')??heading,
    source_provided_english_title:fromField('english_title')??english,
    author:fromField('author'),
    declared_language:declaredLang,
    source_language:normalized,
    declared_version:fromField('version')??versionLine,
    filename_version:fv?sourceValue('v'+fv[1],'filename'):null,
    declared_date:fromField('date')??dateLine,
    filename_date:fd?sourceValue(fd[1],'filename'):null,
    declared_research_status:fromField('research_status')??fromField('status'),
    metadata_review:'pending',
  };
}

export function buildInventory(plan, readBlob, snapshotPaths) {
  validatePlan(plan,snapshotPaths);
  const licenses=plan.license_reference.map(entry=>{
    const {decoded,...proof}=verifyBytes(entry,readBlob(entry));
    return {...entry,...proof};
  });
  const records=[...plan.entries].sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0).map(entry=>{
    const {decoded,...proof}=verifyBytes(entry,readBlob(entry));
    return {
      id:entry.id,series:entry.series,domain_candidate:entry.domain_candidate,kind:entry.kind,
      source:{repo:plan.source_repo,commit:plan.source_commit,path:entry.path,git_blob_sha:entry.git_blob_sha,bytes:entry.bytes,...proof,
        url:'https://github.com/'+plan.source_repo+'/blob/'+plan.source_commit+'/'+entry.path},
      metadata:metadata(decoded,entry.path),
      rights:{repository_license_reference:'Apache-2.0',item_review:'pending',third_party_relicensing:false},
      publication_status:'draft',approved_for_site:false,claim_type:'unreviewed',evidence_status:'unreviewed',
      translations:{en:'unreviewed',zh_hant:'unreviewed'},
    };
  });
  return {schema_version:'1.0.0',inventory_id:plan.inventory_id,source_repo:plan.source_repo,source_commit:plan.source_commit,source_tree:plan.source_tree,
    scope:plan.scope,status:'candidate_inventory_not_publication_approval',license_reference:licenses,records};
}

// Deliberately narrow preview projection; per-record titles, text, source paths,
// hashes and individual links remain in the engineering inventory, not dist.
export function projectSummary(inventory){
  const group={};
  let candidates=0,support=0,bytes=0,approved=0;
  for(const r of inventory.records){
    assert(r.approved_for_site===false && r.publication_status==='draft','P2A prohibits publishing record: '+r.id);
    assert(r.kind==='research_candidate'||r.kind==='support','bad record kind');
    const g=group[r.series]??(group[r.series]={series:r.series,research_candidates:0,support_documents:0});
    if(r.kind==='support'){support++;g.support_documents++;}
    else{candidates++;g.research_candidates++;}
    bytes+=r.source.bytes;
    if(r.approved_for_site)approved++;
  }
  return {schema_version:'1.0.0',inventory_id:inventory.inventory_id,stage:'P2A',status:'candidate_inventory_only',production_ready:false,
    source_repository:'https://github.com/'+inventory.source_repo,source_commit:inventory.source_commit,
    snapshot_url:'https://github.com/'+inventory.source_repo+'/tree/'+inventory.source_commit+'/docs',
    counts:{source_documents:inventory.records.length,research_candidates:candidates,support_documents:support,source_bytes:bytes,approved_for_site:approved,full_texts_published:0,reviewed_translations:0,external_repositories_imported:0},
    series:Object.values(group).sort((a,b)=>a.series<b.series?-1:a.series>b.series?1:0),
    limits:{classification:'provisional_path_based',research_claims_reviewed:false,publication_approval:false,individual_records_projected:false},
  };
}
