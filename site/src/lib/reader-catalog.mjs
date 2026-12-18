import libraryManifest from '../data/library-manifest.json' with { type: 'json' };
import { translationFor } from './translation-catalog.mjs';

export { libraryManifest };
export const papers = libraryManifest.papers;
export const seriesList = libraryManifest.series;
export const featuredPapers = papers
  .filter(p => p.featured)
  .sort((a, b) => a.featured_rank - b.featured_rank);

const byId = new Map(papers.map(p => [p.id, p]));

export function paperFor(id) {
  const p = byId.get(id);
  if (!p) throw Error('Paper not in research library allowlist: ' + id);
  return p;
}

export function paperOptional(id) {
  return id ? byId.get(id) ?? null : null;
}

export function seriesMetaFor(seriesCode) {
  return seriesList.find(s => s.series === seriesCode) ?? null;
}

export function paperRoutes() {
  return papers.map(p => {
    const t = translationFor(p), available = t?.preview_eligible === true;
    return {
      slug: 'papers/' + p.id,
      kind: 'paper',
      paperId: p.id,
      series: p.series,
      domain: p.domain,
      content_languages: { en: available ? 'en' : 'zh-Hant', zh: 'zh-Hant' },
      translation_statuses: { en: t?.state ?? 'not_translated', zh: 'original' },
      title: { en: available ? t.record.title : p.navigation_title_en, zh: p.original_title },
      description: {
        en: available
          ? 'English translation preview (' + t.state + ') bound to pinned Frontier Scaling Lab source.'
          : p.status_en,
        zh: p.excerpt_zh || p.source_status,
      },
      kicker: {
        en: p.series + ' · ' + p.version + (available ? ' · EN DRAFT' : ' · ORIGINAL ZH-HANT'),
        zh: p.series + ' · ' + p.version + ' · 正式原稿',
      },
      body: { en: p.status_en, zh: p.source_status },
    };
  });
}

export function readerIndex() {
  return {
    schema_version: '1.2.0',
    stage: 'P6',
    status: 'open_research_library',
    production_ready: false,
    scientific_review: false,
    translation_review: papers.every(p => translationFor(p)?.state === 'reviewed'),
    source_count: papers.length,
    series_count: seriesList.length,
    total_math: libraryManifest.counts.total_math,
    translation_registry: '/translations/index.json',
    records: papers.map(p => {
      const t = translationFor(p), available = t?.preview_eligible === true;
      return {
        id: p.id,
        series: p.series,
        domain: p.domain,
        featured: p.featured,
        original_title: p.original_title,
        navigation_title_en: p.navigation_title_en,
        english_title_status: 'editorial_navigation_only',
        version: p.version,
        date: p.date,
        content_language: p.content_language,
        translation_status: t?.state ?? 'not_translated',
        review_scope: p.review_scope,
        production_approved: p.production_approved,
        source_status: p.source_status,
        headings_count: p.headings_count,
        math_count: p.math_count,
        source: {
          repo: p.source_repo,
          commit: p.source_commit,
          path: p.path,
          git_blob_sha: p.git_blob_sha,
          sha256: p.source_sha256,
          bytes: p.bytes,
          url: p.source_url,
          download: p.download_url,
        },
        interfaces: { en: '/papers/' + p.id + '/', zh: '/zh/papers/' + p.id + '/' },
        interface_content_languages: { en: available ? 'en' : 'zh-Hant', zh: 'zh-Hant' },
        translation: available
          ? {
              id: t.record.id,
              revision: t.record.revision,
              title: t.record.title,
              sha256: t.record.translation.sha256,
              source_sha256: t.record.source.sha256,
              state: t.state,
              download: t.record.download_url,
            }
          : null,
      };
    }),
  };
}
