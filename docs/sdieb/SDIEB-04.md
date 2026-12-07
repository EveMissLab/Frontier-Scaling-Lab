# SDIEB-04｜算力資本存量、折舊、供應滯後與產能錯配

- English: Compute Capital Stock, Depreciation, Delivery Lags and Capacity Mismatch
- 作者：Neo.K｜EveMissLab（人機協作研究）
- 日期：2026-12-07（Asia/Taipei）
- 版本：v0.1
- 狀態：條件式理論、有限合成模型與反例；未校準真實設備或市場
- Canonical source: docs/sdieb/SDIEB-04.md
- 父篇：SDIEB-03，commit df3b1ffe8fa9ad6347f344acf66cbc2ccf3814f2，blob c599239292ffc188ada9ed8d45a93f86b8c50a1b

## 摘要

SDIEB-03 證明在明示條件下需求增長與利用率下降可以同時發生。本篇將算力供給由靜態容量擴張為具世代、交付時滯、技術適配、共享基礎設施及資產價值的動態資本存量。提出既有不可取消承諾造成的滯後供給、同一設備跨用途配置不得重複計算，以及帳面價值不能單獨決定設備繼續使用、轉用或退出的三項條件命題。以有限交付帳本、兩世代雙用途分配與保守價值區間進行交叉驗證。研究不是對任何 AI 公司、晶片、折舊率或股票的預測。

## 1. 資本存量並非單一算力數字

資本同時具有財富與生產服務兩種角色。OECD 資本衡量手冊區分資本價值、生產服務、折舊及淘汰 [R1]。經典 time-to-build 研究也將建造新生產資本所需多期時間列為模型核心 [R2]。IEA 對資料中心及電力的研究指出實體電網與連接限制會影響設施擴張 [R3][R4]。本文借用這些既有概念建立智能成熟期的資產錯配假說，不主張投資時滯或折舊概念為新創。

| 狀態 | 衡量對象 |
| --- | --- |
| 訂購與在建存量 | 已承諾但尚未投入服務的設備與設施 |
| 實體設備存量 | 已交付、尚未退役的設備世代數量 |
| 技術可用容量 | 通過特定工作負載能力、精度、軟體及授權要求的服務量 |
| 實際可調度容量 | 在電力、冷卻、網路、資料、可用時間及租約下可交付的服務量 |
| 財務資產價值 | 帳面值、市價、經濟價值與殘值，各自採適用口徑 |

裝機不等於可使用，滿載也不等於盈利。新世代加速器對某些負載效率較高，舊世代未必全面失去功能；不可由設備年齡、模型名稱或原始 FLOPS 直接判定所有用途的價值。名義資源不同，需按用途及版本實測能力。電力限制的量綱應以同一期間的功率及時間／能量約束處理；以下有限分配模型只考察固定單一時間窗的整數功率配額，不代表全年能源量。

## 2. 投資交付時滯與不可立即收縮的供給

令 $N_{g,t}$ 為期初已交付且尚未退役的世代 g 設備數，$J_{g,t+1}$ 為下一期交付數，$D_{g,t}$ 為期初設備中本期退役數：

$$
N_{g,t+1}=N_{g,t}-D_{g,t}+J_{g,t+1}.
$$

不允許退役數超過已有存量，新增後立刻退役須另列事件。交付量由以往承諾、施工、驗收、供應與取消條件決定，而非當期新訂單本身。實際項目應分別追蹤訂金、可取消訂單、已下不可取消承諾、在建工程、驗收與正式上線；不應把所有公告計畫當作已裝機，也不應把所有訂單金額當成已支付現金。

本輪使用兩世代 legacy/frontier、固定三期交付期的簡化隊列。期初 pending=(下一期到貨數、下下期到貨數)，本期新訂單於第三期到貨；每期轉移先處理期初退役，再接收已到期交付，將隊列前移，新訂單加入尾端。所有既有承諾假定不可取消且準時交付，新訂單只增加 frontier，未建模付款分期、延期、轉售或違約。此是研究反例，不是實際採購規則。

**命題 04-A（零新訂單不推出零新增存量）。** 若 $J_{g,t+1}>D_{g,t}$，即使 t 期所有新訂單為零，該世代下一期實體存量仍增加。證明由存量方程相減即可。既有到貨承諾可使需求修正與供給調整存在時間差。只有當舊承諾取消、延期、退役、轉用或其他條件抵銷新增供給時，此壓力才可能消失；命題不推出可用容量必然增長，因資源瓶頸、效率與資格可能同時變動。

固定合成案例：legacy 每台高階服務容量 2，frontier 每台 5；不考慮共享瓶頸，設備未退役，期初 legacy=4、frontier=2，舊訂單下兩期分別到貨 3、2 台。當期起停止所有新訂單：

| 期 | legacy | frontier | 高階容量 | 高階需求 | 高階利用率 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 | 4 | 2 | 18 | 12 | 66.67% |
| 1 | 4 | 5 | 33 | 14 | 42.42% |
| 2 | 4 | 7 | 43 | 16 | 37.21% |

需求仍增加，但歷史交付使容量增加得更快。本例為無共享瓶頸的高階單用途反事實；非企業歷史數據、實際交付時間或預測。若新需求或適配用途能吸收新增產能，則不能由時滯推出泡沫。

## 3. 設備世代、技術適配與共享瓶頸

對固定時間窗的用途 j（H 高階、O 其他合格運算），令 $a_{g,j}$ 為已確認每台設備的服務量，$x_{g,j}$ 為分配設備數。不同用途的服務單位可以不同，不能相加成通用算力。對每個世代：

$$
\sum_j x_{g,j}\leq N_g,\qquad x_{g,j}\in\mathbb Z_{\geq0}.
$$

若某用途已確證不支援，禁止分配，而不是只計零產出卻保留准入；未知相容性須保留 UNKNOWN 並另行查證。簡化固定功率需求 $w_g>0$ 與總配額 W：

$$
\sum_{g,j}w_g x_{g,j}\leq W.
$$

用途 j 的交付上限 $K_j(x)=\sum_g a_{g,j}x_{g,j}$，實際交付 $z_j=\min(R_j,K_j(x))$。這是可完全分割的同用途需求、已知能力及無其他瓶頸的特例；不同工作可能需要緊耦合叢集、特定精度、記憶體、資料權利及跨域傳輸。本輪不假定所有 GPU 都能執行科學 HPC，也不認定跨用途切換無成本。分配假設已完成必要適配，真實轉用要計切換時間、驗證、工程投資及停機成本，見第 5 節及 SDIEB-07。

令 $K_H^{only}$ 為不配置 O 時 H 的最大可交付容量，$K_O^{only}$ 類似。它們是互斥的單用途參考上限，不是同時可交付量；實際高階交付除以高階單用途上限只能作為參考壓力指標，不等於設備實際利用率。必須另報設備活動／閒置、實際分配、未交付需求與功率餘額。

**命題 04-B（跨用途容量不可重複使用）。** 在同一時間窗，若一個設備不能同時完整服務兩種用途，且共享容量受上述約束，則單用途最大值之組合未必可共同達成。反例：一台同時適配 H、O 的設備，對各用途單獨容量皆為正；兩者最大值分別需要完整占用該設備，因此不可同時達成。這也適用於共享電力、冷卻與互連。故轉用不創造免費的額外物理算力，而是重新選擇可行配置。

## 4. 產能配置與經營壓力

有限模型對兩種用途各設服務單位收入 $p_j$、活動設備單期可避免成本 $c_g$、不隨本期配置變化的固定負擔 F。候選分配的期間餘額：

$$
\Pi(x)=\sum_j p_j z_j-\sum_{g,j}c_g x_{g,j}-F.
$$

在固定需求及價格下，先滿足硬相容性與功率約束，再最大化期間貢獻（扣固定負擔前），平手取較低功率，再取固定迴圈順序首次出現的解。允許閒置，不為追求利用率而強迫負貢獻運算。這是單一公司、單期、固定價格、全數服務已售、未計新增轉換費及跨期影響的合成模型，不代表市場均衡或完整企業現金流；固定負擔也不等同資本折舊。

合成配置：legacy 4 台，每台 H/O 能力 2/4、功率 2、活動成本 1；frontier 2 台，每台 H/O 能力 5/3、功率 3、活動成本 2。H/O 需求 8/16，單位收入 3/2，共享功率配額 14，固定負擔 10。

| 方案 | H 交付 | O 交付 | 扣固定負擔前貢獻 | 期間餘額 |
| --- | ---: | ---: | ---: | ---: |
| 只有 H 需求 | 8 | 0 | 20 | 10 |
| H 與 O 均有需求 | 8 | 16 | 48 | 38 |

混合最優將兩台 frontier 分給 H，四台 legacy 分給 O。只有 H 的需求情境中，多數設備可以閒置。這不是轉用獲利的實證：兩情境的 O 需求是假設，需事先證明需求存在；若轉換成本高、O 不相容或電力不足，便可能無法取得上述貢獻。所有設備仍可能在零需求情境閒置，而固定負擔依然存在。

## 5. 折舊、技術淘汰、經濟價值與退出

設備帳面折舊是會計計量；實體磨耗是服務能力或可用時間的變化；經濟淘汰涉及替代設備、需求、能源成本、軟體相容性及預期未來淨現金流的變化。三者必須分開記錄。通用資料中心基礎設施與專用加速器亦可能具有不同年齡、適配範圍及剩餘價值。本文不採任何實際折舊年限，也不將會計帳面零值解釋為實體容量零或經濟價值零。

對同一資產、同一決策時點及完整可比較權利，令三個候選策略為繼續 keep、轉用 convert、退出 exit。各策略的未來增量折現價值示意為：

$$
V_s=-I_s+\sum_{\tau=1}^{H}\frac{CF_{s,\tau}}{(1+\rho)^\tau}+\frac{RV_s}{(1+\rho)^H}.
$$

I 是從現在起的增量改造／退場支出（可依時程納入現金流）；CF 需涵蓋能源、維護、驗證、資料遷移、停機、合約、替換及其他增量成本；RV 為期末可實現殘值。歷史不可回收支出不再計入增量決策；若資產出售可回收價值，必須在退出或機會成本口徑中計入一次，避免重複。稅、帳面折舊相關稅盾及債務條款若影響未來現金流，不能忽略。固定負擔仍存在時退出價值亦可能為負。折現率、情境與期限必須一致，不以帳面值代替現金流。

**命題 04-C（保守策略支配與帳面值非決定性）。** 若同一決策時點有可信區間 $V_s\in[L_s,U_s]$，且某策略的下界嚴格高於其他所有已列可行策略的上界，則在區間假設下該策略嚴格優於所列其他策略。證明由不等式傳遞性。若區間交疊、相接或必要策略未知，本文保守返回 UNRESOLVED。區間只是假定的完整增量估計，非可信證據時不得宣稱經濟優勢；未納入策略可能推翻局部最優。

例如合成 keep=[5,8]、convert=[10,12]、exit=[0,4]，轉用嚴格支配；若 keep=[5,12] 則無法判定嚴格支配。相同歷史帳面值不妨礙未來現金流不同。若設備不適配 O 或缺乏付費需求，轉用也可能劣於退出。此框架保留回收、出售、再配置、退役等選項，不將 AIDCC 視為必然救活所有設備的技術。

## 6. 反證與正式觀測需求

應逐資產世代與地區建立訂單、已承諾支出、交付驗收、可取消條件、裝機、通電、可用時間、技術能力、授權、實際調度與退役帳本，分開登錄帳面值、市場殘值、經濟壽命與能源成本。產能需求比較應連接 SDIEB-01～03 的同品質有效需求、必要高階比例與反彈情境，保留供應受限、未知及缺乏適配需求。金融估值不可直接從裝機閒置推出。

若既有訂單可取消、延遲或轉用；若退役或資源瓶頸抵銷新增容量；若需求或有利的適配用途吸收新增供給；若額外收入足以覆蓋資本負擔，則相應強過剩主張不成立。若只觀察名義裝機增長、未接電或一次低利用率，不能確證成熟期泡沫。經濟壓力與資本承諾傳導留待 SDIEB-05。

## 7. 有限參考模型與驗證

以下 JavaScript 採已核定合成整數，advance 與 solve 的範圍不同：前者允許最多一百萬台每世代的存量與兩格承諾隊列，後者僅接受每世代最多六台，以窮舉整數配置。第 2 節容量示例為獨立帳本，並未將七台 frontier 傳入 solve。資源與價格是合成單位，技術不支援以已核定零能力表示，未知拒絕。decision 只比較完整已給定的有號價值區間，不自行計算 NPV 或預測殘值；null 表示未知。逐台三狀態列舉以不同實作核對聚合配置，並用固定種子檢查擴張功率額度的弱單調性。普通資料假定已嚴格解碼，未實作真實交易、租約或資源認證。

```javascript
function eq(a,b){if(a!==b)throw Error("ASSERT "+String(a)+" != "+String(b))}

function nat(x,max=1000000){return Number.isSafeInteger(x)&&x>=0&&x<=max}

function rec(x,keys){return x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(x,k))}

function pair(x,max){return Array.isArray(x)&&x.length===2&&nat(x[0],max)&&nat(x[1],max)}

function advance(s,e){
  if(!rec(s,["legacy","frontier","pending"])||!nat(s.legacy)||!nat(s.frontier)||!pair(s.pending,1000000)||
     !rec(e,["retireLegacy","retireFrontier","order"])||!Object.values(e).every(x=>nat(x))||
     e.retireLegacy>s.legacy||e.retireFrontier>s.frontier||
     s.frontier-e.retireFrontier+s.pending[0]>1000000)return {status:"INVALID_OR_UNKNOWN"};
  return {status:"KNOWN",state:{legacy:s.legacy-e.retireLegacy,frontier:s.frontier-e.retireFrontier+s.pending[0],pending:[s.pending[1],e.order]},arrived:s.pending[0]};
}

function generation(g){return rec(g,["count","h","o","power","activeCost"])&&nat(g.count,6)&&nat(g.h,1000)&&nat(g.o,1000)&&nat(g.power,1000)&&g.power>0&&nat(g.activeCost,1000)}

function valid(x){return rec(x,["legacy","frontier","demandH","demandO","priceH","priceO","power","fixed"])&&generation(x.legacy)&&generation(x.frontier)&&["demandH","demandO","priceH","priceO","power","fixed"].every(k=>nat(x[k]))}

function evaluate(x,a,b,c,d){
  const l=x.legacy,f=x.frontier;
  if(a+b>l.count||c+d>f.count||(l.h===0&&a>0)||(l.o===0&&b>0)||(f.h===0&&c>0)||(f.o===0&&d>0))return null;
  const power=(a+b)*l.power+(c+d)*f.power;
  if(power>x.power)return null;
  const capacityH=a*l.h+c*f.h,capacityO=b*l.o+d*f.o;
  const servedH=Math.min(x.demandH,capacityH),servedO=Math.min(x.demandO,capacityO);
  const contribution=x.priceH*servedH+x.priceO*servedO-(a+b)*l.activeCost-(c+d)*f.activeCost;
  return {assignment:[a,b,c,d],capacityH,capacityO,servedH,servedO,power,contribution,margin:contribution-x.fixed,idle:l.count+f.count-a-b-c-d};
}

function solve(x){
  if(!valid(x))return {status:"INVALID_OR_UNKNOWN"};
  let best=null,referenceH=0,referenceO=0;
  for(let a=0;a<=x.legacy.count;a++)for(let b=0;b<=x.legacy.count-a;b++)
  for(let c=0;c<=x.frontier.count;c++)for(let d=0;d<=x.frontier.count-c;d++){
    const v=evaluate(x,a,b,c,d);if(!v)continue;
    if(b===0&&d===0)referenceH=Math.max(referenceH,v.capacityH);
    if(a===0&&c===0)referenceO=Math.max(referenceO,v.capacityO);
    if(best===null||v.contribution>best.contribution||(v.contribution===best.contribution&&v.power<best.power))best=v;
  }
  return {status:"KNOWN",referenceH,referenceO,...best};
}

function signed(x){return Number.isSafeInteger(x)&&Math.abs(x)<=1000000}

function interval(x){return Array.isArray(x)&&x.length===2&&signed(x[0])&&signed(x[1])&&x[0]<=x[1]}

function decision(options){
  const names=["keep","convert","exit"];
  if(!rec(options,names)||!names.every(k=>options[k]===null||interval(options[k])))return "INVALID_OR_UNKNOWN";
  if(names.some(k=>options[k]===null))return "UNRESOLVED";
  return names.find(k=>names.every(j=>j===k||options[k][0]>options[j][1]))||"UNRESOLVED";
}

function fixture(){
  return {legacy:{count:4,h:2,o:4,power:2,activeCost:1},frontier:{count:2,h:5,o:3,power:3,activeCost:2},demandH:8,demandO:16,priceH:3,priceO:2,power:14,fixed:10};
}

function independent(x){
  const units=[...Array(x.legacy.count).fill(x.legacy),...Array(x.frontier.count).fill(x.frontier)];
  let best=-Infinity,least=Infinity,H=0,O=0;
  for(let code=0;code<3**units.length;code++){
    let z=code,h=0,o=0,p=0,cost=0,ok=true;
    for(const g of units){const a=z%3;z=Math.floor(z/3);if(a===0)continue;
      if(a===1){if(!g.h){ok=false;break}h+=g.h}else{if(!g.o){ok=false;break}o+=g.o}p+=g.power;cost+=g.activeCost;
    }
    if(!ok||p>x.power)continue;
    if(o===0)H=Math.max(H,h);if(h===0)O=Math.max(O,o);
    const v=Math.min(h,x.demandH)*x.priceH+Math.min(o,x.demandO)*x.priceO-cost;
    if(v>best||(v===best&&p<least)){best=v;least=p}
  }
  return {best,least,H,O};
}

function tests(){
  const c={pipeline:0,allocation:0,ordering:0,valuation:0,scenarios:0,invalid:0},base=fixture();
  // Distinct synthetic device IDs and dated delivery tickets independently replay the count ledger.
  for(let l=0;l<=3;l++)for(let f=0;f<=3;f++)for(let p=0;p<=2;p++)for(let q=0;q<=2;q++)for(let order=0;order<=2;order++)for(let rl=0;rl<=l;rl++)for(let rf=0;rf<=f;rf++){
    let s={legacy:l,frontier:f,pending:[p,q]},legacy=Array.from({length:l},(_,i)=>"l"+i),frontier=Array.from({length:f},(_,i)=>"f"+i);
    let tickets=[...Array(p).fill(1),...Array(q).fill(2),...Array(order).fill(3)];
    for(let t=1;t<=4;t++){
      const r=t===1?rl:0,rr=t===1?rf:0;
      legacy=legacy.slice(r);frontier=frontier.slice(rr);
      const arrivals=tickets.filter(x=>x===t);
      frontier.push(...arrivals.map((_,i)=>"arr-"+t+"-"+i));
      const v=advance(s,{retireLegacy:r,retireFrontier:rr,order:t===1?order:0});
      eq(v.arrived,arrivals.length);eq(v.state.legacy,legacy.length);eq(v.state.frontier,frontier.length);
      eq(JSON.stringify(v.state.pending),JSON.stringify([tickets.filter(x=>x===t+1).length,tickets.filter(x=>x===t+2).length]));s=v.state;
    }c.pipeline++;
  }
  for(let l=0;l<=3;l++)for(let f=0;f<=3;f++)for(const power of [0,2,5,20])for(const demandH of [0,3,9])for(const demandO of [0,4,12])for(const lh of [0,2])for(const fo of [0,3]){
    const x={...base,legacy:{...base.legacy,count:l,h:lh},frontier:{...base.frontier,count:f,o:fo},power,demandH,demandO};
    const v=solve(x),r=independent(x);
    eq(v.contribution,r.best);eq(v.power,r.least);eq(v.referenceH,r.H);eq(v.referenceO,r.O);
    eq(v.margin,v.contribution-x.fixed);eq(v.idle,l+f-v.assignment.reduce((s,n)=>s+n,0));c.allocation++;
  }
  let seed=20261207;function rand(n){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)%n}
  for(let i=0;i<256;i++){
    const g=()=>({count:rand(4),h:rand(5),o:rand(5),power:1+rand(4),activeCost:rand(5)});
    const x={legacy:g(),frontier:g(),demandH:rand(13),demandO:rand(13),priceH:rand(6),priceO:rand(6),power:rand(15),fixed:rand(10)};
    const v=solve(x),o=independent(x);eq(v.contribution,o.best);eq(v.power,o.least);eq(v.referenceH,o.H);eq(v.referenceO,o.O);c.allocation++;
    const widened=solve({...x,power:x.power+1});
    eq(widened.contribution>=v.contribution,true);eq(widened.referenceH>=v.referenceH,true);eq(widened.referenceO>=v.referenceO,true);c.ordering++;
  }
  const ints=[];for(let a=-2;a<=2;a++)for(let b=a;b<=2;b++)ints.push([a,b]);
  for(const keep of ints)for(const convert of ints)for(const exit of ints){
    const x={keep,convert,exit},names=Object.keys(x),winners=new Set();let ties=false;
    for(let a=keep[0];a<=keep[1];a++)for(let b=convert[0];b<=convert[1];b++)for(let d=exit[0];d<=exit[1];d++){
      const z=[a,b,d],max=Math.max(...z),w=z.map((v,i)=>v===max?names[i]:null).filter(Boolean);
      if(w.length!==1)ties=true;else winners.add(w[0]);
    }
    eq(decision(x),!ties&&winners.size===1?[...winners][0]:"UNRESOLVED");c.valuation++;
  }
  let s={legacy:4,frontier:2,pending:[3,2]};
  const expected=[[2,18,12],[5,33,14],[7,43,16]];
  for(let t=0;t<3;t++){
    const [f,k,d]=expected[t];eq(s.frontier,f);eq(2*s.legacy+5*s.frontier,k);eq(d<=k,true);c.scenarios++;
    s=advance(s,{retireLegacy:0,retireFrontier:0,order:0}).state
  }
  const mix=solve(base),only=solve({...base,demandO:0});
  eq(mix.servedH,8);eq(mix.servedO,16);eq(mix.contribution,48);eq(mix.assignment.join(","),"0,4,2,0");eq(only.contribution,20);c.scenarios++;
  const limited=solve({...base,power:0});eq(limited.referenceH,0);eq(limited.servedO,0);eq(limited.idle,6);eq(limited.margin,-10);c.scenarios++;
  const incompatible=solve({...base,legacy:{...base.legacy,h:0},frontier:{...base.frontier,h:0}});eq(incompatible.referenceH,0);eq(incompatible.servedH,0);c.scenarios++;
  const noDemand=solve({...base,demandH:0,demandO:0});eq(noDemand.idle,6);eq(noDemand.margin,-10);c.scenarios++;
  eq(decision({keep:[5,8],convert:[10,12],exit:[0,4]}),"convert");c.scenarios++;
  eq(decision({keep:[5,12],convert:[10,12],exit:[0,4]}),"UNRESOLVED");c.scenarios++;
  eq(decision({keep:[-4,0],convert:[-7,-5],exit:[1,2]}),"exit");c.scenarios++;
  eq(decision({keep:[-4,0],convert:null,exit:[1,2]}),"UNRESOLVED");c.scenarios++;
  for(const x of [null,{...base,power:null},{...base,legacy:{...base.legacy,count:7}},{...base,legacy:{...base.legacy,power:0}},{...base,legacy:{...base.legacy,h:null}},{...base,demandO:-1},{...base,extra:1}]){eq(solve(x).status,"INVALID_OR_UNKNOWN");c.invalid++}
  const st={legacy:2,frontier:3,pending:[1,0]},ev={retireLegacy:0,retireFrontier:0,order:0};
  for(const [a,b] of [[null,ev],[{...st,pending:Array(2)},ev],[st,{...ev,retireLegacy:3}],[st,{...ev,order:-1}],[{...st,frontier:1000000},ev],[st,{...ev,extra:1}]]){eq(advance(a,b).status,"INVALID_OR_UNKNOWN");c.invalid++}
  for(const x of [null,{keep:[1,0],convert:[1,2],exit:[0,0]},{keep:[1,2],convert:[1,2],exit:[null,0]}]){eq(decision(x),"INVALID_OR_UNKNOWN");c.invalid++}
  return c;
}

console.log(tests());
```

| 測試類型 | 通過分組案例 |
| --- | ---: |
| 交付隊列與逐設備存量核對（每組四期） | 2700 |
| 有限配置與獨立逐台枚舉 | 2560 |
| 功率配額擴張弱單調性 | 256 |
| 價值區間與全部整數情境 | 3375 |
| 正反情境及邊界 | 11 |
| 非法或未知資料 | 16 |
| 合計 | 8918 |

上述為分組規格測試，可能重疊，並非真實資料中心效率或投資收益。測試涵蓋交付滯後、零新訂單、零功率、技術不支援、零需求、固定負擔、混合用途及估值區間交疊等反例。

## 8. 研究邊界與下一輪

本輪自主採用固定三期不可取消交付、兩世代、雙用途、單一共享功率約束、固定需求價格與保守現金流區間。未實測真實設備、投資付款、取消選項、折舊曲線、轉用工程、電力或收入。未變更 FSL 引擎及 AIDCC Runtime，亦未建立企業投資評級。現金流、經濟壽命及轉用價值仍需獨立觀測。

下一輪 SDIEB-05：估值、可捕獲收益與資本承諾的壓力傳導。將收入、成本、現金流、負債與不同資產權利口徑分離，研究技術成功如何在持續擴張的資本結構中轉化為條件式金融壓力，同時保留有利轉型與非泡沫反例。

## 9. 來源

- [R1] OECD (2009). Measuring Capital - OECD Manual 2009: Second edition. https://doi.org/10.1787/9789264068476-en 。資本財富、生產服務與淘汰的既有衡量背景。
- [R2] Kydland, F. E., & Prescott, E. C. (1982). Time to Build and Aggregate Fluctuations. Econometrica, 50(6), 1345–1370. https://doi.org/10.2307/1913386 。投資建造時滯的理論背景，不是本篇 AI 實證。
- [R3] IEA (2025). Energy and AI, Executive summary. https://www.iea.org/reports/energy-and-ai/executive-summary 。資料中心的電網與建設約束。
- [R4] IEA (2026). Powering Artificial Intelligence: Strategies for integrating data centres into electricity systems. https://www.iea.org/reports/powering-artificial-intelligence 。電力系統整合與政策背景。
- [R5] SDIEB-00～03 固定版本：https://github.com/EveMissLab/Frontier-Scaling-Lab/tree/df3b1ffe8fa9ad6347f344acf66cbc2ccf3814f2/docs/sdieb
- [R6] AIDCC-00～12 固定結案版本：https://github.com/EveMissLab/EveComputeField/tree/b52fc0845c8fde0d30cd093864dcd3150713e4c1/research/AIDCC

本文未進行系統性文獻審查或真實資產估值；不主張全球首創或成熟期泡沫已發生。

**資本的時間不一定跟得上智能的時間；當未來需求已經改變，過去的擴張承諾卻仍在交付，真正重要的便不只是創造更多算力，而是讓既有算力有能力重新找到自己的用途。**
