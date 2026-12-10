(() => {
  'use strict';
  const time = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Vancouver', year:'numeric', month:'short',day:'numeric', hour:'numeric',minute:'2-digit'});
  const stamp = value => Number.isFinite(value) && value > 0 ? time.format(new Date(value*1000))+' PT' : 'Unknown';
  const labels={power:'BC Hydro',transit:'Transit',telecom:'Telecom'};
  const states={listed:'Listed at last observation',not_listed:'No longer listed',reported:'Reported (historical)',recovering:'Recovery reported',resolved:'Restoration reported'};
  const el=(tag,content)=>{const n=document.createElement(tag);n.textContent=content;return n;};
  const sourceLink=(url,label)=>{
    try {const u=new URL(url);if(u.protocol!=='https:')return el('span',label);const a=el('a',label+' ↗');a.href=u.href;return a;}catch(_){return el('span',label);}
  };
  function record(row) {
    const item=el('article','');item.className='suzy-power__record';
    item.append(el('h3',(labels[row.category]||'Infrastructure')+' · '+String(row.title||'Untitled report')));
    item.append(el('p',[states[row.state]||'Historical record',row.region].filter(Boolean).join(' · ')));
    if(row.detail)item.append(el('p',String(row.detail)));
    if(row.category==='power')item.append(el('p','Peak observed customers: '+Number(row.peak_customers||0).toLocaleString('en-CA')+' · '+(row.planned?'Planned work':'Unplanned outage')));
    item.append(el('p',(row.category==='power'?'Reported start: ':'Source report/update: ')+stamp(row.source_time)+' · First collected: '+stamp(row.first_seen)+' · Last collected: '+stamp(row.last_seen)));
    item.append(sourceLink(row.url,row.source||'Source'));
    return item;
  }
  document.querySelectorAll('[data-infrastructure-archive]').forEach(panel=>{
    const details=panel.querySelector('details'),category=panel.querySelector('[data-history-category]'),records=panel.querySelector('[data-history-records]'),status=panel.querySelector('[data-history-status]'),prev=panel.querySelector('[data-history-prev]'),next=panel.querySelector('[data-history-next]');
    let page=1,request=0,loaded=false;
    async function load(){
      const id=++request;prev.disabled=next.disabled=true;status.textContent='Loading archive…';records.replaceChildren();
      try{
        const endpoint=new URL(panel.dataset.endpoint,window.location.href);
        endpoint.searchParams.set('category',category.value);endpoint.searchParams.set('page',String(page));
        const response=await fetch(endpoint,{cache:'no-store',credentials:'same-origin'});if(!response.ok)throw Error('history unavailable');
        const data=await response.json();if(id!==request)return;
        if(data.available!==true||!Array.isArray(data.records))throw Error('history unavailable');
        data.records.forEach(row=>records.append(record(row)));
        loaded=true;status.textContent=data.records.length?'Page '+page+' · '+data.records.length+' captured records':'No captured records on this page.';
        prev.disabled=page===1;next.disabled=data.has_more!==true;
      }catch(_){if(id!==request)return;loaded=false;status.textContent='Archive unavailable. Close and reopen to retry. Live outage monitoring is separate.';prev.disabled=page===1;}
    }
    details.addEventListener('toggle',()=>{if(details.open&&!loaded)load();});
    category.addEventListener('change',()=>{page=1;load();});
    prev.addEventListener('click',()=>{if(page>1){page--;load();}});
    next.addEventListener('click',()=>{page++;load();});
    const openFromHash=()=>{if(window.location.hash==='#infrastructure-history')details.open=true;};
    window.addEventListener('hashchange',openFromHash);
    openFromHash();
  });
})();
