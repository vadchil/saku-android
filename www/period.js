'use strict';
const monthKey=(year,m)=>String(year).padStart(4,'0')+'-'+String(m).padStart(2,'0');
function shiftMonth(value,delta){
 const [y,m]=value.split('-').map(Number);
 const d=new Date(y,m-1+delta,1,12);
 return monthKey(d.getFullYear(),d.getMonth()+1);
}
function phaseAt(h){
 return h<5||h>=19?'malam':h<11?'pagi':h<15?'siang':'sore';
}
function statsFor(book,period,now){
 const [y,m]=period.split('-').map(Number);
 const days=new Date(y,m,0).getDate();
 const cut=period===now.slice(0,7)?Number(now.slice(8)):days;
 const last=shiftMonth(period,-1);
 const daysOut=Array(days+1).fill(0),daysIn=Array(days+1).fill(0),byPot=new Map();
 const weekdays=Array(7).fill(0);
 let out=0,income=0,prior=0,count=0,weekend=0;
 for(const e of book.entries){
  if(e.correction||!['in','out'].includes(e.type)||e.date>now)continue;
  const key=e.date.slice(0,7),d=Number(e.date.slice(8));
  if(key===last&&e.type==='out'&&(period!==now.slice(0,7)||d<=cut))prior+=e.n;
  if(key!==period)continue;
  if(e.type==='in'){income+=e.n;daysIn[d]+=e.n;continue}
  out+=e.n;daysOut[d]+=e.n;count++;
  byPot.set(e.id,(byPot.get(e.id)||0)+e.n);
  const day=new Date(y,m-1,d,12).getDay();
  weekdays[day]+=e.n;
  if(day===0||day===6)weekend+=e.n;
 }
 const top=[...byPot].sort((a,b)=>b[1]-a[1])[0];
 const peak=Math.max(...daysOut),peakDay=peak?daysOut.indexOf(peak):0;
 const active=daysOut.filter(Boolean).length;
 let run=0,streak=0;
 for(let d=1;d<=cut;d++){
  run=daysOut[d]||daysIn[d]?run+1:0;
  streak=Math.max(run,streak);
 }
 return {period,days,cut,offset:(new Date(y,m-1,1,12).getDay()+6)%7,daysOut,daysIn,out,income,prior,count,byPot,peak,peakDay,active,streak,
  topId:top?.[0],share:out?Math.round(100*top[1]/out):0,weekend:out?Math.round(100*weekend/out):0,
  trend:prior?Math.sign(out-prior):null,
  delta:prior?Math.round((out/prior-1)*100):null};
}
function aiFields(s){
 return {share:s.share,weekend:s.weekend,trend:s.trend??9};
}
function safeRecap(s){
 return {period:s.period,active:s.active,count:s.count,streak:s.streak,share:s.share,weekend:s.weekend};
}
function compact(n){
 for(const [unit,suffix] of [[1e9,'M'],[1e6,'jt'],[1e3,'rb']]){
  if(n>=unit)return String(Math.floor(n/unit*(n<unit*10?10:1))/(n<unit*10?10:1)).replace('.',',')+suffix;
 }
 return String(n);
}
if(typeof module!=='undefined')module.exports={phaseAt,statsFor,shiftMonth,safeRecap,aiFields,compact};