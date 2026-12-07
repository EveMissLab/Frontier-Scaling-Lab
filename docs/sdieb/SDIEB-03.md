# SDIEB-03｜需求反彈、智能體新需求與飽和反證

- English: Demand Rebound, Agent-Generated Demand and Falsification of Intelligence Saturation
- 作者：Neo.K｜EveMissLab（人機協作研究）
- 日期：2026-12-07（Asia/Taipei）
- 版本：v0.1
- 狀態：條件式形式化、有限合成模型與反證協議；未校準市場需求
- Canonical source: docs/sdieb/SDIEB-03.md
- 父篇：SDIEB-02，commit 1c1883f679545ddce28828eac33b2e92f7f80a77，blob 02c91b821843fcd379af14a80b000fdab0b968c3

## 摘要

SDIEB-02 建立智能自替代的淨高階資源帳本。本篇主動檢驗 SDIEB 的競爭解釋：效率改善是否引發足夠大的新增使用，智能體是否創造新的高價值任務，以及即使需求成長，資本產能是否仍可能擴張得更快。將固定群體節省、同類新增流量、新用途、智能體需求、其他用途與被排擠需求分離；建立抵銷／反彈界、價格彈性的條件模型、算力需求與利用率非等價命題，以及受限智能體工作圖的資源上界。以有限整數與 BigInt 模型交叉驗證，不將合成結果當市場預測。若新增有效需求持續吸收擴張容量，應保留為 SDIEB 強過剩主張的反證。

## 1. 不將效率進步等同需求收縮

能源經濟學的反彈研究指出，效率改善使服務更便宜時，使用量可能增加，抵銷部分資源節省；是否超過全部節省是需經驗證的問題，而非普遍定律 [R1][R2]。IEA 2026 年的 AI 與能源報告將效率、使用擴張及高耗能新用途列為相互作用的不確定因素 [R3]。本文只借用此競爭機制，不直接移植能源部門的反彈係數，也不把電力消耗、推理資源、token 或貨幣收入視為可任意換算。

Acemoglu 與 Restrepo 的自動化及新任務框架主要研究勞動需求 [R4]。本文借用任務替代與任務創生需分列的分析視角，不能將其勞動市場結論直接套用到高階 AI 需求。

區分三個反事實：若沒有替代與效率改善，同期會有多少需求；採用新技術但保持原群體及交付不變時消耗多少；允許價格、用途、採用率及其他市場變動後，實際形成多少需求。只有可信的識別設計才能把第三者與前兩者差異歸因於技術反彈。兩個時點的總量比較不是充分因果證據。

## 2. 同口徑需求抵銷帳本

固定市場、時點、可比較資源池及價格／品質情境。令 $B$ 為固定原任務群體在未替代反事實的高階需求，$A$ 為同一群體在替代路徑的需求，已含 SDIEB-02 的建置、維護及回退。原群體淨節省為 $S=B-A$，可正、零或負。另令 $L$ 為其他既存群體的反事實需求，$D$ 為其中被排擠或消失的需求，$0\leq D\leq L$。

新增需求互斥分為：同類服務增量 $E$、其他人類／組織新用途 $N$、獨立智能體用途 $G$、其餘可適配需求 $T$（例如額外訓練或其他運算）。智能體若只是既有請求的內部子步驟，須計入原請求資源帳本，不能另列 G；智能體新用途需有獨立根任務及授權。共同訓練、維護、跨區域搬移與同一筆任務不得重複歸屬。

$$
Y=E+N+G+T-D,
$$

$$
R_0=B+L,\qquad R_1=A+L+Y,
$$

$$
\Delta R=R_1-R_0=Y-S.
$$

R 是指定價格及服務條件下的資源需求，尚未被容量截斷。固定群體已等價交付是 SDIEB-02 的限定前提；全市場需求仍可能未被服務。E/N/G/T/D 均需可信來源或明示合成情境，不把未授權想像的任務當有效需求。本分解的類別與優先歸屬規則必須預先固定。

**命題 03-A（抵銷與反向超越條件）。** 當 $S>0$，定義淨抵銷係數 $\beta=Y/S$。若 Y<0，總節省加大；Y=0 不抵銷；$0<Y<S$ 部分抵銷；Y=S 完全抵銷；Y>S 則需求高於反事實基線。證明直接由 $\Delta R=Y-S$ 得出。若 $S\leq0$，不定義正節省的反彈率，只報告淨變動。此為帳本結果；只有在 Y 具因果識別時，才可將其中因效率改變的部分稱為因果反彈。其他外生增量不必由效率改善引起。

若 S、Y 只有可信區間 $[s_L,s_U]$、$[y_L,y_U]$，淨變動位於：

$$
\Delta R\in[y_L-s_U,y_U-s_L].
$$

上界小於零才證明需求下降；下界大於零才證明增加；兩端均為零才能確證持平。其餘 UNRESOLVED。此界不假設兩者獨立；若已知聯合約束可另行縮窄，不將未量測值填零，也不把統計置信區間當成必然有效的確定界。正節省本身未確定時，不應強行報告單一反彈率。

## 3. 直接反彈與價格彈性的特殊情境

以同一服務品質及固定人口，令 $q_0,q_1$ 為基準及新使用量，$c_0,c_1$ 為每次服務的資源量，且 $q_0>0$、$0<c_1<c_0$。暫不納入固定建置與新用途：

$$
S=q_0(c_0-c_1),\qquad Y=(q_1-q_0)c_1.
$$

因此 $q_1c_1>q_0c_0$ 當且僅當 $q_1/q_0>c_0/c_1$。每次資源下降十倍時，在此同質特例中，請求量增至十倍恰好抵銷；超過十倍才形成反向超越。若 $c_1=0$，本資源池的需求為零，不能使用除以 c1 的比例；其他資源仍可能增加。參考模型採直接乘積，不作浮點臨界判定。

若另假設固定彈性需求函數 $q(p)=A_0p^{-\varepsilon}$，$A_0>0$、$\varepsilon\geq0$，價格由 $p_0>0$ 降至 $0<p_1<p_0$，令 $e=c_1/c_0$、$r=p_1/p_0$，則

$$
\frac{q_1c_1}{q_0c_0}=er^{-\varepsilon}.
$$

反向超越的條件為

$$
\varepsilon>\frac{\ln(1/e)}{\ln(1/r)}.
$$

只有在價格下降比例等於資源下降比例（r=e）且其他假設不變時，閾值才簡化為彈性大於 1。模型成本下降不必完全轉嫁使用者價格；補貼、訂閱、企業預算、品質改變、容量約束及市場競爭可使兩者分離。此彈性式是條件推導，不估計現實 AI 價格彈性、不宣稱所有 AI 服務具有固定彈性。

## 4. 智能體的新增需求：從任務生成到可持續資源使用

智能體可以提出研究、軟體、模擬、虛擬世界或機器人活動的新任務；提出量不等於執行量，執行量不等於已交付價值，更不等於外部收入。至少分列候選任務、已批准任務、實際執行、已核驗交付、外部付費及內部投入。純內部研究可有重要科學價值及真實算力消耗，即使沒有外部交易；不能因不付費而將其物理消耗填零。反之，內部服務互相計價在合併口徑下不能重複列為外部收入。

對固定根任務數 a、最大每節點新增嘗試數 b、最大深度 d 的有限展開樹，根節點位於深度 0。若重試和子步驟均納入展開限制，總候選嘗試上界為：

$$
N_{tree}=a\sum_{j=0}^{d}b^j.
$$

若當期剩餘可用資源預算為 B，每次已執行嘗試確實消耗同一資源池至少 $m>0$ 單位，且所有執行皆由原子預留或等價權威約束，則

$$
N_{exec}\leq\min(N_{tree},\lfloor B/m\rfloor).
$$

**命題 03-B（受限新需求生成不等於無限有效需求）。** 在上述前提下，即使候選樹很大，本期實際執行量仍受有限資源約束。證明：每層至多為前層 b 倍，求和得樹上界；執行 N 次至少消耗 Nm，不超過 B，得第二上界。此命題只給嘗試數上界，不是可行排程、最終交付量或價值保證；若存在零成本嘗試、額度補充、無界外部資源或漏記重試，不能沿用。若需要多種資源，須分別限制，不能以貨幣預算取代未獲授權的實體容量。實際決策仍需 AIDCC 的六門檻及資源保留。

例如 1 個根任務，每層最多 4 個子嘗試，深度 6，樹上界為 5461；若資源預算 100，每次至少使用 2 單位，實際執行至多 50 次。這不是 50 個成功交付或 50 筆付費訂單。智能體資本、收入與權利未來可能變化，但不能將假設中的自主創收當作已實現市場需求。

## 5. 需求反彈與產能過剩可以同時成立

令 $K_0,K_1>0$ 為兩個可比較情境的有效容量，且各自 R 為需求、交付容量為 $\min(R,K)$。可用於簡化利用率比較：

$$
U_i=\min(R_i,K_i)/K_i.
$$

**命題 03-C（需求成長不保證利用率提高）。** 若 $0<R_0\leq K_0$ 且 $0\leq R_1\leq K_1$，則 $U_1<U_0$ 當且僅當 $R_1/R_0<K_1/K_0$。證明：在未被容量截斷的兩情境，代入 R/K 並交叉相乘。若有供應限制，應直接比較 min 型利用率，另報未滿足需求 $\max(0,R-K)$；不能由已觀測交付量反推完整需求。

設原群體節省 500，其他既存反事實需求 500，基準總需求 1500、容量 2000。若新情境的新增淨需求 Y=700，實際需求為 1700，已超過反事實基線 200；容量若同時擴張至 2500，利用率從 75% 下降至 68%，未使用容量從 500 增至 800。故需求反向超越並不必然否定產能錯配機制；若產能可及時調整、單位收益足夠或轉用有利，亦不必形成經營虧損或金融泡沫。完整資本存量與估值另在 SDIEB-04、05 研究。

高階推理池與一般計算池應分開。若兩池可由可信共同資源量（例如實測同一計量邊界電能）加總，可再比較總量；若不可比較，保留向量。高階推理下降而科學／普通計算增加，是 AIDCC 所關注的用途轉移，不等於整體能源或設備需求必然下降。

## 6. 反證觀測協議

事前註冊市場、期間、基準價格品質、可供容量、既有與新增任務分組、需求估計方法與閾值。固定人類／組織原有任務群體，以配對或允許的實驗分派估計 SDIEB-02 的 S；以價格、可用能力及新用途的變化識別增量需求，保留未購買、未授權、供應受限與外生需求。對自主智能體保存根任務身份、子嘗試／重試關係、資源收據、預算授權、已驗證成果及可歸因的外部交易；合併口徑內部移轉不重複入帳。

建議至少區分三項主張：

1. 固定群體自替代是否確實造成 S>0；
2. 同一期間市場淨需求增量 Y 是否抵銷 S；
3. 在需求、供給與資產可轉用條件下，是否存在持續容量與收益錯配。

若 S 不為正，則該群體的正節省機制不成立；若 Y 持續大於或等於 S，則相對同一反事實的需求收縮主張不成立；若各池可實現需求、收益及適配用途持續吸收新增容量，則該觀測窗內的強過剩主張不成立。若區間交疊、反事實不可識別或容量截斷需求，保留 UNKNOWN。不能把短期新需求反彈判為未來永不飽和，也不能把短期低利用率判為成熟期泡沫。資產估值證據仍需獨立。

## 7. 有限參考模型及測試

下方模型限定合成非負整數資源量，每欄至多一百萬，普通已解碼資料。flow 對固定群體、其他既存群體及互斥新增類別記帳；輸入不提供完整市場因果資料，故 offsetClass 只是條件抵銷分類。bound 接收可信有號區間。direct 使用固定單位乘積；不執行彈性估計。agentBound 用 BigInt 計算樹上界；agentBook 是同期間單一交付付費制的合成帳本，外部收入只記已付費交付，內部移轉分列；不含跨期預付款、訂閱、廣告、退款或複雜會計。所有執行、收入、授權均是假資料，不是真實 Agent 調用或商業活動。

```javascript
const fields=["baseFixed","actualFixed","baseRest","lostRest","direct","newHuman","agent","other","capacityBase","capacityActual"];
function eq(a,b){if(a!==b)throw Error("ASSERT "+String(a)+" != "+String(b))}

function nat(x,max=1000000){return Number.isSafeInteger(x)&&x>=0&&x<=max}

function rec(x,ks){return x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.prototype.hasOwnProperty.call(x,k))}

function sign(x){return x<0?"SHRINK":x>0?"GROW":"FLAT"}

function classify(s,y){
  if(s<=0)return "NO_POSITIVE_SAVING";
  if(y<0)return "AMPLIFIED_SAVING";
  if(y===0)return "NO_OFFSET";
  if(y<s)return "PARTIAL_OFFSET";
  if(y===s)return "FULL_OFFSET";
  return "BACKFIRE";
}

function flow(x){
  if(!rec(x,fields)||!fields.every(k=>nat(x[k]))||x.lostRest>x.baseRest||x.capacityBase===0||x.capacityActual===0)return {status:"INVALID_OR_UNKNOWN"};
  const s=x.baseFixed-x.actualFixed;
  const y=x.direct+x.newHuman+x.agent+x.other-x.lostRest;
  const base=x.baseFixed+x.baseRest,actual=x.actualFixed+x.baseRest-x.lostRest+x.direct+x.newHuman+x.agent+x.other;
  const servedBase=Math.min(base,x.capacityBase),servedActual=Math.min(actual,x.capacityActual);
  return {status:"KNOWN",saving:s,offset:y,base,actual,delta:actual-base,direction:sign(actual-base),
    offsetClass:classify(s,y),slackBase:Math.max(0,x.capacityBase-base),slackActual:Math.max(0,x.capacityActual-actual),
    unmetBase:Math.max(0,base-x.capacityBase),unmetActual:Math.max(0,actual-x.capacityActual),
    utilizationDirection:sign(servedActual*x.capacityBase-servedBase*x.capacityActual)};
}

function signed(x){return Number.isSafeInteger(x)&&Math.abs(x)<=1000000}

function interval(x){return Array.isArray(x)&&x.length===2&&signed(x[0])&&signed(x[1])&&x[0]<=x[1]}

function bound(s,y){
  if(!interval(s)||!interval(y))return {status:"INVALID_OR_UNKNOWN"};
  const lo=y[0]-s[1],hi=y[1]-s[0];
  return {status:"KNOWN",lo,hi,direction:hi<0?"SHRINK":lo>0?"GROW":lo===0&&hi===0?"FLAT":"UNRESOLVED"};
}

function direct(q0,q1,c0,c1){
  if(![q0,q1,c0,c1].every(x=>nat(x))||q0===0||c0===0||c1>=c0)return {status:"INVALID_OR_UNKNOWN"};
  const saving=q0*(c0-c1),offset=(q1-q0)*c1,actual=q1*c1;
  return {status:"KNOWN",saving,offset,actual,direction:sign(actual-q0*c0),offsetClass:classify(saving,offset)};
}

function agentBound(roots,branch,depth,resourceBudget,minPerAttempt){
  if(!nat(roots)||!nat(branch,16)||!nat(depth,16)||!nat(resourceBudget)||!nat(minPerAttempt)||minPerAttempt===0)return {status:"INVALID_OR_UNKNOWN"};
  const b=BigInt(branch);let layer=BigInt(roots),tree=layer;
  for(let i=0;i<depth;i++){layer*=b;tree+=layer}
  const quota=BigInt(resourceBudget)/BigInt(minPerAttempt);
  return {status:"KNOWN",tree:String(tree),upper:Number(tree<quota?tree:quota)};
}

function agentBook(x){
  const k=["proposed","authorized","executed","delivered","externalPaid","externalReceipts","internalTransfers","resourceUsed"];
  if(!rec(x,k)||!k.every(y=>nat(x[y]))||x.authorized>x.proposed||x.executed>x.authorized||x.delivered>x.executed||x.externalPaid>x.delivered||
     (x.externalPaid===0&&x.externalReceipts>0)||(x.externalPaid>0&&x.externalReceipts===0)||(x.executed===0&&x.resourceUsed>0))return {status:"INVALID_OR_UNKNOWN"};
  return {status:"KNOWN",delivered:x.delivered,externalPaid:x.externalPaid,externalRevenue:x.externalReceipts,internalTransfers:x.internalTransfers,resourceUsed:x.resourceUsed};
}

function fixture(){return {baseFixed:1000,actualFixed:500,baseRest:500,lostRest:0,direct:100,newHuman:100,agent:50,other:0,capacityBase:2000,capacityActual:2500}}

function tests(){
  const counts={flow:0,interval:0,direct:0,agentBound:0,agentBook:0,scenarios:0,invalid:0},b=fixture();
  // Independent per-unit construction and cross-product utilization comparison.
  for(let bf=0;bf<=4;bf++)for(let af=0;af<=4;af++)for(let br=0;br<=3;br++)for(let lost=0;lost<=br;lost++)
  for(let d=0;d<=2;d++)for(let n=0;n<=2;n++)for(let a=0;a<=2;a++)for(const k0 of [1,5,20])for(const k1 of [1,5,20]){
    const x={baseFixed:bf,actualFixed:af,baseRest:br,lostRest:lost,direct:d,newHuman:n,agent:a,other:1,capacityBase:k0,capacityActual:k1};
    const v=flow(x),old=[...Array(bf).fill(1),...Array(br).fill(1)],now=[...Array(af).fill(1),...Array(br-lost).fill(1),...Array(d).fill(1),...Array(n).fill(1),...Array(a).fill(1),1];
    eq(v.base,old.length);eq(v.actual,now.length);eq(v.delta,v.offset-v.saving);eq(v.direction,sign(now.length-old.length));
    eq(v.slackActual,Array(k1).fill(0).slice(now.length).length);eq(v.unmetActual,now.slice(k1).length);
    const u0=old.slice(0,k0).length*k1,u1=now.slice(0,k1).length*k0;eq(v.utilizationDirection,sign(u1-u0));counts.flow++;
  }
  // Enumerate every integer realization in the two independent intervals.
  for(let sl=-3;sl<=3;sl++)for(let sh=sl;sh<=3;sh++)for(let yl=-3;yl<=3;yl++)for(let yh=yl;yh<=3;yh++){
    const v=bound([sl,sh],[yl,yh]),z=[];
    for(let s=sl;s<=sh;s++)for(let y=yl;y<=yh;y++)z.push(y-s);
    eq(v.lo,Math.min(...z));eq(v.hi,Math.max(...z));eq(v.direction,z.every(x=>x<0)?"SHRINK":z.every(x=>x>0)?"GROW":z.every(x=>x===0)?"FLAT":"UNRESOLVED");counts.interval++;
  }
  for(let q0=1;q0<=12;q0++)for(let q1=0;q1<=24;q1++)for(let c0=1;c0<=8;c0++)for(let c1=0;c1<c0;c1++){
    const v=direct(q0,q1,c0,c1),old=Array(q0).fill(c0).reduce((a,b)=>a+b,0),now=Array(q1).fill(c1).reduce((a,b)=>a+b,0);
    eq(v.actual,now);eq(v.direction,sign(now-old));eq(v.offset-v.saving,now-old);counts.direct++;
  }
  // Enumerate full attempt trees by level, then consume one minimum-cost unit per attempt.
  for(let r=0;r<=3;r++)for(let b=0;b<=4;b++)for(let d=0;d<=4;d++)for(let budget=0;budget<=20;budget++)for(let c=1;c<=4;c++){
    const v=agentBound(r,b,d,budget,c);let level=Array(r).fill(1),all=level.slice();
    for(let j=0;j<d;j++){level=level.flatMap(()=>Array(b).fill(1));all.push(...level)}
    let spent=0,admitted=0;for(const _ of all){if(spent+c>budget)break;spent+=c;admitted++}
    eq(v.tree,String(all.length));eq(v.upper,admitted);counts.agentBound++;
  }
  for(let proposed=0;proposed<=4;proposed++)for(let authorized=0;authorized<=proposed;authorized++)for(let executed=0;executed<=authorized;executed++)
  for(let delivered=0;delivered<=executed;delivered++)for(let paid=0;paid<=delivered;paid++){
    const v=agentBook({proposed,authorized,executed,delivered,externalPaid:paid,externalReceipts:paid*3,internalTransfers:99,resourceUsed:executed*7});
    eq(v.status,"KNOWN");eq(v.externalRevenue,paid*3);eq(v.resourceUsed,executed*7);counts.agentBook++;
  }
  const cases=[
    [b,-250,"PARTIAL_OFFSET","SHRINK"],
    [{...b,direct:350},0,"FULL_OFFSET","SHRINK"],
    [{...b,agent:500},200,"BACKFIRE","SHRINK"],
    [{...b,agent:1500},1200,"BACKFIRE","GROW"],
    [{...b,actualFixed:1000},250,"NO_POSITIVE_SAVING","SHRINK"],
    [{...b,direct:0,newHuman:0,agent:0,lostRest:100},-600,"AMPLIFIED_SAVING","SHRINK"],
    [{...b,direct:0,newHuman:0,agent:0},-500,"NO_OFFSET","SHRINK"]
  ];
  for(const [x,delta,c,u] of cases){const v=flow(x);eq(v.delta,delta);eq(v.offsetClass,c);eq(v.utilizationDirection,u);counts.scenarios++}
  const counter=flow({...b,agent:500});eq(counter.actual,1700);eq(counter.slackActual,800);eq(counter.slackBase,500);counts.scenarios++;
  eq(flow({...b,capacityActual:1}).unmetActual,1249);counts.scenarios++;
  eq(direct(1000,10000,10,1).offsetClass,"FULL_OFFSET");counts.scenarios++;
  eq(direct(1000,10001,10,1).offsetClass,"BACKFIRE");counts.scenarios++;
  eq(direct(1000,20000,10,0).direction,"SHRINK");counts.scenarios++;
  eq(agentBound(1,4,6,100,2).tree,"5461");eq(agentBound(1,4,6,100,2).upper,50);counts.scenarios++;
  const max=agentBound(1000000,16,16,1000000,1);eq(max.upper,1000000);counts.scenarios++;
  eq(agentBook({proposed:100,authorized:20,executed:10,delivered:9,externalPaid:0,externalReceipts:0,internalTransfers:1000,resourceUsed:400}).externalRevenue,0);counts.scenarios++;
  for(const x of [null,{...b,baseFixed:null},{...b,lostRest:501},{...b,capacityActual:0},{...b,agent:-1},{...b,direct:1.5},{...b,extra:1}]){eq(flow(x).status,"INVALID_OR_UNKNOWN");counts.invalid++}
  for(const a of [[null,[0,1]],[[1,0],[0,1]],[Array(2),[0,1]],[[0,1],[0,NaN]]]){eq(bound(...a).status,"INVALID_OR_UNKNOWN");counts.invalid++}
  for(const a of [[0,1,2,1],[1,1,0,0],[1,1,2,2],[1,-1,2,1]]){eq(direct(...a).status,"INVALID_OR_UNKNOWN");counts.invalid++}
  for(const a of [[1,4,6,100,0],[1,17,6,100,1],[1,4,17,100,1],[1,4,6,null,1]]){eq(agentBound(...a).status,"INVALID_OR_UNKNOWN");counts.invalid++}
  const z={proposed:4,authorized:3,executed:2,delivered:1,externalPaid:1,externalReceipts:10,internalTransfers:20,resourceUsed:4};
  for(const x of [null,{...z,authorized:5},{...z,executed:4},{...z,delivered:3},{...z,externalPaid:2},{...z,externalPaid:0},{...z,externalReceipts:0},{...z,resourceUsed:null}]){eq(agentBook(x).status,"INVALID_OR_UNKNOWN");counts.invalid++}
  return counts;
}

console.log(tests());
```

| 測試類型 | 通過分組案例 |
| --- | ---: |
| 需求帳本與利用率逐單位核對 | 60750 |
| 不確定區間完整整數補全 | 784 |
| 直接反彈與資源乘積對照 | 10800 |
| 有限智能體展開及預算上界 | 8400 |
| 任務交付、外部收入與內部移轉 | 126 |
| 合成正反情境及邊界 | 15 |
| 非法／缺失資料拒絕 | 27 |
| 合計 | 80902 |

逐單位帳本、完整區間補全、直接乘積比較與顯式有限樹展開用來交叉核對。固定情境包括部分、完全、超額抵銷、無正節省、負增量、零高階資源路徑、需求增加而利用率降低、容量不足、有限樹遠大於可執行額度，以及內部移轉不產生外部收入。分組測試可能重疊，不是市場預測精度、真實模型評測或智能體創收的實證。

## 8. 研究邊界與下一輪

本輪自主選用同質資源池、互斥流量分類、固定同品質對照、簡化價格彈性特例、有限樹及正資源下界。未量測真實需求彈性、智能體收入、算力容量、金融估值或反事實因果；未修改 FSL 引擎、觀測資料或 AIDCC Runtime。所有推論均以明列前提為限；本篇未完成系統性文獻審查。

下一輪 SDIEB-04：算力資本存量、折舊、供應滯後與產能錯配。將需求反彈與高階算力轉用、裝機到可交付容量的差異、投資時滯、設備經濟壽命及資本承諾耦合，建立動態產能壓力及不過剩的反例。

## 9. 來源

- [R1] Sorrell, S. (2009). Jevons' Paradox revisited: The evidence for backfire from improved energy efficiency. Energy Policy, 37(4), 1456–1469. https://doi.org/10.1016/j.enpol.2008.12.003
- [R2] Sorrell, S., Dimitropoulos, J., & Sommerville, M. (2009). Empirical estimates of the direct rebound effect: A review. Energy Policy, 37(4), 1356–1371. https://doi.org/10.1016/j.enpol.2008.11.026
- [R3] IEA (2026). Key Questions on Energy and AI, Executive summary. https://www.iea.org/reports/key-questions-on-energy-and-ai/executive-summary
- [R4] Acemoglu, D., & Restrepo, P. (2019). Automation and New Tasks: How Technology Displaces and Reinstates Labor. Journal of Economic Perspectives, 33(2), 3–30. https://doi.org/10.1257/jep.33.2.3 。勞動需求研究的類比，不是 AI 算力需求的實證。
- [R5] SDIEB-00～02 固定版本：https://github.com/EveMissLab/Frontier-Scaling-Lab/tree/1c1883f679545ddce28828eac33b2e92f7f80a77/docs/sdieb
- [R6] AIDCC-00～12 固定結案版本：https://github.com/EveMissLab/EveComputeField/tree/b52fc0845c8fde0d30cd093864dcd3150713e4c1/research/AIDCC

**智能不只會消除舊問題，也會創造新問題；真正的產業極限，並不在於能夠提出多少問題，而在於多少問題能持續轉化為有價值、可交付且可負擔的計算需求。**
