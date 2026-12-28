'use strict';
let historyY=0,reportReturn=false;
let searchText='',fromDate='',toDate='',rangeOpen=false,historyWindow=null,historyQuery='';
function clearSearch(){
 searchText='';fromDate='';toDate='';walletFilter=0;rangeOpen=false;historyWindow=null;historyY=0;reportReturn=false
}
function refreshHistory(action='first'){
 const box=$('#results');
 if(!box)return;
 const query={wallet:walletFilter,kind:filter,pot:potFilter,from:fromDate,to:toDate,text:searchText};
 const key=JSON.stringify([query,hidden]);
 if(key!==historyQuery){historyWindow=null;historyQuery=key}
 const invalid=fromDate&&toDate&&fromDate>toDate;
 const filtered=!!(searchText||fromDate||toDate||potFilter||walletFilter||filter!=='all');
 const list=invalid?[]:filtered?events().filter(e=>Daily.matches(e,view,query,hidden)):events();
 const prev=historyWindow,total=list.length;
 historyWindow=Timeline.windowFor(total,prev,action);
 const {start,end}=historyWindow;
 const count=total===end&&!start?num(total):num(start+1)+'–'+num(end)+' dari '+num(total);
 $('#resultCount').textContent=invalid?'Tanggal awal melewati tanggal akhir.':count+' transaksi';
 $('#resetSearch').hidden=!filtered;
 $('#range').classList.toggle('active',!!(fromDate||toDate));
 $('#newerRows').innerHTML=start?btn('previousRows','Lebih baru','btn soft','prev')+(start>50?btn('latestRows','Terbaru','link'):''):'';
 $('#olderRows').innerHTML=end<total?btn('moreRows','Muat lagi','btn soft','plus')+(total-end>50?btn('oldestRows','Terlama','link'):''):'';
 if(!total){
  box.innerHTML=invalid?'':'<div class="empty">'+(filtered?'Tidak ada transaksi yang cocok.':'Belum ada transaksi.')+'</div>';
  return
 }
 const append=action==='more',prepend=action==='previous';
 if(append&&start===prev.start)box.insertAdjacentHTML('beforeend',txList(list.slice(prev.end,end)));
 else box.innerHTML=txList(list.slice(start,end));
 if(append||prepend||action==='last'||action==='firstPage'){
  const offset=append?prev.end-start:prepend?Math.max(0,prev.start-start-1):0;
  const row=box.children[offset];
  if(row){
   row.focus({preventScroll:true});
   row.scrollIntoView({block:prepend?'end':'start'})
  }
 }
}
document.addEventListener('click',e=>{
 if(e.target.closest('[data-do="historyHelp"]')){
  modal('Riwayat','<p>Cari catatan, pos, atau tanggal. Gunakan filter kalender untuk rentang tanggal.</p><p>Ketuk transaksi untuk melihat detail. Geser kanan untuk mengedit atau kiri untuk menghapus.</p>');
  return
 }
 const action=e.target.closest('.pages [data-do]')?.dataset.do;
 if(!action)return;
 if(action==='latestRows')historyWindow=null;
 refreshHistory(({previousRows:'previous',moreRows:'more',oldestRows:'last',latestRows:'firstPage'})[action])
});
function historyPage(){
 return `<div class="split top"><h1>Riwayat</h1>${btn('historyHelp','Cara pakai','link','book')}</div>
 ${reportReturn?btn('report','Kembali ke laporan','link','prev'):''}
 <div class="historyTools">
  <label class="findTx">${ico('search')}<input type="search" id="find" maxlength="100" autocomplete="off" aria-label="Cari transaksi" value="${esc(searchText)}" placeholder="${hidden?'Pos atau jenis':'Cari transaksi'}"></label>
  <button type="button" id="range" aria-expanded="${!!(rangeOpen||fromDate||toDate)}" aria-controls="rangeDates" aria-label="Filter tanggal">${ico('calendar')}</button>
 </div>
 <div id="rangeDates" ${rangeOpen||fromDate||toDate?'':'hidden'}>
  <label>Dari<input type="date" id="fromDate" max="${today()}" value="${fromDate}"></label>
  <label>Sampai<input type="date" id="toDate" max="${today()}" value="${toDate}"></label>
 </div>
 <div class="split filters"><div class="chips">${[['all','Semua'],['out','Keluar'],['in','Masuk'],['move','Pindah'],...(view.allWallets.length>1?[['transfer','Transfer']]:[])].map(([v,t])=>btn('filter:'+v,t,'chip '+(v===filter?'active':''))).join('')}</div>
 <select id="filterPot" aria-label="Filter pos">${option(0,'Semua pos',potFilter)+view.all.map(p=>option(p.id,potLabel(p),potFilter)).join('')}</select>
 ${view.allWallets.length>1?`<select id="filterWallet" aria-label="Filter dompet">${option(0,'Semua dompet',walletFilter)+walletOptions(walletFilter,undefined,true)}</select>`:''}</div>
 <div class="split countRow"><small id="resultCount" role="status"></small><button type="button" id="resetSearch" class="link">Atur ulang</button></div>
 <div id="newerRows" class="pages"></div><div class="panel" id="results"></div><div id="olderRows" class="pages"></div>`
}
function bindHistory(){
 for(const button of main.querySelectorAll('[data-do^="filter:"]')){
  button.setAttribute('aria-pressed',String(button.classList.contains('active')))
 }
 $('#find').oninput=e=>{searchText=e.target.value;refreshHistory()};
 $('#range').onclick=()=>{
  $('#rangeDates').hidden=!$('#rangeDates').hidden;
  rangeOpen=!$('#rangeDates').hidden;
  $('#range').setAttribute('aria-expanded',String(!$('#rangeDates').hidden))
 };
 $('#fromDate').onchange=e=>{fromDate=e.target.value;refreshHistory()};
 $('#toDate').onchange=e=>{toDate=e.target.value;refreshHistory()};
 $('#resetSearch').onclick=()=>{filter='all';potFilter=0;clearSearch();render()};
 if($('#filterWallet'))$('#filterWallet').onchange=e=>{walletFilter=+e.target.value;refreshHistory()};
 $('#filterPot').onchange=e=>{potFilter=+e.target.value;refreshHistory()};
 refreshHistory('keep')
}
