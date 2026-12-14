import { translationFor } from './translation-catalog.mjs';
// Explicit engineering-preview selection; no production, scientific or translation approval.
export const papers = [
  {
    "id": "rai-gse-00",
    "path": "docs/dcq_oriit/RAI_GSE_00_Foundation_v0.1_2026-12-13.md",
    "git_blob_sha": "a6f139bb1024ebe13ca1fc5f20d8f280adf52393",
    "source_sha256": "cbd4d56c1979875e226335094d372e71579bb8544c9002bf005d214c9cb76dcb",
    "bytes": 4027,
    "original_title": "RAI-GSE-00｜全域光譜智能演化研究：研究公設與實驗基線",
    "navigation_title_en": "RAI-GSE-00 — Global-spectrum intelligence evolution: research foundations and experimental baseline",
    "version": "v0.1.0",
    "date": "2026-12-13",
    "source_status": "理論候選與可執行有限實驗；未證明 ASI 可達、未執行模型訓練、未證明 RSI。",
    "status_en": "Source describes a theoretical candidate and finite executable experiments; no ASI or RSI demonstration.",
    "source_repo": "EveMissLab/Frontier-Scaling-Lab",
    "source_commit": "3e7a2009883a9ba3f8c202a30eaf50537c71551b",
    "series": "RAI-GSE",
    "content_language": "zh-Hant",
    "translation_status": "not_translated",
    "review_scope": "reader_engineering_preview_only",
    "production_approved": false,
    "source_url": "https://github.com/EveMissLab/Frontier-Scaling-Lab/blob/3e7a2009883a9ba3f8c202a30eaf50537c71551b/docs/dcq_oriit/RAI_GSE_00_Foundation_v0.1_2026-12-13.md",
    "download_url": "/papers/rai-gse-00/source.md"
  },
  {
    "id": "rai-gse-06",
    "path": "docs/dcq_oriit/RAI_GSE_06_Compatible_World_Bounds_v0.7_2026-12-13.md",
    "git_blob_sha": "05eac410542ff260999f9870fd61aec6dcde4ee1",
    "source_sha256": "9568108ed49554fd5312bffc91e467e5419a9c65625a8cfdd3dedc650c0cfd3f",
    "bytes": 5422,
    "original_title": "RAI-GSE-06｜相容世界空間、目標上下界與穩健可識別性",
    "navigation_title_en": "RAI-GSE-06 — Compatible-world space, objective bounds and robust identifiability",
    "version": "v0.7.0",
    "date": "2026-12-13",
    "source_status": "finite_mathematical_fixture_only；有限線性機率模型，不是 AI 訓練、RSI 或 ASI 實證。",
    "status_en": "Source describes a finite mathematical fixture, not AI training, RSI or ASI empirical evidence.",
    "source_repo": "EveMissLab/Frontier-Scaling-Lab",
    "source_commit": "3e7a2009883a9ba3f8c202a30eaf50537c71551b",
    "series": "RAI-GSE",
    "content_language": "zh-Hant",
    "translation_status": "not_translated",
    "review_scope": "reader_engineering_preview_only",
    "production_approved": false,
    "source_url": "https://github.com/EveMissLab/Frontier-Scaling-Lab/blob/3e7a2009883a9ba3f8c202a30eaf50537c71551b/docs/dcq_oriit/RAI_GSE_06_Compatible_World_Bounds_v0.7_2026-12-13.md",
    "download_url": "/papers/rai-gse-06/source.md"
  }
];
export function paperFor(id) {
  const p=papers.find(p=>p.id===id);
  if(!p)throw Error('Paper not in reader preview allowlist: '+id);
  return p;
}
export function paperRoutes(){
  return papers.map(p=>{
    const t=translationFor(p),available=t?.preview_eligible===true;
    return {slug:'papers/'+p.id,kind:'paper',paperId:p.id,content_languages:{en:available?'en':'zh-Hant',zh:'zh-Hant'},
      translation_statuses:{en:t?.state??'not_translated',zh:'original'},
      title:{en:available?t.record.title:p.navigation_title_en,zh:p.original_title},
      description:{en:available?'English translation engineering preview; independent review status: '+t.state+'.':'Original Traditional Chinese manuscript; English interface fallback.',zh:'繁體中文正式原稿；英文譯文另列審查狀態，尚未核准正式發布。'},
      kicker:{en:'PAPER / TRANSLATION PREVIEW',zh:'論文 / 正式原稿'},body:{en:p.status_en,zh:p.source_status}};
  });
}
export function readerIndex(){
  return {schema_version:'1.1.0',stage:'P2C',status:'reader_engineering_preview_only',production_ready:false,scientific_review:false,
    translation_review:papers.every(p=>translationFor(p)?.state==='reviewed'),source_count:papers.length,translation_registry:'/translations/index.json',records:papers.map(p=>{
      const t=translationFor(p),available=t?.preview_eligible===true;
      return {
        id:p.id,series:p.series,original_title:p.original_title,navigation_title_en:p.navigation_title_en,english_title_status:'editorial_navigation_only',
        version:p.version,date:p.date,content_language:p.content_language,translation_status:t?.state??'not_translated',
        review_scope:p.review_scope,production_approved:p.production_approved,source_status:p.source_status,
        source:{repo:p.source_repo,commit:p.source_commit,path:p.path,git_blob_sha:p.git_blob_sha,sha256:p.source_sha256,bytes:p.bytes,url:p.source_url,download:p.download_url},
        interfaces:{en:'/papers/'+p.id+'/',zh:'/zh/papers/'+p.id+'/'},
        interface_content_languages:{en:available?'en':'zh-Hant',zh:'zh-Hant'},
        translation:available?{id:t.record.id,revision:t.record.revision,title:t.record.title,sha256:t.record.translation.sha256,source_sha256:t.record.source.sha256,state:t.state,download:t.record.download_url}:null
      };
    })};
}
