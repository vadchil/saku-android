'use strict';
const budgetEngine=typeof module!=='undefined'?require('./smart.js'):Smart;
const LIMIT=999999999999;
function initial(day){
 return {v:1,pots:[
  {id:1,name:'Kebutuhan Pokok',icon:'basket',start:0},
  {id:2,name:'Sekunder',icon:'coffee',start:0},
  {id:3,name:'Tersier',icon:'bag',start:0}
 ],entries:[],day};
}
// Existing books have a single implicit cash wallet. Only materialize it on edit.
function walletRows(s){
 return s.wallets===undefined?[{id:1,name:'Tunai',kind:'cash'}]:s.wallets
}
function ledger(s){
 const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const amount=n=>Number.isSafeInteger(n)&&n>=0&&n<=LIMIT;
 const valid=(v,msg='Data cadangan tidak valid.')=>{if(!v)throw Error(msg)};
 valid(s.v===1&&Array.isArray(s.entries)&&s.pots?.length>0&&validDate(s.day));
 const wallets=new Map(),walletNames=new Set();
 valid(Array.isArray(walletRows(s)));
 for(const w of walletRows(s)){
  valid(w&&Number.isSafeInteger(w.id)&&w.id>0&&!wallets.has(w.id)&&['cash','bank','ewallet'].includes(w.kind));
  valid(typeof w.name==='string'&&w.name.trim()&&w.name.length<=32&&(w.archived===undefined||typeof w.archived==='boolean'));
  const label=w.name.trim().toLowerCase();
  valid(!walletNames.has(label),'Nama dompet sudah dipakai.');
  walletNames.add(label);wallets.set(w.id,{...w,left:0})
 }
 valid(wallets.get(1)?.kind==='cash'&&!wallets.get(1).archived,'Dompet Tunai harus tersedia.');
 function wallet(id=1){
  valid(wallets.has(id),'Dompet tidak ditemukan.');
  return wallets.get(id)
 }
 function credit(id,n){
  const w=wallet(id);
  w.left+=n;
  valid(w.left>=0,'Saldo dompet tidak cukup. Periksa transaksi atau transfer dulu.')
 }
 let map=new Map(),names=new Set();
 for(const p of s.pots){
  valid((p.date===undefined||validDate(p.date))&&Number.isSafeInteger(p.id)&&p.id>0&&!map.has(p.id)&&typeof p.name==='string'&&p.name.trim().length&&p.name.length<=32&&['basket','coffee','pig','bus','heart','bag','home','book','other','food','bike','gift','game','smile','phone','bank','cash'].includes(p.icon)&&(p.color===undefined||typeof p.color==='string'&&/^#[0-9a-fA-F]{6}$/.test(p.color))&&(p.archived===undefined||typeof p.archived==="boolean")&&amount(p.start)&&(p.goal===undefined||amount(p.goal)));
  valid(!names.has(p.name.trim().toLowerCase()),'Nama pos sudah dipakai.');
  names.add(p.name.trim().toLowerCase());
  credit(p.wallet,p.start);
  map.set(p.id,{...p,left:p.start,spent:0});
 }
 budgetEngine.validate(s,map);
 for(const r of s.rules||[])valid(!wallet(r.wallet).archived,'Jadwal masih memakai dompet arsip.');
 for(const e of s.entries){
  valid(e.correction===undefined||(e.correction===true&&!e.auto&&['in','out'].includes(e.type)));
  valid(e.auto===undefined||(typeof e.auto==='string'&&/^[a-f0-9]{24}$/.test(e.auto)));
  valid(validDate(e.date)&&amount(e.n)&&e.n>0&&typeof e.note==='string'&&e.note.length<=100);
  if(e.type==='transfer'){
   valid(e.wallet!==undefined&&e.dest!==undefined&&e.wallet!==e.dest&&e.id===undefined&&e.auto===undefined,'Pilih dua dompet berbeda.');
   credit(e.wallet,-e.n);credit(e.dest,e.n);
   continue
  }
  valid(['in','out','move','opening'].includes(e.type)&&map.has(e.id));
  let p=map.get(e.id);
  const delta=e.type==='in'||e.type==='opening'?e.n:-e.n;
  p.left+=delta;
  if(e.type==='out'&&!e.correction)p.spent+=e.n;
  if(e.type==='move'){
   valid(map.has(e.to)&&e.to!==e.id,'Pilih pos tujuan yang berbeda.');
   map.get(e.to).left+=e.n;
  }
  valid(p.left>=0,'Saldo '+p.name+' tidak cukup. Pindahkan uang dari pos lain atau periksa nominal.');
  if(e.type!=='move')credit(e.wallet,delta);
  valid(p.left<=LIMIT&&p.spent<=LIMIT,'Nominal terlalu besar.');
 }
 const pots=Array.from(map.values()),total=pots.reduce((n,p)=>n+p.left,0);
 valid(amount(total),'Total saldo terlalu besar.');
 const active=pots.filter(p=>!p.archived);
 valid(active.length>0,'Sisakan satu pos aktif.');
 valid(pots.every(p=>!p.archived||p.left===0),'Pulihkan dulu pos arsip sebelum mengubah transaksi itu.');
 const allWallets=[...wallets.values()];
 valid(allWallets.every(w=>!w.archived||!w.left),'Pulihkan dompet di arsip sebelum mengubah saldonya.');
 valid(allWallets.reduce((sum,w)=>sum+w.left,0)===total,'Saldo dompet dan pos tidak cocok.');
 return {pots:active,all:pots,total,get:id=>map.get(+id),allWallets,wallets:allWallets.filter(w=>!w.archived),wallet};
}
function goalInfo(p){
 const goal=p.goal||0;
 return {goal,missing:Math.max(0,goal-p.left),percent:goal?Math.min(100,Math.floor(100*p.left/goal)):0};
}
function upgrade(s){ledger(s);return s}
function removePot(source,id){
 const current=ledger(source),p=current.get(id);
 if(!p||p.archived||current.pots.length<2)throw Error('Sisakan satu pos aktif.');
 if(p.left)throw Error('Pindahkan sisa uang dari pos ini dulu.');
 if(source.rules?.some(r=>r.id===id))throw Error('Hapus jadwal berulang untuk pos ini dulu.');
 const next=JSON.parse(JSON.stringify(source));
 if(next.caps)next.caps=next.caps.filter(c=>c.id!==id);
 if(next.entries.some(e=>e.id===id||e.to===id))next.pots.find(p=>p.id===id).archived=true;
 else next.pots=next.pots.filter(p=>p.id!==id);
 return next;
}
// Preview and commit share the same allocation. Only explicitly selected pots are eligible.
function correctionPlan(view,actual,ids,wid=1){
 if(!Number.isSafeInteger(actual)||actual<0||actual>LIMIT)throw Error('Saldo tidak valid.');
 const diff=actual-view.wallet(wid).left;
 let remaining=Math.abs(diff);
 const allocations=[];
 for(const id of new Set(ids)){
  if(!remaining)break;
  const p=view.get(id);
  if(!p||p.archived)throw Error('Pilih pos aktif.');
  const n=diff>0?remaining:Math.min(remaining,p.left);
  if(n)allocations.push({id,n});
  remaining-=n
 }
 return {diff,remaining,allocations}
}
function adjust(state,actual,id,date,wid=1,extra=[],allowSavings=false){
 const view=ledger(state);
 const plan=correctionPlan(view,actual,[id,...extra],wid);
 if(plan.remaining)throw Error('Pilih pos tambahan untuk menutup selisih.');
 if(plan.diff<0&&!allowSavings&&plan.allocations.some(x=>view.get(x.id).goal)){
  throw Error('Setujui penggunaan tabungan terlebih dahulu.')
 }
 for(const part of plan.allocations){
  state.entries.push({...part,...(wid===1?{}:{wallet:wid}),type:plan.diff>0?'in':'out',
   date,note:'Koreksi dompet',correction:true})
 }
}
if(typeof module!=='undefined')module.exports={ledger,initial,adjust,correctionPlan,goalInfo,upgrade,removePot,walletRows};
