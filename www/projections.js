'use strict';
// A committed book is a snapshot. Editors work on copies. Weak keys release
// projections when a book is replaced by a save, restore or account switch.
const Projections=(()=>{
 const node=typeof module!=='undefined';
 const validate=node?require('./ledger.js').ledger:ledger;
 const timeline=node?require('./timeline.js'):Timeline;
 const smart=node?require('./smart.js'):Smart;
 const stats=node?require('./period.js').statsFor:statsFor;
 const predicate=node?require('./daily.js').predicate:Daily.predicate;
 const snapshots=new WeakMap();

 function create(book,balances){
  const view=balances||validate(book);
  let rows,months,previousQuery,previousResult,date,budget;
  const summaries=new Map();
  function events(){
   return rows??=timeline.sorted(book)
  }
  function monthsFor(periods){
   if(!months){
    months=new Map();
    for(let i=0;i<book.entries.length;i++){
     const key=book.entries[i].date.slice(0,7);
     if(!months.has(key))months.set(key,[]);
     months.get(key).push(i)
    }
   }
   // Preserve insertion order across months for equal totals and same-day edits.
   const positions=[...new Set(periods)].flatMap(key=>months.get(key)||[]);
   return positions.sort((a,b)=>a-b).map(i=>book.entries[i])
  }
  // Rows are newest-first. The inclusive bounds must retain every tie.
  function bound(value,after){
   const list=events();
   let lo=0,hi=list.length;
   while(lo<hi){
    const mid=(lo+hi)>>>1,d=list[mid].date;
    if(d>value||after&&d===value)lo=mid+1;
    else hi=mid
   }
   return lo
  }
  function range(from,to){
   if(!from&&!to)return events();
   return events().slice(to?bound(to,false):0,from?bound(from,true):undefined)
  }
  function history(query,masked){
   const key=JSON.stringify([query,masked]);
   if(key!==previousQuery){
    const candidates=range(query.from,query.to);
    previousResult=candidates.filter(predicate(view,query,masked));
    previousQuery=key
   }
   return previousResult
  }
  function period(month,now){
   const key=month+'/'+now;
   if(!summaries.has(key)){
    if(summaries.size>=8)summaries.delete(summaries.keys().next().value);
    const previous=(node?require('./period.js').shiftMonth:shiftMonth)(month,-1);
    summaries.set(key,stats({entries:monthsFor([month,previous])},month,now))
   }
   return summaries.get(key)
  }
  function plan(now){
   if(date!==now){budget=smart.calculate(book,view,now);date=now}
   return budget
  }
  return {view,events,range,history,period,plan,monthsFor}
 }
 function get(book){
  if(!snapshots.has(book))snapshots.set(book,create(book));
  return snapshots.get(book)
 }
 function remember(book,balances){
  snapshots.set(book,create(book,balances))
 }
 return {get,remember}
})();
if(typeof module!=='undefined')module.exports=Projections;
