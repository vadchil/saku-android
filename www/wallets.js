'use strict';
const walletKinds={cash:'Tunai',bank:'Bank',ewallet:'E-wallet'};
const walletIcons={cash:'cash',bank:'bank',ewallet:'phone'};
let walletFilter=0;
function walletLabel(w){
 return hidden?walletKinds[w.kind]+' '+(view.allWallets.indexOf(w)+1):w.name
}
function walletOptions(value,skip,all=false){
 return (all?view.allWallets:view.wallets).filter(w=>w.id!==skip)
  .map(w=>option(w.id,walletLabel(w)+(all?(w.archived?' (arsip)':''):' · '+show(w.left)),value)).join('')
}
function walletField(value=1,label='Dompet',id='walletId'){
 if(view.wallets.length===1&&value===1)return '';
 return `<label for="${id}">${label}</label><select id="${id}">${walletOptions(value)}</select>`
}
const selectedWallet=()=>Number($('#walletId')?.value||1);
const walletBadge=w=>`<span class="badge walletIcon ${w.kind}">${ico(walletIcons[w.kind],23)}</span>`;
function walletRow(w){
 return btn('wallet:'+w.id,walletBadge(w)+`<span class="rest"><strong>${esc(walletLabel(w))}</strong><small>${w.archived?'Diarsipkan':w.id===1?'Dompet utama':walletKinds[w.kind]}</small></span>
 <span class="walletAmount"><b class="walletBalance">${show(w.left)}</b>${ico('next',16)}</span>`,'tx walletRow')
}
function walletList(){
 const archive=view.allWallets.filter(w=>w.archived);
 modal('Dompet',`<section class="budgetSummary walletsTotal"><small>Total saldo</small><h3>${show(view.total)}</h3>
 <div class="walletSegments" ${hidden?'hidden':''}>${view.wallets.filter(w=>w.left).map(w=>`<i class="${w.kind}" style="width:${100*w.left/view.total}%"></i>`).join('')}</div>
 </section>
 ${view.wallets.map(walletRow).join('')}
 <div class="walletActions">${btn('newWallet','Tambah dompet','btn '+(view.wallets.length>1?'soft':'wide'),'plus')}${view.wallets.length>1?btn('transfer','Transfer','btn','move'):''}</div>
 <p class="smartNote">Dompet menunjukkan tempat uang disimpan. Pos menentukan untuk apa uang itu dipakai. Transfer hanya memindahkan saldo antardompet.</p>
 ${archive.length?'<h3>Arsip</h3>'+archive.map(walletRow).join(''):''}`)
}
function walletInfo(id){
 const w=view.wallet(id);
 modal('Rincian dompet',`<div class="walletHead row">${walletBadge(w)}<div class="rest"><b>${esc(walletLabel(w))}</b><small>${walletKinds[w.kind]}</small><h2>${show(w.left)}</h2></div></div>
 ${w.archived?btn('restoreWallet:'+id,'Pulihkan dompet','btn wide'):
 '<div class="walletActions">'+btn('spendWallet:'+id,'Catat belanja','btn','bolt')+btn('fundWallet:'+id,'Tambah uang','btn soft','plus')+'</div>'}
 <div class="budgetMenu">
 ${!w.archived&&view.wallets.length>1?preference('transfer:'+id,'Transfer antardompet','move'):''}
 ${preference('walletHistory:'+id,'Riwayat dompet','history')}
 ${!w.archived?preference('reconcile:'+id,'Cek saldo','check')+preference('editWallet:'+id,'Ubah dompet','settings'):''}
 </div>
 ${id!==1&&!w.archived?btn('retireWallet:'+id,'Arsipkan atau hapus','link wide'):''}`);
 backTo('wallets','Kembali ke dompet')
}
function walletEditor(id){
 const w=id?view.wallet(id):null;
 modal(w?'Ubah dompet':'Tambah dompet',`
 <label for="walletKind">Jenis dompet</label><select id="walletKind" ${id===1?'disabled':''}>${Object.entries(walletKinds).map(([kind,title])=>option(kind,title,w?.kind||'bank')).join('')}</select>
 <label for="walletName">Nama dompet</label><input id="walletName" type="${hidden?'password':'text'}" maxlength="32" autocomplete="off" required placeholder="Misalnya, Rekening utama" value="${esc(w?.name||'')}">
 ${w?'':money('Saldo awal',0)+`<div id="walletAllocation" hidden><label for="walletPot">Masukkan saldo awal ke pos</label><select id="walletPot">${choices()}</select></div>
 <p class="smartNote">Saldo awal menambah total uang. Kalau sudah tercatat di Tunai, isi Rp0 lalu gunakan Transfer.</p>`}`,w?'Simpan perubahan':'Buat dompet',async()=>{
  const name=$('#walletName').value.trim(),kind=$('#walletKind').value;
  if(!name){$('form .error').textContent='Masukkan nama dompet.';return}
  const next=clone();next.wallets=walletRows(next);
  if(w)Object.assign(next.wallets.find(a=>a.id===id),{kind,name});
  else{
   const wallet=Books.potId(next.wallets),n=read();
   next.wallets.push({id:wallet,name,kind});
   if(n)next.entries.push({type:'opening',id:Number($('#walletPot').value),date:today(),wallet,n,note:''})
  }
  if(await save(next,w?'Dompet diperbarui':'Dompet ditambahkan'))walletList()
 });
 if(!w)$('#amount').addEventListener('input',()=>$('#walletAllocation').hidden=!read());
 backTo('wallets','Kembali ke dompet')
}
function retireWallet(id){
 const w=view.wallet(id);
 if(id===1||w.archived)return;
 let reason=w.left?'Transfer sisa saldo ke dompet lain dulu.':state.rules?.some(r=>(r.wallet??1)===id)?'Hapus atau pindahkan jadwal berulang ke dompet lain dulu.':'';
 const used=state.entries.some(e=>e.wallet===id||e.dest===id)||state.pots.some(p=>p.wallet===id);
 const title=used?'Arsipkan dompet':'Hapus dompet';
 if(reason)modal('Dompet masih digunakan','<p>'+reason+'</p>');
 else modal(title+'?',`<p>${esc(walletLabel(w))} ${used?'akan disembunyikan. Riwayatnya tetap ada dan dompet bisa dipulihkan.':'belum punya transaksi dan akan dihapus.'}</p>`,title,async()=>{
  const next=clone();
  if(used)next.wallets.find(a=>a.id===id).archived=true;
  else next.wallets=next.wallets.filter(a=>a.id!==id);
  if(await save(next,used?'Dompet diarsipkan':'Dompet dihapus'))walletList()
 });
 backTo('wallets','Kembali ke dompet')
}
function transferTitle(e){
 return walletLabel(view.wallet(e.wallet))+' → '+walletLabel(view.wallet(e.dest))
}
function transferEditor(id,index){
 const prev=state.entries[index];
 if(prev&&(view.wallet(prev.wallet).archived||view.wallet(prev.dest).archived)){
  modal('Dompet diarsipkan','Pulihkan dompet dulu untuk mengedit transfer.');return
 }
 if(view.wallets.length<2)return;
 const source=prev?.wallet||id||view.wallets.find(w=>w.left)?.id||1;
 modal(prev?'Edit transfer':'Transfer antardompet',`
 ${walletField(source,'Dari dompet')}
 <label for="dest">Ke dompet</label><select id="dest">${walletOptions(prev?.dest,source)}</select>
 ${money('Nominal',prev?.n)}
 <div class="info" id="walletPreview" role="status"></div>
 <label for="note">Catatan (opsional)</label>
 <input id="note" type="${hidden?'password':'text'}" maxlength="100" autocomplete="off" value="${esc(prev?.note||'')}">
 <label for="date">Tanggal</label><input id="date" type="date" required max="${today()}" value="${prev?.date||today()}">
 <p class="smartNote">Saku hanya mencatat transfer. Saldo total dan anggaran tiap pos tetap sama.</p>`,prev?'Simpan perubahan':'Catat transfer',()=>{
  const n=read(),next=clone();
  if(!n)throw Error('Isi nominal di atas nol.');
  const row={...prev,type:'transfer',wallet:selectedWallet(),dest:Number($('#dest').value),n,date:$('#date').value,note:$('#note').value.trim()};
  if(prev)next.entries[index]=row;else next.entries.push(row);
  save(next,prev?'Transfer diperbarui':'Transfer dicatat',false,true)
 });
 function preview(){
  $('form .error').textContent='';
  const a=selectedWallet(),b=Number($('#dest').value),n=read();
  const balance=x=>view.wallet(x).left+(prev?.wallet===x?prev.n:prev?.dest===x?-prev.n:0);
  const left=balance(a)-n,right=balance(b)+n;
  $('#walletPreview').textContent=left<0?'Saldo dompet asal kurang '+show(-left):right<0?'Dana di dompet tujuan sudah dipakai.':
   'Saldo setelah transfer · '+walletLabel(view.wallet(a))+' '+show(left)+' → '+walletLabel(view.wallet(b))+' '+show(right)
 }
 $('#walletId').onchange=()=>{
  const old=Number($('#dest').value);
  $('#dest').innerHTML=walletOptions(old===selectedWallet()?previous:old,selectedWallet());
  previous=selectedWallet();preview()
 };
 let previous=source;
 $('#dest').onchange=preview;$('#amount').addEventListener('input',preview);preview();
 backTo('wallets','Kembali ke dompet')
}
function transferDetail(e,i){
 modal('Transfer antardompet',`<div class="info walletDetail"><h2>${show(e.n)}</h2>${esc(transferTitle(e))}<p class="muted">${dateStr(e.date,true)}</p><p>${hidden&&e.note?'Catatan disamarkan':esc(e.note)}</p></div>
 ${btn('editTransfer:'+i,'Edit transfer','btn wide')}${btn('delete:'+i,'Hapus transfer','btn danger wide')}`)
}
Actions.register('wallets wallet newWallet editWallet retireWallet restoreWallet walletHistory transfer editTransfer spendWallet fundWallet reconcile',async ({action,value})=>{
 const id=Number(value);
 switch(action){
 case 'wallets':walletList();break;
 case 'wallet':walletInfo(id);break;
 case 'newWallet':case 'editWallet':walletEditor(id);break;
 case 'retireWallet':retireWallet(id);break;
 case 'restoreWallet':{
  const next=clone();next.wallets.find(w=>w.id===id).archived=false;
  if(await save(next,'Dompet dipulihkan'))walletList();break
 }
 case 'walletHistory':
  clearSearch();walletFilter=id;filter='all';potFilter=0;page='history';dialog.close();render();scrollTo(0,0);break;
 case 'transfer':transferEditor(id);break;
 case 'editTransfer':transferEditor(null,id);break;
 case 'spendWallet':case 'fundWallet':transaction(action==='spendWallet'?'out':'in',null,undefined,null,id);break;
 case 'reconcile':checkWallet(id);break
 }
});
