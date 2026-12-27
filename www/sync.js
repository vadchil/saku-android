'use strict';
let syncMeta={},syncBusy=false,cloudReady=false,guestCopy=null,conflict=null;
let picking=false,opening=false,lastScreen='';
const signedIn=()=>!!profile.uid;
function cloudCall(action,fields={}){
 return device(action,JSON.stringify({uid:profile.uid,...fields}))
}
function syncText(){
 if(!signedIn())return 'Tamu';
 if(conflict)return 'Perlu ditinjau';
 if(syncMeta.error)return 'Coba lagi';
 if(syncMeta.pending)return 'Menunggu sinkronisasi';
 if(!syncMeta.online||navigator.onLine===false)return 'Offline';
 if(!syncMeta.known||syncMeta.incoming)return 'Menyinkronkan…';
 return syncMeta.at?'Tersinkron':'Terhubung'
}
function paintSync(){
 const text=syncText();
 document.querySelectorAll('[data-sync]').forEach(el=>el.textContent=text);
 const bar=$('#syncNotice');
 if(bar){
  bar.hidden=!signedIn()||(!conflict&&!syncMeta.error&&!syncMeta.pending);
  bar.textContent=conflict?'Perubahan di dua perangkat perlu ditinjau ›':
   syncMeta.error?'Sinkronisasi tertunda. Ketuk untuk memeriksa ›':'Disimpan di HP ini. Menunggu sinkronisasi.'
 }
}
function bookSummary(data){
 if(!data)return 'Belum ada catatan';
 const s=JSON.parse(data),summary=ledger(s);
 return s.entries.length+' transaksi · '+show(summary.total)
}
function account(){
 if(!signedIn()){
  modal('Akun Saku',`<p>${profile.enabled?'Masuk untuk menyinkronkan dompet, pos, tabungan, dan transaksi lewat Firebase. Buku tamu tetap terpisah di HP ini.':'Catatan tamu tersimpan di HP ini.'}</p>${authButtons()}`);
  return
 }
 const when=syncMeta.at?new Date(syncMeta.at).toLocaleString('id-ID',{dateStyle:'short',timeStyle:'short'}):'Belum ada';
 modal('Akun dan sinkronisasi',`<p class="accountEmail">${esc(profile.email||'Akun Saku')}</p>
 <section class="info"><b data-sync>${syncText()}</b><p class="muted">Sinkron terakhir di HP ini · ${when}</p>
 ${syncMeta.error?'<p>'+esc(syncMeta.error)+'</p>':''}</section>
 <p class="muted">Dompet, pos, tabungan, dan transaksi mengikuti akun. Saat offline, perubahan disimpan di HP lalu dikirim saat terhubung.</p>
 ${conflict?btn('reviewSync','Tinjau dua versi','btn wide'):btn('syncNow','Sinkronkan sekarang','btn soft wide','history')}
 ${btn('logoutCheck','Keluar dari akun','btn soft wide')}`)
}
function showChoice(){
 const waiting=!syncMeta.known&&!syncMeta.incoming;
 const mode=[waiting,!!syncMeta.error,!!guestCopy,!!conflict].join();
 if(lastScreen===mode)return;
 lastScreen=mode;
 main.innerHTML=`<section class="intro setup">
 <img src="icon.svg" width="54" height="54" alt="Saku"><h1>${waiting?'Memeriksa buku akun…':'Mulai buku akun'}</h1>
 <p class="accountEmail">${esc(profile.email||'Akun Saku')}</p>
 <p>${waiting?'Saat pertama masuk, hubungkan HP ke internet untuk mengambil catatan dari perangkat lain.':guestCopy?'Buku tamu tetap ada di HP ini. Salin ke Firebase hanya jika catatan itu milikmu.':'Isi saldo awal. Perubahan berikutnya akan disinkronkan otomatis.'}</p>
 ${syncMeta.error?'<p role="alert">'+esc(syncMeta.error)+'</p>':''}
 ${waiting?btn('syncNow','Coba lagi','btn wide'):guestCopy?'<p class="info">'+bookSummary(guestCopy)+'</p>'+btn('copyGuest','Salin buku tamu ke akun','btn wide'):''}
 ${!waiting?btn('newBook','Buat buku baru',guestCopy?'btn soft wide':'btn wide'):''}
 ${btn('logout','Kembali ke mode tamu','link wide')}</section>`
}
function reviewSync(){
 if(!conflict)return account();
 modal('Tinjau dua versi',`<p>${esc(conflict.message)} Perubahan belum ditimpa.</p>
 <p class="info"><b>HP ini</b><br>${bookSummary(cache)}<br><b>Perangkat lain</b><br>${bookSummary(conflict.incoming)}</p>
 <p class="muted">Simpan salinan sebelum memilih. Versi yang dipilih akan dipakai di semua perangkat.</p>
 ${btn('exportHere','Simpan salinan HP ini','btn soft wide')}
 ${btn('exportThere','Simpan salinan perangkat lain','btn soft wide')}
 ${btn('useHere','Pilih buku HP ini','btn wide')}
 ${btn('useThere','Pilih buku perangkat lain','btn wide')}`)
}
async function writeBook(next,previous,resolve='',reset=false){
 if(!signedIn()){
  const data=JSON.stringify(next);
  await invoke('save_budget',{data,previous});
  return data
 }
 const data=JSON.stringify(Books.prepare(next,reset));
 const res=await cloudCall('syncWrite',{data,previous:previous||'',resolve});
 if(res.uid!==profile.uid)throw Error('Akun berubah. Buka ulang Saku.');
 syncMeta=res;
 if(resolve)conflict=null;
 return data
}
async function showBook(data,first=false){
 if(undoRecord&&data!==cache)dismissToast();
 cache=data;state=JSON.parse(data);ledger(state);
 picking=false;opening=false;
 if(!cloudReady){cloudReady=true;await enterBook(first)}
 else{
  if(potFilter&&!state.pots.some(p=>p.id===potFilter))potFilter=0;
  await runSchedules(true);
  render();refreshWidget()
 }
 paintSync()
}
async function consumeSnapshot(s){
 if(s.uid!==profile.uid)return;
 if(typeof s.data!=='string'){
  Object.assign(syncMeta,s);paintSync();
  if(picking)showChoice();
  return
 }
 syncMeta=s;
 if(s.incoming){
  let remote;
  try{remote=Books.check(JSON.parse(s.incoming))}
  catch{syncMeta.error='Salinan server tidak valid. Buku lokal tetap aman.';if(s.data&&!cloudReady)await showBook(s.data);paintSync();if(!s.data)showChoice();return}
  let result=remote;
  if(s.pending){
   try{result=Books.combine(s.base?JSON.parse(s.base):null,JSON.parse(s.data),remote)}
   catch(e){
    conflict={id:s.incomingId,incoming:s.incoming,message:e.message};
    if(!cloudReady)await showBook(s.data);
    paintSync();return
   }
  }
  const data=await writeBook(result,s.data,s.incomingId);
  await showBook(data);return
 }
 if(s.data&&(!cloudReady||s.data!==cache))await showBook(s.data);
 else if(!s.data&&picking)showChoice();
 paintSync()
}
async function syncTick(force=false){
 if(!signedIn()||syncBusy||busy||changingAccount||settingUp||opening||document.hidden||coach.open||replay)return;
 if(dialog.open&&!force&&!dialog.querySelector('[data-sync]'))return;
 syncBusy=true;
 try{
  const res=await cloudCall(force?'syncOpen':'syncPoll',{token:syncMeta.token||''});
  if(!signedIn()||busy||changingAccount||settingUp||opening||coach.open||replay)return;
  if(dialog.open){
   if(dialog.querySelector('[data-sync]')){
    if(res.incoming){dialog.close();await consumeSnapshot(res);if(conflict)reviewSync()}
    else {for(const k of ['online','error','pending','at'])syncMeta[k]=res[k];paintSync()}
   }
   return
  }
  await consumeSnapshot(res)
 }catch(e){
  syncMeta.error='Sinkronisasi tertunda. Coba buka ulang Saku.';syncMeta.token='';
  if(picking)showChoice();paintSync()
 }finally{syncBusy=false}
}
async function startCloud(){
 guestCopy=await invoke('read_budget');
 if(guestCopy){try{ledger(JSON.parse(guestCopy))}catch{guestCopy=null}}
 cache=null;state=initial(today());picking=true;showChoice();
 await syncTick(true);
 setInterval(()=>syncTick(),3000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncTick(true)});
 addEventListener('online',()=>syncTick(true));
 addEventListener('offline',paintSync);
 dialog.addEventListener('close',()=>setTimeout(()=>syncTick(),80))
}
async function useVersion(local){
 if(!conflict||busy||syncBusy)return;
 busy=true;
 try{
  const s=JSON.parse(local?cache:conflict.incoming);
  const data=await writeBook(s,cache,conflict.id);
  dialog.close();await showBook(data);toast('Buku diperbarui')
 }catch(e){failure(e)}finally{busy=false}
}
document.addEventListener('click',async e=>{
 const cmd=e.target.closest('[data-do]')?.dataset.do;
 try{
  switch(cmd){
  case 'syncNow':if(dialog.open)dialog.close();await syncTick(true);if(cloudReady)toast(syncText());break;
  case 'logoutCheck':modal('Keluar dari akun?',`<p>${syncMeta.pending||conflict?'Perubahan yang tertunda tetap tersimpan di HP ini. Masuk lagi ke akun yang sama untuk melanjutkan sinkronisasi.':'Saku akan membuka buku tamu di HP ini.'}</p>`,'Keluar',()=>authAction('logout'));break;
  case 'copyGuest':
   if(!guestCopy||!picking||syncBusy||busy||!syncMeta.known||syncMeta.incoming)return;
   busy=true;
   try{const data=await writeBook(JSON.parse(guestCopy),null,'',true);await showBook(data,true)}
   finally{busy=false}
   break;
  case 'newBook':if(!picking||syncBusy)return;opening=true;picking=false;state=initial(today());setup();break;
  case 'reviewSync':reviewSync();break;
  case 'exportHere':case 'exportThere':await device('export',cmd==='exportHere'?cache:conflict.incoming);break;
  case 'useHere':case 'useThere':{
    const here=cmd==='useHere';
    modal('Ganti buku di semua perangkat?',`<p>Pakai versi ${here?'HP ini':'perangkat lain'} dan timpa versi lainnya? Perubahan ini tidak dapat dibatalkan tanpa salinan.</p>`,'Gunakan versi ini',()=>useVersion(here));break
  }
  }
 }catch(err){failure(err)}
});
