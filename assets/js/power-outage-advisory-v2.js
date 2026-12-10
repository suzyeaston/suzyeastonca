(() => {
  'use strict';
  const INTERVAL = 5 * 60 * 1000;
  const FORMAT = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Vancouver',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const formatTime = value => Number.isFinite(value) && value > 0 ? FORMAT.format(new Date(value * 1000)) + ' PT' : 'Not available';
  const count = n => Number(n).toLocaleString('en-CA');
  const element = (tag,text,cls) => {const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node;};
  const validRows = rows => Array.isArray(rows) ? rows.filter(r=>r && typeof r.municipality==='string' && Number.isFinite(r.customers) && r.customers>=0) : [];
  const totals = rows => ({outages:rows.length,customers:rows.reduce((n,r)=>n+r.customers,0),unplanned_outages:rows.filter(r=>!r.planned).length,unplanned_customers:rows.filter(r=>!r.planned).reduce((n,r)=>n+r.customers,0),planned_outages:rows.filter(r=>r.planned).length,planned_customers:rows.filter(r=>r.planned).reduce((n,r)=>n+r.customers,0)});
  const order = (a,b) => Number(!!a.planned)-Number(!!b.planned) || b.customers-a.customers;
  const summary = t => count(t.outages)+' active outage'+(t.outages===1?'':'s')+' · '+count(t.customers)+' customers affected'+(t.planned_outages?' · '+count(t.unplanned_customers)+' unplanned / '+count(t.planned_customers)+' planned customers':'');
  const outlook = w=>{
    if(!w)return '';
    const notices=Array.isArray(w.alerts)?w.alerts.filter(a=>a&&typeof a.title==='string'&&Array.isArray(a.regions)):[];
    const labels={metro:'Metro Vancouver',nearby:'Nearby South Coast',coastal:'Coastal BC'};
    const alertText=notices.length?'Environment Canada: '+notices.map(a=>a.title+(a.atmospheric_river?' · atmospheric river':'')+(a.rainfall?' · '+a.rainfall+' official forecast total':'')+' · '+(labels[a.scope]?labels[a.scope]+': ':'')+a.regions.map(r=>r.replace(/^Metro Vancouver\s*[-–—]?\s*/i,'')||r).join('; ')).join(' | ')+'. ':w.alerts_available===false?'Official weather alerts unavailable. ':'';
    if(!Number.isFinite(w.temp)||typeof w.phrase!=='string')return alertText+'Vancouver model forecast unavailable.';
    let text='Vancouver hourly model: '+w.phrase+' · '+w.temp+'°C';
    if(Number.isFinite(w.rain))text+=' · '+w.rain+'% precipitation chance this hour';
    const next=[];
    if(Number.isFinite(w.rain_max))next.push('up to '+w.rain_max+'% hourly precipitation chance');
    if(Number.isFinite(w.precip_total))next.push(w.precip_total+' mm forecast total');
    if(Number.isFinite(w.precip_max)&&w.precip_max>0)next.push('up to '+w.precip_max+' mm in an hour');
    if(Number.isFinite(w.gust_max))next.push('gusts up to '+w.gust_max+' km/h');
    if(next.length)text+=' · Next 6h: '+next.join(' · ');
    return alertText+(w.elevated&&!notices.length?'Elevated weather outlook · ':'')+text+'. Forecast, not outage cause.';
  };
  function record(row) {
    const item=element('article','','suzy-power__record');
    item.append(element('h3',row.municipality+(row.area?' · '+row.area:'')));
    item.append(element('p',(row.planned?'Planned work':'Reported outage')+' · '+count(row.customers)+' affected'+(row.cause?' · '+row.cause:'')));
    item.append(element('p','Off since '+formatTime(row.off)+' · Est. restoration: '+(row.estimate?formatTime(row.estimate):'Not yet available')));
    if(row.crew)item.append(element('p',row.crew+(row.updated?' · Updated '+formatTime(row.updated):'')));
    return item;
  }
  const regionLabel = name => ({'North VI':'North Vancouver Island','South VI':'South Vancouver Island','Thompson/Shuswap':'Thompson / Shuswap'}[name]||name||'Other / unspecified region');
  function regionalRecords(rows,records) {
    if(rows.length<=4){rows.slice().sort(order).forEach(r=>records.append(record(r)));return;}
    const groups=new Map();
    rows.forEach(r=>{const key=typeof r.region==='string'&&r.region?r.region:'Other';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);});
    [...groups].sort((a,b)=>totals(b[1]).unplanned_customers-totals(a[1]).unplanned_customers||totals(b[1]).customers-totals(a[1]).customers).forEach(([region,items])=>{
      const section=element('details','','suzy-power__region');
      section.dataset.region=region;
      const info=totals(items);
      section.append(element('summary',regionLabel(region)+' · '+summary(info)));
      items.sort(order).forEach(r=>section.append(record(r)));
      records.append(section);
    });
  }
  document.querySelectorAll('[data-suzy-power]').forEach(panel=>{
    const mode=panel.dataset.suzyPower;
    if(!['bc','metro','vancouver'].includes(mode))return;
    const events=mode!=='bc';
    const status=panel.querySelector('.suzy-power__status');
    const records=panel.querySelector('.suzy-power__records');
    const weather=panel.querySelector('[data-power-weather]');
    let busy=false;
    const render=data=>{
      const expanded=new Set([...records.querySelectorAll('details[open]')].map(n=>n.dataset.region));
      records.replaceChildren();
      const available=data?.available===true&&Array.isArray(data.outages);
      const rows=available?validRows(data.outages):[];
      const metro=available&&data.summary?.metro;
      const bc=available&&data.summary?.bc;
      const major=!!(bc&&bc.major===true);
      const meaningful=!!(metro&&metro.significant===true);
      const w=outlook(data?.weather);
      const travelWeather=(data?.weather?.local_elevated??data?.weather?.elevated)===true;
      if(weather){weather.hidden=events&&!w;weather.textContent=w||'Vancouver forecast unavailable.';}
      panel.hidden=events&&!meaningful&&!major&&!travelWeather;
      panel.dataset.state=!available?'unknown':events?(meaningful||major||travelWeather?'alert':'clear'):(rows.length?'alert':'clear');
      if(!available){status.textContent='BC Hydro feed unavailable. Check the official map.';return;}
      if(events){
        status.textContent=metro?'Metro Vancouver · '+summary(metro)+' · checked '+formatTime(data.checked_at):'Metro Vancouver outage totals unavailable.';
        if(major){
          records.append(element('p','Major BC-wide outage activity · '+count(bc.unplanned_customers)+' customers out across '+count(bc.unplanned_outages)+' unplanned outages. Regional context; not necessarily a single incident or a Vancouver venue disruption.','suzy-power__major'));
        }
        if(meaningful){
          records.append(element('p','Significant local-region interruption. Check your venue and travel plans; an outage does not mean an event is cancelled.'));
          if(mode==='metro'&&data.scope==='metro'){
            const lead=rows.filter(r=>!r.planned).sort(order)[0];
            if(lead)records.append(element('p','Largest Metro unplanned outage: '+lead.municipality+' · '+count(lead.customers)+' affected.'));
          }
        }
        return;
      }
      const t=data.summary?.bc||totals(rows);
      status.textContent=t.outages?summary(t)+' · checked '+formatTime(data.checked_at):'No active outages reported in BC Hydro’s feed · checked '+formatTime(data.checked_at);
      if(major)records.append(element('p','Major BC-wide outage activity · '+count(bc.unplanned_customers)+' unplanned customers affected.','suzy-power__major'));
      if(rows.length>4)records.append(element('p','Expand a region for outage details.','suzy-power__note'));
      regionalRecords(rows,records);
      [...records.querySelectorAll('details')].forEach(n=>{n.open=expanded.has(n.dataset.region);});
      if(rows.length)records.append(element('p','Restoration times are estimates, not guarantees.','suzy-power__note'));
    };
    const refresh=async()=>{
      if(busy)return;busy=true;
      try{const res=await fetch(panel.dataset.endpoint,{cache:'no-store',credentials:'same-origin'});if(!res.ok)throw Error('power unavailable');render(await res.json());}
      catch(_){render(null);}finally{busy=false;}
    };
    refresh();setInterval(()=>{if(!document.hidden)refresh();},INTERVAL);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  });
})();
