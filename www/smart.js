'use strict';
// Calendar dates are local ISO dates. UTC arithmetic keeps day counts independent of DST.
const Smart=(()=>{
 const MAX=999999999999, DAY=86400000;
 const iso=d=>d.toISOString().slice(0,10);
 const dateOK=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&s>='1900-01-01'&&s<='9998-12-31'&&Number.isFinite(Date.parse(s))&&iso(new Date(s))===s;
 const add=(s,n)=>iso(new Date(Date.parse(s)+n*DAY));
 const span=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/DAY);
 const monthNo=s=>+s.slice(0,4)*12+Number(s.slice(5,7))-1;
 function anchor(s,offset,day){
  const m=monthNo(s)+offset;
  const last=new Date(Date.UTC(0,0,1));
  last.setUTCFullYear(Math.floor(m/12),m%12+1,0);
  last.setUTCDate(Math.min(day,last.getUTCDate()));
  return iso(last)
 }
 function period(now,day=1){
  const offset=now<anchor(now,0,day)?-1:0;
  const start=anchor(now,offset,day),end=add(anchor(now,offset+1,day),-1);
  return {start,end,days:span(now,end)+1,length:span(start,end)+1}
 }
 const due=r=>!r.paused&&(!r.end||r.next<=r.end);
 function following(rule,date=rule.next){
  return rule.freq==='month'?anchor(date,1,rule.day):add(date,rule.freq==='week'?7:1)
 }
 function resume(rule,today){
  if(rule.next>=today)return rule.next;
  if(rule.freq==='month')return anchor(today,anchor(today,0,rule.day)<today?1:0,rule.day);
  const days=rule.freq==='week'?7:1;
  return add(rule.next,Math.ceil(span(rule.next,today)/days)*days)
 }
 const occurrence=(rule,date)=>rule.rid+date.replaceAll('-','');
 function validate(book,map){
  const check=ok=>{if(!ok)throw Error('Periksa periode, batas belanja, atau jadwal transaksi.')};
  const value=n=>Number.isSafeInteger(n)&&n>0&&n<=MAX;
  const day=d=>Number.isInteger(d)&&d>=1&&d<=31;
  if(book.plan!==undefined)check(book.plan&&day(book.plan.day)&&typeof book.plan.carry==='boolean');
  const caps=new Set(),ids=new Set();
  check(book.caps===undefined||Array.isArray(book.caps));
  check(book.rules===undefined||Array.isArray(book.rules));
  for(const c of book.caps||[]){
   check(c&&map.has(c.id)&&!caps.has(c.id)&&value(c.limit)&&dateOK(c.since));
   caps.add(c.id)
  }
  for(const r of book.rules||[]){
   check(r&&typeof r.rid==='string'&&/^[a-f0-9]{24}$/.test(r.rid)&&!ids.has(r.rid));
   ids.add(r.rid);
   check(map.has(r.id)&&!map.get(r.id).archived&&['in','out'].includes(r.type)&&value(r.n));
   check(typeof r.note==='string'&&r.note.trim()&&r.note.length<=100&&day(r.day));
   check(typeof r.paused==='boolean'&&['day','week','month'].includes(r.freq)&&dateOK(r.next)&&(r.end===''||dateOK(r.end)))
  }
 }
 // Only advance the cursor together with a stored transaction. Devices generate identical
 // 32-character transaction keys for a given schedule and date, even when both are offline.
 function post(book,view,today){
  const rules=(book.rules||[]).filter(r=>due(r)&&r.next<=today);
  if(!rules.length)return 0;
  const keys=new Set(book.entries.map(e=>e.key));
  const balances=new Map(view.pots.map(p=>[p.id,{left:p.left,spent:p.spent}]));
  const funds=new Map(view.wallets.map(w=>[w.id,w.left]));
  let total=view.total, count=0;
  const blocked=new Set();
  while(count<366){
   const r=rules.filter(x=>due(x)&&x.next<=today&&!blocked.has(x))
    .sort((a,b)=>a.next.localeCompare(b.next)||a.type.localeCompare(b.type)||a.rid.localeCompare(b.rid))[0];
   if(!r)break;
   const key=occurrence(r,r.next),p=balances.get(r.id),wid=r.wallet??1;
   if(!keys.has(key)){
    if(r.type==='out'?(funds.get(wid)<r.n||p.left<r.n||p.spent+r.n>MAX):total+r.n>MAX){blocked.add(r);continue}
    const delta=r.type==='in'?r.n:-r.n;
    funds.set(wid,funds.get(wid)+delta);
    total+=delta;p.left+=delta;
    if(r.type==='out')p.spent+=r.n;
    // A later deposit in the same catch-up batch can fund an older bill.
    for(const waiting of blocked){
     if(waiting.type!==r.type&&(waiting.type==='in'||waiting.id===r.id||(waiting.wallet??1)===wid))blocked.delete(waiting)
    }
    book.entries.push({...(r.wallet===undefined?{}:{wallet:wid}),key,auto:r.rid,id:r.id,n:r.n,date:r.next,type:r.type,note:r.note});
    keys.add(key)
   }
   r.next=following(r);count++
  }
  return count
 }
 function calculate(book,view,now){
  const {day,carry}=book.plan||{day:1,carry:false};
  const cycle=period(now,day);
  const caps=new Map((book.caps||[]).map(c=>[c.id,c]));
  const spent=new Map(),reserve=new Map();
  let pending=0;
  for(const e of book.entries){
   if(e.correction||e.type!=='out'||e.date>now)continue;
   if(!spent.has(e.id))spent.set(e.id,[]);
   spent.get(e.id).push(e)
  }
  for(const r of book.rules||[]){
   if(!due(r))continue;
   if(r.next<=now)pending++;
   if(r.type!=='out')continue;
   let d=r.next,amount=reserve.get(r.id)||0;
   for(let i=0;d<=cycle.end&&(!r.end||d<=r.end);i++){
    if(i===366){amount=MAX;break}
    amount=Math.min(MAX,amount+r.n);d=following(r,d)
   }
   reserve.set(r.id,amount)
  }
  const items=view.pots.filter(p=>!p.goal).map(p=>{
   const cap=caps.get(p.id),rows=spent.get(p.id)||[];
   const history=new Map();
   let used=0,today=0,variable=0,recent=0;
   const three=anchor(cycle.start,-3,day);
   for(const e of rows){
    if(e.date>=cycle.start){
     used+=e.n;
     if(!e.auto){variable+=e.n;if(e.date===now)today+=e.n}
    }else{
     if(e.date>=three)recent+=e.n;
     if(carry&&cap&&e.date>=cap.since){
      const m=monthNo(period(e.date,day).start);
      history.set(m,(history.get(m)||0)+e.n)
     }
    }
   }
   // Carry only unused spending allowance. Never re-credit the actual wallet.
   let extra=0;
   if(carry&&cap){
    for(let m=monthNo(cap.since);m<monthNo(cycle.start);m++)
     extra=Math.max(0,Math.min(MAX,extra+cap.limit)-(history.get(m)||0))
   }
   const limit=cap?Math.min(MAX,cap.limit+extra):null;
   const reserved=reserve.get(p.id)||0;
   const room=Math.min(p.left,limit===null?p.left:limit-used)-reserved;
   const free=Math.max(0,room);
   const daily=Math.max(0,Math.floor((room+today)/cycle.days)-today);
   const elapsed=cycle.length-cycle.days+1;
   const runway=variable?Math.floor(free*elapsed/variable):null;
   const months=Math.max(1,Math.min(3,monthNo(cycle.start)-monthNo(period(book.day,day).start)));
   return {p,limit,extra,used,reserved,room,free,daily,today,runway,suggestion:Math.ceil(recent/months)}
  });
  const sum=k=>items.reduce((n,x)=>n+x[k],0);
  return {...cycle,items,pending,daily:sum('daily'),free:sum('free'),reserved:sum('reserved')}
 }
 function simulate(plan,n,row){
  const free=row?row.free:plan.free;
  const remaining=Math.max(0,free-n);
  return {free,remaining,shortfall:Math.max(0,n-free),
   daily:Math.floor(remaining/plan.days),
   tomorrow:plan.days>1?Math.floor(remaining/(plan.days-1)):null}
 }
 return {simulate,period,add,following,resume,due,validate,post,calculate,occurrence}
})();
if(typeof module!=='undefined')module.exports=Smart;
