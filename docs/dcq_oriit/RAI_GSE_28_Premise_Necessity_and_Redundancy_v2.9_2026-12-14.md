# RAI-GSE-28｜聯合蘊涵的前件必要性與冗餘依賴證書

- v2.9.0；2026-12-14；EveMissLab / Frontier-Scaling-Lab
- 前置：P20、P24、P27；所有歷史檔案保持不變。
- 證據級別：finite_mathematical_fixture_only；固定有限布林聲明的離線證據稽核，非 AI 能力、RSI 或 ASI 實證。

## 1. 固定契約與非真空充分性

固定 P27 的完整身份分割族 $W$、有限指定真值的前件索引集合 $P$ 與結論索引 $y$。令 $D_i\subseteq W$ 表示第 $i$ 項聲明滿足其指定真值的情境集合。對 $S\subseteq P$，定義

$$A(S)=\bigcap_{i\in S}D_i,\qquad A(\varnothing)=W.$$

正面見證為 $A(S)\cap D_y$，反例為 $A(S)\setminus D_y$。當 $W$ 非空且正面見證非空、反例為空，稱該子集在本契約內具有非真空充分性（supported）。有反例為 refuted，前件域為空為 vacuous，整個身份族為空為 empty_family。所有子集含空前件均核驗，空前件 supported 表示結論在非空 $W$ 上普遍成立。本輪僅在完整前件 $P$ supported 時判定其必要與冗餘關係；其他情形保存子集的正反例，相關診斷欄位回報空值，不將真空蘊涵當成充分性成果。

## 2. 必要與個別冗餘定理

假定 $P$ supported。對任何 $S\subseteq P$，有 $A(P)\subseteq A(S)$，故每個子集均有前件成立情境。若 $S$ supported，則所有 $S\subseteq T\subseteq P$ 亦 supported：其反例集合包含於原反例集合，且共同前件域仍非空。故充分子集族 $\mathcal F$ 在有限前件格上向上閉合。

稱前件 $i$ 對本指定完整蘊涵必要，當且僅當每個 $S\in\mathcal F$ 都含 $i$。則

$$i\text{ 必要}\quad\Longleftrightarrow\quad P\setminus\{i\}\notin\mathcal F.$$

證明：若去除 $i$ 的完整前件仍充分，便得到不含 $i$ 的充分子集；反之若存在不含 $i$ 的充分子集，其超集 $P\setminus\{i\}$ 亦充分，矛盾。由完整前件可行性，此處單項省略失敗必為有反例，不可能僅為真空。個別冗餘則指去除該項後仍 supported。這是相對於固定前件族、結論及身份契約的必要性，不是因果必要、全域真理或現實證據撤回的授權。

## 3. 最小充分集合及聯合冗餘反例

令 $\mathcal M$ 為 $\mathcal F$ 的全部包含極小元。有限性與向上閉合給出 $S\in\mathcal F$ 當且僅當 $S$ 包含某個 $M\in\mathcal M$。每個充分子集至少包含一個極小充分子集，反向由超集閉合即得。因此，必要前件的集合 $N$ 滿足

$$N=\bigcap_{S\in\mathcal F}S=\bigcap_{M\in\mathcal M}M.$$

證明：第一等式由必要性定義；所有極小元都是充分子集，而每個充分子集含極小元，故兩個交集相等。個別冗餘前件恰為 $P\setminus N$，但同時省略全部個別冗餘只保留 $N$，仍須核驗 $N\in\mathcal F$，不可由各單項省略成立直接推出。若兩個前件各自等價且各自充分，則極小充分集合可為兩個不同單項集合，其交集為空；若結論並不普遍成立，空前件有反例。此證明也說明必要條件的交集不必充分。所有極小集合按包含關係而非基數定義；本輪不排序、推薦、修改或執行任何現實證據與聲明。

## 4. 十一組固定實驗

重用 P27 九組案例，另設 duplicate_threshold 與 shared_necessary。前者以兩個相同的「至少三個來源群組」前件 A、B，及 AB 異源結論作控制；後者以 X 表示 AB 同源、Y 和 Y2 均表示 BP 同源、Z 表示 AP 同源。兩個新增案例均使用三根標籤的五個固定身份分割。

| 案例 | 完整蘊涵 | 必要前件 | 個別冗餘 | 極小充分集合 |
|---|---|---|---|---|
| joint_support | supported | X、Y | 無 | XY |
| redundant_control | supported | three | two | three |
| universal_control | supported | 無 | X、two | 空集合 |
| duplicate_threshold | supported | 無 | A、B | A；B |
| shared_necessary | supported | X | Y、Y2 | XY；XY2 |

其餘 joint_counterexample、joint_mixed 為 refuted；opposed_premises、pairwise_trap、impossible_premise 為 vacuous；empty_family 為空身份族。六組不核發完整前件必要性結論。duplicate_threshold 的兩個單項省略均有正面見證，但同時省略 A、B 則有反例；shared_necessary 的共同必要前件 X 單獨也有反例。universal_control 則提供合法空前件充分性的對照。以上皆為預先給定的數學契約，非實際來源獨立性或評測效益的證明。

## 5. 程式與驗收

Python 標準庫，沿用 P24 的完整有限身份證書與 P27 的指定前件、結論及正反例分類。生成器對固定前件的全部子集計算交集，核驗器直接逐情境重新判定布林聲明，核對正面見證、反例、全部極小充分集合與必要性交集。每個子集的見證以 P24 排序情境索引保存。另完整枚舉二前件及一結論的八個布林真值型態所構成的全部 256 個真值表，交叉檢查必要性、極小集合及同時省略判準。與 P27 的 31 項指定查詢逐一比對一致。停用原數學求解器、身份及聯合聲明生成器後仍能核驗；拒絕遺漏子集、篡改見證、篡改必要性與外部錨不符。

```bash
python -m fsl_rai_gse.premise_audit --output p28.json
python -m fsl_rai_gse.premise_audit --verify p28.json
python -m unittest discover -s tests -p 'test_rai_gse*.py'
python -O -m unittest discover -s tests -p 'test_rai_gse*.py'
```

十一組案例、52 個前件子集：18 supported、26 refuted、4 vacuous、4 empty_family；56 次正面見證與 45 次反例成員關係。完整前件診斷為 5 supported、2 refuted、3 vacuous、1 empty_family。五個非真空充分案例共 7 個極小充分集合，其中兩個案例同時省略全部個別冗餘後仍有反例。新增 15 項測試，累積 426 項，一般及 -O 模式均通過；完整報告兩次生成逐位元組一致。計數含跨契約重複，不是獨立樣本或機率。SHA-256 僅綁定內容，不證明來源或時間。下載包保存完整報告，GitHub 摘要保存其雜湊。

## 6. 限制與後續

沿用 P27 的 2–5 項固定前件、1 項固定結論與 P20 的有限身份圖限制；子集及分割枚舉具有組合成本。未處理任意邏輯、因果必要性、無界情境、未知來源圖、真實來源認證或機率權重。P01 SQLite ResourceWarning 仍存在，不修改歷史檔案。全域光譜真及全域勢（全域耦合相位資訊差）仍是上位研究對象，不以本輪充分性、必要性或核心數量替代其完整定義。不含模型訓練、能力優化、自我修改或部署。P29 候選方向：在固定有限身份歷史中重驗同一前件的必要與個別冗餘判定，研究非真空充分性的版本依賴；限於離線證據稽核。
