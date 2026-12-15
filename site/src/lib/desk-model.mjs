// Shared by the file:// client and the offline CLI. No ambient storage or authority.
export function deskModel(data){
  const marks={open:'待核對',checked:'已核對',follow:'待補件',escalate:'提請裁決'};
  const actions={'':'尚未擬辦',text:'確認文案與署名',rights:'確認本版使用權',fidelity:'確認英譯語義',
    changes:'要求退修',recommend:'建議收錄',withdraw:'撤回本版',revoke:'取消使用權',reopen:'重開新版'};
  const check=ok=>{if(!ok)throw Error('草稿格式或版本不符');};
  const limit=65536;
  function blank(){
    const {batch_sha256,dossier_sha256,ledger_sha256,policy_sha256,snapshot_sha256}=data;
    return {format:'ASIRight/P5E/draft/1',batch_sha256,dossier_sha256,ledger_sha256,policy_sha256,snapshot_sha256,
      items:data.rows.map(({slot,id,revision,binding_sha256,parent_binding_sha256,tip_sha256,excerpt_sha256})=>
        ({slot,id,revision,binding_sha256,parent_binding_sha256,tip_sha256,excerpt_sha256,mark:'open',action:'',note:''}))};
  }
  function fixed(input,expected,allow){
    check(input && typeof input==='object' && !Array.isArray(input));
    check(Object.keys(input).length===Object.keys(expected).length);
    for(const key of Object.keys(expected)){
      check(Object.hasOwn(input,key) && (allow.includes(key)||input[key]===expected[key]));
    }
  }
  function validate(d){
    const base=blank();
    fixed(d,base,['items']);
    check(Array.isArray(d.items)&&d.items.length===base.items.length);
    for(const [i,original] of base.items.entries()){
      const v=d.items[i];
      fixed(v,original,['mark','action','note']);
      check(typeof v.mark==='string'&&Object.hasOwn(marks,v.mark));
      check(typeof v.action==='string'&&Object.hasOwn(actions,v.action));
      check(v.action!=='fidelity'||data.rows[i].language==='en');
      check(typeof v.note==='string'&&v.note.length<=2000&&
        !/[\x00-\x08\x0b-\x1f\x7f-\x9f\ud800-\udfff\u202a-\u202e\u2066-\u2069]/u.test(v.note));
    }
    return d;
  }
  const serialize=d=>JSON.stringify(validate(d),null,2)+'\n';
  function parse(text){
    check(typeof text==='string'&&new TextEncoder().encode(text).length<=limit);
    const lf=text.replaceAll('\r\n','\n');
    const d=JSON.parse(lf);
    // This transport accepts the exported pretty-print form only. Reject duplicate JSON keys.
    check(serialize(d)===lf);
    return d;
  }
  function mark(d,slots,value){
    check(slots.length>0&&new Set(slots).size===slots.length);
    const next=structuredClone(validate(d));
    for(const slot of slots){
      const row=next.items.find(i=>i.slot===slot);
      check(row);row.mark=value;
    }
    return validate(next);
  }
  return {blank,validate,serialize,parse,limit,mark,marks,actions};
}
