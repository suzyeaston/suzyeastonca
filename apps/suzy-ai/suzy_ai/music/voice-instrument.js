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
 const splitEnabled=()=>routing()==="split";
 const linkedEnabled=()=>!!palette&&routing()==="linked";
 const settings=()=>({mode:selectedMode,mix:Number(mix.value)/100,notes:chord,register:register?.value||"close",lead:Number(lead?.value||0)/100});
 const paletteField=$("voicePalette"),paletteInfo=$("voicePaletteInfo");
 const palettes=paletteField?JSON.parse(paletteField.dataset.palettes):[];
 let palette=palettes[0]||null;
 let selectedMode="dry", chord=SCENES.pyramid.notes[0].slice(), chordName=SCENES.pyramid.names[0], unavailable=false;
 const sameNotes=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((n,i)=>n===b[i]);
 const noteName=n=>["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"][n%12]+(Math.floor(n/12)-1);
 const activeReadout=$("voiceActiveChord"),choirFields=$("voiceChoirSettings");
 const splitPanel=$("filmSplitKeys"),splitPads=$("filmSplitAIPads"),splitStatus=$("filmSplitAIChord");
 const linkedStatus=$("linkedHarmonyStatus");let link=null;
 const aiButtons=[],aiShortcuts=["B","N","M",","];
 const effectActive=()=>selectedMode!=="dry";
 const returnToKeys=e=>e?.target?.blur?.();
 function showLink(){
  if(!linkedStatus)return;
  linkedStatus.hidden=!linkedEnabled();
  if(linkedEnabled())linkedStatus.textContent=link?link.text:"Linked · play a chord to send voice + Magenta";
 }
 function linkPending(key,name,notes){
  link={key,notes:notes.slice(),text:"Sending "+name+" to Magenta…"};
  showLink();
 }
 function linkAck(key,held,octave=0){
  if(!link||link.key!==key)return;
  const expected=link.notes.map(n=>n+octave).sort((a,b)=>a-b);
  const actual=Array.isArray(held)?held.slice().sort((a,b)=>a-b):null;
  const matched=actual? sameNotes(expected,actual):null;
  link.text=matched===true?"Last AU chord acknowledged · "+actual.map(noteName).join(" / "):
   matched===false?"AU note mismatch · expected "+expected.map(noteName).join(" / ")+" · held "+actual.map(noteName).join(" / "):
   "AU command returned · held-note readback unavailable";
  window.SuzyTrace?.event("linked-harmony-check",{key,expected,actual,matched,octave});
  showLink();
 }
 function linkError(key){if(link?.key===key){link.text="Magenta chord failed · inspect Black Box";showLink();}}
 function showChord(){
  if(activeReadout)activeReadout.textContent=chordName+" · "+chord.map(noteName).join(" / ");
 }
 function showEffect(){
  if(choirFields)choirFields.hidden=selectedMode!=="harmony";
  if(pitchStatus)pitchStatus.hidden=selectedMode!=="harmony";
  if(selectedMode!=="harmony"&&pitchStatus)pitchStatus.textContent="Pitch tracking · sing a clear single note.";
 }
 const busy=()=>!!(vocalArming||recording?.kind==="vocal");
 const notify=()=>{const value=settings();
  window.SuzyTrace?.event("voice-settings",{...value,routing:routing(),palette:palette?.id||null,nodes:nodes.size});
  for(const node of nodes)node.port.postMessage(value);
 };
 const buttons=[],shortcuts=["Z","X","C","V"];
 const bankFor=which=>palette&&(which==="pyramid"||which==="fishes")?palette:SCENES[which];
 function nativePalette(which){
  return palette&&which==="pyramid"&&(routing()!=="voice"||!effectActive())&&recording?.kind!=="chords"?palette:null;
 }
 function redrawNativePads(){
  if(!palette)return;
  if(splitPanel)splitPanel.hidden=!splitEnabled();
  showLink();
  aiButtons.forEach((b,i)=>{b.textContent=aiShortcuts[i]+" · "+palette.names[i];});
  const bank=nativePalette("pyramid")||(effectActive()&&routing()==="voice"?palette:SCENES.pyramid);
  document.querySelectorAll('.film-play-pads .pad[data-scene="pyramid"]').forEach(pad=>{
   const i=Number(pad.dataset.chord),name=pad.querySelector("b");
   if(name&&bank.names[i])name.textContent=bank.names[i];
  });
  const label=$("filmMainChordLabel");
  if(label)label.textContent="KEYS Z X C V · "+bank.names.join(" → ");
  document.querySelectorAll('.native-harmony-row[data-harmony="pyramid"]').forEach(row=>{
   row.querySelectorAll(".native-harmony-pad").forEach((pad,i)=>{
    if(!bank.names[i])return;
    pad.textContent=(splitEnabled()?aiShortcuts[i]:shortcuts[i])+" · "+bank.names[i];
    pad.title="Live chord "+bank.names[i]+" · "+(routing()==="voice"&&selectedMode!=="dry"?"voice chord":"selected native lane");
   });
  });
 }
 function showNativeChord(index){
  const bank=nativePalette("pyramid")||SCENES.pyramid;
  if(splitStatus)splitStatus.textContent="Magenta · "+bank.names[index];
 }
 function redraw(){
  const bank=bankFor("pyramid");
  buttons.forEach((b,i)=>{
   b.textContent=(palette?shortcuts[i]+" · ":"")+bank.names[i];
   b.setAttribute("aria-pressed",String(sameNotes(chord,bank.notes[i])));
  });
  if(paletteInfo&&palette)paletteInfo.textContent=palette.description;
  redrawNativePads();
 }
 for(let index=0;index<SCENES.pyramid.notes.length;index++){
  const b=document.createElement("button");b.type="button";
  const linkKey="linked-voice-pad:"+index;
  let pointerPlayed=false;
  b.onpointerdown=e=>{
   if(!linkedEnabled()||typeof filmLinkedChordDown!=="function"||(e.button!==undefined&&e.button!==0))return;
   pointerPlayed=true;e.preventDefault?.();b.setPointerCapture?.(e.pointerId);
   filmLinkedChordDown(index,linkKey,b);
  };
  for(const end of ["onpointerup","onpointercancel","onlostpointercapture"])b[end]=()=>{
   if(typeof endLaneHarmony==="function")endLaneHarmony(linkKey,b);
  };
  b.onclick=e=>{
   if(linkedEnabled()&&typeof filmLinkedChordDown==="function"){
    if(pointerPlayed&&e?.detail>0){pointerPlayed=false;return;}
    pointerPlayed=false;filmLinkedChordDown(index,linkKey,b);endLaneHarmony(linkKey,b);return;
   }
   pointerPlayed=false;setChord("pyramid",index);
  };
  $("vocoderChords").append(b);buttons.push(b);
  if(splitPads&&palette){
   const ai=document.createElement("button");ai.type="button";const key="split-pad:"+index;
   ai.onpointerdown=e=>{if(e.button!==undefined&&e.button!==0)return;e.preventDefault?.();ai.setPointerCapture?.(e.pointerId);filmSplitNativeDown(index,key,ai);};
   for(const end of ["onpointerup","onpointercancel","onlostpointercapture"])ai[end]=()=>endLaneHarmony(key,ai);
   ai.onkeydown=e=>{if(!e.repeat&&(e.key==="Enter"||e.key===" ")){e.preventDefault();e.stopPropagation?.();filmSplitNativeDown(index,key,ai);}};
   ai.onkeyup=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();endLaneHarmony(key,ai);}};
   splitPads.append(ai);aiButtons.push(ai);
  }
 }
 function setChord(which,index,bank=bankFor(which)){
  
  if(!bank?.notes[index])return false;
  chord=bank.notes[index].slice();chordName=bank.names[index];
  redraw();showChord();
  status.textContent=(selectedMode==="dry"?"Carrier ready":selectedMode==="harmony"?"Harmony target":"Vocoder carrier")+" · "+chordName;
  notify();return true;
 }
 paletteField?.addEventListener("change",e=>{
  const next=palettes.find(p=>p.id===paletteField.value);
  if(!next)return;
  // Changing palette changes the next played chord, not a held carrier.
  palette=next;link=null;
  redraw();showChord();
  status.textContent=palette.name+" ready · press Z, X, C or V. Current voice chord holds.";
  returnToKeys(e);
 });
 keys.addEventListener("change",e=>{
  if(typeof releaseAllChords==="function")releaseAllChords();
  if(typeof laneChordHeld!=="undefined")for(const key of [...laneChordHeld.keys()])endLaneHarmony(key);
  link=null;redrawNativePads();
  if(typeof updateMix==="function"){updateMix();updateOverdubBalance();}
  returnToKeys(e);
 });
 redraw();showChord();showEffect();
 modeField.addEventListener("change",e=>{
  if(busy()||unavailable){modeField.value=selectedMode;status.textContent=unavailable?"Voice DSP unavailable; dry only.":"Finish the vocal take before changing effect.";return;}
  selectedMode=modeField.value;
  status.textContent=selectedMode==="dry"?"Dry voice":selectedMode==="harmony"?"Vocal choir · sing a clear note; play four-part harmony.":"Vocoder · sing through the latched chord.";
  redrawNativePads();showEffect();showChord();notify();returnToKeys(e);
 });
 mix.addEventListener("input",()=>{$("vocoderMixValue").textContent=mix.value+"%";notify();});
 register?.addEventListener("change",e=>{notify();returnToKeys(e);});
 lead?.addEventListener("input",()=>{$("vocalLeadValue").textContent=lead.value+"%";notify();});
 window.SuzyVoiceInstrument={
  mode:()=>selectedMode,
  nativePalette,splitEnabled,linkedEnabled,showNativeChord,linkPending,linkAck,linkError,
  useChord(which,index,nativeLane=false){
   if((selectedMode==="dry"&&!linkedEnabled())||routing()==="instrument")return false;
   if(splitEnabled()){
    if(!nativeLane)setChord(which,index,nativePalette(which)||SCENES[which]);
    return false;
   }
   if(routing()==="linked"){
    // Both ordinary live keys and selected native lanes use the exact
    // same palette. Indexed MIDI takes retain the original bank.
    const bank=nativePalette(which)||SCENES[which];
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
     if(e.data?.meter)window.SuzyTrace?.meter(e.data.meter,e.data.pitch,e.data.targets);
     if(!pitchStatus||selectedMode!=="harmony")return;
     const hz=e.data?.pitch;
     const name=f=>{const n=Math.round(69+12*Math.log2(f/440));return ["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"][(n%12+12)%12]+(Math.floor(n/12)-1);};
     pitchStatus.textContent=hz>0?"Sung "+name(hz)+" · choir "+(e.data.targets||[]).filter(f=>f>0).map(name).join(" / "):"Listening for a clear sung pitch…";
    };
    raw.connect(node);nodes.add(node);
    window.SuzyTrace?.event("voice-node",{action:"connect",mode:selectedMode,nodes:nodes.size,sampleRate:ctx.sampleRate});
   }catch(error){raw.disconnect();try{node?.disconnect();node?.port.close();}catch{}throw error;}
   let closed=false;
   return {connect(destination){return node.connect(destination);},
    disconnect(){if(closed)return;closed=true;nodes.delete(node);raw.disconnect();node.disconnect();node.port.close();window.SuzyTrace?.event("voice-node",{action:"disconnect",nodes:nodes.size});}};
  }
 };
})();