const test=require("node:test"),assert=require("node:assert/strict");
const {VoiceDSP,estimatePitch,targets}=require("../suzy_ai/music/vocal-fx-worklet.js");
const rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);
test("dry capture is unchanged and zero wet mix bypasses DSP",()=>{
 const d=new VoiceDSP(48000);
 for(const x of [-.9,-.3,0,.2,1])assert.equal(d.sample(x),x);
 d.set({mode:"vocoder",mix:0});assert.equal(d.sample(.3),.3);
});
test("vocoder responds to input and chord, silent input is silent",()=>{
 const make=(notes,amp)=>{
  const d=new VoiceDSP(48000);d.set({mode:"vocoder",mix:1,notes});
  return Array.from({length:12000},(_,i)=>d.sample(amp*Math.sin(i*2*Math.PI*440/48000)));
 };
 assert.equal(rms(make([54,57,61],0)),0);
 const a=make([54,57,61],.5),b=make([57,61,64],.5);
 assert.ok(rms(a)>.001);assert.ok(rms(a.map((x,i)=>x-b[i]))>.001);
 assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<=.95));
});
test("pitch tracker identifies single pitch and targets chord tones",()=>{
 const input=Array.from({length:256},(_,i)=>.25*Math.sin(i*2*Math.PI*220/4000));
 const pitch=estimatePitch(input,4000);
 assert.ok(Math.abs(pitch-220)<15,String(pitch));
 assert.equal(estimatePitch(new Float32Array(256),4000),0);
 const ratios=targets([57,61,64],220);
 assert.ok(Math.abs(ratios[0]-1)<.001);assert.ok(ratios.every(x=>x>=.7&&x<=1.5));
});
test("experimental harmony produces bounded audio, preserves silence and does not copy raw signal",()=>{
 for(const rate of [44100,48000]){
  const d=new VoiceDSP(rate);d.set({mode:"harmony",mix:1,notes:[54,57,61,64]});
  assert.ok(Array.from({length:2048},()=>d.sample(0)).every(x=>x===0));
  const input=Array.from({length:rate/2},(_,i)=>.22*Math.sin(i*2*Math.PI*220/rate));
  const out=input.map(x=>d.sample(x));
  assert.ok(out.every(x=>Number.isFinite(x)&&Math.abs(x)<=.95));
  assert.ok(rms(out.slice(-4096))>.015);assert.ok(rms(out.slice(-4096).map((x,i)=>x-input[input.length-4096+i]))>.02);
 }
});

test("voice palettes change the next chord without reloading or mutating the recorded carrier",()=>{
 const fs=require("node:fs"),vm=require("node:vm");
 const make=(value="")=>({value,checked:true,dataset:{},children:[],listeners:{},textContent:"",setAttribute(k,v){this[k]=v;},addEventListener(k,fn){this.listeners[k]=fn;},append(b){this.children.push(b);}});
 const home={id:"sketch",name:"Home",description:"home",names:["F#m7","Dmaj7","Amaj7","Esus4"],notes:[[54,57,61,64],[50,54,57,61],[57,61,64,68],[52,57,59,64]]};
 const glass={id:"sketch-glass",name:"Glass",description:"verse",names:["F#m9","Bm7","Dmaj7","Aadd9"],notes:[[54,57,64,68],[54,57,59,62],[50,54,57,61],[57,59,61,64]]};
 const fields=Object.fromEntries(["vocoderMode","vocoderMix","vocoderKeys","vocoderStatus","vocoderMixValue","vocoderChords","voicePalette","voicePaletteInfo","voiceActiveChord","voiceChoirSettings"].map(k=>[k,make()]));
 fields.vocoderMix.value="100";fields.vocoderKeys.value="voice";fields.voicePalette.dataset.palettes=JSON.stringify([home,glass]);
 const messages=[];
 const env={SCENES:{pyramid:home,fishes:home},vocalArming:null,recording:null,nativeTake:null,nativeTakeArming:null,audioPrint:null,window:{AudioWorkletNode:true},AudioWorkletNode:class{constructor(){this.port={postMessage:v=>messages.push(JSON.parse(JSON.stringify(v))),close(){}};}connect(){}disconnect(){}},document:{getElementById:id=>fields[id],createElement:()=>make(),querySelectorAll:()=>[]}};
 vm.runInNewContext(fs.readFileSync(require.resolve("../suzy_ai/music/voice-instrument.js"),"utf8"),env);
 const api=env.window.SuzyVoiceInstrument;
 return api.createSource({audioWorklet:{addModule:async()=>{}},createMediaStreamSource:()=>({connect(){},disconnect(){}})},{}).then(source=>{
  fields.vocoderMode.value="vocoder";fields.vocoderMode.listeners.change();
  fields.voicePalette.value="sketch-glass";fields.voicePalette.listeners.change();
  assert.deepEqual(messages.at(-1).notes,home.notes[0]);
  assert.equal(fields.vocoderChords.children[0].textContent,"Z · F#m9");
  assert.equal(api.useChord("pyramid",1),true);assert.deepEqual(messages.at(-1).notes,glass.notes[1]);
  fields.vocoderKeys.value="instrument";fields.vocoderKeys.listeners.change();
  assert.equal(api.nativePalette("pyramid").id,"sketch-glass");assert.equal(api.nativePalette("fishes"),null);
  assert.equal(api.useChord("pyramid",0),false);
  fields.vocoderKeys.value="linked";fields.vocoderKeys.listeners.change();
  assert.equal(api.useChord("pyramid",2,true),false);assert.deepEqual(messages.at(-1).notes,glass.notes[2]);
  assert.equal(api.useChord("pyramid",0,false),false);assert.deepEqual(messages.at(-1).notes,glass.notes[0]);
  assert.match(fields.voiceActiveChord.textContent,/F#m9/);
  assert.equal(fields.vocoderChords.children[0]["aria-pressed"],"true");
  assert.equal(fields.voiceChoirSettings.hidden,true);
  let blurred=false;fields.voicePalette.value="sketch";fields.voicePalette.listeners.change({target:{blur(){blurred=true;}}});assert.equal(blurred,true);
  assert.deepEqual(messages.at(-1).notes,glass.notes[0]);
  assert.equal(fields.vocoderChords.children[0]["aria-pressed"],"false");
  assert.equal(api.useChord("pyramid",1,false),false);assert.deepEqual(messages.at(-1).notes,home.notes[1]);
  env.recording={kind:"chords"};assert.equal(api.nativePalette("pyramid"),null);
  source.disconnect();
 });
});

test("four voices preserve played chord inversion, rather than folding three notes individually",()=>{
 const notes=[54,57,61,64],pitch=220;
 const r=targets(notes,pitch,"played");
 assert.equal(r.length,4);
 for(let i=0;i<4;i++)assert.ok(Math.abs(pitch*r[i]-440*2**((notes[i]-69)/12))<.00001);
 const close=targets(notes,440,"close");
 for(let i=1;i<4;i++)assert.ok(Math.abs(close[i]/close[0]-2**((notes[i]-notes[0])/12))<.00001);
});
test("wet-only choir contains chord-dependent audio from the voice, not an oscillator",()=>{
 const render=notes=>{
  const d=new VoiceDSP(48000);d.set({mode:"harmony",mix:1,lead:0,register:"played",notes});
  const out=Array.from({length:48000},(_,i)=>d.sample(.15*Math.sin(2*Math.PI*i*220/48000)));
  assert.equal(d.wanted.length,4);assert.ok(out.every(x=>Number.isFinite(x)&&Math.abs(x)<=.95));
  return out.slice(-12000);
 };
 const a=render([54,57,61,64]),b=render([50,54,57,61]);
 assert.ok(rms(a)>.015);assert.ok(rms(a.map((x,i)=>x-b[i]))>.015);
 const silent=new VoiceDSP(48000);silent.set({mode:"harmony",lead:0,mix:1,notes:[54,57,61,64]});
 assert.ok(Array.from({length:24000},()=>silent.sample(0)).every(x=>x===0));
});
