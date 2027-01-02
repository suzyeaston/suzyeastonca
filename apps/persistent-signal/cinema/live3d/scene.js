/* Original, volumetric cinematography proof. Three.js r150+; no photo billboards.
 * Anatomical asset is generated from CC0 MakeHuman geometry. Optional local facial
 * color projection is only a texture on the real mesh; no personal image is stored here.
 */
(async function(){
'use strict';
const T=THREE, q=new URLSearchParams(location.search), capture=q.has('capture');
if(capture)document.body.classList.add('capture');
const W=Number(q.get('w')||540), H=Number(q.get('h')||960), D=12, tau=Math.PI*2;
const rnd=(function(){let s=173;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}})();
const scene=new T.Scene(), cam=new T.PerspectiveCamera(35,W/H,.035,140);
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
r.setSize(W,H,false);r.setPixelRatio(1);r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.14;
document.body.prepend(r.domElement);scene.fog=new T.FogExp2(0x34465f,.021);
const mat=(c,rough=.65,metal=0,extra={})=>new T.MeshStandardMaterial({color:c,roughness:rough,metalness:metal,...extra});
const basic=c=>new T.MeshBasicMaterial({color:c});
function mesh(g,m,p,par=scene){let o=new T.Mesh(g,m);if(p)o.position.set(...p);par.add(o);return o}
const box=(a,b,c,m,p,par)=>mesh(new T.BoxGeometry(a,b,c),m,p,par);
const sphere=(a,b,c,m,p,par,n=24)=>{let o=mesh(new T.SphereGeometry(1,n,16),m,p,par);o.scale.set(a,b,c);return o};
const cylinder=(a,b,len,m,p,par,n=12)=>mesh(new T.CylinderGeometry(a,b,len,n),m,p,par);
const line=(points,rad,m,par)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(x=>new T.Vector3(...x))),Math.max(10,points.length*5),rad,6,false),m,null,par);
function rod(a,b,radius,m,par){const av=new T.Vector3(...a),bv=new T.Vector3(...b),d=bv.clone().sub(av);const o=cylinder(radius,radius,d.length(),m,av.clone().add(bv).multiplyScalar(.5).toArray(),par,8);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o}
const hemi=new T.HemisphereLight(0xb7d7ff,0x81647f,2.15);scene.add(hemi);
const key=new T.DirectionalLight(0xffd6a8,3.4);key.position.set(2,4,3);scene.add(key);
const rim=new T.DirectionalLight(0x81bbff,2.8);rim.position.set(-2,2,-4);scene.add(rim);
const fill=new T.DirectionalLight(0xf4adc7,.6);fill.position.set(-3,1,2);scene.add(fill);
// Anatomical avatar, original CC0 weight maps collapsed into stable 16-joint rig.
const data=await (await fetch(q.get('actor')||'actor.json')).json();
const actor=new T.Group();scene.add(actor);const bones={},arr=[],rest={};
for(const j of data.joints){const b=new T.Bone();b.name=j.name;rest[j.name]=new T.Vector3(...j.position);b.position.copy(rest[j.name]);if(j.parent){b.position.sub(rest[j.parent]);bones[j.parent].add(b)}else actor.add(b);bones[j.name]=b;arr.push(b)}
actor.updateMatrixWorld(true);const skel=new T.Skeleton(arr);const actorMats=[];
let photo=null;
if(q.has('portrait')){
 try{let i=new Image();i.src=q.get('portrait');await i.decode();const cv=document.createElement('canvas');cv.width=i.width;cv.height=i.height;const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(i,0,0);photo={pixels:ctx.getImageData(0,0,i.width,i.height).data,w:i.width,h:i.height}}catch(e){console.warn('Optional private texture unavailable',e)}
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function skinColor(p,c){
 // Local April photo projection calibrated to the eye line of the supplied reference.
 // Beyond the frontal facial patch, blend to neutral skin; preserves physical volume.
 if(!photo||p[1]<1.43||p[1]>1.63||p[2]<.065)return c;
 let x=p[0],y=p[1],z=p[2];const u=900+6000*x+450*(y-1.546),v=613-6500*(y-1.546)-1050*x;
 const px=clamp(Math.round(u*photo.w/1536),0,photo.w-1),py=clamp(Math.round(v*photo.h/2048),0,photo.h-1),i=(py*photo.w+px)*4;
 const amount=clamp((z-.065)/.045,0,1)*clamp((.076-Math.abs(x))/.025,0,1)*clamp((y-1.43)/.025,0,1)*clamp((1.632-y)/.022,0,1)*.73;
 const tone=new T.Color(photo.pixels[i]/255,photo.pixels[i+1]/255,photo.pixels[i+2]/255).convertSRGBToLinear();
 return c.map((v,j)=>v*(1-amount)+[tone.r,tone.g,tone.b][j]*amount)
}
for(const d of data.meshes){
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(d.position,3));geo.setIndex(d.index);
 const colors=d.color.slice();if(d.material===0&&photo)for(let i=0;i<d.position.length;i+=3){const c=skinColor(d.position.slice(i,i+3),colors.slice(i,i+3));colors.splice(i,3,...c)}
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(d.skinIndex,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(d.skinWeight,4));geo.computeVertexNormals();
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:d.material===0?.76:d.material===4?.3:.91,metalness:0,side:T.DoubleSide});actorMats[d.material]=m;
 const o=new T.SkinnedMesh(geo,m);o.frustumCulled=false;actor.add(o);o.bind(skel);
}
// Facial detail, hair, and accessories move with the head bone, not with the camera.
const head=bones.head, hp=rest.head;const local=p=>p.map((x,i)=>x-hp.getComponent(i));
const eyeDark=mat(0x274959,.3),pupil=mat(0x141923,.23),spark=basic(0xf0f4ff),browMat=mat(0x866646,.88);
for(const e of data.eyes){sphere(.008,.008,.004,eyeDark,local([e[0],e[1],e[2]+.012]),head);sphere(.004,.004,.002,pupil,local([e[0],e[1],e[2]+.016]),head);sphere(.0016,.0016,.001,spark,local([e[0]-.002,e[1]+.002,e[2]+.018]),head);
 const side=Math.sign(e[0]);line([local([e[0]-.015,1.567,.127]),local([e[0],1.573,.132]),local([e[0]+.015,1.568,.125])],.0023,browMat,head);}
const hairMats=[0x7d5839,0xc1a374,0xe6ca94,0x9e7d52,0xe0bc80,0xb69a6b].map(c=>mat(c,.72,.04));
const hair=new T.Group();head.add(hair);
// scalp cap is partially open at the face; many tapered curves follow the skull.
for(let i=0;i<42;i++){
 const az=tau*i/42;const back=Math.cos(az)<.3, side=Math.sin(az),front=Math.cos(az);
 if(!back&&Math.abs(side)<.74)continue;
 const x=side*.075,z=.035+front*.067;const o= new T.Group();o.position.copy(new T.Vector3(...local([x,1.61,z])));hair.add(o);
 const len=.23+rnd()*.13, bend=.014+ .011*rnd();
 const points=[[0,.04,0],[side*.017,-.015,front*.012],[side*bend,-len*.45,-.005],[side*(bend+.009),-len*.82,-.015],[side*(bend-.002),-len,-.027]];
 line(points,.012+rnd()*.006,hairMats[i%hairMats.length],o);o.userData.hairPhase=i*.8;
}
sphere(.085,.059,.073,hairMats[1],local([0,1.623,.031]),hair);
for(let i=0;i<16;i++){let s=i/15;line([local([.055*s,1.667-.013*s,.055]),local([-.03+s*.05,1.637,.102]),local([-.075+s*.085,1.6-.015*(1-s),.111])],.0058,hairMats[(i+2)%6],hair)}
// Orange and ivory checker straps (the backpack in the April and May photo).
const backpack=new T.Group();bones.chest.add(backpack);backpack.position.set(0,-.067,-.112);
const pack=box(.24,.33,.12,mat(0x3b2b27,.93),[0,-.02,-.02],backpack);
const strapRed=mat(0xda7756,.8),strapCream=mat(0xe9e1c8,.9);
for(let s of [-1,1]){const strap=new T.Group();bones.chest.add(strap);for(let i=0;i<12;i++){const f=i/11,y=.09-.22*f,z=.066+.058*Math.sin(f*Math.PI);box(.029,.022,.012,(i+s)%2===0?strapCream:strapRed,[s*.115,y,z],strap)}}
// A pose driven from the actual bone hierarchy: purposeful reach, relaxed return.
// No whole-character bob or foot skating. Arms have fixed segment lengths.
function aimArm(side,target,elbowBias){
 const u=bones['upper'+side], l=bones['lower'+side], h=bones['hand'+side];
 u.quaternion.identity();l.quaternion.identity();h.quaternion.identity();actor.updateMatrixWorld(true);
 const from=u.getWorldPosition(new T.Vector3()), dest=new T.Vector3(...target),dir=dest.clone().sub(from);
 const a=l.position.length(),b=h.position.length(),dist=clamp(dir.length(),.08,a+b-.004);dir.normalize();
 const along=(a*a+dist*dist-b*b)/(2*dist),high=Math.sqrt(Math.max(0,a*a-along*along));
 let bias=new T.Vector3(...elbowBias);bias.addScaledVector(dir,-bias.dot(dir)).normalize();
 const elbow=from.clone().addScaledVector(dir,along).addScaledVector(bias,high);
 let pr=u.parent.getWorldQuaternion(new T.Quaternion()).invert();
 const destLocal=elbow.clone().sub(from).applyQuaternion(pr).normalize();
 u.quaternion.setFromUnitVectors(l.position.clone().normalize(),destLocal);actor.updateMatrixWorld(true);
 const elbowWorld=l.getWorldPosition(new T.Vector3());pr=l.parent.getWorldQuaternion(new T.Quaternion()).invert();
 const ray=dest.clone().sub(elbowWorld).applyQuaternion(pr).normalize();
 l.quaternion.setFromUnitVectors(h.position.clone().normalize(),ray);actor.updateMatrixWorld(true);
}
const dark=mat(0x293333,.82),tileM=mat(0x394656,.62),steel=mat(0x586978,.36,.63),brass=mat(0xd5a85d,.30,.68);
const emiss=(c,i=1)=>mat(c,.42,.1,{emissive:c,emissiveIntensity:i});
const amber=emiss(0xeeb278,1.4),blue=emiss(0x79c8ef,1.05);
const groupA=new T.Group();scene.add(groupA);
// Real pier surface and seams; staggered slabs, shallow water beyond, rail geometry.
box(13,.18,13,tileM,[0,-.10,0],groupA);
const seam=mat(0x101b27,.5);
const tiles=new T.InstancedMesh(new T.BoxGeometry(.48,.018,.68),mat(0x59636b,.66,.09),21*19);
const dummy=new T.Object3D();let ti=0;
for(let x=-10;x<=10;x++)for(let z=-9;z<=9;z++){dummy.position.set(x*.5+(z%2)*.25,-.009,z*.72);dummy.updateMatrix();tiles.setMatrixAt(ti,dummy.matrix);const c=new T.Color().setHSL(.60,.11+rnd()*.07,.19+rnd()*.10);tiles.setColorAt(ti++,c)}
scene.add(tiles);
const contact=new T.Mesh(new T.PlaneGeometry(1.7,1.7),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){float d=length((v-.5)*vec2(1.4,1.));gl_FragColor=vec4(.025,.035,.05,.65*exp(-d*d*50.));}'}));contact.rotation.x=-Math.PI/2;contact.position.y=.014;scene.add(contact);
for(let z of [-6.5,6.5]){for(let x=-6;x<=6;x+=1.5){cylinder(.038,.055,1.08,steel,[x,.54,z],groupA);sphere(.07,.055,.07,brass,[x,1.08,z],groupA,10)}rod([-6.5,1.01,z],[6.5,1.01,z],.043,steel,groupA);rod([-6.5,.53,z],[6.5,.53,z],.025,steel,groupA)}
// Pier lamps are physical foreground depth cues; not attached to the camera.
for(let p of [[-3.2,-3.3],[3.5,-3.7],[-4,3.8],[4.1,3.4]]){
 let [x,z]=p;cylinder(.046,.08,2.9,dark,[x,1.45,z]);box(.27,.37,.27,amber,[x,2.98,z]);box(.38,.08,.38,brass,[x,3.2,z]);
 const l=new T.PointLight(0xffb475,5,6,.9);l.position.set(x,2.85,z);scene.add(l)
}
// Real world background: procedural coastal mountain ridges, moving harbor water,
// a detailed skyline with window rows and architectural setbacks.
const sky=new T.Mesh(new T.SphereGeometry(85,48,28),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{time:{value:0}},vertexShader:'varying vec3 P;void main(){P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 P;uniform float time;void main(){vec3 d=normalize(P);float h=d.y;float sun=pow(max(0.,dot(d,normalize(vec3(.57,.06,-.82)))),20.); vec3 c=mix(vec3(.92,.48,.36),vec3(.09,.18,.37),smoothstep(-.08,.72,h));c+=sun*vec3(.35,.22,.12);float clouds=sin(d.x*15.+d.z*9.+time*.05)*sin(d.z*23.+d.x*8.);c=mix(c,vec3(.29,.24,.36),smoothstep(.20,.8,clouds)*smoothstep(.04,.2,h)*.28);gl_FragColor=vec4(c,1.);}` }));scene.add(sky);
const waterMat=new T.ShaderMaterial({uniforms:{uTime:{value:0}},vertexShader:`varying vec3 P;uniform float uTime;void main(){vec3 p=position;p.z+=.035*sin(p.x*1.5+p.y*.8+uTime*1.5)+.02*sin(p.x*3.5-p.y+uTime*2.);P=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:`varying vec3 P;uniform float uTime;void main(){float f=sin(P.x*2.+P.y*5.+uTime*2.)*.5+.5;float k=pow(max(0.,sin(P.y*8.+sin(P.x*1.1+uTime)*2.+uTime*3.)),12.);float sunset=exp(-pow((P.x-14.)/10.,2.));vec3 c=mix(vec3(.03,.07,.14),vec3(.13,.26,.43),f*.6);c+=k*vec3(.25,.30,.39)*.65;c+=k*sunset*vec3(.67,.32,.09);gl_FragColor=vec4(c,1.);}`});
const water=mesh(new T.PlaneGeometry(155,155,85,85),waterMat,[0,-.25,0]);water.rotation.x=-Math.PI/2;
// Jagged layered mountain silhouette, locally inspired rather than georeferenced.
function ridge(radius,height,c,phase){
 const verts=[],idx=[];const N=120;
 for(let i=0;i<=N;i++){let a=tau*i/N, h=height*(.54+.24*Math.sin(a*7+phase)+.12*Math.cos(a*17-phase)+.1*Math.sin(a*31+phase));const x=Math.sin(a)*radius,z=Math.cos(a)*radius;verts.push(x,-.4,z,x,h,z)}
 for(let i=0;i<N;i++){let j=i*2;idx.push(j,j+1,j+2,j+1,j+3,j+2)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();mesh(g,mat(c,.96,0,{side:T.DoubleSide}));
}
ridge(58,11,0x4b5777,.3);ridge(43,8,0x34435f,2.1);
// Vancouver glass tower masses with different heights, lower cornices, and real window depth.
const city=new T.Group();scene.add(city);
const concrete=[mat(0x344653,.84),mat(0x615460,.76),mat(0x26394a,.6,.16),mat(0x79777e,.8)];
const windowGeo=new T.BoxGeometry(.14,.23,.016);
const windowMat= new T.MeshStandardMaterial({color:0xffffff,roughness:.4,metalness:.3,emissive:0x9d6d34,emissiveIntensity:.18});
const win=new T.InstancedMesh(windowGeo,windowMat,4000);let wi=0;
for(let i=0;i<31;i++){const x=(i-15)*1.65,z=-16-rnd()*8,h=3.8+rnd()*9,w=1.30+rnd()*.65,d=1.9+rnd();
 box(w,h,d,concrete[i%4],[x,h/2-.25,z],city);box(w+.08,.12,d+.1,steel,[x,h-.24,z],city);
 const cols=Math.floor(w/.24),rows=Math.floor(h/.43);
 for(let a=0;a<cols;a++)for(let j=0;j<rows;j++){
  if(wi>=4000)break;dummy.position.set(x-w/2+.13+a*.24,j*.43+.16,z+d/2+.018);dummy.rotation.set(0,0,0);dummy.updateMatrix();win.setMatrixAt(wi,dummy.matrix);win.setColorAt(wi++,new T.Color(rnd()>.53?0xe9bc80:0x3f617d));
 }
}win.count=wi;scene.add(win);
// Waterfront train/ferry, genuinely moving through world space.
const ferry=new T.Group();scene.add(ferry);
const hull=mat(0x1e3349,.51,.18),white=mat(0xdedcca,.5,.1);box(4.5,.55,1.4,hull,[0,.11,0],ferry);box(3.8,.53,1.24,white,[0,.65,0],ferry);box(2.65,.4,.86,white,[-.3,1.08,0],ferry);
for(let x=-1.6;x<1.7;x+=.32){box(.25,.27,.025,amber,[x,.73,.635],ferry);box(.25,.27,.025,amber,[x,.73,-.635],ferry)}
box(1.4,.06,.9,steel,[-.2,1.31,0],ferry);rod([-.3,1.31,0],[-.3,1.9,0],.028,steel,ferry);
// Glazed concourse architecture rises into view at the job-transition beat.
const terminal=new T.Group();scene.add(terminal);terminal.position.set(0,0,11);
const glass=new T.MeshStandardMaterial({color:0x6ba3c4,roughness:.2,metalness:.25,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false});
for(let x=-7;x<=7;x+=1.4){box(.11,5,.11,steel,[x,2.5,0],terminal);box(1.32,4.8,.035,glass,[x+.67,2.46,0],terminal)}
for(let y of [1.65,3.2,4.95])box(15,.10,.14,steel,[0,y,0],terminal);
for(let i=-5;i<=5;i++)box(.11,.10,5,steel,[i*1.4,5,-2.5],terminal);
let sign=box(5,.4,.06,blue,[0,3.8,-.06],terminal);sign.material=mat(0x3e627d,.4,.1,{emissive:0x4ca5e0,emissiveIntensity:.38});
const signCanvas=document.createElement('canvas');signCanvas.width=1024;signCanvas.height=128;let sc=signCanvas.getContext('2d');sc.fillStyle='#13304e';sc.fillRect(0,0,1024,128);sc.fillStyle='#e6edf4';sc.font='bold 64px sans-serif';sc.fillText('YVR  /  DEPARTURES',40,88);const st=new T.CanvasTexture(signCanvas);st.colorSpace=T.SRGBColorSpace;const label=mesh(new T.PlaneGeometry(4.8,.6),new T.MeshBasicMaterial({map:st,side:T.DoubleSide}),[0,3.8,-.10],terminal);label.rotation.y=Math.PI;
terminal.visible=true;
// Rain trails, each in 3D, moving separately from the performer.
const rainCount=300, rainGeom=new T.BufferGeometry(),rp=new Float32Array(rainCount*6),rainMeta=Array.from({length:rainCount},()=>[(rnd()-.5)*13,rnd()*5,(rnd()-.5)*13,1+rnd()*1.6]);
rainGeom.setAttribute('position',new T.BufferAttribute(rp,3));const rain=new T.LineSegments(rainGeom,new T.LineBasicMaterial({color:0xadd5e5,transparent:true,opacity:.32,depthWrite:false}));rain.frustumCulled=false;scene.add(rain);
// Author a real camera orbit. Only the camera turns; actor feet remain planted.
const orbitOpts={center:[0,.91,0],radius:3.05,height:.27,period:D,startAzimuth:.11,direction:1};
function frame(t){
 t=clamp(t,0,D);const phase=t/D;
 const ease=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
 const k=ease(4.6,7.2,t),reach=ease(1.1,3.5,t)*(1-ease(6.4,9.6,t));
 bones.root.position.set(rest.root.x,rest.root.y,rest.root.z);bones.root.rotation.set(0,0,0);
 bones.spine.rotation.set(.02*Math.sin(t*1.6),0,.027*Math.sin(t*1.3));
 bones.chest.rotation.set(.016*Math.sin(t*2.0),.085*Math.sin(t*.9),-.022*Math.sin(t));
 bones.head.rotation.set(-.023+.035*Math.sin(t*1.4),.10*Math.sin(t*.8),.035*Math.sin(t*1.1));
 actor.updateMatrixWorld(true);
 aimArm('L',[.23+.13*reach, .91+.39*reach,.15+.19*reach], [.8,-.5,-.7]);
 aimArm('R',[-.22,.97+.17*reach,.17],[-.8,-.6,-.3]);
 for(const c of hair.children){if(c.userData.hairPhase!==undefined){c.rotation.z=.028*Math.sin(t*2.4+c.userData.hairPhase);c.rotation.x=.036*Math.cos(t*2.1+c.userData.hairPhase)}}
 waterMat.uniforms.uTime.value=t;sky.material.uniforms.time.value=t;
 ferry.position.set(-8+t*1.3,.09,9.0);ferry.rotation.y=.13;
 for(let i=0;i<rainCount;i++){let [x,y,z,s]=rainMeta[i];y=(y+6-(t*s)%6)%6;rp.set([x-.04*t,y,z,x-.04*t+.04,y-.22,z],i*6)}rainGeom.attributes.position.needsUpdate=true;rain.material.opacity=.28*(1-k);
 key.color.setRGB(1,.75+.14*k,.58+.27*k);key.intensity=3.1+1.1*k;hemi.intensity=1.6+.5*k;
 // Same stage: opening rain/dusk to clear golden morning, reveal the moving waterfront.
 const pose=CinemaOrbit.applyOrbit(cam,t,orbitOpts);cam.fov=35-3.5*Math.sin(Math.PI*phase);cam.updateProjectionMatrix();
 r.render(scene,cam);
 return {t,position:pose.position,azimuth:pose.azimuth,frame:Math.round(t*24),triangles:r.info.render.triangles};
}
window.motionLab={frame,duration:D,ready:true,actor,cam,scene};
document.getElementById('status').textContent='3D orbit • drag to scrub';
frame(0);
let play=!capture, origin=performance.now(),seek=document.getElementById('seek');
document.getElementById('play').onclick=()=>{play=!play;origin=performance.now()-1000*Number(seek.value);document.getElementById('play').textContent=play?'Pause':'Play'};
seek.oninput=()=>{play=false;frame(Number(seek.value));document.getElementById('play').textContent='Play'};
document.getElementById('reset').onclick=()=>{origin=performance.now();seek.value=0;frame(0)};
function tick(now){if(play){const t=((now-origin)/1000)%D;seek.value=t;frame(t)}requestAnimationFrame(tick)}
if(!capture)requestAnimationFrame(tick)
})().catch(e=>{console.error(e);document.getElementById('status').textContent='Scene failed: '+e.message;window.motionLabError=String(e)});
