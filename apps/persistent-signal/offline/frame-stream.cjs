/* Offline projective renderer adapter. Reuses the browser's actual Three.js
 * model, motion and camera; emits projected primitive records for Pillow.
 * A simplified flat-shaded painter renderer, not WebGL screenshot parity.
 */
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'..'), model=path.resolve(root,'../../js/gastown-suzy-avatar.js');
const lib=require(process.env.THREE_JS || path.resolve(root,'assets/three.min.js'));
const W=270,H=480, fps=Number(process.argv[2]||15), rangeStart=Number(process.argv[3]||0), rangeEnd=Number(process.argv[4]||Infinity);
let draw=[], frameTriangles=[], callback=null, bgCount=0;
const canvas2d={width:W,height:H};
const no=()=>{};
const fakeCtx={globalAlpha:1,fillStyle:'#000',font:'10px monospace',textAlign:'center',strokeStyle:'#000',
  fillRect(x,y,w,h){if(typeof this.fillStyle==='string')draw.push(['rect',x,y,w,h,this.fillStyle,this.globalAlpha]);else draw.push(['gradient',x,y,w,h,this.fillStyle.stops,this.globalAlpha])},
  fillText(s,x,y,w){draw.push(['text',s,x,y,w||0,this.fillStyle,this.globalAlpha,this.font,this.textAlign])},
  measureText(s){return {width:s.length*5.5}},
  createLinearGradient(x,y,a,b){return {stops:[],addColorStop(i,c){this.stops.push([i,c]);}}},
  clearRect(){draw=[];bgCount=0;},
  drawImage(img,...a){if(img===canvas2d){draw.push(['3d']);return;}if(img.isWorld){draw.push(['bg',...a,this.globalAlpha]);bgCount++;}},
  beginPath:no,moveTo:no,lineTo:no,stroke:no,fill:no,strokeRect:no
};
const dom={screen:{width:W,height:H,getContext:()=>fakeCtx}};
for(const id of ['status','chapter','time','play','restart','record','view','zoom'])dom[id]={value:'',textContent:'',disabled:false};
global.window=global;global.document={getElementById:id=>dom[id],createElement:()=>({width:256,height:256,getContext:()=>null})};global.Image=class{constructor(){this.width=1086;this.height=1448;this.isWorld=true;}set src(s){this.onload();}};
global.fetch=async()=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,'story.json'),'utf8'))});
global.requestAnimationFrame=()=>0;global.cancelAnimationFrame=no;
const clipMat=new lib.Matrix4(), viewProj=new lib.Matrix4(), v=new lib.Vector3(), ln=new lib.Vector3(-.35,.65,-.75).normalize();
const rgbCache=new Map();
function color(material,shade){
  const q=Math.round(shade*18)/18,key=[material.color?.getHex()||0xffffff, q,material.isMeshBasicMaterial].join(',');
  if(rgbCache.has(key))return rgbCache.get(key);
  let col=(material.color||new lib.Color(0xffffff)).clone().multiplyScalar(material.isMeshBasicMaterial?1:shade);col.convertLinearToSRGB();
  const rgb=[col.r,col.g,col.b].map(x=>Math.round(Math.min(1,Math.max(0,x))*255));rgbCache.set(key,rgb);return rgb;
}
class Painter {
  constructor(){this.domElement=canvas2d;}setSize(){}setPixelRatio(){}setClearColor(){}
  render(scene,camera){
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);camera.matrixWorldInverse.copy(camera.matrixWorld).invert();viewProj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const triangles=[]; const normalMatrix=new lib.Matrix3(), vp=new lib.Vector3(), wn=new lib.Vector3();
    scene.traverseVisible(o=>{
      if(!o.isMesh||!o.material?.visible)return;
      const mat=o.material, geom=o.geometry, attr=geom.attributes.position, norm=geom.attributes.normal, index=geom.index;
      if(o.name==='Suzy upright Vancouver rain umbrella'||mat.opacity<.15)return;
      const center=o.getWorldPosition(vp).project(camera);if(center.z>1.2||center.z< -1.4)return;
      // Tiny projected particles are handled as dots rather than hundreds of triangles.
      const tiny=geom.type==='SphereGeometry'&&geom.parameters.radius<.04;
      if(tiny){if(Math.abs(center.x)<1.05&&Math.abs(center.y)<1.05)triangles.push([center.z,1,...color(mat,1),Math.round((center.x*.5+.5)*W),Math.round((.5-center.y*.5)*H)]);return;}
      if(o.geometry.type==='CircleGeometry'&&mat.transparent)return; // composited ground plate already supplies floor.
      clipMat.multiplyMatrices(viewProj,o.matrixWorld);normalMatrix.getNormalMatrix(o.matrixWorld);
      const count=attr.count, points=new Array(count);
      for(let i=0;i<count;i++){v.fromBufferAttribute(attr,i).applyMatrix4(clipMat);points[i]=[(v.x*.5+.5)*W,(.5-v.y*.5)*H,v.z];}
      const len=index?index.count:count;
      for(let i=0;i<len;i+=3){
        const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2;
        const p=points[a],q=points[b],r=points[c];
        if([p,q,r].some(x=>x[2]<-1||x[2]>1))continue;
        if(Math.max(p[0],q[0],r[0])<0||Math.min(p[0],q[0],r[0])>W||Math.max(p[1],q[1],r[1])<0||Math.min(p[1],q[1],r[1])>H)continue;
        const ar=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
        if(ar>=-.10&&mat.side!==lib.DoubleSide)continue;
        if(Math.abs(ar)<.10)continue;
        if(norm)wn.fromBufferAttribute(norm,a).applyMatrix3(normalMatrix).normalize();else wn.set(0,1,0);
        const shade=mat.isMeshBasicMaterial?1:.63+.65*Math.max(0,wn.dot(ln));const col=color(mat,shade);
        if(mat.transparent&&mat.opacity<.5&&o.name.toLowerCase().includes('lens'))continue;
        triangles.push([(p[2]+q[2]+r[2])/3,0,...col,Math.round(p[0]),Math.round(p[1]),Math.round(q[0]),Math.round(q[1]),Math.round(r[0]),Math.round(r[1])]);
      }
    });
    triangles.sort((a,b)=>b[0]-a[0]);frameTriangles=triangles.map(x=>x.slice(1));
  }
}
global.THREE={...lib,WebGLRenderer:Painter};
require(model);
require(path.resolve(root,'film.js'));
(async()=>{for(let n=0;n<100&&!global.SignalFilm;n++)await new Promise(r=>setTimeout(r,20));if(!global.SignalFilm)throw Error(dom.status.textContent);
  SignalFilm.stop();for(let i=Math.round(rangeStart*fps);i<Math.min(Math.round(rangeEnd*fps),Math.round(SignalFilm.duration*fps));i++){SignalFilm.frameAt(i/fps,{quiet:true});const line=JSON.stringify({i,draw,tri:frameTriangles,pose:SignalFilm.getPose()});if(!process.stdout.write(line+'\n'))await new Promise(r=>process.stdout.once('drain',r));}
})().catch(e=>{console.error(e);process.exit(1);});
