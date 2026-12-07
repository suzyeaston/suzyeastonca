(() => {
  'use strict';
  const INTERVAL = 5 * 60 * 1000;
  const FORMAT = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Vancouver', month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
  });
  const formatTime = value => Number.isFinite(value) && value > 0 ? FORMAT.format(new Date(value * 1000)) : 'Not available';
  const element = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  document.querySelectorAll('[data-suzy-power]').forEach(panel => {
    if (!['bc', 'vancouver'].includes(panel.dataset.suzyPower)) return;
    const popup = panel.dataset.suzyPower === 'vancouver';
    const status = panel.querySelector('.suzy-power__status');
    const records = panel.querySelector('.suzy-power__records');
    const dismiss = panel.querySelector('.suzy-power__dismiss');
    const storageKey = 'suzy-power-dismissed-v1';
    let dismissed = '';
    let signature = '';
    let busy = false;
    try { dismissed = sessionStorage.getItem(storageKey) || ''; } catch (_) {}
    if (dismiss) dismiss.addEventListener('click', () => {
      dismissed = signature;
      try { sessionStorage.setItem(storageKey, dismissed); } catch (_) {}
      panel.hidden = true;
    });
    const render = data => {
      records.replaceChildren();
      if (!data || data.available !== true || !Array.isArray(data.outages)) {
        panel.hidden = popup;
        status.textContent = 'BC Hydro feed unavailable. Check the official map for current information.';
        return;
      }
      const rows = popup ? data.outages.filter(row => row.municipality.trim().toLowerCase() === 'vancouver') : data.outages;
      signature = rows.map(row => row.id).sort().join(',');
      panel.hidden = popup && (!rows.length || dismissed === signature);
      const customers = rows.reduce((total, row) => total + row.customers, 0);
      const checked = formatTime(data.checked_at);
      status.textContent = rows.length
        ? rows.length + ' active outage' + (rows.length === 1 ? '' : 's') + ' · ' + customers.toLocaleString('en-CA') + ' customers affected · checked ' + checked
        : 'No active outages reported in BC Hydro’s feed · checked ' + checked;
      if (popup && rows.length) {
        status.textContent += '. Check with your venue before heading out; an outage does not mean an event is cancelled.';
      }
      rows.forEach(row => {
        const item = element('article', '', 'suzy-power__record');
        item.append(element('h3', row.municipality + (row.area ? ' · ' + row.area : '')));
        item.append(element('p', (row.planned ? 'Planned work' : 'Reported outage') + ' · ' + row.customers.toLocaleString('en-CA') + ' affected' + (row.cause ? ' · ' + row.cause : '')));
        item.append(element('p', 'Off since ' + formatTime(row.off) + ' · Estimated restoration: ' + (row.estimate ? formatTime(row.estimate) : 'Not yet available')));
        if (row.crew) item.append(element('p', row.crew + (row.updated ? ' · Updated ' + formatTime(row.updated) : '')));
        records.append(item);
      });
      if (rows.length) records.append(element('p', 'Restoration times are estimates, not guarantees.', 'suzy-power__note'));
    };
    const refresh = async () => {
      if (busy) return;
      busy = true;
      try {
        const response = await fetch(panel.dataset.endpoint, {cache: 'no-store', credentials: 'same-origin'});
        if (!response.ok) throw new Error('Power feed unavailable');
        render(await response.json());
      } catch (_) { render(null); }
      finally { busy = false; }
    };
    refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, INTERVAL);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  });
})();
