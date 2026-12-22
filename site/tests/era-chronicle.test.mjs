import test from 'node:test';
import assert from 'node:assert/strict';
import { ERA_CHRONICLE } from '../src/data/era-chronicle.mjs';
import { papers } from '../src/lib/reader-catalog.mjs';
import { readNewsRegistry } from '../src/lib/news-source.mjs';

test('Era Chronicle has 4 empirical telemetry cards, 6 complete bilingual stages, valid epistemic classes, and valid paper links', () => {
  assert.equal(ERA_CHRONICLE.telemetry.length, 4);
  for (const m of ERA_CHRONICLE.telemetry) {
    assert.ok(m.value.trim());
    assert.ok(m.label.en.trim() && m.label.zh.trim());
    assert.ok(m.detail.en.trim() && m.detail.zh.trim());
  }
  assert.equal(ERA_CHRONICLE.stages.length, 6);
  const paperIds = new Set(papers.map(p => p.id));
  const validEpistemic = new Set([
    'observed_inflection',
    'observatory_anchor',
    'verification_scrutiny',
    'convergence_wave',
    'author_hypothesis',
  ]);
  for (const stage of ERA_CHRONICLE.stages) {
    assert.ok(validEpistemic.has(stage.epistemic), 'invalid epistemic class: ' + stage.epistemic);
    for (const lang of ['en', 'zh']) {
      assert.ok(stage.window[lang].trim());
      assert.ok(stage.epistemic_label[lang].trim());
      assert.ok(stage.title[lang].trim());
      assert.ok(stage.summary[lang].trim());
      assert.ok(stage.markers[lang].length >= 2);
    }
    assert.ok(stage.theory_links.length >= 2);
    for (const link of stage.theory_links) {
      assert.ok(paperIds.has(link.id), 'unknown linked paper id: ' + link.id);
    }
  }
});

test('Era Chronicle maintains strict P4A candidate news registry isolation', () => {
  const serialized = JSON.stringify(ERA_CHRONICLE);
  const internalNews = readNewsRegistry();
  for (const s of internalNews.sources) {
    assert.equal(serialized.includes(s.id), false, 'leaked news source id: ' + s.id);
    assert.equal(serialized.includes(s.url), false, 'leaked news source url: ' + s.url);
  }
  for (const e of internalNews.events) {
    assert.equal(serialized.includes(e.id), false, 'leaked news event id: ' + e.id);
    for (const v of e.revisions) {
      assert.equal(serialized.includes(v.title.en), false);
      assert.equal(serialized.includes(v.title.zh), false);
      assert.equal(serialized.includes(v.summary.en), false);
      assert.equal(serialized.includes(v.summary.zh), false);
    }
  }
});
