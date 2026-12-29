'use strict';
const { createResolver, validSecret } = require('../api/_lib/seedance26-webhook-secret');
// Verify the documented service-to-service capability, not the value.
// Never expose the signing secret to the builder output or client bundle.
async function main(env=process.env, resolve=createResolver()){
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='codex/seedance26-standard-preview')return;
 if(env.SEEDANCE26_PREVIEW_QUOTE!=='true'||env.SEEDANCE26_PREVIEW_GENERATION!=='false'||
   env.SEEDANCE26_GENERATION_ENABLED!=='false'||env.SEEDANCE26_FLASH_GENERATION_ENABLED!=='false')throw Error('preview_read_only_required');
 const result=await resolve({WAVESPEED_API_KEY:env.WAVESPEED_API_KEY,SEEDANCE26_WEBHOOK_SECRET_SOURCE:'provider'});
 if(!validSecret(result))throw Error('provider_secret_unavailable');
 console.log('SEEDANCE26_PROVIDER_WEBHOOK_SOURCE verified=true');
}
if(require.main===module)main().catch(()=>{console.error('SEEDANCE26_PROVIDER_WEBHOOK_SOURCE verified=false');process.exitCode=1;});
module.exports={main};
