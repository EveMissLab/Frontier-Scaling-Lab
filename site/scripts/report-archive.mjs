import {buildArchive,buildReports} from '../src/lib/report-source.mjs';
import {compareReportSnapshots} from '../src/lib/report-archive.mjs';
const args=process.argv.slice(2);
if(args.length===0){
  console.log(JSON.stringify(buildArchive(),null,2));
}else{
  if(args.length!==2||args[0]===args[1])throw Error('Supply two distinct edition IDs to compare or no IDs to list the archive');
  const reports=buildReports();
  const pair=args.map(id=>reports.find(r=>r.id===id));
  if(pair.some(r=>!r))throw Error('Unknown edition ID');
  console.log(JSON.stringify(compareReportSnapshots(...pair),null,2));
}
