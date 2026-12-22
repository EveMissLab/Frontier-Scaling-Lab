# ASIRight P5D｜雙語摘要的審核、使用權與版本治理

2026-12-15　·　EveMissLab / Frontier-Scaling-Lab

**本輪登錄四份送審摘要。審閱人、簽署決定及可收錄摘要均為零，發布維持鎖定。** 本階段接續 [P5C 送審版](https://github.com/EveMissLab/Frontier-Scaling-Lab/pull/34)，沿用兩篇繁中原稿、兩份現行英譯 r2 與原有出版限制。

## 先看哪裡

在完整 Git 工作目錄的 `site/` 中使用 Node 24。以下指令不需安裝 Astro 套件。

```sh
npm run candidate:build
npm run governance:ops -- status
npm run governance:check
node --test tests/governance.test.mjs tests/governance-integration.test.mjs
npm run governance:release-check
```

最後一行的回傳碼 2 表示資料驗證通過且發布仍受阻。驗證錯誤回傳 1。兩種檢查都先撤銷舊回執。若要閱讀 P5C 送審頁，另以 Python 3.12 執行環境搭配 `npm run review:preview`。

- [四份摘要](../../site/review/proposals.json) 保存文字。[初始登錄](../../site/review/governance.json) 只列版本、來源、依賴關係及內容摘要。初始四筆有獨立雜湊核對。
- [審閱人名冊](../../site/review/reviewers.json) 目前為空。無人獲得代表組織審定、授權或發布的身分。
- `governance-receipts/queue.json` 按件列出決定、待辦、尚未指派的角色及上游限制。另見 `receipt.json` 的 Git 基準、檢查數量與兩版網站檔案清單雜湊。

## 一份稿件有哪些決定

每個識別碼由研究代號與語言組成。以 `rai-gse-06/en` 為例，原稿版本 v0.7.0、英譯修訂 r2、送審版次 1 各自獨立。固定範圍 `ASIRight.org/beta/abstract/v1` 只涵蓋這一版摘要的標題、內文、出處及語言。全文下載、其他域名、其他修訂版或第三方再授權不在此範圍。

| 動作 | 角色 | 效果與限制 |
| --- | --- | --- |
| register | 來源同步 | 新建待審版本，不產生核准。沒有移除事件的操作 |
| text | text | 校核文字、數字、主張邊界及署名 |
| rights | rights | 確認指定摘要在上述範圍的使用依據。由負責人保管實際依據 |
| fidelity | fidelity | 英文摘要語義審閱。必須也在既有獨立譯審名單內，保留上游完整譯稿的另行決定 |
| recommend | editor | 文案與使用權齊備後提出收錄建議。英文另需語義決定及本版繁中原稿的收錄建議 |
| changes | text | 要求退修，原決定留存，該版停止流通 |
| revoke | rights | 取消已有的使用權決定 |
| withdraw | editor | 撤回本版 |
| reopen | editor | 退修、取消或撤回後，即使文字未改也能另開新版，重新取得所有決定 |

本輪採一個名冊識別碼配一個角色及一把 Ed25519 公鑰，禁止重複使用同一公鑰。摘要製作者和既有英譯作者的識別碼不得自審。審閱人身分、同一人持有不同身分、權利文件及真正授權範圍均需由維護者另行查核。名冊不能代替這些查核。

### 變更如何傳遞

- 更動繁中摘要、署名或來源會建立新版，該篇英文摘要跟著重新綁定，其他篇不受影響。只更動英文摘要時保留繁中決定。
- 更換英文譯稿的原始位元組要有更新的 r 版號。過時、錯接原稿或已撤回的譯稿不能成為新依據。撤回繁中建議會立即停止相依的英文建議。重開原稿需重新辦理兩種語言的決定。
- 每筆簽署綁定個別稿件上一筆事件的摘要。兩份不同稿件可分別辦理。同一稿件若有兩份簽署同時回到舊進度，後到者須重新核對當前狀態。改回舊文字也會產生新版本。
- 每次檢查都會重新核對來源、事件順序及簽署。Git 會比對先前事件是否仍是目前紀錄的完整前綴。PR 使用基底提交，推送使用前一提交，新分支首次推送使用父提交。本機以 HEAD 為預設。首輪沒有舊紀錄時須核對既有 P5C 批次。
- 核心可接收新雙語組合。正式輸入仍出自 P5C 的固定批次。新論文或新譯稿先按上游制度完成來源、譯稿、收錄範圍及送審批次更新，才會在這裡產生新登錄。這一版沒有自動開放其他研究資料。

## 未來如何匯入真實決定

第一步是獨立查核審閱人身分與權限。在另一份可審查的變更中設定公開名冊及其預期雜湊。每個條目只有 `id`、`role`、`public_key` 三欄。公鑰採用 Ed25519 SPKI DER 的標準 Base64。若是譯審，另需既有譯審制度的同名資格。名冊改動會使既有簽署與新政策不符，屆時須另行審查遷移方式。目前只支援單一固定政策，沒有自動輪替、按日期到期或外部撤銷服務。

以下為命令介面示例。先建立不納入 Git 的 `governance-work/`。示例中的人員與證據值是佔位符，空名冊時要求及匯入都會被拒絕。

```sh
npm run governance:ops -- sync governance-work/registrations.json
npm run governance:ops -- request rai-gse-00/zh-Hant text ACTOR_ID EVIDENCE_SHA256 governance-work/request.json
npm run governance:ops -- apply governance-work/response.json governance-work/next.json
```

1. `sync` 讀入既有歷史，依新送審資料產生下一份登錄候選檔。各輸出路徑都必須是新檔案。工具不覆寫 Git 內的紀錄。
2. `request` 需要已登錄的角色、適用的動作及外部佐證的 SHA-256。先查核文字、稿件版本、使用範圍、佐證與先前事件。若上一筆事件改變，應重新產生請求。
3. 由審閱者在受控環境自行核對聲明並簽署。以遞迴按鍵名排序的緊湊 UTF-8 JSON 計算聲明的 SHA-256。簽署內容依序為 ASCII 字串 `ASIRight-P5D-Ed25519-v1`、LF、64 位小寫十六進位摘要及 LF。請求含 `signing_utf8` 供比對，簽署者應從 `statement` 獨立重算。回覆僅包含原 `statement` 與 `signature`，後者為 64 位元組簽章的標準 Base64。系統不讀取、生成或保存真實審閱者私鑰。
4. `apply` 核對回覆並產出待審的下一份紀錄。維護者確認差異後再透過版本管理更新 `site/review/governance.json`。權利文件、身分資料與工作中間檔不得提交到公開倉庫。摘要指紋本身無法保證文件存在或權利有效。
5. 只有當整批狀態相符、上游核准與全文譯審限制也都解除後，才可能形成供範圍審查的候選識別碼。程式沒有寫入 P5B 收錄清單、切換網域或部署的路徑。

## 驗收與邊界

測試用臨時金鑰只在程序記憶體內建立，與實際名冊及登錄分離。CI 在安裝網站套件前與工程預覽完成後各驗證一次，Linux 與 Windows 比對清單和回執。兩個版本分別針對六個工作路徑檢查 GET 與 HEAD，均應回應 404。這只驗證本站供應內容，公開倉庫的已提交資料仍能被檢視。

固定雜湊與歷史比對依賴可信的 Git 基準、檢查程式及名冊。若維護者同時改動程式和信任資料，仍需倉庫層獨立審查。此處不宣稱具備第三方時間戳、完整外部身分驗證或不可竄改的外部備份。
