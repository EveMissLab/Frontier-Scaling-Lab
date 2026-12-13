# RAI-GSE-29｜前件必要性的歷史有效域與冗餘關係變遷

- v3.0.0；2026-12-14；EveMissLab / Frontier-Scaling-Lab
- 前置：P21、P27、P28；既有歷史檔案不修改。
- 證據級別：finite_mathematical_fixture_only；固定有限布林數學稽核，非 AI 能力、RSI 或 ASI 實證。

## 1. 固定聲明與歷史有效域

固定 P21 基礎身份契約、推導圖、原始數學約束，以及 P28 的指定真值前件集合 $P$ 和結論 $y$。令 $W_0$ 為基礎相容身份分割族，$W_k$ 為第 $k$ 個明示身份事件前綴的相容族。每項聲明的滿足域 $D_i\subseteq W_0$ 固定。對任意前件子集 $S\subseteq P$，定義

$$A_k(S)=W_k\cap\bigcap_{i\in S}D_i.$$

空前件的交集按 $W_0$ 定義。正面見證 $A_k(S)\cap D_y$ 與反例 $A_k(S)\setminus D_y$ 互斥，聯集為 $A_k(S)$。沿用 P28 的 supported、refuted、vacuous、empty_family 四態。僅當完整前件具有非真空充分性時，核發必要性、個別冗餘與包含極小充分集合的診斷；其餘情況為不適用。空充分集合與不適用的空值不同。此處不判定真實因果必要性或實際來源身份。

## 2. 條件式必要性單調定理

假設 $W_b\subseteq W_a$，且完整前件在兩個版本皆 supported。令 $\mathcal F_k=\{S\subseteq P:S\text{ 在 }W_k\text{ supported}\}$，令 $N_k=\bigcap_{S\in\mathcal F_k}S$。則

$$\mathcal F_a\subseteq\mathcal F_b,\qquad N_b\subseteq N_a.$$

證明：若 $S\in\mathcal F_a$，其反例為空，限制到 $W_b$ 後仍為空。由 $S\subseteq P$ 及新版完整前件存在正面見證，新版 $S$ 仍有正面見證。因此 $S\in\mathcal F_b$。對更多集合取交集只能縮小必要集合，得第二式。證畢。若放寬身份族且完整前件在兩版皆 supported，方向反轉。若完整前件失去可行性或出現反例，不能套用此定理或聲稱必要性已全部消失。替換身份條件一般不具集合包含關係。極小充分集合的數量亦不具有一般單調性：新增充分子集可能使舊極小元失去極小性，也可能增加互不包含的替代元。

## 3. 固定歷史見證

每個基礎分割以固定索引表示。對各前件子集保存每版全部正面見證與反例，以及相鄰版本的進入、離開索引；逐前件記錄 necessary、redundant 或 not_applicable 的轉移。生成器使用基礎分割的固定真值，核驗器重驗 P21 完整歷史證書，再直接計算各版情境的 P22 布林真值與 P28 診斷。舊證書只對舊契約成立；不因新版分類改變而抹除。所有事件與聲明事先指定，不尋找或執行現實證據修訂。

## 4. 五組固定歷史

| 案例 | 快照數 | 主要結果 |
|---|---:|---|
| necessity_returns | 5 | X、Y 必要；加入 AB 同源後只需 Y；撤回全部重複條件後恢復 X、Y |
| redundancy_switch | 4 | 極小充分集合 A 或 B；同源限制使前件變空；更正異源後空前件充分；撤回後恢復 |
| shared_necessary_history | 6 | 極小集合 XY、XY2 變為 Y、Y2，再變空前件充分；經空族、真空後恢復替代集合 |
| fixed_empty | 3 | 固定身份矛盾，全程不適用 |
| counterexamples_return | 5 | AB 異源且至少兩群組不能普遍推出至少三群組；加入 AP、BP 異源後成立，撤回後反例復原 |

前三例及固定空族沿用 P21 歷史與 P28 聲明；最後一例使用 P21 未知三標籤基礎契約，依序新增 AP 異源、BP 異源、撤回前者、撤回後者。只在有限合成契約中核驗，不推斷真實來源。必要性復原案例由背景保證 X，並不表示 X 的語義被刪除；X 只是不再需要作為額外前件。

## 5. 工程驗收

~~~bash
python -m fsl_rai_gse.premise_history --output p29.json
python -m fsl_rai_gse.premise_history --verify p29.json
python -m unittest discover -s tests -p 'test_rai_gse*.py'
python -O -m unittest discover -s tests -p 'test_rai_gse*.py'
~~~

五組契約、23 個快照、116 個前件子集判定（43 supported、44 refuted、9 vacuous、20 empty_family）；完整前件判定 13 supported、4 refuted、2 vacuous、4 empty_family。93 次正面見證及 71 次反例成員關係；41 次相鄰前件狀態判定，其中 2 次必要轉冗餘、1 次冗餘轉必要。各子集的正面見證進入 15、離開 16；反例進入 16、離開 21。以上含跨版本重複計數，非獨立樣本或機率。新增 15 項測試；累積 441 項，一般及 -O 模式均通過。逐快照與 P28 重新求解、逐前綴重播、條件式單調性、停用生成器及篡改拒絕測試均通過。完整報告兩次生成逐位元組一致；SHA-256 僅綁定內容，不是來源身份或時間認證。

## 6. 邊界與後續

沿用 P21/P28 有限限制：最多 6 根標籤、8 個身份事件、2–5 項固定前件及 1 項結論。固定圖及固定聲明，不處理任意邏輯、真實身份認證、機率權重、因果必要性或無界情境。原型具有組合成本。既有 P01 SQLite ResourceWarning 保留。本輪不涉及模型訓練、能力優化、自我修改或部署。全域光譜真及全域勢（全域耦合相位資訊差）仍是上位研究對象，不以必要性或見證數量替代完整定義。P30 候選方向為階段性數學稽核總結及跨模組證書驗收矩陣，整理前提、結論與尚未驗證邊界；限於離線有限證據檢查。
