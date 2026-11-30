/* Film voice instrument: shared musical settings, separate monitor/capture
 * nodes on the existing AudioContext. No network other than local worklet. */
(function(){
 "use strict";
 const $=id=>document.getElementById(id);
 const modeField=$("vocoderMode"),mix=$("vocoderMix"),keys=$("vocoderKeys"),status=$("vocoderStatus");
 if(!modeField)return;
 const nodes=new Set(),modules=new WeakMap();
 const register=$("vocalRegister"),lead=$("vocalLead"),pitchStatus=$("vocalPitchStatus");
 const routing=()=>keys.value||"voice";
 const settings=()=>({mode:selectedMode,mix:Number(mix.value)/100,notes:chord,register:register?.value||"close",lead:Number(lead?.value||0)/100});
 const paletteField=$("voicePalette"),paletteInfo=$("voicePaletteInfo");
 const palettes=paletteField?JSON.parse(paletteField.dataset.palettes):[];
 let palette=palettes[0]||null;
 let selectedMode="dry", chord=SCENES.pyramid.notes[0].slice(), selected="pyramid:0", unavailable=false;
 const busy=()=>!!(vocalArming||recording?.kind==="vocal");
 const notify=()=>{const value=settings();
  for(const node of nodes)node.port.postMessage(value);
 };
 const buttons=[],shortcuts=["Z","X","C","V"];
 const bankFor=which=>palette&&(which==="pyramid"||which==="fishes")?palette:SCENES[which];
 function nativePalette(which){
  return palette&&which==="pyramid"&&(routing()!=="voice"||selectedMode==="dry")&&recording?.kind!=="chords"?palette:null;
 }
 function redrawNativePads(){
  if(!palette)return;
  const bank=nativePalette("pyramid")||(selectedMode!=="dry"&&routing()==="voice"?palette:SCENES.pyramid);
  document.querySelectorAll('.native-harmony-row[data-harmony="pyramid"]').forEach(row=>{
   row.querySelectorAll(".native-harmony-pad").forEach((pad,i)=>{
    if(!bank.names[i])return;
    pad.textContent=shortcuts[i]+" · "+bank.names[i];
    pad.title="Live chord "+bank.names[i]+" · "+(routing()==="voice"&&selectedMode!=="dry"?"voice chord":"selected native lane");
   });
  });
 }
 function redraw(){
  const bank=bankFor("pyramid");
  buttons.forEach((b,i)=>{
   b.textContent=(palette?shortcuts[i]+" · ":"")+bank.names[i];
   b.setAttribute("aria-pressed",String(selected==="pyramid:"+i));
  });
  if(paletteInfo&&palette)paletteInfo.textContent=palette.description;
  redrawNativePads();
 }
 for(let index=0;index<SCENES.pyramid.notes.length;index++){
  const b=document.createElement("button");b.type="button";
  b.onclick=()=>setChord("pyramid",index);
  $("vocoderChords").append(b);buttons.push(b);
 }
 function setChord(which,index,bank=bankFor(which)){
  
  if(!bank?.notes[index])return false;
  chord=bank.notes[index].slice();selected=(palette?"pyramid":which)+":"+index;
  redraw();
  status.textContent=(selectedMode==="dry"?"Carrier ready":selectedMode==="harmony"?"Harmony target":"Vocoder carrier")+" · "+bank.names[index];
  notify();return true;
 }
 paletteField?.addEventListener("change",()=>{
  const next=palettes.find(p=>p.id===paletteField.value);
  if(!next)return;
  // A palette change only changes future chord presses; don't retune a
  // currently sounding carrier or a native held chord mid-phrase.
  palette=next;selected="";
  redraw();
  status.textContent=palette.name+" · choose the next chord; current carrier holds.";
 });
 keys.addEventListener("change",redrawNativePads);
 redraw();
 modeField.addEventListener("change",()=>{
  if(busy()||unavailable){modeField.value=selectedMode;status.textContent=unavailable?"Voice DSP unavailable; dry only.":"Finish the vocal take before changing effect.";return;}
  selectedMode=modeField.value;
  status.textContent=selectedMode==="dry"?"Dry voice":selectedMode==="harmony"?"Vocal choir · sing a clear note; play four-part harmony.":"Vocoder · sing through the latched chord.";
  redrawNativePads();notify();
 });
 mix.addEventListener("input",()=>{$("vocoderMixValue").textContent=mix.value+"%";notify();});
 register?.addEventListener("change",notify);
 lead?.addEventListener("input",()=>{$("vocalLeadValue").textContent=lead.value+"%";notify();});
 window.SuzyVoiceInstrument={
  mode:()=>selectedMode,
  nativePalette,
  useChord(which,index,nativeLane=false){
   if(selectedMode==="dry"||routing()==="instrument")return false;
   if(routing()==="linked"){
    // Follow the precise bank used by the chosen instrument path; never
    // change the native/local recording or intercept its MIDI.
    const bank=(nativeLane?nativePalette(which):null)||SCENES[which];
    setChord(which,index,bank);return false;
   }
   if(nativeTake||nativeTakeArming||audioPrint||recording?.kind==="chords")return false;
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
    node.port.postMessage(settings());
    node.port.onmessage=e=>{
     if(!pitchStatus||selectedMode!=="harmony")return;
     const hz=e.data?.pitch;
     const name=f=>{const n=Math.round(69+12*Math.log2(f/440));return ["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"][(n%12+12)%12]+(Math.floor(n/12)-1);};
     pitchStatus.textContent=hz>0?"Sung "+name(hz)+" · choir "+(e.data.targets||[]).filter(f=>f>0).map(name).join(" / "):"Listening for a clear sung pitch…";
    };
    raw.connect(node);nodes.add(node);
   }catch(error){raw.disconnect();try{node?.disconnect();node?.port.close();}catch{}throw error;}
   let closed=false;
   return {connect(destination){return node.connect(destination);},
    disconnect(){if(closed)return;closed=true;nodes.delete(node);raw.disconnect();node.disconnect();node.port.close();}};
  }
 };
})();