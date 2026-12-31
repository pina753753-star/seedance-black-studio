'use strict';
// This exact confirmed owner is authorized to spend existing operator-granted
// credits on the public models that otherwise require paid balances. No plan,
// grant, moderation or provider eligibility changes.
const {readSubscriptionAccess}=require('./credit-access');
const OWNER_EMAIL='hinaran53@gmail.com';
const TABLE='owner_model_credit_control';
async function ownerModelCreditAccess(db,user,env=process.env){
 const off={enabled:false,freeCredits:0,eligibleCredits:0};
 if(env.VERCEL_ENV!=='production'||env.VERCEL_GIT_COMMIT_REF!=='main'||
     !user?.id||String(user.email||'').trim().toLowerCase()!==OWNER_EMAIL)return off;
 try{
  const [control,profile]=await Promise.all([
    db.from(TABLE).select('owner_id,enabled').eq('control_key','owner_model_credit').maybeSingle(),
    db.from('profiles').select('id,email,role,account_status').eq('id',user.id).maybeSingle()
  ]);
  if(control.error||profile.error||control.data?.enabled!==true||control.data.owner_id!==user.id||
    profile.data?.id!==user.id||profile.data.role!=='admin'||String(profile.data.email||'').trim().toLowerCase()!==OWNER_EMAIL||
    String(profile.data.account_status||'active')!=='active')return off;
  const access=await readSubscriptionAccess(db,user.id);
  if(!access.ok||access.accountStatus!=='active')return off;
  const freeCredits=Number(access.balanceRow?.free_credits||0),eligibleCredits=Number(access.balance);
  if(!Number.isSafeInteger(freeCredits)||freeCredits<0||!Number.isSafeInteger(eligibleCredits)||eligibleCredits<0)return off;
  return {enabled:true,freeCredits,eligibleCredits};
 }catch(_){return off}
}
module.exports={ownerModelCreditAccess,OWNER_EMAIL,TABLE};
