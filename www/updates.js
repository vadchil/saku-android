'use strict';
// Requests are serialized so a stale progress poll cannot replace the latest action.
const updater = (() => {
 let status = {}, timer = 0, queue = Promise.resolve(), started = false;
 const size = bytes => (bytes/1048576).toLocaleString('id-ID',{maximumFractionDigits:1})+' MB';
 const rowText = () => status.ready ? 'Siap dipasang' : status.tag ? 'Versi baru' :
   status.version ? 'v'+status.version : '';
 function notice(){
   const target = $('#updateNotice');
   if(!target)return;
   const {tag,ready,task,muted,auto}=status;
   target.hidden=!tag||muted||(!auto&&!ready&&!task);
   if(target.hidden)return;
   const title=task==='download'?'Mengunduh '+status.percent+'%':task==='verify'?'Memeriksa APK…':
     'Saku '+esc(tag)+(ready?' siap dipasang':' tersedia');
   target.innerHTML=btn('updates',ico('download')+'<span>'+title+'</span>'+ico('next',16),'updateLink')+
     ib('updateLater','Ingatkan besok','close')
 }
 function paint(){
   notice();
   const row=$('.pref[data-do="updates"] small');
   if(row)row.textContent=rowText();
   const panel=$('#updatePanel');
   if(!panel||!dialog.open)return;
   const {version,tag,task,auto,last,error,allowed,ready}=status;
   const stamp=last?new Date(last).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'}):'Belum pernah';
   const title=task==='check'?'Mencari pembaruan…':task==='verify'?'Memeriksa APK…':
     task==='download'?'Mengunduh '+esc(tag):ready?'Siap dipasang':tag?'Versi baru tersedia':
     error?'Pemeriksaan tertunda':last?'Saku sudah terbaru':'Pembaruan Saku';
   const details=tag?esc(tag)+' · '+size(status.size):'Terakhir dicek · '+stamp;
   let controls='';
   if(task==='download'){
     controls='<progress max="100" value="'+status.percent+'" aria-label="Progres unduhan"></progress><p>'+status.percent+'%</p>'+btn('updateCancel','Batalkan unduhan','btn soft wide')
   }else if(!task){
     if(tag){
       controls+='<p class="muted">Pasang di atas aplikasi ini agar catatan tetap ada. Jangan hapus Saku. Simpan cadangan sebelum memperbarui.</p>';
       if(ready&&!allowed)controls+='<p class="info">Izinkan Saku memasang aplikasi dari sumber ini di pengaturan Android. Kembali ke sini untuk melanjutkan.</p>';
       if(ready&&allowed)controls+='<p class="info">APK sudah diverifikasi. Konfirmasi pembaruan di layar Android berikutnya.</p>';
       controls+=ready ? btn('updateInstall',allowed?'Pasang pembaruan':'Buka izin pemasangan','btn wide','download') :
         btn('updateDownload','Unduh pembaruan','btn wide','download');
       controls+=btn('backups','Cadangkan data','link wide')
     }
     controls+=btn('updateCheck',tag?'Cek lagi':'Cek pembaruan',tag?'btn soft wide':'btn wide','history')
   }
   const key=JSON.stringify([version,tag,task,auto,last,error,allowed,ready]);
   if(panel.dataset.state!==key){
     panel.dataset.state=key;
     panel.innerHTML='<div class="releaseCard"><img src="icon.svg" width="48" height="48" alt=""><div><b>'+title+'</b><small>'+details+'</small></div></div>'+
       '<p class="muted">Terpasang · Saku v'+esc(version||'…')+'</p>'+
       (error?'<p role="alert" class="info">'+esc(error)+'</p>':'')+
       '<div id="updateActions">'+controls+'</div>'+
       '<label class="switch"><input id="autoUpdates" type="checkbox" '+(auto?'checked':'')+'>Cek otomatis</label>'+
       '<small class="muted">Cek rilis GitHub saat Saku dibuka, sekali sehari jika berhasil. Unduhan hanya dimulai saat kamu memilihnya.</small>';
     $('#autoUpdates').onchange=e=>send('updateToggle',String(e.target.checked))
   }else if(task==='download'){
     $('#updateActions progress').value=status.percent;
     $('#updateActions p').textContent=status.percent+'%'
   }
 }
 function send(action,payload=''){
   queue=queue.then(async()=>{
     clearTimeout(timer);
     if(!profile.enabled)return;
     try{
       const result=await device(action,payload);
       if(!result?.version)return;
       status=result;
       paint();
       if(status.task&&!document.hidden)timer=setTimeout(()=>send('updateStatus'),600);
     }catch(err){
       if($('#updatePanel')&&dialog.open){
         status={...status,task:'',error:'Pembaruan belum bisa diproses. Coba lagi nanti.'};paint()
       }
     }
   });
   return queue
 }
 function start(){
   if(started||!profile.enabled)return;
   started=true;
   const resume=()=>{if(!document.hidden)send('updateAuto')};
   document.addEventListener('visibilitychange',resume);
   window.addEventListener('online',resume);
   window.addEventListener('focus',()=>{if($('#updatePanel')&&dialog.open)send('updateStatus')});
   resume()
 }
 document.addEventListener('click',e=>{
   const action=e.target.closest('[data-do]')?.dataset.do;
   if(!profile.enabled)return;
   if(action==='updates'){
     subSettings('Pembaruan','<section id="updatePanel" aria-live="polite"><p>Membaca versi…</p></section>');
     if(status.version)paint();
     send('updateStatus')
   }else if(['updateLater','updateCheck','updateDownload','updateInstall','updateCancel'].includes(action)){
     send(action)
   }
 });
 return {start,notice,rowText}
})();
