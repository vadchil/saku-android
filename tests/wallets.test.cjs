'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {initial,ledger,adjust,upgrade,walletRows}=require('../www/ledger.js');
const Smart=require('../www/smart.js');
const Books=require('../www/merge.js');
const Daily=require('../www/daily.js');
const {statsFor,safeRecap}=require('../www/period.js');
const date='2026-04-03';
const bank={id:7,name:'Gaji',kind:'bank'};
const digital={id:8,name:'Belanja',kind:'ewallet'};
function sample(){
 const b=initial(date);
 b.pots[0].start=200000;b.pots[1].start=150000;
 b.wallets=[...walletRows(b),{...bank},{...digital}];
 return b
}
const transfer=(wallet,dest,n)=>({type:'transfer',wallet,dest,n,date,note:''});
const row=(wallet,n,type='out',id=1)=>({type,wallet,id,n,date,note:''});
const funds=b=>ledger(b).wallets.map(w=>w.left);
const stats=b=>statsFor(b,'2026-04',date);
test('legacy books keep cash and original data until edited',()=>{
 const b=sample();delete b.wallets;
 b.entries.push({type:'out',id:2,n:9000,date,note:''});
 const before=JSON.stringify(b);
 assert.deepEqual(funds(upgrade(b)),[341000]);
 assert.equal(JSON.stringify(b),before);
 b.wallets=[...walletRows(b),bank];assert.deepEqual(funds(b),[341000,0])
});
test('wallet transfers and pot moves are independent and neutral in reports',()=>{
 const b=sample(),recap=safeRecap(stats(b));
 const allowance=Smart.calculate(b,ledger(b),date).daily;
 b.entries.push(transfer(1,7,250000),transfer(7,8,70000));
 assert.deepEqual(funds(b),[100000,180000,70000]);
 assert.equal(ledger(b).get(1).left,200000);
 assert.equal(Smart.calculate(b,ledger(b),date).daily,allowance);
 b.entries.push({id:1,to:2,n:15000,type:'move',date,note:''});
 assert.deepEqual(funds(b),[100000,180000,70000]);
 assert.equal(ledger(b).get(1).left,185000);
 assert.deepEqual(safeRecap(stats(b)),recap);assert.equal(stats(b).income,0);
 b.entries.push(row(8,30000),row(7,40000,'in',2));
 assert.deepEqual(funds(b),[100000,220000,40000]);assert.equal(ledger(b).total,360000);
 assert.equal(stats(b).out,30000);assert.equal(stats(b).income,40000)
});
test('opening amounts fund the chosen pot without affecting earnings',()=>{
 const b=sample();b.pots[1].wallet=7;
 b.entries.push(row(8,35000,'opening',2));
 assert.deepEqual(funds(b),[200000,150000,35000]);
 assert.equal(ledger(b).get(2).left,185000);assert.equal(stats(b).income,0);
 const restored=JSON.parse(JSON.stringify(b));assert.deepEqual(funds(restored),funds(b))
});
test('reject unknown or duplicate wallets, self transfers and overspending on either axis',()=>{
 const b=sample();
 for(const e of [transfer(1,1,1),transfer(1,99,1),transfer(7,8,1),transfer(1,7,350001),transfer(1,7,0),row(1,210000),row(8,1),row(99,1,'in')])
  assert.throws(()=>ledger({...b,entries:[e]}));
 for(const w of [bank,{...bank,id:15,name:' gAJi '},{...digital,id:16,kind:'other'}])
  assert.throws(()=>ledger({...b,wallets:[...b.wallets,w]}));
 b.wallets[1].archived=true;
 assert.throws(()=>ledger({...b,entries:[transfer(1,7,1)]}));
 assert.throws(()=>ledger({...b,wallets:[bank,digital]}))
});
test('reconciliation uses only the selected wallet, spreading a shortfall across pots',()=>{
 const b=sample();b.entries.push(transfer(1,7,300000));
 assert.throws(()=>adjust(b,40000,2,date,7),/pos tambahan/);
 adjust(b,40000,2,date,7,[1]);
 assert.deepEqual(funds(b),[50000,40000,0]);assert.equal(ledger(b).get(2).left,0);
 adjust(b,50000,2,date,7);
 assert.deepEqual(funds(b),[50000,50000,0]);
 assert.equal(ledger(b).total,100000);assert.equal(stats(b).out,0)
});
test('recurring expense waits for wallet and can be funded by income in another pot',()=>{
 const b=sample(),rule={id:1,wallet:7,type:'out',n:15000,rid:'1'.repeat(24),note:'Listrik',day:3,next:date,end:'',freq:'month',paused:false};
 b.rules=[rule];assert.equal(Smart.post(b,ledger(b),date),0);
 assert.equal(Smart.calculate(b,ledger(b),date).pending,1);
 b.rules.push({...rule,type:'in',rid:'2'.repeat(24),id:2,next:'2026-04-04',day:4});
 assert.equal(Smart.post(b,ledger(b),'2026-04-04'),2);
 assert.deepEqual(funds(b),[350000,0,0]);
 assert.equal(b.entries[1].wallet,7);assert.equal(ledger(b).get(1).left,185000);
 assert.equal(Smart.post(b,ledger(b),'2026-04-04'),0)
});
test('wallet history matches both transfer sides, respecting privacy',()=>{
 const b=sample(),x=transfer(1,7,15000);b.entries.push(x);
 const q={kind:'transfer',wallet:7,text:'Gaji'};
 assert(Daily.matches(x,ledger(b),q,false));
 assert(!Daily.matches(x,ledger(b),q,true));
 for(const wallet of [1,7,8])assert.equal(Daily.matches(x,ledger(b),{...q,wallet,text:''},false),wallet!==8)
});
test('offline devices add distinct wallets to a legacy book, avoid duplicates and reject conflicting withdrawals',()=>{
 const base=sample();delete base.wallets;Books.prepare(base);
 const a=structuredClone(base),b=structuredClone(base);
 a.wallets=[...walletRows(a),bank];b.wallets=[...walletRows(b),digital];
 a.entries.push(transfer(1,7,190000));b.entries.push(transfer(1,8,30000));
 Books.prepare(a);Books.prepare(b);
 const merged=Books.combine(base,a,b);
 assert.equal(ledger(merged).wallet(1).left,130000);
 assert.equal(ledger(merged).wallet(7).left,190000);
 assert.equal(Books.combine(base,a,a).entries.length,1);
 b.entries[0].n=200000;
 assert.throws(()=>Books.combine(base,a,b),/Saldo dompet/)
});
