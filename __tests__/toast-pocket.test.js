const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const app = path.join(__dirname,'../apps/suzy-ai/apps/toast-pocket');
const core = import('../apps/suzy-ai/apps/toast-pocket/core.mjs');
test('loop phase stays bounded and new takes use the common transport origin', async()=>{
  const {phaseOffset}=await core;
  assert.equal(phaseOffset(12,4),0);
  assert.equal(phaseOffset(7.5,3),1.5);
  assert.equal(phaseOffset(-1,4),3);
  assert.equal(phaseOffset(7,0),0);
});
test('muted and zero-volume takes do not contribute to export length or headroom',async()=>{
  const {activeTakes,mixDuration,safeMaster,clampGain}=await core;
  const takes=[{buffer:{duration:4},level:1},{buffer:{duration:8},level:0.85},{buffer:{duration:15},muted:true,level:1},{buffer:{duration:29},level:0}];
  assert.equal(activeTakes(takes).length,2);
  assert.equal(mixDuration(takes),8);
  assert.equal(safeMaster(takes),0.425);
  assert.equal(clampGain(2),1);
  assert.equal(clampGain(-1),0);
  assert.equal(clampGain(NaN),0);
});
test('decoder guards reject empty, oversized, long and unsupported audio',async()=>{
  const {validateBlob,validateBuffer,MAX_BYTES,MAX_DECODED_SECONDS}=await core;
  assert.throws(()=>validateBlob({size:0}));
  assert.throws(()=>validateBlob({size:MAX_BYTES+1}));
  assert.doesNotThrow(()=>validateBlob({size:128}));
  assert.throws(()=>validateBuffer({duration:MAX_DECODED_SECONDS+1,numberOfChannels:1}));
  assert.throws(()=>validateBuffer({duration:1,numberOfChannels:6}));
  assert.doesNotThrow(()=>validateBuffer({duration:1,numberOfChannels:2}));
});
test('WAV writer uses correct stereo/16-bit RIFF header, clipping and interleave',async()=>{
  const {wavBuffer}=await core;
  const bytes=wavBuffer({numberOfChannels:2,length:2,sampleRate:48000,getChannelData:i=>i===0?[-2,0.5]:[2,-0.5]});
  const data=Buffer.from(bytes);
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.toString('ascii',8,12),'WAVE');
  assert.equal(data.readUInt32LE(4),data.length-8);
  assert.equal(data.readUInt16LE(22),2);
  assert.equal(data.readUInt32LE(24),48000);
  assert.equal(data.readUInt16LE(34),16);
  assert.equal(data.readUInt32LE(40),8);
  assert.deepEqual([44,46,48,50].map(offset=>data.readInt16LE(offset)),[-32768,32767,16384,-16384]);
});
test('manifest has standalone scoped entry and every local shell asset exists',()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(app,'manifest.webmanifest'),'utf8'));
  assert.equal(manifest.display,'standalone');
  assert.equal(manifest.start_url,'./index.html');
  assert.equal(manifest.scope,'./');
  for(const name of ['index.html','style.css','app.mjs','core.mjs','sw.js',...manifest.icons.map(icon=>icon.src)]) assert.ok(fs.existsSync(path.join(app,name)),name);
  const index=fs.readFileSync(path.join(app,'index.html'),'utf8');
  assert.match(index,/BC Ferries/);
  assert.match(index,/December 24, 2026/);
  assert.doesNotMatch(index,/(src|href)="https?:/);
});
test('service worker precaches a complete local shell and excludes all unrelated requests',async()=>{
  const vm=require('node:vm');
  const scope='https://example.test/wp-content/themes/site/toast/';
  const listeners={};
  const names=[],deleted=[],matched=[];
  const cache={addAll:async urls=>names.push(...urls),match:async url=>{matched.push(typeof url==='string'?url:url.url);return 'cached';}};
  const prefix='suzy-toast-pocket:'+scope+':v';
  const sandbox={URL,self:{registration:{scope},addEventListener:(type,fn)=>listeners[type]=fn,clients:{claim:async()=>{}}},caches:{open:async()=>cache,keys:async()=>[prefix+'0',prefix+'1','unrelated', 'suzy-toast-pocket:https://example.test/other/:v0'],delete:async key=>deleted.push(key)},fetch:async()=>{throw Error('network offline');}};
  vm.runInNewContext(fs.readFileSync(path.join(app,'sw.js'),'utf8'),sandbox);
  let promise;
  listeners.install({waitUntil:value=>promise=value});await promise;
  assert.equal(names.length,7);
  assert.ok(names.every(url=>url.startsWith(scope)));
  assert.ok(names.includes(scope+'core.mjs'));
  listeners.activate({waitUntil:value=>promise=value});await promise;
  assert.deepEqual(deleted,[prefix+'0']);
  function request(url,method='GET',mode='same-origin'){
    let handled;
    listeners.fetch({request:{url,method,mode},respondWith:response=>handled=response});
    return handled;
  }
  for(const url of ['https://example.test/other/','https://elsewhere.test/index.html',scope+'recording.wav',scope+'index.html?unrecognized=1']) assert.equal(request(url),undefined);
  assert.equal(request(scope+'index.html','POST'),undefined);
  assert.equal(await request(scope,'GET','navigate'),'cached');
  assert.equal(await request(scope+'app.mjs'),'cached');
  assert.deepEqual(matched,[scope+'index.html',scope+'app.mjs']);
});
