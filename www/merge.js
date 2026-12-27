'use strict';
const Books=(()=>{
 const rows=typeof module!=='undefined'?require('./ledger.js').walletRows:walletRows;
 const validate=typeof module!=='undefined'?require('./ledger.js').ledger:ledger;
 const random=()=>crypto.getRandomValues(new Uint32Array(4));
 const key=()=>Array.from(random(),x=>x.toString(16).padStart(8,'0')).join('');
 const valid=k=>typeof k==='string'&&/^[a-f0-9]{32}$/.test(k);
 function potId(pots){
  for(;;){
   const [a,b]=random(),id=(a&0xfffff)*4294967296+b;
   if(id>1000&&!pots.some(p=>p.id===id))return id
  }
 }
 function check(book){
  validate(book);
  const ids=new Set();
  if(!valid(book.series))throw Error('Versi buku tidak dikenal.');
  for(const e of book.entries){
   if(!valid(e.key)||ids.has(e.key))throw Error('ID transaksi tidak valid.');
   ids.add(e.key)
  }
  return book
 }
 function prepare(book,reset=false){
  if(reset||!valid(book.series))book.series=key();
  for(const e of book.entries)if((reset&&!e.auto)||!valid(e.key))e.key=key();
  return check(book)
 }
 function same(a,b){
  if(a===b)return true;
  return !!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&
   Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k])
 }
 function mergeRows(base,local,remote,field){
  const index=rows=>new Map(rows.map(row=>[row[field],row]));
  const before=index(base),here=index(local),there=index(remote);
  const rows=[];
  // Preserve ledger order. Remote additions precede the local offline additions.
  for(const id of new Set([...there.keys(),...here.keys()])){
   const b=before.get(id),l=here.get(id),r=there.get(id);
   let next=same(l,r)?l:same(b,l)?r:same(b,r)?l:null;
   if(next===null&&field==='rid'&&l&&r&&same({...l,next:r.next},r))
    next=l.next>r.next?l:r;
   if(next===null&&field==='rid')throw Error('Jadwal yang sama berubah di dua perangkat.');
   if(next===null)throw Error(field==='key'?'Transaksi yang sama berubah di dua perangkat.':'Pos atau dompet yang sama berubah di dua perangkat.');
   if(next)rows.push(next)
  }
  return rows
 }
 function combine(base,local,remote){
  check(remote);
  if(!local)return remote;
  if(!base||base.series!==local.series||base.series!==remote.series)
   throw Error('Ada dua buku berbeda untuk akun ini.');
  check(base);check(local);
  const merged={...remote,pots:mergeRows(base.pots,local.pots,remote.pots,'id'),
    entries:mergeRows(base.entries,local.entries,remote.entries,'key')};
  if(base.wallets||local.wallets||remote.wallets)
   merged.wallets=mergeRows(rows(base),rows(local),rows(remote),'id');
  if(!same(local.plan,base.plan)){
   if(!same(remote.plan,base.plan)&&!same(local.plan,remote.plan))throw Error('Periode anggaran berubah di dua perangkat.');
   merged.plan=local.plan
  }
  for(const [field,key] of [['caps','id'],['rules','rid']]){
   if(base[field]||local[field]||remote[field])
    merged[field]=mergeRows(base[field]||[],local[field]||[],remote[field]||[],key)
  }
  return check(merged)
 }
 return {prepare,check,combine,potId}
})();
if(typeof module!=='undefined')module.exports=Books;
