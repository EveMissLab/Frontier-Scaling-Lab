// Pure, deterministic browser/Node search over the ASIRight research library record set.
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const kinds = new Set(['manuscript', 'series', 'revision']);
const locales = new Set(['en', 'zh-Hant', 'und']);
const statuses = new Set(['original', 'draft', 'review_requested', 'reviewed', 'historical', 'candidate', 'stale', 'withdrawn', 'changes_requested', 'unavailable']);

export function normalizeSearch(value) {
  return String(value ?? '').normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\p{Z}\s]+/gu, ' ').trim();
}

export function queryTerms(value) {
  const raw = [...String(value ?? '')].slice(0, 160).join('');
  return [...new Set(normalizeSearch(raw).split(' ').filter(Boolean))].slice(0, 12);
}

export function safeDiscoveryHref(value) {
  return typeof value === 'string' && /^\/(?:zh\/)?(?:papers\/[a-z0-9-]+\/|research\/#[a-z0-9-]+|archive\/#[a-z0-9-]+)$/.test(value);
}

export function validateDiscoveryIndex(index) {
  if (
    index?.schema_version !== '1.1.0' && index?.schema_version !== '1.0.0' ||
    (index?.stage !== 'P6' && index?.stage !== 'P2D') ||
    index?.production_ready !== false ||
    !Array.isArray(index.records) ||
    index.records.length > 500
  ) {
    throw Error('Invalid discovery index');
  }
  const ids = new Set();
  for (const r of index.records) {
    if (
      typeof r.id !== 'string' ||
      !/^[a-z0-9-]+$/.test(r.id) ||
      ids.has(r.id) ||
      !kinds.has(r.kind) ||
      !locales.has(r.language) ||
      !statuses.has(r.status) ||
      !safeDiscoveryHref(r.href?.en) ||
      !safeDiscoveryHref(r.href?.zh)
    ) {
      throw Error('Invalid discovery record');
    }
    for (const l of ['en', 'zh']) {
      if (typeof r.title?.[l] !== 'string' || !r.title[l] || typeof r.summary?.[l] !== 'string') {
        throw Error('Missing localized discovery metadata');
      }
    }
    if (typeof r.series !== 'string' || typeof r.search_text !== 'string' || r.search_text.length > 100000 || r.production_approved !== false) {
      throw Error('Invalid discovery scope');
    }
    if (r.kind !== 'manuscript' && r.search_text.length > 1000) {
      throw Error('Metadata-only record includes excessive text');
    }
    ids.add(r.id);
  }
  return index;
}

export function searchRecords(records, { query = '', series = '', kind = '', language = '', status = '', limit = 500 } = {}) {
  const terms = queryTerms(query), phrase = terms.join(' ');
  const n = Number.isSafeInteger(limit) ? Math.max(0, Math.min(500, limit)) : 500;
  const matched = [];
  for (const r of records) {
    if ((series && series !== r.series) || (kind && kind !== r.kind) || (language && language !== r.language) || (status && status !== r.status)) continue;
    const title = normalizeSearch(r.title.en + ' ' + r.title.zh), identity = normalizeSearch(r.id + ' ' + r.series);
    const body = normalizeSearch(r.search_text), summary = normalizeSearch(r.summary.en + ' ' + r.summary.zh);
    if (!terms.every(t => title.includes(t) || identity.includes(t) || body.includes(t) || summary.includes(t))) continue;
    let score = 0;
    if (phrase) {
      if (title.includes(phrase)) score += 30;
      if (identity.includes(phrase)) score += 25;
      for (const t of terms) score += (title.includes(t) ? 8 : 0) + (identity.includes(t) ? 6 : 0) + (summary.includes(t) ? 3 : 0) + (body.includes(t) ? 1 : 0);
    }
    matched.push({ record: r, score });
  }
  const order = { manuscript: 0, series: 1, revision: 2 };
  matched.sort((a, b) => b.score - a.score || order[a.record.kind] - order[b.record.kind] || compare(a.record.id, b.record.id));
  return { total: matched.length, terms, records: matched.slice(0, n).map(x => x.record) };
}
