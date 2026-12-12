/* Original JAM LAB clock and harmony palette. No audio service or model. */
(function(root){
 "use strict";
 // Four-voice original voicings. First four remain byte-for-byte the original
 // Suspended Chamber MIDI targets; additional chords use A major/F# minor,
 // extended sonorities, modal mixture, and a secondary dominant.
 const BANKS={chamber:[
  ["F♯m7",[54,57,61,64],"F♯ · A · C♯ · E"],
  ["Amaj7",[57,61,64,68],"A · C♯ · E · G♯"],
  ["Dmaj7",[50,54,57,61],"D · F♯ · A · C♯"],
  ["E6",[52,56,59,61],"E · G♯ · B · C♯"],
  ["F♯m9",[54,57,64,68],"F♯ · A · E · G♯"],
  ["Aadd9",[57,59,61,64],"A · B · C♯ · E"],
  ["Dmaj9",[50,54,61,64],"D · F♯ · C♯ · E"],
  ["Esus4(add9)",[52,57,59,66],"E · A · B · F♯"],
  ["Bm7",[54,57,59,62],"F♯ · A · B · D"],
  ["Dmaj7♯11",[50,54,61,68],"D · F♯ · C♯ · G♯"],
  ["Dm(add9)",[53,57,62,64],"F · A · D · E"],
  ["C♯7",[53,56,59,61],"E♯ · G♯ · B · C♯"]
 ]};
 const CHORD_KEYS=["z","x","c","v","a","s","d","f","q","w","e","r"];
 const CHORD_ROWS=["01 / HOME · ORIGINAL PROGRESSION","02 / FLOAT · NINTHS & SUSPENSIONS","03 / TURN · COLOUR & TENSION"];
 function nextBoundary(anchor,period,now,lead=.1){
  if(!Number.isFinite(period)||period<=0)throw Error("Invalid loop period");
  return anchor+Math.max(0,Math.ceil((now+lead-anchor)/period))*period;
 }
 // Four beats before the recording boundary, scheduled on the audio clock.
 function countInPlan(anchor,period,now,first=false){
  if(!Number.isFinite(period)||period<=0)throw Error("Invalid loop period");
  const beat=Math.max(.25,period/Math.max(1,Math.round(period/.5)));
  const lead=.15, start=first?now+lead+4*beat:nextBoundary(anchor,period,now,lead+4*beat);
  return {start,beat,times:[4,3,2,1].map(n=>start-n*beat)};
 }
 function phaseOffset(anchor,period,at){return ((at-anchor)%period+period)%period;}
 function fadeEdges(samples,rate){
  const data=new Float32Array(samples),fade=Math.min(Math.floor(rate*.003),Math.floor(data.length/2));
  for(let i=0;i<fade;i++){const g=i/fade;data[i]*=g;data[data.length-1-i]*=g;}return data;
 }
 function gainFromDb(db){return Math.pow(10,Math.max(0,Math.min(30,Number(db)||0))/20);}
 function rmsDb(data){let energy=0;for(const s of data)energy+=s*s;return Math.max(-72,20*Math.log10(Math.max(1e-12,Math.sqrt(energy/Math.max(1,data.length)))));}
 // Performance shortcuts must survive focus left on pads, faders and toggles.
 function chordKeyIndex(event){
  if(event.defaultPrevented||event.repeat||event.isComposing||event.metaKey||event.ctrlKey||event.altKey)return -1;
  const target=event.target,tag=String(target?.tagName||"").toUpperCase();
  if(target?.isContentEditable||tag==="TEXTAREA"||tag==="SELECT")return -1;
  if(tag==="INPUT"&&!["range","checkbox","radio","button","submit","reset","color"].includes(String(target.type||"").toLowerCase()))return -1;
  return CHORD_KEYS.indexOf(String(event.key||"").toLowerCase());
 }
 // Mix one fixed cycle; trim long clips and pad short ones.
 function sumChannels(stems,weights,frames){
  const out=new Float32Array(frames);
  for(let k=0;k<stems.length;k++){const a=stems[k],g=weights[k]||0;if(a&&g)for(let i=0;i<Math.min(frames,a.length);i++)out[i]+=a[i]*g;}
  return out;
 }
 // Original, deterministic mono impulse responses: no downloads or model.
 const SPACES={room:[.65,.008,.46],plate:[1.65,.018,.72],hall:[3,.027,.55]};
 function reverbImpulse(kind,rate){
  const [seconds,pre,brightness]=SPACES[kind]||SPACES.plate;
  if(!Number.isFinite(rate)||rate<8000||rate>96000)throw Error("Unsupported reverb rate");
  const delay=Math.round(pre*rate),n=Math.round(seconds*rate),out=new Float32Array(delay+n);
  let seed=0x7abc1234,filtered=0,energy=0;
  for(let i=0;i<n;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const white=seed/2147483648-1;
   filtered+=brightness*(white-filtered);
   const attack=Math.min(1,(i+1)/(rate*.012)),decay=Math.exp(-6.9*i/n);
   const x=filtered*attack*decay;out[delay+i]=x;energy+=x*x;
  }
  // Unit energy keeps the wet path predictable across room sizes.
  const scale=.9/Math.sqrt(energy);
  for(let i=delay;i<out.length;i++)out[i]*=scale;
  return out;
 }
 function reverbGains(percent){
  const wet=Math.max(0,Math.min(.7,(Number(percent)||0)/100));
  return {dry:1-.4*wet,wet};
 }
 const api={reverbImpulse,reverbGains,sumChannels,BANKS,CHORD_KEYS,CHORD_ROWS,nextBoundary,countInPlan,phaseOffset,fadeEdges,gainFromDb,rmsDb,chordKeyIndex};
 if(typeof module==="object"&&module.exports)module.exports=api;else root.ToastLooper=api;
})(typeof globalThis!=="undefined"?globalThis:this);
