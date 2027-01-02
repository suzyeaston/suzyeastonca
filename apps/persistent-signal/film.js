/* Persistent Signal — continuous, articulated illustrated portrait director.
 * Shared timeline with offline/render.py. No optical-flow/key-pose swapping.
 * Local-only film and arena stills can be imported without uploading them.
 */
(async function(){
 const $=id=>document.getElementById(id), screen=$('screen'),ctx=screen.getContext('2d');
 const W=screen.width=360,H=screen.height=640,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
 const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
 const story=await fetch('story.json').then(r=>{if(!r.ok)throw Error('Timeline unavailable');return r.json()});
 const C=story.chapters,N=story.chapterSeconds,duration=C.length*N;
 const load=src=>new Promise((r,j)=>{let im=new Image();im.onload=()=>r(im);im.onerror=j;im.src=src});
 const [rig,worlds,gameAtlas]=await Promise.all(['rig-atlas.webp','location-atlas.webp','game-atlas.webp'].map(p=>load('assets/'+p)));
 const pieces=[];
 for(let m=0;m<12;m++){
   const tile=document.createElement('canvas');tile.width=tile.height=370;const g=tile.getContext('2d',{willReadFrequently:true});
   g.imageSmoothingEnabled=false;const tw=rig.width/3,th=rig.height/4;g.drawImage(rig,m%3*tw,Math.floor(m/3)*th,tw,th,0,0,370,370);
   const z=g.getImageData(0,0,370,370),v=z.data;
   for(let i=0;i<v.length;i+=4)if(v[i+1]>105&&v[i+1]>v[i]*1.28+17&&v[i+1]>v[i+2]*1.28+17)v[i+3]=0;
   // Edge-only despill: preserve green clothes and remove bright key fringes.
   const mask=new Uint8Array(370*370);for(let j=0;j<mask.length;j++)mask[j]=v[j*4+3];
   for(let yy=1;yy<369;yy++)for(let xx=1;xx<369;xx++){const j=yy*370+xx,i=j*4;
      if(!mask[j]||!(mask[j-1]===0||mask[j+1]===0||mask[j-370]===0||mask[j+370]===0))continue;
      if(v[i+1]>v[i]+5&&v[i+1]>v[i+2]+5&&v[i+1]>95)v[i+3]=0;
      else v[i+1]=Math.min(v[i+1],Math.max(v[i],v[i+2]));
   }
   g.putImageData(z,0,0);pieces.push(tile);
 }
 let manual='director',zoom=1,playing=true,recording=false,time=0,previous=null,task;
 let film=null,arena=null;
 function importLocal(el,setter){el.addEventListener('change',async()=>{const file=el.files?.[0];if(!file)return;const url=URL.createObjectURL(file);try{setter(await load(url));frameAt(time);}catch(e){$('status').textContent='Could not load image.';}finally{URL.revokeObjectURL(url)}})}
 importLocal($('film-still'),v=>film=v);importLocal($('arena-still'),v=>arena=v);
 function view(t){let off=.88*Math.sin(t*.53-.7)+.27*Math.sin(t*.89),boom=3.35+.61*Math.cos(t*.48)+.22*Math.sin(t*.27+.7),cy=2.25+.28*Math.sin(t*.39);
 if(manual==='front')off=0;if(manual==='arc')off=1.1*Math.sin(t*.85);if(manual==='push')boom=2.7;if(manual==='recede'||manual==='rise')boom=4.2;
 return {off,boom:boom/Math.sqrt(zoom),cy};}
 const plane=document.createElement('canvas');plane.width=W;plane.height=H;const pg=plane.getContext('2d');
 function plate(m,beat,p,t,isArena=false){
    let n=m;
    if(m===4&&beat===1)n=1;if(m===9&&beat===1)n=1;if(m===0&&beat===1)n=1;if(m===3&&beat===0)n=2;if(m===11&&beat===0)n=6;
    pg.clearRect(0,0,W,H);pg.imageSmoothingEnabled=false;
    if(isArena&&arena){const scale=Math.max(W/arena.width,H/arena.height);pg.drawImage(arena,(W-arena.width*scale)/2,(H-arena.height*scale)/2,arena.width*scale,arena.height*scale);}
    else{const tw=worlds.width/4,th=worlds.height/3;pg.drawImage(worlds,n%4*tw,Math.floor(n/4)*th,tw,th,0,0,W,H)}
    const z=1.30+(3.35/p.boom-1)*.65;
    ctx.save();ctx.translate(W/2-p.off*52,H/2-(p.cy-2.25)*35);ctx.transform(1,p.off*.033,p.off*.064,1,0,0);ctx.scale(z,z);ctx.drawImage(plane,-W/2,-H/2);ctx.restore();
    if(m===1&&beat===0&&film){let h=344*film.height/film.width,x=8-p.off*10,y=107+6*Math.sin(t*.7);ctx.fillStyle='#101024';ctx.fillRect(x-3,y-3,350,h+6);ctx.drawImage(film,x,y,344,h);ctx.strokeStyle='#7ad8ed';ctx.strokeRect(x-2,y-2,348,h+4);}
 }
 function reveal(p,t,fn){if(p<=0)return;if(p>=1){fn();return}let dir=Math.floor(t/N)%2===0?1:-1,l=-90+p*(W+180);ctx.save();ctx.beginPath();
 if(dir===1){ctx.moveTo(0,0);ctx.lineTo(l+76,0);ctx.lineTo(l-76,H);ctx.lineTo(0,H)}else{ctx.moveTo(W,0);ctx.lineTo(W-l-76,0);ctx.lineTo(W-l+76,H);ctx.lineTo(W,H)}
 ctx.closePath();ctx.clip();fn();ctx.restore();}
 function actor(m,t,p,context=0){
    let size=clamp(1.15*3.35/p.boom,.98,1.42)*(1-.22*context),sx=(1-.045*Math.abs(p.off))*size;
    const px=W/2-370*.56*sx+23*p.off+5*Math.sin(t*1.47+.8),py=141+104*context-29*(size-1)+14*(p.cy-2.25);
    const breath=Math.sin(t*2.18),shift=Math.sin(t*1.47+.8);
    ctx.save();ctx.translate(px+370*.56*sx,py+96*size);ctx.rotate(.0253*Math.sin(t*1.22));ctx.translate(-370*.56*sx,-96*size);
    // Row strips are a lightweight browser mesh: stable face, torso counter-
    // motion and wind in the lower hair, no interpolating different bodies.
    for(let y=0;y<370;y+=3){const torso=clamp((y-115)/245),shoulder=Math.exp(-(((y-150)/76)**2));
      const dx=5.4*shift*torso+Math.exp(-(((y-98)/80)**2))*2.5*Math.sin(t*1.14+.8);
      const dy=3.1*breath*shoulder+3.4*Math.sin(t*1.1)*torso;
      ctx.drawImage(pieces[m],0,y,370,Math.min(4,370-y),dx,y*size+dy,370*sx,Math.min(4,370-y)*size+1);
    }ctx.restore();
 }
 function wrap(s,limit){let line='',out=[];for(let w of s.split(' ')){let a=(line+' '+w).trim();if(line&&ctx.measureText(a).width>limit){out.push(line);line=w;}else line=a;}if(line)out.push(line);return out;}
 function frameAt(seconds){
   const t=((seconds%duration)+duration)%duration,m=Math.floor(t/N),u=(t-m*N)/N,n=Math.min(C.length-1,m+1),c=C[m],p=view(t),mid=smooth((u-.40)/.19),trans=n===m?0:smooth((u-.83)/.17);
   ctx.imageSmoothingEnabled=false;ctx.fillStyle='#151026';ctx.fillRect(0,0,W,H);
   plate(m,0,p,t);reveal(mid,t,()=>plate(m,1,p,t));if(m===11&&arena)reveal(smooth((u-.69)/.15),t,()=>plate(m,1,p,t,true));reveal(trans,t,()=>plate(n,0,p,t));
   let grade=ctx.createLinearGradient(0,0,0,H);grade.addColorStop(0,'#0a081ca8');grade.addColorStop(.19,'#0a081c00');grade.addColorStop(.73,'#0a081c00');grade.addColorStop(1,'#0b081de8');ctx.fillStyle=grade;ctx.fillRect(0,0,W,H);
   // Time-continuous, depth-scrolling rain/light/stars behind subject.
   ctx.globalAlpha=.31;ctx.fillStyle=c.accent;for(let j=0;j<54;j++){let x=(j*83-t*(12+j%7)-p.off*17)%W,y=(j*47+t*(36+j%11*8))%H;x=(x+W)%W;ctx.fillRect(Math.floor(x),Math.floor(y),1,[0,1,3,7,10].includes(m)?8:2);}
   if([2,5,8,9,11].includes(m)){ctx.strokeStyle=c.accent;ctx.beginPath();for(let x=-8;x<W+8;x+=4){let y=118+17*Math.sin(x*.032-t*2.2)+7*Math.sin(x*.068+t*1.9);x===-8?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke()}
   ctx.globalAlpha=1;
   let context=m===1&&film?1-mid:m===11&&arena ? .45*mid : 0;
   if(trans>0){ctx.save();ctx.beginPath();let l=-90+trans*(W+180),dir=Math.floor(t/N)%2===0?1:-1;
     if(dir===1){ctx.moveTo(l+76,0);ctx.lineTo(W,0);ctx.lineTo(W,H);ctx.lineTo(l-76,H)}else{ctx.moveTo(0,0);ctx.lineTo(W-l-76,0);ctx.lineTo(W-l+76,H);ctx.lineTo(0,H)}
     ctx.closePath();ctx.clip();actor(m,t,p,context);ctx.restore();reveal(trans,t,()=>actor(n,t,p,n===1&&film?1:0));
   }else actor(m,t,p,context);
   grade=ctx.createLinearGradient(0,478,0,640);grade.addColorStop(0,'#08071300');grade.addColorStop(.78,'#080713ed');ctx.fillStyle=grade;ctx.fillRect(0,478,W,162);
   const show=trans>.58?n:m,cc=C[show],beat=show===n&&n!==m?0:mid>.52?1:0,bb=cc.beats[beat];
   ctx.textAlign='left';ctx.fillStyle='#faf7ff';ctx.font='11px monospace';ctx.fillText('SUZY // 2026',21,45);
   ctx.fillStyle=cc.accent;ctx.font='bold 25px system-ui';ctx.fillText(cc.month,19,74);ctx.font='11px monospace';ctx.fillStyle='#f0f2fb';ctx.fillText(bb.date,21,92);
   ctx.font='bold 19px system-ui';ctx.fillStyle='#fffbf2';ctx.fillText(bb.title,20,535,W-40);
   ctx.font='13px system-ui';ctx.fillStyle='#efeff9';wrap(bb.detail,W-40).slice(0,3).forEach((v,i)=>ctx.fillText(v,21,558+i*16));if(show===11&&u>.69){ctx.font='13px monospace';ctx.fillStyle=cc.accent;ctx.fillText('THERE IS STILL TIME.',21,606);}
   $('time').value=t.toFixed(2);$('chapter').textContent=cc.month+' · '+bb.title;return t;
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
