# DCQ-ORIIT 10｜全域 RSI／RAI 評估指標與評估引擎 v0.2

**Unified RSI/RAI Indicator Catalog and Evaluation Engine**

日期：2026-12-03（Asia/Taipei）｜版本：v0.2｜概念提出：Neo.K／EveMissLab｜研究整理與工程協作：ChatGPT｜UTF-8 Markdown 正典｜Apache-2.0（本倉庫授權範圍）。

**狀態：BOUNDED_READ_ONLY_AUDIT_BASELINE / NO_EMPIRICAL_CERTIFICATION。** 本篇完成候選觀測目錄、有限資料契約、唯讀結構與記錄合取審計、CLI 原始碼及合成回歸。沒有真實模型試驗、企業評級、模型操作、訓練、外部資料擷取、部署或自主行動。不是 AGI、ASI、RSI 或 Meta-RSI 的實證認證。

承接 [08 全域統合理論](DCQ_ORIIT_08_Open_Recursive_Intelligence_Improvement_Unified_Theory_v0.1_2026-12-03.md)、[09 實證觀測與比較協定](DCQ_ORIIT_09_Frontier_AI_Empirical_Observation_and_Comparative_Protocol_v0.1_2026-12-03.md) 及目錄 source_manifest 中的 01–09 正典。原理論截止提交為 64e74066b9f2fb84c9f6f88ca99e6d33d28a974f，原 v0.1 目錄的 Git blob SHA 為 81ba714f223ffe76081380ebe88386595d27c7ee。工程封存截止為 ea2551cbd3ddc313e71c078b0876929ef51635ed；以下工件 SHA 為 Git blob 識別，不表示實證或獨立性核查。

## 摘要

本輪將前九篇建立的遞迴研究深度、作用對象、研究能力、動態認知品質、主體範圍、連續性、因果因子、持久性、演化型態、評估器及能力非對稱性，映射至新版本候選目錄。80 項定義分為 27 個分類標籤、13 個觀測條件、36 個測量面向及 4 個驗收門檻，保留未測及不可識別性，不建立全域加權智能分數。工程實作採獨立 JavaScript 模組及 JSON Schema 的有限子集，對單一不可變觀測快照執行格式、唯一 ID、作用範圍、證據引用、時間、污染及可比性、等權重二元案例缺值界、L0–L3 必要條件合取。工具輸出僅為已登記聲稱的審計及外部審查就緒狀態，不進行科學認證。全部 29 組合成回歸在 V8 JavaScript 執行環境通過，涵蓋第 09 篇十二組最低規格；Node 命令列程序及原倉庫完整回歸尚未執行。所有能力測量仍待合法、實際、獨立的實證資料。

## 1. 工件、來源與相容性

| 工件 | Git blob SHA |
|---|---|
| [dcq_oriit_indicator_catalog_v0.2.json](../../data/dcq_oriit_indicator_catalog_v0.2.json) | 1863ecb2b034c7319fc2e24fad457a3874e0c80f |
| [dcq_oriit_observation_schema_v0.2.json](../../data/dcq_oriit_observation_schema_v0.2.json) | 3b0e4be9359baad9c82ab6da9cfd5f8620807caa |
| [audit.mjs](../../fsl_dcq_oriit/audit.mjs) | 2aaa547169ee84f388dbcc315dbffc33babc2676 |
| [cli.mjs](../../fsl_dcq_oriit/cli.mjs) | bfd473abfd71785d6f61d1562ca1f83f4d7a3e2a |
| [test.mjs](../../fsl_dcq_oriit/test.mjs) | bd85bc6b8321c2aa1feea8c8b63dd53874c1aa77 |
| [dcq_oriit_synthetic_v0.2.json](../../tests/fixtures/dcq_oriit_synthetic_v0.2.json) | f7410cd15c42f9d09fd6c119fee517019606e23a |
| [DCQ_ORIIT_V02_SYNTHETIC_ACCEPTANCE_2026-12-03.json](../../validation/DCQ_ORIIT_V02_SYNTHETIC_ACCEPTANCE_2026-12-03.json) | 725dd33c43e9f7079e564c11d76793ff8ede4ee2 |

新目錄為增量研究補充，不覆寫 [v0.1](../../data/dcq_oriit_indicator_catalog_v0.1.json)，不提升 FSL 整體版本，不更動其他觀測器或既有指標。目錄包含 01–09 原稿及 v0.1 目錄的來源 manifest，逐項記錄 ID、維度、資料角色、中文標籤、原定義或證據要求、適用性、原稿路徑與 Git blob SHA、未測狀態及實作界線。

| 維度 | 數量 | 主要資料角色 |
|---|---:|---|
| L | 4 | 驗收門檻 |
| O | 6 | 分類 |
| C | 6 | 測量面向 |
| D | 12 | 測量面向 |
| B | 5 | 分類 |
| S | 7 | 觀測條件 |
| G | 8 | 分類 |
| P | 6 | 觀測條件 |
| Y | 8 | 分類 |
| E | 10 | 測量面向 |
| A | 8 | 測量面向 |
| 合計 | 80 | 11 維、4 種角色 |

目錄的所有 value 均為 null。C/D/E/A 的 36 個面向是待測定義，不是 36 個已實作的專用估計器；S/P 也不是獨立分數。通用二元案例界只適用本篇限定的等權重、固定分母比較，不能將其自動用作每項指標的估計公式。

## 2. 工程範圍與命令列

本模組以 Node.js 18 或更新版本的標準函式庫為目標，不引入第三方套件，不修改既有 Python 模組。核心 audit.mjs 為唯讀純資料處理，cli.mjs 只讀取本地目錄及資料，拒絕非一般檔案、大於 8 MiB 的資料、無效 UTF-8、無法解析的 JSON 或不符合契約的觀測結構。輸入中的網址與參照僅為字串，不執行、不連線、不取得外部資源。

在倉庫根目錄，預定執行方式如下（本輪未在 Node 程序中實際執行這些命令）：

```bash
node fsl_dcq_oriit/cli.mjs catalog
node fsl_dcq_oriit/cli.mjs audit --file tests/fixtures/dcq_oriit_synthetic_v0.2.json --as-of 2026-12-03T02:00:00Z
node fsl_dcq_oriit/cli.mjs audit --file tests/fixtures/dcq_oriit_synthetic_v0.2.json --as-of 2026-12-03T02:00:00Z --mode retrospective_reconstruction
node fsl_dcq_oriit/test.mjs
```


audit 的有效輸入輸出為 JSON；結構錯誤的 CLI 退出碼為 2。有效結構即使記錄閘門 fail 或 unknown，也不代表命令執行錯誤，使用者須讀取具體狀態。標準 JSON 解析不額外拒絕重複物件成員鍵；唯一 ID、陣列重複與跨引用由結構審計另外檢查。外部 JSON Schema 驗證器未執行；核心使用本 Schema 所需的有限關鍵字子集進行檢查，不宣稱是通用 JSON Schema 驗證器。

## 3. 單一不可變快照的資料契約

根物件含 schema_version、study、frames、evidence、observations、claims。study 凍結資料類型、註冊參照、來源版本及時間窗。frame 凍結四條觀測軌之一、主體與邊界參照、B 範圍、O 對象、任務與成本契約、可見性、案例、組別及比較。組別保存配置、評估版本及實際成本。比較指定參照組、候選組、用途（task、research_effect 或 method_effect）、最小有意義差、污染、可比性及證據引用。比較不允許同一組對照自身。

第 10 篇選擇的最低實作為同一 frame 中的兩組對照；一個 frame 可以登記多組及不同用途的比較，每次差值仍在固定共同案例內計算。L3 的研究與方法對照須具不同的已登記組別配對，以阻擋同一配對的結果被直接重複冒充兩種因果效應。此為保守工程限制，非一般方法論定理；未實作更複雜的合法共同設計，必要時另以新協定版本研究。

evidence 記錄唯一 ID、frame、證據類別、事件／可取得／錄入時間、來源與試驗參照、工件 SHA-256、評審參照、依賴證據及支持的具體項目。supports 使用下列範圍標記：

- case:arm_id:case_id，指向特定組別與案例結果；
- comparison:comparison_id，指向特定比較的條件聲稱；
- claim:claim_id:gate:gate_id，指向特定主張的必要條件，而非只因同 frame 就允許借用證據；
- claim:claim_id:internal_attribution，指向 O04/O05 所需的內部歸因聲稱。

這些標記、工件摘要、來源參照及評審參照只記錄聲稱；審計器不讀取其外部內容，也不驗證引用是否真實或已受權。記錄與主張仍需獨立外部審查。

## 4. 截止點、來源隔離及證據限制

UTC 秒級 ISO 8601 時間戳須為有效日曆時間。研究註冊不得晚於觀測開始，觀測須在凍結窗內。證據事件、可取得、錄入時間不得倒置；若缺失任一時間，不能成為有效可見證據。依賴證據須可解析、同 frame，不能形成循環。

strict_known_at_time 同時檢查事件、可取得、錄入時間不晚於截止點；retrospective_reconstruction 允許晚錄入但事件及可取得時間仍需在截止點前，另報晚錄入收據。依賴不可見亦使子收據不可見。比較中的成本、污染及可比性聲稱僅在相應比較收據於截止點可見且具可用資格時影響判定；避免晚錄入失敗倒灌歷史。單一快照不支援完整版本更正鏈；帶未支援欄位的修訂鏈會因結構不符被拒絕，而非假裝重播。

合成資料僅容納 synthetic_fixture 或 unobserved；recorded 資料不容納 synthetic_fixture。供應商聲稱、展示、使用者經驗及未測資料不具正向閘門的證據資格。可用的 recorded 資料須有可見支持標記、來源、試驗與工件摘要；高階主張及需要獨立性的條件另要求 repeatable_test 或 independent_replication 類別及評審參照。這些是可引用聲稱的最低結構條件，不是獨立性實證。

同一試驗參照的複驗收據去重；輸出名稱為 distinct_reported_replication_trial_refs，並固定 independence_verified=false。不同 ID 或來源的數量不代表真實統計獨立性。現實中共同試驗可能被錯誤賦予不同 ID，需外部來源核查。

## 5. 有限確定性計算

每一組的原始固定分母 $N>0$。合格 $s$、不合格 $r$、未知 $u$ 滿足 $N=s+r+u$。缺少觀測列、超出截止點或沒有可用案例收據的結果記為 unknown；同一組同一案例的重複列拒絕。已登記且具資格的失敗不刪除。每組的有限合格比例界為

$$
I=[s/N,(s+u)/N].
$$

比較的候選 c 與參照 b 差值外界為

$$
I_\Delta=[(s_c-s_b-u_b)/N,(s_c+u_c-s_b)/N].
$$

使用整數分子、分母陣列輸出，不做浮點四捨五入；最小有意義差以 1–10000 basis points 的整數表示。只有可比資格記錄通過時才輸出差值界。共同評估版本、比較收據、已知實際成本、資源上限、乾淨留出及可比性均為必要條件；跨版本不計算差值，任意尺度橋接仍未實作。

當差值下界達到事前門檻時，有限數值條件 pass；上界低於門檻為 fail；其他為 unknown。此數值條件不能自行成為後繼因果效應或 L2 證據。它不是信賴區間、統計顯著性或因果估計量。成本檢查僅支援一個共同整數資源口徑與上限，不計算全部 36 面向的專用估計量、成本效益、能源、幣別換算或完整物理資源等價。

合成 fixture 的參照組為 6/10、候選組為 9/10；差值固定為 3/10，預註冊門檻為 1000 bps。另有缺值測試使差值界為 [0,3/10]，因此有限數值條件為 unknown。兩者均無實證含義。

## 6. 固定閘門及報告語義

L0–L3 的 common 與各級固定閘門清單由第 09 篇 §8 決定，不允許輸入者自行刪除必要集合。缺失必要閘門為 unknown；輸入 not_applicable、重複閘門或不屬該級的額外閘門為結構錯誤。L3 直接包含 L2 的必要條件，不讀取外部 L2 PASS 標籤。

高階主張必須屬 research_lineage 軌；純 B05 外部改進無法提供自我連續性通過；B 範圍須與 frame 一致，O 主張須屬 frame 目標對象。O04/O05 需要 internal_documented 可見性及該主張的歸因聲稱；黑箱產品不能僅由成果推定內部機制。L3 必須含 O06，且方法及後繼效果分開核查。若缺少必要的指定用途比較、效果界、評估同尺度及獨立核查，對應閘門不得因其他分數而通過。

每項可用記錄的 pass/fail/unknown 聚合採第 08 篇的非補償式三值合取：任何確定 fail 使特定主張 fail；全 pass 才為記錄 pass；其餘 unknown。即使結構及合取均通過，真實性、完整性、因果效應、實際主體接續及法律權利仍未由工具核查。

| 輸出 | 本實作語義 |
|---|---|
| structure_status | valid / invalid；格式、範圍、時序、引用及已實作結構 |
| recorded_gate_status | 每個 claim 的記錄合取；無效結構不發布有效結果 |
| review_readiness | synthetic_only、not_ready 或 ready_for_external_review |
| scientific_certification | 固定 not_performed |

ready_for_external_review 只是依已登記收據和有限規則可送交獨立審查，不是核查已完成。合成研究不可能輸出真實研究就緒或認證。未作全域加權、供應商排行榜或自動升級。

## 7. 回歸驗收與重播結果

本輪以相同核心函式及測試函式在 V8 JavaScript 執行環境運行，並於遠端重新讀取封存原始碼後再執行。29 組全部通過，包括目錄完整性、Q09-01 至 Q09-12、重複觀測、未解析引用、依賴循環、聲稱來源不可通過、污染、超支、無效時間、錯誤支持項目、未到截止點、未支援修訂鏈、非有限數值、缺失 O06、截止點不得洩漏晚錄入失敗、主張專屬證據、完整合成 L3 不同對照及重複對照拒絕。

[合成驗收收據](../../validation/DCQ_ORIIT_V02_SYNTHETIC_ACCEPTANCE_2026-12-03.json) 保存測試名稱及執行界線。所有案例只涉及人工合成記錄；即使合成 L2/L3 的 recorded_gate_status 為 pass，review_readiness 仍為 synthetic_only，scientific_certification 仍為 not_performed。

本輪沒有運行 Node 命令列程序、原倉庫完整回歸或第三方 JSON Schema 驗證器。測試是對核心函式的實際執行，不是已完成跨平台打包或部署驗收。未取得真實模型、企業內部研發資料、實際獨立評審或外部因果觀測。後續如發現資料約束、解析器或邊界缺陷，須版本化更正與回歸，不把本基線視為不可修訂。

## 8. 初始系列封存及後續實證邊界

| 篇次 | 初始交付 |
|---|---|
| 01 | 動態認知品質、HQDSP／EDHP 與開放式遞迴 |
| 02 | L/O 遞迴深度及改進對象分類 |
| 03 | B/S 主體與連續性 |
| 04 | G/P 因果解耦與持久性 |
| 05 | Y 增長與退化 |
| 06 | E 評估器與認知判準 |
| 07 | A 能力非對稱 |
| 08 | 十一維、80 定義與非補償驗收統合 |
| 09 | 四軌實證協定與最低回歸規格 |
| 10 | v0.2 目錄、Schema、有限審計及合成回歸 |

至此完成十篇初始研究與有限工程基線。尚待另行研究者包括所有面向的專用測量、實際配對研究、外部來源核查、盲評獨立性、統計與因果識別、多快照歷史修訂、跨尺度校準、完整成本、資料品質飽和與菁英判準偏誤的真實驗證。原 v0.1 及其他 FSL 觀測器不因本輪新增模組而被替代。

研究者或使用者對不同公司產品的長期經驗仍可作為假說來源，但不填入未測數值。公開聲稱與內部研究不能混同。任何新觀測都須服從事前框架、合法來源、必要證據與可反駁性；審計器僅輔助研究記錄，不提供模型訓練、資源調度、方法自動搜尋或模型部署接口。

## 結論

遞迴智能改進的研究，不應由「智能是否變強」這一個問題所壟斷。它需要辨認改進的是什麼、屬於誰、從何而來、能否持續、是否回饋下一輪研究、是否仍可被外部證據及反例糾正，以及評估者有無能力理解它所聲稱的變化。

**真正的智能改進，不是讓智能獲得更多宣稱自己已經進步的理由，而是讓智能的每一次進步都留下足以被理解、檢驗、反駁及重新認識的證據。**
