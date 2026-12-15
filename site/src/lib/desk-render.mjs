import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {deskModel} from './desk-model.mjs';
import {deskClient} from './desk-client.mjs';

export function deskHtml(snapshot){
  const css=readFileSync(new URL('./desk.css',import.meta.url),'utf8').replaceAll('\r\n','\n');
  const encoded=JSON.stringify(snapshot).replaceAll('<','\\u003c').replaceAll('&','\\u0026');
  const js=(`"use strict";(\n${deskClient}\n)(${encoded},${deskModel});`).replaceAll('\r\n','\n');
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
  <section class="intro"><div><div class="kicker">P5E　/　EDITORIAL REVIEW</div>
    <h1>雙語審閱工作臺</h1><div id="totals"></div></div>
    <div class="hold"><strong>暫停發布</strong><span id="hold"></span></div>
  </section>
  <div id="notice" role="status" aria-live="polite"></div>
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
        <details><summary>正式審閱與發布限制</summary><div id="reasons"></div></details>
      </section>
    </section>
  </div>
  <footer>ASIRight　·　P5E　｜　檔案只在本機處理。匯出為明文 JSON，請妥善保管。工作臺不簽署、不送出、不發布。</footer>
</main>
<script>${js}</script>
</body>
</html>
`;
}
