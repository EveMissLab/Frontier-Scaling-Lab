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
    stage: catalog.stage, status: 'preview_not_published', production_ready: false,
    intended_origin: catalog.intendedOrigin, source_repository: catalog.repository,
    sister_site: catalog.sister, languages: catalog.locales.map(htmlLang),
    routes: variants().map(({lang, route, href}) => ({id: route.slug || 'home', language: htmlLang(lang), href, status: 'preview', ...(route.kind==='paper'?{language_scope:'interface',content_language:route.content_languages[lang],translation_status:route.translation_statuses[lang]}:{})})),
    capabilities: {research_catalog: 'candidate_inventory_with_bounded_discovery', research_discovery:'local_bilingual_preview', research_archive:'bounded_revision_history', observatory: 'bounded_read_only_evidence_preview', indicator_explorer:'definition_coverage_only', historical_observatory:'retrospective_capture_aware_preview', periodic_news: 'four_period_edition_engine_preview', evaluation: 'deferred'},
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
  en: {preview:'P5A / Development preview', skip:'Skip to content', nav:'Primary navigation', language:'Language', home:'Home', research:'Research', observatory:'Observatory', news:'News', archive:'Archive', search:'Search', about:'About', domains:'Research domains', periods:'Periodic news', limits:'Evidence boundaries', notPublished:'Not yet published', source:'Canonical research repository', sister:'Sister platform', method:'Methodology', experiments:'Experiments', allNews:'All news periods', readResearch:'Explore research', readObservatory:'Explore observatory', meta:'Machine-readable preview', roadmap:'Publication roadmap', upcoming:'Upcoming research modules', back:'Back to home', noPage:'Page not found', newsNote:'Four windows. One editorial event registry.', legal:'Source rights and licenses remain attached to their respective materials.', footer:'Independent intelligence research • Development preview'},
  zh: {preview:'P5A／開發預覽', skip:'跳至主要內容', nav:'主要導覽', language:'語言', home:'首頁', research:'研究', observatory:'觀測站', news:'新聞', archive:'典藏', search:'搜尋', about:'關於', domains:'智能研究領域', periods:'週期新聞', limits:'證據邊界', notPublished:'尚未發布', source:'正式研究倉庫', sister:'姊妹平台', method:'研究方法', experiments:'實驗與證書', allNews:'所有新聞週期', readResearch:'探索智能研究', readObservatory:'探索前沿觀測', meta:'機器可讀預覽', roadmap:'發布路線', upcoming:'規劃中的研究模組', back:'返回首頁', noPage:'找不到頁面', newsNote:'四種週期，共用同一新聞事件登錄庫。', legal:'各項材料保留其原有來源、權利與授權。', footer:'獨立智能研究・開發預覽'},
};
