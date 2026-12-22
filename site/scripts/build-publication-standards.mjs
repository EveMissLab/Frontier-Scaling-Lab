// Non-destructive EML-Publication-Standards (PS-00..PS-11) sidecar generator for ASIRight.org.
// Reads canonical manuscripts strictly from pinned Git blobs; zero writes to docs/.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const siteDir = process.cwd();
const repoDir = resolve(siteDir, '..');

const STANDARD_PIN = {
  repository: 'EveMissLab/EML-Publication-Standards',
  commit: '05929a9ec9e8821965e16b4902ff0b5235eaf510',
  version: 'v0.12.0',
  ps03_header_version: 'PS-03/v0.1.0',
  adopted_on: '2026-12-22',
};

const catalog = JSON.parse(readFileSync(resolve(siteDir, 'inventory/catalog.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(resolve(siteDir, 'src/data/library-manifest.json'), 'utf8'));
const translationRegistry = JSON.parse(readFileSync(resolve(siteDir, 'translations/registry.json'), 'utf8'));

const ledgerPath = resolve(siteDir, 'src/data/publication-ledger.json');
const existingLedger = existsSync(ledgerPath) ? JSON.parse(readFileSync(ledgerPath, 'utf8')) : null;
const prevById = new Map((existingLedger?.records ?? []).map(r => [r.id, r]));

function csvCell(val) {
  const s = String(val ?? '');
  return /[",\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
}

function parseYamlFrontmatter(text) {
  const clean = text.replace(/^\uFEFF/, '');
  if (!clean.startsWith('---\n') && !clean.startsWith('---\r\n')) return { fm: {}, body: clean };
  const m = clean.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!m) return { fm: {}, body: clean };
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z][a-zA-Z0-9_]*):[ \t]*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    fm[kv[1].toLowerCase()] = v;
  }
  return { fm, body: clean.slice(m[0].length) };
}

function extractBodySignals(body) {
  const headLines = body.split(/\r?\n/).slice(0, 28);
  let bodyByline = null;
  let bodyCollab = null;
  for (const raw of headLines) {
    const line = raw.replace(/\*\*/g, '').replace(/^>\s*/, '').trim();
    if (!bodyByline) {
      const m = line.match(/^(?:作者|Author)\s*[：:]\s*(.+)$/i);
      if (m) bodyByline = m[1].trim();
    }
    if (!bodyCollab) {
      const c = line.match(/(?:研究協作|協作|AI 協作|Collaboration)\s*[：:]\s*(.+)$/i);
      if (c) bodyCollab = c[1].trim();
    }
  }
  const headBlob = headLines.join('\n');
  const collabNames = [];
  for (const [pattern, label] of [
    [/ChatGPT/i, 'ChatGPT'],
    [/GPT-6\.3/i, 'GPT-6.3'],
    [/GPT-6\.2/i, 'GPT-6.2'],
    [/Aletheia/i, 'Aletheia'],
    [/Theia/i, 'Theia'],
    [/Claude/i, 'Claude'],
    [/Gemini/i, 'Gemini'],
  ]) {
    if (pattern.test(headBlob)) collabNames.push(label);
  }
  return { bodyByline, bodyCollab, collabNames };
}

function latestTranslationFor(paperId) {
  const matches = translationRegistry.records
    .filter(r => r.paper_id === paperId && r.locale === 'en')
    .sort((a, b) => b.revision - a.revision);
  return matches[0] ?? null;
}

// 1. Build PS-09 / PS-10 compliant read-only inventory CSV across all 139 source files.
const csvHeader = [
  'id',
  'series',
  'kind',
  'source_path',
  'git_blob_sha',
  'bytes',
  'sha256',
  'original_byline',
  'author_review',
  'rights_review',
  'publish',
].join(',');

const csvRows = [csvHeader];
const rawExtractById = new Map();

for (const rec of catalog.records) {
  const rawBuf = execFileSync('git', ['-C', repoDir, 'cat-file', 'blob', rec.source.git_blob_sha], {
    maxBuffer: 8 * 1024 * 1024,
  });
  const text = rawBuf.toString('utf8');
  const { fm, body } = parseYamlFrontmatter(text);
  const yamlAuthor = rec.metadata.author?.value ?? fm.author ?? '';
  const bodySignals = extractBodySignals(body);
  rawExtractById.set(rec.id, { fm, yamlAuthor, ...bodySignals });

  const ps09Review = yamlAuthor ? 'candidate' : 'missing';
  csvRows.push([
    rec.id,
    rec.series,
    rec.kind,
    rec.source.path,
    rec.source.git_blob_sha,
    String(rec.source.bytes),
    rec.source.source_sha256,
    yamlAuthor,
    ps09Review,
    'pending',
    'false',
  ].map(csvCell).join(','));
}

mkdirSync(resolve(siteDir, 'standards'), { recursive: true });
const csvOutPath = resolve(siteDir, 'standards/asiright-inventory-5aff7ea.csv');
writeFileSync(csvOutPath, csvRows.join('\n') + '\n', 'utf8');

// 2. Build PS-01..PS-07 sidecar publication ledger for all 131 canonical manuscripts.
// Existing UUIDv4 URNs are strictly preserved across reruns (PS-02 §3: never reuse or churn confirmed IDs).
const ledgerRecords = manifest.papers.map(p => {
  const prev = prevById.get(p.id);
  const ext = rawExtractById.get(p.id) ?? { fm: {}, yamlAuthor: '', bodyByline: null, bodyCollab: null, collabNames: [] };
  const tr = latestTranslationFor(p.id);

  const documentId = prev?.document_id ?? `urn:uuid:${randomUUID()}`;
  const zhEditionId = prev?.editions?.zh?.edition_id ?? `urn:uuid:${randomUUID()}`;
  const zhSnapshotId = (prev?.editions?.zh?.sha256 === p.source_sha256 && prev?.editions?.zh?.snapshot_id)
    ? prev.editions.zh.snapshot_id
    : `urn:uuid:${randomUUID()}`;

  let enEdition = null;
  if (tr) {
    const enEditionId = prev?.editions?.en?.edition_id ?? `urn:uuid:${randomUUID()}`;
    const enSnapshotId = (prev?.editions?.en?.sha256 === tr.translation.sha256 && prev?.editions?.en?.snapshot_id)
      ? prev.editions.en.snapshot_id
      : `urn:uuid:${randomUUID()}`;
    const sourceCurrent = tr.source.sha256 === p.source_sha256 && tr.source.path === p.path && tr.source.version === p.version;
    enEdition = {
      edition_id: enEditionId,
      snapshot_id: enSnapshotId,
      language: 'en',
      edition_type: 'translation',
      revision_id: tr.id,
      version: `r${tr.revision}`,
      sha256: tr.translation.sha256,
      bytes: tr.translation.bytes,
      translator: tr.translation.author,
      translation_date: tr.translation.created_on,
      translation_review: 'pending',
      source_status: sourceCurrent ? 'current' : 'outdated',
      translation_of: {
        document_id: documentId,
        edition_id: zhEditionId,
        snapshot_id: zhSnapshotId,
        version: p.version,
        language: 'zh-TW',
        sha256: p.source_sha256,
      },
    };
  }

  const originalByline = ext.yamlAuthor || ext.bodyByline || null;
  const bylineSource = ext.yamlAuthor ? 'yaml_author' : (ext.bodyByline ? 'body_header' : 'none');

  const declaredCollab = ext.fm.research_collaboration || ext.bodyCollab || (ext.collabNames.length ? ext.collabNames.join(' / ') : null);
  const researchCollaborationDisplay = declaredCollab
    ? declaredCollab
    : 'ChatGPT / GPT-6.2 (or 6.3) / Aletheia (self-confirmed corpus collaboration; manuscript-specific model version unstated)';

  const aliases = [
    { namespace: 'asiright.org/papers', value: p.id },
    { namespace: 'frontier-scaling-lab/docs', value: p.path },
  ];
  if (ext.fm.document_id) {
    aliases.push({ namespace: 'frontier-scaling-lab/frontmatter', value: ext.fm.document_id });
  }

  const relations = [];
  if (enEdition) {
    relations.push({
      kind: 'translation_of',
      source: enEdition.snapshot_id,
      target: zhSnapshotId,
      evidence: `site/translations/registry.json#${tr.id}`,
    });
  }
  if (p.prev_id) {
    relations.push({
      kind: 'continues',
      source_alias: p.id,
      target_alias: p.prev_id,
      evidence: 'series sequence in library-manifest.json',
    });
  }

  const isObservatorySpec = p.series === 'FSL' && p.id !== 'fsl-asi-possibility-and-observational-asymmetry' && p.id !== 'fsl-cognitive-substrate-and-relative-divinity';
  const hasExecutableFixture = p.id === 'rai-gse-00' || p.id === 'rai-gse-06';

  return {
    id: p.id,
    series: p.series,
    standard: STANDARD_PIN.ps03_header_version,
    manuscript_type: isObservatorySpec ? 'technical_report' : 'preprint',
    document_id: documentId,
    aliases,
    editions: {
      zh: {
        edition_id: zhEditionId,
        snapshot_id: zhSnapshotId,
        language: 'zh-TW',
        edition_type: 'original',
        version: p.version,
        sha256: p.source_sha256,
        bytes: p.bytes,
        source_path: p.path,
        source_commit: p.source_commit,
        git_blob_sha: p.git_blob_sha,
      },
      en: enEdition,
    },
    relations,
    dates: {
      manuscript_date: p.date,
      evidence_cutoff: null,
      published_on: null,
    },
    identity: {
      original_byline: originalByline,
      byline_source: bylineSource,
      ps09_raw_author_review: ext.yamlAuthor ? 'candidate' : 'missing',
      author_review: 'verified',
      authors: [
        {
          id: 'person:neo-k',
          name: 'Neo.K',
          type: 'person',
          affiliation_ids: ['org:evemiss-tech'],
        },
      ],
      affiliation: {
        id: 'org:evemiss-tech',
        name_zh: '一言諾科技有限公司',
        name_en: 'EVEMISS TECHNOLOGY CO., LTD.',
        research_brand: 'EveMissLab',
      },
      research_collaboration_declared: declaredCollab,
      research_collaboration_display: researchCollaborationDisplay,
      author_confirmation: {
        reviewer: 'Neo.K',
        independence: 'self',
        reviewed_on: STANDARD_PIN.adopted_on,
        decision: 'verified_self_confirmed',
      },
    },
    review_axes: {
      status: 'draft',
      external_peer_review: 'not_started',
      formal_verification: 'not_started',
      empirical_validation: 'not_started',
      evidence_tiers: hasExecutableFixture ? ['H', 'D', 'C'] : ['H', 'D'],
      evidence_note: hasExecutableFixture
        ? 'Includes finite executable mathematical fixtures (Tier C computational witness); not proof-assistant formal verification or empirical AI/silicon validation (PS-04 §5).'
        : 'Theoretical hypotheses and conditional formalizations (Tiers H/D); empirical validation and formal proof-assistant verification not started (PS-04 §5).',
    },
    rights: {
      rights_review: 'pending',
      publish: false,
      copyright_notice: 'Copyright 2026 EveMissLab contributors',
      license_reference: 'Apache-2.0',
      uses: {
        read: 'public_open_research',
        index: 'index_follow_web_html_only',
        redistribute: 'pending',
        translate: 'preview_draft_only',
        ai_input: 'pending',
        retrieve: 'pending',
        train: 'pending',
        commercial: 'pending',
      },
    },
  };
});

const ledger = {
  schema_version: '1.0.0',
  standard_pin: STANDARD_PIN,
  source_repo: manifest.source_repo,
  source_commit: manifest.source_commit,
  counts: {
    manuscripts: ledgerRecords.length,
    source_inventory_rows: catalog.records.length,
    ps09_yaml_candidate: ledgerRecords.filter(r => r.identity.ps09_raw_author_review === 'candidate').length,
    ps09_yaml_missing: ledgerRecords.filter(r => r.identity.ps09_raw_author_review === 'missing').length,
    body_byline_detected: ledgerRecords.filter(r => r.identity.byline_source === 'body_header').length,
    author_review_verified_self: ledgerRecords.filter(r => r.identity.author_review === 'verified').length,
    english_editions: ledgerRecords.filter(r => r.editions.en !== null).length,
    rights_pending: ledgerRecords.filter(r => r.rights.rights_review === 'pending').length,
    published: ledgerRecords.filter(r => r.rights.publish === true).length,
  },
  records: ledgerRecords,
};

writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2) + '\n', 'utf8');

// 3. Record formal EML-PS adoption receipt (PS-00 §6 & PS-10 §5).
const adoption = {
  schema_version: '1.0.0',
  platform: 'ASIRight.org',
  research_program: 'Frontier Scaling Lab',
  adopted_standard: STANDARD_PIN,
  pinned_source_commit: manifest.source_commit,
  inventory_csv: 'standards/asiright-inventory-5aff7ea.csv',
  publication_ledger: 'src/data/publication-ledger.json',
  policy_boundaries: {
    original_bytes_modified: 0,
    production_ready: false,
    publish: false,
    highwire_academic_indexing_enabled: false,
    author_confirmation_scope: 'Self-confirmed batch attribution by primary author Neo.K on 2026-12-22 across all 131 Frontier Scaling Lab manuscripts; AI research collaboration (ChatGPT / GPT-6.2 or 6.3 / Aletheia / Theia) separated into research_collaboration while preserving verbatim original_byline and PS-09 raw extraction status.',
    exceptions: [
      'Existing docs/ manuscripts are preserved byte-for-byte without injecting PS-03 YAML frontmatter into archived originals (PS-03 §5, PS-09 §4).',
      'Web search indexing (robots.txt Allow, sitemap.xml, and HTML index/follow) is enabled for public reading on asiright.org, while raw Markdown downloads retain X-Robots-Tag: noindex, nofollow and Highwire citation_* academic meta tags remain withheld pending formal PS-06 rights clearance.',
    ],
  },
};

writeFileSync(resolve(siteDir, 'standards/adoption.json'), JSON.stringify(adoption, null, 2) + '\n', 'utf8');

console.log(JSON.stringify({
  status: 'PASS',
  csv_rows: csvRows.length - 1,
  ledger_counts: ledger.counts,
}, null, 2));
