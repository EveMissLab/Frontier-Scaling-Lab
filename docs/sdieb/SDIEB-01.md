# SDIEB-01｜能力充分性、邊際價值與有效智能需求

- English: Capability Sufficiency, Marginal Value and Effective Intelligence Demand
- 作者：Neo.K｜EveMissLab（人機協作研究）
- 日期：2026-12-07（Asia/Taipei）
- 版本：v0.1
- 狀態：條件式形式化、有限合成模型及觀測設計；未測量真實市場
- Canonical source: docs/sdieb/SDIEB-01.md
- 父篇：SDIEB-00，commit 9f8e7637520bd8e7e053dd2ff9240adf1c54c217，blob 2b17a48d3b0cc923433b5e5aaf9bcf621f5b2ba8

## 摘要

SDIEB-00 提出成熟智能可能在技術成功後面臨需求與資本擴張錯配。本文建立任務相依的能力充分性、硬門檻、邊際價值與經濟選擇模型，分離「高階能力是否必要」、「高階服務是否仍值得購買」及「是否形成實際收入」。利用保守三值證據與加權需求界限，避免將未知能力當成不需要高階智能。有限合成模型以獨立枚舉核對能力准入、購買選擇及高階必要份額界限。本篇不假定能力單調、不宣告 ASI 已存在，也不把技術充分性直接轉化成產業飽和。

## 1. 重新定義「已經足夠強」

智能能力是多維、任務相依、部署相依的。模型在某一領域表現優異，不推出其他領域也充分；較昂貴或更新的模型亦未必在每個任務上更可靠。既有鋸齒狀技術前沿的實驗研究支持依任務分別評估 [R1]。本系列不以單一排行榜分數、參數量、模型世代或推理 token 數定義充分性。

令任務 i 包含已批准的意圖、資料、品質、可靠性、時限、授權、交付證據及使用情境。候選服務 a 可以是普通程式、較小模型、前沿模型、人類協作或混合路徑。能力類別不等同實際成本；前沿模型經效率改善後可能更便宜。本文為建立最小模型，只選兩條固定候選路徑 L（低階）與 H（高階），名稱只表示研究中的能力／調度類別，不表示對所有任務存在全序。

「低階已充分」是針對事前定義的交付契約，並非對人類全部需求的終極判定。若使用者需要新理論、更精細藝術、提高可靠性或減少管理時間，契約的價值範圍可能擴張。必須區分原契約內的能力超額與新契約帶來的新需求。

## 2. 技術充分性的三值判準

設要求品質至少為 $q_i^*$、失敗風險至多 $r_i^*$、端到端延遲至多 $t_i^*$，另有不可被成本抵銷的授權及證據前提。對候選服務 a，在同一有效觀測窗取得可信區間 $[q_L,q_U]$、$[r_L,r_U]$、$[t_L,t_U]$。

確證品質條件要求 $q_L\geq q_i^*$；若 $q_U<q_i^*$ 則確證失敗，其餘為未知。風險及延遲用反向不等式：上界不超過要求才確證通過，下界超過要求才確證失敗。若任一硬條件確證失敗，整體為 F；全部通過才為 P；其餘為 U。非法資料另標 INVALID，不得視為可用。區間是外部已核定的保守界，不是參考程式自行推定的信賴區間。統計估計需處理覆蓋、漂移、同一任務分布及聯合不確定性。數值品質只表示已定義的特定品質指標；真實任務可能需多個硬品質門檻。

| L | H | 技術結論 |
| --- | --- | --- |
| P | P/F/U | 已確認低階充分 |
| F | P | 在此固定候選集合內，高階必要 |
| F | F | 兩條路徑皆不充分 |
| 其他 | 其他 | 未閉合，不能判定 |

**命題 01-A（充分性與能力全序分離）。** 若 L 通過全部硬門檻，則在此任務及固定契約中，H 不是達成最低交付的必要條件；若 L 失敗且 H 通過，H 只在此候選集合中具必要性。證明直接由可行集合定義得到。其他未納入的低成本工具、人類或混合路徑可能推翻必要性，不可從兩模型比較推論全域必要性。這不表示 L 與 H 的全部效益相等，也不表示使用者必然購買 L。

## 3. 邊際價值與經濟充分性

令 $W_i(a)$ 為使用者對該項服務相對外部選項的貨幣等價價值，已扣除未含於服務價格的使用摩擦、時間及監督成本。避免重複扣除同一成本。硬安全、權限與最低品質約束仍必須先通過；高價值不能抵銷禁止使用的方案。若 W 只是主觀價值估算，須與可觀測支付意願及實際收入分開，不可把它直接當收入。

令 $p_i(a)$ 為完整增量支付價格、$B_i$ 為可支配預算。對技術 P 且價格不超預算的候選，使用者的簡化剩餘價值為

$$
S_i(a)=W_i(a)-p_i(a).
$$

不購買（OUTSIDE）的增量剩餘正規化為零。假設固定單期、單項購買、準線性偏好、無跨期與捆綁外部性；若所有候選值已知且均已分類，選擇可行剩餘最大者。本研究平手先選不購買，再選 L，這是可重播建模假設，不是人類行為定律。未知候選若仍可能有正剩餘且可購買，保守返回 UNKNOWN，不推測其一定不具價值。

**命題 01-B（高階非必要但仍有需求）。** 當 L、H 均 P、均可負擔，且 L 的剩餘為正時，H 在本模型被嚴格選擇，當且僅當

$$
W_i(H)-W_i(L)>p_i(H)-p_i(L).
$$

證明：在兩可行方案中比較剩餘，移項即可；平手按上述規則選 L。由 L 充分不能推出 H 無經濟需求。H 可能提供更佳美感、可靠性餘裕、低摩擦、新功能或速度；也可能因價格較低而被選擇。相反地，即使 H 是唯一充分路徑，若超出預算或剩餘不為正，市場支付需求仍可能為零。此命題假定價值與價格已知、外部選項固定；在策略定價、訂閱、競爭、資訊不對稱及多任務互補下需要另行模型化。品質差異及異質支付意願的經濟研究可追溯至 Mussa 與 Rosen [R2]；本文不主張品質分級定價本身為新創。

定義固定需求下的高階增量淨值為 $S_i(H)-S_i(L)$，不是兩模型通用智能分數之差。即使能力差距擴大，增量淨值也可能降低、增加或不變。若 L 已足夠且 H 不帶來額外願付價值，技術能力繼續提高不保證增量收入；若 H 的價格降得足夠低，仍可能產生大量實際使用。收入與算力消耗也非同一量：免費配額、既付訂閱、企業綁定及交叉補貼需獨立記帳。

## 4. 高階必要份額的部分識別

選定固定任務人口及期間，令 $w_i\geq0$ 為第 i 類任務的已知非重複權重。權重可用已註冊請求數或固定代表性樣本權重，但必須事前定義；不得將當期收入權重、實際請求與假想潛在任務直接混合。

令 $N_H$ 表示在兩條路徑的真實技術狀態下，L 不充分且 H 充分的權重總量。當 $W=\sum_i w_i>0$，定義固定人口上的高階必要份額 $h_N=N_H/W$。對 P/F/U 觀測，假定 P、F 可信，U 可以在未知真相中是 P 或 F：

$$
\underline N_H=\sum_i w_i[ L_i=F\land H_i=P],
$$

$$
\overline N_H=\sum_i w_i[ L_i\ne P\land H_i\ne F].
$$

**命題 01-C（高階必要份額的保守界）。**

$$
\frac{\underline N_H}{W}\leq h_N\leq\frac{\overline N_H}{W}.
$$

證明：已知 L=F 且 H=P 的單元必屬 H-only；已知 L=P 或 H=F 的單元必不屬。其餘可在某個未知狀態補全中屬 H-only，因此逐項上下界求和成立。若各未知狀態可獨立補全，上下界可達；若有跨單元相依或模型能力單調等附加約束，界可能偏寬，須另行推導。空人口的分母為零，返回 UNKNOWN_EMPTY。證明不依賴抽樣統計或真實市場代表性。

此份額的分母包含未能交付的任務，故不能直接作 SDIEB-00 中實際高階路由比例 h。後者需在可比的實際有效請求人口中觀測，並分列技術必要、使用者偏好、強制產品綁定、價格優惠和路由錯誤。高階必要份額只描述固定菜單的技術需要，不是高階實際使用率或任何總體算力需求下界。

合成例：1000 個固定權重任務，700 個 L/H 均充分，100 個只有 H 充分，150 個 L 未知而 H 充分，50 個兩者皆不充分。高階必要份額的條件界為 10%–25%；70% 已確認 L 充分，5% 兩者都不充分。實際高階購買率可高於 25%（偏好、價格）或低於 10%（負擔、未購買）。不能將剩餘 75%–90% 宣稱為可立即削減的算力。

## 5. 成熟期需求飽和的可反證判準

定義成熟任務組為固定契約、樣本及可比較版本，在事前觀測窗內已具有穩定 L 充分證據的群體；定義「候選經濟飽和」為在該群體上，已控制品質、價格、預算及互補條件後，新高階能力的額外可捕獲支付增量長期不足以覆蓋可歸因的新增資本及服務成本。前者為技術條件，後者為待估計經濟條件，不相互等同。

建議以配對或隨機分派研究比較同一任務的 L/H 交付，獨立檢查硬門檻；在允許的場域內另用價格菜單及盲化品質評估識別願付價值。真實部署需量測轉換成本、監督、失敗修復及使用者選擇偏差。模型級聯已有研究先例，例如 FrugalGPT [R3]；本文的增量在於以技術必要份額及經濟需求之差作成熟智能產業研究的候選連接，不宣稱級聯或最低充分能力路由是全新發明。

可反證情況包括：L 長期不能通過關鍵硬門檻；原任務中 H 的可靠性或速度增益保持顯著；新增用途與價格下降引發大量付費需求；高階能力更便宜且產業取得足夠收益；觀測到的低使用率來自組織擴散滯後或暫時性瓶頸。任何一項均可使相應市場的強飽和主張不成立。不得事後移除反例以維持假說。本文不把單次低階模型成功、一次消費者問卷或未付費的合成任務當作金融泡沫證據。

## 6. 合成參考模型及觀測欄位

以下模型限定兩條候選、整數品質刻度 0..1000、風險 ppm 0..1000000、延遲 ms 0..1000000、合成貨幣整數值。permission 為已核定的 P/F/U 標記，不是實際資源授權；真實 AIDCC 六門檻仍須獨立執行。所有數值及分類均為合成測試，不對應現實模型或市場。技術門檻、經濟選擇及人口上下界分開執行。測試以獨立排序、未知狀態補全及權重枚舉對照；不測量現實用戶選擇、模型準確率或風險區間校準。

```javascript
const dimensions=["quality","risk","latency","permission"];
function eq(a,b){if(a!==b)throw Error("ASSERT "+String(a)+" != "+String(b))}

function nat(x,max=1000000){return Number.isSafeInteger(x)&&x>=0&&x<=max}

function rec(x,keys){return x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(x,k))}

function interval(x,max){return Array.isArray(x)&&x.length===2&&nat(x[0],max)&&nat(x[1],max)&&x[0]<=x[1]}

function requirement(r){return rec(r,["qualityMin","riskMax","latencyMax"])&&nat(r.qualityMin,1000)&&nat(r.riskMax,1000000)&&nat(r.latencyMax)}

function evidence(e){
  return rec(e,dimensions)&&(e.quality===null||interval(e.quality,1000))&&(e.risk===null||interval(e.risk,1000000))&&(e.latency===null||interval(e.latency,1000000))&&["P","F","U"].includes(e.permission)
}

function minimum(x,t){return x===null?"U":x[0]>=t?"P":x[1]<t?"F":"U"}

function maximum(x,t){return x===null?"U":x[1]<=t?"P":x[0]>t?"F":"U"}

function sufficient(r,e){
  if(!requirement(r)||!evidence(e))return "INVALID";
  const z=[minimum(e.quality,r.qualityMin),maximum(e.risk,r.riskMax),maximum(e.latency,r.latencyMax),e.permission];
  return z.includes("F")?"F":z.every(v=>v==="P")?"P":"U"
}

function necessity(low,high){
  if(!["P","F","U"].includes(low)||!["P","F","U"].includes(high))return "INVALID";
  if(low==="P")return "LOW_SUFFICIENT";
  if(low==="F"&&high==="P")return "HIGH_REQUIRED_IN_MENU";
  if(low==="F"&&high==="F")return "NEITHER_SUFFICIENT";
  return "UNRESOLVED"
}

function option(x){return rec(x,["state","price","value"])&&["P","F","U"].includes(x.state)&&(x.price===null||nat(x.price))&&(x.value===null||nat(x.value))}

function choose(low,high,budget){
  if(!option(low)||!option(high)||!nat(budget))return {status:"INVALID",choice:null};
  const options=[["LOW",low],["HIGH",high]];
  let best="OUTSIDE",surplus=0,uncertain=false;
  for(const [name,o] of options){
    if(o.state==="F"||(o.price!==null&&o.price>budget)||(o.price!==null&&o.value!==null&&o.value<=o.price)||o.value===0)continue;
    if(o.state==="U"||o.price===null||o.value===null){uncertain=true;continue}
    const net=o.value-o.price;
    if(net>surplus){best=name;surplus=net}
  }
  return uncertain?{status:"UNKNOWN",choice:null}:{status:"KNOWN",choice:best,surplus}
}

function share(rows){
  if(!Array.isArray(rows)||rows.length>1000||Array.from({length:rows.length},(_,i)=>Object.prototype.hasOwnProperty.call(rows,i)).some(x=>!x))return {status:"INVALID"};
  let total=0,lower=0,upper=0,neither=0,lowEnough=0;
  for(const x of rows){
    if(!rec(x,["low","high","weight"])||!["P","F","U"].includes(x.low)||!["P","F","U"].includes(x.high)||!nat(x.weight,1000000))return {status:"INVALID"};
    total+=x.weight;
    if(x.low==="F"&&x.high==="P")lower+=x.weight;
    if(x.low!=="P"&&x.high!=="F")upper+=x.weight;
    if(x.low==="P")lowEnough+=x.weight;
    if(x.low==="F"&&x.high==="F")neither+=x.weight;
  }
  return total===0?{status:"UNKNOWN_EMPTY"}:{status:"KNOWN",total,lower,upper,neither,lowEnough}
}

function tests(){
  const counts={sufficiency:0,necessity:0,choice:0,bounds:0,scenarios:0,invalid:0};
  const r={qualityMin:800,riskMax:100,latencyMax:200};
  const q={P:[800,900],F:[600,799],U:[700,850]},risk={P:[0,100],F:[101,110],U:[90,110]},lat={P:[0,200],F:[201,300],U:[100,300]};
  for(const a of ["P","F","U"])for(const b of ["P","F","U"])for(const c of ["P","F","U"])for(const d of ["P","F","U"]){
    const x={quality:q[a],risk:risk[b],latency:lat[c],permission:d};
    const states=[a,b,c,d];
    const expected=states.some(v=>v==="F")?"F":states.filter(v=>v==="P").length===4?"P":"U";
    eq(sufficient(r,x),expected);counts.sufficiency++;
  }
  const allP={quality:q.P,risk:risk.P,latency:lat.P,permission:"P"};
  for(const k of ["quality","risk","latency"]){eq(sufficient(r,{...allP,[k]:null}),"U");counts.sufficiency++}
  // Independently enumerate all completions of unknown technical states.
  const complete=v=>v==="U"?["P","F"]:[v];
  for(const low of ["P","F","U"])for(const high of ["P","F","U"]){
    const worlds=complete(low).flatMap(l=>complete(high).map(h=>({l,h,needs:l==="F"&&h==="P"})));
    const v=share([{low,high,weight:3}]);eq(v.lower,worlds.every(w=>w.needs)?3:0);eq(v.upper,worlds.some(w=>w.needs)?3:0);
    eq(necessity(low,high),low==="P"?"LOW_SUFFICIENT":worlds.every(w=>w.needs)?"HIGH_REQUIRED_IN_MENU":low==="F"&&high==="F"?"NEITHER_SUFFICIENT":"UNRESOLVED");
    counts.necessity++;
  }
  for(const a of ["P","F"])for(const b of ["P","F"])for(let lp=0;lp<=4;lp++)for(let hp=0;hp<=4;hp++)for(let lv=0;lv<=4;lv++)for(let hv=0;hv<=4;hv++)for(let budget=0;budget<=4;budget++){
    const low={state:a,price:lp,value:lv},high={state:b,price:hp,value:hv};
    const ranked=[{choice:"OUTSIDE",s:0,rank:0},...(a==="P"&&lp<=budget?[{choice:"LOW",s:lv-lp,rank:1}]:[]),...(b==="P"&&hp<=budget?[{choice:"HIGH",s:hv-hp,rank:2}]:[])].sort((x,y)=>y.s-x.s||x.rank-y.rank);
    const v=choose(low,high,budget);eq(v.status,"KNOWN");eq(v.choice,ranked[0].choice);eq(v.surplus,ranked[0].s);counts.choice++;
  }
  // Enumerate weighted populations of two strata against all latent P/F worlds.
  const states=["P","F","U"],pairs=states.flatMap(low=>states.map(high=>({low,high})));
  for(const a of pairs)for(const b of pairs)for(const w1 of [0,1,3])for(const w2 of [0,2,4]){
    const rows=[{...a,weight:w1},{...b,weight:w2}],got=share(rows);
    if(w1+w2===0){eq(got.status,"UNKNOWN_EMPTY");counts.bounds++;continue}
    const worlds=x=>complete(x.low).flatMap(l=>complete(x.high).map(h=>l==="F"&&h==="P"?x.weight:0));
    const values=worlds(rows[0]).flatMap(x=>worlds(rows[1]).map(y=>x+y));
    eq(got.lower,Math.min(...values));eq(got.upper,Math.max(...values));eq(got.total,w1+w2);counts.bounds++;
  }
  function scenario(l,h,b,want,status="KNOWN"){
    const v=choose(l,h,b);eq(v.status,status);eq(v.choice,want);counts.scenarios++
  }
  const o=(state,price,value)=>({state,price,value});
  scenario(o("P",2,10),o("P",8,11),20,"LOW");
  scenario(o("P",2,10),o("P",8,20),20,"HIGH");
  scenario(o("F",2,10),o("P",8,20),7,"OUTSIDE");
  scenario(o("F",2,10),o("P",8,20),8,"HIGH");
  scenario(o("P",2,10),o("F",1,20),20,"LOW");
  scenario(o("P",5,5),o("F",0,9),20,"OUTSIDE");
  scenario(o("P",2,10),o("P",4,12),20,"LOW");
  scenario(o("P",2,10),o("U",8,20),20,null,"UNKNOWN");
  scenario(o("P",2,10),o("U",21,20),20,"LOW");
  scenario(o("P",2,10),o("P",null,20),20,null,"UNKNOWN");
  scenario(o("P",2,10),o("P",8,null),20,null,"UNKNOWN");
  scenario(o("P",2,10),o("F",null,null),20,"LOW");
  scenario(o("P",2,10),o("U",null,0),20,"LOW");
  const pop=share([{low:"P",high:"P",weight:700},{low:"F",high:"P",weight:100},{low:"U",high:"P",weight:150},{low:"F",high:"F",weight:50}]);
  eq(pop.total,1000);eq(pop.lower,100);eq(pop.upper,250);eq(pop.neither,50);eq(pop.lowEnough,700);counts.scenarios++;
  for(const e of [null,{...allP,quality:[900,800]},{...allP,risk:[0,1000001]},{...allP,latency:Array(2)},{...allP,permission:true},{...allP,extra:1}]){eq(sufficient(r,e),"INVALID");counts.invalid++}
  eq(sufficient({...r,qualityMin:1001},allP),"INVALID");counts.invalid++;
  for(const x of [null,o("Q",2,10),o("P",-1,10),o("P",1,1.5),{...o("P",2,10),extra:1}]){eq(choose(x,o("P",2,10),20).status,"INVALID");counts.invalid++}
  eq(choose(o("P",1,3),o("P",2,5),-1).status,"INVALID");counts.invalid++;
  for(const x of [null,Array(1),[{low:"P",high:"P",weight:-1}],[{low:"P",high:"X",weight:1}]]){eq(share(x).status,"INVALID");counts.invalid++}
  eq(necessity("P",null),"INVALID");counts.invalid++;
  return counts
}

console.log(tests());
```

| 測試類型 | 通過案例 |
| --- | ---: |
| 三值技術門檻與未知欄位 | 84 |
| 必要性與未知補全 | 9 |
| 經濟選擇與獨立排序 | 12500 |
| 加權人口必要份額界限 | 729 |
| 合成情境及反例 | 14 |
| 非法資料拒絕 | 18 |
| 合計 | 13354 |

本輪窮舉四維三值門檻、已知兩路徑的價格／價值／預算組合，以及兩個加權任務類別所有 P/F/U 組合。對未知技術狀態枚舉 P/F 補全，核對上下界可達性。分組案例可能重疊，不代表獨立實驗或市場預測精度。正式觀測應增加：task_contract_id、population_frame、service_version、quality/risk/latency bounds、evidence_source、valid_window、price_scope、budget、willingness_to_pay_method、actual_purchase、actual_route、resource_use、unknown_reason。所有尚未量測欄位保持 UNKNOWN，而非零。

## 7. 後續研究與研究邊界

本輪自主採用兩路徑菜單、可信三值技術證據、準線性單期選擇及固定人口權重模型。未實測任何真實模型或供應商；未取得市場需求、支付意願、資源費率或資本回報資料；沒有新增 FSL 引擎、觀測指標數據或改動 AIDCC Runtime。最小充分不等於最低成本、最安全或最有價值的全域路徑，仍需完整候選與硬限制。

下一輪 SDIEB-02：智能自替代。研究同一任務隨成熟能力沉澱、蒸餾、編譯及確定性功能累積，如何由 H 轉入 L 的充分域，區分可用能力存量、可撤銷資格、維護成本與實際替代流量，並以 AIDCC 的 W2→W1→W0 及成本交叉點為條件，保留替代失敗和需求反彈的反例。

## 8. 來源

- [R1] Dell'Acqua et al. (2026). Navigating the Jagged Technological Frontier: Field Experimental Evidence of the Effects of Artificial Intelligence on Knowledge Worker Productivity and Quality. Organization Science. https://doi.org/10.1287/orsc.2025.21838 。任務相依效益；不是成熟期飽和證據。
- [R2] Mussa, M. & Rosen, S. (1978). Monopoly and Product Quality. Journal of Economic Theory, 18(2), 301–317. https://doi.org/10.1016/0022-0531(78)90085-6 。品質差異與消費者異質偏好背景。
- [R3] Chen, L., Zaharia, M., & Zou, J. (2024). FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance. Transactions on Machine Learning Research. https://mlanthology.org/tmlr/2024/chen2024tmlr-frugalgpt/ 。模型級聯既有研究；其特定實驗結果不可外推成總體市場需求。
- [R4] SDIEB-00：https://github.com/EveMissLab/Frontier-Scaling-Lab/blob/9f8e7637520bd8e7e053dd2ff9240adf1c54c217/docs/sdieb/SDIEB-00.md
- [R5] AIDCC-00～12 固定結案版本：https://github.com/EveMissLab/EveComputeField/tree/b52fc0845c8fde0d30cd093864dcd3150713e4c1/research/AIDCC

未完成系統性文獻審查；本文不主張全球首創、真實泡沫判定或投資建議。

**當文明已經能以較少智能完成同一件事，更多智能的存在依然珍貴；但更多智能的存在，不再自動構成更多智能的需求。**
