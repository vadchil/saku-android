'use strict';
let profile={enabled:false},chosenDay=0,lastDay=today(),settingUp=false;
function periodName(period){
 return new Date(period+'-01T12:00').toLocaleDateString('id-ID',{month:'long',year:'numeric'});
}
function updateClock(){
 const phase=phaseAt(new Date().getHours());
 if(document.body.dataset.phase===phase)return;
 document.body.dataset.phase=phase;
 $('#tools').innerHTML=`<span class="greet">Selamat ${phase}</span>`+ib('reminder','Pengingat harian','bell')+ib('settings','Pengaturan','settings');
}
function wake(){
 if(document.hidden||$('header').hidden||coach.open)return;
 const d=today();
 updateClock();refreshPikoClock();
 if(d!==lastDay&&!dialog.open){
  if(month===lastDay.slice(0,7)){month=d.slice(0,7);chosenDay=0}
  lastDay=d;render();refreshWidget()
 }
 if(!dialog.open)runSchedules();
}
function refreshWidget(){
 const day=today(),count=projections().range(day,day).filter(e=>!e.correction&&e.type==='out').length;
 device('widget',JSON.stringify({day,count})).catch(()=>toast('Widget belum diperbarui.'));
}
function authButtons(){
 if(profile.email)return `<p class="info">${esc(profile.email)}</p>${btn('logout','Keluar dari akun','btn soft wide')}`;
 if(!profile.enabled)return '<p class="muted local">Mode tamu aktif. Semua fitur lokal bisa dipakai tanpa akun.</p>';
 return btn('email','Masuk atau daftar dengan email','btn soft wide','person')+(profile.google?btn('google','Masuk dengan Google','btn soft wide'):'');
}
let changingAccount=false;
async function authAction(action,payload=''){
 if(changingAccount||busy||syncBusy)return;
 changingAccount=true;
 try{
  const before=profile.uid||'';
  const next=await device(action,payload);
  if((next.uid||'')!==before){
   main.replaceChildren();$('header').hidden=true;dialog.close();
   await device('widget',JSON.stringify({day:today(),count:0})).catch(()=>{});
   location.reload();
   return
  }
  profile=next;
  if($('header').hidden){dialog.close();welcome()}else account()
 }catch(e){failure(e)}finally{changingAccount=false}
}
function setup(){
 main.innerHTML=`<section class="intro setup"><div class="split"><h1>Bagi uang tunai</h1><img src="piko.svg" alt="" width="78"></div>
 <p>Isi uang tunai dulu. Pos boleh kosong. Tambahkan rekening dan e-wallet lewat Dompet di Beranda.</p>
 <form id="setup">${state.pots.map(p=>money(esc(p.name),'','start'+p.id).replace('required','')).join('')}
 <div class="split info"><span>Total tunai</span><b id="startTotal">${rp(0)}</b></div><p class="error" role="alert"></p>
 <button class="btn wide" type="submit">Buka ringkasan</button></form>
 ${btn('welcome','Kembali','link')}</section>`;
 scrollTo(0,0);
 for(const el of document.querySelectorAll('.money input'))el.oninput=()=>{
  let v=el.value.replace(/\D/g,'').slice(0,12);el.value=v?num(+v):'';
  $('#startTotal').textContent=rp(state.pots.reduce((sum,p)=>sum+read('start'+p.id),0))
 };
 $('#setup').onsubmit=async e=>{
  e.preventDefault();if(settingUp)return;
  settingUp=true;
  try{
   const next=initial(today());
   for(const p of next.pots)p.start=read('start'+p.id);
   ledger(next);
   const data=await writeBook(next,null);
   scrollTo(0,0);await showBook(data,true)
  }catch(e){if($('#setup .error'))$('#setup .error').textContent=String(e?.message||e)}
  finally{settingUp=false}
 }
}
function retire(id){
 if(state.rules?.some(r=>r.id===id)){
  modal('Pos masih punya jadwal','<p>Hapus jadwal berulang untuk pos ini sebelum mengarsipkan atau menghapusnya.</p>'+btn('rules','Lihat jadwal','btn wide'));return
 }
 const p=view.get(id);
 if(p.left){
  modal('Masih ada '+rp(p.left),`<p>Pindahkan sisa uang ${esc(p.name)} ke pos lain dulu. Kalau ini salah input, sesuaikan saldo awal.</p>${btn('move:'+id,'Pindah saldo','btn wide')}`);return
 }
 const past=state.entries.some(e=>e.id===id||e.to===id);
 modal(past?'Arsipkan pos?':'Hapus pos?',`<p>${esc(p.name)} ${past?'tidak muncul lagi di ringkasan. Riwayat tetap ada dan pos bisa dipulihkan di Pengaturan.':'akan dihapus dari daftar pos.'}</p>`,past?'Arsipkan':'Hapus',()=>save(removePot(state,id),past?'Pos diarsipkan':'Pos dihapus'))
}
function goToday(){
 month=today().slice(0,7);chosenDay=Number(today().slice(-2));page='calendar';render();scrollTo(0,0)
}
function monthBar(){
 return `<div class="split period">${ib('prev','Bulan sebelumnya','prev')}<h2>${periodName(month)}</h2>${month<today().slice(0,7)?ib('next','Bulan berikutnya','next'):'<span class="icon" aria-hidden="true"></span>'}</div>`;
}
let dateList=false;
function calendarPage(){
 if(hidden)return `<h1>Kalender</h1><section class="info"><h3>Mode privasi</h3>
 <p>Aktivitas harian disamarkan.</p>${btn('eye','Tampilkan kalender','btn','eye')}</section>`;
 const s=projections().period(month,today()),day=chosenDay&&chosenDay<=s.cut?chosenDay:s.cut;
 const date=month+'-'+String(day).padStart(2,'0');
 const list=projections().range(date,date).filter(e=>e.type!=='start');
 const cells=Array.from({length:s.days},(_,i)=>{
  const d=i+1,v=s.daysOut[d],level=!hidden&&v?Math.ceil(4*v/s.peak):0;
  if(dateList){
   if(d>s.cut)return '';
   const label=new Date(month+'-'+String(d).padStart(2,'0')+'T12:00').toLocaleDateString('id-ID',{weekday:'long'});
   return `<button class="dayRow" aria-pressed="${day===d}" data-do="date:${d}"><span>${label}, ${d}</span><b>${show(v)}</b>${ico('next',16)}</button>`
  }
  const text=d>s.cut?'':hidden?'••':v?compact(v):'–';
  return `<button class="date level${level}" ${d>s.cut?'disabled':''} aria-pressed="${day===d}" data-do="date:${d}" aria-label="${d} ${periodName(month)}${hidden?'':', keluar '+show(v)}"><b>${d}</b><small>${text}</small></button>`
 }).join('');
 return `<div class="split calendarHead"><h1>Kalender</h1>${btn('dayMode',dateList?'Kalender':'Daftar', 'link',dateList?'calendar':'history')}${btn('today','Hari ini','link','calendar')}</div>
 ${monthBar()}<div class="panel calendar">
 <div class="split"><span>Pengeluaran</span><b>${show(s.out)}</b></div>
 ${dateList?`<div class="dayRows">${cells}</div>`:`
 <div class="week">${['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(n=>'<b>'+n+'</b>').join('')}${'<span></span>'.repeat(s.offset)}${cells}</div>
 ${hidden?'':'<div class="scale">Kecil <i class="level1"></i><i class="level2"></i><i class="level3"></i><i class="level4"></i> Besar</div>'}`}
 </div>
 <h2 tabindex="-1" class="dateTitle">${dateStr(date,true)}</h2>
 <div class="summary"><div class="panel"><small>Uang masuk</small><b class="in">${show(s.daysIn[day])}</b></div><div class="panel"><small>Keluar</small><b>${show(s.daysOut[day])}</b></div></div>
 <div class="panel">${txList(list.slice(0,50))}</div>
 ${list.length>50?btn('dayHistory:'+date,'Lihat semua di riwayat','btn soft wide','history'):''}${btn('logday:'+day,'Catat untuk tanggal ini','btn wide','plus')}`;
}
Actions.register('setup welcome account logout google email prev next today dayMode date dayHistory logday restorePot',({action:cmd,value:param})=>{
 const id=Number(param);
 switch(cmd){
 case 'setup':setup();break;
 case 'welcome':if(signedIn()){opening=false;picking=true;lastScreen='';showChoice();syncTick(true)}else welcome();break;
 case 'account':account();break;
 case 'logout':case 'google':case 'email':authAction(cmd);break;
 case 'prev':case 'next':month=shiftMonth(month,cmd==='prev'?-1:1);chosenDay=0;render();break;
 case 'today':dateList=false;goToday();break;
 case 'dayMode':dateList=!dateList;render();$('[data-do="dayMode"]').focus({preventScroll:true});break;
  case 'date':
   chosenDay=id;render();
   if(dateList){$('.dateTitle').focus();$('.dateTitle').scrollIntoView({block:'start'})}
   else $('[data-do="date:'+id+'"]').focus({preventScroll:true});
   break;
 case 'dayHistory':
  clearSearch();filter='all';potFilter=0;fromDate=toDate=param;
  page='history';render();scrollTo(0,0);break;
 case 'logday':transaction('out',undefined,undefined,undefined,1,month+'-'+String(id).padStart(2,'0'));break;
 case 'restorePot':{const n=clone();delete n.pots.find(p=>p.id===id).archived;save(n,'Pos dipulihkan');break}
 }
});
