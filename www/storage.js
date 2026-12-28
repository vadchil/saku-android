'use strict';
let guestRevision='',accountRevision=null;
async function openGuest(){
 const result=await invoke('read_budget');
 guestRevision=result?.revision||'';
 return guestRevision?result.data:result
}
async function writeBook(next,previous,resolve='',reset=false){
 if(!signedIn()){
  const data=JSON.stringify(next);
  const guard=guestRevision?{revision:guestRevision}:{previous};
  const revision=await invoke('save_budget',{data,...guard});
  guestRevision=revision||'';
  return data
 }
 const data=JSON.stringify(Books.prepare(next,reset));
 const known=accountRevision;
 const guard=known?.uid===profile.uid&&known.version&&known.data===previous?
  {version:known.version}:{previous:previous||''};
 const res=await cloudCall('syncWrite',{data,...guard,resolve,restore:reset&&!!previous});
 if(res.uid!==profile.uid)throw Error('Akun berubah. Buka ulang Saku.');
 accountRevision={uid:res.uid,version:res.version,data};
 syncMeta=res;
 if(resolve)conflict=null;
 return data
}
function acceptBook(data,book,balances){
 cache=data;state=book;
 if(balances)Projections.remember(book,balances);
 view=Projections.get(book).view
}
