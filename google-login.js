(function(root){
  'use strict';
  const KEY='pina.google-login.pending.v1';
  const TTL=10*60*1000;
  const callback='/google-login.html';
  function supported(cfg,origin){
    return cfg?.googleLoginEnabled===true && cfg.googleLoginOrigin===origin &&
      /^https:\/\/[a-z0-9.-]+$/i.test(origin) &&
      /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.supabaseUrl||'') &&
      /^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.supabaseAnonKey||'');
  }
  async function providerEnabled(cfg,origin,fetcher){
    if(!supported(cfg,origin))return false;
    try{
      const response=await fetcher(cfg.supabaseUrl+'/auth/v1/settings',{
        headers:{apikey:cfg.supabaseAnonKey},credentials:'omit',cache:'no-store',redirect:'error'
      });
      return response.ok && (await response.json())?.external?.google===true;
    }catch(_){return false;}
  }
  function startPath(search,mcp){
    const p=new URLSearchParams({start:'1'});
    const next=mcp.single(search,'mcpNext');
    if(next)p.set('mcpNext',next);
    return callback+'?'+p;
  }
  function backPath(next,mcp){
    return '/login.html'+(mcp.validNext(next)?'?mcpNext='+encodeURIComponent(next):'');
  }
  function readPending(storage,now,mcp){
    try{
      const item=JSON.parse(storage.getItem(KEY));
      if(!item||!Number.isFinite(item.at)||item.at>now||now-item.at>TTL)return null;
      return {next:mcp.validNext(item.next)?item.next:null};
    }catch(_){return null;}
  }
  async function run({cfg,loc,history,storage,mcp,fetcher,createClient,verify,starter,status,back,now=Date.now}){
    let next=null;
    try{
      const p=new URLSearchParams(loc.search);
      const starting=p.getAll('start').length===1&&p.get('start')==='1'&&!p.has('code')&&!p.has('error');
      if(starting)next=mcp.single(loc.search,'mcpNext');
      else{
        const pending=readPending(storage,now(),mcp);
        storage.removeItem(KEY);
        next=pending?.next||null;
        // Remove OAuth parameters before any outbound requests.
        history.replaceState(null,'',callback);
        if(!pending||p.has('error')||p.has('error_code')||p.getAll('code').length!==1||!p.get('code'))throw Error('callback');
      }
      back(backPath(next,mcp));
      if(!supported(cfg,loc.origin))throw Error('disabled');
      if(starting&&!await providerEnabled(cfg,loc.origin,fetcher))throw Error('disabled');
      const client=createClient(cfg.supabaseUrl,cfg.supabaseAnonKey,{
        auth:{flowType:'pkce',detectSessionInUrl:false}
      });
      if(starting){
        storage.setItem(KEY,JSON.stringify({next,at:now()}));
        const result=await client.auth.signInWithOAuth({provider:'google',options:{
          redirectTo:loc.origin+callback,skipBrowserRedirect:true
        }});
        if(result.error||!result.data?.url)throw Error('oauth');
        const url=new URL(result.data.url);
        if(url.origin!==cfg.supabaseUrl||url.pathname!=='/auth/v1/authorize')throw Error('destination');
        loc.replace(url.href);
        return true;
      }
      const result=await client.auth.exchangeCodeForSession(p.get('code'));
      if(result.error||!result.data?.session?.user?.id)throw Error('exchange');
      const checked=await verify(client);
      if(checked.state!=='confirmed'||checked.user?.id!==result.data.session.user.id)throw Error('verify');
      loc.replace(mcp.sessionPath(next)||starter()||'/profile.html');
      return true;
    }catch(_){
      try{storage.removeItem(KEY);}catch(_){}
      back(backPath(next,mcp));
      status('Googleログインを完了できませんでした。登録済みのメールアドレスで再度お試しください。');
      return false;
    }
  }
  const api={supported,providerEnabled,startPath,backPath,run};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.PinaGoogleLogin=api;
})(typeof window==='undefined'?globalThis:window);
