// Wall clock and fixture clock are intentionally separate. No browser storage or API calls.
export function deadlineClient({data,model,node,$,name,read,jump},directory,routingModel,exampleDirectory,deadlineModel){
  const H=3600000,base=Date.parse('2026-12-15T01:00:00Z');
  const live=deadlineModel(data,directory,model,routingModel);
  const demo=deadlineModel(data,exampleDirectory(directory.creators),model,routingModel);
  const testDraft=model.blank();
  const production={m:live,w:null,dirty:false},exercise={m:demo,w:null,dirty:false};
  let sample=false,elapsed=0,last=Date.now(),version=0,selection=null;
  const current=()=>sample?exercise:production;
  const draft=()=>sample?testDraft:read().draft;
  const now=()=>sample?base+elapsed*H:(last=Math.max(last,Date.now()));
  const actor=id=>id==='editor'?'編輯佇列':id==='final'?'最終裁決':id?.slice(9)||'暫停';
  const role={text:'文案',rights:'使用權',fidelity:'獨立譯審',editor:'編輯'};
  const verb={accept:'接手',forward:'轉交',return:'退回審閱',note:'附註'};
  const status={ready:'處理中',warning:'即將到期',editor:'編輯處理',final:'最終裁決',paused:'暫停'};
  const message=(text,bad=false)=>{$('timeMessage').textContent=text;$('timeMessage').className=bad?'error':'';};
  function change(owner,w,dirty=true){owner.w=w;owner.dirty=dirty;version++;}
  function labels(v){
    const c=v.counts;
    $('timeSummary').textContent=(sample?'演練　':'')+'計時 '+(v.items.length-c.paused)+'　逾期 '+v.overdue+'　待裁決 '+c.final;
    $('timeMode').textContent=sample?'回正式進度':'試跑 72 小時';
    $('timeMode').setAttribute('aria-pressed',String(sample));
    $('timing').classList.toggle('exercise',sample);
    $('timeScope').textContent=sample?'隔離演練 · 進度 +'+elapsed+' 小時，臺北 '+demo.taipei(v.as_of):
      v.batch?'本機協作 · 臺北 '+live.taipei(v.as_of)+' · 批次 '+v.batch.slice(0,8):
      '正式名冊 · '+v.unassigned+' 項待處理，'+v.waiting+' 項等前置，'+v.unstarted+' 項可計時';
    $('timeDemo').hidden=!sample;
    for(const b of $('timeDemo').querySelectorAll('[data-hour]'))b.disabled=Number(b.dataset.hour)<=elapsed;
    $('timeSetup').hidden=sample||!!v.batch;
    $('timeStart').disabled=!v.unstarted;
    $('timeSave').disabled=!v.batch;
    $('timeSave').textContent=sample?'匯出演練檔':'匯出協作檔';
    $('timeLoad').textContent=sample?'合併演練檔':'載入或合併協作檔';
    $('timePending').textContent=current().dirty?'尚未匯出':'';
    $('timeOpen').hidden=!v.batch;
    $('timeHint').textContent=v.batch?
      '到期前 '+v.limits.warn+' 小時提醒，滿 '+v.limits.hours+' 小時交編輯，再過 '+v.limits.grace+' 小時交最終裁決。轉交不延長期限。':
      '僅已指派的工作能開始計時。已有同批協作檔時請直接載入。沒有合格人選時，可先試跑演練。';
    $('timeStats').replaceChildren();
    for(const [k,label] of [['ready','處理中'],['warning','提醒中'],['editor','編輯佇列'],['final','最終裁決'],['paused','暫停']]){
      const cell=node('div',undefined,'stat '+k);
      cell.append(node('small',label),node('b',c[k]));$('timeStats').append(cell);
    }
  }
  function display(v){
    const filter=$('timeWho'),prior=filter.value;
    const options=[['','所有負責人'],['editor','編輯佇列'],['final','最終裁決'],
      ...[...new Set(v.items.map(t=>t.actor).filter(Boolean))].sort().map(id=>[id,actor(id)])];
    if(filter.options.length!==options.length||options.some(([id],i)=>id!==filter.options[i]?.value)){
      filter.replaceChildren(...options.map(([key,title])=>new Option(title,key)));
      if(options.some(([id])=>id===prior))filter.value=prior;
    }
    const list=v.items.filter(t=>(!filter.value||filter.value===t.lane)&&
      (!$('timeRole').value||t.role===$('timeRole').value)&&(!$('timeLate').checked||t.overdue));
    $('timeCount').textContent='顯示 '+list.length+' / '+v.items.length;
    const body=$('timeList');
    const focusKey=body.contains(document.activeElement)?document.activeElement.dataset.key:null;
    body.replaceChildren();
    if(!list.length)body.append(node('p','沒有符合的計時工作。'));
    for(const t of list){
      const row=data.rows.find(r=>r.slot===t.slot),line=node('div',undefined,'clockRow');
      const title=node('div');title.append(node('strong',name(row)),node('small',role[t.role]+' · '+model.actions[t.action]));
      const who=node('div');who.append(node('span',actor(t.lane)),node('small',
        t.actor&&t.lane!==t.actor?'原審 '+actor(t.actor):t.accepted?'已接手':'尚未接手'));
      const time=node('div');
      time.append(node('b',(t.overdue?'逾期 · ':'')+(t.overdue&&t.status==='warning'?'已退回':status[t.status]),
        t.overdue?'late':'onTime'),node('small',t.due===null?'已用 '+Math.floor(t.elapsed/60000)+' 分鐘':live.taipei(t.due)+' 到期'));
      const btn=node('button',t.history.length?'紀錄 '+t.history.length+' · 處理':'查看與交接');
      btn.dataset.key=t.key;btn.setAttribute('aria-label',name(row)+' '+model.actions[t.action]+' 查看與交接');
      btn.onclick=()=>openCase(t.key);
      line.append(title,who,time,btn);body.append(line);
      if(t.key===focusKey)btn.focus({preventScroll:true});
    }
  }
  function refresh(){
    try{
      if(production.w){
        const next=live.sync(production.w,read().draft,last=Math.max(last,Date.now()));
        if(next.periods.length!==production.w.periods.length)change(production,next);
      }
      const owner=current(),v=owner.m.inspect(owner.w,draft(),now());
      labels(v);display(v);
      if($('timeMessage').dataset.stale){delete $('timeMessage').dataset.stale;message('');}
    }catch{
      $('timeOpen').hidden=true;$('timeSave').disabled=true;$('timeStart').disabled=true;
      $('timeSummary').textContent='時程待核對';$('timeMessage').dataset.stale='1';
      message('目前的分派或筆記無法通過檢查。請先核對草稿，原協作紀錄保留。',true);
    }
  }
  function openCase(key){
    const owner=current(),v=owner.m.inspect(owner.w,draft(),now()),t=v.items.find(i=>i.key===key);
    if(!t)return;
    selection={key,from:t.lane,version,level:t.level,slot:t.slot};
    $('handoffTitle').textContent=(sample?'演練 · ':'')+name(data.rows.find(r=>r.slot===t.slot));
    $('handoffInfo').textContent=model.actions[t.action]+' · '+actor(t.lane)+(t.due?' · '+live.taipei(t.due)+' 到期':' · 已暫停');
    $('handoffHistory').replaceChildren();
    for(const e of t.history){
      $('handoffHistory').append(node('p',live.taipei(e.at)+'　'+actor(e.from)+' · '+verb[e.verb]+(e.reason?'\n'+e.reason:'')));
    }
    const actions=t.lane===t.actor&&t.actor?[...(t.accepted?[]:['accept']),'note','forward']:
      t.lane==='editor'?['note','forward','return']:['note','return'];
    $('handoffVerb').replaceChildren(...actions.map(a=>new Option(verb[a],a)));
    $('handoffActions').hidden=!t.actor;$('handoffApply').hidden=!t.actor;
    $('handoffReason').value='';$('handoffError').textContent='';
    $('handoffJump').hidden=sample;$('handoff').showModal();
  }
  $('handoffCancel').onclick=()=>$('handoff').close();
  $('handoffJump').onclick=()=>{
    $('handoff').close();jump(data.rows.findIndex(r=>r.slot===selection.slot));
  };
  $('handoffApply').onclick=()=>{
    const owner=current(),s=selection,at=now();
    try{
      const row=owner.m.inspect(owner.w,draft(),at).items.find(t=>t.key===s.key);
      if(version!==s.version||row.level!==s.level||row.lane!==s.from)throw Error();
      const w=owner.m.act(owner.w,draft(),s.key,s.from,$('handoffVerb').value,$('handoffReason').value.trim(),at);
      change(owner,w);$('handoff').close();refresh();message('已記錄工作交接。請另行匯出協作進度。');
    }catch{
      $('handoffError').textContent='未變更。接手請留空理由，其他動作需填寫理由。若工作已升級，請重新開啟。';
    }
  };
  $('handoffVerb').onchange=()=>{$('handoffError').textContent='';};
  $('timeStart').onclick=()=>{
    if(sample||production.w)return;
    try{
      const id=[...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join('');
      const limits={hours:$('workHours').valueAsNumber,warn:$('warnHours').valueAsNumber,grace:$('graceHours').valueAsNumber};
      change(production,live.start(draft(),now(),id,limits));refresh();message('計時已開始。請將同一份協作檔交給參與者。');
    }catch{message('未開始。請核對分派及整數時數，提醒須早於期限。',true);}
  };
  function resetSample(){
    elapsed=0;change(exercise,demo.start(testDraft,base,'1'.repeat(32)),false);
  }
  function resetFilters(){
    $('timeWho').value='';$('timeRole').value='';$('timeLate').checked=false;
  }
  $('timeMode').onclick=()=>{
    sample=!sample;if(sample&&!exercise.w)resetSample();
    resetFilters();version++;refresh();message('');
  };
  for(const b of $('timeDemo').querySelectorAll('[data-hour]'))b.onclick=()=>{
    elapsed=Number(b.dataset.hour);version++;refresh();message('');
  };
  $('timeReset').onclick=()=>{
    if(exercise.dirty&&!confirm('重設會清除尚未匯出的演練紀錄。確定重設？'))return;
    resetSample();resetFilters();refresh();message('');
  };
  for(const id of ['timeWho','timeRole','timeLate'])$(id).onchange=refresh;
  $('timeSave').onclick=()=>{
    const owner=current();
    try{
      const body=owner.m.serialize(owner.w,draft(),now());
      const a=node('a');a.download='ASIRight-P5G-'+(sample?'simulation-':'work-')+owner.w.batch.slice(0,10)+'.json';
      a.href=URL.createObjectURL(new Blob([body],{type:'application/json'}));document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);owner.dirty=false;refresh();
      message('已要求下載，請確認檔案。協作檔含交接理由，與工作草稿分開保存。');
    }catch{message('無法匯出，請檢查工作狀態。',true);}
  };
  $('timeLoad').onclick=()=>$('timeFile').click();
  $('timeFile').onchange=async()=>{
    const file=$('timeFile').files[0];$('timeFile').value='';if(!file)return;
    const owner=current(),before=version;
    try{
      if(file.size>owner.m.limit)throw Error();
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      if(before!==version)throw Error();
      const at=now(),next=owner.m.parse(raw,draft(),at),old=owner.w;
      const combined=old?owner.m.merge(old,next,draft(),at):next;
      change(owner,combined,!!old&&(owner.dirty||old.events.length!==combined.events.length));
      refresh();message(old?'合併完成，重複事件已略過。':'已載入協作檔。');
    }catch(e){
      const why=e.message.startsWith('協作紀錄衝突')?e.message:'請核對批次、分派、格式與時點。演練須先前進至相應時間。';
      message('未載入，現有紀錄保留。'+why,true);
    }
  };
  window.addEventListener('beforeunload',e=>{
    if(production.dirty||exercise.dirty){e.preventDefault();e.returnValue=true;}
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  setInterval(()=>{if(!sample&&production.w&&!document.hidden)refresh();},30000);
  $('timing').ontoggle=refresh;
  return {refresh};
}
