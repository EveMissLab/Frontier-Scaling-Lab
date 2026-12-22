import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { papers } from '../src/lib/reader-catalog.mjs';
import { translationFor } from '../src/lib/translation-catalog.mjs';
import {
  publicationLedger,
  publicationFor,
  buildBibtex,
  buildRis,
  buildJsonLd,
  buildHighwireMeta,
} from '../src/lib/publication-standards.mjs';

const uuidUrn = /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

test('EML-PS sidecar ledger covers all 131 manuscripts with unique four-tier UUIDv4 URNs', () => {
  assert.equal(publicationLedger.records.length, papers.length);
  assert.equal(publicationLedger.standard_pin.repository, 'EveMissLab/EML-Publication-Standards');
  assert.match(publicationLedger.standard_pin.commit, /^[0-9a-f]{40}$/);

  const seenIds = new Set();
  for (const p of papers) {
    const rec = publicationFor(p.id);
    assert.equal(rec.standard, 'PS-03/v0.1.0');
    assert.match(rec.document_id, uuidUrn);
    assert.match(rec.editions.zh.edition_id, uuidUrn);
    assert.match(rec.editions.zh.snapshot_id, uuidUrn);
    assert.equal(rec.editions.zh.sha256, p.source_sha256);

    for (const u of [rec.document_id, rec.editions.zh.edition_id, rec.editions.zh.snapshot_id]) {
      assert.equal(seenIds.has(u), false, 'duplicate UUID URN: ' + u);
      seenIds.add(u);
    }

    const tr = translationFor(p);
    assert.ok(tr?.preview_eligible, 'expected English edition for ' + p.id);
    assert.ok(rec.editions.en);
    assert.match(rec.editions.en.edition_id, uuidUrn);
    assert.match(rec.editions.en.snapshot_id, uuidUrn);
    assert.equal(rec.editions.en.sha256, tr.record.translation.sha256);
    assert.equal(rec.editions.en.translation_of.snapshot_id, rec.editions.zh.snapshot_id);
    assert.equal(rec.editions.en.translation_of.document_id, rec.document_id);
    assert.equal(rec.editions.en.source_status, 'current');
    assert.equal(rec.editions.en.translation_review, 'pending');

    for (const u of [rec.editions.en.edition_id, rec.editions.en.snapshot_id]) {
      assert.equal(seenIds.has(u), false, 'duplicate EN UUID URN: ' + u);
      seenIds.add(u);
    }
  }
});

test('PS-01 self-confirmation, PS-04 three review axes, and PS-06 rights boundaries hold', () => {
  for (const rec of publicationLedger.records) {
    assert.equal(rec.identity.author_review, 'verified');
    assert.equal(rec.identity.author_confirmation.reviewer, 'Neo.K');
    assert.equal(rec.identity.author_confirmation.independence, 'self');
    assert.ok(['candidate', 'missing'].includes(rec.identity.ps09_raw_author_review));
    assert.equal(rec.review_axes.status, 'draft');
    assert.equal(rec.review_axes.external_peer_review, 'not_started');
    assert.equal(rec.review_axes.formal_verification, 'not_started');
    assert.equal(rec.review_axes.empirical_validation, 'not_started');
    assert.equal(rec.rights.rights_review, 'pending');
    assert.equal(rec.rights.publish, false);
  }
});

test('PS-07 BibTeX, RIS, JSON-LD, and gated Highwire meta conform to EML-PS rules', () => {
  const p = papers.find(x => x.id === 'fcrtgih-00');
  const pub = publicationFor(p.id);
  const tr = translationFor(p);

  const bibZh = buildBibtex(p, pub, { lang: 'zh', translated: null, canonicalUrl: 'https://asiright.org/zh/papers/fcrtgih-00/' });
  assert.match(bibZh, /author\s+=\s+\{\{Neo\.K\}\}/);
  assert.match(bibZh, /language\s+=\s+\{zh-TW\}/);
  assert.ok(bibZh.includes(pub.document_id));

  const risEn = buildRis(p, pub, { lang: 'en', translated: tr, canonicalUrl: 'https://asiright.org/papers/fcrtgih-00/' });
  assert.match(risEn, /^TY  - GEN/m);
  assert.match(risEn, /^AU  - Neo\.K/m);
  assert.match(risEn, /^LA  - en/m);
  assert.match(risEn, /^ER  -/m);

  const ldEn = buildJsonLd(p, pub, {
    lang: 'en',
    translated: tr,
    canonicalUrl: 'https://asiright.org/papers/fcrtgih-00/',
    canonicalZhUrl: 'https://asiright.org/zh/papers/fcrtgih-00/',
  });
  assert.equal(Array.isArray(ldEn.author), true);
  assert.equal(ldEn.author[0]['@type'], 'Person');
  assert.equal(ldEn.author[0].name, 'Neo.K');
  assert.equal(ldEn.datePublished, undefined);
  assert.equal(ldEn.doi, undefined);
  assert.equal(ldEn.translator['@type'], 'SoftwareApplication');
  assert.equal(ldEn.translationOfWork.identifier, pub.editions.zh.snapshot_id);
  assert.equal(ldEn.translationOfWork.url, 'https://asiright.org/zh/papers/fcrtgih-00/');

  // Highwire academic indexing meta remains withheld while publish === false
  assert.deepEqual(buildHighwireMeta(p, pub, { lang: 'en', translated: tr, liveDeploy: false }), []);
  assert.deepEqual(buildHighwireMeta(p, pub, { lang: 'en', translated: tr, liveDeploy: true }), []);
});

test('PS-09 inventory CSV has 139 rows matching catalog and adoption receipt exists', () => {
  const csv = readFileSync(new URL('../standards/asiright-inventory-5aff7ea.csv', import.meta.url), 'utf8').trim().split(/\r?\n/);
  assert.equal(csv.length, 140); // header + 139 rows
  assert.equal(csv[0], 'id,series,kind,source_path,git_blob_sha,bytes,sha256,original_byline,author_review,rights_review,publish');
  const adoption = JSON.parse(readFileSync(new URL('../standards/adoption.json', import.meta.url), 'utf8'));
  assert.equal(adoption.policy_boundaries.original_bytes_modified, 0);
  assert.equal(adoption.policy_boundaries.publish, false);
});
