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
  const dsp=new VoiceDSP(48000);dsp.set({mode,mix:1,notes:BANKS.noir[0][1]});let peak=0;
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
  for(const [i,key] of ["z","x","c","v"].entries())assert.equal(chordKeyIndex({target,key}),i);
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
