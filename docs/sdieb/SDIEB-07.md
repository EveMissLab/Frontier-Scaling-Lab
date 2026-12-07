# SDIEB-07｜算力資產轉生：由 AI 供應商走向智能計算與超級計算供應商

- English: Compute Asset Reincarnation — From AI Providers to Intelligence-Mediated General and High-Performance Computing Providers
- 作者：Neo.K｜EveMissLab（人機協作研究）
- 日期：2026-12-07（Asia/Taipei）
- 版本：v0.1
- 狀態：候選產業架構、條件式命題與有限模型；非實際設備轉用或投資收益證據
- Canonical source: docs/sdieb/SDIEB-07.md
- 父篇：SDIEB-06，commit 147447bb942c2fc8cba3329559b189e3cb2ab3ec，blob de06b59ac89098bdd4525c0f4d3af65ea833dd30

## 摘要

SDIEB-00～05 建立成熟智能需求與算力資本錯配的條件假說，SDIEB-06 建立按需智能激發原理（ODIIP）。本篇提出算力資產轉生的候選產業架構：將有權使用的既有 AI 計算基礎設施分為高階保留、時間窗雙用途、專用轉用及經濟退出，透過 AIDCC 的意圖契約及計算構成選擇適配服務。建立不干擾高階保留的保守回填、截斷試行與可信交還、以及同權利口徑的增量經濟策略支配命題。有限模型以獨立笛卡兒枚舉、逐時隙核對、有限停止窗與跨世代負控制驗證。舊設備仍具功能不代表轉用有利，轉用收入也不能假設必然存在。本文不宣稱一般 AI 加速器可替代全部 HPC、不主張目前模型服務的訂閱者有權調用供應商硬體，亦不預測實際產業或投資回報。

## 1. 資產轉生與既有雲端計算的關係

「算力資產轉生」（Compute Asset Reincarnation, CAR）是本文對候選策略的命名：資產的原主要用途及其邊際價值改變後，在有權且技術相容的前提下，重新配置其生產服務、交易方式或殘餘資產，以延長有經濟或公共價值的服務生命。它不等同永久延長使用、不等同物理再生，也不要求每台設備都保存。資料中心的電力、冷卻、網路、建築與儲存可能比專用加速器更易重新利用；但各自有成本、授權、區位及生命週期，不能合併成無限制通用算力。

雲端資源池、彈性配置及計量服務早已存在（NIST SP 800-145 [R1]）；HPC 的資源預約與回填排程亦非新概念，例如 Slurm 的排程與預約指南 [R2][R3]。部分 AI 加速器本來就支援科學計算，公開 H100 產品規格分列 FP64、不同低精度 Tensor 運算、記憶體及互連 [R4]。不能用任一精度峰值推論所有硬體、演算法或叢集性能；本篇未分析任何具體設備價格或實測吞吐。新意主張限於把既有機制與成熟智能自替代、峰值升階保障、AIDCC 智能媒介及資產經濟壽命連接，而非宣稱發明雲端租賃、HPC 或回填排程。

| 策略 | 主要服務 | 不可省略的條件 |
| --- | --- | --- |
| keep | 維持原高階訓練／推理及暖備 | 需求、保留、服務契約及維護 |
| dual | 在有效空窗服務一般智能或其他計算 | 不侵入受保護窗、可核驗恢復 |
| convert | 將部分資產長期專供適配計算／改造基礎設施 | 剩餘高階承諾仍可履行、真實需求、改造驗收 |
| exit | 轉售、再部署至他處、回收或退役 | 安全資料清除、合約、環境及退場成本 |

分類按決策時窗及資產權利；不必對全資料中心採同一策略。每份資源同時只能在其可證明的分割與約束內被配置。永久轉用後不得仍把同一容量計為高階待命。若設備不再能創造足夠的未來淨價值，退出本身也是合理候選，不應為追求表面利用率而強行運行。

## 2. 智能計算供應商的候選服務

AIDCC 將需求由「我要租某種機器」延伸為「我要取得符合指定契約的計算結果」。其候選交易可分為原有模型推理、原始算力租賃、由智能媒介生成的有界計算契約、經驗證成果服務及已授權的能力庫重用。每種計價與責任不同：資源時間、已售作業、完成且驗證的交付，以及固定容量保留不可重複計收或把內部移轉當外部收入。

候選流程：意圖與品質門檻→AIDCC 型別契約及 ExecutionEnvelope→ODIIP 路由（直接低階／高階／有界升階／拒絕）→可信資源目錄及租約→EveComputeField 或其他已驗收後端→獨立驗證與資源收據→安全結算及釋放。高階智能主要負責未閉合語義及計算構成，不必在確定性執行迴圈常駐。使用者必須持有相應資源、資料及執行授權；模型不能自行取得雲端供應商的閒置硬體權限。

能力相容性以工作負載和版本為單位，至少核對數值精度、指令／函式庫、記憶體及頻寬、互連拓撲、資料位置、輸出驗證、隔離、能耗及服務時間。一般批次搜尋、獨立模擬、渲染或科學矩陣運算是候選需求，不代表任何 GPU、FP64 或跨主機任務已適配。AIDCC-11/12 本機前綴和負控制顯示公式遠快於構成額外 DAG 或多進程；因此服務也應能拒絕不值得組成超級計算機的問題，不能以調用更多設備本身作為成功指標。真正 HPC 性能及可交付精度尚須獨立基準。

## 3. 高階保留與時間窗雙用途

沿用 SDIEB-06 的最壞升階保留。令設備集合 I，時隙 $t\in\{0,\ldots,T-1\}$，$H_{i,t}\in\{0,1\}$ 為已核定高階保留（含高階恢復及必要管理窗口），$O_{i,t}\in\{0,1\}$ 為其他用途占用。設備視為不可再分割整體，$w_i$ 為固定時窗功率上界；共享功率配額 $W_t$ 已扣除模型之外的共同基載與其他承諾。必要條件：

$$
H_{i,t}+O_{i,t}\leq1,\qquad
\sum_i w_i(H_{i,t}+O_{i,t})\leq W_t.
$$

同時要求設備 live、epoch、租約、工作負載相容性、數據及權限、驗證、清理均已核定。實際共享冷卻、記憶體、網路、儲存及跨節點互連亦需另立硬限制，本輪不模擬。

令其他作業 j 的最壞工作時間 $d_j>0$、停止後清理與必要恢復的上界 $c_j>0$，釋出時間 $a_j$、要求的完整交還期限 $b_j$。若於 s 啟動，整個占用為半開窗 $[s,s+d_j+c_j)$。只有該窗在租約內、滿足 $a_j\leq s$、$s+d_j+c_j\leq b_j$，且與所有高階及其他作業保留無衝突才可准入。清理包括停止、資料／記憶體隔離、恢復高階所需狀態（若已納入高階保留，則不得重複計時）、驗證及安全交還。所有時間界必須覆蓋實際後端，不可以平均執行時間代替。

**命題 07-A（受保護時間窗的條件式不干擾）。** 在固定已核定 H、可信最壞占用窗、原子容量權威及所有共享瓶頸均已覆蓋的前提下，若對任意可准入 O 都滿足上述硬限制，且每個 O 實際活動及清理窗為保留窗的子集，則加入 O 不會占用 H 已保留的物理資源。證明：逐設備、逐時隙，實際占用不超保留占用，兩類資源互斥且總功率不超 W；因此 H 的已核定配額不被 O 侵占。證畢。這不證明高階模型必定正常、服務一定成功或設備沒有物理故障；無預告的提前升階亦不在已核定 H 的保證內。

平均空閒不等同可售空窗。即使高階平均啟動率很低，若所有空窗都短於其他任務完整工作與交還時間，則不能按本模式售出該任務。若需隨時立即啟動的緊急高階服務，必須保留相應專用容量，或另證實可接受的最大召回時間；不能藉期待其他任務很快結束來覆蓋承諾。共享高階保留在本輪不可撤銷，O 只利用 H 外的可行時隙。

## 4. 可截斷試行與可信交還

對較長作業，若其契約允許部分進度、可停止或保存檢查點（未來重啟需另計重新驗證及成本），並有可信清理／恢復界，則可另規劃截斷工作段。設高階最遲交還點為 r，工作段從 s 開始，原需 d，清理界 c。最遲停止點為：

$$
u=\min(s+d,r-c).
$$

若 $u\leq s$，沒有正工作窗；若 $u<s+d$，只得到 SEGMENT_ONLY，不得把未完成作業計為已交付或預認完整成果收入。若契約禁止部分工作，則不准入。此只描述固定召回時點前的候選段，不代表任意時間都可無代價搶占，亦不宣稱能在設備故障或 kernel 無法停止時強制實現 c。

**命題 07-B（已驗證交還與停止請求非等價）。** 若資源轉讓須由可信權威確認當前唯一 grant（設備、世代、執行身份及生效時間）的 READY_FOR_HIGH 證據，且期限內未收到符合綁定的證據則隔離，則舊世代或不同工作之證據、僅發送停止命令及逾期證據均不能使新工作獲得即時交還資格。證明由接受條件的合取可知，任一不符皆不能產生 READY_HIGH。若未及時靜止，應報告高階 SLA 可能失效，不可用邏輯釋放掩蓋物理衝突。此為條件式控制不變量，不是終止活性證明、實際密碼學認證或故障隔離的實證。

handoff 參考函數只檢查合成身份、時間、證據旗標及結果類型。生產版需唯一且不可重用的完整 ExecutionEnvelope、可信 monotonic clock、原子 fencing、可核驗靜止、清理、狀態恢復及故障處理；同一 epoch 內 grant 也不得重用身份。AIDCC-12 已發現 X01/X02 跨介面反例，G1/G2 尚未閉合。本篇沒有修改其權威或宣稱補完實機安全。

## 5. 空窗收益、機會成本及永久轉用

有限單窗規劃中，對已取得需求與合約的候選作業 j，令 $v_j^L$ 為完整等價交付後可實現增量收入下界，$c_j^U$ 為完整增量成本上界（含建立、運算、冷暖切換、驗證、清理、電力及需分攤的保留／機會成本）。此成本須與基準策略一致，不能重複扣除已入帳高階服務的固定成本。求解器在固定 H、不超最壞額外預算與資源硬門檻之下，最大化所選完整作業的條件式貢獻下界：

$$
\max_{J'\subseteq J}\sum_{j\in J'}(v_j^L-c_j^U).
$$

同值時先選較少最壞支出，再選較少作業數，最後固定 ASCII 配置順序。空集合合法，因此不會為填滿算力而強行接負貢獻工作。收益下界依賴實際等價交付與可收款條件，不是無條件收益保證；若工作失敗，其成本仍可發生，而交付收入不能預認。截斷段不進入本輪完整作業的收益求解。固定 H 的保留成本與預算由前級獨立核定；O 的預算是額外未占用額度，不能重複支用前級。此模型不計概率、不模擬工作實際完成，僅規劃可行窗與有條件價值。

跨期策略比較須將 keep、dual、convert、exit 放在相同資產權利、決策時點、期限、折現及需求情境下；分別核算未來可實現收入、額外運維、等待及恢復、工程改造、停機損失、原高階服務減少的機會成本、未來替換／稅務及殘值。不應把已沉沒採購成本再次充當增量支出，也不應把替代出售的價值重複扣除。可用四個策略各自的完整未來淨價值區間 $[L_s,U_s]$ 表示（沿用 SDIEB-04/05 的相同口徑，並非本文程式推算的真實 NPV）。

**命題 07-C（具資格的保守策略支配）。** 在已列固定菜單、所有必要資格及價值界均已核定的條件下，若策略 s 可行且 $L_s>U_j$ 對所有其他可行策略 j 成立，則 s 在所有符合該區間的價值實現中嚴格優於其他列入的可行策略。證明由下界與上界的傳遞性。若僅剩一個可行策略，只表示其在列入菜單中唯一，並非收益為正；若有任何未知資格、未知必要價值或區間重疊，返回 UNRESOLVED。被確認不可行的策略可以排除，不可將未知當作不可行。這只比較有限菜單，其他未納入選項與新需求仍可改變結論。

## 6. 合成情境與可反證觀測

六時隙、兩台不可分割設備：a 支援高階及 general/tensor，但不支援 fp64；b 支援 general/fp64，不支援高階及 tensor。每台功率為 2，租約至時隙 6。a 的高階保留為 [3,6)。另有三個合成已批准作業，每個需要 2 時隙工作及 1 時隙清理：general 作業的成本上界 3、完整交付收入下界 8，兩個 fp64 各為 4、9。額外總預算 11。

| 條件 | 合法完整作業計畫 | 成本上界 | 條件貢獻下界 |
| --- | --- | ---: | ---: |
| 每時隙共享功率 4 | a:[0,3) 一個 general；b:[0,3)、[3,6) 兩個 fp64 | 11 | 15 |
| 每時隙共享功率 2 | a:[0,3) 一個 general | 3 | 5 |
| b 的 fp64 相容性未知 | 一個 general；不批准 fp64 | 3 | 5 |
| 三個作業皆無收入下界 | 不配置其他作業 | 0 | 0 |
| 高階保留 epoch 失配 | BLOCKED_HIGH；停止本次新增准入 | 不計 | 不計 |

這些是假資料。功率 2 時，a 在 [3,6) 已消耗全部共享功率，即使 b 空閒也不能工作；兩台設備的名義空閒不能相加為可售服務。若工作需 5 時隙而召回點為 3，清理界為 1，明示允許截斷且證據 P 時只能執行到 2，不能宣稱完成。若到召回期限仍無可信 READY_FOR_HIGH，則隔離並承認可能失約。

正式觀測須預先固定設備／服務版本、基準與替代用途、實際訂單及收款、品質與精度、完整負載與傳輸、可用及保留窗口、最壞清理與恢復、故障及撤權、真實能源與機會成本、改造及退出現金流。對計算服務保留直接 CPU／GPU、現有 HPC、AIDCC 轉譯與混合路由的同交付對照；保留簡單公式負控制。若適配需求不足、硬體效率太低、交還界不可靠、共享瓶頸不可覆蓋或轉用成本超收益，須如實記為不適配、未知或不經濟，而非強制轉用。即使轉用有利，也不能由局部收入推論足以吸收所有前沿 AI 投資或消除成熟期金融泡沫。

## 7. 有限參考模型與驗證

程式僅在隔離 JavaScript 中處理嚴格解碼普通合成資料。T=6、最多兩台設備、三個作業，最多十二個固定保留；每作業整台配置，固定功率上界、工作與清理時間，沒有實際 GPU、網路、模型或資源權限。solve 先核驗全部高階保留，再枚舉其他作業；oracle 以獨立笛卡兒掃描及逐時隙重建占用核對目標。segment 檢驗固定召回點與截斷窗；handoff 是無狀態合成權威判準，非持久交易或認證；strategy 比較外部已核定淨價值區間，不自行評估真實公司。UNKNOWN 不轉為零能力或零成本。

```javascript
const T=6,G=["P","F","U"],KINDS=["general","fp64","tensor"];
function eq(a,b){if(a!==b)throw Error("ASSERT "+String(a)+" != "+String(b))}

function nat(x,max=1000000){return Number.isSafeInteger(x)&&x>=0&&x<=max}

function signed(x){return Number.isSafeInteger(x)&&Math.abs(x)<=1000000}

function rec(x,ks){return x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.prototype.hasOwnProperty.call(x,k))}

function dense(x,max){return Array.isArray(x)&&x.length<=max&&Array.from({length:x.length},(_,i)=>Object.prototype.hasOwnProperty.call(x,i)).every(Boolean)}

function id(x){return typeof x==="string"&&/^[a-z][a-z0-9-]{0,31}$/.test(x)}

function node(n){return rec(n,["id","epoch","live","high","fit","until","power"])&&id(n.id)&&nat(n.epoch)&&n.epoch>0&&G.includes(n.live)&&G.includes(n.high)&&rec(n.fit,KINDS)&&KINDS.every(k=>G.includes(n.fit[k]))&&nat(n.until,T)&&nat(n.power,4)&&n.power>0}

function hold(h){return rec(h,["node","epoch","lo","hi"])&&id(h.node)&&nat(h.epoch)&&h.epoch>0&&nat(h.lo,T)&&nat(h.hi,T)&&h.lo<h.hi}

function job(j){return rec(j,["id","kind","gate","cleanupProof","ready","deadline","run","cleanup","cost","credit"])&&id(j.id)&&KINDS.includes(j.kind)&&G.includes(j.gate)&&G.includes(j.cleanupProof)&&["ready","deadline","run","cleanup"].every(k=>nat(j[k],T))&&j.ready<j.deadline&&j.run>0&&j.cleanup>0&&nat(j.cost)&&nat(j.credit)}

function valid(x){
 return rec(x,["nodes","holds","jobs","power","budget"])&&dense(x.nodes,2)&&x.nodes.every(node)&&new Set(x.nodes.map(n=>n.id)).size===x.nodes.length&&dense(x.holds,12)&&x.holds.every(hold)&&dense(x.jobs,3)&&x.jobs.every(job)&&new Set(x.jobs.map(j=>j.id)).size===x.jobs.length&&dense(x.power,T)&&x.power.length===T&&x.power.every(p=>nat(p,8))&&nat(x.budget,3000000)
}

function order(a,b){return a.id<b.id?-1:a.id>b.id?1:0}

function solve(x){
 if(!valid(x))return {status:"INVALID_OR_UNKNOWN"};
 const nodes=x.nodes.slice().sort(order),jobs=x.jobs.slice().sort(order),busy=nodes.map(()=>Array(T).fill(false)),power=Array(T).fill(0);
 for(const h of x.holds){
   const i=nodes.findIndex(n=>n.id===h.node),n=nodes[i];
   if(!n||n.epoch!==h.epoch||n.live!=="P"||n.high!=="P"||h.hi>n.until)return {status:"BLOCKED_HIGH"};
   for(let t=h.lo;t<h.hi;t++){
     if(busy[i][t]||power[t]+n.power>x.power[t])return {status:"BLOCKED_HIGH"};
     busy[i][t]=true;power[t]+=n.power;
   }
 }
 let best=null;
 function better(v){return best===null||v.net>best.net||(v.net===best.net&&(v.cost<best.cost||(v.cost===best.cost&&(v.jobs<best.jobs||(v.jobs===best.jobs&&v.code<best.code)))))}
 function visit(k,chosen,cost,net){
   if(k===jobs.length){
     const a=chosen.filter(v=>v!==null),v={net,cost,jobs:a.length,code:chosen.map(v=>v===null?"~":v.node+":"+v.start).join("|"),assignments:a,power:power.slice()};
     if(better(v))best=v;return;
   }
   const j=jobs[k];visit(k+1,[...chosen,null],cost,net);
   if(j.gate!=="P"||j.cleanupProof!=="P"||cost+j.cost>x.budget)return;
   for(let i=0;i<nodes.length;i++){
     const n=nodes[i];if(n.live!=="P"||n.fit[j.kind]!=="P")continue;
     for(let start=j.ready;start+j.run+j.cleanup<=Math.min(j.deadline,n.until);start++){
       const end=start+j.run+j.cleanup,ts=Array.from({length:end-start},(_,v)=>v+start);
       if(ts.some(t=>busy[i][t]||power[t]+n.power>x.power[t]))continue;
       for(const t of ts){busy[i][t]=true;power[t]+=n.power}
       visit(k+1,[...chosen,{job:j.id,node:n.id,epoch:n.epoch,start,workEnd:start+j.run,end}],cost+j.cost,net+j.credit-j.cost);
       for(const t of ts){busy[i][t]=false;power[t]-=n.power}
     }
   }
 }
 visit(0,[],0,0);return {status:"KNOWN",...best};
}

function oracle(x){
 const nodes=x.nodes.slice().sort(order),jobs=x.jobs.slice().sort(order),radix=1+nodes.length*T;
 let best=null;
 for(let k=0;k<radix**jobs.length;k++){
   let z=k,ok=true,cost=0,net=0,count=0,code=[],tasks=[];
   for(const h of x.holds){
     const n=nodes.find(n=>n.id===h.node);
     if(!n||n.live!=="P"||n.high!=="P"||n.epoch!==h.epoch||n.until<h.hi){ok=false;break}
     tasks.push({n,lo:h.lo,hi:h.hi})
   }
   if(!ok)return {status:"BLOCKED_HIGH"};
   // Check high reservations separately, even for empty candidate.
   for(let t=0;t<T;t++){
     const running=tasks.filter(a=>a.lo<=t&&t<a.hi);
     if(new Set(running.map(a=>a.n.id)).size!==running.length||running.reduce((s,a)=>s+a.n.power,0)>x.power[t])return {status:"BLOCKED_HIGH"};
   }
   for(const j of jobs){
     const a=z%radix;z=Math.floor(z/radix);
     if(a===0){code.push("~");continue}
     const n=nodes[Math.floor((a-1)/T)],lo=(a-1)%T,hi=lo+j.run+j.cleanup;
     if(j.gate!=="P"||j.cleanupProof!=="P"||n.live!=="P"||n.fit[j.kind]!=="P"||lo<j.ready||hi>j.deadline||hi>n.until){ok=false;break}
     count++;cost+=j.cost;net+=j.credit-j.cost;code.push(n.id+":"+lo);tasks.push({n,lo,hi});
   }
   if(!ok||cost>x.budget)continue;
   for(let t=0;t<T;t++){
     const a=tasks.filter(v=>v.lo<=t&&t<v.hi);
     if(new Set(a.map(v=>v.n.id)).size!==a.length||a.reduce((s,v)=>s+v.n.power,0)>x.power[t]){ok=false;break}
   }
   if(!ok)continue;
   const v={status:"KNOWN",net,cost,jobs:count,code:code.join("|")};
   if(best===null||[-v.net,v.cost,v.jobs].some((a,i,arr)=>arr.slice(0,i).every((b,j)=>b===[-best.net,best.cost,best.jobs][j])&&a<[-best.net,best.cost,best.jobs][i])||(v.net===best.net&&v.cost===best.cost&&v.jobs===best.jobs&&v.code<best.code))best=v;
 }
 return best;
}

function segment(start,run,cleanup,cutoff,partial,proof){
 if(![start,run,cleanup,cutoff].every(v=>nat(v,T))||run===0||cleanup===0||start>=cutoff||typeof partial!=="boolean"||!G.includes(proof))return {status:"INVALID_OR_UNKNOWN"};
 if(proof!=="P"||start+cleanup>=cutoff)return {status:"NO_WINDOW"};
 const stop=Math.min(start+run,cutoff-cleanup);
 if(stop===start+run)return {status:"FULL",stop,readyBy:stop+cleanup};
 return partial?{status:"SEGMENT_ONLY",stop,readyBy:stop+cleanup}:{status:"NO_WINDOW"};
}

function handoff(g,r,now){
 if(!rec(g,["node","epoch","job","start","cutoff"])||!id(g.node)||!nat(g.epoch)||g.epoch===0||!id(g.job)||!nat(g.start,T)||!nat(g.cutoff,T)||g.start>=g.cutoff||!nat(now,T)||now<g.start)return "INVALID_OR_UNKNOWN";
 const bound=rec(r,["node","epoch","job","at","proof","kind"])&&r.node===g.node&&r.epoch===g.epoch&&r.job===g.job&&nat(r.at,T)&&r.at>=g.start&&r.at<=now&&r.at<=g.cutoff&&r.proof==="P"&&r.kind==="READY_FOR_HIGH";
 if(now<=g.cutoff&&bound)return "READY_HIGH";
 return now<g.cutoff?"WAIT_OR_STOPPING":"QUARANTINE";
}

function interval(x){return dense(x,2)&&x.length===2&&signed(x[0])&&signed(x[1])&&x[0]<=x[1]}

function strategy(xs){
 const names=["keep","dual","convert","exit"];
 if(!rec(xs,names)||!names.every(k=>rec(xs[k],["gate","value"])&&G.includes(xs[k].gate)&&(xs[k].value===null||interval(xs[k].value))))return "INVALID_OR_UNKNOWN";
 if(names.some(k=>xs[k].gate==="U"||(xs[k].gate==="P"&&xs[k].value===null)))return "UNRESOLVED";
 const eligible=names.filter(k=>xs[k].gate==="P");
 if(eligible.length===0)return "NO_FEASIBLE_STRATEGY";
 return eligible.find(k=>eligible.every(j=>j===k||xs[k].value[0]>xs[j].value[1]))||"UNRESOLVED";
}

function fixture(){
 const mk=(id,kind,cost,credit)=>({id,kind,gate:"P",cleanupProof:"P",ready:0,deadline:6,run:2,cleanup:1,cost,credit});
 return {nodes:[{id:"a",epoch:1,live:"P",high:"P",fit:{general:"P",fp64:"F",tensor:"P"},until:6,power:2},{id:"b",epoch:1,live:"P",high:"F",fit:{general:"P",fp64:"P",tensor:"F"},until:6,power:2}],holds:[{node:"a",epoch:1,lo:3,hi:6}],jobs:[mk("j0","general",3,8),mk("j1","fp64",4,9),mk("j2","fp64",4,9)],power:Array(T).fill(4),budget:11};
}

function clone(x){return JSON.parse(JSON.stringify(x))}

function tests(){
 const c={allocation:0,permutation:0,window:0,handoff:0,value:0,scenario:0,invalid:0},b=fixture();
 let seed=20261207;function rand(n){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)%n}
 for(let i=0;i<512;i++){
   const x=clone(b);
   x.nodes.forEach(n=>{n.live=i%3===0?G[rand(3)]:"P";n.until=1+rand(T);n.power=1+rand(4);n.high=i%4===0?G[rand(3)]:"P";n.fit=Object.fromEntries(KINDS.map(k=>[k,i%3===0?G[rand(3)]:"P"]))});
   x.holds=i%4===0?[{node:"a",epoch:1+rand(2),lo:rand(3),hi:3+rand(4)}]:i%4===1?[]:[{node:"a",epoch:1,lo:3,hi:4}];
   if(i%4===2){x.nodes[0].until=6;x.nodes[0].live="P";x.nodes[0].high="P"}
   x.jobs=x.jobs.slice(0,rand(4));for(const j of x.jobs){j.kind=KINDS[rand(3)];j.ready=rand(3);j.deadline=3+rand(4);j.run=1+rand(3);j.cleanup=1+rand(2);j.cost=rand(6);j.credit=rand(12);j.gate=i%3===0?G[rand(3)]:"P";j.cleanupProof=i%3===0?G[rand(3)]:"P"}
   x.power=Array.from({length:T},()=>rand(9));x.budget=rand(14);
   const got=solve(x),o=oracle(x);eq(got.status,o.status);
   if(got.status==="KNOWN"){for(const k of ["net","cost","jobs","code"])eq(got[k],o[k]);eq(got.power.every((p,t)=>p<=x.power[t]),true)}
   c.allocation++;
   eq(JSON.stringify(solve({...x,nodes:x.nodes.slice().reverse(),jobs:x.jobs.slice().reverse(),holds:x.holds.slice().reverse()})),JSON.stringify(got));c.permutation++;
 }
 // Exhaust every feasible small integer window and compare latest possible stop.
 for(let start=0;start<T;start++)for(let cut=start+1;cut<=T;cut++)for(let run=1;run<=T;run++)for(let clean=1;clean<=T;clean++)for(const p of [false,true])for(const proof of G){
   const v=segment(start,run,clean,cut,p,proof),stops=[];
   if(proof==="P")for(let end=start+1;end<=Math.min(start+run,T);end++)if(end+clean<=cut)stops.push(end);
   const last=stops.length?Math.max(...stops):null,exp=last===null?"NO_WINDOW":last===start+run?"FULL":p?"SEGMENT_ONLY":"NO_WINDOW";
   eq(v.status,exp);if(exp!=="NO_WINDOW"){eq(v.stop,last);eq(v.readyBy,last+clean)}c.window++;
 }
 const g={node:"a",epoch:2,job:"j",start:0,cutoff:4};
 for(const n of ["a","b"])for(const ep of [1,2,3])for(const j of ["j","k"])for(let at=0;at<=T;at++)for(let now=0;now<=T;now++)for(const proof of G)for(const kind of ["READY_FOR_HIGH","STOP_SENT"]){
   const r={node:n,epoch:ep,job:j,at,proof,kind};
   const ready=n==="a"&&ep===2&&j==="j"&&at<=now&&now<=4&&proof==="P"&&kind==="READY_FOR_HIGH";
   eq(handoff(g,r,now),ready?"READY_HIGH":now<4?"WAIT_OR_STOPPING":"QUARANTINE");c.handoff++;
 }
 const ints=[];for(let a=-1;a<=2;a++)for(let b=a;b<=2;b++)ints.push([a,b]);
 for(const keep of ints)for(const dual of ints)for(const convert of ints){
   const xs={keep:{gate:"P",value:keep},dual:{gate:"P",value:dual},convert:{gate:"P",value:convert},exit:{gate:"F",value:null}},winner=new Set();let tie=false;
   for(let a=keep[0];a<=keep[1];a++)for(let d=dual[0];d<=dual[1];d++)for(let e=convert[0];e<=convert[1];e++){
     const v=[a,d,e],m=Math.max(...v),ids=v.map((x,i)=>x===m?["keep","dual","convert"][i]:null).filter(Boolean);
     if(ids.length!==1)tie=true;else winner.add(ids[0]);
   }
   eq(strategy(xs),!tie&&winner.size===1?[...winner][0]:"UNRESOLVED");c.value++;
 }
 const v=solve(b);eq(v.jobs,3);eq(v.net,15);eq(v.cost,11);eq(v.code,"a:0|b:0|b:3");c.scenario++;
 const low=solve({...b,power:Array(T).fill(2)});eq(low.jobs,1);eq(low.net,5);eq(low.code,"a:0|~|~");c.scenario++;
 const stale=clone(b);stale.holds[0].epoch=2;eq(solve(stale).status,"BLOCKED_HIGH");c.scenario++;
 const blocked=clone(b);blocked.nodes[0].high="U";eq(solve(blocked).status,"BLOCKED_HIGH");c.scenario++;
 const unknown=clone(b);unknown.nodes[1].fit.fp64="U";eq(solve(unknown).jobs,1);c.scenario++;
 const zero=clone(b);zero.jobs.forEach(j=>j.credit=0);eq(solve(zero).jobs,0);c.scenario++;
 const risky=clone(b);risky.jobs.forEach(j=>j.cleanupProof="U");eq(solve(risky).jobs,0);c.scenario++;
 const overlap=clone(b);overlap.holds.push({...overlap.holds[0]});eq(solve(overlap).status,"BLOCKED_HIGH");c.scenario++;
 eq(segment(0,5,1,3,true,"P").status,"SEGMENT_ONLY");c.scenario++;
 eq(handoff(g,null,4),"QUARANTINE");c.scenario++;
 const choices={keep:{gate:"P",value:[10,12]},dual:{gate:"P",value:[15,18]},convert:{gate:"F",value:null},exit:{gate:"P",value:[0,4]}};
 eq(strategy(choices),"dual");c.scenario++;
 eq(strategy({...choices,convert:{gate:"U",value:null}}),"UNRESOLVED");c.scenario++;
 eq(strategy({...choices,dual:{gate:"P",value:[9,18]}}),"UNRESOLVED");c.scenario++;
 eq(strategy({keep:{gate:"F",value:null},dual:{gate:"F",value:null},convert:{gate:"F",value:null},exit:{gate:"P",value:[-2,0]}}),"exit");c.scenario++;
 for(const x of [null,{...b,budget:-1},{...b,power:Array(6)},{...b,nodes:[b.nodes[0],b.nodes[0]]},{...b,jobs:[b.jobs[0],b.jobs[0]]},{...b,jobs:[{...b.jobs[0],kind:"shell"}]},{...b,jobs:[{...b.jobs[0],cleanup:0}]},{...b,holds:[{...b.holds[0],lo:6}]},{...b,nodes:[{...b.nodes[0],epoch:"1"}]},{...b,extra:1}]){eq(solve(x).status,"INVALID_OR_UNKNOWN");c.invalid++}
 eq(segment(0,2,1,3,"yes","P").status,"INVALID_OR_UNKNOWN");c.invalid++;
 eq(handoff({...g,epoch:0},null,4),"INVALID_OR_UNKNOWN");c.invalid++;
 eq(strategy({...choices,exit:{gate:"P",value:[3,1]}}),"INVALID_OR_UNKNOWN");c.invalid++;
 return c;
}

console.log(tests());
```

| 測試類型 | 通過分組案例 |
| --- | ---: |
| 有限配置與獨立笛卡兒掃描 | 512 |
| 設備、保留及作業輸入順序核對 | 512 |
| 有限停止／完整交還窗口 | 4536 |
| 世代、作業、證據及期限交還負控制 | 3528 |
| 策略支配與整數區間補全 | 1000 |
| 合成正反例 | 14 |
| 非法及缺失資料拒絕 | 13 |
| 合計 | 10115 |

固定種子配置包含不相容、未知、已占用及不同共享功率情境。所有測試是有限規格驗證，部分案例重疊，不是市場樣本、硬體基準、密碼學安全或生產級搶占證據。交還缺證時的隔離只表示不得准入新工作，不能保證實體已靜止。

## 8. 研究邊界與下一輪

本輪自主採用兩台不可分割設備、固定六時隙、高階保留優先、完整工作與清理窗、單一共享功率上界及保守增量經濟菜單。尚未實測真實設備轉用、跨主機 HPC、實際可搶占性、電力、外部收入及經濟壽命。未修改既有 FSL 引擎、AIDCC Runtime、EML-NOVA 或 UFA；不公開私有來源。後續工程仍須先閉合 AIDCC G1/G2，再按 G3～G8 驗收，不能直接調用供應商資源。

下一輪 SDIEB-08：多情境轉型、壓力測試與觀測指標。將 00～07 的有效需求、自替代、反彈、投資交付、現金流、升階保留及轉用約束組成透明的有限情境帳本，保存不轉型更有利、轉用不足、需求吸收容量及資本時滯造成缺口等反例；真實缺失指標保持 UNKNOWN。不得在未閉合接口間直接把不同資源單位及收入合併。

## 9. 來源與追溯

- [R1] Mell, P. & Grance, T. (2011). The NIST Definition of Cloud Computing. NIST SP 800-145. https://doi.org/10.6028/NIST.SP.800-145
- [R2] SchedMD, Slurm Workload Manager, Scheduling Configuration Guide, Backfill Scheduling. https://slurm.schedmd.com/sched_config.html （檢索 2026-12-07）。回填的既有方法背景，不等同本文最壞時間界保證。
- [R3] SchedMD, Advanced Resource Reservation Guide. https://slurm.schedmd.com/reservations.html （檢索 2026-12-07）。既有預約與維護窗口背景。
- [R4] NVIDIA H100 GPU 官方產品規格：https://www.nvidia.com/zh-tw/data-center/h100/ （檢索 2026-12-07）。不同精度、記憶體及互連的規格示例；不採行銷加速倍率為本篇實證。
- [R5] SDIEB-00～06 固定版本：https://github.com/EveMissLab/Frontier-Scaling-Lab/tree/147447bb942c2fc8cba3329559b189e3cb2ab3ec/docs/sdieb
- [R6] AIDCC-00～12 固定結案版本（重點 05、06、07、09、11、12）：https://github.com/EveMissLab/EveComputeField/tree/b52fc0845c8fde0d30cd093864dcd3150713e4c1/research/AIDCC

本文未完成系統性文獻審查，不宣稱全球首創或成熟期 AI 產業泡沫已發生。研究增量是資產轉用與峰值智能保障的耦合，不是對投資收益或設備用途的承諾。

**智能供應商真正值得保留的，不一定是每一代模型與每一台舊機器，而是讓已有的計算基礎設施，在智能需求改變之後，仍然能找到值得為文明運作的理由。**
