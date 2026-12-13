# RAI-GSE-25｜知識聲明的邏輯蘊涵、等價性與反例證書

- v2.6.0；2026-12-14；EveMissLab / Frontier-Scaling-Lab
- 前置：P20、P22、P24；既有檔案保持不變。
- 證據級別：finite_mathematical_fixture_only；固定有限數學稽核，非 AI 能力、RSI 或 ASI 實證。

## 1. 問題與定義

固定 P24 的身份契約及指定真值聲明。令 $W$ 為完整相容身份分割族，$X,Y\subseteq W$ 為兩項聲明滿足各自指定真值的情境域。這裡的真假表示是否滿足指定真值，不一定是原始布林命題本身的真假。對每對聲明定義四個互斥區域：

$$C_{00}=W\setminus(X\cup Y),\quad C_{01}=Y\setminus X,\quad C_{10}=X\setminus Y,\quad C_{11}=X\cap Y.$$

四區域兩兩不交，聯集恰為 $W$。證明：每個情境在兩個域中的成員關係唯一決定其二位元標籤。程式保留每個區域的全部情境索引，而非僅保存計數或相關性。

## 2. 蘊涵與等價的充要條件

當 $W\ne\varnothing$，相對於固定契約的 $X\Rightarrow Y$ 成立當且僅當 $X\subseteq Y$，等價於 $C_{10}=\varnothing$；反向蘊涵等價於 $C_{01}=\varnothing$。若反例區域非空，其中任一情境即為對應方向的反例見證。雙向等價當且僅當 $X=Y$，等價於 $C_{01}=C_{10}=\varnothing$。共同成立當且僅當 $C_{11}\ne\varnothing$。證明均由集合差與交集定義直接得到。共同成立不推出任一方向蘊涵；非空的相等域也不必覆蓋全部世界。集合包含具傳遞性；若 $X\subseteq Y\subseteq Z$ 則 $X\subseteq Z$。相等域形成等價關係，但僅對當前契約與固定聲明成立。

本輪另外將形式有效的蘊涵分為 supported（前件非空且無反例）與 vacuous（前件為空）；有反例為 refuted。supported 是非真空的形式蘊涵，不是現實實證。雙向等價分為 supported（相等且非空）、empty_domains（相等且均空）或 refuted。若整個 $W$ 為空，全部方向與等價診斷回報 empty_family，共同可成立欄位為空值；不把空契約視為實證。這一回報約定不否定經典邏輯的真空全稱命題。

## 3. 固定實驗

重用 P24 七組契約，另加入 threshold_chain（至少三群組蘊涵至少兩群組，但反向不成立）與 empty_domains（已知三根異源，兩項同源要求皆不可能）。joint_witness 的三對同源聲明均有共同支持，卻在兩方向均有反例。threshold_chain 的有序聲明對 three、two 的四區域計數依序為 1、3、0、1；故正向有支持且無反例，反向有三個反例。impossible_literal 的反向蘊涵真空成立；empty_domains 的相等空域不能提供共同見證。universal 的三對聲明皆非真空等價。測試另以未知身份族中 AB 同源與 E 不具有兩個不重疊支持集的要求，展示非普遍的非空等價。這些是固定合成數學案例，不推定真實來源身份。

## 4. 工程驗收

重用 P24 的完整身份及聯合聲明證書。生成器以域集合運算構造四區域；核驗器先核驗 P24，再直接逐分割重新判定兩個指定真值，重建全部區域與關係。測試核對四區域的全部 16 種非空性配置、完整覆蓋、真空控制、非普遍等價、停用生成器、篡改結論、遺漏見證及外部雜湊錨。九組契約共 17 對聲明、34 個有方向蘊涵判定、55 次聲明對與情境配對：7 個 supported、18 個 refuted、3 個 vacuous、6 個 empty_family；等價判定 3 個 supported、10 個 refuted、1 個 empty_domains、3 個 empty_family。計數含跨契約重複，不是獨立樣本或機率。

```bash
python -m fsl_rai_gse.claim_relations --output p25.json
python -m fsl_rai_gse.claim_relations --verify p25.json
python -m unittest discover -s tests -p 'test_rai_gse*.py'
python -O -m unittest discover -s tests -p 'test_rai_gse*.py'
```

新增 15 項測試，累積 381 項，一般及 -O 模式皆通過。完整報告確定性重播一致。SHA-256 只綁定內容，非來源或時間認證。下載包保留完整證書；GitHub 摘要保存其雜湊。

## 5. 限制與後續

沿用 P24 的固定有限身份契約與最多 6 項指定聲明限制；只稽核事先給定的有限布林聲明，不處理任意邏輯推理、因果性、未知身份、真實來源認證或機率權重。全域光譜真與全域勢（全域耦合相位資訊差）仍是上位研究對象；本輪不以情境數、蘊涵或等價替代其完整定義。既有 P01 SQLite ResourceWarning 未修改。無模型訓練、能力優化、自我修改或部署。P26 候選方向：固定有限契約修訂前後的蘊涵有效性與歷史反例重驗，區分反例被排除、前件變空與真正的非真空蘊涵。
