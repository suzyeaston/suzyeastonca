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
    const popup = panel.dataset.suzyPower === 'vancouver';
    const home = panel.dataset.suzyPower === 'home';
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
    const renderHome = data => {
      const available = data && data.available === true && Array.isArray(data.outages);
      const local = available ? data.outages.filter(row => row.municipality.trim().toLowerCase() === 'vancouver') : [];
      const customers = local.reduce((total, row) => total + row.customers, 0);
      const state = !available ? 'unknown' : local.length ? 'alert' : 'clear';
      panel.dataset.state = state;
      panel.querySelector('[data-power-verdict]').textContent = !available ? 'FEED OFFLINE' : local.length ? 'OUTAGE DETECTED' : 'NO LOCAL OUTAGES REPORTED';
      const values = {local: local.length, customers, province: available ? data.outages.length : 0};
      Object.entries(values).forEach(([key, value]) => {
        panel.querySelector('[data-power-stat="' + key + '"]').textContent = available ? value.toLocaleString('en-CA') : '—';
      });
      status.textContent = available ? 'BC Hydro · checked ' + formatTime(data.checked_at) + ' · updates every 5 min' : 'BC Hydro feed unavailable. Check the official map.';
      if (local.length) {
        const lead = local.reduce((largest, row) => row.customers > largest.customers ? row : largest);
        records.append(element('p', (lead.area || lead.municipality) + ' · ' + lead.customers.toLocaleString('en-CA') + ' affected · ' + (lead.planned ? 'Planned work' : lead.cause || 'Reported outage')));
        records.append(element('p', (lead.estimate ? 'Est. restoration ' + formatTime(lead.estimate) : 'Restoration estimate unavailable') + (lead.crew ? ' · ' + lead.crew : ''), 'suzy-power__note'));
        if (local.length > 1) records.append(element('p', 'Largest local incident shown. See full board for all reports.', 'suzy-power__note'));
      }
    };
    const render = data => {
      records.replaceChildren();
      if (home) { renderHome(data); return; }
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
