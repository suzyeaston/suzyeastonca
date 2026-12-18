/* TOAST//VISUALS — deterministic, indexed-colour artwork. No image model. */
(function(root){
"use strict";
const SCHEMA=3, FPS=12, TAU=Math.PI*2;
const FORMATS={portrait:[180,320,6],landscape:[320,180,6],square:[180,180,6]};
// Indexed palettes: ink, sky, distant, water, teal, shadow, wine, ember,
// coral, warm light, cream, pale blue. Same scene, different atmosphere.
const PALETTES={
 afterimage:["#080912","#111322","#21243e","#3349a1","#65b8bd","#161824","#702b3d","#b74736","#ed7951","#ffc476","#fff0bb","#b4deee"],
 glacial:["#050c15","#0d1b2a","#243852","#345f86","#75b6bd","#142431","#3c355f","#627db3","#96bce3","#b4def1","#e3faf5","#b6f0ed"],
 violet:["#0c0818","#1c1230","#302348","#54418b","#907eb7","#25192e","#612c58","#a5497c","#df759b","#ffb780","#ffe8cb","#c2d8f5"]
};
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
function hash(value){let h=2166136261;for(const c of String(value)){h^=c.codePointAt(0);h=Math.imul(h,16777619);}return h>>>0;}
function random(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};}
const round=x=>Math.round(x*10000)/10000;
// At most 16 * 256 contiguous samples/channel. Measures approximate amplitude,
// local change and energy movement, not notes or semantic audio recognition.
function features(buffer){
 if(!buffer||!buffer.length||!buffer.numberOfChannels)return {rms:0,peak:0,texture:0,motion:0,crest:0};
 const n=buffer.length,ch=Math.min(2,buffer.numberOfChannels),window=Math.min(256,n),count=Math.min(16,Math.ceil(n/window));
 let sum=0,peak=0,delta=0,total=0,dc=0;const env=[];
 for(let k=0;k<count;k++){
  const start=Math.round(k*Math.max(0,n-window)/Math.max(1,count-1));let energy=0;
  for(let c=0;c<ch;c++){const a=buffer.getChannelData(c);let prev=0;
   for(let i=0;i<window;i++){const v=Number.isFinite(a[start+i])?clamp(a[start+i],-1,1):0;energy+=v*v;peak=Math.max(peak,Math.abs(v));if(i){delta+=(v-prev)*(v-prev);dc++;}prev=v;total++;}
  }
  sum+=energy;env.push(Math.sqrt(energy/(window*ch)));
 }
 const rms=Math.sqrt(sum/Math.max(1,total)),mean=env.reduce((a,b)=>a+b,0)/env.length;
 const motion=Math.sqrt(env.reduce((a,b)=>a+(b-mean)**2,0)/env.length);
 return {rms:round(rms),peak:round(peak),texture:round(clamp(Math.sqrt(delta/Math.max(1,dc))/(rms+.0001)*.65)),motion:round(clamp(motion/(mean+.0001))),crest:round(clamp(peak/(rms+.0001)/6))};
}
// Sample a small RMS window in each 1/24-second bin. The cache belongs
// to the AudioBuffer, not the animation loop; no FFT or new audio graph.
function envelope(buffer){
 if(!buffer?.length||!buffer.numberOfChannels)return [];
 const sr=buffer.sampleRate||48000,n=Math.min(192,Math.max(1,Math.ceil(buffer.length/sr*24))),ch=Math.min(2,buffer.numberOfChannels),out=[];
 for(let k=0;k<n;k++){
  const a=Math.floor(k*buffer.length/n),b=Math.floor((k+1)*buffer.length/n),count=Math.min(256,b-a),step=Math.max(1,Math.floor((b-a)/Math.max(1,count)));let sum=0,total=0;
  for(let c=0;c<ch;c++){const data=buffer.getChannelData(c);for(let i=0;i<count;i++){const v=data[Math.min(b-1,a+i*step)];sum+=Number.isFinite(v)?v*v:0;total++;}}
  out.push(round(Math.sqrt(sum/Math.max(1,total))));
 }
 return out;
}
function pulseAt(track,phase){
 const a=track.envelope,weight=track.pulse_weight??track.weight??1;if(!a?.length||phase===null||!Number.isFinite(phase)||track.muted||weight<=0)return 0;
 const fraction=track.length_fraction??1;if(phase<0||phase>=fraction||fraction<=0)return 0;phase/=fraction;
 const at=phase*a.length,i=Math.min(a.length-1,Math.floor(at)),f=at-i;
 const value=a[i]*(1-f)+a[Math.min(i+1,a.length-1)]*f;
 return clamp(value*3.6*weight);
}
function frameClock(seconds,cycleSeconds,cycles=1,arrangement=false){
 const time=Math.max(0,Number(seconds)||0),span=Number(cycleSeconds)||0;
 if(span<=0)return {time,cycle:0,phase:null};
 const cycle=arrangement?Math.min(Math.max(0,cycles-1),Math.floor(time/span)):Math.floor(time/span);
 return {time,cycle,phase:clamp((time-cycle*span)/span,0,1-1e-9)};
}
function motif(track){
 const p=String(track.profile||"").toLowerCase(),r=String(track.role||"").toLowerCase();
 if(track.group!=="ai"&&track.origin_kind!=="ai")return "traveller";
 if(/drum|perc|timp|industrial/.test(p)||r==="drums")return "signal";
 if(/bass/.test(p)||r==="bass")return "tide";
 if(/cello|viola|strings|violin|brass|woodwind/.test(p))return "tower";
 if(/harp|piano|choirpad/.test(p))return "constellation";
 return "orb";
}
const GLYPHS={
 A:"01110100011000111111100011000110001",B:"11110100011000111110100011000111110",C:"01111100001000010000100001000001111",D:"11110100011000110001100011000111110",
 E:"11111100001000011110100001000011111",F:"11111100001000011110100001000010000",G:"01111100001000010111100011000101111",H:"10001100011000111111100011000110001",
 I:"11111001000010000100001000010011111",J:"00111000100001000010100101001001100",K:"10001100101010011000101001001010001",L:"10000100001000010000100001000011111",
 M:"10001110111010110101100011000110001",N:"10001110011010110011100011000110001",O:"01110100011000110001100011000101110",P:"11110100011000111110100001000010000",
 Q:"01110100011000110001101011001001101",R:"11110100011000111110101001001010001",S:"01111100001000001110000010000111110",T:"11111001000010000100001000010000100",
 U:"10001100011000110001100011000101110",V:"10001100011000110001100010101000100",W:"10001100011000110101101011101110001",X:"10001100010101000100010101000110001",
 Y:"10001100010101000100001000010000100",Z:"11111000010001000100010001000011111",
 "0":"01110100011001110101110011000101110","1":"00100011000010000100001000010001110","2":"01110100010000100010001000100011111","3":"11110000010000101110000010000111110",
 "4":"00010001100101010010111110001000010","5":"11111100001000011110000010000111110","6":"01110100001000011110100011000101110","7":"11111000010001000100010000100001000",
 "8":"01110100011000101110100011000101110","9":"01110100011000101111000010000101110",
 ".":"00000000000000000000000000011000110",",":"00000000000000000000001100011000100",":":"00000001100011000000001100011000000","-":"00000000000000001110000000000000000",
 "'":"00100001000010000000000000000000000","?":"01110100010000100110001000000000100","!":"00100001000010000100001000000000100"
};
// Original 2D pixel film sets, adapted from the simulator's authored landmark
// cues (not a 3D screenshot, a map, or a survey-accurate view).
const SCENES={
 latent:{label:"Appliance Latent Space",landmarks:[]},
 waterfront:{label:"Waterfront Station / Station East",landmarks:["Waterfront Station","The Landing","Station East rail yard"]},
 gastown:{label:"Water Street / Steam Clock",landmarks:["Water / Cambie northwest sidewalk corner","Gastown Steam Clock","300-block heritage brick façades"]},
 window:{label:"Gastown / late-night window",landmarks:["Fictional Gastown vinyl-listening room","Water Street brickwork"]},
 hastings:{label:"Hastings / Woodward's",landmarks:["Woodward's 1903/08 heritage building and separate W truss","W43 flatiron tower","Dominion Building / Victory Square"]},
 harbour:{label:"Canada Place / Burrard Inlet",landmarks:["Canada Place five sails","North Shore mountains","Burrard Inlet"]},
 route:{label:"Vancouver after dark · film route",landmarks:["Waterfront Station","Steam Clock","imagined night window","Woodward's","Canada Place"]}
};
const CITY_ROUTE=["waterfront","gastown","window","hastings","harbour"];
const CITY_FORMATS={portrait:[360,640,3],landscape:[640,360,3],square:[360,360,3]};
const CITY_COLORS=["#080c18","#101b2c","#172639","#20354c","#2c4862","#12343d","#1e5663","#3a8490","#679caf","#a9d1d9","#fff2c3","#ffc57d","#e28a49","#a65338","#422731","#673841","#935147","#594b4b","#8d7669","#bea28a","#29243d","#ac4771","#ee7e68","#3a3756","#173d39","#28645a","#599080","#111622","#242f41","#30262d","#d5e4de","#f9e5a5"];
const SCENE_SOURCE="Gastown Simulator: js/gastown-waterfront-station.js, js/gastown-waterfront-skyline.js, js/gastown-harbour-vista.js, docs/gastown-authoring.md (815fed6ac9d90b7be4afe95c3cbdf493cbf051f1); art reference pass: Vancouver Heritage Site Finder (Dominion), City of Vancouver Heritage By-law 4837 (Woodward’s W), AIBC Gastown walking tour (Water/Cambie NW corner), The Station leasing exterior references";
function resolveScene(scene,cycle=0){
 if(scene==="route")return CITY_ROUTE[((Math.max(0,Math.floor(Number(cycle)||0)))%CITY_ROUTE.length)];
 return Object.hasOwn(SCENES,scene)?scene:"latent";
}
// Non-destructive film clips live on the same integer master-cycle grid
// as audio clips. One image source at a time; gaps use the global scene.
// Route clips restart their five-location sequence from their own first cycle.
function validateFilmClips(clips,cycles){
 if(!Array.isArray(clips)||!Number.isInteger(cycles)||cycles<1||cycles>64||clips.length>64)throw Error("Invalid film timeline length.");
 const used=new Set(),ids=new Set();
 for(const c of clips){
  if(!c||!Number.isSafeInteger(c.id)||c.id<1||ids.has(c.id)||!Number.isInteger(c.start)||!Number.isInteger(c.repeats)||c.start<0||c.repeats<1||c.start+c.repeats>cycles)throw Error("Scene must fit inside the timeline.");
  if(!Object.hasOwn(SCENES,c.scene)||!Object.hasOwn(PALETTES,c.palette)||typeof c.seed!=="string"||c.seed.length>80||typeof c.caption!=="string"||c.caption.length>96)throw Error("Invalid film scene settings.");
  ids.add(c.id);
  for(let n=c.start;n<c.start+c.repeats;n++){if(used.has(n))throw Error("Visual clips cannot overlap. Move or shorten the existing scene.");used.add(n);}
 }
 return clips;
}
function filmSceneAt(clips,cycle,settings){
 const clip=clips.find(c=>cycle>=c.start&&cycle<c.start+c.repeats);
 return clip?{...settings,scene:clip.scene,palette:clip.palette,seed:clip.seed,caption:clip.caption,sceneCycle:cycle-clip.start,clip_id:clip.id}:{...settings,sceneCycle:cycle,clip_id:null};
}
function filmManifest(clips,cycles,cycleFrames,settings){
 validateFilmClips(clips,cycles);
 return {schema:1,format:settings.format,fallback:{scene:settings.scene,palette:settings.palette,seed:settings.seed,caption:settings.caption},clips:clips.map(c=>({...c})),frames:Array.from({length:cycles},(_,cycle)=>{
  const spec=filmSceneAt(clips,cycle,settings);
  return {cycle,start_frame:cycle*cycleFrames,duration_frames:cycleFrames,clip_id:spec.clip_id,scene:resolveScene(spec.scene,spec.sceneCycle),palette:spec.palette,seed:spec.seed,caption:spec.caption};
 })};
}
function formatSpec(options={}){
 const format=Object.hasOwn(FORMATS,options.format)?options.format:"portrait";
 return (resolveScene(options.scene)==="latent"?FORMATS:CITY_FORMATS)[format];
}
function sceneMotif(scene,t){
 const m=motif(t);if(resolveScene(scene)==="latent")return m;
 return {tower:"window light",tide:"reflection",signal:"signal",constellation:"streetlight",orb:"neon light",traveller:"traveller"}[m];
}
function cityColors(palette){
 if(palette==="afterimage")return CITY_COLORS;
 // Keep the brick and gold architecture readable, grade the cool ambient light.
 return CITY_COLORS.map((hex,i)=>{
  if([10,11,12,13,14,15,16,17,18,19,22,29,31].includes(i))return hex;
  const n=parseInt(hex.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;
  const tint=palette==="violet"?[42,12,54]:[-4,21,24];
  return "#"+[r,g,b].map((x,j)=>Math.round(clamp(x+tint[j],0,255)).toString(16).padStart(2,"0")).join("");
 });
}
// Work at 360x640 (portrait), coordinates in logical 180x320 design units.
// Static plates are cached as indexed pixels; only rain, water, windows and
// actors are recomposited each frame. Four cached plates fit well below 1 MiB.
const cityCache=new Map();
function citySurface(w,h,pixels){
 const S=2,W=w/S,H=h/S;
 const set=(x,y,c)=>{if(x>=0&&y>=0&&x<w&&y<h)pixels[y*w+x]=c;};
 function dot(x,y,c){set(Math.round(x*S),Math.round(y*S),c);}
 function rect(x,y,a,b,c){
  const x0=Math.max(0,Math.floor(x*S)),x1=Math.min(w,Math.ceil((x+a)*S)),y0=Math.max(0,Math.floor(y*S)),y1=Math.min(h,Math.ceil((y+b)*S));
  if(x1<=x0||y1<=y0)return;
  for(let yy=y0;yy<y1;yy++)pixels.fill(c,yy*w+x0,yy*w+x1);
 }
 function line(x0,y0,x1,y1,c,thick=.5){
  x0=Math.round(x0*S);y0=Math.round(y0*S);x1=Math.round(x1*S);y1=Math.round(y1*S);
  const dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;let err=dx+dy;const size=Math.max(1,Math.round(thick*S));
  for(let k=0;k<3000;k++){for(let yy=0;yy<size;yy++)for(let xx=0;xx<size;xx++)set(x0+xx,y0+yy,c);if(x0===x1&&y0===y1)break;const e=err*2;if(e>=dy){err+=dy;x0+=sx;}if(e<=dx){err+=dx;y0+=sy;}}
 }
 function poly(points,c){
  const p=points.map(([x,y])=>[x*S,y*S]),min=Math.max(0,Math.ceil(Math.min(...p.map(t=>t[1])))),max=Math.min(h-1,Math.floor(Math.max(...p.map(t=>t[1]))));
  for(let y=min;y<=max;y++){const xs=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y))xs.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));}xs.sort((a,b)=>a-b);
   for(let i=0;i+1<xs.length;i+=2){const a=Math.max(0,Math.ceil(xs[i])),b=Math.min(w,Math.floor(xs[i+1])+1);if(b>a)pixels.fill(c,y*w+a,y*w+b);}
  }
 }
 function ellipse(cx,cy,rx,ry,c){
  if(rx<=0||ry<=0)return;
  for(let y=Math.max(0,Math.floor((cy-ry)*S));y<Math.min(h,Math.ceil((cy+ry)*S));y++){const n=(y/S-cy)/ry,r=rx*Math.sqrt(Math.max(0,1-n*n)),a=Math.max(0,Math.ceil((cx-r)*S)),b=Math.min(w,Math.floor((cx+r)*S)+1);if(b>a)pixels.fill(c,y*w+a,y*w+b);}
 }
 function text(str,x,y,c,scale=1){
  [...String(str).toUpperCase()].forEach((letter,i)=>{const glyph=GLYPHS[letter];if(glyph)for(let row=0;row<7;row++)for(let col=0;col<5;col++)if(glyph[row*5+col]==="1")rect(x+(i*6+col)*scale,y+row*scale,scale,scale,c);});
 }
 function glow(x,y,r,c=11){
  // Ordered rings of tiny dots, not a blurred modern gradient.
  for(let yy=Math.floor(y-r);yy<=y+r;yy++)for(let xx=Math.floor(x-r);xx<=x+r;xx++){
   const d=Math.hypot(xx-x,yy-y)/r;if(d<1&&BAYER[(yy&3)*4+(xx&3)]/16<(1-d)*.46)dot(xx,yy,d<.4?c:13);
  }
 }
 return {W,H,dot,rect,line,poly,ellipse,text,glow};
}
function buildCityPlate(scene,w,h,seed){
 const pixels=new Uint8Array(w*h),d=citySurface(w,h,pixels),{W,H,dot,rect,line,poly,ellipse,text,glow}=d,r=random(hash(seed+"|city-plate|"+scene));
 const street=H*.68,skyEnd=H*.59,van=W*.51,windows=[],lights=[],steam=[];
 let record=null,ground=null;
 // Dithered midnight sky, with layered wind-driven rainclouds.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const t=clamp(y/h/.65),cloud=Math.sin(x/w*6+y/h*19)*.12+Math.sin(x/w*13-y/h*31)*.08,threshold=(BAYER[(y&3)*4+(x&3)]+.5)/16;
  pixels[y*w+x]=t+cloud>threshold+.38?3:t+cloud>threshold*.87?2:1;
 }
 for(let i=0;i<Math.floor(W*1.2);i++){const x=r()*W,y=r()*skyEnd;if(r()>.83)dot(x,y,r()>.7?8:4);}
 function mountains(base){
  const ridge=[[-.04,.29],[.09,.38],[.18,.27],[.25,.43],[.32,.36],[.42,.53],[.47,.56],[.53,.41],[.61,.33],[.70,.49],[.77,.37],[.87,.29],[.98,.40],[1.05,.32]];
  for(const [shift,col] of [[-.018,4],[.02,2]])poly([[0,base+12],...ridge.map(([x,y])=>[x*W,base-(y+shift)*H*.36]),[W,base+12]],col);
  for(let i=0;i<ridge.length-1;i++){const [x,y]=ridge[i];if(y>.4){line(x*W,base-y*H*.36,x*W+W*.024,base-y*H*.36+H*.012,8);dot(x*W+1,base-y*H*.36-1,9);}}
 }
 function brick(x,y,bw,bh,stone=false){
  rect(x,y,bw,bh,stone?17:15);
  for(let yy=y+2;yy<y+bh;yy+=3.5){line(x,yy,x+bw,yy,stone?29:14,.5);const shift=Math.round((yy-y)/3.5)%2?2:0;for(let xx=x+shift;xx<x+bw;xx+=7)line(xx,yy,xx,Math.min(y+bh,yy+3),stone?29:14,.5);}
  for(let k=0;k<bw*bh*.25;k++)dot(x+r()*bw,y+r()*bh,stone?(r()>.45?18:19):(r()>.77?16:14));
 }
 function window(x,y,ww,hh,lit=false,arch=false){
  rect(x-.8,y-.8,ww+1.6,hh+2,17);rect(x,y,ww,hh,0);
  if(arch){ellipse(x+ww/2,y,ww/2,ww/2,17);ellipse(x+ww/2,y,ww/2-.8,ww/2-.6,0);}
  if(lit){rect(x+.7,y+.8,ww-1.4,hh-1.5,12);rect(x+ww*.52,y+1,ww*.33,hh-2,11);windows.push({x:x+ww/2,y:y+hh*.43,w:ww,h:hh});}
  else{rect(x+.8,y+1,ww-1.6,hh-1.7,3);line(x+1,y+1,x+ww-1,y+hh-1,4);}
  line(x+ww/2,y,x+ww/2,y+hh,29,.6);line(x,y+hh*.47,x+ww,y+hh*.47,29,.5);rect(x-1,y+hh,ww+2,.9,19);line(x-1,y+hh+1,x+ww+1,y+hh+1,0);
 }
 function facade(x,top,bw,base,{stone=false,roof=true,floors=4,lit=.5,shop=true}={}){
  const bh=base-top;brick(x,top,bw,bh,stone);rect(x,top,bw,2,stone?19:16);rect(x,top+2,bw,1,0);rect(x+bw-2,top,bw*.035,bh,14);
  if(roof){rect(x-1,top-4,bw+2,4,20);line(x-1,top-4,x+bw+1,top-4,4);}
  const floor=(bh-(shop?17:4))/floors,cols=Math.max(2,Math.round(bw/12)),gap=bw/cols;
  for(let j=0;j<floors;j++){const yy=top+5+j*floor;line(x,yy+floor-3,x+bw,yy+floor-3,stone?19:16);
   for(let k=0;k<cols;k++)window(x+gap*k+gap*.19,yy+2,Math.max(3,gap*.57),Math.max(4,floor-7),r()<lit,j===0);
  }
  if(shop){rect(x,base-17,bw,17,0);for(let xw=x+3;xw<x+bw-3;xw+=11){rect(xw,base-14,8,11,3);rect(xw+1,base-13,6,8,r()<.65?12:4);line(xw+4,base-14,xw+4,base-3,0);rect(xw-1,base-17,9,2,19);}
   rect(x,base-19,bw,2,13);rect(x,base-17,bw,2,29);line(x,base-1,x+bw,base-1,19);
  }
 }
 function tower(x,top,bw,base,style="glass"){
  rect(x,top,bw,base-top,style==="w43"?14:2);rect(x+bw*.14,top+1,bw*.78,base-top-1,3);
  const dx=Math.max(4,bw/6),dy=Math.max(4,(base-top)/21);
  for(let yy=top+4;yy<base-2;yy+=dy){line(x+1,yy,x+bw-1,yy,style==="w43"?15:4);for(let xx=x+2;xx<x+bw-2;xx+=dx)if(r()>.62){rect(xx,yy+.8,Math.min(dx-1,3),Math.min(dy-1,2),r()>.6?12:8);windows.push({x:xx+1,y:yy+1,w:3,h:2});}}
  for(let xx=x+2;xx<x+bw-1;xx+=dx)line(xx,top+1,xx,base,style==="w43"?16:2);
  rect(x,top,bw,2,4);rect(x+bw*.32,top-4,bw*.35,4,2);
 }
 // An oblique elevation maps architectural detail to the same plane:
 // window rows, cornices and masonry no longer float on unrelated façades.
 function elevation(a,b,ta,tb,ba,bb,{floors=4,bays=5,stone=false,shop=true,shade=false}={}){
  const point=(u,v)=>[a+(b-a)*u,ta+(tb-ta)*u+v*((ba-ta)+(bb-tb-ba+ta)*u)];
  const panel=(u,v,du,dv,c)=>poly([point(u,v),point(u+du,v),point(u+du,v+dv),point(u,v+dv)],c);
  const edge=(u,v,u2,v2,c,t=.5)=>line(...point(u,v),...point(u2,v2),c,t);
  panel(0,0,1,1,stone?17:15);
  for(let j=0;j<Math.max(10,(ba-ta)/2);j++){
   const v=j/Math.max(10,(ba-ta)/2);edge(0,v,1,v,stone?29:14);
   for(let i=0;i<bays*4;i++){const u=(i+(j%2)*.5)/(bays*4);if(u<1)edge(u,v,u,Math.min(1,v+1/Math.max(10,(ba-ta)/2)),stone?29:14);}
  }
  for(let k=0;k<Math.abs(b-a)*Math.abs(ba-ta)*.17;k++){const [x,y]=point(r(),r());dot(x,y,r()>.7?(stone?18:16):14);}
  panel(0,0,1,.035,19);panel(0,.035,1,.018,29);
  const usable=shop?.76:.93,step=(usable-.08)/floors;
  for(let i=0;i<floors;i++){
   const y=.08+i*step;panel(0,y+step*.84,1,.013,stone?18:16);
   for(let j=0;j<bays;j++){
    const u=(j+.19)/bays,ww=.62/bays,hh=step*.66,lit=r()>(shade?.66:.44);
    panel(u-.023/bays,y-.008,ww+.046/bays,hh+.020,stone?19:16);
    panel(u,y,ww,hh,0);panel(u+.04/bays,y+.012,ww-.08/bays,hh-.024,lit?12:3);
    if(lit){panel(u+ww*.57,y+.012,ww*.30,hh-.024,11);const [x,y1]=point(u+ww*.4,y+hh*.45);windows.push({x,y:y1,w:2,h:2});}
    edge(u+ww*.5,y,u+ww*.5,y+hh,29);edge(u,y+hh*.5,u+ww,y+hh*.5,29);
    panel(u-.04/bays,y+hh,ww+.08/bays,.014,19);
   }
  }
  if(shop){panel(0,.76,1,.24,0);for(let j=0;j<bays;j++){const u=(j+.12)/bays,ww=.76/bays;panel(u,.80,ww,.17,3);panel(u+.04/bays,.815,ww-.08/bays,.125,r()>.22?12:4);edge(u+ww/2,.80,u+ww/2,.97,0,1);panel(u-.035/bays,.765,ww+.07/bays,.035,shade?24:13);}panel(0,.75,1,.018,19);}
  panel(0,.985,1,.015,18);
  return {point,panel,edge};
 }
 // A street runs ACROSS the frame (rather than ending in each building).
 // The far curb is a line in perspective; pavers beyond it are sidewalk.
 function pavement(y0,y1,{brickRoad=false,park=false}={}){
  const y=x=>y0+(y1-y0)*x/W;
  poly([[0,y0-14],[W,y1-14],[W,H],[0,H]],28);
  poly([[0,y0],[W,y1],[W,H],[0,H]],27);
  line(0,y0-1,W,y1-1,19,1);line(0,y0+1,W,y1+1,0,1);
  for(let j=0;j<17;j++){const f=j/17,offset=(f*f)*(H-Math.min(y0,y1));const yy0=y0+offset,yy1=y1+offset;line(0,yy0,W,yy1,brickRoad?29:28);if(brickRoad)for(let x=(j%2)*3;x<W;x+=7+f*9)line(x,y(x)+offset,x+2,y(x)+offset+Math.max(1,f*5),29);}
  for(let i=0;i<470;i++){const x=r()*W,yy=y(x)-12+r()*(H-y(x)+12),len=.5+r()*4;line(x,yy,x+len,yy,r()>.82?4:23,.5);}
  if(park){poly([[0,H*.87],[W*.38,H*.91],[W*.56,H],[0,H]],24);line(0,H*.865,W*.39,H*.90,18,1);}
  ground={y0,y1,car:!brickRoad};
 }
 function globeLamp(x,base,hgt){
  const y=base-hgt;
  line(x,base,x,y+3,0,1.7);rect(x-1.3,base-4,2.6,4,0);
  line(x-5,y+6,x+5,y+6,0,1);
  for(const [dx,dy] of [[-5,0],[0,-4],[5,0]]){line(x+dx,y+6,x+dx,y+dy,0,1);ellipse(x+dx,y+dy,2.6,2.7,19);ellipse(x+dx,y+dy-.4,2,2,31);glow(x+dx,y+dy,6);}
  lights.push({x,y,r:5});
 }
 function lamp(x,base,hgt){
  const y=base-hgt;line(x,base,x,y+4,0,1.6);line(x+.5,base,x+.5,y+4,4,.5);
  poly([[x-3,y+2],[x+3,y+2],[x+2,y-2],[x-2,y-2]],0);rect(x-1.9,y-1.1,3.8,2.7,11);rect(x-.7,y-1,1.6,1.8,31);line(x-3,y-1,x,y-4,0);line(x,y-4,x+3,y-1,0);
  glow(x,y,10);lights.push({x,y,r:4});rect(x-2,base-2,4,2,0);
 }
 function water(y){
  rect(0,y,W,H-y,5);
  for(let yy=y;yy<H;yy+=.5){const z=(yy-y)/(H-y);for(let xx=0;xx<W;xx+=.5){const wave=Math.sin(xx*.14+yy*.61)*.18+Math.sin(xx*.31-yy*.4)*.12;
   if((BAYER[(Math.round(yy*2)&3)*4+(Math.round(xx*2)&3)]+.5)/16<.2+z*.2+wave)dot(xx,yy,z>.5?3:6);
  }}
  for(let k=0;k<240;k++){const yy=y+r()*(H-y),xx=r()*W;line(xx,yy,xx+1+r()*10,yy,r()>.8?7:4,.5);}
 }
 function sails(x,y,bw){
  rect(x-2,y+1,bw+8,8,2);rect(x-2,y+6,bw+8,2,8);
  for(let i=0;i<5;i++){const a=x+i*bw/5,b=bw/5;poly([[a,y],[a+b*.26,y-15-i*.5],[a+b*.65,y-4],[a+b*.98,y]],30);poly([[a+b*.27,y-15-i*.5],[a+b*.65,y-4],[a+b*.98,y],[a+b*.56,y]],8);line(a+b*.26,y-15-i*.5,a,y,31);}
  for(let q=0;q<6;q++)rect(x+q*bw/6,y+3,bw/12,1,11);
 }
 if(scene==="window"){
  // Fictional portrait, not a depiction of the user's actual home. Keep a
  // single intimate shot: warm amber light, over-ear headphones, blue-tipped
  // shoulder-length hair, turntable and coffee behind rain-soaked glass.
  const close=H>W,base=H*.82,wx=close?-W*.045:W*.10,ww=close?W*1.09:W*.80,wh=Math.min(H*.60,ww*.79),wy=H*.47-wh/2,table=wy+wh*.78,U=Math.min(ww/130,wh/68);
  const y0=Math.max(2,wy-wh*.36);
  brick(-8,y0,W+16,base-y0,false);
  for(let y=y0+2;y<base;y+=3.5)for(let x=0;x<W;x+=7)if(r()<.62)rect(x+1,y+.7,5,2,Math.abs(x-W*.5)>W*.37?20:14);
  rect(wx-6,wy-7,ww+12,wh+14,0);rect(wx-3,wy-4,ww+6,wh+8,18);
  rect(wx,wy,ww,wh,29);
  // Layered curtains, warm interior wallpaper and shelves of LP sleeves.
  poly([[wx,wy],[wx+ww*.17,wy],[wx+ww*.11,table],[wx,table]],14);
  for(let i=0;i<5;i++)line(wx+ww*.025*i,wy,wx+ww*.012*i,table,15);
  rect(wx+ww*.80,wy+wh*.12,ww*.17,wh*.50,14);
  for(let i=0;i<22;i++){const x=wx+ww*.17+(i%7)*ww*.088,y=wy+wh*.10+Math.floor(i/7)*wh*.19;line(x,y,x,y+wh*.10,17,.5);}
  for(let j=0;j<2;j++){const sy=wy+wh*(.32+j*.24);rect(wx+ww*.80,sy,ww*.18,1.3,13);for(let i=0;i<7;i++){const x=wx+ww*.81+i*ww*.022;rect(x,sy-wh*.15,ww*.016,wh*.15,[17,4,23,16,19,24,13][i]);}}
  const lx=wx+ww*.24,ly=wy+wh*.35;
  // Dithered lamplight is restricted to the room.
  for(let k=0;k<550;k++){const ang=r()*TAU,rr=r()*r()*wh*.52,x=lx+Math.cos(ang)*rr,y=ly+Math.sin(ang)*rr;if(x>wx+2&&x<wx+ww-2&&y>wy+2&&y<table-1)dot(x,y,k%8?13:12);}
  poly([[lx-7*U,ly+2*U],[lx-4*U,ly-8*U],[lx+4*U,ly-8*U],[lx+7*U,ly+2*U]],11);
  rect(lx-3*U,ly-7*U,5*U,7*U,31);line(lx,ly+2*U,lx,table,18,1.1*U);rect(lx-3*U,table-1,6*U,1,17);lights.push({x:lx,y:ly-3*U,r:5});
  // The musician is intentionally stylised rather than a photoreal likeness.
  const ax=wx+ww*.67,ay=table-34*U;
  poly([[ax-8*U,ay+4*U],[ax+7*U,ay],[ax+15*U,ay+17*U],[ax+12*U,table],[ax-8*U,table],[ax-12*U,ay+14*U]],0);
  ellipse(ax,ay,10*U,14*U,0);
  poly([[ax-7*U,ay+2*U],[ax-5*U,ay+13*U],[ax-8*U,ay+22*U],[ax-16*U,table],[ax+15*U,table],[ax+8*U,ay+18*U],[ax+3*U,ay+12*U],[ax+3*U,ay+5*U]],3);
  // Hair silhouette and indigo / cyan ends catch the window light.
  poly([[ax+5*U,ay-8*U],[ax+10*U,ay-3*U],[ax+10*U,ay+10*U],[ax+14*U,ay+17*U],[ax+10*U,ay+21*U],[ax+3*U,ay+15*U],[ax,ay+4*U]],0);
  poly([[ax+4*U,ay+10*U],[ax+9*U,ay+12*U],[ax+13*U,ay+17*U],[ax+9*U,ay+20*U],[ax+3*U,ay+15*U]],4);
  line(ax+7*U,ay+13*U,ax+10*U,ay+18*U,7,1.1*U);line(ax+5*U,ay+14*U,ax+7*U,ay+18*U,8,.6*U);line(ax+10*U,ay+13*U,ax+12*U,ay+17*U,7,.85*U);
  line(ax+2*U,ay+11*U,ax+5*U,ay+16*U,4,.65*U);
  // Profile facing left, lip/nose contours, warm cheek and neck.
  poly([[ax-5*U,ay-9*U],[ax-9*U,ay-5*U],[ax-9*U,ay-1*U],[ax-12*U,ay+2*U],[ax-9*U,ay+3*U],[ax-9*U,ay+7*U],[ax-5*U,ay+10*U],[ax-2*U,ay+9*U],[ax-2*U,ay+13*U],[ax+2*U,ay+12*U],[ax+1*U,ay+6*U],[ax+4*U,ay-3*U]],12);
  poly([[ax-8*U,ay-5*U],[ax-9*U,ay-1*U],[ax-11*U,ay+2*U],[ax-8*U,ay+3*U],[ax-7*U,ay+6*U],[ax-4*U,ay+6*U],[ax-4*U,ay-2*U]],11);
  line(ax-9*U,ay-.4*U,ax-6.5*U,ay+.1*U,29,.65*U);line(ax-9*U,ay+4.5*U,ax-7.5*U,ay+4.5*U,13);
  poly([[ax-10*U,ay-6*U],[ax-8*U,ay-11*U],[ax,ay-13*U],[ax+6*U,ay-9*U],[ax+6*U,ay+2*U],[ax+1*U,ay+1*U],[ax-4*U,ay-6*U]],0);
  line(ax-8*U,ay-10*U,ax+1*U,ay-12*U,4,1.2*U);
  // Over-ear headphones: arched headband, padded cup, cable to the deck.
  for(let i=0;i<12;i++){const a=Math.PI+i*Math.PI/12,b=Math.PI+(i+1)*Math.PI/12;line(ax+Math.cos(a)*9.2*U,ay+Math.sin(a)*14.4*U,ax+Math.cos(b)*9.2*U,ay+Math.sin(b)*14.4*U,18,1.7*U);}
  ellipse(ax+3.8*U,ay+1*U,4.4*U,6*U,0);ellipse(ax+3.8*U,ay+1*U,3.1*U,4.6*U,4);ellipse(ax+3.5*U,ay+.6*U,1.8*U,3*U,8);
  line(ax+4*U,ay+7*U,ax+4*U,ay+16*U,0,1);line(ax+4*U,ay+16*U,ax-3*U,table,0,1);
  // Hand resting on desk, turntable with readable platter and tone arm.
  line(ax-7*U,ay+19*U,ax-17*U,table-3*U,3,4*U);ellipse(ax-18*U,table-3*U,4*U,1.7*U,12);
  rect(wx+2,table,ww-4,4*U,13);rect(wx+2,table+4*U,ww-4,2*U,14);line(wx+2,table,wx+ww-2,table,12);
  const rx=wx+ww*.29,ry=table-6*U,rr=12*U;
  poly([[rx-17*U,ry-7*U],[rx+16*U,ry-7*U],[rx+20*U,ry+6*U],[rx-19*U,ry+6*U]],17);
  rect(rx-19*U,ry+6*U,39*U,2*U,0);ellipse(rx,ry,rr+1*U,5.4*U,18);ellipse(rx,ry,rr,4.8*U,0);
  for(let i=0;i<3;i++)ellipse(rx,ry,rr-(i+1)*2.1*U,4.2*U-i*.85*U,i%2?0:3);
  ellipse(rx,ry,3.3*U,1.65*U,13);dot(rx,ry,31);
  ellipse(rx+13*U,ry-4*U,1.8*U,1.4*U,19);line(rx+13*U,ry-4*U,rx+12*U,ry+1*U,30,1);line(rx+12*U,ry+1*U,rx+7*U,ry+1.8*U,30,1);rect(rx+6*U,ry+1.1*U,2.5*U,1.2*U,29);
  record={x:rx,y:ry,rx:rr-1.5*U,ry:3.7*U};
  // Mug (including coffee surface and handle), close to the listener.
  const cx=wx+ww*.49,cy=table-4*U;ellipse(cx+3.2*U,cy,2.6*U,2.6*U,19);ellipse(cx+3.2*U,cy,1.3*U,1.5*U,29);rect(cx-3*U,cy-3*U,6*U,6*U,19);ellipse(cx,cy-3*U,3*U,1.3*U,31);ellipse(cx,cy-3*U,2.3*U,.8*U,14);rect(cx-2*U,cy-1*U,1*U,3*U,31);steam.push({x:cx,y:cy-4*U,small:true});
  // Thin frame, no horizontal mullion cutting through face or record.
  rect(wx,wy,ww,2,0);rect(wx,wy+wh-2,ww,2,0);rect(wx,wy,2,wh,0);rect(wx+ww-2,wy,2,wh,0);
  rect(wx-5,wy+wh,ww+10,4,19);rect(wx-4,wy+wh+4,ww+8,3,29);
  poly([[0,base],[W,base-3],[W,H],[0,H]],27);for(let i=0;i<300;i++){const x=r()*W,y=base+r()*(H-base);line(x,y,x+1+r()*5,y,r()>.8?4:23);}
  poly([[0,0],[W,0],[W,y0-3],[0,y0+2]],0);line(0,y0+2,W,y0-3,4,1.5);
 }else if(scene==="harbour"){
  mountains(H*.38);ellipse(W*.71,H*.19,14,14,11);ellipse(W*.73,H*.185,12.7,12.7,2);
  const base=H*.52;water(base+8);
  for(let k=0;k<13;k++){const x=W*.03+k*W*.075,bw=W*.06,top=base-12-r()*45;if(k===7){tower(x,top-18,bw,base);ellipse(x+bw*.5,top-21,bw*.8,3,8);rect(x+bw*.1,top-21,bw*.8,2,11);line(x+bw*.5,top-25,x+bw*.5,top-31,11);}else tower(x,top,bw,base);}
  rect(0,base,W,10,2);sails(W*.21,base-2,W*.57);
  const quay=H*.9;poly([[0,quay-9],[W,quay+5],[W,H],[0,H]],0);line(0,quay-9,W,quay+5,4,2);
  line(0,quay-22,W,quay-9,0,2);line(0,quay-20,W,quay-7,7,.5);
  for(let k=0;k<9;k++){const x=k*W/8,y=quay-22+k*14/8;line(x,y,x,y+19,0,1.5);}
  lamp(W*.15,quay-4,40);
 }else{
  const base=H*.68, unit=Math.min(H/180,W/180);
  // Low-contrast, irregular back streets rather than generic skyline across
  // every road. All foreground architecture uses scene-specific geometry.
  for(let k=0;k<7;k++){const x=W*.03+k*W*.16,bw=W*.10;const top=base-24*unit-r()*H*.20;tower(x,top,bw,base);}
  if(scene==="waterfront"){
   // Looking north across West Cordova. Long horizontal tripartite façade:
   // eight tall columns centrally grouped, smaller upper sashes, wings and
   // three closely spaced domed entrances, not arches on a second storey.
   const close=H>W,x=close?-W*.34:W*.035,bw=close?W*1.49:W*.69,bot=base-9*unit,top=bot-Math.min(H*.42,bw*.37),bh=bot-top;
   brick(x,top,bw,bh);
   rect(x-1,top-3*unit,bw+2,3*unit,19);rect(x,top-1.5*unit,bw,1,18);
   for(let u=x+1;u<x+bw-1;u+=3.7*unit)rect(u,top-5*unit,1.2*unit,2.4*unit,18);
   rect(x-1,top-5.5*unit,bw+2,1,19);
   const mid=x+bw*.5,central=bw*.49,cl=mid-central/2,cr=mid+central/2;
   rect(cl-2*unit,top+bh*.24,central+4*unit,bh*.12,19);rect(cl-2*unit,top+bh*.36,central+4*unit,1.4*unit,18);
   const letters="CANADIAN PACIFIC RAILWAY",font=Math.min(.72*unit,(central-2)/(letters.length*6));
   text(letters,mid-letters.length*3*font,top+bh*.28,29,font);
   for(let i=0;i<17;i++){const ww=bw/17*.62,xx=x+bw*(i+.19)/17;window(xx,top+bh*.055,ww,bh*.13,r()>.55,false);}
   for(let i=0;i<7;i++){const g=central/7;window(cl+g*(i+.18),top+bh*.43,g*.62,bh*.48,r()>.2,true);}
   for(let i=0;i<8;i++){const xx=cl+central*i/7,cw=central/7*.17;rect(xx-cw/2,top+bh*.38,cw,bh*.56,19);rect(xx-cw/2,top+bh*.39,cw*.36,bh*.53,18);rect(xx-cw,top+bh*.37,cw*2,1.6*unit,19);ellipse(xx-cw*.55,top+bh*.39,cw*.43,.7*unit,18);ellipse(xx+cw*.55,top+bh*.39,cw*.43,.7*unit,18);rect(xx-cw,bot-2*unit,cw*2,2*unit,18);}
   for(const [lo,hi] of [[x,cl-3*unit],[cr+3*unit,x+bw]]){let n=4,g=(hi-lo)/n;for(let i=0;i<n;i++){const xx=lo+g*(i+.17);window(xx,top+bh*.44,g*.64,bh*.43,r()>.35,true);}}
   for(let i=0;i<3;i++){const xx=mid+(i-1)*central*.26,cw=central*.21;rect(xx-cw*.32,bot-bh*.32,cw*.64,bh*.31,0);ellipse(xx,bot-bh*.25,cw*.5,bh*.105,0);rect(xx-cw*.5,bot-bh*.25,cw,bh*.055,0);line(xx-cw*.48,bot-bh*.19,xx+cw*.48,bot-bh*.19,18);const f=Math.min(.47*unit,cw/67);text("THE STATION",xx-33*f,bot-bh*.247,30,f);}
   // Station East surface lot and The Landing, east of the station.
   const gx=x+bw+2*unit,lx=W*.86;if(!close){rect(gx,bot-2*unit,lx-gx,3*unit,17);for(let i=0;i<5;i++)line(gx+i*(lx-gx)/5,bot-11*unit,gx+i*(lx-gx)/5,bot,4,1);line(gx,bot-10*unit,lx,bot-10*unit,4);
   facade(lx,bot-Math.min(H*.36,W*.15),W*.18,bot,{stone:true,floors:6,lit:.37,shop:false});}
   pavement(base+3*unit,base+8*unit);line(0,base-12*unit,W,base-12*unit,18,1);
   lamp(W*.14,base-1*unit,34*unit);lamp(W*.80,base+2*unit,30*unit);
   // Across-Cordova road markings and pedestrian crossing, not harbour sails.
   for(let j=0;j<5;j++){const yy=base+20*unit+j*4*unit;poly([[W*.73,yy],[W*.79,yy+1],[W*.79,yy+2.4*unit],[W*.73,yy+1.4*unit]],18);}
   ground.car=true;
  }else if(scene==="gastown"){
   // View from across Water toward NW corner at Cambie. The long row
   // recedes to the left (west), turns north behind the clock at the right.
   const corner=W*.70,foot=base+5*unit,westBase=base-10*unit,top=foot-Math.min(H*.53,W*.53);
   elevation(-W*.08,W*.22,top+24*unit,top+20*unit,westBase-5*unit,westBase,{floors:4,bays:6,stone:true,shade:true});
   elevation(W*.22,W*.44,top+20*unit,top+6*unit,westBase,foot-4*unit,{floors:4,bays:4});
   const cornerFront=elevation(W*.44,corner,top+6*unit,top,foot-4*unit,foot,{floors:4,bays:5});
   const cornerSide=elevation(corner,W*1.12,top,top+18*unit,foot,foot-18*unit,{floors:4,bays:7,shade:true});
   for(const plane of [cornerFront,cornerSide]){
    plane.panel(0,.034,1,.015,18);plane.panel(0,.69,1,.018,19);plane.panel(0,.75,1,.023,19);
    // Slightly projecting awnings and elaborate upper masonry band.
    for(let i=0;i<5;i++){plane.panel((i+.06)/5,.78,.18,.048,i%2?24:13);plane.edge((i+.06)/5,.828,(i+.96)/5,.828,0,1.3*unit);}
   }
   for(let j=0;j<8;j++){const [px,py]=cornerFront.point((j+.5)/8,.061);rect(px-1.1*unit,py,2.2*unit,1.3*unit,18); }
   // A strand of tiny warm bulbs over Water and a dark street tree.
   const stringY=foot-45*unit;
   for(let j=0;j<29;j++){const f=j/28,xx=W*.05+W*.54*f,yy=stringY+Math.sin(f*Math.PI)*7*unit-5*unit*f;dot(xx,yy,11);if(j<28){const g=(j+1)/28;line(xx,yy,W*.05+W*.54*g,stringY+Math.sin(g*Math.PI)*7*unit-5*unit*g,29);}}
   const tx=W*.10,ty=base-5*unit;line(tx,ty,tx-1*unit,ty-49*unit,0,2*unit);
   for(let j=0;j<5;j++){const off=(j%2?1:-1)*(7+j*1.2)*unit;line(tx,ty-(20+j*5)*unit,tx+off,ty-(36+j*6)*unit,0,1.2*unit);line(tx+off,ty-(36+j*6)*unit,tx+off*1.4,ty-(43+j*6)*unit,0,.65*unit);}

   line(corner,top,corner,foot,19,1.4*unit);
   // Sidewalk pavers are clearly separated from roadway. Corner apron
   // extends toward camera and the clock's plinth rests inside it.
   pavement(base+1*unit,base+19*unit,{brickRoad:true});
   const x=W*.69,y=base+10*unit,hh=Math.min(H*.46,W*.43),cw=hh*.21,ct=y-hh;
   poly([[x-13*unit,y+2*unit],[x+15*unit,y+4*unit],[x+20*unit,y-3*unit],[x-9*unit,y-7*unit]],28);
   line(x-13*unit,y+2*unit,x+15*unit,y+4*unit,18,1);
   // Cast-iron stepped plinth, brass frame, glazed mechanical chamber,
   // four-faced head (two visible faces), red-brass trim and five whistles.
   rect(x-cw*.78,y-5*unit,cw*1.34,5*unit,0);poly([[x+cw*.56,y-5*unit],[x+cw*.83,y-7*unit],[x+cw*.83,y-1*unit],[x+cw*.56,y]],29);
   rect(x-cw*.66,y-7*unit,cw*1.2,2*unit,18);rect(x-cw*.50,ct+cw*1.15,cw,y-ct-cw*1.15-7*unit,24);
   poly([[x+cw*.50,ct+cw*1.15],[x+cw*.79,ct+cw*.95],[x+cw*.79,y-8*unit],[x+cw*.50,y-7*unit]],0);
   rect(x-cw*.36,ct+cw*1.65,cw*.72,y-ct-cw*1.65-10*unit,0);
   rect(x-cw*.27,ct+cw*1.76,cw*.54,y-ct-cw*1.76-11*unit,3);
   line(x-cw*.21,ct+cw*1.8,x-cw*.21,y-14*unit,18,1);line(x+cw*.15,ct+cw*1.8,x+cw*.15,y-14*unit,18,.75);
   for(let i=0;i<4;i++)ellipse(x-cw*.02,ct+cw*(1.95+i*.29),cw*.10,cw*.11,12);
   ellipse(x+cw*.12,y-16*unit,cw*.16,cw*.10,19);line(x+cw*.12,ct+cw*2.2,x+cw*.12,y-16*unit,19);
   rect(x-cw*.61,ct+cw*1.24,cw*1.22,2*unit,18);
   line(x-cw*.48,ct+cw*1.49,x-cw*.48,y-8*unit,19,.6);line(x+cw*.47,ct+cw*1.49,x+cw*.47,y-8*unit,18,.6);
   rect(x-cw*.70,ct,cw*1.4,cw*1.21,24);
   poly([[x+cw*.70,ct],[x+cw*.99,ct-cw*.20],[x+cw*.99,ct+cw],[x+cw*.70,ct+cw*1.21]],0);
   function dial(dx,dy,rx,ry){ellipse(dx,dy,rx,ry,18);ellipse(dx,dy,rx*.87,ry*.87,31);for(let i=0;i<12;i++){const a=i*TAU/12;line(dx+Math.sin(a)*rx*.68,dy+Math.cos(a)*ry*.68,dx+Math.sin(a)*rx*.82,dy+Math.cos(a)*ry*.82,29);}line(dx,dy,dx-rx*.42,dy-ry*.4,29,1);line(dx,dy,dx+rx*.56,dy-ry*.05,29);dot(dx,dy,29);}
   dial(x,ct+cw*.56,cw*.50,cw*.50);dial(x+cw*.84,ct+cw*.49,cw*.135,cw*.39);
   poly([[x-cw*.82,ct],[x-cw*.57,ct-4*unit],[x+cw*.65,ct-4*unit],[x+cw*1.02,ct-cw*.20],[x+cw*.70,ct+1*unit]],0);line(x-cw*.8,ct,x+cw*.65,ct,19);
   for(let i=0;i<5;i++){const px=x+cw*(i-2)*.28,ph=(i===2?6:3.5)*unit;rect(px-.7*unit,ct-4*unit-ph,1.4*unit,ph,18);rect(px-1.1*unit,ct-4*unit-ph,2.2*unit,1*unit,19);}
   for(const dx of [-.60,.60]){ellipse(x+cw*dx,ct+cw*.15,1.2*unit,1.1*unit,18);ellipse(x+cw*dx,ct+cw*1.02,1.2*unit,1.1*unit,18);}
   steam.push({x,y:ct-10*unit});lights.push({x,y:ct+cw*.56,r:5});
   // Named intersection sign, multi-globe heritage lamps, bollards.
   const sx=corner+W*.12,sy=foot-22*unit;line(sx,foot+4*unit,sx,sy,0,1.3*unit);rect(sx-16*unit,sy,20*unit,4*unit,24);rect(sx-7*unit,sy-5*unit,20*unit,4*unit,24);text("WATER",sx-15*unit,sy+.4*unit,30,.46*unit);text("CAMBIE",sx-6*unit,sy-4.6*unit,30,.46*unit);
   globeLamp(W*.21,base-1*unit,35*unit);globeLamp(W*.39,base+1*unit,43*unit);
   for(const f of [.48,.54,.60,.83]){const xx=W*f,yy=base+1*unit+(18*unit)*f;line(xx,yy,xx,yy-5*unit,0,1.1*unit);ellipse(xx,yy-5*unit,1.2*unit,1*unit,18);}
  }else{
   // Looking north from Victory Square: west (Dominion) on the left and
   // Woodward's at Abbott on the right. The W is on the low heritage
   // block, NOT on the 43-storey residential tower behind it.
   const bx=W*.69,bw=W*.19,bt=H*.07,bb=base-7*unit;
   poly([[bx,bt+7*unit],[bx+bw*.73,bt],[bx+bw,bt+5*unit],[bx+bw,bb],[bx,bb]],2);
   poly([[bx,bt+7*unit],[bx+bw*.73,bt],[bx+bw*.73,bb],[bx,bb]],3);
   poly([[bx+bw*.73,bt],[bx+bw,bt+5*unit],[bx+bw,bb],[bx+bw*.73,bb]],4);
   for(let j=0;j<35;j++){const f=j/35,y=bt+6*unit+(bb-bt-6*unit)*f,y2=bt+(bb-bt)*f;line(bx,y,bx+bw*.73,y2,j%3===0?19:8,.5);line(bx+bw*.73,y2,bx+bw, y2+4*unit*(1-f),8);for(let i=0;i<5;i++)if(r()>.65){const xx=bx+(i+.2)*bw*.14;rect(xx,y+(y2-y)*(i+.2)/5,Math.max(1,bw*.08),1.3*unit,r()>.5?11:8);}}
   for(let i=0;i<6;i++){const xx=bx+bw*i*.146;line(xx,bt+7*unit*(1-i/5),xx,bb,i===0||i===5?13:16,i===0||i===5?1.8*unit:.7*unit);}
   for(let j=0;j<5;j++)line(bx+bw*.73+j*bw*.054,bt+j*.9*unit,bx+bw*.73+j*bw*.054,bb,15,.6);
   line(bx,bt+7*unit,bx+bw*.73,bt,26,1.5*unit);
   // Dominion's genuinely tall thirteen-storey red/cream corner tower.
   const dx=W*.06,db=W*.23,dy=base-Math.min(H*.51,W*.66),dBase=base-8*unit;
   const f1=elevation(dx,dx+db*.78,dy+4*unit,dy,dBase-3*unit,dBase,{floors:10,bays:4,stone:false,shop:false});
   elevation(dx+db*.78,dx+db,dy,dy+3*unit,dBase,dBase-3*unit,{floors:10,bays:2,shade:true,shop:false});
   for(let j=0;j<5;j++)f1.edge(j/5,.07,j/5,.93,18,1.2*unit);
   rect(dx-1,dy-2*unit,db+2,3*unit,19);poly([[dx-1,dy-3*unit],[dx+db*.07,dy-10*unit],[dx+db*.19,dy-19*unit],[dx+db*.70,dy-21*unit],[dx+db*.94,dy-12*unit],[dx+db+1,dy-3*unit]],24);
   line(dx+db*.19,dy-19*unit,dx+db*.70,dy-21*unit,26,1.3*unit);
   for(let j=0;j<5;j++)window(dx+db*(.12+j*.145),dy-12*unit,db*.08,7*unit,r()>.3,true);
   // Flack-like connecting heritage block, and original 1903/08
   // Woodward's frontage at Hastings/Abbott with tall piers and cornice.
   elevation(W*.30,W*.50,base-48*unit,base-47*unit,base-9*unit,base-7*unit,{floors:4,bays:4,stone:true});
   const wx=W*.52,wr=W*.85,wt=base-42*unit;
   const wood=elevation(wx,wr,wt+1*unit,wt,base-7*unit,base-5*unit,{floors:4,bays:6});
   wood.panel(0,.01,1,.045,19);for(let i=0;i<7;i++)wood.edge(i/6,.05,i/6,.74,16,1.2*unit);
   const [wxText,wyText]=wood.point(.04,.06);text("WOODWARD'S",wxText,wyText,19,Math.min(.55*unit,(wr-wx)/70));
   elevation(wr,W*.97,wt,wt+4*unit,base-5*unit,base-9*unit,{floors:4,bays:3,shade:true});
   const sx=wx+(wr-wx)*.30,sy=wt-12*unit,sw=8*unit;
   // Eight-level open A-frame lattice and luminous red W, no halo disc.
   line(sx-sw,wt,sx-sw*.43,sy-19*unit,16,1.2*unit);line(sx+sw,wt,sx+sw*.43,sy-19*unit,16,1.2*unit);
   for(let j=0;j<8;j++){const t=j/8,yy=wt-(wt-sy+19*unit)*t,z=sw*(1-t*.57),z2=sw*(1-(j+1)/8*.57),yy2=wt-(wt-sy+19*unit)*(j+1)/8;line(sx-z,yy,sx+z,yy,16);line(sx-z,yy,sx+z2,yy2,16);line(sx+z,yy,sx-z2,yy2,16);}
   const pts=[[-7,-25],[-3.7,-15],[0,-21],[3.7,-15],[7,-25]].map(([x,y])=>[sx+x*unit,sy+y*unit]);
   for(let i=0;i<4;i++){line(...pts[i],...pts[i+1],13,3.4*unit);line(...pts[i],...pts[i+1],22,1.8*unit);line(...pts[i],...pts[i+1],22,.5*unit);}
   lights.push({x:sx,y:sy-19*unit,r:6});
   pavement(base+1*unit,base+4*unit,{park:true});
   // Overhead trolley wires, Victory Square foreground park edge.
   line(0,base-40*unit,W,base-21*unit,0);line(0,base-37*unit,W,base-18*unit,0);
   globeLamp(W*.34,base-1*unit,38*unit);lamp(W*.90,base+1*unit,33*unit);
   const sig=W*.94,sigy=base-23*unit;line(sig,base,sig,sigy,0,1);rect(sig-17*unit,sigy,19*unit,3.5*unit,24);text("ABBOTT",sig-16*unit,sigy+.4*unit,30,.41*unit);
   for(const f of [.02,.16]){const xx=W*f,yy=H*.91;line(xx,yy,xx+2*unit,yy-48*unit,0,3*unit);for(let j=0;j<5;j++)line(xx+2*unit,yy-(30+j*4)*unit,xx+(j%2?-1:1)*(8+j*2)*unit,yy-(44+j*5)*unit,0,1.3*unit);}
  }
 }
 // Additional deep-shadow framing and subdued coloured grit in the street.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const off=Math.min(x,w-x-1)/w,edge=clamp((.065-off)*7)+clamp((y/h-.93)*2);
  if(edge>0&&BAYER[(y&3)*4+(x&3)]/16<edge*.65&&pixels[y*w+x]!==10&&pixels[y*w+x]!==31)pixels[y*w+x]=0;
 }
 return {pixels,windows,lights,steam,street,scene,record,ground};
}
function makeCityScene(options,scene){
 const [w,h,scale]=formatSpec(options),seed=String(options.seed||"TOAST").slice(0,80),palette=Object.hasOwn(PALETTES,options.palette)?options.palette:"afterimage",colors=cityColors(palette),key=scene+"|"+w+"|"+h+"|"+seed;
 let plate=cityCache.get(key);
 if(!plate){plate=buildCityPlate(scene,w,h,seed);cityCache.set(key,plate);while(cityCache.size>4)cityCache.delete(cityCache.keys().next().value);}
 const pixels=plate.pixels.slice(),d=citySurface(w,h,pixels),{W,H,dot,rect,line,poly,ellipse,text,glow}=d,animated=Number.isFinite(options.time),time=animated?Math.max(0,options.time):0,street=plate.street;
 const r=random(hash(seed+"|city-motion|"+scene)),tracks=(Array.isArray(options.tracks)?options.tracks:[]).slice(0,100).sort((a,b)=>String(a.id).localeCompare(String(b.id))),descriptors=[];
 function reflection(x,base,length,energy,color){
  for(let k=0;k<Math.round(length*1.1);k++){const y=base+k*.9,drift=Math.sin(k*.75+time*1.15)*3,spread=.5+k*.09;if(y<H&&Math.sin(k*5.4+time*.7)>.0)line(x+drift-spread*energy,y,x+drift+spread*energy,y,color,.5);}
 }
 function umbrella(x,y,s,light,beat=0){
  // Foreground silhouette, wet umbrella, flowing coat and a warm window-like light.
  const sway=animated?Math.sin(time*1.4+x)*s*.6:0;
  ellipse(x,y-18*s,8*s,3*s,0);poly([[x-8*s,y-18*s],[x-5*s,y-22*s],[x,y-24*s],[x+5*s,y-22*s],[x+8*s,y-18*s]],2);
  line(x-7*s,y-18*s,x+6*s,y-18*s,4);line(x,y-18*s,x,y-7*s,0,1);
  ellipse(x-1*s,y-14*s,1.8*s,2*s,0);poly([[x-2*s,y-12*s],[x+1*s,y-12*s],[x+3*s+sway,y-4*s],[x-4*s+sway,y-4*s]],0);
  line(x-2*s,y-4*s,x-3*s,y,0,1.2);line(x+1*s,y-4*s,x+2*s,y,0,1.2);
  line(x+1*s,y-12*s,x+4*s,y-10*s,4);rect(x+4*s,y-11*s,1.2*s,2*s,light?11:6);
  if(light&&beat>.06)glow(x+4*s,y-10*s,4*s+beat*2,11);
 }
 // Ambient weather, steam and moving harbour traffic are independent of the mix.
 if(scene==="harbour"){
  const base=H*.52+22,shipX=((time*5+W*.16)%(W+40))-20;rect(shipX,base-5,21,5,0);rect(shipX+3,base-10,15,6,30);rect(shipX+4,base-9,12,2,3);rect(shipX+5,base-10,4,1,11);line(shipX-4,base+1,shipX+3,base+1,8);
  for(let k=0;k<110;k++){const x=r()*W,y=base+r()*(H*.87-base),shift=animated?Math.sin(k+time*1.5)*3:0;line(x+shift,y,x+shift+1+r()*4,y,r()>.7?7:4);}
  for(const l of plate.lights)reflection(l.x,H*.61,H*.18,.7,12);
 }else{
  for(let k=0;k<138;k++){const x=(r()*W+time*7*(1+k%3*.15))%W,y=(r()*H+time*(23+k%5*9))%H;line(x,y,x-1.1,y+2.5,r()>.77?8:4,.5);}
  for(const a of plate.steam)for(let k=0;k<38;k++){
   const phase=(r()+time*.18)%1,xx=a.x+Math.sin(phase*6.5+k)*phase*8,yy=a.y-phase*25;const color=phase<.25?30:phase<.6?8:4;
   if(r()>.16)ellipse(a.small?a.x+(xx-a.x)*.3:xx,a.small?a.y-(a.y-yy)*.35:yy,.35+phase*(a.small?.55:1.4),.6+phase*(a.small?.7:1.6),color);
  }
  for(const l of plate.lights)reflection(l.x,Math.max(street+8,l.y+42),H*.20,.55,12);
  if(plate.ground?.car){const x=((time*13+W*.12)%(W+35))-17,y=plate.ground.y0+(plate.ground.y1-plate.ground.y0)*clamp(x/W)+H*.12;rect(x-7,y-3,14,3,0);rect(x-4,y-6,8,3,3);rect(x-7,y,1.5,.8,22);rect(x+6,y,1.5,.8,11);line(x+8,y+1,x+12,y+2,12);}
  if(plate.record){
   const a=plate.record,theta=time*2.7;
   // Small rotating reflections on the vinyl; preserve the tonearm and mug.
   for(let i=0;i<4;i++){const t=theta+i*.06;dot(a.x+Math.cos(t)*a.rx,a.y+Math.sin(t)*a.ry,8);}
  }
 }
 const frontY=scene==="harbour"?H*.91:H*.94;if(scene!=="window")umbrella(W*.18,frontY,Math.min(1.75,H/180),true,.25);
 for(const t of tracks){
  const id=String(t.id),q=random(hash(seed+"|"+scene+"|"+id)),type=sceneMotif(scene,t),amp=clamp((t.features?.rms||0)*3.6*(.35+.65*clamp(t.weight??1))),beat=animated?pulseAt(t,options.phase):0,faint=t.muted||t.weight===0;
  const x=W*(.08+.84*q()),y=H*(.27+.37*q());descriptors.push({id,type,x:Math.round(x*2),y:Math.round(y*2),amplitude:round(amp)});
  if(faint)continue;
  if(type==="window light"||type==="neon light"){
   const win=plate.windows[Math.floor(q()*plate.windows.length)]||plate.lights[Math.floor(q()*plate.lights.length)];
   if(win){const color=beat>.22?31:beat>.05?11:12;rect(win.x-.55,win.y-.8,1.1,1.6,color);if(beat>.15)glow(win.x,win.y,2+beat*3,color);reflection(win.x,scene==="harbour"?H*.58:street+5,H*.12,.3+amp+beat,beat>.3?11:13);}
  }else if(type==="reflection"){reflection(x,scene==="harbour"?H*.56:street+3,H*.30,.5+amp+beat,beat>.35?7:6);}
  else if(type==="signal"||type==="streetlight"){
   const l=plate.lights[Math.floor(q()*plate.lights.length)]||{x,y,r:3};const radius=l.r+beat*4;
   if(beat>.07){glow(l.x,l.y,radius,11);rect(l.x-.5,l.y-.5,1,1,31);}
   if(type==="signal")for(let k=0;k<5;k++){const ph=(q()+time*.2)%1;dot(l.x+Math.sin(k*2.39+time)*ph*radius*2,l.y-ph*radius*1.8,beat>.18?11:8);}
  }else if(type==="traveller"){
   const ty=scene==="harbour"?H*.90:scene==="window"?H*.91:street+(H-street)*(.25+q()*.65),size=.55+(ty-street)/Math.max(1,H-street)*.65;
   if(scene==="window"&&plate.record){const a=plate.record,angle=q()*TAU+time*2.7;dot(a.x+Math.cos(angle)*a.rx,a.y+Math.sin(angle)*a.ry,beat>.2?31:7);}
   else umbrella(x,ty,Math.max(.6,Math.min(1.15,size)),true,beat);
  }
 }
 const caption=String(options.caption||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9 .,:!?'-]/g," ").trim().slice(0,96);
 if(caption){const max=Math.floor((W-12)/4.2),words=caption.split(/\s+/),rows=[];let row="";for(let word of words){while(word.length>max){if(row){rows.push(row);row="";}rows.push(word.slice(0,max));word=word.slice(max);}if(row&&row.length+word.length+1>max){rows.push(row);row=word;}else row+=(row?" ":"")+word;}if(row)rows.push(row);const shown=rows.slice(0,3);rect(0,0,W,shown.length*8+5,0);shown.forEach((t,i)=>text(t,(W-t.length*4.2)/2,4+i*8,31,.70));}
 const rgb=colors.map(c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)]),rgba=new Uint8ClampedArray(w*h*4);
 for(let i=0;i<pixels.length;i++){const c=rgb[pixels[i]];rgba[i*4]=c[0];rgba[i*4+1]=c[1];rgba[i*4+2]=c[2];rgba[i*4+3]=255;}
 return {schema:SCHEMA,width:w,height:h,scale,rgba,indexed:pixels,colors,scene,descriptors};
}

function makeScene(options={}){
 const scene=resolveScene(options.scene,options.sceneCycle??options.moment??0);if(scene!=="latent")return makeCityScene(options,scene);
 const format=Object.hasOwn(FORMATS,options.format)?options.format:"portrait",palette=Object.hasOwn(PALETTES,options.palette)?options.palette:"afterimage";
 const [w,h,scale]=FORMATS[format],colors=PALETTES[palette],pixels=new Uint8Array(w*h);
 const animated=Number.isFinite(options.time),time=animated?Math.max(0,options.time):0,moment=animated?time*2:clamp(Number(options.moment)||0,0,1000),seed=String(options.seed||"TOAST").slice(0,80),rng=random(hash(seed+"|world"));
 const tracks=(Array.isArray(options.tracks)?options.tracks:[]).slice(0,100),ordered=tracks.slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)));
 const unit=Math.min(w,h)/180,ground=Math.floor(h*(format==="portrait"?.64:.61)),horizon=ground-Math.round(22*unit),center=Math.round(w*(.49+(rng()-.5)*.15)),moonR=Math.round(Math.min(w,h)*.20),moonY=Math.round(h*(format==="portrait"?.33:.34));
 const intensity=t=>clamp((t.features?.rms||0)*3.6*(.35+.65*clamp(t.weight??1))*(t.muted?.22:1));
 const pulse=t=>animated?pulseAt(t,options.phase):0;
 const energy=ordered.length?ordered.reduce((n,t)=>n+intensity(t),0)/ordered.length:0;
 function px(x,y,c){x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<w&&y<h)pixels[y*w+x]=c;}
 function rect(x,y,a,b,c){x=Math.floor(x);y=Math.floor(y);a=Math.max(0,Math.ceil(a));b=Math.max(0,Math.ceil(b));for(let yy=Math.max(0,y);yy<Math.min(h,y+b);yy++)pixels.fill(c,yy*w+Math.max(0,x),yy*w+Math.max(0,Math.min(w,x+a)));}
 function line(x0,y0,x1,y1,c){x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);let dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1,e=dx+dy;for(let i=0;i<2000;i++){px(x0,y0,c);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx;}if(e2<=dx){e+=dx;y0+=sy;}}}
 function poly(points,c){const ys=points.map(p=>p[1]);for(let y=Math.max(0,Math.ceil(Math.min(...ys)));y<=Math.min(h-1,Math.floor(Math.max(...ys)));y++){const xs=[];for(let j=0;j<points.length;j++){const a=points[j],b=points[(j+1)%points.length];if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y))xs.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));}xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)rect(Math.ceil(xs[i]),y,Math.floor(xs[i+1])-Math.ceil(xs[i])+1,1,c);}}
 function ellipse(cx,cy,rx,ry,shade){if(rx<=0||ry<=0)return;for(let y=Math.max(0,Math.floor(cy-ry));y<=Math.min(h-1,Math.ceil(cy+ry));y++)for(let x=Math.max(0,Math.floor(cx-rx));x<=Math.min(w-1,Math.ceil(cx+rx));x++){const nx=(x-cx)/rx,ny=(y-cy)/ry,d=nx*nx+ny*ny;if(d<=1){const v=typeof shade==="function"?shade(nx,ny,x,y):shade;if(v!==null)px(x,y,v);}}}
 function dither(x,y){return (BAYER[(y&3)*4+(x&3)]+.5)/16;}
 function spark(x,y,c,size=1){px(x,y,c);if(size>1){line(x-size,y,x+size,y,c);line(x,y-size,x,y+size,c);px(x,y,10);}}
 // A dark sky, layered ink ridges, and an original eclipsed planet.
 for(let y=0;y<horizon;y++)for(let x=0;x<w;x++){
  const t=clamp((y/horizon-.22)*1.28),glow=clamp(1-Math.abs(x-center)/(w*.68));
  const level=t*(.5+.5*glow);
  px(x,y,dither(x,y)<level*.68?1:dither(x,y)<level*.95?2:0);
 }
 for(let k=0;k<Math.floor(w*h/180);k++){const x=Math.floor(rng()*w),y=Math.floor(rng()*(horizon-6));if(y>h*.13&&rng()>.38){const c=rng()>.95?11:rng()>.5?2:5;px(x,y,animated&&Math.sin(time*.8+k*2.39)>.96?11:c);}}
 ellipse(center,moonY,moonR,moonR,(nx,ny,x,y)=>{
  const lum=clamp(.62-nx*.65-ny*.24),bands=Math.sin((nx*3+ny*7)*3.2)*.09;
  const t=lum+bands+(dither(x,y)-.5)*.20;
  return t>.79?10:t>.55?9:t>.34?8:t>.15?7:6;
 });
 // A black satellite crossing the disc; a copper-gold crescent remains.
 ellipse(center+moonR*(.33+(animated?.14*Math.sin(time*.32):0)),moonY-moonR*.16,moonR*.76,moonR*.76,(nx,ny,x,y)=>{
  if(nx*nx+ny*ny>.93)return 7;return 0;
 });
 // Fragmenting illuminated rim.
 for(let a=0;a<190;a++){const angle=rng()*Math.PI*2,r=moonR*(.99+rng()*.13);
  if(rng()>.58){const c=rng()>.6?9:7,drift=animated?time*.045:0;px(center+Math.cos(angle+drift)*r,moonY+Math.sin(angle+drift)*r,c);}
 }
 for(let i=0;i<3;i++){
  const y=horizon-4+i*7*unit,pts=[[0,h]];
  for(let x=0;x<=w+12;x+=Math.max(4,Math.round(w/26)))pts.push([x,Math.round(y-(rng()*.8+.2)*(8+i*4)*unit+Math.sin(x/w*8+i)*4*unit)]);
  pts.push([w,h]);poly(pts,[2,5,1][i]);
 }
 rect(0,ground,w,h-ground,5);
 for(let y=ground;y<h;y++)for(let x=0;x<w;x++){
  const z=(y-ground)/Math.max(1,h-ground),dx=Math.abs(x-center)/(moonR*(.30+z*1.65)),rip=Math.sin(y*1.63+x*.14+moment*.9)*.18;
  const lit=clamp((1-dx)*(.8-z*.45)+rip+energy*.07);
  if(dither(x,y)<lit*.70)px(x,y,lit>.57?8:7);
  else if(dither(x,y)<.16+z*.08)px(x,y,3);
 }
 for(let k=0;k<Math.floor(w*.41);k++){const y=ground+rng()*(h-ground),x=rng()*w,dx=animated?Math.sin(time*.55+k)*4:0;line(x+dx,y,x+dx+2+rng()*w*.11,y,rng()>.8?4:2);}
 // Each sample adds an independently seeded object. The same world seed
 // keeps previous objects stable as a new sample joins the composition.
 const descriptors=[];
 for(const t of ordered){
  const key=String(t.id),r=random(hash(seed+"|"+key)),type=motif(t),f=t.features||{},amp=intensity(t),beat=pulse(t),faint=t.muted||t.weight===0;
  const x=Math.round(w*(.08+.84*r())),y=Math.round(h*(.19+.40*r())),phase=moment*.38+r()*6.28;
  const color=faint?2:amp+beat*.65>.38?10:9;
  const des={id:key,type,x,y,amplitude:round(amp)};descriptors.push(des);
  if(type==="tower"){
   const bw=Math.round((6+f.texture*8+r()*8)*unit),bh=Math.round((18+amp*44+f.motion*12)*unit),bottom=ground+Math.round((r()-.5)*9*unit),top=bottom-bh;
   rect(x-bw/2,top,bw,bh,1);rect(x-bw/2,top,2,bh,7);rect(x+bw/2-2,top,2,bh,5);
   poly([[x-bw/2,top],[x,top-10*unit],[x+bw/2,top]],6);line(x,top-10*unit,x,top-18*unit,8);spark(x,top-18*unit,color,1);
   for(let yy=top+4;yy<bottom-3;yy+=Math.max(3,Math.round(5*unit)))for(let xx=x-bw/2+3;xx<x+bw/2-2;xx+=3)if(r()>.42-f.motion*.2){const lit=r();rect(xx,yy,1,2,faint?2:lit>.75-beat*.6?9:7);}
   for(let j=0;j<Math.min(24,bh*.65);j++){const yy=bottom+j*2;line(x-bw*.35+r()*3,yy,x+bw*.35,yy,7);}
  }else if(type==="tide"){
   const base=ground+(h-ground)*(.22+.56*r()),len=w*(.23+r()*.60),height=(3+amp*9+f.motion*5+beat*8)*unit;
   for(let i=0;i<len;i++){const xx=x-len/2+i,yy=base+Math.sin(i*.08+phase)*height;line(xx,yy,xx,yy+2+amp*3,faint?2:3);if(i%3===0)px(xx,yy-1,4);}
  }else if(type==="signal"){
   const sy=Math.round(y*.72),radius=(7+amp*21+f.crest*8+beat*14)*unit;
   for(let k=0;k<10;k++){const angle=r()*Math.PI*2+(animated?time*.12:0),rr=radius*(.2+.8*r());line(x,sy,x+Math.cos(angle)*rr,sy+Math.sin(angle)*rr,faint?2:k%3?7:8);}
   spark(x,sy,color,beat>.45?3:2);for(let k=0;k<9;k++)px(x+(r()-.5)*radius*3,sy+(r()-.5)*radius*3,8);
  }else if(type==="constellation"){
   let a=[x,y];for(let k=0;k<4;k++){const b=[clamp(a[0]+(r()-.25)*24*unit,3,w-4),clamp(a[1]+(r()-.5)*19*unit,4,horizon-5)];line(a[0],a[1],b[0],b[1],2);spark(a[0],a[1],color,k%2+1+(beat>.45?1:0));a=b;}spark(a[0],a[1],color,1);
  }else if(type==="orb"){
   const radius=(3+r()*8+amp*8+beat*4)*unit,oy=y+(animated?Math.sin(time*.9+phase)*4:0);ellipse(x,oy,radius,radius,6);ellipse(x-radius*.2,oy-radius*.12,radius*.74,radius*.74,(nx,ny,xx,yy)=>dither(xx,yy)<.5-nx*.3?color:8);
  }
 }
 // Foreground shoreline and single or multiple travellers, generated from
 // human/import sample identities. No reused characters or artwork.
 const cliff=Math.floor(h*.86);poly([[0,cliff-7],[w*.12,cliff-12],[w*.27,cliff-7],[w*.44,cliff+4],[w*.65,cliff+7],[w*.85,cliff+13],[w,cliff+5],[w,h],[0,h]],0);
 for(let i=0;i<Math.floor(w*.7);i++){const x=rng()*w,y=cliff+rng()*(h-cliff);if(pixels[Math.floor(y)*w+Math.floor(x)]===0&&rng()>.56)px(x,y,rng()>.85?7:1);}
 const travellers=ordered.filter(t=>motif(t)==="traveller");
 for(const [i,t] of travellers.entries()){
  const r=random(hash(seed+"|traveller|"+t.id)),amp=intensity(t),beat=pulse(t),sz=(.85+r()*.4)*unit,tx=Math.round(w*(.17+.66*r())),ty=Math.round(cliff+3+r()*12),skin=t.muted||t.weight===0?2:9,wind=animated?Math.round(Math.sin(time*1.5+r()*TAU)*2):0;
  // Pixel cloak, face in profile, and one illuminated hand/light.
  const s=Math.max(1,Math.round(sz)),head=Math.round(ty-22*sz);
  rect(tx-2*s,head-2*s,4*s,5*s,7);rect(tx-1*s,head-1*s,3*s,3*s,skin);px(tx+2*s,head+1*s,10);
  poly([[tx-s,head+3*s],[tx+2*s,head+3*s],[tx+4*s+wind,ty-5*s],[tx-5*s+wind,ty-5*s]],5);
  line(tx-s,head+4*s,tx-4*s,ty-5*s,8);line(tx+1*s,ty-5*s,tx+2*s,ty,2);line(tx-2*s,ty-5*s,tx-2*s,ty,2);
  line(tx+2*s,head+6*s,tx+6*s,head+9*s+wind,7);spark(tx+7*s,head+9*s+wind,beat>.35?10:skin,amp+beat>.25?2:1);
 }
 // Optional user-authored caption rendered with a tiny bitmap font.
 const caption=String(options.caption||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[^A-Z0-9 .,:!?'-]/g," ").trim().slice(0,96);
 if(caption){
  const max=Math.floor((w-18)/6),words=caption.split(/\s+/),rows=[];let row="";
  for(let word of words){while(word.length>max){if(row){rows.push(row);row="";}rows.push(word.slice(0,max));word=word.slice(max);}if(row&&row.length+1+word.length>max){rows.push(row);row=word;}else row+=(row?" ":"")+word;}if(row)rows.push(row);
  const shown=rows.slice(0,3);rect(0,0,w,shown.length*10+10,0);
  shown.forEach((text,j)=>{const start=Math.floor((w-text.length*6+1)/2);[...text].forEach((c,i)=>{const g=GLYPHS[c];if(g)for(let yy=0;yy<7;yy++)for(let xx=0;xx<5;xx++)if(g[yy*5+xx]==="1")px(start+i*6+xx,7+j*10+yy,10);});});
 }
 const rgba=new Uint8ClampedArray(w*h*4),rgb=colors.map(c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)]);
 for(let i=0;i<pixels.length;i++){const c=rgb[pixels[i]];rgba[i*4]=c[0];rgba[i*4+1]=c[1];rgba[i*4+2]=c[2];rgba[i*4+3]=255;}
 return {schema:SCHEMA,width:w,height:h,scale,rgba,indexed:pixels,colors,scene:"latent",descriptors};
}
// Bounded GIF89a animation (no audio). All frames share the renderer palette.
// Fixed-width LZW literal blocks are periodically cleared before the decoder's
// dictionary would grow. This trades compression for a small, simple encoder.
function encodeGIF(frames,w,h,colors,fps=8){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>230400||!Array.isArray(frames)||!frames.length||frames.length>80||!Array.isArray(colors)||colors.length<2||colors.length>32||!Number.isFinite(fps)||fps<1||fps>12)throw Error("Invalid GIF dimensions, palette or frame count.");
 const bits=Math.max(2,Math.ceil(Math.log2(colors.length))),size=1<<bits,clear=size,end=size+1,width=bits+1,perBlock=size-2;
 const out=new Uint8Array(2048+frames.length*(w*h+Math.ceil(w*h/20)+512));let n=0;
 function byte(v){if(n>=out.length)throw Error("GIF output exceeded bound.");out[n++]=v&255;}
 function word(v){byte(v);byte(v>>8);}
 function str(s){for(let i=0;i<s.length;i++)byte(s.charCodeAt(i));}
 str("GIF89a");word(w);word(h);byte(0x80|((bits-1)<<4)|(bits-1));byte(0);byte(0);
 for(let i=0;i<size;i++){const hex=colors[i]||"#000000";if(!/^#[0-9a-f]{6}$/i.test(hex))throw Error("Invalid GIF palette.");const c=parseInt(hex.slice(1),16);byte(c>>16);byte(c>>8);byte(c);}
 byte(0x21);byte(0xff);byte(11);str("NETSCAPE2.0");byte(3);byte(1);word(0);byte(0);
 for(let f=0;f<frames.length;f++){
  const frame=frames[f];if(!(frame instanceof Uint8Array)||frame.length!==w*h)throw Error("Invalid GIF frame.");
  byte(0x21);byte(0xf9);byte(4);byte(4);word(Math.max(1,Math.round((f+1)*100/fps)-Math.round(f*100/fps)));byte(0);byte(0);
  byte(0x2c);word(0);word(0);word(w);word(h);byte(0);byte(bits);
  let block=new Uint8Array(255),used=0,acc=0,nb=0;
  function data(v){block[used++]=v;if(used===255){byte(used);for(let k=0;k<used;k++)byte(block[k]);used=0;}}
  function code(c){acc|=c<<nb;nb+=width;while(nb>=8){data(acc&255);acc>>>=8;nb-=8;}}
  code(clear);
  for(let i=0;i<frame.length;i++){if(i>0&&i%perBlock===0)code(clear);if(frame[i]>=colors.length)throw Error("Invalid GIF pixel.");code(frame[i]);}
  code(end);if(nb)data(acc&255);if(used){byte(used);for(let k=0;k<used;k++)byte(block[k]);}byte(0);
 }
 byte(0x3b);return out.slice(0,n);
}

const api={SCHEMA,FPS,FORMATS,PALETTES,SCENES,CITY_ROUTE,SCENE_SOURCE,validateFilmClips,filmSceneAt,filmManifest,resolveScene,formatSpec,sceneMotif,features,envelope,pulseAt,frameClock,motif,makeScene,encodeGIF};
if(typeof module==="object"&&module.exports)module.exports=api;else root.ToastVisuals=api;
})(typeof globalThis!=="undefined"?globalThis:this);
