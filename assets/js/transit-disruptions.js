(() => {
  'use strict';
  const format = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Vancouver', month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});
  const stamp = n => Number.isFinite(n) && n > 0 ? format.format(new Date(n * 1000)) + ' PT' : 'unknown';
  const node = (tag, value) => {
    const el = document.createElement(tag);
    el.textContent = value;
    return el;
  };
  const safeSource = url => {
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' && ['www.translink.ca', 'x.com'].includes(parsed.hostname) ? parsed.href : null;
    } catch (_) { return null; }
  };
  function row(record, history = false) {
    const el = document.createElement('article');
    el.append(node('strong', record.headline));
    if (!history && record.detail) el.append(node('p', record.detail));
    const meta = node('p', history ? 'Last observed ' + stamp(record.last_seen) + ' · ' : 'Source update ' + stamp(record.updated) + ' · ');
    const url = safeSource(record.url);
    if (url) {
      const link = node('a', record.source + ' ↗');
      link.href = url;
      meta.append(link);
    } else meta.append(node('span', record.source));
    el.append(meta);
    return el;
  }
  const validRows = rows => Array.isArray(rows) ? rows.filter(r => r && typeof r.headline === 'string' && typeof r.source === 'string') : [];
  const panels = [...document.querySelectorAll('[data-suzy-transit]')];
  if (!panels.length) return;
  function render(panel, data) {
    const state = data && ['live','fallback','stale','unknown'].includes(data.state) ? data.state : 'unknown';
    const alerts = state !== 'unknown' ? validRows(data?.alerts) : [];
    const board = panel.dataset.suzyTransit === 'board';
    panel.hidden = !board && !alerts.length;
    panel.dataset.state = alerts.length ? state === 'live' ? 'alert' : 'unverified' : state === 'live' ? 'clear' : 'unknown';
    const status = panel.querySelector('[data-transit-status]');
    status.textContent = state === 'live'
      ? (alerts.length ? 'Major travel disruption' : 'No major disruptions reported') + ' · checked ' + stamp(data.checked_at)
      : state === 'fallback' && alerts.length ? 'Fallback source · recent disruption report · verify before travel'
      : state === 'stale' && alerts.length ? 'Live feed unavailable · last known report (' + stamp(data.last_confirmed) + ') · current status unconfirmed'
      : 'Live feed unavailable · current status unknown. Check official alerts or @TransLink.';
    panel.querySelector('[data-transit-alerts]').replaceChildren(...alerts.map(r => row(r)));
    if (board && data && Array.isArray(data.history)) {
      const history = validRows(data.history).slice(0, 30);
      panel.querySelector('[data-transit-history]').replaceChildren(...(history.length ? history.map(r => row(r, true)) : [node('p', 'No recent alerts captured yet.')]));
    }
  }
  let busy = false;
  let lastData = null;
  async function refresh() {
    if (busy) return;
    busy = true;
    try {
      const response = await fetch(panels[0].dataset.endpoint, {cache:'no-store', credentials:'same-origin'});
      if (!response.ok) throw new Error('Transit feed unavailable');
      const data = await response.json();
      lastData = data;
      panels.forEach(panel => render(panel, data));
    } catch (_) {
      // Never claim all-clear on a failed request. Briefly preserve visibly stale positive alerts.
      const recent = lastData && Date.now()/1000 - lastData.checked_at <= 1800 && validRows(lastData.alerts).length && lastData.state !== 'stale';
      panels.forEach(panel => render(panel, recent ? {...lastData, state:'stale', last_confirmed:lastData.checked_at} : null));
    } finally { busy = false; }
  }
  refresh();
  setInterval(() => { if (!document.hidden) refresh(); }, 120000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
