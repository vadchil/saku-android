const {initial,ledger,adjust}=require('../www/ledger.js');
const assert=require('node:assert/strict');
let date="2026-12-26",s=initial(date);
s.pots[0].start=200000;s.pots[1].start=150000;
let add=(id,type,n,to)=>s.entries.push({date,n,type,id,to,note:""});
assert.equal(ledger(s).total,350000);
add(2,'out',10000);assert.equal(ledger(s).get(2).left,140000);
assert.equal(ledger(s).total,340000);
adjust(s,335000,1,date);assert.equal(ledger(s).total,335000);
assert.equal(ledger(s).get(1).spent,0);
s.pots.push({id:4,name:"Tabungan",start:0,icon:"pig"});
add(2,"move",40000,4);
assert.equal(ledger(s).get(4).left,40000);assert.equal(ledger(s).total,335000);assert.equal(ledger(s).get(2).spent,10000);
add(4,"in",10000);assert.equal(ledger(s).total,345000);
add(4,"out",50001);assert.throws(()=>ledger(s),/tidak cukup/);s.entries.pop();
add(4,"move",1,4);assert.throws(()=>ledger(s));s.entries.pop();
assert.deepEqual(ledger(JSON.parse(JSON.stringify(s))).pots,ledger(s).pots);
for(let id=1;id<=3;id++)for(let n=0;n<450000;n+=777){
 let test=structuredClone(s);adjust(test,n,id,date,1,test.pots.map(p=>p.id));assert.equal(ledger(test).total,n);
}
console.log('All ledger checks passed, including 1740 wallet reconciliations');
const {goalInfo,upgrade}=require('../www/ledger.js');
let fresh=initial(date);
assert.deepEqual(fresh.pots.map(p=>p.name),['Kebutuhan Pokok','Sekunder','Tersier']);
assert.equal(ledger(fresh).total,0);
fresh.pots[0].start=200000;fresh.pots[1].start=150000;
const {removePot}=require('../www/ledger.js');
assert.equal(removePot(fresh,3).pots.length,2);
assert.throws(()=>removePot(fresh,1));

assert.equal(ledger(upgrade(fresh)).total,350000);
assert.equal(upgrade(fresh).pots.length,3);
fresh.pots[2].goal=50000;
fresh.entries.push({id:2,n:25000,type:'move',to:3,note:'',date});
assert.deepEqual(goalInfo(ledger(fresh).get(3)),{goal:50000,missing:25000,percent:50});
fresh.entries.push({id:1,n:30000,type:'move',to:3,note:'',date});
assert.deepEqual(goalInfo(ledger(fresh).get(3)),{goal:50000,missing:0,percent:100});
assert.equal(ledger(fresh).total,350000);
fresh.pots[2].goal=-1;assert.throws(()=>ledger(fresh));
const {statsFor,shiftMonth,phaseAt,safeRecap,aiFields}=require('../www/period.js');
const old={day:date,v:1,pots:[{id:2,name:'Jajan',start:5000,icon:'coffee'}],entries:[]};
assert.deepEqual(upgrade(structuredClone(old)),old);assert.throws(()=>removePot(old,2));
let sample=initial('2024-01-01');
sample.pots[0].start=500000;
sample.entries=[
 {date:'2024-01-01',n:1000,type:'out',id:1,note:'secret'},
 {date:'2024-01-29',n:35000,type:'out',id:1,note:''},
 {date:'2024-02-01',n:7000,type:'out',id:1,note:''},
 {date:'2024-02-02',n:4000,type:'in',id:1,note:''},
 {date:'2024-02-03',n:1000,type:'out',id:1,note:''},
 {date:'2024-02-03',n:45000,type:'move',id:1,to:2,note:''}];
const m=statsFor(sample,'2024-02','2024-02-10');
assert.deepEqual([m.days,m.offset,m.out,m.income,m.prior,m.active,m.streak,m.peakDay],[29,3,8000,4000,1000,2,3,1]);
assert.equal(shiftMonth('2024-01',-1),'2023-12');
assert.equal(statsFor(sample,'2025-02','2025-02-28').days,28);
assert.deepEqual([4,5,11,15,19].map(phaseAt),['malam','pagi','siang','sore','malam']);
assert.deepEqual(aiFields(m),{share:100,weekend:13,trend:1});
assert.deepEqual(safeRecap(m),{period:'2024-02',active:2,count:2,streak:3,share:100,weekend:13});
sample.entries.push({date:'2024-02-10',n:45000,type:'move',id:2,to:1,note:''});
const archived=removePot(sample,2);
assert.equal(ledger(archived).pots.length,2);
assert.equal(ledger(archived).get(2).archived,true);
assert.equal(ledger(archived).total,ledger(sample).total);
console.log('Calendar, recap privacy, time, old data and goals passed');
