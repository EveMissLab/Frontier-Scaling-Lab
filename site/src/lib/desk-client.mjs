// Embedded, dependency-free client. All manuscript and draft strings go through textContent or value.
export function deskClient(data,deskModel,mountRouting){
  const model=deskModel(data),$=id=>document.getElementById(id);
  const node=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(text!==undefined)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  };
  const entries=(id,map)=>Object.entries(map).forEach(([key,value])=>$(id).add(new Option(value,key)));
  const lang=r=>r.language==='en'?'英文':'繁中';
  const code=r=>r.paper.toUpperCase();
  const name=r=>code(r)+' · '+lang(r);
  const rows=data.rows;
  let draft=model.blank(),at=0,dirty=false,undo=null,serial=0;
  const selected=new Set();
  const labels={text:'文案與署名',rights:'本版使用權',fidelity:'英譯語義',recommend:'編輯收錄建議',parent:'繁中原稿的收錄建議',
    new_revision:'重開版本',publication_decision:'出版決定',item_rights:'原有使用權',exact_excerpt_review:'指定摘要審核',
    independent_reviewer_unassigned:'獨立譯審人選',translation_fidelity:'完整譯稿校閱',parent_excerpt:'繁中摘要收錄'};
  const explain=list=>list.map(key=>labels[key]||key).join('、')||'無';
  const announce=(text,error=false)=>{
    $('notice').textContent=text;$('notice').className=error?'error':'';
  };
  function changed(){
    serial++;dirty=true;$('saved').textContent='尚未匯出';announce('');routing.real();
  }
  function visible(){
    const q=$('find').value.trim().toLowerCase(),language=$('language').value,filter=$('filter').value;
    return rows.map((r,i)=>i).filter(i=>{
      const r=rows[i];
      return (!language||r.language===language)&&(!filter||draft.items[i].mark===filter)&&
        [r.id,r.excerpt.title,r.excerpt.summary].some(s=>s.toLowerCase().includes(q));
    });
  }
  function picks(){
    const ids=visible();
    for(const i of selected)if(!ids.includes(i))selected.delete(i);
    $('picked').textContent='批次標記 · 已選 '+selected.size+' 份';
    $('all').disabled=!ids.length;
    $('all').checked=!!ids.length&&selected.size===ids.length;
    $('all').indeterminate=!!selected.size&&selected.size<ids.length;
    $('apply').disabled=!selected.size;$('undo').disabled=!undo;
  }
  function queue(){
    const ids=visible();
    $('count').textContent=ids.length+' / '+rows.length;
    const count=m=>draft.items.filter(v=>v.mark===m).length;
    $('totals').textContent='共 '+rows.length+' 份　·　已核對 '+count('checked')+'　·　待補件 '+count('follow')+'　·　提請裁決 '+count('escalate');
    $('list').replaceChildren();
    if(!ids.length)$('list').append(node('p','沒有符合的稿件。清除篩選可返回全部稿件。'));
    for(const i of ids){
      const r=rows[i],item=draft.items[i],box=node('div',undefined,'entry'),check=node('input'),button=node('button');
      check.type='checkbox';check.checked=selected.has(i);check.setAttribute('aria-label','選取 '+name(r));
      check.onchange=()=>{if(check.checked)selected.add(i);else selected.delete(i);picks();};
      const meta=node('div',undefined,'row');
      meta.append(node('strong',name(r)),node('span',model.marks[item.mark],'badge '+item.mark));
      const title=node('span',r.excerpt.title,'short');title.lang=r.language;
      button.append(meta,title);button.onclick=()=>go(i,true);
      if(i===at){box.classList.add('active');button.setAttribute('aria-current','true');}
      box.append(check,button);$('list').append(box);
    }
    picks();
    const index=ids.indexOf(at);
    $('prev').disabled=index<1;$('next').disabled=!ids.length||index===ids.length-1;
  }
  function advice(){
    const v=draft.items[at],r=rows[at];
    let msg='';
    if(v.mark==='escalate')msg='保留給裁決者。請寫明爭點、可選方案及各自影響。';
    else if(v.mark==='follow')msg='請記下欠缺的資料，補齊後再逐項核對。';
    else if(v.action==='recommend'&&r.missing.some(x=>x!=='recommend'))
      msg='建議收錄仍缺 '+explain(r.missing.filter(x=>x!=='recommend'))+'。';
    else if(v.action==='reopen'&&!r.missing.includes('new_revision'))msg='本版仍在審閱，無法重開。';
    else if(v.action==='revoke'&&r.missing.includes('rights'))msg='沒有已簽署的使用權可取消。';
    else if(v.mark!=='checked'||!v.note.trim()||!v.action)msg='交接前請逐件核對，選擬辦意見並填寫理由。';
    else msg='已整理意見。需另核對審閱人、證據與前置決定，才能準備未簽署請求。';
    $('length').textContent=v.note.length+' / 2000';
    $('advice').textContent=msg+(data.reviewers?'':' 目前未登錄審閱人，無法送簽。');
  }
  function go(i,focus=false){
    at=i;$('review').hidden=false;queue();
    const r=rows[i],item=draft.items[i],delta=data.changes.find(c=>c.paper===r.paper);
    $('current').textContent=code(r)+'　雙語對照';
    $('target').textContent=lang(r)+'摘要 · 審閱意見';
    $('history').open=false;
    $('compare').replaceChildren();
    for(const [j,s] of rows.entries()){
      if(s.paper!==r.paper)continue;
      const col=node('article',undefined,i===j?'current':''),button=node('button',lang(s)+'摘要'+(i===j?'　✓ 審閱中':'　切換審閱'));
      button.setAttribute('aria-pressed',String(i===j));button.onclick=()=>{
        if(!visible().includes(j))reset();
        go(j,true);
      };
      const rev=s.language==='en'?'英譯 r'+delta.to:'原稿 '+s.version;
      const top=node('div',undefined,'row');top.append(button,node('small',rev+' · 送審 '+s.revision));
      const copy=node('div',undefined,'copy');copy.lang=s.language;
      copy.append(node('h3',s.excerpt.title),node('p',s.excerpt.summary),node('small',s.excerpt.attribution));
      col.append(top,copy);$('compare').append(col);
    }
    $('prompt').textContent=r.paper==='rai-gse-00'?
      '核對重點　兩種計分方式的最大跳幅分別是 1/8 和 1。文案是否避免將分數跳升解讀成能力突破？':
      '核對重點　相異機率的上下界是否都能達到？兩個語言版本有沒有把可行範圍誤寫成信賴區間？';
    $('diff').replaceChildren(node('p','英譯 r'+delta.from+' → r'+delta.to+'，第 '+delta.line+' 行新增下列聲明及一個空行，其餘文字相同。繁中摘要目前為送審第 '+rows.find(x=>x.paper===r.paper&&x.language==='zh-Hant').revision+' 版。'),
      node('blockquote',delta.added[0]));
    for(const [k,v] of [['英譯 r1',delta.old_sha256],['英譯 r2',delta.new_sha256],['所選來源',r.source_sha256],
      ['所選摘要',r.excerpt_sha256],['前次事件',r.tip_sha256],['整批快照',data.snapshot_sha256]])
      $('diff').append(node('p',k+' · SHA-256'),node('code',v));
    $('reasons').replaceChildren(node('p','審閱程序待辦　'+explain(r.missing)),
      node('p','尚無合資格人選　'+explain(r.unassigned)),node('p','收錄前另須處理　'+explain(r.upstream)),
      node('code',r.slot+' · '+r.status));
    $('mark').value=item.mark;
    $('action').replaceChildren();
    entries('action',Object.fromEntries(Object.entries(model.actions).filter(([key])=>key!=='fidelity'||r.language==='en')));
    $('action').value=item.action;$('note').value=item.note;
    advice();routing.refresh();
    if(focus){$('review').focus({preventScroll:true});$('review').scrollIntoView({block:'start'});}
  }
  function reset(){$('find').value='';$('language').value='';$('filter').value='';selected.clear();queue();}
  function filter(){
    selected.clear();const ids=visible();
    if(ids.length&&!ids.includes(at))go(ids[0]);else queue();
    $('review').hidden=!ids.length;
  }
  $('reset').onclick=()=>{reset();$('review').hidden=false;};
  $('find').oninput=filter;$('language').onchange=filter;$('filter').onchange=filter;
  $('prev').onclick=()=>go(visible()[visible().indexOf(at)-1],true);
  $('next').onclick=()=>go(visible()[visible().indexOf(at)+1],true);
  $('all').onchange=()=>{selected.clear();if($('all').checked)visible().forEach(i=>selected.add(i));queue();};
  $('apply').onclick=()=>{
    const n=selected.size;if(!n)return;
    const previous=draft.items.map(v=>v.mark);
    draft=model.mark(draft,[...selected].map(i=>rows[i].slot),$('batch').value);
    undo=previous;changed();selected.clear();$('filter').value='';go(at);
    announce('已更動 '+n+' 份標記，可復原這一批。沒有新增正式決定。');
  };
  $('undo').onclick=()=>{
    if(!undo)return;
    draft.items.forEach((v,i)=>v.mark=undo[i]);undo=null;changed();
    $('filter').value='';selected.clear();
    const ids=visible();
    if(ids.length)go(ids.includes(at)?at:ids[0]);else queue();
    announce('已復原上一批標記，保留審閱意見。');
  };
  $('mark').onchange=()=>{
    draft.items[at].mark=$('mark').value;undo=null;changed();$('filter').value='';queue();advice();
  };
  $('action').onchange=()=>{draft.items[at].action=$('action').value;changed();advice();};
  $('note').oninput=()=>{draft.items[at].note=$('note').value;changed();advice();};
  $('save').onclick=()=>{
    try{
      const blob=new Blob([model.serialize(draft)],{type:'application/json'});
      const link=node('a');link.download='ASIRight-P5E-'+data.snapshot_sha256.slice(0,10)+'.json';
      link.href=URL.createObjectURL(blob);document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      dirty=false;$('saved').textContent='已要求下載';announce('請確認草稿已下載。檔案含明文筆記，僅供本機保存。');
    }catch{announce('未匯出。請檢查筆記長度、隱藏控制字元及瀏覽器下載設定。',true);}
  };
  $('load').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0];$('file').value='';if(!file)return;
    const start=++serial;
    try{
      if(file.size>model.limit)throw Error();
      const next=model.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
      if(start!==serial)throw Error();
      if(dirty&&!confirm('匯入將取代尚未匯出的編輯，確定繼續？'))return;
      draft=next;undo=null;dirty=false;reset();$('review').hidden=false;go(0);
      routing.real();$('saved').textContent='已匯入';announce('已匯入 '+rows.length+' 份草稿。正式決定維持原狀。');
    }catch{announce('未匯入，原草稿保留。請核對版本、格式、檔案大小或讀取期間的編輯。',true);}
  };
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
  $('hold').textContent='正式審閱人 '+data.reviewers+' 位　·　草稿無核准效力';
  for(const id of ['mark','batch','filter'])entries(id,model.marks);
  const routing=mountRouting({data,model,node,$,name,read:()=>({draft,index:at}),
    jump:i=>{
      reset();go(i);
      const target=$('decide').hidden?$('mark'):$('decide');
      target.focus({preventScroll:true});$('target').scrollIntoView({block:'start'});
    },
    commit:next=>{
      draft=next;undo=null;changed();selected.clear();$('filter').value='';go(at);
      $('advice').textContent='已記錄處置並更新分派。'+$('advice').textContent;
      $('mark').focus({preventScroll:true});
    }});
  $('batch').value='follow';go(0);$('app').hidden=false;
}
