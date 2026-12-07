const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const code = fs.readFileSync(require('node:path').join(__dirname, '../assets/js/power-outages.js'), 'utf8');
const row = (id, municipality) => ({id, municipality, area:'Test area', customers:145, cause:'Equipment failure', off:1796600460, estimate:1796616000});
function harness(mode, initial) {
  let data = initial, stored = '';
  const node = () => ({hidden:false, children:[], textContent:'', append(...items){this.children.push(...items)}, replaceChildren(){this.children=[]}, addEventListener(_,cb){this.click=cb}});
  const status=node(), records=node(), dismiss=node(), verdict=node();
  const stats={local:node(),customers:node(),province:node()};
  const panel=Object.assign(node(), {dataset:{suzyPower:mode, endpoint:'/power'}, querySelector(s){return {'.suzy-power__status':status,'.suzy-power__records':records,'.suzy-power__dismiss':dismiss,'[data-power-verdict]':verdict,'[data-power-stat="local"]':stats.local,'[data-power-stat="customers"]':stats.customers,'[data-power-stat="province"]':stats.province}[s]}});
  let refresh;
  vm.runInNewContext(code, {Intl, Date, fetch:async()=>({ok:true,json:async()=>data}), sessionStorage:{getItem:()=>stored,setItem:(_,v)=>{stored=v}}, document:{querySelectorAll:()=>[panel],createElement:node,addEventListener(){}}, setInterval:cb=>{refresh=cb}});
  return {panel,status,records,dismiss,verdict,stats,update(next){data=next;refresh()}};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const snapshot=(outages)=>({available:true,checked_at:1796600460,outages});
test('events popup only shows Vancouver records, dismisses, and reappears for new incidents',async()=>{
  const h=harness('vancouver',snapshot([row(1,'Vancouver'),row(2,'Burnaby')]));
  await flush();
  assert.equal(h.panel.hidden,false);
  assert.match(h.status.textContent,/1 active outage · 145 customers/);
  assert.equal(h.records.children.length,2);
  h.dismiss.click(); assert.equal(h.panel.hidden,true);
  h.update(snapshot([row(1,'Vancouver')])); await flush(); assert.equal(h.panel.hidden,true);
  h.update(snapshot([row(3,'Vancouver')])); await flush(); assert.equal(h.panel.hidden,false);
  h.update(snapshot([row(2,'Burnaby')])); await flush(); assert.equal(h.panel.hidden,true);
});
test('dashboard includes all BC reports and distinguishes an outage feed failure from zero incidents',async()=>{
  const h=harness('bc',snapshot([row(1,'Vancouver'),row(2,'Burnaby')]));
  await flush(); assert.equal(h.panel.hidden,false); assert.match(h.status.textContent,/2 active outages · 290 customers/);
  h.update(snapshot([])); await flush(); assert.match(h.status.textContent,/No active outages reported/);
  h.update({available:false,outages:[]}); await flush(); assert.match(h.status.textContent,/feed unavailable/);
  assert.equal(h.records.children.length,0);
});

const hudCode = fs.readFileSync(require('node:path').join(__dirname, '../assets/js/yvr-power-hud.js'), 'utf8');
function hudHarness(initial) {
  let data=initial, refresh;
  const nodes={};
  const panel={dataset:{endpoint:'/power?scope=vancouver'},hidden:false,querySelector(selector){return nodes[selector] ||= {textContent:'', hidden:false}}};
  vm.runInNewContext(hudCode,{Intl,Date,fetch:async()=>({ok:true,json:async()=>data}),document:{querySelectorAll:selector=>{assert.equal(selector,'[data-yvr-power-hud]');return [panel]},addEventListener(){}},setInterval:(cb,ms)=>{assert.equal(ms,300000);refresh=cb}});
  return {panel,nodes,update(next){data=next;refresh()}};
}
test('home HUD excludes every non-Vancouver record, including larger Port Hardy outages',async()=>{
  const h=hudHarness(snapshot([row(1,'Vancouver'),{...row(2,'Port Hardy'),customers:9999,area:'Port Hardy'},row(3,'North Vancouver'),row(4,'Vancouver')]));
  await flush();
  assert.equal(h.panel.dataset.state,'alert');
  assert.equal(h.nodes['[data-hud-stat="outages"]'].textContent,'2');
  assert.equal(h.nodes['[data-hud-stat="customers"]'].textContent,'290');
  assert.match(h.nodes['[data-hud-incident]'].textContent,/Test area/);
  assert.doesNotMatch(Object.values(h.nodes).map(n=>n.textContent).join(' '),/Port Hardy|North Vancouver|9999/);
  h.update(snapshot([row(2,'Port Hardy')])); await flush();
  assert.equal(h.panel.dataset.state,'clear'); assert.equal(h.nodes['[data-hud-stat="outages"]'].textContent,'0');
  assert.equal(h.nodes['[data-hud-incident]'].hidden,true); assert.equal(h.nodes['[data-hud-incident]'].textContent,'');
  h.update({available:false,outages:[]}); await flush();
  assert.equal(h.panel.dataset.state,'unknown'); assert.equal(h.nodes['[data-hud-stat="outages"]'].textContent,'—');
  assert.match(h.nodes['[data-hud-status]'].textContent,/feed unavailable/);
});
test('homepage uses isolated asset handles, scoped REST feed and full-width in-flow layout',()=>{
  const path=require('node:path');
  const source=fs.readFileSync(path.join(__dirname,'../page-home.php'),'utf8');
  assert.match(source,/suzy_power_home_window\(\)/);
  const php=fs.readFileSync(path.join(__dirname,'../inc/power-outages.php'),'utf8');
  const home=php.slice(php.indexOf('function suzy_power_home_window'));
  assert.match(home,/data-yvr-power-hud/); assert.doesNotMatch(home,/data-suzy-power=/);
  assert.match(home,/add_query_arg\( 'scope', 'vancouver'/);
  assert.doesNotMatch(home,/province|BC HYDRO OUTAGES/);
  assert.match(php,/assets\/js\/yvr-power-hud.js/);
  assert.match(php,/assets\/css\/yvr-power-hud.css/);
  const css=fs.readFileSync(path.join(__dirname,'../assets/css/yvr-power-hud.css'),'utf8');
  assert.match(css,/grid-column: 1 \/ -1/);
  assert.match(css,/max-width: none/);
  assert.doesNotMatch(css,/position:\s*fixed|overflow:\s*auto/);
});
