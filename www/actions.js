'use strict';
// Each shared action belongs to exactly one screen. Form-local buttons keep
// their own handlers and never register in this table.
function actionTable(){
 const owners=new Map();
 function register(names,run){
  for(const name of names.split(/\s+/)){
   if(owners.has(name))throw Error('Aksi ganda: '+name);
   owners.set(name,run)
  }
 }
 function dispatch(event){
  const button=event.target.closest('[data-do]');
  if(!button||button.disabled||event.defaultPrevented)return;
  const [action,value]=button.dataset.do.split(':');
  return owners.get(action)?.({event,button,action,value})
 }
 return {register,dispatch}
}
const Actions=actionTable();
if(typeof module!=='undefined')module.exports=actionTable;
else document.addEventListener('click',e=>{
 try{
  const task=Actions.dispatch(e);
  if(task?.catch)task.catch(failure)
 }catch(err){failure(err)}
});
