const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const code=fs.readFileSync(require('node:path').join(__dirname,'../assets/js/telecom-disruptions.js'),'utf8');
const now=Math.floor(Date.now()/1000);
const east={headline:'Bell Ontario / Manitoba',detail:'Wireless disruption',timestamp:now,source:'CBC News',url:'https://news.google.com/rss/articles/test',status:'reported',local:false,official:false};
const west={...east,headline:'TELUS Vancouver',source:'TELUS service status',url:'https://www.telus.com/en/outages',local:true,official:true};
const snapshot=alerts=>({checked_at:now,telus_available:true,news_feeds:2,alerts,history:[{...east,status:'resolved'}]});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function harness(mode,initial) {
  let data=initial, refresh;
  const node=()=>({children:[],textContent:'',append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n}});
  const status=node(),alerts=node(),history=node();
  const panel={hidden:true,dataset:{suzyTelecom:mode,endpoint:'/telecom'},querySelector(s){return {'[data-telecom-status]':status,'[data-telecom-alerts]':alerts,'[data-telecom-history]':history}[s]}};
  vm.runInNewContext(code,{Intl,Date,URL,fetch:async()=>{if(!data)throw Error('network');return {ok:true,json:async()=>data}},document:{querySelectorAll:()=>[panel],createElement:node,addEventListener(){}},setInterval:(f,ms)=>{assert.equal(ms,300000);refresh=f}});
  return {panel,status,alerts,history,update(next){data=next;refresh()}};
}
test('homepage national incidents; events only locally relevant incidents',async()=>{
  const h=harness('home',snapshot([east]));const e=harness('events',snapshot([east]));await flush();
  assert.equal(h.panel.hidden,false);assert.equal(e.panel.hidden,true);
  e.update(snapshot([east,west]));await flush();assert.equal(e.panel.hidden,false);assert.equal(e.alerts.children.length,1);assert.match(e.alerts.children[0].children[0].textContent,/Carrier-confirmed.*Vancouver/);
  h.update(snapshot([{...east,status:'resolved'}]));await flush();assert.equal(h.panel.hidden,true);
});
test('board retains incident history; unknown and stale are not all-clear',async()=>{
 const b=harness('board',snapshot([]));await flush();
 assert.equal(b.panel.hidden,false);assert.match(b.status.textContent,/network status not verified/);assert.equal(b.history.children.length,1);
 b.update(snapshot([west]));await flush();b.update(null);await flush();assert.equal(b.panel.dataset.state,'unverified');assert.match(b.alerts.children[0].children[0].textContent,/unverified now/);
});
