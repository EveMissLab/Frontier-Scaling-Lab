# SDIEB-08｜多情境轉型、壓力測試與觀測指標：從需求到資本的有界整合

- English: Multi-Scenario Transformation, Stress Testing and Observation Indicators
- 作者：Neo.K｜EveMissLab（人機協作研究）
- 日期：2026-12-07（Asia/Taipei）
- 版本：v0.1
- 狀態：有限合成多期帳本、反向壓力測試及跨篇介面核對；非市場預測或實際部署
- Canonical source: docs/sdieb/SDIEB-08.md
- 父提交：501bbeb3c7e7f303d59bc1ea1a8f5de469a839d7
- 父篇 SDIEB-07 blob：2f3ce262d277a0066772e9ff466b0b764481a290

## 摘要

SDIEB-00～07 已分別建立能力充分性、智能自替代、需求反彈、資本交付滯後、可捕獲收益、按需智能激發及算力資產轉生的條件模型。本篇將其連接至一個明確受限的四期合成企業壓力帳本，並另行抽取父篇原始程式做跨介面核對。模型區分原群體的計畫高階算力節省、外部付費的新需求、內部智能體投入、有效容量、保留份額、轉用交付、收款及不可取消資本承諾。建立反向資金門檻與保留失效分離判準，保存需求成長使轉用不利、成熟期轉用有利、轉用需求弱、相容性未知、收款壓力、容量失效及內部需求增加等九種情境。未以合成情境校準現實經濟，不宣稱已發現任何實際泡沫、求得普遍最優企業策略或部署 AIDCC。

## 1. 壓力測試不是預測

本文借鑑壓力測試的情境分析方法。聯準會的 2026 監理壓力情境明示其假想路徑不是預測 [R1]；巴塞爾委員會的壓力測試指引要求情境內部一致並說明排除的重大風險 [R2]。兩者原本服務金融監理，本篇僅借用方法論，不宣稱本模型符合銀行監管標準。九個情境不附概率，不把通過比例當產業存活率，不任意假設相關性，未包含的市場風險需另列。

整合順序為：

    SDIEB-01：固定品質、外部需求及技術充分性前提
    SDIEB-02/03：原群體計畫需求與新增需求的分項帳本
    SDIEB-04：交付、退役與有效容量
    SDIEB-06/07：保留約束及可適配空窗
    SDIEB-05：外部計費、收款、資本付款及債務
    SDIEB-08：有限多期轉移、反例及逆向資金壓力

不將不同粒度的父篇輸出直接相加。本篇採新建的聚合模型，並僅在明確共同子域調用父篇函數作交叉核對；其餘連接仍為候選契約。SDIEB-01 的 P/F/U、06 的固定時隙、07 的完整交還與 05 的估值情境都有各自的證據權威。不能由合成欄位直接推得真實充分性、授權、交還或金融估值。

## 2. 期間、狀態與計畫需求

單一代表性企業，最多八期，主要比較四期。狀態包括期初 legacy/frontier 設備數、舊訂單到貨隊列、可動用現金、應收帳款、未償債務及是否已支付雙用途準備費。固定期初退役、到貨、隊列前移、容量核定、保留、服務配置、認列收入與現金付款的順序。新訂單依 SDIEB-04 的三期交付約定加入兩格隊列尾部。本篇假設每台到貨時支付同額資本款，未支付則在付款缺口停止；不假定未支付後仍可正式取得或擴張設備。試算列中的設備狀態只是該期計畫，只有 FUNDED 提交下一期狀態。

每個世代設備名義上提供 10 個共同計量的設備時隙。高階服務只在 frontier 池執行；legacy 池在此候選架構只提供已適配的其他用途。以同期間各池獨立核定的有效上限 $L_H,L_O$ 控制有效容量：

$$
K_H=\min(10N_F,L_H),\qquad K_O=\min(10N_L,L_O).
$$

這些時隙是假設性共同資源單位；不是原始 FLOPS、GPU 數與 token 的混合單位。有效上限須已包含共同電力、冷卻、網路、租約、拓撲及時間窗的外部可行分配。不能分別取得同一共享設施的最大上限後相加。此處不模擬實際電力、物理互連或設備相容性。H/O 的價格是各自按已交付時隙計量的合成服務價格，不表示客戶完成的問題數。

對固定既有付費任務群，沿用 SDIEB-02 的 Q、U、G、h、l、F、V。令 E 為另行獲得的付費高階時隙需求，A 為內部智能體研究時隙需求。本篇只研究既有群體沒有其他遷出及同池資源可加總的子域，假定 E、A 及 F/V 不重疊。定義計畫高階需求：

$$
D_P=(Q-U+G)h+Ul+E,\qquad D_I=F+V+A,
$$

$$
D_H=D_P+D_I,\qquad
S=(U-G)h-Ul-F-V,\qquad
D_H-Qh=E+A-S.
$$

S 是在全部等價任務可完成時的計畫節省，不是已實現節省；若容量截斷需求，不能仍宣稱 SDIEB-02 的等價交付成立。D_P 是按服務時隙可計費的計畫需求；D_I 是內部占用，不產生外部計費。假定低階嘗試所需的高階資源是付費計量契約的一部分；低階設備、監督等其他成本已透過獨立固定／變動成本假設覆蓋時才具有完整性。未實作真實完整成本清單。

## 3. 保留、轉用與不重複計量

令 H 為固定事前高階保留份額。若 $H>K_H$，直接返回 RESERVATION_BREACH，不使用未知未來容量承諾，不出售其他服務掩蓋高階缺口。若 $H\leq K_H$，按本輪自主選定的內部資源優先規則：

$$
I=\min(D_I,H),\quad P=\min(D_P,H-I),\quad I+P\leq H.
$$

這個次序只為研究內部需求排擠外部收入的反例，不推薦真實服務一定優先內部研究。若高階已承諾付費服務具有更高優先權，須另外建模。未服務需求保留為 $D_H-I-P$，不以降低服務量冒充節省。FUNDED 只表示期間資金足夠，並不等於所有請求均已交付。

兩種固定策略 KEEP、DUAL。KEEP 不承接其他計算；DUAL 只在技術相容性 P 且其他服務單位價格大於單位增量成本時交付。令 $\chi_L,\chi_F$ 為已核定相容性 P 的指示值，其他服務需求 D_O，則：

$$
O_{\max}=\chi_LK_O+\chi_F(K_H-H),\qquad
O=\min(D_O,O_{\max})
$$

其中 O 的公式只適用於 DUAL 且正單位貢獻；否則 O=0。F 表示確認不適配；U 不是零物理能力或零市場需求，而是本次不獲准使用，另保留 unknownO 診斷。優先使用 legacy 再用未保留 frontier，因此 $O=O_L+O_F$ 且 $H+O_F\leq K_H$、$O_L\leq K_O$。高階保留內未實際啟用的部分不回填。本聚合時隙不是 SDIEB-07 的實際工作段或終止證據，不能跨越高階保留；外部提供的可用量必須已取得交還與技術資格。若缺少可信時間窗或清理證據，實機仍應隔離。

**命題 08-A（同口徑有界配置守恆）。** 在容量上限、適配資格及上述分配前提成立時，內部高階使用、外部高階使用、未使用高階保留、其他用途 frontier 使用及其未配置份額的總和等於 K_H；legacy 的其他用途及未配置份額總和等於 K_O。證明：先由 $I+P\leq H$ 將 H 分為使用及未使用，再由 $O_F\leq K_H-H$ 將其補集分配，兩式相加即得。這不保證無物理共享瓶頸或實際完成任務，因有效上限和時間適配需外部證實。

## 4. 經營及現金帳本

P、O 為已交付、可計費的時隙，不是完整研究成果數。單位價格 $p_H,p_O$；對全部已使用高階（含內部）收取單位變動成本 $v_H$，其他交付成本 $v_O$；高階每保留份額的額外待命成本 a，固定負擔 f，首次採用 DUAL 的已承諾準備費 k（本合成口徑將其列入當期現金營運支出；不主張實際會計處理必然如此）。準備費即使沒有其他服務訂單仍支付。收入與現金支出為：

$$
Rev=p_HP+p_OO,
$$

$$
Op=v_H(I+P)+v_OO+aH+f+k.
$$

內部研究耗資源及成本，但不得直接視為外部收入。應收舊款收取 m，當期收入按外生千分比 $\eta$ 收取並向下取整，$M=m+\lfloor\eta Rev/1000\rfloor$；m 不超期初應收。未收部分留在應收帳本，沒有壞帳或其他營運資產負債。到貨量 J、到貨單位付款 c，當期既有資本付款 $X=cJ$；利息 i、到期本金 d、已承諾可動用借款 B；稅款固定為零，不含股利、股權注資、再融資費、清算、租賃與出售殘值。計畫期末現金：

$$
C'=C+M-Op-X-i-d+B.
$$

若 $C'<0$，返回 SHORTFALL 並停止，不假定新借款或負現金已支付。若非負，才提交現金、應收 $AR'=AR+Rev-M$ 及債務 $L'=L-d+B$。現金模型為期內總額，假定收款及融資在需要時可動用，不保證每個付款時點有足夠流動性。營運餘額 Rev-Op 非 FCFF 或公司估值；05 的權利口徑及估值情境仍須獨立核對。

**命題 08-B（反向資金門檻）。** 對固定且不依賴期初現金而改變的策略、容量、需求、收款及融資序列，假定所有非現金約束可行，令第 t 期淨現金流為 $f_t=M_t-Op_t-X_t-i_t-d_t+B_t$，則完整履行所列期間付款所需的最小期初現金為：

$$
C_{\min}=\max\left(0,\max_{1\leq t\leq H_T} -\sum_{j=1}^{t}f_j\right).
$$

證明：每期末現金等於期初現金加前綴淨流；所有前綴非負等價於期初現金不小於所有前綴赤字及零。故該值充足，任何較小非負值至少有一個赤字前綴。這一門檻只在固定序列的期間總額模型成立，不是任意融資、違約或內生調度系統的全域最小資金。若存在保留失效、未知輸入或其他非現金不可行，必須返回 UNRESOLVED，而非增加現金就假設可行。程式以有界大額現金試算取得前綴，再以所需資金代回；超過參考範圍則保持未閉合。所有欄位上界足以使已核定的八期合成支出低於試算額；未知條件不能因此通過。

**命題 08-C（同策略對照的有限現金差）。** 在兩個策略共有高階計畫、容量、保留、成本、債務、交付及到貨，且無其他服務影響原高階交付的前提下，若所有當期收入立即全額收款、沒有舊款差異，則完整可行路徑的期末現金差等於新增 O 的期間貢獻總和減去雙用途準備費及其他已列策略特有支出。證明逐期相減後加總。若一策略提前停止，不得比較它未發生的期末現金；可改用同條件的反向資金門檻或共同可行期間。若收款滯後、額外機會成本或共享瓶頸不同，需重新計算，不沿用此簡式。

## 5. 九個合成情境及反向壓力

固定期初 legacy=2、frontier=2、pending=[1,1]、cash=100、AR=0、debt=100，未改造。四期無新增訂單及退役；前兩期分別到貨一台（每台當期付款 35），其後不再到貨。每期利息 4、到期本金 10、無新增融資；H/O 價格 5/4、變動成本 2/1、待命 1、固定 20；首次 DUAL 額外費用 20。通常全額收款、無舊款收取且兩池有效上限足夠。成熟期 Q=10、U=8、G=1、h=2、l=0，第一期 F=2，其餘 F=0，V=2，E=4，A=0，H=20，D_O=20，兩池適配 P。原群體高階需求及容量不是全市場經濟數據。

growth 使用 U=G=F=V=0、E=[10,20,20,20]、H=[30,40,40,40]、D_O=0；growth-dual 在同需求支付準備費。weak-other 把 D_O 改為 2；incompatible 令 legacy=F、frontier=U；collection-shock 改為 50% 當期收款且期內不收舊款；capacity-shock 第二期高階有效上限降為 15；agent-internal 每期 A=8、H=30，無額外外部收入。這些設定均明示為 SYNTHETIC，不附發生機率或聲稱代表某企業。


| 情境 | 策略 | 結果（首次失效期） | 各期計畫期末現金 | 完整四期最小期初現金 |
| --- | --- | --- | --- | ---: |
| growth | KEEP | FUNDED | 91 / 102 / 148 / 194 | 9 |
| growth-dual | DUAL | FUNDED | 71 / 82 / 128 / 174 | 29 |
| mature-keep | KEEP | SHORTFALL @2 | 33 / -30 | 186 |
| mature-dual | DUAL | FUNDED | 73 / 70 / 102 / 134 | 30 |
| weak-other | DUAL | SHORTFALL @2 | 19 / -38 | 182 |
| incompatible | DUAL | SHORTFALL @2 | 13 / -50 | 206 |
| collection-shock | DUAL | SHORTFALL @2 | 8 / -60 | 226 |
| capacity-shock | DUAL | RESERVATION_BREACH @2 | 73 / — | UNRESOLVED |
| agent-internal | DUAL | FUNDED | 47 / 18 / 24 / 30 | 82 |

缺口列的負數只表示履行全部計畫付款所需額外資金，未提交期末狀態；破折號表示該期未進入財務計算。反向資金值來自固定情境的獨立試算，並非在已停止路徑上虛構後續收入。成熟 KEEP 的四期最小資金為 186；DUAL 為 30；初始 100 時前者第二期停止，後者四期末為 134。弱需求下即使嘗試轉用，也可能不及維持策略；在完整期路徑比較中，弱需求的資金門檻 182 仍低於 KEEP 186，但第二期缺口更大（38 對 30）。不可把不同時點的現金缺口和整體資金門檻混為一談。相容性未知情境的資金門檻 206 只反映保守拒絕未核定用途的操作政策，不證明設備不能轉用。收款衝擊即使交付及認列收入相同，資金門檻仍升至 226。容量衝擊是非現金約束，不能用本模型的初始現金修復。內部智能體活動增加高階資源需求及待命支出，沒有新增外部收入；成熟 DUAL 的期末現金由 134 降至 30。

本篇不將低階技術充分性、已批准任務的真實發生概率或資源上界當作測量結果。反例的功能是排除無條件主張，而不是找出最可能的未來。

## 6. 觀測指標與識別規格

以下是待填的觀測目錄，不是 FSL 既有資料庫的新版本。每項需要來源、有效時窗、資源單位、版本、品質門檻、範圍、取樣法、置信或可信界與 UNKNOWN 原因。現階段所有現實觀測狀態均為 UNMEASURED。

| ID | 觀測量及主要口徑 | 證據與反證責任 |
| --- | --- | --- |
| M01 | 固定任務群技術充分性 P/F/U；必要高階份額上下界 | 同契約獨立盲測；不得以通用模型分數代替 |
| M02 | 計畫與已實現自替代節省，回退及建置維護 | 同品質逐請求收據；失敗與未交付不得刪除 |
| M03 | 需求抵銷量、價格反彈與新用途 | 同期反事實；分離價格、品質及外生增量 |
| M04 | 智能體提出、授權、執行、交付及外部付費 | 根任務身份與合併收入；內部投入分列 |
| M05 | 訂單、待交付、到貨、退役及資本付款 | 合約、取消條件、驗收與付款時點 |
| M06 | 名義、技術、可用及保留容量；未滿足需求 | 分世代、地區、用途與共享資源；禁止重複容量 |
| M07 | 升階比例、共同尾風險、冷暖啟動及最高保留 | 真實條件分布及最壞資源界；不以平均取代峰值 |
| M08 | 其他用途適配、完整交還、交付及回填收入 | 版本資格、期限、靜止與收據；未知不准入 |
| M09 | 可捕獲收入、單位貢獻、收款、應收及資本負擔 | 財務口徑、實際付款、融資及會計期間 |
| M10 | 情境現金缺口、反向資金門檻及估值包絡 | 一致權利、期初現金、情境與未列風險 |
| M11 | 維持、雙用途、轉用、退出的增量價值 | 完整可行策略、轉換、退出及機會成本 |
| M12 | 未閉合證據、競爭解釋及否證狀態 | 預註冊標準；保留無泡沫、轉型不利及未知 |

M10 的流動性及估值是兩個獨立欄位群，不能把現金缺口當作股價偏離。判定成熟期結構性泡沫尚須跨期、跨公司及市場因果識別。若高階需求持續吸收容量、成本下降形成足夠收益或其他市場轉用有利，必須保留為強過剩主張的反證。若其他市場容量本身過剩，也可能使轉用無法改善經濟；未用本篇模型估計市場競爭均衡。

## 7. 可重播參考模型與跨篇核對

以下單一 JavaScript 程式僅處理普通、已嚴格解碼的合成資料。各期欄位及設備數有界；最多八期；未調用任何模型、實體資源或外部企業資料。q/u/g/h/l/build/maint 對應需求分解；paidNew/agentInternal 分別為新增付費與內部需求；reserve/hLimit/lLimit 為已核定外部容量條件；fitL/fitF 為其他用途三值資格；funding 只代表已取得可用的合成借款。fit U 保留診斷；不可用容量缺欄、無授權及無現實觀測值不填零。具備轉用條件不等於已完成實機驗收。

```javascript
const T=4,G=["P","F","U"],RK=["q","u","g","h","l","build","maint","paidNew","agentInternal","reserve","hLimit","lLimit","fitL","fitF","demandO","priceH","priceO","costH","costO","standby","fixed","collect1000","collectOld","interest","principal","funding","order","retireL","retireF"];
function eq(a,b){if(a!==b)throw Error("ASSERT "+String(a)+" != "+String(b))}

function nat(x,max=1000000){return Number.isSafeInteger(x)&&x>=0&&x<=max}

function rec(x,ks){return x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.prototype.hasOwnProperty.call(x,k))}

function dense(a,n){return Array.isArray(a)&&a.length===n&&Array.from({length:n},(_,i)=>Object.prototype.hasOwnProperty.call(a,i)).every(Boolean)}

function validState(s){
 return rec(s,["legacy","frontier","pending","cash","ar","debt","adapted"])&&nat(s.legacy,100)&&nat(s.frontier,100)&&dense(s.pending,2)&&s.pending.every(x=>nat(x,100))&&["cash","ar","debt"].every(k=>nat(s[k],1000000000))&&typeof s.adapted==="boolean";
}

function validRow(x){
 return rec(x,RK)&&RK.every(k=>k==="fitL"||k==="fitF"?G.includes(x[k]):nat(x[k],1000))&&x.u<=x.q&&x.g<=x.u&&x.collect1000<=1000&&x.order<=100&&x.retireL<=100&&x.retireF<=100;
}

function step(s,x,policy,adaptFee,unitCapex){
 if(!validState(s)||!validRow(x)||!["KEEP","DUAL"].includes(policy)||!nat(adaptFee,1000)||!nat(unitCapex,1000)||x.retireL>s.legacy||x.retireF>s.frontier||x.principal>s.debt||x.collectOld>s.ar)return {status:"INVALID_OR_UNKNOWN"};
 const legacy=s.legacy-x.retireL,arrived=s.pending[0],frontier=s.frontier-x.retireF+arrived,pending=[s.pending[1],x.order];
 if(frontier>100)return {status:"INVALID_OR_UNKNOWN"};
 const KH=Math.min(10*frontier,x.hLimit),KL=Math.min(10*legacy,x.lLimit);
 const oldH=x.q*x.h,paidH=(x.q-x.u+x.g)*x.h+x.u*x.l+x.paidNew,internalH=x.build+x.maint+x.agentInternal;
 const demandH=paidH+internalH;
 const raw={legacy,frontier,pending,arrived,KH,KL,oldH,paidH,internalH,demandH,reserve:x.reserve,saving:(x.u-x.g)*x.h-x.u*x.l-x.build-x.maint,offset:x.paidNew+x.agentInternal};
 if(x.reserve>KH)return {status:"RESERVATION_BREACH",...raw};
 const useInternal=Math.min(internalH,x.reserve),soldH=Math.min(paidH,x.reserve-useInternal),usedH=useInternal+soldH;
 const eligibleL=x.fitL==="P"?KL:0,eligibleF=x.fitF==="P"?KH-x.reserve:0,eligibleO=eligibleL+eligibleF;
 const soldO=policy==="DUAL"&&x.priceO>x.costO?Math.min(x.demandO,eligibleO):0,otherL=Math.min(soldO,eligibleL),otherF=soldO-otherL;
 const unknownO=policy==="DUAL"&&x.demandO>soldO&&((x.fitL==="U"&&KL>0)||(x.fitF==="U"&&KH>x.reserve));
 const revenueH=soldH*x.priceH,revenueO=soldO*x.priceO,revenue=revenueH+revenueO;
 const currentCollect=Math.floor(revenue*x.collect1000/1000),collect=x.collectOld+currentCollect;
 const adapt=policy==="DUAL"&&!s.adapted?adaptFee:0;
 const opex=usedH*x.costH+soldO*x.costO+x.reserve*x.standby+x.fixed+adapt;
 const capex=arrived*unitCapex,projectedCash=s.cash+collect-opex-capex-x.interest-x.principal+x.funding;
 const facts={...raw,useInternal,soldH,usedH,eligibleO,soldO,otherL,otherF,unknownO,unmetH:demandH-usedH,unmetO:x.demandO-soldO,highReservedUnused:x.reserve-usedH,frontierUnallocated:KH-x.reserve-otherF,legacyUnallocated:KL-otherL,revenueH,revenueO,revenue,collect,opex,operating:revenue-opex,adapt,capex,projectedCash,gap:Math.max(0,-projectedCash)};
 if(projectedCash<0)return {status:"SHORTFALL",...facts};
 const next={legacy,frontier,pending,cash:projectedCash,ar:s.ar+revenue-collect,debt:s.debt-x.principal+x.funding,adapted:s.adapted||policy==="DUAL"};
 if(!validState(next))return {status:"INVALID_OR_UNKNOWN"};
 return {status:"FUNDED",...facts,state:next};
}

function run(s,rows,policy,fee,capex){
 if(!Array.isArray(rows)||rows.length===0||rows.length>8||!dense(rows,rows.length))return {status:"INVALID_OR_UNKNOWN"};
 let ledger=[],current=s;
 for(let i=0;i<rows.length;i++){
  const v=step(current,rows[i],policy,fee,capex);ledger.push(v);
  if(v.status!=="FUNDED")return {status:v.status,at:i+1,ledger,state:null};
  current=v.state;
 }
 return {status:"FUNDED",ledger,state:current};
}

function requiredCash(s,rows,policy,fee,capex){
 if(!validState(s))return {status:"UNRESOLVED",cause:"INVALID_OR_UNKNOWN"};
 const probe=100000000,v=run({...s,cash:probe},rows,policy,fee,capex);
 if(v.status!=="FUNDED")return {status:"UNRESOLVED",cause:v.status};
 const need=Math.max(0,...v.ledger.map(x=>probe-x.projectedCash));
 const check=run({...s,cash:need},rows,policy,fee,capex);
 if(check.status!=="FUNDED")return {status:"UNRESOLVED",cause:check.status};
 return {status:"KNOWN",need};
}

function initial(){return {legacy:2,frontier:2,pending:[1,1],cash:100,ar:0,debt:100,adapted:false}}

function row(patch={}){return {q:10,u:8,g:1,h:2,l:0,build:2,maint:2,paidNew:4,agentInternal:0,reserve:20,hLimit:1000,lLimit:1000,fitL:"P",fitF:"P",demandO:20,priceH:5,priceO:4,costH:2,costO:1,standby:1,fixed:20,collect1000:1000,collectOld:0,interest:4,principal:10,funding:0,order:0,retireL:0,retireF:0,...patch}}

function scenarios(){
 const mature=Array.from({length:T},(_,i)=>row({build:i===0?2:0}));
 const growth=Array.from({length:T},(_,i)=>row({u:0,g:0,build:0,maint:0,paidNew:i===0?10:20,reserve:i===0?30:40,demandO:0}));
 return [["growth",growth,"KEEP"],["growth-dual",growth,"DUAL"],["mature-keep",mature,"KEEP"],["mature-dual",mature,"DUAL"],["weak-other",mature.map(x=>({...x,demandO:2})),"DUAL"],["incompatible",mature.map(x=>({...x,fitL:"F",fitF:"U"})),"DUAL"],["collection-shock",mature.map(x=>({...x,collect1000:500})),"DUAL"],["capacity-shock",mature.map((x,i)=>({...x,hLimit:i===1?15:1000})),"DUAL"],["agent-internal",mature.map(x=>({...x,agentInternal:8,reserve:30})),"DUAL"]];
}

function summary(){
 return scenarios().map(([id,rows,p])=>{
  const r=run(initial(),rows,p,20,35),need=requiredCash(initial(),rows,p,20,35);
  return {id,policy:p,status:r.status,at:r.at||null,cash:r.ledger.map(x=>x.projectedCash??null),highDemand:r.ledger.map(x=>x.demandH??null),highCapacity:r.ledger.map(x=>x.KH??null),otherSold:r.ledger.map(x=>x.soldO??null),externalRevenue:r.ledger.map(x=>x.revenue??null),gap:r.status==="SHORTFALL"?r.ledger.at(-1).gap:null,need:need.need??null};
 });
}

function independent(s,x,p,fee,cx){
 let slots=Array(Math.min(10*(s.frontier-x.retireF+s.pending[0]),x.hLimit)).fill("free");
 const legacy=Array(Math.min(10*(s.legacy-x.retireL),x.lLimit)).fill("free");
 if(x.reserve>slots.length)return "RESERVATION_BREACH";
 for(let i=0;i<x.reserve;i++)slots[i]="reserved";
 let internal=0,paid=0,other=0;
 const getH=kind=>{const i=slots.indexOf("reserved");if(i<0)return false;slots[i]=kind;return true};
 for(let i=0;i<x.build+x.maint+x.agentInternal;i++)if(getH("internal"))internal++;
 const paidJobs=[];
 for(let i=0;i<x.q;i++){
  if(i<x.u){paidJobs.push(x.l);if(i<x.g)paidJobs.push(x.h)}else paidJobs.push(x.h);
 }
 paidJobs.push(x.paidNew);
 for(const n of paidJobs)for(let i=0;i<n;i++)if(getH("paid"))paid++;
 if(p==="DUAL"&&x.priceO>x.costO)for(let i=0;i<x.demandO;i++){
  if(x.fitL==="P"&&legacy.includes("free")){legacy[legacy.indexOf("free")]="other";other++}
  else if(x.fitF==="P"&&slots.includes("free")){slots[slots.indexOf("free")]="other";other++}
 }
 let revenue=paid*x.priceH+other*x.priceO,received=x.collectOld+Math.floor(revenue*x.collect1000/1000),out=x.fixed+x.interest+x.principal+s.pending[0]*cx+(p==="DUAL"&&!s.adapted?fee:0);
 for(const a of slots){if(a!=="free"&&a!=="other")out+=x.standby;if(a==="paid"||a==="internal")out+=x.costH;if(a==="other")out+=x.costO}
 out+=legacy.filter(a=>a==="other").length*x.costO;
 return {paid,internal,other,revenue,received,balance:s.cash+received+x.funding-out,otherF:slots.filter(a=>a==="other").length,otherL:legacy.filter(a=>a==="other").length,frontierUnallocated:slots.filter(a=>a==="free").length,legacyUnallocated:legacy.filter(a=>a==="free").length};
}

function tests(){
 const c={accounting:0,reverse:0,scenario:0,invalid:0},base=row();
 for(let q=0;q<=4;q++)for(let u=0;u<=q;u++)for(let g=0;g<=u;g++)for(const reserve of [0,3,10,20])for(const fit of G)for(const policy of ["KEEP","DUAL"])for(const collection of [0,500,1000]){
  const s={...initial(),cash:20,ar:2},x=row({q,u,g,reserve,fitF:fit,fitL:fit,paidNew:2,agentInternal:1,build:1,maint:1,hLimit:10,lLimit:10,demandO:4,collect1000:collection,collectOld:1,principal:1,interest:1});
  const v=step(s,x,policy,3,2),o=independent(s,x,policy,3,2);
  if(o==="RESERVATION_BREACH")eq(v.status,o);else{
   eq(v.soldH,o.paid);eq(v.useInternal,o.internal);eq(v.soldO,o.other);eq(v.revenue,o.revenue);eq(v.collect,o.received);eq(v.projectedCash,o.balance);
   for(const k of ["otherL","otherF","frontierUnallocated","legacyUnallocated"])eq(v[k],o[k]);
   eq(v.status,o.balance<0?"SHORTFALL":"FUNDED");eq(v.demandH-v.oldH,v.offset-v.saving);
   eq(v.usedH<=v.reserve,true);eq(v.soldO<=v.eligibleO,true);eq(v.reserve+v.otherF+v.frontierUnallocated,v.KH);eq(v.otherL+v.legacyUnallocated,v.KL);
   if(v.state){eq(v.state.ar,s.ar+o.revenue-o.received);eq(v.state.debt,s.debt-x.principal+x.funding)}
  }c.accounting++;
 }
 for(let fee=0;fee<=5;fee++)for(let d=0;d<=5;d++)for(const policy of ["KEEP","DUAL"])for(const collection of [500,1000]){
  const s={...initial(),pending:[0,0],cash:0};
  const rows=[row({demandO:d,reserve:10,build:0,maint:0,paidNew:0,collect1000:collection,fixed:1,interest:0,principal:0}),row({demandO:d,reserve:10,build:0,maint:0,paidNew:0,collect1000:collection,fixed:1,interest:0,principal:0})];
  const v=requiredCash(s,rows,policy,fee,0);eq(v.status,"KNOWN");
  eq(run({...s,cash:v.need},rows,policy,fee,0).status,"FUNDED");
  if(v.need>0)eq(run({...s,cash:v.need-1},rows,policy,fee,0).status,"SHORTFALL");
  let brute=0;while(run({...s,cash:brute},rows,policy,fee,0).status!=="FUNDED"){brute++;if(brute>1000)throw Error("bound")}
  eq(v.need,brute);c.reverse++;
 }
 const m=Object.fromEntries(summary().map(x=>[x.id,x]));
 for(const [k,status] of Object.entries({"growth":"FUNDED","growth-dual":"FUNDED","mature-keep":"SHORTFALL","mature-dual":"FUNDED","weak-other":"SHORTFALL","incompatible":"SHORTFALL","collection-shock":"SHORTFALL","capacity-shock":"RESERVATION_BREACH","agent-internal":"FUNDED"})){eq(m[k].status,status);c.scenario++}
 eq(m["growth"].cash.at(-1)-m["growth-dual"].cash.at(-1),20);c.scenario++;
 eq(m["mature-keep"].at,2);eq(m["mature-keep"].gap,30);eq(m["mature-dual"].cash.at(-1),134);c.scenario++;
 const q=step(initial(),row({fitL:"U",fitF:"F"}),"DUAL",20,35);eq(q.soldO,0);eq(q.unknownO,true);c.scenario++;
 const z=step(initial(),row({priceO:1}),"DUAL",20,35);eq(z.soldO,0);c.scenario++;
 const i=step(initial(),row({agentInternal:20,reserve:20}),"KEEP",20,35);eq(i.soldH,0);eq(i.revenueH,0);eq(i.usedH,20);c.scenario++;
 for(const x of [null,{...base,u:11},{...base,g:9},{...base,fitF:null},{...base,collect1000:1001},{...base,collectOld:1},{...base,retireF:3},{...base,principal:101},{...base,priceH:null},{...base,extra:1}]){eq(step(initial(),x,"DUAL",20,35).status,"INVALID_OR_UNKNOWN");c.invalid++}
 eq(step({...initial(),pending:Array(2)},base,"KEEP",20,35).status,"INVALID_OR_UNKNOWN");c.invalid++;
 eq(run(initial(),Array(1),"KEEP",20,35).status,"INVALID_OR_UNKNOWN");c.invalid++;
 eq(requiredCash({...initial(),cash:null},[base],"KEEP",20,35).status,"UNRESOLVED");c.invalid++;
 return c;
}

function block(s){return s.match(/```javascript\n([\s\S]*?)\n```/)[1]}

function parent(s,names){return Function(block(s).replace(/console\.log\(tests\(\)\);\s*$/,"return {"+names.join(",")+"};"))()}

function bridge(sources){
 const p2=parent(sources[2],["period"]),p3=parent(sources[3],["flow"]),p4=parent(sources[4],["advance"]),p5=parent(sources[5],["period"]);
 const counts={demand:0,capital:0,finance:0,reservation:0};
 for(const [id,rows,policy] of scenarios()){
  let s=initial();
  for(const x of rows){
   const v=step(s,x,policy,20,35);if(v.status==="INVALID_OR_UNKNOWN")throw Error(id);
   const q=p2.period({stock:1,retired:0,added:0,adopted:1,requests:x.q,rerouted:x.u,fallback:x.g,baseline:x.h,lowHigh:x.l,build:x.build,maint:x.maint,costH:0,costL:0,costFixed:0});
   eq(q.actualHigh+x.paidNew+x.agentInternal,v.demandH);eq(q.resourceSaved,v.saving);
   if(v.KH>0&&s.frontier>0){
    const f=p3.flow({baseFixed:q.baselineHigh,actualFixed:q.actualHigh,baseRest:0,lostRest:0,direct:x.paidNew,newHuman:0,agent:x.agentInternal,other:0,capacityBase:10*s.frontier,capacityActual:v.KH});
    eq(f.delta,v.demandH-v.oldH);eq(f.actual,v.demandH);counts.demand++;
   }
   const a=p4.advance({legacy:s.legacy,frontier:s.frontier,pending:s.pending},{retireLegacy:x.retireL,retireFrontier:x.retireF,order:x.order});
   eq(a.state.legacy,v.legacy);eq(a.state.frontier,v.frontier);eq(JSON.stringify(a.state.pending),JSON.stringify(v.pending));counts.capital++;
   if(v.soldO===0&&v.status!=="RESERVATION_BREACH"){
    const f=p5.period({cash:s.cash,ar:s.ar,debt:s.debt},{demand:v.paidH,capacity:x.reserve-v.useInternal,price:x.priceH,variable:x.costH,fixed:v.useInternal*x.costH+x.reserve*x.standby+x.fixed+v.adapt,dep:0,collect:v.collect,capex:v.capex,interest:x.interest,principal:x.principal,draw:x.funding,equity:0,tax:0});
    eq(f.status,v.status);eq(f.projectedCash,v.projectedCash);eq(f.revenue,v.revenue);eq(f.gap,v.gap);counts.finance++;
   }
   if(v.status!=="FUNDED")break;s=v.state;
  }
 }
 const p6=parent(sources[6],["solve","fixture"]),p7=parent(sources[7],["solve","fixture"]);
 for(const cap of [1,2])for(const prob of [0,200,1000])for(const deadline of [2,4])for(const budget of [11,13,26]){
  const qs=["a","b"].map(id=>({...p6.fixture(id),pUpper:prob,deadline})),v=p6.solve(qs,Array(6).fill(2),Array(6).fill(cap),budget);
  const y=p7.fixture();y.nodes.forEach(n=>{n.high="P";n.fit.general="P";n.power=1});y.power=Array(6).fill(cap);y.holds=[];
  const modes=v.assignments.filter(a=>a.mode==="H"||a.mode==="C");
  modes.forEach((a,i)=>y.holds.push({node:y.nodes[i].id,epoch:1,lo:a.mode==="C"?1:0,hi:a.mode==="C"?3:2}));
  for(let t=0;t<6;t++)eq(y.holds.filter(h=>h.lo<=t&&t<h.hi).length,v.highReserved[t]);
  y.jobs=y.jobs.slice(0,1);y.jobs[0].kind="general";y.jobs[0].run=1;y.jobs[0].cleanup=1;
  const w=p7.solve(y);eq(w.status,"KNOWN");
  for(const a of w.assignments)for(const h of y.holds)if(a.node===h.node)eq(a.end<=h.lo||a.start>=h.hi,true);
  counts.reservation++;
 }
 return counts;
}

console.log(tests());
console.log(JSON.stringify(summary()));
```

將上述程式存為受信本地 .cjs/.js，可執行 tests 及 summary。bridge(sources) 另接受八篇父原稿的完整 UTF-8 字串（索引 0～7），僅應執行下列固定提交的已核對可信原稿；動態抽取 JavaScript 並執行，不得用於任意不受信檔案。本輪透過受權 GitHub 介面讀回固定父提交並核對下表 blob SHA，將原稿陣列傳給 bridge，實際執行所有測試。可在本地另以 Git blob 雜湊核對父篇，讀取後追加調用 bridge；CLI 下載與檔案讀取包裝器不在此程式中，也未聲稱本地 Node CLI 已執行。

| 父篇 | 固定 blob SHA |
| --- | --- |
| SDIEB-00 | 2b17a48d3b0cc923433b5e5aaf9bcf621f5b2ba8 |
| SDIEB-01 | c5fc1d218d23172003192420294764ea5203c515 |
| SDIEB-02 | 02c91b821843fcd379af14a80b000fdab0b968c3 |
| SDIEB-03 | c599239292ffc188ada9ed8d45a93f86b8c50a1b |
| SDIEB-04 | ddcb0b2f548b11f915f3e259a30a5137c158e46f |
| SDIEB-05 | b26f82495ea20e12939ac1c7754ae5c6d5862da0 |
| SDIEB-06 | de06b59ac89098bdd4525c0f4d3af65ea833dd30 |
| SDIEB-07 | 2f3ce262d277a0066772e9ff466b0b764481a290 |

跨篇核對限制如下。02→03→08 比對計畫資源帳本及淨需求變動，只適用共同單位，02 成本欄位填零僅作被忽略的測試佔位，不是財務輸入。04→08 比對設備隊列，沒有宣稱實際交付。05→08 只對 O=0 且保留未失效的單商品子域，將內部資源成本及待命等支出合成當期固定帳目；不把雙用途的不同收入強塞進單商品模型。06→07 的獨立兩設備小時窗案例，使用固定的 H/C 高階窗映射至不同節點，逐時隙核對保留與其他工作無衝突；低階池獨立存在，只轉接高階窗，不證明全鏈動態授權、低階資源與共享物理功率均已閉合。08 的聚合容量情境沒有調用此細排程；有效上限及保留是外生已核定假設。

| 驗證項目 | 通過分組案例 |
| --- | ---: |
| 逐時隙與現金獨立核對 | 2520 |
| 反向資金門檻及整數窮舉 | 144 |
| 固定正反情境 | 14 |
| 非法／缺失資料拒絕 | 13 |
| 本輪模型合計 | 2691 |
| 02/03→08 計畫需求 | 26 |
| 04→08 設備存量 | 26 |
| 05→08 單商品財務子域 | 12 |
| 06→07 保留轉接 | 36 |
| 跨篇核對合計 | 100 |

上述各分組可能重疊，跨篇檢查並非獨立市場樣本。未聲稱已全域重播 00～07 全部測試，或證明全部接口正確；這是 SDIEB-09 的審查工作。

## 8. 邊界、未閉合問題與下一輪

本輪自主選定單一企業、兩種固定策略、分池時隙、已核定容量上限、內部高階需求優先、legacy 優先轉用、固定保留、到貨付款、外生收款及有限整數現金帳本。未實作連續資產轉換策略、取消訂單、跨期內生定價、破產清算、經濟折舊、實際稅務、股權估值、概率性市場預測或真實需求；所有現實指標未測。未修改 FSL 引擎、指標庫或 AIDCC Runtime。AIDCC G1/G2（全鏈 ExecutionEnvelope、持久交易及可信終止）仍阻斷實際部署。完整商品策略須進一步納入 SDIEB-04/05/07 的退出及估值口徑。本研究不支持為了轉型而先購置設備，也不支持將全部高階資產永久停用。

下一輪 SDIEB-09：全域驗收、反證總帳與政策／工程邊界。從固定提交重新讀取 00～08、完整重播各模型及本篇接口、審查公式及契約缺口；建立技術、需求、產能、流動性、估值與轉用的證據層級及獨立反證判準，保留尚未量測的觀測計畫與工程阻斷，不把研究原稿完成率誤稱產品成熟度。

## 9. 來源與追溯

- [R1] Board of Governors of the Federal Reserve System. 2026 Stress Test Scenarios. https://www.federalreserve.gov/publications/2026-stress-test-scenarios.htm （檢索 2026-12-07）。
- [R2] Basel Committee on Banking Supervision. Basel Consolidated Guidelines, RMA30: Stress testing, 30.28–30.29. https://www.bis.org/committees/bcbs/basel-consolidated-guidelines/module/rma/30 （檢索 2026-12-07）。銀行監理背景，非本模型驗收規範。
- [R3] SDIEB-00～07 固定研究原稿：https://github.com/EveMissLab/Frontier-Scaling-Lab/tree/501bbeb3c7e7f303d59bc1ea1a8f5de469a839d7/docs/sdieb
- [R4] AIDCC-00～12 固定結案版本：https://github.com/EveMissLab/EveComputeField/tree/b52fc0845c8fde0d30cd093864dcd3150713e4c1/research/AIDCC

本文未進行完整系統性文獻審查、產業實證或投資收益評級。研究的新意主張限於將成熟智能的反身替代、需求反彈、保留與資本承諾組成一套保留反例的條件式壓力帳本。

**成熟智能產業的出路，不是證明每一份既有資本都值得保留，而是讓每一份資本在需求改變之後，仍有被重新配置、合理退出，或者以更有價值的方式重新存在的可能。**
