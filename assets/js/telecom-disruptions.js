(() => {
  'use strict';
  const format = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Vancouver', month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit'});
  const stamp = n => Number.isFinite(n) && n > 0 ? format.format(new Date(n * 1000)) + ' PT' : 'unknown';
  const el = (tag, text) => { const n = document.createElement(tag); n.textContent = text; return n; };
  function safeURL(value) {
    try { const url = new URL(value); return url.protocol === 'https:' && ['news.google.com','www.telus.com','globalnews.ca'].includes(url.hostname) ? url.href : null; } catch (_) { return null; }
  }
  function entry(row, history = false) {
    const article = document.createElement('article');
    const label = row.status === 'resolved' ? 'Resolved (reported)' : row.status === 'stale' ? 'Last known report · unverified now'
      : row.official ? (history ? 'Carrier notice captured' : 'Carrier-confirmed regional outage')
      : row.status === 'recovering' ? 'Restoration underway (reported)' : 'Major disruption (news report)';
    article.append(el('strong', label + ' · ' + row.headline));
    if (row.detail) article.append(el('p', row.detail));
    const meta = el('p', 'Source update ' + stamp(row.timestamp) + ' · ');
    const url = safeURL(row.url);
    if (url) { const link=el('a', row.source + ' ↗'); link.href=url; meta.append(link); } else meta.append(el('span', row.source));
    article.append(meta);
    return article;
  }
  const rows = value => Array.isArray(value) ? value.filter(r => r && typeof r.headline === 'string' && typeof r.source === 'string') : [];
  const panels = [...document.querySelectorAll('[data-suzy-telecom]')];
  if (!panels.length) return;
  function render(panel, data) {
    const mode = panel.dataset.suzyTelecom;
    const board = mode === 'board';
    const alerts = rows(data?.alerts).filter(r => r.status !== 'resolved' && (mode !== 'events' || r.local === true));
    panel.hidden = !board && !alerts.length;
    panel.dataset.state = alerts.length ? alerts.some(r => r.official && r.status !== 'stale') ? 'alert' : 'unverified' : 'unknown';
    const count = alerts.length;
    const coverage = data ? (data.telus_available ? 'TELUS feed checked' : 'TELUS feed unavailable') + ' · ' + (data.news_feeds || 0) + '/' + (data.news_total || 3) + ' news searches responded' : 'Sources unavailable';
    panel.querySelector('[data-telecom-status]').textContent = (count ? count + (count === 1 ? ' major disruption report' : ' major disruption reports') : 'No qualifying recent reports; network status not verified') + ' · ' + coverage + (data ? ' · checked ' + stamp(data.checked_at) : '');
    panel.querySelector('[data-telecom-alerts]').replaceChildren(...alerts.map(row => entry(row)));
    if (board && data && Array.isArray(data.history)) {
      const history=rows(data.history);
      panel.querySelector('[data-telecom-history]').replaceChildren(...(history.length ? history.map(row => entry(row,true)) : [el('p','No captured incidents yet.')]));
    }
  }
  let busy=false, last=null;
  async function refresh() {
    if (busy) return;
    busy=true;
    try {
      const res=await fetch(panels[0].dataset.endpoint,{cache:'no-store',credentials:'same-origin'});
      if (!res.ok) throw Error('telecom unavailable');
      const data=await res.json();
      last=data;
      panels.forEach(p => render(p,data));
    } catch (_) {
      const recent=last && Date.now()/1000-last.checked_at<=1800;
      const stale=recent ? {...last, telus_available:false, news_feeds:0, alerts:rows(last.alerts).map(r=>({...r,status:'stale'}))} : null;
      panels.forEach(p => render(p,stale));
    } finally { busy=false; }
  }
  refresh();
  setInterval(() => { if (!document.hidden) refresh(); },300000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
})();
