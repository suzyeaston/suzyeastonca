/* Local bounded performance telemetry. Never persist or transmit automatically.
 * Explicit allowlists for network payloads and host state; no raw audio. */
(function(){
 "use strict";
 const $=id=>document.getElementById(id),panel=$("filmTracePanel");
 if(!panel)return;
 const limit=4096,events=[];let enabled=true,seq=0,dropped=0,requestId=0,lastHost="",lastMeter=0;
 const pending=new Map();
 const clock=()=>typeof performance!=="undefined"?performance.now():Date.now();
 let started=clock(),wall=new Date().toISOString();
 const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj?.[k]!==undefined).map(k=>[k,obj[k]]));
 const hostFields=["phase","audio_engine_running","model_audio_confirmed","output_signal_detected","host_model_loaded","native_au_ui_visible","native_au_ui_requested","held_notes","chord_release_pending","chord_min_hold_ms","midi_gate_enabled","scene","prompt_weights","tempo_bpm","transport_playing","transport_moving","muted","volume","reverb","native_output_sample_rate","native_memory_loop_count","ai_drums_allowed","drum_prompt_blend","lead_mix"];
 const argFields=["index","harmony","legato","octave","note","scene","value","bpm","playing","seconds"];
 const safeState=()=>{
  try{
   const deck=decks.pyramid;
   return {routing:$("vocoderKeys")?.value,voiceMode:$("vocoderMode")?.value,palette:$("voicePalette")?.value,
    nativeReady:aiNativeReady,nativeLane:activeNativeLane,source:deck.instrumentSource,
    localBus:deck.bus?.gain.value,localLive:deck.liveBus?.gain.value,
    aiMuted,aiSolo,localKeysOnly,voiceFollow:!!followMicNode,
    playing:stageStarted,bpm,bar:stageStarted?currentTransportBar():null,
    audioTime:ctx?.currentTime??null,sampleRate:ctx?.sampleRate??null,
    outputLatency:ctx?.outputLatency??null,recording:recording?.kind||null,
    nativeRecording:nativeTake?nativeTake.which+":"+nativeTake.role:null,
    loops:Object.entries(decks).map(([name,d])=>({name,layers:d.layers.map(l=>({kind:l.kind,muted:!!l.muted,level:l.level,role:l.instrumentRole,voiceEffect:l.voiceEffect}))}))};
  }catch{return {};}
 };
 const event=(type,data={})=>{
  if(!enabled)return;
  if(events.length===limit){events.shift();dropped++;}
  events.push({seq:++seq,ms:Math.round((clock()-started)*10)/10,type,data:JSON.parse(JSON.stringify(data))});
 };
 const snapshot=()=>({schema:"toast-performance-trace-v1",startedAt:wall,dropped,enabled,state:safeState(),events:events.slice()});
 const request=(action,data,source)=>{
  if(!enabled)return null;
  const id=++requestId;
  if(pending.size>=256)pending.delete(pending.keys().next().value);
  pending.set(id,clock());
  event("au-request",{id,action,source,args:pick(data,argFields),state:pick(safeState(),["routing","nativeLane","source","bar","audioTime","voiceFollow"])});
  return id;
 };
 const response=(id,action,status,result)=>{
  if(id===null||!pending.has(id))return;
  const elapsedMs=Math.round((clock()-pending.get(id))*10)/10;pending.delete(id);
  event("au-response",{id,action,status,elapsedMs,hasError:!!result?.error,host:pick(result,hostFields)});
 };
 const failure=(id,action)=>{if(id!==null&&pending.has(id)){pending.delete(id);event("au-failure",{id,action});}};
 const host=s=>{
  const data=pick(s,hostFields),key=JSON.stringify(data);
  if(lastHost!==key){lastHost=key;event("host-state",data);}
 };
 const meter=(m,pitch,targets)=>{
  const now=clock();if(!enabled||now-lastMeter<500)return;lastMeter=now;
  event("voice-meter",{...pick(m,["mode","inputDb","outputDb","peakDb"]),pitch,targets});
 };
 function refresh(){
  $("traceStatus").textContent=(enabled?"TRACE ON":"TRACE OFF")+" · "+events.length+" events · "+dropped+" discarded";
  if(panel.open)$("traceRecent").textContent=events.slice(-12).map(e=>e.ms+"ms "+e.type+" "+JSON.stringify(e.data)).join("\n");
 }
 function clear(){events.length=0;pending.clear();seq=dropped=0;started=clock();wall=new Date().toISOString();lastHost="";lastMeter=0;event("session-start",safeState());refresh();}
 window.SuzyTrace={event,request,response,failure,host,meter,snapshot};
 $("traceToggle").onclick=()=>{if(enabled){event("trace-stop");enabled=false;pending.clear();}else{enabled=true;event("trace-resume",safeState());}$("traceToggle").textContent=enabled?"STOP TRACE":"START TRACE";refresh();};
 $("traceClear").onclick=()=>{enabled=true;$("traceToggle").textContent="STOP TRACE";clear();};
 $("traceMark").onclick=()=>{event("anomaly-mark",safeState());refresh();};
 $("traceExport").onclick=()=>{
  const blob=new Blob([JSON.stringify(snapshot(),null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="toast-qa-"+wall.replace(/[:.]/g,"-")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 window.addEventListener("blur",()=>event("window-blur",safeState()));
 document.addEventListener("visibilitychange",()=>event("visibility",{hidden:!!document.hidden}));
 window.addEventListener("error",()=>event("browser-error"));
 window.addEventListener("unhandledrejection",()=>event("unhandled-rejection"));
 setInterval(()=>{if(enabled)event("state",safeState());refresh();},2000);
 clear();
})();