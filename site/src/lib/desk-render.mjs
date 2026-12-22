import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {deskModel} from './desk-model.mjs';
import {deskClient} from './desk-client.mjs';
import {routingModel,exampleDirectory} from './routing-model.mjs';
import {routingClient} from './routing-client.mjs';
import {deadlineModel} from './deadline-model.mjs';
import {deadlineClient} from './deadline-client.mjs';
import {lineageClient} from './lineage-client.mjs';
import {transferDraft} from './lineage-model.mjs';
import {priorDesk,reviewHistory,examples} from './lineage-source.mjs';
import {official} from './routing-source.mjs';

export function deskHtml(snapshot){
  const css=['desk','routing','deadline','lineage'].map(id=>readFileSync(new URL('./'+id+'.css',import.meta.url),'utf8')).join('\n').replaceAll('\r\n','\n');
  const encode=value=>JSON.stringify(value).replaceAll('<','\\u003c').replaceAll('&','\\u0026');
  const history={live:reviewHistory(),...examples()};
  const mount=`api=>{
    const args=[api,${encode(official().directory)},${routingModel},${exampleDirectory}];
    const routes=(${routingClient})(...args),time=(${deadlineClient})(...args,${deadlineModel});
    (${lineageClient})(api,${deskModel},${transferDraft},${encode(priorDesk())},${encode(history)});
    return {refresh(){routes.refresh();time.refresh();},real(){routes.real();time.refresh();}};
  }`;
  const js=(`"use strict";(\n${deskClient}\n)(${encode(snapshot)},${deskModel},${mount});`).replaceAll('\r\n','\n');
  const hash=text=>createHash('sha256').update(text).digest('base64');
  return `<!doctype html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash(js)}'; style-src 'sha256-${hash(css)}'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex,nofollow">
<title>ASIRight · 雙語審閱工作臺</title>
<style>${css}</style>
</head>
<body>
<a class="skip" href="#review">跳至審閱內容</a>
<header><div class="wrap bar">
  <div class="identity"><i aria-hidden="true"></i><b>ASI<span>Right</span></b><small>編輯室</small></div>
  <div class="controls"><span id="saved">離線草稿</span>
    <button id="load">匯入草稿</button><input hidden id="file" type="file" accept=".json,application/json" aria-label="選擇本機草稿">
    <button id="save" class="primary">匯出草稿 ↓</button></div>
</div></header>
<noscript>這份離線工作臺需要 JavaScript。請用本機瀏覽器開啟完整檔案。</noscript>
<main class="wrap" id="app" hidden>
  <section class="intro"><div><div class="kicker">P5H　/　EDITORIAL REVIEW</div>
    <h1>雙語審閱工作臺</h1><div id="totals"></div></div>
    <div class="hold"><strong>暫停發布</strong><span id="hold"></span></div>
  </section>
  <div id="notice" role="status" aria-live="polite"></div>
  <details id="flow">
    <summary><strong>分派與裁決</strong><span id="routingTotal"></span></summary>
    <div class="flowTop"><span id="scope"></span><button id="sample" aria-pressed="false">試算模擬名冊</button></div>
    <div id="issues" aria-label="例外統計"></div>
    <div id="tasks"></div>
    <p>點稿件代號可處理例外。標成「待補件」或「提請裁決」會暫停該稿的分派。待處理按工作項計算，人工處置期間合併為一件。</p>
  </details>
  <details id="timing">
    <summary><strong>協作時程</strong><span id="timeSummary"></span></summary>
    <div class="timeBar"><span id="timeScope"></span><button id="timeMode">試跑 72 小時</button></div>
    <div id="timeSetup">
      <label>審閱時數<input id="workHours" type="number" min="1" max="720" value="48"></label>
      <label>提前提醒時數<input id="warnHours" type="number" min="0" max="719" value="6"></label>
      <label>轉最終裁決前時數<input id="graceHours" type="number" min="1" max="168" value="24"></label>
      <button class="primary" id="timeStart">啟動本批計時</button>
    </div>
    <div hidden id="timeDemo">
      <span>跳至演練時點</span>
      <button data-hour="42">42 h · 提醒</button><button data-hour="48">48 h · 交編輯</button>
      <button data-hour="72">72 h · 最終裁決</button><button id="timeReset">重設演練</button>
    </div>
    <p id="timeHint"></p>
    <div id="timeOpen" hidden>
      <div id="timeStats"></div>
      <div id="clockTools">
        <select id="timeRole" aria-label="工作角色"><option value="">全部角色</option>
          <option value="text">文案</option><option value="rights">使用權</option>
          <option value="fidelity">獨立譯審</option><option value="editor">編輯</option>
        </select>
        <select id="timeWho" aria-label="目前負責人"></select>
        <label><input type="checkbox" id="timeLate"> 只看逾期</label><small id="timeCount"></small>
      </div>
      <div id="timeList" role="region" aria-label="協作工作清單" tabindex="0"></div>
    </div>
    <div class="timeFiles"><button id="timeLoad">載入或合併協作檔</button>
      <input type="file" hidden id="timeFile" accept=".json,application/json" aria-label="載入協作進度">
      <button id="timeSave" disabled>匯出協作檔</button><small id="timePending"></small>
    </div>
    <p id="timePrivacy">協作檔含共用交接理由，不含私人審閱筆記。角色僅供協調，正式決定需另行簽署。頁面開啟時更新，關閉後不發送通知。</p>
    <div id="timeMessage" role="status"></div>
    <dialog id="handoff" aria-labelledby="handoffTitle">
      <h2 id="handoffTitle"></h2><p id="handoffInfo"></p><div id="handoffHistory"></div>
      <div id="handoffActions">
        <label>交接動作<select id="handoffVerb"></select></label>
        <label>共用理由<textarea id="handoffReason" rows="3" maxlength="500" autocomplete="off" spellcheck="false" placeholder="接手時留空。其他動作請填寫理由，不要輸入敏感資料。"></textarea></label>
      </div>
      <p role="alert" id="handoffError"></p>
      <div class="controls"><button id="handoffJump">查看稿件</button><button id="handoffCancel">取消</button>
        <button id="handoffApply" class="primary">記錄交接</button></div>
    </dialog>
  </details>
  <details id="versions">
    <summary><strong>版本與重審</strong><span id="versionSummary"></span></summary>
    <div class="verBar">
      <div><strong id="versionMode"></strong><div id="versionTotals" aria-live="polite"></div></div>
      <select id="versionCase" aria-label="選擇版本比對情境">
        <option value="live">正式 · P5G 與目前版本</option>
        <option value="signed">演練 · 完成雙語審查</option>
        <option value="title">演練 · 繁中標題改寫</option>
        <option value="english">演練 · 只改英文標題</option>
        <option value="withdraw">演練 · 繁中撤回</option>
        <option value="reopen">演練 · 撤回後重開</option>
        <option value="revert">演練 · 改回原文</option>
      </select>
    </div>
    <div class="verBody">
      <div id="versionRows" role="group" aria-label="選擇對照稿件"></div>
      <div class="verDetail">
        <div id="versionInfo"></div>
        <details id="versionTrace"></details>
        <button id="versionJump">前往目前稿件</button>
      </div>
    </div>
    <div id="versionTransfer">
      <button id="versionLoad">檢查 P5G 草稿</button>
      <input hidden id="versionFile" type="file" accept=".json,application/json" aria-label="選擇舊版草稿">
      <button id="versionSave" class="primary" disabled>另存新草稿 ↓</button>
      <small>只轉換個人草稿。協作檔、時限和簽署均不轉入。</small>
      <div id="versionMessage" role="status"></div>
    </div>
  </details>
  <div class="layout">
    <aside aria-label="審閱清單">
      <div class="row"><h2>稿件清單</h2><span id="count"></span></div>
      <input type="search" id="find" aria-label="搜尋稿件" placeholder="搜尋代號、標題或摘要">
      <div class="filters">
        <select id="language" aria-label="篩選語言"><option value="">全部語言</option><option value="zh-Hant">繁中</option><option value="en">英文</option></select>
        <select id="filter" aria-label="篩選處理狀態"><option value="">全部狀態</option></select>
      </div>
      <div class="row"><label><input id="all" type="checkbox"> 全選顯示項目</label><button class="text" id="reset">清除篩選</button></div>
      <div id="list"></div>
      <div class="batch"><label for="batch" id="picked">批次標記</label>
        <div class="controls"><select id="batch"></select><button id="apply" disabled>套用</button><button id="undo" disabled>復原</button></div>
        <small>只更動標記，保留每份稿件的意見與理由。</small></div>
    </aside>
    <section id="review" tabindex="-1" aria-labelledby="current">
      <div class="row subject"><h2 id="current"></h2><div class="controls">
        <button id="prev" aria-label="上一份">←</button><button id="next" aria-label="下一份">→</button></div></div>
      <div id="compare"></div>
      <div id="prompt"></div>
      <details id="history"><summary>英譯修訂差異與來源</summary><div id="diff"></div></details>
      <section class="form">
        <div class="row"><h2 id="target"></h2><span class="tag">本機草稿</span></div>
        <div class="fields">
          <label>處理標記<select id="mark"></select></label>
          <label>擬辦意見<select id="action"></select></label>
        </div>
        <label for="note">審閱理由與待釐清事項</label>
        <textarea id="note" rows="3" maxlength="2000" spellcheck="false" autocomplete="off" placeholder="記下需要核對的句子、依據或希望裁決的問題。請勿填入金鑰或敏感資料。"></textarea>
        <div class="row"><small>未自動儲存。離開前請匯出草稿。</small><small id="length"></small></div>
        <div id="advice" role="status"></div>
        <button class="primary" id="decide" hidden>記錄裁決並更新分派</button>
        <dialog id="decision" aria-labelledby="caseName">
          <h2 id="caseName"></h2><p id="caseNote"></p>
          <label>本機處置<select id="outcome">
            <option value="">請選擇處置</option><option value="supplement">退回補件</option>
            <option value="resume">恢復審閱</option><option value="revise">擬請退修</option>
          </select></label>
          <label>處置理由<textarea id="rationale" rows="3" maxlength="500" spellcheck="false" autocomplete="off"></textarea></label>
          <small>理由會附在原有筆記。處置會更新本機標記與擬辦意見，正式決定仍需簽署。</small>
          <p role="alert" id="decisionError"></p>
          <div class="controls"><button id="cancelDecision">取消</button><button class="primary" id="confirmDecision">記錄處置</button></div>
        </dialog>
        <details><summary>正式審閱與發布限制</summary><div id="reasons"></div></details>
      </section>
    </section>
  </div>
  <footer>ASIRight　·　P5H　｜　檔案只在本機處理。匯出為明文 JSON，請妥善保管。工作臺不簽署、不送出、不發布。</footer>
</main>
<script>${js}</script>
</body>
</html>
`;
}
