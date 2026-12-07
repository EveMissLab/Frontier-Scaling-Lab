# SDIEB-06｜按需智能激發原理：最低充分能力、升階保留與高階智能的彈性供應

- English: On-Demand Intelligence Intensity Principle — Sufficient Capability Routing, Escalation Reservations and Elastic Supply
- 作者：Neo.K｜EveMissLab（人機協作研究）
- 日期：2026-12-07（Asia/Taipei）
- 版本：v0.1
- 狀態：條件式形式化、有限合成排程與反例；非真實模型路由或 ASI 實證
- Canonical source: docs/sdieb/SDIEB-06.md
- 父篇：SDIEB-05，commit a3f4e54f0d81e8370bea3862b56c3f7a6a705111，blob b26f82495ea20e12939ac1c7754ae5c6d5862da0

## 摘要

SDIEB-00～05 研究成熟智能需求、能力自替代、需求反彈、產能時滯及金融壓力。本文正式建立候選產業轉型原理：最高可用智能不必在每次服務中完整啟用，而應以任務的交付契約、技術充分性、授權、風險、期限、成本及保留資源決定最低必要投入。區分直接低階、直接高階、有界驗證級聯及拒絕；建立含高階回退的成本上界、冷啟動與保留費用、全部可能升階的最壞容量，以及低階試行與安全交付的權威分離。有限整數模型以獨立笛卡兒枚舉及所有選中級聯的回退子集檢查批次准入。這是一種服務配置原理，不是對 ASI 存在、能力可任意升降、模型權重修改或產業泡沫可消除的宣告。

## 1. 核心原理與研究定位

**按需智能激發原理（On-Demand Intelligence Intensity Principle, ODIIP）**：在已批准的任務、品質、風險、時限及權限下，應允許使用最低充分的能力路徑；只有較低投入不能可靠滿足契約、已核定的額外價值需要更強能力，或有界試行必須回退時，才在有權且有資源的前提下使用更高階智能。這是候選服務政策，而非要求所有問題先經低階嘗試，也不是以最低智能等級取代經濟與安全判斷。

智能能力、推理強度、執行算力、模型常駐狀態及服務價格是不同維度。可以透過不同模型、同一模型的受支持推理配置、專門能力庫、確定性程式與工具組合建立多種路徑。這不保證同一模型能在所有能力維度連續變強，也不把普通計算等同 ASI。未來若 ASI 真正存在，ASI 級服務只是最高可用候選之一；當前不存在本文驗證過的 ASI。

| 路徑 | 定義 | 服務約束 |
| --- | --- | --- |
| L | 直接較低階路徑 | 已證明在指定契約下充分 |
| H | 直接較高階路徑 | 已證明充分；若低階不合格、時限緊迫或直接高階更有利，可直接使用 |
| C | 低階安全試行、獨立驗證、必要時一次高階回退 | 須證明試行安全、驗證有效且回退可行 |
| A | 暫不准入／停止／另行授權 | 不把未交付冒充成功 |

模型級聯與動態模型路由已有 FrugalGPT、RouteLLM 等研究 [R1][R2]；ServerlessLLM 研究模型載入與冷啟動的服務工程問題 [R3]。本文不宣稱路由、級聯或按需載入本身為新創。其研究增量是把這些機制與 SDIEB 的成熟智能自替代、產能壓力以及 AIDCC 的契約、硬門檻、資源租約與安全退出連接，尤其區分平均消耗與最壞保留容量。

## 2. 最低充分路徑與安全試行的區別

沿用 SDIEB-01 的 P/F/U 技術證據。直接交付只接受 P，F 或 U 不可直接當作充分。另設安全試行資格：即使低階完整交付充分性未知，若其試行本身經批准、無不可接受副作用，且獨立驗證器能可靠判斷可交付結果，才可考慮 C。試行資格不等同最終結果資格。已確證不充分的低階候選 F 在本輪不進入級聯。未知授權、資料權利或驗證器本身的可信性不能藉升階消除。

每次請求須綁定同一意圖、資料版本、可用資源、證據與風險門檻。L/H 的 P 是方案有資格，不保證每一次結果成功；最終輸出仍須經適用證據核對。對 C：

- 低階結果經獨立驗證 PASS 且仍有效，直接交付並不再啟動高階。
- 若結果未通過，但屬事前允許的 RETRY（可修復且未發生授權或安全失效），且高階路徑仍有資格、保留及預算，才升階一次。
- STOP 包括權限撤銷、驗證權威失效、超限、不可接受副作用或其他不可繼續情況；即使 H 很強也必須停止。高階再次失敗不無限重試。

下方有限模型的 common 與 verify 是受信外部聚合門檻，low/high 為完整方案充分性，probe 為安全試行資格，三值旗標皆為假資料，不替代 AIDCC-01 六門檻、AIDCC-12 ExecutionEnvelope、簽章、資料權威及實際租約。trace 只模擬選定模式的分支及再次准入旗標，不能直接用於執行任意程式。

## 3. 含驗證、升階與保留的成本臨界條件

固定同一已批准請求及交付要求。令 $l$ 為低階嘗試完整增量成本上界（含路由、驗證、必要清理），$h$ 為完整高階路徑成本上界（含冷啟動、載入、計算、驗證及清理），$r_C,r_H$ 為級聯與直接高階各自必須支付的保留／調度費上界。令 $p_U$ 為在指定條件下高階實際啟動機率的可信上界。

$$
C_C^{max}=l+r_C+h,\qquad
E[C_C]\leq l+r_C+p_Uh.
$$

此界不要求不同請求獨立；只要求每個請求的上界對所選部署及分布仍有效。若沒有可信 p 上界，可用 1 作保守機率上界，但不能宣稱節省。保留費即使未升階亦需入帳，禁止把閒置成本移出帳本；共享固定資本及保留成本須依一致方法分攤、避免重複。若高階直接成本只有上界，也不能用兩個上界的大小證明真實期望節省。

**命題 06-A（保守成本節省充分條件）。** 設直接高階完整增量成本的可信下界為 $H_L$。若等價交付、風險及證據要求已獨立證實，且

$$
l+r_C+p_Uh<H_L,
$$

則級聯的期望成本上界嚴格小於直接高階成本下界。證明由期望上界與下界傳遞性得出。若高階執行成本固定為 h，直接高階保留費固定為 r_H，則條件簡化為 $l+r_C-r_H<(1-p_U)h$。若 $h>0$，可得相應的機率門檻；h=0 時直接比較成本，禁止除以零。若兩路徑實際交付率不同，不能以少交付換取成本優勢；須比較同一完成服務、失敗補償、風險及時間口徑。本輪程式只比較給定成本的合成上界，不測真實機率、交付率或經濟效益。

期望可負擔與最壞可負擔亦不同。請求的硬預算應覆蓋所有獲准分支的最大支出；若預算不足以覆蓋完整回退，不能因預期成功率高便批准 C。若時間不容許低階嘗試加高階回退，即使級聯期望更便宜，也須直接選擇合格 H 或 A。

## 4. 平均激發率不等於峰值保留

對已批准的有限批次，每個請求 i 的方案預留低階資源時間窗 $L_i$、高階資源時間窗 $H_i$。直接 H 與級聯 C 都必須保留相應高階窗；L/A 不保留。各窗以固定離散時隙表示，本輪每請求使用一個對應池的容量單位，沒有可拆分或跨節點拓撲要求。對任何時隙 t：

$$
\sum_i [t\in L_i]\leq K_L(t),\qquad
\sum_i [t\in H_i]\leq K_H(t).
$$

另要求各方案的最壞成本不超各自預算，合計最壞成本不超整批預算，且所有允許分支在期限內。冷啟動與最壞執行時間必須已包含於保留窗；如升階更早或更晚，實際派送不得超出預留，應在可行時等待固定時隙或重新取得授權。本文不假設任意搶占或無成本模型載入。

**命題 06-B（全回退保留的容量充分性）。** 若上述時間窗、資源份額、最壞執行上界有效，且保留由單一原子權威管理，不存在未入帳共享瓶頸，則任意 C 回退子集的高階實際需求皆不超過已保留容量。證明：每個高階實際活動窗是其保留窗的子集，逐時隙求和不會增大。成本同理，任意分支的總支出不超各方案最壞成本之和。此命題不是保證每次交付成功，也不證明沒有保留的其他資源可安全超賣。真實共因故障、逾期、GPU 顯存、互連與熱限制須分別保留。

對四個相同級聯，若各高階啟動機率上界 20%，期望啟動次數至多 0.8；但所有四個同時回退仍可能發生。即使假定獨立，該事件機率不為零。若要求最壞容量保證，就必須為四個高階窗保留資源，而非只保留 0.8。若選擇概率性容量服務，則需明示排隊、超時、聯合分布、相關尾風險、服務等級與接受的拒絕率；本輪不實作或宣稱其安全。

只有在確認任務不再需要高階回退且先前活動已真正靜止、相關授權及交易允許釋放後，才可讓保留資源轉供其他用途。不能因低階返回 PASS 就假設所有背景程序已終止；AIDCC-09 的 STOPPING／quiescence 與 AIDCC-12 的跨世代繫結缺口仍須實際閉合。

## 5. 有限批次路由與常駐成本

選定每批最多四個已登錄請求，每個候選模式為 A/C/H/L，時間窗固定六個時隙且同時到達。L/H 於第 0 時隙開始，C 的高階保留窗緊接低階最壞窗之後。兩池容量每時隙至多四單位；本輪各請求使用相同資源份額，保留費對 H/C 相同。成本與預算用整數合成貨幣，pUpper 以千分率表示。以期望上界乘以 1000 避免浮點比較。

准入不是交付成功率。參考目標先最大化獲准嘗試的請求數，再最小化期望成本上界、最壞總成本，最後按固定 ASCII 模式字串消除平手。等權請求與固定菜單是本輪自主選擇，不代表實際客戶優先權、服務品質或社會價值。風險、授權、時限、個別與總預算都是硬門檻，不用低價抵銷。低階直接 P 且最有利時選 L；即使 L 尚未知，只能在安全試行與可驗證且保留的回退條件下選 C；高階直接更有利或必須時選 H。不能滿足時選 A。

**命題 06-C（有限菜單准入最優性）。** 在上述固定菜單、已核定資料、固定排程及目標下，完整枚舉所有合法模式組合後，取字典序目標最優者，即為此有限問題的最優解。證明：每個請求最多四種模式，有限乘積最多 $4^4$ 組，所有可行者都經枚舉，選擇最優值即得。剪去已超容量或非負最壞預算的前綴不會排除任何可行延伸。此結論不包含變動時隙排程、任意模型集合、跨主機資源、真正最小充分能力或市場全域最優。

常駐、暖備與冷啟動是另一決策。暖備需要顯存、電力、維護與機會成本；冷啟動需要載入、網路、時間與失效風險。比較不同策略時應各自核定最壞時限、額度、完整期間固定成本及變動成本，再比較相同服務品質的現金流，不能只比較 GPU 的實際推理時間。若最高階設備待命期間可安全執行其他可搶占用途，仍要有可信終止上界及保留資源，不得以背景運算干擾緊急升階。SDIEB-07 將研究這一轉用問題。本輪未模擬模型載入、預熱策略、排隊分布或實體 GPU。

## 6. 合成案例及反證觀測

固定單請求：低階完整交付未知 U、安全試行 P、高階充分 P、共同門檻及驗證 P；低階成本 2，高階成本 10，H/C 保留費均為 1，低階最壞 1 時隙、高階最壞 2 時隙，期限 4、預算 20，回退機率上界 20%。

| 方案 | 期望成本上界 | 最壞成本 | 最壞時隙 | 高階保留 |
| --- | ---: | ---: | ---: | --- |
| H | 11 | 11 | 2 | [0,2) |
| C | 5 | 13 | 3 | [1,3) |
| L | 不准入 | 不准入 | 不准入 | 無 |

此合成案例選 C；硬預算降至 12 或期限降至 2 則選 H。回退機率上界升至 100%，C 成本上界高於 H；若低階直接充分且成本不變，改選 L；若驗證或授權未知，不能用級聯繞過。四個相同請求且兩池每時隙容量 4、總預算 52 時，全部選 C，期望成本上界合計 20（四個 H 為 44），最壞成本 52（四個 H 為 44），仍需四個高階保留份額。若高階每時隙容量只有 1，在本輪固定時間窗配置中只能准入一個 C 或 H；不宣稱重新排程後仍然只能處理一個。

正式觀測須保存：任務契約、模型與工具版本、充分性及安全試行資格、實際驗證錯誤、回退原因及比例校準、冷暖啟動時間分布、峰值與相關回退、保留與釋放時間、實際支出與資本機會成本、用戶交付率、未准入任務、同品質比較及失效後重驗。若級聯增加失敗率、尾延遲、全部成本或資源保留機會成本，或高階直接服務反而更便宜，應保留反例而不是強制降階。若新增需求吸收節省容量，不能由按需激發推論市場需求必然下降。

## 7. 有限可重播模型

以下程式在隔離 JavaScript 環境實際執行。輸入是普通已嚴格解碼合成資料；旗標、成本、時間、機率及容量不是可信外部權威的實測值。solve 在固定菜單內枚舉；oracle 以獨立四狀態笛卡兒掃描核對最優目標。trace 不調用模型、不驗證輸出內容、不派送工作或發放保留，只檢查條件分支。threshold 比較固定合成成本的期望上界，非估計實際回退率。所有整數中間量在安全整數範圍。未知或非法資料拒絕；技術 U 與缺少欄位不等同零成本。

```javascript
const T=6,G=["P","F","U"],MODES=["A","C","H","L"];
const keys=["id","common","low","high","probe","verify","lowCost","highCost","reserve","lowTime","highTime","pUpper","deadline","budget"];
function eq(a,b){if(a!==b)throw Error("ASSERT "+String(a)+" != "+String(b))}

function nat(x,max=1000000){return Number.isSafeInteger(x)&&x>=0&&x<=max}

function rec(x,ks){return x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.prototype.hasOwnProperty.call(x,k))}

function dense(a,n){return Array.isArray(a)&&a.length===n&&Array.from({length:n},(_,i)=>Object.prototype.hasOwnProperty.call(a,i)).every(Boolean)}

function valid(q){
 return rec(q,keys)&&typeof q.id==="string"&&/^[a-z][a-z0-9-]{0,31}$/.test(q.id)&&
 ["common","low","high","probe","verify"].every(k=>G.includes(q[k]))&&
 ["lowCost","highCost","reserve","budget"].every(k=>nat(q[k]))&&nat(q.pUpper,1000)&&
 ["lowTime","highTime","deadline"].every(k=>nat(q[k],T)&&q[k]>0);
}

function plans(q){
 if(!valid(q))return null;
 const a=[{mode:"A",low:[],high:[],worst:0,expected1000:0}];
 if(q.common!=="P"||q.verify!=="P")return a;
 const span=(s,n)=>Array.from({length:n},(_,i)=>s+i);
 function put(mode,low,high,worst,expected1000,time){
   if(time<=q.deadline&&worst<=q.budget)a.push({mode,low,high,worst,expected1000});
 }
 if(q.low==="P")put("L",span(0,q.lowTime),[],q.lowCost,1000*q.lowCost,q.lowTime);
 if(q.high==="P")put("H",[],span(0,q.highTime),q.highCost+q.reserve,1000*(q.highCost+q.reserve),q.highTime);
 if(q.low!=="F"&&q.high==="P"&&q.probe==="P")
   put("C",span(0,q.lowTime),span(q.lowTime,q.highTime),q.lowCost+q.highCost+q.reserve,
     1000*(q.lowCost+q.reserve)+q.pUpper*q.highCost,q.lowTime+q.highTime);
 return a.sort((x,y)=>x.mode<y.mode?-1:x.mode>y.mode?1:0);
}

function better(a,b){
 return b===null||a.admitted>b.admitted||(a.admitted===b.admitted&&(a.expected1000<b.expected1000||
  (a.expected1000===b.expected1000&&(a.worst<b.worst||(a.worst===b.worst&&a.code<b.code)))));
}

function caps(a){return dense(a,T)&&a.every(v=>nat(v,4))}

function solve(qs,lowCap,highCap,budget){
 if(!Array.isArray(qs)||qs.length>4||!dense(qs,qs.length)||!qs.every(valid)||new Set(qs.map(q=>q.id)).size!==qs.length||
   !caps(lowCap)||!caps(highCap)||!nat(budget,4000000))return {status:"INVALID_OR_UNKNOWN"};
 const ordered=qs.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const menus=ordered.map(plans),L=Array(T).fill(0),H=Array(T).fill(0);
 let best=null;
 function visit(i,selected,n,expected,worst){
   if(i===ordered.length){
     const x={admitted:n,expected1000:expected,worst,code:selected.map(p=>p.mode).join(""),lowReserved:L.slice(),highReserved:H.slice(),assignments:selected.map((p,j)=>({id:ordered[j].id,mode:p.mode}))};
     if(better(x,best))best=x;return;
   }
   for(const p of menus[i]){
     if(worst+p.worst>budget||p.low.some(t=>L[t]>=lowCap[t])||p.high.some(t=>H[t]>=highCap[t]))continue;
     for(const t of p.low)L[t]++;for(const t of p.high)H[t]++;
     visit(i+1,[...selected,p],n+(p.mode==="A"?0:1),expected+p.expected1000,worst+p.worst);
     for(const t of p.low)L[t]--;for(const t of p.high)H[t]--;
   }
 }
 visit(0,[],0,0,0);return {status:"KNOWN",...best};
}

function oracle(qs,lc,hc,budget){
 const Q=qs.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0),candidates=[];
 for(let i=0;i<4**Q.length;i++){
   let z=i,ok=true,w=0,e=0,n=0,code="",L=Array(T).fill(0),H=Array(T).fill(0);
   for(const q of Q){
     const m=MODES[z%4];z=Math.floor(z/4);code+=m;if(m==="A")continue;
     const useL=m==="L"||m==="C",useH=m==="H"||m==="C",end=(useL?q.lowTime:0)+(useH?q.highTime:0);
     if(q.common!=="P"||q.verify!=="P"||end>q.deadline||(m==="L"&&q.low!=="P")||
       (useH&&q.high!=="P")||(m==="C"&&(q.probe!=="P"||q.low==="F"))){ok=false;break}
     const cw=(useL?q.lowCost:0)+(useH?q.highCost+q.reserve:0);
     if(cw>q.budget){ok=false;break}w+=cw;n++;
     e+=1000*((useL?q.lowCost:0)+(useH?q.reserve:0))+(m==="C"?q.pUpper:m==="H"?1000:0)*q.highCost;
     for(let t=0;t<T;t++){if(useL&&t<q.lowTime)L[t]++;if(useH&&t>=(m==="C"?q.lowTime:0)&&t<end)H[t]++}
   }
   if(ok&&w<=budget&&L.every((v,t)=>v<=lc[t])&&H.every((v,t)=>v<=hc[t]))candidates.push({n,e,w,code});
 }
 candidates.sort((a,b)=>b.n-a.n||a.e-b.e||a.w-b.w||(a.code<b.code?-1:a.code>b.code?1:0));
 return candidates[0];
}

function trace(mode,lowLive,highLive,lowResult,highResult){
 if(!MODES.includes(mode)||!G.includes(lowLive)||!G.includes(highLive)||!["PASS","RETRY","STOP"].includes(lowResult)||!["PASS","STOP"].includes(highResult))return {status:"INVALID_OR_UNKNOWN"};
 if(mode==="A")return {status:"ABSTAIN",low:0,high:0};
 if(mode==="H")return highLive==="P"?{status:highResult==="PASS"?"DELIVER":"STOP",low:0,high:1}:{status:"STOP",low:0,high:0};
 if(lowLive!=="P")return {status:"STOP",low:0,high:0};
 if(lowResult==="PASS")return {status:"DELIVER",low:1,high:0};
 if(mode==="C"&&lowResult==="RETRY"&&highLive==="P")return {status:highResult==="PASS"?"DELIVER":"STOP",low:1,high:1};
 return {status:"STOP",low:1,high:0};
}

function threshold(l,h,p,reserveLow=0,reserveHigh=0){
 if(![l,h,reserveLow,reserveHigh].every(x=>nat(x))||!nat(p,1000))return "INVALID_OR_UNKNOWN";
 const direct=1000*(h+reserveHigh),cascade=1000*(l+reserveLow)+p*h;
 return cascade<direct?"STRICT_SAVING_BOUND":cascade===direct?"TIE_BOUND":"NO_CERTIFIED_SAVING";
}

function fixture(id="a"){return {id,common:"P",low:"U",high:"P",probe:"P",verify:"P",lowCost:2,highCost:10,reserve:1,lowTime:1,highTime:2,pUpper:200,deadline:4,budget:20}}

function tests(){
 const c={gates:0,threshold:0,batch:0,permutation:0,branches:0,peak:0,scenario:0,invalid:0},q=fixture(),cap=Array(T).fill(4);
 for(const common of G)for(const low of G)for(const high of G)for(const probe of G)for(const verify of G){
   const p=plans({...q,common,low,high,probe,verify}),m=p.map(x=>x.mode);
   const safe=common==="P"&&verify==="P";
   eq(m.includes("A"),true);eq(m.includes("L"),safe&&low==="P");eq(m.includes("H"),safe&&high==="P");eq(m.includes("C"),safe&&low!=="F"&&high==="P"&&probe==="P");c.gates++;
 }
 // Discrete fallback counts over a 10-request batch independently check cost identity.
 for(let l=0;l<=8;l++)for(let h=0;h<=10;h++)for(let g=0;g<=10;g++)for(let rl=0;rl<=2;rl++)for(let rh=0;rh<=2;rh++){
   let a=0,b=0;for(let i=0;i<10;i++){a+=l+rl;if(i<g)a+=h;b+=h+rh}
   eq(threshold(l,h,100*g,rl,rh),a<b?"STRICT_SAVING_BOUND":a===b?"TIE_BOUND":"NO_CERTIFIED_SAVING");c.threshold++;
 }
 let seed=20261207;function rand(n){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)%n}
 for(let i=0;i<768;i++){
   const Q=Array.from({length:rand(5)},(_,j)=>({...fixture("q"+j),common:G[rand(3)],low:G[rand(3)],high:G[rand(3)],probe:G[rand(3)],verify:G[rand(3)],lowCost:rand(5),highCost:rand(12),reserve:rand(3),lowTime:1+rand(3),highTime:1+rand(3),deadline:1+rand(T),pUpper:rand(1001),budget:rand(25)}));
   // Also include batches with many eligible plans, rather than mostly hard-gate failures.
   if(i%2===0)for(const a of Q){a.common="P";a.verify="P";a.high="P";a.probe="P";a.low=i%4===0?"P":"U"}
   const lc=Array.from({length:T},()=>rand(5)),hc=Array.from({length:T},()=>rand(5)),b=rand(60),v=solve(Q,lc,hc,b),o=oracle(Q,lc,hc,b);
   eq(v.admitted,o.n);eq(v.expected1000,o.e);eq(v.worst,o.w);eq(v.code,o.code);c.batch++;
   eq(JSON.stringify(solve(Q.slice().reverse(),lc,hc,b)),JSON.stringify(v));c.permutation++;
   // Enumerate all possible high-fallback subsets of selected C plans. Every realization fits the reserved slots.
   const chosen=v.assignments.map(a=>({q:Q.find(b=>b.id===a.id),mode:a.mode}));
   const k=chosen.filter(a=>a.mode==="C").length;
   for(let mask=0;mask<2**k;mask++){
     let j=0,used=Array(T).fill(0),cost=0;
     for(const a of chosen){const p=a.q,m=a.mode;if(m==="A")continue;
       if(m==="L"||m==="C")cost+=p.lowCost;
       if(m==="H"||m==="C")cost+=p.reserve;
       if(m==="H"||(m==="C"&&((mask>>j)&1))){cost+=p.highCost;let start=m==="C"?p.lowTime:0;for(let t=start;t<start+p.highTime;t++)used[t]++}
       if(m==="C")j++;
     }
     eq(used.every((x,t)=>x<=v.highReserved[t]&&x<=hc[t]),true);eq(cost<=v.worst&&cost<=b,true);c.peak++;
   }
 }
 for(const m of MODES)for(const l of G)for(const h of G)for(const o of ["PASS","RETRY","STOP"])for(const f of ["PASS","STOP"]){
   const x=trace(m,l,h,o,f);
   const low=m==="L"||m==="C"?Number(l==="P"):0;
   const high=Number(h==="P"&&(m==="H"||(m==="C"&&l==="P"&&o==="RETRY")));
   eq(x.low,low);eq(x.high,high);
   eq(x.status,m==="A"?"ABSTAIN":(low&&o==="PASS")||(high&&f==="PASS")?"DELIVER":"STOP");c.branches++;
 }
 const v=solve([q],cap,cap,20);eq(v.code,"C");eq(v.expected1000,5000);eq(v.worst,13);c.scenario++;
 eq(solve([q],cap,cap,12).code,"H");c.scenario++;
 eq(solve([{...q,deadline:2}],cap,cap,20).code,"H");c.scenario++;
 eq(solve([{...q,high:"U"}],cap,cap,20).code,"A");c.scenario++;
 eq(solve([{...q,low:"P"}],cap,cap,20).code,"L");c.scenario++;
 eq(solve([{...q,pUpper:1000}],cap,cap,20).code,"H");c.scenario++;
 eq(solve([{...q,probe:"U"}],cap,cap,20).code,"H");c.scenario++;
 const qs=["a","b","c","d"].map(id=>fixture(id)),v4=solve(qs,cap,cap,52);
 eq(v4.code,"CCCC");eq(v4.expected1000,20000);eq(v4.worst,52);eq(Math.max(...v4.highReserved),4);c.scenario++;
 const scarce=solve(qs,cap,Array(T).fill(1),52);eq(scarce.admitted,1);eq(scarce.code,"AAAC");c.scenario++;
 eq(solve(qs,cap,Array(T).fill(0),52).admitted,0);c.scenario++;
 eq(trace("C","P","U","RETRY","PASS").status,"STOP");c.scenario++;
 eq(trace("C","P","P","STOP","PASS").high,0);c.scenario++;
 for(const x of [null,{...q,id:["a"]},{...q,pUpper:1001},{...q,lowTime:0},{...q,high:"yes"},{...q,highCost:null},{...q,extra:1}]){eq(plans(x),null);c.invalid++}
 for(const [Q,L,H,b] of [[[q,q],cap,cap,20],[Array(1),cap,cap,20],[[q],Array(T),cap,20],[[q],cap,cap,-1],[[q],cap,cap,null]]){eq(solve(Q,L,H,b).status,"INVALID_OR_UNKNOWN");c.invalid++}
 eq(trace("C","P","P","U","PASS").status,"INVALID_OR_UNKNOWN");c.invalid++;
 eq(threshold(1,2,null),"INVALID_OR_UNKNOWN");c.invalid++;
 return c;
}

console.log(tests());
```

| 測試類型 | 通過分組案例 |
| --- | ---: |
| 三值資格門檻窮舉 | 243 |
| 回退成本與逐請求枚舉 | 9801 |
| 有限批次配置與獨立笛卡兒掃描 | 768 |
| 請求順序不變性 | 768 |
| 條件升階與停止分支 | 216 |
| 全回退子集容量及最壞預算 | 797 |
| 合成正反情境 | 12 |
| 非法與未知輸入 | 14 |
| 合計 | 12619 |

所有選中的級聯均枚舉回退／不回退的全部子集，檢查高階保留及最壞支出。不以平均啟動率代替峰值；固定種子批次樣本與分組測試可能重疊，非全部系統狀態空間、獨立市場實驗或模型安全認證。

## 8. 研究邊界與下一輪

本輪自主採用兩個資源池、固定六時隙、最多四個同時到達請求、一次高階回退、等權准入及保守上界。不使用真實 LLM、不測 ASI、不執行模型冷啟動、不估計真實市場需求及財務效益。既有 FSL 觀測引擎、AIDCC Runtime 與其他倉庫未修改。真實硬門檻、聯合尾風險、動態排程、租約、統一執行封套、版本撤銷及安全釋放均需後續工程。ODIIP 的有效性需對照直接高階、直接低階及混合方案的同品質端到端結果，不能把理論上界當實測節省率。

下一輪 SDIEB-07：算力資產轉生與智能計算供應商。將既有高階服務資源分為必要待命、一般智能服務、具技術相容性的通用計算與不可經濟轉用資產；研究 AIDCC 介面、適配成本、可搶占性、機會成本及剩餘價值，在不破壞升階保留的前提下比較繼續、轉用與退出，保留不適配及無需求反例。

## 9. 來源

- [R1] Chen, L., Zaharia, M., & Zou, J. (2024). FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance. Transactions on Machine Learning Research. https://mlanthology.org/tmlr/2024/chen2024tmlr-frugalgpt/ 。模型近似與級聯背景；特定實驗成本結果不外推至 ASI。
- [R2] Ong, I., et al. (2025). RouteLLM: Learning to Route LLMs from Preference Data. ICLR 2025. https://proceedings.iclr.cc/paper_files/paper/2025/hash/5503a7c69d48a2f86fc00b3dc09de686-Abstract-Conference.html 。學習式模型路由背景。
- [R3] Fu, Y., et al. (2024). ServerlessLLM: Low-Latency Serverless Inference for Large Language Models. OSDI 2024, 135–153. https://www.usenix.org/conference/osdi24/presentation/fu 。模型載入、遷移及啟動排程背景。
- [R4] SDIEB-00～05 固定版本：https://github.com/EveMissLab/Frontier-Scaling-Lab/tree/a3f4e54f0d81e8370bea3862b56c3f7a6a705111/docs/sdieb
- [R5] AIDCC-00～12 固定結案版本（重點 01、03、07、09、10、12）：https://github.com/EveMissLab/EveComputeField/tree/b52fc0845c8fde0d30cd093864dcd3150713e4c1/research/AIDCC

本文未完成系統性文獻審查；不主張全球首創或保證可化解產業泡沫。

**最高智能的價值，不必由它每一刻都在運作來證明，而應由它在真正需要時能可靠地抵達，以及它讓其餘時刻不必付出最高智能的代價來衡量。**
