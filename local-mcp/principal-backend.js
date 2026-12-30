'use strict';
const {createExistingApiBackend}=require('./existing-api-backend');
const {createReferenceImporter,parseHosts}=require('./reference-import');
const {isConfirmed}=require('../api/_lib/confirmed-auth');
// Private in-process requests only. No HTTP header or body can inject identity.
function createPrincipalBackend({db,startModule,statusModule,pricedModule,timeoutMs}){
 const identities=new WeakMap();
 const authenticate=async req=>identities.get(req)||{ok:false,status:401,body:{error:'UNAUTHORIZED'}};
 const resolveAccount=async userId=>{
  const {data,error}=await db.auth.admin.getUserById(userId);
  const user=data?.user;
  if(error||user?.id!==userId||!isConfirmed(user)||user.banned_until&&Date.parse(user.banned_until)>Date.now())return {ok:false};
  return {ok:true,user,supabase:db};
 };
 const startHandler=pricedModule.createHandler(startModule.createHandler(authenticate));
 const statusHandler=statusModule.createHandler(authenticate);
 const bindRequest=(req,auth)=>identities.set(req,auth);
 const backend=createExistingApiBackend({resolveAccount,bindRequest,startHandler,statusHandler,timeoutMs});
 const hosts=parseHosts(process.env.PINA_MCP_FILE_DOWNLOAD_HOSTS);
 if(hosts.size&&process.env.SUPABASE_URL){
  const {createHandler}=require('../api/reference-image-confirm-upload');
  const importer=createReferenceImporter({hosts,resolveAccount,bindRequest,confirmHandler:createHandler(authenticate),storageOrigin:process.env.SUPABASE_URL});
  if(importer)backend.importReference=importer;
 }
 return backend;
}
module.exports={createPrincipalBackend};
