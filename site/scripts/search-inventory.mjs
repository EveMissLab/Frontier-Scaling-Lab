// Maintainer-only terminal search: never part of the static site projection.
import { readFileSync } from 'node:fs';
import { normalizeSearch, queryTerms } from '../src/lib/discovery-search.mjs';
const [query='',series='']=process.argv.slice(2);
const terms=queryTerms(query);
const inventory=JSON.parse(readFileSync(new URL('../inventory/catalog.json',import.meta.url),'utf8'));
const matches=inventory.records.filter(r=>!series||r.series===series).filter(r=>{
  const hay=normalizeSearch([r.id,r.series,r.domain_candidate,r.source.path,r.metadata.original_title?.value,r.metadata.source_provided_english_title?.value].join(' '));
  return terms.every(t=>hay.includes(t));
}).map(r=>({id:r.id,series:r.series,kind:r.kind,title:r.metadata.original_title?.value??null,source_title_en:r.metadata.source_provided_english_title?.value??null,publication_status:r.publication_status,approved_for_site:r.approved_for_site}));
console.log(JSON.stringify({scope:'maintainer_only_candidate_metadata',total:matches.length,records:matches},null,2));
