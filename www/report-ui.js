'use strict';
function spendingRow([id,n],total){
 const pot=view.get(id),ratio=n*100/total;
 const label=ratio<0.5?'&lt;1%':ratio>99.5&&n<total?'&gt;99%':Math.round(ratio)+'%';
 return `<button type="button" class="expenseShare" data-do="inspectPot:${id}" style="${palette(pot)}">
  ${badge(pot)}<span class="shareData"><span class="split"><b>${esc(pot.name)}</b><b>${show(n)}</b></span>
  <span class="row"><span class="track"><span class="fill" style="width:${ratio}%"></span></span><small>${label}</small></span></span>${ico('next',16)}</button>`
}
function report(){
 if(hidden)return `<h1>Laporan</h1><section class="info"><h3>Mode privasi</h3>
  <p>Nominal dan pola belanja disamarkan.</p>${btn('eye','Tampilkan laporan','btn','eye')}</section>`;
 const s=statsFor(state,month,today());
 const [largest,...others]=[...s.byPot].sort((a,b)=>b[1]-a[1]);
 const comparison=s.delta===null?'':s.delta===0?'Setara bulan lalu':(s.delta>0?'Naik ':'Turun ')+Math.abs(s.delta)+'% dari bulan lalu';
 const period=month===today().slice(0,7)?' · tanggal 1–'+s.cut:'';
 const remaining=others.map(item=>spendingRow(item,s.out)).join('');
 return `<div class="statement">
  <div class="split reportHead"><h1>Laporan</h1><label class="monthChoice">${periodName(month)} ${ico("calendar",18)}<input aria-label="Bulan laporan" id="month" type="month" max="${today().slice(0,7)}" value="${month}"></label></div>
  <div class="flows"><div>Keluar<b>${show(s.out)}</b></div><div>Masuk<b class="in">${show(s.income)}</b></div></div>
  ${largest?`<section class="largest"><h2>Pos terbesar</h2>${spendingRow(largest,s.out)}</section>
  ${comparison?'<p class="trend">Total belanja · '+comparison+period+'</p>':''}`:
  `<div class="noExpenses"><p>Belum ada pengeluaran di ${periodName(month)}.</p>${btn('logday:'+s.cut,'Catat pengeluaran','btn','plus')}</div>`}
  <div class="reportTools">${btn('askPiko','Tanya Piko','btn soft','smile')}${btn('advanced','Bandingkan bulan','btn','report')}</div>
  ${remaining?'<section class="otherPots"><h2>Pos lainnya</h2>'+remaining+'</section>':''}
  ${largest?`<button class="peakDay" data-do="peak:${s.peakDay}">${ico('calendar')}<span>Belanja tertinggi · ${s.peakDay} ${periodName(month)}</span><b>${show(s.peak)}</b>${ico('next',16)}</button>`:''}
  <div class="reportLinks">${largest?btn('story','Rekap','link','share'):''}${profile.enabled&&largest?btn('ai','Insight AI','link','bolt'):''}${btn('piko','Pencapaian','link','heart')}</div>
  <details class="reportHelp"><summary>Cara menghitung laporan</summary>
  <p>Porsi tiap pos dihitung dari total belanja. Saldo awal, koreksi, transfer, dan pindah pos tidak dihitung. Bulan berjalan dibandingkan hingga tanggal yang sama pada bulan lalu. Ekspor PDF dan Excel tersedia di Bandingkan bulan.</p></details>
 </div>`
}
document.addEventListener('click',e=>{
 const [action,value]=(e.target.closest('[data-do]')?.dataset.do||'').split(':');
 if(action==='inspectPot'){
  clearSearch();reportReturn=true;potFilter=Number(value);filter='out';fromDate=month+'-01';
  const last=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
  toDate=month===today().slice(0,7)?today():month+'-'+last;
  page='history';render();scrollTo(0,0)
 }
 if(action==='peak'){
  dateList=false;chosenDay=Number(value);page='calendar';render();scrollTo(0,0)
 }
});
