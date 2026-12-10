const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../assets/js/power-outages.js'),'utf8');
const hudCode=fs.readFileSync(path.join(__dirname,'../assets/js/yvr-power-hud.js'),'utf8');
const row=(id,municipality,customers=145,region='Lower Mainland',planned=false)=>({id,municipality,area:'Test area',customers,region,planned,cause:'Under investigation',off:1796600460,estimate:1796616000});
const sum=(rows,significant=false)=>({outages:rows.length,customers:rows.reduce((n,r)=>n+r.customers,0),unplanned_outages:rows.filter(r=>!r.planned).length,unplanned_customers:rows.filter(r=>!r.planned).reduce((n,r)=>n+r.customers,0),planned_outages:rows.filter(r=>r.planned).length,planned_customers:rows.filter(r=>r.planned).reduce((n,r)=>n+r.customers,0),significant});
const metro=[row(1,'Belcarra, Port Moody',27),row(2,'Surrey',280),row(3,'Surrey',1),row(4,'University Endowment Lands',1),row(5,'Langley, Maple Ridge',5103)];
const bc=[...metro,row(6,'Port Hardy',9999,'North VI'),row(7,'Kamloops',432,'Thompson/Shuswap',true)];
const weather={temp:9,phrase:'Rain',rain:80,gust_max:68,precip_max:8,elevated:true};
const snap=(mode,local=metro,all=bc,w=null)=>({available:true,checked_at:1796600460,scope:mode,outages:mode==='metro'?local:all,summary:{metro:sum(local,local.filter(r=>!r.planned).reduce((n,r)=>n+r.customers,0)>=100),city:sum(local.filter(r=>r.municipality==='Vancouver')),bc:sum(all,all.filter(r=>!r.planned).reduce((n,r)=>n+r.customers,0)>=1000)},weather:w});
function node(tag='') {
  return {tag,hidden:false,open:false,children:[],dataset:{},textContent:'',append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
    querySelectorAll(s){return this.children.filter(n=>n.tag==='details'&&(s!=='details[open]'||n.open));}};
}
function harness(mode,initial,hud=false) {
  let data=initial,refresh;
  const nodes={};
  const panel={hidden:false,dataset:{suzyPower:mode,endpoint:'/power?scope='+mode},querySelector(s){return nodes[s] ||= node()}};
  vm.runInNewContext(hud?hudCode:code,{Intl,Date,fetch:async()=>({ok:true,json:async()=>data}),document:{querySelectorAll:()=>[panel],createElement:node,addEventListener(){}},setInterval:(cb,ms)=>{assert.equal(ms,300000);refresh=cb}});
  return {panel,nodes,update(next){data=next;refresh()}};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('home shows Metro and BC totals without distant detail, and keeps city count separate',async()=>{
 const h=harness('metro',snap('metro',metro,bc,weather),true);await flush();
 assert.equal(h.panel.dataset.state,'alert');
 assert.equal(h.nodes['[data-hud-stat="outages"]'].textContent,'5');
 assert.equal(h.nodes['[data-hud-stat="customers"]'].textContent,'5,412');
 assert.match(h.nodes['[data-hud-region]'].textContent,/Vancouver city: 0 outages.*BC Hydro province-wide: 7 outages/);
 assert.match(h.nodes['[data-hud-incident]'].textContent,/Langley, Maple Ridge/);
 assert.doesNotMatch(Object.values(h.nodes).map(n=>n.textContent).join(' '),/Port Hardy/);
 assert.match(h.nodes['[data-hud-weather]'].textContent,/gusts up to 68 km\/h.*Forecast, not outage cause/);
 h.update(snap('metro',[],[row(9,'Port Hardy',9999,'North VI')]));await flush();
 assert.match(h.nodes['[data-hud-verdict]'].textContent,/SIGNIFICANT BC OUTAGES/);
 assert.equal(h.nodes['[data-hud-stat="outages"]'].textContent,'0');assert.equal(h.nodes['[data-hud-incident]'].hidden,true);
 h.update({available:false,outages:[],weather});await flush();
 assert.equal(h.panel.dataset.state,'unknown');assert.equal(h.nodes['[data-hud-stat="outages"]'].textContent,'—');assert.match(h.nodes['[data-hud-weather]'].textContent,/Rain/);
});
test('events only show significant Metro outages or elevated city forecast, not provincial or planned work alone',async()=>{
 const e=harness('metro',snap('metro',metro,bc));await flush();
 assert.equal(e.panel.hidden,false);assert.match(e.nodes['.suzy-power__status'].textContent,/Metro Vancouver.*5 active outages.*5,412/);
 assert.match(e.nodes['.suzy-power__records'].children[1].textContent,/Langley, Maple Ridge/);
 e.update(snap('metro',[],bc));await flush();assert.equal(e.panel.hidden,true);
 e.update(snap('metro',[row(9,'Surrey',1)],bc));await flush();assert.equal(e.panel.hidden,true);
 e.update(snap('metro',[row(10,'Vancouver',500,'Lower Mainland',true)],bc));await flush();assert.equal(e.panel.hidden,true);
 e.update(snap('metro',[],bc,weather));await flush();assert.equal(e.panel.hidden,false);assert.match(e.nodes['[data-power-weather]'].textContent,/Elevated weather outlook/);
 e.update({available:false,outages:[],weather});await flush();assert.equal(e.panel.hidden,false);assert.match(e.nodes['.suzy-power__status'].textContent,/feed unavailable/);
});
test('large dashboard snapshot groups collapsed details by region; expansion survives polling',async()=>{
 const h=harness('bc',snap('bc'));await flush();
 assert.equal(h.panel.hidden,false);assert.match(h.nodes['.suzy-power__status'].textContent,/7 active outages.*15,843 customers.*432 planned/);
 const records=h.nodes['.suzy-power__records'];let groups=records.querySelectorAll('details');
 assert.equal(groups.length,3);assert.ok(groups.every(n=>!n.open));
 assert.match(groups[0].children[0].textContent,/North Vancouver Island.*9,999/);
 groups[1].open=true;const key=groups[1].dataset.region;
 h.update(snap('bc'));await flush();groups=records.querySelectorAll('details');assert.equal(groups.find(n=>n.dataset.region===key).open,true);
 h.update(snap('bc',[],[]));await flush();assert.match(h.nodes['.suzy-power__status'].textContent,/No active outages reported/);
 h.update({available:false,outages:[]});await flush();assert.match(h.nodes['.suzy-power__status'].textContent,/feed unavailable/);
});
test('power panels use scoped REST, inline event templates and no nested scroll area',()=>{
 const php=fs.readFileSync(path.join(__dirname,'../inc/power-outages.php'),'utf8');
 assert.match(php,/data-yvr-power-hud/);assert.match(php,/add_query_arg\( 'scope', 'metro'/);assert.doesNotMatch(php,/add_action\( 'wp_footer'/);
 for(const file of ['page-vancouver-events.php','page-vancouver-tech-events.php','page-vancouver-music-culture.php'])assert.match(fs.readFileSync(path.join(__dirname,'../'+file),'utf8'),/suzy_power_panel\( true \)/);
 const css=fs.readFileSync(path.join(__dirname,'../assets/css/power-outages.css'),'utf8');
 assert.doesNotMatch(css,/position:\s*fixed|overflow:\s*auto|max-height:/);
 const hudCss=fs.readFileSync(path.join(__dirname,'../assets/css/yvr-power-hud.css'),'utf8');
 assert.match(hudCss,/grid-column: 1 \/ -1/);
});
