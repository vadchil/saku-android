'use strict';
function insightBlock(){
 const s=statsFor(state,month,today());
 if(!s.out)return `<section class="analysis"><h3>Belum ada pola belanja</h3><p>Catat pengeluaran di bulan ini untuk melihat perbandingan dan rekap.</p></section>`;
 const top=esc(view.get(s.topId).name);
 const change=s.delta===null?'Belum ada pembanding di bulan sebelumnya.':s.delta===0?'Belanja sekitar sama dengan periode pembanding.':`Belanja ${s.delta>0?'naik':'turun'} ${Math.abs(s.delta)}% dibanding ${month===today().slice(0,7)?'tanggal 1–'+s.cut+' bulan lalu':'bulan lalu'}.`;
 return `<section class="analysis">
 <div class="row"><h3>Pola belanja bulan ini</h3></div>
 <p><b>${top}</b> menyumbang ${s.share}% pengeluaran. Hari dengan belanja terbesar jatuh pada tanggal ${s.peakDay}, sebesar ${show(s.peak)}.</p>
 <p>${change}</p>
 <div class="row">${btn('story','Lihat rekap','btn') }${profile.enabled?btn('ai','Insight AI','link'):''}</div></section>`;
}
function aiPreview(topic){
 if(hidden){modal('Mode privasi','Tampilkan nominal dulu untuk memakai Insight AI.');return}
 const s=statsFor(state,topic?today().slice(0,7):month,today()),stats=aiFields(s);
 const subject={purchase:'Simulasi pembelian',saving:'Menabung',budget:'Batas harian',spending:'Pengeluaran'}[topic];
 if(subject)stats.topic=topic;
 const trend=({'-1':'Turun',0:'Tetap',1:'Naik',9:'Belum cukup data'})[stats.trend];
 modal('Tinjau sebelum kirim',`<p>Jika kamu setuju, Saku mengirim ${subject?'topik dan ':''}tiga statistik bulanan berikut ke Gemini melalui Firebase AI Logic.</p>
 <div class="info">${subject?'Topik <b>'+subject+'</b><br>':''}Porsi pos terbesar <b>${stats.share}%</b><br>Porsi akhir pekan <b>${stats.weekend}%</b><br>Tren bulanan <b>${trend}</b></div>
 <p class="muted">Pertanyaan asli, nominal, foto, tanggal, nama pos, dan catatan tidak dikirim. Layanan gratis Google dapat menggunakan masukan dan hasil untuk meningkatkan produk. Kamu tetap bisa memakai ringkasan lokal.</p>`,'Kirim dan buat insight',async()=>{
  const submit=$('form [type=submit]');submit.disabled=true;submit.textContent='Menyiapkan insight…';
  try {
   const r=await device('insight',JSON.stringify(stats));
   if(submit.isConnected&&dialog.open)modal('Insight dari Gemini',`<p>${esc(r.text)}</p><p class="muted info">AI bisa keliru. Cocokkan dengan laporanmu.</p>`)
  }catch(e){if(submit.isConnected&&dialog.open)failure(e)}
  finally{submit.disabled=false;submit.textContent='Kirim dan buat insight'}
 })
}
let storyIndex=0,storyData;
function storySlides(data){
 return [
  {n:data.count,unit:'kali mencatat belanja',line:'Tersebar di '+data.active+' hari berbeda.',bg:'#104e3e',ink:'#faffea',pop:'#d2f88e',hill:'#1e6e53'},
  {n:data.streak,unit:'hari berturut-turut',line:'Rentetan terpanjang mencatat uang masuk atau keluar.',bg:'#ffe5b8',ink:'#643125',pop:'#9b431e',hill:'#ffc87c'},
  {n:data.weekend+'%',unit:'belanja di akhir pekan',line:'Sisanya, '+(100-data.weekend)+'%, jatuh di hari kerja.',bg:'#392d60',ink:'#fff6ec',pop:'#fdd88a',hill:'#594584'}
 ];
}
async function paintSlide(canvas,data,index){
 const slide=storySlides(data)[index],ctx=canvas.getContext('2d'),pic=new Image();
 pic.src='piko.svg';
 await Promise.all([pic.decode(),document.fonts.ready]);
 const {bg,ink,pop,hill}=slide;
 function type(str,y,size,color=ink,weight=700){
  ctx.fillStyle=color;ctx.font=weight+' '+size+'px DM, sans-serif';ctx.textAlign='center';
  ctx.fillText(str,540,y,930)
 }
 ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1620);
 ctx.fillStyle=hill;ctx.beginPath();ctx.arc(540,1550,635,0,2*Math.PI);ctx.fill();
 ctx.fillStyle=pop;ctx.beginPath();ctx.arc(818,1050,112,0,2*Math.PI);ctx.fill();
 type('Saku   /   '+periodName(data.period),144,52);
 type('Jejak belanjaku',288,82);
 type(String(slide.n),557,238,pop);
 type(slide.unit,660,65);
 const words=slide.line.split(' ');
 let row='',y=780;ctx.font='400 48px DM, sans-serif';
 for(const word of words){
  const test=(row+' '+word).trim();
  if(ctx.measureText(test).width>874){type(row,y,48,ink,400);row=word;y+=62}else row=test
 }
 type(row,y,48,ink,400);
 ctx.drawImage(pic,260,916,560,560);
 type('Saku     •     '+(index+1)+' / 3',1545,41)
}
async function story(index){
 storyIndex=index;
 modal('Jejak '+periodName(storyData.period),`<div class="story">
 <canvas id="poster" width="1080" height="1620" aria-label="${esc(storySlides(storyData)[index].n+' '+storySlides(storyData)[index].unit)}"></canvas>
 <div class="split">${ib('priorStory','Kartu sebelumnya','prev')}<b>Kartu ${index+1} dari 3</b>${ib('nextStory','Kartu berikutnya','next')}</div>
 <p class="muted">Hanya gambar di atas yang dibagikan. Nominal, nama pos, dan catatan tetap pribadi.</p>${btn('shareRecap','Bagikan kartu ini','btn wide','share')}</div>`)
 const c=$('#poster'),share=$('[data-do="shareRecap"]');share.disabled=true;
 try{await paintSlide(c,storyData,index);share.disabled=false}catch{failure('Kartu belum bisa dibuat. Buka kembali rekap.')}
}
document.addEventListener('click',async e=>{
 const cmd=e.target.closest('[data-do]')?.dataset.do;
 if(cmd==='ai')aiPreview();
 if(cmd==='story'||cmd==='storyNow'){
  if(privacyGate())return;
  const s=statsFor(state,cmd==='story'?month:today().slice(0,7),today());
  if(!s.count){modal('Rekap belum tersedia','<p>Catat satu pengeluaran di bulan ini dulu, lalu buka kembali rekap.</p>');return}
  storyData=safeRecap(s);story(0);
 }
 if(cmd==='nextStory'||cmd==='priorStory')story((storyIndex+(cmd==='nextStory'?1:2))%3);
 if(cmd==='shareRecap'){
  const button=e.target.closest('button');
  button.disabled=true;
  try{await device('share',$('#poster').toDataURL('image/png').split(',')[1])}
  catch(err){failure(err)}
  finally{button.disabled=false}
 }
});
