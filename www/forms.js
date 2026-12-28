'use strict';
function modal(title,html,submit,onSave){
 dialog.oncancel=null;delete dialog.dataset.protect;
 dialog.innerHTML=`<div class="split"><h2 id="title">${esc(title)}</h2>${ib('close','Tutup','close')}</div><form>${html}<p class="error" role="alert"></p>${submit?`<button class="btn wide" type="submit">${submit}</button>`:''}</form>`;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
 $('form').onsubmit=e=>{e.preventDefault();try{onSave?.()}catch(err){$('form .error').textContent=err.message}};
 dialog.querySelectorAll('.money input').forEach(el=>el.addEventListener('input',()=>{let v=el.value.replace(/\D/g,'').slice(0,12);el.value=v?num(+v):''}));
}
const money=(label,n='',id='amount')=>`<label for="${id}">${label}</label><div class="money"><span>Rp</span><input id="${id}" type="${hidden?'password':'text'}" required inputmode="numeric" placeholder="0" autocomplete="off" value="${n===''?'':num(n)}"></div>`;
const read=(id='amount')=>Number($('#'+id).value.replaceAll('.',''));
const clone=()=>JSON.parse(JSON.stringify(state));
// Keep the live form and its handlers in memory only, for the active account.
function suspendForm(){
 const nodes=[...dialog.childNodes],cancel=dialog.oncancel,guard=dialog.dataset.protect;
 const fields=dialog.querySelector('.entryFields'),offset=fields?.scrollTop;
 const scroll=dialog.scrollTop;
 const draft=FormDraft.capture(dialog,profile.uid,cache);
 return ()=>{
  if(!draft.valid(profile.uid,cache)){dialog.close();return false}
  dialog.replaceChildren(...nodes);
  draft.restore(dialog);
  dialog.oncancel=cancel;
  if(guard)dialog.dataset.protect=guard;else delete dialog.dataset.protect;
  dialog.scrollTop=scroll;
  if(fields)fields.scrollTop=offset;
  return true
 }
}
function handleDialogBack(callback){
 dialog.dataset.protect='true';
 dialog.oncancel=e=>{e.preventDefault();callback()}
}
function cancelLayer(){
 if(busy)return;
 if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close()
}
function protectTransaction(){
 const form=dialog.querySelector('form');
 const snapshot=()=>FormDraft.signature(form);
 const initial=snapshot();
 handleDialogBack(()=>{
  if(initial===snapshot()){dialog.close();return}
  const resume=suspendForm();
  modal('Buang perubahan?',`<p>Transaksi ini belum disimpan.</p>
   ${btn('resumeDraft','Lanjut mengisi','btn wide')}
   ${btn('discardDraft','Buang perubahan','btn danger wide')}`);
  handleDialogBack(resume);
  dialog.querySelector('[data-do="resumeDraft"]').onclick=resume;
  dialog.querySelector('[data-do="discardDraft"]').onclick=()=>dialog.close()
 })
}
function quickExpense(){
 if(hidden){transaction('out',Daily.quickPot(view.pots,state.entries));return}
 let selected=Daily.quickPot(view.pots,state.entries);
 modal('Catat cepat',`<p class="muted">Hari ini · ${dateStr(today())}</p>
 ${walletField()}
 <label for="quickPot">Ambil dari pos</label>
 <select id="quickPot">${choices(selected)}</select>
 <p class="quickHint">Ketuk untuk menyimpan.</p>
 <div class="quickAmounts"></div>
 <div class="entryOptions">${btn('scan','Scan struk','btn soft','scan')}${btn('fullExpense','Isi manual','btn soft','plus')}</div>`);
 const renderAmounts=()=>{
  const p=view.get(selected),available=Math.min(p.left,view.wallet(selectedWallet()).left);
  const amounts=[2000,5000,10000,15000,20000,50000];
  $('.quickAmounts').innerHTML=amounts.map(n=>
    `<button type="button" class="btn soft" data-cost="${n}" ${n>available?'disabled':''}>${rp(n)}</button>`).join('');
  $('.quickHint').textContent=available<amounts[0]?'Pilih pos lain atau isi manual.':'Ketuk untuk menyimpan.'
 };
 renderAmounts();
 if($('#walletId'))$('#walletId').onchange=renderAmounts;
 $('#quickPot').onchange=e=>{selected=Number(e.target.value);renderAmounts()};
 $('[data-do="fullExpense"]').onclick=()=>transaction('out',selected,undefined,null,selectedWallet());
 $('.quickAmounts').onclick=e=>{
  const b=e.target.closest('[data-cost]');
  if(!b||b.disabled||busy)return;
  const n=Number(b.dataset.cost),next=clone();
  next.entries.push({type:'out',wallet:selectedWallet(),id:selected,n,date:today(),note:''});
  save(next,'Pengeluaran dicatat',false,true)
 }
}
function transaction(type,id,index,destination,wid=1,date=today()){
 if(type==='move'&&view.pots.length<2){toast('Tambahkan pos kedua dulu.');return}
 const prev=state.entries[index];
 if(prev?.correction){checkWallet(prev.wallet??1);return}
 if(prev&&(view.get(prev.id).archived||view.get(prev.to)?.archived)){modal('Pos diarsipkan','Pulihkan pos di Pengaturan sebelum mengedit transaksi ini.');return}
 if(prev&&view.wallet(prev.wallet).archived){modal('Dompet diarsipkan','Pulihkan dompet ini dulu.');return}
 const editing=!!prev,move=type==='move',out=type==='out';
 let chosen=prev?.id||id||view.pots[0].id;
 let title=move?'Pindah saldo':out?'Catat pengeluaran':'Tambah uang';
 modal(prev?.correction?'Edit koreksi':editing?'Edit transaksi':title,`
 <div class="entryFields">
 ${out&&!editing&&!hidden?btn('scan','Scan struk','link','scan'):''}
 ${money('Nominal',prev?.n)}
 <div class="chips" ${hidden?'hidden':''}>${[5000,10000,15000,20000,50000].map(n=>btn('quick:'+n,num(n),'chip')).join('')}</div>
 <label>${move?'Dari pos':'Pos anggaran'}</label><div id="choice"></div>
 ${move?'':walletField(prev?.wallet??wid)}
 ${move?'<label for="to">Ke pos</label><select id="to"></select>':''}
 <div class="info" id="balance"></div>
 <label for="note">Catatan <span class="muted">(opsional)</span></label>
 <input id="note" type="${hidden?'password':'text'}" autocomplete="off" maxlength="100" placeholder="${move?'Misalnya, sisihkan untuk tabungan':out?'Misalnya, es teh':'Misalnya, uang saku'}" value="${esc(prev?.note||'')}">
 <label for="date">Tanggal</label><input id="date" required type="date" max="${today()}" value="${prev?.date||date}"></div>`,editing?'Simpan perubahan':move?'Pindahkan saldo':out?'Simpan pengeluaran':'Simpan uang masuk',()=>{
  let next=clone(),n=read();if(!n)throw Error('Isi nominal lebih dari Rp0.');
  let data={type,n,id:chosen,date:$('#date').value,note:$('#note').value.trim()};
  if(move)data.to=+$('#to').value;else data.wallet=selectedWallet();
  if(editing)next.entries[index]={...prev,...data,key:prev.key};else next.entries.push(data);
  save(next,editing?'Perubahan disimpan':move?'Saldo dipindahkan':out?'Pengeluaran dicatat':'Uang ditambahkan',false,true);
 });
 function update(){
  let p=view.get(chosen),n=read(),before=p.left;
  if(prev?.id===chosen)before+=['in','opening'].includes(prev.type)?-prev.n:prev.n;
  if(prev?.to===chosen)before-=prev.n;
  let after=before+(out||move?-n:n);
  if(!move&&$('#walletId')){
   const wallet=view.wallet(selectedWallet());
   const balance=wallet.left+(prev&&(prev.wallet??1)===wallet.id?(out?prev.n:-prev.n):0);
   if(out&&balance<n){$('#balance').textContent='Saldo dompet kurang '+rp(n-balance)+'.';return}
  }
  let bad=after<0;
  $('#balance').innerHTML=bad?`<span class="out">Kurang ${rp(-after)} di pos ${esc(potLabel(p))}. Pilih pos lain atau pindahkan saldo dulu.</span>`:`${n?'Sisa setelah disimpan':'Saldo pos'} <b>${rp(after)}</b>${out&&n&&after<=.2*(before+p.spent)?'<br><span class="out">Saldo pos ini tinggal sedikit.</span>':''}`;
 }
 function choose(){
  $('#choice').innerHTML=view.pots.map(p=>`<button type="button" data-pot="${p.id}" class="chip ${p.id===chosen?'active':''}" aria-pressed="${p.id===chosen}">${ico(hidden?'wallet':p.icon,18)}${esc(potLabel(p))}</button>`).join('');
  if(move)$('#to').innerHTML=choices(prev?.to||destination,chosen);
  update()
 }
 $('#choice').onclick=e=>{let b=e.target.closest('[data-pot]');if(b){chosen=+b.dataset.pot;choose()}};
 if($('#walletId'))$('#walletId').onchange=update;
 $('#amount').addEventListener('input',update);choose();protectTransaction();
 if(matchMedia('(min-width:801px)').matches)$('#amount').focus()
}
function pot(id,goalMode=false){
 if(privacyGate())return;
 let p=view.get(id),exists=!!p;
 const icons={other:'Lain-lain',pig:'Tabungan',basket:'Belanja',coffee:'Jajan',bus:'Transportasi',heart:'Kesehatan',bag:'Tas',home:'Rumah',book:'Pendidikan',food:'Makan',bike:'Sepeda',gift:'Hadiah',game:'Hiburan',smile:'Hobi',phone:'Pulsa',bank:'Bank',cash:'Uang'};
 modal(exists?'Kelola pos':goalMode?'Target tabungan':'Tambah pos',`${exists?`<div class="split info"><b>Sisa ${rp(p.left)}</b>${p.goal?btn('fund:'+id,'Sisihkan uang','link','pig'):btn('out:'+id,'Catat belanja','link','plus')}</div>`:''}
 <label for="name">Nama pos</label><input id="name" maxlength="32" required placeholder="Misalnya, Tabungan" value="${esc(p?.name||'')}">
 <label for="icon">Ikon</label><select id="icon">${Object.entries(icons).map(([k,v])=>option(k,v,p?.icon||'pig')).join('')}</select>
 <div class="hueLine"><label for="potColor">Warna pos</label><input type="color" id="potColor" value="${p?.color||'#158158'}">${btn('resetHue','Otomatis','link')}</div>
 ${money('Saldo awal',p?.start||0)}
 ${view.wallet(p?.wallet).archived?'<p class="smartNote">Saldo awal ada di dompet arsip. Pulihkan dompet untuk mengubahnya.</p>':walletField(p?.wallet,'Dompet saldo awal')}
 ${money(goalMode?'Target tabungan':'Target tabungan (opsional)',p?.goal||'','goal').replace('required',goalMode?'required':'')}
 <p class="muted">${goalMode?'Misalnya Rp500.000 untuk beli sepatu.':'Isi target jika pos ini untuk menabung.'}</p>
 <p class="muted" style="margin-top:9px">Saldo awal menambah total saldo. Untuk membagi uang yang sudah ada, ${exists?'gunakan Pindah saldo.':'isi Rp0, lalu pilih Pindah saldo.'}</p>
 ${exists?`<div class="actions">${p.goal?btn('out:'+id,'Gunakan','link','cash'):''}${btn('move:'+id,'Pindah saldo','link','move')}${btn('entries:'+id,'Riwayat pos','link','history')}</div>`:''}`,exists?'Simpan perubahan':'Buat pos',()=>{
  let next=clone(),name=$('#name').value.trim();if(!name)throw Error('Masukkan nama pos.');
  let goal=read('goal');if(goalMode&&!goal)throw Error('Isi target di atas Rp0.');let data={name,icon:$('#icon').value,start:read(),goal,wallet:view.wallet(p?.wallet).archived?p.wallet:selectedWallet()};
  if(chosenHue)data.color=chosenHue;
  if(exists&&!chosenHue)delete next.pots.find(row=>row.id===id).color;
  if(exists)Object.assign(next.pots.find(p=>p.id===id),data);
  else next.pots.push({...data,date:today(),id:Books.potId(next.pots)});
  save(next,exists?'Pos diperbarui':'Pos dibuat');
 });
 let chosenHue=p?.color;
 const autoHue=()=>{if(!chosenHue)$('#potColor').value=(colors[$('#icon').value]||colors.bus)[2]};
 autoHue();$('#icon').onchange=autoHue;
 $('#potColor').oninput=e=>{chosenHue=e.target.value};
 $('[data-do="resetHue"]').onclick=()=>{chosenHue=null;autoHue()};
 if(exists&&view.pots.length>1){
  const archive=state.entries.some(e=>e.id===id||e.to===id);
  $('form').insertAdjacentHTML('beforeend',btn('remove:'+id,archive?'Arsipkan pos':'Hapus pos','btn danger wide'))
 }
}
function checkWallet(wid=1){
 if(privacyGate())return;
 const options=view.pots.slice().sort((a,b)=>Number(!!a.goal)-Number(!!b.goal));
 modal('Cek dompet',`${walletField(wid)}
 <p class="info">Saldo tercatat <b id="checkedBalance"></b></p>
 ${money('Saldo sebenarnya')}
 <div id="checkResult" class="info"></div>
 <section id="adjust" hidden>
  <label for="from">Pos untuk selisih</label>
  <select id="from">${options.map(p=>option(p.id,p.name+' · '+rp(p.left)+(p.goal?' · Tabungan':''),options[0].id)).join('')}</select>
  <div id="morePots"></div><div id="explain" class="info" aria-live="polite"></div>
  <label class="carryLine" id="approveLine" hidden><input id="allowSavings" type="checkbox">Izinkan pemakaian tabungan untuk koreksi ini</label>
  <small>Koreksi mengubah saldo dan dicatat terpisah dari belanja.</small>
 </section>`,'Cek saldo',()=>{
  const wallet=selectedWallet();
  if(read()===view.wallet(wallet).left){dialog.close();toast('Saldo sudah cocok');return}
  const next=clone();
  adjust(next,read(),+$('#from').value,today(),wallet,extras(),$('#allowSavings').checked);
  save(next,'Koreksi tersimpan',false,true)
 });
 const extras=()=>[...dialog.querySelectorAll('[data-extra]:checked')].map(x=>Number(x.dataset.extra));
 const submit=dialog.querySelector('[type=submit]');
 function preview(reset=false){
  const wid=selectedWallet(),id=+$('#from').value,actual=read();
  $('#checkedBalance').textContent=rp(view.wallet(wid).left);
  if(reset)$('#morePots').replaceChildren();
  $('#allowSavings').checked=false;
  const plan=correctionPlan(view,actual,[id,...extras()],wid);
  const {diff,remaining,allocations}=plan;
  const filled=$('#amount').value!=='';
  $('#adjust').hidden=!filled||!diff;
  $('#checkResult').textContent=!filled?'':!diff?'Saldo sudah cocok.':(diff>0?'Uang lebih ':'Uang kurang ')+rp(Math.abs(diff));
  submit.textContent=filled?(diff?'Simpan koreksi':'Selesai'):'Cek saldo';
  submit.disabled=false;
  if(!filled||!diff)return;
  if(reset&&remaining){
   $('#morePots').innerHTML='<p>Pilih pos tambahan</p>'+options.filter(p=>p.id!==id&&p.left>0).map(p=>
    `<label class="carryLine"><input type="checkbox" data-extra="${p.id}">${esc(potLabel(p))} · ${rp(p.left)}${p.goal?' · Tabungan':''}</label>`).join('')
  }
  const needsApproval=diff<0&&allocations.some(x=>view.get(x.id).goal);
  $('#approveLine').hidden=!needsApproval;
  $('#explain').innerHTML=allocations.map(x=>`<div class="split"><span>${esc(view.get(x.id).name)}</span><b>${diff>0?'+':'−'}${rp(x.n)}</b></div>`).join('')+
   (remaining?'<strong class="out">Belum dialokasikan '+rp(remaining)+'</strong>':'');
  const available=()=>{submit.disabled=!!remaining||(needsApproval&&!$('#allowSavings').checked)};
  $('#allowSavings').onchange=available;
  available()
 }
 $('#amount').addEventListener('input',()=>preview(true));
 $('#from').onchange=()=>preview(true);
 $('#morePots').onchange=()=>preview();
 if($('#walletId'))$('#walletId').onchange=()=>{$('#amount').value='';preview(true)};
 preview(true)
}
function detail(i){
 let e=state.entries[i];
 if(e.type==='transfer')return transferDetail(e,i);
 modal(e.correction?'Koreksi dompet':e.type==='opening'?'Saldo awal':e.type==='out'?'Pengeluaran':e.type==='in'?'Uang masuk':'Pindah saldo',`<div class="info"><h2>${rp(e.n)}</h2>${esc(potLabel(view.get(e.id)))}${e.type==='move'?' ke '+esc(potLabel(view.get(e.to))):' · '+esc(walletLabel(view.wallet(e.wallet)))}<p class="muted">${dateStr(e.date,true)}</p><p>${hidden&&e.note?'Catatan disamarkan':esc(e.note)}</p></div>${e.correction?btn('edit:'+i,'Cek ulang saldo','btn wide'):btn('edit:'+i,'Edit transaksi','btn wide')}${btn('delete:'+i,'Hapus transaksi','btn danger wide')}`)
}
function preference(action,label,icon,extra=''){
 return btn(action,`<span class="prefIcon">${ico(icon,22)}</span><span class="rest">${label}</span>${extra?'<small>'+esc(extra)+'</small>':''}${ico('next',17)}`,'pref')
}
async function securitySettings(){
 const title='Privasi dan keamanan';
 subSettings(title,'<p class="muted">Memeriksa kunci layar…</p>');
 const form=dialog.querySelector('form');
 let status;
 try{status=await device('lockStatus')}catch(e){if(form.isConnected)failure(e);return}
 if(!form.isConnected||!dialog.open)return;
 const active=status?.enabled===true;
 subSettings(title,`<section class="securityBlock">
 <h3>${ico('lock')} Kunci aplikasi</h3>
 <p class="muted">${status?.secure?'Gunakan sidik jari atau kunci layar Android saat membuka dan kembali ke Saku.':'Atur PIN, pola, atau sandi layar di pengaturan Android terlebih dahulu.'}</p>
 <p class="muted">Saat aktif, tangkapan layar diblokir. Semua orang yang dapat membuka kunci HP ini juga bisa membuka Saku.</p>
 ${btn('lockToggle',active?'Nonaktifkan kunci':'Aktifkan kunci',active?'btn soft wide':'btn wide','lock')}
 </section>
 <section class="securityBlock"><h3>${ico(hidden?'hide':'eye')} Mode privasi</h3>
 <p class="muted">Menyamarkan nominal, nama pos, nama dompet dan catatan. Tanggal dan jenis transaksi masih terlihat di riwayat. Gunakan kunci aplikasi untuk membatasi akses.</p>
 ${btn('privacyToggle',hidden?'Tampilkan nominal':'Sembunyikan nominal','btn soft wide')}
 </section>`);
 const button=$('[data-do="lockToggle"]');
 button.disabled=!status?.secure;
 button.onclick=async()=>{
  button.disabled=true;
  try{
   const result=await device('lockChange',String(!active));
   if(!button.isConnected)return;
   if(result?.enabled!==!active)throw Error('Kunci aplikasi belum berubah.');
   await securitySettings()
  }catch(err){if(button.isConnected){button.disabled=false;failure(err)}}
 };
 $('[data-do="privacyToggle"]').onclick=()=>{togglePrivacy();securitySettings()}
}
function settings(){
 modal('Pengaturan',`<div class="preferences">
 <h3>Anggaran</h3><div>${preference('wallets','Dompet','wallet')}${preference('budget','Smart Budget','report')}${preference('rules','Transaksi berulang','repeat')}${preference('managePots','Saldo awal dan pos','grid')}${preference('reminder','Pengingat harian','bell')}</div>

 <h3>Akun dan data</h3><div>${preference('security','Privasi dan keamanan','lock')}${preference('account','Akun','person',syncText())}${preference('backups','Cadangkan atau pulihkan','history')}</div>
 <h3>Aplikasi</h3><div>${preference('appearance','Tampilan dan getaran','settings')}${preference('whatsNew','Yang baru di Saku','gift','2.3.1')}${preference('piko','Bersama Piko','heart')}${preference('pin','Pasang widget','home')}${preference('tutorial','Ulangi panduan','book')}${profile.enabled?preference('updates','Pembaruan','download',updater.rowText()):''}</div></div>`);
 device('status').then(s=>{
  const row=$('.pref[data-do="reminder"]');
  if(row)row.outerHTML=preference('reminder','Pengingat harian','bell',s.time||'Nonaktif')
 }).catch(()=>{})
}
function subSettings(title,body){
 modal(title,body);
 const header=dialog.firstElementChild;
 header.classList.add('subhead');
 header.insertAdjacentHTML('afterbegin',ib('settings','Kembali ke pengaturan','prev'));
 dialog.oncancel=e=>{e.preventDefault();settings()}
}
function managePots(){
 if(privacyGate())return;
 const archived=view.all.filter(p=>p.archived);
 subSettings('Saldo awal dan pos',`<p class="muted">Ketuk pos untuk mengubah nama atau saldo awal.</p>
 ${view.pots.map(p=>btn('pot:'+p.id,badge(p)+`<span class="rest">${esc(potLabel(p))}</span><b>${show(p.start)}</b>`,'tx')).join('')}
 ${btn('add','Tambah pos','btn soft wide','plus')}
 ${archived.length?'<h3>Arsip pos</h3>':''}
 ${archived.map(p=>btn('restorePot:'+p.id,'Pulihkan '+esc(potLabel(p)),'btn soft wide')).join('')}`)
}
function backups(){
 if(privacyGate())return;
 subSettings('Cadangan data',`<p>Periksa perbedaan sebelum mengganti buku.</p>
 <p class="muted info">JSON memuat saldo, pos, dompet, jadwal dan semua transaksi beserta catatan. File tidak dienkripsi.</p>
 ${btn('export','Simpan cadangan','btn wide','share')}${btn('import','Pulihkan dari file','btn soft wide','history')}`)
}
function confirmRemoval(id){modal('Hapus transaksi?','<p>Saldo pos akan dihitung ulang tanpa transaksi '+rp(state.entries[id].n)+' ini.</p>','Ya, hapus',()=>{let next=clone();next.entries.splice(id,1);save(next,'Transaksi dihapus',false,true)})}
Actions.register('calendar home report history entries eye security close out in move quick detail edit delete pot add remove check settings backups managePots filter fund goal reminder export import notifications test',({action:act,value,button})=>{
 const id=Number(value);
 switch(act){
 case 'calendar':case 'home':case 'report':case 'history':case 'entries':
  if(act==='history'&&page==='history'){scrollTo(0,0);break}
  if(page==='history')historyY=scrollY;
  if(act==='entries'||(act==='history'&&!button.closest('nav'))){
   clearSearch();filter='all';potFilter=id||0
  }
  page=act==='entries'?'history':act;
  dialog.close();render();scrollTo(0,page==='history'?historyY:0);break;
 case 'eye':togglePrivacy();break;
 case 'security':securitySettings();break;
 case 'close':if(dialog.dataset.protect)cancelLayer();else dialog.close();break;
 case 'out':if(id)transaction(act,id);else quickExpense();break;
 case 'in':case 'move':transaction(act,id);break;
 case 'quick':$('#amount').value=num(id);$('#amount').dispatchEvent(new Event('input'));break;
 case 'detail':detail(id);break;
 case 'edit':transaction(state.entries[id].type,null,id);break;
 case 'delete':confirmRemoval(id);break;
 case 'pot':case 'add':pot(id);break;
 case 'remove':retire(id);break;
 case 'check':checkWallet();break;
 case 'settings':settings();break;
 case 'backups':backups();break;
 case 'managePots':managePots();break;
 case 'filter':filter=value;historyWindow=null;render();break;
 case 'fund':if(view.pots.length===1)transaction('in',id);else transaction('move',view.pots.find(p=>p.id!==id&&p.left)?.id||view.pots.find(p=>p.id!==id).id,null,id);break;
 case 'goal':pot(0,true);break;
 case 'reminder':reminder().catch(failure);break;
 case 'export':case 'import':case 'notifications':case 'test':deviceAction(act).catch(failure);break;
 }
});
dialog.onclick=e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.x<r.left||e.x>r.right||e.y<r.top||e.y>r.bottom){if(dialog.dataset.protect)cancelLayer();else dialog.close()}}};
