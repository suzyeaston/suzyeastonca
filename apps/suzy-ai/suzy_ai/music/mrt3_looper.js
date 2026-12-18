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
 function sumChannels(stems,weights,frames,rate=0){
  const out=new Float32Array(frames);
  for(let k=0;k<stems.length;k++){const a=stems[k],g=weights[k]||0;if(a&&g){const n=Math.min(frames,a.length),fade=rate?cycleFadeFrames(n,frames,rate):0;for(let i=0;i<n;i++)out[i]+=a[i]*g*cycleEdge(i,n,fade);}}
  return out;
 }
 // Four-note palette transposition; original spelling retained at zero.
 const PITCH_NAMES=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
 function pitchName(n){return PITCH_NAMES[((n%12)+12)%12];}
 function transposedChords(semitones){
  const st=Math.max(-6,Math.min(5,Math.round(Number(semitones)||0)));
  if(!st)return BANKS.chamber;
  return BANKS.chamber.map(([name,notes])=>{
   const root=name.match(/^[A-G][♯]?/)[0],shifted=notes.map(n=>n+st);
   return [pitchName(PITCH_NAMES.indexOf(root)+st)+name.slice(root.length),shifted,shifted.map(pitchName).join(" · ")];
  });
 }
 // Offline, correlated granular pitch shifting. Shared grain offsets preserve
 // stereo image; circular reads and equal-length overlap-add preserve clock.
 // Not formant-preserving or a pitch/key detector.
 function pitchShiftChannels(channels,rate,semitones){
  const n=channels[0]?.length||0,st=Number(semitones);
  if(!Number.isInteger(st)||Math.abs(st)>12||!Number.isFinite(rate)||rate<8000||rate>96000||!n||n>rate*10.02||channels.length>2||channels.some(c=>c.length!==n))throw Error("Invalid pitch shift");
  if(st===0)return channels.map(c=>new Float32Array(c));
  const ratio=2**(st/12),hop=Math.max(32,Math.round(rate*.023)),size=hop*2;
  const out=channels.map(()=>new Float32Array(n)),weight=new Float32Array(n),window=new Float32Array(size);
  for(let j=0;j<size;j++)window[j]=.5-.5*Math.cos(2*Math.PI*j/size);
  const read=(a,x)=>{const q=Math.floor(x),f=x-q,i=((q%n)+n)%n;return a[i]*(1-f)+a[(i+1)%n]*f;};
  const guide=channels[0],radius=Math.min(Math.round(rate*.008),Math.max(0,n-1)),step=Math.max(1,Math.round(rate/6000)),stride=Math.max(4,Math.round(rate/2500));
  let previous=null;
  for(let center=0;center<n+hop;center+=hop){
   const base=center-hop*ratio;let shift=0;
   if(previous!==null&&radius){
    let best=-Infinity;
    const score=d=>{let dot=0,aa=0,bb=0;for(let j=0;j<hop;j+=stride){const a=read(guide,previous+(j+hop)*ratio),b=read(guide,base+d+j*ratio);dot+=a*b;aa+=a*a;bb+=b*b;}return dot/Math.sqrt(aa*bb+1e-12)-Math.abs(d)*.00001;};
    for(let d=-radius;d<=radius;d+=step){const v=score(d);if(v>best){best=v;shift=d;}}
    const coarse=shift;for(let d=Math.max(-radius,coarse-step);d<=Math.min(radius,coarse+step);d++){const v=score(d);if(v>best){best=v;shift=d;}}
   }
   const origin=base+shift;previous=origin;
   for(let j=Math.max(0,hop-center);j<Math.min(size,n+hop-center);j++){
    const i=center-hop+j,w=window[j];weight[i]+=w;
    for(let c=0;c<channels.length;c++)out[c][i]+=read(channels[c],origin+j*ratio)*w;
   }
  }
  for(let c=0;c<out.length;c++)for(let i=0;i<n;i++)out[c][i]/=Math.max(1e-8,weight[i]);
  return out;
 }
 // Original, deterministic mono impulse responses: no downloads or model.
 const SPACES={booth:[.28,.004,.6],room:[.65,.008,.46],chamber:[1.15,.012,.62],plate:[1.65,.018,.72],concert:[2.4,.025,.58],hall:[3,.027,.55],dark:[3.4,.038,.24],vault:[5.2,.055,.48]};
 function reverbImpulse(kind,rate,preDelayMs=null){
  const [seconds,presetPre,brightness]=SPACES[kind]||SPACES.plate;
  const pre=Number.isFinite(preDelayMs)?Math.max(0,Math.min(120,preDelayMs))/1000:presetPre;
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
 // Arrangement uses integer master-loop cycles as its grid and exact sample
 // offsets as its edit/export clock. Hard bounds protect small local Macs.
 const ARR_MAX_SECONDS=120,ARR_MAX_CLIPS=128;
 function arrangementLimit(cycleFrames,rate){
  return Number.isInteger(cycleFrames)&&cycleFrames>0?Math.min(64,Math.floor(ARR_MAX_SECONDS*rate/cycleFrames)):0;
 }
 function validateArrangement(clips,cycles,cycleFrames,rate,tracks){
  if(!Number.isInteger(cycles)||cycles<1||cycles>arrangementLimit(cycleFrames,rate))throw Error("Arrangement must fit within 120 seconds and 64 cycles.");
  if(clips.length>ARR_MAX_CLIPS)throw Error("Maximum 128 clips.");
  const ids=new Set();
  for(const clip of clips){
   if(ids.has(clip.id)||!tracks.has(clip.track)||!Number.isInteger(clip.start)||!Number.isInteger(clip.repeats)||clip.start<0||clip.repeats<1||clip.start+clip.repeats>cycles)throw Error("Clip must fit inside the timeline on an existing take.");
   ids.add(clip.id);
  }
  for(let i=0;i<clips.length;i++)for(let j=i+1;j<clips.length;j++){
   const a=clips[i],b=clips[j];if(a.track===b.track&&a.start<b.start+b.repeats&&b.start<a.start+a.repeats)throw Error("Clips on the same take cannot overlap.");
  }
 }
 function renderArrangement(target,clips,cycles,cycleFrames,rate,tracks,master=1){
  validateArrangement(clips,cycles,cycleFrames,rate,tracks);
  if(target.length!==cycles*cycleFrames||target.numberOfChannels!==2)throw Error("Invalid arrangement output.");
  for(let c=0;c<2;c++){
   const out=target.getChannelData(c);out.fill(0);
   for(const clip of clips){
    const t=tracks.get(clip.track);if(t.muted)continue;
    const input=t.buffer.getChannelData(Math.min(c,t.buffer.numberOfChannels-1)),n=Math.min(input.length,cycleFrames),gain=t.gain*master;
    const fade=cycleFadeFrames(n,cycleFrames,rate);
    for(let rep=0;rep<clip.repeats;rep++){
     const offset=(clip.start+rep)*cycleFrames;
     for(let i=0;i<n;i++){
      const edge=cycleEdge(i,n,fade);
      out[offset+i]+=input[i]*gain*edge;
     }
    }
   }
  }
  return limitMix(target);
 }
 function arrangementManifest(clips,cycles,cycleFrames,rate,tracks,master=1){
  validateArrangement(clips,cycles,cycleFrames,rate,tracks);
  return {format:"toast-arrangement-v1",sampleRate:rate,cycleFrames,totalFrames:cycles*cycleFrames,durationSeconds:cycles*cycleFrames/rate,masterGain:master,clips:clips.map(c=>{
   const t=tracks.get(c.track);return {id:c.id,track:c.track,name:t.name,startCycle:c.start,repeats:c.repeats,startFrame:c.start*cycleFrames,durationFrames:c.repeats*cycleFrames,startSeconds:c.start*cycleFrames/rate,durationSeconds:c.repeats*cycleFrames/rate,gain:t.gain,muted:t.muted,semitones:t.transpose||0};
  })};
 }
 // Conservative offline impulse repair for generated takes. Compare each
 // single-sample difference with the local broadband difference RMS outside
 // the suspect burst. Only isolated, fast polarity reversals qualify; avoid
 // smoothing entire percussion attacks or filtering the whole track.
 function declickChannels(channels,rate){
  const n=channels[0]?.length||0;
  if(!n||channels.length>2||channels.some(a=>a.length!==n)||!Number.isFinite(rate)||rate<8000||rate>96000||n>rate*10.02)throw Error("Invalid AI audio");
  let peak=0,nearFullScale=0;
  for(const a of channels)for(const s of a){if(!Number.isFinite(s))throw Error("AI audio contains non-finite samples");peak=Math.max(peak,Math.abs(s));if(Math.abs(s)>=.999)nearFullScale++;}
  const radius=Math.round(rate*.002),guard=Math.max(3,Math.round(rate*.00025)),join=Math.max(3,Math.round(rate*.0004)),maxBurst=Math.max(5,Math.round(rate*.00065));
  if(n<2*radius+1||!peak)return {channels,spans:[],peak,nearFullScale};
  const delta=new Float32Array(n),energy=new Float64Array(n+1);
  for(let i=1;i<n;i++){let d=0;for(const a of channels)d=Math.max(d,Math.abs(a[i]-a[i-1]));delta[i]=d;energy[i+1]=energy[i]+d*d;}
  const rms=i=>Math.sqrt(Math.max(0,(energy[i+radius+1]-energy[i+guard+1]+energy[i-guard]-energy[i-radius])/(2*(radius-guard))));
  const candidates=[];
  for(let i=radius;i<n-radius;i++){
   const d=delta[i],background=rms(i);
   if(d<Math.max(peak*.055,8*background,1e-5))continue;
   // A click is a brief excursion and return, not a sustained step. Require
   // opposite slopes in the same channel within the guard window.
   let reversal=false;
   for(const a of channels){
    const slope=a[i]-a[i-1];
    if(Math.abs(slope)<d*.75)continue;
    for(let j=i-guard;j<=i+guard;j++)if((a[j]-a[j-1])*slope<0&&Math.abs(a[j]-a[j-1])>=Math.abs(slope)*.25){reversal=true;break;}
    if(reversal)break;
   }
   if(reversal)candidates.push(i);
  }
  const groups=[];
  for(const i of candidates){const last=groups.at(-1);if(last&&i-last.end<=join)last.end=i;else groups.push({start:i,end:i});}
  const spans=[];
  for(const g of groups){
   if(g.end-g.start+1>maxBurst)continue;
   // Repair a sub-millisecond region using the unaffected adjacent samples;
   // apply the same edit coordinates in both channels to preserve stereo.
   const start=g.start-guard,end=g.end+guard;
   if(end-start>maxBurst+2*guard)continue;
   const last=spans.at(-1);if(last&&start<=last.end){continue;}
   spans.push({start,end});
  }
  if(!spans.length)return {channels,spans,peak,nearFullScale};
  const cleaned=channels.map(a=>new Float32Array(a));
  for(const {start,end} of spans)for(const a of cleaned){
   const left=a[start],right=a[end];
   for(let i=start+1;i<end;i++)a[i]=left+(right-left)*(i-start)/(end-start);
  }
  return {channels:cleaned,spans,peak,nearFullScale};
 }
 // Identical click-free cycle edges for live loops and both mix exporters.
 function cycleFadeFrames(frames,cycleFrames,rate){return cycleFrames>=512?Math.min(Math.round(rate*.003),Math.floor(frames/4)):0;}
 function cycleEdge(frame,frames,fade){
  return fade?Math.min(1,frame/fade,(frames-1-frame)/fade):1;
 }
 const MIX_CEILING=10**(-1/20);
 function limitMix(buffer){
  let peak=0;
  for(let c=0;c<buffer.numberOfChannels;c++)for(const s of buffer.getChannelData(c))peak=Math.max(peak,Math.abs(s));
  if(peak>MIX_CEILING){const gain=MIX_CEILING/peak;for(let c=0;c<buffer.numberOfChannels;c++){const a=buffer.getChannelData(c);for(let i=0;i<a.length;i++)a[i]*=gain;}}
  return buffer;
 }
 // MIDI notes mode: use the four most recently pressed, currently held
 // in-range pitches. Note-offs release ownership but keep the last played
 // chord latched until the next note-on or explicit reset/panic.
 class MidiChord {
  constructor(){this.held=new Map();}
  clear(){this.held.clear();}
  receive(data){
   const [status,n,velocity]=data||[];
   if(!Number.isInteger(status))return null;
   const kind=status&0xf0,key=(status&15)+":"+n;
   if(kind===0xb0&&(n===120||n===123)){this.clear();return [];}
   if(!Number.isInteger(n)||n<36||n>96)return null;
   if(kind===0x80||(kind===0x90&&velocity===0)){this.held.delete(key);return null;}
   if(kind!==0x90||!Number.isInteger(velocity)||velocity<=0||velocity>127)return null;
   this.held.delete(key);this.held.set(key,n);
   return [...new Set([...this.held.values()].reverse())].slice(0,4).sort((a,b)=>a-b);
  }
 }
 // Physical QWERTY piano layout (C through the next E). Keyboard notes
 // intentionally share chord-pad letters, so only one input mode is active.
 const PIANO_KEYS=[
  ["KeyA","A"],["KeyW","W"],["KeyS","S"],["KeyE","E"],["KeyD","D"],
  ["KeyF","F"],["KeyT","T"],["KeyG","G"],["KeyY","Y"],["KeyH","H"],["KeyU","U"],["KeyJ","J"],
  ["KeyK","K"],["KeyO","O"],["KeyL","L"],["KeyP","P"],["Semicolon",";"]
 ];
 function pianoKeyIndex(event,release=false){
  if(!release){
   if(event.defaultPrevented||event.isComposing||event.metaKey||event.ctrlKey||event.altKey)return -1;
   const target=event.target,tag=String(target?.tagName||"").toUpperCase();
   if(target?.isContentEditable||tag==="TEXTAREA"||tag==="SELECT")return -1;
   if(tag==="INPUT"&&!["range","checkbox","radio","button","submit","reset","color"].includes(String(target.type||"").toLowerCase()))return -1;
  }
  const code=PIANO_KEYS.findIndex(k=>k[0]===event.code);
  return code>=0?code:PIANO_KEYS.findIndex(k=>k[1]===String(event.key||"").toUpperCase());
 }
 class VirtualPiano {
  constructor(){this.base=60;this.held=new Map();this.chord=new MidiChord();}
  layout(){return PIANO_KEYS.map((k,i)=>({offset:i,key:k[1],note:this.base+i,black:[1,3,6,8,10].includes(i%12)}));}
  press(id,offset){
   if(this.held.has(id)||!Number.isInteger(offset)||offset<0||offset>=PIANO_KEYS.length)return null;
   const note=this.base+offset,already=[...this.held.values()].includes(note);
   this.held.set(id,note);
   return already?null:this.chord.receive([0x90,note,100]);
  }
  release(id){
   const note=this.held.get(id);if(note===undefined)return;
   this.held.delete(id);if(![...this.held.values()].includes(note))this.chord.receive([0x80,note,0]);
  }
  clear(){this.held.clear();this.chord.clear();}
  octave(step){
   if(!Number.isInteger(step))return;
   this.base=Math.max(36,Math.min(72,this.base+12*step));this.clear();
  }
 }
 // A local, bounded metadata ledger. AudioBuffers and WAV byte arrays are
 // deliberately never retained here; the optional QA ring owns audio captures.
 const SCORE_SCHEMA="toast-score-v1";
 const SCORE_LIMITS=Object.freeze({events:4096,event_bytes:3*1024*1024,takes:256,renders:256});
 const scoreCopy=value=>JSON.parse(JSON.stringify(value));
 class ScoreLedger {
  constructor({id,clock=()=>({}),now=()=>new Date().toISOString(),limits=SCORE_LIMITS}={}){
   this.id=id||("score-"+Date.now()+"-"+Math.random().toString(36).slice(2,10));
   this.clock=clock;this.now=now;this.limits={...SCORE_LIMITS,...limits};
   this.started=now();this.sequence=0;this.eventBytes=0;this.events=[];this.takes=new Map();this.renders=new Map();
   this.dropped={events:0,takes:0,renders:0};this.last=new Map();
   this.event("session.started",{schema:SCORE_SCHEMA});
  }
  uid(key){return this.id+":"+key;}
  event(type,data={}){
   const seq=++this.sequence;
   if(this.events.length>=this.limits.events){this.dropped.events++;return seq;}
   const encoded=JSON.stringify({seq,type,time:this.now(),...this.clock(),data});
   // Use a conservative three bytes per UTF-16 code unit for the JSON budget.
   const cost=encoded.length*3;
   if(this.eventBytes+cost>this.limits.event_bytes){this.dropped.events++;return seq;}
   this.eventBytes+=cost;this.events.push(JSON.parse(encoded));return seq;
  }
  observe(key,type,data){
   const encoded=JSON.stringify(data);
   if(this.last.get(key)===encoded)return false;
   this.last.set(key,encoded);this.event(type,data);return true;
  }
  createTake(key,details){
   if(this.takes.has(key))throw Error("Take identity already exists: "+key);
   const uid=this.uid(key),seq=this.event("take.created",{uid,key,...details});
   if(this.takes.size>=this.limits.takes){this.dropped.takes++;return uid;}
   this.takes.set(key,scoreCopy({key,uid,created_seq:seq,active:true,revision:1,...details}));return uid;
  }
  reviseTake(key,change){
   const t=this.takes.get(key);if(!t)return;
   t.revision++;t.current={...(t.current||{}),...scoreCopy(change)};
   this.event("take.revised",{uid:t.uid,revision:t.revision,...change});
  }
  removeTake(key){
   const t=this.takes.get(key);if(t)t.active=false;
   this.last.delete("mix:"+key);
   this.event("take.removed",{uid:this.uid(key),key});
  }
  takeRef(key){return {uid:this.uid(key),revision:this.takes.get(key)?.revision??null};}
  beginRender(record){
   const {id}=record;
   this.event("render.requested",{id,mode:record.mode,profile:record.profile});
   if(this.renders.size>=this.limits.renders){this.dropped.renders++;return;}
   this.renders.set(id,scoreCopy(record));
  }
  dispatchRender(record){
   if(this.renders.has(record.id))this.renders.set(record.id,scoreCopy(record));
   this.event("render.dispatched",{id:record.id});
  }
  finishRender(record){
   if(this.renders.has(record.id))this.renders.set(record.id,scoreCopy(record));
   this.event("render."+record.status,{id:record.id,output_uid:record.output?.take_uid??null,input_sha256:record.input?.sha256??null,output_sha256:record.output?.sha256??null,error:record.error??null});
  }
  snapshot(state={}){
   return scoreCopy({schema:SCORE_SCHEMA,session_id:this.id,started_at:this.started,exported_at:this.now(),
    limits:this.limits,event_bytes_budget_used:this.eventBytes,complete:!Object.values(this.dropped).some(Boolean),dropped:this.dropped,
    observations:"Control events are observed on the browser main thread; capture and arrangement frames are scheduled/sample-based. Hashes identify bytes, not neural attention. No audio is embedded.",
    takes:[...this.takes.values()],renders:[...this.renders.values()],events:this.events,state});
  }
 }
 function scoreNotation(score){
  const d=score.state||{},takes=score.takes||[],renders=score.renders||[],byRender=new Map(renders.map(r=>[r.id,r]));
  const safe=value=>String(value??"").replace(/[\r\n\t\x00-\x1f]/g," ").trim();
  const db=value=>typeof value==="number"?value.toFixed(1)+" dBFS":"silent / unknown";
  const lines=["TOAST//SCORE · v1","TITLE    "+safe(d.title||"Untitled jam"),"SESSION  "+score.session_id,"CLOCK    "+(d.cycle_frames?d.cycle_frames+" frames / "+d.sample_rate+" Hz / "+(d.cycle_frames/d.sample_rate).toFixed(3)+" s":"not established"),""];
  for(const t of takes){
   lines.push(t.key+"  "+safe(t.kind).toUpperCase()+" / "+safe(t.name)+"  [r"+t.revision+(t.active?"":", removed")+"]");
   if(t.generation_id){
    const r=byRender.get(t.generation_id);
    if(r){
     const deps=(r.tracks||[]).filter(x=>x.weight>0).map(x=>x.id+(x.revision==null?"":"@r"+x.revision)+(x.rms_dbfs===null?" [silent]":""));
     lines.push("    LISTEN  "+(deps.join(" + ")||"(no audible input)"));
     lines.push("    RENDER  "+safe(r.profile)+" / "+safe(r.role)+" / "+safe(r.status));
     lines.push("    INPUT   "+db(r.input?.rms_dbfs)+" RMS · "+db(r.input?.peak_dbfs)+" peak");
     if(r.gain_staging){const g=r.gain_staging,gain=x=>x>0?(20*Math.log10(x)).toFixed(1)+" dB":"silent";
      lines.push("    GAIN    headroom "+(g.live_headroom_applied?gain(g.live_headroom_scale):"bypassed")+" / limiter "+gain(g.final_limiter_gain));}
     if(r.verification)lines.push("    RECEIPT input "+safe(r.verification.input)+" / output "+safe(r.verification.output));
     if(r.prompt)lines.push("    DIRECT  "+safe(r.prompt));
    }else lines.push("    RENDER  "+safe(t.generation_id)+" · metadata unavailable");
   }
   if(t.capture?.start_frame!=null){
    const c=t.capture,start=c.start_frame,end=start+c.frames;
    lines.push("    CAPTURE frame "+start+" / "+t.frames+" frames");
    if(c.recording_source==="mosaic-clean")lines.push("    SOURCE  MOSAIC dry microphone (trim / safety compression)");
    else{
    const changes=(score.events||[]).filter(e=>e.type==="voice.control"&&e.seq>(c.armed_seq||0)&&e.context_frame!==null&&e.context_frame<end);
    const initial=changes.filter(e=>e.context_frame<start).at(-1)?.data||c.initial_voice_at_arm;
    const targets=v=>v?.notes? v.notes.map(n=>pitchName(n)+(Math.floor(n/12)-1)).join(" ")+" ("+safe(v.register)+")":"unknown";
    lines.push("    TARGETS at start (control intent) "+targets(initial));
    for(const e of changes.filter(e=>e.context_frame>=start))lines.push("    CONTROL +"+((e.context_frame-start)/d.sample_rate).toFixed(3)+"s "+targets(e.data));
    }
   }
   if(t.mosaic){const fx=t.current?.mosaic_fx||{};lines.push("    MOSAIC  tile "+t.mosaic.slot+" · "+(t.mosaic.source==="dry"?"dry source":"printed voice instrument")+" · reverb "+(fx.reverb||0)+"% · chorus "+(fx.chorus||0)+"% · echo "+(fx.echo||0)+"%");}
   if(t.current?.transpose)lines.push("    PITCH   "+(t.current.transpose>0?"+":"")+t.current.transpose+" semitones");
  }
  for(const r of renders)if(r.status!=="complete")lines.push("RENDER "+r.id.slice(0,8)+" / "+safe(r.profile)+" / "+safe(r.status)+(r.error?" / "+safe(r.error):""));
  if(d.arrangement?.clips?.length){
   lines.push("","ARRANGEMENT");
   for(const c of d.arrangement.clips)lines.push("    "+c.track+" @ frame "+c.startFrame+" × "+c.repeats+" cycle"+(c.repeats===1?"":"s"));
  }
  if(d.composer_notes)lines.push("","COMPOSER NOTES (manual)","    "+safe(d.composer_notes));
  if(!takes.length)lines.push("No takes yet — start with your voice or import a phrase.");
  lines.push("","EVENTS    "+score.events.length,"RENDERS   "+renders.length);
  if(!score.complete)lines.push("WARNING   Metadata retention limit reached; this score is incomplete.");
  return lines.join("\n");
 }
 const api={ScoreLedger,scoreNotation,SCORE_SCHEMA,SCORE_LIMITS,VirtualPiano,pianoKeyIndex,MidiChord,declickChannels,cycleFadeFrames,cycleEdge,MIX_CEILING,limitMix,ARR_MAX_SECONDS,ARR_MAX_CLIPS,arrangementLimit,validateArrangement,renderArrangement,arrangementManifest,pitchName,transposedChords,pitchShiftChannels,reverbImpulse,reverbGains,sumChannels,BANKS,CHORD_KEYS,CHORD_ROWS,nextBoundary,countInPlan,phaseOffset,fadeEdges,gainFromDb,rmsDb,chordKeyIndex};
 if(typeof module==="object"&&module.exports)module.exports=api;else root.ToastLooper=api;
})(typeof globalThis!=="undefined"?globalThis:this);
