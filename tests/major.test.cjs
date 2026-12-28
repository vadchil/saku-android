'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {initial,ledger}=require('../www/ledger.js');
const {matches}=require('../www/daily.js');
const {nominal,receipt,monthly,answer,exportData}=require('../www/major.js');
const now='2026-03-15';
function sample(){
 const b=initial('2026-01-01');
 b.pots[0].start=500000;
 Object.assign(b.pots[2],{goal:600000,start:120000,name:'Laptop'});
 b.entries=[
  {type:'out',date:'2026-01-01',n:6000,id:1,note:''},
  {type:'out',date:'2026-02-01',n:5000,id:1,note:''},
  {type:'out',date:'2026-02-20',n:3000,id:1,note:''},
  {type:'in',date:'2026-03-01',n:200000,id:1,note:''},
  {type:'move',date:'2026-03-02',n:60000,id:1,to:2,note:''},
  {type:'out',date:'2026-03-03',n:25000,id:2,note:'Kopi'}
 ];
 return b
}
test('rupiah, singkatan, desimal dan OCR total',()=>{
 for(const [s,n] of [['300k',300000],['Rp 300.000',300000],['1,5 juta',1500000],['15.000,00',15000]])assert.equal(nominal(s),n);
 assert.deepEqual(receipt(['15/03/26','SUB TOTAL 30.000','PPN 3.000','TOTAL BAYAR','Rp33.000','TUNAI 50.000','KEMBALI 17.000'],now),{date:now,n:33000,options:[33000]});
 assert.equal(receipt(['TOTAL 20000','Grand Total Rp 19.000'],now).n,19000)
});
test('struk dengan pemisah pecah tidak menganggap tiga digit terakhir sebagai total',()=>{
 for(const price of ['14. 500','14 .500','14 . 500','14 500','14.500, 00']){
  const r=receipt(['12 / 12 / 2025','TOTAL Rp '+price,'TUNAI Rp 20.000','KEMBALI Rp 5.500'],now);
  assert.deepEqual(r,{date:'2025-12-12',n:14500,options:[14500]})
 }
 assert.equal(receipt(['Total Rp 14 · 500'],now).n,0);
 assert.equal(receipt(['Total Rp 1. 234. 500'],now).n,1234500)
});
test('total ambigu dan tanggal tidak sah perlu konfirmasi',()=>{
 assert.deepEqual(receipt(['31-02-26','16/03/26','Total 10000','Total 20000'],now),{date:'',n:0,options:[10000,20000]});
 assert.equal(receipt(['Roti 10.000','Tunai 20000'],now).n,0)
});
test('perbandingan bulan aktif, bulan penuh, dan pilihan sendiri',()=>{
 const b=sample(),v=ledger(b);
 const report=monthly(b,v,'2026-03',now);
 assert.deepEqual(report.out,[25000,5000]);
 assert.deepEqual(report.net,[175000,-5000]);
 assert.equal(report.byWallet[0].a,25000);
 assert.equal(report.months.at(-2).out,8000);
 const small=exportData(report);
 assert.deepEqual(small.rows,[]);
 assert.deepEqual(small.summary,report.summary);
 assert.equal(small.details,false);
 assert.ok(!JSON.stringify(small).includes("Kopi"));
 assert.equal(exportData(report,true).rows.length,3);
 assert.equal(exportData(report,true).rows[2][5],'Kopi');
 assert.deepEqual(monthly(b,v,'2026-03',now,'2026-01').out,[25000,6000]);
 assert.deepEqual(monthly(b,v,'2026-02',now).out,[8000,6000])
});
test('Piko menghitung tanpa mengubah buku',()=>{
 const b=sample(),before=JSON.stringify(b),ask=q=>answer(q,b,ledger(b),now);
 assert.match(ask('Kenapa uangku cepat habis bulan ini?').text,/naik Rp20.000.*Sekunder/);
 assert.match(ask('Beli sepatu Rp300.000 dari Sekunder').text,/Kurang Rp265.000/);
 assert.match(ask('Menabung untuk laptop dalam 6 bulan').text,/Rp80.000 per bulan/);
 assert.match(ask('Nabung 3 juta dalam 6 bulan').text,/Rp500.000 per bulan/);
 assert.match(ask('Menabung buat sepeda').text,/Sebutkan/);
 assert.equal(ask('Halo').topic,'help');
 assert.equal(JSON.stringify(b),before)
});
test('cari tanggal, nominal, catatan dan pos dengan privasi',()=>{
 const b=sample(),v=ledger(b);
 const find=(text,mask=false)=>matches(b.entries[5],v,{kind:'all',text},mask);
 for(const q of ['3/3/2026','2026-03-03','2026-03','Rp25.000','Kopi','Sekunder'])assert.ok(find(q));
 for(const q of ['25.000','Kopi'])assert.ok(!find(q,true))
});
test('warna pos di cadangan hanya menerima hex 6 digit',()=>{
 const b=sample();
 Object.assign(b.pots[1],{icon:'game',color:'#8445ea'});
 assert.equal(ledger(b).get(2).color,'#8445ea');
 b.pots[1].color='#123123;opacity:0';
 assert.throws(()=>ledger(b))
});
