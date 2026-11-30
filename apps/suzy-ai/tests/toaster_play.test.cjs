"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const file = fs.readFileSync(path.join(__dirname,"..","suzy_ai/music/toaster_play.html"),"utf8");
const javascript = file.match(/<script>([\s\S]*?)<\/script>/)[1];
const arrangementJS = fs.readFileSync(path.join(__dirname,"..","suzy_ai/music/toaster_arrangement.js"),"utf8");
const tracksJS = fs.readFileSync(path.join(__dirname,"..","suzy_ai/music/toaster_track_view.js"),"utf8");
const timelineJS = fs.readFileSync(path.join(__dirname,"..","suzy_ai/music/toaster_performance_timeline.js"),"utf8");
const voiceFollowJS = fs.readFileSync(path.join(__dirname,"..","suzy_ai/music/toaster_voice_follow.js"),"utf8");
function rig(script=javascript){
 const nodes=new Map(),listeners=new Map(),calls={midi:[],output:null,download:null,inputs:[],forceDeviceId:null,
 systemAudioAvailable:true,screenCaptures:0,recordingStream:null,recordingMime:null};
 const klass=()=>({add(){},remove(){},toggle(){},contains(){return false}});
 const el=(v="")=>({
   value:v,textContent:"",style:{setProperty(name,value){this[name]=value}},dataset:{},children:[],options:[],
   classList:klass(),disabled:false,selectedOptions:[{textContent:"Automatic"}],
   setAttribute(){},addEventListener(type,fn){this._events??={};(this._events[type]??=[]).push(fn);},append(...x){this.children.push(...x);},replaceChildren(){this.children=[];},
   add(x){this.options.push(x);},remove(){},click(){if(this.download)calls.download={filename:this.download,url:this.href};},
   closest(){return null;},
 });
 function get(id){if(!nodes.has(id)){let defaults={rhythmLevel:"35",master:"75",mix:"0",tempo:"105",liveLevel:"80",loopLevel:"100",vocalEchoMode:"quarter",vocalEchoLevel:"0",vocalEchoFeedback:"22",vocalAir:"75",reverb:"30",tone:"75",drumMeter:"4/4",drumStyle:"pulse",
 "leadLevel-pyramid":"72","leadLevel-fishes":"72",performanceMaster:"100",monitorLevel:"80",monitorReverb:"28","leadOctave-pyramid":"0","leadOctave-fishes":"0","lead-pyramid":"violin","lead-fishes":"nylon",promptPyramid:"piano and strings",promptFishes:"guitar arpeggios",
 promptViolin:"warm expressive violin",promptGuitar:"fingerpicked nylon guitar",promptJazzDrums:"brushed swing jazz drums",aiDrumMix:"0",aiDrumLevel:"100",nativeDrumSavedLevel:"100",
 "aiLeadMix-pyramid":"0","aiLeadMix-fishes":"0",aiVolume:"28",aiReverb:"18","level-pyramid":"100","level-fishes":"100","voice-pyramid":"65","voice-fishes":"65"};nodes.set(id,el(defaults[id]??(id.startsWith("roleLevel-")?"100":"")));}return nodes.get(id)}
 const deckElements=["pyramid","fishes"].map(scene=>Object.assign(el(),{dataset:{scene}}));
 const pads=["pyramid","fishes"].flatMap(scene=>[0,1,2,3].map(chord=>Object.assign(el(),{dataset:{scene,chord:String(chord)}})));
 const notePads=Array.from({length:13},(_,i)=>Object.assign(el(),{dataset:{note:String(i+60)}}));
 const drumPads=Array.from({length:4},(_,i)=>Object.assign(el(),{dataset:{drum:String(i)}}));
 const doc={getElementById:get,createElement:()=>el(),body:el(),addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(fn);},
  querySelectorAll(css){return css===".deck"?deckElements:css===".pad"?pads:css===".drum-pad"?drumPads:css===".note-pad"?notePads:[]}};
 class Param{constructor(){this.value=0}setValueAtTime(v){this.value=v}linearRampToValueAtTime(v){this.value=v}exponentialRampToValueAtTime(v){this.value=v}setTargetAtTime(v){this.value=v}cancelScheduledValues(){}}
 class AudioNode{constructor(){this.gain=new Param();this.frequency=new Param();this.Q=new Param();this.threshold=new Param();this.knee=new Param();this.ratio=new Param();this.attack=new Param();this.release=new Param();this.delayTime=new Param();this.buffer=null;this.type="";this.stopAt=null;this.startAt=null;this.startOffset=null}connect(){return this}disconnect(){}start(t,offset){this.startAt=t;this.startOffset=offset}stop(t){this.stopAt=t}getFloatTimeDomainData(samples){samples.fill(0)}}
 class AudioBuffer{
   constructor(ch,length,sr){this.numberOfChannels=ch;this.length=length;this.sampleRate=sr;this.duration=length/sr;this.buf=Array.from({length:ch},()=>new Float32Array(length));}
   getChannelData(k){return this.buf[k]}
 }
 class AudioContext{
  constructor(){this.state="running";this.currentTime=0;this.sampleRate=48000;this.destination={};
   this.audioWorklet={addModule:async src=>{calls.workletModule=src}};}
  createGain(){return new AudioNode()}createAnalyser(){return new AudioNode()}createConvolver(){return new AudioNode()}createOscillator(){return new AudioNode()}
   createDelay(){return new AudioNode()}
   createDynamicsCompressor(){return new AudioNode()}
  createBiquadFilter(){return new AudioNode()}
  createBufferSource(){return new AudioNode()}
  createMediaStreamSource(){return new AudioNode()}
  createMediaStreamDestination(){const n=new AudioNode();n.stream={getAudioTracks:()=>[{kind:"audio",readyState:"live"}]};return n;}
  async close(){this.state="closed";}
  createScriptProcessor(){const n=new AudioNode(); n.onaudioprocess=null;calls.processor=n;return n;}
  createBuffer(ch,len,sr){return new AudioBuffer(ch,len,sr)}
  async resume(){this.state="running";}
  async setSinkId(id){calls.output=id;}
  async decodeAudioData(){return new AudioBuffer(1,calls.decodedFrames||48000,48000)}
 }
 class OfflineAudioContext extends AudioContext{
  constructor(ch,len,sr){super();this.ch=ch;this.len=len;this.sampleRate=sr;}
  createBufferSource(){return new AudioNode()}
  async startRendering(){return new AudioBuffer(this.ch,this.len,this.sampleRate)}
 }
 const io=[
  {kind:"audioinput",deviceId:"mac0",label:"MacBook Pro Microphone"},
  {kind:"audioinput",deviceId:"mic1",label:"Scarlett Solo USB"},
  {kind:"audiooutput",deviceId:"out1",label:"Scarlett Solo USB"},
  {kind:"audiooutput",deviceId:"out2",label:"External Headphones (Built-in)"}
 ];
 class AudioWorkletNode extends AudioNode{
  constructor(context,name,opts){super();this.name=name;this.opts=opts;calls.workletCount=(calls.workletCount||0)+1;
   this.port={onmessage:null,postMessage(data){calls.workletMessage=data;}};calls.worklet=this;}
 }
 const env={
  document:doc,console,AudioWorkletNode,
  localStorage:{getItem(){return null},setItem(){}},
  confirm:()=>true,
  AudioContext,OfflineAudioContext,Blob,crypto:{randomUUID:()=>String(Math.random())},
  fetch:async (url,opts)=>{calls.midi.push({url,opts});return {ok:true,json:async()=>({})}},
  navigator:{mediaDevices:{enumerateDevices:async()=>io,getDisplayMedia:async constraints=>{
   calls.screenCaptures++;
   calls.displayConstraints=constraints;
   const video={kind:"video",readyState:"live",addEventListener(){},stop(){this.readyState="ended";}};
   const audio={kind:"audio",readyState:"live",stop(){this.readyState="ended";}};
   const audioTracks=calls.systemAudioAvailable?[audio]:[];
   return {active:true,getVideoTracks:()=>[video],getAudioTracks:()=>audioTracks,
    getTracks:()=>[video,...audioTracks]};
  },getUserMedia:async constraints=>{
   calls.inputs.push(constraints);
   const requested=constraints.audio===true?"mac0":constraints.audio.deviceId?.exact||constraints.audio.deviceId?.ideal||"mac0";
   const device=io.find(d=>d.kind==="audioinput"&&d.deviceId===requested);
   if(!device)throw Error("Requested audio input unavailable: "+requested);
   const opened=io.find(d=>d.kind==="audioinput"&&d.deviceId===(calls.forceDeviceId||requested))||device;
   const stream={active:true,getAudioTracks:()=>[track],getTracks:()=>[track]};
   const track={label:opened.label,getSettings:()=>({deviceId:opened.deviceId}),readyState:"live",
    stop(){this.readyState="ended";stream.active=false;}};
   return stream;
  }}},
  addEventListener(type,fn){if(!listeners.has('window:'+type))listeners.set('window:'+type,[]);listeners.get('window:'+type).push(fn)},
  setInterval:()=>1,clearInterval(){},setTimeout(){},clearTimeout(){},
  URL:{createObjectURL(){return "blob:test"},revokeObjectURL(){}},
  MediaRecorder:class{static isTypeSupported(type){return type==="audio/mp4";}
    constructor(stream,options){this.state="inactive";this.mimeType=options?.mimeType||"audio/webm";
     calls.recordingStream=stream;calls.recordingMime=this.mimeType;}
    start(){this.state="recording"}
    stop(){this.state="inactive";this.ondataavailable?.({data:new Blob(["set-audio"])});this.onstop?.();}}
 };
 env.window=env;
 vm.createContext(env);
 vm.runInContext(arrangementJS,env,{filename:"toaster_arrangement.js"});
 vm.runInContext(tracksJS,env,{filename:"toaster_track_view.js"});
 vm.runInContext(timelineJS,env,{filename:"toaster_performance_timeline.js"});
 vm.runInContext(script,env,{filename:"toaster_play.html"});
 const emit=(name,key,target="BUTTON",repeat=false)=>{
  const event={key,code:/^[1-4]$/.test(String(key))?"Digit"+key:undefined,repeat,target:{tagName:target==="RANGE"?"INPUT":target,type:target==="RANGE"?"range":"text",isContentEditable:false,closest(){return null}},preventDefault(){}};
  for(const fn of listeners.get(name)||[])fn(event);
 };
 return {env,get,calls,io,pads,drumPads,run:(js)=>vm.runInContext(js,env),emit};
}
test("the musician sees the toaster, one-click beat, two decks and hidden setup",()=>{
 assert.match(file,/Smiling pink toaster/);
 assert.match(file,/PLAY RHYTHM/);
 assert.match(file,/13-note|CHROMATIC/);
 assert.match(file,/id="tempo"/);
 assert.match(file,/ONE LIVE SONG/);
 assert.match(file,/TRACK 02/);
 assert.match(file,/RECORD FIRST LOOP/);
 assert.match(file,/LOOP VOICE/);
 assert.match(file,/VOICE INPUT · VE-22 THROUGH SCARLETT/);
 assert.match(file,/id="testMic"/);
 assert.match(file,/id="micMeter"/);
 assert.match(file,/MRT2 prompt/);
 assert.match(file,/ENABLE MAGENTA/);
 assert.match(file,/Native Google Magenta AU is optional/);
 assert.match(javascript,/await aiFetch\("chord",legato\?\{index,legato:true\}:\{index\}\)/);
 assert.match(javascript,/await aiFetch\("mix",\{value:which==="fishes"\?1:0\}\)/,
  "native recording selects the active prompt independently of browser crossfade");
 assert.ok(file.indexOf('id="rhythm"')<file.indexOf('id="deck-pyramid"'));
 assert.ok(file.indexOf('id="deck-pyramid"')<file.indexOf('id="deck-fishes"'));
 assert.ok(file.indexOf('id="deck-fishes"')<file.indexOf('id="micInput"'));
 assert.doesNotMatch(file,/CONNECT COLLIDER DIRECT/);
 const ids=[...file.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(ids.length,new Set(ids).size);
});
test("one click starts audible browser beat and prefers Scarlett, not built-in headphones",async()=>{
 const {get,calls,run}=rig();
 await run("startStop()");
 assert.equal(run("stageStarted"),true);
 assert.equal(calls.output,"out1");
 assert.match(get("outputStatus").textContent,/Scarlett/);
 assert.equal(get("rhythm").value,"");
 assert.match(get("rhythm").textContent,/PAUSE RHYTHM/);
 assert.equal(run("stepNumber")>0,true);
});
test("record chord events at cycle boundary and switch to track 2 without losing track 1",async()=>{
 const {get,run}=rig();await run("startStop()"); run('setInstrumentSource("pyramid","local")'); run('setInstrumentSource("fishes","local")');
 run('record("pyramid")');
 assert.equal(run("recording.kind"),"chords");
 run("ctx.currentTime=5;scheduler()");
 run('beginChord("pyramid",0,"key:1")');
 run("ctx.currentTime+=.50");
 run('endChord("key:1")');
 run('beginChord("pyramid",2,"key:3")');
 run("ctx.currentTime+=.75");
 run('endChord("key:3")');
 run('record("pyramid")'); // finish first take at a bar boundary
 run("ctx.currentTime=9.5;scheduler()");
 assert.equal(run("decks.pyramid.layers.length"),1);
 assert.equal(run("decks.pyramid.layers[0].kind"),"chords");
 assert.equal(run("decks.pyramid.layers[0].events.length"),2);
 assert.ok(run("decks.pyramid.layers[0].events[0].holdSteps")>=1);
 assert.ok(run("decks.pyramid.layers[0].events[1].holdSteps")>1);
 run('choose("fishes")');
 assert.equal(get("mix").value,"0","selecting Fishes no longer overrides manual Pyramid mix");
 assert.equal(run("decks.pyramid.layers.length"),1);
 assert.equal(run("decks.fishes.bus.gain.value"),0);
 assert.equal(run("decks.pyramid.bus.gain.value"),1);
 assert.match(get("clips-pyramid").children[0].children[0].textContent,/Loop/);
});
test("export has genuine two-cycle offline audio rendering and WAV header",async()=>{
 const {run,env,calls}=rig();await run("startStop()");
 run("decks.pyramid.layers.push({kind:'chords',muted:false,events:[{index:0,step:0}]})");
 // The real renderer renders two passes, then writes the second one to carry tails.
 assert.match(javascript,/oneCycle\*2/);
 assert.match(javascript,/left\[i\+oneCycle\]/);
 assert.match(javascript,/tag\(0,"RIFF"\)/);
 await run("readAndExport()");
 assert.match(run('$("message").textContent'),/Exported pyramid/);
});

test("Pyramid Z X C and Weird Fishes B N M comma work from the keyboard even with focused buttons",async()=>{
 const {run,emit}=rig();await run("startStop()");
 run('setInstrumentSource("pyramid","local");setInstrumentSource("fishes","local")');
 for(const [which,keys] of [["pyramid",["z","x","c"]],["fishes",["b","n","m",","]]])
  for(const [i,key] of keys.entries()){
   emit("keydown",key,"BUTTON",false);
   assert.equal(run("heldKeys.size"),1);
   assert.equal(run('heldKeys.get("key:'+key+'").which'),which);
   assert.equal(run('heldKeys.get("key:'+key+'").index'),i);
   assert.equal(run('heldKeys.get("key:'+key+'").voices.length'),4);
   emit("keydown",key,"BUTTON",true);
   assert.equal(run("heldKeys.size"),1,"OS repeat must not retrigger the chord");
   emit("keyup",key,"BUTTON");
   assert.equal(run("heldKeys.size"),0);
  }
 emit("keydown","v","BUTTON");
 assert.equal(run("heldKeys.size"),0,"V is no longer a keyboard chord pad");
 emit("keyup","v","BUTTON");
 emit("keydown","1","BODY");
 assert.equal(run("heldKeys.size"),0);
 emit("keyup","1","BODY");
 assert.equal(run("SCENES.pyramid.notes.length"),4,"old fourth MIDI voicing retained for saved loops");
});
test("typing in editable controls never triggers chord keydown",async()=>{
 const {run,emit}=rig();await run("startStop()");
 emit("keydown","x","INPUT");
 assert.equal(run("heldKeys.size"),0);
 emit("keydown","x","TEXTAREA");
 assert.equal(run("heldKeys.size"),0);
 emit("keydown","x","SELECT");
 assert.equal(run("heldKeys.size"),0);
 emit("keydown","x","BUTTON");
 assert.equal(run("heldKeys.size"),1);
 emit("keyup","x","BUTTON");
});
test("Z X C and B N M comma still play after moving a range fader",async()=>{
 const {run,emit}=rig();await run("startStop()");
 emit("keydown","x","RANGE");
 assert.equal(run('heldKeys.get("key:x").index'),1);
 emit("keyup","x","RANGE");
 assert.equal(run("heldKeys.size"),0);
 emit("keydown","z","TEXTAREA");
 assert.equal(run("heldKeys.size"),0);
});
test("rapid mouse click switches chords and each chord has an audible attack",async()=>{
 const {run,pads}=rig();await run("startStop()"); run('setInstrumentSource("pyramid","local")');
 const fire=(el,type,pointerId=1)=>{
  for(const fn of el._events?.[type]||[])fn({button:0,pointerId,preventDefault(){}});
 };
 const first=pads[0],second=pads[1];
 fire(first,"pointerdown");
 assert.equal(run("heldKeys.size"),1);
 const start=run('heldKeys.get("pad:pyramid:0").start');
 const voice=run('heldKeys.get("pad:pyramid:0").voices[0]');
 fire(first,"pointerup");
 assert.equal(run("heldKeys.size"),0);
 assert.ok(voice.osc.stopAt>=start+.105,"short tap must survive attack");
 fire(second,"pointerdown");
 assert.equal(run("heldKeys.get('pad:pyramid:1').index"),1);
 fire(second,"pointerup");
 assert.equal(run("heldKeys.size"),0);
 fire(first,"pointerdown");
 assert.equal(run("heldKeys.get('pad:pyramid:0').index"),0);
 fire(first,"pointercancel");
 assert.equal(run("heldKeys.size"),0);
});
test("second mouse pointer-down retriggers after missing pointer-up",async()=>{
 const {run,pads}=rig();await run("startStop()"); run('setInstrumentSource("pyramid","local")');
 const e={button:0,pointerId:7,preventDefault(){}};
 pads[0]._events.pointerdown[0](e);
 const before=run('heldKeys.get("pad:pyramid:0").voices[0]');
 // Simulate dropped mouse-up event. A fresh press must not be ignored.
 pads[0]._events.pointerdown[0](e);
 const after=run('heldKeys.get("pad:pyramid:0").voices[0]');
 assert.notEqual(before,after);
 assert.equal(run("heldKeys.size"),1);
 pads[0]._events.pointerup[0](e);
 assert.equal(run("heldKeys.size"),0);
});
test("short ambient-pad tap reaches its slower attack before stopping",async()=>{
 const {run,pads}=rig();await run("startStop()"); run('setInstrumentSource("pyramid","local")');
 run('setInstrument("pyramid","pad")');
 pads[2]._events.pointerdown[0]({button:0,pointerId:3,preventDefault(){}});
 const start=run('heldKeys.get("pad:pyramid:2").start');
 const voice=run('heldKeys.get("pad:pyramid:2").voices[0]');
 pads[2]._events.pointerup[0]();
 assert.ok(voice.osc.stopAt>=start+.275,"pad attack must finish on quick clicks");
});
test("manual hold length is retained by event loops and renders sustained chord envelopes",async()=>{
 const {run,emit}=rig();await run("startStop()");
 run('record("pyramid")');
 run("ctx.currentTime=5;scheduler()");
 emit("keydown","z","BUTTON");
 run("ctx.currentTime+=1.2");
 emit("keyup","z","BUTTON");
 run('record("pyramid")'); // finish first take at a bar boundary
 run("ctx.currentTime=9.5;scheduler()");
 assert.equal(run("decks.pyramid.layers.length"),1);
 assert.ok(run("decks.pyramid.layers[0].events[0].holdSteps")>2);
 assert.match(javascript,/recordedNoteHoldSeconds\(which,e\)/);
 assert.match(javascript,/Math\.max\(\.12,\(event\.holdSteps\|\|1\)\*tickSeconds\(\)\)/);
});

test("page refresh checks native Magenta status but does not spawn another model",()=>{
 const {calls,run}=rig();
 assert.ok(calls.midi.some(x=>x.url==="/api/ai/status"));
 assert.equal(calls.midi.filter(x=>x.url==="/api/ai/start").length,0);
 assert.equal(run("aiNativeReady"),false);
 assert.equal(run("aiNativeStarting"),false);
 assert.match(file,/AI OFF · local chords work without it/);
});
test("five native Magenta prompts include jazz drums in AU slot five",()=>{
 const {run,get}=rig();
 assert.equal(run("getPromptStrings().length"),5);
 assert.equal(run("getPromptStrings()[0]"),"piano and strings");
 assert.equal(run("getPromptStrings()[1]"),"guitar arpeggios");
 assert.equal(run("getPromptStrings()[2]"),"warm expressive violin");
 assert.equal(run("getPromptStrings()[3]"),"fingerpicked nylon guitar");
 assert.equal(run("getPromptStrings()[4]"),"brushed swing jazz drums");
 assert.match(file,/id="promptJazzDrums"/);
 assert.match(file,/id="aiDrumMix"/);
 assert.match(file,/id="promptViolin"/);
 assert.match(file,/id="promptGuitar"/);
 for(const which of ["pyramid","fishes"]){
  assert.match(file,new RegExp('id="aiLeadMix-'+which+'"'));
  assert.equal(get("aiLeadMix-"+which).value,"0");
 }
});
test("native lead blend uses real host endpoint and keeps original chord timbre option",async()=>{
 const {run,calls,get,emit}=rig();await run("startStop()");
 run("aiNativeReady=true;aiScene='pyramid'");
 run('setNativeLeadMix("pyramid",100)');
 for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve));
 const lead=calls.midi.find(v=>v.url==="/api/ai/lead-mix");
 assert.ok(lead,"native four-prompt weights routed to host");
 assert.equal(JSON.parse(lead.opts.body).scene,"pyramid");
 assert.equal(JSON.parse(lead.opts.body).value,1);
 assert.match(get("aiLeadMixValue-pyramid").textContent,/LEAD 100%/);
 emit("keydown","a");
 assert.equal(run('heldNotes.get("key-note:a").voice'),null,"no browser lead oscillator layered over real Magenta sound");
 emit("keyup","a");
 run('setNativeLeadMix("pyramid",0)');
 assert.equal(get("aiLeadMix-pyramid").value,"0");
});
test("native bridge playback sends real MIDI note-on and MIDI note-off only when ready",async()=>{
 const {calls,run}=rig();await run("startStop()");
 run("aiNativeReady=true;aiScene='pyramid'");
 run('beginChord("pyramid",0,"key:1")');
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(calls.midi.some(v=>v.url==="/api/ai/chord"),"Google AU MIDI note-on sent");
 run('endChord("key:1")');
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(calls.midi.some(v=>v.url==="/api/ai/release"),"Google AU MIDI note-off sent");
});

test("rapid app chord taps preserve ordered native note-on/off events",async()=>{
 const {calls,run}=rig();await run("startStop()");
 run("aiNativeReady=true;aiScene='pyramid'");
 run('beginChord("pyramid",0,"pad:pyramid:0")');
 run('endChord("pad:pyramid:0")');
 run('beginChord("pyramid",1,"pad:pyramid:1")');
 run('endChord("pad:pyramid:1")');
 // Browser HTTP commands serialize; the native Swift host now holds the
 // released notes for its minimum neural response window.
 for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));
 const native=calls.midi.filter(x=>x.url.startsWith("/api/ai/")).map(x=>x.url);
 const sequence=native.filter(x=>x==="/api/ai/chord"||x==="/api/ai/release");
 assert.deepEqual(sequence,[
  "/api/ai/chord","/api/ai/release","/api/ai/chord","/api/ai/release"
 ]);
 assert.equal(native.filter(x=>x==="/api/ai/scene").length,0,"same-scene taps must not reset held native notes");
});
test("AI faders use actual native endpoints, not browser-only gain",async()=>{
 const {run,get,calls}=rig();
 run("aiNativeReady=true");
 get("aiVolume").value="21";
 get("reverb").value="35";
 await run("syncAIMix()");
 const native = calls.midi.filter(x=>x.url.startsWith("/api/ai/"));
 const actions = native.map(x=>x.url);
 assert.ok(actions.includes("/api/ai/volume"));
 assert.ok(actions.includes("/api/ai/reverb"));
 assert.ok(actions.includes("/api/ai/mute"));
 const vol = JSON.parse(native.find(x=>x.url==="/api/ai/volume").opts.body);
 const rev = JSON.parse(native.find(x=>x.url==="/api/ai/reverb").opts.body);
 assert.equal(vol.value,.21);
 assert.equal(rev.value,.35);
});
test("AI mute does not turn off the browser instrument or rhythm",async()=>{
 const {run,calls}=rig();
 await run("startStop()");
 run("aiNativeReady=true");
 await run("toggleAIMute()");
 assert.equal(run("aiMuted"),true);
 assert.equal(run("stageStarted"),true);
 assert.equal(run("ctx.state"),"running");
 assert.ok(calls.midi.find(x=>x.url==="/api/ai/mute"));
 await run("toggleAIMute()");
 assert.equal(run("aiMuted"),false);
});

test("live tempo changes land on a common cycle boundary, both decks keep chord loops",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('decks.pyramid.layers.push({kind:"chords",muted:false,events:[{step:0,index:0,holdSteps:2}]})');
 run("changeTempo(132)");
 assert.equal(run("bpm"),105);
 assert.equal(run("pendingBpm"),132);
 assert.match(get("tempoValue").textContent,/next cycle/);
 run("ctx.currentTime=5;scheduler()");
 assert.equal(run("bpm"),132);
 assert.equal(run("pendingBpm"),null);
 assert.equal(run("cycleSeconds()"),8*60/132);
 assert.ok(run("Math.abs(nextStepAt - (transportEpoch+stepNumber*tickSeconds()))")<.0001);
});
test("polyphonic melody keyboard A W S E D F T G Y H U J K sends native MIDI per note",async()=>{
 const {run,emit,calls}=rig();await run("startStop()");
 run("aiNativeReady=true");
 emit("keydown","a","BUTTON");
 emit("keydown","w","BUTTON");
 assert.equal(run("heldNotes.size"),2);
 assert.equal(run('heldNotes.get("key-note:a").midi'),60);
 assert.equal(run('heldNotes.get("key-note:w").midi'),61);
 emit("keyup","a","BUTTON");
 assert.equal(run("heldNotes.size"),1);
 emit("keyup","w","BUTTON");
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(run("heldNotes.size"),0);
 assert.ok(calls.midi.some(x=>x.url==="/api/ai/note"));
 assert.ok(calls.midi.some(x=>x.url==="/api/ai/note-off"));
});
test("vocal worklet can capture a full phrase without an arbitrary eight-bar preset",async()=>{
 const {run,calls}=rig();await run("startStop()");
 await run('voiceLoop("pyramid")');
 assert.equal(run("recording.kind"),"vocal");
 assert.equal(calls.worklet.name,"suzy-vocal-capture");
 assert.equal(calls.workletModule,"/toaster/vocal-capture.js");
 const frames=run("Math.round(120*ctx.sampleRate)");
 assert.equal(calls.worklet.opts.processorOptions.frames,frames,"capture has a 120s safe maximum");
 calls.worklet.port.onmessage({data:{
  type:"complete",data:new Float32Array(frames).fill(.4),frames,peak:.4,hot:0,missing:0
 }});
 assert.equal(run("recording"),null);
 assert.equal(run("decks.pyramid.layers.length"),1);
 assert.equal(run("decks.pyramid.layers[0].buffer.length"),run("Math.round(rhythmBarSteps()*tickSeconds()*ctx.sampleRate)"),
  "first vocal output always lasts one or more whole meter bars");
});

test("tempo stays fixed if a real audio loop exists rather than shifting its pitch",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('decks.pyramid.layers.push({kind:"vocal",buffer:{},muted:false})');
 run("changeTempo(145)");
 assert.equal(run("bpm"),105);
 assert.equal(run("pendingBpm"),null);
 assert.equal(get("tempo").value,"105");
});

test("app opens with automatic Magenta status, audible browser graph and editable native prompts",async()=>{
 const {run,get,calls}=rig();
 assert.match(file,/id="promptPyramid"/);
 assert.match(file,/id="promptFishes"/);
 assert.match(file,/id="applyPrompts"/);
 assert.match(file,/id="roomValue"/);
 assert.match(file,/id="tone"/);
 assert.ok(calls.midi.find(c=>c.url==="/api/ai/status"),"AI checked without pressing ENABLE");
 await run("startStop()");
 assert.ok(run("mixFilter")!==null);
 assert.ok(run("beatBus")!==null);
 assert.ok(run("wet")!==null);
 assert.equal(run("getPromptStrings().length"),5);
});
test("room and tone effect controls work for synth, rhythm, imported loops and native AI",async()=>{
 const {run,get,calls}=rig();await run("startStop()");
 get("reverb").value="45";
 run("updateRoomFx()");
 assert.equal(get("roomValue").textContent,"45%");
 assert.equal(get("aiReverb").value,"45");
 assert.equal(run("wet.gain.value"),.25);
 get("tone").value="20";
 get("tone").oninput();
 assert.ok(run("mixFilter.frequency.value")>220);
 run("aiNativeReady=true");
 run("updateRoomFx()");
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(calls.midi.some(x=>x.url==="/api/ai/reverb"));
});

test("AI SOLO lets musician hear real Magenta without the always-on browser chord oscillator",async()=>{
 const {run,get}=rig();
 await run("startStop()"); run('setInstrumentSource("pyramid","local")');
 assert.equal(run("aiSolo"),false);
 assert.equal(run("decks.pyramid.bus.gain.value"),1);
 run("toggleAISolo()");
 assert.equal(run("aiSolo"),true);
 assert.equal(run("decks.pyramid.bus.gain.value"),0);
 assert.equal(run("stageStarted"),true,"rhythm stays playing");
 assert.equal(run("beatBus.gain.value"),0,"diagnostic SOLO NATIVE AI mutes browser rhythm");
 assert.equal(get("aiSolo").textContent,"🎹 RESTORE BROWSER MIX");
 run("toggleAISolo()");
 assert.equal(run("decks.pyramid.bus.gain.value"),1);
});
test("each song has an independently playable lead under the Z/X/C/V chord pads",async()=>{
 const {run,emit,get}=rig();await run("startStop()"); run('setInstrumentSource("pyramid","local")'); run('setInstrumentSource("fishes","local")');
 assert.equal(run("decks.pyramid.leadInstrument"),"violin");
 assert.equal(run("decks.fishes.leadInstrument"),"nylon");
 assert.equal(run("decks.pyramid.instrument"),"keys");
 assert.equal(run("decks.fishes.instrument"),"keys");
 assert.equal(run("decks.pyramid.leadBus.gain.value"),.72);
 assert.equal(run("decks.fishes.leadBus.gain.value"),.72);
 emit("keydown","z");
 assert.equal(run('heldKeys.get("key:z").instrument'),"keys");
 emit("keyup","z");
 emit("keydown","a");
 assert.equal(run('heldNotes.get("key-note:a").instrument'),"violin");
 assert.equal(run('heldNotes.get("key-note:a").midi'),60);
 emit("keyup","a");
 run('choose("fishes")');
 emit("keydown","a");
 assert.equal(run('heldNotes.get("key-note:a").instrument'),"nylon");
 emit("keyup","a");
 assert.equal(get("lead-pyramid").value,"violin");
 await run('auditionLead("pyramid")');
 assert.equal(run("scene"),"pyramid");
});
test("per-song lead register and volume do not transpose chord pads or change prior overdubs",async()=>{
 const {run,emit,get}=rig();await run("startStop()"); run('setInstrumentSource("pyramid","local")'); run('setInstrumentSource("fishes","local")');
 run('setLeadOctave("pyramid",12)');
 run('setLeadLevel("pyramid",40)');
 assert.equal(run("decks.pyramid.leadBus.gain.value"),.4);
 assert.equal(run("decks.fishes.leadBus.gain.value"),.72);
 emit("keydown","a");
 assert.equal(run('heldNotes.get("key-note:a").midi'),72);
 emit("keyup","a");
 emit("keydown","z");
 assert.equal(run('heldKeys.get("key:z").instrument'),"keys");
 emit("keyup","z");
 run('setLead("pyramid","nylon")');
 assert.equal(run("decks.pyramid.leadInstrument"),"nylon");
 assert.equal(run("decks.fishes.leadInstrument"),"nylon");
 assert.equal(get("leadLevelValue-pyramid").textContent,"40%");
});
test("rhythm styles and 3/4, 6/8, 5/4 retain distinct accent groupings",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('setDrumGroove("3/4","brush")');
 assert.equal(run("drumPattern(0).kick"),true);
 assert.equal(run("drumPattern(3).snare"),true);
 assert.equal(run("drumPattern(6).kick"),true);
 assert.match(get("drumStatus").textContent,/4\/4 grid/);
 run('setDrumGroove("6/8","trip")');
 assert.equal(run("drumPattern(0).len"),6);
 assert.equal(run("drumPattern(3).secondary"),true);
 assert.equal(run("drumPattern(4).kick"),true);
 run('setDrumGroove("5/4","broken")');
 assert.equal(run("drumPattern(7).kick"),true);
 assert.equal(run("drumPattern(10).kick"),true);
 run('setDrumGroove("4/4","pulse")');
 assert.equal(run("drumPattern(0).kick"),true);
 assert.equal(run("drumPattern(4).kick"),true);
 assert.equal(run("drumPattern(8).kick"),true);
 assert.equal(run("bpm"),105);
 assert.equal(run("loopSteps"),16);
 // Changing percussion meter does NOT lie about the 4/4 recorded clip grid.
 assert.equal(run("songCycleSteps('pyramid')"),16);
});
test("100 BPM house preset is four-on-the-floor with backbeat clap and offbeat hats",async()=>{
 const {run,get}=rig();
 // This is an opt-in style on the original instrument, not a change to
 // the existing Futureproof soft-pulse defaults or 105 BPM initial clock.
 assert.equal(get("drumStyle").value,"pulse");
 assert.equal(run("bpm"),105);
 run('setDrumGroove("4/4","house")');
 run('changeTempo(100)');
 get("tempo").value="100";
 assert.equal(run("bpm"),100);
 assert.equal(get("drumMeter").value,"4/4");
 assert.equal(get("drumStyle").value,"house");
 for(let step=0;step<16;step++){
  const event=run("drumPattern("+step+")");
  assert.equal(event.kick,step%2===0,"kick must strike every quarter-note");
  assert.equal(event.snare,step%8===2||step%8===6,"snare must hit beats two and four");
  assert.equal(event.hat,step%2===1,"hats must land on every offbeat");
 }
 assert.equal(run("rhythmBarSteps()"),8);
 assert.equal(run("drumLoopSteps()"),16);
 assert.equal(run("tickSeconds()"),.3,"100 BPM means 300 ms per eighth");
});

test("Film Club counter rhythm interlocks with house kick on same beat clock, with no extra Futureproof hits",async()=>{
 const {run,get}=rig();
 run("changeTempo(100)");
 await run("startStop()");
 run('setDrumGroove("4/4","house");drumEnergy=.24');
 const counts=run(`(()=>{
   let voices=0;const original=ctx.createOscillator.bind(ctx);
   ctx.createOscillator=()=>{
     const o=original(),start=o.start.bind(o);
     o.start=(t)=>{voices++;start(t)};return o;
   };
   const inspect=(at,mix)=>{
     window.suzyFilmCounterRhythm=mix;
     const before=voices;pulse(ctx.currentTime+.15,at);
     return voices-before;
   };
   const originalMain=inspect(0,0);
   const layeredDownbeat=inspect(0,.54);
   const layeredOffbeat=inspect(1,.54);
   const layeredSnare=inspect(2,.54);
   const layeredTom=inspect(3,.54);
   return [originalMain,layeredDownbeat,layeredOffbeat,layeredSnare,layeredTom];
 })()`);
 assert.deepEqual(Array.from(counts),[1,2,2,3,2],
    "second 3+3+2 percussion pattern is genuinely audible but not double-kick");
 assert.equal(run("bpm"),100);
 assert.equal(get("drumMeter").value,"4/4");
 assert.equal(run("rhythmBarSteps()"),8);
 assert.equal(run("filmCounterPattern(0).tom"),true);
 assert.equal(run("filmCounterPattern(3).tom"),true);
 assert.equal(run("filmCounterPattern(6).tom"),true);
 assert.equal(run("filmCounterPattern(2).rim"),true);
 assert.equal(run("filmCounterPattern(1).shimmer"),true);
 assert.equal(run("filmCounterPattern(16).step"),0,
   "counter loop is phase-aligned over two master bars");
});

test("Film Club vocal FX gate cleans wet sends but leaves dry Scarlett input and recordings untouched",async()=>{
 const {run,get}=rig();
 run("window.suzyFilmClubVocalClean=true");
 await run("startStop()");
 assert.equal(run("vocalEchoPreFilter.frequency.value"),170);
 await run("toggleVoiceMonitor()");
 assert.equal(run("monitoringVoice"),true);
 assert.equal(run("monitorDry.gain.value"),.8);
 assert.equal(run("monitorFxGate.gain.value"),.008,"silence starts with wet FX gated");
 assert.equal(run("monitorChorusWet.gain.value"),.10,"quiet chorus only on gated wet path");
 assert.equal(run("monitorFilter.frequency.value"),120);
 run("monitorGateAnalyser.getFloatTimeDomainData=samples=>samples.fill(.05);updateLiveVocalGate()");
 assert.equal(run("monitorFxGate.gain.value"),1,"singing opens wet effects smoothly");
 run("monitorGateHoldUntil=Date.now()-300;monitorGateAnalyser.getFloatTimeDomainData=samples=>samples.fill(0);updateLiveVocalGate()");
 assert.equal(run("monitorFxGate.gain.value"),.008,"room noise cannot constantly feed echo/reverb");
 assert.equal(run("monitorDry.gain.value"),.8,"the expressive dry voice is never gated");
 await run("toggleVoiceMonitor()");
 assert.equal(run("monitorFxGate"),null,"wet FX nodes are disconnected on monitor stop");
 assert.equal(run("monitorChorusLFO"),null,"modulated delay stops, no lingering CPU");
});

test("driving electronic and hand-drum inspired styles add real offbeat hits without shifting the rhythm grid",async()=>{
 const {run,get}=rig();await run("startStop()");
 const bpm=run("bpm"),meter=get("drumMeter").value,clock=run("stepNumber");
 run('setDrumGroove("4/4","drive")');
 assert.equal(run("drumPattern(0).kick"),true);
 assert.equal(run("drumPattern(2).snare"),true);
 assert.equal(run("drumPattern(6).snare"),true);
 assert.equal(run("drumPattern(7).kick"),true);
 assert.equal(run("drumPattern(7).hat"),true);
 const times=run(`(()=>{
   const ticks=[];
   const original=ctx.createOscillator.bind(ctx);
   ctx.createOscillator=()=>{
      const node=original(),play=node.start.bind(node);
      node.start=(at)=>{ticks.push(at);play(at);};return node;
   };
   drumEnergy=.84;
   pulse(ctx.currentTime+.2,3);
   return ticks;
 })()`);
 assert.ok(times.length>=3,"multiple real synth hits per eighth-note");
 assert.ok(times.some(t=>t>.2 && t<.2+run("tickSeconds()")),
   "ghost subdivisions are scheduled INSIDE an eighth-note");
 run('setDrumGroove("4/4","frame")');
 assert.equal(run("drumPattern(0).kick"),true);
 assert.equal(run("drumPattern(2).snare"),true);
 assert.equal(run("drumPattern(7).kick"),true);
 assert.equal(get("drumMeter").value,meter);
 assert.equal(run("bpm"),bpm);
 assert.equal(run("stepNumber"),clock);
 assert.equal(run("loopSteps"),16);
 assert.equal(run("decks.pyramid.lengthSteps"),16);
 assert.ok(get("drumStatus").textContent.includes("4/4 grid"));
});

test("house intensity adds true subdivisions without speeding the unchanged 4/4 clock",async()=>{
 const {run,get}=rig();
 run("changeTempo(100)"); // Film Club sets tempo before the first take
 await run("startStop()");
 run('setDrumGroove("4/4","house")');
 const bpm=run("bpm"),meter=get("drumMeter").value,step=run("stepNumber");
 const counts=run(`(()=>{
   let fired=0;
   const original=ctx.createOscillator.bind(ctx);
   ctx.createOscillator=()=>{
     const oscillator=original(),start=oscillator.start.bind(oscillator);
     oscillator.start=(at)=>{fired++;start(at);};
     return oscillator;
   };
   const one=(value)=>{
     drumEnergy=value;const before=fired;
     pulse(ctx.currentTime+.22,1); // offbeat hat plus optional ghost notes
     return fired-before;
   };
   return [one(.24),one(.49),one(.88)];
 })()`);
 assert.deepEqual(Array.from(counts),[1,2,3],
   "sparse, medium and dense 100 BPM ghost subdivisions are musically distinct");
 assert.equal(run("bpm"),bpm);
 assert.equal(get("drumMeter").value,meter);
 assert.equal(run("stepNumber"),step);
 assert.equal(run("tickSeconds()"),30/100);
});

test("overdubs preserve instruments and live/loop levels are independent",async()=>{
 const {get,run}=rig();await run("startStop()"); run('setInstrumentSource("pyramid","local")');
 run('setInstrument("pyramid","pad")');
 run('beginChord("pyramid",0,"live")');
 assert.equal(run('heldKeys.get("live").voices[0].osc.type'),"sine");
 run('endChord("live")');
 run('decks.pyramid.layers.push({kind:"chords",muted:false,instrument:"keys",events:[{index:1,step:0,holdSteps:2,instrument:"keys"}]})');
 get("liveLevel").value="60";get("loopLevel").value="110";
 run("updateOverdubBalance()");
 assert.equal(run("decks.pyramid.liveBus.gain.value"),.6);
 assert.equal(run("decks.pyramid.loopBus.gain.value"),1.1);
 run('setInstrument("pyramid","bass")');
 assert.equal(run('decks.pyramid.layers[0].events[0].instrument'),"keys");
});
test("key changes can return to previous and original pitch",async()=>{
 const {get,run}=rig();await run("startStop()");
 run('setKey("pyramid",2)');run('setKey("pyramid",4)');
 assert.equal(run("decks.pyramid.transpose"),4);
 run("decks.pyramid.keyHistoryIndex--;setKey('pyramid',decks.pyramid.keyHistory[decks.pyramid.keyHistoryIndex],false)");
 assert.equal(run("decks.pyramid.transpose"),2);
 run('setKey("pyramid",0)');
 assert.equal(run("decks.pyramid.transpose"),0);
 assert.equal(run("decks.fishes.transpose"),0);
 assert.equal(get("keyValue-pyramid").textContent,"ORIGINAL");
});
test("both song decks may play together while choosing a different instrument",async()=>{
 const {get,run}=rig();await run("startStop()"); run('setInstrumentSource("pyramid","local")'); run('setInstrumentSource("fishes","local")');
 get("mixBoth").onclick();
 assert.equal(run("blendBoth"),true);
 assert.equal(get("mix").value,"50");
 run('choose("fishes")');
 assert.equal(get("mix").value,"50");
 assert.equal(run("decks.pyramid.bus.gain.value"),.5);
 assert.equal(run("decks.fishes.bus.gain.value"),.5);
});
test("native status differentiates bookmark, assets and loaded model from host-running",()=>{
 const {run,get}=rig();
 run('aiDisplay({phase:"host-running",audio_engine_running:true,scene:"pyramid",native_au:true,model_file_exists:true,model_file_bytes:470000000,model_load_requested:true,host_model_load_state:"requested_asynchronously_by_google_AU_not_confirmed",bookmark_scope_verified:false,output_signal_detected:false})');
 assert.match(get("aiHostStatus").textContent,/AUDIO NOT VERIFIED/);
 assert.match(get("aiDiagnostics").textContent,/bookmark: not confirmed/);
 assert.match(get("aiDiagnostics").textContent,/not_confirmed/);
 run('aiDisplay({phase:"failed",error:"scope denied"})');
 assert.match(get("aiHostStatus").textContent,/scope denied/);
});

test("full timeline uses real MIDI/audio clips and gates source play by full-performance bars",async()=>{
 const {run}=rig();await run("startStop()");
 const beginning=run('clipActiveAt({muted:false,arrStartBar:4,arrEndBar:9},3)');
 assert.equal(beginning,false);
 assert.equal(run('clipActiveAt({muted:false,arrStartBar:4,arrEndBar:9},4)'),true);
 assert.equal(run('clipActiveAt({muted:false,arrStartBar:4,arrEndBar:9},9)'),false);
 run('decks.pyramid.layers.push({id:"demo",kind:"chords",muted:false,arrStartBar:4,arrEndBar:10,instrument:"keys",events:[{index:0,step:0,holdSteps:1}]})');
 run('fullTimeline.render()');
 const active=run('fullTimeline.totalBars()');
 assert.ok(active>=32);
 run('fullTimeline.onEdit("pyramid","demo",8,18)');
 assert.equal(run("decks.pyramid.layers[0].arrStartBar"),8);
 assert.equal(run("decks.pyramid.layers[0].arrEndBar"),18);
 assert.equal(run('clipActiveAt(decks.pyramid.layers[0],12)'),true);
});
test("voice-follow module steers existing native model but does not claim synthetic singing",()=>{
 assert.match(voiceFollowJS,/registerProcessor\("suzy-voice-follow"/);
 assert.match(voiceFollowJS,/type:"pitch"/);
 assert.match(file,/id="voiceFollow"/);
 assert.match(file,/does not create a synthetic singer/);
 assert.match(javascript,/aiMelody\(next,true\)/);
 assert.match(javascript,/aiMelody\(followedMidi,false\)/);
 assert.match(javascript,/fullTimeline=new window.SuzyPerformanceTimeline/);
 assert.match(javascript,/fullTimeline\?\.render\(\)/);
 assert.match(javascript,/songLayerAudible\(which,layer,count\/8\)/);
});

test("first sung take closes on the performer's exact audio-frame DONE time",async()=>{
 const {run,calls}=rig();await run("startStop()");
 await run('voiceLoop("pyramid")');
 assert.equal(run("recording.first"),true);
 const original=run("recording.firstStep");
 // DONE is sample accurate, not tied to a bar, even with a running metronome.
 run("ctx.currentTime=recording.startAt+32*tickSeconds();stepNumber="+(original+32));
 await run('voiceLoop("pyramid")');
 assert.equal(calls.workletMessage.type,"finish");
 const takenSteps=run("recording.actualSteps");
 assert.equal(takenSteps,32);
 const totalFrames=calls.worklet.opts.processorOptions.frames;
 const capturedFrames=calls.workletMessage.frames;
 assert.ok(capturedFrames<totalFrames);
 calls.worklet.port.onmessage({data:{type:"complete",
  data:new Float32Array(totalFrames).fill(.25),frames:capturedFrames,
  peak:.25,hot:0,missing:0}});
 assert.equal(run("recording"),null);
 assert.equal(run("decks.pyramid.lengthSteps"),32);
 assert.equal(run("decks.pyramid.layers[0].buffer.length"),capturedFrames);
 assert.equal(run("decks.pyramid.layers[0].bars"),4);
});
test("voice pitch follow recognizes A4 without an octave error",()=>{
 const events=[];
 class Base{constructor(){this.port={postMessage:message=>events.push(message),onmessage:null}}}
 let kind=null;
 const worker={AudioWorkletProcessor:Base,sampleRate:48000,Float32Array,Math,
   registerProcessor:(name,type)=>{assert.equal(name,"suzy-voice-follow");kind=type}};
 vm.runInNewContext(voiceFollowJS,worker,{filename:"toaster_voice_follow.js"});
 assert.ok(kind);
 const processor=new kind();
 let t=0;
 for(let block=0;block<145;block++){
  const buffer=new Float32Array(128);
  for(let n=0;n<128;n++)buffer[n]=.18*Math.sin(2*Math.PI*440*(t++/48000));
  processor.process([[buffer]]);
 }
 assert.ok(events.some(x=>x.type==="pitch"&&x.note===69));
});


test("lead voice monitoring is opt-in, shares Scarlett output, and does not bake reverb into vocal capture",async()=>{
 const {run,get}=rig();
 await run("startStop()");
 assert.equal(run("monitoringVoice"),false);
 get("monitorLevel").value="55";get("monitorReverb").value="28";
 await run("toggleVoiceMonitor()");
 assert.equal(run("monitoringVoice"),true);
 assert.equal(run("monitorDry.gain.value"),.55,"explicit 55% user gain wins");
 assert.equal(run("monitorSend.gain.value"),.28);
 assert.equal(get("monitorVoice").textContent.includes("ON"),true);
 assert.match(file,/source.connect\(processor\);processor.connect\(silent\);silent.connect\(ctx.destination\)/);
 await run('voiceLoop("pyramid")');
 assert.equal(run("recording.kind"),"vocal");
 assert.equal(run("monitoringVoice"),true);
 await run("toggleVoiceMonitor()");
 assert.equal(run("monitoringVoice"),false);
 assert.equal(run("recording.kind"),"vocal");
});
test("a vocal overdub starts on the next audio quantum, not a subdivision or bar",async()=>{
 const {run}=rig();await run("startStop()");
 run("decks.pyramid.locked=true;decks.pyramid.lengthSteps=256;decks.pyramid.anchorStep=0;stepNumber=23");
 await run('voiceLoop("pyramid")');
 assert.ok(Math.abs(run("recording.startAt-gridTimeAt(ctx.currentTime,.08)"))<.001,
  "overdub begins on the shared audible beat one");
 assert.equal(run("recording.steps"),256);
 assert.equal(run("recording.first"),false);
});

test("solo LOCAL keys isolates browser pads without mutating the underlying AI prompt",async()=>{
 const {run,get}=rig();await run("startStop()");
 const prompts=run("getPromptStrings().join('|')");
 await run("toggleLocalKeysOnly()");
 assert.equal(run("localKeysOnly"),true);
 assert.equal(run("beatBus.gain.value"),0);
 assert.equal(run("decks.pyramid.loopBus.gain.value"),0);
 assert.equal(run("decks.pyramid.voiceBus.gain.value"),0);
 assert.ok(run("decks.pyramid.liveBus.gain.value")>0);
 await run("toggleLocalKeysOnly()");
 assert.equal(run("localKeysOnly"),false);
 assert.equal(run("beatBus.gain.value"),.35);
 assert.equal(run("getPromptStrings().join('|')"),prompts);
});
test("the full timeline edits real clips with copy, cut, cross-song paste, split, and delete",async()=>{
 const {run}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=32;decks.pyramid.layers.push({id:"first",kind:"chords",instrument:"keys",muted:false,arrStartBar:2,arrEndBar:50,events:[{step:0,index:1,holdSteps:2}]})');
 run('fullTimeline.selected={which:"pyramid",kind:"chords",id:"first"}');
 run('fullTimeline.perform("copy")');
 assert.equal(run("fullTimeline.clipboard.layer.id"),"first");
 run('fullTimeline.target={which:"fishes",kind:"chords",bar:12}');
 run('fullTimeline.perform("paste")');
 assert.equal(run("decks.fishes.layers.length"),1);
 assert.equal(run("decks.fishes.layers[0].arrStartBar"),12);
 assert.equal(run("decks.fishes.layers[0].events[0].index"),1);
 const pasted=run("decks.fishes.layers[0].id");
 run('fullTimeline.selected={which:"fishes",kind:"chords",id:decks.fishes.layers[0].id};stepNumber=144');
 run('fullTimeline.perform("split")');
 assert.equal(run("decks.fishes.layers.length"),2);
 assert.equal(run("decks.fishes.layers[0].arrEndBar"),18);
 assert.equal(run("decks.fishes.layers[1].arrStartBar"),18);
 run('fullTimeline.selected={which:"fishes",kind:"chords",id:decks.fishes.layers[1].id}');
 run('fullTimeline.perform("delete")');
 assert.equal(run("decks.fishes.layers.length"),1);
 run('fullTimeline.selected={which:"fishes",kind:"chords",id:decks.fishes.layers[0].id}');
 run('fullTimeline.perform("cut")');
 assert.equal(run("decks.fishes.layers.length"),0);
 assert.equal(run("fullTimeline.clipboard.kind"),"chords");
});

test("filtered vocal tape echo is zero by default and follows the live BPM",async()=>{
 const {run,get}=rig();
 await run("startStop()");
 assert.equal(run("vocalEchoWet.gain.value"),0,"FX dry by default");
 assert.equal(run("vocalEchoFeedbackNode.gain.value"),.22);
 get("vocalEchoMode").value="dotted";
 get("vocalEchoLevel").value="22";
 get("vocalEchoFeedback").value="33";
 get("vocalAir").value="25";
 run("updateVoiceEcho()");
 assert.equal(run("vocalEchoWet.gain.value"),.22);
 assert.equal(run("vocalEchoFeedbackNode.gain.value"),.33);
 assert.ok(Math.abs(run("vocalEchoDelay.delayTime.value")-(45/105))<.001);
 assert.ok(run("vocalEchoTone.frequency.value")>3000);
 get("vocalEchoMode").value="off";
 run("updateVoiceEcho()");
 assert.equal(run("vocalEchoWet.gain.value"),0);
 assert.equal(run("vocalEchoFeedbackNode.gain.value"),0);
});
test("browser timeline stop and rewind preserve vocal clips while resetting bar position",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('decks.pyramid.layers.push({id:"voice",kind:"vocal",muted:false,arrStartBar:0,buffer:null})');
 run("stepNumber=48");
 await run("timelineStop()");
 assert.equal(run("stageStarted"),false);
 assert.equal(run("stepNumber"),0);
 assert.equal(run("decks.pyramid.layers.length"),1);
 assert.match(get("timelineTransportStatus").textContent,/STOPPED/);
 assert.doesNotMatch(get("timelineTransportStatus").textContent,/BAR|BEAT/);
 assert.match(get("vocalLoopState").textContent,/1 VOCAL LOOP SAVED/);
 await run("startStop()");
 run("stepNumber=96");
 await run("timelineRewind()");
 assert.equal(run("stageStarted"),true);
 assert.ok(run("stepNumber")<=3);
 assert.equal(run("decks.pyramid.layers.length"),1);
});
test("return to start while playing keeps live lead monitoring engaged",async()=>{
 const {run}=rig();await run("startStop()");
 await run("toggleVoiceMonitor()");
 assert.equal(run("monitoringVoice"),true);
 run("stepNumber=96");
 await run("timelineRewind()");
 assert.equal(run("stageStarted"),true);
 assert.equal(run("monitoringVoice"),true);
 assert.ok(run("stepNumber")<=3);
});
test("live monitor and recording are separate states, vocal loop tally is explicit",async()=>{
 const {run,get}=rig();await run("startStop()");
 assert.match(get("vocalRecordState").textContent,/NOT RECORDING/);
 assert.match(get("vocalLoopState").textContent,/NO VOCAL LOOPS/);
 await run("toggleVoiceMonitor()");
 assert.equal(run("monitoringVoice"),true);
 assert.match(get("monitorStatus").textContent,/MONITOR ON/);
 assert.match(get("vocalRecordState").textContent,/NOT RECORDING/);
 await run('voiceLoop("pyramid")');
 assert.match(get("vocalRecordState").textContent,/VOCAL ARMED|RECORDING/);
 assert.equal(run("recording.kind"),"vocal");
});

test("clicking bar ruler locates real cursor while stopped, and Play begins from clicked Fishes section",async()=>{
 const {get,run}=rig();
 const ruler=get("fullRuler");
 ruler.getBoundingClientRect=()=>({left:0});
 assert.equal(typeof ruler.onpointerdown,"function");
 // The visible sections occupy one clock: Fishes begins after Pyramid.
 const fishesStart=run('arranger.cues.filter(c=>c.scene==="pyramid").reduce((a,c)=>a+c.bars,0)');
 const bar=fishesStart+8;
 ruler.onpointerdown({button:0,clientX:bar*6+.5});
 assert.equal(run("parkedBar"),bar);
 assert.equal(run("stepNumber"),bar*8);
 assert.equal(run("scene"),"fishes");
 assert.match(get("fullPosition").textContent,new RegExp("BAR "+(bar+1)));
 assert.equal(get("timelinePlay").textContent,"▶ PLAY");
 assert.equal(run("stageStarted"),false);
 await run("startStop()");
 assert.equal(run("stageStarted"),true);
 assert.ok(run("stepNumber")>=bar*8);
 assert.equal(run("currentTransportBar()"),bar);
});
test("click ruler during playback rephases actual vocal loops and starts matching cue without restarting native model",async()=>{
 const {get,run}=rig();
 await run("startStop()");
 run('decks.fishes.layers.push({id:"voice",kind:"vocal",muted:false,arrStartBar:0,buffer:ctx.createBuffer(1,48000,48000)})');
 run('startLoopAudio("fishes",decks.fishes.layers[0])');
 const oldSource=run('decks.fishes.layers[0].source');
 run("ctx.currentTime=1");
 const ruler=get("fullRuler");
 ruler.getBoundingClientRect=()=>({left:0});
 ruler.onpointerdown({button:0,clientX:205*6+.5});
 const newSource=run('decks.fishes.layers[0].source');
 assert.notEqual(newSource,oldSource,"audio buffer must be rescheduled at new cursor");
 assert.ok(oldSource.stopAt>=1.09,"old source stops at the new bar");
 assert.ok(newSource.startAt>=1.09,"new source starts with new bar");
 assert.equal(run("parkedBar"),205);
 assert.equal(run("currentTransportBar()"),205);
 assert.equal(run("scene"),"fishes");
 assert.equal(run("stageStarted"),true);
 assert.match(get("fullPosition").textContent,/BAR 206/);
});
test("Stop parks the playhead at its current bar; rewind returns to 1, with real clips preserved",async()=>{
 const {get,run}=rig();
 await run("startStop()");
 run("ctx.currentTime=transportEpoch+75*8*tickSeconds()+.05");
 run('decks.pyramid.layers.push({id:"take",kind:"chords",muted:false,events:[],arrStartBar:2})');
 await run("timelineStop()");
 assert.equal(run("stageStarted"),false);
 assert.equal(run("parkedBar"),75);
 assert.equal(run("stepNumber"),75*8);
 assert.equal(get("timelinePlay").textContent,"▶ PLAY");
 assert.equal(run("decks.pyramid.layers.length"),1);
 await run("timelineRewind()");
 assert.equal(run("parkedBar"),0);
 assert.equal(run("stepNumber"),0);
 assert.equal(get("timelinePlay").textContent,"▶ PLAY");
});
test("click seeking during an active recording is refused without moving clock",async()=>{
 const {run}=rig();await run("startStop()");
 await run('voiceLoop("pyramid")');
 const before=run("stepNumber");
 run("locateTimelineBar(150)");
 assert.equal(run("parkedBar"),0);
 assert.equal(run("stepNumber"),before);
});
test("ruler navigation supports arrows, Home and End without modifying recorded clips",()=>{
 const {get,run}=rig();
 const ruler=get("fullRuler");
 const key=key=>ruler.onkeydown({key,preventDefault(){},stopPropagation(){}});
 key("ArrowRight");assert.equal(run("parkedBar"),1);
 key("Home");assert.equal(run("parkedBar"),0);
 key("End");assert.equal(run("parkedBar"),run("fullTimeline.total")-1);
 key("ArrowLeft");assert.equal(run("parkedBar"),run("fullTimeline.total")-2);
});

test("all vocal paths bind to the verified Scarlett Solo, never the default Mac mic",async()=>{
 const {get,calls,run}=rig();
 await run("startStop()");
 await run("enableMic()");
 assert.equal(get("micInput").value,"mic1");
 assert.equal(run("activeMicDeviceId"),"mic1");
 assert.equal(calls.inputs.at(-1).audio.deviceId.exact,"mic1");
 assert.match(get("micStatus").textContent,/VERIFIED INPUT.*Scarlett Solo USB/);
 assert.match(get("micPeakLive").textContent,/LISTENING/);
 assert.equal(run("micStream.getAudioTracks()[0].getSettings().deviceId"),"mic1");
 await run("toggleVoiceMonitor()");
 assert.equal(run("monitoringVoice"),true);
 assert.equal(calls.inputs.length,1,"live monitoring reuses the verified mic");
});
test("without Scarlett block the browser default mic even if the MacBook mic exists",async()=>{
 const {io,get,calls,run}=rig();
 io.splice(io.findIndex(d=>d.deviceId==="mic1"),1);
 await run("startStop()");
 await assert.rejects(()=>run("enableMic()"),/Scarlett Solo USB input not found/);
 assert.equal(run("micStream"),null);
 assert.equal(calls.inputs.length,0,"do not open built-in microphone");
 assert.match(get("micStatus").textContent,/NO SCARLETT INPUT/);
});
test("a mismatched exact device must be rejected before recording or monitoring",async()=>{
 const {get,calls,run}=rig();
 calls.forceDeviceId="mac0";
 await run("startStop()");
 await assert.rejects(()=>run("enableMic()"),/different microphone/);
 assert.equal(run("micStream"),null);
 assert.equal(run("activeMicDeviceId"),null);
 assert.match(get("micStatus").textContent,/WRONG MIC/);
 assert.equal(calls.inputs.at(-1).audio.deviceId.exact,"mic1");
});
test("manual alternate mic selection can reconnect live monitoring immediately",async()=>{
 const {get,calls,run}=rig();
 await run("startStop()");
 await run("startVoiceMonitor()");
 assert.equal(run("monitoringVoice"),true);
 get("micInput").value="mac0";get("micInput").dataset.manual="true";
 await run("changeMicInput()");
 assert.equal(run("activeMicDeviceId"),"mac0");
 assert.equal(calls.inputs.at(-1).audio.deviceId.exact,"mac0");
 assert.equal(run("monitoringVoice"),true);
 assert.match(get("micStatus").textContent,/VERIFIED INPUT.*MacBook Pro Microphone/);
});
test("changing the microphone during an armed vocal take is refused",async()=>{
 const {get,calls,run}=rig();
 await run("startStop()");
 await run('voiceLoop("pyramid")');
 assert.equal(run("recording.kind"),"vocal");
 const count=calls.inputs.length;
 get("micInput").value="mac0";
 await run("changeMicInput()");
 assert.equal(calls.inputs.length,count);
 assert.equal(run("activeMicDeviceId"),"mic1");
 assert.equal(get("micInput").value,"mic1");
 assert.equal(run("recording.kind"),"vocal");
});

test("first chord take arms at next 8th-note tick and double tap cannot cancel count-in",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('record("pyramid")');
 const begin=run("recording.beginAt");
 assert.equal(begin,8,"first take must arm at next shared bar one");
 assert.equal(begin%run("rhythmBarSteps()"),0);
 assert.equal(run("recording.active"),false);
 assert.match(get("recordHint-pyramid").textContent,/GREEN BEAT 1/);
 run('record("pyramid")');
 assert.equal(run("recording.beginAt"),begin,"double press does not shift count-in");
 assert.equal(run("recording.active"),false);
});

test("recorded chord clip anchors to actual first captured bar, not the finish cursor",async()=>{
 const {run,get}=rig();
 await run("startStop()");
 run('record("pyramid")');
 const start=run("recording.beginAt");
 run('recording.active=true; recording.start=1; recording.endAt=recording.beginAt+16; recording.events.push({step:0,index:0,instrument:"keys",holdSteps:2}); stepNumber=96');
 run("endRecord()");
 assert.equal(run("decks.pyramid.locked"),true);
 assert.equal(run("decks.pyramid.anchorStep"),start);
 assert.equal(run("decks.pyramid.layers[0].arrStartBar"),Math.floor(start/8));
 assert.equal(run("decks.pyramid.layers[0].events[0].step"),0);
 assert.match(get("recordHint-pyramid").textContent,/LOOP PLAYING/);
});
test("subsequent take records PCM audio rather than adding MIDI instruction events",async()=>{
 const {run,get,calls}=rig();await run("startStop()");
 run('setInstrumentSource("pyramid","local")');
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=16;decks.pyramid.anchorStep=8;stepNumber=14;decks.pyramid.layers.push({id:"original",kind:"chords",muted:false,events:[{step:0,index:0}]})');
 get("printSource-pyramid").value="keys";
 await run('record("pyramid")');
 assert.equal(run("recording"),null,"locked master must not arm MIDI overdub");
 assert.equal(run("audioPrint.mode"),"keys","additional take records the actual sound");
 assert.equal(run("audioPrint.startStep")>=14,true);
 const frames=run("audioPrint.frames");
 calls.worklet.port.onmessage({data:{type:"complete",data:new Float32Array(frames).fill(.2),frames,peak:.2,missing:0}});
 assert.equal(run("decks.pyramid.layers.length"),2);
 assert.equal(run('decks.pyramid.layers[1].kind'),"printed");
 assert.equal(run("decks.pyramid.layers[0].events.length"),1,"old MIDI remains unchanged");
 assert.equal(run("decks.pyramid.layers[1].buffer.length"),frames);
});

test("repair keeps native four-prompt design and VE-22 microphone controls unchanged",()=>{
 const {get,run}=rig();
 assert.equal(run("getPromptStrings().length"),5);
 assert.ok(file.includes('id="promptViolin"'));
 assert.ok(file.includes('id="promptGuitar"'));
 assert.ok(file.includes('id="testMic"'));
 assert.ok(file.includes('id="micMeter"'));
 assert.ok(!file.includes('id="includeLeadPrompt-pyramid"'));
});

test("Google model selector is clickable in native bookmark mode, with no server relaunch required",async()=>{
 const {get,run,calls}=rig();
 run('aiDisplay({phase:"host-running",scene:"pyramid",audio_engine_running:true,native_model_selection_required:false,native_au:true})');
 assert.equal(get("aiGoogleModel").disabled,false,"running AU can transition to picker from bookmark mode");
 assert.match(get("aiModelHelp").textContent,/Click OPEN GOOGLE MODEL SELECTOR/);
 await run("openGoogleModelSelector()");
 assert.ok(calls.midi.some(x=>x.url==="/api/ai/show-au-ui"),"the UI calls the existing same-host action");
});
test("model picker stays disabled until native AU ready and during an in-flight UI request",()=>{
 const {get,run}=rig();
 run('aiDisplay({phase:"starting",native_model_selection_required:false})');
 assert.equal(get("aiGoogleModel").disabled,true);
 run('aiDisplay({phase:"host-running",scene:"pyramid",audio_engine_running:true,native_model_selection_required:true,native_au_ui_requested:true})');
 assert.equal(get("aiGoogleModel").disabled,true);
 run('aiDisplay({phase:"host-running",scene:"pyramid",audio_engine_running:true,native_model_selection_required:true,native_au_ui_requested:false})');
 assert.equal(get("aiGoogleModel").disabled,false);
});

test("performer presses DONE and that exact phrase length becomes an immediately repeating pattern",async()=>{
 const {run,get}=rig();await run("startStop()");
 assert.equal(get("loopToggle-pyramid").disabled,true);
 run('record("pyramid")');
 const begin=run("recording.beginAt");
 assert.equal(begin,8,"first MIDI capture must start with the next shared bar");
 assert.equal(run("recording.endAt")-begin,256,"safe maximum, not a fixed musical phrase");
 run(`ctx.currentTime=transportEpoch+(${begin}+1)*tickSeconds();scheduler()`);
 run('beginChord("pyramid",0,"key:manual")');run('endChord("key:manual")');
 run(`ctx.currentTime=transportEpoch+(${begin}+4.25)*tickSeconds()`);
 run('record("pyramid")');
 const finish=run("recording.endAt");
 assert.equal(finish-begin,5,"DONE closes at the next eighth-note tick, not the end of the bar");
 assert.match(get("recordHint-pyramid").textContent,/DONE/);
 run(`ctx.currentTime=transportEpoch+(${finish}+3)*tickSeconds();scheduler()`);
 assert.equal(run("recording"),null);
 assert.equal(run("decks.pyramid.lengthSteps"),5);
 assert.equal(run("decks.pyramid.anchorStep"),begin);
 assert.equal(run("decks.pyramid.layers[0].events[0].step"),1,"opening rest is part of musical timing");
 assert.equal(get("loopToggle-pyramid").disabled,false);
});

test("first MIDI piano loop replays on the very next free tick, without waiting for green one",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('setInstrumentSource("pyramid","local")');
 run('record("pyramid")');
 const begin=run("recording.beginAt");
 run(`ctx.currentTime=transportEpoch+(${begin}+0.1)*tickSeconds();scheduler()`);
 run('beginChord("pyramid",0,"key:first");endChord("key:first")');
 // DONE right after a previous measure marker must not round up an entire bar.
 run(`ctx.currentTime=transportEpoch+(${begin}+8.1)*tickSeconds()`);
 run('record("pyramid")');
 const end=run("recording.endAt");
 assert.equal(end-begin,9,"one eighth tick from DONE, never an extra seven");
 const originalBpm=run("bpm");
 const originalMeter=get("drumMeter").value;
 run(`ctx.currentTime=transportEpoch+(${end}+.25)*tickSeconds();scheduler()`);
 assert.equal(run("recording"),null);
 assert.equal(run("decks.pyramid.lengthSteps"),9);
 assert.equal(run("decks.pyramid.anchorStep"),begin);
 assert.equal(run("bpm"),originalBpm);
 assert.equal(get("drumMeter").value,originalMeter);
 assert.match(get("recordHint-pyramid").textContent,/LOOP PLAYING/);
 assert.match(get("pedalClockCue").textContent,/LOOP|BAR|BEAT|READY/);
});

test("DONE after a different phrase duration locks that custom length and not any preset bar",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('record("fishes")');
 const begin=run("recording.beginAt");
 run(`ctx.currentTime=transportEpoch+(${begin}+1)*tickSeconds();scheduler()`);
 run('beginChord("fishes",1,"key:fishes")');run('endChord("key:fishes")');
 run(`ctx.currentTime=transportEpoch+(${begin}+11.25)*tickSeconds()`);
 run('record("fishes")');
 const finish=run("recording.endAt");
 assert.equal(finish-begin,12,"DONE resolves at the next unscheduled eighth tick");
 run(`ctx.currentTime=transportEpoch+(${finish}+2)*tickSeconds();scheduler()`);
 assert.equal(run("decks.fishes.lengthSteps"),12);
 assert.equal(run("decks.fishes.anchorStep"),begin,"leading beat rest must not be cropped");
 assert.equal(run("decks.fishes.layers[0].events[0].step"),1);
 assert.match(get("recordHint-fishes").textContent,/LOOP PLAYING/);
});

test("DONE is ignored during count-in and double DONE cannot shift loop end",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('record("pyramid")');
 const begin=run("recording.beginAt");
 run('record("pyramid")');
 assert.equal(run("recording.endAt"),begin+256);
 run(`ctx.currentTime=transportEpoch+(${begin}+1)*tickSeconds();scheduler()`);
 run('beginChord("pyramid",2,"key:foo")');
 run(`ctx.currentTime=transportEpoch+(${begin}+5.4)*tickSeconds()`);
 run('record("pyramid")');
 const requested=run("recording.endAt");
 run('record("pyramid")');
 assert.equal(run("recording.endAt"),requested);
 assert.match(get("recordHint-pyramid").textContent,/DONE/);
});
test("a chord held across next-pulse count-in becomes the first note, not a missing beat",async()=>{
 const {run}=rig();await run("startStop()");
 run('record("pyramid")');
 const begin=run("recording.beginAt");
 run('beginChord("pyramid",0,"key:downstroke")');
 assert.equal(run("recording.events.length"),0,"not recording before clock starts");
 run(`ctx.currentTime=transportEpoch+(${begin}+.4)*tickSeconds();scheduler()`);
 assert.equal(run("recording.events.length"),1);
 assert.equal(run("recording.events[0].step"),0);
 run(`ctx.currentTime=transportEpoch+(${begin}+4.5)*tickSeconds()`);
 run('record("pyramid")');
 const finish=run("recording.endAt");
 run(`ctx.currentTime=transportEpoch+(${finish}+2)*tickSeconds();scheduler()`);
 assert.equal(run("decks.pyramid.layers[0].events[0].step"),0);
 assert.equal(run("decks.pyramid.lengthSteps"),finish-begin);
});

test("STOP LOOP and RESTART NOW immediately gate phase-locked piano PCM without waiting for a bar",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=16;decks.pyramid.anchorStep=8;decks.pyramid.pedalPeriodSeconds=16*tickSeconds();decks.pyramid.pedalOriginOffsetSeconds=8*tickSeconds();decks.pyramid.layers.push({id:"piano",kind:"printed",instrumentRole:"chords",pedalAligned:true,buffer:ctx.createBuffer(1,Math.round(16*tickSeconds()*48000),48000),level:.74,muted:false,arrStartBar:0})');
 run('startLoopAudio("pyramid",decks.pyramid.layers[0]);renderClips("pyramid")');
 await run('toggleLoop("pyramid")');
 assert.equal(run("decks.pyramid.loopEnabled"),false);
 assert.equal(run("decks.pyramid.layers[0].gain.gain.value"),0);
 assert.match(get("loopToggle-pyramid").textContent,/RESTART ON 1/);
 await run('toggleLoop("pyramid")');
 const target=run("decks.pyramid.loopToggleAt");
 assert.equal(run("decks.pyramid.loopEnabled"),false,"queue does not unmute in the middle of a phrase");
 assert.equal((target-run("decks.pyramid.anchorStep"))%16,0,"restart is on phrase beat one");
 assert.match(get("loopToggle-pyramid").textContent,/RESTART QUEUED/);
 run("schedule(transportEpoch+decks.pyramid.loopToggleAt*tickSeconds(),decks.pyramid.loopToggleAt)");
 assert.equal(run("decks.pyramid.loopEnabled"),true);
 assert.equal(run("decks.pyramid.layers[0].gain.gain.value"),.74);
 assert.match(get("loopToggle-pyramid").textContent,/STOP LOOP/);
 await run('toggleLoop("pyramid")');
 await run('resumeLoopImmediately("pyramid")');
 assert.equal(run("decks.pyramid.loopEnabled"),true,"explicit HEAR NOW opens current phase immediately");
 assert.equal(run("decks.pyramid.layers[0].gain.gain.value"),.74);
});

test("song STOP instantly gates saved voice and PCM but not metronome or other song",async()=>{
 const {run}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.anchorStep=8;decks.pyramid.lengthSteps=16');
 run('decks.pyramid.layers.push({id:"piano",kind:"printed",level:.7,buffer:ctx.createBuffer(1,48000,48000),muted:false,arrStartBar:0})');
 run('decks.pyramid.layers.push({id:"vocal",kind:"vocal",level:.65,buffer:ctx.createBuffer(1,48000,48000),muted:false,arrStartBar:0})');
 run('startLoopAudio("pyramid",decks.pyramid.layers[0]);startLoopAudio("pyramid",decks.pyramid.layers[1]);renderClips("pyramid")');
 await run('toggleLoop("pyramid")');
 assert.equal(run("decks.pyramid.layers[0].gain.gain.value"),0);
 assert.equal(run("decks.pyramid.layers[1].gain.gain.value"),0);
 assert.equal(run("decks.pyramid.loopEnabled"),false);
 assert.equal(run("decks.fishes.loopEnabled"),true);
 assert.equal(run("stageStarted"),true,"rhythm keeps playing");
 await run('resumeLoopImmediately("pyramid")');
 assert.equal(run("decks.pyramid.layers[0].gain.gain.value"),.7);
 assert.equal(run("decks.pyramid.layers[1].gain.gain.value"),.65);
});

test("pausing and restarting rhythm never resets original recorded loop downbeat",async()=>{
 const {run}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=16;decks.pyramid.anchorStep=8');
 run('ctx.currentTime=transportEpoch+23*tickSeconds();scheduler()');
 await run("startStop()");
 const saved=run("decks.pyramid.anchorStep");
 assert.equal(saved,8);
 await run("startStop()");
 assert.equal(run("decks.pyramid.anchorStep"),saved);
 assert.equal(run("decks.pyramid.lengthSteps"),16);
});

test("local replay sustains a chord held through DONE across next loop attack",async()=>{
 const {run}=rig();await run("startStop()");
 run('record("pyramid")');
 run('recording.active=true;recording.start=0;recording.endAt=recording.beginAt+8;ctx.currentTime=.38');
 run('beginChord("pyramid",0,"key:sustain")');run("endRecord()");
 assert.equal(run("decks.pyramid.lengthSteps"),8,"first chord keeps whole rhythm bar");
 assert.equal(run("decks.pyramid.layers[0].events[0].sustainAcrossBoundary"),true);
 const original=run("decks.pyramid.layers[0].events[0].holdSteps*tickSeconds()");
 const loopSeconds=run("songCycleSeconds('pyramid')");
 const sustained=run("recordedNoteHoldSeconds('pyramid',decks.pyramid.layers[0].events[0])");
 assert.ok(sustained>loopSeconds,"held chord overlaps next iteration");
 assert.ok(sustained>original);
});

test("releasing before DONE does not falsely tie a naturally short chord",async()=>{
 const {run}=rig();await run("startStop()");
 run('record("pyramid")');
 run('recording.active=true;recording.start=0;recording.endAt=recording.beginAt+6;ctx.currentTime=.4');
 run('beginChord("pyramid",0,"key:released")');
 run('ctx.currentTime+=.2;endChord("key:released")');
 run('endRecord()');
 assert.equal(run("decks.pyramid.layers[0].events[0].sustainAcrossBoundary"),undefined);
 assert.ok(run("recordedNoteHoldSeconds('pyramid',decks.pyramid.layers[0].events[0])")<
  run("songCycleSeconds('pyramid')"));
});
test("browser synth no longer forcibly truncates a held note to one loop duration",async()=>{
 const {run}=rig();await run("startStop()"); run('setInstrumentSource("pyramid","local")');
 run('decks.pyramid.lengthSteps=4;var releaseTimes=[];const releaseOriginal=releaseVoice;releaseVoice=(v,t)=>{releaseTimes.push(t);return releaseOriginal(v,t)}');
 run('synth("pyramid",0,1,true,3,"pad")');
 assert.equal(run("releaseTimes.length"),4);
 assert.ok(run("releaseTimes.every(t=>Math.abs(t-4)<.00001)"),
  "all chord notes release after the specified three-second hold, not after the 4-tick cycle");
});
test("live looper shows simple states, no beat/bar/pass counters, while tempo remains",async()=>{
 const {run,get}=rig();await run("startStop()");
 const trackJS=tracksJS;
 assert.doesNotMatch(trackJS,/track-ruler|track-bar|\\u0022BEAT |\\u0022BAR |LOOP \\u0022\\+pass/);
 assert.match(trackJS,/LOOPING/);
 assert.match(file,/id="tempo"/);
 run("trackView.draw()");
 assert.doesNotMatch(get("track-loop-label-pyramid").textContent,/BAR|BEAT|LOOP [0-9]/);
 assert.doesNotMatch(get("timelineTransportStatus").textContent,/BAR|BEAT/);
 assert.doesNotMatch(get("vocalLoopState").textContent,/BAR [0-9]/);
 assert.equal(get("tempo").value,"105","tempo input remains available");
 assert.match(file,/id="tempoValue"/,"tempo display remains present");
});

test("stopping a sustained MIDI loop fades immediately while rhythm stays active",async()=>{
 const {run}=rig();await run("startStop()");run('setInstrumentSource("pyramid","local")');
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=8;decks.pyramid.anchorStep=0;decks.pyramid.layers.push({id:"long",kind:"chords",events:[{step:0,index:0,holdSteps:8,sustainAcrossBoundary:true}],muted:false,arrStartBar:0})');
 run('renderClips("pyramid")');
 await run('toggleLoop("pyramid")');
 assert.equal(run("decks.pyramid.loopEnabled"),false);
 assert.equal(run("decks.pyramid.loopBus.gain.value"),0);
 assert.equal(run("stageStarted"),true);
 await run('resumeLoopImmediately("pyramid")');
 assert.equal(run("decks.pyramid.loopEnabled"),true);
 assert.ok(run("decks.pyramid.loopBus.gain.value")>0);
});

test("AI ONLY hard-mutes ALL browser audio including rhythm vocals live pads and loops",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('decks.pyramid.layers.push({kind:"chords",muted:false,events:[{step:0,index:0,holdSteps:4}]})');
 run('updateOverdubBalance()');
 assert.equal(run("aiSolo"),false);
 run("toggleAISolo()");
 assert.equal(run("aiSolo"),true);
 assert.equal(run("stageStarted"),true,"music clock stays running");
 assert.equal(run("master.gain.value"),0,"all browser sources including beat/voice/monitor go through browser master");
 assert.equal(run("decks.pyramid.bus.gain.value"),0);
 assert.equal(run("decks.pyramid.voiceBus.gain.value"),0);
 run('beginChord("pyramid",0,"key:AI-ONLY")');
 assert.equal(run('heldKeys.get("key:AI-ONLY").voices.length'),0,"no browser chord oscillator");
 assert.equal(run('heldKeys.get("key:AI-ONLY").index'),0,"MIDI chord steering remains active");
 run('endChord("key:AI-ONLY")');
 run('beginNote(60,"key:AI-LEAD")');
 assert.equal(run('heldNotes.get("key:AI-LEAD").voice'),null,"no browser melody oscillator");
 run('endNote("key:AI-LEAD")');
 run("ctx.currentTime+=1;scheduler()");
 assert.equal(run("master.gain.value"),0,"scheduled rhythm and loops remain silenced");
 get("master").value="100";get("master").oninput();
 assert.equal(run("master.gain.value"),0,"master fader cannot punch through isolation");
 assert.equal(run("aiSolo"),true,"diagnostic solo persists after key-release messages");
 run("toggleAISolo()");
 assert.equal(run("master.gain.value"),1,"restore user master gain");
});
test("editable drum MIDI preserves meter clock and maps to GM channel 10 notes",async()=>{
 const {run,get}=rig();await run("startStop()");
 const baseline=Array.from(run("drumMidiBytes()"));
 assert.deepEqual(baseline.slice(0,4),[77,84,104,100],"standard MThd");
 assert.deepEqual(baseline.slice(14,18),[77,84,114,107],"standard MTrk");
 assert.ok(baseline.includes(0x99),"channel ten note on is present");
 assert.ok(baseline.includes(36),"GM kick 36");
 assert.ok(baseline.includes(42),"GM closed hi-hat 42");
 assert.equal(run("editableDrumPattern().length"),16,"4/4 is two cycles of eight eighth notes");
 assert.ok(get("drumMidiGrid").children.length>0,"editable controls rendered");
 const prior=run("drumPattern(1).snare");
 run("customDrumHits=editableDrumPattern()");
 run("customDrumHits[1].snare=true");
 assert.equal(run("drumPattern(1).snare"),true);
 const modified=Array.from(run("drumMidiBytes()"));
 assert.ok(modified.length>baseline.length,"new snare note on/off is exported");
 assert.equal(run("stageStarted"),true,"editing does not restart clock");
 run('setDrumGroove("5/4","broken")');
 assert.equal(run("editableDrumPattern().length"),20);
 assert.equal(run("customDrumHits"),null);
 assert.equal(run("drumPattern(0).len"),10);
 assert.ok(run("drumMidiBytes().length")>40);
});
test("groove variation is correctly labelled algorithmic and remains exportable MIDI",async()=>{
 const {run,get}=rig();await run("startStop()");
 run("varyDrumPattern()");
 assert.match(get("drumMidiStatus").textContent,/ALGORITHMIC VARIATION/);
 assert.match(get("drumMidiStatus").textContent,/not Magenta-generated MIDI/);
 assert.equal(run("customDrumHits.length"),16);
 const bytes=Array.from(run("drumMidiBytes()"));
 assert.deepEqual(bytes.slice(0,4),[77,84,104,100]);
 const clock=run("stepNumber");
 run("varyDrumPattern()");
 assert.equal(run("stepNumber"),clock);
});
test("AI ONLY does not assert neural model produced drums or audio merely because MIDI is present",async()=>{
 const {run,get}=rig();await run("startStop()");
 run("toggleAISolo()");
 run('aiDisplay({phase:"host-running",scene:"pyramid",audio_engine_running:true,output_signal_detected:false,muted:false})');
 assert.match(get("aiHostStatus").textContent,/AUDIO NOT VERIFIED/);
 assert.equal(run("master.gain.value"),0);
 assert.equal(run("aiSolo"),true);
 assert.equal(run("drumMidiBytes()[0]"),77);
});

test("jazzy fifth native prompt blends live with no change at zero",async()=>{
 const {run,get,calls}=rig();
 run("aiNativeReady=true");
 run("setNativeDrumBlend(0)");
 for(let i=0;i<6;i++)await new Promise(resolve=>setImmediate(resolve));
 let xs=calls.midi.filter(x=>x.url==="/api/ai/drum-mix");
 assert.equal(xs.length,1);
 assert.equal(JSON.parse(xs[0].opts.body).value,0);
 assert.equal(get("aiDrumMixValue").textContent,"0%");
 run("aiNativeReady=true;setNativeDrumBlend(35)");
 for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
 xs=calls.midi.filter(x=>x.url==="/api/ai/drum-mix");
 assert.equal(JSON.parse(xs.at(-1).opts.body).value,.35);
 assert.ok(calls.midi.some(x=>x.url==="/api/ai/drums"&&JSON.parse(x.opts.body).value===true));
 assert.equal(get("aiDrumMix").value,"35");
 assert.equal(run("aiDrumsAllowed"),true);
 assert.equal(run("getPromptStrings().length"),5);
 run("aiNativeReady=true;setNativeDrumBlend(0)");
 for(let i=0;i<10;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(JSON.parse(calls.midi.filter(x=>x.url==="/api/ai/drum-mix").at(-1).opts.body).value,0);
});
test("AI only is still silent from local browser with the fifth native prompt active",async()=>{
 const {run,calls}=rig();await run("startStop()");
 run("aiNativeReady=true");
 run("toggleAISolo()");
 run("setNativeDrumBlend(60)");
 for(let i=0;i<7;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(run("aiSolo"),true);
 assert.equal(run("master.gain.value"),0);
 assert.ok(calls.midi.some(x=>x.url==="/api/ai/drum-mix"));
 assert.equal(calls.midi.filter(x=>x.url==="/api/ai/start").length,0);
});

test("Track 03 jazzy Magenta drums is visible and independently editable",()=>{
 const {get,run}=rig();
 assert.match(file,/id="jazzDrumDeck"/);
 assert.match(file,/TRACK 03 · NATIVE GOOGLE MAGENTA · PROMPT 05/);
 assert.match(file,/id="applyJazzDrumsPrompt"/);
 assert.match(file,/id="promptJazzDrums"/);
 assert.match(file,/id="aiDrumMix"/);
 assert.ok(file.indexOf('id="jazzDrumDeck"')<file.indexOf('id="deck-pyramid"'));
 assert.match(file,/id="rhythmAudio"/);
 assert.equal(get("aiDrumMix").value,"0");
 assert.equal(run("decks.pyramid.instrumentSource"),"ai");
 assert.equal(run("decks.fishes.instrumentSource"),"ai");
});
test("native AI instruments are exclusive without diagnostic AI SOLO, while local rhythm stays on",async()=>{
 const {run,calls,get}=rig();await run("startStop()");
 run("aiNativeReady=true");
 run("updateInstrumentSource('pyramid')");
 assert.equal(run("aiSolo"),false,"pure AI solo not needed");
 assert.equal(run("rhythmCanSound()"),true);
 assert.equal(run("master.gain.value"),.75,"browser bus remains available for rhythm");
 assert.equal(run("beatBus.gain.value"),.35);
 run('beginChord("pyramid",0,"key:native")');
 assert.equal(run('heldKeys.get("key:native").voices.length'),0);
 assert.equal(run("decks.pyramid.bus.gain.value"),0);
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(calls.midi.some(q=>q.url==="/api/ai/chord"));
 assert.ok(!calls.midi.some(q=>q.url==="/api/perform/chord"),"never duplicate native pad to Logic/CoreMIDI");
 run('endChord("key:native")');
 run('beginNote(60,"key:native-melody")');
 assert.equal(run('heldNotes.get("key:native-melody").voice'),null);
 run('endNote("key:native-melody")');
 assert.equal(get("instrumentSource-pyramid").getAttribute?.("aria-pressed")||run("decks.pyramid.instrumentSource"),"ai");
});
test("local rhythm on/off never changes AI instrument source or transport clock",async()=>{
 const {run,get}=rig();await run("startStop()");
 run("aiNativeReady=true");
 assert.equal(run("rhythmAudioEnabled"),true);
 run("toggleRhythmAudio()");
 assert.equal(run("rhythmCanSound()"),false);
 assert.equal(run("beatBus.gain.value"),0);
 assert.equal(run("decks.pyramid.instrumentSource"),"ai");
 assert.equal(run("stageStarted"),true);
 assert.equal(run("master.gain.value"),.75);
 const step=run("stepNumber");
 run("toggleRhythmAudio()");
 assert.equal(run("rhythmCanSound()"),true);
 assert.equal(run("beatBus.gain.value"),.35);
 assert.equal(run("stepNumber"),step);
 assert.match(get("rhythmAudio").textContent,/ON/);
});
test("local instrument is explicit and does not also command native Magenta",async()=>{
 const {run,calls}=rig();await run("startStop()");
 run("aiNativeReady=true");
 run('setInstrumentSource("pyramid","local")');
 assert.equal(run("decks.pyramid.instrumentSource"),"local");
 assert.ok(run("decks.pyramid.bus.gain.value")>0);
 run('beginChord("pyramid",0,"key:local")');
 assert.equal(run('heldKeys.get("key:local").voices.length'),4);
 run('endChord("key:local")');
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(!calls.midi.some(q=>q.url==="/api/ai/chord"));
 assert.ok(!calls.midi.some(q=>q.url==="/api/perform/chord"));
 run('setInstrumentSource("pyramid","ai")');
 assert.equal(run("decks.pyramid.bus.gain.value"),0);
});
test("native AI instrument does not secretly fall back to local piano when model unavailable",async()=>{
 const {run,calls,get}=rig();await run("startStop()");
 assert.equal(run("aiNativeReady"),false);
 run('beginChord("pyramid",0,"key:silent")');
 assert.equal(run('heldKeys.get("key:silent").voices.length'),0);
 assert.equal(run("decks.pyramid.bus.gain.value"),0);
 assert.match(get("instrumentSourceStatus-pyramid").textContent,/WAITING/);
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(!calls.midi.some(q=>q.url==="/api/perform/chord"));
 run('endChord("key:silent")');
});

test("older loop note-off cannot release a newer native chord",async()=>{
 const {run,calls}=rig();await run("startStop()");
 run("aiNativeReady=true;aiScene='pyramid'");
 const old=run('aiNote("pyramid",0,{legato:true})');
 const next=run('aiNote("pyramid",1,{legato:true})');
 assert.ok(next>old);
 run(`aiRelease(${old})`);
 assert.equal(run("aiChordOwner.token"),next);
 for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));
 const chords=calls.midi.filter(x=>x.url==="/api/ai/chord");
 assert.equal(chords.length,2);
 assert.deepEqual(chords.map(x=>JSON.parse(x.opts.body)),[{index:0,legato:true},{index:1,legato:true}]);
 assert.equal(calls.midi.filter(x=>x.url==="/api/ai/release").length,0,"old timer must not kill newer chord");
 run(`aiRelease(${next})`);
 for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.midi.filter(x=>x.url==="/api/ai/release").length,1);
 assert.equal(run("aiChordOwner"),null);
});
test("native MIDI loop tied at DONE stays held across the next repetition",async()=>{
 const {run,calls}=rig();await run("startStop()");
 run("aiNativeReady=true;aiScene='pyramid'");
 run('var loopTie={step:0,index:0,holdSteps:4,sustainAcrossBoundary:true}');
 const start=run('aiNote("pyramid",loopTie.index,{loopEvent:loopTie,legato:true})');
 const same=run('aiNote("pyramid",loopTie.index,{loopEvent:loopTie,legato:true})');
 assert.equal(same,start,"second pass reuses same held chord; no staccato reattack");
 for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.midi.filter(x=>x.url==="/api/ai/chord").length,1);
 assert.equal(calls.midi.filter(x=>x.url==="/api/ai/release").length,0);
 assert.equal(run("aiChordOwner.loopEvent===loopTie"),true);
 // A genuinely new chord changes harmony without an intervening gap.
 const newChord=run('aiNote("pyramid",1,{loopEvent:{index:1},legato:true})');
 run(`aiRelease(${start})`);
 for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.midi.filter(x=>x.url==="/api/ai/chord").length,2);
 assert.equal(calls.midi.filter(x=>x.url==="/api/ai/release").length,0);
 run(`aiRelease(${newChord})`);
});

test("native song STOP immediately releases held Magenta chord and preserves the other song",async()=>{
 const {run,calls}=rig();await run("startStop()");
 run("aiNativeReady=true;aiScene='pyramid'");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=8;decks.pyramid.anchorStep=0;decks.pyramid.layers.push({id:"tie",kind:"chords",events:[{step:0,index:0,holdSteps:8,sustainAcrossBoundary:true}],muted:false,arrStartBar:0})');
 run("renderClips('pyramid')");
 run('aiNote("pyramid",0,{loopEvent:decks.pyramid.layers[0].events[0],legato:true})');
 await run('toggleLoop("pyramid")');
 for(let i=0;i<6;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(run("decks.pyramid.loopEnabled"),false);
 assert.equal(run("aiChordOwner"),null);
 assert.ok(calls.midi.some(x=>x.url==="/api/ai/release"));
 assert.equal(run("stageStarted"),true);
 assert.equal(run("decks.fishes.loopEnabled"),true);
});
test("live view replaces huge full arrangement with visible record full set controls",()=>{
 const {get}=rig();
 assert.match(file,/<section class="full-arrangement" id="fullArrangement" hidden aria-hidden="true"/);
 assert.ok(file.includes("#fullArrangement[hidden]{display:none!important}"));
 assert.doesNotMatch(file,/href="#fullArrangement"/);
 assert.match(file,/id="setRecordStart"/);
 assert.match(file,/id="setRecordStop" disabled/);
 assert.match(file,/id="setRecordMic" type="checkbox" checked/);
 assert.match(file,/id="setRecordStatus"/);
 assert.ok(file.indexOf('id="setRecordStart"')<file.indexOf('id="rhythm"'));
 assert.equal(get("setRecordStatus").textContent,"");
});
test("record full set captures genuine Mac system audio PLUS Scarlett into one audio file",async()=>{
 const {run,calls,get}=rig();
 get("setRecordMic").checked=true;
 await run("startSetRecording()");
 assert.equal(calls.screenCaptures,1);
 assert.equal(calls.displayConstraints.systemAudio,"include");
 assert.equal(calls.displayConstraints.audio,true);
 assert.equal(calls.recordingMime,"audio/mp4");
 assert.equal(run("setRecorder.recorder.state"),"recording");
 assert.equal(run("setRecorder.addedMic"),true);
 assert.equal(run("setRecorder.display.getAudioTracks().length"),1);
 assert.equal(get("setRecordStart").disabled,true);
 assert.equal(get("setRecordStop").disabled,false);
 assert.ok(calls.inputs.some(x=>x.audio?.deviceId?.exact==="mic1"),"selected Scarlett stream used");
 run("setRecorder.heardSystemAudio=true");
 run("setRecordClock()");
 assert.match(get("setRecordStatus").textContent,/MAC AUDIO VERIFIED/);
 run("stopSetRecording()");
 for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.ok(calls.download.filename.startsWith("SUZY_TOASTER_FULL_SET_")&&calls.download.filename.endsWith(".m4a"));
 assert.match(get("setRecordStatus").textContent,/SET SAVED/);
 assert.equal(get("setRecordStart").disabled,false);
});
test("screen capture without system audio refuses to start, never produces a misleading empty set",async()=>{
 const {run,calls,get}=rig();
 calls.systemAudioAvailable=false;
 get("setRecordMic").checked=false;
 await run("startSetRecording()");
 assert.equal(run("setRecorder"),null);
 assert.equal(calls.recordingStream,null);
 assert.equal(calls.download,null);
 assert.match(get("setRecordStatus").textContent,/WITHOUT SYSTEM AUDIO/);
 assert.equal(get("setRecordStart").disabled,false);
});
test("mic monitoring must be off when recorder separately includes Scarlett",async()=>{
 const {run,calls,get}=rig();
 get("setRecordMic").checked=true;
 run("monitoringVoice=true");
 await run("startSetRecording()");
 assert.equal(calls.screenCaptures,0);
 assert.equal(run("setRecorder"),null);
 assert.match(get("setRecordStatus").textContent,/Turn OFF browser microphone monitoring/);
});

test("first-loop pedal trims dead air before first played chord and replays at DONE boundary",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('setInstrumentSource("pyramid","local")');run('record("pyramid")');
 const begin=run("recording.beginAt");
 run(`ctx.currentTime=transportEpoch+(${begin}+3.08)*tickSeconds();scheduler()`);
 run('beginChord("pyramid",0,"key:late")');
 assert.equal(run("recording.events[0].step"),3);
 run('endChord("key:late")');
 run(`ctx.currentTime=transportEpoch+(${begin}+10.45)*tickSeconds()`);
 run('record("pyramid")');
 const finish=run("recording.endAt");
 assert.equal(finish-begin,11,"short-tick handoff avoids nearly a measure of silence");
 run(`ctx.currentTime=transportEpoch+(${finish}+1)*tickSeconds();scheduler()`);
 assert.equal(run("recording"),null);
 assert.equal(run("decks.pyramid.anchorStep"),begin,"piano rests remain at the first three beat positions");
 assert.equal(run("decks.pyramid.lengthSteps"),11);
 assert.equal(run("decks.pyramid.layers[0].events[0].step"),3);
 assert.match(get("recordHint-pyramid").textContent,/LOOP PLAYING/);
});

test("chord presses record in played subdivision, never round up and create false lead-in",async()=>{
 const {run}=rig();await run("startStop()");
 run('record("pyramid")');
 const start=run("recording.beginAt");
 run(`ctx.currentTime=transportEpoch+(${start}+.05)*tickSeconds();scheduler()`);
 run(`ctx.currentTime=transportEpoch+(${start}+.68)*tickSeconds()`);
 run('beginChord("pyramid",1,"key:slightly-late")');
 assert.equal(run("recording.events[0].step"),0,
  "played within first subdivision means first chord belongs to the first subdivision");
});
test("live deck no longer exposes misleading moving playhead while loop clock stays functional",async()=>{
 const {run,get}=rig();
 assert.ok(file.includes(".deck-transport .timeline{display:none!important}"));
 assert.match(file,/id="head-pyramid"/);
 assert.match(file,/id="head-fishes"/);
 await run("startStop()");
 assert.equal(run("stageStarted"),true);
 assert.equal(run("tickSeconds()"),30/105);
 run("updateTimeline()");
 assert.match(get("rhythm").textContent,/PAUSE RHYTHM/);
});

test("vocal recorder now accepts Record Done after a custom phrase rather than preset bars",async()=>{
 const {run,calls,get}=rig();await run("startStop()");
 await run('voiceLoop("pyramid")');
 const begin=run("recording.firstStep");
 assert.equal(run("recording.first"),true);
 assert.ok(run("recording.steps")>64);
 run(`stepNumber=${begin}+13;ctx.currentTime=recording.startAt+13*tickSeconds()`);
 await run('voiceLoop("pyramid")');
 assert.equal(run("recording.finishQueued"),true);
 assert.equal(run("recording.actualSteps"),16,"phrase is rounded to the next closest full meter bar");
 assert.equal(calls.workletMessage.type,"finish");
 const full=calls.worklet.opts.processorOptions.frames,short=calls.workletMessage.frames;
 calls.worklet.port.onmessage({data:{type:"complete",data:new Float32Array(full).fill(.3),frames:short,peak:.3,hot:0,missing:0}});
 assert.equal(run("recording"),null);
 assert.equal(run("decks.pyramid.lengthSteps"),16);
 assert.equal(run("decks.pyramid.layers[0].buffer.length"),run("Math.round(16*tickSeconds()*ctx.sampleRate)"));
 assert.equal(run("decks.pyramid.layers[0].loopOriginStep"),begin);
 assert.ok(get("vocalRecordPyramid").textContent.includes("RECORD"));
});

test("lead vocal monitoring starts with Scarlett and headphone routing even before PLAY RHYTHM",async()=>{
 const {run,calls,get}=rig();
 await run("toggleVoiceMonitor()");
 assert.equal(run("monitoringVoice"),true);
 assert.equal(run("stageStarted"),false);
 assert.equal(run("monitorDry.gain.value"),.8,"live mic monitor defaults to a safe below-unity level");
 assert.equal(calls.output,"out1");
 assert.match(get("monitorStatus").textContent,/Scarlett Solo USB/);
});
test("manual crossfader persists when switching MIDI scenes and updates native AU while dragging",async()=>{
 const {run,calls,get}=rig();await run("startStop()");
 run("aiNativeReady=true");
 get("mix").value="35";
 get("mix").oninput();
 run('choose("fishes")');
 assert.equal(get("mix").value,"35","song selection must not reset chosen crossfade");
 for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));
 const mixes=calls.midi.filter(x=>x.url==="/api/ai/mix");
 assert.ok(mixes.some(x=>JSON.parse(x.opts.body).value===.35));
 assert.equal(get("mixValue").textContent,"65 / 35");
});
test("independent song on/off gates its browser voice and native scene mix",async()=>{
 const {run,get,calls}=rig();await run("startStop()");
 run("aiNativeReady=true");
 get("mix").value="50";run("updateMix()");
 run('setSongEnabled("pyramid")');
 assert.equal(run("decks.pyramid.enabled"),false);
 assert.equal(run("decks.pyramid.voiceBus.gain.value"),0);
 assert.equal(run("effectiveSongMix()"),1);
 assert.equal(get("songEnabled-pyramid").getAttribute?.("aria-pressed")||"false","false");
 run('setSongEnabled("fishes")');
 assert.equal(run("decks.fishes.enabled"),true,"last available song cannot be disabled");
 run('setSongEnabled("pyramid")');
 assert.equal(run("decks.pyramid.enabled"),true);
 assert.equal(run("effectiveSongMix()"),.5);
 for(let i=0;i<7;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.ok(calls.midi.some(x=>x.url==="/api/ai/mix"));
});
test("stage UI hides optional local fallback and experimental voice follower without deleting their code",()=>{
 assert.match(file,/class="song-lead-panel"[^>]+hidden aria-hidden="true"/);
 assert.match(file,/class="voice-ai-follow"[^>]+hidden aria-hidden="true"/);
 assert.match(file,/id="performanceMaster"/);
 assert.match(file,/id="songEnabled-pyramid"/);
 assert.match(file,/id="songEnabled-fishes"/);
 const code=file.slice(file.indexOf("<script>"));
 assert.match(code,/function setSongEnabled\(which\)/);
 assert.match(code,/function updateVoiceEcho\(\)/);
});

test("removing the final recorded clip resets both record buttons without a page reload",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=9;decks.pyramid.anchorStep=3;decks.pyramid.layers.push({id:"only",kind:"chords",instrument:"keys",muted:false,events:[{step:0,index:0,instrument:"keys"}]})');
 run('decks.fishes.locked=true;decks.fishes.layers.push({id:"fishes",kind:"chords",events:[{step:0,index:1}]})');
 run('renderClips("pyramid")');
 assert.match(get("record-pyramid").textContent,/ADD AUDIO LAYER/);
 run('removeSongLayer("pyramid","only")');
 assert.equal(run("decks.pyramid.layers.length"),0);
 assert.equal(run("decks.pyramid.locked"),false);
 assert.equal(run("decks.pyramid.lengthSteps"),16);
 assert.equal(run("decks.pyramid.anchorStep"),0);
 assert.equal(run("decks.pyramid.loopEnabled"),true);
 assert.match(get("record-pyramid").textContent,/RECORD FIRST LOOP/);
 assert.match(get("recordHint-pyramid").textContent,/fresh first loop/);
 assert.equal(get("loopToggle-pyramid").disabled,true);
 assert.equal(run("decks.fishes.layers.length"),1,"other song untouched");
 assert.equal(run("stageStarted"),true,"drum clock stays running");
 run('record("pyramid")');
 assert.equal(run("recording.first"),true,"same page can begin a brand-new take");
});
test("removing one of two clips keeps the add-layer action until the last one is gone",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.layers.push({id:"one",kind:"chords",events:[{step:0,index:0}],muted:false},{id:"two",kind:"chords",events:[{step:1,index:1}],muted:false})');
 run('renderClips("pyramid")');
 run('removeSongLayer("pyramid","one")');
 assert.equal(run("decks.pyramid.locked"),true);
 assert.match(get("record-pyramid").textContent,/ADD AUDIO LAYER/);
 run('removeSongLayer("pyramid","two")');
 assert.match(get("record-pyramid").textContent,/RECORD FIRST LOOP/);
});
test("locked song routes its record pedal to PCM audio rather than duplicate MIDI",()=>{
 assert.match(javascript,/if\(d\.locked&&!recording\)return startAudioPrint\(which,false\)/);
});

test("empty first take restores Record First Loop instead of stale Overdub",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('record("pyramid")');
 run('recording.active=true;recording.start=1;recording.events=[]');
 run("endRecord()");
 assert.equal(run("recording"),null);
 assert.equal(run("decks.pyramid.layers.length"),0);
 assert.match(get("record-pyramid").textContent,/RECORD FIRST LOOP/);
});
test("README teaches record reset and PCM audio overdubs",()=>{
 const text=fs.readFileSync(path.join(__dirname,"..","README.md"),"utf8");
 assert.match(text,/Remove every clip|remove each recorded clip/i);
 assert.match(text,/RECORD FIRST LOOP/);
 assert.match(text,/ADD AUDIO LAYER/);
 assert.match(text,/PRINT MIDI/);
 assert.match(text,/one native stereo output/i);
});


test("audio pedal prints the actual MIDI synth bus into a separate PCM waveform, then mutes old MIDI",async()=>{
 const {run,calls,get}=rig();await run("startStop()");
 run('setInstrumentSource("pyramid","local")');
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=8;decks.pyramid.anchorStep=0;decks.pyramid.layers.push({id:"original",kind:"chords",muted:false,instrument:"keys",events:[{step:0,index:0,instrument:"keys"}]})');
 await run('startAudioPrint("pyramid",true)');
 assert.equal(run("audioPrint.mode"),"midi");
 assert.equal(run("audioPrint.sources[0]===decks.pyramid.loopBus"),true);
 assert.equal(run("audioPrint.sources.includes(decks.pyramid.printBus)"),false,"saved audio must never re-record itself");
 const frames=run("audioPrint.frames");
 calls.worklet.port.onmessage({data:{type:"complete",data:new Float32Array(frames).fill(.25),frames,peak:.25,missing:0}});
 assert.equal(run("audioPrint"),null);
 assert.equal(run("decks.pyramid.layers.length"),2);
 assert.equal(run("decks.pyramid.layers[0].muted"),true);
 assert.equal(run('decks.pyramid.layers[1].kind'),"printed");
 assert.equal(run("decks.pyramid.layers[1].buffer.length"),frames);
 assert.equal(run("decks.pyramid.layers[1].buffer.getChannelData(0)[1000]"),.25);
 assert.equal(run("decks.pyramid.layers[1].source.buffer===decks.pyramid.layers[1].buffer"),true);
 assert.match(get("audioPrintStatus-pyramid").textContent,/PRINTED MIDI/);
});
test("sound-on-sound live-keys take is PCM, excludes previous audio, and supports independent fade and mute",async()=>{
 const {run,calls,get}=rig();await run("startStop()");
 run('setInstrumentSource("pyramid","local")');
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=16;decks.pyramid.layers.push({id:"old-audio",kind:"printed",name:"PREVIOUS TAKE",level:.4,buffer:ctx.createBuffer(1,1000,48000),muted:false})');
 get("printSource-pyramid").value="keys";
 await run('record("pyramid")');
 assert.equal(run("audioPrint.mode"),"keys");
 assert.equal(run("recording"),null,"overdub must not start another MIDI event recorder");
 assert.equal(run("audioPrint.sources.includes(decks.pyramid.printBus)"),false);
 assert.equal(run("audioPrint.sources.includes(decks.pyramid.liveBus)"),true);
 assert.equal(run("audioPrint.sources.includes(decks.pyramid.leadBus)"),true);
 const frames=run("audioPrint.frames");
 calls.worklet.port.onmessage({data:{type:"complete",data:new Float32Array(frames).fill(.3),frames,peak:.3,missing:0}});
 assert.equal(run("decks.pyramid.layers.length"),2);
 assert.equal(run('decks.pyramid.layers[1].kind'),"printed");
 const row=get("clips-pyramid").children[1];
 const slider=row.children.find(x=>x.type==="range");
 assert.ok(slider,"each waveform has a volume fader");
 slider.value="35";slider.oninput();
 assert.equal(run("decks.pyramid.layers[1].level"),.35);
 assert.equal(run("decks.pyramid.layers[1].gain.gain.value"),.35);
 run('decks.pyramid.layers[1].muted=true;renderClips("pyramid")');
 assert.equal(run("decks.pyramid.layers[1].muted"),true);
 assert.equal(run("decks.pyramid.layers[0].muted"),false);
});
test("printing rhythm makes a stable waveform and switches off doubled live browser drums",async()=>{
 const {run,calls,get}=rig();await run("startStop()");
 run('decks.fishes.locked=true;decks.fishes.lengthSteps=8;decks.fishes.layers.push({id:"original",kind:"chords",muted:false,events:[{step:0,index:0}]})');
 get("printSource-fishes").value="rhythm";
 await run('startAudioPrint("fishes",false)');
 assert.equal(run("audioPrint.sources[0]===beatBus"),true);
 const frames=run("audioPrint.frames");
 calls.worklet.port.onmessage({data:{type:"complete",data:new Float32Array(frames).fill(.1),frames,peak:.1,missing:0}});
 assert.equal(run("decks.fishes.layers[1].name"),"RHYTHM TAKE");
 assert.equal(run("rhythmAudioEnabled"),false);
 assert.equal(run("stageStarted"),true,"rhythm clock keeps running while audible source is switched off");
});
test("native Magenta audio printing requires actual system audio, never silently substitutes browser synth",async()=>{
 const {run,calls,get}=rig();await run("startStop()");
 run("aiNativeReady=true");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=8;decks.pyramid.layers.push({id:"midi",kind:"chords",muted:false,events:[{step:0,index:0}]})');
 calls.systemAudioAvailable=false;
 await run('startAudioPrint("pyramid",true)');
 assert.equal(run("audioPrint"),null);
 assert.equal(run("decks.pyramid.layers[0].muted"),false,"not allowed to mute MIDI after silent capture");
 assert.equal(calls.screenCaptures,1);
 assert.match(get("audioPrintStatus-pyramid").textContent,/No Mac system audio/);
});
test("printed audio mute and volume remain independent of default native-only instrument mode",async()=>{
 const {run}=rig();await run("startStop()");
 run('decks.pyramid.layers.push({id:"pcm",kind:"printed",name:"MAGENTA",level:.7,muted:false,buffer:ctx.createBuffer(1,2000,48000)})');
 run('startLoopAudio("pyramid",decks.pyramid.layers[0])');
 run("updateMix()");
 assert.equal(run("decks.pyramid.instrumentSource"),"ai");
 assert.ok(run("decks.pyramid.printBus.gain.value")>0,"PCM audible while local oscillator is gated");
 assert.equal(run("decks.pyramid.bus.gain.value"),0,"local oscillator still off");
 assert.equal(run("decks.pyramid.layers[0].gain.gain.value"),.7);
});

test("same instrument can stack three PCM takes without Mac screen sharing",async()=>{
 const {run,get,calls}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=16;decks.pyramid.anchorStep=8;decks.pyramid.layers.push({id:"original",kind:"chords",muted:false,events:[{step:0,index:0}]})');
 assert.equal(run("decks.pyramid.instrumentSource"),"ai");
 assert.equal(get("printSource-pyramid").value,"keys","browser PCM defaults even when native AI selected");
 for(let pass=0;pass<3;pass++){
  await run('record("pyramid")');
  assert.equal(run("audioPrint.mode"),"keys");
  assert.equal(run("audioPrint.steps"),16,"master loop duration never resets");
  assert.equal(calls.screenCaptures,0,"normal overdub must not request screen sharing");
  assert.equal(run('audioPrint.sources.includes(decks.pyramid.printBus)'),false,"older PCM layers excluded from fresh capture");
  run('beginChord("pyramid",0,"test:live")');
  assert.ok(run('heldKeys.get("test:live").voices.length')>0,"local sound is audible during a take even when native mode is selected");
  run('endChord("test:live")');
  const frames=run("audioPrint.frames"),worklet=calls.worklet;
  worklet.port.onmessage({data:{type:"complete",data:new Float32Array(frames).fill(.2+pass*.1),frames,peak:.4,missing:0}});
  assert.equal(run("audioPrint"),null);
  assert.equal(run("decks.pyramid.layers.length"),pass+2);
  assert.equal(run("decks.pyramid.layers["+(pass+1)+"].kind"),"printed");
  assert.equal(run("decks.pyramid.layers["+(pass+1)+"].arrStartBar"),0,"saved layer audible even after rewind");
  assert.ok(run("decks.pyramid.layers["+(pass+1)+"].gain.gain.value")>0,"stacked audio plays immediately");
  assert.match(get("record-pyramid").textContent,/ADD AUDIO LAYER/);
 }
 const id=run("decks.pyramid.layers[2].id");
 run('removeSongLayer("pyramid",'+JSON.stringify(id)+')');
 assert.equal(run("decks.pyramid.layers.length"),3,"remove only chosen pass");
 assert.equal(run('decks.pyramid.layers.filter(l=>l.kind==="printed").length'),2);
 assert.equal(calls.screenCaptures,0);
});
test("the native Magenta recording permission prompt is only for deliberate source selection",async()=>{
 const {run,get,calls}=rig();await run("startStop()");
 run("aiNativeReady=true");
 run('decks.fishes.locked=true;decks.fishes.lengthSteps=8;decks.fishes.layers.push({id:"original",kind:"chords",muted:false,events:[{step:0,index:1}]})');
 get("printSource-fishes").value="mac";
 await run('record("fishes")');
 assert.equal(run("audioPrint.mode"),"mac");
 assert.equal(calls.screenCaptures,1);
 run("cleanupAudioPrint(audioPrint,true)");
});

test("performer cards have piano, native violin, native guitar and separate Scarlett voice loops, never a rhythm overdub",()=>{
 const {get}=rig();
 for(const which of ["pyramid","fishes"]){
  for(const role of ["chords","lead"]){
   assert.doesNotMatch(file,new RegExp('id="nativePlay-'+which+'-'+role+'"'),"no redundant sound selector");
   assert.match(file,new RegExp('id="nativeRecord-'+which+'-'+role+'"'));
   assert.match(file,new RegExp('id="nativeClips-'+which+'-'+role+'"'));
  }
  assert.match(file,new RegExp('id="voiceClips-'+which+'"'));
 }
 assert.match(file,/id="vocalRecordPyramid"/);
 assert.match(file,/id="vocalRecordFishes"/);
 assert.match(file,/id="mix"/);
 assert.match(file,/id="performanceMaster"/);
 assert.match(file,/#jazzDrumDeck\{display:block\}/,"real native jazz drum instrument is visible");
 assert.match(file,/id="nativeRecord-drums-drums"/,"native drums have an independent audio pedal");
 assert.match(javascript,/function startNativeInstrumentTake\(which,role\)/);
 assert.doesNotMatch(file,/<option value="rhythm" selected>/);
});
test("violin cello glass and native drum overdubs loop short phrases immediately, retaining the piano master",async()=>{
 const {run,env,calls,get}=rig();await run("startStop()");
 run("aiNativeReady=true");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=32;decks.pyramid.anchorStep=8;decks.pyramid.pedalPeriodSeconds=32*tickSeconds();decks.pyramid.pedalOriginOffsetSeconds=8*tickSeconds()');
 const oldOrigin=run('loopMasterOrigin("pyramid")');
 const sent=[];
 calls.decodedFrames=18*48000;
 env.fetch=async(url,opts)=>{
   const u=String(url),op=u.split("/").pop();
   if(opts?.body)sent.push({op,...JSON.parse(opts.body)});
   if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
   if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"short-"+sent.length})};
   if(op==="capture-stop")return {ok:true,json:async()=>({
      ready:true,frames:18*48000,peak:.2,audio_url:"/api/ai/capture/short",
      native_loop_playing:true,native_loop_id:"short-live",native_loop_scheduled_ms:75
   })};
   if(u==="/api/ai/capture/short")return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
   return {ok:true,json:async()=>({})};
 };
 for(const [which,role] of [["pyramid","lead"],["pyramid","textureLow"],
   ["pyramid","textureHigh"],["drums","drums"]]){
   await run('startNativeInstrumentTake('+JSON.stringify(which)+','+JSON.stringify(role)+')');
   assert.equal(run("nativeTake.first"),false);
   const start=run("nativeTake.gridStartAt");
   assert.equal(run("nativeTake.beginStep%rhythmBarSteps()"),0,
      role+" count-in is shared bar one, never a long piano-phrase wait");
   run("ctx.currentTime=nativeTake.gridStartAt+3.2*tickSeconds()");
   await run("finishNativeInstrumentTake()");
   const stopped=sent.filter(x=>x.op==="capture-stop").at(-1);
   assert.ok(Math.abs(stopped.period_seconds-run("4*tickSeconds()"))<.001,
      role+" loops immediately on its own phrase, not 32 silent eighth-notes");
   const layer=run(which==="drums"?"drumDeck.layers.at(-1)":"decks.pyramid.layers.at(-1)");
   assert.equal(layer.instrumentRole,role);
   assert.ok(Math.abs(layer.pedalPeriodSeconds-run("4*tickSeconds()"))<.001);
   assert.equal(layer.nativeLive,true);
   assert.equal(layer.source,null,"native PCM is not double-played by browser");
   assert.equal(run("decks.pyramid.lengthSteps"),32);
   assert.ok(Math.abs(run('loopMasterOrigin("pyramid")')-oldOrigin)<.001);
   assert.ok(Math.abs(layer.pedalOriginOffsetSeconds-(start-run("transportEpoch")))<.001);
 }
 assert.equal(get("drumMeter").value,"4/4");
 assert.equal(run("bpm"),105);
});

test("real Magenta violin audio is captured through host, repeated twice, then independently removed",async()=>{
 const {run,env,get,calls}=rig(); await run("startStop()");
 run("aiNativeReady=true");
 const operations=[];
 env.fetch=async(url,opts)=>{
  const u=String(url);let reply={};
  if(u==="/api/ai/status")reply={phase:"host-running",audio_engine_running:true,native_loop_capture_supported:true};
  else if(u==="/api/ai/capture/capture-real-native"){
   assert.equal(opts.headers["X-Suzy-Token"].length>0,true);
   return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  }else if(u.startsWith("/api/ai/")){
   const op=u.split("/").pop(),payload=JSON.parse(opts.body);
   operations.push({op,payload});
   if(op==="status")reply={phase:"host-running",native_loop_capture_supported:true};
   else if(op==="capture-start")reply={capture_id:"capture-real-native",rate:48000,channels:2};
   else if(op==="capture-stop")reply={ready:true,frames:96000,peak:.3,audio_url:"/api/ai/capture/capture-real-native"};
  }
  return {ok:true,json:async()=>reply};
 };
 // One original master phrase, then two independently audible native violin takes.
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=8;decks.pyramid.anchorStep=0');
 for(let i=0;i<2;i++){
  await run('startNativeInstrumentTake("pyramid","lead")');
  assert.equal(run("nativeTake.role"),"lead");
  assert.equal(run("nativeTake.first"),false);
  run("ctx.currentTime=nativeTake.gridStartAt+3.1*tickSeconds()");
  await run("finishNativeInstrumentTake()");
  assert.equal(run("nativeTake"),null);
  assert.equal(run('decks.pyramid.layers.length'),i+1);
  assert.equal(run('decks.pyramid.layers['+i+'].instrumentRole'),"lead");
  assert.equal(run('decks.pyramid.layers['+i+'].kind'),"printed");
  assert.equal(run('decks.pyramid.layers['+i+'].source.buffer===decks.pyramid.layers['+i+'].buffer'),true);
 }
 assert.ok(operations.some(x=>x.op==="lead-mix"&&x.payload.value===1),"real violin prompt selected, not browser synth");
 assert.ok(operations.filter(x=>x.op==="capture-start").length===2);
 assert.ok(operations.filter(x=>x.op==="drum-mix").every(x=>x.payload.value===0),"disable native AI drum prompt to keep the instrument take clean");
 assert.equal(calls.screenCaptures,0,"browser rhythm remains a separate backing clock");
 assert.equal(calls.screenCaptures,0,"native AU tap needs no Chrome sharing dialog");
 assert.equal(get("nativeClips-pyramid-lead").children.length,2);
 const remove=get("nativeClips-pyramid-lead").children[0].children.find(x=>x.textContent==="×");
 remove.onclick();
 assert.equal(run('decks.pyramid.layers.length'),1);
 assert.equal(get("nativeClips-pyramid-lead").children.length,1);
});
test("native loop capture must not claim success when host has no AU audio tap",async()=>{
 const {run,env,get,calls}=rig();await run("startStop()");
 run("aiNativeReady=true");
 env.fetch=async url=>({ok:true,json:async()=>({phase:"host-running",native_loop_capture_supported:false})});
 await run('startNativeInstrumentTake("fishes","lead")');
 assert.equal(run("nativeTake"),null);
 assert.match(get("nativeStatus-fishes-lead").textContent,/Rebuild the TOASTER Magenta host/);
 assert.equal(calls.screenCaptures,0);
});

test("Scarlett voice overdub can repeat inside the master without changing its timing",async()=>{
 const {run,calls,get}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=24;decks.pyramid.anchorStep=0');
 await run('voiceLoop("pyramid")');
 assert.equal(run("recording.first"),false);
 const frames=run("recording.processor.opts.processorOptions.frames");
 const startStep=run("recording.firstStep");
 run("stepNumber="+(startStep+5)+";ctx.currentTime=recording.startAt+5*tickSeconds()");
 await run('voiceLoop("pyramid")');
 assert.equal(run("recording.finishQueued"),true);
 assert.equal(run("recording.actualSteps"),8,"one sung bar divides the three-bar master");
 calls.worklet.port.onmessage({data:{type:"complete",data:new Float32Array(frames).fill(.12),frames:Math.round(5*30/105*48000),peak:.12,hot:0,missing:0}});
 assert.equal(run("recording"),null);
 assert.equal(run("decks.pyramid.layers[0].buffer.length"),Math.round(frames/3));
 assert.equal(run("decks.pyramid.layers[0].bars"),1);
 assert.equal(run("decks.pyramid.lengthSteps"),24,"foundation duration unchanged");
 assert.equal(get("voiceClips-pyramid").children.length,1);
});

test("selecting Fishes classical guitar preserves manual crossfade while preparing the native prompt",async()=>{
 const {run,env,get}=rig();await run("startStop()");run("aiNativeReady=true");
 const seen=[];env.fetch=async(url,opts)=>{
  if(String(url).startsWith("/api/ai/"))seen.push([String(url).split("/").pop(),JSON.parse(opts.body)]);
  return {ok:true,json:async()=>({})};
 };
 await run('selectNativeLane("fishes","lead")');
 assert.equal(get("mix").value,"0","selecting classical guitar must NEVER snap the DJ crossfader");
 assert.equal(run("decks.fishes.printBus.gain.value"),0,"Fishes saved layers stay down until performer fades across");
 assert.ok(seen.some(([op,p])=>op==="lead-mix"&&p.scene==="fishes"&&p.value===1));
 assert.ok(seen.some(([op,p])=>op==="drums"&&p.value===false));
 assert.ok(seen.some(([op,p])=>op==="drum-mix"&&p.value===0));
 assert.ok(seen.some(([op,p])=>op==="mix"&&p.value===1),
  "Fishes guitar must ACTUALLY use the Fishes native prompt, independently of browser DJ slider");
});
test("the first native violin take can establish the master phrase without a MIDI foundation",async()=>{
 const {run,env,get,calls}=rig();await run("startStop()");run("aiNativeReady=true");
 calls.decodedFrames=9*48000;
 env.fetch=async(url)=>{
  if(String(url)==="/api/ai/capture/native-first")return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  const op=String(url).split("/").pop();let result={};
  if(op==="status")result={native_loop_capture_supported:true};
  if(op==="capture-start")result={capture_id:"native-first"};
  if(op==="capture-stop")result={ready:true,frames:9*48000,peak:.4,audio_url:"/api/ai/capture/native-first"};
  return {ok:true,json:async()=>result};
 };
 assert.equal(run("decks.pyramid.locked"),false);
 await run('startNativeInstrumentTake("pyramid","lead")');
 assert.equal(run("nativeTake.first"),true);
 run("ctx.currentTime=nativeTake.gridStartAt+barDuration()*2");
 await run("finishNativeInstrumentTake()");
 assert.equal(run("decks.pyramid.locked"),true);
 assert.equal(run("decks.pyramid.lengthSteps"),16);
 assert.equal(run("decks.pyramid.layers[0].instrumentRole"),"lead");
 assert.match(get("nativeStatus-pyramid-lead").textContent,/LOOP PLAYING.*BARS/);
});

test("choosing the Fishes voice box leaves the manual DJ mix unchanged",async()=>{
 const {run,get}=rig();await run("startStop()");
 assert.equal(get("mix").value,"0");
 await run('voiceLoop("fishes")');
 assert.equal(get("mix").value,"0","arming Fishes voice also keeps the manually chosen crossfade");
 assert.equal(run("decks.fishes.voiceBus.gain.value"),0,"voice awaits intentional crossfade instead of snapping mix");
 assert.equal(run("recording.kind"),"vocal");
});

test("piano lane has separate RECORD TAKE and instant PLAY SAVED, and only the selected lane pauses",async()=>{
 const {run,get}=rig();await run("startStop()");
 for(const [role,id] of [["chords","piano"],["lead","violin"]]){
  run('decks.pyramid.layers.push({id:'+JSON.stringify(id)+',kind:"printed",instrumentRole:'+JSON.stringify(role)+',level:.8,muted:false,buffer:ctx.createBuffer(1,48000,48000)})');
 }
 run('decks.pyramid.locked=true;renderClips("pyramid")');
 run('startLoopAudio("pyramid",decks.pyramid.layers[0]);startLoopAudio("pyramid",decks.pyramid.layers[1])');
 assert.match(file,/id="nativeRecord-pyramid-chords">● RECORD PIANO TAKE/);
 assert.equal(get("nativeResume-pyramid-chords").disabled,false);
 assert.match(get("nativeResume-pyramid-chords").textContent,/STOP SAVED/);
 const source=run("decks.pyramid.layers[0].source");
 await run('toggleNativeSavedLoop("pyramid","chords")');
 assert.equal(run("decks.pyramid.layers[0].paused"),true);
 assert.equal(run("decks.pyramid.layers[0].gain.gain.value"),0);
 assert.equal(run("decks.pyramid.layers[1].gain.gain.value"),.8,"violin layer keeps playing");
 assert.match(get("nativeResume-pyramid-chords").textContent,/PLAY SAVED/);
 await run('toggleNativeSavedLoop("pyramid","chords")');
 assert.equal(run("decks.pyramid.layers[0].paused"),false);
 assert.equal(run("decks.pyramid.layers[0].gain.gain.value"),.8);
 assert.equal(run("decks.pyramid.layers[0].source"),source,"no phase reset or unnecessary capture");
});
test("PLAY SAVED resumes transport and piano after global rhythm pause",async()=>{
 const {run}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.layers.push({id:"p",kind:"printed",instrumentRole:"chords",level:.8,muted:false,buffer:ctx.createBuffer(1,48000,48000)});renderClips("pyramid")');
 await run("startStop()");
 assert.equal(run("stageStarted"),false);
 await run('toggleNativeSavedLoop("pyramid","chords")');
 assert.equal(run("stageStarted"),true);
 assert.ok(run("decks.pyramid.layers[0].gain.gain.value")>0);
 assert.ok(run("decks.pyramid.layers[0].source"),"audio source restarted on the same clock");
});

test("DJ transition lasts four bars and can be interrupted instantly by the manual crossfader",async()=>{
 const {run,get}=rig();await run("startStop()");
 get("transitionBars").value="4";
 run('startSongTransition("fishes")');
 assert.equal(run("transition.to"),100);
 assert.equal(run("transition.bars"),4);
 const duration=run("transition.seconds");
 run("ctx.currentTime+=("+duration+"/2);updateSongTransition()");
 const halfway=Number(get("mix").value);
 assert.ok(halfway>=45&&halfway<=55,"musical crossfade is halfway at half the duration");
 run('ctx.currentTime+=.1;$("mix").value="25";$("mix").oninput()');
 assert.equal(run("transition"),null,"manual performance input owns the mixer immediately");
 assert.equal(get("mix").value,"25");
 assert.equal(get("transitionCancel").disabled,true);
 run('startSongTransition("fishes")');
 const remaining=run("transition.seconds");
 run("ctx.currentTime+="+remaining+"+.1;updateSongTransition()");
 assert.equal(get("mix").value,"100");
 assert.equal(run("transition"),null);
 assert.match(get("transitionStatus").textContent,/FADE COMPLETE/);
});
test("loop-specific filter, echo-out and reverb-hold work without touching rhythm",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.layers.push({id:"piano",kind:"printed",instrumentRole:"chords",buffer:ctx.createBuffer(1,96000,48000),level:.8,muted:false})');
 run('startLoopAudio("pyramid",decks.pyramid.layers[0]);renderClips("pyramid")');
 const clips=get("nativeClips-pyramid-chords");
 const row=clips.children[0];
 const inputs=row.children.find(x=>x.textContent==="FILTER");
 assert.ok(inputs,"per-loop lowpass fader available");
 const filter=inputs.children[0];
 const before=run("decks.pyramid.layers[0].filterNode.frequency.value");
 filter.value="10";filter.oninput();
 const after=run("decks.pyramid.layers[0].filterNode.frequency.value");
 assert.ok(after<before,"dark filter actually changes saved PCM, not merely a readout");
 assert.equal(run("rhythmAudioEnabled"),true);
 const wash=row.children.find(x=>x.textContent==="∞ REVERB HOLD");
 assert.ok(wash);
 wash.onclick();
 assert.ok(run("decks.pyramid.layers[0].washFx"),"bounded reverb hold exists on saved piano");
 run('toggleLayerWash("pyramid",decks.pyramid.layers[0])');
 assert.equal(run("decks.pyramid.layers[0].washFx"),null);
 const echo=clips.children[0].children.find(x=>x.textContent==="↝ ECHO OUT");
 echo.onclick();
 assert.ok(run("decks.pyramid.layers[0].echoFx"));
 assert.equal(run("decks.pyramid.layers[0].muted"),true,"echo-out retires the original layer while tail rings");
 assert.equal(run("rhythmAudioEnabled"),true,"browser rhythm never recorded or processed");
 run('removeSongLayer("pyramid","piano")');
 assert.equal(run("decks.pyramid.layers.length"),0);
});

test("native AI drum lane records real audio, stays separate from browser rhythm, and can replay",async()=>{
 const {run,get,env,calls}=rig();await run("startStop()");
 assert.match(file,/#jazzDrumDeck\{display:block\}/);
 run("aiNativeReady=true");calls.decodedFrames=7*48000;
 const seen=[];
 env.fetch=async(url,opts)=>{
  const op=String(url).split("/").pop();
  if(opts?.body)seen.push([op,JSON.parse(opts.body)]);
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"drum-take"})};
  if(op==="capture-stop")return {ok:true,json:async()=>({ready:true,frames:7*48000,peak:.3,audio_url:"/api/ai/capture/drum-take"})};
  if(String(url)==="/api/ai/capture/drum-take")return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("drums","drums")');
 assert.equal(run("nativeTake.role"),"drums");
 assert.ok(seen.some(([op,v])=>op==="drum-mix"&&v.value===1));
 assert.ok(seen.some(([op,v])=>op==="drums"&&v.value===true));
 assert.equal(calls.screenCaptures,0);
 run("ctx.currentTime=nativeTake.gridStartAt+barDuration()");
 await run("finishNativeInstrumentTake()");
 assert.equal(run("nativeTake"),null);
 assert.equal(run("drumDeck.layers.length"),1);
 assert.equal(run('drumDeck.layers[0].instrumentRole'),"drums");
 assert.ok(run("drumDeck.layers[0].source"));
 assert.equal(get("nativeDrumClips").children.length,1);
 assert.equal(run('drumDeck.bus.gain.value'),1);
 assert.equal(run("rhythmAudioEnabled"),true);
 await run('toggleNativeSavedLoop("drums","drums")');
 assert.equal(run('drumDeck.layers[0].gain.gain.value'),0);
 await run('toggleNativeSavedLoop("drums","drums")');
 assert.ok(run('drumDeck.layers[0].gain.gain.value')>0);
 get("nativeDrumClips").children[0].children.find(x=>x.textContent==="×").onclick();
 assert.equal(run("drumDeck.layers.length"),0);
});

test("all PCM audio uses the same phase and endpoints meet without clicks",async()=>{
 const {run}=rig();await run("startStop()");
 const shift=run('(()=>{const b=ctx.createBuffer(1,1000,1000);const p=new Float32Array(1000);p[50]=.7;const moved=writeAlignedLoopAudio(b,[p],.25,0);return {moved,note:b.getChannelData(0)[300],wrong:b.getChannelData(0)[50],edges:[b.getChannelData(0)[0],b.getChannelData(0)[999]]};})()');
 assert.equal(shift.moved,250);
 assert.ok(Math.abs(shift.note-.7)<1e-6);
 assert.equal(shift.wrong,0);
 assert.ok(Math.abs(shift.edges[0]-shift.edges[1])<1e-7);
 const fixed=run('(()=>{const b=ctx.createBuffer(1,1200,1000);const p=new Float32Array(1200);p[0]=1;p[1199]=-1;writeAlignedLoopAudio(b,[p],0,0);return [b.getChannelData(0)[0],b.getChannelData(0)[1199]];})()');
 assert.ok(Math.abs(fixed[0]-fixed[1])<1e-7);
});
test("slow native WAV handoff preserves audio START phase instead of moving the piano downbeat",async()=>{
 const {run,env,calls}=rig();await run("startStop()");run("aiNativeReady=true");calls.decodedFrames=6*48000;
 env.fetch=async(url)=>{
  const u=String(url),op=u.split("/").pop();
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"slow-piano"})};
  if(op==="capture-stop"){run("ctx.currentTime+=18");return {ok:true,json:async()=>({ready:true,frames:6*48000,peak:.3,audio_url:"/api/ai/capture/slow-piano"})};}
  if(u==="/api/ai/capture/slow-piano")return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("pyramid","chords")');
 const start=run("nativeTake.gridStartAt");
 run("ctx.currentTime=nativeTake.gridStartAt+barDuration()");
 await run("finishNativeInstrumentTake()");
 const period=run("rhythmBarSteps()*tickSeconds()");
 assert.ok(Math.abs(run("decks.pyramid.pedalPeriodSeconds")-period)<1/48000);
 assert.ok(Math.abs(run('loopMasterOrigin("pyramid")')-start)<.001);
 const layer=run("decks.pyramid.layers[0]");
 assert.ok(layer.source.loop);
 assert.ok(layer.source.startOffset>=0&&layer.source.startOffset<period,"WAV delay resumes at master phase, not drifting free-running time");
});

test("Scarlett overdub stays anchored to the first phrase",async()=>{
 const {run,calls}=rig();await run("startStop()");
 run("decks.pyramid.locked=true;decks.pyramid.anchorStep=3;decks.pyramid.lengthSteps=16");
 await run('voiceLoop("pyramid")');
 const frames=run("recording.processor.opts.processorOptions.frames");
 calls.worklet.port.onmessage({data:{type:"complete",data:new Float32Array(frames).fill(.1),frames,peak:.1,hot:0,missing:0}});
 assert.equal(run("decks.pyramid.layers[0].loopOriginStep"),3);
 assert.equal(run("decks.pyramid.layers[0].buffer.length"),frames);
});

test("BOSS pedal: DONE plays piano sample zero indefinitely without another tap",async()=>{
 const {run,get,env,calls}=rig();await run("startStop()");
 run("aiNativeReady=true");calls.decodedFrames=6*48000;
 const host=[];
 env.fetch=async(url,opts)=>{
  const u=String(url),op=u.split("/").pop();
  if(opts?.body)host.push({op,data:JSON.parse(opts.body)});
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"first-piano"})};
  if(op==="capture-stop")return {ok:true,json:async()=>({ready:true,frames:6*48000,peak:.4,audio_url:"/api/ai/capture/first-piano"})};
  if(u==="/api/ai/capture/first-piano")return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("pyramid","chords")');
 const start=run("nativeTake.gridStartAt");
 run("ctx.currentTime=nativeTake.gridStartAt+barDuration()");
 await run("finishNativeInstrumentTake()");
 assert.equal(run("nativeTake"),null);
 assert.equal(run("decks.pyramid.layers.length"),1);
 assert.equal(run("decks.pyramid.lengthSteps"),8);
 assert.ok(Math.abs(run("decks.pyramid.pedalPeriodSeconds")-run("barDuration()"))<1/48000);
 assert.ok(Math.abs(run('loopMasterOrigin("pyramid")')-start)<.001);
 assert.equal(run("decks.pyramid.layers[0].source.loop"),true);
 assert.equal(run("decks.pyramid.layers[0].paused"),false);
 assert.equal(run("decks.pyramid.loopEnabled"),true);
 assert.match(get("nativeStatus-pyramid-chords").textContent,/BARS.*WAV HANDOFF/);
 assert.match(get("nativeResume-pyramid-chords").textContent,/STOP SAVED/);
 const source=run("decks.pyramid.layers[0].source");
 await run('toggleNativeSavedLoop("pyramid","chords")');
 assert.equal(run("decks.pyramid.layers[0].gain.gain.value"),0);
 await run('toggleNativeSavedLoop("pyramid","chords")');
 assert.equal(run("decks.pyramid.layers[0].source"),source);
 assert.equal(host.filter(x=>x.op==="capture-start").length,1);
});

test("a full-length overdub can still match first piano duration and stay audible",async()=>{
 const {run,env,calls,get}=rig();await run("startStop()");
 run("aiNativeReady=true");calls.decodedFrames=8*48000;
 let number=0;const lengths=[];
 env.fetch=async(url,opts)=>{
  const u=String(url),op=u.split("/").pop();
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start"){lengths.push(JSON.parse(opts.body).seconds);return {ok:true,json:async()=>({capture_id:"take-"+(++number)})};}
  if(op==="capture-stop")return {ok:true,json:async()=>({ready:true,frames:8*48000,peak:.4,audio_url:"/api/ai/capture/"+JSON.parse(opts.body).id})};
  if(u.startsWith("/api/ai/capture/"))return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("pyramid","chords")');
 run("ctx.currentTime=nativeTake.gridStartAt+barDuration()");
 await run("finishNativeInstrumentTake()");
 const period=run("decks.pyramid.pedalPeriodSeconds");
 run("ctx.currentTime+=.3");await run('startNativeInstrumentTake("pyramid","lead")');
 assert.ok(lengths[1]>=period*2,
  "native overdub capture includes full period after waiting for the existing downbeat");
 run("ctx.currentTime=nativeTake.gridStartAt+decks.pyramid.pedalPeriodSeconds");await run("finishNativeInstrumentTake()");
 assert.equal(run("decks.pyramid.layers.length"),2);
 assert.equal(run("decks.pyramid.layers[0].source.loop"),true);
 assert.equal(run("decks.pyramid.layers[1].source.loop"),true);
 assert.ok(Math.abs(run("decks.pyramid.layers[1].buffer.duration")-period)<1/48000);
 assert.equal(run("decks.pyramid.layers[1].pedalAligned"),true);
 assert.match(get("nativeResume-pyramid-lead").textContent,/STOP SAVED/);
});

test("voice DONE automatically begins endlessly repeating its first PCM phrase",async()=>{
 const {run,calls,get}=rig();await run("startStop()");
 await run('voiceLoop("pyramid")');
 const frames=run("recording.processor.opts.processorOptions.frames");
 run("recording.actualFrames=4*48000;recording.actualSteps=16;ctx.currentTime=recording.startAt+4");
 calls.worklet.port.onmessage({data:{type:"complete",data:new Float32Array(frames).fill(.12),frames,peak:.12,hot:0,missing:0}});
 const layer=run("decks.pyramid.layers[0]");
 assert.equal(layer.source.loop,true);
 assert.ok(layer.source.startOffset>=0&&layer.source.startOffset<layer.buffer.duration);
 assert.equal(layer.paused,false);
 assert.ok(layer.gain.gain.value>0);
 assert.equal(run("decks.pyramid.pedalPeriodSeconds"),layer.buffer.duration);
 assert.match(get("loopToggle-pyramid").textContent,/STOP LOOP/);
});

test("Pyramid Orbit keeps the original track and opens two additional real audio loop boxes",()=>{
 for(const id of ["nativeRecord-pyramid-chords","nativeRecord-pyramid-lead",
                  "nativeRecord-pyramid-textureLow","nativeResume-pyramid-textureLow",
                  "nativeClips-pyramid-textureLow","nativeRecord-pyramid-textureHigh",
                  "nativeResume-pyramid-textureHigh","nativeClips-pyramid-textureHigh",
                  "voiceClips-pyramid","nativeRecord-drums-drums","legacyTrackTwo"]){
  assert.match(file,new RegExp('id="'+id+'"'));
 }
 assert.match(file,/F♯ → Gmaj7 → A6 → F♯/);
 assert.match(file,/LOW CELLO \/ HARMONIUM/);
 assert.match(file,/GLASS BELLS \/ HARP/);
 assert.match(file,/ARCHIVED TRACK 02/);
 assert.match(file,/no Fishes chord progression/i);
 assert.match(javascript,/function nativeTextureMix\(\)/);
});
test("cello and glass prompt recordings become two independently removable Pyramid layers, never a second song",async()=>{
 const {run,get,env,calls}=rig();await run("startStop()");
 run("aiNativeReady=true");
 run('decks.pyramid.locked=true;decks.pyramid.anchorStep=0;decks.pyramid.lengthSteps=8;decks.pyramid.layers.push({id:"master-piano",kind:"printed",instrumentRole:"chords",buffer:ctx.createBuffer(1,96000,48000),level:.8,muted:false});startLoopAudio("pyramid",decks.pyramid.layers[0]);renderClips("pyramid")');
 const originalSource=run("decks.pyramid.layers[0].source");
 const originalBuffer=run("decks.pyramid.layers[0].buffer");
 const commands=[];let n=0;
 env.fetch=async(url,opts)=>{
  const u=String(url),op=u.split("/").pop();
  if(opts?.body)commands.push({op,payload:JSON.parse(opts.body)});
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"orbit-"+(++n)})};
  if(op==="capture-stop")return {ok:true,json:async()=>({ready:true,frames:96000,peak:.4,audio_url:"/api/ai/capture/"+JSON.parse(opts.body).id})};
  if(u.startsWith("/api/ai/capture/"))return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  return {ok:true,json:async()=>({})};
 };
 for(const role of ["textureLow","textureHigh"]){
  await run('startNativeInstrumentTake("pyramid",'+JSON.stringify(role)+')');
  assert.equal(run("nativeTake.which"),"pyramid");
  assert.equal(run("nativeTake.role"),role);
  assert.equal(run("nativeTake.first"),false);
  run("ctx.currentTime=nativeTake.gridStartAt+3.1*tickSeconds()");
  await run("finishNativeInstrumentTake()");
  assert.equal(run("nativeTake"),null);
  assert.equal(run("decks.pyramid.layers.at(-1).instrumentRole"),role);
  assert.equal(run("decks.pyramid.layers.at(-1).kind"),"printed");
  assert.equal(run("decks.fishes.layers.length"),0,"never record into old second song");
  assert.equal(get("nativeClips-pyramid-"+role).children.length,1);
  assert.match(get("nativeResume-pyramid-"+role).textContent,/STOP SAVED/);
 }
 assert.equal(run("decks.pyramid.layers.length"),3);
 assert.equal(run("decks.pyramid.layers[0].source"),originalSource,"original playing source is unchanged");
 assert.equal(run("decks.pyramid.layers[0].buffer"),originalBuffer,"original PCM was not edited");
 assert.ok(commands.some(x=>x.op==="lead-mix"&&x.payload.scene==="fishes"&&x.payload.value===0));
 assert.ok(commands.some(x=>x.op==="lead-mix"&&x.payload.scene==="fishes"&&x.payload.value===1));
 assert.ok(commands.some(x=>x.op==="mix"&&x.payload.value===1));
 assert.equal(get("mix").value,"0","global Pyramid crossfader remains untouched");
 assert.equal(calls.screenCaptures,0);
 get("nativeClips-pyramid-textureLow").children[0].children.find(x=>x.textContent==="×").onclick();
 assert.equal(run('decks.pyramid.layers.filter(l=>l.instrumentRole==="textureLow").length'),0);
 assert.equal(run('decks.pyramid.layers.filter(l=>l.instrumentRole==="textureHigh").length'),1);
 assert.equal(run("decks.pyramid.layers[0].buffer"),originalBuffer);
});
test("Film Club low cello/harmonium uses bass-octave F-sharp without shifting original piano",async()=>{
 const {run,env}=rig();await run("startStop()");run("aiNativeReady=true");
 const commands=[];
 env.fetch=async(url,opts)=>{
   if(opts?.body)commands.push({op:String(url).split("/").pop(),args:JSON.parse(opts.body)});
   return {ok:true,json:async()=>({})};
 };
 // Futureproof stays on the original voicing unless the Film-only script opts in.
 await run('selectNativeLane("pyramid","textureLow")');
 run('beginChord("pyramid",0,"key:futureproof")');
 for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(commands.filter(x=>x.op==="note").map(x=>x.args.note).slice(-4),
   [54,58,61,66]);
 run('endChord("key:futureproof")');
 await run("aiCommandQueue");

 // The Film view opts in, lowering cello by a full octave for live/PCM takes.
 run("window.suzyFilmClubLowCello=true");
 commands.length=0;
 run('beginChord("pyramid",0,"key:film-cello")');
 for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(commands.filter(x=>x.op==="note").map(x=>x.args.note).slice(-4),
   [42,46,49,54],"same harmonic intervals rooted at F sharp 2");
 run('endChord("key:film-cello")');await run("aiCommandQueue");
 assert.ok(commands.filter(x=>x.op==="note-off").some(x=>x.args.note===42));

 // Chord pads and keyboard use the same low-register option in Film Club.
 commands.length=0;
 run('beginLaneHarmony("pyramid","textureLow","pyramid",0,"pad:cello")');
 for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
 const low=commands.filter(x=>x.op==="chord").at(-1);
 assert.equal(low.args.octave,-12);
 assert.equal(low.args.harmony,"pyramid");
 run('endLaneHarmony("pad:cello")');await run("aiCommandQueue");
 await run('selectNativeLane("pyramid","chords")');
 commands.length=0;
 run('beginLaneHarmony("pyramid","chords","pyramid",0,"pad:piano")');
 for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
 const piano=commands.filter(x=>x.op==="chord").at(-1);
 assert.equal(piano.args.octave,undefined,"piano register must remain unchanged");
 run('endLaneHarmony("pad:piano")');await run("aiCommandQueue");
});

test("Pyramid pads steer selected cello and glass prompts with exact F-sharp, Gmaj7, A6 MIDI notes",async()=>{
 const {run,env}=rig();await run("startStop()");run("aiNativeReady=true");
 const commands=[];
 env.fetch=async(url,opts)=>{
  const u=String(url),op=u.split("/").pop();
  if(opts?.body)commands.push({op,payload:JSON.parse(opts.body)});
  return {ok:true,json:async()=>({})};
 };
 await run('selectNativeLane("pyramid","textureHigh")');
 assert.equal(run("activePyramidTextureRole"),"textureHigh");
 assert.equal(run("aiScene"),"fishes");
 assert.equal(run("scene"),"pyramid","the original keyboard is still the Pyramid keyboard");
 run('beginChord("pyramid",0,"key:orbit")');
 for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
 const notes=commands.filter(x=>x.op==="note").map(x=>x.payload.note);
 assert.deepEqual(notes.slice(-4),[54,58,61,66],"F sharp chord is sent exactly, not Fishes Em7");
 assert.ok(!commands.some(x=>x.op==="chord"),"old Fishes chord presets never sneak into a new texture");
 run('endChord("key:orbit")');
 for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.ok(commands.filter(x=>x.op==="note-off").length>=4,"no stuck chord notes after release");
 await run('selectNativeLane("pyramid","chords")');
 assert.equal(run("activePyramidTextureRole"),null);
 assert.equal(run("aiScene"),"pyramid");
});

test("first Magenta jazz drum recording behaves as an endless free-running BOSS pedal",async()=>{
 const {run,get,env,calls}=rig();await run("startStop()");
 run("aiNativeReady=true");calls.decodedFrames=7*48000;
 env.fetch=async(url)=>{
  const u=String(url),op=u.split("/").pop();
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"first-ai-drums"})};
  if(op==="capture-stop")return {ok:true,json:async()=>({ready:true,frames:7*48000,peak:.25,audio_url:"/api/ai/capture/first-ai-drums"})};
  if(u==="/api/ai/capture/first-ai-drums")return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("drums","drums")');
 assert.equal(run("nativeTake.first"),true);
 const grid=run("nativeTake.gridStartAt");
 run("ctx.currentTime=nativeTake.gridStartAt+barDuration()");
 await run("finishNativeInstrumentTake()");
 assert.equal(run("drumDeck.lengthSteps"),8);
 assert.ok(Math.abs(run("drumDeck.pedalPeriodSeconds")-run("barDuration()"))<1/48000);
 assert.ok(Math.abs(run('loopMasterOrigin("drums")')-grid)<.001);
 assert.equal(run("drumDeck.layers[0].source.loop"),true);
 assert.match(get("nativeResume-drums-drums").textContent,/STOP SAVED/);
});

test("jazz drums have four chord-style pads, keys 1–4, and no redundant SELECT SOUND controls",()=>{
 const {drumPads}=rig();
 assert.match(file,/id="nativeDrumPads"/);
 for(const [i,description] of ["kick","snare","closed hat","ride"].entries()){
  assert.match(file,new RegExp('data-drum="'+i+'"'));
  assert.match(file,new RegExp('Key '+(i+1)+', '+description));
 }
 assert.equal(drumPads.length,4);
 assert.match(file,/id="nativeRecord-drums-drums"/);
 assert.match(file,/id="nativeResume-drums-drums"/);
 assert.doesNotMatch(file,/id="nativePlay-/);
 for(const role of ["chords","lead","textureLow","textureHigh"])
  assert.match(file,new RegExp('id="nativeRecord-pyramid-'+role+'"'));
 assert.match(file,/Press PLAY RHYTHM/);
});
test("keys 1–4 activate preset Magenta drums and send actual MIDI note-on/off without touching Pyramid loops",async()=>{
 const {run,get,env,emit}=rig();await run("startStop()");
 run("aiNativeReady=true");
 run('decks.pyramid.locked=true;decks.pyramid.layers.push({id:"magic-piano",kind:"printed",instrumentRole:"chords",buffer:ctx.createBuffer(1,48000,48000),level:.8,muted:false});startLoopAudio("pyramid",decks.pyramid.layers[0])');
 const pianoSource=run("decks.pyramid.layers[0].source");
 const requests=[];
 env.fetch=async (url,opts)=>{if(opts?.body)requests.push({op:String(url).split("/").pop(),args:JSON.parse(opts.body)});return {ok:true,json:async()=>({})}};
 for(const [i,note] of [36,38,42,51].entries()){
  const k=String(i+1);
  emit("keydown",k);
  for(let n=0;n<12;n++)await new Promise(resolve=>setImmediate(resolve));
  await run("aiCommandQueue");
  assert.ok(requests.some(x=>x.op==="note"&&x.args.note===note),"drum pad "+k+" sends native MIDI "+note);
  emit("keyup",k);
  for(let n=0;n<8;n++)await new Promise(resolve=>setImmediate(resolve));
  await run("aiCommandQueue");
  assert.ok(requests.some(x=>x.op==="note-off"&&x.args.note===note),"drum pad "+k+" releases its MIDI");
 }
 assert.ok(requests.some(x=>x.op==="drums"&&x.args.value===true),"prompt activated automatically");
 assert.ok(requests.some(x=>x.op==="drum-mix"&&x.args.value===1));
 assert.equal(run("activeNativeLane"),"drums:drums");
 assert.equal(run("decks.pyramid.layers.length"),1);
 assert.equal(run("decks.pyramid.layers[0].source"),pianoSource,"drum performance never rewinds recorded piano");
 assert.equal(run("drumDeck.layers.length"),0,"playing pads alone does not create a take");
 assert.match(get("nativeStatus-drums-drums").textContent,/JAZZ DRUM PAD/);
});
test("drum pad shortcuts do not hijack typing or existing Pyramid Z/X/C/V key chords",async()=>{
 const {run,env,emit}=rig();await run("startStop()");run("aiNativeReady=true");
 const calls=[];
 env.fetch=async(url,opts)=>{if(opts?.body)calls.push({op:String(url).split("/").pop(),data:JSON.parse(opts.body)});return {ok:true,json:async()=>({})}};
 emit("keydown","1","TEXTAREA");
 for(let i=0;i<6;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.filter(x=>x.op==="note").length,0);
 emit("keydown","z");
 assert.equal(run('heldKeys.has("key:z")'),true,"Pyramid chord shortcuts remain playable");
 emit("keyup","z");
 assert.equal(run('heldKeys.has("key:z")'),false);
 assert.equal(run("drumDeck.layers.length"),0);
});
test("native piano arming is visible and a fast second click cannot start an overlapping capture",async()=>{
 const {run,env,get}=rig();await run("startStop()");run("aiNativeReady=true");
 let releaseStatus;
 const statusGate=new Promise(resolve=>{releaseStatus=resolve});
 let captureStarts=0;
 env.fetch=async url=>{
  const op=String(url).split("/").pop();
  if(op==="status"){await statusGate;return {ok:true,json:async()=>({native_loop_capture_supported:true})};}
  if(op==="capture-start"){captureStarts++;return {ok:true,json:async()=>({capture_id:"armed-once"})};}
  return {ok:true,json:async()=>({})};
 };
 const pending=run('startNativeInstrumentTake("pyramid","chords")');
 assert.equal(run("nativeTakeArming.which"),"pyramid");
 assert.equal(get("nativeRecord-pyramid-chords").disabled,true);
 assert.match(get("nativeRecord-pyramid-chords").textContent,/PREPARING NATIVE AUDIO/);
 assert.match(get("nativeStatus-pyramid-chords").textContent,/audio is not recording yet/);
 await run('startNativeInstrumentTake("pyramid","chords")');
 assert.equal(captureStarts,0,"no capture-start before Magenta setup acknowledgement");
 releaseStatus();await pending;
 assert.equal(captureStarts,1,"one actual native capture after both quick clicks");
 assert.equal(run("nativeTakeArming"),null);
 assert.equal(run("nativeTake.role"),"chords");
 assert.equal(get("nativeRecord-pyramid-chords").disabled,false);
 assert.match(get("nativeRecord-pyramid-chords").textContent,/DONE → LOOP/);
});
test("failed native preparation restores the piano record control for retry",async()=>{
 const {run,env,get}=rig();await run("startStop()");run("aiNativeReady=true");
 env.fetch=async()=>({ok:true,json:async()=>({native_loop_capture_supported:false})});
 await run('startNativeInstrumentTake("pyramid","chords")');
 assert.equal(run("nativeTakeArming"),null);
 assert.equal(run("nativeTake"),null);
 assert.equal(get("nativeRecord-pyramid-chords").disabled,false);
 assert.match(get("nativeStatus-pyramid-chords").textContent,/NOT RECORDING/);
});
test("RECORD TAKE still auto-selects the instrument prompt after removing manual select buttons",async()=>{
 const {run,env,get,calls}=rig();await run("startStop()");run("aiNativeReady=true");
 calls.decodedFrames=8*48000;
 const commands=[];
 env.fetch=async(url,opts)=>{
  const op=String(url).split("/").pop();
  if(opts?.body)commands.push({op,args:JSON.parse(opts.body)});
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"auto-piano"})};
  if(op==="capture-stop")return {ok:true,json:async()=>({ready:true,frames:8*48000,peak:.5,audio_url:"/api/ai/capture/auto-piano"})};
  if(String(url)==="/api/ai/capture/auto-piano")return {ok:true,arrayBuffer:async()=>new ArrayBuffer(44)};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("pyramid","chords")');
 assert.ok(commands.some(x=>x.op==="scene"&&x.args.scene==="pyramid"));
 assert.ok(commands.some(x=>x.op==="lead-mix"&&x.args.scene==="pyramid"&&x.args.value===0));
 assert.equal(run("nativeTake.role"),"chords");
 run("ctx.currentTime=nativeTake.gridStartAt+barDuration()");
 await run("finishNativeInstrumentTake()");
 assert.equal(run("decks.pyramid.layers.length"),1);
 assert.equal(run("decks.pyramid.layers[0].source.loop"),true);
 assert.match(get("nativeStatus-pyramid-chords").textContent,/WAV HANDOFF \(FALLBACK\)/);
});

test("native first loop uses next performed tick, not WAV duration or stop latency",async()=>{
 const {run,env,calls}=rig();await run("startStop()");run("aiNativeReady=true");
 calls.decodedFrames=7*48000;
 env.fetch=async(url)=>{
  const u=String(url),op=u.split("/").pop();
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"native-frames"})};
  if(op==="capture-stop")return {ok:true,json:async()=>({ready:true,frames:7*48000,rate:48000,peak:.5,audio_url:"/api/ai/capture/native-frames"})};
  if(u==="/api/ai/capture/native-frames")return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("pyramid","chords")');
 const start=run("nativeTake.gridStartAt");
 run("ctx.currentTime=nativeTake.gridStartAt+barDuration()+.12");
 await run("finishNativeInstrumentTake()");
 assert.ok(Math.abs(run("decks.pyramid.pedalPeriodSeconds")-run("9*tickSeconds()"))<1/48000,
  "an eighth tick after DONE sets the period, not native WAV duration or network completion");
 assert.equal(run("decks.pyramid.lengthSteps"),9,"do not delay to another full bar");
 assert.ok(Math.abs(run('loopMasterOrigin("pyramid")')-start)<.001);
 const l=run("decks.pyramid.layers[0]");
 assert.ok(l.source.startOffset>=0&&l.source.startOffset<run("9*tickSeconds()"));
});

test("drum take inherits piano's exact 3.7s pedal period and phase rather than starting a second loop clock",async()=>{
 const {run,env,calls}=rig();await run("startStop()");run("aiNativeReady=true");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=13;decks.pyramid.anchorStep=3;decks.pyramid.pedalPeriodSeconds=3.7;decks.pyramid.pedalOriginOffsetSeconds=1.1');
 assert.equal(run("drumDeck.locked"),false);
 calls.decodedFrames=4*48000;
 env.fetch=async(url,opts)=>{
  const op=String(url).split("/").pop();
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"phase-drums"})};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("drums","drums")');
 assert.equal(run("nativeTake.first"),false,"already recorded piano is the pedal master");
 assert.equal(run("drumDeck.pedalPeriodSeconds"),3.7);
 assert.equal(run("drumDeck.pedalOriginOffsetSeconds"),1.1);
 assert.equal(run("drumDeck.anchorStep"),3);
 assert.ok(run("nativeTake.seconds")>=7.4,"host stores pre-roll plus original 3.7s period");
});
test("vocal first phrase begins immediately and DONE establishes an unquantized PCM period",async()=>{
 const {run,calls,get}=rig();await run("startStop()");
 await run('voiceLoop("pyramid")');
 const start=run("recording.startAt");
 assert.ok(Math.abs(start-run("gridTimeAt(ctx.currentTime,.08)"))<.001);
 run("updatePedalClock()");
 assert.match(get("pedalClockCue").textContent,/VOICE.*GO!/);
 run("ctx.currentTime=recording.startAt+1.234");
 await run('voiceLoop("pyramid")');
 assert.equal(run("recording.finishQueued"),true);
 assert.equal(calls.workletMessage.frames,Math.round(1.234*48000));
 const frames=run("recording.frames");
 calls.worklet.port.onmessage({data:{type:"complete",data:new Float32Array(frames),frames:calls.workletMessage.frames,peak:.1,hot:0,missing:0}});
 assert.ok(Math.abs(run("decks.pyramid.pedalPeriodSeconds")-run("barDuration()"))<1/48000);
 assert.ok(Math.abs(run('loopMasterOrigin("pyramid")')-start)<.001);
 assert.equal(run("decks.pyramid.layers[0].source.loop"),true);
});

test("drums recorded first become the precise master for an immediate Scarlett vocal layer",async()=>{
 const {run}=rig();await run("startStop()");
 run('drumDeck.locked=true;drumDeck.lengthSteps=15;drumDeck.anchorStep=4;drumDeck.pedalPeriodSeconds=3.71;drumDeck.pedalOriginOffsetSeconds=.85');
 await run('voiceLoop("pyramid")');
 assert.equal(run("recording.first"),false);
 assert.equal(run("decks.pyramid.locked"),true);
 assert.equal(run("decks.pyramid.pedalPeriodSeconds"),3.71);
 assert.equal(run("decks.pyramid.pedalOriginOffsetSeconds"),.85);
 assert.equal(run("recording.frames"),Math.round(3.71*48000));
 assert.ok(Math.abs(run("recording.startAt-gridTimeAt(ctx.currentTime,.08)"))<.001);
});

test("vocal loop effects return through an isolated limited wet bus, not the main echo send",async()=>{
 const {run}=rig();await run("startStop()");
 run('decks.pyramid.layers.push({id:"safety-voice",kind:"vocal",buffer:ctx.createBuffer(1,96000,48000),muted:false,level:.65})');
 run('startLoopAudio("pyramid",decks.pyramid.layers[0])');
 assert.equal(run('layerFxReturnBus("pyramid",decks.pyramid.layers[0])'),run("decks.pyramid.voiceFxBus"));
 assert.notEqual(run('layerFxReturnBus("pyramid",decks.pyramid.layers[0])'),run("decks.pyramid.voiceBus"));
 assert.ok(run("decks.pyramid.voiceFxSafety"),"the wet-only return has an independent compressor");
 run('toggleLayerWash("pyramid",decks.pyramid.layers[0])');
 assert.equal(run("decks.pyramid.layers[0].washFx.output.gain.value"),.24);
 assert.equal(run("decks.pyramid.layers[0].washFx.feedbacks[0].gain.value"),.65);
 assert.match(javascript,/output\.connect\(layerFxReturnBus\(which,layer\)\)/);
 assert.match(javascript,/tone\.connect\(output\);output\.connect\(layerFxReturnBus\(which,layer\)\)/);
});
test("emergency KILL VOCAL FX stops reverb, echo, browser monitor and recording but preserves piano",async()=>{
 const {run,get}=rig();await run("startStop()");
 await run("toggleVoiceMonitor()");
 run('decks.pyramid.locked=true;decks.pyramid.layers.push({id:"piano-foundation",kind:"printed",instrumentRole:"chords",buffer:ctx.createBuffer(1,96000,48000),level:.8,muted:false})');
 run('decks.pyramid.layers.push({id:"vocal-layer",kind:"vocal",buffer:ctx.createBuffer(1,96000,48000),level:.65,muted:false})');
 run('startLoopAudio("pyramid",decks.pyramid.layers[0]);startLoopAudio("pyramid",decks.pyramid.layers[1])');
 run('toggleLayerWash("pyramid",decks.pyramid.layers[1])');
 get("vocalEchoMode").value="quarter";get("vocalEchoLevel").value="30";get("vocalEchoFeedback").value="48";
 run("updateVoiceEcho()");
 assert.ok(run("decks.pyramid.layers[1].washFx"));
 const piano=run("decks.pyramid.layers[0].source");
 get("vocalFxPanic").onclick();
 assert.equal(run("monitoringVoice"),false);
 assert.equal(run("decks.pyramid.layers.length"),2,"no saved audio is lost");
 assert.equal(run("decks.pyramid.layers[0].muted"),false,"piano remains audible");
 assert.equal(run("decks.pyramid.layers[0].source"),piano);
 assert.equal(run("decks.pyramid.layers[1].muted"),true);
 assert.equal(run("decks.pyramid.layers[1].washFx"),null);
 assert.equal(run("decks.pyramid.layers[1].gain.gain.value"),0);
 assert.equal(run("vocalEchoWet.gain.value"),0);
 assert.equal(run("vocalEchoFeedbackNode.gain.value"),0);
 assert.equal(get("vocalEchoMode").value,"off");
 assert.equal(run("stageStarted"),true);
 assert.match(get("monitorStatus").textContent,/KILLED/);
});
test("stopping or muting a saved loop kills its independent feedback tail",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.layers.push({id:"voice-for-stop",kind:"vocal",buffer:ctx.createBuffer(1,96000,48000),level:.65,muted:false})');
 run('startLoopAudio("pyramid",decks.pyramid.layers[0])');
 run('toggleLayerWash("pyramid",decks.pyramid.layers[0])');
 assert.ok(run("decks.pyramid.layers[0].washFx"));
 await run('toggleLoop("pyramid")');
 assert.equal(run("decks.pyramid.layers[0].washFx"),null,"STOP LOOP actually stops held effect");
 await run('toggleLoop("pyramid")');
 run('toggleLayerWash("pyramid",decks.pyramid.layers[0])');
 const voiceClip=get("voiceClips-pyramid").children[0];
 voiceClip.children.find(x=>x.textContent==="MUTE").onclick();
 assert.equal(run("decks.pyramid.layers[0].washFx"),null,"MUTE shuts off the FX feedback");
});
test("rapid vocal record clicks cannot create two worklets or two hidden captures",async()=>{
 const {run,calls}=rig();await run("startStop()");
 const one=run('voiceLoop("pyramid")');
 const two=run('voiceLoop("pyramid")');
 await Promise.all([one,two]);
 assert.equal(run("recording.kind"),"vocal");
 assert.equal(calls.workletCount,1);
 assert.equal(run("vocalArming"),null);
});
test("panic during async microphone preparation prevents a hidden recording",async()=>{
 const {run,env,get,calls}=rig();await run("startStop()");
 let release;
 env.hostGate=new Promise(resolve=>{release=resolve});
 run('ctx.audioWorklet.addModule=()=>{hostGateStarted=true;return hostGate;}');
 env.hostGateStarted=false;
 const pending=run('voiceLoop("pyramid")');
 for(let i=0;i<12&&!env.hostGateStarted;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(env.hostGateStarted,true,"input setup should be in progress");
 get("vocalFxPanic").onclick();
 release();
 await pending;
 assert.equal(run("recording"),null);
 assert.equal(run("vocalArming"),null);
 assert.equal(calls.workletCount||0,0,"panic must prevent late worklet creation");
});

test("KILL VOCAL FX cancels asynchronous MONITOR VOICE before the mic opens",async()=>{
 const {run,env,get}=rig();await run("startStop()");
 const original=env.navigator.mediaDevices.enumerateDevices;
 let release,entered=false;
 const gate=new Promise(resolve=>{release=resolve});
 env.navigator.mediaDevices.enumerateDevices=async()=>{entered=true;await gate;return original();};
 const pending=run("toggleVoiceMonitor()");
 for(let i=0;i<12&&!entered;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(entered,true,"monitor request should be waiting for device enumeration");
 get("vocalFxPanic").onclick();
 release();
 await pending;
 assert.equal(run("monitoringVoice"),false);
 assert.equal(run("monitorSource"),null);
 assert.equal(run("monitorPreparing"),null);
 assert.match(get("monitorStatus").textContent,/KILLED/);
});

test("the shared beat-one cue and pre-roll trim prevent piano drift after many repeats",async()=>{
 const {run,get}=rig();await run("startStop()");
 assert.match(get("pedalClockState").textContent,/BEAT|WAITING/);
 run("updatePedalClock()");
 assert.match(get("pedalClockState").textContent,/BEAT 1/);
 assert.match(file,/id="pedalBeat1"/);
 assert.match(file,/id="pedalClockCue"/);
 const check=run('(()=>{const b=ctx.createBuffer(1,1000,1000),audio=new Float32Array(1400);audio[20]=1;audio[300]=.8;writeFirstGridLoop(b,[audio],0,.2);return {early:b.getChannelData(0)[0],note:b.getChannelData(0)[100],duration:b.duration}})()');
 assert.equal(check.early,0,"pre-downbeat samples never wrap into the loop");
 assert.ok(Math.abs(check.note-.8)<.001,"first on-beat sample keeps its original phase");
 assert.equal(check.duration,1);
 const bar=run("barDuration()");
 assert.equal(run("phraseGridSteps(1,1+barDuration()*2.03)"),16);
 assert.equal(run("phraseGridSteps(1,1+barDuration()*.97)"),8);
 assert.equal(run("phraseGridSteps(1,1+barDuration()*3.91)"),32);
});
test("beat cue and native first captures share the same green musical bar origin",async()=>{
 const {run,get,env,calls}=rig();await run("startStop()");run("aiNativeReady=true");
 calls.decodedFrames=10*48000;
 env.fetch=async(url)=>{
  const op=String(url).split("/").pop();
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"grid-native"})};
  if(op==="capture-stop")return {ok:true,json:async()=>({ready:true,frames:10*48000,peak:.5,audio_url:"/api/ai/capture/grid-native"})};
  if(String(url)==="/api/ai/capture/grid-native")return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("pyramid","chords")');
 assert.equal(run("nativeTake.gridStartAt"),run("transportEpoch+nativeTake.beginStep*tickSeconds()"));
 assert.equal(run("nativeTake.beginStep%rhythmBarSteps()"),0);
 assert.match(get("nativeStatus-pyramid-chords").textContent,/BEAT 1/);
 run("updatePedalClock()");
 assert.match(get("pedalClockCue").textContent,/GO!.*BEATS/);
 const cue=run("nativeTake.gridStartAt");
 run("ctx.currentTime=nativeTake.gridStartAt+barDuration()*2");
 await run("finishNativeInstrumentTake()");
 assert.equal(run("decks.pyramid.lengthSteps"),16);
 assert.ok(Math.abs(run('loopMasterOrigin("pyramid")')-cue)<.001);
 assert.equal(run("decks.pyramid.layers[0].buffer.length"),run("Math.round(16*tickSeconds()*ctx.sampleRate)"));
});

test("performance cue floats above every instrument panel while scrolling and hides beat five in 4/4",()=>{
 assert.match(file,/\.pedal-clock\{position:fixed;/,"clock must float instead of scrolling out of view");
 assert.match(file,/z-index:3000/,"clock must remain above song and effects panels");
 assert.match(file,/id="pedalCueBig"/,"large count-in/GO marker exists");
 assert.match(file,/\.pedal-beat\[hidden\]\{display:none!important\}/,"4/4 must never show a fifth beat");
 assert.match(file,/@media\(max-width:700px\)/,"clock remains readable on narrow viewports");
});
test("armed native piano has an audible-clock countdown 3 2 1 GO then REC",async()=>{
 const {run,get,env}=rig();await run("startStop()");run("aiNativeReady=true");
 env.fetch=async(url)=>{
  const op=String(url).split("/").pop();
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"cue-take"})};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("pyramid","chords")');
 const start=run("nativeTake.gridStartAt");
 assert.ok(run("nativeTake.gridStartAt-ctx.currentTime")>=run("6*tickSeconds()")-0.01,
  "native piano has at least a three-quarter-note count-in");
 for(const [n,beats] of [[3,3],[2,2],[1,1]]){
  run(`ctx.currentTime=nativeTake.gridStartAt-${beats}*2*tickSeconds()+.001`);
  run("updatePedalClock()");
  assert.equal(get("pedalCueBig").textContent,String(n),"countdown "+n);
  assert.equal(get("pedalClock").dataset.cue,"count");
  assert.match(get("pedalClockCue").textContent,/PIANO|CHORDS/);
 }
 run("ctx.currentTime=nativeTake.gridStartAt+.01;updatePedalClock()");
 assert.equal(get("pedalCueBig").textContent,"GO!");
 assert.equal(get("pedalClock").dataset.cue,"go");
 assert.match(get("pedalClockCue").textContent,/NOW!/);
 run("ctx.currentTime=nativeTake.gridStartAt+2*tickSeconds()+.03;updatePedalClock()");
 assert.equal(get("pedalCueBig").textContent,"● REC");
 assert.equal(get("pedalClock").dataset.cue,"recording");
});
test("voice starts after a visible count-in and matches GO instead of 'armed' forever",async()=>{
 const {run,get}=rig();await run("startStop()");
 await run('voiceLoop("pyramid")');
 const start=run("recording.startAt");
 assert.ok(start-run("ctx.currentTime")>=run("6*tickSeconds()")-.01);
 run("ctx.currentTime=recording.startAt-2*tickSeconds()+.001;updatePedalClock()");
 assert.equal(get("pedalCueBig").textContent,"1");
 assert.match(get("pedalClockCue").textContent,/SING/);
 run("ctx.currentTime=recording.startAt+.01;updatePedalClock()");
 assert.equal(get("pedalCueBig").textContent,"GO!");
 assert.match(get("pedalClockCue").textContent,/SING NOW!/);
 run("ctx.currentTime=recording.startAt+3*tickSeconds();updatePedalClock()");
 assert.equal(get("pedalCueBig").textContent,"● REC");
});
test("MIDI first take never arms on beat two just because next tick was pre-scheduled",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('record("pyramid")');
 const start=run("recording.beginAt");
 assert.equal(start%run("rhythmBarSteps()"),0);
 assert.ok(start>=8);
 run("ctx.currentTime=transportEpoch+recording.beginAt*tickSeconds()+.01;updatePedalClock()");
 assert.equal(get("pedalCueBig").textContent,"GO!");
});

test("native first piano DONE midway through a bar closes a short live-loop phrase",async()=>{
 const {run,env,calls}=rig();await run("startStop()");run("aiNativeReady=true");
 calls.decodedFrames=12*48000;
 const sent=[];
 env.fetch=async(url,opts)=>{
  const op=String(url).split("/").pop();
  if(opts?.body)sent.push({op,...JSON.parse(opts.body)});
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"piano-immediate"})};
  if(op==="capture-stop")return {ok:true,json:async()=>({
   ready:true,frames:12*48000,peak:.4,audio_url:"/api/ai/capture/piano-immediate",
   native_loop_playing:true,native_loop_scheduled_ms:70,
   native_loop_id:"piano-immediate",native_loop_start_mode:"immediate_phase_locked"
  })};
  if(String(url)==="/api/ai/capture/piano-immediate")
   return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("pyramid","chords")');
 const start=run("nativeTake.gridStartAt");
 run("ctx.currentTime=nativeTake.gridStartAt+4.1*tickSeconds()");
 await run("finishNativeInstrumentTake()");
 const stop=sent.find(x=>x.op==="capture-stop");
 assert.ok(stop,"native capture-stop must be invoked");
 assert.equal(run("decks.pyramid.lengthSteps"),5,"first piano loop must NOT pad to eight ticks");
 assert.ok(Math.abs(stop.period_seconds-run("5*tickSeconds()"))<.001);
 assert.equal(run("decks.pyramid.layers[0].nativeLive"),true);
 assert.equal(run("decks.pyramid.layers[0].source"),null,"do not double-play captured native PCM");
 assert.ok(Math.abs(run('loopMasterOrigin("pyramid")')-start)<.001,
  "retain original downbeat origin for future overdubs");
 assert.equal(run("drumMeter"),"4/4","shared drum metre unchanged");
});

test("real Swift memory looping starts native take without duplicate browser AudioBuffer playback",async()=>{
 const {run,env,calls,get}=rig();await run("startStop()");run("aiNativeReady=true");
 calls.decodedFrames=8*48000;
 const commands=[];
 env.fetch=async(url,opts)=>{
  const op=String(url).split("/").pop();
  if(opts?.body)commands.push({op,...JSON.parse(opts.body)});
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true,native_memory_loop_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"00000000-0000-4000-8000-000000000001"})};
  if(op==="capture-stop")return {ok:true,json:async()=>({ready:true,frames:8*48000,peak:.4,
   audio_url:"/api/ai/capture/00000000-0000-4000-8000-000000000001",
   native_loop_playing:true,native_loop_scheduled_ms:50,native_loop_id:"00000000-0000-4000-8000-000000000001"})};
  if(String(url).includes("/api/ai/capture/"))return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("pyramid","chords")');
 run("ctx.currentTime=nativeTake.gridStartAt+barDuration()");
 await run("finishNativeInstrumentTake()");
 const layer=run("decks.pyramid.layers[0]");
 assert.equal(layer.nativeLive,true);
 assert.equal(layer.source,null,"browser must not start a second copy of the live native audio");
 assert.ok(layer.nativeLoopID);
 const sent=commands.find(c=>c.op==="capture-stop");
 assert.equal(sent.live_loop,true);
 assert.ok(sent.preroll_seconds>=0);
 assert.ok(Math.abs(sent.period_seconds-run("barDuration()"))<.001);
 await run("aiCommandQueue");
 assert.ok(commands.some(c=>c.op==="loop-volume"&&c.id===layer.nativeLoopID));
 assert.match(get("nativeStatus-pyramid-chords").textContent,/NATIVE MEMORY REPLAY/);
 await run('toggleNativeSavedLoop("pyramid","chords")');
 await run("aiCommandQueue");
 assert.equal(commands.filter(c=>c.op==="loop-volume").at(-1).value,0);
 run("removeSongLayer('pyramid',decks.pyramid.layers[0].id)");
 await new Promise(resolve=>setImmediate(resolve));
 assert.ok(commands.some(c=>c.op==="loop-remove"&&c.id===layer.nativeLoopID));
});
test("native memory loop survives an unavailable optional WAV download without losing STOP controls",async()=>{
 const {run,env,calls,get}=rig();await run("startStop()");run("aiNativeReady=true");
 env.fetch=async url=>{
  const op=String(url).split("/").pop();
  if(op==="status")return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(op==="capture-start")return {ok:true,json:async()=>({capture_id:"00000000-0000-4000-8000-000000000002"})};
  if(op==="capture-stop")return {ok:true,json:async()=>({ready:true,frames:48000,peak:.2,
    audio_url:"/api/ai/capture/00000000-0000-4000-8000-000000000002",
    native_loop_playing:true,native_loop_id:"00000000-0000-4000-8000-000000000002"})};
  if(String(url).includes("/api/ai/capture/"))return {ok:false,status:503};
  return {ok:true,json:async()=>({})};
 };
 await run('startNativeInstrumentTake("pyramid","chords")');
 run("ctx.currentTime=nativeTake.gridStartAt+barDuration()");
 await run("finishNativeInstrumentTake()");
 const layer=run("decks.pyramid.layers[0]");
 assert.equal(layer.nativeLive,true);
 assert.equal(layer.buffer,null,"PCM export cache is optional, not playback");
 assert.equal(get("nativeResume-pyramid-chords").disabled,false);
 await run('toggleNativeSavedLoop("pyramid","chords")');
 assert.equal(layer.paused,true);
});
test("every Magenta instrument offers both sets of four chords without resetting the selected sound",async()=>{
 const {run,get,env,calls}=rig();await run("startStop()");run("aiNativeReady=true");
 const commands=[];
 env.fetch=async(url,opts)=>{
  if(opts?.body)commands.push({op:String(url).split("/").pop(),args:JSON.parse(opts.body)});
  return {ok:true,json:async()=>({})};
 };
 for(const [which,role] of [["pyramid","chords"],["pyramid","lead"],
  ["pyramid","textureLow"],["pyramid","textureHigh"],["fishes","chords"],["fishes","lead"]]){
  const bank=get("nativeChords-"+which+"-"+role);
  assert.equal(bank.children.length,3,which+" "+role+" has both song rows");
  assert.equal(bank.children[1].children.length,4,"three unique Pyramid pads and one song label");
  assert.equal(bank.children[2].children.length,5,"all four Weird Fishes chords retained");
  for(const [index,label] of ["Z · F♯","X · Gmaj7","C · A6"].entries())
   assert.equal(bank.children[1].children[index+1].textContent,label);
  for(const [index,label] of ["B · Em7","N · F♯m7","M · A",", · Gmaj7"].entries())
   assert.equal(bank.children[2].children[index+1].textContent,label);
 }
 const bank=get("nativeChords-pyramid-lead");
 const fis=bank.children[2].children[2]; // Fishes F sharp minor seventh
 fis.onpointerdown({button:0,preventDefault(){}});
 for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
 const chord=commands.find(c=>c.op==="chord");
 assert.equal(chord?.args.harmony,"fishes");
 assert.equal(chord?.args.index,1);
 assert.equal(run("activeNativeLane"),"pyramid:lead","violin prompt remains selected");
 assert.equal(run("scene"),"pyramid","Weird Fishes harmony must NOT switch the song clock");
 fis.onpointerup();
 for(let i=0;i<4;i++)await new Promise(resolve=>setImmediate(resolve));
 assert.ok(commands.some(c=>c.op==="release"));
});

test("SILENCE LOOPS floats with the clock and disables browser plus unknown native host loops",async()=>{
 const {run,get,env}=rig();await run("startStop()");
 run("aiNativeReady=true");
 const ops=[];
 env.fetch=async(url,opts)=>{ops.push(String(url).split("/").pop());return {ok:true,json:async()=>({})};};
 assert.match(file,/id="silenceAllLoops"/);
 assert.match(file,/#silenceAllLoops\{pointer-events:auto/);
 run('decks.pyramid.locked=true;decks.pyramid.layers.push({id:"emergency-test",kind:"vocal",buffer:ctx.createBuffer(1,48000,48000),muted:false,level:.6})');
 run('startLoopAudio("pyramid",decks.pyramid.layers[0])');
 assert.ok(run("decks.pyramid.layers[0].gain.gain.value")>0);
 await get("silenceAllLoops").onclick();
 assert.equal(run("decks.pyramid.loopEnabled"),false);
 assert.equal(run("decks.pyramid.layers[0].gain.gain.value"),0);
 assert.ok(ops.includes("loop-stop-all"),"host must silence orphaned native loops too");
 assert.equal(run("stageStarted"),true,"keep rhythm running");
});
test("direct native memory playback follows scene crossfade and the performance master fader",async()=>{
 const {run,get,env}=rig();await run("startStop()");run("aiNativeReady=true");
 const calls=[];
 env.fetch=async(url,opts)=>{
  if(String(url).endsWith("/loop-volume"))calls.push(JSON.parse(opts.body));
  return {ok:true,json:async()=>({})};
 };
 const id="00000000-0000-4000-8000-000000000001";
 run('decks.pyramid.locked=true;decks.pyramid.layers.push({id:"native-mix",kind:"printed",nativeLive:true,nativeLoopID:'+JSON.stringify(id)+',level:.8,muted:false})');
 assert.ok(Math.abs(run("nativeMemoryGain('pyramid',decks.pyramid.layers[0])")-.8)<.00001);
 get("mix").value="100";run("updateMix()");
 assert.equal(run("nativeMemoryGain('pyramid',decks.pyramid.layers[0])"),0);
 get("mix").value="0";get("performanceMaster").value="50";run("updateMix()");
 assert.ok(Math.abs(run("nativeMemoryGain('pyramid',decks.pyramid.layers[0])")-.4)<.00001);
 await run("aiCommandQueue");
 assert.ok(calls.some(x=>x.value===0),"crossfade closes the Mac audio node");
 assert.ok(calls.some(x=>Math.abs(x.value-.4)<.001),"performance fader reaches Mac PCM output");
});

test("same native piano lane plays both Pyramid and Fishes keyboard harmonies without changing its prompt or clock",async()=>{
 const {run,emit,env,get}=rig();await run("startStop()");run("aiNativeReady=true");
 const commands=[];
 env.fetch=async(url,opts)=>{
  if(opts?.body)commands.push({op:String(url).split("/").pop(),args:JSON.parse(opts.body)});
  return {ok:true,json:async()=>({})};
 };
 const piano=get("nativeChords-pyramid-chords").children[1].children[1];
 piano.onpointerdown({button:0,preventDefault(){}});
 for(let k=0;k<10;k++)await new Promise(resolve=>setImmediate(resolve));
 piano.onpointerup();
 commands.length=0;
 for(const [key,harmony,index] of [["z","pyramid",0],["x","pyramid",1],["c","pyramid",2],
  ["b","fishes",0],["n","fishes",1],["m","fishes",2],[",","fishes",3]]){
  emit("keydown",key,"BUTTON");
  for(let k=0;k<5;k++)await new Promise(resolve=>setImmediate(resolve));
  const chord=commands.filter(x=>x.op==="chord").at(-1);
  assert.equal(chord?.args.harmony,harmony,key+" source chord bank");
  assert.equal(chord?.args.index,index,key+" chord index");
  assert.equal(run("activeNativeLane"),"pyramid:chords");
  assert.equal(run("scene"),"pyramid","hotkeys must not change the loop clock/song");
  emit("keyup",key,"BUTTON");
  for(let k=0;k<4;k++)await new Promise(resolve=>setImmediate(resolve));
 }
 assert.equal(run("laneChordHeld.size"),0,"all notes are released");
 emit("keydown","v","BUTTON");
 assert.equal(run("laneChordHeld.size"),0,"V no longer triggers any native chord");
 emit("keyup","v","BUTTON");
 emit("keydown","Escape","BUTTON");
 assert.equal(run("activeChordLane"),null,"ESC restores ordinary song keyboard targets");
});
test("visible chord pads match dedicated shortcuts and never show Pyramid V",()=>{
 assert.match(file,/id="pads-pyramid"/);
 assert.doesNotMatch(file,/data-scene="pyramid" data-chord="3"/);
 assert.match(file,/#pads-pyramid\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}/);
 assert.match(file,/data-scene="fishes" data-chord="0"><kbd>B<\/kbd>/);
 assert.match(file,/data-scene="fishes" data-chord="1"><kbd>N<\/kbd>/);
 assert.match(file,/data-scene="fishes" data-chord="2"><kbd>M<\/kbd>/);
 assert.match(file,/data-scene="fishes" data-chord="3"><kbd>,<\/kbd>/);
 assert.doesNotMatch(file,/<kbd>V<\/kbd>/);
 assert.match(file,/PYRAMID: Z X C · WEIRD FISHES: B N M ,/);
});

test("instrument mixer controls independent native piano, violin and drum PCM",async()=>{
 const {run,get,env}=rig();await run("startStop()");run("aiNativeReady=true");
 for(const [scene,role] of [["pyramid","chords"],["pyramid","lead"],["pyramid","textureLow"],
  ["pyramid","textureHigh"],["drums","drums"],["pyramid","voice"],
  ["fishes","chords"],["fishes","lead"],["fishes","voice"]]){
  assert.match(file,new RegExp('id="roleLevel-'+scene+'-'+role+'"'));
  assert.equal(typeof get("roleLevel-"+scene+"-"+role).oninput,"function");
 }
 const calls=[];
 env.fetch=async(url,opts)=>{if(String(url).endsWith("/loop-volume"))calls.push(JSON.parse(opts.body));return {ok:true,json:async()=>({})};};
 run('decks.pyramid.locked=true;decks.pyramid.layers.push({id:"p",kind:"printed",instrumentRole:"chords",nativeLive:true,nativeLoopID:"piano",level:.8,muted:false},{id:"v",kind:"printed",instrumentRole:"lead",nativeLive:true,nativeLoopID:"violin",level:.8,muted:false})');
 run('drumDeck.locked=true;drumDeck.layers.push({id:"d",kind:"printed",instrumentRole:"drums",nativeLive:true,nativeLoopID:"drums",level:.8,muted:false})');
 get("roleLevel-pyramid-chords").value="25";get("roleLevel-pyramid-chords").oninput();
 assert.equal(get("roleValue-pyramid-chords").textContent,"25%");
 assert.ok(Math.abs(run("nativeMemoryGain('pyramid',decks.pyramid.layers[0])")-.2)<.001);
 assert.ok(Math.abs(run("nativeMemoryGain('pyramid',decks.pyramid.layers[1])")-.8)<.001);
 get("roleLevel-drums-drums").value="0";get("roleLevel-drums-drums").oninput();
 assert.equal(run("nativeMemoryGain('drums',drumDeck.layers[0])"),0);
 await run("aiCommandQueue");
 assert.ok(calls.some(c=>c.id==="piano"&&Math.abs(c.value-.2)<.001));
 assert.ok(calls.some(c=>c.id==="drums"&&c.value===0));
});
test("browser fallback cello and vocal playback follow their own faders",async()=>{
 const {run,get}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.layers.push({id:"cello",kind:"printed",instrumentRole:"textureLow",buffer:ctx.createBuffer(1,48000,48000),level:.8,muted:false},{id:"vocal",kind:"vocal",buffer:ctx.createBuffer(1,48000,48000),level:.6,muted:false})');
 run('startLoopAudio("pyramid",decks.pyramid.layers[0]);startLoopAudio("pyramid",decks.pyramid.layers[1])');
 get("roleLevel-pyramid-textureLow").value="50";get("roleLevel-pyramid-textureLow").oninput();
 assert.ok(Math.abs(run("decks.pyramid.layers[0].gain.gain.value")-.4)<.001);
 assert.ok(Math.abs(run("decks.pyramid.layers[1].gain.gain.value")-.6)<.001);
 get("roleLevel-pyramid-voice").value="0";get("roleLevel-pyramid-voice").oninput();
 assert.equal(run("decks.pyramid.layers[1].gain.gain.value"),0);
 assert.equal(run("decks.pyramid.voiceBus.gain.value"),.65);
});
test("short vocal DONE repeats on one bar inside an eight-bar piano loop",async()=>{
 const {run,calls}=rig();await run("startStop()");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=64;decks.pyramid.anchorStep=0');
 await run('voiceLoop("pyramid")');
 assert.equal(run("recording.steps"),64);
 const frames=run("recording.frames");
 run("ctx.currentTime=recording.startAt+barDuration();stepNumber=recording.firstStep+8");
 await run('voiceLoop("pyramid")');
 assert.equal(run("recording.actualSteps"),8);
 calls.worklet.port.onmessage({data:{type:"complete",data:new Float32Array(frames).fill(.12),
  frames:calls.workletMessage.frames,peak:.12,hot:0,missing:0}});
 assert.equal(run("decks.pyramid.lengthSteps"),64);
 assert.equal(run("decks.pyramid.layers[0].bars"),1);
 assert.ok(Math.abs(run("decks.pyramid.layers[0].buffer.duration")-run("barDuration()"))<.0001);
 assert.equal(run("recording"),null);
});

test("Fishes B N M comma use audible Fishes prompt even when archived DJ mix stays on Pyramid",async()=>{
 const {run,emit,get,env}=rig();await run("startStop()");run("aiNativeReady=true");
 const calls=[];
 env.fetch=async(url,opts)=>{
  if(opts?.body)calls.push({op:String(url).split("/").pop(),args:JSON.parse(opts.body)});
  return {ok:true,json:async()=>({})};
 };
 assert.equal(get("mix").value,"0","archived Fishes track is faded out by default");
 for(const [key,index] of [["b",0],["n",1],["m",2],[",",3]]){
  calls.length=0;
  emit("keydown",key,"BUTTON");
  await run("aiCommandQueue");
  assert.equal(get("mix").value,"0","live audition must not move the saved-loop crossfader");
  assert.equal(run("chordAuditionScene"),"fishes");
  if(index===0){
   assert.ok(calls.some(c=>c.op==="mix"&&c.args.value===1),
    "first Fishes press must switch from zero to full native prompt");
   assert.ok(calls.findIndex(c=>c.op==="mix")<calls.findIndex(c=>c.op==="chord"),
    "prompt becomes audible before the first note");
  }else{
   assert.equal(calls.filter(c=>c.op==="mix").length,0,
    "subsequent chords must not block on needless native network calls");
  }
  assert.ok(calls.some(c=>c.op==="chord"&&c.args.index===index),
   key+" sends correct chord to Google AU");
  emit("keyup",key,"BUTTON");
  await run("aiCommandQueue");
 }
 get("mix").value="35";get("mix").oninput();await run("aiCommandQueue");
 assert.equal(run("chordAuditionScene"),null,"manual crossfader restores mix ownership");
 assert.ok(calls.some(c=>c.op==="mix"&&c.args.value===.35));
});
test("Fishes hotkeys use last selected native piano sound without resetting its recorded clock",async()=>{
 const {run,emit,env,get}=rig();await run("startStop()");run("aiNativeReady=true");
 const commands=[];
 env.fetch=async(url,opts)=>{
  if(opts?.body)commands.push({op:String(url).split("/").pop(),args:JSON.parse(opts.body)});
  return {ok:true,json:async()=>({})};
 };
 await run('selectNativeLane("pyramid","chords")');
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=32');
 for(const [key,index] of [["b",0],["n",1],["m",2],[",",3]]){
  emit("keydown",key,"BUTTON");
  for(let i=0;i<4;i++)await new Promise(resolve=>setImmediate(resolve));
  await run("aiCommandQueue");
  assert.ok(commands.some(c=>c.op==="chord"&&c.args.index===index&&c.args.harmony==="fishes"));
  assert.equal(run("scene"),"pyramid","Fishes harmony must not change selected piano");
  assert.equal(run("decks.pyramid.lengthSteps"),32);
  emit("keyup",key,"BUTTON");await run("aiCommandQueue");
 }
 emit("keydown","Escape","BUTTON");
 assert.equal(run("activeNativeLane"),null,"Escape returns to normal song pads");
});
test("muted native AU and unavailable model visibly explain silent Fishes chord hits",async()=>{
 const {run,emit,get}=rig();await run("startStop()");
 emit("keydown","b","BUTTON");
 assert.match(get("warning").textContent,/NO LIVE CHORD AUDIO/);
 emit("keyup","b","BUTTON");
 run("aiNativeReady=true;aiMuted=true");
 emit("keydown","n","BUTTON");
 assert.match(get("warning").textContent,/MAGENTA IS MUTED/);
 emit("keyup","n","BUTTON");
});
test("Fishes keyboard stays in the selected jazz-drum lane rather than muting the fifth prompt",async()=>{
 const {run,emit,get,env}=rig();await run("startStop()");run("aiNativeReady=true");
 const calls=[];
 env.fetch=async(url,opts)=>{if(opts?.body)calls.push({op:String(url).split("/").pop(),args:JSON.parse(opts.body)});return {ok:true,json:async()=>({})};};
 await get("selectDrumChords").onclick();
 assert.equal(get("aiDrumMix").value,"100");
 emit("keydown","b","BUTTON");
 for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));
 await run("aiCommandQueue");
 assert.equal(run("activeNativeLane"),"drums:drums");
 assert.equal(get("aiDrumMix").value,"100","playing Fishes harmony keeps drums fully selected");
 assert.ok(calls.some(c=>c.op==="chord"&&c.args.index===0&&c.args.harmony==="fishes"));
 emit("keyup","b","BUTTON");await run("aiCommandQueue");
 emit("keydown","Escape","BUTTON");await run("aiCommandQueue");
 assert.equal(run("activeNativeLane"),null);
 assert.equal(get("aiDrumMix").value,"0","Escape restores normal chord sound selection");
});

test("jazz drums have both song chord banks and a visible live + saved fader",async()=>{
 const {run,get}=rig();await run("startStop()");
 const bank=get("nativeChords-drums-drums");
 assert.match(file,/id="selectDrumChords"/);
 assert.match(file,/id="aiDrumLevel"/);
 assert.match(file,/id="nativeDrumSavedLevel"/);
 assert.equal(bank.children.length,3);
 assert.deepEqual(bank.children[1].children.slice(1).map(x=>x.textContent),["Z · F♯","X · Gmaj7","C · A6"]);
 assert.deepEqual(bank.children[2].children.slice(1).map(x=>x.textContent),["B · Em7","N · F♯m7","M · A",", · Gmaj7"]);
});
test("native jazz drum chord pads play Pyramid and Fishes harmony over the fifth prompt",async()=>{
 const {run,get,env,emit}=rig();await run("startStop()");run("aiNativeReady=true");
 run('decks.pyramid.locked=true;decks.pyramid.lengthSteps=24');
 const calls=[];
 env.fetch=async(url,opts)=>{
  if(opts?.body)calls.push({op:String(url).split("/").pop(),args:JSON.parse(opts.body)});
  return {ok:true,json:async()=>({})};
 };
 const bank=get("nativeChords-drums-drums");
 for(const [row,index,harmony] of [[1,0,"pyramid"],[2,3,"fishes"]]){
  const pad=bank.children[row].children[index+1];
  pad.onpointerdown({button:0,preventDefault(){}});
  for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
  await run("aiCommandQueue");
  assert.ok(calls.some(c=>c.op==="chord"&&c.args.harmony===harmony&&c.args.index===index));
  assert.equal(run("activeNativeLane"),"drums:drums");
  assert.equal(get("aiDrumMix").value,"100");
  assert.equal(run("decks.pyramid.lengthSteps"),24,"AI drum chord conditioning must not alter the piano master");
  pad.onpointerup();await run("aiCommandQueue");
 }
 assert.ok(calls.some(c=>c.op==="drums"&&c.args.value===true));
 assert.ok(calls.some(c=>c.op==="drum-mix"&&c.args.value===1));
 assert.ok(calls.some(c=>c.op==="release"),"chord pads release MIDI after finger lifts");
});
test("drum live prompt fader and saved PCM fader remain independent",async()=>{
 const {run,get,env}=rig();await run("startStop()");run("aiNativeReady=true");
 const calls=[];
 env.fetch=async(url,opts)=>{
  if(opts?.body)calls.push({op:String(url).split("/").pop(),args:JSON.parse(opts.body)});
  return {ok:true,json:async()=>({})};
 };
 get("aiDrumLevel").value="42";get("aiDrumLevel").oninput();
 await run("aiCommandQueue");
 assert.equal(get("aiDrumLevelValue").textContent,"42%");
 assert.ok(calls.some(c=>c.op==="drum-level"&&c.args.value===.42));
 const drumLayer='drumDeck.layers.push({id:"jazz-loop",kind:"printed",instrumentRole:"drums",buffer:ctx.createBuffer(1,48000,48000),level:.75,muted:false})';
 run(drumLayer);
 run('startLoopAudio("drums",drumDeck.layers[0])');
 get("nativeDrumSavedLevel").value="30";get("nativeDrumSavedLevel").oninput();
 assert.equal(get("roleLevel-drums-drums").value,"30");
 assert.equal(get("nativeDrumSavedValue").textContent,"30%");
 assert.equal(get("roleValue-drums-drums").textContent,"30%");
 assert.ok(Math.abs(run('effectiveLoopLevel("drums",drumDeck.layers[0])')-.225)<.001);
 assert.equal(get("aiDrumLevel").value,"42","saved track fade cannot change live drum prompt volume");
 get("roleLevel-drums-drums").value="70";get("roleLevel-drums-drums").oninput();
 assert.equal(get("nativeDrumSavedLevel").value,"70","global drum fader updates local fader");
});

test("piano loop -> cello and violin RECORD TAKE route chord KEYS to active instrument, not old piano",async()=>{
 const {run,emit,get,env,calls}=rig();
 await run("startStop()");
 run("aiNativeReady=true");
 calls.decodedFrames=6*48000;
 let currentHostScene="pyramid",captureNumber=0;
 const commands=[];
 env.fetch=async(url,opts)=>{
  const u=String(url),op=u.split("/").pop();
  const data=opts?.body?JSON.parse(opts.body):null;
  if(data)commands.push({op,args:data});
  if(op==="scene"&&data)currentHostScene=data.scene;
  if(op==="status")return {ok:true,json:async()=>({
   phase:"host-running",audio_engine_running:true,native_loop_capture_supported:true,
   scene:currentHostScene
  })};
  if(op==="capture-start")
   return {ok:true,json:async()=>({capture_id:"piano-strings-"+(++captureNumber)})};
  if(op==="capture-stop")
   return {ok:true,json:async()=>({ready:true,frames:6*48000,peak:.4,
    audio_url:"/api/ai/capture/"+data.id})};
  if(u.includes("/api/ai/capture/"))
   return {ok:true,arrayBuffer:async()=>new Uint8Array(44).buffer};
  return {ok:true,json:async()=>({})};
 };
 const pianoPad=get("nativeChords-pyramid-chords").children[1].children[1];
 pianoPad.onpointerdown({button:0,preventDefault(){}});
 for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
 pianoPad.onpointerup();
 await run("aiCommandQueue");
 assert.equal(run("activeChordLane.role"),"chords","a piano pad leaves piano as the selected keyboard lane");
 await get("nativeRecord-pyramid-chords").onclick();
 const pianoGrid=run("nativeTake.gridStartAt");
 run("ctx.currentTime="+(pianoGrid)+"+barDuration()");
 await get("nativeRecord-pyramid-chords").onclick();
 assert.equal(run("nativeTake"),null);
 assert.equal(run("decks.pyramid.layers.length"),1);
 const pianoSource=run("decks.pyramid.layers[0].source");
 const period=run("decks.pyramid.pedalPeriodSeconds");

 for(const [role,key,harmony,index,sceneValue,expectedWeight] of [
  ["textureLow","z","pyramid",0,"fishes",0],
  ["lead","b","fishes",0,"pyramid",1]
 ]){
  const startAt=commands.length;
  await get("nativeRecord-pyramid-"+role).onclick();
  assert.equal(run("nativeTake.role"),role,"the desired "+role+" is armed");
  assert.equal(run("activeChordLane"),null,"previous piano harmony lane must be cleared on RECORD");
  assert.equal(run("activeNativeLane"),"pyramid:"+role,"selected "+role+" is now keyboard instrument");
  assert.equal(run("aiScene"),sceneValue,"correct Magenta scene selected for "+role);
  assert.equal(get("nativeRecord-pyramid-"+role).disabled,false);
  assert.match(get("nativeRecord-pyramid-"+role).textContent,/DONE → LOOP/);

  const beforePoll=commands.length;
  await run("aiStatus()");
  assert.equal(commands.slice(beforePoll).some(c=>c.op==="scene"),
   false,"status polling cannot steal selected native scene mid-"+role+" take");
  assert.equal(run("aiScene"),sceneValue);
  emit("keydown",key,"BUTTON");
  for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
  await run("aiCommandQueue");
  const during=commands.slice(startAt);
  assert.ok(during.some(c=>c.op==="chord"&&c.args.harmony===harmony&&c.args.index===index),
   "keyboard "+key+" MUST reach native AU while "+role+" is recording");
  assert.doesNotMatch(get("warning").textContent,/Finish the other native take/,
   "no old piano lane error while recording "+role);
  assert.equal(run("activeChordLane.role"),role);
  emit("keyup",key,"BUTTON");
  await run("aiCommandQueue");
  run("ctx.currentTime=nativeTake.gridStartAt+decks.pyramid.pedalPeriodSeconds");
  await get("nativeRecord-pyramid-"+role).onclick();
  assert.equal(run("nativeTake"),null);
  assert.equal(run("decks.pyramid.layers.at(-1).instrumentRole"),role);
  assert.equal(run("decks.pyramid.layers[0].source"),pianoSource,
   "the original piano source must keep playing through the "+role+" overdub");
  assert.equal(run("decks.pyramid.pedalPeriodSeconds"),period,
   "the piano loop period must remain the shared clock");
 }
 assert.equal(run("decks.pyramid.layers.length"),3);
 assert.equal(run("decks.fishes.layers.length"),0);
});
test("native texture lane scene survives idle Magenta status polling after cello recording",async()=>{
 const {run,env}=rig();await run("startStop()");run("aiNativeReady=true");
 const commands=[];
 env.fetch=async(url,opts)=>{
  if(opts?.body)commands.push({op:String(url).split("/").pop(),args:JSON.parse(opts.body)});
  if(opts?.body&&String(url).endsWith("/status"))
   return {ok:true,json:async()=>({native_loop_capture_supported:true})};
  if(!opts?.body)return {ok:true,json:async()=>({
    phase:"host-running",audio_engine_running:true,scene:"fishes"
  })};
  return {ok:true,json:async()=>({})};
 };
 await run('selectNativeLane("pyramid","textureLow")');
 const index=commands.length;
 await run("aiStatus()");
 assert.equal(run("aiScene"),"fishes");
 assert.equal(commands.slice(index).some(c=>c.op==="scene"&&c.args.scene==="pyramid"),
  false,"idle poll may not undo the cello prompt before it is played");
});

test("rendered Night Sketch split keyboard isolates local voice and native chord commands",async()=>{
 const {execFileSync}=require("node:child_process");
 const html=execFileSync("python3",["-c","from suzy_ai.music.film_club_pyramid import render_film_club_page; from suzy_ai.music.magenta_stage import PLAY_PAGE; print(render_film_club_page(PLAY_PAGE.read_text(), 'qa-token', sketch=True))"],{cwd:path.join(__dirname,".."),encoding:"utf8",maxBuffer:2*1024*1024});
 const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes("function beginChord("));
 assert.ok(script);
 const {run,emit,env,get,calls}=rig(script);
 const bank={id:"sketch-glass",name:"Glass",description:"verse",names:["F#m9","Bm7","Dmaj7","Aadd9"],notes:[[54,57,64,68],[54,57,59,62],[50,54,57,61],[57,59,61,64]]};
 get("voicePalette").dataset.palettes=JSON.stringify([bank]);
 get("voicePalette").value=bank.id;get("vocoderKeys").value="split";get("vocoderMix").value="100";
 env.AudioWorkletNode=class{constructor(){this.port={postMessage(data){calls.voiceNotes=JSON.parse(JSON.stringify(data.notes));},close(){}};}connect(){}disconnect(){}};
 vm.runInContext(fs.readFileSync(path.join(__dirname,"..","suzy_ai/music/voice-instrument.js"),"utf8"),env);
 get("vocoderMode").value="vocoder";get("vocoderMode")._events.change[0]();
 get("filmBeatSpeed").value="100";
 await run("startStop()");run("aiNativeReady=true;activeNativeLane='pyramid:chords';activeChordLane={which:'pyramid',role:'chords'}");
 await run("window.SuzyVoiceInstrument.createSource(ctx,{})");
 vm.runInContext(fs.readFileSync(path.join(__dirname,"..","suzy_ai/music/performance-trace.js"),"utf8"),env);
 const commands=[];env.fetch=async(url,opts)=>{if(opts?.body)commands.push({op:String(url).split("/").pop(),args:JSON.parse(opts.body)});return {ok:true,status:200,json:async()=>({held_notes:[54,57,59,62],model_path:"PRIVATE",error:""})};};
 emit("keydown","z");await run("aiCommandQueue");
 assert.equal(run("heldKeys.get('key:z').voices.length"),4);
 assert.equal(run("heldKeys.get('key:z').native"),false);
 assert.ok(run("decks.pyramid.bus.gain.value")>0);
 assert.deepEqual(calls.voiceNotes,bank.notes[0]);
 assert.equal(commands.some(c=>["chord","note","scene"].includes(c.op)),false);
 emit("keydown","n");
 for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
 await run("aiCommandQueue");
 assert.ok(commands.some(c=>c.op==="chord"&&c.args.harmony==="sketch-glass"&&c.args.index===1));
 const trace=JSON.parse(run("JSON.stringify(window.SuzyTrace.snapshot())"));
 assert.ok(trace.events.some(e=>e.type==="local-chord"&&e.data.localVoices===4&&!e.data.native));
 assert.ok(trace.events.some(e=>e.type==="voice-settings"&&e.data.notes.join(",")===bank.notes[0].join(",")));
 const req=trace.events.find(e=>e.type==="au-request"&&e.data.action==="chord");assert.ok(req);assert.match(req.data.source,/native-lane:key-lane:n/);
 assert.ok(trace.events.some(e=>e.type==="au-response"&&e.data.id===req.data.id&&e.data.host.held_notes.length===4));
 assert.doesNotMatch(JSON.stringify(trace),/PRIVATE|model_path|qa-token/);
 get("traceMark").onclick();assert.equal(run("window.SuzyTrace.snapshot().events.at(-1).type"),"anomaly-mark");
 for(let i=0;i<4200;i++)run("window.SuzyTrace.event('test')");assert.equal(run("window.SuzyTrace.snapshot().events.length"),4096);assert.ok(run("window.SuzyTrace.snapshot().dropped")>0);
 assert.deepEqual(calls.voiceNotes,bank.notes[0],"AI keys cannot alter the voice carrier");
 assert.equal(run("heldKeys.size"),1,"AI key cannot create local oscillators");
 emit("keyup","z");await run("aiCommandQueue");
 assert.equal(commands.some(c=>c.op==="release"),false,"local release cannot stop the AI chord");
 emit("keyup","n");await run("aiCommandQueue");
 assert.equal(commands.filter(c=>c.op==="release").length,1);
 emit("keydown","x");await run("aiCommandQueue");
 assert.deepEqual(calls.voiceNotes,bank.notes[1]);
 emit("keyup","x");
 run("aiNativeReady=false");
 emit("keydown","b");assert.equal(run("heldKeys.size"),0,"no local fallback on AI keys");
 emit("keydown","v");assert.equal(run("heldKeys.get('key:v').voices.length"),4);
 emit("keyup","v");
 // Linked is a single live palette for onscreen pads and both key banks,
 // independent of the local synth source and old Fishes bank.
 run("aiNativeReady=true;activeNativeLane='pyramid:chords';activeChordLane={which:'pyramid',role:'chords'}");
 get("vocoderKeys").value="linked";get("vocoderKeys")._events.change[0]();
 env.fetch=async(url,opts)=>{
  const op=String(url).split("/").pop(),args=opts?.body?JSON.parse(opts.body):{};
  if(opts?.body)commands.push({op,args});
  return {ok:true,status:200,json:async()=>({held_notes:op==="chord"?bank.notes[args.index]:[],error:""})};
 };
 const before=commands.length;
 emit("keydown","b");await run("aiCommandQueue");
 assert.deepEqual(calls.voiceNotes,bank.notes[0]);
 assert.ok(commands.slice(before).some(c=>c.op==="chord"&&c.args.harmony===bank.id&&c.args.index===0));
 assert.match(get("linkedHarmonyStatus").textContent,/acknowledged/);
 emit("keyup","b");await run("aiCommandQueue");
 const pad=get("vocoderChords").children[3];
 const padStart=commands.length;
 pad.onpointerdown({button:0,preventDefault(){}});
 await run("aiCommandQueue");
 assert.deepEqual(calls.voiceNotes,bank.notes[3]);
 assert.ok(commands.slice(padStart).some(c=>c.op==="chord"&&c.args.harmony===bank.id&&c.args.index===3));
 pad.onpointerup();await run("aiCommandQueue");
 const count=commands.filter(c=>c.op==="chord").length;
 pad.onclick({detail:1});await run("aiCommandQueue");
 assert.equal(commands.filter(c=>c.op==="chord").length,count,"pointer click must not double trigger");
 assert.ok(JSON.parse(run("JSON.stringify(window.SuzyTrace.snapshot().events)")).some(e=>e.type==="linked-harmony-check"&&e.data.matched===true));
 get("vocoderKeys").value="voice";get("vocoderKeys")._events.change[0]();
 get("vocoderChords").children[1].onclick();
 assert.deepEqual(calls.voiceNotes,bank.notes[1]);
 assert.equal(commands.filter(c=>c.op==="chord").length,count,"voice only remains independent");
});
