/* HOME IS A FREQUENCY — personal timeline renderer.
 * Uses the actual GastownSuzyAvatar.create/animate rig. Camera follows the
 * Gastown Sim front/back boom, zoom clamp, pitch and smoothing conventions.
 * Original scene artwork, data-driven choreography; no personal archives.
 */
(async function () {
  "use strict";
  const T = window.THREE, Rig = window.GastownSuzyAvatar;
  const $ = id => document.getElementById(id), canvas = $('screen'), ctx = canvas.getContext('2d');
  const W=canvas.width,H=canvas.height, TAU=Math.PI*2;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), mix=(a,b,t)=>a+(b-a)*t;
  const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  if (!T || !Rig) { $('status').textContent='Could not load the simulator avatar or Three.js.'; return; }
  const story = await fetch('story.json').then(r=>{if(!r.ok)throw Error('Could not load story.json');return r.json()});
  const chapters=story.chapters, length=story.chapterSeconds, duration=chapters.length*length;
  const img = await new Promise((resolve,reject)=>{const a=new Image();a.onload=()=>resolve(a);a.onerror=reject;a.src='assets/worlds.webp'});
  const renderer=new T.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  renderer.setSize(W,H,false);renderer.setPixelRatio(1);renderer.setClearColor(0x000000,0);
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(41,W/H,.08,80);
  const sky=new T.HemisphereLight(0xd6e8ff,0x39305b,2.45);scene.add(sky);
  const key=new T.DirectionalLight(0xffe3d9,3.0);key.position.set(-3,5,-4);scene.add(key);
  const rim=new T.PointLight(0x7acaff,9,12,1.5);rim.position.set(2,2,2);scene.add(rim);
  const avatar=Rig.create(T);avatar.visible=true;scene.add(avatar);
  const original=new Map();
  avatar.traverse(o=>{if(o.isMesh){original.set(o,{material:o.material,scale:o.scale.clone(),visible:o.visible});}});
  const {arms,legs}=avatar.userData.limbs;
  const hair=avatar.userData.hairMotion;
  const props=new T.Group();avatar.add(props);
  const standard=(c,roughness=.75)=>new T.MeshStandardMaterial({color:c,roughness});
  const luminous=(c)=>new T.MeshBasicMaterial({color:c});
  function block(group,name,size,c,p,rot){const b=new T.Mesh(new T.BoxGeometry(...size),typeof c==='number'||typeof c==='string'?standard(c):c);b.name=name;b.position.set(...p);if(rot)b.rotation.set(...rot);group.add(b);return b;}
  function ball(group,r,c,p,scale){const b=new T.Mesh(new T.SphereGeometry(r,10,8),typeof c==='number'||typeof c==='string'?standard(c):c);b.position.set(...p);if(scale)b.scale.set(...scale);group.add(b);return b;}
  function ring(group,r,thick,c,p,rot){const b=new T.Mesh(new T.TorusGeometry(r,thick,6,48),c);b.position.set(...p);if(rot)b.rotation.set(...rot);group.add(b);return b;}
  const cap=new T.Group();cap.position.set(0,1.99,0);avatar.add(cap);
  ball(cap,.232,0x3d614a,[0,.035,.025],[1,.55,1]);block(cap,'curved cap brim',[.33,.035,.22],0x34503b,[0,-.04,-.225],[-.09,0,0]);
  const propMeshes={};
  function makeProp(name,create){const g=new T.Group();g.name=name;props.add(g);create(g);g.visible=false;propMeshes[name]=g;return g;}
  makeProp('camera',g=>{block(g,'camera body',[.24,.18,.12],0x242331,[0,1.14,-.25]);ball(g,.082,0x547384,[0,1.14,-.34],[1,1,.55]);});
  makeProp('clapper',g=>{block(g,'film slate',[.34,.25,.05],0x242431,[0,1.16,-.28]);for(let n=0;n<4;n++)block(g,'slate stripe',[.05,.05,.065],0xf5ebdb,[-.13+n*.085,1.29,-.29],[0,0,-.4]);});
  makeProp('tablet',g=>{block(g,'tablet',[.32,.24,.035],0xaaa7b7,[0,1.19,-.3],[-.28,0,0]);block(g,'screen',[.28,.20,.012],luminous(0x5ebdca),[0,1.19,-.326],[-.28,0,0]);});
  const bass=makeProp('bass',g=>{const b=new T.Group();b.position.set(.00,1.02,-.30);b.rotation.z=.88;g.add(b);ball(b,.23,0xbc373d,[0,0,0],[.83,1.16,.27]);ball(b,.126,0xeee3ca,[.04,.02,-.045],[.8,1,.25]);block(b,'bass neck',[.071,.70,.056],0x9e764e,[0,.48,0]);block(b,'headstock',[.12,.17,.065],0xc9af83,[0,.88,0],[0,0,-.1]);for(let n=0;n<4;n++)block(b,'string',[.004,.88,.007],0xe8dcd2,[-.023+n*.015,.40,-.035]);});
  makeProp('case',g=>{block(g,'travel case',[.35,.51,.27],0x44394d,[.52,.34,.09]);block(g,'handle',[.21,.035,.04],0xe6d6b6,[.52,.86,.09]);for(const x of [.44,.61])block(g,'rod',[.025,.35,.025],0xaaa4ad,[x,.70,.09]);for(const y of [-.1,.09])block(g,'case sticker',[.11,.08,.02],y<0?0x81d4ee:0xe7a0cf,[.52,.34+y,-.055],[0,0,y*2]);});
  makeProp('lantern',g=>{ball(g,.115,luminous(0xffd593),[-.45,1.31,-.16]);ring(g,.14,.015,standard(0xab8c55),[-.45,1.31,-.16],[0,0,0]);});
  makeProp('key',g=>{ring(g,.081,.022,standard(0xffd17a),[.35,1.4,-.24],[0,0,0]);block(g,'key blade',[.044,.22,.04],0xffd17a,[.35,1.23,-.24]);block(g,'key tooth',[.10,.044,.04],0xffd17a,[.39,1.14,-.24]);});
  // Model uses shared original materials; the art direction creates fresh
  // material variants once per chapter without mutating the simulator module.
  let applied=-1, activeMaterials=[];
  function applyLook(index){
    if(applied===index)return;applied=index;const c=chapters[index];
    for(const m of activeMaterials)m.dispose();activeMaterials=[];
    const h=standard(c.hair),tip=standard(c.tips),coat=standard(c.jacket),trouser=standard(c.denim);
    const edge=standard(new T.Color(c.jacket).multiplyScalar(1.35));activeMaterials.push(h,tip,coat,trouser,edge);
    avatar.traverse(o=>{const a=original.get(o);if(!a)return;let n=o.name.toLowerCase();o.material=a.material;o.visible=a.visible;o.scale.copy(a.scale);
      if(/hair|bangs/.test(n)){o.material=/tip|ends|strand [1-4]/.test(n)?tip:h;}
      if(/bun/.test(n)){o.visible=!!c.bun;o.material=h;}
      if(/spectacle|glasses/.test(n))o.visible=!!c.glasses;
      if(/denim/.test(n))o.material=trouser;
      if(/overshirt|jacket sleeve/.test(n))o.material=coat;
      if(/lapel/.test(n))o.material=edge;
    });
    // Length changes are geometric, not only dye swaps.
    hair.hairLocks.forEach(v=>v.scale.set(1,c.bun?.72:1.14,1));
    hair.faceLocks.forEach(v=>v.scale.set(1,c.bun?.78:1.18,1));
    cap.visible=!!c.cap;
    const mic=avatar.getObjectByName('Handheld dynamic microphone');mic.visible=c.prop==='mic';
    const backpack=avatar.getObjectByName('Suzy orange checkerboard Vans backpack');backpack.visible=!['bass','mic'].includes(c.prop);
    Object.entries(propMeshes).forEach(([name,g])=>g.visible=name===c.prop);
    rim.color.set(c.accent); 
  }
  // Original 3-D set dressing rather than a flat character: geometric light
  // gates and a circular stage move in perspective around the player.
  const set=new T.Group();scene.add(set);
  const ground=new T.Mesh(new T.CircleGeometry(5.6,64),new T.MeshStandardMaterial({color:0x15172d,transparent:true,opacity:.36,roughness:1,depthWrite:false}));ground.rotation.x=-Math.PI/2;ground.position.y=.004;set.add(ground);
  const grid=new T.GridHelper(12,24,0x8b6ba6,0x47394e);grid.position.y=.012;grid.material.transparent=true;grid.material.opacity=.27;set.add(grid);
  const trackMat=new T.MeshBasicMaterial({color:0xf7b6e5,transparent:true,opacity:.68});
  const platformRing=ring(set,1.60,.016,trackMat,[0,.025,0],[-Math.PI/2,0,0]);
  const arches=[];
  for(let i=0;i<10;i++){const g=new T.Group();const a=i/10*TAU;g.position.set(Math.cos(a)*4.2,0,Math.sin(a)*4.2);g.rotation.y=-a+Math.PI/2;set.add(g);
    const m=new T.MeshBasicMaterial({color:0x75d6ed,transparent:true,opacity:.45});
    const r=1.04;block(g,'light post',[.035,2.5,.035],m,[-r,1.25,0]);block(g,'light post',[.035,2.5,.035],m,[r,1.25,0]);block(g,'light arch',[2*r,.035,.035],m,[0,2.5,0]);arches.push({g,m});}
  const shadow=new T.Mesh(new T.CircleGeometry(.58,36),new T.MeshBasicMaterial({color:0x080817,transparent:true,opacity:.55,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.scale.set(1,.48,1);shadow.position.y=.018;scene.add(shadow);
  // A nameless second orbit: an evolving connection, never a depiction of a person.
  const companion=new T.Group();const cm=luminous(0xffbf8a);ball(companion,.075,cm,[0,0,0]);ring(companion,.145,.012,cm,[0,0,0],[0,0,0]);scene.add(companion);
  const family=new T.Group();const fm=luminous(0xffdf96);for(let j=0;j<5;j++)ball(family,.036,fm,[Math.cos(j*TAU/5)*.45,Math.sin(j*TAU/5)*.45,0]);scene.add(family);
  const particles=new T.Group();scene.add(particles);const dots=[];
  for(let i=0;i<40;i++){const p=ball(particles,.014+(i%3)*.006,luminous(0xbbd5ff),[0,0,0]);dots.push(p);}
  const transitionRing=ring(scene,1,.025,new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85}),[0,1,0],[-Math.PI/2,0,0]);
  const look=new T.Vector3();
  let manual='director',zoom=1,playing=true,recording=false,lastFrame=0,time=0,lastTime=null,raf=0;
  // Camera convention from Gastown Sim: front/back distances, zoom-scale clamp,
  // nominal shoulder height, pitch cap, .12 shoulder / .24 extending boom.
  // An orbit adds a continuous azimuth rather than rotating a 2-D plate.
  function pose(t,c,m,u,figureYaw,fly){
    let shot=manual==='director'?c.shot:manual;
    let angle=figureYaw+Math.PI,dist=3.35,height=2.25,targetHeight=1.08;
    const a=ease(u);
    if(shot==='orbit'){angle=figureYaw+Math.PI+(-.82+TAU*a*.73);dist=3.55+.67*Math.sin(u*Math.PI);height=2.15+.58*Math.sin(u*Math.PI);}
    else if(shot==='follow'){angle=figureYaw+.25+.55*Math.sin(u*Math.PI*2);dist=3.25;height=2.38;}
    else if(shot==='push'){angle=figureYaw+Math.PI-.48+.83*a;dist=mix(4.55,2.72,a);height=mix(2.38,1.95,a);}
    else if(shot==='rise'){angle=figureYaw+Math.PI+mix(-.7,1.1,a);dist=mix(3.65,5.75,a);height=mix(2.25,4.4,a);}
    else if(shot==='front'){angle+=.32*Math.sin(u*TAU);dist=mix(4.1,3.35,a);}
    const zoomScale=clamp(1/Math.sqrt(zoom),.70,1.48);dist*=zoomScale;
    // Blend into the next shot using a short geometric orbit whip.
    if(manual==='director'&&u>.84){const q=ease((u-.84)/.16);angle+=q*.47;dist*=1+.13*q;}
    if(shot==='pov'){camera.position.set(avatar.position.x,avatar.position.y+1.72,avatar.position.z);look.set(avatar.position.x-Math.sin(figureYaw)*4,avatar.position.y+1.55,avatar.position.z-Math.cos(figureYaw)*4);avatar.visible=false;}
    else {avatar.visible=true;camera.position.set(avatar.position.x+Math.sin(angle)*dist,avatar.position.y+height,avatar.position.z+Math.cos(angle)*dist);look.set(avatar.position.x,avatar.position.y+targetHeight,avatar.position.z);}
    camera.lookAt(look);
    return {angle,dist,height};
  }
  function drawPlate(index,cameraPose,alpha=1){const c=chapters[index],n=c.world;
    const tw=img.width/4,th=img.height/3,sx=(n%4)*tw,sy=Math.floor(n/4)*th;
    const z=1.18+clamp((4-cameraPose.dist)*.08,-.09,.13),oh=H*z,ow=Math.max(W*z,oh*tw/th);
    const px=clamp((W-ow)/2+Math.sin(cameraPose.angle)*18,W-ow,0),py=clamp((H-oh)/2+(cameraPose.height-2.25)*4,H-oh,0);
    ctx.globalAlpha=alpha;ctx.imageSmoothingEnabled=false;ctx.drawImage(img,sx,sy,tw,th,px,py,ow,oh);ctx.globalAlpha=1;
  }
  function label(c,u,m){
    const a=clamp(Math.min(u*10,(1-u)*12),0,1);ctx.globalAlpha=a;
    const shade=ctx.createLinearGradient(0,H*.72,0,H);shade.addColorStop(0,'#0c081a00');shade.addColorStop(.45,'#0c081aaa');shade.addColorStop(1,'#0c081aef');ctx.fillStyle=shade;ctx.fillRect(0,H*.72,W,H*.28);
    ctx.textAlign='center';ctx.font='600 9px monospace';ctx.fillStyle=c.accent;ctx.fillText(c.month+' // 2026',W/2,H*.105);
    ctx.font='800 18px system-ui';ctx.fillStyle='#fff6eb';ctx.fillText(c.title,W/2,H*.846,W-25);
    ctx.font='10px system-ui';ctx.fillStyle='#e2d7e8';
    const words=c.caption.split(' ');let line='',lines=[];for(const w of words){const n=line?line+' '+w:w;if(ctx.measureText(n).width>W-42){lines.push(line);line=w;}else line=n;}if(line)lines.push(line);
    lines.slice(0,3).forEach((l,i)=>ctx.fillText(l,W/2,H*.877+i*12));
    if(m===chapters.length-1&&u>.55){ctx.font='10px monospace';ctx.fillStyle=c.accent;ctx.fillText(story.credit,W/2,H*.965);}
    ctx.globalAlpha=1;
  }
  function frameAt(seconds,opts={}){
    if(!Number.isFinite(seconds))seconds=0;
    const t=((seconds%duration)+duration)%duration,m=Math.floor(t/length),u=(t-m*length)/length,c=chapters[m],next=(m+1)%chapters.length;
    applyLook(m);
    const walk=c.gait==='running'?1:c.gait==='walking'?.68:c.gait==='flying'?.82:0.15;
    const flying=c.gait==='flying',perform=c.gait==='perform',p=t*TAU*(c.gait==='running'?1.6:1.15);
    const lean=perform?Math.sin(t*4)*.10:Math.sin(p)*.035;
    const yaw=perform?Math.sin(u*Math.PI*2)*.48:Math.sin(u*Math.PI)*.38;
    avatar.position.set(perform?.16*Math.sin(p*.5):.52*Math.sin(u*TAU),flying?.55+Math.sin(u*Math.PI)*.80:.035*Math.abs(Math.sin(p)),perform?0:(.65-u*1.30));
    avatar.rotation.set(flying?-.16:0,yaw,lean);
    Rig.animate(avatar,t,walk,0,flying?'flying':c.gait==='running'?'running':'walking');
    if(flying) avatar.position.y=.55+Math.sin(u*Math.PI)*.80;
    // The original rig's animate function owns walk cycles, hair flutter,
    // and running/flying. Musical performance uses its actual arm joints.
    if(perform){arms[0].rotation.x=-.75+.13*Math.sin(t*11);arms[1].rotation.x=c.prop==='mic'?-1.95:-.93+.23*Math.sin(t*TAU*2);arms[0].rotation.z=-.23;arms[1].rotation.z=.24;legs[0].rotation.x=.08*Math.sin(p);legs[1].rotation.x=-.08*Math.sin(p);}
    else if(c.prop==='case'){arms[1].rotation.x=-.14;arms[1].rotation.z=.14;}
    else if(c.prop==='key'){arms[1].rotation.x=-1.22+.32*Math.sin(u*TAU);arms[1].rotation.z=.24;}
    else if(c.prop==='lantern'){arms[0].rotation.x=-1.23;arms[0].rotation.z=-.28;}
    const cameraPose=pose(t,c,m,u,yaw,flying);
    const transition=ease((u-.82)/.18);const acc=new T.Color(c.accent);
    trackMat.color.copy(acc);trackMat.opacity=.34+.31*Math.sin(u*Math.PI);platformRing.scale.setScalar(1+.06*Math.sin(t*3));
    arches.forEach(({g,m:mat},i)=>{mat.color.copy(acc);mat.opacity=.14+.25*Math.pow((Math.sin(t*1.7+i*.7)+1)/2,3);g.position.y=.20*Math.sin(t*1.5+i*.65);});
    shadow.position.x=avatar.position.x;shadow.position.z=avatar.position.z;shadow.material.opacity=flying?.22:.55;
    companion.visible=c.signal>.05;const r=mix(2.9,.81,c.signal);const ao=t*.95+Math.PI*.55;
    companion.position.set(avatar.position.x+r*Math.cos(ao),1.35+.28*Math.sin(t*1.8),avatar.position.z+r*Math.sin(ao));companion.quaternion.copy(camera.quaternion);companion.scale.setScalar(.7+c.signal*.5);
    family.visible=c.family>.15;family.position.set(-1.8,2.3+.10*Math.sin(t),1.2);family.quaternion.copy(camera.quaternion);family.scale.setScalar(.6+c.family*.75);family.rotation.z=t*.2;
    dots.forEach((d,i)=>{const a=i*2.399+t*.23,r=2.1+(i%9)*.32;d.position.set(Math.cos(a)*r,(i*.127+t*.35)%3.5,Math.sin(a)*r);d.material.color.copy(acc);});
    transitionRing.visible=transition>.01;transitionRing.position.set(avatar.position.x,.30+transition*2.2,avatar.position.z);transitionRing.scale.setScalar(.35+1.5*Math.sin(transition*Math.PI*.8));transitionRing.material.color.copy(acc);transitionRing.material.opacity=.7*Math.sin(Math.PI*transition);
    ctx.clearRect(0,0,W,H);drawPlate(m,cameraPose);
    if(transition>0){drawPlate(next,cameraPose,transition);}
    const grade=ctx.createLinearGradient(0,0,0,H);grade.addColorStop(0,'#0b092b32');grade.addColorStop(.55,'#0c082000');grade.addColorStop(1,'#110b2763');ctx.fillStyle=grade;ctx.fillRect(0,0,W,H);
    renderer.render(scene,camera);ctx.drawImage(renderer.domElement,0,0);
    // Moving foreground rain / light streaks add depth across camera views.
    ctx.globalAlpha=.30;ctx.fillStyle=c.accent;
    for(let i=0;i<36;i++){let x=((i*83+t*13+Math.sin(cameraPose.angle)*23)%W+W)%W,y=(i*47+t*(35+i%8*10))%H;if(m===0||m===7||m===8||m===11){ctx.fillRect(Math.floor(x),Math.floor(y),1,4+i%5);}else ctx.fillRect(Math.floor(x),Math.floor(y),1+i%2,1+i%2);}
    ctx.globalAlpha=1;
    label(c,u,m);
    if(!opts.quiet){$('chapter').textContent=c.month+' · '+c.title;$('time').value=t.toFixed(2);}
    lastFrame=t;return t;
  }
  $('time').max=duration;
  function tick(now){if(lastTime===null)lastTime=now;const dt=Math.min(.12,(now-lastTime)/1000);lastTime=now;if(playing){time+=dt;frameAt(time);}raf=requestAnimationFrame(tick);}
  $('play').onclick=()=>{playing=!playing;$('play').textContent=playing?'Pause':'Play';lastTime=null;};
  $('restart').onclick=()=>{time=0;frameAt(time);};
  $('time').oninput=e=>{time=Number(e.target.value);frameAt(time);};
  $('view').onchange=e=>{manual=e.target.value;frameAt(time);};
  $('zoom').oninput=e=>{zoom=Number(e.target.value);frameAt(time);};
  $('record').onclick=()=>{
    if(recording||!canvas.captureStream||!window.MediaRecorder){$('status').textContent='Recording is not available in this browser.';return;}
    try{
      const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));if(!mime)throw Error('No supported WebM format');
      const stream=canvas.captureStream(30),rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000}),chunks=[];
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onstop=()=>{const url=URL.createObjectURL(new Blob(chunks,{type:'video/webm'})),a=document.createElement('a');a.href=url;a.download='home-is-a-frequency.webm';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);stream.getTracks().forEach(t=>t.stop());recording=false;$('record').disabled=false;$('status').textContent='Film exported.';};
      recording=true;$('record').disabled=true;manual='director';$('view').value=manual;zoom=1;$('zoom').value=zoom;playing=true;$('play').textContent='Pause';time=0;lastTime=null;frameAt(0);rec.start();$('status').textContent='Recording '+duration+' seconds…';setTimeout(()=>{rec.stop();},duration*1000);
    }catch(e){recording=false;$('record').disabled=false;$('status').textContent=e.message;}
  };
  // Deterministic frame API for offline capture and editing. No upload.
  window.SignalFilm={duration,frameAt:(t,opts)=>{playing=false;time=t;return frameAt(t,opts);},setView:v=>{manual=v;frameAt(time)},setZoom:v=>{zoom=clamp(Number(v)||1,.7,1.48);frameAt(time)},stop:()=>{playing=false;cancelAnimationFrame(raf)},getPose:()=>({position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),avatar:avatar.position.toArray(),view:manual})};
  frameAt(0);$('status').textContent='Ready.';raf=requestAnimationFrame(tick);
})().catch(error=>{console.error(error);document.getElementById('status').textContent='Film could not start: '+error.message;});
