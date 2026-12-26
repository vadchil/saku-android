'use strict';
const assert = require('node:assert/strict');
const {test}=require('node:test');
const {ledger,initial}=require('../www/ledger.js');
const {prepare,check,combine,potId}=require('../www/merge.js');
const day='2026-12-27';
function newBook(){
 const b=initial(day);
 b.pots[0].start=200000;
 b.pots[1].start=150000;
 return prepare(b);
}
function debit(b,n,note='Belanja'){
 const c=structuredClone(b);
 c.entries.push({type:'out',n,id:1,note,date:day});
 return prepare(c)
}
test('two offline spends, including identical amounts, remain distinct after retries',()=>{
 const b=newBook(),x=debit(b,10000),y=debit(b,10000);
 const m=combine(b,x,y);
 assert.equal(m.entries.length,2);
 assert.equal(ledger(m).total,330000);
 assert.deepEqual(combine(b,x,m),m);
 assert.equal(ledger(combine(b,y,x)).total,330000)
});
test('deleted records do not come back after edits elsewhere',()=>{
 const b=debit(newBook(),12000),a=structuredClone(b),z=debit(b,6000);
 a.entries.splice(0,1);
 const m=combine(b,a,z);
 assert.equal(m.entries.length,1);
 assert.equal(m.entries[0].n,6000);
 assert.deepEqual(combine(b,z,a),m)
});
test('conflicting edits, edit versus deletion, and overdrafts require review',()=>{
 const b=debit(newBook(),12000),a=structuredClone(b),z=structuredClone(b);
 a.entries[0].n=7000;z.entries[0].n=8000;
 assert.throws(()=>combine(b,a,z),/Transaksi/);
 z.entries=[];
 assert.throws(()=>combine(b,a,z),/Transaksi/);
 assert.throws(()=>combine(b,debit(b,120000),debit(b,130000)),/tidak cukup/);
 assert.throws(()=>combine(null,a,z));
 assert.throws(()=>combine(b,a,newBook()));
});
test('new pots, moves, savings and archived pots merge independently',()=>{
 const b=newBook(),a=structuredClone(b),z=structuredClone(b);
 const id=potId(a.pots);
 a.pots.push({id,name:'Laptop',goal:5000000,start:0,icon:'pig'});
 a.entries.push({type:'move',n:50000,id:1,to:id,note:'Tabung',date:day});
 z.pots.push({id:potId(z.pots),name:'Liburan',start:0,icon:'bag'});
 z.pots[2].archived=true;
 const v=ledger(combine(b,prepare(a),z));
 assert.equal(v.get(id).left,50000);assert.equal(v.total,350000);assert.equal(v.pots.length,4);
 z.pots[3].name='Laptop';
 assert.throws(()=>combine(b,a,z),/Nama/);
});
test('duplicate transaction IDs and invalid remote payloads fail closed',()=>{
 const b=debit(newBook(),1234);b.entries.push({...b.entries[0]});
 assert.throws(()=>check(b),/ID transaksi/);
 b.entries.pop();b.entries[0].id=0;
 assert.throws(()=>check(b))
});