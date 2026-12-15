const field=document.getElementById('query');
const fold=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const rows=[...document.querySelectorAll('#results li')].map(row=>{
  const passages=JSON.parse(row.dataset.passages);
  const text=fold([row.querySelector('a').textContent,...passages].join(' '));
  return {row,passages,text};
});
function filter(){
  const words=fold(field.value).split(' ');
  let matches=0;
  for(const {row,passages,text} of rows){
    row.hidden=!words.every(word=>text.includes(word));
    if(!row.hidden){
      row.querySelector('p').textContent=passages.find(s=>words.every(w=>fold(s).includes(w)))??passages[0];
      matches++;
    }
  }
  document.getElementById('matches').textContent=matches;
  document.getElementById('empty').hidden=matches>0;
}
field.addEventListener('input',filter);
document.getElementById('filter').hidden=false;
filter();
