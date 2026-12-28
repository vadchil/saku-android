'use strict';
// Derived from the open book. Undo, imports and account changes need no separate badge store.
const Piko=(()=>{
 const calendar=typeof module!=='undefined'?require('./smart.js'):Smart;
 const monthIndex=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));
 const ratio=(n,total)=>Math.min(100,Math.floor(100*n/total));

 function journal(entries,now){
  const dates=new Set(entries.filter(e=>!e.correction&&!e.auto&&e.date<=now&&['in','out'].includes(e.type)).map(e=>e.date));
  let best=0,run=0,last='',earned='';
  for(const d of [...dates].sort()){
   run=last&&calendar.add(last,1)===d?run+1:1;
   best=Math.max(best,run);
   if(!earned&&run===7)earned=d;
   last=d
  }
  const week=Array.from({length:7},(_,i)=>calendar.add(now,i-6)).map(date=>({date,marked:dates.has(date)}));
  const current=last===now||last===calendar.add(now,-1)?run:0;
  return {best,current,earned,week}
 }

 function targets(book,now){
  const goals=new Map(book.pots.filter(p=>p.goal>0).map(p=>[p.id,{goal:p.goal,left:0,name:p.name,archived:p.archived}]));
  let earned='',closest=null;
  const reached=[];
  function apply(id,n,date){
   const g=goals.get(id);
   if(!g||date>now)return;
   g.left+=n;
   if(n>0&&g.left>=g.goal&&(!earned||date<earned))earned=date
  }
  for(const p of book.pots)apply(p.id,p.start,p.date||book.day);
  for(const e of book.entries){
   if(e.type==='transfer')continue;
   apply(e.id,['in','opening'].includes(e.type)?e.n:-e.n,e.date);
   if(e.type==='move')apply(e.to,e.n,e.date)
  }
  for(const [id,g] of goals){
   if(g.archived)continue;
   const percent=ratio(g.left,g.goal);
   if(percent===100)reached.push(id);
   if(!closest||percent>closest.percent)closest={id,name:g.name,percent}
  }
  return {earned,closest,reached}
 }

 // Only closed periods with spending in at least one capped pot qualify.
 // Skip empty months arithmetically, carrying the same allowance as Smart Budget.
 function periods(book,view,now){
  const day=book.plan?.day||1;
  const cycle=calendar.period(now,day);
  const caps=new Map((book.caps||[]).filter(c=>!view.get(c.id).goal).map(c=>[c.id,c]));
  const active=[...caps.values()].some(c=>c.since<=cycle.start);
  const progress=active?ratio(cycle.length-cycle.days,cycle.length):0;
  const history=new Map();
  for(const e of book.entries){
   const c=caps.get(e.id);
   if(e.correction||e.type!=='out'||!c||e.date<c.since||e.date>=cycle.start)continue;
   const start=calendar.period(e.date,day).start;
   if(!history.has(start))history.set(start,new Map());
   const row=history.get(start);
   row.set(e.id,(row.get(e.id)||0)+e.n)
  }
  const previous=new Map();
  for(const start of [...history.keys()].sort()){
   let ok=start>=book.day;
   for(const [id,total] of history.get(start)){
    const c=caps.get(id),prev=previous.get(id);
    const months=monthIndex(start)-(prev?prev.index:monthIndex(c.since)-1);
    const limit=book.plan?.carry?Math.min(999999999999,(prev?.extra||0)+months*c.limit):c.limit;
    if(total>limit||c.since>start)ok=false;
    previous.set(id,{index:monthIndex(start),extra:Math.max(0,limit-total)})
   }
   if(ok)return {active,earned:calendar.period(start,day).end,progress:100,cycle}
  }
  return {active,earned:'',progress,cycle}
 }

 function weekChange(book,view,now){
  const first=calendar.add(now,-13),middle=calendar.add(now,-6);
  if(book.day>first)return null;
  const rows=new Map();
  for(const e of book.entries){
   if(e.correction||e.type!=='out'||e.date<first||e.date>now)continue;
   if(!rows.has(e.id))rows.set(e.id,{id:e.id,before:0,after:0});
   const x=rows.get(e.id);
   if(e.date<middle)x.before+=e.n;else x.after+=e.n
  }
  // Compare like-for-like observations. Missing reports do not mean zero spending.
  const row=[...rows.values()].filter(x=>x.before&&x.after)
   .sort((a,b)=>Math.abs(b.after-b.before)-Math.abs(a.after-a.before)||a.id-b.id)[0];
  if(!row)return null;
  return {...row,first,middle,name:view.get(row.id).name,delta:Math.round((row.after-row.before)*100/row.before)}
 }
 function warning(budget){
  const rows=budget.items.flatMap(x=>{
   const total=x.limit??(x.used+x.p.left);
   if(!total||!(x.used+x.reserved))return [];
   const percent=ratio(x.used+x.reserved,total);
   if(percent<80)return [];
   return [{id:x.p.id,name:x.p.name,percent,reserved:x.reserved>0}]
  });
  return rows.sort((a,b)=>b.percent-a.percent||a.id-b.id)[0]||null
 }
 function summary(book,view,now,plan=null){
  const days=journal(book.entries,now),goal=targets(book,now),budget=periods(book,view,now);
  const low=warning(plan||calendar.calculate(book,view,now));
  const awards=[
   {key:'days',title:'7 Hari Rajin Mencatat',date:days.earned,percent:ratio(days.current,7)},
   {key:'goal',title:'Target Pertama',date:goal.earned,percent:goal.closest?.percent||0},
   {key:'budget',title:'Sebulan Sesuai Anggaran',date:budget.earned,percent:budget.progress}
  ];
  for(const a of awards)if(a.date)a.percent=100;
  return {days,goal,budget,low,change:weekChange(book,view,now),awards,count:awards.filter(a=>a.date).length}
 }
 function reaction(before,after){
  const fresh=after.awards.find(a=>a.date&&!before.awards.some(b=>a.key===b.key&&b.date));
  if(fresh)return {mood:'cheer',text:fresh.title+' tercapai!'};
  if(after.goal.reached.some(id=>!before.goal.reached.includes(id)))
   return {mood:'cheer',text:'Target tabungan tercapai!'};
  if(after.days.current>before.days.current&&after.days.current%7===0)
   return {mood:'cheer',text:after.days.current+' hari berturut-turut!'};
  if(after.low&&(!before.low||after.low.id!==before.low.id||before.low.percent<100&&after.low.percent===100))
   return {mood:'alert',text:after.low.percent===100?'Jatah satu pos sudah habis.':'Jatah satu pos tinggal sedikit.'};
  return null
 }
 return {journal,targets,periods,weekChange,warning,summary,reaction}
})();
if(typeof module!=='undefined')module.exports=Piko;
