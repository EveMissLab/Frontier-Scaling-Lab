// EML-Publication-Standards (PS-00..PS-11) public projection & citation helpers.
// Emits only approved public fields; never serializes internal review paths or unapproved publication claims.
import publicationLedger from '../data/publication-ledger.json' with { type: 'json' };
import { INSTITUTION } from '../data/institution.mjs';

export { publicationLedger };

const byId = new Map(publicationLedger.records.map(r => [r.id, r]));

export function publicationFor(paperId) {
  const rec = byId.get(paperId);
  if (!rec) throw Error('Missing EML-PS publication ledger record for: ' + paperId);
  return rec;
}

export function buildBibtex(paper, pub, { lang, translated, canonicalUrl }) {
  const zh = lang === 'zh';
  const title = zh ? paper.original_title : (translated ? translated.record.title : paper.navigation_title_en);
  const year = (pub.dates.manuscript_date || paper.date || '2026').slice(0, 4);
  const citeKey = 'evemisslab_' + paper.id.replace(/[^a-z0-9]+/gi, '_') + '_' + year + (translated ? '_en' : '');
  const activeEdition = translated && pub.editions.en ? pub.editions.en : pub.editions.zh;
  const langTag = translated ? 'en' : 'zh-TW';
  const authorsBib = pub.identity.authors.map(a => `{${a.name}}`).join(' and ');
  const typeLabel = pub.manuscript_type === 'technical_report' ? 'Technical report' : 'Preprint';
  const noteParts = [
    `${typeLabel} (${paper.series}, ${paper.version})`,
    `document_id ${pub.document_id}`,
    `snapshot SHA-256 ${activeEdition.sha256.slice(0, 16)}`,
  ];
  if (translated) {
    noteParts.push(`English translation draft ${translated.record.id} by ${translated.record.translation.author} from zh-TW ${paper.version}; semantic review pending`);
  }
  return [
    `@misc{${citeKey},`,
    `  title        = {{${title}}},`,
    `  author       = {${authorsBib}},`,
    `  year         = {${year}},`,
    `  language     = {${langTag}},`,
    `  organization = {${INSTITUTION.research_brand} (${INSTITUTION.legal_entity_en})},`,
    `  howpublished = {${INSTITUTION.platform} / ${INSTITUTION.research_program}},`,
    `  url          = {${canonicalUrl}},`,
    `  note         = {${noteParts.join('; ')}}`,
    `}`,
  ].join('\n');
}

export function buildRis(paper, pub, { lang, translated, canonicalUrl }) {
  const zh = lang === 'zh';
  const title = zh ? paper.original_title : (translated ? translated.record.title : paper.navigation_title_en);
  const dateStr = pub.dates.manuscript_date || paper.date || '2026';
  const year = dateStr.slice(0, 4);
  const risDate = dateStr.replaceAll('-', '/');
  const activeEdition = translated && pub.editions.en ? pub.editions.en : pub.editions.zh;
  const langTag = translated ? 'en' : 'zh-TW';
  const typeLabel = pub.manuscript_type === 'technical_report' ? 'Technical report' : 'Preprint';
  const note = translated
    ? `${typeLabel} English translation draft (${translated.record.id}; translator: ${translated.record.translation.author}; from zh-TW ${paper.version}; document_id: ${pub.document_id}; sha256: ${activeEdition.sha256.slice(0, 16)}; semantic review pending)`
    : `${typeLabel} (${paper.series}, ${paper.version}; document_id: ${pub.document_id}; sha256: ${activeEdition.sha256.slice(0, 16)})`;
  const lines = [
    'TY  - GEN',
    `TI  - ${title}`,
    ...pub.identity.authors.map(a => `AU  - ${a.name}`),
    `PY  - ${year}`,
    `DA  - ${risDate}`,
    `UR  - ${canonicalUrl}`,
    `LA  - ${langTag}`,
    `N1  - ${note}`,
    'ER  -',
  ];
  return lines.join('\n');
}

export function buildJsonLd(paper, pub, { lang, translated, canonicalUrl, canonicalZhUrl }) {
  const zh = lang === 'zh';
  const activeEdition = translated && pub.editions.en ? pub.editions.en : pub.editions.zh;
  const headline = zh ? paper.original_title : (translated ? translated.record.title : paper.navigation_title_en);
  const altHeadline = zh ? paper.navigation_title_en : paper.original_title;

  const affiliationObj = {
    '@type': 'Organization',
    name: INSTITUTION.legal_entity_en,
    alternateName: [INSTITUTION.legal_entity_zh, INSTITUTION.research_brand],
    url: 'https://github.com/EveMissLab',
  };

  const doc = {
    '@context': 'https://schema.org',
    '@type': 'ScholarlyArticle',
    headline,
    alternativeHeadline: altHeadline,
    identifier: [pub.document_id, activeEdition.snapshot_id],
    author: pub.identity.authors.map(a => ({
      '@type': a.type === 'organization' ? 'Organization' : 'Person',
      name: a.name,
      affiliation: affiliationObj,
    })),
    isPartOf: {
      '@type': 'CreativeWorkSeries',
      name: `${INSTITUTION.research_program} — ${paper.series}`,
    },
    inLanguage: translated ? 'en' : 'zh-Hant',
    version: translated ? translated.record.id : paper.version,
    dateCreated: pub.dates.manuscript_date,
    url: canonicalUrl,
  };

  // PS-00 §2 / PS-03 §2 / PS-07 §3: never fabricate datePublished from build or manuscript date.
  if (pub.dates.published_on) {
    doc.datePublished = pub.dates.published_on;
  }

  // PS-05 / PS-07 §3: link translated editions back to pinned original without altering author array.
  if (translated) {
    doc.translator = {
      '@type': 'SoftwareApplication',
      name: translated.record.translation.author,
    };
    doc.translationOfWork = {
      '@type': 'ScholarlyArticle',
      name: paper.original_title,
      inLanguage: 'zh-Hant',
      url: canonicalZhUrl,
      version: paper.version,
      identifier: pub.editions.zh.snapshot_id,
    };
  }

  return doc;
}

export function buildHighwireMeta(paper, pub, { lang, translated, liveDeploy = false }) {
  // PS-06 & PS-07 §4 / FORMAT.md §3: emit Highwire academic indexing tags ONLY when live publishing
  // and verified authorship are both explicitly approved.
  if (!liveDeploy || pub.rights.publish !== true || pub.identity.author_review !== 'verified') {
    return [];
  }
  const zh = lang === 'zh';
  const title = zh ? paper.original_title : (translated ? translated.record.title : paper.navigation_title_en);
  const meta = [{ name: 'citation_title', content: title }];
  for (const a of pub.identity.authors) {
    meta.push({ name: 'citation_author', content: a.name });
    meta.push({ name: 'citation_author_institution', content: INSTITUTION.legal_entity_en });
  }
  if (pub.dates.published_on) {
    meta.push({ name: 'citation_publication_date', content: pub.dates.published_on.replaceAll('-', '/') });
  }
  meta.push({ name: 'citation_language', content: translated ? 'en' : 'zh-TW' });
  return meta;
}
