'use strict';
const Major=(()=>{
 const periods=typeof module!=='undefined'?require('./period.js'):{shiftMonth};
 const budget=typeof module!=='undefined'?require('./smart.js'):Smart;
 const rp=n=>'Rp'+n.toLocaleString('id-ID');
 const valid=n=>Number.isSafeInteger(n)&&n>0&&n<=999999999999;
 function nominal(text){
  const m=text.toLowerCase().match(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(ribu|rb|k|juta|jt)?\b/);
  if(!m)return 0;
  const scale=!m[2]?1:/^j/.test(m[2])?1e6:1e3;
  const amount=m[1].replace(/[.,]00$/,'').replace(/[.,](?=\d{3}(?:[.,]|$))/g,'').replace(',','.');
  const n=Math.round(Number(amount)*scale);
  return valid(n)?n:0
 }
 function receipt(lines,now){
  // OCR may segment one price or date into several boxes on a single line.
  const clean=lines.map(l=>String(l).replace(/\s+/g,' ').trim()
   .replace(/(\d)\s*([.,/-])\s*(?=\d)/g,'$1$2')
   .replace(/(\d) (?=\d{3}(?:[., ]|$))/g,'$1.')).filter(Boolean);
  const candidates=[];
  let date='',pending=false;
  for(const line of clean){
   const d=line.match(/\b(\d{1,4})[./-](\d\d?)[./-](\d{2,4})\b/);
   if(d){
    let [y,m,day]=d[1].length===4?[d[1],d[2],d[3]]:[d[3],d[2],d[1]];
    if(y.length===2)y='20'+y;
    const s=[y,m.padStart(2,'0'),day.padStart(2,'0')].join('-');
    if(!date&&s<=now&&s>='2000-01-01'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s)date=s;
    pending=false;continue
   }
   const total=/\b(grand\s*total|total(?:\s+(?:bayar|belanja|harga|akhir|pembayaran))?|jumlah\s+bayar|amount due|tagihan)\b/i.test(line);
   if(/sub\s*total|kembali|change|tunai|cash|diskon|pajak|ppn|tax|hemat|telp|tel[.:]|nomor|no[.:]|invoice|total\s*(?:item|qty|barang)|^\s*bayar\b/i.test(line)){
    pending=false;continue
   }
   const last=line.match(/(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)(?:\s*(?:idr|rp|,-))?\s*$/i);
   if(last&&/\d\s*[^\d\s.,:]\s*$/.test(line.slice(0,last.index))&&!/^rp/i.test(last[0])){
    pending=false;continue
   }
   if(last){
    const n=nominal(last[1]);
    if(n>=100&&valid(n)&&(!/^\d{9,}$/.test(last[1])||total||pending)){
     const rank=total?(/grand|bayar|akhir|amount due/i.test(line)?4:3):pending?3:1;
     candidates.push({n,rank})
    }
   }
   pending=total&&!last
  }
  candidates.sort((a,b)=>b.rank-a.rank);
  const options=[...new Set(candidates.map(c=>c.n))].slice(0,8);
  const certain=candidates[0]?.rank>=3&&!candidates.some(c=>c.rank===candidates[0].rank&&c.n!==candidates[0].n);
  return {n:certain?options[0]:0,date,options}
 }
 function monthly(book,view,month,now,previous=periods.shiftMonth(month,-1),index=null){
  const last=month===now.slice(0,7)?Number(now.slice(-2)):31;
  const months=Array.from({length:6},(_,i)=>({month:periods.shiftMonth(month,i-5),income:0,out:0}));
  const rows=[],pots=new Map(),wallets=new Map();
  const add=(map,key,index,n)=>{
   const pair=map.get(key)||[0,0];pair[index]+=n;map.set(key,pair)
  };
  const sums=[[0,0],[0,0]];
  const entries=index?index.monthsFor([...months.map(x=>x.month),previous]):book.entries;
  for(const e of entries){
   if(e.date>now)continue;
   const m=e.date.slice(0,7),day=Number(e.date.slice(-2));
   const flow=!e.correction&&(e.type==='in'||e.type==='out');
   if(flow){
    const point=months.find(x=>x.month===m);
    if(point)point[e.type==='in'?'income':'out']+=e.n;
    const ix=m===month?0:m===previous&&day<=last?1:-1;
    if(ix>=0){
     sums[e.type==='in'?0:1][ix]+=e.n;
     if(e.type==='out'){add(pots,e.id,ix,e.n);add(wallets,e.wallet??1,ix,e.n)}
    }
   }
   if(m!==month)continue;
   const kind=e.correction?(e.type==='in'?'Koreksi (+)':'Koreksi (−)'):{out:'Pengeluaran',in:'Uang masuk',move:'Pindah pos',transfer:'Transfer',opening:'Saldo awal'}[e.type];
   const pot=e.type==='transfer'?'':view.get(e.id).name+(e.type==='move'?' → '+view.get(e.to).name:'');
   const wallet=e.type==='move'?'':view.wallet(e.wallet).name+(e.type==='transfer'?' → '+view.wallet(e.dest).name:'');
   rows.push([e.date,kind,pot,wallet,e.n,e.note])
  }
  const groups=(map,name)=>[...map].map(([id,[a,b]])=>({id,name:name(id),a,b})).sort((a,b)=>b.a-a.a);
  const byPot=groups(pots,id=>view.get(id).name),byWallet=groups(wallets,id=>view.wallet(id).name);
  const [income,out]=sums;
  const net=income.map((n,i)=>n-out[i]);
  const summary=[['Uang masuk',...income],['Pengeluaran',...out],['Arus bersih',...net],
   ...byPot.map(x=>['Pos · '+x.name,x.a,x.b]),...byWallet.map(x=>['Dompet · '+x.name,x.a,x.b])];
  const cut=Math.min(last,new Date(+previous.slice(0,4),+previous.slice(5),0).getDate());
  return {month,previous,last,cut,months,out,income,net,byPot,byWallet,summary,rows:rows.sort((a,b)=>a[0].localeCompare(b[0]))}
 }
 function exportData(r,details=false){
  return {month:r.month,previous:r.previous+' (1–'+r.cut+')',summary:r.summary,details,rows:details?r.rows:[]}
 }
 // Don't guess a price from the first number in a sentence.
 function prices(q){
  return Array.from(q.matchAll(/(?:rp\.?\s*)?\d+(?:[.,]\d+)*\s*(?:ribu|rb|k|juta|jt)?\b/g),m=>({
   value:nominal(m[0]),index:m.index,raw:m[0].trim(),
   money:/rp|ribu|rb|k|juta|jt|[.,]\d{3}/.test(m[0])
  }))
 }
 function purchase(q){
  const all=prices(q);
  const totals=all.filter(x=>/\btotal(?:nya)?\s*(?:harga|sebesar)?\s*[:=]?\s*$/.test(q.slice(0,x.index)));
  if(totals.length===1)return {n:totals[0].value};
  const marked=all.filter(x=>x.money);
  if(marked.length>1||all.length>2)return {};
  if(all.length===1){
   const price=all[0];
   if(!price.money&&price.value<100)return {};
   return {n:price.value}
  }
  if(all.length!==2)return {};
  const item=marked[0]||all.find(x=>x.value>=100&&/harga\s*$/.test(q.slice(0,x.index)));
  if(!item)return {};
  const count=all.find(x=>x!==item);
  if(!/^\d{1,4}$/.test(count.raw)||!count.value)return {};
  if(!/\b(per|masing-masing|satunya|satuan|sebuah|perbuah|seharga satu)\b|\d\s*[x×]/.test(q))return {};
  const n=count.value*item.value;
  return valid(n)?{n,formula:count.value+' × '+rp(item.value)}:{}
 }
 function dateRange(q,now){
  const next=budget.add(now,1);
  const monday=budget.add(now,-((new Date(now).getUTCDay()+6)%7));
  if(/\bkemarin\b/.test(q)&&!/(minggu|pekan) kemarin/.test(q))return [budget.add(now,-1),now];
  if(/\bhari ini\b/.test(q))return [now,next];
  if(/\b(?:minggu|pekan) (?:lalu|kemarin)\b/.test(q))return [budget.add(monday,-7),monday];
  if(/\b(?:minggu|pekan) ini\b/.test(q))return [monday,next];
  const days=q.match(/\b(\d{1,3}) hari terakhir\b/);
  if(days&&+days[1])return [budget.add(now,1-Number(days[1])),next];
  if(/\b(?:minggu|pekan) terakhir\b/.test(q))return [budget.add(now,-6),next];
  return null
 }
 function answer(question,book,view,now,confirmed=false,plan=null){
  const q=question.trim().toLowerCase(),b=plan||budget.calculate(book,view,now);
  const month=now.slice(0,7);
  const named=items=>items.filter(p=>q.includes(p.name.toLowerCase())).sort((a,b)=>b.name.length-a.name.length)[0];
  const pot=named(view.pots),wallet=named(view.wallets),goals=view.pots.filter(p=>p.goal);
  const result=(title,text,topic='spending')=>({title,text,topic});
  if(/beli|belanja seharga|kalau.*\d|bayar.*\d/.test(q)&&!/(nabung|menabung|tabung|sisih)/.test(q)){
   const {n,formula}=purchase(q);
   if(!n)return result('Berapa totalnya?', 'Tulis harga total, misalnya “Beli sepatu total Rp300.000”.','help');
   if(formula&&!confirmed)return {...result('Cek total pembelian',formula+' = '+rp(n)+'. Sudah benar?','help'),confirm:true};
   const row=pot&&!pot.goal?b.items.find(x=>x.p.id===pot.id):null;
   const {free,remaining,shortfall,daily}=budget.simulate(b,n,row);
   const source=row?'Pos '+row.p.name:'Semua pos belanja';
   const effect=shortfall?'Kurang '+rp(shortfall)+' dari dana bebas.':'Sisa dana bebas '+rp(remaining)+'. Jika dibagi selama '+b.days+' hari termasuk hari ini, rata-ratanya '+rp(daily)+' per hari.';
   return result('Simulasi '+rp(n),source+' punya '+rp(free)+' di luar tabungan dan tagihan. '+effect+(wallet&&wallet.left<n?' Saldo '+wallet.name+' juga belum cukup.':'')+' Cek saldo pos dan dompet sebelum membeli.','purchase')
  }
  if(/tabung|nabung|sisih|target/.test(q)){
   const duration=/\b(\d+)\s*(bulan|tahun)\b/g;
   const normalized=q.replace(/\bsetahun\b/g,'1 tahun').replace(/\bsebulan\b/g,'1 bulan');
   const times=[...normalized.matchAll(duration)];
   const target=named(goals);
   const remainder=normalized.replace(duration,'').replace(target?.name.toLowerCase()||'','');
   const amounts=prices(remainder);
   const months=times.length===1?Number(times[0][1])*(times[0][2]==='tahun'?12:1):0;
   if(amounts.length>1||amounts.some(x=>!x.money&&x.value<100)||!months||months>1200||/\b(minggu|pekan|hari|tahun|bulan)\b/.test(remainder)){
    return result('Rencana tabungan','Sebutkan target dan waktu dalam bulan atau tahun, misalnya “Nabung 3 juta dalam 6 bulan”.','help')
   }
   const n=amounts[0]?.value;
   const goal=target||(!n&&goals.length===1&&!/untuk|buat/.test(q)?goals[0]:null);
   if(!goal&&!n)return result('Rencana tabungan','Sebutkan nama target atau nominal yang ingin ditabung.','help');
   if(goal&&n&&n!==goal.goal)return result('Pilih satu target','Nominal berbeda dari target '+goal.name+'. Tanyakan nama target atau nominal saja beserta tenggatnya.','help');
   const missing=goal?Math.max(0,goal.goal-goal.left):n;
   const monthly=Math.ceil(missing/months);
   return result(goal?'Target '+goal.name:'Rencana '+rp(n),!missing?'Target sudah tercapai.':'Masih perlu '+rp(missing)+'. Untuk '+months+' bulan, sisihkan '+rp(monthly)+' per bulan atau sekitar '+rp(Math.ceil(missing/(months*30)))+' per hari (30 hari per bulan).'+(monthly>b.free?' Setoran ini melebihi dana bebas saat ini. Coba tenggat lebih panjang.':''),'saving')
  }
  if(/saldo|sisa|jatah|anggaran|tagihan/.test(q)){
   if(wallet)return result(wallet.name,'Saldo tercatat '+rp(wallet.left)+'.','budget');
   if(pot)return result(pot.name,'Saldo pos '+rp(pot.left)+'. '+(pot.goal?'Ini pos tabungan.':'Saran belanja hari ini '+rp(b.items.find(x=>x.p.id===pot.id).daily)+'.'),'budget');
   return result('Sisa hari ini '+rp(b.daily),'Total saldo '+rp(view.total)+'. Dana bebas '+rp(b.free)+' untuk '+b.days+' hari, setelah memperhitungkan batas pos, tabungan, dan tagihan '+rp(b.reserved)+'.','budget')
  }
  const range=dateRange(q,now);
  if(!range&&/minggu|pekan|kemarin|hari terakhir|tahun lalu/.test(q))return result('Periode mana?','Pilih hari ini, kemarin, minggu ini, minggu lalu, atau bulan lalu.','help');
  if(range||/keluar|belanja|habis|boros|naik|meningkat|besar|banyak|masuk|penghasilan|minggu|hari ini|jajan|hemat|uang|turun/.test(q)||pot||wallet){
   const prior=/bulan lalu/.test(q),r=monthly(book,view,prior?periods.shiftMonth(month,-1):month,now);
   const income=/masuk|penghasilan/.test(q);
   if(range||pot||wallet){
    const [start,end]=range||[r.month+'-01',prior?month+'-01':budget.add(now,1)];
    const matches=book.entries.filter(e=>!e.correction&&e.date>=start&&e.date<end&&e.type===(income?'in':'out')&&(!pot||e.id===pot.id)&&(!wallet||(e.wallet??1)===wallet.id));
    return result((income?'Masuk ':'Keluar ')+rp(matches.reduce((a,e)=>a+e.n,0)),matches.length+' transaksi'+(pot?' di pos '+pot.name:'')+(wallet?' lewat '+wallet.name:'')+' dari '+start+' sampai '+budget.add(end,-1)+'.')
   }
   if(income)return result('Masuk '+rp(r.income[0]),'Uang masuk selama '+r.month+', di luar transfer dan saldo awal.');
   const top=r.byPot[0],up=r.byPot.filter(x=>x.a>x.b).sort((a,b)=>(b.a-b.b)-(a.a-a.b))[0];
   if(!top||!top.a)return result('Belum ada belanja','Belum ada pengeluaran tercatat pada '+r.month+'.');
   const diff=r.out[0]-r.out[1];
   const delta=r.out[1]?' Dibanding tanggal 1–'+r.cut+' pada '+r.previous+', total '+(diff===0?'tetap':(diff>0?'naik ':'turun ')+rp(Math.abs(diff)))+'.'+(up?' Kenaikan terbesar di '+up.name+' (+'+rp(up.a-up.b)+').':''):' Belum ada pembanding di bulan sebelumnya.';
   return result('Keluar '+rp(r.out[0]),'Pos terbesar pada '+r.month+' adalah '+top.name+' ('+rp(top.a)+').'+delta)
  }
  return result('Aku belum paham','Coba tanya soal pengeluaran, saldo dompet, target tabungan atau dampak pembelian.','help')
 }
 return {nominal,receipt,monthly,exportData,answer}
})();
if(typeof module!=='undefined')module.exports=Major;
