'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../www/smart.js');
const {initial,ledger,removePot}=require('../www/ledger.js');
const Books=require('../www/merge.js');
const now='2026-01-17';
function book(n=150000){
 const b=initial('2025-12-01');
 b.pots[0].start=n;
 b.pots[2].goal=400000;b.pots[2].start=50000;
 return b
}
const rule=(options={})=>({rid:'a'.repeat(24),id:1,type:'out',n:10000,note:'Kos',freq:'day',day:17,next:now,end:'',paused:false,...options});
const spend=(n,date=now)=>({id:1,type:'out',n,note:'Tahu',date});
const calc=(b,d=now)=>S.calculate(b,ledger(b),d);
const post=(b,d=now)=>S.post(b,ledger(b),d);
test('legacy books exclude savings and transfers, use today once',()=>{
 const b=book();
 assert.equal(calc(b).daily,10000);
 b.entries.push(spend(5000));
 assert.equal(calc(b).daily,5000);
 assert.equal(calc(b,'2026-01-18').daily,10357);
 b.entries.push({id:1,type:'move',to:3,n:15000,note:'',date:now});
 assert.equal(calc(b).free,130000);
 assert.equal(calc(b).items[0].used,5000);
 assert.equal(calc(b).items.length,2)
});
test('payday 31 clamps to February and returns to March 31',()=>{
 assert.deepEqual(S.period('2024-02-29',31),{start:'2024-02-29',end:'2024-03-30',days:31,length:31});
 assert.equal(S.period('2026-02-27',31).days,1);
 assert.equal(S.period('2026-01-01',25).start,'2025-12-25');
 const r=rule({freq:'month',day:31,next:'2026-01-31'});
 assert.equal(S.following(r),'2026-02-28');
 assert.equal(S.following(r,S.following(r)),'2026-03-31')
});
test('carry changes allowance only and respects cap start and wallet',()=>{
 const b=book();b.plan={day:1,carry:true};
 b.caps=[{id:1,limit:60000,since:'2025-12-01'}];
 b.entries.push(spend(20000,'2025-12-31'),spend(5000));
 const item=calc(b).items[0];
 assert.equal(item.extra,40000);assert.equal(item.free,95000);
 assert.equal(item.suggestion,20000);
 assert.equal(calc(b,'2026-04-01').free,125000);
 b.plan.carry=false;
 assert.equal(calc(b).free,55000);
 b.entries.push(spend(60000));
 assert.equal(calc(b).items[0].room,-5000);
 assert.equal(calc(b).daily,0);
 assert.equal(ledger(b).get(1).left,65000)
});
test('future expenses reserved once, future income unavailable',()=>{
 const b=book();b.rules=[rule({end:'2026-01-19'}),rule({next:'2026-01-20',type:'in',rid:'b'.repeat(24)})];
 assert.equal(calc(b).reserved,30000);
 assert.equal(post(b),1);
 assert.equal(calc(b).reserved,20000);
 assert.equal(calc(b).daily,8000);
 assert.equal(calc(b).free,120000);
 assert.equal(post(b,'2026-01-19'),2);
 assert.equal(post(b,'2026-01-19'),0);
 assert.equal(b.entries.length,3);
 assert.equal(calc(b,'2026-01-19').reserved,0)
});
test('due deposits fund bills, including overdue offline bills, with no overdraft',()=>{
 for(const d of [now,'2026-01-18']){
  const b=book(0);
  b.rules=[rule({end:now}),rule({rid:'b'.repeat(24),type:'in',next:d,end:d})];
  assert.equal(post(b,d),2);
  assert.deepEqual(b.entries.map(e=>e.type),['in','out']);
  assert.equal(ledger(b).get(1).left,0)
 }
 const b=book(0);b.rules=[rule()];
 assert.equal(post(b),0);assert.equal(calc(b).pending,1);
 b.entries.push({...spend(20000),type:'in'});
 assert.equal(post(b),1);
 b.entries.pop();
 assert.equal(post(b),0)
});
test('pause and resume preserve weekday or monthly anchor without backlog',()=>{
 const b=book();b.rules=[rule({paused:true,freq:'week'})];
 assert.equal(post(b,'2026-02-02'),0);assert.equal(calc(b).reserved,0);
 assert.equal(S.resume(b.rules[0],'2026-02-02'),'2026-02-07');
 assert.equal(S.resume(rule({freq:'month',day:31}),'2026-02-10'),'2026-02-28')
});
test('two devices post the same bill offline and advance at different times',()=>{
 const base=book();base.rules=[rule()];Books.prepare(base);
 const local=structuredClone(base),remote=structuredClone(base);
 post(local);post(remote,'2026-01-18');
 const merged=Books.combine(base,local,remote);
 assert.equal(merged.entries.length,2);
 assert.equal(merged.rules[0].next,'2026-01-19');
 assert.equal(post(merged,'2026-01-18'),0);
 assert.equal(ledger(merged).get(1).left,130000);
 local.entries[0].n=4000;
 assert.throws(()=>Books.combine(base,local,remote),/Transaksi/)
});
test('offline plan edits merge independent caps and reject conflicting plans',()=>{
 const base=Books.prepare(book()),a=structuredClone(base),b=structuredClone(base);
 a.plan={day:25,carry:false};
 a.caps=[{id:1,limit:100,since:now}];b.caps=[{id:2,limit:200,since:now}];
 assert.equal(Books.combine(base,a,b).caps.length,2);
 b.plan={day:24,carry:false};
 assert.throws(()=>Books.combine(base,a,b),/Periode/)
});
test('reject malformed imports and protect scheduled pots',()=>{
 for(const extra of [{plan:{day:32,carry:true}},{caps:[{id:1,limit:-1,since:now}]},
  {rules:[rule(),rule()]},{rules:[rule({next:'2026-02-29'})]},{rules:[rule({n:0})]},{rules:[rule({id:9})]}])
  assert.throws(()=>ledger({...book(),...extra}));
 const b=book(0);b.rules=[rule()];
 assert.throws(()=>removePot(b,1),/jadwal/);
 b.rules=[];b.caps=[{id:1,limit:50,since:now}];
 assert.deepEqual(removePot(b,1).caps,[])
});
