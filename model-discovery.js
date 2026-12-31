/* Model discovery uses the existing public generation configuration and the
   existing model select. It never generates, sends prompts or changes prices. */
(function(root){
'use strict';
const KEY='pina_featured_model_v1', TTL=30*60*1000;
const STARTER_KEY='seedance20fast', STARTER_PATH='./generate-prod.html?mode=text_to_video&featured=seedance20fast&starter=1';
const catalog=[
 {key:'seedance26',id:'bytedance/seedance-2.6',name:'Seedance 2.6',maker:'ByteDance Seed',description:'映像も音声も、ひとつのプロンプトから。',spec:'最大30秒・最大4K¹',color:'blue',fresh:true,available:c=>c?.seedance26?.visible===true,mode:()=> 'text_to_video'},
 {key:'seedance26flash',id:'bytedance/seedance-2.6-flash',name:'Seedance 2.6 Flash',maker:'ByteDance Seed',description:'アイデアをすばやく形にする軽量モデル。',spec:'480pから・最大30秒',color:'blue',fresh:true,available:c=>c?.seedance26Flash?.visible===true,mode:()=> 'text_to_video'},
 {key:'kling45',id:'kwaivgi/kling-v4.5-preview',name:'Kling 4.5 Preview',maker:'Kuaishou',description:'動きやカメラワークを表現。',spec:'最大45秒・音声付き',color:'purple',fresh:true,available:c=>validRates(c?.kling45,['480p','1080p'],45)||validRates(c?.kling45Reference,['480p','1080p'],45),mode:c=>validRates(c?.kling45,['480p','1080p'],45)?'text_to_video':'reference_to_video'},
 {key:'kling40',id:'kwaivgi/kling-v4.0/text-to-video',referenceId:'kwaivgi/kling-v4.0/reference-to-video',name:'Kling 4.0',maker:'Kuaishou',spec:'テキスト・参照画像²',color:'purple',available:c=>validRates(c?.kling40Text,['720p','1080p'],30)||validRates(c?.kling40Reference,['720p','1080p'],30),mode:c=>validRates(c?.kling40Text,['720p','1080p'],30)?'text_to_video':'reference_to_video'},
 {key:'seedance25',id:'bytedance/seedance-2.5-standard',name:'Seedance 2.5',maker:'ByteDance Seed',spec:'表現力重視',available:()=>true,mode:()=> 'text_to_video'},
 {key:'seedance25turbo',id:'bytedance/seedance-2.5',name:'Seedance 2.5 Turbo',maker:'ByteDance Seed',spec:'高速生成',available:()=>true,mode:()=> 'text_to_video'},
 {key:'seedance20',id:'bytedance/seedance-2.0',name:'Seedance 2.0',maker:'ByteDance Seed',spec:'テキスト・画像から',available:()=>true,mode:()=> 'text_to_video'},
 {key:'seedance20fast',id:'bytedance/seedance-2.0-fast',name:'Seedance 2.0 Fast',maker:'ByteDance Seed',spec:'手軽に試せる',available:()=>true,mode:()=> 'text_to_video'}
];
function validRates(entry,keys,maxDuration){return entry?.viewOnly===false&&keys.every(k=>Number.isSafeInteger(entry.creditsPerSecond?.[k])&&entry.creditsPerSecond[k]>0&&entry.creditsPerSecond[k]*maxDuration<=100000);}
function liveCatalog(config){return catalog.filter(model=>model.available(config));}
function modelByKey(key){return catalog.find(m=>m.key===key)||null;}
function modelIdForMode(model,mode,config){if(!model?.available(config))return null;if(!['text_to_video','image_to_video','reference_to_video'].includes(mode))return null;
 if(model.key==='kling45'&&!validRates(mode==='reference_to_video'?config?.kling45Reference:config?.kling45,['480p','1080p'],45))return null;
 if(model.key==='kling40'){if(mode==='image_to_video'||!validRates(mode==='reference_to_video'?config?.kling40Reference:config?.kling40Text,['720p','1080p'],30))return null;return mode==='reference_to_video'?model.referenceId:model.id;}
 return model.id;
}
function storeIntent(win,key,starter=false){if(!modelByKey(key))return;try{win.sessionStorage.setItem(KEY,JSON.stringify({key,expires:Date.now()+TTL,starter:key===STARTER_KEY&&starter===true}));}catch(_){} }
function pendingIntent(win){try{const pending=JSON.parse(win.sessionStorage.getItem(KEY)||'null');return pending&&pending.expires>Date.now()&&modelByKey(pending.key)?pending.key:null;}catch(_){return null;}}
function pendingStarter(win){try{return pendingIntent(win)===STARTER_KEY&&JSON.parse(win.sessionStorage.getItem(KEY)||'null')?.starter===true;}catch(_){return false;}}
function starterDestination(win){return pendingStarter(win)?STARTER_PATH:null;}
function clearIntent(win){try{win.sessionStorage.removeItem(KEY);}catch(_){} }
function captureUrlIntent(win){try{const u=new URL(win.location.href),key=u.searchParams.get('featured');if(modelByKey(key)){storeIntent(win,key,key===STARTER_KEY&&u.searchParams.get('starter')==='1'&&u.searchParams.get('mode')==='text_to_video');u.searchParams.delete('featured');u.searchParams.delete('starter');win.history.replaceState(win.history.state,'',u);}}catch(_){} }
function launchUrl(model,config){return './generate-prod.html?mode='+encodeURIComponent(model.mode(config))+'&featured='+encodeURIComponent(model.key);}
function mount(win){const document=win.document;let config=null;let generator=null;let home=null;
 const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
 const link=(model,label,style)=>{const node=el('a',style,label);node.href=launchUrl(model,config);node.addEventListener('click',()=>storeIntent(win,model.key));return node;};
 function buildHome(){if(!home)return;const live=liveCatalog(config),fresh=live.filter(m=>m.fresh);const feature=home.querySelector('[data-discovery-feature]'),list=home.querySelector('[data-discovery-list]'),note=home.querySelector('[data-discovery-status]');feature.replaceChildren();list.replaceChildren();home.querySelector('.pina-discovery-heading h2').textContent=fresh.length?'最新モデル':'モデルを選ぶ';
  if(fresh.length){const primary=fresh[0],card=el('article','pina-discovery-feature '+(primary.key==='seedance26'?'has-art':'no-art')),inner=el('div','pina-discovery-inner');inner.append(el('span','pina-discovery-badge','注目モデル'),el('h2','pina-discovery-name',primary.name),el('p','pina-discovery-maker',primary.maker),el('p','pina-discovery-description',primary.description),el('p','pina-discovery-spec',primary.spec),link(primary,'今すぐ試す →','pina-discovery-cta'));card.append(inner);feature.append(card);
   if(fresh.length>1){const secondary=el('div','pina-discovery-secondary');for(const m of fresh.slice(1)){const tile=link(m,'','pina-discovery-tile '+m.color);tile.append(el('span','pina-discovery-smallbadge','注目'),el('strong','',m.name),el('small','',m.spec),el('span','pina-discovery-arrow','→'));secondary.append(tile);}feature.append(secondary);}}
  for(const model of live){const tile=link(model,'','pina-discovery-model');tile.append(el('strong','',model.name),el('small','',model.spec||''));if(model.fresh)tile.append(el('span','pina-discovery-dot','注目'));list.append(tile);}
  note.textContent=config?(fresh.length?'¹4K・1080pは対象サブスク限定。2.6シリーズは無料クレジット対象外。²Kling 4.0の対応モードは生成画面で確認。':'モデルごとの画質・利用条件は生成画面でご確認ください。'):'モデルの最新公開状況を確認中。その他の利用条件は生成画面をご確認ください。';
 }
 function activeMode(){return win.flowvidGenerationMode||document.querySelector('.tabs button.on')?.dataset.mode||'text_to_video';}
 function updateButtons(){if(!generator)return;const select=document.getElementById('model'),mode=activeMode();for(const b of generator.querySelectorAll('[data-featured-key]')){const m=modelByKey(b.dataset.featuredKey),id=modelIdForMode(m,mode,config);b.disabled=!id||!select||!Array.from(select.options).some(o=>o.value===id&&!o.disabled);b.setAttribute('aria-pressed',id&&select?.value===id?'true':'false');}}
 function setModel(key,starter=false){const model=modelByKey(key),mode=activeMode(),select=document.getElementById('model'),id=modelIdForMode(model,mode,config);if(!generator||!id||!select||!Array.from(select.options).some(o=>o.value===id&&!o.disabled))return false;
  const card=document.getElementById('mainCard');if(card&&win.getComputedStyle(card).display==='none')return false;
  if(starter&&mode!=='text_to_video')return false;
  select.value=id;select.dispatchEvent(new win.Event('change',{bubbles:true}));
  if(starter&&key===STARTER_KEY){
   // Use exactly the advertised starter settings, only if the existing form supports them.
   for(const [controlId,value] of [['resolution','480p'],['duration','5'],['aspect','9:16']]){
    const control=document.getElementById(controlId);
    if(!control||!Array.from(control.options).some(o=>o.value===value&&!o.disabled))continue;
    if(control.value!==value){control.value=value;control.dispatchEvent(new win.Event('change',{bubbles:true}));}
   }
  }
  const details=select.closest('details');if(details)details.open=true;const status=generator.querySelector('[data-discovery-gen-status]');status.textContent=model.name+'を選択しました。入力と消費クレジットを確認して作成してください。';clearIntent(win);updateButtons();return true;
 }
 function buildGenerator(){if(!generator)return;const list=generator.querySelector('[data-discovery-gen-list]'),spot=generator.querySelector('[data-discovery-gen-spotlight]'),live=liveCatalog(config),primary=live.find(m=>m.fresh);list.replaceChildren();spot.replaceChildren();if(primary){const banner=el('button','pina-discovery-gen-banner '+(primary.key==='seedance26'?'has-art':''));banner.type='button';banner.dataset.featuredKey=primary.key;const copy=el('span','pina-discovery-gen-copy');copy.append(el('span','gen-badge','注目モデル'),el('strong','',primary.name),el('small','',primary.spec));banner.append(copy,el('span','pina-discovery-gen-action','選択 →'));banner.addEventListener('click',()=>{clearIntent(win);setModel(primary.key)});spot.append(banner);}for(const m of live){const btn=el('button','pina-discovery-chip'+(m.fresh?' is-featured':''));btn.type='button';btn.dataset.featuredKey=m.key;btn.textContent=m.name;btn.addEventListener('click',()=>{clearIntent(win);setModel(m.key);});list.append(btn);}updateButtons();}
 function bindGenerator(){generator=document.querySelector('[data-pina-model-generator]');if(!generator)return;captureUrlIntent(win);buildGenerator();document.getElementById('model')?.addEventListener('change',updateButtons);document.querySelector('.tabs')?.addEventListener('click',()=>queueMicrotask(updateButtons));}
 function setAvailability(next){config=next;buildHome();buildGenerator();}
 async function homeStart(){home=document.querySelector('[data-pina-model-home]');if(!home)return;document.querySelector('[data-pina-starter]')?.addEventListener('click',()=>storeIntent(win,STARTER_KEY,true));buildHome();try{const res=await win.fetch('/api/seedance-start',{cache:'no-store'});if(res.ok){setAvailability(await res.json());return;}}catch(_){}home.querySelector('[data-discovery-status]').textContent='最新モデルの公開状況を取得できませんでした。モデル選択画面でご確認ください。';}
 homeStart();return{bindGenerator,setAvailability,hasPendingIntent:()=>Boolean(pendingIntent(win)),applyPendingIntent:()=>{const key=pendingIntent(win);return key?setModel(key,pendingStarter(win)):false;},starterDestination:()=>starterDestination(win),updateButtons};
}
if(typeof module!=='undefined'&&module.exports)module.exports={catalog,liveCatalog,modelIdForMode,launchUrl,validRates,mount,storeIntent,pendingIntent,captureUrlIntent,pendingStarter,starterDestination};else root.PinaModelDiscovery=mount(root);
})(typeof window!=='undefined'?window:globalThis);
