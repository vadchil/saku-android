'use strict';
const invoke=(name,args)=>window.__TAURI__.core.invoke(name,args);
const device=(action,payload='')=>invoke('device',{action,payload});
function failure(err){
 const msg=hidden&&String(err?.message||err).startsWith('Saldo ')?'Saldo tidak cukup. Periksa transaksi.':String(err?.message||err);
 if(dialog.open)$('form .error').textContent=msg;
 else toast(msg);
}
async function reminder(){
 const status=await device('status');
 modal('Pengingat harian',`<label class="switch"><input type="checkbox" id="enabled" ${status.time?'checked':''}>Ingatkan aku setiap hari</label>
 <label for="clock">Jam pengingat</label><input type="time" id="clock" required value="${esc(status.time||'20:00')}">
 <p class="info muted">Ketuk notifikasi untuk cek dompet. Jam mengikuti waktu di HP dan bisa sedikit terlambat saat Android menghemat baterai.</p>
 ${status.allowed?btn('test','Kirim notifikasi uji','btn soft wide'):btn('notifications','Pengaturan notifikasi Android','btn soft wide')}`,
 'Simpan pengingat',async()=>{
   const value=$('#enabled').checked?$('#clock').value:'';
   const submit=$('form [type=submit]');submit.disabled=true;
   try{
    if(value&&!status.allowed)await device('allow');
    const result=await device('remind',value);
    dialog.close();toast(result.time?'Pengingat aktif pukul '+result.time:'Pengingat dinonaktifkan');
   }catch(e){failure(e)}finally{submit.disabled=false}
 });
 $('#clock').onchange=()=>$('#enabled').checked=true;
}
async function deviceAction(act,size=''){
 const result=await device(act,act==='export'?cache:size);
 if(result?.cancelled)return;
 if(act==='notifications')return;
 if(act==='pin'){
  if(!result.requested)modal('Pasang widget','<p>Tekan lama area kosong di layar utama HP. Pilih Widget, cari Saku, lalu seret widget ke layar utama.</p>');
  else dialog.close();
  return;
 }
 if(act==='import'){
  let data;
  try{data=upgrade(JSON.parse(result.data))}catch{throw Error('File tidak valid. Pilih cadangan JSON dari Saku.')}
  let v=ledger(data);
  modal('Pulihkan cadangan?',`<p>Cadangan berisi ${v.pots.length} pos, ${data.entries.length} transaksi, dan saldo ${rp(v.total)}. Ini akan mengganti catatan ${signedIn()?'akun di semua perangkat':'di HP ini'}.</p>`,'Ganti dengan cadangan',()=>{potFilter=0;filter='all';save(data,'Data dipulihkan',true)});
  return;
 }
 dialog.close();toast(act==='test'?'Notifikasi uji dikirim':'Cadangan disimpan');
}
let checking=false;
async function shortcut(){
 if(checking||document.hidden||dialog.open||busy||coach.open)return;
 checking=true;
 try{
  const res=await device('shortcut');
  if(res.shortcut==='check')checkWallet();
  if(res.shortcut==='out')quickExpense();
  if(res.shortcut==='calendar')goToday();
  if(res.shortcut==='scan')scanPage();
  if(res.shortcut==='askPiko')askPiko();
  if(res.shortcut==='budget')budgetPage();
  if(res.shortcut==='reports'){page='report';render()}
  return !!res.shortcut;
 }catch(e){failure(e)}finally{checking=false}
}
async function enterBook(first=false){
 await runSchedules(true);
 $('header').hidden=false;
 updater.start();
 render();
 refreshWidget();
 const fromWidget=await shortcut();
 if(!fromWidget&&(first||!seenTour()))startTour(first?basics:changes);
 document.addEventListener('visibilitychange',()=>{wake();shortcut()});
 window.addEventListener('focus',shortcut);
 dialog.addEventListener('close',()=>{wake();shortcut()});
 coach.addEventListener('close',()=>{wake();shortcut()});
 setInterval(wake,60000);
}
async function start(){
 try{
  profile=await device('account');
  if(signedIn()){await startCloud();return}
  cache=await invoke('read_budget');
  state=cache===null?initial(today()):JSON.parse(cache);
  ledger(state);
  if(cache===null){welcome();return}
  await enterBook();
 }catch(e){
  main.innerHTML='<div class="info">Saku gagal membuka catatan. Tutup aplikasi, periksa ruang penyimpanan, lalu coba lagi.<p class="muted">'+esc(e)+'</p></div>';
 }
}
window.sakuBack=()=>{
 if(busy||changingAccount)return true;
 if(coach.open){finishTour();return true}
 if(dialog.open){cancelLayer();return true}
 if(replay){resumeBook(false);return true}
 if($('#setup')){$('[data-do="welcome"]').click();return true}
 if($('header').hidden){
  if($('.welcome')&&slide>0){welcome(slide-1);return true}
  return false
 }
 if(page==='history'&&reportReturn){$('nav [data-do="report"]').click();return true}
 if(page!=='home'){$('nav [data-do="home"]').click();return true}
 return false
};
dialog.addEventListener('close',()=>{
 if(!dialog.open){dialog.oncancel=null;dialog.replaceChildren()}
});
start();
