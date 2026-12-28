'use strict';
const {initial,ledger}=require('../www/ledger.js');
const Books=require('../www/merge.js');
const {get}=require('../www/projections.js');
const assert=require('node:assert/strict');

for(const count of [5000,20000]){
 const book=initial('2016-01-01');
 for(const pot of book.pots)pot.start=50000000;
 for(let i=0;i<count;i++){
  const date=new Date(Date.UTC(2016,0,1+Math.floor(i/6))).toISOString().slice(0,10);
  book.entries.push({date,id:1+i%3,n:2500,note:i%5===4?'Kopi sore':'Makan siang',type:'out'})
 }
 const bytes=payload=>Buffer.byteLength(JSON.stringify(payload));
 const version='00000000-0000-0000-0000-000000000000';
 for(const mode of ['guest','account']){
  if(mode==='account')Books.prepare(book);
  const previous=JSON.stringify(book),next=structuredClone(book);
  next.entries.at(-1).note='Teh';
  const data=JSON.stringify(next);
  const oldBytes=bytes({data,previous});
  const newBytes=bytes(mode==='account'?{data,version}:{data,revision:'123'});
  const p=get(next),last=next.entries.at(-1).date;
  assert.equal(p.view.total,ledger(book).total);
  assert.equal(p.range(last,last).length,count%6||6);
  assert.ok(newBytes<0.51*oldBytes);
  console.log({mode,count,oldBytes,newBytes})
 }
}
