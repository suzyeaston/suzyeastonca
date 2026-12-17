/* Local MOSAIC performance deck. Video is intentionally silent: TOAST's
 * processed voice/AI mix is the sole soundtrack. No uploads or model calls. */
(function(root,factory){
 if(typeof module==="object"&&module.exports)module.exports=factory();
 else root.ToastMosaic=factory();
})(typeof globalThis!=="undefined"?globalThis:this,function(){
 "use strict";
 const BUDGET=96*1024*1024, FPS=12, FORMAT={landscape:[960,540],portrait:[540,960],square:[720,720]};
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
 function phase(seconds,span){return span>0&&Number.isFinite(span)?((seconds%span)+span)%span:0;}
 function fits(used,bytes){return Number.isFinite(bytes)&&bytes>0&&used+bytes<=BUDGET;}
 function videoType(){
  if(typeof MediaRecorder!=="function"||typeof MediaRecorder.isTypeSupported!=="function")return null;
  return ["video/mp4;codecs=avc1.42001f,mp4a.40.2","video/mp4","video/webm;codecs=vp8,opus","video/webm"].find(t=>MediaRecorder.isTypeSupported(t))||null;
 }
 function stopTracks(stream){for(const track of stream?.getTracks()||[])track.stop();}
 function cover(ctx,video,r){
  const ratio=Math.max(r.w/video.videoWidth,r.h/video.videoHeight),w=r.w/ratio,h=r.h/ratio;
  ctx.drawImage(video,(video.videoWidth-w)/2,(video.videoHeight-h)/2,w,h,r.x,r.y,r.w,r.h);
 }
 class Deck{
  constructor(o){
   this.o=o;this.clips=[];this.bytes=0;this.next=1;this.camera=null;this.cameraRequest=0;this.capture=null;this.job=null;this.timer=null;this.importing=false;this.active=false;
  }
  el(id){return document.getElementById(id);}
  status(s){this.el("mosaicStatus").textContent=s;}
  async toggleCamera(){
   if(this.camera||this.opening){this.closeCamera();return;}
   const request=++this.cameraRequest;this.opening=true;this.refresh();
   try{
    const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:360},frameRate:{ideal:24,max:30}},audio:false});
    if(request!==this.cameraRequest||!this.active){stopTracks(stream);return;}
    this.camera=stream;const v=this.el("mosaicCamera");v.srcObject=stream;v.hidden=false;await v.play();
    for(const t of stream.getTracks())t.addEventListener("ended",()=>{if(this.camera===stream){this.closeCamera();this.status("Camera disconnected.");}},{once:true});
    this.status("Camera ready · voice audio uses the existing effects rack.");
   }catch(e){if(request===this.cameraRequest){this.closeCamera();this.status(e.message||"Camera unavailable.");}}
   finally{if(request===this.cameraRequest){this.opening=false;this.refresh();}}
  }
  closeCamera(){
   ++this.cameraRequest;this.opening=false;if(!this.capture?.committing)this.cancelCapture();stopTracks(this.camera);this.camera=null;
   const v=this.el("mosaicCamera");v.pause();v.srcObject=null;v.hidden=true;this.refresh();
  }
  // Pair a silent video recorder with the existing render-thread vocal take.
  // Clock alignment is best-effort for camera encoding; PCM remains sample-timed.
  arm(start,seconds,paired){
   if(!this.camera||this.capture||this.job)throw Error("Enable the camera and finish the current clip first.");
   if(!fits(this.bytes,1))throw Error("Video memory budget full. Download/remove clips first.");
   const c=this.o.context(),cap={paired,seconds,start,parts:[],bytes:0,cancelled:false,rec:null,begin:null,end:null};
   this.capture=cap;
   const finish=()=>{if(this.capture!==cap)return;this.capture=null;clearTimeout(cap.begin);clearTimeout(cap.end);this.refresh();};
   cap.commit=async link=>{
    if(cap.cancelled||this.capture!==cap)return;
    clearTimeout(cap.begin);clearTimeout(cap.end);cap.link=link;cap.committing=true;
    if(!cap.rec||cap.rec.state==="inactive"){finish();this.status("Camera missed the take; vocal audio is preserved.");return;}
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
      if(!cap.committing){finish();this.status("Video ended early; previous clips preserved.");return;}
      const blob=new Blob(cap.parts,{type:rec.mimeType||"video/webm"});finish();
      try{await this.add(blob,"Camera "+this.next,seconds,cap.link);this.status("Video take added · camera audio is not duplicated.");}
      catch(e){this.status(e.message);}
     };
     rec.start(250);this.status("● VIDEO RECORDING");
     // Paired voice completion invokes commit, but stop runaway encoders.
     cap.end=setTimeout(()=>{if(paired){this.cancelCapture();this.status("Video capture timed out; audio remains independent.");}else cap.commit(null);},Math.max(0,(start+seconds-c.currentTime)*1000)+(paired?3000:0));
    }catch(e){this.cancelCapture();this.status(e.message);}
   };
   cap.begin=setTimeout(begin,Math.max(0,(start-c.currentTime)*1000));
   this.status("Camera armed · next loop boundary");this.refresh();
   return {finish:link=>cap.commit(link),cancel:()=>{if(this.capture===cap)this.cancelCapture();}};
  }
  cancelCapture(){
   const cap=this.capture;if(!cap)return;this.capture=null;cap.cancelled=true;clearTimeout(cap.begin);clearTimeout(cap.end);
   if(cap.rec&&cap.rec.state!=="inactive")try{cap.rec.stop();}catch(e){}
   this.refresh();
  }
  async add(blob,name,seconds=null,link=null){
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
    const clip={id:this.next++,name,blob,url,video,span,link,visible:true};this.clips.push(clip);this.bytes+=blob.size;this.renderList();this.refresh();return clip;
   }catch(e){video.removeAttribute("src");video.load();URL.revokeObjectURL(url);throw e;}
  }
  remove(id){
   if(this.job)return;
   const i=this.clips.findIndex(c=>c.id===id);if(i<0)return;const [clip]=this.clips.splice(i,1);
   clip.video.pause();clip.video.removeAttribute("src");clip.video.load();URL.revokeObjectURL(clip.url);this.bytes-=clip.blob.size;this.renderList();this.refresh();
  }
  renderList(){
   const host=this.el("mosaicClips");host.replaceChildren();
   for(const clip of this.clips){
    const row=document.createElement("div");row.className="mosaic-clip";
    const label=document.createElement("span");label.textContent=clip.name+" · "+clip.span.toFixed(1)+"s"+(clip.link?" · "+clip.link:" · picture only");
    const button=(text,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=text;b.onclick=fn;row.append(b);return b;};
    row.append(label);
    const toggle=button(clip.visible?"HIDE":"SHOW",()=>{if(this.job)return;clip.visible=!clip.visible;if(!clip.visible)clip.video.pause();this.renderList();this.refresh();});toggle.setAttribute("aria-pressed",String(clip.visible));
    button("SAVE CLIP",()=>this.o.download(clip.blob,clip.blob.name||("TOAST-camera-"+clip.id+"."+(clip.blob.type.includes("mp4")?"mp4":clip.blob.type.includes("quicktime")?"mov":"webm")),clip.blob.type));
    button("REMOVE",()=>{if(confirm("Remove this video? Its vocal audio, if any, stays in the mixer."))this.remove(clip.id);});host.append(row);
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
  paint(canvas,time,playing,settings=this.settings(),clips=this.clips.filter(c=>c.visible),background=this.o.background){
   const [w,h]=FORMAT[settings.format]||FORMAT.landscape;if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
   const ctx=canvas.getContext("2d");ctx.globalAlpha=1;ctx.fillStyle="#10101b";ctx.fillRect(0,0,w,h);
   if(settings.scene!=="none")background(ctx,w,h,time,settings);
   const marginX=settings.scene==="none"?0:w*.12,marginY=settings.scene==="none"?0:h*.12;
   for(const [i,box] of layout(clips.length,w-marginX*2,h-marginY*2).entries()){
    const rect={...box,x:box.x+marginX,y:box.y+marginY};
    const clip=clips[i],v=clip.video,at=playing?phase(time,Math.min(clip.span,Number.isFinite(v.duration)?v.duration:clip.span)):0;
    if(v.readyState<2)continue;
    if(playing){if(v.paused)v.play().catch(()=>{});if(!v.seeking&&Math.abs(v.currentTime-at)>.22)try{v.currentTime=at;}catch(e){}}
    else{v.pause();if(!v.seeking&&Math.abs(v.currentTime-at)>.12)try{v.currentTime=at;}catch(e){}}
    if(settings.style==="ghost")ctx.globalAlpha=.70;else ctx.globalAlpha=1;
    ctx.imageSmoothingEnabled=settings.style!=="pixel";if(settings.style==="pixel"){ctx.filter="contrast(1.25) saturate(1.35)";}
    ctx.fillStyle="#151425";ctx.fillRect(rect.x-2,rect.y-2,rect.w+4,rect.h+4);cover(ctx,v,rect);ctx.filter="none";ctx.globalAlpha=1;
   }
  }
  setActive(active){
   if(active===this.active)return;this.active=active;
   if(!active){this.closeCamera();this.cancelExport();clearInterval(this.timer);this.timer=null;this.clips.forEach(c=>c.video.pause());return;}
   const tick=()=>{if(this.job)return;try{const clock=this.o.clock();this.paint(this.el("mosaicCanvas"),clock.time,clock.playing);}catch(e){this.status(e.message);}};
   tick();this.timer=setInterval(tick,1000/FPS);this.refresh();
  }
  refresh(){
   const locked=!!this.job||!!this.capture||this.importing, state=this.o.state();
   this.el("mosaicCameraToggle").textContent=this.camera||this.opening?"CAMERA OFF":"ENABLE CAMERA";
   this.el("mosaicCameraToggle").disabled=!!this.job;
   this.el("mosaicVideo").disabled=locked||!this.camera||!state.canVideo;
   this.el("mosaicVoice").disabled=locked||!this.camera||!state.canVoice;
   this.el("mosaicCancel").disabled=!this.capture;
   this.el("mosaicImport").disabled=locked;
   this.el("mosaicExport").disabled=locked||!state.canExport||!videoType()||!this.clips.some(c=>c.visible);
   this.el("mosaicCancelExport").disabled=!this.job;
   for(const id of ["mosaicBackground","mosaicStyle","mosaicFormat","mosaicExportMode"])this.el(id).disabled=!!this.job;
   this.el("mosaicCount").textContent=this.clips.length+" clips · "+(this.bytes/1048576).toFixed(1)+" / 96 MiB in memory";
  }
  async export(){
   if(this.job||this.capture||this.importing)return;
   const settings=this.settings(),mode=this.el("mosaicExportMode").value,mime=videoType(), clips=this.clips.filter(c=>c.visible);
   if(!mime||!clips.length||!this.o.state().canExport)return;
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
 return {Deck,layout,phase,fits,tone,BUDGET};
});
