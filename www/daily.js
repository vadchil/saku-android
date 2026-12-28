'use strict';
// Pure helpers are shared by the WebView and the ledger tests.
const Daily=(()=>{
 function quickPot(pots,entries){
  const spending=pots.filter(p=>!p.goal);
  const options=spending.length?spending:pots;
  const usable=options.filter(p=>p.left>0);
  for(let i=entries.length-1;i>=0;i--){
   const e=entries[i];
   if(!e.correction&&e.type==='out'&&usable.some(p=>p.id===e.id))return e.id
  }
  return (usable[0]||options[0]).id
 }
 function matches(e,book,query,privateMode){
  const {kind,pot,from,to,text}=query;
  if(e.correction&&(kind==='in'||kind==='out'))return false;
  if(kind!=='all'&&kind!==e.type&&!(kind==='in'&&['start','opening'].includes(e.type)))return false;
  if(query.wallet&&(e.type==='move'||(e.wallet??1)!==query.wallet&&e.dest!==query.wallet))return false;
  if(pot&&pot!==e.id&&pot!==e.to)return false;
  if((from&&e.date<from)||(to&&e.date>to))return false;
  const q=text.trim().toLowerCase();
  if(!q)return true;
  const when=q.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if(when)return e.date===when[3]+'-'+when[2].padStart(2,'0')+'-'+when[1].padStart(2,'0');
  if(e.date&&e.date.startsWith(q)&&/^\d{4}-\d\d/.test(q))return true;
  const digits=q.replace(/^rp\s*/,'').replace(/[.,\s]/g,'');
  if(!privateMode&&/^\d+$/.test(digits)&&Number(digits)===e.n)return true;
  const label=e.correction?'koreksi dompet':{opening:'saldo awal',transfer:'transfer antardompet',start:'saldo awal',out:'pengeluaran',in:'uang masuk',move:'pindah saldo'}[e.type];
  const name=id=>privateMode?'pos '+((book.all||[]).findIndex(p=>p.id===id)+1):book.get(id).name;
  const fields=[label,e.type==='transfer'?'':name(e.id),e.type==='move'?name(e.to):'',privateMode?'':e.note];
  if(!privateMode&&book.wallet&&e.type!=='move'){
   fields.push(book.wallet(e.wallet).name);
   if(e.type==='transfer')fields.push(book.wallet(e.dest).name)
  }
  return fields.some(value=>value&&value.toLowerCase().includes(q))
 }
 function canUndo(last,current,owner,now){
  return !!last&&last.after===current&&last.owner===owner&&now<last.until
 }
 return {quickPot,matches,canUndo}
})();
if(typeof module!=='undefined')module.exports=Daily;
