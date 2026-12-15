/* TOAST//VISUALS — deterministic, indexed-colour artwork. No image model. */
(function(root){
"use strict";
const SCHEMA=2, FPS=12, TAU=Math.PI*2;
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
function makeScene(options={}){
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
 return {schema:SCHEMA,width:w,height:h,scale,rgba,descriptors};
}
const api={SCHEMA,FPS,FORMATS,PALETTES,features,envelope,pulseAt,frameClock,motif,makeScene};
if(typeof module==="object"&&module.exports)module.exports=api;else root.ToastVisuals=api;
})(typeof globalThis!=="undefined"?globalThis:this);
