(() => {
  'use strict';
  const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  const stamp=value=>Number.isFinite(value)&&value>0?formatter.format(new Date(value*1000))+' PT':'Unknown';
  const count=value=>Number(value).toLocaleString('en-CA');
  const weatherText=w=>{
    if(!w||!Number.isFinite(w.temp)||typeof w.phrase!=='string')return '';
    return (w.elevated?'Elevated forecast · ':'')+'Vancouver outlook: '+w.phrase+' · '+w.temp+'°C'+(Number.isFinite(w.rain)?' · '+w.rain+'% precipitation chance':'')+(Number.isFinite(w.gust_max)?' · gusts up to '+w.gust_max+' km/h next 6h':'')+'. Forecast, not outage cause.';
  };
  document.querySelectorAll('[data-yvr-power-hud]').forEach(panel=>{
    const verdict=panel.querySelector('[data-hud-verdict]');
    const outages=panel.querySelector('[data-hud-stat="outages"]');
    const customers=panel.querySelector('[data-hud-stat="customers"]');
    const outageLabel=panel.querySelector('[data-hud-label="outages"]');
    const customerLabel=panel.querySelector('[data-hud-label="customers"]');
    const region=panel.querySelector('[data-hud-region]');
    const weather=panel.querySelector('[data-hud-weather]');
    const incident=panel.querySelector('[data-hud-incident]');
    const restoration=panel.querySelector('[data-hud-restoration]');
    const status=panel.querySelector('[data-hud-status]');
    let busy=false;
    const render=data=>{
      const available=data?.available===true&&Array.isArray(data.outages)&&data.summary?.metro&&data.summary?.city&&data.summary?.bc;
      const metro=available?data.summary.metro:null,bc=available?data.summary.bc:null,city=available?data.summary.city:null;
      const elevated=data?.weather?.elevated===true;
      const major=available&&bc.major===true;
      const localMajor=available&&metro.major===true;
      const provincePrimary=major&&!localMajor;
      panel.dataset.state=!available?'unknown':major||metro.unplanned_outages||bc.significant||elevated?'alert':'clear';
      verdict.textContent=!available?'FEED UNAVAILABLE':localMajor?'MAJOR METRO OUTAGES':major?'MAJOR BC OUTAGES':metro.significant?'METRO OUTAGES':bc.significant?'SIGNIFICANT BC OUTAGES':metro.unplanned_outages?'LOCAL OUTAGES REPORTED':elevated?'ELEVATED WEATHER':metro.planned_outages?'PLANNED WORK':'NO METRO OUTAGES REPORTED';
      const primary=provincePrimary?bc:metro;
      outages.textContent=available?count(provincePrimary?primary.unplanned_outages:primary.outages):'—';
      customers.textContent=available?count(provincePrimary?primary.unplanned_customers:primary.customers):'—';
      if(outageLabel)outageLabel.textContent=provincePrimary?'BC UNPLANNED OUTAGES':'METRO OUTAGES';
      if(customerLabel)customerLabel.textContent=provincePrimary?'BC UNPLANNED CUSTOMERS OUT':'METRO CUSTOMERS OUT';
      if(region){
        region.hidden=!available;
        region.textContent=available?'Metro Vancouver: '+count(metro.outages)+' outages · '+count(metro.customers)+' customers | Vancouver city: '+count(city.outages)+' outages · '+count(city.customers)+' customers | BC Hydro province-wide: '+count(bc.outages)+' outages · '+count(bc.customers)+' customers'+(bc.planned_customers?' ('+count(bc.planned_customers)+' planned)':''):'';
      }
      if(weather){const text=weatherText(data?.weather);weather.hidden=false;weather.textContent=text||'Vancouver forecast unavailable.';}
      // API only supplies Metro records on the scoped route. No distant incident details on home.
      const lead=available&&data.scope==='metro'?data.outages.filter(r=>!r.planned&&Number.isFinite(r.customers)).sort((a,b)=>b.customers-a.customers)[0]:null;
      incident.hidden=restoration.hidden=!lead;
      incident.textContent=lead?'Largest Metro outage: '+lead.municipality+' · '+count(lead.customers)+' affected':'';
      restoration.textContent=lead?(lead.cause||'Reported outage')+' · '+(lead.estimate?'Est. restoration '+stamp(lead.estimate):'No restoration estimate'):'';
      status.textContent=available?'BC Hydro · checked '+stamp(data.checked_at)+' · 5-min updates':'BC Hydro feed unavailable. Check the official map.';
    };
    const refresh=async()=>{if(busy)return;busy=true;try{const response=await fetch(panel.dataset.endpoint,{cache:'no-store',credentials:'same-origin'});if(!response.ok)throw Error('unavailable');render(await response.json());}catch(_){render(null);}finally{busy=false;}};
    refresh();setInterval(()=>{if(!document.hidden)refresh();},300000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  });
})();
