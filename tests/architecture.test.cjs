const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {initial,ledger}=require('../www/ledger.js');
const {statsFor}=require('../www/period.js');
const Timeline=require('../www/timeline.js');
const Daily=require('../www/daily.js');
const Major=require('../www/major.js');
const Smart=require('../www/smart.js');
const Piko=require('../www/piko.js');
const Project=require('../www/projections.js');
const actionTable=require('../www/actions.js');
const draft=require('../www/form-draft.js');

function sample(n=300){
 const book=initial('2024-01-01');
 for(const pot of book.pots)pot.start=50000000;
 book.entries=Array.from({length:n},(_,i)=>({
  id:i%3+1,type:i%7?'out':'in',n:500,note:i%4?'Kopi':'Teh',
  date:Smart.add('2024-01-01',(i*17)%95)
 }));
 return book
}
test('indexed periods and charts match a full scan, preserving ties and old comparisons',()=>{
 const a=sample(),p=Project.get(a),now='2024-04-03';
 for(const m of ['2024-04','2024-02','2023-12']){
  assert.deepEqual(p.period(m,now),statsFor(a,m,now));
  assert.strictEqual(p.period(m,now),p.period(m,now));
  for(const ref of ['2024-01','2023-06']){
   assert.deepEqual(Major.monthly(a,p.view,m,now,ref,p),Major.monthly(a,p.view,m,now,ref))
  }
 }
 assert.deepEqual(p.period('2024-04','2024-04-04'),statsFor(a,'2024-04','2024-04-04'))
});
test('date range includes every tied row and keeps original i for edits on large books',()=>{
 const a=sample(20000),p=Project.get(a),rows=Timeline.sorted(a);
 for(const from of ['',a.day,'2024-02-29','2024-04-10']){
  for(const to of ['','2024-02-29','2024-04-01']){
   const expected=rows.filter(e=>(!from||e.date>=from)&&(!to||e.date<=to));
   assert.deepEqual(p.range(from,to),expected)
  }
 }
 const q={kind:'all',pot:0,wallet:0,from:'2024-02-01',to:'2024-03-02',text:'Kopi'};
 const list=p.history(q,false);
 assert.strictEqual(list,p.history(q,false));
 assert.deepEqual(list,rows.filter(e=>Daily.matches(e,p.view,q,false)));
 assert.ok(list.length);
 assert.equal(p.history(q,true).length,0);
 assert.equal(a.entries[list.at(-1).i].note,'Kopi')
});
test('new revisions and midnight invalidate cached plans without corrupting undo',()=>{
 const a=sample(),p=Project.get(a),now='2024-04-05';
 assert.strictEqual(p.plan(now),p.plan(now));
 assert.deepEqual(p.plan(now),Smart.calculate(a,ledger(a),now));
 assert.deepEqual(Piko.summary(a,p.view,now,p.plan(now)),Piko.summary(a,p.view,now));
 assert.notEqual(p.plan(now),p.plan('2024-04-06'));
 const b=structuredClone(a);b.entries[0].n+=400;
 assert.equal(Project.get(b).view.total-p.view.total,400);
 assert.strictEqual(Project.get(a),p);
 assert.notEqual(Project.get(structuredClone(a)),p)
});
test('all shared actions have a unique owner and inactive controls cannot dispatch',()=>{
 const dir=path.join(__dirname,'../www'),actions=actionTable();
 let calls=0;
 for(const file of fs.readdirSync(dir).filter(x=>x.endsWith('.js'))){
  const text=fs.readFileSync(path.join(dir,file),'utf8');
  for(const [,names] of text.matchAll(/Actions\.register\('([^']+)'/g)){
   actions.register(names,({action,value})=>{assert.equal(action,'edit');assert.equal(value,'42');calls++})
  }
 }
 assert.throws(()=>actions.register('edit',()=>{}));
 const button={dataset:{do:'edit:42'}};
 const event={target:{closest:()=>button}};
 actions.dispatch(event);button.disabled=true;actions.dispatch(event);
 assert.equal(calls,1)
});
test('form snapshots survive an interrupted scan only for the same account and book',()=>{
 const fields=[{value:'30.000'},{value:'Teh'},{value:'1',checked:true}];
 const root={querySelectorAll:()=>fields,querySelector:()=>null};
 const saved=draft.capture(root,'user','revision'),before=draft.signature(root);
 fields[0].value='';fields[2].checked=false;
 assert.notEqual(draft.signature(root),before);
 assert.equal(saved.valid('other','revision'),false);
 assert.equal(saved.valid('user','new'),false);
 assert.ok(saved.valid('user','revision'));saved.restore(root);
 assert.equal(draft.signature(root),before)
});
