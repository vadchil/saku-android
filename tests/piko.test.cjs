'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Piko=require('../www/piko.js');
const Smart=require('../www/smart.js');
const {initial,ledger}=require('../www/ledger.js');
const Books=require('../www/merge.js');
const now='2026-01-06';
function book(){
 const b=initial('2025-09-02');
 b.pots[0].start=300000;b.pots[1].start=150000;
 b.pots[2].goal=50000;
 return b
}
const entry=(date,n=1000,id=1,type='out')=>({date,id,type,n,note:'Private note'});
const snapshot=(b,d=now)=>Piko.summary(b,ledger(b),d);
test('journal counts unique manual days across New Year, and keeps best after a gap',()=>{
 const b=book();
 for(let i=-6;i<=0;i++)b.entries.push(entry(Smart.add(now,i),1000,1,i%2?'in':'out'));
 b.entries.push(entry(now));
 const before=JSON.stringify(b),s=snapshot(b);
 assert.equal(s.days.earned,now);assert.equal(s.days.current,7);assert.equal(s.days.week.length,7);
 assert.equal(snapshot(b,'2026-01-07').days.current,7);
 assert.equal(snapshot(b,'2026-01-08').days.current,0);
 assert.equal(snapshot(b,'2026-01-08').days.best,7);
 assert.equal(JSON.stringify(b),before);assert(!JSON.stringify(s).includes('Private note'))
});
test('no credit for automatic postings, transfers, opening amounts, moves or future dates',()=>{
 const auto={...entry(now),auto:'a'.repeat(24)};
 const days=Piko.journal([auto,entry(now,1,1,'move'),entry(now,1,1,'opening'),entry(now,1,1,'transfer'),entry('2026-01-07')],now);
 assert.equal(days.best,0);assert(!days.week.some(d=>d.marked))
});
test('goal earned from a transfer between pots survives later withdrawal and reverses on undo',()=>{
 const b=book(),begin=snapshot(b);
 b.entries.push({...entry(now,50000,1,'move'),to:3});
 const hit=snapshot(b);
 assert.equal(hit.goal.earned,now);assert.equal(Piko.reaction(begin,hit).mood,'cheer');
 b.entries.push(entry(now,10000,3));assert.equal(snapshot(b).goal.earned,now);
 assert.equal(Piko.reaction(hit,snapshot(b)),null);
 b.entries=[];assert.equal(snapshot(b).count,0)
});
test('Piko also celebrates another goal and each additional week',()=>{
 const b=book();b.pots[2].start=50000;
 b.pots.push({id:4,name:'Buku',icon:'book',start:0,goal:2000});
 const first=snapshot(b);
 b.entries.push({...entry(now,2000,1,'move'),to:4});
 const second=snapshot(b);assert.equal(second.count,1);
 assert.equal(Piko.reaction(first,second).mood,'cheer');
 for(let i=-13;i<0;i++)b.entries.push(entry(Smart.add(now,i)));
 const prior=snapshot(b);b.entries.push(entry(now));
 assert.match(Piko.reaction(prior,snapshot(b)).text,/14 hari/)
});
test('budget needs a closed period, tracked spending and all applicable caps respected',()=>{
 const b=book();
 b.plan={carry:false,day:25};b.caps=[1,2].map(id=>({id,limit:10000,since:'2025-11-25'}));
 assert.equal(snapshot(b).budget.earned,'');
 b.entries.push(entry('2025-12-24',10000));
 assert.equal(snapshot(b,'2025-12-24').budget.earned,'');
 assert.equal(snapshot(b,'2025-12-25').budget.earned,'2025-12-24');
 b.entries.push(entry('2025-11-25',10001,2));
 assert.equal(snapshot(b).budget.earned,'');
 b.entries.push(entry('2026-01-02',7000));assert.equal(snapshot(b).budget.earned,'')
});
test('short months and carried limits use the same boundaries as Smart Budget',()=>{
 const b=book();b.plan={day:31,carry:true};b.caps=[{id:1,limit:10000,since:'2026-01-31'}];
 b.entries.push(entry('2026-03-30',17500));
 assert.equal(snapshot(b,'2026-03-30').budget.earned,'');
 assert.equal(snapshot(b,'2026-03-31').budget.earned,'2026-03-30');
 b.plan.carry=false;assert.equal(snapshot(b,'2026-03-31').budget.earned,'')
});
test('no award from an incomplete first cycle or an uncapped pot',()=>{
 const b=book();b.day='2025-12-02';b.caps=[{id:1,limit:20000,since:'2025-12-01'}];
 b.entries.push(entry('2025-12-03'));assert.equal(snapshot(b).count,0);
 b.day='2025-12-01';b.entries[0].id=2;assert.equal(snapshot(b).count,0)
});
test('warning accounts for upcoming bills and only fires on crossing thresholds',()=>{
 const b=book();b.caps=[{id:1,limit:10000,since:'2026-01-01'}];
 b.entries.push(entry(now,7000));const prior=snapshot(b);assert.equal(prior.low,null);
 b.rules=[{rid:'a'.repeat(24),id:1,n:1000,type:'out',note:'Bill',day:15,next:'2026-01-15',end:'',paused:false,freq:'month'}];
 const low=snapshot(b);assert.equal(low.low.percent,80);assert(low.low.reserved);
 assert.equal(Piko.reaction(prior,low).mood,'alert');assert.equal(Piko.reaction(low,low),null);
 b.entries.push(entry(now,2000));assert.equal(Piko.reaction(low,snapshot(b)).mood,'alert')
});
test('two adjacent seven-day periods exclude future days and avoid treating gaps as savings',()=>{
 const b=book();
 b.entries.push(entry(Smart.add(now,-13),10000),entry(Smart.add(now,-14),25000),entry(Smart.add(now,1),5000));
 assert.equal(snapshot(b).change,null);
 b.entries.push(entry(Smart.add(now,-6),7700),entry(now,30000,2,'in'));
 const s=snapshot(b);assert.equal(s.change.delta,-23);assert.equal(s.change.id,1);
 b.day=Smart.add(now,-11);assert.equal(snapshot(b).change,null)
});
test('offline merge derives the same streak from complementary records without extra metadata',()=>{
 const base=Books.prepare(book()),a=structuredClone(base),b=structuredClone(base);
 for(let i=0;i<7;i++)(i%2?a:b).entries.push(entry(Smart.add(now,-i)));
 Books.prepare(a);Books.prepare(b);
 assert.equal(snapshot(a).count,0);assert.equal(snapshot(b).count,0);
 const merged=Books.combine(base,a,b);
 assert.equal(snapshot(merged).days.earned,now);
 assert(!Object.hasOwn(merged,'awards'))
});
