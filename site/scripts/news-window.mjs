import {readNewsRegistry} from '../src/lib/news-source.mjs';
import {selectNewsWindow} from '../src/lib/news-registry.mjs';
const [kind,id,as_of,...extra]=process.argv.slice(2);
if(!kind||!id||!as_of||extra.length)throw Error('Usage: npm run news:window -- weekly 2026-W50 2026-12-16T00:00:00Z');
console.log(JSON.stringify({status:'selection_only_not_an_edition',...selectNewsWindow(readNewsRegistry(),{kind,id,as_of})},null,2));
