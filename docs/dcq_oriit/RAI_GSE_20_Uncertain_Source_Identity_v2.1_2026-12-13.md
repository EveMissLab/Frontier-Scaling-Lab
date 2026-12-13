# RAI-GSE-20｜來源身份不確定性與可能同源世界

- v2.1.0；2026-12-13；EveMissLab / Frontier-Scaling-Lab
- 前置：P06、P17、P19；不修改歷史研究檔案。
- 證據級別：finite_mathematical_fixture_only；有限數學證據稽核，非真實 AI 能力、RSI 或 ASI 實證。

## 1. 身份與內容分離

P19 將根節點作為宣告的來源標籤；P20 不預設不同標籤必然異源。令有限非空標籤集為 $R$，同源與異源條件分別為 $S,D\subseteq\binom{R}{2}$。這些條件由契約提供，不由文本相似度或模型推測取得。身份世界為 $R$ 的等價分割 $\pi$，其群組集合為 $G_\pi$，商映射為 $g_\pi:R\to G_\pi$。相容身份世界須滿足

$$\forall\{a,b\}\in S:g_\pi(a)=g_\pi(b),\qquad \forall\{a,b\}\in D:g_\pi(a)\ne g_\pi(b).$$

所有相容分割構成 $\Pi$。身份等價具有傳遞性；異源不具有傳遞性。若 $\Pi=\varnothing$，回報 identity_inconsistent，不以空集合上的全稱命題宣稱任意關係已確定。同源只表示本模型中的來源身份與共同啟用/撤回單元相同，不代表內容相等或各觀測同時為真；異源也不代表統計、因果或認識論獨立。全域光譜真與全域勢（全域耦合相位資訊差）仍為上位研究對象，分割數與群組數不是絕對真距離。

## 2. 商映射與最小支持提升

固定 P19 宣告推導圖及其完整約束證書，對給定 $\pi$，啟用群組集合 $Q\subseteq G_\pi$ 的語義是同時啟用全部 $g_\pi^{-1}(Q)$ 中的根標籤。對 P19 的節點最小支持族 $\mathcal S(v)$，定義

$$\mathcal S_\pi(v)=\min_{\subseteq}\{g_\pi[A]:A\in\mathcal S(v)\}.$$

命題：節點在群組集合 $Q$ 下啟用，當且僅當存在 $B\in\mathcal S_\pi(v)$ 滿足 $B\subseteq Q$。證明：P19 定理給出存在 $A\in\mathcal S(v)$ 使 $A\subseteq g_\pi^{-1}(Q)$；此條件等價於 $g_\pi[A]\subseteq Q$。刪除非極小元不改變向上閉包。證畢。

同理，若 $\mathcal C_R$ 是 P19 完整最小來源核心族，則群組核心族為

$$\mathcal C_\pi=\min_{\subseteq}\{g_\pi[A]:A\in\mathcal C_R\}.$$

群組最小撤回集合恰為核心族的包含極小擊中集合。映射後可能產生重複、吸收或縮短的支持/核心。所有群組同時啟用時，原根標籤及約束全部啟用，因此身份分割本身不消除原始數學矛盾。這裡的撤回集合只是指定共同啟用契約下的數學診斷，不授權修改任何真實證據。

## 3. 跨身份世界的有限可識別性

當 $\Pi$ 非空時，一對標籤在所有分割中同組才標記 same，在所有分割中不同組才標記 different，否則為 unknown。群組數範圍取各分割群組數的最小與最大值；對每個節點 $v$，令 $m_\pi(v)$ 為該分割下最小支持所需的最少群組數，保存

$$[\min_{\pi\in\Pi}m_\pi(v),\max_{\pi\in\Pi}m_\pi(v)].$$

此為最少群組需求的跨世界範圍，不是所有極小支持集的最大大小，也不是證據可信度或真實來源數的統計估計。沒有為身份世界分配機率。群組以其字典序最小標籤作為本世界內的代表名稱，跨世界不以代表名稱相同判定群組身份一致。

## 4. 八組固定實驗

| 案例 | 相容分割數 | 群組數範圍 |
|---|---:|---|
| unknown_alternatives | 5 | 1–3 |
| known_same | 1 | 2 |
| known_distinct | 1 | 3 |
| transitive_conflict | 0 | 不適用 |
| partial_distinct | 3 | 2–3 |
| joint_routes | 10 | 2–4 |
| shared_root | 1 | 1 |
| compatible_control | 2 | 1–2 |

unknown_alternatives 的 E=A OR B，另有 P 提供矛盾約束。三標籤無身份約束時具有五種等價分割；全部同源時只需一個來源群組即可啟用矛盾。known_same 要求 A=B 且 A 與 P 異源；known_distinct 則要求三者兩兩異源。前者 E 只有一個群組支持，後者有兩個替代單群組支持。transitive_conflict 要求 A=B、B=P 且 A 與 P 異源，故身份契約本身不相容。joint_routes 的 E=(A AND B) OR (C AND D)，只要求 A 與 C 異源；E 的最少群組需求在不同相容分割下為 1 或 2。compatible_control 顯示即使身份不確定，原始數學約束仍可能在每個情境中相容。

## 5. 程式與驗收

Python 標準庫；生成器以遞迴分割列舉及 P19 支持族商映射生成證書。核驗器使用另一套 restricted-growth 字串枚舉全部分割，逐群組子集正向啟用原始標籤，交叉核對支持、核心及最小撤回集合；底層原始/對偶證書由 P19/P17 核驗器直接核驗。核驗器不呼叫分割生成器、商映射生成器或數學求解器。固定契約與外部可選 SHA-256 錨用於內容綁定，不構成來源身份認證。

~~~bash
python -m fsl_rai_gse.source_identity --output p20.json
python -m fsl_rai_gse.source_identity --verify p20.json
python -m unittest discover -s tests -p 'test_rai_gse*.py'
python -O -m unittest discover -s tests -p 'test_rai_gse*.py'
~~~

八個契約、23 個相容身份分割、130 個身份分割與群組子集組合、31 個群組核心、37 個最小群組撤回集合（含空集合與跨世界重複）均完成核驗。新增 15 項測試，累積 305 項，一般與 -O 模式皆通過。測試涵蓋 1–6 標籤的 Bell 數、未知及傳遞矛盾、不同身份下的支持、遺漏/重複分割、偽造證書、停用生成器及外部錨。計數皆為有限合成驗證，不是獨立實證樣本。完整報告存於下載包，GitHub 摘要保存其雜湊。

## 6. 邊界與後續

沿用 P19 的 1–6 根標籤、2–5 狀態及有限圖/約束規模。完整分割數隨 Bell 數增長，核驗器另枚舉有限群組子集；不適用於無界或未建模的真實來源空間。尚未處理多來源內容歸屬、不完全等價、動態身份認證或真實來源身份辨識。既有 P01 SQLite 連線警告仍出現，未修改舊檔案。本輪無模型訓練、能力優化、自我修改或部署。P21 候選方向：來源身份契約的歷史修訂與相容分割的重驗，區分同源條件新增、撤回及替換對既有數學稽核結論的影響；不自動修改來源身份。
