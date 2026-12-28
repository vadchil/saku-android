'use strict';
const frequencies={day:'Harian',week:'Mingguan',month:'Bulanan'};
const periodLabel=d=>dateStr(d).replace(/ \d{4}$/,'');
function backTo(action,label){
 const header=dialog.firstElementChild;
 header.classList.add('subhead');
 header.insertAdjacentHTML('afterbegin',ib(action,label,'prev'));
 dialog.oncancel=e=>{e.preventDefault();document.querySelector('dialog [data-do="'+action+'"]').click()}
}
async function runSchedules(opening=false){
 if(!state?.rules?.some(r=>Smart.due(r)&&r.next<=today())||conflict||busy||
    (!opening&&(syncBusy||dialog.open||changingAccount||document.hidden)))return;
 busy=true;
 try{
  const next=clone(),n=Smart.post(next,ledger(next),today());
  if(!n)return;
  ledger(next);
  const data=await writeBook(next,cache);
  cache=data;state=next;
  if(!opening){render();refreshWidget()}
  toast('Jadwal berulang diproses')
 }catch{toast('Jadwal belum tersimpan. Coba lagi dari Smart Budget.')}
 finally{busy=false}
}
function budgetStrip(b){
 const alert=b.pending?b.pending+' jadwal tertunda':b.items.some(x=>x.room<0)?'Cek batas pos':b.days+' hari tersisa';
 return `<button type="button" class="smartStrip" data-do="budget">
  <span class="smartEmblem">${ico('calendar',22)}</span>
  <span class="rest"><small>Smart Budget · ${alert}</small>
  <strong>Sisa hari ini ${show(b.daily)}</strong></span>${ico('next',18)}</button>`
}
function budgetPage(){
 if(privacyGate())return;
 const b=Smart.calculate(state,view,today());
 const items=b.items.map(x=>{
  const p=x.p,warning=x.room<0?'Batas atau saldo kurang':x.free===0?'Jatah habis':
   x.runway!==null&&x.runway<b.days-1?'Bisa habis '+periodLabel(Smart.add(today(),x.runway)):'';
  return `<div class="smartRow"><div class="row">${badge(p)}<span class="rest"><b>${esc(p.name)}</b>
  <small>Sisa hari ini ${show(x.daily)}</small></span>${warning?'<span class="warn">'+warning+'</span>':''}</div>
  <small>Terpakai ${show(x.used)}${x.limit===null?' · Tanpa batas tetap':' dari '+show(x.limit)}
  ${x.extra?' · Bawaan '+show(x.extra):''}${x.reserved?' · Tagihan '+show(x.reserved):''}</small></div>`
 }).join('');
 modal('Smart Budget',`<section class="budgetSummary">
  <small>${periodLabel(b.start)} – ${dateStr(b.end)} · ${b.days} hari tersisa</small>
  <h3>${show(b.daily)}</h3><span>Sisa belanja hari ini</span>
  <p>Sisa bebas ${show(b.free)} · Tagihan ${show(b.reserved)}</p></section>
  ${budgetHint(b)}<div class="budgetMenu">${preference('plan','Periode dan batas pos','calendar','Tgl. '+(state.plan?.day||1))}
  ${preference('rules','Transaksi berulang','repeat',b.pending?b.pending+' tertunda':String(state.rules?.length||0))}
  ${b.items.length?preference('simulate','Simulasi belanja','basket'):''}</div>
  <h3>Jatah per pos</h3>${items||'<p class="muted">Tambahkan pos selain tabungan untuk mulai.</p>'}
  <p class="smartNote">Saran harian dibatasi saldo dan batas tiap pos. Tagihan terjadwal disisihkan dulu. Belanja hari ini mengurangi jatah, dan sisanya dibagi ulang besok. Perkiraan waktu habis mengikuti rata-rata belanja di luar jadwal.</p>
  <p class="smartNote">Tabungan dan pindah saldo tidak dihitung sebagai belanja. Batas ini tidak menghalangi pencatatan.</p>`)
}
function planPage(){
 if(privacyGate())return;
 const plan=state.plan||{day:1,carry:false};
 const b=Smart.calculate(state,view,today());
 modal('Periode dan batas pos',`
  <label for="payday">Tanggal mulai setiap bulan</label>
  <select id="payday">${Array.from({length:31},(_,i)=>option(i+1,'Tanggal '+(i+1),plan.day)).join('')}</select>
  <p class="smartNote" id="cycleDates"></p>
  <label class="carryLine"><input id="carry" type="checkbox" ${plan.carry?'checked':''}>Bawa sisa jatah ke periode baru</label>
  <p class="smartNote">Yang diperbarui hanya batas belanja. Saldo tunai tetap. Tanggal 29–31 mengikuti hari terakhir jika bulan lebih pendek.</p>
  <h3 class="limitHeading">Batas tiap periode</h3>
  <p class="smartNote">Kosongkan untuk mengikuti saldo. Perubahan batas memulai ulang bawaan pos itu. Perubahan periode atau opsi bawaan berlaku untuk semua pos.</p>
  ${b.items.map(x=>{
   const old=state.caps?.find(c=>c.id===x.p.id);
   return money(esc(x.p.name),old?.limit||'','cap'+x.p.id).replace('required','')+
    (!hidden&&x.suggestion?btn('suggest:'+x.p.id,'Pakai rata-rata '+rp(x.suggestion),'link suggestion'):'')
  }).join('')}`,'Simpan anggaran',async()=>{
   const day=Number($('#payday').value),carry=$('#carry').checked,next=clone();
   const since=Smart.period(today(),day).start;
   next.plan={day,carry};
   next.caps=b.items.flatMap(({p})=>{
    const limit=read('cap'+p.id),old=state.caps?.find(c=>c.id===p.id);
    if(!limit)return [];
    const keep=old?.limit===limit&&plan.day===day&&plan.carry===carry;
    return [{id:p.id,limit,since:keep?old.since:since}]
   });
   if(await save(next,'Anggaran diperbarui'))budgetPage()
  });
 backTo('budget','Kembali ke Smart Budget');
 function preview(){
  const c=Smart.period(today(),Number($('#payday').value));
  $('#cycleDates').textContent='Periode ini · '+dateStr(c.start)+' – '+dateStr(c.end)
 }
 $('#payday').onchange=preview;preview();
 dialog.querySelectorAll('.suggestion').forEach(el=>el.onclick=()=>{
  const x=b.items.find(v=>v.p.id===Number(el.dataset.do.split(':')[1]));
  $('#cap'+x.p.id).value=num(x.suggestion)
 })
}
function simulate(){
 if(privacyGate())return;
 const b=Smart.calculate(state,view,today());
 if(!b.items.length)return;
 modal('Simulasi belanja',`<p class="muted">Coba nominal tanpa menyimpan transaksi.</p>
 <label for="trialPot">Pos belanja</label><select id="trialPot">${b.items.map(x=>option(x.p.id,x.p.name)).join('')}</select>
 ${money('Rencana belanja')}
 <div id="trial" class="info" role="status"></div>`);
 backTo('budget','Kembali ke Smart Budget');
 function preview(){
  const n=read(),x=b.items.find(x=>x.p.id===Number($('#trialPot').value));
  const trial=Smart.simulate(b,n,x);
  const lines=['Tersedia untuk belanja '+show(trial.free)];
  if(n){
   if(n>x.p.left)lines.push('Saldo pos tidak cukup.');
   else if(trial.shortfall)lines.push('Kurang '+show(trial.shortfall)+' dari dana bebas.');
   else{
    lines.push('Sisa jatah hari ini '+show(Math.max(0,x.daily-n)));
    if(b.days>1)lines.push('Mulai besok '+show(trial.tomorrow)+' per hari');
    if(n>x.daily)lines.push('Melewati saran hari ini.')
   }
  }
  $('#trial').innerHTML=lines.join('<br>')
 }
 $('#amount').addEventListener('input',preview);$('#trialPot').onchange=preview;preview()
}
function ruleList(){
 if(privacyGate())return;
 const rules=state.rules||[];
 const rows=rules.map(r=>{
  const finished=r.end&&r.next>r.end;
  const pending=Smart.due(r)&&r.next<=today();
  const when=finished?'Selesai':r.paused?'Dijeda':(pending?'Tertunda · ':'')+dateStr(r.next);
  const name=hidden?(r.type==='in'?'Uang masuk':'Pengeluaran'):r.note;
  return btn('rule:'+r.rid,badge(view.get(r.id))+
   `<span class="rest"><b>${esc(name)}</b><small>${frequencies[r.freq]} · ${esc(view.get(r.id).name)}${view.wallets.length>1?' · '+esc(walletLabel(view.wallet(r.wallet))):''}</small><small class="${pending?'out':''}">${when}</small></span>
   <b class="${r.type}">${r.type==='in'?'+':'−'}${show(r.n)}</b>`,'tx ruleRow')
 }).join('');
 modal('Transaksi berulang',`<p class="muted">Jadwal dicatat saat Saku aktif atau dibuka kembali, termasuk saat offline. Jika saldo dompet atau pos kurang, jadwal menunggu sampai ada dana.</p>
 ${btn('newRule','Tambah jadwal','btn wide','plus')}
 ${rows||'<p class="info muted">Belum ada jadwal. Coba tambahkan uang saku, tagihan kos, atau langganan.</p>'}
 ${rules.some(r=>Smart.due(r)&&r.next<=today())?btn('processRules','Coba proses lagi','btn soft wide','repeat'):''}`);
 backTo('budget','Kembali ke Smart Budget')
}
function ruleEditor(rid){
 const r=state.rules?.find(x=>x.rid===rid);
 if(rid&&!r)return;
 const finished=r?.end&&r.next>r.end;
 const nextDate=r&&!finished?r.next:today();
 const earliest=r&&r.next<today()&&!finished?r.next:today();
 modal(r?'Kelola jadwal':'Tambah jadwal',`
 <label for="ruleName">Nama transaksi</label>
 <input id="ruleName" type="${hidden?'password':'text'}" autocomplete="off" required maxlength="100" placeholder="Misalnya, iuran kos" value="${esc(r?.note||'')}">
 <label for="ruleType">Jenis</label><select id="ruleType">${option('out','Pengeluaran',r?.type)}${option('in','Uang masuk',r?.type)}</select>
 ${money('Nominal',r?.n)}
 <label for="rulePot">Pos</label><select id="rulePot">${choices(r?.id)}</select>
 ${walletField(r?.wallet)}
 <label for="ruleFreq">Ulangi</label><select id="ruleFreq">${Object.entries(frequencies).map(([k,v])=>option(k,v,r?.freq||'month')).join('')}</select>
 <label for="ruleDate">${r?'Tanggal berikutnya':'Mulai tanggal'}</label>
 <input type="date" id="ruleDate" required min="${earliest}" max="9997-12-31" value="${nextDate}">
 <label for="ruleEnd">Sampai tanggal (opsional)</label>
 <input type="date" id="ruleEnd" max="9997-12-31" value="${finished?'':r?.end||''}">
 <p class="smartNote">Jadwal aktif yang jatuh tempo hari ini langsung dicatat. Perubahan tidak mengubah transaksi lama. Tanggal bulanan menyesuaikan panjang bulan.</p>
 ` ,r?'Simpan perubahan':'Simpan jadwal',()=>{
  const next=clone(),note=$('#ruleName').value.trim(),n=read();
  const start=$('#ruleDate').value,end=$('#ruleEnd').value,freq=$('#ruleFreq').value;
  if(!note||!n)throw Error('Isi nama dan nominal di atas nol.');
  if(end&&end<start)throw Error('Tanggal akhir mendahului tanggal berikutnya.');
  const id=Number($('#rulePot').value);
  const row={id,n,note,wallet:selectedWallet(),type:$('#ruleType').value,freq,next:start,end,paused:!!r?.paused,
   day:r&&r.next===start&&freq===r.freq?r.day:Number(start.slice(-2)),
   rid:rid||Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')};
  if(r)next.rules[next.rules.findIndex(x=>x.rid===rid)]=row;
  else (next.rules??=[]).push(row);
  saveSchedule(next,'Jadwal disimpan')
 });
 backTo('rules','Kembali ke jadwal');
 if(r)$('form').insertAdjacentHTML('beforeend',
  (!finished?btn('pauseRule:'+rid,r.paused?'Lanjutkan dari hari ini':'Jeda jadwal','btn soft wide'):'')+
  (Smart.due(r)?btn('skipRule:'+rid,'Lewati satu kali','link wide'):'')+
  btn('removeRule:'+rid,'Hapus jadwal','btn danger wide'))
}
async function saveSchedule(next,message){
 if(await save(next,message))ruleList()
}
function changeRule(action,rid){
 const next=clone(),r=next.rules.find(x=>x.rid===rid);
 if(!r)return;
 if(action==='pauseRule'){
  r.paused=!r.paused;
  if(!r.paused)r.next=Smart.resume(r,today());
  return saveSchedule(next,r.paused?'Jadwal dijeda':'Jadwal aktif')
 }
 const remove=action==='removeRule';
 modal(remove?'Hapus jadwal?':'Lewati jadwal?',remove?
 '<p>Transaksi yang sudah dicatat tetap ada di Riwayat.</p>':
 '<p>Tanggal '+dateStr(r.next)+' tidak akan dicatat. Jadwal berikutnya tetap berjalan.</p>',
 remove?'Hapus jadwal':'Lewati satu kali',()=>{
  if(remove)next.rules=next.rules.filter(x=>x.rid!==rid);
  else r.next=Smart.following(r);
  saveSchedule(next,remove?'Jadwal dihapus':'Jadwal dilewati')
 });
 backTo('rules','Kembali ke jadwal')
}
document.addEventListener('click',async e=>{
 const [action,rid]=(e.target.closest('[data-do]')?.dataset.do||'').split(':');
 switch(action){
 case 'budget':budgetPage();break;
 case 'plan':planPage();break;
 case 'simulate':simulate();break;
 case 'rules':ruleList();break;
 case 'newRule':case 'rule':ruleEditor(rid);break;
 case 'pauseRule':case 'removeRule':case 'skipRule':changeRule(action,rid);break;
 case 'processRules':
  await runSchedules(true);
  if(dialog.open){render();refreshWidget();ruleList()}
  break
 }
});
