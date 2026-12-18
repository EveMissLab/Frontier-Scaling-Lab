// Build-only source retrieval from fixed Git blobs, never web input paths.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { paperFor, papers } from './reader-catalog.mjs';
import { verifyBytes } from './research-inventory.mjs';

const repo = 'EveMissLab/Frontier-Scaling-Lab';
const commit = '3e7a2009883a9ba3f8c202a30eaf50537c71551b';
const requireValue = (ok, message) => { if (!ok) throw Error(message); };

const validatedDirs = new Set();
const paperCache = new Map();
const treeCache = new Map();

function loadPinnedTree(siteDir) {
  if (treeCache.has(siteDir)) return treeCache.get(siteDir);
  const raw = execFileSync('git', ['-C', siteDir, 'ls-tree', '--full-tree', '-r', '-z', commit, '--', 'docs'], {
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  });
  const map = new Map();
  for (const entry of raw.split('\0')) {
    if (!entry) continue;
    const tab = entry.indexOf('\t');
    if (tab === -1) continue;
    const meta = entry.slice(0, tab);
    const filePath = entry.slice(tab + 1);
    map.set(filePath, meta);
  }
  treeCache.set(siteDir, map);
  return map;
}

export function validateReaderSelection(inventory, selection = papers) {
  requireValue(inventory.source_repo === repo && inventory.source_commit === commit, 'inventory source mismatch');
  requireValue(Array.isArray(selection) && selection.length > 0 && selection.length <= 200, 'invalid library selection size');
  const invById = new Map(inventory.records.map(r => [r.id, r]));
  const ids = new Set(), paths = new Set();
  for (const p of selection) {
    requireValue(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id) && !ids.has(p.id) && !paths.has(p.path), 'duplicate or invalid preview identity');
    requireValue(p.source_repo === repo && p.source_commit === commit && /^[0-9a-f]{40}$/.test(p.git_blob_sha) && /^[0-9a-f]{64}$/.test(p.source_sha256), 'invalid source pin');
    requireValue((p.review_scope === 'open_research_library' || p.review_scope === 'reader_engineering_preview_only') && p.production_approved === false && p.translation_status === 'not_translated' && p.content_language === 'zh-Hant', 'preview boundary violated');
    const record = invById.get(p.id);
    requireValue(record?.kind === 'research_candidate' && record.approved_for_site === false && record.publication_status === 'draft', 'not a candidate record');
    const s = record.source;
    for (const [a, b] of [
      [s.repo, p.source_repo],
      [s.commit, p.source_commit],
      [s.path, p.path],
      [s.git_blob_sha, p.git_blob_sha],
      [s.source_sha256, p.source_sha256],
      [s.bytes, p.bytes],
      [s.url, p.source_url],
      [record.metadata.original_title?.value, p.original_title],
    ]) {
      requireValue(a === b, 'preview record differs from canonical inventory: ' + p.id);
    }
    requireValue(p.download_url === '/papers/' + p.id + '/source.md', 'invalid download path');
    ids.add(p.id);
    paths.add(p.path);
  }
  return true;
}

export function readPaper(id, siteDir = process.cwd()) {
  const key = siteDir + '::' + id;
  if (paperCache.has(key)) return paperCache.get(key);
  const p = paperFor(id);
  if (!validatedDirs.has(siteDir)) {
    validateReaderSelection(JSON.parse(readFileSync(resolve(siteDir, 'inventory/catalog.json'), 'utf8')));
    validatedDirs.add(siteDir);
  }
  const tree = loadPinnedTree(siteDir);
  const expectedMeta = '100644 blob ' + p.git_blob_sha;
  requireValue(tree.get(p.path) === expectedMeta, 'pinned source tree entry mismatch: ' + id);
  const bytes = execFileSync('git', ['-C', siteDir, 'cat-file', 'blob', p.git_blob_sha], {
    encoding: 'buffer',
    maxBuffer: 4 * 1024 * 1024,
  });
  const proof = verifyBytes(p, bytes);
  requireValue(proof.source_sha256 === p.source_sha256, 'source SHA-256 mismatch: ' + id);
  const result = { paper: p, bytes, text: proof.decoded };
  paperCache.set(key, result);
  return result;
}
