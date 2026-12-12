# RAI-GSE-02｜測量不確定性、來源完整性與重現判準

- v0.3.0；2026-12-13；EveMissLab / Frontier-Scaling-Lab
- 前置：P00、P01；不改動 DCQ-ORIIT 與既有證據帳本。
- 定位：離線有限測試與證據稽核，非 ASI、RSI 或真實模型成長證明。

## 1. 從觀測值到條件證據

全域光譜真不等於對所有命題取平均。每個觀測都依賴測量契約、適用域、測量誤差與來源。對宣告的測量值 $x$ 與絕對誤差界 $e\ge 0$，定義閉區間：

$$J(x,e)=[x-e,x+e].$$

若目標條件為 $y\ge\tau$，則只有區間下界不小於閾值才判定 support；上界小於閾值判定 contrary；其餘為 indeterminate。對 le 與 eq 使用同樣的集合包含或不相交原則。誤差界是輸入假設而不是由程式估計的信賴區間；沒有真實誤差校準時不得推論具備統計覆蓋率。全域勢（全域耦合相位資訊差）仍不是這個區間或有限測試分數。

## 2. 證據來源與重現

固定 protocol 的 metric、unit、比較子、閾值、群組與最低群組數；使用 SHA-256 將 canonical JSON 的 protocol 與觀測綁定。程式重新計算 UTF-8 原始觀測位元組的雜湊，拒絕非 canonical JSON、重複來源位元組、重複 run ID、不符契約、未知群組與負誤差。任何支持/反對的混合必須保留為衝突，即使另有不確定結果。只要尚有不確定且無衝突，就保留不確定狀態。未觀測的群組為 untested。

跨群組重現只有在達到預定群組數、全部現有觀測方向一致時，才標為 declared_group_support 或 declared_group_contrary。同群組重跑不會增加群組數。群組為資料提交者宣告，不證明來源實際獨立；偽造新 run ID、改標籤或重算雜湊仍可能繞過去重。內容完整性不等於來源真實性，protocol 雜湊也不證明時間上的事前登錄。所有報告明列 independence_verified=false 與 provenance_authenticated=false；外部資料只能標 external_unverified。未加入簽章、外部認證或盲測。

## 3. P02 可重播控制實驗

| 情境 | 控制條件 | 預期結果 | 群組重現 |
|---|---|---|---|
| A | 兩群組區間均越過閾值 | support | declared_group_support |
| B | 單一區間跨閾值 | indeterminate | 無 |
| C | 兩群組方向相反 | conflict | 無 |
| D | 同群組重複支持 | support | 無 |
| E | 兩群組區間均低於閾值 | contrary | declared_group_contrary |
| F | 群組內相互矛盾，另一組支持 | conflict | 無 |
| G | 無觀測 | untested | 無 |

Python 標準庫與 Fraction 精確計算；無網路、模型訓練、自動模型修改或部署。從 repo 根目錄執行：

```bash
python -m fsl_rai_gse.uncertainty --output p02.json
python -m fsl_rai_gse.uncertainty --verify p02.json
python -m unittest discover -s tests -p 'test_rai_gse*.py' -v
python -O -m unittest discover -s tests -p 'test_rai_gse*.py' -v
```

新增 18 項測試（包含 225 個有限網格區間判準比較）；與 P01 的 11 項共 29 項。七組固定情境合計 12 個觀測。完整合成報告可由程式重建；validation/RAI_GSE_P02_summary.json 保存結果、完整報告 SHA-256 與本次測試數，下載包另外包含完整原始觀測報告。重播以固定 fixture 的完整資料比對驗證，不是任意外部證據的真實性判定。

## 4. 邊界與下一輪

本輪未接入真實測量器、未估計樣本誤差或校準偏差，未執行第三方重現、未加入 P01 SQLite 新事件格式；P02 為獨立稽核層，避免修改已保存歷史。下一步研究安全的有限因果對照及測量契約的版本化連結；若要將外部結果提升為已驗證，需獨立來源、測量誤差界依據、外部時間錨、環境隔離與可重現原始證據。此原型不能證明 ASI 生成路徑，也不具備自動擴權或自我修改機制。
