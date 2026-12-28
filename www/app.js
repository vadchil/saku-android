'use strict';
const $=s=>document.querySelector(s), main=$('main'), dialog=$('dialog');
const paths={
 scan:'M3 9V5q0-2 2-2h4m6 0h4q2 0 2 2v4m0 6v4q0 2-2 2h-4m-6 0H5q-2 0-2-2v-4M2 12h20M8 8h8m-8 8h5',
 smile:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 10h.1M16 10h.1M8 14q4 5 8 0',
 food:'M4 3v6q3 4 6 0V3M7 3v18M19 3q-6 3-5 11h5V3v18',
 bike:'M9 17a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M22 17a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M6 17l4-9h6l-3 9H6m7 0L9 5H7m12 12L15 3h3',
 gift:'M3 8h18v4H3zM5 12v9h14v-9M12 21V8Q4 7 7 3q3-2 5 5 2-7 5-5 3 4-5 5',
 game:'M7 6h10q3 0 4 7l1 5q-2 4-6-2H8q-4 6-6 2l1-5q1-7 4-7M6 11h4M8 9v4M16 10h.1M18 12h.1',

 bank:'M2 9h20L12 3 2 9Zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20',
 phone:'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm3 3h4m-3 14h2',
 repeat:'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15m-14 16-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7z',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',share:'M12 3v12m-5-7 5-5 5 5M4 12v8h16v-8',person:'M17 8a5 5 0 1 1-10 0 5 5 0 0 1 10 0M3 22a9 7 0 0 1 18 0',
 other:'M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v5H4zM14 17h6m-3-3v6',
 bell:'M5 10a7 7 0 0 1 14 0v5l2 3H3l2-3ZM10 21h4',
 home:'M3 9 12 2l9 7v11a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
 report:'M4 19v-5m8 5V4m8 15V9',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18',
 settings:'M9 4l1-2h4l1 2 2 1 2-.2 2.2 3.6L20 10v4l1.2 1.6-2.2 3.6-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2.2-3.6L4 14v-4L2.8 8.4 5 4.8 7 5z M15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0',
 wallet:'M20 8H5a2.5 2.5 0 0 1 0-5h13v5M2.5 5.5V18A2.5 2.5 0 0 0 5 20.5h15V8M21 12h-4a2.5 2.5 0 0 0 0 5h4Z',
 eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 hide:'M3 3l18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q6 9 14 6m-6-8a3 3 0 0 0 4 4',
 plus:'M12 4v16M4 12h16',close:'M6 6l12 12M6 18 18 6',
 basket:'M2 10h20l-2.4 10H4.4ZM6 10l4-7m8 7-4-7M9 14v2.5m6-2.5v2.5',
 coffee:'M3 9h14v6q0 5-5 5H8q-5 0-5-5ZM17 10h2a3 3 0 0 1 0 6h-2M6 3v2m4-2v2m4-2v2',
 pig:'M5 9q4-6 10-3l4-2v5l2 2h1v5h-2l-3 3v2h-3v-2H9v2H6v-4Q1 15 5 9M4 12Q1 12 2 9M10 9h3m4 3h.01',
 bus:'M5 18h14V5Q19 2 12 2T5 5ZM5 12h14M8 15h.2m7.8 0h.2M7 19v2m10-2v2',
 heart:'M12 21 3 12C-2 4 8-1 12 7 16-1 26 4 21 12Z',
 bag:'M4 8h16l1 13H3ZM9 10V6a3 3 0 0 1 6 0v4',
 book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 move:'M3 7h17l-4-4M21 17H4l4 4',check:'M4 12l5 5L20 6',
 cash:'M3 6h18v12H3ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M6 12h.1m11.9 0h.1'
};
const ico=(k,n=20)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const today=()=>{let d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const dateLabels=['short','long'].map(month=>new Intl.DateTimeFormat('id-ID',{day:'numeric',month,year:'numeric',weekday:month==='long'?'long':undefined}));
const dateStr=(d,full=false)=>dateLabels[full?1:0].format(new Date(d+'T12:00'));
const num=n=>n.toLocaleString('id-ID'),rp=n=>hidden?'••••••':'Rp'+num(n);
let page='home',month=today().slice(0,7),filter='all',potFilter=0,hidden=false,cache=null,state,view,timer;
const show=rp;
try{hidden=localStorage.getItem('saku.private')==='1'}catch{}
function togglePrivacy(){
 hidden=!hidden;
 if(hidden)dismissToast();
 clearSearch();potFilter=0;
 try{localStorage.setItem('saku.private',hidden?'1':'0')}catch{toast('Mode ini hanya berlaku selama Saku terbuka.')}
 render()
}
const colors={basket:['#dff5e9','#127651','#38b483'],coffee:['#fff0da','#b45b17','#f3a34b'],pig:['#ede7fc','#7554b8','#a080df'],bus:['#e0effd','#276db1','#5599d2'],heart:['#ffe7eb','#af4663','#e28796']};
const palette=p=>{let [bg,fg,a]=colors[p.icon]||colors.bus;if(p.color){a=p.color;bg=a;const [r,g,b]=a.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);fg=r*.2126+g*.7152+b*.0722>.179?"#000":"#fff"}return `--bg:${bg};--fg:${fg};--accent:${a}`};
const badge=p=>`<span style="${palette(p)}" class="badge">${ico(p.icon,24)}</span>`;
const btn=(action,label,cls='btn',icon='')=>`<button type="button" class="${cls}" data-do="${action}">${icon?ico(icon):''}${label}</button>`;
const ib=(action,title,ic)=>`<button type="button" class="icon" aria-label="${title}" title="${title}" data-do="${action}">${ico(ic,21)}</button>`;
const option=(v,t,x)=>`<option value="${v}" ${v===x?'selected':''}>${esc(t)}</option>`;
const potLabel=p=>hidden?'Pos '+(view.all.findIndex(x=>x.id===p.id)+1):p.name;
const choices=(id,skip)=>view.pots.filter(p=>p.id!==skip).map(p=>option(p.id,potLabel(p)+' · '+show(p.left),id)).join('');
let undoRecord=null;
function dismissToast(){
 clearTimeout(timer);undoRecord=null;
 $('#toast').className='';$('#toast').replaceChildren()
}
function toast(msg,before){
 dismissToast();
 const bar=$('#toast');
 bar.textContent=msg;
 if(before){
  const last={before,after:cache,owner:profile.uid||'',until:Date.now()+10000};
  undoRecord=last;
  const button=document.createElement('button');
  button.type='button';button.textContent='Urungkan';
  button.onclick=async()=>{
   if(busy||syncBusy||changingAccount){return}
   if(undoRecord!==last||conflict||!Daily.canUndo(last,cache,profile.uid||'',Date.now())){
    toast('Buku sudah berubah. Periksa riwayat.');return
   }
   button.disabled=true;
   await save(last.before,'Perubahan diurungkan')
  };
  bar.appendChild(button)
 }
 bar.className='show';
 timer=setTimeout(dismissToast,before?10000:3200)
}
let busy=false;
async function save(next,msg,reset=false,undoable=false){
 const previous=state,oldView=view,before=undoable?state:null;
 if(busy)return;
 busy=true;
 const submit=$('form [type=submit]');
 if(submit)submit.disabled=true;
 try{
  const posted=Smart.post(next,ledger(next),today());
  if(posted)ledger(next);
  const data=await writeBook(next,cache,'',reset);
  cache=data;state=next;dialog.close();render();refreshWidget();haptic();toast(posted?msg+' · Jadwal diproses':msg,before);
  if(!reset&&msg!=='Perubahan diurungkan')pikoToast(previous,oldView);
  return true;
 }catch(e){failure(e)}
 finally{busy=false;if(submit)submit.disabled=false}
}
function txList(events){
 return events.map(e=>{
 if(e.type==='transfer')return `<button class="tx" data-do="detail:${e.i}">${badge({icon:'move'})}<span class="rest"><strong>${esc(!hidden&&e.note||'Transfer')}</strong><small>${esc(transferTitle(e))} · ${dateStr(e.date)}</small></span><strong class="nums">${show(e.n)}</strong></button>`;
 let p=view.get(e.id),opening=e.type==='start',moving=e.type==='move',expense=e.type==='out';
 let heading=e.correction?'Koreksi dompet':opening||e.type==='opening'?'Saldo awal':(!hidden&&e.note)||(moving?'Pindah saldo':expense?'Pengeluaran':'Uang masuk');
 let desc=potLabel(p)+(moving?' ke '+potLabel(view.get(e.to)):view.allWallets.length>1?' · '+walletLabel(view.wallet(e.wallet)):'');
 let when=e.date===today()?'Hari ini':dateStr(e.date);
 return `<button class="tx" data-do="${opening?'pot:'+e.id:'detail:'+e.i}">${badge(hidden?{icon:"wallet"}:moving?{icon:'move'}:p)}<span class="rest"><strong>${esc(heading)}</strong><small>${esc(desc)} · ${when}${e.auto?' · Berulang':''}</small></span><strong class="nums ${moving?'':expense?'out':'in'}">${moving?'':expense?'−':'+'}${show(e.n)}</strong></button>`
 }).join('')||'<div class="empty">Belum ada transaksi di sini.</div>';
}
let eventBook,eventRows;
function events(){
 if(eventBook!==state){
  eventRows=Timeline.sorted(state);eventBook=state
 }
 return eventRows
}
function pos(p,budget){
 if(hidden)return `<div class="pos"><div class="row">${badge({icon:'wallet'})}<b class="rest">${esc(potLabel(p))}</b><b>${show(p.left)}</b></div></div>`;
 const g=goalInfo(p);
 if(g.goal)return `<button class="pos${p.left>=10000000?' wideAmount':''}" style="${palette(p)}" data-do="pot:${p.id}">
 <span class="row">${badge(p)}<span class="rest"><strong>${esc(p.name)}</strong><small>Target ${show(g.goal)}</small></span><span class="right"><strong class="price nums">${show(p.left)}</strong><small>terkumpul</small></span></span>
 <span class="track line"><span class="fill" style="width:${g.percent}%"></span></span>
 <span class="split muted"><span>${g.missing?'Kurang '+show(g.missing):'Target tercapai'}</span><b>${g.percent}%</b></span></button>`;
 const used=budget?.used??p.spent,limited=budget?.limit!=null;
 const total=limited?budget.limit:p.left+used;
 const reserved=budget?.reserved||0;
 const free=budget?.free??p.left;
 const primary=limited?free:p.left;
 const percent=total?Math.max(0,Math.min(100,Math.round((total-used)*100/total))):0;
 const caption=limited?'Sisa jatah':'Saldo pos';
 return `<button class="pos${p.left>=10000000?' wideAmount':''}" style="${palette(p)}" data-do="pot:${p.id}">
 <span class="row">${badge(p)}<span class="rest"><strong>${esc(p.name)}</strong>
 ${limited?'<small>Saldo pos '+show(p.left)+'</small>':reserved?'<small>Dana bebas '+show(free)+'</small>':''}</span>
 <span class="right"><strong class="price nums">${show(primary)}</strong><small>${caption}</small></span></span>
 <span class="track line"><span class="fill" style="width:${percent}%"></span></span>
 <span class="split muted"><span>${limited?'Terpakai '+show(used)+' dari '+show(total):total?'Terpakai '+show(used):'Belum diisi'}</span>
 <b style="color:var(--red)">${used>total?'Lewat batas':limited&&used===total?'Jatah habis':''}</b></span>
 ${reserved?'<small>Untuk tagihan '+show(reserved)+'</small>':''}</button>`;
}
function dashboard(){
 const budget=Smart.calculate(state,view,today());
 const current=statsFor(state,today().slice(0,7),today());
 const amount=current.daysOut[Number(today().slice(-2))];
return `<section class="hero"><div class="land" aria-hidden="true"><i class="orb"></i><i class="cloud"></i><i class="starlight"></i><i class="ridge"></i></div><div class="heroLabel">${view.wallets.length>1?'Total saldo':'Sisa uang tunai'}<button data-do="eye" aria-label="${hidden?'Tampilkan':'Sembunyikan'} nominal">${ico(hidden?'hide':'eye')}</button></div>
<h1 class="${!hidden&&view.total>=100000000?'largeBalance':''}">${show(view.total)}</h1>
${hidden?'':budgetStrip(budget)}
<button class="daily" data-do="today"><span>Keluar hari ini <b>${show(amount)}</b></span><span>Bulan ini <b>${show(current.out)}</b></span></button>
</section>
<div class="balanceActions">${btn('wallets','Dompet','link','wallet')}${btn('in','Tambah uang','link','cash')}</div>
<div id="updateNotice"<div id="updateNotice" hidden></div>${signedIn()?'<button id="syncNotice" data-do="account" hidden></button>':''}<div class="grid"><section><div class="split sectionTitle"><h2>Pos anggaran</h2>${btn('add','Tambah pos','link','plus')}</div>
${view.pots.map(p=>pos(p,budget.items.find(x=>x.p.id===p.id))).join('')}<div class="actions budgetActions">${view.pots.length>1?btn('move','Pindah saldo','move','move'):''}${btn('goal','Target tabungan','move','pig')}</div></section>
<section class="activity"><div class="split sectionTitle"><h2>Aktivitas terbaru</h2>${btn('history','Lihat semua','link')}</div><div class="panel">${txList(events().slice(0,4))}</div>
<div class="split callout"><div><h3>Saldo sudah cocok?</h3></div>${btn('check','Cek dompet')}</div></section></div>
<footer>${signedIn()?'<span data-sync></span>':'Tersimpan di perangkat ini.'} ${btn('backups','Cadangan data','link')}</footer>`;
}
function navigation(){
 const tabs=[['home','Beranda','home'],['calendar','Kalender','calendar'],['out','Catat','plus'],['history','Riwayat','history'],['report','Laporan','report']];
 return tabs.map(([key,name,icon])=>{
  if(key==='out')return '<button type="button" class="capture" aria-label="Catat cepat" data-do="out"><span>'+ico(icon,24)+'</span>Catat</button>';
  return '<button type="button" data-do="'+key+'"'+(page===key?' aria-current="page" class="active"':'')+'>'+ico(icon)+name+'</button>'
 }).join('')
}
function render(){
 const keepScroll=page==='history'&&$('#results')?scrollY:null;
 view=ledger(state);
 if(walletFilter&&!view.allWallets.some(w=>w.id===walletFilter))walletFilter=0;
 $('nav').innerHTML=navigation();
 updateClock();
 main.innerHTML=({home:dashboard,calendar:calendarPage,history:historyPage,report})[page]();
 paintSync();updater.notice();
 if(page==='history'){
  bindHistory();
  if(keepScroll!==null)scrollTo(0,keepScroll)
 }
 if($('#month'))$('#month').onchange=e=>{if(e.target.value&&e.target.value<=today().slice(0,7)){month=e.target.value;chosenDay=0}render()}
}
