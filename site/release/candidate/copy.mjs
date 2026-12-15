// Only the text below is part of the bilingual candidate. Do not import preview pages or search records.
export const labels={
  en:{skip:'Skip to content',nav:'Main navigation',other:'繁中',reading:'Reading room',status:'Test edition · Unpublished',
    find:'Filter pages',none:'No matching pages. Try a shorter query.',matches:'Matching pages',home:'Home',
    index:'Machine-readable guide',more:'Explore the site',back:'Return home',sister:'AGIRight ↗'},
  zh:{skip:'跳至正文',nav:'主要導覽',other:'EN',reading:'閱讀區',status:'測試版・尚未發布',
    find:'篩選頁面',none:'找不到相符的頁面，請試試較短的詞。',matches:'符合頁數',home:'首頁',
    index:'機器可讀導覽',more:'探索本站',back:'返回首頁',sister:'AGIRight ↗'}
};
export const pages=[
  {id:'home',
    en:{nav:'Home',title:'Artificial superintelligence research',lead:'How would we know if an intelligent system could improve its own research?',
      sections:[['Our approach','EveMissLab studies how intelligence changes. We start with a question, specify what would count as evidence, then ask what else might explain the result.']]},
    zh:{nav:'首頁',title:'人工超級智能前沿研究',lead:'如果智能系統能改進自己的研究方法，我們要如何辨認這種改變？',
      sections:[['研究起點','EveMissLab 研究智能如何演化。我們從問題出發，說明哪些觀測可以支持假說，再檢查還有哪些因素能解釋相同的結果。']]}},
  {id:'research',
    en:{nav:'Research',title:'Six research questions',lead:'Each question points to a different way of observing change.',
      sections:[
        ['Foundations','What remains constant when a system learns the same task from different representations?'],
        ['Recursive improvement','If a system improves its own procedure, does the gain survive a second iteration?'],
        ['Autonomous research','Can a researcher follow the evidence from a proposed explanation back to a reproducible observation?'],
        ['Computational substrates','Which gains persist when memory, time and energy budgets are held constant?'],
        ['Definitions','What observation could separate generality from high performance on a familiar task?'],
        ['Civilization','How does a new capability change the distribution of work, decisions and their consequences?']]},
    zh:{nav:'研究方向',title:'六個研究問題',lead:'從不同的觀察角度，追問智能如何改變。',
      sections:[
        ['智能基礎','當系統透過不同的表徵學習同一項任務，哪些能力保持穩定？'],
        ['遞迴改進','系統第一次改進自己的方法之後，第二輪還能保留這份增益嗎？'],
        ['自主研究','研究者能否從提出的解釋，一路追溯到可以重現的觀測？'],
        ['計算基底','當記憶體、時間與能源預算固定，哪些改善仍然成立？'],
        ['智能的定義','哪些觀測能區分通用能力與對熟悉任務的精通？'],
        ['文明與制度','新能力如何改變工作的分配、決策權，以及承擔後果的人？']]}},
  {id:'methodology',
    en:{nav:'Methods',title:'How to read evidence',lead:'A result depends on what was measured, when it was recorded and how it was checked.',
      sections:[
        ['Identify the claim','A hypothesis predicts what we might see. An observation records what someone actually saw under stated conditions.'],
        ['Keep missing values visible','A blank measurement leaves a question open. Replacing a missing value with zero changes the question.'],
        ['Check the scope','Replaying a test with the same inputs can verify a calculation. Independent reproduction also requires a clear account of who repeated which steps and with what data.']]},
    zh:{nav:'研究方法',title:'如何判讀證據',lead:'讀一項結果時，先確認量了什麼、何時記錄，以及誰做過哪些檢查。',
      sections:[
        ['辨認主張','假說描述預期會看到的現象。觀測則記錄在特定條件下，實際看到了什麼。'],
        ['保留缺值','沒有量測的欄位仍是待解的問題。若用零補上，原來的問題也跟著改變了。'],
        ['確認重現範圍','使用相同輸入重跑測試，可以檢查計算是否一致。判斷獨立重現時，還要知道誰用哪些資料重做了哪些步驟。']]}},
  {id:'about',
    en:{nav:'About',title:'About ASIRight',lead:'ASIRight is the bilingual research site of EveMissLab.',
      sections:[['Research and publication','Frontier Scaling Lab maintains research records. This site presents material selected for readers in English and Traditional Chinese.'],
        ['Related work','Our sister site AGIRight focuses on rights, governance and coexistence. The two sites have separate editorial scopes.']]},
    zh:{nav:'關於',title:'關於 ASIRight',lead:'ASIRight 是一言諾科技 EveMissLab 的雙語研究網站。',
      sections:[['研究與出版','Frontier Scaling Lab 維護研究紀錄。本站為繁體中文與英文讀者編選內容。'],
        ['姊妹站','AGIRight 關注權利、治理與共存。兩站各自決定收錄範圍。']]}},
  {id:'search',
    en:{nav:'Search',title:'Find a page',lead:'Filter this English edition by title or text. Your search stays in this browser.',sections:[]},
    zh:{nav:'搜尋',title:'搜尋本站',lead:'輸入標題或內文關鍵字，篩選繁體中文頁面。搜尋會在瀏覽器內完成。',sections:[]}}
];
