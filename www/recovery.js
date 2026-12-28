'use strict';
// Use the same identities as the three-way merge. Guest backups without unique
// transaction keys are explicitly compared by position, never merged by position.
const Recovery=(()=>{
 const engine=typeof module!=='undefined'?require('./ledger.js'):{ledger,walletRows};
 const labels={entries:'Transaksi',pots:'Pos',wallets:'Dompet',rules:'Jadwal',caps:'Batas pos',plan:'Periode',book:'Awal buku'};
 const fields={type:'Jenis',note:'Catatan',date:'Tanggal',n:'Nominal',id:'Pos',to:'Pos tujuan',
  wallet:'Dompet',dest:'Dompet tujuan',auto:'Jadwal',correction:'Koreksi',name:'Nama',
  kind:'Jenis',start:'Saldo awal',goal:'Target',icon:'Ikon',color:'Warna',archived:'Diarsipkan',
  day:'Tanggal',carry:'Teruskan sisa',since:'Berlaku sejak',limit:'Batas',freq:'Frekuensi',
  next:'Berikutnya',end:'Berakhir',paused:'Dijeda'};
 const types={out:'Pengeluaran',in:'Uang masuk',opening:'Saldo awal',move:'Pindah pos',transfer:'Transfer',
  cash:'Tunai',bank:'Bank',ewallet:'Dompet digital',day:'Harian',week:'Mingguan',month:'Bulanan'};
 function unique(entries){
  const keys=new Set(entries.map(e=>e.key));
  return keys.size===entries.length&&[...keys].every(k=>typeof k==='string'&&/^[a-f0-9]{32}$/.test(k))
 }
 function compare(a,b){
  const views=[engine.ledger(a),engine.ledger(b)],changes=[];
  const positional=!unique(a.entries)||!unique(b.entries);
  const groups=[
   ['entries','key',a.entries,b.entries],['pots','id',a.pots,b.pots],
   ['wallets','id',engine.walletRows(a),engine.walletRows(b)],
   ['rules','rid',a.rules,b.rules],['caps','id',a.caps,b.caps],
   ['plan',null,[a.plan||{day:1,carry:false}],[b.plan||{day:1,carry:false}]],
   ['book',null,[{day:a.day}],[{day:b.day}]]
  ];
  for(const [group,key,left=[],right=[]] of groups){
   const index=rows=>new Map(rows.map((row,i)=>[!key||group==='entries'&&positional?i:row[key],{row,i}]));
   const here=index(left),there=index(right);
   for(const id of new Set([...here.keys(),...there.keys()])){
    const x=here.get(id),y=there.get(id);
    const keys=new Set([...Object.keys(x?.row||{}),...Object.keys(y?.row||{})]);
    const diff=[...keys].filter(k=>k!==key&&Object.hasOwn(fields,k)&&x?.row[k]!==y?.row[k]);
    if(!x||!y||diff.length)changes.push({group,x,y,diff})
   }
  }
  return {views,changes,positional}
 }
 function describe(field,value,view){
  if(value===undefined||value==='')return '—';
  if(typeof value==='boolean')return value?'Ya':'Tidak';
  if(['n','start','limit','goal'].includes(field))return 'Rp'+value.toLocaleString('id-ID');
  if(['type','kind','freq'].includes(field))return types[value]||value;
  if(['id','to'].includes(field))return view.get(value)?.name||String(value);
  if(['wallet','dest'].includes(field))return view.wallet(value).name;
  if(['date','since','next','end'].includes(field)&&/^\d{4}-\d\d-\d\d$/.test(value))
   return new Date(value+'T12:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'});
  if(field==='auto')return 'Berulang · '+value;
  return String(value)
 }
 function describeSide(item,group,diff,view){
  if(!item)return null;
  const {row,i}=item;
  const common=group==='entries'?['date','type','n','id','wallet','note']:['name','id','note'];
  const context=common.filter(k=>k in row&&!diff.includes(k)&&row[k]!=='')
   .map(k=>describe(k,row[k],view));
  return {number:i+1,context:context.join(' · '),values:diff.map(k=>[fields[k],describe(k,row[k],view)])}
 }
 return {compare,labels,describeSide}
})();
if(typeof module!=='undefined')module.exports=Recovery;

function compareBooks(other,issue=null){
 if(privacyGate())return;
 const original=cache,owner=profile.uid,sources=[original,other];
 const books=sources.map(raw=>JSON.parse(raw));
 const {views,changes,positional}=Recovery.compare(...books);
 const labels=['HP ini',issue?'Perangkat lain':'Cadangan'];
 const size=8;
 let offset=0;
 const valid=()=>!hidden&&!changingAccount&&owner===profile.uid&&cache===original&&conflict===issue;
 function check(){
  if(valid())return true;
  dialog.close();toast('Buku berubah. Buka kembali perbandingan.');return false
 }
 function summary(i){
  return `<section><small>${labels[i]}</small><strong>${rp(views[i].total)}</strong>
   <small>${books[i].entries.length} transaksi · ${views[i].pots.length} pos</small></section>`
 }
 function side(data,i,shared){
  const context=data?.context&&!shared?'<small>'+esc(data.context)+'</small>':'';
  const content=data?data.values.map(([k,v])=>`<div><span>${esc(k)}</span>${esc(v)}</div>`).join(''):'<small>Tidak ada</small>';
  return `<div class="reviewSide"><b>${labels[i]}</b>${context}${content}</div>`
 }
 function difference({group,x,y,diff}){
  const title=Recovery.labels[group]+(group==='entries'?' #'+((x||y).i+1):'');
  const [a,b]=[x,y].map((row,i)=>Recovery.describeSide(row,group,diff,views[i]));
  const shared=a?.context&&a.context===b?.context?'<small>'+esc(a.context)+'</small>':'';
  return `<article class="reviewItem"><h3>${title}${shared}</h3>
   <div class="reviewValues">${side(a,0,shared)}${side(b,1,shared)}</div></article>`
 }
 function confirm(i){
  if(!check())return;
  const back=suspendForm();
  const target=owner?'di semua perangkat akun ini':'di HP ini';
  const caution=issue?'Versi lain akan ditimpa.':'Jadwal yang jatuh tempo akan diproses.';
  modal(issue?'Gunakan buku '+labels[i]+'?':'Pulihkan cadangan?',`
   <p class="info">${labels[i]} · ${books[i].entries.length} transaksi · ${rp(views[i].total)}</p>
   <p>Seluruh buku ${target} akan diganti. ${caution}</p>
   ${btn('returnDiff','Kembali ke perbandingan','btn soft wide')}`,issue?'Gunakan versi ini':'Ganti dengan cadangan',async()=>{
    if(!check()||busy||syncBusy)return;
    if(issue)return useVersion(i===0);
    const ok=await save(JSON.parse(other),'Data dipulihkan',true,true);
    if(ok){potFilter=0;filter='all';clearSearch();render()}
   });
  const cancel=()=>{if(!busy&&check())back()};
  handleDialogBack(cancel);
  $('[data-do="returnDiff"]').onclick=cancel
 }
 function renderReview(){
  if(!check())return;
  const end=Math.min(offset+size,changes.length);
  const count=changes.length>size?`${offset+1}–${end} dari ${changes.length} perbedaan`:`${changes.length} perbedaan`;
  const title=issue?'Tinjau dua versi':'Tinjau cadangan';
  modal(title,`<div class="compareBooks">
   ${issue?'<p>'+esc(issue.message)+'</p>':''}
   <div class="bookPair">${summary(0)}${summary(1)}</div>
   ${changes.length?'<b>'+count+'</b>':'<p>Rincian yang dibandingkan sama. Identitas atau urutan buku bisa berbeda.</p>'}
   ${positional&&changes.some(c=>c.group==='entries')?'<p class="muted">Buku tanpa ID lengkap. Transaksi dibandingkan menurut urutan.</p>':''}
   ${changes.slice(offset,end).map(difference).join('')}
   ${changes.length>size?`<div class="split">${offset?btn('diffPrev','Sebelumnya','link','prev'):'<span></span>'}
   ${end<changes.length?btn('diffNext','Berikutnya','link','next'):''}</div>`:''}
   <details><summary>Simpan salinan JSON</summary>
    <p class="muted">Seluruh saldo, pos, dompet, jadwal, transaksi dan catatan disimpan tanpa enkripsi.</p>
    ${btn('exportHere','Simpan buku HP ini','btn soft wide','download')}
    ${issue?btn('exportThere','Simpan buku perangkat lain','btn soft wide','download'):''}
    <small role="status"></small>
   </details>
   ${issue?btn('useHere','Pilih buku HP ini','btn wide')+btn('useThere','Pilih buku perangkat lain','btn soft wide'):
    btn('restoreBook','Lanjutkan pemulihan','btn wide')}
   </div>`);
  const root=$('.compareBooks');
  root.onclick=async e=>{
   const button=e.target.closest('[data-do]');
   if(!button||!check())return;
   const action=button.dataset.do;
   if(action==='diffPrev'||action==='diffNext'){
    offset+=action==='diffNext'?size:-size;
    renderReview();return
   }
   if(action==='exportHere'||action==='exportThere'){
    const status=root.querySelector('[role=status]');
    button.disabled=true;
    try{
     const result=await device('export',sources[action==='exportHere'?0:1]);
     status.textContent=result?.cancelled?'Dibatalkan':'Salinan disimpan'
    }catch(err){failure(err)}finally{button.disabled=false}
    return
   }
   if(!['useHere','useThere','restoreBook'].includes(action))return;
   confirm(action==='useHere'?0:1)
  }
 }
 renderReview()
}
