// No external ledgers or keys. History comes from the verified, pinned page build.
export function lineageClient({data,model,node,$,name,jump},deskModel,transferDraft,base,reports){
  const kinds={direct:'內容或來源修訂',linked:'繁中版本連動',same:'無異動',progress:'新增決定',
    dependency:'前置決定變更',closed:'本版停用',reopened:'重開新版',rebound:'重新登錄',controls:'審閱條件變更'};
  const effects={retained:'沿用',retired:'失效',suspended:'暫停',pending:'待審',added:'新增',closed:'停用'};
  const reasons={title:'標題',attribution:'署名',summary:'摘要',creators:'製作者',source_sha256:'來源檔',
    original_sha256:'原稿',excerpt_sha256:'摘要指紋',version:'版本號',commit:'來源提交',id:'稿件代號',
    upstream:'來源限制',unassigned:'資格缺口',policy:'審閱名冊'};
  const states={history:'歷史紀錄',binding:'現版依據',closed:'本版停用',suspended:'暫停',active:'現行決定'};
  const explain={direct:'變更內容需重新簽署，舊決定仍可在歷史中查閱。',
    linked:'原稿建立了新版本。英譯即使逐字相同，也要重新對照原稿。',
    same:'送審版本、前置條件與決定未變。可保留草稿標記、擬辦與筆記。',
    progress:'已有新決定。請對照目前仍缺的審閱項目，重新擬辦。',
    dependency:'繁中收錄條件改變。英譯的獨立審查可保留，收錄建議須核對前置條件。',
    closed:'本版已停用，須依程序重開或重新登錄。',reopened:'文字相同，重開後的送審版次不同，舊簽署已停止適用。',
    rebound:'文字已改回原樣。中間曾重新登錄，舊簽署仍留在先前版本。',
    controls:'審閱條件改變。請核對資格與來源限制後重新擬辦。'};
  const label=id=>name(data.rows.find(x=>x.slot===id));
  const action=id=>id==='register'?'登錄':model.actions[id];
  const select=$('versionCase'),list=$('versionRows');
  const report=()=>reports[select.value];
  let focus='',pending=null,serial=0;
  function message(text,error=false){
    $('versionMessage').classList.toggle('bad',error);$('versionMessage').textContent=text;
  }
  function delta(edit){
    const a=Array.from(edit.before),b=Array.from(edit.after);
    let start=0,end=0;
    while(start<Math.min(a.length,b.length)&&a[start]===b[start])start++;
    while(end<Math.min(a.length,b.length)-start&&a.at(-1-end)===b.at(-1-end))end++;
    const box=node('div',undefined,'changeset');
    for(const [text,tag,title] of [[a,'del','修改前'],[b,'ins','修改後']]){
      const p=node('div'),n=text.length-end;
      p.append(node('small',title+' · '+reasons[edit.field]),text.slice(0,start).join(''),
        node(tag,text.slice(start,n).join('')),text.slice(n).join(''));
      box.append(p);
    }
    return box;
  }
  function show(r){
    const p=report(),info=$('versionInfo');
    focus=r.slot;
    for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.slot===focus));
    const head=node('div',undefined,'verHead');
    head.append(node('h2',label(focus)),node('span','送審 v'+r.prior+' → v'+r.current));
    info.replaceChildren(head,node('p',explain[r.kind]));
    const metadata=[...r.changed.filter(x=>x!=='excerpt_sha256'),...(r.controls||[])];
    if(metadata.length)info.append(node('small','其他差異　'+metadata.map(k=>reasons[k]||k).join('、')));
    for(const edit of r.edits)info.append(delta(edit));
    if(r.linked||r.parentGate){
      const link=node('button','對照繁中原稿','toParent');
      link.onclick=()=>{show(p.rows.find(x=>x.slot===r.parent));list.querySelector('[aria-pressed="true"]').focus();};
      info.append(link);
    }
    const table=node('div',undefined,'verVotes');
    for(const d of r.decisions){
      const vote=node('div',undefined,'vote '+d.outcome);
      vote.append(node('small',action(d.action)),node('strong',effects[d.outcome]));
      if(d.from||d.to)vote.append(node('small','事件 #'+(d.from||d.to)+(d.to&&d.from&&d.to!==d.from?' → #'+d.to:'')));
      table.append(vote);
    }
    info.append(table,node('p',r.review?'草稿處理　保留筆記，清除擬辦並提請裁決。':'草稿處理　保留原標記與擬辦。','verNote'));
    const trace=$('versionTrace');trace.open=false;
    const entries=p.timeline.filter(e=>e.slot===focus||e.slot===r.parent);
    trace.replaceChildren(node('summary','決策歷史與識別碼 · '+entries.length+' 筆'+(r.parent?'（含繁中）':'')));
    trace.append(node('small','事件按登錄順序列出。重開事件記在舊版，並建立下一版。'));
    for(const e of entries){
      const line=node('details',undefined,'verEvent');
      const lang=e.slot.endsWith('/en')?'英譯':'繁中';
      const revision=e.action==='reopen'?e.revision+' → v'+(e.revision+1):e.revision;
      line.append(node('summary','#'+e.index+'　'+lang+' v'+revision+' · '+action(e.action)+' · '+states[e.state]));
      if(e.actor)line.append(node('p','處理者　'+e.actor));
      for(const [key,title] of [['event_sha256','事件'],['previous_sha256','前一事件'],['binding_sha256','版本'],
        ['parent_binding_sha256','繁中版本'],['evidence_sha256','證據']])
        if(e[key])line.append(node('small',title+' SHA-256'),node('code',e[key]));
      trace.append(line);
    }
    $('versionJump').hidden=p.simulation;
  }
  function refresh(){
    const p=report(),t=p.totals,n=p.rows.filter(r=>r.review).length;
    $('versions').classList.toggle('simulated',p.simulation);
    $('versionSummary').textContent=(p.simulation?'演練　':'正式　')+'需核對 '+n+' / '+p.rows.length+' 份';
    $('versionMode').textContent=p.simulation?'隔離演練 · 測試簽署，無正式效力':'正式比對 · P5G 至目前版本';
    $('versionTotals').textContent='沿用 '+t.retained+'　新增 '+t.added+'　失效 '+t.retired+'　暫停 '+t.suspended+'　待審 '+t.pending+(t.closed?'　停用 '+t.closed:'');
    $('versionTransfer').hidden=p.simulation;
    list.replaceChildren();
    for(const r of p.rows){
      const b=node('button',undefined,'verRow');
      b.dataset.slot=r.slot;b.classList.toggle('inspect',r.review);
      b.append(node('strong',label(r.slot)),node('small',kinds[r.kind]));
      b.onclick=()=>show(r);list.append(b);
    }
    show(p.rows.find(x=>x.kind==='direct')||p.rows.find(x=>x.review)||p.rows[0]);
  }
  function reset(){
    serial++;pending=null;$('versionSave').disabled=true;message('');
  }
  $('versionJump').onclick=()=>jump(data.rows.findIndex(x=>x.slot===focus));
  select.onchange=()=>{reset();refresh();};
  $('versionLoad').onclick=()=>$('versionFile').click();
  $('versionFile').onchange=async()=>{
    const file=$('versionFile').files[0];$('versionFile').value='';
    reset();const request=serial;
    if(!file||report().simulation)return;
    try{
      if(file.size>model.limit)throw Error();
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(request!==serial)return;
      pending=transferDraft(deskModel,base,data,report(),text);
      $('versionSave').disabled=false;
      message('可沿用 '+pending.retained.length+' 份，須重審 '+pending.recheck.length+' 份。已保留筆記，未改動編輯中的草稿。');
    }catch{
      if(request===serial)message('無法轉換。請選擇相符的 P5G 工作草稿。原檔及目前草稿均保留。',true);
    }
  };
  $('versionSave').onclick=()=>{
    if(!pending||report().simulation)return;
    const link=node('a');link.download='ASIRight-P5H-draft-'+data.snapshot_sha256.slice(0,10)+'.json';
    link.href=URL.createObjectURL(new Blob([pending.text],{type:'application/json'}));
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    reset();message('請確認已下載新草稿。若要使用，請從頁首匯入。');
  };
  select.value='live';refresh();
}
