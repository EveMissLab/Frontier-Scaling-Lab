// Build/server only. Builds the full 117-paper bilingual discovery index and version archive.
import summary from '../data/research-inventory-summary.json' with { type: 'json' };
import { papers, seriesList } from './reader-catalog.mjs';
import { readPaper } from './reader-source.mjs';
import { translationFor, translationIndex } from './translation-catalog.mjs';
import { readTranslation } from './translation-source.mjs';
import { validateDiscoveryIndex } from './discovery-search.mjs';

const pair = (en, zh) => ({ en, zh });
const archiveHref = id => pair('/archive/#' + id, '/zh/archive/#' + id);
const titleFor = (p, t) => pair(t?.record.title ?? p.navigation_title_en, p.original_title);

function requireValue(ok, message) { if (!ok) throw Error(message); }
function record(data) { return { ...data, production_approved: false }; }

let cachedDiscovery = null;

function compactSearchText(text, headings) {
  const head = (headings || []).join(' ');
  const clean = String(text ?? '')
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const excerpt = clean.slice(0, 1800);
  return (head ? head + ' ' : '') + excerpt;
}

export function buildDiscovery() {
  if (cachedDiscovery) return cachedDiscovery;
  const records = [], timeline = [], relations = [], originals = new Map();

  const series = seriesList.map(s => {
    const description = pair(
      `${s.count} open manuscripts (${s.total_math} formulas) · ${s.description.en}`,
      `${s.count} 篇公開論文（${s.total_math} 條公式）· ${s.description.zh}`
    );
    records.push(record({
      id: s.id,
      kind: 'series',
      series: s.series,
      language: 'und',
      status: 'candidate',
      title: s.name,
      summary: description,
      href: archiveHref(s.id),
      search_text: `${s.series} ${s.name.en} ${s.name.zh} ${s.short.en} ${s.short.zh}`,
    }));
    return {
      series: s.series,
      research_candidates: s.count,
      support_documents: s.support_documents,
      id: s.id,
      title: s.name,
      description,
    };
  });

  const translations = translationIndex(papers);
  for (const p of papers) {
    const t = translationFor(p);
    const hasTranslation = Boolean(t?.preview_eligible);
    const canonicalId = p.id + '-original';
    const needsFullRaw = p.id === 'rai-gse-00' || p.id === 'rai-gse-06' || hasTranslation;
    const original = readPaper(p.id);
    if (needsFullRaw) originals.set(p.id, original);

    const searchBody = needsFullRaw
      ? original.text
      : compactSearchText(original.text, p.heading_titles);

    records.push(record({
      id: canonicalId,
      kind: 'manuscript',
      paper_id: p.id,
      series: p.series,
      language: 'zh-Hant',
      status: 'original',
      title: pair(p.navigation_title_en, p.original_title),
      summary: pair(p.status_en, p.excerpt_zh || p.source_status),
      href: pair('/papers/' + p.id + '/', '/zh/papers/' + p.id + '/'),
      search_text: searchBody,
      source_sha256: p.source_sha256,
      version: p.version,
    }));

    timeline.push({
      id: canonicalId,
      paper_id: p.id,
      kind: 'original',
      series: p.series,
      date: p.date,
      version: p.version,
      status: 'original',
      active: true,
      title: pair(p.navigation_title_en, p.original_title),
      source_sha256: p.source_sha256,
      artifact_sha256: p.source_sha256,
      href: pair('/papers/' + p.id + '/', '/zh/papers/' + p.id + '/'),
      download: p.download_url,
    });

    if (hasTranslation) {
      const draft = readTranslation(p.id, t.record.revision);
      const title = titleFor(p, t);
      records.push(record({
        id: p.id + '-english',
        kind: 'manuscript',
        paper_id: p.id,
        series: p.series,
        language: 'en',
        status: t.state,
        title,
        summary: pair('English translation ' + t.state + '; ' + p.status_en, '英文譯文 ' + t.state + '；' + p.source_status),
        href: pair('/papers/' + p.id + '/', '/papers/' + p.id + '/'),
        search_text: draft.text,
        source_sha256: p.source_sha256,
        translation_sha256: t.record.translation.sha256,
        version: t.record.id,
      }));
    }

    for (const h of translations.history.filter(h => h.paper_id === p.id)) {
      const current = t?.record.id === h.id, status = current ? t.state : 'historical', active = Boolean(current && t.preview_eligible);
      const description = pair('English translation revision ' + h.revision + '; ' + status + '. Metadata only.', '英文譯文第 ' + h.revision + ' 版；' + status + '。僅為歷史資料。');
      const title = pair(p.navigation_title_en + ' · r' + h.revision, p.original_title + ' · 英文 r' + h.revision);
      records.push(record({
        id: h.id,
        kind: 'revision',
        paper_id: p.id,
        series: p.series,
        language: 'en',
        status,
        title,
        summary: description,
        href: archiveHref(h.id),
        search_text: h.id + ' ' + h.method + ' ' + h.created_on,
        version: 'r' + h.revision,
      }));
      timeline.push({
        id: h.id,
        paper_id: p.id,
        kind: 'translation_revision',
        series: p.series,
        date: h.created_on,
        version: 'r' + h.revision,
        status,
        active,
        title,
        source_sha256: h.source_sha256,
        artifact_sha256: h.translation_sha256,
        previous_revision: h.previous_revision,
        href: active ? pair('/papers/' + p.id + '/', '/papers/' + p.id + '/') : null,
        download: active ? t.record.download_url : null,
      });
    }
  }

  const later = originals.get('rai-gse-06'), earlier = originals.get('rai-gse-00');
  if (later && earlier) {
    const header = later.text.split(/\r?\n/).slice(0, 12).find(line => line.includes('前置：P00–P05'));
    requireValue(header, 'declared prerequisite evidence changed');
    relations.push({
      id: 'rai-gse-06-prerequisite-range-rai-gse-00',
      from: 'rai-gse-06',
      to: 'rai-gse-00',
      type: 'declared_prerequisite_range_member',
      evidence_source_sha256: later.paper.source_sha256,
      evidence_excerpt: header,
      claim: 'source_declared_not_independently_verified',
      description: pair(
        'RAI-GSE-06 names P00–P05 as prerequisites; P00 is one member of that range. This is not a verified proof dependency.',
        'RAI-GSE-06 自述前置為 P00–P05；P00 是該範圍中的一篇，並非已驗證的證明依賴。'
      ),
    });
  }

  timeline.sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const index = {
    schema_version: '1.1.0',
    stage: 'P6',
    status: 'full_library_discovery',
    production_ready: false,
    scope: {
      candidate_records_individually_exposed: papers.length,
      full_text_scope: `all ${papers.length} canonical Frontier Scaling Lab manuscripts and eligible English drafts`,
      historical_translation_bodies_exposed: 0,
      external_imports: 0,
    },
    counts: {
      records: records.length,
      manuscript_views: records.filter(x => x.kind === 'manuscript').length,
      series: series.length,
      translation_revision_metadata: records.filter(x => x.kind === 'revision').length,
    },
    records,
  };
  validateDiscoveryIndex(index);

  const archive = {
    schema_version: '1.1.0',
    stage: 'P6',
    status: 'full_library_archive',
    production_ready: false,
    source_commit: summary.source_commit,
    candidate_totals: summary.counts,
    series,
    timeline,
    relations,
    counts: {
      series: series.length,
      canonical_snapshots: timeline.filter(x => x.kind === 'original').length,
      translation_revisions: timeline.filter(x => x.kind === 'translation_revision').length,
      declared_relations: relations.length,
    },
    limits: {
      historical_translation_downloads: false,
      unselected_candidate_metadata: false,
      scientific_review: false,
      external_imports: 0,
    },
  };

  cachedDiscovery = { index, archive };
  return cachedDiscovery;
}
