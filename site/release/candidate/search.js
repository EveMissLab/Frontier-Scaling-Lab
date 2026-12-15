const field=document.getElementById('query');
const rows=[...document.querySelectorAll('#results li')];
const fold=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
function filter(){
  const words=fold(field.value).split(' ');
  let matches=0;
  for(const row of rows){
    const text=fold(row.textContent);
    row.hidden=!words.every(word=>text.includes(word));
    if(!row.hidden)matches++;
  }
  document.getElementById('matches').textContent=matches;
  document.getElementById('empty').hidden=matches>0;
}
field.addEventListener('input',filter);
document.getElementById('filter').hidden=false;
filter();
