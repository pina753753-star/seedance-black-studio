(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  let active=null,epoch=0,busy=false,savePending=false;
  const status=(message)=>{$('creatorIdentityStatus').textContent=message;};
  const ready=(on)=>{$('creatorUsername').disabled=!on;$('creatorIdentitySave').disabled=!on;};
  const clear=()=>{
    active=null;++epoch;busy=false;savePending=false;
    $('creatorIdentityPanel').hidden=true;$('creatorUsername').value='';$('creatorPrivateId').textContent='';status('');ready(false);
  };
  async function tokenFor(context){
    const {data,error}=await context.client.auth.getSession();
    if(error||data?.session?.user?.id!==context.id||!data?.session?.access_token)throw Error('session');
    return data.session.access_token;
  }
  async function request(context,method,username){
    const token=await tokenFor(context);
    const response=await fetch('/api/creator-identity',{
      method,cache:'no-store',headers:{Authorization:'Bearer '+token,...(method==='POST'?{'Content-Type':'application/json'}:{})},
      ...(method==='POST'?{body:JSON.stringify({username})}:{})
    });
    const data=await response.json().catch(()=>({}));
    if(response.ok&&data.ok===true&&data.userId===context.id)return data;
    throw Error(data.error==='username_taken'?'taken':data.error==='invalid_username'?'invalid':'unavailable');
  }
  async function load(client,user){
    if(!client||!user?.id){clear();return;}
    // Auth refresh and checkout polling must not overwrite an unsaved edit.
    if(active?.id===user.id&&busy)return;
    if(active?.id===user.id&&active.loaded)return;
    const context={client,id:user.id,loaded:false};active=context;const ticket=++epoch;busy=true;savePending=false;
    $('creatorIdentityPanel').hidden=false;$('creatorPrivateId').textContent=user.id;
    $('creatorUsername').value='';ready(false);status('読み込み中…');
    try{
      const data=await request(context,'GET');
      if(ticket!==epoch)return;
      $('creatorUsername').value=data.username?'@'+data.username:'';
      status(data.username?'保存済み':'まだ設定されていません');
      context.loaded=true;ready(true);
    }catch(_){if(ticket===epoch)status('ユーザー名を確認できません。ページを再読み込みしてお試しください。');}
    finally{if(ticket===epoch)busy=false;}
  }
  $('creatorIdentityForm').addEventListener('submit',async(event)=>{
    event.preventDefault();if(!active?.loaded||savePending)return;
    const context=active,ticket=epoch,name=$('creatorUsername').value;
    savePending=true;ready(false);status('保存中…');
    try{
      const data=await request(context,'POST',name);
      if(ticket!==epoch)return;
      $('creatorUsername').value='@'+data.username;
      status('保存しました');
    }catch(error){
      if(ticket!==epoch)return;
      status(error.message==='taken'?'このユーザー名はすでに使われています。別の名前を選んでください。':error.message==='invalid'?'英数字とアンダーバーで3〜24文字、先頭は英数字にしてください。予約済みの名前も使えません。':'保存できませんでした。時間をおいてもう一度お試しください。');
    }finally{if(ticket===epoch){savePending=false;ready(true);}}
  });
  $('creatorIdCopy').addEventListener('click',async()=>{
    if(!active)return;
    try{await navigator.clipboard.writeText(active.id);status('ユーザーIDをコピーしました');}
    catch(_){status('ユーザーIDを長押ししてコピーしてください。');}
  });
  window.PinaCreatorIdentity={load,clear};
})();
