# SDIEB-00｜超需求智能擴張泡沫假說：技術成功、有效需求飽和與產業資產轉生

- English: Supra-Demand Intelligence Expansion Bubble Hypothesis (SDIEB)
- 作者：Neo.K｜EveMissLab（人機協作研究）
- 日期：2026-12-07（Asia/Taipei）
- 版本：v0.1
- 狀態：研究總綱、條件式命題、合成模型；未作實證泡沫判定
- Canonical source: docs/sdieb/SDIEB-00.md

## 摘要

人工智能產業可能面對兩種不同的資本失衡：技術能力低於投資期待，以及技術能力高度成功後，新增高階智能供給超過可實現的有效需求，而資本仍按持續擴張的預期投入。本系列稱後一機制為「超需求智能擴張泡沫假說」。關鍵不是判斷 AI 是否足夠強，而是判斷額外智能能否在相同服務品質、權限、成本與時間條件下轉化為足夠的新增價值及可捕獲收入。智能進步還可能透過功能重用、蒸餾、編譯與確定性運算，內生地替代部分高階智能需求。本文區分能力過剩、算力過剩、經營壓力與金融估值錯置，給出可反證的條件式框架，並將 AIDCC 的算力轉用及按需智能激發列為候選產業轉型機制。本文不宣稱當代沒有泡沫，不預測 ASI 時間，不認定未來需求必然飽和。

## 1. 原始命題與研究邊界

本系列承接 AIBT／AIBT-II 的 AI 泡沫與產業重構問題，以及 AIDCC-00～12 已封存的計算構成研究。其新增焦點是「成功後的過剩」，而不是再度分析模型尚未實現的能力承諾。

- 早期預期落差：承諾的價值未實現，或互補制度、組織和生產條件尚未成熟。
- 成熟期能力錯配：某類任務已能由較低成本能力充分滿足，額外智能改善的付費意願不足。
- 成熟期產能錯配：高階可調度算力供給超過實際可承接需求，且不能及時轉移或縮減。
- 金融錯置：市場價值或投資承諾依賴未被合理情境支持的未來現金流。

四者可以共存或分離，並非依時間必然發生的四個階段。即使技術完全成功，仍可能發生資本損失；但即使產能有剩餘，也不必然構成金融泡沫。本文使用「超需求」作為相對特定市場、交付品質、時限及付費條件的概念，而不是假定人類所有願望都有有限總量。

## 2. 能力與需求不是同一種量

令 $a$ 表示某類任務的能力層級，$V_i(a)$ 表示第 i 類任務使用該能力時的可實現價值。額外能力的價值可因可靠性、品質、時效、可驗證性、安全或新功能而提高；只有在相關交付條件已充分滿足時，才可能進入低邊際價值區間。不要直接相減模型排行榜分數與市場收入。

候選最高階能力應按任務的最低充分能力選擇，不按模型名稱或聲望選擇。若更廉價的能力可以在已批准契約下提供等價交付，高階模型可能不再是必要投入。這不等於低階模型獲得通用超級智能；「必要時才激發 ASI」是未來假設性的服務路由概念，並非聲稱 ASI 已存在或同一模型可任意改變其本體能力。

有效需求包括個人、企業、公共研究、科學及受授權智能體的需求。智能體產生的任務若缺乏付費預算、可實現用途、資源授權或驗證路徑，不能直接列為已實現市場收入。社會效益、潛在需求、實際用量與可捕獲利潤須分列。免費服務的社會價值不必為零；高 token 數亦不必代表高價值。

## 3. 高階算力需求的乘積分解

固定期間、地區、可替代設備池、服務品質及價格情境，定義 $Q_t$ 為有效請求量，$h_t\in[0,1]$ 為其中實際需要或獲配高階推理的比例，$c_t$ 為每個高階請求消耗的品質調整後資源單位。首先只考察高階推理需求：

$$
R_t=Q_t h_t c_t.
$$

各類任務應分組核算；公式可對同質任務或加權平均成立，但不能把原始 token、GPU 時數和不同精度 FLOPS 任意相加。觀測 h 時，應另報告實際路由比例與達成相同品質的最小充分比例，兩者不必相同。

**命題 SDIEB-00-A（推理需求的反身性收縮條件）。** 若兩期的 Q、h、c 均為正，則

$$
\frac{R_1}{R_0}=\frac{Q_1}{Q_0}\frac{h_1}{h_0}\frac{c_1}{c_0}.
$$

若右側乘積小於 1，高階推理資源需求下降，即使總有效請求量增加。反之，若請求增長及新任務的資源強度足以抵銷 h、c 的下降，需求便不下降。證明由代入與約分得出；零值情形直接比較 R，禁止使用未定義比率。此為帳本恆等式的條件結果，非 AI 市場必然收縮的因果定理。

加入同一資源池且互不重複的訓練需求 $T_t$ 及其他適配運算需求 $O_t$，總需求及使用率模型為：

$$
D_t=R_t+T_t+O_t,\qquad
U_t=\frac{\min(D_t,K_t)}{K_t},\quad K_t>0.
$$

K 為當期實際可供應容量，不是機房名義裝機數。D 是指定價格和品質下的需求，不是被容量截斷後的實際交付量。模型假定池內資源可完全替代且不存在排程摩擦；實際 CPU、GPU、加速器、精度、顯存、互連、地區與許可構成不同資源池，必須逐池估計。訓練與推理也可能佔用不同設備，不應強行相加。若 D 或 K 未知，保持 UNKNOWN。

## 4. 產能過剩與金融泡沫的區別

在一個簡化的同質計價資源池，令 p 為每已售資源單位的有效收入，v 為對應變動成本，F 為期間固定營運及資本服務負擔（採單一一致的成本視角）。模型的期間經營餘額：

$$
\Pi=(p-v)\min(D,K)-F.
$$

若 $p>v$，損益兩平利用率為 $U_* = F/((p-v)K)$。當其大於 1，在所給價格、成本與容量條件下即使滿載仍不足以覆蓋負擔。若 $p\leq v$ 且 F 為正，滿載不會消除虧損。這是簡化期間餘額，不是法定會計利潤或完整現金流估值。

**命題 SDIEB-00-B（過剩與虧損的非等價性）。** 在 p 大於 v 的情況下，$U<1$ 與 $\Pi<0$ 並不互推：只要 $U\geq U_*$，低於滿載仍可覆蓋負擔；若 $U_* >1$，滿載仍然虧損。證明由上式移項。故不能只憑 GPU 閒置率判定企業會破產或股票存在泡沫。

金融判定另行建立相同權利、相同債務及同一時點的估值基準。對既定可行策略 s，示意自由現金流折現：

$$
V_s=\sum_{\tau=1}^{H}\frac{CF_{s,\tau}}{(1+\rho)^\tau}+\frac{RV_s}{(1+\rho)^H}.
$$

CF 需扣除對應營運、維護、替換、轉換及增量資本支出；RV 為殘值。使用企業自由現金流時，折現率與比較對象應為相同企業價值口徑，不另重複扣除融資成本；本文不把前述期間餘額直接當成 CF。實務應計入不確定需求、技術淘汰、轉型選擇權及可信風險情境。若市場估值高於事前獨立設定的可信基本價值區間，僅為需要進一步審查的估值偏離信號；區間可能錯誤或漏掉新市場，不能據此單獨認定金融泡沫。

## 5. 成熟智能的內生替代與反例

AIDCC 的 W2→W1→W0 候選路徑表明，一次昂貴的探索有機會形成版本化、可驗證及可重用的計算能力。成熟模型可提出演算法、蒸餾策略、編譯器及功能庫，讓部分未來問題不必重做完整推理。這可能降低 h 或 c；建置、驗證、維護、撤銷與失效重建成本仍須計入。AIDCC-11／12 的本機前綴和實驗只支持在其特定工作負載中，公式優於額外 DAG 及多進程調度，不證明總體市場會飽和。

主要競爭解釋有三個：

1. 互補投資滯後。通用技術需要工作流程、人才、資料及組織改造，暫時需求不足可能在擴散後消失。Brynjolfsson、Rock、Syverson 的生產力 J 曲線研究提供重要競爭解釋 [R1]。
2. 效率反彈與新用途。成本下降可能擴大 Q，新增 agent、影片、機器人、科學與其他高強度工作也可能提高 c 或 T。IEA 2026 年報告明確討論效率提升、使用擴張及新型高耗能用途之間的競爭 [R2]。因此不能假定智能效率提升必然降低總算力需求。
3. 資產轉用與選擇權。既有資料中心、電力、冷卻、網路與部分運算設備可能轉向科學計算、企業運算、較低階推理或其他獲授權服務；亦可能因精度、記憶體、電力、軟體、折舊及市場需求而不具轉用價值。AIDCC 只是一種候選轉換層，不保證硬體通用或未來轉型獲利。

## 6. 可反證的核心假說

SDIEB-H1：在指定市場、成熟任務集合及可核定觀測窗內，若高階能力已充分滿足其交付需求，且功能重用與效率改進使高階推理需求增長落後於高階算力容量增長，訓練、新需求及替代用途亦未能吸收其缺口，則持續擴張將提高產能錯配風險。若同時資本承諾與市場估值仍依賴過高的需求預期，可能形成成功驅動的金融失衡。

後續應事前凍結市場、任務類別、期間、容量單位、品質與價格情境、需求來源、置信範圍及主要替代解釋。用同品質任務的高階路由比例、資源消耗、付費需求、可用容量、利用率、單位收益、資本服務負擔和可重用能力數量建立時序。未知資料不得以零填補。若有可信證據顯示新增有效需求、訓練或轉用持續吸收新增供給，或現金流與估值仍落於事前可信情境，則該市場的強過剩／估值錯置主張不成立。即使發現失衡，仍須排除電力瓶頸、組織滯後、價格戰、區域分割、景氣與政策等其他原因；本篇不提供因果識別結果。

## 7. 合成情境與最低參考模型

假設 q 為請求量，h 以千分率表示，c 為每次高階請求資源量。資源池使用率、價格及成本均為人工設計，不對應任何企業、晶片或真實幣別。固定其他需求為零。表中推理、總需求、容量為同質資源單位，餘額為合成貨幣單位。

| 情境 | Q | h | c | T | K | 推理需求 | 總需求 | 使用率 | 期間餘額 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 基準 | 1000 | 50% | 10 | 3000 | 10000 | 5000 | 8000 | 80% | 6000 |
| 成熟期收縮 | 2000 | 10% | 5 | 3000 | 15000 | 1000 | 4000 | 26.67% | -2000 |
| 需求反彈 | 12000 | 20% | 5 | 3000 | 15000 | 12000 | 15000 | 100% | 20000 |
| 訓練需求吸收 | 2000 | 10% | 5 | 14000 | 15000 | 1000 | 15000 | 100% | 20000 |
| 低使用率仍可覆蓋負擔 | 2000 | 10% | 5 | 3000 | 15000 | 1000 | 4000 | 26.67% | 6000 |
| 滿載仍虧損 | 1000 | 50% | 10 | 3000 | 5000 | 5000 | 8000 | 100% | -2000 |

前四列 p=3、v=1、F=10000；第五列 p=5；第六列 F=12000。其他參數同基準。價格變動的第五列刻意固定需求，僅測會計反例，不代表已估計需求彈性。第四列證明不能由高階推理下降推出整體池過剩。第二列也不構成金融泡沫證據。

以下是本輪實際執行的有限 JavaScript 參考模型。計算量以千分資源單位為整數儲存，避免比例舍入；有界輸入使中間整數不超過安全整數範圍。未知或非法輸入返回 UNKNOWN_OR_INVALID。range 僅比較人工提供的價值區間，不估計企業基本價值。

```javascript
const keys=["q","h","c","training","other","capacity","price","variable","fixed"];
function eq(a,b){if(a!==b)throw Error("ASSERT "+String(a)+" != "+String(b))}

function nat(x,max){return Number.isSafeInteger(x)&&x>=0&&x<=max}

function model(x){
  if(!x||typeof x!=="object"||Array.isArray(x)||Object.keys(x).length!==keys.length||
    !keys.every(k=>Object.prototype.hasOwnProperty.call(x,k)&&nat(x[k],k==="h"||k==="c"||k==="price"||k==="variable"?1000:k==="q"?1000000:1000000000))||x.capacity===0)return {status:"UNKNOWN_OR_INVALID"};
  const inference=x.q*x.h*x.c;
  const demand=inference+1000*(x.training+x.other),capacity=1000*x.capacity;
  const served=Math.min(demand,capacity);
  const margin=(x.price-x.variable)*served-1000*x.fixed;
  return {status:"KNOWN",inference1000:inference,demand1000:demand,served1000:served,margin1000:margin,underused:demand<capacity,operatingDeficit:margin<0}
}

function range(price,lo,hi){
  if(![price,lo,hi].every(x=>nat(x,1000000000))||lo>hi)return "UNKNOWN_OR_INVALID";
  return price>hi?"ABOVE_ASSUMED_RANGE":price<lo?"BELOW_ASSUMED_RANGE":"WITHIN_ASSUMED_RANGE"
}

function fixture(){return {q:1000,h:500,c:10,training:3000,other:0,capacity:10000,price:3,variable:1,fixed:10000}}

function tests(){
  const counts={accounting:0,scenarios:0,valuation:0,rejection:0};
  // Independent explicit unit accounting: h is restricted here to tenths of a task.
  for(let q=0;q<=12;q++)for(const h of [0,100,500,1000])for(const c of [0,1,5])for(const training of [0,3])for(const capacity of [1,20,100]){
    const x={...fixture(),q,h,c,training,capacity,other:2,price:3,variable:1,fixed:10};
    const y=model(x);let units=1000*(training+2);
    for(let i=0;i<q;i++)for(let j=0;j<h;j++)units+=c;
    let served=0;for(let i=0;i<units&&i<1000*capacity;i++)served++;
    eq(y.demand1000,units);eq(y.served1000,served);eq(y.margin1000,2*served-10000);
    eq(y.underused,units<1000*capacity);eq(y.operatingDeficit,y.margin1000<0);counts.accounting++;
  }
  const b=fixture();
  const cases=[
    [b,5000,8000,6000,true,false],
    [{...b,q:2000,h:100,c:5,capacity:15000},1000,4000,-2000,true,true],
    [{...b,q:12000,h:200,c:5,capacity:15000},12000,15000,20000,false,false],
    [{...b,q:2000,h:100,c:5,capacity:15000,training:14000},1000,15000,20000,false,false],
    [{...b,q:2000,h:100,c:5,capacity:15000,price:5},1000,4000,6000,true,false],
    [{...b,capacity:5000,fixed:12000},5000,8000,-2000,false,true]
  ];
  for(const [x,i,d,m,u,l] of cases){const y=model(x);eq(y.inference1000,1000*i);eq(y.demand1000,1000*d);eq(y.margin1000,1000*m);eq(y.underused,u);eq(y.operatingDeficit,l);counts.scenarios++}
  for(let lo=0;lo<=10;lo++)for(let hi=lo;hi<=10;hi++)for(let p=0;p<=12;p++){eq(range(p,lo,hi),p<lo?"BELOW_ASSUMED_RANGE":p>hi?"ABOVE_ASSUMED_RANGE":"WITHIN_ASSUMED_RANGE");counts.valuation++}
  for(const x of [null,{...b,q:-1},{...b,h:1001},{...b,c:null},{...b,capacity:0},{...b,price:NaN},{...b,other:0.5},{...b,extra:1}]){eq(model(x).status,"UNKNOWN_OR_INVALID");counts.rejection++}
  for(const a of [[null,0,1],[1,2,1],[1,-1,2]]){eq(range(...a),"UNKNOWN_OR_INVALID");counts.rejection++}
  return counts
}

console.log(tests());
```

測試結果：帳本及獨立逐單位枚舉 936 組、合成情境 6 組、估值區間分類 858 組、非法輸入 11 組，共 1811 組通過。此為有限規格檢查，並非真實泡沫概率、模型能力或市場成本驗證。

## 8. 新系列路線（00–09）

| 編號 | 研究主題 |
| --- | --- |
| SDIEB-00 | 研究總綱：超需求智能擴張泡沫假說 |
| SDIEB-01 | 能力充分性、邊際價值與有效智能需求 |
| SDIEB-02 | 智能自替代：功能沉澱、蒸餾與確定性運算 |
| SDIEB-03 | 需求反彈、智能體新需求與飽和反證 |
| SDIEB-04 | 算力資本存量、折舊、供應滯後與產能錯配 |
| SDIEB-05 | 估值、可捕獲收益與資本承諾的壓力傳導 |
| SDIEB-06 | 按需智能激發原理：由常駐高階推理轉向必要時升階 |
| SDIEB-07 | 算力資產轉生：AI 供應商到智能計算供應商 |
| SDIEB-08 | 多情境轉型、壓力測試與觀測指標 |
| SDIEB-09 | 全域驗收、反證總帳與政策／工程邊界 |

本輪只完成 00；不將後九篇視為已完成。選擇 Frontier-Scaling-Lab 的獨立 docs/sdieb 研究目錄，保持公司中立，不修改既有觀測引擎、指標庫或 AIDCC Runtime。後續不得將假說當作投資建議、既定歷史階段或 ASI 時程預測。

## 9. 參考來源與研究定位

- [R1] Brynjolfsson, E., Rock, D., & Syverson, C. (2021). The Productivity J-Curve: How Intangibles Complement General Purpose Technologies. American Economic Journal: Macroeconomics, 13(1), 333–372. https://doi.org/10.1257/mac.20180386
- [R2] IEA (2026). Key Questions on Energy and AI, Executive summary. https://www.iea.org/reports/key-questions-on-energy-and-ai/executive-summary
- [R3] Scherbina, A. (2013). Asset Price Bubbles: A Selective Survey. IMF Working Paper 13/45. https://www.elibrary.imf.org/view/journals/001/2013/045/article-A001-en.xml 。金融泡沫與基本價值偏離的既有研究背景；本文不主張這個定義本身為新創。
- [R4] EveMissLab (2026). AIDCC-00～12，固定結案版本。https://github.com/EveMissLab/EveComputeField/tree/b52fc0845c8fde0d30cd093864dcd3150713e4c1/research/AIDCC

本研究的新意主張限於組織問題：把成熟智能內生自替代、有效需求錯配、高階算力資產壓力及按需激發／轉用策略置於同一個可反證框架。未完成系統性文獻審查，不能宣稱全球首創或否定既有經濟理論。

**智能產業最深的矛盾，可能不是智能無法抵達人類的需求，而是智能已經充分滿足需求，產業卻仍把每一次更強大當成下一次無限增長的理由。**
