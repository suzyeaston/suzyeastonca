/* Local MOSAIC performance deck. Video is intentionally silent: TOAST's
 * processed voice/AI mix is the sole soundtrack. No uploads or model calls. */
(function(root,factory){
 if(typeof module==="object"&&module.exports)module.exports=factory();
 else root.ToastMosaic=factory();
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const BUDGET=96*1024*1024, FPS=12, FORMAT={landscape:[960,540],portrait:[540,960],square:[720,720]};
 const ART={"harbour-gif":"/toaster/mosaic-art/harbour.gif","gastown-gif":"/toaster/mosaic-art/gastown.gif"};
 // Decode the actual shared GIFs against the audio clock, not CSS wall time.
 // Canvas drawImage on an animated <img> is not a reliable way to export moving GIF frames.
 class ArtLoop{
  constructor(frames){this.frames=frames;this.duration=frames.reduce((n,f)=>n+f.seconds,0);}
  at(time){let t=phase(time,this.duration);for(const f of this.frames){if(t<f.seconds)return f.image;t-=f.seconds;}return this.frames.at(-1).image;}
  close(){for(const f of this.frames)f.image.close();}
  static async load(url){
   if(typeof ImageDecoder!=="function")throw Error("Animated GIF decoding needs current Chrome.");
   const response=await fetch(url);if(!response.ok)throw Error("Local artwork not found.");
   const decoder=new ImageDecoder({data:await response.arrayBuffer(),type:"image/gif",preferAnimation:true}),frames=[];
   let bytes=0;
   try{await decoder.tracks.ready;await decoder.completed;const count=decoder.tracks.selectedTrack?.frameCount;
    if(!Number.isInteger(count)||count<1||count>64)throw Error("Unsupported artwork frame count.");
    for(let i=0;i<count;i++){
     const {image}=await decoder.decode({frameIndex:i});bytes+=image.displayWidth*image.displayHeight*4;
     if(bytes>16*1024*1024){image.close();throw Error("Artwork exceeds decode budget.");}
     frames.push({image,seconds:Math.max(.02,(image.duration||100000)/1000000)});
    }
    return new ArtLoop(frames);
   }catch(e){for(const f of frames)f.image.close();throw e;}finally{decoder.close();}
  }
 }
 function firstFreeSlot(clips,slots){const used=new Set(clips.map(c=>c.slot));for(let i=1;i<=slots;i++)if(!used.has(i))return i;return slots+1;}
 const TONES={neutral:[20,0,0],warm:[85,2,-2],air:[100,-1,3],radio:[250,-5,-9]};
 function tone(name){return TONES[name]||TONES.neutral;}
 function layout(count,width,height){
  if(!Number.isInteger(count)||count<1)return [];
  const cols=Math.min(count,Math.ceil(Math.sqrt(count*width/height))),rows=Math.ceil(count/cols);
  const cellW=width/cols,cellH=height/rows,gap=Math.min(12,cellW*.07,cellH*.07);
  return Array.from({length:count},(_,i)=>{
   const row=Math.floor(i/cols),n=Math.min(cols,count-row*cols),col=i%cols;
   return {x:(width-n*cellW)/2+col*cellW+gap,y:row*cellH+gap,w:cellW-gap*2,h:cellH-gap*2};
  });
 }
 // Square slots stay in place when hidden/removed; stage UI and movie share these boxes.
 function stageLayout(count,w,h){
  if(!Number.isInteger(count)||count<1)return [];
  const mx=w*.08,my=h*.08,aw=w-2*mx,ah=h-2*my;
  let cols=Math.min(2,count),size=0;
  const measure=c=>Math.min(aw/c,ah/Math.ceil(count/c))*.88;
  if(count<=4)size=measure(cols);
  else for(let c=1;c<=count;c++){const candidate=measure(c);if(candidate>size){cols=c;size=candidate;}}
  const rows=Math.ceil(count/cols),cw=aw/cols,ch=ah/rows;
  return Array.from({length:count},(_,i)=>{
   const row=Math.floor(i/cols),n=Math.min(cols,count-row*cols),col=i%cols;
   return {x:(w-n*cw)/2+col*cw+(cw-size)/2,y:my+row*ch+(ch-size)/2,w:size,h:size};
  });
 }
 function phase(seconds,span){return span>0&&Number.isFinite(span)?((seconds%span)+span)%span:0;}
 function fits(used,bytes){return Number.isFinite(bytes)&&bytes>0&&used+bytes<=BUDGET;}
 function videoType(){
  if(typeof MediaRecorder!=="function"||typeof MediaRecorder.isTypeSupported!=="function")return null;
  return ["video/mp4;codecs=avc1.42001f,mp4a.40.2","video/mp4","video/webm;codecs=vp8,opus","video/webm"].find(t=>MediaRecorder.isTypeSupported(t))||null;
 }
 function keyGreen(data){for(let i=0;i<data.length;i+=4){const r=data[i],g=data[i+1],b=data[i+2],dominance=g-Math.max(r,b);if(g>65&&dominance>25)data[i+3]=Math.round(255*(1-Math.min(1,(dominance-25)/45)));}return data;}
 // Small, deterministic loop-length stereo processor. Circular reads and
 // a warm-up pass let delays/reverb cross the loop boundary. No live second bus.
 function voiceAmounts(settings={}){
  const level=(key,max)=>Math.max(0,Math.min(max,Number(settings[key])||0));
  return {reverb:level("reverb",70),chorus:level("chorus",70),echo:level("echo",40)};
 }
 function voiceEffects(input,rate,settings={}){
  if(!(input instanceof Float32Array)||!input.length||!Number.isFinite(rate)||rate<8000||rate>96000||input.length>rate*10.01)throw Error("Invalid MOSAIC voice buffer.");
  const fx=voiceAmounts(settings),n=input.length;
  if(!fx.reverb&&!fx.chorus&&!fx.echo)return [input.slice()];
  const wrap=i=>((i%n)+n)%n,read=(a,at)=>{const i=Math.floor(at),f=at-i;return a[wrap(i)]*(1-f)+a[wrap(i+1)]*f;};
  const renderRoom=(signal,side)=>{
   const wet=new Float32Array(n);
   // Four damped feedback delays, then two short diffusion stages.
   for(const ms of [29.7,37.1,41.1,43.7]){
    const len=Math.max(1,Math.round(rate*(ms+side*1.37)/1000)),ring=new Float32Array(len),feedback=Math.pow(.001,len/(rate*1.35));
    let pos=0,damp=0;
    for(let i=0;i<2*n;i++){
     const y=ring[pos];damp=.72*y+.28*damp;ring[pos]=signal[i%n]+feedback*damp;pos=(pos+1)%len;
     if(i>=n)wet[i-n]+=y*.25;
    }
   }
   for(const ms of [5.1,1.7]){
    const len=Math.max(1,Math.round(rate*(ms+side*.37)/1000)),ring=new Float32Array(len),diffused=new Float32Array(n);let pos=0;
    for(let i=0;i<2*n;i++){const x=wet[i%n],y=ring[pos]-.5*x;ring[pos]=x+.5*y;pos=(pos+1)%len;if(i>=n)diffused[i-n]=y;}
    wet.set(diffused);
   }
   return wet;
  };
  const amount=fx.chorus/100,echo=fx.echo/100,room=fx.reverb/100,turns=Math.max(1,Math.round(n/rate*.42)),out=[];
  for(let side=0;side<2;side++){
   const base=new Float32Array(n),delay=Math.round(rate*.115);
   for(let i=0;i<n;i++){
    const x=input[i];let y=x;
    if(amount){const phi=2*Math.PI*turns*i/n+side*Math.PI*.73;
     const a=read(input,i-rate*(.018+.005*Math.sin(phi))),b=read(input,i-rate*(.026+.004*Math.sin(phi+2.1)));
     y=x*(1-.35*amount)+(a+b)*.5*amount;
    }
    base[i]=y;
   }
   const wet=room?renderRoom(base,side):null,channel=new Float32Array(n);
   for(let i=0;i<n;i++)channel[i]=base[i]*(1-.25*room)+(wet?wet[i]*room*.75:0)+(echo?base[wrap(i-delay-side*Math.round(rate*.013))]*echo:0);
   out.push(channel);
  }
  // Keep a hot input/effect sum from clipping. The shared mix also retains
  // its normal headroom and output protection.
  let peak=0;for(const a of out)for(let i=0;i<n;i++)peak=Math.max(peak,Math.abs(a[i]));
  if(peak>.98)for(const a of out)for(let i=0;i<n;i++)a[i]*=.98/peak;
  return out;
 }
 function stopTracks(stream){for(const track of stream?.getTracks()||[])track.stop();}
 function cover(ctx,video,r){
  const ratio=Math.max(r.w/video.videoWidth,r.h/video.videoHeight),w=r.w/ratio,h=r.h/ratio;
  ctx.drawImage(video,(video.videoWidth-w)/2,(video.videoHeight-h)/2,w,h,r.x,r.y,r.w,r.h);
 }
 class Deck{
  constructor(o){
   this.o=o;this.clips=[];this.bytes=0;this.next=1;this.camera=null;this.cameraRequest=0;this.capture=null;this.job=null;this.timer=null;this.importing=false;this.active=false;this.slots=4;this.pendingSlot=null;this.tileRequest=0;this.tileControls=new Map();this.art=null;this.artKey=null;this.artRequest=0;this.artLoading=false;
  }
  el(id){return document.getElementById(id);}
  status(s){this.el("mosaicStatus").textContent=s;}
  reserve(slot){
   if(!this.active||!Number.isInteger(slot)||slot<1||slot>this.slots||this.pendingSlot!==null||this.capture||this.job||this.importing||this.clips.some(c=>c.slot===slot))return null;
   this.pendingSlot=slot;const token=++this.tileRequest;this.refresh();return token;
  }
  validTile(slot,token){return this.active&&this.pendingSlot===slot&&this.tileRequest===token;}
  releaseSlot(slot=this.pendingSlot){if(slot!==null&&this.pendingSlot===slot){this.pendingSlot=null;++this.tileRequest;this.refresh();}}
  addSlot(){if(this.pendingSlot!==null||this.job||this.importing)return;this.slots++;this.renderList();this.refresh();}
  async chooseArt(){
   const key=this.settings().scene,request=++this.artRequest;this.art?.close();this.art=null;this.artKey=null;this.artLoading=Object.hasOwn(ART,key);this.refresh();
   if(!this.artLoading)return;
   this.status("Loading animated artwork…");
   try{const art=await ArtLoop.load(ART[key]);if(request!==this.artRequest){art.close();return;}this.art=art;this.artKey=key;this.status("Animated artwork ready.");}
   catch(e){if(request===this.artRequest)this.status(e.message+" Choose another backdrop.");}
   finally{if(request===this.artRequest){this.artLoading=false;this.refresh();}}
  }
  async toggleCamera(){
   if(this.camera||this.opening){this.closeCamera();return;}
   const request=++this.cameraRequest;this.opening=true;this.refresh();
   try{
    const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:360},frameRate:{ideal:24,max:30}},audio:false});
    if(request!==this.cameraRequest||!this.active){stopTracks(stream);return;}
    this.camera=stream;const v=this.el("mosaicCamera");v.srcObject=stream;v.hidden=false;await v.play();
    for(const t of stream.getTracks())t.addEventListener("ended",()=>{if(this.camera===stream){this.closeCamera();this.status("Camera disconnected.");}},{once:true});
    this.status("Camera ready · tap a square on the artwork.");
   }catch(e){if(request===this.cameraRequest){this.closeCamera();this.status(e.message||"Camera unavailable.");}}
   finally{if(request===this.cameraRequest){this.opening=false;this.refresh();}}
  }
  closeCamera(){
   ++this.cameraRequest;this.opening=false;if(!this.capture?.committing)this.cancelCapture();stopTracks(this.camera);this.camera=null;
   const v=this.el("mosaicCamera");v.pause();v.srcObject=null;v.hidden=true;this.refresh();
  }
  // Pair a silent video recorder with the existing render-thread vocal take.
  // Clock alignment is best-effort for camera encoding; PCM remains sample-timed.
  arm(start,seconds,paired,slot=this.pendingSlot){
   if(!this.camera||this.capture||this.job)throw Error("Enable the camera and finish the current clip first.");
   if(!fits(this.bytes,1))throw Error("Video memory budget full. Download/remove clips first.");
   const c=this.o.context(),cap={paired,seconds,start,slot,parts:[],bytes:0,cancelled:false,rec:null,begin:null,end:null};
   this.capture=cap;
   const finish=()=>{if(this.capture!==cap)return;this.capture=null;clearTimeout(cap.begin);clearTimeout(cap.end);this.refresh();};
   cap.commit=async (link,linkUid=null)=>{
    if(cap.cancelled||this.capture!==cap)return;
    clearTimeout(cap.begin);clearTimeout(cap.end);cap.link=link;cap.linkUid=linkUid;cap.committing=true;
    if(!cap.rec||cap.rec.state==="inactive"){finish();this.releaseSlot(slot);this.status("Camera missed the take; vocal audio is preserved.");return;}
    try{cap.rec.stop();}catch(e){this.cancelCapture();this.status(e.message);}
   };
   const begin=()=>{
    if(this.capture!==cap||cap.cancelled)return;
    try{
     // Do not record mic audio, even if another device is already enabled.
     const rec=new MediaRecorder(this.camera,{videoBitsPerSecond:1000000});cap.rec=rec;
     rec.ondataavailable=e=>{if(this.capture!==cap||cap.cancelled||!e.data.size)return;cap.bytes+=e.data.size;
      if(!fits(this.bytes,cap.bytes)){this.cancelCapture();this.status("Video memory budget reached; prior takes preserved.");return;}cap.parts.push(e.data);};
     rec.onerror=()=>{this.cancelCapture();this.status("Camera encoding failed; audio takes are independent.");};
     rec.onstop=async()=>{
      if(this.capture!==cap||cap.cancelled)return;
      if(!cap.committing){finish();this.releaseSlot(slot);this.status("Video ended early; previous clips preserved.");return;}
      const blob=new Blob(cap.parts,{type:rec.mimeType||"video/webm"});finish();
      try{await this.add(blob,"Camera "+this.next,seconds,cap.link,slot,cap.linkUid);this.status("Take saved · ready for the next tile.");}
      catch(e){this.status(e.message);}finally{this.releaseSlot(slot);}
     };
     rec.start(250);this.status("● VIDEO RECORDING");
     // Paired voice completion invokes commit, but stop runaway encoders.
     cap.end=setTimeout(()=>{if(paired){this.cancelCapture();this.status("Video capture timed out; audio remains independent.");}else cap.commit(null);},Math.max(0,(start+seconds-c.currentTime)*1000)+(paired?3000:0));
    }catch(e){this.cancelCapture();this.status(e.message);}
   };
   cap.begin=setTimeout(begin,Math.max(0,(start-c.currentTime)*1000));
   this.status("Camera armed · next loop boundary");this.refresh();
   return {finish:(link,uid)=>cap.commit(link,uid),cancel:()=>{if(this.capture===cap)this.cancelCapture();}};
  }
  cancelCapture(){
   const cap=this.capture;if(!cap){this.releaseSlot();return;}this.capture=null;cap.cancelled=true;clearTimeout(cap.begin);clearTimeout(cap.end);
   if(cap.rec&&cap.rec.state!=="inactive")try{cap.rec.stop();}catch(e){}
   this.releaseSlot(cap.slot);this.refresh();
  }
  async add(blob,name,seconds=null,link=null,slot=null,linkUid=null){
   if(!fits(this.bytes,blob.size))throw Error("Video memory budget: download/remove existing clips first.");
   const url=URL.createObjectURL(blob),video=document.createElement("video");
   video.muted=true;video.playsInline=true;video.loop=true;video.preload="auto";
   try{
    await new Promise((resolve,reject)=>{
     const done=err=>{clearTimeout(timer);video.onloadeddata=video.onerror=null;err?reject(err):resolve();};
     const timer=setTimeout(()=>done(Error("Video could not be decoded.")),12000);
     video.onloadeddata=()=>done();video.onerror=()=>done(Error("Unsupported or damaged video."));video.src=url;
    });
    const span=seconds||video.duration;
    if(!Number.isFinite(span)||span<=0||span>120)throw Error("Choose a video up to 120 seconds.");
    if(!fits(this.bytes,blob.size))throw Error("Video memory budget reached.");
    const target=slot??firstFreeSlot(this.clips,this.slots);if(this.clips.some(c=>c.slot===target))throw Error("Tile already occupied.");this.slots=Math.max(this.slots,target);
    const clip={id:this.next++,slot:target,name,blob,url,video,span,link,linkUid,visible:true};this.clips.push(clip);this.clips.sort((a,b)=>a.slot-b.slot);this.bytes+=blob.size;this.renderList();this.refresh();return clip;
   }catch(e){video.removeAttribute("src");video.load();URL.revokeObjectURL(url);throw e;}
  }
  remove(id){
   if(this.job)return;
   const i=this.clips.findIndex(c=>c.id===id);if(i<0)return;const [clip]=this.clips.splice(i,1);
   clip.video.pause();clip.video.removeAttribute("src");clip.video.load();URL.revokeObjectURL(clip.url);this.bytes-=clip.blob.size;this.renderList();this.refresh();
  }
  renderList(){
   const host=this.el("mosaicClips"),dock=this.el("mosaicCameraDock"),camera=this.el("mosaicCamera");
   const sources=new Set([camera,...this.clips.map(c=>c.video)]);
   for(const node of [...dock.children])if(!sources.has(node))node.remove();
   for(const node of sources)if(node.parentNode!==dock)dock.append(node);
   host.replaceChildren();this.tileControls.clear();
   for(let slot=1;slot<=this.slots;slot++){
    const clip=this.clips.find(c=>c.slot===slot),tile=document.createElement("div");tile.className="mosaic-tile";
    const screen=document.createElement("div");screen.className="mosaic-tile-screen";tile.append(screen);
    const badge=document.createElement("span");badge.className="mosaic-tile-label";badge.textContent="TAKE "+String(slot).padStart(2,"0");screen.append(badge);
    const button=(parent,text,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=text;b.onclick=fn;parent.append(b);return b;};
    if(clip){
     tile.classList.toggle("has-picture",clip.visible);
     const info=document.createElement("span");info.className="mosaic-tile-note";info.textContent=clip.visible?clip.span.toFixed(1)+"s · "+(clip.link||"Picture only"):"Picture hidden";screen.append(info);
     const actions=document.createElement("div");actions.className="mosaic-tile-actions";tile.append(actions);
     const toggle=button(actions,clip.visible?"Hide":"Show",()=>{if(this.job||this.pendingSlot!==null)return;clip.visible=!clip.visible;if(!clip.visible)clip.video.pause();this.renderList();this.refresh();});
     button(actions,"Save",()=>this.o.download(clip.blob,clip.blob.name||("TOAST-camera-"+clip.id+"."+(clip.blob.type.includes("mp4")?"mp4":clip.blob.type.includes("quicktime")?"mov":"webm")),clip.blob.type));
     const remove=button(actions,"×",()=>{if(this.pendingSlot!==null)return;if(confirm("Remove this picture? Its voice remains in the mixer."))this.remove(clip.id);});
     toggle.setAttribute("aria-label",(clip.visible?"Hide":"Show")+" picture "+slot);remove.setAttribute("aria-label","Remove picture "+slot);
     this.tileControls.set(slot,{tile,screen,toggle,remove,info,clip});
    }else{
     const record=button(screen,"+ Record",()=>this.o.recordTile?.(slot));record.className="mosaic-tile-record";record.setAttribute("aria-label","Record take "+slot);
     const overlay=document.createElement("span");overlay.className="mosaic-tile-note";screen.append(overlay);this.tileControls.set(slot,{tile,screen,record,overlay});
    }host.append(tile);
   }
  }
  previewSlot(){
   if(!this.camera)return null;
   const slot=this.pendingSlot??firstFreeSlot(this.clips,this.slots);
   return slot<=this.slots&&!this.clips.some(c=>c.slot===slot)?slot:null;
  }
  refreshTiles(){
   const state=this.o.state(),busy=!!this.job||!!this.capture||this.pendingSlot!==null||this.importing,mode=this.el("mosaicMode").value;
   const [w,h]=FORMAT[this.settings().format]||FORMAT.landscape,stage=this.el("mosaicStage"),boxes=stageLayout(this.slots,w,h);
   stage.style.aspectRatio=w+" / "+h;stage.style.maxWidth=w+"px";
   const preview=this.job?null:this.previewSlot();
   for(const [slot,ctl] of this.tileControls){
    const box=boxes[slot-1];Object.assign(ctl.tile.style,{left:100*box.x/w+"%",top:100*box.y/h+"%",width:100*box.w/w+"%",height:100*box.h/h+"%"});
    if(ctl.record){
     const selected=this.pendingSlot===slot,cap=selected?this.capture:null;
     ctl.tile.classList.toggle("is-recording",selected);ctl.tile.classList.toggle("has-preview",preview===slot);
     ctl.record.disabled=busy||!(mode==="voice"?state.canStartVoice:state.canVideo);
     ctl.record.hidden=selected;
     let message="+ Record "+(state.span||4)+"s";
     if(selected){const now=cap?this.o.context().currentTime:0;message=cap?(cap.committing?"Saving…":now<cap.start?"Count in · "+Math.ceil(cap.start-now)+"s":"● REC · "+Math.max(0,cap.start+cap.seconds-now).toFixed(1)+"s"):"Preparing…";}
     ctl.record.textContent=message;ctl.overlay.textContent=selected?message:"";
    }else{ctl.toggle.disabled=busy;ctl.remove.disabled=busy;
     const clip=ctl.clip,link=clip.linkUid&&this.o.hasAudioLink&&!this.o.hasAudioLink(clip.linkUid)?"Audio removed":clip.link||"Picture only";
     ctl.info.textContent=clip.visible?clip.span.toFixed(1)+"s · "+link:"Picture hidden";
    }
   }
  }
  async import(files){
   if(this.importing||this.job)return;
   this.importing=true;this.refresh();
   let added=0,errors=[];
   try{for(const file of files){try{await this.add(file,file.name,null,null);added++;}catch(e){errors.push(file.name+": "+e.message);}}}
   finally{this.importing=false;this.refresh();this.status(added+" video(s) added as picture only."+(errors.length?" "+errors.join("; "):""));}
  }
  settings(){
   return {scene:this.el("mosaicBackground").value,style:this.el("mosaicStyle").value,format:this.el("mosaicFormat").value};
  }
  paint(canvas,time,playing,settings=this.settings(),clips=this.clips.filter(c=>c.visible),background=this.o.background,live=false){
   const [w,h]=FORMAT[settings.format]||FORMAT.landscape;if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
   const ctx=canvas.getContext("2d");ctx.globalAlpha=1;ctx.fillStyle="#10101b";ctx.fillRect(0,0,w,h);
   if(Object.hasOwn(ART,settings.scene)){
    if(this.art&&this.artKey===settings.scene){const frame=this.art.at(time),scale=Math.max(w/frame.displayWidth,h/frame.displayHeight),dw=frame.displayWidth*scale,dh=frame.displayHeight*scale;ctx.imageSmoothingEnabled=false;ctx.drawImage(frame,(w-dw)/2,(h-dh)/2,dw,dh);}
   }else if(settings.scene!=="none")background(ctx,w,h,time,settings);
   const boxes=stageLayout(this.slots,w,h),layers=clips.map(clip=>({clip,v:clip.video,rect:boxes[clip.slot-1]}));
   const liveSlot=live?this.previewSlot():null;
   if(liveSlot)layers.push({clip:null,v:this.el("mosaicCamera"),rect:boxes[liveSlot-1]});
   for(const {clip,v,rect} of layers){
    if(!rect||v.readyState<2||!v.videoWidth||!v.videoHeight)continue;
    if(clip){
     const at=playing?phase(time,Math.min(clip.span,Number.isFinite(v.duration)?v.duration:clip.span)):0;
     if(playing){if(v.paused)v.play().catch(()=>{});if(!v.seeking&&Math.abs(v.currentTime-at)>.22)try{v.currentTime=at;}catch(e){}}
     else{v.pause();if(!v.seeking&&Math.abs(v.currentTime-at)>.12)try{v.currentTime=at;}catch(e){}}
    }
    if(settings.style==="ghost")ctx.globalAlpha=.65;else ctx.globalAlpha=1;
    ctx.imageSmoothingEnabled=settings.style!=="pixel";if(settings.style==="pixel"){ctx.filter="contrast(1.25) saturate(1.35)";}
    if(settings.style==="green"){
     const raw=this.keyCanvas||(this.keyCanvas=document.createElement("canvas"));raw.width=Math.max(1,Math.min(320,Math.ceil(rect.w)));raw.height=Math.max(1,Math.min(320,Math.ceil(rect.h)));
     const k=raw.getContext("2d",{willReadFrequently:true});cover(k,v,{x:0,y:0,w:raw.width,h:raw.height});
     const image=k.getImageData(0,0,raw.width,raw.height);keyGreen(image.data);k.putImageData(image,0,0);ctx.drawImage(raw,rect.x,rect.y,rect.w,rect.h);
    }else{if(settings.style!=="ghost"){ctx.fillStyle="#151425";ctx.fillRect(rect.x-2,rect.y-2,rect.w+4,rect.h+4);}cover(ctx,v,rect);}
    ctx.filter="none";ctx.globalAlpha=1;
   }
  }
  setActive(active){
   if(active===this.active)return;this.active=active;
   if(!active){this.closeCamera();this.cancelExport();clearInterval(this.timer);this.timer=null;this.clips.forEach(c=>c.video.pause());return;}
   this.renderList();
   const tick=()=>{if(this.job)return;try{const clock=this.o.clock();this.paint(this.el("mosaicCanvas"),clock.time,clock.playing,this.settings(),this.clips.filter(c=>c.visible),this.o.background,true);this.refreshTiles();}catch(e){this.status(e.message);}};
   tick();this.timer=setInterval(tick,1000/FPS);this.refresh();
  }
  refresh(){
   const locked=!!this.job||!!this.capture||this.pendingSlot!==null||this.importing, state=this.o.state();
   this.el("mosaicCameraToggle").textContent=this.camera||this.opening?"CAMERA OFF":"CAMERA PREVIEW";
   this.el("mosaicCameraToggle").disabled=!!this.job;
   this.el("mosaicCancel").disabled=this.pendingSlot===null&&!this.capture;
   this.el("mosaicAddTile").disabled=locked;this.el("mosaicMode").disabled=locked;this.el("mosaicVoiceSource").disabled=locked||this.el("mosaicMode").value!=="voice";
   this.el("mosaicLength").disabled=locked||state.lengthLocked;
   const length=this.el("mosaicLength");const val=String(state.span||4);if(![...length.options].some(o=>o.value===val))length.add(new Option(val+" sec (shared)",val));length.value=val;
   this.el("mosaicClock").textContent=state.lengthLocked?"Shared clock · "+state.span+"s":"First take sets the shared clock";
   this.el("mosaicPlay").textContent=state.playing?"■ STOP MIX":"▶ PLAY MIX";this.el("mosaicPlay").disabled=!!this.job||!state.lengthLocked;
   this.refreshTiles();
   this.el("mosaicImport").disabled=locked;
   this.el("mosaicExport").disabled=locked||!state.canExport||!videoType()||!this.clips.some(c=>c.visible)||(Object.hasOwn(ART,this.settings().scene)&&this.artKey!==this.settings().scene);
   this.el("mosaicCancelExport").disabled=!this.job;
   for(const id of ["mosaicBackground","mosaicStyle","mosaicFormat","mosaicExportMode"])this.el(id).disabled=!!this.job;
   this.el("mosaicCount").textContent=this.clips.length+" clips · "+(this.bytes/1048576).toFixed(1)+" / 96 MiB in memory";
   this.o.onAudioControls?.();
  }
  async export(){
   if(this.job||this.capture||this.pendingSlot!==null||this.importing)return;
   const settings=this.settings(),mode=this.el("mosaicExportMode").value,mime=videoType(), clips=this.clips.filter(c=>c.visible);
   if(!mime||!clips.length||!this.o.state().canExport||(Object.hasOwn(ART,settings.scene)&&this.artKey!==settings.scene))return;
   const job={chunks:[],bytes:0,cancelled:false,done:false};this.job=job;this.refresh();
   try{
    const c=this.o.context();await c.resume();if(this.job!==job||job.cancelled)return;
    // Audio is the existing mix/arrangement snapshot; never add camera sound.
    const buffer=this.o.audio(mode),background=this.o.backgroundSnapshot?.(mode,settings)||this.o.background;if(!(buffer.duration>0&&buffer.duration<=120))throw Error("Movie must be 120 seconds or shorter.");
    const canvas=this.el("mosaicCanvas");for(const clip of clips){clip.video.pause();try{clip.video.currentTime=0;}catch(e){}}
    this.paint(canvas,0,false,settings,clips,background);
    job.picture=canvas.captureStream(FPS);job.audio=c.createMediaStreamDestination();job.stream=new MediaStream([...job.picture.getVideoTracks(),...job.audio.stream.getAudioTracks()]);
    job.node=c.createBufferSource();job.node.buffer=buffer;job.node.connect(job.audio);
    const rec=new MediaRecorder(job.stream,{mimeType:mime,videoBitsPerSecond:1800000,audioBitsPerSecond:128000});job.rec=rec;
    rec.ondataavailable=e=>{if(job.cancelled||!e.data.size)return;job.bytes+=e.data.size;if(job.bytes>64*1024*1024){this.cancelExport("Movie exceeded 64 MiB.");return;}job.chunks.push(e.data);};
    rec.onerror=()=>this.cancelExport("Movie encoder failed.");
    rec.onstop=()=>{if(job.done)return;const success=!job.cancelled&&job.finished&&job.chunks.length;const type=rec.mimeType||mime;
     this.cleanJob(job);if(success){const blob=new Blob(job.chunks,{type});this.o.download(blob,"TOAST-mosaic-"+mode+"."+(type.includes("mp4")?"mp4":"webm"),type);this.status("Movie exported with TOAST soundtrack.");}else this.status(job.error||"Movie cancelled.");};
    rec.start(1000);const start=c.currentTime+.12;
    job.node.onended=()=>{if(!job.cancelled){job.finished=true;clearInterval(job.timer);clips.forEach(cl=>cl.video.pause());if(rec.state!=="inactive")rec.stop();}};
    job.node.start(start);
    job.timer=setInterval(()=>{if(document.hidden){this.cancelExport("Keep this browser tab visible during export.");return;}try{const time=Math.min(buffer.duration,Math.max(0,c.currentTime-start));this.paint(canvas,time,c.currentTime>=start,settings,clips,background);this.status("EXPORTING · "+time.toFixed(1)+" / "+buffer.duration.toFixed(1)+"s");}catch(e){this.cancelExport(e.message);}},1000/FPS);
   }catch(e){this.cancelExport(e.message);}
  }
  cleanJob(job){
   if(job.done)return;job.done=true;clearInterval(job.timer);if(job.node){job.node.onended=null;try{job.node.stop();}catch(e){}try{job.node.disconnect();}catch(e){}}
   stopTracks(job.picture);stopTracks(job.audio?.stream);for(const c of this.clips)c.video.pause();if(this.job===job)this.job=null;this.refresh();this.o.onJobEnd?.();
  }
  cancelExport(msg="Movie cancelled."){
   const job=this.job;if(!job)return;job.cancelled=true;job.error=msg;clearInterval(job.timer);
   if(job.rec&&job.rec.state!=="inactive"){try{job.rec.stop();}catch(e){}}
   this.cleanJob(job);this.status(msg);
  }
 }
 return {Deck,ArtLoop,ART,firstFreeSlot,keyGreen,layout,stageLayout,phase,fits,tone,voiceAmounts,voiceEffects,BUDGET};
});
