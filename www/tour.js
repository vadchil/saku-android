'use strict';
// Keep tutorial preferences separate from exported financial data.
const tourKey='saku.tour.settings-widget.1';
let replay=false,slide=0, coachIndex=0, coachSteps=[], anchor=null;
const coach=document.createElement('dialog');
coach.id='coach';
coach.setAttribute('aria-labelledby','tipTitle');
document.body.append(coach);

function onSwipe(node,run){
 let origin;
 node.addEventListener('touchstart',event=>{
  origin=event.touches.length===1?event.touches[0]:null
 },{passive:true});
 node.addEventListener('touchcancel',()=>{origin=null});
 node.addEventListener('touchend',event=>{
  if(!origin)return;
  const end=event.changedTouches[0],dx=end.clientX-origin.clientX,dy=end.clientY-origin.clientY;
  origin=null;
  if(Math.abs(dx)>52&&Math.abs(dx)>Math.abs(dy)*1.5)run(dx<0?1:-1)
 },{passive:true})
}
const introPages=[
 ['Bagi uangmu','Pisahkan uang untuk kebutuhan, jajan, dan rencana lain.'],
 ['Catat setiap belanja','Pilih nominal dan pos. Sisa uang langsung terlihat.'],
 ['Lihat pola belanjamu','Cek kalender untuk tahu kapan kamu paling banyak belanja.']
];
function sampleArt(n){
 const piko='<img src="piko.svg" alt="" class="pal">';
 const spark='<span class="glint"></span><span class="glint two"></span>';
 if(n===0)return `<div class="coins">${['basket','coffee','pig'].map(icon=>badge({icon})).join('')}</div>
 <div class="sampleCash"><div><small>Uang tunai</small><strong>Rp350.000</strong></div><div class="donut"></div></div>${piko}${spark}`;
 if(n===1)return `${piko}<div class="tickets">${[['basket','Kebutuhan','150.000'],['coffee','Jajan','140.000'],['pig','Tabungan','50.000']].map(([icon,name,v])=>`<div>${badge({icon})}<strong>${name}</strong><b>Rp${v}</b></div>`).join('')}</div>${spark}`;
 return `<div class="sampleWeek">${['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map((d,i)=>`<span>${d}<b class="level${[1,0,2,1,2,4,3][i]}">${8+i}</b></span>`).join('')}</div>${piko}${spark}`;
}
function welcome(n=slide){
 slide=Math.max(0,Math.min(2,n));
 updateClock();
 const last=slide===2;
 const [title,detail]=introPages[slide];
 main.innerHTML=`<section class="welcome">
 <div class="introTop">${slide?ib('introBack','Sebelumnya','prev'):'<img src="icon.svg" alt="Saku" width="40" height="40">'}
 <progress max="3" value="${slide+1}" aria-label="Langkah perkenalan"></progress></div>
 <div class="art slide${slide}" aria-hidden="true">${sampleArt(slide)}</div>
 <div class="introCopy" aria-live="polite"><h1>${title}</h1><p>${detail}</p></div>
 ${btn(last?(replay?'replayTour':'setup'):'introNext',(last?(replay?'Lihat panduan':profile.email?'Mulai':'Lanjut sebagai tamu'):'Lanjut')+ico('next'),'btn')}
 <div class="under">${!last?btn('introSkip','Lewati','link'):replay?btn('endReplay','Kembali ke beranda','link'):profile.enabled&&!profile.email?btn('loginOptions','Masuk dengan akun','link'):'Bisa dipakai offline'}</div>
 </section>`;
 scrollTo(0,0);
 onSwipe($('.welcome'),delta=>{if(slide+delta>=0&&slide+delta<=2)welcome(slide+delta)})
}
function resumeBook(tour){
 replay=false;$('header').hidden=false;
 if(tour)startTour();
 else {page='home';render();scrollTo(0,0);shortcut()}
}
const basics=[
 ['.hero [data-do="out"]','Catat cepat','Pilih pos, lalu ketuk nominal untuk langsung menyimpan. Salah ketuk? Pilih Urungkan.'],
 ['.pos','Atur pos','Ketuk pos untuk mengubah saldo awal atau namanya.'],
 ['[data-do="goal"]','Buat target tabungan','Tentukan target, lalu sisihkan uang dari pos lain.'],
 ['nav [data-do="calendar"]','Cek kalender','Ketuk tanggal untuk melihat atau menambah catatan belanja.'],
 ['nav [data-do="report"]','Lihat laporan','Cek pola belanja dan buat rekap bulanan tanpa nominal.']
];
const changes=[
 ['#tools [data-do="settings"]','Pengaturan baru','Atur pos, simpan cadangan, atau pasang widget baru dari sini.']
];
function seenTour(){
 try{return localStorage.getItem(tourKey)==='done'}catch{return false}
}
function finishTour(){
 try{localStorage.setItem(tourKey,'done')}catch{}
 anchor=null;
 if(coach.open)coach.close();
 coach.innerHTML='';
 scrollTo(0,0)
}
function positionTip(){
 if(!coach.open||!anchor)return;
 const box=coach.querySelector('.tip'),ring=coach.querySelector('.spot');
 const r=anchor.getBoundingClientRect(),w=coach.clientWidth||innerWidth,h=coach.clientHeight||innerHeight;
 const x=Math.max(5,r.left-4),y=Math.max(5,r.top-4);
 const right=Math.min(w-5,r.right+4),bottom=Math.min(h-5,r.bottom+4);
 Object.assign(ring.style,{left:x+'px',top:y+'px',width:right-x+'px',height:bottom-y+'px'});
 const above=y>h-bottom;
 const room=(above?y:h-bottom)-36;
 box.style.maxHeight=Math.max(100,room)+'px';
 const left=Math.max(12,Math.min(w-12-box.offsetWidth,(x+right-box.offsetWidth)/2));
 box.style.left=left+'px';
 box.style.top=(above?Math.max(10,y-box.offsetHeight-18):bottom+18)+'px';
 box.classList.toggle('above',above);
 box.style.setProperty('--pointer',Math.max(22,Math.min(box.offsetWidth-22,(x+right)/2-left))+'px')
}
function showTip(i){
 if(i>=coachSteps.length)return finishTour();
 if(i<0)return;
 coachIndex=i;
 const [selector,title,desc]=coachSteps[i];
 anchor=$(selector);
 if(!anchor)return finishTour();
 if(!coach.open){
  coach.innerHTML='<div class="spot"></div><section class="tip"></section>';
  coach.showModal()
 }
 const box=coach.querySelector('.tip');
 const last=i===coachSteps.length-1,update=coachSteps===changes;
 box.innerHTML=`<div class="tipScroll"><div class="tipBody"><img src="piko.svg" width="82" alt="">
 <div aria-live="polite"><small>${update?'Baru di Saku':(i+1)+' dari '+coachSteps.length}</small><h2 id="tipTitle">${title}</h2><p>${desc}</p></div></div>
 <div class="tipButtons">${btn('endTour',update?'Tutup':'Lewati','link')}${i?ib('priorTip','Sebelumnya','prev'):''}
 ${btn(update?'openPreferences':'step',update?'Lihat pengaturan':last?'Selesai':'Lanjut','btn')}</div></div>`;
 if(getComputedStyle(anchor.closest('nav')||anchor).position!=='fixed'){
  const r=anchor.getBoundingClientRect();
  const navHeight=matchMedia('(max-width:800px)').matches?$('nav').offsetHeight:0;
  if(r.top<10||r.bottom>innerHeight-navHeight-14||selector.includes('tools')){
   scrollTo(0,Math.max(0,scrollY+r.top-innerHeight*.19))
  }
 }
 positionTip();
 box.querySelector('.btn').focus({preventScroll:true});
}
function startTour(steps=basics){
 page='home';render();scrollTo(0,0);
 coachSteps=steps;
 showTip(0)
}
onSwipe(coach,delta=>showTip(coachIndex+delta));
coach.addEventListener('cancel',e=>{e.preventDefault();finishTour()});
coach.addEventListener('keydown',e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();showTip(coachIndex+(e.key==='ArrowRight'?1:-1))}
});
addEventListener('resize',positionTip);
addEventListener('scroll',positionTip,{passive:true});
document.fonts?.ready.then(positionTip);
document.addEventListener('click',event=>{
 const action=event.target.closest('[data-do]')?.dataset.do;
 switch(action){
 case 'introNext':welcome(slide+1);break;
 case 'introBack':welcome(slide-1);break;
 case 'introSkip':if(replay){resumeBook(true);break}if(profile.enabled&&!profile.email)welcome(2);else setup();break;
 case 'loginOptions':modal('Masuk ke Saku',authButtons());break;
 case 'tutorial':dialog.close();replay=true;$('header').hidden=true;welcome(0);break;
 case 'replayTour':resumeBook(true);break;
 case 'endReplay':resumeBook(false);break;
 case 'step':showTip(coachIndex+1);break;
 case 'priorTip':showTip(coachIndex-1);break;
 case 'endTour':finishTour();break;
 case 'openPreferences':finishTour();settings();break;
 }
});
