'use strict';
let stillPiko=false;
try{stillPiko=localStorage.getItem('saku.piko.still')==='1'}catch{}
document.body.classList.toggle('pikoStill',stillPiko);
const pikoIcons={days:'calendar',goal:'pig',budget:'wallet'};
const pikoNight=()=>new Date().getHours()>=21||new Date().getHours()<5;
function pikoFigure(mood){
 return `<span aria-hidden="true" class="pikoArt ${mood}">${$('#pikoArt').innerHTML}
 <i></i><i></i><i></i></span>`
}
// Each successful save or sync replaces the book object.
const pikoSnapshots=new WeakMap();
function pikoData(book=state,balances=view){
 const now=today(),cached=pikoSnapshots.get(book);
 if(cached?.date===now)return cached.summary;
 const summary=Piko.summary(book,balances,now);
 pikoSnapshots.set(book,{date:now,summary});
 return summary
}
function pikoMood(info){
 if(pikoNight())return 'sleep';
 if(info?.low)return 'alert';
 if(info?.awards.some(a=>a.date===today()))return 'cheer';
 return 'ready'
}
function pikoLine(info){
 if(!info)return 'Insight dan pencapaian disembunyikan dalam mode privasi.';
 if(info.change){
  const x=info.change;
  const direction=x.delta===0?'relatif stabil':(x.delta>0?'naik ':'turun ')+num(Math.abs(x.delta))+'%';
  return 'Belanja di '+x.name+' '+direction+' dalam 7 hari terakhir dibanding 7 hari sebelumnya.'
 }
 if(info.goal.closest&&info.goal.closest.percent>0){
  const g=info.goal.closest;
  return g.percent>=100?'Tabungan '+g.name+' sudah mencapai target!':'Tabungan '+g.name+' sudah '+g.percent+'% dari targetmu.'
 }
 const days=info.days.week.filter(x=>x.marked).length;
 return days?'Kamu mencatat sendiri di '+days+' dari 7 hari terakhir.':'Mulai dari satu catatan uang masuk atau belanja. Aku akan menemani dari sini.'
}
function pikoPrompt(){
 const info=hidden?null:pikoData();
 const when=month===today().slice(0,7)?'Bersama Piko':'Piko hari ini';
 return btn('piko',pikoFigure(pikoMood(info))+
  `<span class="rest"><strong>${when}</strong><span>${esc(pikoLine(info))}</span><small>${info?info.count+' dari 3 lencana · ':''}Lihat pencapaian</small></span>${ico('next',18)}`,'pikoPrompt')
}
function budgetHint(b){
 const low=!hidden&&Piko.warning(b);
 if(!low)return '';
 const used=low.reserved?'terpakai atau disisihkan untuk tagihan':'terpakai';
 return `<div class="pikoCaution">${pikoFigure('alert')}<span class="rest"><strong>${esc(low.name)}</strong>
 <span>${low.percent}% jatah ${used}. Coba simulasi dulu kalau mau belanja lagi.</span></span></div>`
}
function pikoToast(before,oldView){
 if(!before||hidden)return;
 try{
  const reaction=Piko.reaction(pikoData(before,oldView),pikoData());
  if(!reaction)return;
  const bar=$('#toast');
  const content=document.createElement('span');
  content.className='pikoMessage';
  const line=document.createElement('span');
  line.textContent=reaction.text;
  content.append(line);
  if(bar.firstChild?.nodeType===3){
   const note=document.createElement('small');note.textContent=bar.firstChild.textContent;content.append(note);bar.firstChild.remove()
  }
  bar.prepend(content);bar.insertAdjacentHTML('afterbegin',pikoFigure(reaction.mood));
  bar.classList.add('withPiko')
 }catch{/* Keep the normal save confirmation if visual feedback is unavailable. */}
}
function pikoWeek(days){
 const marked=days.week.filter(x=>x.marked).length;
 return `<div class="pikoWeek"><div class="split"><h3>7 hari terakhir</h3><small>${marked} hari tercatat</small></div>
 <div class="pikoDays">${days.week.map(x=>`<span class="${x.marked?'done':''}" aria-label="${dateStr(x.date)}, ${x.marked?'tercatat':'belum ada catatan'}">
 <small>${new Date(x.date+'T12:00').toLocaleDateString('id-ID',{weekday:'short'})}</small>
 <b>${x.marked?ico('check',19):Number(x.date.slice(-2))}</b></span>`).join('')}</div>
 <p class="smartNote">Saat ini ${days.current} hari berturut-turut. Rekor kamu ${days.best} hari.</p></div>`
}
function awardRow(a,info){
 const completed=!!a.date;
 const progress={
  days:info.days.current+' dari 7 hari',
  goal:info.goal.closest?a.percent+'% dari target terdekat':'Buat target tabungan pertamamu',
  budget:info.budget.active?a.percent+'% periode berjalan':'Atur batas belanja di Smart Budget'
 };
 return btn('award:'+a.key,`<span class="pikoMedal ${a.key}">${ico(pikoIcons[a.key],23)}</span>
 <span class="rest"><b>${a.title}</b><small>${completed?'Diraih · '+dateStr(a.date):progress[a.key]}</small>
 ${completed?'':'<span class="pikoTrack"><i style="width:'+a.percent+'%"></i></span>'}</span>${ico('next',17)}`,'pikoAward '+(completed?'earned':'pending'))
}
function showPiko(){
 const info=hidden?null:pikoData(),x=info?.change;
 const range=x?periodLabel(x.first)+' – '+periodLabel(Smart.add(x.middle,-1))+' dibanding '+periodLabel(x.middle)+' – '+dateStr(today()):'';
 modal('Bersama Piko',`
 <section data-date="${today()}" class="pikoScene ${pikoNight()?'night':''}">${pikoFigure(pikoMood(info))}
 <div class="rest"><small>${pikoNight()?'Selamat beristirahat':'Kabar minggu ini'}</small><p>${esc(pikoLine(info))}</p></div></section>
 ${info?`
 ${x?`<details class="pikoCompare"><summary>Lihat perbandingan</summary><small>${range}</small>
 <p>${show(x.before)} → ${show(x.after)}</p><p class="smartNote">Dari pos yang punya pengeluaran di kedua minggu, Piko memilih selisih rupiah terbesar.</p></details>`:''}
 ${info.low?btn('budget','Cek jatah '+esc(info.low.name),'link wide','calendar'):''}
 ${pikoWeek(info.days)}
 <div class="split"><h3>Pencapaian</h3><small>${info.count} dari 3</small></div>
 ${info.awards.map(a=>awardRow(a,info)).join('')}
 <p class="smartNote">Dihitung di HP dari catatan, target, dan batas yang ada. Jika kamu mengubahnya, pencapaian ikut diperbarui.</p>`:
 '<p class="smartNote">Untuk melihat progres, tampilkan nominal dari Ringkasan.</p>'}
 ${btn('askPiko','Tanya Piko','btn soft wide','smile')}
 <label class="carryLine pikoMotion"><input type="checkbox" id="pikoMotion" ${stillPiko?'':'checked'}>Animasi Piko</label>
 <small>Pengaturan kurangi gerakan di perangkat tetap berlaku.</small>`);
 $('#pikoMotion').onchange=e=>{
  stillPiko=!e.target.checked;
  document.body.classList.toggle('pikoStill',stillPiko);
  try{localStorage.setItem('saku.piko.still',stillPiko?'1':'0')}catch{$('form .error').textContent='Pilihan ini berlaku selama Saku terbuka.'}
 }
}
function awardDetail(key){
 if(hidden)return;
 const info=pikoData(),a=info.awards.find(x=>x.key===key);
 if(!a)return;
 const guide={
  days:'Catat uang masuk atau belanja sendiri selama 7 hari berturut-turut. Satu hari dihitung sekali. Jadwal otomatis, transfer, dan pindah saldo tidak dihitung.',
  goal:'Capai nilai target satu pos tabungan. Riwayatnya tetap dihitung setelah uang dipakai selama pos dan target itu masih ada.',
  budget:'Selesaikan satu periode Smart Budget dengan belanja di pos berbatas. Semua pos yang diberi batas harus sesuai jatah, termasuk bawaan. Periode kosong tidak dihitung.'
 };
 const action={days:['history','Lihat riwayat'],goal:['goal','Buat target'],budget:['budget','Buka Smart Budget']};
 if(info.goal.closest)action.goal=['pot:'+info.goal.closest.id,'Lihat target'];
 const [cmd,label]=action[key];
 modal('Pencapaian',`<section class="pikoPrize ${a.date?'earned':''}">${pikoFigure(a.date?'cheer':pikoMood(info))}
 <h2>${a.title}</h2><p>${a.date?'Diraih pada '+dateStr(a.date,true):'Masih dalam perjalanan'}</p></section>
 <p class="pikoGuide">${guide[key]}</p>${btn(cmd,label,'btn wide')}`);
 backTo('piko','Kembali ke Piko')
}
function hidePikoToast(){
 const bar=$('#toast'),message=bar.querySelector('.pikoMessage');
 if(!message)return;
 bar.querySelector('.pikoArt')?.remove();
 message.replaceWith(message.querySelector('small')?.textContent||'Tersimpan');
 bar.classList.remove('withPiko')
}
function refreshPikoClock(){
 const prompt=$('.pikoPrompt');
 if(prompt&&!!prompt.querySelector('.sleep')!==pikoNight())prompt.outerHTML=pikoPrompt();
 // Only the weekly dashboard owns the clock. Other dialogs share its artwork.
 const scene=dialog.querySelector('.pikoScene[data-date]');
 if(dialog.open&&scene&&scene.dataset.date!==today()){showPiko();return}
 if(dialog.open&&scene&&scene.classList.contains('night')!==pikoNight()){
  scene.classList.toggle('night',pikoNight());
  scene.querySelector('.pikoArt').outerHTML=pikoFigure(pikoMood(hidden?null:pikoData()));
  scene.querySelector('small').textContent=pikoNight()?'Selamat beristirahat':'Kabar minggu ini'
 }
}
document.addEventListener('click',e=>{
 const [action,key]=(e.target.closest('[data-do]')?.dataset.do||'').split(':');
 if(action==='piko')showPiko();
 if(action==='award')awardDetail(key)
});
