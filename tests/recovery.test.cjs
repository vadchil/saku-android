const assert=require('node:assert/strict');
const test=require('node:test');
const {initial,ledger}=require('../www/ledger.js');
const Books=require('../www/merge.js');
const {compare,describeSide}=require('../www/recovery.js');
const {aiFields,statsFor}=require('../www/period.js');
function sample(){
 const s=initial('2025-01-01');
 s.pots[0].start=80000;
 s.entries.push({id:1,date:s.day,type:'out',n:12000,note:'Kopi'});
 return Books.prepare(s)
}
test('offline edits with equal totals preserve both versions, including the original IDs',()=>{
 const base=sample(),a=structuredClone(base),b=structuredClone(base);
 a.entries[0].note='Makan siang';b.entries[0].note='<Kopi susu>';
 const originals=JSON.stringify([base,a,b]);
 assert.throws(()=>Books.combine(base,a,b),/Transaksi yang sama/);
 const {changes,views,positional}=compare(a,b);
 assert.equal(positional,false);
 assert.equal(views[0].total,views[1].total);
 assert.equal(changes.length,1);
 const {x,y,diff,group}=changes[0];
 assert.deepEqual(diff,['note']);
 for(const [i,row] of [x,y].entries()){
  const side=describeSide(row,group,diff,views[i]);
  assert.deepEqual(side.values,[['Catatan',[a,b][i].entries[0].note]])
 }
 assert.equal(JSON.stringify([base,a,b]),originals)
});
test('deletion, wallet transfer, limits, schedule, pot, and period edits are distinguishable',()=>{
 const a=sample(),b=structuredClone(a);
 b.entries=[];
 b.wallets=[{id:1,name:'Tunai',kind:'cash'},{id:2,name:'Rekening',kind:'bank'}];
 b.entries.push({type:'transfer',wallet:1,dest:2,n:12000,note:'Tarik',date:b.day});
 b.rules=[{rid:'c'.repeat(24),type:'out',day:1,id:1,n:1000,note:'Koran',freq:'month',next:b.day,end:'',paused:false}];
 b.plan={day:5,carry:true};b.caps=[{id:1,limit:8000,since:b.day}];b.pots[1].name='Lain';
 const {changes,views}=compare(a,Books.prepare(b));
 assert.deepEqual(changes.map(c=>c.group),['entries','entries','pots','wallets','rules','caps','plan']);
 assert.equal(changes[0].y,undefined);
 assert.equal(changes[1].x,undefined);
 const {y,diff,group}=changes[1];
 assert.ok(describeSide(y,group,diff,views[1]).values.some(([k,v])=>k==='Dompet tujuan'&&v==='Rekening'));
 assert.throws(()=>compare(a,{...b,pots:[]}))
});
test('legacy transactions, repeated amounts and non-unique keys never collapse',()=>{
 const a=sample();delete a.entries[0].key;a.entries.push({...a.entries[0]});
 const b=structuredClone(a);
 b.entries[1].note='Teh';
 const {changes,positional}=compare(a,b);
 assert.equal(positional,true);
 assert.equal(changes[0].y.i,1);
 assert.equal(ledger(a).total,ledger(b).total)
});
test('AI stats exclude notes, names, dates, IDs and raw amounts',()=>{
 const a=sample();
 const payload=aiFields(statsFor(a,'2025-01','2025-01-20'));
 assert.deepEqual(Object.keys(payload).sort(),['share','trend','weekend']);
 assert.equal(payload.share,100);
 assert.doesNotMatch(JSON.stringify(payload),/Kopi|2025|Pokok|12000|80000/)
});
