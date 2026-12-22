import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync,writeFileSync } from 'node:fs';
import { buildIndicatorExplorer } from '../src/lib/indicator-source.mjs';
import { filterIndicators } from '../src/lib/indicator-model.mjs';
const model=buildIndicatorExplorer();
assert.deepEqual(model,buildIndicatorExplorer());
assert.equal(filterIndicators(model.records,{status:'not_measured'}).records.length,48);
assert.equal(filterIndicators(model.records,{catalog:'DCQ-ORIIT',role:'measurement'}).records.length,36);
assert.equal(filterIndicators(model.records,{catalog:'RRAO'}).records.length,12);
assert.equal(filterIndicators(model.records,{query:'nonexistent-unique-query-xyz'}).coverage.available_fraction,null);
const receipt={status:'PASS',scope:'definition_coverage_and_contextual_assertions_only',indicator_count:model.records.length,coverage:model.coverage,
  catalog_groups:model.groups.catalogs.length,dimension_groups:model.groups.dimensions.length,role_groups:model.groups.roles.length,
  vendor_cards:model.vendor_cards.length,historical_price_cards:model.price_cards.length,
  projection_sha256:createHash('sha256').update(JSON.stringify(model)).digest('hex')};
mkdirSync('observation-receipts',{recursive:true});
writeFileSync('observation-receipts/indicator-index.json',JSON.stringify(model,null,2)+'\n');
writeFileSync('observation-receipts/indicator-receipt.json',JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt));
