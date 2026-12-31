(function(){
  const STANDARD_MODEL='bytedance/seedance-2.0';
  const FAST_MODEL='bytedance/seedance-2.0-fast';
  const SEEDANCE_25_TURBO_MODEL='bytedance/seedance-2.5';
  const SEEDANCE_25_STANDARD_MODEL='bytedance/seedance-2.5-standard';
  const PRICING_SAFETY_MULTIPLIER=1.15;
  const SEEDANCE_25_PRICING={
    [SEEDANCE_25_TURBO_MODEL]:{maxCredits:600,creditsPerSecond:{'720p':550/30,'1080p':20}},
    [SEEDANCE_25_STANDARD_MODEL]:{maxCredits:990,creditsPerSecond:{'480p':495/30,'720p':990/30}}
  };
  const DEFAULTS_APPLIED_KEY='flowvidPricingDefaultsV2';
  const DRAFT_KEY='flowvidGenerateDraft';

  function roundUpToFive(value,maxCredits=400){
    return Math.ceil(Math.max(50,Math.min(maxCredits,value))/5)*5;
  }

// Approved 2.0 1080p floor: 24fps / 1024 tokens, $7.7/M tokens,
// FX180 + OpenRouter5.5%, API reserve20% + JPY20, Stripe3.6%,
// tax-exclusive proceeds and legacy annual10%-off Ultimate unit value.
// Budget assumptions, not a guarantee of actual profit. Other models unchanged.
function seedance20Minimum(model,resolution,duration,aspectRatio='9:16'){
  if(model!=='bytedance/seedance-2.0'||resolution!=='1080p')return 0;
  const pixels={'1:1':1080*1080,'4:3':1440*1080,'3:4':1080*1440,'16:9':1920*1080,'9:16':1080*1920}[aspectRatio]||1080*1920;
  const providerUsd=pixels*24*duration/1024*0.0000077;
  const netYenPerCredit=(15800/5100)*0.9*(1/1.1-0.036);
  return Math.ceil((providerUsd*180*1.055*1.2+20)/netYenPerCredit/5)*5;
}

// Seedance 2.0 / Fast 480p 4-15s (text/image/image-reference): see api/_lib/video-pricing.js.
function seedance20Right480Credits(model,resolution,mode,duration,aspectRatio='9:16',storyboardOrigin=false){
  const unit={'bytedance/seedance-2.0':7.0,'bytedance/seedance-2.0-fast':4.2}[model];
  // storyboard-origin generations (reference_to_video + ui_origin=storyboard) keep the legacy price
  if(!unit||resolution!=='480p'||storyboardOrigin===true)return null;
  if(!['text_to_video','image_to_video','reference_to_video'].includes(mode))return null;
  if(!Number.isInteger(duration)||duration<4||duration>15)return null;
  const size={'16:9':[854,480],'9:16':[480,854],'4:3':[640,480],'3:4':[480,640],'1:1':[480,480]}[aspectRatio]||[480,854];
  const credits=(size[0]*size[1]*duration*24/1024/1000000)*unit*170*1.055*2/3.725;
  return Math.max(10,Math.ceil(credits/5-1e-9)*5);
}

  function computeCredits({duration,resolution,model,mode,plan,aspectRatio,aspect_ratio,storyboardOrigin}){
    if(model==='bytedance/seedance-2.6'||model==='bytedance/seedance-2.6-flash')return null; // exact server quote, never legacy estimate
    if(model==='kwaivgi/kling-v4.0/text-to-video')return window.flowvidKling40TextCredits?.(duration,resolution)??null;
    if(model==='kwaivgi/kling-v4.0/reference-to-video')return window.flowvidKling40ReferenceCredits?.(duration,resolution)??null;
    if(model==='kwaivgi/kling-v4.5-preview')return window.flowvidKling45Credits?.(duration,resolution,mode)??null;
    const right480=seedance20Right480Credits(model,resolution,mode,duration,aspectRatio||aspect_ratio||'9:16',storyboardOrigin===true);
    if(right480!==null)return right480;
    const minimum=seedance20Minimum(model,resolution,duration,aspectRatio||aspect_ratio||'9:16');
    const seedance25Pricing=SEEDANCE_25_PRICING[model];
    if(seedance25Pricing){
      const creditsPerSecond=seedance25Pricing.creditsPerSecond[resolution]||seedance25Pricing.creditsPerSecond['720p'];
      return roundUpToFive(duration*creditsPerSecond,seedance25Pricing.maxCredits);
    }
    const multiplier=(model===FAST_MODEL||model==='bytedance/seedance-2.0-lite')?0.8:1;
    const maxCredits=400;
    if(mode==='storyboard')return Math.max(minimum,roundUpToFive(Math.max(50,duration*12),maxCredits));
    let credits=80;
    credits+=Math.max(0,duration-5)*15;
    if(resolution==='1080p')credits+=100;
    if(resolution==='480p')credits-=20;
    if(mode==='text_to_video')credits-=10;
    credits+=15;
    const modeMultiplier=mode==='reference_to_video'?PRICING_SAFETY_MULTIPLIER:1;
    return Math.max(minimum,roundUpToFive(credits*multiplier*modeMultiplier,maxCredits));
  }
  window.flowvidComputeCredits=computeCredits;

  function calculateCredits(){
    const duration=Number(document.getElementById('duration')?.value||5);
    const resolution=document.getElementById('resolution')?.value||'720p';
    const model=document.getElementById('model')?.value||FAST_MODEL;
    const mode=window.flowvidGenerationMode||document.querySelector('[data-mode].on')?.dataset?.mode||localStorage.getItem('flowvidGenerateMode')||'reference_to_video';
    const plan=localStorage.getItem('flowvidPlan')||localStorage.getItem('plan')||'free';
    return computeCredits({duration,resolution,model,mode,plan,aspectRatio:document.getElementById('aspect')?.value||'9:16',storyboardOrigin:window.flowvidStoryboardOrigin===true});
  }

  function syncCreditButton(){
    const button=document.getElementById('create');
    if(!button||button.disabled)return;
    if(['bytedance/seedance-2.6','bytedance/seedance-2.6-flash'].includes(document.getElementById('model')?.value))return;
    const expected='作成する ✦ '+calculateCredits();
    if(button.textContent!==expected)button.textContent=expected;
  }

  function clearStoredReferences(){
    try{
      const draft=JSON.parse(localStorage.getItem(DRAFT_KEY)||'{}');
      delete draft.referenceUrls;
      localStorage.setItem(DRAFT_KEY,JSON.stringify(draft));
    }catch(_){
      localStorage.removeItem(DRAFT_KEY);
    }
  }

  function clearUploadedImages(){
    const file=document.getElementById('file');
    if(file)file.value='';

    let guard=0;
    while(document.querySelector('#assets .thumb')&&guard<12){
      if(typeof window.removeAsset==='function')window.removeAsset(0);
      else document.querySelector('#assets .thumb')?.remove();
      guard++;
    }

    clearStoredReferences();
    document.querySelectorAll('#assets .thumb').forEach(el=>el.remove());
  }
  window.flowvidClearUploadedImages=clearUploadedImages;

  function installModeImageReset(){
    if(window.__flowvidModeImageResetInstalled)return;
    window.__flowvidModeImageResetInstalled=true;
    document.querySelectorAll('.tabs button[data-mode]').forEach(button=>{
      button.addEventListener('click',()=>{
        const current=document.querySelector('.tabs button.on')?.dataset?.mode||localStorage.getItem('flowvidGenerateMode')||'';
        const next=button.dataset.mode||'';
        if((current==='reference_to_video'&&next==='image_to_video')||(current==='image_to_video'&&next==='reference_to_video'))clearUploadedImages();
      },true);
    });
  }

  function moderationUiMessage(data){
    const code=String(data?.error||'');
    const category=String(data?.errorCategory||'');
    if(code==='content_policy_violation'){
      return 'アップロードした画像またはプロンプトの内容が、生成AIのコンテンツポリシーに抵触したため生成できませんでした。内容を変更して再度お試しください。クレジットは消費されていません。';
    }
    if(code==='content_safety_check_unavailable'||code==='moderation_unavailable'||category==='moderation_unavailable'){
      return '現在コンテンツの安全確認を行えないため、生成を開始できません。しばらくしてからもう一度お試しください。クレジットは消費されていません。';
    }
    return '';
  }

  function installModerationErrorDisplay(){
    if(window.__flowvidModerationErrorDisplayInstalled||typeof window._ptFail!=='function')return;
    window.__flowvidModerationErrorDisplayInstalled=true;
    const originalFail=window._ptFail;
    window._ptFail=function(taskId,errMsg,refunded){
      const message=window.__flowvidPendingModerationMessage||'';
      window.__flowvidPendingModerationMessage='';
      if(!message)return originalFail(taskId,errMsg,refunded);
      originalFail(taskId,message,false);
      const card=document.querySelector('[data-ptask-id="'+CSS.escape(String(taskId||''))+'"]');
      const frame=card?.querySelector('[data-ptask-frame]');
      if(!frame)return;
      frame.querySelectorAll('p').forEach(p=>{
        if((p.textContent||'').includes('返金状況を確認できませんでした'))p.remove();
      });
      frame.querySelector('[data-pt-copy-id]')?.remove();
    };
  }

  function installGenerationImageReset(){
    if(window.__flowvidGenerationImageResetInstalled)return;
    window.__flowvidGenerationImageResetInstalled=true;
    const originalFetch=window.fetch.bind(window);
    window.fetch=async function(input,init){
      let isSeedanceStart=false;
      let submittedMode=null;
      let submittedUrls=[];
      let submittedThumbSrcs=[];
      try{
        const url=typeof input==='string'?input:(input&&input.url)||'';
        if(String(url).includes('/api/seedance-start')){
          isSeedanceStart=true;
          submittedThumbSrcs=[...document.querySelectorAll('#assets .thumb img')].map(el=>el.currentSrc||el.src);
          const bodyStr=typeof init?.body==='string'?init.body:'';
          if(bodyStr){
            const body=JSON.parse(bodyStr);
            submittedMode=body.mode||null;
            if(!submittedMode){
              if(body.first_frame_url)submittedMode='image_to_video';
              else if(body.reference_url||body.reference_urls)submittedMode='reference_to_video';
            }
            if(submittedMode==='image_to_video'&&body.first_frame_url){
              submittedUrls=[body.first_frame_url];
            }else if(submittedMode==='reference_to_video'){
              const refs=Array.isArray(body.reference_urls)?body.reference_urls:(body.reference_url?[body.reference_url]:[]);
              refs.forEach(u=>{const s=typeof u==='string'?u:(u&&u.image_url&&u.image_url.url)||'';if(s)submittedUrls.push(s);});
            }
          }
        }
      }catch(_){}
      const response=await originalFetch(input,init);
      if(!isSeedanceStart)return response;
      try{
        const data=await response.clone().json().catch(()=>null);
        if(!response.ok){
          const message=moderationUiMessage(data);
          if(message)window.__flowvidPendingModerationMessage=message;
          return response;
        }
        const hasJob=Boolean(data?.jobId||data?.job_id||data?.pollingUrl||data?.polling_url||data?.response);
        if(data?.ok===false||!hasJob)return response;
        if(submittedMode!=='image_to_video'&&submittedMode!=='reference_to_video')return response;
        if(!submittedUrls.length)return response;
        setTimeout(()=>{
          const curSrcs=[...document.querySelectorAll('#assets .thumb img')].map(el=>el.currentSrc||el.src);
          const same=submittedThumbSrcs.length===curSrcs.length&&submittedThumbSrcs.every((u,i)=>curSrcs[i]===u);
          if(same)clearUploadedImages();
        },0);
      }catch(_){}
      return response;
    };
  }

  function applyPricingDefaults(select){
    if(localStorage.getItem(DEFAULTS_APPLIED_KEY))return;
    select.value=FAST_MODEL;
    const duration=document.getElementById('duration');
    const resolution=document.getElementById('resolution');
    if(duration)duration.value='5';
    if(resolution)resolution.value='720p';
    localStorage.setItem(DEFAULTS_APPLIED_KEY,'1');
  }

  function installCreditSync(){
    if(window.__flowvidCreditSyncInstalled)return;
    window.__flowvidCreditSyncInstalled=true;
    ['model','duration','resolution','aspect'].forEach(id=>{
      document.getElementById(id)?.addEventListener('change',()=>setTimeout(syncCreditButton,0));
    });
    document.querySelectorAll('[data-mode]').forEach(button=>{
      button.addEventListener('click',()=>setTimeout(syncCreditButton,0));
    });
    const create=document.getElementById('create');
    if(create){
      const observer=new MutationObserver(()=>syncCreditButton());
      observer.observe(create,{childList:true,subtree:true,characterData:true});
      window.__flowvidCreditButtonObserver=observer;
    }
    const assets=document.getElementById('assets');
    if(assets){
      const assetsObserver=new MutationObserver(()=>setTimeout(syncCreditButton,0));
      assetsObserver.observe(assets,{childList:true,subtree:true});
      window.__flowvidAssetsObserver=assetsObserver;
    }
  }

  // 対象selectのFastオプションを保証する。既にvalue="bytedance/seedance-2.0-fast"の
  // optionが存在する場合は表示ラベルだけ整え、重複した選択肢は作らない
  // (旧Liteのoptionが残っていれば削除する)。Fastオプションがまだ無く、
  // 旧Lite optionだけが存在する場合(古いキャッシュ由来のページ等)は、
  // 後方互換のためLiteをFastへ移行する。
  function ensureFastModelOption(select){
    if(!select)return;
    const options=Array.from(select.options);
    const legacyOption=options.find(item=>item.value==='bytedance/seedance-2.0-lite');
    const fastOption=options.find(item=>item.value===FAST_MODEL);
    if(fastOption){
      fastOption.textContent='Seedance 2.0 Fast';
      if(legacyOption)legacyOption.remove();
      return;
    }
    if(legacyOption){
      legacyOption.value=FAST_MODEL;
      legacyOption.textContent='Seedance 2.0 Fast';
    }
  }

  function applyFastModelPricing(){
    if(!/\/generate-prod\.html(?:$|[?#])/i.test(location.pathname+location.search))return;
    const select=document.getElementById('model');
    if(!select)return;

    ensureFastModelOption(select);
    ensureFastModelOption(document.getElementById('sbModel'));

    const resolution=document.getElementById('resolution');
    const option720=Array.from(resolution?.options||[]).find(item=>item.value==='720p');
    const option1080=Array.from(resolution?.options||[]).find(item=>item.value==='1080p');
    if(option720)option720.textContent='720p（おすすめ）';
    if(option1080)option1080.textContent='1080p（高画質・最終出力向け）';

    applyPricingDefaults(select);
    const inlineEstimate=window.__flowvidNativeCreditEstimate||window.creditEstimate;
    window.__flowvidNativeCreditEstimate=inlineEstimate;
    window.creditEstimate=()=>['bytedance/seedance-2.6','bytedance/seedance-2.6-flash'].includes(select.value)?inlineEstimate?.()??null:calculateCredits();
    window.__flowvidFastCreditEstimate=true;
    installCreditSync();
    installModeImageReset();
    installGenerationImageReset();
    installModerationErrorDisplay();
    if(typeof window.updateCreditUi==='function')window.updateCreditUi();
    syncCreditButton();
  }

  // 「過去動画」欄の表示件数案内。APIは最大50件までしか返さないため、
  // flowvid-history.jsが発行するflowvid:history-countイベント(生の取得件数と
  // 実際に画面へ描画された件数の両方)を元に、50件未満なら「現在○件」、
  // ちょうど50件なら「これより古い動画は表示されない」旨を出す。
  // displayedCount(現在のモードタブでの絞り込み後の実描画件数)が0の場合は、
  // 一覧が「まだ動画がありません」と空表示になっているのに「最新50件を表示中
  // です」等の矛盾した案内が出ないよう、案内自体を非表示にする。countがnull
  // (API失敗時のローカルフォールバック)の場合も件数が確認できないため出さない。
  function updateHistoryCountNote(count,displayedCount){
    const note=document.getElementById('fv-history-count-note');
    if(!note)return;
    if(count===null||count===undefined||!Number.isFinite(count)||!displayedCount){
      note.textContent='';
      note.style.display='none';
      return;
    }
    note.style.display='block';
    note.textContent=count>=50
      ?'最新50件を表示中です。これより古い動画がある場合、この一覧には表示されません。'
      :'現在'+count+'件を表示中（最大50件）';
  }
  // 動画編集タブ(video_edit)は生成方式ではないため、共通の「過去動画」欄
  // (#generationHistorySection、生成タブ共通のUIパーツ)は常に空表示になる。
  // 動画編集タブの間はこれを隠し、代わりに動画編集専用の「編集済み動画」欄
  // (#veVlloHistorySection、flowvid-video-edit-vllo.js側で生成)を表示する。
  // previousElementSiblingのようなDOM位置依存はせず、双方とも明示的なIDで
  // 取得する。タブクリック時・初期復元時・履歴DOM作成直後のいずれからも、
  // この1つの関数だけを呼べば表示状態が揃うようにする。
  function syncGenerationHistoryVisibility(){
    const editing=document.querySelector('.tabs button[data-mode="video_edit"]')?.classList.contains('on')||false;
    const generationSection=document.getElementById('generationHistorySection');
    if(generationSection)generationSection.style.display=editing?'none':'';
    const veHistorySection=document.getElementById('veVlloHistorySection');
    if(veHistorySection)veHistorySection.style.display=editing?'':'none';
  }
  window.flowvidSyncGenerationHistoryVisibility=syncGenerationHistoryVisibility;

  function ensureGenerateHistory(){
    if(!/\/generate-prod\.html(?:$|[?#])/i.test(location.pathname+location.search))return;
    if(document.getElementById('history'))return;
    const main=document.querySelector('main.wrap');
    if(!main)return;
    // 見出し・件数表示・履歴本体の3要素を専用ラッパーで囲み、動画編集タブの
    // 間はラッパーごと隠せるようにする(以前はmain直下にバラバラに置かれており、
    // previousElementSibling頼りの非表示処理がDOM構造とズレて機能していなかった)。
    const wrapper=document.createElement('div');
    wrapper.id='generationHistorySection';
    const section=document.createElement('section');
    section.className='section';
    section.innerHTML='<h2>過去動画</h2><button id="clear" type="button">再読込</button>';
    // .sectionはdisplay:flexで見出し・ボタンを横並びにするレイアウトのため、
    // 件数案内をsection内に置くと同じ行に詰まって窮屈になる(マイページ側で
    // 問題がなかったのは、profile.htmlの案内が.tabsの外側の独立行に
    // 置かれているため)。ここでもsectionの外に独立した行として置く。
    const countNote=document.createElement('div');
    countNote.id='fv-history-count-note';
    countNote.style.cssText='display:none;margin:8px 2px 10px;color:rgba(255,255,255,.45);font-size:12px;line-height:1.5';
    const historyDiv=document.createElement('div');
    historyDiv.className='history';
    historyDiv.id='history';
    historyDiv.innerHTML='<div class="empty">履歴を読み込み中...</div>';
    wrapper.appendChild(section);
    wrapper.appendChild(countNote);
    wrapper.appendChild(historyDiv);
    main.appendChild(wrapper);
    const getMode=()=>document.querySelector('[data-mode].on')?.dataset?.mode||localStorage.getItem('flowvidGenerateMode')||'';
    if(typeof window.flowvidLoadHistory==='function')window.flowvidLoadHistory(getMode());
    if(Number.isFinite(window.flowvidHistoryFetchedCount))updateHistoryCountNote(window.flowvidHistoryFetchedCount,window.flowvidHistoryDisplayedCount);
    window.addEventListener('flowvid:history-count',e=>updateHistoryCountNote(e?.detail?.count,e?.detail?.displayedCount));
    section.querySelector('#clear').onclick=()=>{if(typeof window.flowvidLoadHistory==='function')window.flowvidLoadHistory(getMode())};
    syncGenerationHistoryVisibility();
  }

  const HIDE_MS = 3200;
  let _hideTimer = null;

  function ensureOverlay(){
    let overlay=document.getElementById('fv-inline-video-overlay');
    if(overlay)return overlay;

    const style=document.createElement('style');
    style.textContent=[
      'body.fv-video-open{overflow:hidden}',
      '.fv-inline-video-overlay{position:fixed;inset:0;z-index:99999;background:#000;display:none}',
      '.fv-inline-video-overlay.show{display:block}',
      '.fv-inline-video-overlay>video{width:100vw;height:100dvh;object-fit:contain;background:#000;display:block}',
      '.fv-inline-close{',
      '  position:fixed;top:calc(12px + env(safe-area-inset-top,0px));left:14px;z-index:100000;',
      '  width:34px;height:34px;border:0;border-radius:50%;',
      '  background:rgba(60,60,60,.6);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);',
      '  color:rgba(255,255,255,.9);font-size:18px;font-weight:400;line-height:1;',
      '  display:grid;place-items:center;cursor:pointer;',
      '  opacity:0;transition:opacity .2s;pointer-events:none;',
      '  -webkit-tap-highlight-color:transparent;',
      '}',
      '.fv-inline-close.on{opacity:1;pointer-events:auto}',
    ].join('');
    document.head.appendChild(style);

    overlay=document.createElement('div');
    overlay.id='fv-inline-video-overlay';
    overlay.className='fv-inline-video-overlay';
    overlay.innerHTML='<video playsinline controls></video><button class="fv-inline-close" type="button" aria-label="閉じる">×</button>';
    document.body.appendChild(overlay);

    const video=overlay.querySelector('video');
    const closeBtn=overlay.querySelector('.fv-inline-close');

    function showClose(){closeBtn.classList.add('on')}
    function hideClose(){closeBtn.classList.remove('on')}
    function scheduleHide(){
      clearTimeout(_hideTimer);
      _hideTimer=setTimeout(hideClose, HIDE_MS);
    }
    function onInteraction(){
      showClose();
      if(!video.paused)scheduleHide();
      else clearTimeout(_hideTimer);
    }

    overlay.addEventListener('touchstart', onInteraction, {passive:true});
    overlay.addEventListener('click', onInteraction);
    video.addEventListener('play', ()=>{showClose();scheduleHide()});
    video.addEventListener('pause', ()=>{showClose();clearTimeout(_hideTimer)});
    video.addEventListener('ended', ()=>{showClose();clearTimeout(_hideTimer)});
    closeBtn.addEventListener('click', e=>{e.stopPropagation();closeOverlay()});

    overlay._showClose=showClose;
    return overlay;
  }

  function openOverlay(url){
    if(!url)return;
    const overlay=ensureOverlay();
    const video=overlay.querySelector('video');
    overlay.dataset.url=url;
    video.src=url;
    document.body.classList.add('fv-video-open');
    overlay.classList.add('show');
    video.play().catch(()=>{});
    overlay._showClose();
  }
  function closeOverlay(){
    const overlay=document.getElementById('fv-inline-video-overlay');
    if(!overlay)return;
    clearTimeout(_hideTimer);
    const video=overlay.querySelector('video');
    video.pause();
    video.removeAttribute('src');
    video.load();
    overlay.classList.remove('show');
    overlay.querySelector('.fv-inline-close').classList.remove('on');
    document.body.classList.remove('fv-video-open');
  }
  function findUrlFromTarget(target){
    const openLink=target.closest&&target.closest('a.fv-action');
    if(openLink&&(openLink.textContent||'').trim()==='開く')return openLink.href;
    const oldOpen=target.closest&&target.closest('a.icon');
    if(oldOpen&&oldOpen.href&&(oldOpen.textContent||'').includes('↗'))return oldOpen.href;
    const expand=target.closest&&target.closest('.fv-expand-btn');
    if(expand?.dataset?.url)return expand.dataset.url;
    return '';
  }
  document.addEventListener('click',function(e){
    const url=findUrlFromTarget(e.target);
    if(!url)return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    openOverlay(url);
  },true);
  window.fvOpenOverlay=openOverlay;

  function loadVlloEditor(){
    if(!/\/generate-prod\.html(?:$|[?#])/i.test(location.pathname+location.search))return;
    if(document.querySelector('script[data-flowvid-vllo-editor]'))return;
    const script=document.createElement('script');
    script.src='./flowvid-video-edit-vllo.js?v=31c03589';
    script.dataset.flowvidVlloEditor='1';
    document.head.appendChild(script);
  }

  function installGenerationResumeRecovery(){
    if(!/\/generate-prod\.html(?:$|[?#])/i.test(location.pathname+location.search))return;
    if(window.__flowvidGenerationResumeRecoveryInstalled)return;
    window.__flowvidGenerationResumeRecoveryInstalled=true;

    const RELOAD_THROTTLE_MS=5000;
    const HIDDEN_MIN_MS=1500;
    let hiddenAt=document.hidden?Date.now():0;
    let reloadScheduled=false;
    let lastReloadAttempt=0;

    function hasPendingGeneration(){
      return Boolean(
        document.querySelector('#pendingList [data-ptask-id]')||
        document.getElementById('now')?.classList.contains('show')
      );
    }

    function showReconnecting(){
      document.querySelectorAll('#pendingList [data-pt-label]').forEach(label=>{
        label.textContent='生成状況を再確認しています…';
      });
    }

    function reloadForRecovery(){
      const activeMode=document.querySelector('.tabs button.on')?.dataset?.mode||'';
      if(activeMode==='video_edit'||activeMode==='storyboard')return;
      if(document.hidden||reloadScheduled||!hasPendingGeneration())return;

      const now=Date.now();
      if(now-lastReloadAttempt<RELOAD_THROTTLE_MS)return;

      lastReloadAttempt=now;
      reloadScheduled=true;
      showReconnecting();

      setTimeout(()=>location.reload(),250);
    }

    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){
        hiddenAt=Date.now();
        return;
      }

      const hiddenMs=hiddenAt?Date.now()-hiddenAt:0;
      hiddenAt=0;

      if(hiddenMs>=HIDDEN_MIN_MS)reloadForRecovery();
    });

    window.addEventListener('pageshow',event=>{
      if(event.persisted)reloadForRecovery();
    });

    window.addEventListener('online',reloadForRecovery);
  }

  function boot(){
    applyFastModelPricing();
    ensureGenerateHistory();
    loadVlloEditor();
    installGenerationResumeRecovery();
  }

  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',boot);
  }else{
    boot();
  }

  window.addEventListener('pageshow',()=>{
    applyFastModelPricing();
    loadVlloEditor();
  });
})();
