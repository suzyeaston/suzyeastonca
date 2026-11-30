/* Session-local scene snapshots and opt-in musical advice. No audio engine. */
(function(root){
 "use strict";
 const ideas={
  space:"Mute the busiest pitched layer. Leave two bars for a vocal or single-note answer.",
  bass:"Try a sparse root-note bass under the existing harmony; leave rests between notes.",
  answer:"Play a short motif in the space after the vocal, then leave the next phrase empty.",
  lift:"Bring back one percussion layer and a high texture, not every track at once.",
  resolve:"Return to the opening chord and remove layers until only one motif remains."
 };
 const snapshot=(name,entries,rhythm)=>({name, rhythm, layers:entries.map(e=>({key:e.key,muted:!!e.layer.muted,level:e.layer.level??.75}))});
 function recall(scene,entries){
  const saved=new Map(scene.layers.map(l=>[l.key,l]));
  for(const {key,layer} of entries){
   const state=saved.get(key);
   layer.muted=state?state.muted:true;
   if(state)layer.level=state.level;
  }
 }
 if(typeof module==="object"&&module.exports){module.exports={snapshot,recall};return;}
 const $=id=>root.document.getElementById(id),panel=$("toastComposition");
 if(!panel)return;
 const scenes=[],history=[];let selected=-1,ideaIndex=0;
 const status=message=>$("compositionStatus").textContent=message;
 const entries=()=>[...Object.entries(decks),["drums",drumDeck]].flatMap(([which,d])=>d.layers.map(layer=>({which,key:which+":"+layer.id,layer})));
 const busy=()=>!!(recording||nativeTake||nativeTakeArming||audioPrint||vocalArming);
 const log=(action,scene)=>{
  if(history.length>=512)return;
  history.push({action,name:scene.name,bar:Math.max(0,Math.floor(stepNumber/8)),seconds:ctx&&stageStarted?Math.max(0,ctx.currentTime-transportEpoch):null});
 };
 function draw(){
  const list=$("compositionScenes");list.replaceChildren();
  scenes.forEach((scene,i)=>{
   const b=document.createElement("button");b.type="button";b.textContent=(i+1)+" · "+scene.name;
   b.setAttribute("aria-pressed",String(selected===i));b.onclick=()=>apply(i);list.append(b);
  });
  $("compositionNext").disabled=!scenes.length;
 }
 function apply(i){
  if(busy())return status("Finish your current loop take before recalling a scene.");
  const scene=scenes[i];if(!scene)return;
  const all=entries();recall(scene,all);
  $("rhythmLevel").value=String(scene.rhythm);$("rhythmLevel").dispatchEvent(new Event("input"));
  for(const {layer} of all)if(layer.muted){stopLayerWash(layer);stopLayerEcho(layer);}
  for(const which of Object.keys(decks)){applyLoopGateNow(which);renderClips(which);}
  for(const {which,layer} of all)if(which==="drums"&&layer.nativeLive)setNativeMemoryGain(which,layer);
  renderClips("drums");
  selected=i;log("recall",scene);draw();status("Scene "+scene.name+" · loops retained, mix recalled.");
 }
 $("compositionSave").onclick=()=>{
  if(busy())return status("Finish the active take before saving a scene.");
  if(scenes.length>=24)return status("24 scene limit; export your cue sheet.");
  const name=$("compositionName").value.trim()||"Scene "+(scenes.length+1);
  scenes.push(snapshot(name,entries(),Number($("rhythmLevel").value)));
  selected=scenes.length-1;log("save",scenes[selected]);draw();
  $("compositionName").value=["Intro","Build","Break","Return","Outro"][scenes.length]||"Scene "+(scenes.length+1);
  status("Saved "+name+" · capture another mix to build your song.");
 };
 $("compositionNext").onclick=()=>{if(scenes.length)apply((selected+1)%scenes.length);};
 $("compositionExport").onclick=()=>{
  const blob=new Blob([JSON.stringify({version:1,bank:panel.dataset.bank,scenes,history},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="toast-composition-cues.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 $("compositionIdea").onclick=()=>{
  const intent=$("compositionIntent").value;
  const keys={contrast:["space","answer","bass"],space:["space","answer"],energy:["lift","bass"],resolve:["resolve","space"]}[intent];
  $("compositionSuggestion").textContent="RULE-BASED IDEA · "+ideas[keys[ideaIndex++%keys.length]];
 };
 $("compositionAI").onclick=async()=>{
  if(busy())return status("Finish your take before requesting model inference.");
  const b=$("compositionAI");b.disabled=true;
  $("compositionSuggestion").textContent="Asking local model…";
  try{
   const r=await fetch("/api/composition/suggest",{method:"POST",headers:{"Content-Type":"application/json","X-Suzy-Token":token},body:JSON.stringify({bank:panel.dataset.bank,bpm:Math.round(bpm),layers:Math.min(128,entries().filter(e=>!e.layer.muted).length),intent:$("compositionIntent").value})});
   const data=await r.json();if(!r.ok||data.source!=="local-model")throw Error(data.error||"Model unavailable");
   $("compositionSuggestion").textContent="LOCAL AI · "+data.text;
  }catch(e){$("compositionSuggestion").textContent="LOCAL AI UNAVAILABLE · use IDEA for a rule-based suggestion.";}
  finally{b.disabled=false;}
 };
 draw();
})(typeof window==="undefined"?globalThis:window);
