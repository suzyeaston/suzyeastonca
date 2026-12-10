const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const code = fs.readFileSync(require('node:path').join(__dirname,'../assets/js/transit-disruptions.js'),'utf8');
const now = Math.floor(Date.now()/1000);
const row = {headline:'Systemwide shutdown',detail:'All trains stopped',updated:now,source:'TransLink',url:'https://www.translink.ca/alerts',last_seen:now};
const flush = () => new Promise(resolve=>setImmediate(resolve));
function harness(mode, initial) {
  let data=initial, refresh;
  const node=()=>({hidden:false,children:[],textContent:'',append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items}});
  const status=node(), alerts=node(), history=node();
  const panel={hidden:false,dataset:{suzyTransit:mode,endpoint:'/transit'},querySelector(s){return {'[data-transit-status]':status,'[data-transit-alerts]':alerts,'[data-transit-history]':history}[s]}};
  vm.runInNewContext(code,{Intl,Date,URL,fetch:async()=>{if(data===null)throw Error('network');return {ok:true,json:async()=>data}},document:{querySelectorAll:()=>[panel],createElement:node,addEventListener(){}},setInterval:(fn,ms)=>{assert.equal(ms,120000);refresh=fn}});
  return {panel,status,alerts,history,update(next){data=next;refresh()}};
}
test('homepage and events only show major transit notices, including visibly stale reports', async()=>{
  for (const mode of ['home','events']) {
    const h=harness(mode,{state:'live',alerts:[],checked_at:now});
    await flush(); assert.equal(h.panel.hidden,true);
    h.update({state:'live',alerts:[row],checked_at:now});await flush();
    assert.equal(h.panel.hidden,false);assert.equal(h.panel.dataset.state,'alert');
    assert.equal(h.alerts.children[0].children[0].textContent,row.headline);
    h.update(null);await flush();assert.equal(h.panel.dataset.state,'unverified');assert.match(h.status.textContent,/unconfirmed/);
    h.update({state:'live',alerts:[],checked_at:now});await flush();assert.equal(h.panel.hidden,true);
  }
});
test('outage board stays visible and distinguishes unavailable from verified clear',async()=>{
  const h=harness('board',{state:'unknown',alerts:[],history:[row]});
  await flush();assert.equal(h.panel.hidden,false);assert.match(h.status.textContent,/status unknown/);assert.equal(h.history.children.length,1);
  h.update({state:'fallback',alerts:[row],checked_at:now});await flush();assert.match(h.status.textContent,/Fallback source/);
  h.update({state:'live',alerts:[],checked_at:now});await flush();assert.match(h.status.textContent,/No major disruptions reported/);
});
