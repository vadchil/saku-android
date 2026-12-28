'use strict';
function loadOption(key,fallback=''){
 try{return localStorage.getItem('saku.'+key)||fallback}catch{return fallback}
}
function storeOption(key,value){
 try{localStorage.setItem('saku.'+key,value)}catch{toast('Pilihan berlaku selama Saku terbuka.')}
}
let theme=loadOption('theme','light'),touchFeedback=loadOption('haptic','on')==='on';
const systemDark=matchMedia('(prefers-color-scheme: dark)');
function themeNow(){
 const dark=theme==='dark'||(theme==='auto'&&systemDark.matches);
 document.documentElement.classList.toggle('dark',dark);
 $('meta[name=theme-color]').content=dark?'#10231f':'#f7f9f7';
 $('meta[name=color-scheme]').content=dark?'dark':'light'
}
themeNow();
systemDark.addEventListener('change',themeNow);
function haptic(){if(touchFeedback)device('haptic').catch(()=>{})}
function appearance(){
 subSettings('Tampilan dan getaran',`<label for="themeMode">Tema</label>
 <select id="themeMode">${option('light','Terang',theme)+option('dark','Gelap',theme)+option('auto','Ikuti perangkat',theme)}</select>
 <p class="smartNote">Pemandangan di Ringkasan tetap mengikuti waktu setempat.</p>
 <label class="carryLine"><input id="haptics" type="checkbox" ${touchFeedback?'checked':''}>Getaran singkat saat menyimpan</label>
 <small>Mengikuti pengaturan getaran Android.</small>`);
 $('#themeMode').onchange=e=>{theme=e.target.value;storeOption('theme',theme);themeNow()};
 $('#haptics').onchange=e=>{touchFeedback=e.target.checked;storeOption('haptic',touchFeedback?'on':'off');haptic()}
}
let readNews=loadOption('news.2')==='done';
function markNews(){
 readNews=true;storeOption('news.2','done');$('.newsLine')?.remove()
}
function newsBanner(){
 return readNews?'':`<div class="newsLine">${btn('whatsNew','Yang baru di Saku 2.0','link','gift')}${ib('skipNews','Tutup kabar terbaru','close')}</div>`
}
function news(){
 markNews();
 modal('Yang baru di Saku 2.0',`<section class="pikoScene">${pikoFigure('cheer')}<div class="rest"><h3>Halo dari Piko!</h3><p>Mulai dari struk belanja atau tanyakan ke mana uangmu pergi.</p></div></section>
 <div class="budgetMenu">${preference('askPiko','Tanya Piko','smile')}${preference('scan','Scan struk','scan')}${preference('advanced','Bandingkan dan ekspor','report')}${preference('appearance','Tema gelap dan getaran','settings')}${preference('pin','Pilih ukuran widget','grid')}</div>
 <p class="smartNote">Geser transaksi di Riwayat ke kanan untuk edit atau ke kiri untuk hapus. Ketuk pos untuk mengganti ikon dan warna.</p>`)
}
function privacyGate(){
 if(!hidden)return false;
 modal('Mode privasi','<p>Tampilkan nominal dari Ringkasan untuk membuka fitur ini.</p>');return true
}
function scanPage(pot,wallet=1){
 if(privacyGate())return;
 const draft=dialog.open&&$('#choice')?suspendForm():null;
 const previous=dialog.open&&$('#quickPot')?suspendForm():draft;
 modal('Scan struk',`<div class="scanFrame">${ico('scan',48)}<h3>Foto satu struk</h3>
 <p>Pastikan baris total terlihat jelas dan tidak terlipat.</p></div>
 ${btn('cameraReceipt','Buka kamera','btn wide','scan')}${btn('pickReceipt','Pilih foto','btn soft wide','grid')}
 <p class="smartNote">ML Kit membaca foto di HP. Foto tidak disimpan di buku atau dikirim untuk pemrosesan AI. Google dapat menerima metrik penggunaan dan performa ML Kit.</p>
 <div id="scanStatus" role="status"></div>${btn('receiptManual','Isi manual','link wide')}`);
 const screen=$('dialog form');
 if(previous)handleDialogBack(previous);
 const fill=(receipt,lines=[])=>{
  if(draft){if(!draft())return}
  else transaction('out',pot,undefined,null,wallet);
  if(!receipt)return;
  const amount=$('#amount'),date=$('#date');
  const apply=n=>{amount.value=num(n);amount.dispatchEvent(new Event('input'))};
  const conflict=!!draft&&((amount.value&&receipt.n&&read()!==receipt.n)||(receipt.date&&date.value!==receipt.date));
  if(!conflict){
   if(receipt.date)date.value=receipt.date;
   if(receipt.n)apply(receipt.n)
  }
  const text=conflict?'Isian awal dipertahankan. Pilih hasil scan untuk menggantinya.':
   receipt.n?'Periksa total, tanggal dan pos.':receipt.options.length?'Pilih nominal atau ketik sendiri.':'Total tidak terbaca. Isi nominal secara manual.';
  const amounts=receipt.options.filter(n=>!receipt.n||n!==read());
  const scan=$('dialog [data-do="scan"]');
  const review=document.createElement('div');
  review.className='scanReview';
  review.innerHTML=`<strong>Hasil scan</strong><p>${text}</p>
   ${amounts.length?'<div class="chips">'+amounts.map(n=>btn('quick:'+n,show(n),'chip')).join('')+'</div>':''}
   ${conflict&&receipt.date&&date.value!==receipt.date?btn('scanDate','Pakai '+dateStr(receipt.date),'link'):''}
   <details><summary>Teks yang terbaca</summary><p>${lines.map(x=>esc(String(x))).join('<br>')}</p></details>`;
  scan.replaceWith(review);
  const pickDate=review.querySelector('[data-do="scanDate"]');
  if(pickDate)pickDate.onclick=()=>{date.value=receipt.date;pickDate.remove()};
  dialog.scrollTop=0
 };
 $('dialog [data-do="receiptManual"]').onclick=()=>fill(null);
 async function scan(source){
  const status=$('#scanStatus');
  screen.querySelectorAll('button').forEach(x=>x.disabled=true);
  status.textContent='Menunggu foto dan membaca struk…';
  try{
   const out=await device('scan',source);
   if(!screen.isConnected||!dialog.open)return;
   if(out.cancelled){status.textContent='';if(previous)previous();return}
   fill(Major.receipt(out.lines||[],today()),out.lines)
  }catch(e){status.textContent=String(e?.message||e)}
  finally{screen.querySelectorAll('button').forEach(x=>x.disabled=false)}
 }
 $('dialog [data-do="cameraReceipt"]').onclick=()=>scan('camera');
 $('dialog [data-do="pickReceipt"]').onclick=()=>scan('photo')
}
function askPiko(){
 if(privacyGate())return;
 const prompts=['Kenapa uangku cepat habis bulan ini?','Berapa jatah hari ini?','Kalau beli sepatu Rp300.000?',...view.pots.filter(p=>p.goal).slice(0,3).map(p=>'Berapa perlu ditabung untuk '+p.name+' dalam 6 bulan?')];
 modal('Tanya Piko',`<section class="pikoScene">${pikoFigure(pikoNight()?'sleep':'ready')}<div class="rest"><h3>Apa yang ingin kamu cek?</h3><p>Aku bisa menghitung dari catatan di HP ini, bahkan saat offline.</p></div></section>
 <div class="promptList">${prompts.map((q,i)=>btn('example:'+i,esc(q),'chip')).join('')}</div>
 <label for="question">Pertanyaanmu</label><input id="question" autocomplete="off" maxlength="180" required placeholder="Berapa belanja minggu ini?">
 <section id="reply" aria-live="polite" hidden></section>`,'Tanya Piko',()=>{
  const input=$('#question'),reply=$('#reply');
  if(!input.value.trim())return;
  const question=input.value;
  function respond(confirmed){
  const answer=Major.answer(question,state,view,today(),confirmed);
  reply.hidden=false;
  reply.innerHTML=`<h3>${esc(answer.title)}</h3><p>${esc(answer.text)}</p><small>Dihitung di HP · Saldo tetap</small>
  ${answer.confirm?btn('confirmPrice','Ya, hitung','btn wide'):''}
  ${profile.enabled&&answer.topic!=='help'?btn('reflect','Tinjau bantuan AI','link wide','smile'):''}`;
  const confirm=$('dialog [data-do="confirmPrice"]');
  if(confirm)confirm.onclick=()=>{if(input.value===question)respond(true)};
  const ai=$('dialog [data-do="reflect"]');
  if(ai)ai.onclick=()=>aiPreview(answer.topic);
  input.blur();reply.scrollIntoView({block:'nearest'})
  }
  respond(false)
 });
 dialog.querySelectorAll('.promptList button').forEach((b,i)=>b.onclick=()=>{
  $('#question').value=prompts[i];$('dialog form').requestSubmit()
 });
 $('#question').oninput=()=>$('#reply').hidden=true
}
function reportTools(){
 return `<div class="reportTools">${btn('askPiko','Tanya Piko','btn soft','smile')}${btn('advanced','Laporan lanjutan','btn','report')}</div>`
}
function compareReport(current=month,prior=shiftMonth(current,-1)){
 if(privacyGate())return;
 const r=Major.monthly(state,view,current,today(),prior);
 const max=Math.max(1,...r.months.flatMap(x=>[x.out,x.income]));
 const changes=rows=>rows.map(x=>`<div class="compareRow"><span>${esc(x.name)}</span><b>${show(x.a)}</b><small>${show(x.b)}</small></div>`).join('')||'<p class="smartNote">Belum ada pengeluaran.</p>';
 const delta=r.out[0]-r.out[1];
 modal('Laporan lanjutan',`<div class="monthPair"><label>Periode<input id="currentMonth" type="month" min="1900-02" max="${today().slice(0,7)}" value="${current}"></label><label>Pembanding<input id="compareMonth" type="month" min="1900-01" max="${shiftMonth(current,-1)}" value="${prior}"></label></div>
 <section class="budgetSummary"><small>Arus bersih · ${periodName(current)}</small><h3>${show(r.net[0])}</h3><p>Pengeluaran ${delta===0?'sama':(delta>0?'naik ':'turun ')+show(Math.abs(delta))} dibanding tanggal 1–${r.cut} pada ${periodName(prior)}.</p></section>
 <div class="barLegend"><span>Uang masuk</span><span>Pengeluaran</span></div>
 <div class="flowChart">${r.months.map(x=>`<button type="button" data-bar="${x.month}" aria-label="${periodName(x.month)}, masuk ${show(x.income)}, keluar ${show(x.out)}" aria-pressed="${x.month===current}"><span><i style="height:${100*x.income/max}%"></i><i style="height:${100*x.out/max}%"></i></span><small>${periodName(x.month).slice(0,3)}</small></button>`).join('')}</div>
 <p class="smartNote" id="barDetail">Ketuk bulan untuk melihat nominal. Grafik mencakup seluruh catatan tiap bulan hingga hari ini.</p>
 <div class="compareRow compareTitle"><b>Ringkasan</b><b>${current}</b><b>${prior}</b></div>
 ${changes(r.summary.slice(0,3).map(([name,a,b])=>({name,a,b})))}
 <h3>Belanja per pos</h3>${changes(r.byPot)}
 <h3>Belanja per dompet</h3>${changes(r.byWallet)}
 <p class="smartNote">Saldo awal, koreksi, pindah pos, dan transfer tidak dihitung dalam arus bersih. Ekspor berisi ringkasan dan ${r.rows.length} transaksi bulan pilihan, termasuk catatan. Simpan di tempat pribadi.</p>
 <div class="reportTools">${btn('xlsx','Excel','btn soft','download')}${btn('pdf','PDF','btn','download')}</div>
 <p role="status" id="exportStatus"></p>`);
 $('#currentMonth').onchange=e=>{if(e.target.value&&e.target.validity.valid)compareReport(e.target.value)};
 $('#compareMonth').onchange=e=>{if(e.target.value&&e.target.validity.valid)compareReport(current,e.target.value)};
 dialog.querySelectorAll('[data-bar]').forEach((el,i)=>el.onclick=()=>{
  const x=r.months[i];
  dialog.querySelectorAll('[data-bar]').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));
  $('#barDetail').textContent=periodName(x.month)+' · Masuk '+show(x.income)+' · Keluar '+show(x.out)
 });
 for(const type of ['pdf','xlsx']){
  $('dialog [data-do="'+type+'"]').onclick=async()=>{
   const status=$('#exportStatus');
   status.textContent='Pilih lokasi penyimpanan…';
   try{
    const result=await device(type,JSON.stringify(Major.exportData(r)));
    status.textContent=result?.cancelled?'Ekspor dibatalkan.':'Laporan '+(type==='xlsx'?'Excel':'PDF')+' tersimpan.'
   }catch(e){status.textContent=String(e?.message||e)}
  }
 }
}
function pinWidget(){
 modal('Pasang widget',`<p class="muted">Pilih ukuran. Widget tidak menampilkan nominal atau nama dompet.</p>
 <div class="budgetMenu">${preference('size:small','Catat cepat','bolt','2 × 2')}${preference('size:medium','Catat dan cek dompet','wallet','4 × 2')}${preference('size:large','Semua pintasan','grid','4 × 4')}</div>
 <p class="smartNote">Versi besar juga membuka Scan struk, Tanya Piko, Smart Budget, dan Laporan.</p>`)
}
document.addEventListener('click',event=>{
 const [action,param]=(event.target.closest('[data-do]')?.dataset.do||'').split(':');
 switch(action){
  case 'appearance':appearance();break;
  case 'whatsNew':news();break;
  case 'skipNews':markNews();break;
  case 'askPiko':askPiko();break;
  case 'advanced':compareReport(page==='report'?month:today().slice(0,7));break;
  case 'pin':pinWidget();break;
  case 'size':deviceAction('pin',param).catch(failure);break;
  case 'scan':scanPage(dialog.open?Number($('#quickPot')?.value||$('dialog .chip[data-pot].active')?.dataset.pot)||undefined:undefined,dialog.open?selectedWallet():1);break
 }
});
// A swipe opens the same editor or confirmation as a tap, never deletes directly.
let swipe=null,ignoreTap=null;
document.addEventListener('pointerdown',e=>{
 const row=e.target.closest('#results .tx[data-do^="detail:"]');
 if(!row||!e.isPrimary||e.button!==0)return;
 swipe={row,x:e.clientX,y:e.clientY,id:e.pointerId};
 row.setPointerCapture(e.pointerId)
});
document.addEventListener('pointermove',e=>{
 if(swipe?.id!==e.pointerId)return;
 const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
 if(Math.abs(dx)<10||Math.abs(dy)>Math.abs(dx))return;
 swipe.row.style.transform='translateX('+Math.max(-62,Math.min(62,dx))+'px)';
 swipe.row.classList.toggle('swipeLeft',dx<0);
 swipe.row.classList.toggle('swipeRight',dx>0)
});
function endSwipe(e){
 if(swipe?.id!==e.pointerId)return;
 const {row,x,y}=swipe;swipe=null;
 row.style.transform='';row.classList.remove('swipeLeft','swipeRight');
 const dx=e.clientX-x;
 if(e.type!=='pointerup'||!row.isConnected||Math.abs(dx)<54||Math.abs(dx)<Math.abs(e.clientY-y)*1.6)return;
 ignoreTap=row;setTimeout(()=>{if(ignoreTap===row)ignoreTap=null},350);
 const i=Number(row.dataset.do.split(':')[1]),entry=state.entries[i];
 if(dx<0)confirmRemoval(i);
 else if(entry.type==='transfer')transferEditor(null,i);
 else transaction(entry.type,null,i)
}
document.addEventListener('pointerup',endSwipe);
document.addEventListener('pointercancel',endSwipe);
document.addEventListener('click',e=>{if(ignoreTap&&ignoreTap.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();ignoreTap=null}},true);
