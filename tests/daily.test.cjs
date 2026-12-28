const test = require('node:test');
const assert = require('node:assert/strict');
const { ledger } = require('../www/ledger.js');
const { quickPot, matches, canUndo } = require('../www/daily.js');

const book = {
  v:1, day:'2025-01-01',
  pots:[
    {id:1,name:'Pokok',icon:'basket',start:100000},
    {id:2,name:'Jajan',icon:'coffee',start:25000},
    {id:3,name:'Sepatu',icon:'pig',goal:200000,start:0}
  ],
  entries:[
    {type:'out',id:2,date:'2025-01-02',n:12000,note:'Kopi susu'},
    {type:'move',id:1,to:3,date:'2025-01-03',n:5000,note:''}
  ]
};
const query = {kind:'all',pot:0,text:'',from:'',to:''};
test('quick expense prefers an active funded spending pot',()=>{
  const view = ledger(book);
  assert.equal(quickPot(view.pots,book.entries),2);
  const depleted = view.pots.map(p=>p.id===2?{...p,left:0}:p);
  assert.equal(quickPot(depleted,book.entries),1);
  assert.equal(quickPot([view.get(1),view.get(3)],[{type:'out',id:3}]),1);
  assert.equal(quickPot(view.pots,[]),1);
});
test('search combines note, nominal, both sides of a transfer and inclusive dates',()=>{
  const view = ledger(book);
  const filter = (fields,hidden=false)=>book.entries.filter(e=>matches(e,view,{...query,...fields},hidden)).length;
  assert.equal(filter({text:'Rp 12.000',kind:'out',from:'2025-01-02',to:'2025-01-02'}),1);
  assert.equal(filter({text:'koPI SuSu',pot:2}),1);
  assert.equal(filter({text:'kopi',from:'2025-01-03'}),0);
  assert.equal(filter({text:'12.000'},true),0);
  assert.equal(filter({text:'kopi'},true),0);
  assert.equal(filter({text:'sepatu',pot:1,kind:'move'}),1);
  assert.equal(filter({text:'sepatu',pot:1,kind:'move'},true),0);
  assert.equal(filter({text:'Pos 3',pot:1,kind:'move'},true),1);
  assert.equal(filter({text:'pokok',pot:3}),1);
  assert.equal(filter({text:'1200'}),0);
});
test('undo is valid only for the original owner, exact revision and open time window',()=>{
  const before = JSON.stringify(book);
  const next = JSON.parse(before);
  next.entries.splice(0,1);
  const after = JSON.stringify(next);
  const undo = {before,after,owner:'guest',until:10000};
  assert.equal(canUndo(undo,after,'guest',9999),true);
  assert.equal(canUndo(undo,before,'guest',99),false);
  assert.equal(canUndo(undo,after,'other',99),false);
  assert.equal(canUndo(undo,after,'guest',10000),false);
  assert.equal(ledger(JSON.parse(undo.before)).total,113000);
});
