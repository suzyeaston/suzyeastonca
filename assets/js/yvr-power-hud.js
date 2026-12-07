(() => {
  'use strict';
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Vancouver', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
  });
  const stamp = value => Number.isFinite(value) && value > 0 ? formatter.format(new Date(value * 1000)) + ' PT' : 'Unknown';
  const count = value => value.toLocaleString('en-CA');
  document.querySelectorAll('[data-yvr-power-hud]').forEach(panel => {
    const verdict = panel.querySelector('[data-hud-verdict]');
    const outages = panel.querySelector('[data-hud-stat="outages"]');
    const customers = panel.querySelector('[data-hud-stat="customers"]');
    const incident = panel.querySelector('[data-hud-incident]');
    const restoration = panel.querySelector('[data-hud-restoration]');
    const status = panel.querySelector('[data-hud-status]');
    let busy = false;
    const render = data => {
      const available = data && data.available === true && Array.isArray(data.outages);
      // Defence in depth: never render non-Vancouver records, even with a cached or unscoped response.
      const local = available ? data.outages.filter(row => typeof row.municipality === 'string' && row.municipality.trim().toLowerCase() === 'vancouver') : [];
      panel.dataset.state = !available ? 'unknown' : local.length ? 'alert' : 'clear';
      verdict.textContent = !available ? 'FEED UNAVAILABLE' : local.length ? 'OUTAGE DETECTED' : 'NO OUTAGES REPORTED';
      outages.textContent = available ? count(local.length) : '—';
      customers.textContent = available ? count(local.reduce((sum, row) => sum + row.customers, 0)) : '—';
      const lead = local.reduce((largest, row) => !largest || row.customers > largest.customers ? row : largest, null);
      incident.hidden = restoration.hidden = !lead;
      incident.textContent = lead ? (local.length > 1 ? 'Largest outage: ' : '') + (lead.area || 'Vancouver') + ' · ' + count(lead.customers) + ' affected' : '';
      restoration.textContent = lead ? (lead.cause || 'Reported outage') + ' · ' + (lead.estimate ? 'Est. restoration ' + stamp(lead.estimate) : 'No restoration estimate') + (lead.crew ? ' · ' + lead.crew : '') : '';
      status.textContent = available ? 'BC Hydro · checked ' + stamp(data.checked_at) + ' · 5-min updates' : 'BC Hydro feed unavailable. Check the official map.';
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
    setInterval(() => { if (!document.hidden) refresh(); }, 300000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  });
})();
