'use strict';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid=v=>typeof v==='string'&&UUID.test(v);
function createHandler({authenticate=req=>require('./_lib/confirmed-auth').requireConfirmedAuth(req)}={}) {
 return async function(req,res){
  res.setHeader('Cache-Control','private, no-store');
  const answer=(status,body)=>res.status(status).json(body);
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return answer(405,{ok:false,error:'method_not_allowed'});}
  const auth=await authenticate(req);
  if(!auth.ok)return answer(auth.status,auth.body);
  const {user,supabase:db}=auth;
  try{
   let name,args;
   if(req.method==='GET'){
    const q=req.query||{},id=q.request_id,task=q.task_id;
    if((id===undefined)===(task===undefined)|| id!==undefined&&!isUuid(id)||task!==undefined&&!isUuid(task))
      return answer(400,{ok:false,error:'invalid_id'});
    name='seedance26_request_state';args={p_user_id:user.id,p_request_id:id??null,p_task_id:task??null};
   }else{
    // Explicit same-origin UI click, bearer auth; never close an existing task.
    const b=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!b||Object.keys(b).length!==2||b.action!=='close_if_unmapped'||!isUuid(b.request_id))return answer(400,{ok:false,error:'invalid_request'});
    name='seedance26_close_unmapped_request';args={p_user_id:user.id,p_request_id:b.request_id};
   }
   const result=await db.rpc(name,args);
   const state=result?.data;
   if(result?.error||!state||!['unknown','closed','retired','pending','linked','failed'].includes(state.state))
     return answer(503,{ok:false,error:'state_unavailable'});
   return answer(200,{ok:true,...state});
  }catch{return answer(503,{ok:false,error:'state_unavailable'});}
 };
}
module.exports=createHandler();
module.exports.createHandler=createHandler;
