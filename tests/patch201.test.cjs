'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {initial,ledger,adjust,correctionPlan}=require('../www/ledger.js');
const {answer,monthly,exportData}=require('../www/major.js');
const {matches}=require('../www/daily.js');
const {statsFor}=require('../www/period.js');
const {calculate}=require('../www/smart.js');
const now='2026-12-28';
function sample(){
 const b=initial('2026-01-01');
 b.pots[0].start=169000;
 Object.assign(b.pots[2],{goal:600000,start:120000,name:'Laptop'});
 return b
}
test('Tanya Piko distinguishes quantity, total, unit price and ambiguous prices',()=>{
 const b=sample(),before=structuredClone(b);
 const ask=(q,ok)=>answer(q,b,ledger(b),now,ok);
 for(const q of ['Kalau beli 2 sepatu total Rp300.000?','Beli sepatu Rp300.000?']){
  assert.equal(ask(q).title,'Simulasi Rp300.000');
  assert.match(ask(q).text,/Kurang Rp131.000/)
 }
 const coffee='Kalau beli 2 kopi seharga 15 ribu per gelas?';
 assert.equal(ask(coffee).confirm,true);
 assert.equal(ask(coffee,true).title,'Simulasi Rp30.000');
 for(const q of ['Beli kopi','Beli 2 sepatu','Beli 2 kopi 15 ribu','Beli Rp25.000 atau Rp50.000?']){
  assert.equal(ask(q).topic,'help')
 }
 assert.deepEqual(b,before)
});
test('Calendar weeks, rolling days and year boundaries are distinct',()=>{
 const b=sample();
 b.entries=['2026-12-21','2026-12-27','2026-12-28'].map((date,i)=>({date,id:1,type:'out',n:1000*(i+1),note:''}));
 const ask=(when,date=now)=>answer('Uang keluar '+when+'?',b,ledger(b),date);
 assert.equal(ask('minggu lalu').title,'Keluar Rp3.000');
 assert.match(ask('minggu lalu').text,/2026-12-21 sampai 2026-12-27/);
 assert.equal(ask('kemarin').title,'Keluar Rp2.000');
 assert.equal(ask('7 hari terakhir').title,'Keluar Rp5.000');
 assert.match(ask('minggu lalu','2027-01-04').text,/2026-12-28 sampai 2027-01-03/)
});
test('One year is twelve deposits, unsupported or missing durations ask for clarification',()=>{
 const b=sample(),ask=q=>answer('Mau nabung untuk Laptop '+q,b,ledger(b),now);
 assert.match(ask('dalam 1 tahun').text,/12 bulan, sisihkan Rp40.000/);
 for(const term of ['','dalam 8 minggu','dalam 1 tahun 2 bulan'])assert.equal(ask(term).topic,'help')
});
test('Named spending pot uses remaining allowance, not cash balance',()=>{
 const b=sample();
 Object.assign(b.pots[1],{name:'Jajan',start:50000});
 b.caps=[{id:2,since:'2026-12-01',limit:15000}];
 b.entries=[{type:'out',id:2,n:12000,date:now,note:''}];
 const view=ledger(b);
 assert.equal(view.get(2).left,38000);
 assert.equal(calculate(b,view,now).items.find(x=>x.p.id===2).free,3000);
 assert.match(answer('Beli roti Rp5.000 dari Jajan',b,view,now).text,/Kurang Rp2.000/)
});
test('Correction requires explicit sources and approval before touching savings',()=>{
 const b=sample();
 b.pots[0].start=20000;b.pots[2].start=50000;
 const before=structuredClone(b);
 assert.throws(()=>adjust(b,40000,1,now),/tambahan/);
 assert.throws(()=>adjust(b,40000,1,now,1,[3]),/tabungan/);
 assert.deepEqual(b,before);
 const plan=correctionPlan(ledger(b),40000,[1,1,3]);
 assert.deepEqual(plan.allocations,[{id:1,n:20000},{id:3,n:10000}]);
 adjust(b,40000,1,now,1,[3],true);
 assert.equal(ledger(b).get(3).left,40000);
 assert.equal(ledger(b).get(1).spent,0);
 adjust(b,41000,1,now);
 const view=ledger(b),period=statsFor(b,'2026-12',now);
 assert.equal(view.total,41000);
 assert.equal(period.out,0);
 assert.equal(period.income,0);
 assert.equal(calculate(b,view,now).items[0].used,0);
 assert.equal(answer('Uang keluar hari ini?',b,view,now).title,'Keluar Rp0');
 const report=monthly(b,view,'2026-12',now);
 assert.equal(report.out[0],0);
 assert.equal(report.income[0],0);
 assert.equal(exportData(report,true).rows.filter(r=>r[1].startsWith('Koreksi')).length,3)
});
test('Private search uses visible labels and ignores user-defined names',()=>{
 const b=sample(),e={type:'in',id:3,n:4000,note:'Bonus',date:now};
 const find=text=>matches(e,ledger(b),{kind:'all',text},true);
 for(const term of ['Laptop','Bonus','4000'])assert.equal(find(term),false);
 assert.equal(find('Pos 3'),true)
});
