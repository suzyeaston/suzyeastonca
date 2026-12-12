/* Original JAM LAB clock and harmony palette. No audio service or model. */
(function(root){
 "use strict";
 const BANKS={
  noir:[["Am7",[57,60,64,67]],["Dm9",[50,53,60,64]],["Fmaj7",[53,57,60,64]],["E7",[52,56,59,62]]],
  chamber:[["F♯m7",[54,57,61,64]],["Amaj7",[57,61,64,68]],["Dmaj7",[50,54,57,61]],["E6",[52,56,59,61]]]
 };
 function nextBoundary(anchor,period,now,lead=.1){
  if(!Number.isFinite(period)||period<=0)throw Error("Invalid loop period");
  return anchor+Math.max(0,Math.ceil((now+lead-anchor)/period))*period;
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
  return ["z","x","c","v"].indexOf(String(event.key||"").toLowerCase());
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
 const api={reverbImpulse,reverbGains,sumChannels,BANKS,nextBoundary,phaseOffset,fadeEdges,gainFromDb,rmsDb,chordKeyIndex};
 if(typeof module==="object"&&module.exports)module.exports=api;else root.ToastLooper=api;
})(typeof globalThis!=="undefined"?globalThis:this);
