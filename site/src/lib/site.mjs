import { catalog as baseCatalog } from './catalog.mjs';
import { paperRoutes } from './reader-catalog.mjs';
export const catalog={...baseCatalog,routes:[...baseCatalog.routes,...paperRoutes()]};
export const htmlLang = lang => lang === 'zh' ? 'zh-Hant' : 'en';
export const otherLang = lang => lang === 'zh' ? 'en' : 'zh';
export const pick = (pair, lang) => pair[lang];
export function hrefFor(slug, lang = 'en') {
  if (!catalog.locales.includes(lang)) throw new Error('Unknown locale');
  if (!catalog.routes.some(route => route.slug === slug)) throw new Error('Unknown route: ' + slug);
  const parts = [...(lang === 'zh' ? ['zh'] : []), ...(slug ? slug.split('/') : [])];
  return parts.length ? '/' + parts.join('/') + '/' : '/';
}
export const routeFor = slug => catalog.routes.find(route => route.slug === slug);
export const canonicalFor = (slug, lang) => new URL(hrefFor(slug, lang), catalog.intendedOrigin).href;
export function variants() {
  return catalog.locales.flatMap(lang => catalog.routes.map(route => ({
    lang, route, href: hrefFor(route.slug, lang),
    path: hrefFor(route.slug, lang).slice(1, -1) || undefined,
  })));
}
export function manifest() {
  return {
    schema_version: '0.1.0', site: 'ASIRight.org', version: catalog.version,
    stage: catalog.stage, status: 'live_open_research_library', production_ready: false,
    intended_origin: catalog.intendedOrigin, source_repository: catalog.repository,
    sister_site: catalog.sister, languages: catalog.locales.map(htmlLang),
    routes: variants().map(({lang, route, href}) => ({id: route.slug || 'home', language: htmlLang(lang), href, status: 'live', ...(route.kind==='paper'?{language_scope:'interface',content_language:route.content_languages[lang],translation_status:route.translation_statuses[lang]}:{})})),
    capabilities: {research_catalog: 'full_open_research_library_131', research_discovery:'local_bilingual_full_library', research_archive:'full_revision_history', observatory: 'bounded_read_only_evidence_preview', indicator_explorer:'definition_coverage_only', historical_observatory:'retrospective_capture_aware_preview', periodic_news: 'four_period_edition_engine_preview', evaluation: 'deferred'},
    research_inventory: '/research/index.json',
    paper_reader: '/papers/index.json',
    translation_registry: '/translations/index.json',
    research_search: '/search/index.json',
    research_archive: '/archive/index.json',
    observation_index: '/observatory/index.json',
    indicator_index: '/observatory/indicators/index.json',
    history_index: '/observatory/history/index.json',
    news_index: '/news/index.json',
    report_index: '/news/reports/index.json',
    report_archive: '/news/reports/archive/index.json',
    evidence_policy: 'P5A checks the development preview offline. Four reporting periods use pinned event revisions. The archive exposes aggregate progress only. No approved or published editions, automated collection or production approval.',
  };
}
export const ui = {
  en: {preview:'Open Research Library · 131 Papers', skip:'Skip to content', nav:'Primary navigation', language:'Language', home:'Home', research:'Library', observatory:'Observatory', news:'Dispatches', archive:'Archive', search:'Search', about:'About', domains:'Six research domains', periods:'Periodic dispatches', limits:'Evidence boundaries', notPublished:'Pending review', source:'Frontier Scaling Lab (GitHub)', sister:'Sister platform', method:'Methodology', experiments:'Experiments', allNews:'All dispatches & periods', readResearch:'Browse 131 papers', readObservatory:'Explore observatory', meta:'Live research library', roadmap:'Archive & methodology', upcoming:'Research domain', back:'Back to home', noPage:'Page not found', newsNote:'Research milestones & four periodic intelligence windows.', legal:'Source rights and Apache-2.0 licenses remain attached to their respective materials.', footer:'Independent Frontier Intelligence Research & Observatory'},
  zh: {preview:'開放前沿研究文庫 · 131 篇論文', skip:'跳至主要內容', nav:'主要導覽', language:'語言', home:'首頁', research:'研究文庫', observatory:'觀測站', news:'研究動態', archive:'典藏', search:'搜尋', about:'關於', domains:'六大智能研究領域', periods:'週期報告窗口', limits:'證據邊界', notPublished:'待審核', source:'Frontier Scaling Lab (GitHub)', sister:'姊妹平台', method:'研究方法', experiments:'實驗與證書', allNews:'所有研究動態與週期', readResearch:'瀏覽 131 篇研究論文', readObservatory:'探索前沿觀測站', meta:'前沿研究圖書館總覽', roadmap:'典藏與方法論', upcoming:'研究領域', back:'返回首頁', noPage:'找不到頁面', newsNote:'收錄核心理論發布里程碑，並提供四種週期情報窗口。', legal:'各項材料保留其原有來源、權利與 Apache-2.0 授權。', footer:'獨立前沿智能研究與觀測站'},
};
