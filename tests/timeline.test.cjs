'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {windowFor,sorted}=require('../www/timeline.js');
const {initial,ledger}=require('../www/ledger.js');
const {matches}=require('../www/daily.js');
const {statsFor}=require('../www/period.js');

test('Window covers every result in both directions, including a short final batch',()=>{
 for(const n of [0,1,49,50,51,99,101,150,151,199,200,201,5003,20000]){
  let range=windowFor(n,null);
  assert.deepEqual(range,{start:0,end:Math.min(50,n)});
  while(range.end<n){
   const old=range;
   range=windowFor(n,old,'more');
   assert.ok(range.end>old.end&&range.start<=old.end);
   assert.ok(range.end-range.start<=150)
  }
  assert.equal(range.end,n);
  range=windowFor(n,range,'last');
  assert.equal(range.end,n);
  assert.ok(range.end-range.start<=50);
  while(range.start){
   const old=range;
   range=windowFor(n,range,'previous');
   assert.ok(range.start<old.start&&range.end>=old.start);
   assert.ok(range.end-range.start<=150)
  }
  assert.equal(range.start,0)
 }
});
test('Deletion of the only row on the last page leaves a valid window',()=>{
 const last=windowFor(101,{start:0,end:50},'last');
 assert.deepEqual(last,{start:100,end:101});
 assert.deepEqual(windowFor(100,last,'keep'),{start:50,end:100});
 assert.deepEqual(windowFor(0,last,'keep'),{start:0,end:0})
});
test('Timeline resolves original indices after sorting and filtering, including older matches',()=>{
 const book=initial('2025-01-01');
 book.pots[0].start=50000000;
 book.entries=Array.from({length:5000},(_,i)=>({type:'out',id:1,date:'2026-12-28',n:1000,note:i%5?'Roti':'Kopi'}));
 const entries=sorted(book),view=ledger(book);
 assert.equal(entries[50].i,4949);
 assert.equal(entries[4999].i,0);
 assert.equal(entries[5000].type,'start');
 const list=entries.filter(e=>matches(e,view,{kind:'out',pot:1,text:'kopi',from:'2026-12-28',to:'2026-12-28'}));
 assert.equal(list.length,1000);
 assert.equal(list.at(-1).i,0);
 assert.equal(list[50].i,4745);
 assert.equal(book.entries[0].i,undefined);
 book.entries[4999].date='2025-02-01';
 assert.equal(sorted(book)[4999].i,4999)
});
test('Spending detail matches report and omits corrections, other months and transfers',()=>{
 const b=initial('2025-01-01');
 b.pots[0].start=200000;b.pots[1].start=150000;
 const e={type:'out',id:1,n:34000,date:'2026-12-20',note:'Belanja'};
 b.entries=[e,{...e,id:2,n:12000},{...e,correction:true},{...e,type:'move',to:2},{...e,date:'2026-11-30'}];
 const view=ledger(b),s=statsFor(b,'2026-12','2026-12-28');
 assert.equal(s.topId,1);assert.equal(s.share,74);assert.equal(s.out,46000);
 const rows=sorted(b).filter(t=>matches(t,view,{kind:'out',pot:1,from:'2026-12-01',to:'2026-12-28',text:''}));
 assert.equal(rows.length,1);
 assert.equal(rows[0].n,s.byPot.get(s.topId));
 assert.equal(statsFor(b,'2026-10','2026-12-28').byPot.size,0)
});
