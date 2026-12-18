const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {nextBoundary,phaseOffset,fadeEdges,BANKS,gainFromDb,rmsDb,chordKeyIndex}=require("../suzy_ai/music/mrt3_looper.js");
const {VoiceDSP}=require("../suzy_ai/music/vocal-fx-worklet.js");
test("capture begins on a future cycle boundary and joins the same phase",()=>{
 assert.equal(nextBoundary(1,4,2),5);
 assert.equal(nextBoundary(1,4,4.95),9);
 assert.ok(Math.abs(phaseOffset(1,4,9.04)-.04)<1e-9);
 assert.equal(nextBoundary(10,4,9),10);
});
test("clip fades do not modify captured sample array",()=>{
 const src=new Float32Array(1000).fill(.5),out=fadeEdges(src,48000);
 assert.equal(src[0],.5);assert.equal(out[0],0);assert.equal(out[999],0);assert.equal(out[500],.5);
});
test("all chord targets are valid and original DSP produces finite samples",()=>{
 for(const bank of Object.values(BANKS))for(const [,notes] of bank){assert.equal(notes.length,4);assert.ok(notes.every(n=>Number.isInteger(n)&&n>=36&&n<=96));}
 for(const mode of ["harmony","vocoder"]){
  const dsp=new VoiceDSP(48000);dsp.set({mode,mix:1,notes:BANKS.chamber[0][1]});let peak=0;
  for(let i=0;i<24000;i++){const y=dsp.sample(.2*Math.sin(i*2*Math.PI*220/48000));assert.ok(Number.isFinite(y));peak=Math.max(peak,Math.abs(y));}
  assert.ok(peak>0.0001&&peak<=.95);
 }
});
test("existing render-thread capture captures precisely scheduled samples",()=>{
 let Proc,posted;const sand={sampleRate:48000,currentFrame:0,AudioWorkletProcessor:class{constructor(){this.port={postMessage:x=>posted=x}}},registerProcessor:(_,p)=>Proc=p,Float32Array};
 vm.createContext(sand);vm.runInContext(fs.readFileSync(require.resolve("../suzy_ai/music/toaster_vocal_capture.js"),"utf8"),sand);
 const proc=new Proc({processorOptions:{startFrame:32,frames:160}});
 for(const frame of [0,128,256]){sand.currentFrame=frame;const input=Float32Array.from({length:128},(_,i)=>(frame+i)/1000);if(!proc.process([[input]],[[new Float32Array(128)]]))break;}
 assert.equal(posted.frames,160);assert.equal(posted.missing,0);assert.ok(Math.abs(posted.data[0]-.032)<1e-6);assert.ok(Math.abs(posted.data[159]-.191)<1e-6);
});

test("gain trim and RMS meters use dBFS and cap boost",()=>{
 assert.equal(gainFromDb(0),1);assert.ok(Math.abs(gainFromDb(20)-10)<1e-9);assert.equal(gainFromDb(99),gainFromDb(30));
 assert.ok(Math.abs(rmsDb(new Float32Array(100).fill(.1))+20)<.0001);assert.equal(rmsDb(new Float32Array(100)),-72);
});

test("performance chord keys survive button, fader and monitor focus",()=>{
 for(const target of [{tagName:"BODY"},{tagName:"BUTTON"},{tagName:"INPUT",type:"range"},{tagName:"INPUT",type:"checkbox"}]){
  for(const [i,key] of ["z","x","c","v","a","s","d","f","q","w","e","r"].entries())assert.equal(chordKeyIndex({target,key}),i);
 }
 assert.equal(chordKeyIndex({key:"C",shiftKey:true,target:{tagName:"BUTTON"}}),2);
});
test("performance shortcuts do not hijack text entry, menus or system shortcuts",()=>{
 for(const target of [{tagName:"TEXTAREA"},{tagName:"SELECT"},{tagName:"INPUT",type:"text"},{tagName:"INPUT",type:"number"},{tagName:"DIV",isContentEditable:true}]){
  assert.equal(chordKeyIndex({target,key:"z"}),-1);
 }
 for(const flag of ["defaultPrevented","repeat","isComposing","metaKey","ctrlKey","altKey"])assert.equal(chordKeyIndex({key:"z",[flag]:true}),-1);
 assert.equal(chordKeyIndex({key:"Enter"}),-1);
});

test("mixing one cycle pads short clips, trims long clips and honors mute",()=>{
 const {sumChannels}=require("../suzy_ai/music/mrt3_looper.js");
 assert.deepEqual([...sumChannels([Float32Array.of(.25,.5),Float32Array.of(1,1,1,1,1),null],[1,.5,1],4)],[.75,1,.5,.5]);
 assert.deepEqual([...sumChannels([Float32Array.of(1)],[0],2)],[0,0]);
});

// Execute the real page functions on a small fake AudioContext/DOM. This
// exercises session state without requiring microphone or Apple Silicon.
function stageHarness(){
 const elements=new Map(),make=()=>({value:"",checked:false,children:[],style:{setProperty(){}},classList:{toggle(){}},setAttribute(k,v){this[k]=v},append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},removeChild(v){this.children=this.children.filter(x=>x!==v)},add(v){this.children.push(v)},getContext(){return {clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)}},putImageData(){}}}});
 const get=id=>{if(!elements.has(id))elements.set(id,make());return elements.get(id)};
 const signal=()=>({connect(n){return n},disconnect(){},start(t,offset){this.startedAt=t;this.offset=offset},stop(t){this.stoppedAt=t;this.stopped=true},frequency:{value:0},gain:{value:0,setTargetAtTime(v){this.value=v},setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},port:{postMessage(){},close(){}},});
 const ctx={currentTime:1,resume:async()=>{},createGain:signal,createOscillator:signal,createBufferSource:signal,createBuffer(ch,n,sr){const streams=Array.from({length:ch},()=>new Float32Array(n));return {numberOfChannels:ch,length:n,duration:n/sr,sampleRate:sr,getChannelData:c=>streams[c],copyToChannel:(a,c)=>streams[c].set(a)}}};
 const sand={document:{getElementById:get,querySelectorAll:()=>[],createElement:make},window:{confirm:()=>true},Option:class{},ToastLooper:require("../suzy_ai/music/mrt3_looper.js"),ToastVisuals:require("../suzy_ai/music/mrt3_visuals.js"),Float32Array,ArrayBuffer,DataView,AudioWorkletNode:class{constructor(c,name,opts){Object.assign(this,signal());this.opts=opts;}},setInterval:()=>0,clearInterval(){},setTimeout:()=>0,clearTimeout(){},btoa:s=>Buffer.from(s,"binary").toString("base64"),mockCtx:ctx,mockFX:signal(),mockDry:signal(),ToastMosaic:require("../suzy_ai/music/mrt3_mosaic.js")};
 vm.createContext(sand);
 const html=fs.readFileSync(require.resolve("../suzy_ai/music/mrt3_stage.html"),"utf8");
 const script=html.match(/<script>([\s\S]*?)<\/script>/)[1].split('$("voiceEnable").onclick=')[0];
 vm.runInContext(script,sand);
 const run=code=>vm.runInContext(code,sand);
 run('ctx=mockCtx;voiceSession={fxMeter:mockFX,mosaicDry:mockDry,trim:mockCtx.createGain(),dryGain:mockCtx.createGain(),wetGain:mockCtx.createGain(),monitor:mockCtx.createGain()};$("loop").checked=true;$("loopSeconds").value="4";$("gainA").value=80;$("countClicks").checked=true;$("masterGain").value=100;$("voiceMode").value="harmony";ready=true;$("ack").checked=true;');
 return {run,sand,get};
}
test("first choir take creates the clock; second take overdubs without a source",async()=>{
 const {run,get}=stageHarness();
 run("refresh()");assert.equal(get("overdub").disabled,false);
 await run("overdub()");
 assert.equal(run("voiceTake.first"),true);assert.equal(run("durationFrames()"),0);
 run('cancelVoiceTake();refresh()');assert.equal(run("durationFrames()"),0);
 await run("overdub()");
 run('voiceTake.node.port.onmessage({data:{type:"complete",frames:192000,data:new Float32Array(192000).fill(.1),peak:.1,missing:0}})');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(run("durationFrames()"),192000);assert.equal(run("source"),null);assert.equal(run("voiceLayers.length"),1);
 assert.equal(run("nodes.length"),2);assert.equal(get("generate").disabled,false);
 const original=run("nodes[1]"),anchor=run("anchor");
 await run("overdub()");
 run('voiceTake.node.port.onmessage({data:{type:"complete",frames:192000,data:new Float32Array(192000).fill(.2),peak:.2,missing:0}})');
 assert.equal(run("voiceLayers.length"),2);assert.equal(run("nodes[1]"),original);assert.equal(run("anchor"),anchor);assert.equal(run("nodes.length"),3);
});
test("MRT3 snapshots a human mix without stopping voice or losing previous AI takes",async()=>{
 const {run,sand}=stageHarness();
 run('cycleFrames=4;const clip=allocate(1,4);clip.getChannelData(0).fill(.4);appendHuman(clip,"Choir");$("aiInput").value="human";$("role").value="drums";$("prompt").value="Brushes";');
 await run("play()");
 const voiceNode=run("nodes[1]"),voice=run("voiceSession"),anchor=run("anchor");
 assert.ok(Math.abs(run('renderInput("human").getChannelData(0)[0]')-.28)<1e-6);
 let request;sand.fetch=async(url,opts)=>{request=JSON.parse(opts.body);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}};
 run('decode=async()=>clip');
 await run("generate()");
 assert.equal(request.role,"drums");assert.equal(run("aiTakes.length"),1);assert.equal(run("nodes[1]"),voiceNode);assert.equal(run("voiceSession"),voice);assert.equal(run("anchor"),anchor);
 run('$("role").value="bass";$("prompt").value="Counterpoint";$("aiInput").value="mix";');
 await run("generate()");
 assert.equal(run("aiTakes.length"),2);assert.equal(run("nodes.length"),4);assert.equal(run("aiControls.size"),2);assert.equal(run("gains[2].gain.value"),.6);assert.equal(run("gains[3].gain.value"),.6);
 assert.equal(run("voiceLayers.length"),1);assert.equal(run("nodes[1]"),voiceNode);assert.equal(run("anchor"),anchor);
 run("setSource(clip,'More audio')");assert.equal(run("voiceLayers.length"),2);assert.equal(run("aiTakes.length"),2);
});
test("a pending or failed render leaves overdubbing and existing responses intact",async()=>{
 const {run,sand,get}=stageHarness();
 run('cycleFrames=4;const clip=allocate(1,4);clip.getChannelData(0).fill(.4);appendHuman(clip,"Choir");appendAI(clip,"drums","Brushes","human");$("aiInput").value="human";$("role").value="bass";$("prompt").value="Bass";');
 await run("play()");
 let finish;sand.fetch=()=>new Promise(resolve=>{finish=resolve});
 const pending=run("generate()");
 assert.equal(run("busy"),true);assert.equal(get("overdub").disabled,false);assert.equal(get("generate").disabled,true);
 await run("overdub()");
 assert.equal(run("voiceTake.first"),false);
 finish({ok:false,json:async()=>({error:"Render cancelled."})});await pending;
 assert.equal(run("aiTakes.length"),1);assert.equal(run("voiceLayers.length"),1);assert.equal(run("busy"),false);assert.ok(run("voiceTake"));
 run("cancelVoiceTake()");
});

test("local reverb has bounded deterministic impulse responses and a real decay",()=>{
 const {reverbImpulse,reverbGains}=require("../suzy_ai/music/mrt3_looper.js");
 for(const [kind,seconds,pre] of [["room",.65,.008],["plate",1.65,.018],["hall",3,.027]]){
  const rate=48000,ir=reverbImpulse(kind,rate),delay=Math.round(pre*rate);
  assert.equal(ir.length,Math.round(seconds*rate)+delay);
  assert.ok(ir.subarray(0,delay).every(x=>x===0));
  assert.deepEqual(ir,reverbImpulse(kind,rate));
  const energy=a=>a.reduce((acc,x)=>acc+x*x,0);
  assert.ok(Math.abs(energy(ir)-.81)<.001);
  assert.ok(energy(ir.subarray(delay,delay+4800))>100*energy(ir.subarray(ir.length-4800)));
 }
 assert.deepEqual(reverbGains(0),{dry:1,wet:0});
 assert.equal(reverbGains(70).wet,.7);assert.equal(reverbGains(999).wet,.7);
});
test("reverb graph sends wet and dry voice to the same capture meter",()=>{
 const {run}=stageHarness();
 run(`const links=[];const node=name=>({name,gain:{value:0,setTargetAtTime(x){this.value=x}},connect(other){links.push([name,other.name]);return other;}});
 ctx.sampleRate=48000;ctx.createConvolver=()=>node("reverb");let seq=0;ctx.createGain=()=>node(++seq===1?"spaceDry":"spaceWet");
 voiceSession={fx:node("voice"),limiter:node("limiter"),fxMeter:node("capture")};connectVoiceSpace(ctx,voiceSession);
 $("voiceReverb").value="28";$("reverbSpace").value="plate";setReverb();`);
 assert.equal(run('JSON.stringify(links)'),JSON.stringify([["voice","spaceDry"],["spaceDry","limiter"],["voice","reverb"],["reverb","spaceWet"],["spaceWet","limiter"],["limiter","capture"]]));
 assert.equal(run("voiceSession.reverb.normalize"),false);
 assert.equal(run("voiceSession.spaceWet.gain.value"),.28);
 const buffer=run("voiceSession.reverb.buffer");
 run('$("voiceReverb").value="0";setReverb()');
 assert.equal(run("voiceSession.spaceWet.gain.value"),0);
 assert.equal(run("voiceSession.spaceDry.gain.value"),1);
 assert.equal(run("voiceSession.reverb.buffer"),buffer);
 run('$("reverbSpace").value="hall";setReverb()');assert.notEqual(run("voiceSession.reverb.buffer"),buffer);
});

test("expanded chamber preserves original MIDI voicings and all four-note extensions",()=>{
 const {CHORD_KEYS,CHORD_ROWS}=require("../suzy_ai/music/mrt3_looper.js");
 assert.deepEqual(Object.keys(BANKS),["chamber"]);
 assert.deepEqual(BANKS.chamber.slice(0,4).map(x=>x[1]),[[54,57,61,64],[57,61,64,68],[50,54,57,61],[52,56,59,61]]);
 assert.equal(BANKS.chamber.length,12);assert.equal(CHORD_KEYS.length,12);assert.equal(CHORD_ROWS.length,3);
 assert.equal(new Set(CHORD_KEYS).size,12);
 const pitchSets=BANKS.chamber.slice(4).map(x=>x[1].map(n=>n%12).sort((a,b)=>a-b));
 assert.deepEqual(pitchSets,[[4,6,8,9],[1,4,9,11],[1,2,4,6],[4,6,9,11],[2,6,9,11],[1,2,6,8],[2,4,5,9],[1,5,8,11]]);
 for(const [name,notes] of BANKS.chamber){const dsp=new VoiceDSP(48000);dsp.set({mode:"harmony",notes,mix:1});let peak=0;for(let i=0;i<16000;i++)peak=Math.max(peak,Math.abs(dsp.sample(.2*Math.sin(i*2*Math.PI*220/48000))));assert.ok(Number.isFinite(peak)&&peak>0&&peak<=.95,name);}
});
test("all twelve stage pads send the matching chord and reflect active state",()=>{
 const {run,get}=stageHarness();
 run('voiceSession.fx={port:{postMessage(v){globalThis.sent=v}}};drawChordPads();');
 assert.equal(run("voicePadButtons.length"),12);assert.equal(get("voiceChords").children.length,15);
 for(let i=0;i<12;i++){
  run("voicePadButtons["+i+"].onclick()");
  assert.equal(run("voiceChord"),i);assert.equal(run("JSON.stringify(sent.notes)"),JSON.stringify(BANKS.chamber[i][1]));
  assert.ok(get("activeChord").textContent.startsWith(BANKS.chamber[i][0]));
  assert.equal(run('voicePadButtons.filter(b=>b["aria-pressed"]==="true").length'),1);
  assert.equal(run('voicePadButtons['+i+']["aria-pressed"]'),"true");
 }
 assert.equal(chordKeyIndex({key:"r",target:{tagName:"TEXTAREA"}}),-1);
});

test("live mixer keeps independent human faders, solo, mute and master without restarting transport",async()=>{
 const {run,get}=stageHarness();
 run('const a=allocate(1,4);a.getChannelData(0).fill(.2);cycleFrames=4;appendHuman(a,"Choir");appendHuman(a,"Voice");appendAI(a,"drums","Pulse","human")');
 await run("play()");
 const anchor=run("anchor"),voiceNode=run("nodes[1]"),otherNode=run("nodes[2]"),existingFader=run("mixerControls.get(2).gain");
 assert.equal(get("voiceLayers").children.length,2);
 assert.equal(get("mixerEmpty").hidden,true);assert.equal(get("quickOverdub").disabled,false);
 run('mixerControls.get(1).gain.value="40";mixerControls.get(1).gain.oninput()');
 assert.equal(run("gains[1].gain.value"),.4);assert.equal(run("gains[2].gain.value"),.7);
 assert.equal(run("mixerControls.get(1).value.textContent"),"40%");
 run('mixerControls.get(1).solo.onclick()');
 assert.equal(run("gains[3].gain.value"),0);assert.equal(run("gains[1].gain.value"),.4);assert.equal(run("gains[2].gain.value"),0);
 run('mixerControls.get(1).mute.onclick()');assert.equal(run("gains[1].gain.value"),0);
 run('mixerControls.get(1).mute.onclick();toggleSolo("V1");$("masterGain").value="50";updateGain()');
 assert.equal(run("gains[1].gain.value"),.2);assert.equal(run("gains[2].gain.value"),.35);assert.equal(run("gains[3].gain.value"),.3);
 assert.ok(Math.abs(run('mix().getChannelData(0)[0]')-.17)<1e-6);
 assert.ok(Math.abs(run('renderInput("human").getChannelData(0)[0]')-.22)<1e-6);
 assert.equal(run("nodes[1]"),voiceNode);assert.equal(run("nodes[2]"),otherNode);assert.equal(run("anchor"),anchor);
 run('toggleSolo("V1");removeLayer(voiceLayers[0])');
 assert.equal(run("solo.size"),0);assert.equal(run("nodes[1]"),otherNode);assert.equal(run("anchor"),anchor);assert.equal(get("voiceLayers").children.length,1);assert.equal(run("mixerControls.get(2).gain"),existingFader);
 run('toggleSolo("M1");removeLayer(aiTakes[0],true)');assert.equal(run("solo.size"),0);assert.equal(get("aiEmpty").hidden,false);
});

test("count-in schedules four audio-clock beats with sufficient lead and loop-aligned capture",()=>{
 const {countInPlan}=require("../suzy_ai/music/mrt3_looper.js");
 const first=countInPlan(0,4,1,true);
 assert.equal(first.beat,.5);assert.ok(Math.abs(first.start-3.15)<1e-9);
 assert.deepEqual(first.times.map(t=>Math.round(t*100)),[115,165,215,265]);
 const next=countInPlan(2,4,5.8);
 assert.equal(next.start,10);assert.deepEqual(next.times,[8,8.5,9,9.5]);
 const eight=countInPlan(0,8,1,true);assert.equal(eight.beat,.5);
});
test("voice count-in clicks are scheduled and cancelled without entering capture graph",async()=>{
 const {run,get}=stageHarness();
 await run("overdub()");
 assert.equal(run("voiceTake.clicks.length"),4);
 assert.equal(run("voiceTake.node.opts.processorOptions.startFrame"),Math.round(3.15*48000));
 assert.equal(run("voiceTake.clicks[0].osc.frequency.value"),1320);
 assert.equal(run("voiceTake.clicks[1].osc.frequency.value"),880);
 const click=run("voiceTake.clicks[0].osc");
 run("cancelVoiceTake();refresh()");
 assert.equal(click.stopped,true);assert.equal(get("countBeat").hidden,true);
 run('$("countClicks").checked=false');
 await run("overdub()");assert.equal(run("voiceTake.clicks.length"),0);assert.equal(run("voiceTake.plan.times.length"),4);
 run("cancelVoiceTake();refresh()");
});
test("AI layers mix concurrently, support independent controls and preserve nodes when human overdubs are inserted",async()=>{
 const {run,get}=stageHarness();
 run('cycleFrames=4;const c=allocate(1,4);c.getChannelData(0).fill(.1);appendHuman(c,"Choir");appendAI(c,"bass","Sub","human");');
 await run("play()");
 const firstAI=run("nodes[2]"),voice=run("nodes[1]"),anchor=run("anchor");
 run('appendAI(c,"drums","Pulse","human")');
 assert.equal(get("aiLayers").children.length,2);assert.equal(run("nodes[2]"),firstAI);assert.equal(run("gains[2].gain.value"),.6);assert.equal(run("gains[3].gain.value"),.6);
 assert.ok(Math.abs(run('mix().getChannelData(0)[0]')-.19)<1e-6);
 run('aiControls.get(2).gain.value="30";aiControls.get(2).gain.oninput();aiControls.get(1).mute.onclick()');
 assert.equal(run("gains[2].gain.value"),0);assert.equal(run("gains[3].gain.value"),.3);
 assert.ok(Math.abs(run('renderInput("mix").getChannelData(0)[0]')-.1)<1e-6);
 run('appendHuman(c,"Choir")');
 assert.equal(run("nodes[1]"),voice);assert.equal(run("nodes[3]"),firstAI);assert.equal(run("gains[3].gain.value"),0);assert.equal(run("gains[4].gain.value"),.3);assert.equal(run("anchor"),anchor);
 run('aiControls.get(2).solo.onclick()');assert.equal(run("gains[4].gain.value"),.3);assert.equal(run("gains[1].gain.value"),0);
 run('removeLayer(aiTakes[1],true)');assert.equal(run("solo.size"),0);assert.equal(run("nodes[3]"),firstAI);assert.equal(run("aiTakes.length"),1);
});

test("solo is additive across human and Magenta tracks; removal only clears its own solo",async()=>{
 const {run}=stageHarness();
 run('cycleFrames=4;const clip=allocate(1,4);clip.getChannelData(0).fill(.1);appendHuman(clip,"Choir");appendAI(clip,"bass","Sub","human");appendAI(clip,"drums","Pulse","human")');
 await run("play()");
 run('toggleSolo("V1");toggleSolo("M1")');
 assert.equal(run("solo.size"),2);assert.equal(run("gains[1].gain.value"),.7);assert.equal(run("gains[2].gain.value"),.6);assert.equal(run("gains[3].gain.value"),0);
 run('removeLayer(aiTakes[0],true)');assert.equal(run("solo.size"),1);assert.equal(run('solo.has("V1")'),true);assert.equal(run("gains[2].gain.value"),0);
 run("solo.clear();updateGain()");assert.equal(run("gains[2].gain.value"),.6);
});

test("role switching restores independent prompt drafts and presets",()=>{
 const {run,get}=stageHarness();
 run('chooseRole("drums");$("prompt").value="My broken rhythm";chooseRole("bass")');
 assert.match(get("prompt").value,/bass/);
 run('chooseRole("other","My spectral synth");chooseRole("drums")');
 assert.equal(get("prompt").value,"My broken rhythm");
 run('chooseRole("other")');assert.equal(get("prompt").value,"My spectral synth");
 for(const role of ["drums","bass","other","bass+drums","drums+other","bass+other","bass+drums+other"]){
  run('chooseRole('+JSON.stringify(role)+')');assert.ok(get("prompt").value.length>0);
 }
});

test("transposed harmony and pitch shifting preserve intervals, duration and stereo alignment",()=>{
 const {transposedChords,pitchShiftChannels}=require("../suzy_ai/music/mrt3_looper.js");
 assert.deepEqual(transposedChords(0),BANKS.chamber);
 assert.deepEqual(transposedChords(3)[0][1],BANKS.chamber[0][1].map(x=>x+3));
 const a=Float32Array.from({length:48000},(_,i)=>.4*Math.sin(2*Math.PI*220*i/48000)), right=Float32Array.from(a,x=>x*.5);
 for(const st of [-12,-5,7,12]){
  const [b,c]=pitchShiftChannels([a,right],48000,st);
  assert.equal(b.length,a.length);assert.equal(c.length,a.length);
  let crossings=0;
  for(let i=4800;i<43200;i++){if(b[i-1]<0&&b[i]>=0)crossings++;assert.ok(Math.abs(c[i]-b[i]*.5)<1e-6);}
  assert.ok(Math.abs(crossings/.8-220*2**(st/12))<3);
 }
 assert.ok(Math.abs(a[100]-.4*Math.sin(2*Math.PI*220*100/48000))<1e-6);
});

test("per-track pitch is non-destructive and swaps only that playback node at the same phase",async()=>{
 const {run}=stageHarness();
 run('const clip=allocate(1,12000);for(let i=0;i<clip.length;i++)clip.getChannelData(0)[i]=.2*Math.sin(2*Math.PI*220*i/48000);setSource(clip,"Import");appendHuman(clip,"Choir");appendAI(clip,"bass","Sub","human")');
 await run("play()");
 const anchor=run("anchor"),source=run("nodes[0]"),voice=run("nodes[1]"),ai=run("nodes[2]");
 run('ctx.currentTime=1.2;transposeLayer(voiceLayers[0],false,7)');
 assert.equal(run("anchor"),anchor);assert.equal(run("nodes[0]"),source);assert.equal(run("nodes[2]"),ai);assert.notEqual(run("nodes[1]"),voice);
 assert.equal(run("voiceLayers[0].buffer.length"),12000);assert.equal(run("voiceLayers[0].original===clip"),true);
 assert.ok(Math.abs(run("nodes[1].offset")-(1.215-anchor))<1e-8);
 run('transposeLayer(voiceLayers[0],false,0);transposeLayer(aiTakes[0],true,-5);transposeSource(12)');
 assert.equal(run("voiceLayers[0].buffer===clip"),true);assert.equal(run("aiTakes[0].original===clip"),true);assert.equal(run("sourceOriginal===clip"),true);
 assert.equal(run("source.length"),12000);assert.equal(run("anchor"),anchor);
 run('transposeSource(0);transposeLayer(aiTakes[0],true,0)');
 assert.equal(run("source===clip&&aiTakes[0].buffer===clip"),true);
});

test("arrangement validates bounded length, clip bounds and same-track overlap",()=>{
 const {arrangementLimit,validateArrangement}=require("../suzy_ai/music/mrt3_looper.js");
 const tracks=new Map([["A",{}],["V1",{}]]);
 const clip={id:1,track:"A",start:1,repeats:2};
 assert.equal(arrangementLimit(4*48000,48000),30);
 assert.equal(arrangementLimit(100,48000),64);
 assert.doesNotThrow(()=>validateArrangement([clip,{id:2,track:"V1",start:1,repeats:2}],8,192000,48000,tracks));
 assert.throws(()=>validateArrangement([clip,{id:2,track:"A",start:2,repeats:2}],8,192000,48000,tracks),/overlap/);
 assert.throws(()=>validateArrangement([clip],31,192000,48000,tracks),/120 seconds/);
 assert.throws(()=>validateArrangement([{...clip,start:7}],8,192000,48000,tracks),/fit/);
 assert.throws(()=>validateArrangement([{...clip,track:"missing"}],8,192000,48000,tracks),/existing take/);
});

test("arrangement has gaps, repeats, multiple tracks and precise export timing",()=>{
 const {run}=stageHarness();
 run('const a=allocate(1,4);a.getChannelData(0).set([.1,.2,.3,.4]);setSource(a,"Bass");const b=allocate(1,4);b.getChannelData(0).fill(.2);appendAI(b,"drums","Pulse","human");arrCycles=4;placeClip("A",1,2);placeClip("M1",2,1);');
 const rendered=run('arrangementAudio()');
 assert.equal(rendered.length,16);assert.equal(rendered.numberOfChannels,2);
 assert.equal(run("new DataView(wav(arrangementAudio())).getUint32(40,true)"),16*4);
 const expected=[0,0,0,0,.08,.16,.24,.32,.2,.28,.36,.44,0,0,0,0];
 for(let c=0;c<2;c++)for(let i=0;i<16;i++)assert.ok(Math.abs(rendered.getChannelData(c)[i]-expected[i])<1e-6);
 run('toggleSolo("M1")');assert.ok(Math.abs(run('arrangementAudio().getChannelData(0)[4]')-.08)<1e-6);
 run('aiTakes[0].muted=true');assert.ok(Math.abs(run('arrangementAudio().getChannelData(0)[8]')-.08)<1e-6);
 const json=run('arrangementTiming()');assert.equal(json.totalFrames,16);assert.equal(json.clips[0].startFrame,4);assert.equal(json.clips[0].durationFrames,8);assert.equal(json.clips[1].muted,true);
 assert.throws(()=>run('limitArrangement(2)'),/fit/);
 run('editClip(1,0,1);arrSelected=1;duplicateClip()');assert.equal(run('arrClips.length'),3);
 run('removeLayer(aiTakes[0],true)');assert.equal(run('arrClips.length'),2);
 assert.equal(run('source===a'),true);
 run('clearArrangement()');assert.equal(run('arrClips.length'),0);assert.equal(run('source===a'),true);
});

test("arrangement preview stops live transport, seeks by cycle, and leaves takes untouched",async()=>{
 const {run,get}=stageHarness();
 run('voiceSession=null;const a=allocate(1,192000);a.getChannelData(0).fill(.1);setSource(a,"Bass");arrCycles=4;placeClip("A",0,4);');
 await run("play()");const live=run("nodes[0]");
 run("setArrangementView(true)");assert.equal(live.stopped,true);assert.equal(get("liveView").hidden,true);assert.equal(get("arrangementView").hidden,false);
 run("arrSeek=1");await run("playArrangement()");
 const node=run("arrNode");assert.equal(node.offset,4);assert.equal(node.buffer.length,768000);assert.equal(run("arrPlaying"),true);
 assert.throws(()=>run('editClip(1,0,2)'),/Stop playback/);
 run("setArrangementView(false)");assert.equal(node.stopped,true);assert.equal(run("arrPlaying"),false);assert.equal(run("arrClips.length"),1);assert.equal(run("source===a"),true);
});

test("arrangement grid event handlers support click, drag, repeat selection and movement",()=>{
 const {run,get}=stageHarness();
 run('voiceSession=null;const a=allocate(1,192000);setSource(a,"Import");setArrangementView(true)');
 const grid=get("arrGrid"),row=grid.children[2];
 // Drag the take label onto the second cycle.
 const event={preventDefault(){},dataTransfer:{setData(){}}};
 row.children[0].ondragstart(event);row.children[2].ondragover(event);row.children[2].ondrop(event);
 assert.equal(run("arrClips[0].start"),1);
 assert.equal(get("arrStart").value,"2");assert.equal(get("arrRepeat").value,"1");
 run('editClip(arrSelected,1,3)');
 const newRow=grid.children[2],clip=newRow.children.at(-1);
 clip.ondragstart(event);newRow.children[5].ondragover(event);newRow.children[5].ondrop(event);
 assert.equal(run("arrClips[0].start"),4);assert.equal(run("arrClips[0].repeats"),3);
 grid.children[2].children[1].onclick();
 assert.equal(run("arrClips.length"),2);
 grid.children[2].children[5].onclick();assert.equal(run("arrClips.length"),2);assert.match(get("arrStatus").textContent,/overlap/);
});

test("AI declick repairs short isolated stereo impulses without altering the original or timing",()=>{
 const {declickChannels}=require("../suzy_ai/music/mrt3_looper.js");
 const n=48000,rate=48000,left=Float32Array.from({length:n},(_,i)=>.12*Math.sin(2*Math.PI*180*i/rate)),right=Float32Array.from(left,s=>s*.6);
 const at=17000;
 for(const [i,v] of [[-2,.12],[-1,.35],[0,.62],[1,.52],[2,.04],[3,-.21],[4,-.14]]){left[at+i]+=v;right[at+i]+=v*.65;}
 const raw=left.slice(),out=declickChannels([left,right],rate);
 assert.equal(out.spans.length,1);assert.equal(out.channels[0].length,n);assert.deepEqual(left,raw);
 assert.ok(Math.abs(out.channels[0][at]-out.channels[0][at+1])<.01);
 assert.ok(Math.abs(out.channels[0][at]-left[at])>.5);
 assert.equal(out.channels[0][at-100],left[at-100]);assert.equal(out.channels[1][at+100],right[at+100]);
 assert.ok(out.spans[0].end-out.spans[0].start<rate*.0012);
});

test("AI declick leaves ordinary sustained, percussive and step signals alone",()=>{
 const {declickChannels}=require("../suzy_ai/music/mrt3_looper.js"),rate=48000,n=48000;
 let seed=12345;
 const a=Float32Array.from({length:n},(_,i)=>{const t=(i%12000)/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;return .5*Math.sin(2*Math.PI*70*t)*Math.exp(-35*t)+.07*(seed/2147483648-1)*Math.exp(-70*t);});
 const result=declickChannels([a],rate);assert.equal(result.spans.length,0);assert.equal(result.channels[0],a);
 const step=new Float32Array(n);step.fill(.8,n/2);assert.equal(declickChannels([step],rate).spans.length,0);
 const clipped=new Float32Array(n).fill(1);assert.equal(declickChannels([clipped],rate).nearFullScale,n);
 assert.throws(()=>declickChannels([Float32Array.of(NaN)],rate),/non-finite/);
});

test("AI take repair is applied before live playback and arrangement export and can be bypassed",async()=>{
 const {run}=stageHarness();
 run('const a=allocate(1,192000);a.getChannelData(0).fill(.05);setSource(a,"Bass");const b=allocate(2,192000);for(let c=0;c<2;c++){b.getChannelData(c).fill(.1);b.getChannelData(c)[75840]=.9;b.getChannelData(c)[75841]=-.3;}appendAI(b,"drums","Pulse","human");arrCycles=2;placeClip("M1",0,2);');
 assert.equal(run("aiTakes[0].clicks"),1);
 assert.equal(run("aiTakes[0].rawBuffer===b"),true);
 assert.ok(Math.abs(run("aiTakes[0].buffer.getChannelData(0)[75840]")-.1)<1e-6);
 await run("play()");const live=run("nodes[1]"),anchor=run("anchor");
 assert.ok(Math.abs(run("nodes[1].buffer.getChannelData(0)[75840]")-.1)<1e-6);
 assert.ok(Math.abs(run("arrangementAudio().getChannelData(0)[75840]")-.06)<1e-6);
 assert.ok(Math.abs(run("arrangementAudio().getChannelData(0)[192000+75840]")-.06)<1e-6);
 run("aiControls.get(1).clean.onclick()");
 assert.equal(run("aiTakes[0].buffer===b"),true);assert.notEqual(run("nodes[1]"),live);assert.equal(run("anchor"),anchor);
 assert.ok(Math.abs(run("arrangementAudio().getChannelData(0)[75840]")-.54)<1e-6);
 run("aiControls.get(1).clean.onclick()");assert.equal(run("aiTakes[0].declick"),true);
 assert.equal(run("aiTakes[0].rawBuffer===b"),true);
});

test("live loop and arrangement edges match and loud stereo sums retain one dB of headroom",()=>{
 const {run}=stageHarness();
 run('const a=allocate(2,192000);a.getChannelData(0).fill(.95);a.getChannelData(1).fill(.475);setSource(a,"Import");appendHuman(a,"Voice");appendAI(a,"bass","Sub","human");arrCycles=1;fillArrangement()');
 const pad=run("pad(source,192000)");
 assert.equal(pad.getChannelData(0)[0],0);assert.equal(pad.getChannelData(0)[191999],0);assert.ok(Math.abs(pad.getChannelData(0)[10000]-.95)<1e-6);
 const limit=10**(-1/20),out=run("arrangementAudio()");
 assert.ok(Math.abs(out.getChannelData(0)[10000]-limit)<1e-6);assert.ok(Math.abs(out.getChannelData(1)[10000]-limit/2)<1e-6);
 assert.equal(out.getChannelData(0)[0],0);assert.equal(out.getChannelData(0)[191999],0);
 assert.ok(run("peak(mix())")<=limit+1e-6);
});

test("orchestral directions route only supported MRT3 roles and preserve independent prompt drafts",async()=>{
 const {run,sand,get}=stageHarness();
 const allowed=["bass","drums","other","bass+drums","bass+other","drums+other","bass+drums+other"];
 const routes=JSON.parse(run("JSON.stringify(Object.values(INSTRUMENTS).map(x=>x.role))"));
 assert.ok(routes.every(x=>allowed.includes(x)));
 run('chooseRole("strings");$("prompt").value="My evolving viola counterpoint";chooseRole("timpani")');
 assert.match(get("prompt").value,/timpani/);
 assert.match(get("instrumentRoute").textContent,/MRT3 drums/);
 run('chooseRole("strings")');assert.equal(get("prompt").value,"My evolving viola counterpoint");
 run('cycleFrames=4;const a=allocate(1,4);a.getChannelData(0).fill(.2);appendHuman(a,"Choir");chooseRole("cello");$("aiInput").value="human"');
 let request;
 sand.fetch=async(url,opts)=>{request=JSON.parse(opts.body);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}};
 run('decode=async()=>a');await run("generate()");
 assert.equal(request.role,"other");assert.match(request.prompt,/cello/);
 assert.equal(run("aiTakes[0].profile"),"cello");assert.equal(run("aiTakes[0].name"),"AI Cello");
 assert.match(run('arrangementTracks().get("M1").name'),/Cello/);
 run('chooseRole("timpani");$("aiInput").value="track:M1";aiTakes[0].muted=true;updateGain()');
 assert.ok(Math.abs(run('renderInput("track:M1").getChannelData(0)[1]')-.2)<1e-6);
 await run("generate()");assert.equal(request.role,"drums");assert.equal(run("aiTakes[1].profile"),"timpani");
 run('removeLayer(aiTakes[0],true)');assert.equal(get("aiInput").value,"human");
});

test("MIDI chord latch selects last four distinct held pitches and handles release/panic",()=>{
 const {MidiChord}=require("../suzy_ai/music/mrt3_looper.js"),m=new MidiChord();
 assert.deepEqual(m.receive([0x90,48,90]),[48]);
 for(const n of [55,60,64])m.receive([0x90,n,90]);
 assert.deepEqual(m.receive([0x90,67,90]),[55,60,64,67]);
 assert.equal(m.receive([0x80,67,0]),null);
 assert.equal(m.receive([0x90,64,0]),null);
 assert.deepEqual(m.receive([0x91,72,90]),[48,55,60,72]);
 assert.equal(m.receive([0x90,20,90]),null);
 assert.deepEqual(m.receive([0xb0,123,0]),[]);
 assert.deepEqual(m.receive([0x90,69,100]),[69]);
});

test("MIDI device opt-in, exact register, latch, and pad return use existing harmonizer",async()=>{
 const {run,sand,get}=stageHarness(),device={id:"keystation",name:"Keystation Mini",state:"connected"},access={inputs:new Map([["keystation",device]])};
 let config;
 sand.navigator={requestMIDIAccess:async opts=>{config=opts;return access;}};
 run('voiceSession.fx={port:{postMessage(v){globalThis.sent=v}}};drawChordPads()');
 await run("enableMidi()");
 assert.equal(config.sysex,false);assert.equal(get("midiDevice").value,"keystation");
 assert.equal(typeof device.onmidimessage,"function");
 device.onmidimessage({data:[0x90,48,100]});device.onmidimessage({data:[0x90,55,100]});device.onmidimessage({data:[0x90,60,100]});
 assert.equal(run("JSON.stringify(sent.notes)"),"[48,55,60]");assert.equal(run("sent.register"),"played");
 device.onmidimessage({data:[0x80,60,0]});assert.equal(run("JSON.stringify(sent.notes)"),"[48,55,60]");
 assert.match(get("activeChord").textContent,/MIDI/);
 run("selectVoicePad(2)");assert.equal(run("sent.register"),"close");assert.equal(run("JSON.stringify(sent.notes)"),JSON.stringify(BANKS.chamber[2][1]));
 run('$("voiceRegister").value="played";sendVoice()');assert.equal(run("sent.register"),"played");
 run("disableMidi()");assert.equal(device.onmidimessage,null);
});

test("expanded reverbs and phrase lengths remain bounded for local operations",()=>{
 const {reverbImpulse}=require("../suzy_ai/music/mrt3_looper.js"),rate=48000;
 for(const [kind,seconds,pre] of [["booth",.28,.004],["chamber",1.15,.012],["concert",2.4,.025],["dark",3.4,.038],["vault",5.2,.055]]){
  const ir=reverbImpulse(kind,rate);assert.equal(ir.length,Math.round((seconds+pre)*rate));assert.ok(ir.every(Number.isFinite));
  const custom=reverbImpulse(kind,rate,90);assert.equal(custom.length,Math.round(seconds*rate)+4320);assert.ok(custom.subarray(0,4320).every(x=>x===0));
 }
 const {run}=stageHarness();
 for(const seconds of [2,3,4,6,8])assert.equal(run('phraseSeconds('+seconds+')'),seconds);
 assert.equal(run('phraseSeconds(16)'),4);
});

test("virtual piano has a chromatic keyboard, safe octave range, and four-note last-press priority",()=>{
 const {VirtualPiano,pianoKeyIndex}=require("../suzy_ai/music/mrt3_looper.js"),p=new VirtualPiano();
 assert.deepEqual(p.layout().map(k=>k.note),Array.from({length:17},(_,i)=>60+i));
 assert.equal(p.layout().filter(k=>k.black).length,7);
 assert.equal(pianoKeyIndex({code:"KeyA",key:"a",target:{tagName:"BODY"}}),0);
 assert.equal(pianoKeyIndex({key:";",target:{tagName:"BUTTON"}}),16);
 assert.equal(pianoKeyIndex({code:"KeyW",target:{tagName:"INPUT",type:"text"}}),-1);
 assert.equal(pianoKeyIndex({code:"KeyW",target:{tagName:"INPUT",type:"text"}},true),1);
 assert.equal(pianoKeyIndex({code:"KeyW",metaKey:true}),-1);
 assert.equal(pianoKeyIndex({code:"KeyW",target:{isContentEditable:true}}),-1);
 assert.deepEqual(p.press("a",0),[60]);assert.equal(p.press("a",0),null);
 for(const offset of [4,7,11])p.press("key:"+offset,offset);
 assert.deepEqual(p.press("upper",12),[64,67,71,72]);
 p.octave(1);assert.equal(p.base,72);assert.equal(p.held.size,0);
 assert.deepEqual(p.press("a",0),[72]);
 p.octave(-99);assert.equal(p.base,36);assert.equal(p.layout().at(-1).note,52);
 assert.equal(p.press("out",17),null);
});

test("computer piano sends exact polyphonic notes; key releases latch and mode restores chord pads",()=>{
 const {run,sand,get}=stageHarness();
 run('voiceSession.fx={port:{postMessage(v){globalThis.sent=v}}};drawChordPads();setPianoMode(true)');
 assert.equal(get("pianoPanel").hidden,false);assert.equal(get("padPanel").hidden,true);
 assert.equal(get("pianoKeys").children.length,17);
 const event=(code,key=code.slice(-1).toLowerCase(),target={tagName:"BODY"},extra={})=>({code,key,target,preventDefault(){this.prevented=true;},...extra});
 const keydown=e=>{sand.event=e;run("performanceKeyDown(event)");return e;},keyup=e=>{sand.event=e;run("performanceKeyUp(event)");};
 for(const code of ["KeyA","KeyD","KeyG","KeyJ"])assert.equal(keydown(event(code)).prevented,true);
 assert.equal(run("JSON.stringify(sent.notes)"),"[60,64,67,71]");assert.equal(run("sent.register"),"played");
 assert.equal(run("piano.held.size"),4);assert.match(get("activeChord").textContent,/PIANO/);
 // Release after focus changed to a prompt; keep last chord but free ownership.
 for(const code of ["KeyA","KeyD","KeyG","KeyJ"])keyup(event(code,"",{tagName:"TEXTAREA"}));
 assert.equal(run("piano.held.size"),0);assert.equal(run("JSON.stringify(sent.notes)"),"[60,64,67,71]");
 assert.match(get("pianoHeld").textContent,/latched/);
 assert.equal(keydown(event("KeyS","s",{tagName:"TEXTAREA"})).prevented,undefined);
 assert.equal(run("piano.held.size"),0);
 keydown(event("KeyS","s",{tagName:"BUTTON"}));assert.equal(run("JSON.stringify(sent.notes)"),"[62]");
 keydown(event("KeyS","s",{tagName:"BUTTON"},{repeat:true}));assert.equal(run("piano.held.size"),1);
 run("releaseAllPiano()");assert.equal(run("piano.held.size"),0);
 run("changePianoOctave(-1)");keydown(event("KeyA"));assert.equal(run("JSON.stringify(sent.notes)"),"[48]");
 run("setPianoMode(false)");assert.equal(get("pianoPanel").hidden,true);assert.equal(get("padPanel").hidden,false);
 keydown(event("KeyA"));assert.equal(run("voiceChord"),4);assert.equal(run("sent.register"),"close");
});

test("virtual mouse/pointer presses share note ownership, releases and USB MIDI remain independent",()=>{
 const {run,get}=stageHarness();run('voiceSession.fx={port:{postMessage(v){globalThis.sent=v}}};setPianoMode(true)');
 const e={pointerId:1,button:0,preventDefault(){}},button=get("pianoKeys").children[0];
 button.onpointerdown(e);assert.equal(run("JSON.stringify(sent.notes)"),"[60]");
 run('pianoPress("key:0",0)');assert.equal(run("piano.held.size"),2);
 button.onpointercancel(e);assert.equal(run("piano.held.size"),1);
 run('pianoRelease("key:0")');assert.equal(run("piano.held.size"),0);
 assert.equal(run("JSON.stringify(sent.notes)"),"[60]");
 run('handleMidi({data:[0x90,55,90]})');assert.equal(run("midiOrigin"),"usb");
 assert.equal(run("JSON.stringify(sent.notes)"),"[55]");
 run('pianoPress("key:4",4);disableMidi()');assert.equal(run("midiOrigin"),"piano");assert.equal(run("JSON.stringify(sent.notes)"),"[64]");
});

test("QA routing uses the same audible mix with measurable human and AI contributions",()=>{
 const {run}=stageHarness();
 // Distinct signals: human alternates, AI is constant. The mixed samples prove
 // both paths contribute, rather than just relying on track labels.
 run('cycleFrames=4;const h=allocate(1,4),a=allocate(1,4);h.getChannelData(0).set([.2,-.2,.2,-.2]);a.getChannelData(0).fill(.1);appendHuman(h,"Choir");appendAI(a,"other","Strings","human");');
 assert.deepEqual([...run('renderInput("mix").getChannelData(0)')],[...run('mix().getChannelData(0)')]);
 const samples=[...run('renderInput("mix").getChannelData(0)')];
 assert.ok(Math.abs(samples[0]-.20)<1e-6);assert.ok(Math.abs(samples[1]+.08)<1e-6);
 run('const plan=inputPlan("mix"),q=qaBegin(plan,wav(renderInput("mix",plan)),"strings","other","strings");');
 assert.equal(run("q.record.human.rms_dbfs"),-17.1);assert.equal(run("q.record.ai.rms_dbfs"),-24.4);
 assert.equal(run("q.record.tracks[0].weight"),.7);assert.equal(run("q.record.tracks[1].weight"),.6);
 run('toggleSolo("M1");const soloPlan=inputPlan("mix");');
 assert.equal(run("soloPlan.rows[0].reason"),"not soloed");assert.equal(run("soloPlan.rows[0].weight"),0);
 assert.equal(run('qaGroupLevel(soloPlan.rows.filter(t=>t.group==="human"),4).rms_dbfs'),null);
 assert.equal(run('inputPlan("human").rows[0].weight'),.7);assert.equal(run('inputPlan("human").rows[1].reason'),"not selected");
 run('aiTakes[0].muted=true;$( "masterGain").value=0');
 assert.equal(run('inputPlan("track:M1").rows[1].weight'),1);
 assert.equal(run('inputPlan("latest").rows[0].weight'),1);
 assert.equal(run('inputPlan("mix").rows[1].weight'),0);
 assert.equal(run('q.record.tracks[0].weight'),.7); // snapshot unchanged
});
test("opt-in QA retains the exact request and raw response, and matches server hashes",async()=>{
 const {run,sand,get}=stageHarness(),crypto=require("node:crypto");
 sand.crypto=crypto.webcrypto;
 const hash=b=>crypto.createHash("sha256").update(Buffer.from(b)).digest("hex");
 run('cycleFrames=4;const h=allocate(1,4),a=allocate(1,4);h.getChannelData(0).fill(.2);a.getChannelData(0).fill(.1);appendHuman(h,"Choir");appendAI(a,"other","Strings","human");$("qaCapture").checked=true;$("aiInput").value="mix";chooseRole("cello");');
 run('const raw=wav(a);decode=async()=>a');
 let sent,qaId,resolveFetch;
 sand.fetch=(url,opts)=>{sent=Buffer.from(JSON.parse(opts.body).wav,"base64");qaId=opts.headers["X-Toast-QA"];return new Promise(resolve=>resolveFetch=resolve);};
 const pending=run("generate()");
 assert.ok(qaId);assert.equal(run('qaHistory[0].record.mode'),"mix");
 assert.deepEqual(sent,Buffer.from(run("qaHistory[0].inputWav")));
 assert.ok(Math.abs(sent.readInt16LE(44)/32768-.2)<.0001);
 run('voiceLayers[0].gain=0;aiTakes[0].muted=true;updateGain()');
 const raw=run("raw"),hashes={"X-Toast-QA":qaId,"X-Toast-QA-Input-SHA256":hash(sent),"X-Toast-QA-Output-SHA256":hash(raw)};
 resolveFetch({ok:true,headers:{get:k=>hashes[k]},arrayBuffer:async()=>raw});await pending;
 assert.equal(run("qaHistory[0].record.status"),"complete");
 assert.equal(run("qaHistory[0].record.input.sha256"),hash(sent));
 assert.equal(run("qaHistory[0].record.server.input_sha256"),hash(sent));
 assert.equal(run("qaHistory[0].record.output.sha256"),hash(raw));
 assert.equal(run("qaHistory[0].record.server.output_sha256"),hash(raw));
 assert.equal(run("qaHistory[0].record.output.take_id"),2);
 assert.equal(run("qaHistory[0].record.tracks[0].weight"),.7);
 assert.deepEqual(Buffer.from(run("qaHistory[0].outputWav")),Buffer.from(raw));
 assert.equal(get("qaLog").disabled,false);
});
test("QA retention is bounded; failed requests keep input, opt-out keeps no new capture",async()=>{
 const {run,sand}=stageHarness();
 run('cycleFrames=4;const a=allocate(1,4);a.getChannelData(0).fill(.2);appendHuman(a,"Choir");$("aiInput").value="human";chooseRole("strings");$("qaCapture").checked=true;');
 sand.fetch=async()=>({ok:false,json:async()=>({error:"Render cancelled."})});
 for(let i=0;i<6;i++)await run("generate()");
 assert.equal(run("qaHistory.length"),4);assert.equal(run("qaHistory[0].record.status"),"failed");
 assert.equal(run("qaHistory[0].record.error"),"Render cancelled.");assert.equal(run("qaHistory[0].outputWav"),null);
 assert.equal(run("busy"),false);
 run('$("qaCapture").checked=false;const last=qaHistory[0].record.id;');
 await run("generate()");assert.equal(run("qaHistory[0].record.id"),run("last"));
 run('qaHistory.forEach(q=>q.outputWav=new ArrayBuffer(8*1024*1024));qaTrim()');
 assert.equal(run("qaHistory.length"),2);
});

test("QA explains silent selected mixes without dispatching inference",async()=>{
 const {run,sand}=stageHarness();
 run('cycleFrames=4;const h=allocate(1,4);h.getChannelData(0).fill(.2);appendHuman(h,"Choir");$("aiInput").value="mix";$("qaCapture").checked=true;chooseRole("strings");$("masterGain").value=0;');
 let requests=0;sand.fetch=async()=>{requests++;throw Error("unexpected request");};
 await run("generate()");
 assert.equal(requests,0);
 assert.equal(run("qaHistory[0].record.status"),"failed");
 assert.equal(run("qaHistory[0].record.input.rms_dbfs"),null);
 assert.equal(run("qaHistory[0].record.human.rms_dbfs"),null);
 assert.equal(run("qaHistory[0].record.tracks[0].reason"),"zero gain");
});

test("score ledger preserves immutable request dependencies and marks bounded history honestly",()=>{
 const {ScoreLedger,scoreNotation}=require("../suzy_ai/music/mrt3_looper.js");
 const s=new ScoreLedger({id:"session-a",now:()=>"2026-12-13T20:00:00Z",clock:()=>({context_frame:100}),limits:{events:5,takes:2,renders:1}});
 const uid=s.createTake("V1",{name:"Choir",kind:"human",frames:4,current:{transpose:0}});
 const r={id:"r1",mode:"mix",profile:"strings",status:"rendering",tracks:[{id:"V1",...s.takeRef("V1"),weight:.7,rms_dbfs:-20}]};
 s.beginRender(r);s.reviseTake("V1",{transpose:2});s.removeTake("V1");
 r.status="complete";r.output={take_uid:s.uid("M1")};s.finishRender(r);
 s.createTake("M1",{name:"Strings",kind:"ai",generation_id:"r1"});s.createTake("M2",{name:"Other",kind:"ai"});
 s.beginRender({id:"r2",status:"rendering"});
 const data=s.snapshot({cycle_frames:192000,sample_rate:48000});
 assert.equal(data.schema,"toast-score-v1");assert.equal(uid,"session-a:V1");assert.equal(data.takes[0].revision,2);
 assert.equal(data.takes[0].active,false);assert.equal(data.renders[0].tracks[0].revision,1);
 assert.equal(data.events.length,5);assert.equal(data.complete,false);assert.ok(data.dropped.events>0);assert.equal(data.dropped.takes,1);assert.equal(data.dropped.renders,1);
 assert.match(scoreNotation(data),/LISTEN  V1@r1/);assert.match(scoreNotation(data),/incomplete/);
 data.takes[0].name="changed export";assert.equal(s.snapshot().takes[0].name,"Choir");
 const bytes=new ScoreLedger({id:"tiny",limits:{event_bytes:1}});assert.equal(bytes.snapshot().events.length,0);assert.equal(bytes.snapshot().complete,false);
});

test("score records actual model lineage, gain stages, receipts and revisions even with QA audio off",async()=>{
 const {run,sand}=stageHarness(),crypto=require("node:crypto");sand.crypto=crypto.webcrypto;
 const hash=b=>crypto.createHash("sha256").update(Buffer.from(b)).digest("hex");
 run('cycleFrames=4;const h=allocate(1,4),a=allocate(1,4);h.getChannelData(0).set([.2,-.2,.2,-.2]);a.getChannelData(0).fill(.1);appendHuman(h,"Choir");chooseRole("strings");$("aiInput").value="human";const raw=wav(a);decode=async()=>a;');
 const requests=[];
 sand.fetch=async(url,opts)=>{
  const bytes=Buffer.from(JSON.parse(opts.body).wav,"base64"),id=opts.headers["X-Toast-QA"],raw=run("raw");
  requests.push({bytes,id});
  const headers={"X-Toast-QA":id,"X-Toast-QA-Input-SHA256":hash(bytes),"X-Toast-QA-Output-SHA256":hash(raw)};
  return {ok:true,headers:{get:k=>headers[k]},arrayBuffer:async()=>raw};
 };
 await run("generate()");
 run('toggleAIClean(aiTakes[0]);$("aiInput").value="mix";chooseRole("violin");');
 await run("generate()");
 assert.equal(run("qaHistory.length"),0);
 let data=run("scoreSnapshot()");
 assert.equal(data.renders.length,2);assert.equal(data.takes.length,3);
 const first=data.renders[0],second=data.renders[1];
 assert.deepEqual([...first.tracks.filter(t=>t.weight>0).map(t=>t.id)],["V1"]);
 assert.deepEqual([...second.tracks.filter(t=>t.weight>0).map(t=>t.id)],["V1","M1"]);
 assert.equal(second.tracks[1].revision,2);
 assert.equal(second.tracks[1].uid,data.takes[1].uid);assert.equal(data.takes[2].generation_id,second.id);
 assert.equal(second.input.sha256,hash(requests[1].bytes));assert.equal(second.output.sha256,hash(run("raw")));
 assert.equal(second.verification.request,"match");assert.equal(second.verification.input,"match");assert.equal(second.verification.output,"match");
 assert.equal(first.gain_staging.live_headroom_applied,false);assert.equal(second.gain_staging.live_headroom_applied,true);
 assert.equal(second.gain_staging.final_limiter_gain,1);assert.equal(second.input.full_scale_samples,0);
 run('removeLayer(aiTakes[0],true);placeClip("M2",1,2);$("scoreTitle").value="Latent score";$("scoreNotes").value="A quiet counterpoint";');
 data=run("scoreSnapshot()");
 assert.equal(data.takes[1].active,false);assert.equal(data.renders[1].tracks[1].revision,2);
 assert.equal(data.state.arrangement.clips[0].startFrame,4);assert.equal(data.state.arrangement.clips[0].durationFrames,8);
 assert.equal(data.state.arrangement.clips[0].uid,data.takes[2].uid);
 assert.match(run("ToastLooper.scoreNotation(scoreSnapshot())"),/LISTEN  V1@r1 \+ M1@r2/);
 assert.match(run("ToastLooper.scoreNotation(scoreSnapshot())"),/M2 @ frame 4 × 2 cycles/);
 assert.match(run("ToastLooper.scoreNotation(scoreSnapshot())"),/COMPOSER NOTES \(manual\)/);
 const json=JSON.stringify(data);assert.ok(!json.includes('"inputWav"')&&!json.includes('"rawBuffer"')&&!json.includes('"buffer"'));
});

test("score capture logs scheduled frames, observed chord controls and worklet measurements",async()=>{
 const {run}=stageHarness();
 run('voiceSession.fx=mockFX;$("loopSeconds").value="2";');
 await run("overdub()");
 run('const start=voiceTake.plan.start;ctx.currentTime=start+.2;selectVoicePad(1);const frames=voiceTake.frames;ctx.currentTime=start+2;voiceTake.node.port.onmessage({data:{type:"complete",frames,data:new Float32Array(frames).fill(.1),peak:.1,hot:0,missing:0}})');
 await new Promise(resolve=>setImmediate(resolve));
 const data=run("scoreSnapshot()"),take=data.takes[0];
 assert.equal(take.kind,"human");assert.equal(take.frames,96000);
 assert.equal(take.capture.start_frame,Math.round(run("start")*48000));
 assert.equal(take.capture.count_in_frames.length,4);assert.equal(take.capture.near_full_scale_samples,0);
 assert.ok(data.events.some(e=>e.type==="clock.established"));
 assert.ok(data.events.some(e=>e.type==="voice.control"&&e.context_frame===Math.round((run("start")+.2)*48000)));
 assert.match(run("ToastLooper.scoreNotation(scoreSnapshot())"),/CONTROL \+0\.200s/);
 assert.match(run("ToastLooper.scoreNotation(scoreSnapshot())"),/TARGETS at start \(control intent\)/);
});

test("score inspection and export preserve live playback and new jam IDs cannot collide",async()=>{
 const {run,sand,get}=stageHarness();
 run('cycleFrames=4;const h=allocate(1,4);h.getChannelData(0).fill(.2);appendHuman(h,"Choir");');
 await run("play()");
 const old=run('scoreSnapshot().takes[0].uid'),node=run("nodes[1]"),anchor=run("anchor");
 run('setScoreView(true)');
 assert.equal(run("nodes[1]"),node);assert.equal(run("anchor"),anchor);assert.equal(get("scoreView").hidden,false);assert.equal(get("liveView").hidden,true);
 assert.match(get("scoreText").textContent,/V1  HUMAN \/ Choir/);
 sand.saved=[];run('qaSave=(data,name,mime)=>saved.push({data,name,mime});exportScore("json");exportScore("text");exportScore("events");');
 assert.equal(JSON.parse(sand.saved[0].data).takes[0].uid,old);
 assert.match(sand.saved[1].data,/TOAST\/\/SCORE/);
 for(const line of sand.saved[2].data.trim().split("\n"))assert.equal(JSON.parse(line).session_id,run("scoreLedger.id"));
 run('setScoreView(false);resetJam();cycleFrames=4;appendHuman(h,"Choir again");');
 assert.notEqual(run('scoreSnapshot().takes[0].uid'),old);assert.equal(run("scoreSnapshot().takes.length"),1);
});

test("score records failed and silent requests without creating phantom model takes",async()=>{
 const {run,sand}=stageHarness();
 run('cycleFrames=4;const h=allocate(1,4);h.getChannelData(0).fill(.2);appendHuman(h,"Choir");chooseRole("strings");$("aiInput").value="mix";');
 let count=0;sand.fetch=async()=>{count++;return {ok:false,json:async()=>({error:"Render cancelled."})};};
 await run("generate()");
 run('$("masterGain").value=0;');await run("generate()");
 const data=run("scoreSnapshot()");
 assert.equal(count,1);assert.equal(data.renders.length,2);assert.equal(data.takes.length,1);
 assert.equal(data.renders[0].status,"failed");assert.equal(data.renders[0].dispatched,true);
 assert.equal(data.renders[1].status,"failed");assert.equal(data.renders[1].dispatched,false);
 assert.equal(data.renders[1].input.rms_dbfs,null);
 assert.match(run("ToastLooper.scoreNotation(scoreSnapshot())"),/Render cancelled/);
});

test("soundbank saves immutable take revisions, includes generation provenance, and does not stop the jam",async()=>{
 const {run,sand,get}=stageHarness();
 const requests=[];
 sand.fetch=async(url,opts)=>{
  assert.equal(url,"/api/soundbank");
  const body=JSON.parse(opts.body);requests.push(body);
  return {ok:true,json:async()=>({id:"sample-"+requests.length,sha256:"receipt",name:body.metadata.name})};
 };
 run('cycleFrames=480;const clip=allocate(1,480);clip.getChannelData(0).fill(.25);appendHuman(clip,"Choir");appendAI(clip,"other","Strings","human","strings","render-1");scoreLedger.beginRender({id:"render-1",status:"rendering",tracks:[{uid:scoreLedger.uid("V1"),revision:1}]});scoreLedger.finishRender({id:"render-1",status:"complete",tracks:[{uid:scoreLedger.uid("V1"),revision:1}]});');
 await run("play()");
 const node=run("nodes[1]");await run("bankSaveAll()");
 assert.equal(requests.length,2);assert.equal(requests[0].metadata.kind,"human");assert.equal(requests[1].metadata.provenance.render.status,"complete");
 assert.equal(requests[1].metadata.provenance.render.tracks[0].uid,requests[0].metadata.take_uid);
 const bytes=Buffer.from(requests[0].wav,"base64");assert.equal(bytes.toString("ascii",0,4),"RIFF");assert.equal(bytes.readInt16LE(44),8191);
 assert.equal(run("nodes[1]"),node);assert.equal(run("bankPending"),0);
 assert.equal(run("scoreLedger.events.filter(e=>e.type==='soundbank.saved').length"),2);
 run('scoreRevise("M1",clip,{transpose:2})');await run('bankSave("M1")');
 assert.equal(requests[2].metadata.revision,2);
 assert.equal(get("bankMixerStatus").textContent,"Saved to disk · AI 1 · Chamber strings");
});

test("soundbank import preserves source identity, clock and conditioning classification",async()=>{
 const {run,sand}=stageHarness();
 run('const clip=allocate(1,192000);clip.getChannelData(0).fill(.2);decode=async()=>clip;bankActive=true;');
 const sample={id:"sample-id",name:"Old strings"};
 sand.sample=sample;
 sand.fetch=async url=>{
  if(url.endsWith("/wav"))return {ok:true,arrayBuffer:async()=>new ArrayBuffer(10)};
  return {ok:true,json:async()=>({id:"sample-id",sha256:"verified",kind:"ai",metadata:{take_uid:"old:M1",revision:3}})};
 };
 await run("bankImport(sample)");
 assert.equal(run("durationFrames()"),192000);assert.equal(run('scoreLedger.takes.get("A").kind'),"soundbank");
 assert.equal(run('scoreLedger.takes.get("A").origin_take_uid'),"old:M1");
 const rows=run('inputPlan("human").rows');assert.equal(rows[0].group,"human");assert.equal(rows[0].origin_kind,"ai");assert.equal(rows[0].soundbank_sample_id,"sample-id");
 run("bankActive=true;");await run("bankImport(sample)");
 assert.equal(run("voiceLayers.length"),1);assert.equal(run("durationFrames()"),192000);
 assert.equal(run('scoreLedger.takes.get("V1").origin_revision'),3);
});

test("auto-archive is opt-in and stores AI only once final render provenance exists",async()=>{
 const {run,sand,get}=stageHarness();let saves=[];
 sand.fetch=async(url,opts)=>{
  if(url==="/api/soundbank"){const body=JSON.parse(opts.body);saves.push(body);return {ok:true,json:async()=>({id:"saved",sha256:"hash",name:body.metadata.name})};}
  return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1),headers:{get:()=>null}};
 };
 run('cycleFrames=4;const clip=allocate(1,4);clip.getChannelData(0).fill(.25);appendHuman(clip,"Choir");');
 assert.equal(saves.length,0);
 get("bankAuto").checked=true;
 run('appendHuman(clip,"Choir 2");decode=async()=>clip;$( "aiInput").value="human";$( "role").value="strings";$( "prompt").value="Strings";');
 await run("generate()");await run("bankQueue");
 assert.equal(saves.length,2);assert.equal(saves[0].metadata.kind,"human");
 assert.equal(saves[1].metadata.kind,"ai");assert.equal(saves[1].metadata.provenance.render.status,"complete");
 assert.ok(saves[1].metadata.provenance.render.verification);
});

test("failed soundbank save is visible and does not create a false score receipt",async()=>{
 const {run,sand,get}=stageHarness();
 run('cycleFrames=4;const clip=allocate(1,4);appendHuman(clip,"Choir");');
 sand.fetch=async()=>({ok:false,status:503,json:async()=>({error:"disk full"})});
 assert.equal(await run('bankSave("V1")'),null);
 assert.match(get("bankMixerStatus").textContent,/disk full/);
 assert.equal(run('scoreLedger.events.filter(e=>e.type==="soundbank.saved").length'),0);
 assert.equal(run("voiceLayers.length"),1);assert.equal(run("bankPending"),0);
});

test("named bank saves ten current tracks and reopens the mixer without regenerating",async()=>{
 const {run,sand,get}=stageHarness();
 run('cycleFrames=480;const clip=allocate(1,480);clip.getChannelData(0).fill(.25);for(let i=0;i<4;i++)appendHuman(clip,"Choir");for(let i=0;i<6;i++)appendAI(clip,"other","Strings","mix","strings");voiceLayers[0].gain=.47;aiTakes[0].muted=true;solo.add("V2");$( "masterGain").value=75;$( "scoreTitle").value="Chamber experiment";$( "collectionName").value="Chamber experiment";bankActive=true;');
 const samples=new Map(),requests=[];let snapshot=null;
 let collection={id:"bank-one",name:"Chamber experiment",count:0,capacity:100,has_snapshot:false,sample_ids:[]};
 sand.fetch=async(url,opts={})=>{
  requests.push(url);const data=opts.body?JSON.parse(opts.body):null;let value;
  if(url==="/api/soundbank/collections"&&opts.method==="POST")value=collection;
  else if(url==="/api/soundbank"&&opts.method==="POST"){
   const id="sample-"+(samples.size+1);
   value={id,name:data.metadata.name,kind:data.metadata.kind,metadata:data.metadata,sha256:"hash-"+id,frames:480,channels:1,sample_rate:48000,created_at:"2026-12-14",filename:id+".wav",favorite:false};samples.set(id,value);
  }else if(url==="/api/soundbank/collections/bank-one/add"){
   snapshot=data.snapshot;collection={...collection,count:data.sample_ids.length,has_snapshot:true,sample_ids:data.sample_ids};value=collection;
  }else if(url==="/api/soundbank/collections/bank-one")value={...collection,snapshot};
  else if(url.startsWith("/api/soundbank/collections?"))value={collections:[collection],next_offset:null};
  else if(url.startsWith("/api/soundbank?"))value={samples:[...samples.values()],count:samples.size,next_offset:null,root:"/test"};
  else if(url.endsWith("/wav"))return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)};
  else if(url.startsWith("/api/soundbank/sample-"))value=samples.get(url.split("/").at(-1));
  else throw Error("unexpected request "+url);
  return {ok:true,json:async()=>value};
 };
 run('arrCycles=4;placeClip("V1",0,4);filmAdd({scene:"harbour",palette:"afterimage",seed:"Night",caption:"Rain",start:0,repeats:2});filmAdd({scene:"window",palette:"violet",seed:"Room",caption:"",start:2,repeats:2});$("visualFormat").value="landscape";');
 await run("collectionSaveJam()");
 assert.equal(snapshot.arrangement.clips[0].repeats,4);assert.equal(snapshot.arrangement.film.clips[1].scene,"window");
 assert.equal(samples.size,10);assert.equal(snapshot.tracks.length,10);assert.equal(snapshot.master_gain,.75);
 assert.equal(snapshot.tracks[0].gain,.47);assert.equal(snapshot.tracks[1].solo,true);assert.equal(snapshot.tracks[4].muted,true);
 assert.equal(run("collectionId"),"bank-one");assert.match(get("bankMixerStatus").textContent,/10\/100/);
 run('decode=async()=>clip;');
 const old=run("scoreLedger.id");await run("collectionRestore()");
 assert.notEqual(run("scoreLedger.id"),old);
 assert.equal(run("voiceLayers.length"),4);assert.equal(run("aiTakes.length"),6);assert.equal(run("durationFrames()"),480);
 assert.equal(run("voiceLayers[0].gain"),.47);assert.equal(run("aiTakes[0].muted"),true);assert.equal(run('solo.has("V2")'),true);
 assert.equal(run('scoreLedger.takes.get("M1").kind'),"soundbank");assert.match(run('scoreLedger.takes.get("M1").origin_take_uid'),/:M1$/);
 assert.equal(run('inputPlan("mix").rows.filter(t=>t.group==="ai").length'),6);
 assert.equal(run("nodes.length"),0);assert.equal(requests.filter(x=>x==="/api/render").length,0);
 assert.equal(run("bankActive"),false);
 assert.equal(run("arrClips.length"),1);assert.equal(run("filmClips.length"),2);assert.equal(run("visualSettings().format"),"landscape");assert.equal(run("arrangementTiming().film.frames[2].scene"),"window");
});

test("failed snapshot audio load preserves the current jam and makes no partial restore",async()=>{
 const {run,sand}=stageHarness();
 run('cycleFrames=480;const clip=allocate(1,480);clip.getChannelData(0).fill(.25);appendHuman(clip,"Original");bankActive=true;collectionId="broken";collectionDetail={has_snapshot:true};');
 const old=run("scoreLedger.id");
 sand.fetch=async url=>url.endsWith("/broken")?{ok:true,json:async()=>({snapshot:{tracks:[{sample_id:"missing"}]}})}:{ok:false,status:404,json:async()=>({error:"Missing sample"})};
 await assert.rejects(run("collectionRestore()"),/Missing sample/);
 assert.equal(run("scoreLedger.id"),old);assert.equal(run("voiceLayers.length"),1);assert.equal(run("bankLoading"),false);
});

test("old saved AI samples can be added as AI mixer layers without a new model render",async()=>{
 const {run,sand}=stageHarness();
 run('const clip=allocate(1,480);clip.getChannelData(0).fill(.25);decode=async()=>clip;bankActive=true;');
 sand.sample={id:"historical-ai",name:"Old cello"};
 sand.fetch=async url=>url.endsWith("/wav")?{ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}:{ok:true,json:async()=>({id:"historical-ai",sha256:"hash",kind:"ai",metadata:{take_uid:"old:M1",revision:1,provenance:{render:{profile:"cello",prompt:"cello",mode:"mix"}}}})};
 await run("bankImport(sample,true)");
 assert.equal(run("aiTakes.length"),1);assert.equal(run("voiceLayers.length"),0);assert.equal(run("durationFrames()"),480);
 assert.equal(run('scoreLedger.takes.get("M1").origin_kind'),"ai");assert.equal(run('aiTakes[0].profile'),"cello");
 assert.equal(run('inputPlan("mix").rows[0].group'),"ai");
});

test("visual art follows real mixer origin and arrangement timing without interrupting playback",async()=>{
 const {run,get}=stageHarness();
 run('cycleFrames=480;const clip=allocate(1,480);clip.getChannelData(0).fill(.25);appendHuman(clip,"Choir");appendAI(clip,"other","Chamber strings","mix","strings");visualPaint=()=>{};$( "visualMode").value="layers";$( "visualFormat").value="portrait";$( "visualPalette").value="afterimage";$( "visualSeed").value="QA world";');
 await run("play()");const node=run("nodes[1]");
 run("setVisualView(true)");
 assert.equal(run("nodes[1]"),node);assert.equal(run("visualFrame.descriptors.length"),2);
 assert.equal(run('visualFrame.descriptors.find(d=>d.id.includes(":V1")).type'),"traveller");
 assert.equal(run('visualFrame.descriptors.find(d=>d.id.includes(":M1")).type'),"tower");
 run('aiTakes[0].muted=true;$( "visualMode").value="mix";drawVisuals()');
 assert.equal(run("visualFrame.descriptors.length"),1);assert.equal(run("nodes[1]"),node);
 run('stop();aiTakes[0].muted=false;arrCycles=3;arrClips=[{id:1,track:"V1",start:0,repeats:2},{id:2,track:"M1",start:1,repeats:2}];$( "visualMode").value="arrangement";$( "visualCycle").value="2";drawVisuals();');
 assert.equal(run("visualFrame.descriptors.length"),2);
 const manifest=run("visualManifest()");
 assert.equal(manifest.frames.length,3);assert.equal(manifest.frames[1].start_frame,480);
 assert.equal(manifest.frames[0].tracks.length,1);assert.equal(manifest.frames[1].tracks.length,2);assert.equal(manifest.frames[2].tracks.length,1);
 assert.equal(run("scoreSnapshot().state.visuals_last_rendered.represented.length"),2);
 run("setVisualView(false)");assert.equal(get("liveView").hidden,false);
});

test("visual playback follows the actual live anchor; animation is scheduled once and stops when leaving",async()=>{
 const {run,sand,get}=stageHarness();let count=0,cancelled=[],callback;
 sand.requestAnimationFrame=fn=>{callback=fn;return ++count;};sand.cancelAnimationFrame=id=>cancelled.push(id);
 run('cycleFrames=192000;const clip=allocate(1,192000);clip.getChannelData(0).fill(.25);appendHuman(clip,"Choir");visualPaint=()=>{};$("visualAnimate").checked=true;$("visualMode").value="mix";');
 await run("play()");const anchor=run("anchor"),node=run("nodes[1]");
 run("setVisualView(true);drawVisuals();");assert.equal(count,1);
 sand.mockCtx.currentTime=anchor+1;
 callback(1000);assert.equal(run("visualMoment.source"),"LIVE MIX");assert.ok(Math.abs(run("visualMoment.phase")-.25)<1e-9);
 assert.equal(count,2);assert.equal(run("nodes[1]"),node);assert.equal(get("visualClock").textContent,"LIVE MIX · 1.0s");
 run("setVisualView(false)");assert.deepEqual(cancelled,[2]);assert.equal(run("nodes[1]"),node);
});
test("animated arrangement uses the scheduled audio buffer and changes scene at cycle boundary",async()=>{
 const {run,sand,get}=stageHarness();let callback;sand.requestAnimationFrame=fn=>{callback=fn;return 1};sand.cancelAnimationFrame=()=>{};
 run('voiceSession=null;cycleFrames=48000;const clip=allocate(1,48000);clip.getChannelData(0).fill(.2);appendHuman(clip,"Choir");appendAI(clip,"other","Strings","mix","strings");arrCycles=3;arrClips=[{id:1,track:"V1",start:0,repeats:1},{id:2,track:"M1",start:1,repeats:2}];visualPaint=()=>{};$("visualAnimate").checked=true;$("visualMode").value="arrangement";$("visualCycle").value="1";setVisualView(true);');
 await run("playVisual()");assert.equal(run("arrPlaying"),true);
 assert.equal(run("arrNode.buffer.length"),144000);
 sand.mockCtx.currentTime=run("arrAnchor")+1.2;callback(1000);
 assert.equal(get("visualCycle").value,"2");assert.equal(run("visualFrame.descriptors.length"),1);
 assert.equal(run("visualFrame.descriptors[0].type"),"tower");
 assert.ok(Math.abs(run("visualMoment.phase")-.2)<1e-8);
 run("setVisualView(false)");assert.equal(run("arrPlaying"),false);assert.equal(run("arrNode"),null);
});
test("video capture uses a private audio mix, tracks and recorder are cleaned up on success/cancel",async()=>{
 const {run,sand,get}=stageHarness(),canvasTrack={stop(){this.stopped=true}},audioTrack={stop(){this.stopped=true}};
 const makeCanvas=()=>({getContext:()=>({createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(){},drawImage(){}}),captureStream:()=>({getTracks:()=>[canvasTrack],getVideoTracks:()=>[canvasTrack]})});
 const base=sand.document.createElement;
 sand.mockCtx.createMediaStreamDestination=()=>({stream:{getTracks:()=>[audioTrack],getAudioTracks:()=>[audioTrack]},disconnect(){}});
 sand.MediaStream=class{constructor(tracks){this.tracks=tracks}getTracks(){return this.tracks}};
 sand.MediaRecorder=class{static isTypeSupported(){return true}constructor(stream,opts){this.stream=stream;this.mimeType=opts.mimeType;this.state="inactive"}start(){this.state="recording"}stop(){this.state="inactive";this.ondataavailable({data:new Blob(["video"])});this.onstop()}};
 sand.Blob=Blob;let ticker;sand.setInterval=fn=>{ticker=fn;return 1};let exported;sand.save=(blob,name,mime)=>{exported={blob,name,mime}};
 run('voiceSession=null;cycleFrames=48000;const clip=allocate(1,48000);clip.getChannelData(0).fill(.25);appendHuman(clip,"Choir");qaSave=save;visualPaint=()=>{};$("visualMode").value="mix";setVisualView(true);');
 sand.document.createElement=tag=>tag==="canvas"?makeCanvas():base(tag);
 await run("exportVisualVideo()");assert.equal(run("visualVideoJob.node.buffer.length"),48000);
 assert.equal(run("visualVideoJob.stream.getTracks().length"),2);assert.equal(run("nodes.length"),0);
 sand.mockCtx.currentTime=run("visualVideoJob.node.startedAt")+.25;ticker();assert.ok(Math.abs(run("visualMoment.time")-.25)<1e-8);
 run("visualVideoJob.node.onended()");assert.equal(run("visualVideoJob"),null);assert.ok(exported.name.endsWith(".mp4"));assert.ok(canvasTrack.stopped&&audioTrack.stopped);
 assert.equal(get("visualStatus").textContent,"Video exported with audio.");
 exported=null;await run("exportVisualVideo()");run("cancelVisualVideo()");assert.equal(run("visualVideoJob"),null);assert.equal(exported,null);
 run('arrCycles=2;arrClips=[{id:1,track:"V1",start:0,repeats:2}];filmAdd({start:0,repeats:1,scene:"latent",palette:"afterimage",seed:"Cut",caption:""});filmAdd({start:1,repeats:1,scene:"window",palette:"afterimage",seed:"Cut",caption:"Vinyl"});$("visualMode").value="arrangement";changeVisualSettings();');
 await run("exportVisualVideo()");assert.equal(run("visualFrame.scene"),"latent");
 assert.equal(run("visualVideoJob.node.buffer.length"),96000);const nativeWidth=run("visualFrame.width"),outputWidth=run("visualVideoJob.canvas.width");
 sand.mockCtx.currentTime=run("visualVideoJob.node.startedAt")+1.25;ticker();
 assert.equal(run("visualFrame.scene"),"window");assert.equal(run("visualFrame.width"),nativeWidth*2);assert.equal(run("visualVideoJob.canvas.width"),outputWidth);
 assert.equal(run("visualVideoJob.film.frames[1].caption"),"Vinyl");
 run("visualVideoJob.node.onended()");assert.equal(run("visualVideoJob"),null);assert.ok(exported.name.includes("arrangement"));

});

test("prerecorded arrangement audio splits selected offset into precise independent takes and places consecutively",()=>{
 const {run}=stageHarness();
 run('arrActive=true;cycleFrames=192000;arrCycles=3;arrSeek=2;const old=allocate(1,192000);old.getChannelData(0).fill(.1);appendHuman(old,"Old choir");placeClip("V1",0);const file=allocate(2,480000);file.getChannelData(0).fill(.2,48000,240000);file.getChannelData(0).fill(.4,240000,432000);file.getChannelData(1).fill(.3);');
 const result=run('importArrangementBuffer(file,{name:"Field recording.mp3",offset:1,count:2,place:true,start:2})');
 assert.equal(result.parts,2);assert.equal(result.seconds,8);assert.equal(result.remaining,1);
 assert.equal(run("durationFrames()"),192000);assert.equal(run("voiceLayers.length"),3);
 assert.equal(run("arrangementCycles()"),4);assert.equal(run("arrClips[0].track"),"V1");
 assert.equal(run("arrClips[1].start"),2);assert.equal(run("arrClips[2].start"),3);
 assert.ok(Math.abs(run("voiceLayers[1].buffer.getChannelData(0)[100]")-.2)<1e-6);
 assert.ok(Math.abs(run("voiceLayers[2].buffer.getChannelData(0)[100]")-.4)<1e-6);
 assert.equal(run('scoreLedger.takes.get("V2").file_import.start_frame'),48000);
 assert.equal(run('scoreLedger.takes.get("V3").file_import.start_frame'),240000);
 assert.equal(run('scoreLedger.takes.get("V2").kind'),"import");
 assert.ok(run('arrangementTracks().get("V2").name.startsWith("Audio")'));
 assert.equal(run("arrangementAudio().length"),768000);
});
test("first prerecorded take establishes a clock and invalid or over-capacity imports leave the jam intact",()=>{
 const {run}=stageHarness();
 run('arrActive=true;const short=allocate(1,144000);short.getChannelData(0).fill(.25);');
 const result=run('importArrangementBuffer(short,{name:"Voice memo.wav",count:2,firstClock:2,place:true})');
 assert.equal(result.parts,2);assert.equal(run("durationFrames()"),96000);assert.equal(run("voiceLayers[1].buffer.length"),48000);
 const before=run("JSON.stringify(arrClips)");assert.throws(()=>run('importArrangementBuffer(short,{offset:4})'),/beyond/);assert.equal(run("JSON.stringify(arrClips)"),before);
 run('const long=allocate(1,120*rate);');assert.throws(()=>run('importArrangementBuffer(long,{count:8})'),/free human/);
 assert.equal(run("voiceLayers.length"),2);assert.equal(run("JSON.stringify(arrClips)"),before);
});
test("Vancouver film route follows arrangement cycles; GIF export snapshots one selected scene",async()=>{
 const {run,sand,get}=stageHarness();let callback;
 sand.requestAnimationFrame=fn=>{callback=fn;return 1};sand.cancelAnimationFrame=()=>{};sand.setTimeout=fn=>{fn();return 0};
 let saved;sand.save=(bytes,name,mime)=>{saved={bytes,name,mime}};
 run('voiceSession=null;cycleFrames=48000;const clip=allocate(1,48000);clip.getChannelData(0).fill(.25);appendHuman(clip,"Choir");arrCycles=5;arrClips=[{id:1,track:"V1",start:0,repeats:5}];qaSave=save;visualPaint=()=>{};$("visualAnimate").checked=true;$("visualScene").value="route";$("visualMode").value="arrangement";$("visualCycle").value="1";setVisualView(true);');
 assert.equal(run("visualFrame.scene"),"waterfront");
 assert.equal(run("visualManifest().frames[2].scene"),"window");assert.equal(run("visualManifest().output_pixels[0]"),1080);
 await run("playVisual()");sand.mockCtx.currentTime=run("arrAnchor")+1.2;callback(1200);
 assert.equal(run("visualFrame.scene"),"gastown");assert.equal(get("visualCycle").value,"2");
 run('stopVisualPlayback();$("visualAnimate").checked=false;changeVisualSettings();');
 await run("exportVisualGIF()");assert.equal(saved.mime,"image/gif");assert.ok(saved.name.includes("gastown"));assert.equal(Buffer.from(saved.bytes).subarray(0,6).toString(),"GIF89a");assert.equal(run("visualGifJob"),null);
});

test("arrangement file import decodes locally after metadata preflight and rejects invalid files without adding takes",async()=>{
 const {run,sand,get}=stageHarness();let revoked=0,decoded=0;
 sand.URL={createObjectURL:()=>"blob:local",revokeObjectURL:()=>revoked++};
 sand.Audio=class{constructor(){this.duration=5}set src(v){this.onloadedmetadata()}removeAttribute(){}load(){}};
 sand.mockCtx.decodeAudioData=async()=>{decoded++;return run("recordingBuffer")};
 run('arrActive=true;const recordingBuffer=allocate(1,240000);recordingBuffer.getChannelData(0).fill(.15);');
 get("arrImportFile").files=[{name:"Local field.mp3",size:2000,arrayBuffer:async()=>new ArrayBuffer(16)}];get("arrImportClock").value="4";get("arrImportOffset").value="0";get("arrImportSlices").value="2";get("arrImportPlace").checked=true;
 await run("importArrangementFile()");
 assert.equal(revoked,1);assert.equal(decoded,1);assert.equal(run("voiceLayers.length"),2);assert.equal(run("arrImportBusy"),false);
 const old=run("JSON.stringify(arrClips)");sand.Audio=class{constructor(){this.duration=121}set src(v){this.onloadedmetadata()}removeAttribute(){}load(){}};
 await run("importArrangementFile()");assert.equal(decoded,1);assert.equal(run("JSON.stringify(arrClips)"),old);assert.equal(run("arrImportBusy"),false);
});

test("film lane edits, seeks, duplicates and drag-moves a scene without changing audio",async()=>{
 const {run,get}=stageHarness();
 run('voiceSession=null;cycleFrames=48000;const clip=allocate(1,48000);clip.getChannelData(0).fill(.25);appendHuman(clip,"Voice");arrCycles=5;placeClip("V1",0,5);setArrangementView(true);$("arrFilmScene").value="harbour";$("arrFilmPalette").value="afterimage";$("arrFilmSeed").value="City";$("arrFilmRepeat").value="2";');
 const audio=run("JSON.stringify(arrangementTiming().clips)");
 get("arrGrid").children[1].children[1].onclick();
 assert.equal(run("filmClips[0].scene"),"harbour");assert.equal(run("filmClips[0].repeats"),2);
 assert.match(get("arrFilmNow").textContent,/Canada Place/);
 run('filmDuplicate();filmEdit({scene:"window",palette:"violet",caption:"Vinyl"});');
 assert.equal(run("filmClips[1].start"),2);assert.match(get("arrFilmNow").textContent,/late-night/i);
 assert.throws(()=>run("filmAdd({...filmForm(1),repeats:1})"),/overlap/);
 assert.throws(()=>run("limitArrangement(3)"),/fit/);
 run('filmEdit({repeats:1});');
 const row=get("arrGrid").children[1],event={preventDefault(){},dataTransfer:{setData(){}}};
 row.children.at(-1).ondragstart(event);row.children[5].ondrop(event);
 assert.equal(run("filmClips[1].start"),4);
 assert.equal(run("JSON.stringify(arrangementTiming().clips)"),audio);
 assert.deepEqual(JSON.parse(run("JSON.stringify(arrangementTiming().film.frames.map(f=>f.scene))")),["harbour","harbour","latent","latent","window"]);
 await run("playArrangement()");
 assert.throws(()=>run('filmUpdate([],null)'),/Stop playback/);
 run('stopArrangement();openArrangementFilm();');
 assert.equal(run('visualSettings().mode'),"arrangement");
 assert.equal(run('visualFrame.scene'),"window");
 assert.equal(run('visualManifest().frames[4].caption'),"Vinyl");
 run("clearArrangement()");
 assert.equal(run("filmClips.length"),0);assert.equal(run("voiceLayers.length"),1);
});

test("MOSAIC uses the existing vocal worklet start and only commits video after a usable voice take",async()=>{
 const {run}=stageHarness();
 run('const videoEvents=[];const armVideo=(at,span)=>{videoEvents.push(["arm",at,span]);return {finish:id=>videoEvents.push(["finish",id]),cancel:()=>videoEvents.push(["cancel"])};};');
 await run("overdub(armVideo)");
 assert.equal(run("videoEvents[0][1]"),run("voiceTake.plan.start"));assert.equal(run("videoEvents[0][2]"),4);
 run('cancelVoiceTake();refresh()');assert.equal(run("videoEvents.at(-1)[0]"),"cancel");
 await run("overdub(armVideo)");
 run('voiceTake.node.port.onmessage({data:{type:"complete",frames:192000,data:new Float32Array(192000),peak:0,missing:0}})');
 assert.equal(run("videoEvents.at(-1)[0]"),"cancel");assert.equal(run("voiceLayers.length"),0);
 await run("overdub(armVideo)");
 run('voiceTake.node.port.onmessage({data:{type:"complete",frames:192000,data:new Float32Array(192000).fill(.1),peak:.1,missing:0}})');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(run("videoEvents.at(-1)[0]"),"finish");assert.equal(run("videoEvents.at(-1)[1]"),"Voice 1");
 assert.equal(run("voiceLayers.length"),1);assert.equal(run("nodes.length"),2);
});

test("MOSAIC adaptive layout supports more than nine clips and stays inside each frame",()=>{
 const {layout,phase,fits,BUDGET,tone}=require("../suzy_ai/music/mrt3_mosaic.js");
 for(const [w,h] of [[960,540],[540,960],[720,720]])for(const n of [1,4,9,10,24,64]){
  const boxes=layout(n,w,h);assert.equal(boxes.length,n);
  for(const b of boxes)assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=w+.001&&b.y+b.h<=h+.001&&b.w>0&&b.h>0);
  for(let i=0;i<n;i++)for(let j=0;j<i;j++){const a=boxes[i],b=boxes[j];assert.ok(a.x+a.w<=b.x+.001||b.x+b.w<=a.x+.001||a.y+a.h<=b.y+.001||b.y+b.h<=a.y+.001);}
 }
 assert.equal(phase(9.5,4),1.5);assert.equal(phase(8,4),0);
 assert.ok(fits(BUDGET-1,1));assert.ok(!fits(BUDGET,1));assert.ok(!fits(0,0));
 assert.deepEqual(tone("unknown"),tone("neutral"));assert.notDeepEqual(tone("air"),tone("warm"));
});

test("MOSAIC video capture passes a silent camera stream, cancels safely, and stores only completed video",async()=>{
 const {Deck}=require("../suzy_ai/music/mrt3_mosaic.js");
 const before=global.MediaRecorder,records=[];
 class Encoder{
  constructor(stream){this.stream=stream;this.state="inactive";this.mimeType="video/webm";records.push(this);}
  start(){this.state="recording";}
  stop(){this.state="inactive";this.ondataavailable?.({data:new Blob(["clip"])});this.onstop?.();}
 }
 global.MediaRecorder=Encoder;
 try{
  const stream={getTracks:()=>[{kind:"video"}]},clock={currentTime:1},deck=new Deck({context:()=>clock});
  deck.camera=stream;deck.refresh=()=>{};deck.status=()=>{};const saved=[];
  deck.add=async(...args)=>saved.push(args);
  let cap=deck.arm(2,4,true);cap.cancel();assert.equal(deck.capture,null);assert.equal(records.length,0);
  cap=deck.arm(1,4,true);await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(records.length,1);assert.equal(records[0].stream,stream);
  await cap.finish("Voice 3");assert.equal(saved.length,1);assert.equal(saved[0][2],4);assert.equal(saved[0][3],"Voice 3");
  cap=deck.arm(1,4,true);await new Promise(resolve=>setTimeout(resolve,10));cap.cancel();
  assert.equal(saved.length,1);assert.equal(deck.capture,null);
 }finally{global.MediaRecorder=before;}
});

test("MOSAIC export connects one frozen soundtrack to the movie stream, not camera or monitor audio",async()=>{
 const {Deck}=require("../suzy_ai/music/mrt3_mosaic.js");
 const oldRecorder=global.MediaRecorder,oldStream=global.MediaStream;
 let rec;class Encoder{
  static isTypeSupported(t){return t==="video/webm";}
  constructor(stream,{mimeType}){this.stream=stream;this.mimeType=mimeType;this.state="inactive";rec=this;}
  start(){this.state="recording";}
  stop(){this.state="inactive";this.ondataavailable?.({data:new Blob(["movie"])});this.onstop?.();}
 }
 global.MediaRecorder=Encoder;global.MediaStream=class{constructor(tracks){this.tracks=tracks;}};
 try{
  const track=kind=>({kind,stopped:false,stop(){this.stopped=true;}}),video=track("video"),audio=track("audio");
  const picture={getVideoTracks:()=>[video],getTracks:()=>[video]},sound={getAudioTracks:()=>[audio],getTracks:()=>[audio]};
  const node={connect(dest){this.dest=dest;},start(){},stop(){},disconnect(){}},audioDest={stream:sound};
  const clock={currentTime:5,resume:async()=>{},createMediaStreamDestination:()=>audioDest,createBufferSource:()=>node};
  const frozen={duration:4},downloads=[],deck=new Deck({context:()=>clock,state:()=>({canExport:true}),audio:()=>frozen,download:(...args)=>downloads.push(args)});
  deck.clips=[{visible:true,video:{pause(){}}}];deck.settings=()=>({format:"landscape"});deck.refresh=()=>{};deck.status=()=>{};deck.paint=()=>{};
  deck.el=id=>id==="mosaicExportMode"?{value:"mix"}:{captureStream:()=>picture};
  await deck.export();assert.deepEqual(rec.stream.tracks,[video,audio]);assert.equal(node.buffer,frozen);assert.equal(node.dest,audioDest);
  node.onended();assert.equal(deck.job,null);assert.equal(downloads[0][1],"TOAST-mosaic-mix.webm");assert.ok(video.stopped&&audio.stopped);
  await deck.export();deck.cancelExport();assert.equal(downloads.length,1);
 }finally{global.MediaRecorder=oldRecorder;global.MediaStream=oldStream;}
});

test("voice tone and single-tap echo print through the same capture limiter with natural bypass",()=>{
 const {run,sand}=stageHarness();sand.ToastMosaic=require("../suzy_ai/music/mrt3_mosaic.js");
 run(`const links=[];const param=()=>({value:0,setTargetAtTime(x){this.value=x}});
 const node=name=>({name,gain:param(),frequency:param(),delayTime:param(),connect(other){links.push([name,other.name]);return other;}});
 let seq=0;ctx.createBiquadFilter=()=>node("filter"+(++seq));ctx.createGain=()=>node("gain"+(++seq));ctx.createDelay=()=>node("delay");ctx.createConvolver=()=>node("reverb");
 voiceSession={fx:node("voice"),limiter:node("limiter"),fxMeter:node("capture")};
 connectVoiceColour(ctx,voiceSession);connectVoiceSpace(ctx,voiceSession);
 $("voiceTone").value="neutral";$("voiceEcho").value="0";setVoiceColour();`);
 assert.equal(run("voiceSession.toneDry.gain.value"),1);assert.equal(run("voiceSession.toneWet.gain.value"),0);assert.equal(run("voiceSession.echoGain.gain.value"),0);
 run('$("voiceTone").value="air";$("voiceEcho").value="20";setVoiceColour();');
 assert.equal(run("voiceSession.toneHP.frequency.value"),100);assert.equal(run("voiceSession.toneHigh.gain.value"),3);assert.equal(run("voiceSession.echoGain.gain.value"),.2);
 assert.equal(run("voiceSession.toneDry.gain.value"),0);assert.equal(run("voiceSession.toneWet.gain.value"),1);
 assert.equal(run("links.some(([a,b])=>a===voiceSession.echoGain.name&&b==='limiter')"),true);
 assert.equal(run("links.some(([a,b])=>a===voiceSession.echoGain.name&&b==='delay')"),false);
 assert.equal(run("links.some(([a,b])=>a==='limiter'&&b==='capture')"),true);
});

test("MOSAIC opens four empty slots, adds a fifth, and never overwrites an occupied take",()=>{
 const {Deck,firstFreeSlot}=require("../suzy_ai/music/mrt3_mosaic.js");
 const deck=new Deck({});deck.active=true;deck.refresh=()=>{};deck.renderList=()=>{};
 assert.equal(deck.slots,4);assert.equal(firstFreeSlot(deck.clips,deck.slots),1);
 const token=deck.reserve(3);assert.ok(deck.validTile(3,token));assert.equal(deck.reserve(2),null);
 deck.releaseSlot(3);assert.equal(deck.validTile(3,token),false);
 deck.clips=[1,2,3,4].map(slot=>({slot}));assert.equal(deck.reserve(3),null);
 deck.addSlot();assert.equal(deck.slots,5);assert.equal(firstFreeSlot(deck.clips,deck.slots),5);
 assert.ok(deck.reserve(5));deck.cancelCapture();assert.equal(deck.pendingSlot,null);
 deck.clips.splice(1,1);assert.equal(firstFreeSlot(deck.clips,deck.slots),2);
});

test("MOSAIC artwork loops follow real GIF frame durations rather than wall time",()=>{
 const {ArtLoop,keyGreen,ART}=require("../suzy_ai/music/mrt3_mosaic.js");
 const images=[{close(){}},{close(){}},{close(){}}],art=new ArtLoop(images.map((image,i)=>({image,seconds:[.08,.08,.09][i]})));
 assert.equal(art.at(0),images[0]);assert.equal(art.at(.09),images[1]);assert.equal(art.at(.18),images[2]);assert.equal(art.at(.26),images[0]);
 assert.ok(ART["harbour-gif"].endsWith("/harbour.gif"));assert.ok(ART["gastown-gif"].endsWith("/gastown.gif"));
 const data=Uint8ClampedArray.from([5,210,20,255,190,105,80,255,230,230,230,255]);keyGreen(data);
 assert.deepEqual([...data],[5,210,20,0,190,105,80,255,230,230,230,255]);
});

test("MOSAIC GIF decoder reads actual frame durations and releases decoder and frames",async()=>{
 const {ArtLoop}=require("../suzy_ai/music/mrt3_mosaic.js");
 const oldDecoder=global.ImageDecoder,oldFetch=global.fetch;
 let decoderClosed=false,closed=0;
 global.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(6)});
 global.ImageDecoder=class{
  constructor(args){assert.equal(args.type,"image/gif");this.tracks={ready:Promise.resolve(),selectedTrack:{frameCount:2}};}
  async decode({frameIndex}){return {image:{duration:frameIndex===0?80000:90000,displayWidth:320,displayHeight:180,close(){closed++;}}};}
  close(){decoderClosed=true;}
 };
 try{const loop=await ArtLoop.load("/toaster/mosaic-art/gastown.gif");assert.ok(decoderClosed);assert.equal(loop.frames.length,2);assert.equal(loop.frames[0].seconds,.08);assert.equal(loop.frames[1].seconds,.09);loop.close();assert.equal(closed,2);}
 finally{global.ImageDecoder=oldDecoder;global.fetch=oldFetch;}
});

test("clicking an empty MOSAIC tile arms the selected shared vocal loop length and slot",async()=>{
 const {run}=stageHarness();
 run(`$("mosaicMode").value="voice";$("loopSeconds").value="8";
 mosaic={camera:{},capture:null,reserve(slot){this.slot=slot;return 1},validTile(slot,token){return slot===this.slot&&token===1},refresh(){},status(){},releaseSlot(){},arm(start,span,paired,slot){this.capture={start,span,paired,slot};return {cancel(){},finish(){}};}};`);
 await run("mosaicRecordTile(4)");
 assert.equal(run("mosaic.capture.slot"),4);assert.equal(run("mosaic.capture.span"),8);assert.equal(run("mosaic.capture.paired"),true);
 assert.equal(run("voiceTake.frames"),8*48000);assert.equal(run("mosaic.capture.start"),run("voiceTake.plan.start"));
 assert.equal(run("voiceTake.fx===mockDry"),true);assert.equal(run("voiceTake.mode"),"dry");assert.equal(run('$("voiceMode").value'),"harmony");
 run("cancelVoiceTake()");
});

test("movie compositor draws the decoded shared artwork at the requested sample-clock time",()=>{
 const {Deck,ArtLoop}=require("../suzy_ai/music/mrt3_mosaic.js");
 const frames=[{displayWidth:320,displayHeight:180},{displayWidth:320,displayHeight:180}];
 const drawn=[],ctx={fillRect(){},drawImage(...args){drawn.push(args);}},canvas={width:960,height:540,getContext:()=>ctx};
 const deck=new Deck({background(){throw Error("Procedural background must not replace the GIF");}});
 deck.art=new ArtLoop(frames.map(image=>({image,seconds:.1})));deck.artKey="gastown-gif";
 const settings={scene:"gastown-gif",format:"landscape",style:"ghost"};
 deck.paint(canvas,0,false,settings,[]);deck.paint(canvas,.15,true,settings,[]);
 assert.equal(drawn[0][0],frames[0]);assert.equal(drawn[1][0],frames[1]);
});

test("MOSAIC stage uses square non-overlapping slots in every format, including more than four",()=>{
 const {stageLayout}=require("../suzy_ai/music/mrt3_mosaic.js");
 for(const [w,h] of [[960,540],[540,960],[720,720]])for(const n of [1,4,5,10,24,64]){
  const boxes=stageLayout(n,w,h);assert.equal(boxes.length,n);
  for(const [i,a] of boxes.entries()){
   assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=w&&a.y+a.h<=h&&a.w>0);assert.equal(a.w,a.h);
   assert.equal(a.w,boxes[0].w);
   for(const b of boxes.slice(0,i))assert.ok(a.x+a.w<=b.x+.001||b.x+b.w<=a.x+.001||a.y+a.h<=b.y+.001||b.y+b.h<=a.y+.001);
  }
  if(n===4){assert.equal(boxes[0].y,boxes[1].y);assert.equal(boxes[0].x,boxes[2].x);assert.ok(boxes[0].y<boxes[2].y);}
 }
});

test("MOSAIC puts live camera and recorded clips on the same art stage without moving empty slots or exporting the live preview",()=>{
 const {Deck,stageLayout}=require("../suzy_ai/music/mrt3_mosaic.js");
 const drawn=[],ctx={fillRect(){},drawImage(...args){drawn.push({source:args[0],rect:args.slice(-4),alpha:this.globalAlpha});}},canvas={width:960,height:540,getContext:()=>ctx};
 const makeVideo=()=>({readyState:2,videoWidth:640,videoHeight:360,duration:4,paused:true,currentTime:0,pause(){},play:async()=>{}});
 const camera=makeVideo(),saved=makeVideo(),hidden=makeVideo(),art={};
 const deck=new Deck({background(g,w,h){g.drawImage(art,0,0,w,h);}});
 deck.camera={};deck.el=id=>{assert.equal(id,"mosaicCamera");return camera;};
 deck.clips=[{slot:2,span:4,visible:true,video:saved},{slot:3,span:4,visible:false,video:hidden}];
 const settings={scene:"harbour",format:"landscape",style:"ghost"},boxes=stageLayout(4,960,540),rect=i=>[boxes[i].x,boxes[i].y,boxes[i].w,boxes[i].h];
 const preview=()=>deck.paint(canvas,1,true,settings,deck.clips.filter(c=>c.visible),deck.o.background,true);
 preview();assert.deepEqual(drawn.map(d=>d.source),[art,saved,camera]);
 assert.deepEqual(drawn[1].rect,rect(1));assert.deepEqual(drawn[2].rect,rect(0));assert.equal(drawn[2].alpha,.65);assert.equal(camera.currentTime,0);
 drawn.length=0;deck.pendingSlot=4;preview();assert.deepEqual(drawn[2].rect,rect(3));
 drawn.length=0;deck.paint(canvas,1,true,settings);assert.deepEqual(drawn.map(d=>d.source),[art,saved]);
 assert.deepEqual(drawn[1].rect,rect(1));
 drawn.length=0;deck.clips[0].visible=false;preview();assert.deepEqual(drawn.map(d=>d.source),[art,camera]);assert.deepEqual(drawn[1].rect,rect(3));
});

test("MOSAIC DSP keeps dry unchanged and gives bounded, stereo, deterministic circular effects",()=>{
 const {voiceEffects,voiceAmounts}=require("../suzy_ai/music/mrt3_mosaic.js"),rate=48000,n=2*rate,a=new Float32Array(n);
 a[n-500]=.7;for(let i=2000;i<12000;i++)a[i]=.25*Math.sin(i*.04);
 assert.deepEqual(voiceEffects(a,rate,{}),[a]);assert.deepEqual(voiceAmounts({chorus:999,reverb:-50,echo:"30"}),{chorus:70,reverb:0,echo:30});
 const opts={reverb:50,chorus:35,echo:20},wet=voiceEffects(a,rate,opts);
 assert.equal(wet.length,2);for(const c of wet){assert.equal(c.length,n);assert.ok(c.every(x=>Number.isFinite(x)&&Math.abs(x)<=.981));}
 assert.ok(wet[0].subarray(0,1500).some(x=>Math.abs(x)>.001),"tail wraps across cycle boundary");
 assert.notDeepEqual(wet[0],wet[1]);assert.deepEqual(voiceEffects(a,rate,opts),wet);
 assert.equal(a[n-500],Math.fround(.7));assert.deepEqual(voiceEffects(new Float32Array(n),rate,opts),[new Float32Array(n),new Float32Array(n)]);
 for(const k of ["reverb","chorus","echo"])assert.notDeepEqual(voiceEffects(a,rate,{[k]:30})[0],a);
});

test("MOSAIC records clean by default, optionally prints the lower patch, and keeps per-take FX reversible in the common mix",async()=>{
 const {run,get}=stageHarness();
 run('const completed=[];const arm=(at,span)=>({finish:(name,uid)=>completed.push([name,uid]),cancel(){}});$("loopSeconds").value="2";');
 await run('overdub(arm,{source:"dry",slot:1})');
 assert.equal(run("voiceTake.fx===mockDry"),true);assert.equal(run('voiceTake.mode'),"dry");assert.equal(run('$("voiceMode").value'),"harmony");
 run('voiceTake.node.port.onmessage({data:{type:"complete",frames:96000,data:Float32Array.from({length:96000},(_,i)=>.2*Math.sin(i*.04)),peak:.2,missing:0}})');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(run("voiceLayers[0].name"),"Voice");assert.equal(run("voiceLayers[0].mosaic.source"),"dry");
 assert.equal(run('scoreLedger.takes.get("V1").capture.recording_source'),"mosaic-clean");
 assert.equal(run('scoreLedger.takes.get("V1").capture.initial_voice_at_arm.reverb_amount'),0);
 assert.equal(run('completed[0][1]===scoreLedger.uid("V1")'),true);
 assert.equal(run("voiceLayers[0].buffer===voiceLayers[0].mosaic.base"),true);
 assert.equal(run("mosaicAudioControls.size"),1);
 await run('overdub(arm,{source:"instrument",slot:2})');
 assert.equal(run("voiceTake.fx===mockFX"),true);assert.equal(run("voiceTake.mode"),"harmony");
 run('voiceTake.node.port.onmessage({data:{type:"complete",frames:96000,data:new Float32Array(96000).fill(.15),peak:.15,missing:0}})');
 assert.equal(run("voiceLayers[1].name"),"Choir");
 assert.equal(run("mosaicAudioControls.size"),2);
 run('const clean=voiceLayers[0].buffer,other=voiceLayers[1].buffer,oldAnchor=anchor,oldNode=nodes[1],otherNode=nodes[2];const dryMix=mix().getChannelData(0).slice();setMosaicFX(voiceLayers[0],{reverb:45,chorus:25,echo:10});');
 assert.equal(run("voiceLayers[0].buffer.numberOfChannels"),2);assert.equal(run("voiceLayers[0].buffer.length"),96000);assert.equal(run("voiceLayers[1].buffer===other"),true);
 assert.equal(run("voiceLayers[0].mosaic.base===clean"),true);assert.equal(run("anchor===oldAnchor&&nodes[1]!==oldNode&&nodes[2]===otherNode"),true);
 assert.notDeepEqual(run("mix().getChannelData(0)"),run("dryMix"));
 assert.equal(run('scoreLedger.takes.get("V1").current.mosaic_fx.chorus'),25);
 run('const c=mosaicAudioControls.get(voiceLayers[0]);c.level.input.value="35";c.level.input.oninput();');
 assert.equal(run("voiceLayers[0].gain"),.35);assert.equal(run('mixerControls.get(1).gain.value'),"35");
 run('c.mute.onclick();');assert.equal(run("levels()[1]"),0);run('c.mute.onclick();c.solo.onclick();');assert.equal(run("levels()[2]"),0);
 run('c.solo.onclick();c.reset.onclick();');assert.equal(run("voiceLayers[0].buffer===clean"),true);
 run('removeLayer(voiceLayers[0]);');assert.equal(run("mosaicAudioControls.size"),1);
});

test("all whole-second loop lengths through ten arm the shared clock; ten-second MOSAIC effects, pitch, mix and video stay full-length",async()=>{
 const {run,sand}=stageHarness();
 for(const seconds of [2,3,4,5,6,7,8,9,10]){
  run('$("loopSeconds").value="'+seconds+'"');
  await run('overdub(null,{source:"dry",slot:1})');
  assert.equal(run("voiceTake.frames"),seconds*48000);run("cancelVoiceTake()");
 }
 assert.equal(run("phraseSeconds(11)"),4);assert.equal(run("phraseSeconds(5.5)"),4);
 run('const events=[];const videoArm=(at,span)=>{events.push(span);return {finish(){},cancel(){}}};$("loopSeconds").value="10";');
 await run('overdub(videoArm,{source:"dry",slot:1})');
 assert.equal(run("events[0]"),10);
 run('voiceTake.node.port.onmessage({data:{type:"complete",frames:480000,data:Float32Array.from({length:480000},(_,i)=>.2*Math.sin(i*.035)),peak:.2,missing:0}})');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(run("durationFrames()"),480000);
 run('setMosaicFX(voiceLayers[0],{reverb:20,chorus:10});transposeLayer(voiceLayers[0],false,1);');
 assert.equal(run("voiceLayers[0].buffer.length"),480000);
 assert.equal(run("mix().length"),480000);assert.equal(run('wav(mix()).byteLength'),44+480000*2*2);
 assert.equal(run("ToastLooper.arrangementLimit(durationFrames(),rate)"),12);
 assert.equal(run('document.getElementById("aiWindowNotice").hidden'),false);
 assert.equal(run('nodes[1].buffer.length'),480000);
 sand.mockCtx.decodeAudioData=async()=>run("voiceLayers[0].buffer");
 assert.equal((await run("decode(new ArrayBuffer(0))")).length,480000);
 await assert.rejects(run("decode(new ArrayBuffer(0),false,MODEL_INPUT_MAX)"),/8 seconds/);
});

test("MRT3 listening windows stay under eight seconds for every route without shortening the ten-second mix",()=>{
 const {run}=stageHarness();
 run('cycleFrames=480000;const long=allocate(1,480000);long.getChannelData(0).fill(.1,0,384000);long.getChannelData(0).fill(.6,384000);appendHuman(long,"Voice");');
 for(const kind of ["human","mix","latest","track:V1"]){
  const plan=run('inputPlan("'+kind+'")');assert.equal(plan.frames,384000);assert.equal(plan.cycleFrames,480000);
  const input=run('renderInput("'+kind+'")');assert.equal(input.length,384000);assert.ok(Math.abs(input.getChannelData(0)[1000])<=.101);
 }
 run('const p=inputPlan("mix"),input=renderInput("mix",p),longRecord=generationRecord(p,wav(input),"strings","other","quiet");const response=allocate(1,384000);response.getChannelData(0).fill(.1);appendAI(response,"other","quiet","mix");');
 assert.equal(run("longRecord.seconds"),8);assert.equal(run("longRecord.cycle_seconds"),10);
 assert.equal(run("longRecord.input.bytes"),44+384000*4);assert.equal(run("mix().length"),480000);
 assert.equal(run("pad(aiTakes[0].buffer,durationFrames()).getChannelData(0)[430000]"),0);
 assert.ok(run("mix().getChannelData(0)[430000]")>.1);
});
