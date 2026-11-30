/* Film voice instrument: shared musical settings, separate monitor/capture
 * nodes on the existing AudioContext. No network other than local worklet. */
(function(){
 "use strict";
 const $=id=>document.getElementById(id);
 const modeField=$("vocoderMode"),mix=$("vocoderMix"),keys=$("vocoderKeys"),status=$("vocoderStatus");
 if(!modeField)return;
 const nodes=new Set(),modules=new WeakMap();
 let selectedMode="dry", chord=SCENES.pyramid.notes[0].slice(), selected="pyramid:0", unavailable=false;
 const busy=()=>!!(vocalArming||recording?.kind==="vocal");
 const notify=()=>{const value={mode:selectedMode,mix:Number(mix.value)/100,notes:chord};
  for(const node of nodes)node.port.postMessage(value);
 };
 const buttons=[];
 for(let index=0;index<SCENES.pyramid.notes.length;index++){
  const b=document.createElement("button");b.type="button";b.textContent=SCENES.pyramid.names[index];
  b.setAttribute("aria-pressed",String(index===0));
  b.onclick=()=>setChord("pyramid",index);
  $("vocoderChords").append(b);buttons.push(b);
 }
 function setChord(which,index){
  if(!SCENES[which]?.notes[index])return false;
  chord=SCENES[which].notes[index].slice();selected=which+":"+index;
  buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(selected==="pyramid:"+i)));
  status.textContent=(selectedMode==="dry"?"Carrier ready":selectedMode==="harmony"?"Harmony target":"Vocoder carrier")+" · "+SCENES[which].names[index];
  notify();return true;
 }
 modeField.addEventListener("change",()=>{
  if(busy()||unavailable){modeField.value=selectedMode;status.textContent=unavailable?"Voice DSP unavailable; dry only.":"Finish the vocal take before changing effect.";return;}
  selectedMode=modeField.value;
  status.textContent=selectedMode==="dry"?"Dry voice":selectedMode==="harmony"?"Experimental pitch harmony · sing a single clear note.":"Vocoder · sing through the latched chord.";
  notify();
 });
 mix.addEventListener("input",()=>{$("vocoderMixValue").textContent=mix.value+"%";notify();});
 window.SuzyVoiceInstrument={
  mode:()=>selectedMode,
  useChord(which,index){
   if(selectedMode==="dry"||!keys.checked||nativeTake||nativeTakeArming||audioPrint||recording?.kind==="chords")return false;
   return setChord(which,index);
  },
  async createSource(ctx,stream){
   if(!ctx.audioWorklet||!window.AudioWorkletNode){
    if(selectedMode!=="dry")throw Error("Voice DSP needs Chrome AudioWorklet on localhost.");
    unavailable=true;modeField.disabled=true;return ctx.createMediaStreamSource(stream);
   }
   let pending=modules.get(ctx);
   if(!pending){pending=ctx.audioWorklet.addModule("/toaster/vocal-fx-worklet.js");modules.set(ctx,pending);}
   try{await pending;}catch(error){
    modules.delete(ctx);
    if(selectedMode!=="dry")throw error;
    unavailable=true;modeField.disabled=true;status.textContent="Voice DSP could not load; dry voice only.";
    return ctx.createMediaStreamSource(stream);
   }
   const raw=ctx.createMediaStreamSource(stream);
   let node;
   try{
    node=new AudioWorkletNode(ctx,"suzy-voice-fx",{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,channelCountMode:"explicit"});
    node.port.postMessage({mode:selectedMode,mix:Number(mix.value)/100,notes:chord});
    raw.connect(node);nodes.add(node);
   }catch(error){raw.disconnect();try{node?.disconnect();node?.port.close();}catch{}throw error;}
   let closed=false;
   return {connect(destination){return node.connect(destination);},
    disconnect(){if(closed)return;closed=true;nodes.delete(node);raw.disconnect();node.disconnect();node.port.close();}};
  }
 };
})();