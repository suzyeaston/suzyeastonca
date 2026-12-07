const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const code = fs.readFileSync(require('node:path').join(__dirname, '../assets/js/power-outages.js'), 'utf8');
const row = (id, municipality) => ({id, municipality, area:'Test area', customers:145, cause:'Equipment failure', off:1796600460, estimate:1796616000});
function harness(mode, initial) {
  let data = initial, stored = '';
  const node = () => ({hidden:false, children:[], textContent:'', append(...items){this.children.push(...items)}, replaceChildren(){this.children=[]}, addEventListener(_,cb){this.click=cb}});
  const status=node(), records=node(), dismiss=node();
  const panel=Object.assign(node(), {dataset:{suzyPower:mode, endpoint:'/power'}, querySelector(s){return {'.suzy-power__status':status,'.suzy-power__records':records,'.suzy-power__dismiss':dismiss}[s]}});
  let refresh;
  vm.runInNewContext(code, {Intl, Date, fetch:async()=>({ok:true,json:async()=>data}), sessionStorage:{getItem:()=>stored,setItem:(_,v)=>{stored=v}}, document:{querySelectorAll:()=>[panel],createElement:node,addEventListener(){}}, setInterval:cb=>{refresh=cb}});
  return {panel,status,records,dismiss,update(next){data=next;refresh()}};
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
