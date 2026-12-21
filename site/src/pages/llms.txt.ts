import { catalog } from '../lib/site.mjs';
import { INSTITUTION } from '../data/institution.mjs';
import { featuredPapers, libraryManifest, papers, seriesList } from '../lib/reader-catalog.mjs';

export const prerender = true;

export function GET() {
  const live = process.env.ASIRIGHT_LIVE_DEPLOY === '1';
  const lines = [
    '# ASIRight.org — Frontier Intelligence Research & Theory Library',
    '',
    live
      ? '> Official open research publication surface of EveMissLab, grounded in Frontier Scaling Lab (Apache-2.0).'
      : '> Full Research Library build (P6 preview; not a live publication or certification until domain activation).',
    '',
    `- Primary author: ${INSTITUTION.primary_author} (${INSTITUTION.author_legal_name_zh})`,
    `- Research brand: ${INSTITUTION.research_brand} · Legal entity: ${INSTITUTION.legal_entity_en} / ${INSTITUTION.legal_entity_zh} (${INSTITUTION.location})`,
    `- Research program: ${INSTITUTION.research_program} · Publication platform: ${INSTITUTION.platform}`,
    `- Contact: ${INSTITUTION.contact.email} · Organization: ${INSTITUTION.contact.primary_url}`,
    `- Canonical repository: ${catalog.repository}`,
    `- Pinned source commit: ${libraryManifest.source_commit}`,
    `- Public ecosystem: Unbounded Axiom (https://unboundedaxiom.org/) · Sister platform: ${catalog.sister}`,
    `- Copyright & license: ${INSTITUTION.rights.notice_copyright} · ${INSTITUTION.rights.license}`,
    `- Corpus totals: ${libraryManifest.counts.papers} manuscripts, ${libraryManifest.counts.series} formal series, ${libraryManifest.counts.total_math} native MathML formulas`,
    '',
    '## Machine-Readable Endpoints',
    '- Manifest: /ai/manifest.json',
    '- Agent map: /.well-known/agent-map.json',
    '- Full paper catalog (131 manuscripts + raw .md URLs): /papers/index.json',
    '- Research inventory summary: /research/index.json',
    '- Translation registry: /translations/index.json',
    '- Local bilingual search index: /search/index.json',
    '- Historical archive: /archive/index.json',
    '- Observatory index: /observatory/index.json',
    '- Indicator explorer (92 definitions): /observatory/indicators/index.json',
    '- Historical observations (49 events): /observatory/history/index.json',
    '- News registry: /news/index.json',
    '- Report index: /news/reports/index.json',
    '- Periodic report archive: /news/reports/archive/index.json',
    '- XML Sitemap: /sitemap.xml',
    '',
    '## Eight Formal Theory Series',
    ...seriesList.map(s => `- **${s.series}** (${s.count} papers, ${s.total_math} formulas): ${s.description.en} — [/research/#${s.id}](/research/#${s.id})`),
    '',
    '## Flagship Entry Manuscripts',
    ...featuredPapers.map(p => `- [${p.navigation_title_en}](/papers/${p.id}/) | [繁中原稿](/zh/papers/${p.id}/) | [Raw Markdown](${p.download_url})`),
    '',
    '## Complete Manuscript Index (131 Papers)',
    ...papers.map(p => `- ${p.series} | [${p.navigation_title_en}](/papers/${p.id}/) | [中文](/zh/papers/${p.id}/) | [raw](${p.download_url})`),
    '',
  ];
  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
