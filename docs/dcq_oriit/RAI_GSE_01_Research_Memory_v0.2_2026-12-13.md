# RAI-GSE-01｜跨輪研究記憶與局部證據譜

- 版本：v0.2.0；2026-12-13；EveMissLab / Frontier-Scaling-Lab
- 前置：RAI-GSE-00 / P00；DCQ-ORIIT 的既有分類與評估引擎保持不變。
- 狀態：有限合成證據的操作語義與持久化驗證，不是 ASI 或 RSI 能力證明。

## 1. 研究命題

保留假說的歷史，不將局部成立或失效等同於全域真值。未知不是反證，反證也不應刪除原假說。全域勢（全域耦合相位資訊差）仍是待形式化的上位對象；本輪不把有限證據帳本等同於全域勢。

以假說 $h$、域 $d$、條件 $c$、測量契約 $p$ 和觀測 $e$ 為基本記錄。對同一契約，保存支持、反對和不可判定三類紀錄數量：

$$S_t(p)=(n_+(p),n_-(p),n_?(p)).$$

若正負數量均非零，顯示 conflict；只有一類方向性結果時，顯示 support 或 contrary；只有不可判定結果時，顯示 indeterminate；無觀測則顯示 untested。未建立計畫的假說另列 unplanned。計數不是獨立樣本數、機率、效應量或真理距離；不可判定記錄即使伴隨方向性證據仍保留。不同計畫不自動合併。

## 2. 資料契約與執行

三種事件為 hypothesis、plan、observation。觀測必須引用先前登錄的計畫，判準採 canonical rational 與 ge/le/eq；缺失測量須提供原因，不得同時填入數值。所有 ID 全帳本唯一。每筆追加在 SQLite BEGIN IMMEDIATE 交易內驗證全鏈及語義，拒絕非法追加並回滾。事件保存前一事件雜湊；外部保留的 count/head anchor 可檢查完整快照的截斷或替換。P00 匯入先完整重算原始 fixture，並保存原 JSON 位元組雜湊和欄位參照。此為回溯式匯入，並非事前註冊證明。

P01 是離線資料管理與測試程式，無模型訓練、任意程式碼執行、自動權限擴張或部署機制。source_sha256 對一般外部觀測只檢查格式；未獨立驗證的外部資料必須標記 external_unverified。來源身份及真實性仍需獨立查核。SHA-256 鏈不是簽章，也不能抵抗可重寫整個帳本和 anchor 的攻擊者。

## 3. 可重播實驗

從 repo 根目錄執行（新建 DB 路徑不得已存在）：

```bash
python -m fsl_rai_gse.ledger demo --db p01.sqlite --p00 validation/RAI_GSE_P00.json > p01.json
python -m fsl_rai_gse.ledger verify --db p01.sqlite --expected p01.json
python -m unittest discover -s tests -p test_rai_gse_ledger.py -v
python -O -m unittest discover -s tests -p test_rai_gse_ledger.py -v
```

P00 的四組實驗轉為六個測量契約。另有三個明確標記為虛構的 P01 控制契約，測試衝突、不確定與未測。初始 demo 共 6 個假說、9 個計畫、9 個觀測，24 個事件；4 個支持、2 個反對、1 個衝突、1 個不可判定、1 個未測計畫；1 個假說未規劃。測試另重開同一資料庫並追加第 25 事件，驗證原先 24 事件仍為完整前綴。報告 `validation/RAI_GSE_P01.json` 為 24 事件的派生快照，不是原始事件的完整匯出。

## 4. 限制與下一步

每次追加全量重播，總成本隨事件數增長呈二次級；尚未測大規模負載、多程序寫入壓力、斷電恢復、跨語言 canonical JSON 或簽章來源。每筆追加原子化，整批 demo 並非單一交易；若中斷應保留部分紀錄並另建新 DB 重跑。anchor 驗證是精確快照比對，不是歷史前綴證明協定。所有實驗是有限合成 fixture；並未宣稱認知成長或新發現。P02 將研究測量不確定性、外部證據來源與獨立驗證；研究範圍開放，實際實驗依明確有限條件執行。
