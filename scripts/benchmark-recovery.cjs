'use strict';
// Run with node scripts/benchmark-recovery.cjs. Synthetic books only.
// Timings are for this host. No Android IPC, SDK, Firestore or network calls.
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const {gzipSync,gunzipSync}=require('node:zlib');
const {initial,ledger}=require('../www/ledger.js');
const Books=require('../www/merge.js');
const {compare}=require('../www/recovery.js');
const {performance}=require('node:perf_hooks');
function median(run){
 run();
 const samples=[];
 for(let i=0;i<5;i++){
  const start=performance.now();
  run();
  samples.push(performance.now()-start)
 }
 return +samples.sort((a,b)=>a-b)[2].toFixed(2)
}
function measure(count,dir){
 const base=initial('2016-01-01');
 for(const p of base.pots)p.start=50000000;
 for(let i=0;i<count;i++){
  const date=new Date(Date.UTC(2016,0,1+Math.floor(i/6))).toISOString().slice(0,10);
  base.entries.push({date,id:1+i%3,n:2500,note:i%5===4?'Kopi sore':'Makan siang',type:'out'})
 }
 const guestBytes=Buffer.byteLength(JSON.stringify(base));
 Books.prepare(base);
 const a=structuredClone(base),b=structuredClone(base);
 a.entries.at(-1).note='Nasi pecel';
 b.entries.at(-1).note='Soto';
 const file=path.join(dir,'sample.json');
 const saveMs=median(()=>{
  const fd=fs.openSync(file,'w');
  try{fs.writeFileSync(fd,JSON.stringify(a));fs.fsyncSync(fd)}
  finally{fs.closeSync(fd)}
 });
 const packed=gzipSync(JSON.stringify(b));
 const recoveryMs=median(()=>{
  const local=JSON.parse(fs.readFileSync(file,'utf8'));
  const other=JSON.parse(gunzipSync(packed).toString());
  assert.throws(()=>Books.combine(base,local,other),/Transaksi yang sama/);
  const {changes,views}=compare(local,other);
  assert.equal(changes.length,1);
  assert.equal(views[0].total,views[1].total);
  assert.equal(views[0].total,150000000-count*2500)
 });
 const other=structuredClone(base);
 other.entries[0].note='Roti';
 const merged=Books.combine(base,a,other);
 assert.equal(ledger(merged).total,ledger(base).total);
 assert.equal(Books.combine(other,merged,other).entries.length,count);
 console.log({count,guestBytes,accountBytes:fs.statSync(file).size,gzipBytes:packed.length,
  estimatedPartsPerUpload:Math.ceil(packed.length/700000),saveMs,recoveryMs})
}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'saku-recovery-'));
try{for(const count of [5000,20000])measure(count,dir)}
finally{fs.rmSync(dir,{recursive:true,force:true})}
