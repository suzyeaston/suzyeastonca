const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class ClassList {
  constructor(el) {
    this.el = el;
    this.set = new Set((el.className || '').split(/\s+/).filter(Boolean));
  }
  add(c) { this.set.add(c); this.el.className = [...this.set].join(' '); }
  remove(c) { this.set.delete(c); this.el.className = [...this.set].join(' '); }
  contains(c) { return this.set.has(c); }
}

class El {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this._className = '';
    this.textContent = '';
    this.parent = null;
    this.classList = new ClassList(this);
  }
  set className(v) { this._className = String(v); this.classList = new ClassList(this); }
  get className() { return this._className; }
  append(...els) { els.forEach((e) => this.appendChild(e)); }
  appendChild(e) { e.parent = this; this.children.push(e); return e; }
  setAttribute(k, v) {
    this.attributes[k] = String(v);
    if (k === 'id') this.id = String(v);
    if (k === 'class') { this.className = String(v); this.classList = new ClassList(this); }
    if (k === 'hidden') this.hidden = true;
  }
  removeAttribute(k) { delete this.attributes[k]; if (k === 'hidden') this.hidden = false; }
  getAttribute(k) { return this.attributes[k]; }
  hasAttribute(k) { return k in this.attributes; }
  querySelector(sel) {
    const all = this.querySelectorAll(sel);
    return all[0] || null;
  }
  querySelectorAll(sel) {
    const out = [];
    const attrOnly = sel.match(/^\[([^=\]]+)\]$/);
    const attrMatch = sel.match(/^(\w+)?\[([^=]+)="([^"]+)"\](?:\s+(\w+))?$/);
    const walk = (e) => {
      let matched = false;
      if (attrOnly) {
        matched = e.hasAttribute(attrOnly[1]);
      } else if (attrMatch) {
        const tag = attrMatch[1];
        const attr = attrMatch[2];
        const value = attrMatch[3];
        const childTag = attrMatch[4];
        if ((!tag || e.tagName === tag) && e.getAttribute(attr) === value) {
          if (childTag) {
            e.children.forEach((child) => {
              if (child.tagName === childTag) out.push(child);
            });
            return;
          }
          matched = true;
        }
      } else {
        const match = (node) => sel.startsWith('.') ? node.classList.contains(sel.slice(1)) : sel.startsWith('#') ? node.id === sel.slice(1) : node.tagName === sel;
        matched = match(e);
      }
      if (matched) out.push(e);
      e.children.forEach(walk);
    };
    this.children.forEach(walk);
    return out;
  }
}

function makeContainer() {
  const c = new El('section');
  c.setAttribute('id', 'lousy-outages-teaser');
  c.className = 'lo-home-teaser lo-home-teaser--warn';
  c.dataset.loEndpoint = 'https://example.test/wp-json/lousy-outages/v1/summary';
  c.dataset.loRefreshInterval = '60000';
  const screen = new El('div');
  screen.className = 'lo-home-teaser__screen';
  ['down', 'degraded', 'advisory', 'up'].forEach((key) => {
    const stat = new El('a');
    stat.setAttribute('data-lo-stat', key);
    const strong = new El('strong');
    strong.textContent = '00';
    stat.append(strong);
    screen.append(stat);
  });
  const lead = new El('div');
  lead.setAttribute('data-lo-lead', '');
  const chip = new El('span');
  chip.setAttribute('data-lo-lead-label', '');
  const title = new El('strong');
  title.setAttribute('data-lo-lead-title', '');
  const summary = new El('span');
  summary.setAttribute('data-lo-lead-summary', '');
  const provider = new El('span');
  provider.setAttribute('data-lo-lead-provider', '');
  lead.append(chip, title, summary, provider);
  screen.append(lead);
  const also = new El('ul');
  also.setAttribute('data-lo-also', '');
  also.setAttribute('hidden', 'hidden');
  screen.append(also);
  const sync = new El('p');
  sync.setAttribute('data-lo-sync', '');
  screen.append(sync);
  const verdict = new El('p');
  verdict.setAttribute('data-lo-verdict-line', '');
  const verdictSub = new El('p');
  verdictSub.setAttribute('data-lo-verdict-sub', '');
  c.append(verdict, verdictSub, screen);
  return c;
}

function load({ fetchImpl = () => Promise.resolve({ ok: true, json: () => Promise.resolve({ teaser: sampleTeaser() }) }) } = {}) {
  const container = makeContainer();
  const doc = {
    hidden: false,
    createElement: (t) => new El(t),
    addEventListener: () => {},
    getElementById: (id) => id === 'lousy-outages-teaser' ? container : null
  };
  const sandbox = {
    window: {},
    document: doc,
    location: { href: 'https://example.test/' },
    console,
    URL,
    Date,
    fetch: fetchImpl,
    setInterval: () => 1,
    clearInterval: () => {}
  };
  sandbox.window = sandbox;
  vm.runInNewContext(fs.readFileSync('assets/js/lousy-outages-teaser.js', 'utf8'), sandbox);
  return { teaser: sandbox.window.LousyOutagesTeaser, container };
}

function sampleTeaser() {
  return {
    tone: 'warn',
    verdict_line: 'DEGRADED',
    verdict_sub: '1 provider flagged trouble without filing an incident.',
    counts: { down: 0, degraded: 1, advisory: 1, up: 17, tracked: 19 },
    lead: {
      kind: 'warn',
      label: 'DEGRADED',
      title: 'Cloudflare — yellow status, no incident filed',
      summary: '46 components not operational.',
      provider: 'Cloudflare',
      provider_id: 'cloudflare',
      url: 'https://cloudflarestatus.com',
      section_url: '/lousy-outages/#degraded'
    },
    also: [{ label: 'AWS', title: 'Bahrain advisory', tone: 'advisory', url: '/lousy-outages/#advisories' }],
    fetched_label: '9m ago',
    delayed: false,
    urls: { active: '/lousy-outages/#active', degraded: '/lousy-outages/#degraded', advisories: '/lousy-outages/#advisories', matrix: '/lousy-outages/#providers', full: '/lousy-outages/' }
  };
}

function textOf(el) {
  if (!el) return '';
  return [el.textContent].concat(el.children.map((c) => textOf(c))).join(' ');
}

test('render uses teaser payload counts and lead', () => {
  const { teaser, container } = load();
  teaser.render(container, { teaser: sampleTeaser() }, { dashboardUrl: '/lousy-outages/' });
  const text = textOf(container);
  assert.match(text, /\b00\b/);
  assert.match(text, /\b01\b/);
  assert.match(text, /\b17\b/);
  assert.ok(container.classList.contains('lo-home-teaser--warn'));
});

test('init fetches summary endpoint', async () => {
  const urls = [];
  const { teaser, container } = load({
    fetchImpl: (u) => {
      urls.push(u);
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ teaser: sampleTeaser() }) });
    }
  });
  teaser.init(container);
  await new Promise((r) => setImmediate(r));
  assert.match(urls[0], /\/summary/);
  assert.doesNotMatch(urls[0], /_lo_cache_bust/);
  assert.match(textOf(container), /01/);
});

test('two homepage teaser widgets share one summary fetch', async () => {
  let calls = 0;
  const { teaser } = load({
    fetchImpl: () => {
      calls += 1;
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ teaser: sampleTeaser() }) });
    }
  });
  const first = makeContainer();
  const second = makeContainer();
  second.dataset.loEndpoint = first.dataset.loEndpoint;
  teaser.init(first);
  teaser.init(second);
  await new Promise((r) => setImmediate(r));
  assert.equal(calls, 1);
});

test('flyoverCopy uses conservative outage language from teaser data', () => {
  const { teaser } = load();
  const clear = teaser.flyoverCopy({
    tone: 'ok',
    counts: { down: 0, degraded: 0, advisory: 0 },
    lead: { kind: 'clear' }
  });
  assert.equal(clear.banner, 'LOUSY OUTAGES → monitoring providers');
  assert.match(clear.report, /no major active incident summary available right now/);

  const hot = teaser.flyoverCopy(sampleTeaser());
  assert.match(hot.banner, /LOUSY OUTAGES → 1 degraded · 1 advisory · open status/);
  assert.match(hot.report, /Cloudflare status page shows degraded service/);
  assert.equal(hot.highlight, true);
});

test('renderFlyover updates homepage flyover module', () => {
  const { teaser } = load();
  const flyover = new El('aside');
  flyover.setAttribute('class', 'home-lo-flyover home-lo-flyover--ok');
  flyover.setAttribute('data-lo-flyover', '');
  const banner = new El('span');
  banner.setAttribute('data-lo-flyover-banner', '');
  const report = new El('p');
  report.setAttribute('data-lo-flyover-report', '');
  const cta = new El('a');
  cta.className = 'home-lo-flyover__cta';
  flyover.append(banner, report, cta);
  teaser.renderFlyover(flyover, sampleTeaser());
  assert.match(banner.textContent, /open status/);
  assert.match(report.textContent, /degraded service/);
  assert.ok(flyover.classList.contains('home-lo-flyover--warn'));
  assert.ok(flyover.classList.contains('home-lo-flyover--hot'));
});

test('promoted homepage console presents provider counts independently, including uncertainty', () => {
  const { teaser } = load();
  const c = new El('section');
  c.className = 'home-feature-preview home-feature-preview--live home-lo-console';
  const metrics = {};
  ['down', 'degraded', 'advisory', 'unknown', 'up'].forEach(key => {
    const metric = new El('div');
    metric.setAttribute('data-lo-preview-stat', key);
    const value = new El('span');
    value.className = 'home-feature-preview__value';
    metric.append(value); c.append(metric); metrics[key] = value;
  });
  const sync = new El('p'); sync.setAttribute('data-lo-preview-sync', ''); c.append(sync);
  const provider = new El('strong'); provider.setAttribute('data-lo-lead-provider', ''); c.append(provider);
  const chip = new El('span'); chip.setAttribute('data-lo-lead-label', ''); c.append(chip);
  const title = new El('strong'); title.setAttribute('data-lo-lead-title', ''); c.append(title);
  const data = sampleTeaser();
  data.lead = { provider: 'TeamViewer', label: 'MAINTENANCE', kind: 'warn', title: 'Blocked connections - Security Bulletin' };
  data.verdict_line = '2 PROVIDERS ARE DOWN';
  data.counts = { down: 0, degraded: 3, advisory: 2, unknown: 1, up: 13, tracked: 19 };
  teaser.render(c, { teaser: data }, { dashboardUrl: '/lousy-outages/' });
  assert.equal(provider.textContent, 'TeamViewer');
  assert.equal(chip.textContent, 'MAINTENANCE');
  assert.equal(title.textContent, 'Blocked connections - Security Bulletin');
  assert.equal(metrics.down.textContent, '00');
  assert.equal(metrics.degraded.textContent, '03');
  assert.equal(metrics.unknown.textContent, '01');
  assert.doesNotMatch(textOf(c), /2 PROVIDERS ARE DOWN/);
  assert.match(sync.textContent, /Last sync/);
  teaser.render(c, { teaser: { counts: { down: 0, tracked: 0 }, delayed: true } }, { dashboardUrl: '/lousy-outages/' });
  assert.equal(provider.hidden, true);
  assert.equal(metrics.down.textContent, '—');
  assert.equal(metrics.unknown.textContent, '—');
  assert.match(sync.textContent, /unavailable/);
  assert.ok(c.classList.contains('home-feature-preview--delayed'));
});

test('homepage puts one visible Lousy Outages console ahead of city alerts and events', () => {
  const home = fs.readFileSync('page-home.php', 'utf8');
  const part = fs.readFileSync('parts/home-lousy-outages.php', 'utf8');
  const lower = fs.readFileSync('parts/home-feature-previews.php', 'utf8');
  const css = fs.readFileSync('assets/css/home-feature-previews.css', 'utf8');
  const manifest = fs.readFileSync('scripts/theme_deploy_manifest.py', 'utf8');
  const consoleAt = home.indexOf("get_template_part( 'parts/home-lousy-outages' )");
  assert.ok(consoleAt > home.indexOf('parts/home-hero-pitch'));
  for (const marker of ['suzy_power_home_window', 'suzy_transit_panel', 'suzy_telecom_panel', 'parts/home-vancouver-event-radar']) {
    assert.ok(home.indexOf(marker) > consoleAt);
  }
  assert.match(part, /LOUSY OUTAGES/);
  assert.match(part, /Open outage board/);
  assert.match(part, /DIGITAL SERVICES \/ PROVIDER STATUS/);
  assert.match(part, /'unknown'\s*=>\s*\[ 'Unverified'/);
  assert.match(part, /data-lo-endpoint/);
  assert.match(part, /data-lo-lead-provider[\s\S]*?esc_html\( \(string\) \( \$lead\['provider'\]/);
  assert.doesNotMatch(part, /data-lo-preview-verdict|<details/);
  assert.doesNotMatch(lower, /data-lo-endpoint|home-feature-preview--live/);
  assert.match(css, /\.home-yvr-radar-deck > \.home-lo-console\s*\{[\s\S]*?grid-column: 1 \/ -1/);
  assert.match(manifest, /"parts\/home-lousy-outages\.php"/);
});
