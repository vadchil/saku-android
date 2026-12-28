'use strict';
// Keep editable values only in the current flow. Password-style inputs are
// local too. Do not persist, log, or carry drafts across account revisions.
const FormDraft=(()=>{
 const controls=root=>[...root.querySelectorAll('input,select,textarea')];
 const values=root=>controls(root).map(el=>({value:el.value,checked:el.checked}));
 function signature(root){
  return JSON.stringify([values(root),root.querySelector('[data-pot].active')?.dataset.pot])
 }
 function capture(root,uid,revision){
  const fields=values(root);
  return {
   valid:(owner,current)=>(uid||'')===(owner||'')&&current===revision,
   restore(target){
    controls(target).forEach((el,i)=>{
     const saved=fields[i];
     if(!saved)return;
     if(el.value!==saved.value)el.value=saved.value;
     if(saved.checked!==undefined)el.checked=saved.checked
    })
   }
  }
 }
 return {capture,signature}
})();
if(typeof module!=='undefined')module.exports=FormDraft;
