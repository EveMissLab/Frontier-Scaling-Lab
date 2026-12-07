# SDIEB-02｜智能自替代：功能沉澱、蒸餾與確定性運算

- English: Intelligence Self-Substitution: Capability Sedimentation, Distillation and Deterministic Computation
- 作者：Neo.K｜EveMissLab（人機協作研究）
- 日期：2026-12-07（Asia/Taipei）
- 版本：v0.1
- 狀態：條件式理論、合成動態帳本與反例；未實測真實市場或蒸餾模型
- Canonical source: docs/sdieb/SDIEB-02.md
- 父篇：SDIEB-01，commit 5c6024a536265e63cdbeaf9c31b9e4ddb8dc336b，blob c5fc1d218d23172003192420294764ea5203c515

## 摘要

SDIEB-00 提出成熟智能供給可能超越有效需求的假說；SDIEB-01 區分技術充分性與實際經濟選擇。本篇研究內生反身機制：高階智能透過生成、驗證、維護及晉升可重用能力，使部分原先需要高階推理的工作，在固定契約內轉入較低階智能、確定性程式或混合路徑。提出能力存量與實際替代流量分離、資格撤銷、淨高階算力節省及經濟回收的三項條件式命題。有限整數模型以逐請求、逐批次及身份集合枚舉核對，保留回退、維護成本及需求擴張的反例。本文不宣告智能必然自我消滅，不將蒸餾成功等同市場收入衰退，亦不把 AIDCC 原型當作已部署自我迭代系統。

## 1. 自替代的定義與反事實基線

智能自替代不是模型失業、主體消滅或智能能力退化。本文定義的是服務生產機制：高階智能的既有投入促成可驗證、可重用的能力，使後續同類任務在相同交付要求下，減少對原高階推理服務的必要投入。

成立至少要求：（1）原先有高階路徑或可信反事實基線；（2）新能力對相同資料、輸出、品質、風險、時限、授權及證據要求充分；（3）有可追溯的實際路由替換，且能識別高階智能對新能力形成的貢獻。若人工程式本來就能完成，AI 後來生成同一程式不自動構成由 AI 導致的淨替代。新低階服務吸引原本不存在的任務，是需求創生而非原有任務替代。壓低品質或少交付不是等價替代。

| 機制 | 候選產物 | 限制 |
| --- | --- | --- |
| 功能沉澱 | 固定算子、已驗證演算法及 UFA 類能力單元 | 一次成功不是永久資格 |
| 模型蒸餾 | 小模型或專門模型 | 獨立驗證、訓練成本與能力損失 |
| 編譯及結構化轉譯 | 型別計算契約、DAG、工作流 | 不得改寫意圖或證據要求 |
| 受控重用 | 有版本的結果、資料及快取 | 有效鍵、語義及資料授權 |

知識蒸餾、模型近似及級聯均有既有研究 [R1][R2]；AIDCC 提出 W2→W1→W0 的候選退出架構 [R4]。本文的研究增量是將這些機制置入成熟智能供需反身性及淨資源流量帳本，而非宣稱發明個別技術。蒸餾後的低階路徑仍可使用 AI；確定性程式也消耗物理算力。「高階算力」在本文指已界定高階服務所佔用的可比較資源池，不等於全部計算。

## 2. 能力存量、有效資格與實際替代流量

令 $A_t$ 為期初有資格的能力版本數，$D_t$ 為期間撤銷或到期的既有版本數，$P_t$ 為新增且通過獨立驗證及准入的版本數。採固定順序：期初失效處理、晉升、可部署快照、實際調用。

$$
A_{t+1}=A_t-D_t+P_t,\qquad 0\leq D_t\leq A_t.
$$

實際部署的版本數 $M_t$ 滿足 $0\leq M_t\leq A_{t+1}$。新增須有唯一身份，失效只扣除既有資格一次。新增版本若同一期內失效，應拆分時間窗或另設新增後撤銷項。版本可重疊、互補或依賴共同根；版本數不等於能力強度、覆蓋或吞吐。

令 $Q_t$ 為固定對照群體中本期按原路徑本應使用高階服務的請求數，$U_t$ 為嘗試改走低階路徑的請求，$G_t$ 為低階嘗試後需要完整高階回退的請求。本輪限定所有請求最終取得等價已核驗交付、每次嘗試至多完整回退一次：

$$
0\leq G_t\leq U_t\leq Q_t,\qquad X_t=U_t-G_t.
$$

$X_t$ 是無需完整高階回退的請求數，不等於完全無高階參與；低階嘗試仍可包含少量高階驗證。直接高階交付 $Q_t-U_t$、高階回退 $G_t$、無完整回退 $X_t$ 三者合計 Q。無部署能力而 U 為正，模型資料非法；但有部署能力不推出 U 為正。真實派送須另核對能力覆蓋、吞吐、授權、資料、時間窗及依賴閉包。

**命題 02-A（存量與替代流量非等價）。** 能力資格存量增長不推出成功替代流量增長，反之亦然。反例：新增有效版本而 U=0；或無新增版本而既有版本採用量增加且 G 不變。即使 X>0，也可能因建置及維護負擔而無淨節省。這排除直接使用功能庫版本數推斷算力需求的做法。

## 3. 高階推理自替代的淨資源帳本

固定同品質交付、同一資源池及同期間。令 $h_t$ 為原完整高階路徑每次請求消耗，$\ell_t$ 為每次低階嘗試仍消耗的高階算力（含必要的高階審查）；完整回退另耗用 h。建置及維護所需高階算力分別為 $F_t,V_t$。採同質可加總單位與固定強度：

$$
R_t^{base}=Q_t h_t,
$$

$$
R_t^{actual}=(Q_t-U_t+G_t)h_t+U_t\ell_t+F_t+V_t.
$$

因此相對於固定對照群體的淨高階資源節省為

$$
\Delta R_t=(U_t-G_t)h_t-U_t\ell_t-F_t-V_t.
$$

F、V 僅計可歸因於替代能力且未被其他項目計入的投入；不可重複計算同一訓練或驗證。回退使用與基準相同的資源量只是簡化假設，實際可能更昂貴或便宜。未交付、逾期、多重重試及品質不等價應另列，不能從分母移除以製造節省。

**命題 02-B（淨自替代條件）。** 在上述等價交付及同一資源口徑下，淨節省嚴格為正，當且僅當

$$
(U_t-G_t)h_t>U_t\ell_t+F_t+V_t.
$$

證明由兩帳本相減移項得出。若 U=0 或 G=U，無嚴格節省。對 U>0，回退比例 $\gamma=G/U$，條件等價於

$$
(1-\gamma)h_t>\ell_t+\frac{F_t+V_t}{U_t}.
$$

此命題不推論整個資料中心、能源或社會成本下降。CPU、其他 GPU、人工審查與儲存等投入須另列，僅能在已批准的共同單位下加總。

## 4. 成本與能力建置回收

同一成本視角下，令 $c_H$ 為原完整服務單次成本，$c_L$ 為低階嘗試的增量完整成本，$C_F$ 為本期額外建置及固定維護成本。低階成本包括自身運算、必要高階驗證與監督；完整回退成本在此等於原路徑成本。

$$
\Delta C_t=(U_t-G_t)c_H-U_t c_L-C_F.
$$

不能直接把高階算力節省當貨幣節省，更不能當供應商收入下降。資料搬移、低階設備、人工、成本價格、建置成本及供應商定價均可使兩者方向不同。收益與市場捕獲留待 SDIEB-05。

沿用 AIDCC-07／10 的嚴格交叉點。對固定能力版本，每批 u 次替代嘗試、最多 g 次完整回退、原服務單次成本下界 h、低階嘗試上界 l、完整指定期間固定成本上界 F，定義每批保守淨額 $d=(u-g)h-ul$。此保守界另要求被避免的完整服務成本至少為 h，且回退額外成本不超過該請求原服務成本；若此條件不成立，應另設回退成本上界而不套用本式。

**命題 02-C（含回退的嚴格攤提交叉點）。** 若 d>0，完整批次數滿足

$$
b\geq\left\lfloor F/d\right\rfloor+1
$$

即可保證 $bd-F>0$。若 d 不大於零，此組保守界不能證明嚴格回收；不排除其他估計或改善方案有利。證明由整數嚴格不等式得出。每批界需持續有效，F 須包含期間全部固定增量，l 須包含變動維護，且有足夠可信合格需求下界、版本壽命及容量。最大可使用次數不是實際需求；沉沒成本不應重複計入後續邊際決策。

## 5. 反身性動態與總需求反例

固定既有任務群體的高階需求下降，不推出全市場需求下降。令 $Y_t$ 為新增任務及其他可比較高階需求相對基準的淨增量，含研究、代理活動、訓練及其他用途，但不得與 F、V 重複。相對於同一時期完整反事實市場基準：

$$
R_t^{market}-R_t^{market,base}=Y_t-\Delta R_t.
$$

當 $Y_t\geq\Delta R_t$，既有群體成功替代仍不意味市場需求下降。這是分項恆等式，非對價格彈性的因果估計。不同時期直接比較也不等於反事實比較；須固定人口、品質、價格、容量、互補組織及單位。新問題創造、效率反彈及飽和反證留待 SDIEB-03。

資格撤銷、資料漂移、共同依賴失效及新契約可使替代流量減少。低階充分性失效須返回未閉合、重新驗證，不能延續原節省推定。保持 AIDCC-10 的權威分離與可撤銷資格；本篇不實作能力註冊器、真正蒸餾或市場調度。

## 6. 合成情境及反證觀測

固定 100 個原高階請求，每請求高階算力 10；嘗試替代 80 個，其中 10 個需完整回退；低階嘗試仍消耗高階算力 1；建置與維護分別消耗 100、20。基準高階算力 1000，實際 500，淨節省 500。只有 70 個請求無需完整高階回退，不能稱為零 AI。

| 高階算力支出項 | 資源單位 |
| --- | ---: |
| 20 個直接高階請求 | 200 |
| 10 個完整高階回退 | 100 |
| 80 個低階嘗試的高階參與 | 80 |
| 能力建置 | 100 |
| 固定維護 | 20 |
| 合計 | 500 |

將建置改為 800，實際消耗成為 1200，反而增加 200。新增高階需求若超過 500，也能抵銷原群體節省。

另一套合成貨幣帳本採原服務成本 20、低階嘗試成本 3、本期固定增量成本 240。原成本 2000，實際成本 1080（600+240+240），節省 920。固定增量成本改為 1600 時，貨幣成本變成 2440，增加 440；高階算力仍可節省 500。兩套帳本為分別給定的合成情境，並非由固定資源費率彼此換算。

兩期銜接案例：第一期期初有效版本 3、撤銷 1、新增 2，期末 4；第二期期初 4、撤銷 2、新增 1，期末 3。第二期其他流量相同，建置改為 0，維護維持 20，貨幣固定增量降為 40；第二期高階節省 600、貨幣節省 1120，兩期合計 1100 與 2040。版本存量下降仍可能伴隨淨節省增加。

正式觀測需保留原任務人口及對照、候選版本及充分性證據、反事實基線來源、獨立的能力生成貢獻證據、資格新增與失效、實際部署及調用、直接與回退及未交付收據、建置與維護分攤、價格及容量、需求反彈與混淆因素。以配對或分派比較相同交付品質，保存所有負結果。沒有可信反事實時只報告觀測關聯，不宣告 AI 導致高階需求下降。

## 7. 有限參考模型與驗證

以下程式只接受完整已核定非負整數合成帳本；非法或缺失返回 INVALID_OR_UNKNOWN。stock/retired/added/adopted 為資格存量、既有失效、新晉升、本期部署版本數；requests/rerouted/fallback 對應 Q/U/G；baseline/lowHigh 對應 h/l；build/maint 為高階資源投入；costH/costL/costFixed 為另一套貨幣帳本。horizon 使用同一單位的固定成本及批次保守界；trajectory 只驗證存量銜接並合計同口徑數值，不驗證跨期真實版本身份、權威或交易。每欄最多一百萬、期間最多一千列，中間值與累加均在 JS 安全整數範圍。輸入假設為嚴格解碼普通資料。

```javascript
const keys=["stock","retired","added","adopted","requests","rerouted","fallback","baseline","lowHigh","build","maint","costH","costL","costFixed"];
function eq(a,b){if(a!==b)throw Error("ASSERT "+String(a)+" != "+String(b))}

function nat(x,max=1000000){return Number.isSafeInteger(x)&&x>=0&&x<=max}

function rec(x,ks){return x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.prototype.hasOwnProperty.call(x,k))}

function period(x){
  if(!rec(x,keys)||!keys.every(k=>nat(x[k]))||x.retired>x.stock||x.stock-x.retired+x.added>1000000||x.adopted>x.stock-x.retired+x.added||x.rerouted>x.requests||x.fallback>x.rerouted||(x.adopted===0&&x.rerouted>0))return {status:"INVALID_OR_UNKNOWN"};
  const stockNext=x.stock-x.retired+x.added;
  const direct=x.requests-x.rerouted,completedLow=x.rerouted-x.fallback;
  const baselineHigh=x.requests*x.baseline;
  const actualHigh=(direct+x.fallback)*x.baseline+x.rerouted*x.lowHigh+x.build+x.maint;
  const resourceSaved=baselineHigh-actualHigh;
  const costSaved=x.requests*x.costH-((direct+x.fallback)*x.costH+x.rerouted*x.costL+x.costFixed);
  return {status:"KNOWN",stockNext,direct,completedLow,baselineHigh,actualHigh,resourceSaved,costSaved};
}

function horizon(F,h,l,u,g){
  if(![F,h,l,u,g].every(x=>nat(x))||u===0||g>u)return {status:"INVALID_OR_UNKNOWN",first:null};
  const delta=(u-g)*h-u*l;
  if(delta<=0)return {status:"NO_CERTIFIED_RECOVERY",first:null,delta};
  return {status:"KNOWN",first:Number(BigInt(F)/BigInt(delta)+1n),delta};
}

function trajectory(rows){
  if(!Array.isArray(rows)||rows.length===0||rows.length>1000)return {status:"INVALID_OR_UNKNOWN"};
  let prev=null,R=0,C=0,A=0,B=0;
  for(let i=0;i<rows.length;i++){
    if(!Object.prototype.hasOwnProperty.call(rows,i))return {status:"INVALID_OR_UNKNOWN"};
    const x=rows[i],p=period(x);
    if(p.status!=="KNOWN"||(prev!==null&&x.stock!==prev))return {status:"INVALID_OR_UNKNOWN"};
    prev=p.stockNext;R+=p.resourceSaved;C+=p.costSaved;A+=p.actualHigh;B+=p.baselineHigh;
  }
  return {status:"KNOWN",stockNext:prev,resourceSaved:R,costSaved:C,actualHigh:A,baselineHigh:B};
}

function fixture(){return {stock:3,retired:1,added:2,adopted:2,requests:100,rerouted:80,fallback:10,baseline:10,lowHigh:1,build:100,maint:20,costH:20,costL:3,costFixed:240}}

function tests(){
  const counts={accounting:0,breakEven:0,stock:0,scenarios:0,trajectory:0,invalid:0};
  const b=fixture();
  for(let n=0;n<=8;n++)for(let u=0;u<=n;u++)for(let f=0;f<=u;f++)for(const h of [0,1,5])for(const l of [0,1,3])for(const a of [0,2]){
    const x={...b,requests:n,rerouted:u,fallback:f,baseline:h,lowHigh:l,build:a,maint:1,costH:h,costL:l,costFixed:a+1};
    const p=period(x);let used=a+1,cost=a+1,completed=0;
    for(let j=0;j<n;j++){
      if(j<u){used+=l;cost+=l;if(j<f){used+=h;cost+=h}else completed++}
      else{used+=h;cost+=h}
    }
    eq(p.actualHigh,used);eq(p.completedLow,completed);eq(p.resourceSaved,n*h-used);eq(p.costSaved,n*h-cost);counts.accounting++;
  }
  for(let F=0;F<=20;F++)for(let h=0;h<=6;h++)for(let l=0;l<=6;l++)for(let u=1;u<=5;u++)for(let g=0;g<=u;g++){
    const p=horizon(F,h,l,u,g);let first=null,cumulative=-F;
    for(let t=1;t<=21;t++){for(let i=0;i<u;i++){cumulative-=l;if(i>=g)cumulative+=h}if(cumulative>0){first=t;break}}
    eq(p.first,first);eq(p.status,first===null?"NO_CERTIFIED_RECOVERY":"KNOWN");counts.breakEven++;
  }
  for(let s=0;s<=8;s++)for(let r=0;r<=s;r++)for(let a=0;a<=8;a++)for(let d=0;d<=s-r+a;d++){
    const x={...b,stock:s,retired:r,added:a,adopted:d,rerouted:0,fallback:0};
    const p=period(x),ids=new Set(Array.from({length:s},(_,i)=>i));
    for(let i=0;i<r;i++)ids.delete(i);for(let i=0;i<a;i++)ids.add(s+i);
    eq(p.stockNext,ids.size);eq(p.status,"KNOWN");counts.stock++;
  }
  const scenarios=[
    [b,500,920],
    [{...b,rerouted:0,fallback:0},-120,-240],
    [{...b,rerouted:80,fallback:80},-200,-480],
    [{...b,build:800},-200,920],
    [{...b,costFixed:1600},500,-440],
    [{...b,retired:3,added:0,adopted:0,rerouted:0,fallback:0},-120,-240],
    [{...b,requests:200,rerouted:80,fallback:10},500,920],
    [{...b,requests:0,rerouted:0,fallback:0},-120,-240]
  ];
  for(const [x,R,C] of scenarios){const p=period(x);eq(p.resourceSaved,R);eq(p.costSaved,C);counts.scenarios++}
  const next={...b,stock:4,retired:2,added:1,adopted:2,build:0,maint:20,costFixed:40};
  const t=trajectory([b,next]);eq(t.stockNext,3);eq(t.resourceSaved,1100);eq(t.costSaved,2040);eq(t.actualHigh,900);eq(t.baselineHigh,2000);counts.trajectory++;
  eq(trajectory([b,b]).status,"INVALID_OR_UNKNOWN");counts.trajectory++;
  eq(trajectory([]).status,"INVALID_OR_UNKNOWN");counts.trajectory++;
  eq(trajectory(Array(1)).status,"INVALID_OR_UNKNOWN");counts.trajectory++;
  for(const x of [null,{...b,stock:-1},{...b,retired:4},{...b,adopted:5},{...b,adopted:0},{...b,rerouted:101},{...b,fallback:81},{...b,build:null},{...b,baseline:1.5},{...b,costL:NaN},{...b,extra:1},{...b,stock:1000000,retired:0,added:1}]){eq(period(x).status,"INVALID_OR_UNKNOWN");counts.invalid++}
  for(const args of [[null,2,1,2,0],[1,2,1,0,0],[1,2,1,2,3],[1,2,-1,2,0]]){eq(horizon(...args).status,"INVALID_OR_UNKNOWN");counts.invalid++}
  return counts;
}

console.log(tests());
```

| 測試類型 | 通過分組案例 |
| --- | ---: |
| 逐請求資源與成本帳本核對 | 2970 |
| 含回退的嚴格回收點窮舉 | 20580 |
| 有效能力存量與部署邊界 | 3105 |
| 合成正反情境 | 8 |
| 跨期銜接與拒絕 | 4 |
| 非法或缺失輸入拒絕 | 16 |
| 合計 | 26683 |

測試以逐請求累加、逐批次回收、顯式身份集合的簡化計數獨立核對公式。初版手算的貨幣範例被測試拒絕，已修正為 920、-440 及跨期累計 2040，重新執行全部檢查後才封存。分組案例可能重疊，均為合成規格檢查，不是蒸餾成功率、經濟預測準確率或真實需求反彈證據。沒有調用外部模型或真實市場資料。

## 8. 研究邊界與下一輪

本輪自主採用固定同質高階資源池、原任務群體、確定性整數帳本、單次完整回退、最終等價交付等簡化假設。尚未量測真實模型、蒸餾訓練、能力生命週期、付費需求、跨硬體成本或因果替代量。未修改 FSL 觀測引擎、指標庫、AIDCC Runtime 或其他上游倉庫。能力資格、實際部署及請求量的真實關係、共同依賴及多次回退需後續研究。

下一輪 SDIEB-03：需求反彈、智能體新需求與飽和反證。將既有群體的自替代節省與價格／品質改善的新增流量、智能體研究、機器人及新生產活動分離，建立條件式反彈閾值，保留高階需求擴張及總算力需求不降的反例。

## 9. 來源

- [R1] Hinton, G., Vinyals, O., & Dean, J. (2015). Distilling the Knowledge in a Neural Network. arXiv:1503.02531. https://arxiv.org/abs/1503.02531 。知識蒸餾背景；不是需求下降的證據。
- [R2] Chen, L., Zaharia, M., & Zou, J. (2023). FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance. arXiv:2305.05176. https://arxiv.org/abs/2305.05176 。模型近似與級聯選擇背景。
- [R3] SDIEB-01：https://github.com/EveMissLab/Frontier-Scaling-Lab/blob/5c6024a536265e63cdbeaf9c31b9e4ddb8dc336b/docs/sdieb/SDIEB-01.md
- [R4] AIDCC-00～12 固定結案版本（重點 01、07、10、11、12）：https://github.com/EveMissLab/EveComputeField/tree/b52fc0845c8fde0d30cd093864dcd3150713e4c1/research/AIDCC
- [R5] SDIEB-00：https://github.com/EveMissLab/Frontier-Scaling-Lab/blob/9f8e7637520bd8e7e053dd2ff9240adf1c54c217/docs/sdieb/SDIEB-00.md

本文未完成系統性文獻審查，不宣稱全球首創或成熟期泡沫已發生。

**智能可以創造更多需要智能的問題，也可以把曾經需要智能的問題轉化成不必反覆思考的能力；未來高階智能的需求，將取決於這兩種力量之間的關係。**
