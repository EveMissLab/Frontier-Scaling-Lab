// The sample directory changes the display only. It never enters a draft or ticket.
export function routingClient({data,model,node,$,name,read,jump,commit},directory,routingModel,exampleDirectory){
  const real=routingModel(data,directory,model);
  const demo=routingModel(data,exampleDirectory(directory.creators),model);
  const role={text:'文案',rights:'使用權',fidelity:'英譯語義',editor:'編輯'};
  const action={text:'文案',rights:'使用權',fidelity:'獨立譯審',recommend:'收錄建議',changes:'退修',
    withdraw:'撤回',revoke:'取消授權',reopen:'重開',resolve:'例外處理',parent:'繁中建議'};
  const reason={vacancy:'缺審閱人',independent:'缺獨立譯審資格',conflict:'作者迴避',capacity:'已滿額',
    adjudicate:'提請裁決',supplement:'待補件',incomplete:'缺擬辦意見或理由',prerequisite:'缺前置決定或不適用',
    closed:'本版已停用',parent_hold:'繁中建議失效'};
  let preview=false,active=null;
  function refresh(){
    const {draft,index}=read(),item=draft.items[index];
    $('decide').hidden=!['escalate','follow'].includes(item.mark);
    $('sample').setAttribute('aria-pressed',String(preview));
    $('sample').textContent=preview?'返回正式名冊':'試算模擬名冊';
    $('flow').classList.toggle('preview',preview);
    $('tasks').replaceChildren();$('issues').replaceChildren();
    let p;
    try{p=(preview?demo:real).plan(draft);}catch{
      $('routingTotal').textContent='暫停試算，請檢查筆記中的控制字元';
      $('scope').textContent='無有效分派結果';return;
    }
    const {assigned,waiting,escalated}=p.counts;
    $('routingTotal').textContent=(preview?'模擬　':'')+'已分派 '+assigned+'　待處理 '+escalated+'　等前置 '+waiting;
    $('scope').textContent=preview?'模擬人選 · 僅供試算，沒有實際指派':
      '正式名冊 '+directory.reviewers.length+' 人 · 每人最多 '+p.capacity+' 項 · 只在本機排程';
    for(const group of p.exceptions){
      const badge=node('span',role[group.role]+' · '+reason[group.reason]+' × '+group.slots.length);
      badge.title=group.slots.join(' / ');$('issues').append(badge);
    }
    for(const [i,r] of data.rows.entries()){
      const card=node('section',undefined,'taskCard'),button=node('button',name(r)+'　↗');
      button.setAttribute('aria-label','處理 '+name(r));
      button.onclick=()=>{preview=false;refresh();jump(i);};
      card.append(button);
      const list=p.tasks.filter(t=>t.slot===r.slot);
      if(!list.length)card.append(node('p','本版已建議收錄，發布仍鎖定。'));
      for(const t of list){
        const line=node('div',undefined,'task '+t.state);
        const status=t.actor||reason[t.reason]||'等前置';
        line.append(node('span',action[t.action]),node('b',status));card.append(line);
        if(t.requires.length)card.append(node('small','待 '+t.requires.map(a=>action[a]).join('、')));
      }
      $('tasks').append(card);
    }
  }
  $('sample').onclick=()=>{preview=!preview;refresh();};
  $('flow').ontoggle=()=>{if(!$('flow').open&&preview){preview=false;refresh();}};
  $('decide').onclick=()=>{
    const {draft,index}=read();
    try{active={draft:model.serialize(draft),index};}catch{
      $('advice').textContent='筆記含無法匯出的字元，請修正後再處置。';return;
    }
    $('caseName').textContent=name(data.rows[index])+' · '+model.marks[draft.items[index].mark];
    $('caseNote').textContent=draft.items[index].note||'尚未記錄理由';
    $('rationale').value='';$('outcome').value='';$('decisionError').textContent='';
    $('decision').showModal();
  };
  $('cancelDecision').onclick=()=>$('decision').close();
  $('confirmDecision').onclick=()=>{
    const {draft,index}=read();
    try{
      if(index!==active.index||model.serialize(draft)!==active.draft)throw Error();
      const next=real.resolve(draft,data.rows[index].slot,$('outcome').value,$('rationale').value);
      $('decision').close();preview=false;commit(next);
    }catch{
      $('decisionError').textContent='未變更。請選擇處置、填寫理由，且合併後的筆記須在 2,000 字元內。';
    }
  };
  $('decision').onclose=()=>{active=null;$('rationale').value='';$('caseNote').textContent='';};
  return {refresh,real:()=>{preview=false;refresh();}};
}
