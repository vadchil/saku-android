'use strict';
// Run with playwright-core available to Node and SAKU_CHROME pointing to Chrome.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');

async function check(){
 const root=path.resolve(__dirname,'../www');
 const server=http.createServer((req,res)=>{
  const file=path.resolve(root,req.url.slice(1)||'index.html');
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return}
  const mime={'.css':'text/css','.js':'text/javascript','.html':'text/html','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png'};
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  res.end(fs.readFileSync(file))
 });
 const browser=await chromium.launch({executablePath:process.env.SAKU_CHROME,headless:true});
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const p=await browser.newPage({reducedMotion:'reduce',locale:'id-ID'});
  const errors=[],failures=new Map();
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   localStorage.setItem('saku.tour.capture.2.1','done');
   window.__TAURI__={core:{invoke:async name=>name==='read_budget'?
    {revision:'1',data:JSON.stringify({v:1,day:'2025-01-01',pots:[{id:1,name:'Test',start:1,icon:'basket'}],entries:[]})}:{} }}
  });
  await p.goto('http://127.0.0.1:'+server.address().port+'/');
  await p.locator('.hero').waitFor({timeout:5000});
  await p.evaluate(async()=>{
   const now=today(),prev=shiftMonth(now.slice(0,7),-1)+'-01';
   state=initial(prev);
   state.pots[0].start=45832500;
   Object.assign(state.pots[1],{start:123456789,goal:999999999999,name:'Tabungan untuk rumah keluarga'});
   Object.assign(state.pots[2],{start:550000000000,name:'BiayaPerjalananLuarKotaKeluarga'});
   state.entries=[{type:'out',id:3,n:100000000000,date:prev,note:'Tiket'},
    {type:'in',id:3,n:10000000,date:now,note:'Uang tambahan'},
    {type:'out',id:3,n:123456789012,date:now,note:'Biaya perjalanan keluarga'},
    {type:'out',id:1,n:10000000,date:now,note:'Belanja pokok'},
    {type:'in',id:1,n:10000000,date:now,note:'Bonus'}];
   state.caps=[{id:3,limit:400000000000,since:now}];
   render();await document.fonts.ready;
   window.openTestScreen=screen=>{
    if(dialog.open)dialog.close();
    page=({compare:'report',wallet:'home',budget:'home',pot:'home',edit:'home',quick:'home',settings:'home',backup:'home'})[screen]||screen;
    render();scrollTo(0,0);
    if(screen==='wallet')walletList();
    if(screen==='budget')budgetPage();
    if(screen==='pot')pot(2);
    if(screen==='edit')transaction('out',null,2);
    if(screen==='quick')quickExpense();
    if(screen==='settings')settings();
    if(screen==='compare')compareReport();
    if(screen==='backup')compareBooks(JSON.stringify({...state,entries:state.entries.slice(0,3)}));
   }
  });
  const screens=['home','history','calendar','report','wallet','budget','edit','quick','pot','compare','backup','settings'];
  let checks=0,amounts=0;
  for(const width of [320,360,375,390,412,430,480,501,600,768,801,1024]){
   await p.setViewportSize({width,height:800});
   for(const zoom of [16,21]){
    await p.evaluate(px=>{
     document.documentElement.classList.toggle('dark',px>16);
     document.documentElement.style.fontSize=px+'px'
    },zoom);
    for(const screen of screens){
     const result=await p.evaluate(screen=>{
      openTestScreen(screen);
      const root=dialog.open?dialog:main;
      const issues=[];
      if((dialog.open&&root.scrollWidth>root.clientWidth+1)||document.documentElement.scrollWidth>innerWidth+1||document.body.scrollWidth>innerWidth+1)issues.push('page overflow');
      if(screen==='home'&&document.querySelector('.pos .price')?.textContent!=='Rp45.832.500')issues.push('wrong balance');
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
      let node,count=0;
      while((node=walker.nextNode())){
       const el=node.parentElement;
       if(el.closest('option,select')||!el.getClientRects().length)continue;
       for(const match of node.data.matchAll(/[−+-]?Rp[−+-]?[0-9.]+/g)){
        const range=document.createRange();
        range.setStart(node,match.index);range.setEnd(node,match.index+match[0].length);
        const box=range.getBoundingClientRect(),lines=[...range.getClientRects()].filter(r=>r.width>0);
        if(!lines.length)continue;
        count++;
        const item=el.closest('.pos,.tx,.panel,.hero,.compareRow,.expenseShare,.budgetSummary,.reviewSide,.bookPair section')||root;
        const label=(item.className||screen)+' / '+el.tagName+' '+match[0];
        if(lines.some(r=>Math.abs(r.top-lines[0].top)>3))issues.push('wrap '+label);
        const bounds=item.getBoundingClientRect();
        if(el.matches('.compareRow>b,.compareRow>small,.pos .price')&&el.scrollWidth>el.clientWidth+1)issues.push('column '+label);
        if(box.left<Math.max(0,bounds.left)-1||box.right>Math.min(innerWidth,bounds.right)+1)issues.push('clip '+label)
       }
      }
      for(const input of root.querySelectorAll('.money input')){
       if(input.clientWidth&&input.scrollWidth>input.clientWidth+1)issues.push('input '+input.id)
      }
      return {issues,count}
     },screen);
     amounts+=result.count;checks++;
     for(const issue of result.issues){
      const key=screen+' '+issue;
      if(!failures.has(key))failures.set(key,[]);
      failures.get(key).push(width+'/'+zoom)
     }
     if(process.env.SAKU_SHOTS&&[320,360].includes(width)&&((width===320)===(zoom===21))){
      const capture=name=>p.screenshot({path:path.join(process.env.SAKU_SHOTS,'saku-'+name+'-'+width+'.png')});
      await capture(screen);
      if(screen==='compare'){
       await p.locator('.compareTable').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
       await capture('compare-values')
      }
     }
    }
   }
  }
  for(const [message,sizes] of failures)console.log(message,sizes.length,sizes.slice(0,3).join(','));
  console.log({checks,amounts,problems:failures.size});
  assert.deepEqual(errors,[]);assert.ok(amounts>500);assert.equal(failures.size,0)
 }finally{await browser.close();server.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
