# SDIEB-05｜估值、可捕獲收益與資本承諾的壓力傳導

- English: Valuation, Capturable Returns and Transmission of Capital-Commitment Stress
- 作者：Neo.K｜EveMissLab（人機協作研究）
- 日期：2026-12-07（Asia/Taipei）
- 版本：v0.1
- 狀態：條件式形式化、合成現金流與估值模型；非真實企業分析或投資建議
- Canonical source: docs/sdieb/SDIEB-05.md
- 父篇：SDIEB-04，commit a849be83cf05e1c65e3434a7de1309950ce160f1，blob ddcb0b2f548b11f915f3e259a30a5137c158e46f

## 摘要

前四篇研究智能能力充分性、自替代、需求反彈與資本供應時滯。本篇將技術成功及需求變化傳導至收入、營運利潤、資本支出、現金流、再融資及估值。明確區分文明價值、使用價值、外部可捕獲收入、應收款、期間獲利、現金缺口與金融估值錯置。提出營收成長不保證利潤成長、有獲利仍可出現現金缺口，以及有限情境估值與逆向現金流要求的條件式命題。以受限整數現金帳本、逐單位獨立核對及 BigInt 有理數估值重播驗證。所有情境均為假資料；不宣稱任何 AI 公司已發生泡沫，不預測未來股價。

## 1. 由能力到可捕獲收益的傳導

智能能力是生產要素，不直接等於收入。SDIEB-01 已證明在固定候選菜單中，低階能力充分時高階能力仍可能有額外願付價值。SDIEB-02 的自替代亦可能增加供應商競爭優勢，即使高階推理資源使用下降。必須分開記錄：

| 層次 | 衡量對象 |
| --- | --- |
| 文明及使用價值 | 真實交付的效益、品質及風險，含非貨幣效益 |
| 有效需求 | 在給定價格、權限及預算下的可服務需求 |
| 可捕獲收入 | 供應商從外部交易取得的對價，依一致會計期間認列 |
| 營運收益 | 收入扣除生產、服務與固定營運成本 |
| 現金流 | 已收現金、實付成本、再投資及融資 |
| 資本價值 | 對未來權利與淨現金流的條件估值 |

訂閱、API、企業授權、計算租賃及成果服務的收入確認不同；不可把 token 使用量直接當收入。合併口徑內部移轉不得重複列為外部收入；免費用戶、補貼及尚未收款的收入須分列。下文只研究固定單期、同品質、按交付計費、單一可比較資源池的簡化特例。

## 2. 營收成長與盈利成長的非等價性

令 R 為有效需求，K 為可交付容量，$z=\min(R,K)$ 為已售交付量，p 為單位收入，v 為單位變動現金成本，f 為固定營運現金成本。忽略非現金營運項目時，收入 A 與扣折舊前營運餘額 E：

$$
A=pz,\qquad E=(p-v)z-f.
$$

在同一成本與會計口徑下，兩期即使 $A_1>A_0$，仍可能 $E_1\leq E_0$。具體差值為：

$$
E_1-E_0=(A_1-A_0)-(v_1z_1-v_0z_0)-(f_1-f_0).
$$

**命題 05-A（營收與營運增益分離）。** 若新增變動成本與固定負擔之和不少於新增收入，則扣折舊前營運餘額不增加；若嚴格大於新增收入，餘額下降。證明由上述等式得出。此為條件帳本，非「價格下降必然使利潤下降」的定律。若效率改善、需求增加、服務組合或成本下降足以補償降價，則盈利可同步提升。營運餘額不等同實際企業 EBITDA 全部會計調整或自由現金流。

固定設備及資本支出未必能隨需求立即收縮（SDIEB-04）。當成熟智能的必要比例降低，新服務價格下降，或競爭使使用者取得大部分成本節省時，供應商未必能捕獲與社會價值相稱的新增收益。反之，新的高價值用途或有利的成本結構可吸收壓力。這兩條相反路徑都應保留。

## 3. 利潤、現金流與資本承諾

令期初可自由動用現金 C、應收帳款 A_R、未償借款 L。當期按交付確認收入 A，實際收款 M，假定沒有壞帳、預收款、其他營運資產負債，且 $0\leq M\leq A_R+A$。現金營運成本 O、非現金折舊 d、應付且當期實付利息 i、外生當期稅款 t、當期必須支付的資本支出 X、到期本金 P、已實際可取得並在到期前可動用的借款 B、權益注資 Z。假定全部現金營運成本及稅款在期內支付，不處理股利、匯率、限制現金、租賃、違約加速到期、資產出售或分期發票。所得簡化盈餘為：

$$
NI=A-O-d-i-t.
$$

當期扣現金營運與資本支出、尚未扣利息與本金的現金流量為 $J=M-O-t-X$。J 使用實際含融資稅務效果的稅款，不直接稱為 FCFF。計畫付款後期末現金：

$$
C'=C+J-i-P+B+Z.
$$

**命題 05-B（盈利與流動性分離）。** 在已核定收款、付款及融資時間的上述單期總額模型中，若

$$
O+t+X+i+P>C+M+B+Z,
$$

則履行全部付款承諾至少還需增加左側與右側之差的現金。即使 NI 為正也可能成立。證明由現金守恆得出。若差額不為正，只代表期間總額足夠，不保證任一時點的現金充足、未違反契約或企業具長期清償能力。模型在缺口出現時停止，不把負現金記作已付清，不自動假設借款成功。若全部款項已履行，則應收及債務的期末帳本分別為 $A_R'=A_R+A-M$ 與 $L'=L-P+B$；本金不超過期初債務，新增借款本期不再還本。延期、可取消支出及新增注資可作替代情境，但不得把未承諾融資計入可用現金。

BIS 企業債務展期研究指出再融資條件及利息負擔可能隨利率環境變化 [R2]。SDIEB 的研究增量是將此既有機制接到成熟智能需求錯配，而不是創造新的清償理論。資本支出支付可能來自早期承諾，與當期需求、營收和新訂單不在同一時間尺度。負現金流也可能是具正淨現值的合理成長投資；必須核對付款時點、可用融資、預期回報與風險，而非直接判定企業破產。

## 4. 合成資本壓力情境

以期初現金 100、應收 0、借款 500，兩期容量分別 120、200，需求分別 100、150。單價從 10 降至 8，單位變動成本從 4 降至 3；固定成本從 200 升至 350。折舊為 100、180，利息為 50、60，稅款假定為 0。所有資料為合成貨幣單位。

| 項目 | 第一期 | 第二期（計畫未融資） |
| --- | ---: | ---: |
| 已售交付量 | 100 | 150 |
| 認列營收 | 1000 | 1200 |
| 實際收款 | 1000 | 900 |
| 現金營運成本 | 600 | 800 |
| 扣折舊前營運餘額 | 400 | 400 |
| 簡化盈餘 | 250 | 160 |
| 到期資本支出 | 200 | 400 |
| 到期本金 | 100 | 200 |
| 利息 | 50 | 60 |
| 期初現金 | 100 | 150 |
| 計畫期末現金（缺口前） | 150 | -410 |

交付量增長 50%，營收增長 20%，但營運餘額不變，營運餘額占收入比由 40% 降至 33.33%。第二期仍有正盈餘 160，卻因未收款及既有投資、債務付款需要額外 410 才能支付全部承諾。若實際收到 410 新借款，期末現金為 0、債務由期初 400 變為 610、應收為 300；新增借款不是營收或利潤。若改由權益注資，期末債務為 200，仍需評估稀釋與權利。若應收全數收到且在合約允許下將資本付款降至 200，期末現金可為 90。這些是不同假設的反事實；不能默認資本支出必可取消。另有簡化盈餘為負但現金仍正的反例（非現金折舊），故現金與利潤互不等價。

## 5. 估值的權利口徑與條件範圍

對企業營運資產自由現金流，標準 FCFF 定義可寫為 [R1]：

$$
FCFF=EBIT(1-\tau)+DA-CapEx-\Delta NWC.
$$

這裡 $\tau$ 為適用的無槓桿營運稅務假設，DA 為折舊攤銷，NWC 為非現金營運資金；FCFF 未扣債務本金、利息或新增借款。企業營運價值用相容資本成本折現，權益現金流需與權益資本成本匹配。簡化權益價值為企業營運價值加非營運資產、減債務及其他優先權利（各按一致時點與價值口徑）；不把市場總市值直接與未扣負債的企業價值比較。融資稅盾、資本結構變動、財務困境、資本租賃及稀釋若重要，須採一致估值模型另行處理。本篇程式沒有從 period 的 J 自動產生 FCFF。

固定期限 H、折現率 $r\geq0$、假定期末殘餘營運價值 V_T，對已給定的 FCFF 序列 f：

$$
V(f,r,V_T)=\sum_{t=1}^{H}\frac{f_t}{(1+r)^t}+\frac{V_T}{(1+r)^H}.
$$

V_T 不重複納入已計現金流或同一非營運資產。真實持續經營估值需要明示終值與替換投資，不能假定設備永久有效。對預先登記的有限可行情境集合 S，定義估值情境包絡為其最小及最大值；不是所有可能世界的可信區間，也不是統計信賴區間。負現金流存在時，折現率變動對估值未必具全域單調性，故逐情境計算。未知資料不填零。

**命題 05-C（情境估值偏離與逆向要求）。** 若相同權利口徑的市場價值 P 嚴格高於全部已列情境的價值，則 P 超出該有限情境包絡，但不能推出所有合理基本價值均低於 P。證明由有限集合最大值定義。對固定 r、H、V_T 且每期同額 FCFF=f 的特殊情境，與 P 相容的每期現金流唯一為

$$
f^*=\frac{P-V_T/(1+r)^H}{\sum_{t=1}^{H}(1+r)^{-t}}.
$$

證明：分母正，原式對 f 為嚴格遞增仿射函數，移項即可。此為逆向估值要求，不是營收預測，也不代表實際現金流需每期相同。若要求超過已可信的技術產能、有效需求、收入及再投資後現金流上界，可形成進一步調查的估值警訊。若未列的新市場、轉用收益、選擇權或合理折現率足以支持 P，偏離主張可被反駁。資產泡沫研究包含多種定義、行為因素與套利限制 [R3]；有限情境比較不能單獨認定泡沫或預測破裂時點。

合成三期例：折現率 10%；低情境 FCFF=(80,90,100)、期末價值 100；高情境 FCFF=(130,150,160)、期末價值 300。模型精確有理數計算得到兩情境估值 297.37、587.75。若同口徑市場價值假定為 650，則為 ABOVE_SCENARIOS；在另一特例固定期末價值 200、三期等額 FCFF，要求每期約 200.95。皆非真實公司估值、目標價或投資建議。情境包絡可能包含沒有實際列出的中間值，因此 WITHIN_SCENARIO_ENVELOPE 也不表示存在精確匹配情境。

## 6. 壓力傳導與反證

候選傳導：智能自替代及效率改變高階服務需求、競爭與可捕獲單價；舊資本承諾與固定成本仍在履約；利用率／單位毛利承壓；收款、到期債務及資本付款形成現金缺口；再融資成本、稀釋或資產減值可能改變現金流與估值。每一箭頭都是待驗證的條件關係，不是必然因果鏈。市場估值下修亦不自動等於財務危機；反饋須核對抵押品、契約、實際資金來源及交易對手曝險。企業間付款延遲可能傳導至供應商，但本篇未建立跨企業清算網路或違約模型。

可反證情況：有利的效率改善和新增需求提升可捕獲利潤；可調整資本支出或有合約支持的轉用需求；應收改善及已承諾流動性足以覆蓋到期付款；保守現金流情境能支持估值。只有相同權利、時點、品質及已驗證估值假設下才能比較。正式觀測需保存實際外部收入、營運成本及折舊、收款與應付、合約資本承諾的時程／取消代價、可動用現金、債務到期與再融資條件、各用途資源及收入歸屬、獨立的估值情境及反例。公開資料缺漏須標 UNKNOWN，避免用市值倒推出唯一未來需求，亦不以相關性宣稱智能成功造成金融壓力。

## 7. 有限參考模型

下列程式使用已核定合成資料。period 與 trajectory 只計期內現金總額，假定收款／融資在需要時可動用，營運成本、利息與稅同時認列及支付。SHORTFALL 不提交期末狀態，不模擬破產程序。每次 period 輸入欄位有界，現金、應收及債務狀態最多一兆，超界拒絕。valuation 採 BigInt 有理數、固定每期基點折現率 0..10000、1..16 期、最多 32 個完整情境，允許有號 FCFF 及終值；不自動從損益模型推導 FCFF。assess 比較合成的非負整數市場價值，精確分類，無四捨五入臨界誤判。impliedFlat 求特殊固定年金式現金流，不計算真實折現率或模型概率。外部未知值與非法值拒絕；普通資料假定嚴格解碼。

```javascript
const rowKeys=["demand","capacity","price","variable","fixed","dep","collect","capex","interest","principal","draw","equity","tax"];
function eq(a,b){if(a!==b)throw Error("ASSERT "+String(a)+" != "+String(b))}

function nat(x,max=1000000){return Number.isSafeInteger(x)&&x>=0&&x<=max}

function signed(x,max=1000000){return Number.isSafeInteger(x)&&Math.abs(x)<=max}

function rec(x,ks){return x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.prototype.hasOwnProperty.call(x,k))}

function period(s,x){
  if(!rec(s,["cash","ar","debt"])||!Object.values(s).every(v=>nat(v,1000000000000))||!rec(x,rowKeys)||!rowKeys.every(k=>nat(x[k]))||x.principal>s.debt)return {status:"INVALID_OR_UNKNOWN"};
  const sold=Math.min(x.demand,x.capacity),revenue=sold*x.price,opex=sold*x.variable+x.fixed;
  if(x.collect>s.ar+revenue)return {status:"INVALID_OR_UNKNOWN"};
  const ebitda=revenue-opex,ebit=ebitda-x.dep,earnings=ebit-x.interest-x.tax;
  const cashBeforeFinance=x.collect-opex-x.tax-x.capex;
  const balance=s.cash+cashBeforeFinance-x.interest-x.principal+x.draw+x.equity;
  const gap=Math.max(0,-balance);
  const facts={sold,revenue,opex,ebitda,ebit,earnings,cashBeforeFinance,gap,projectedCash:balance};
  if(gap>0)return {status:"SHORTFALL",...facts,state:null};
  const next={cash:balance,ar:s.ar+revenue-x.collect,debt:s.debt-x.principal+x.draw};
  if(!Object.values(next).every(v=>nat(v,1000000000000)))return {status:"INVALID_OR_UNKNOWN"};
  return {status:"FUNDED",...facts,state:next};
}

function trajectory(s,rows){
  if(!Array.isArray(rows)||rows.length===0||rows.length>32)return {status:"INVALID_OR_UNKNOWN"};
  const ledger=[];let current=s;
  for(let i=0;i<rows.length;i++){
    if(!Object.prototype.hasOwnProperty.call(rows,i))return {status:"INVALID_OR_UNKNOWN"};
    const v=period(current,rows[i]);if(v.status==="INVALID_OR_UNKNOWN")return v;
    ledger.push(v);
    if(v.status==="SHORTFALL")return {status:"SHORTFALL",at:i+1,ledger,state:null};
    current=v.state;
  }
  return {status:"FUNDED",ledger,state:current};
}

function gcd(a,b){a=a<0n?-a:a;while(b!==0n){const t=a%b;a=b;b=t}return a}

function frac(n,d){if(d<=0n)throw Error("DEN");const g=gcd(n,d);return {n:n/g,d:d/g}}

function add(a,b){return frac(a.n*b.d+b.n*a.d,a.d*b.d)}

function cmp(a,b){const z=a.n*b.d-b.n*a.d;return z<0n?-1:z>0n?1:0}

function valuation(cf,terminal,bp){
  if(!Array.isArray(cf)||cf.length<1||cf.length>16||Array.from({length:cf.length},(_,i)=>Object.prototype.hasOwnProperty.call(cf,i)&&signed(cf[i])).some(v=>!v)||!signed(terminal)||!nat(bp,10000))return null;
  const den=10000n+BigInt(bp),base=10000n;
  let sum=frac(0n,1n);
  for(let i=0;i<cf.length;i++)sum=add(sum,frac(BigInt(cf[i])*(base**BigInt(i+1)),den**BigInt(i+1)));
  return add(sum,frac(BigInt(terminal)*(base**BigInt(cf.length)),den**BigInt(cf.length)));
}

function serial(f){return {numerator:String(f.n),denominator:String(f.d)}}

function assess(price,scenarios){
  if(!nat(price)||!Array.isArray(scenarios)||scenarios.length===0||scenarios.length>32)return {status:"INVALID_OR_UNKNOWN"};
  let lo=null,hi=null;
  for(let i=0;i<scenarios.length;i++){
    const s=scenarios[i];if(!rec(s,["cf","terminal","bp"]))return {status:"INVALID_OR_UNKNOWN"};
    const v=valuation(s.cf,s.terminal,s.bp);if(v===null)return {status:"INVALID_OR_UNKNOWN"};
    if(lo===null||cmp(v,lo)<0)lo=v;if(hi===null||cmp(v,hi)>0)hi=v;
  }
  const p=frac(BigInt(price),1n);
  return {status:cmp(p,hi)>0?"ABOVE_SCENARIOS":cmp(p,lo)<0?"BELOW_SCENARIOS":"WITHIN_SCENARIO_ENVELOPE",lo:serial(lo),hi:serial(hi)};
}

function impliedFlat(price,terminal,bp,horizon){
  if(!nat(price)||!signed(terminal)||!nat(bp,10000)||!nat(horizon,16)||horizon===0)return null;
  const a=valuation(Array(horizon).fill(1),0,bp),t=valuation(Array(horizon).fill(0),terminal,bp);
  const remainder=add(frac(BigInt(price),1n),frac(-t.n,t.d));
  return frac(remainder.n*a.d,remainder.d*a.n);
}

function fixture(){
  return {demand:100,capacity:120,price:10,variable:4,fixed:200,dep:100,collect:1000,capex:200,interest:50,principal:100,draw:0,equity:0,tax:0};
}

function tests(){
  const c={cash:0,valuation:0,envelope:0,reverse:0,trajectory:0,scenarios:0,invalid:0};
  // Independent unit-by-unit receipts and payment ledger.
  for(const cash of [0,2,8])for(const ar of [0,2])for(const debt of [0,2])for(let sold=0;sold<=3;sold++)
  for(const price of [0,2])for(let collected=0;collected<=ar+sold*price;collected++)
  for(const capex of [0,3])for(let principal=0;principal<=debt;principal++)for(const draw of [0,3]){
    const s={cash,ar,debt},x={...fixture(),demand:sold,capacity:3,price,variable:1,fixed:1,dep:1,collect:collected,capex,interest:1,principal,draw,equity:0,tax:0};
    const v=period(s,x),bills=Array(sold).fill(price).reduce((a,b)=>a+b,0);
    let balance=cash,receivables=ar+bills,liability=debt;
    for(let j=0;j<collected;j++){balance++;receivables--}
    for(let j=0;j<draw;j++){balance++;liability++}
    for(const amount of [sold,1,capex,1,principal])for(let j=0;j<amount;j++)balance--;
    liability-=principal;
    eq(v.revenue,bills);eq(v.earnings,bills-sold-3);eq(v.projectedCash,balance);eq(v.gap,Math.max(0,-balance));
    eq(v.status,balance<0?"SHORTFALL":"FUNDED");
    if(balance>=0){eq(v.state.cash,balance);eq(v.state.ar,receivables);eq(v.state.debt,liability)}else eq(v.state,null);
    c.cash++;
  }
  // Independent backward discounted recursion, including negative free cash flows.
  for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++)for(let t=-2;t<=4;t++)for(const bp of [0,100,1000,5000,10000]){
    const v=valuation([a,b],t,bp),D=10000n+BigInt(bp),B=10000n;
    // Discount terminal and second cash flow, add first cash flow, discount again.
    const n=(BigInt(b+t)*B+BigInt(a)*D)*B,d=D*D;
    eq(v.n*d,n*v.d);c.valuation++;
  }
  for(let a=-3;a<=3;a++)for(let b=a;b<=4;b++)for(let p=0;p<=6;p++){
    const scenarios=[{cf:[a],terminal:0,bp:0},{cf:[b],terminal:0,bp:0}];
    eq(assess(p,scenarios).status,p>b?"ABOVE_SCENARIOS":p<a?"BELOW_SCENARIOS":"WITHIN_SCENARIO_ENVELOPE");c.envelope++;
  }
  for(let p=0;p<=20;p++)for(let t=-3;t<=3;t++)for(let h=1;h<=5;h++)for(const bp of [0,1000,5000]){
    const x=impliedFlat(p,t,bp,h),annuity=valuation(Array(h).fill(1),0,bp),rest=valuation(Array(h).fill(0),t,bp);
    eq(cmp(add(frac(x.n*annuity.n,x.d*annuity.d),rest),frac(BigInt(p),1n)),0);c.reverse++;
  }
  const s={cash:100,ar:0,debt:500},x=fixture(),v=period(s,x);
  eq(v.state.cash,150);eq(v.state.debt,400);eq(v.earnings,250);eq(v.cashBeforeFinance,200);c.scenarios++;
  const y={...x,demand:150,capacity:200,price:8,variable:3,fixed:350,dep:180,collect:900,capex:400,interest:60,principal:200};
  const z=period(v.state,y);eq(z.revenue,1200);eq(z.ebitda,400);eq(z.earnings,160);eq(z.cashBeforeFinance,-300);eq(z.gap,410);c.scenarios++;
  const funded=period(v.state,{...y,draw:410});eq(funded.status,"FUNDED");eq(funded.state.cash,0);eq(funded.state.debt,610);eq(funded.state.ar,300);eq(funded.earnings,160);c.scenarios++;
  const equity=period(v.state,{...y,equity:410});eq(equity.state.debt,200);eq(equity.state.cash,0);c.scenarios++;
  const lessCapex=period(v.state,{...y,collect:1200,capex:200});eq(lessCapex.state.cash,90);c.scenarios++;
  const negative=period({cash:100,ar:0,debt:0},{...x,demand:0,capacity:0,collect:0,fixed:10,dep:100,capex:0,interest:0,principal:0});eq(negative.earnings,-110);eq(negative.state.cash,90);c.scenarios++;
  const t=trajectory(s,[x,y,{...x}]);eq(t.status,"SHORTFALL");eq(t.at,2);eq(t.ledger.length,2);eq(t.state,null);c.trajectory++;
  const ok=trajectory(s,[x,{...y,draw:410}]);eq(ok.status,"FUNDED");eq(ok.state.cash,0);c.trajectory++;
  eq(trajectory(s,[]).status,"INVALID_OR_UNKNOWN");c.trajectory++;
  eq(trajectory(s,Array(1)).status,"INVALID_OR_UNKNOWN");c.trajectory++;
  for(const a of [null,{...x,collect:1001},{...x,principal:501},{...x,price:null},{...x,variable:-1},{...x,draw:1.5},{...x,extra:1}]){eq(period(s,a).status,"INVALID_OR_UNKNOWN");c.invalid++}
  for(const a of [null,{...s,cash:-1},{...s,debt:null}]){eq(period(a,x).status,"INVALID_OR_UNKNOWN");c.invalid++}
  for(const a of [[[],0,0],[Array(1),0,0],[[1],null,0],[[1],0,-1],[[1.5],0,0],[[1],0,10001]]){eq(valuation(...a),null);c.invalid++}
  eq(assess(10,[{cf:[1],terminal:null,bp:0}]).status,"INVALID_OR_UNKNOWN");c.invalid++;
  eq(impliedFlat(10,0,0,0),null);c.invalid++;
  return c;
}

console.log(tests());
```

| 測試類型 | 通過分組案例 |
| --- | ---: |
| 現金與債務帳本逐單位核對 | 2688 |
| 有理數估值與獨立反向折現 | 2835 |
| 有限情境包絡分類 | 245 |
| 逆向現金流代回驗證 | 2205 |
| 跨期銜接與缺口停機 | 4 |
| 合成正反例 | 6 |
| 非法及未知輸入拒絕 | 18 |
| 合計 | 8001 |

測試以不同實作的逐單位帳本與兩期反向折現、估值等式代回核對。含正盈利而現金不足、借款／注資、收款與資本支出調整、負盈利而現金正等反例。案例分組可能重疊，不是獨立市場樣本或估值準確率。

## 8. 研究邊界與下一輪

本輪自主採用單一企業、單期總額、按交付計費、無壞帳及外生稅款、固定期限有理數折現、有限完整情境包絡。未校準任何實際企業需求、財務報表、資本成本、債務或股價；未評估真實 AI 泡沫，未作企業投資評級，未修改 FSL 觀測引擎與 AIDCC Runtime。真正跨時點流動性、資本結構、金融網路及市場均衡仍未實作。

下一輪 SDIEB-06：按需智能激發原理。回到產業出路，研究最低充分能力路由、常駐與升階成本、未知風險、峰值保留、降階與故障回退。最高級智能只在必要時啟用是候選服務架構，非已存在 ASI 的能力承諾。後續 SDIEB-07 另研究資產轉生與超級計算供應商。

## 9. 來源

- [R1] Aswath Damodaran, Financial measures and ratios. https://pages.stern.nyu.edu/~adamodar/New_Home_Page/definitions.html ；Equity versus firm valuation: https://pages.stern.nyu.edu/~adamodar/New_Home_Page/background/valintro.htm 。FCFF、權利與折現口徑。
- [R2] Aquilina, M., Banerjee, R., & Schrimpf, A. (2023). How does the rise in interest rates affect debt rollover across non-financial firms? BIS Quarterly Review, December 2023, Box B. https://www.bis.org/publications/qr-202312/markets-adjust-to-higher-longer 。企業到期與再融資成本背景，不是本篇成熟期 AI 實證。
- [R3] Scherbina, A. (2013). Asset Price Bubbles: A Selective Survey. IMF Working Paper 13/45. https://doi.org/10.5089/9781475515299.001 。泡沫的定義及金融機制背景。
- [R4] SDIEB-00～04 固定版本：https://github.com/EveMissLab/Frontier-Scaling-Lab/tree/a849be83cf05e1c65e3434a7de1309950ce160f1/docs/sdieb
- [R5] AIDCC-00～12 固定結案版本：https://github.com/EveMissLab/EveComputeField/tree/b52fc0845c8fde0d30cd093864dcd3150713e4c1/research/AIDCC

未完成系統性文獻審查。本篇的研究增量是將成熟智能自替代、資本承諾及現金／估值口徑放入同一條可反證傳導路徑；不主張現金流、估值或流動性理論本身為全球首創。

**智能可以創造遠超市場價格的文明價值，資本卻必須以能夠實際取得的現金履行過去的承諾。當這兩種價值被當成同一件事，技術的成功便可能掩蓋經濟的失衡。**
