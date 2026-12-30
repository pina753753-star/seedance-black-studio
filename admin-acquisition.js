(function (root) {
  'use strict';
  const labels={instagram_paid:'Instagram広告（広告タグあり）',facebook_paid:'Facebook広告（広告タグあり）',other_paid:'その他広告（広告タグあり）',instagram:'Instagram（広告・通常の区別なし）',facebook:'Facebook（広告・通常の区別なし）',threads:'Threads',tiktok:'TikTok',youtube:'YouTube',x:'X',google:'Google検索など',other_search:'その他検索',other_referral:'その他サイト・リンク',direct:'直接・参照元なし',unknown:'不明・計測なし'};
  const metrics={visits:'訪問（参考）',signups:'登録者',confirmed:'メール確認済',started:'初回生成開始',completed:'初回生成完了',buyers:'購入者'};
  function mount(client,doc=root.document) {
    const element=id=>doc.getElementById(id), period=element('acqDays'), status=element('acqStatus'), total=element('acqTotals'), rows=element('acqRows'), refresh=element('acqRefresh');
    if(!client||!period||!status||!total||!rows||!refresh)return;
    let seq=0;
    function metricGrid(target,data){
      target.replaceChildren();
      for(const [key,label] of Object.entries(metrics)){
        const box=doc.createElement('div'), number=doc.createElement('b'), caption=doc.createElement('span');
        box.className='acqMetric'; number.textContent=Number(data[key]||0).toLocaleString('ja-JP');caption.textContent=label;
        box.append(number,caption);target.append(box);
      }
    }
    async function load(){
      const request=++seq;status.textContent='読み込み中…';refresh.disabled=true;total.replaceChildren();rows.replaceChildren();
      try{
        const {data}=await client.auth.getSession();if(!data?.session?.access_token)throw Error('unavailable');
        const response=await root.fetch('/api/admin-acquisition?days='+encodeURIComponent(period.value),{headers:{Authorization:'Bearer '+data.session.access_token},cache:'no-store'});
        const result=await response.json();if(!response.ok||!result.ok||!Array.isArray(result.rows))throw Error('unavailable');if(request!==seq)return;
        const sums=Object.fromEntries(Object.keys(metrics).map(k=>[k,result.rows.reduce((n,r)=>n+Number(r[k]||0),0)]));metricGrid(total,sums);
        const active=result.rows.filter(r=>Object.hasOwn(labels,r.source)&&Object.keys(metrics).some(k=>Number(r[k]||0)>0)).sort((a,b)=>b.signups-a.signups||b.visits-a.visits);
        for(const row of active){const card=doc.createElement('div'), title=doc.createElement('h3'), grid=doc.createElement('div');card.className='acqSource';title.textContent=labels[row.source];grid.className='acqMetrics';metricGrid(grid,row);card.append(title,grid);rows.append(card);}
        if(!active.length){const p=doc.createElement('p');p.textContent='この期間の計測記録はまだありません。';rows.append(p);}
        status.textContent='更新：'+new Date().toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+'（日本時間）';
      }catch(_){if(request!==seq)return;status.textContent='流入元データを取得できません。時間をおいて再読み込みしてください。';}
      finally{if(request===seq)refresh.disabled=false;}
    }
    period.addEventListener('change',load);refresh.addEventListener('click',load);load();return {load};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={labels,metrics,mount};else root.PinaAdminAcquisition={mount};
})(typeof window!=='undefined'?window:globalThis);
