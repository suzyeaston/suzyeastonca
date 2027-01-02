/* Persistent Signal — browser preview of the illustrated multi-pose director.
 * Full optical-flow in-betweening and 1080×1920 export: offline/render.py.
 * Camera follows the simulator's 3.35m front boom, shoulder offsets and zoom,
 * using 2.5D parallax instead of rendering the rejected low-poly model.
 */
(async function(){
 const $=id=>document.getElementById(id), screen=$('screen'),ctx=screen.getContext('2d');
 const W=screen.width=360,H=screen.height=640, lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
 const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const story=await fetch('story.json').then(r=>{if(!r.ok)throw Error('Timeline unavailable');return r.json()});
 const C=story.chapters,N=story.chapterSeconds,duration=C.length*N;
 const load=src=>new Promise((resolve,reject)=>{let i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src='assets/'+src;});
 const [a,b,c,w0,w1,gameAtlas]=await Promise.all(['pose-a.webp','pose-b.webp','pose-c.webp','worlds.webp','world-b.webp','game-atlas.webp'].map(load));
 function extract(sheet,cols,rows,key){
  const frames=[];
  for(let i=0;i<cols*rows;i++){const canvas=document.createElement('canvas');canvas.width=canvas.height=288;const g=canvas.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;g.drawImage(sheet,i%cols*sheet.width/cols,Math.floor(i/cols)*sheet.height/rows,sheet.width/cols,sheet.height/rows,0,0,288,288);
   if(key){const data=g.getImageData(0,0,288,288),rgba=data.data;let r=rgba[0],gg=rgba[1],bl=rgba[2];for(let j=0;j<rgba.length;j+=4){const d=Math.hypot(rgba[j]-r,rgba[j+1]-gg,rgba[j+2]-bl);if(d<24)rgba[j+3]=0;}g.putImageData(data,0,0);}
   frames.push(canvas);
  }
  return frames;
 }
 const pose=[extract(a,3,4,true),extract(b,3,4,true),extract(c,3,4,true)], worlds=[w0,w1];
 let manual='director',zoom=1,playing=true,recording=false,time=0,previous=null,task;
 function view(t,m,u){const c=C[m],g=manual==='director'?c.shot:manual;let boom=3.35,off=c.direction*.85*Math.sin(u*Math.PI*1.8-.48);
  if(g==='push')boom=lerp(4.25,2.9,smooth(u));else if(g==='recede')boom=lerp(2.9,4.3,smooth(u));else if(g==='arc'||g==='orbit')boom=3.35+.66*Math.sin(u*Math.PI*2-.6);else if(g==='rise')boom=3.74-.55*Math.sin(u*Math.PI);else boom=3.35+.46*Math.sin(u*Math.PI*2);
  if(manual==='front')off=0;boom*=clamp(1/Math.sqrt(zoom),.70,1.48);return {boom,off,cy:2.25+.18*Math.sin(u*Math.PI*2)};
 }
 function plate(m,plateIndex,p,alpha=1){
  const im=worlds[plateIndex],tw=im.width/4,th=im.height/3,z=1.15+clamp((3.35/p.boom-1)*.32,-.06,.15);
  const oh=H*z,ow=Math.max(W*z,oh*tw/th),px=clamp((W-ow)/2-p.off*36,W-ow,0),py=clamp((H-oh)/2+p.cy*2,H-oh,0);
  ctx.globalAlpha=alpha;ctx.drawImage(im,m%4*tw,Math.floor(m/4)*th,tw,th,px,py,ow,oh);ctx.globalAlpha=1;
 }
 function actor(m,t,p,alpha=1){
  const g=C[m].gait,rate=g==='run'?1.67:g==='walk'?1.26:.91;const cycle=[0,0,1,1,2,2,0,0],f=cycle[Math.floor((t*rate%1)*cycle.length)];
  const size=clamp(374*3.35/p.boom,310,430),foot=492+5*Math.sin(t*rate*2*Math.PI)**2;
  ctx.save();ctx.globalAlpha=alpha;ctx.translate(W/2+p.off*16+6*Math.sin(t*8),foot-size/2);ctx.rotate(.025*Math.sin(t*rate*2*Math.PI));ctx.drawImage(pose[f][m],-size/2,-size/2,size,size);ctx.restore();
 }
 function wrap(s,limit){let line='',out=[];for(let w of s.split(' ')){let a=(line+' '+w).trim();if(line&&ctx.measureText(a).width>limit){out.push(line);line=w;}else line=a;}if(line)out.push(line);return out;}
 function frameAt(seconds){
  const t=((seconds%duration)+duration)%duration,m=Math.floor(t/N),u=(t-m*N)/N,n=(m+1)%C.length,c=C[m],p=view(t,m,u),mid=smooth((u-.43)/.095),trans=smooth((u-.88)/.12);
  ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,W,H);plate(m,c.worldOrder[0],p);if(mid>0)plate(m,c.worldOrder[1],p,mid);if(trans>0)plate(n,C[n].worldOrder[0],p,trans);
  const grade=ctx.createLinearGradient(0,0,0,H);grade.addColorStop(0,'#0a081c66');grade.addColorStop(.2,'#0a081c00');grade.addColorStop(.69,'#0a081c00');grade.addColorStop(1,'#0b081de8');ctx.fillStyle=grade;ctx.fillRect(0,0,W,H);
  ctx.globalAlpha=.25;ctx.fillStyle=c.accent;for(let i=0;i<38;i++){let x=(i*83+t*19)%W,y=(i*47+t*(45+i%7*9))%H;ctx.fillRect(Math.floor(x),Math.floor(y),1,m%3===0?6:2);}ctx.globalAlpha=1;
  if(c.connection){ctx.globalAlpha=.15+c.connection*.5;ctx.fillStyle='#ffc88c';const x=W/2+lerp(135,42,c.connection)*Math.cos(t*.65),y=245+38*Math.sin(t*.8);ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
  actor(m,t,p,1-trans);if(trans>0)actor(n,t,p,trans);
  const show=trans>.62?n:m,cc=C[show],beat=show===n?0:mid>.57?1:0,bb=cc.beats[beat];
  ctx.textAlign='left';ctx.fillStyle='#f8effb';ctx.font='bold 11px monospace';ctx.fillText('SUZY // 2026',24,49);
  ctx.fillStyle=cc.accent;ctx.font='bold 22px system-ui';ctx.fillText(cc.month,24,76);ctx.font='bold 12px monospace';ctx.fillStyle='#fff8e8';ctx.fillText(bb.date,24,93);
  ctx.font='bold 18px system-ui';ctx.fillText(bb.title,24,537,W-48);
  ctx.font='12px system-ui';ctx.fillStyle='#ede3f1';wrap(bb.detail,W-48).slice(0,3).forEach((v,i)=>ctx.fillText(v,24,558+i*15));if(show===11&&u>.79){ctx.font='bold 12px monospace';ctx.fillStyle=cc.accent;ctx.fillText('THERE IS STILL TIME.',24,602);}
  $('time').value=t.toFixed(2);$('chapter').textContent=cc.month+' · '+bb.title;
  return t;
 }
 function tick(now){if(previous==null)previous=now;const dt=Math.min(.12,(now-previous)/1000);previous=now;if(playing){time+=dt;frameAt(time);}task=requestAnimationFrame(tick);}
 $('time').max=duration;$('play').onclick=()=>{playing=!playing;$('play').textContent=playing?'Pause':'Play';previous=null;};$('restart').onclick=()=>{time=0;frameAt(time)};
 $('time').oninput=e=>{time=Number(e.target.value);frameAt(time)};$('view').onchange=e=>{manual=e.target.value;frameAt(time)};$('zoom').oninput=e=>{zoom=Number(e.target.value);frameAt(time)};
 $('record').onclick=()=>{if(recording||!screen.captureStream||!window.MediaRecorder){$('status').textContent='Recording unavailable in this browser.';return;}try{
  const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(v=>MediaRecorder.isTypeSupported(v));if(!mime)throw Error('WebM unsupported');
  const stream=screen.captureStream(30),rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000}),chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  rec.onstop=()=>{const u=URL.createObjectURL(new Blob(chunks,{type:'video/webm'})),a=document.createElement('a');a.href=u;a.download='persistent-signal.webm';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);stream.getTracks().forEach(t=>t.stop());recording=false;$('record').disabled=false;$('status').textContent='Preview recorded.';};
  recording=true;$('record').disabled=true;manual='director';$('view').value=manual;time=0;playing=true;previous=null;frameAt(0);rec.start();$('status').textContent='Recording '+duration+' seconds…';setTimeout(()=>rec.stop(),duration*1000);
 }catch(e){recording=false;$('record').disabled=false;$('status').textContent=e.message}};
 // Camera-direction atlas preview: four hand-drawn angles, mirrored side views.
 const game=$('game-preview'),gc=game.getContext('2d');let start=performance.now();
 function gameTick(now){const phase=(now-start)/1000,dir=Math.floor(phase/2)%4,step=1+Math.floor(phase*8)%3;gc.clearRect(0,0,game.width,game.height);gc.imageSmoothingEnabled=false;gc.drawImage(gameAtlas,step*256,dir*256,256,256,0,0,game.width,game.height);requestAnimationFrame(gameTick);}
 requestAnimationFrame(gameTick);
 window.SignalFilm={duration,frameAt:t=>{playing=false;time=t;return frameAt(t)},setView:v=>{manual=v;frameAt(time)},setZoom:v=>{zoom=v;frameAt(time)},stop:()=>{playing=false;cancelAnimationFrame(task)}};
 frameAt(0);$('status').textContent='Ready.';task=requestAnimationFrame(tick);
})().catch(e=>{document.getElementById('status').textContent=e.message;console.error(e)});
