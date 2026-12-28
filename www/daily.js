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
 const labels={opening:'saldo awal',transfer:'transfer antardompet',start:'saldo awal',
  out:'pengeluaran',in:'uang masuk',move:'pindah saldo'};
 function predicate(book,query,privateMode){
  const {kind,pot,from,to,wallet}=query;
  const q=query.text.trim().toLowerCase();
  const when=q.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  const date=when&&when[3]+'-'+when[2].padStart(2,'0')+'-'+when[1].padStart(2,'0');
  const iso=/^\d{4}-\d\d/.test(q);
  const digits=q.replace(/^rp\s*/,'').replace(/[.,\s]/g,'');
  const amount=!privateMode&&/^\d+$/.test(digits)?Number(digits):null;
  const pots=new Map(),wallets=new Map();
  function potMatches(id){
   if(!pots.has(id)){
    const name=privateMode?'pos '+((book.all||[]).findIndex(p=>p.id===id)+1):book.get(id).name;
    pots.set(id,name.toLowerCase().includes(q))
   }
   return pots.get(id)
  }
  function walletMatches(id){
   if(!wallets.has(id))wallets.set(id,book.wallet(id).name.toLowerCase().includes(q));
   return wallets.get(id)
  }
  return e=>{
   if(e.correction&&(kind==='in'||kind==='out'))return false;
   if(kind!=='all'&&kind!==e.type&&!(kind==='in'&&(e.type==='start'||e.type==='opening')))return false;
   if(wallet&&(e.type==='move'||(e.wallet??1)!==wallet&&e.dest!==wallet))return false;
   if(pot&&pot!==e.id&&pot!==e.to)return false;
   if((from&&e.date<from)||(to&&e.date>to))return false;
   if(!q)return true;
   if(date)return e.date===date;
   if(iso&&e.date?.startsWith(q)||amount!==null&&amount===e.n)return true;
   if((e.correction?'koreksi dompet':labels[e.type])?.includes(q))return true;
   if(e.type!=='transfer'&&potMatches(e.id)||e.type==='move'&&potMatches(e.to))return true;
   if(privateMode)return false;
   if(e.note?.toLowerCase().includes(q))return true;
   return !!book.wallet&&e.type!=='move'&&(walletMatches(e.wallet)||e.type==='transfer'&&walletMatches(e.dest))
  }
 }
 function matches(e,book,query,privateMode){
  return predicate(book,query,privateMode)(e)
 }
 function canUndo(last,current,owner,now){
  return !!last&&last.after===current&&last.owner===owner&&now<last.until
 }
 return {quickPot,matches,predicate,canUndo}
})();
if(typeof module!=='undefined')module.exports=Daily;
