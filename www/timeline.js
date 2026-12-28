'use strict';
const Timeline=(()=>{
 const step=50,windowSize=step*3;
 function sorted(book){
  const rows=[];
  for(let i=book.entries.length-1;i>=0;i--)rows.push({...book.entries[i],i});
  for(const p of book.pots){
   if(p.start)rows.push({type:'start',wallet:p.wallet,id:p.id,n:p.start,date:p.date||book.day})
  }
  return rows.sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0)
 }
 function windowFor(total,previous,action){
  if(!previous||action==='first'||total<=step)return {start:0,end:Math.min(step,total)};
  let {start,end}=previous;
  if(action==='last')return {start:Math.floor((total-1)/step)*step,end:total};
  if(action==='more'){
   end=Math.min(total,end+step);
   if(end-start>windowSize)start+=step
  }
  if(action==='previous'){
   start=Math.max(0,start-step);
   end=Math.min(end,start+windowSize)
  }
  start=Math.max(0,Math.min(start,Math.floor((total-1)/step)*step));
  return {start,end:Math.min(total,Math.max(start+step,end))}
 }
 return {sorted,windowFor}
})();
if(typeof module!=='undefined')module.exports=Timeline;
