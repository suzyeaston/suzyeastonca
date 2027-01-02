const {test}=require('node:test');
const assert=require('node:assert/strict');
const {orbitPose,applyOrbit,nearestView,shotRail}=require('./orbit-camera.js');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9, `${a} != ${b}`);
test('real orbit: quarter turns and complete revolution',()=>{
 const c=[2,1,4],o={center:c,radius:5,height:1,period:8};
 for(let i=0;i<=4;i++){
  const p=orbitPose(i*2,o);
  close(Math.hypot(p.position[0]-c[0],p.position[2]-c[2]),5);
  close(p.position[1],2);
  close(p.position[0],c[0]+5*Math.sin(i*Math.PI/2));
  close(p.position[2],c[2]+5*Math.cos(i*Math.PI/2));
  assert.deepEqual(p.up,[0,1,0]);assert.deepEqual(p.target,c);
 }
});
test('camera adapter locks the target and upright horizon',()=>{
 let calls=[];
 const camera={position:{set:(...v)=>calls.push(v)},up:{set:(...v)=>calls.push(v)},lookAt:(...v)=>calls.push(v)};
 applyOrbit(camera,0,{center:[0,2,0],radius:4,height:0,period:8});
 assert.deepEqual(calls,[[0,2,4],[0,1,0],[0,2,0]]);
});
test('nearest angle wraps around 360 and never mirrors a portrait',()=>{
 const v=[{azimuth:0},{azimuth:Math.PI/2},{azimuth:Math.PI},{azimuth:3*Math.PI/2}];
 assert.equal(nearestView(v,-.1),v[0]);assert.equal(nearestView(v,4.6),v[3]);
 assert.equal(nearestView(v,Math.PI),v[2]);
});
test('rigid dolly is deterministic, eased and bounded',()=>{
 const a=shotRail(0),b=shotRail(1);
 assert.equal(shotRail(-2).zoom,a.zoom);assert.equal(shotRail(2).zoom,b.zoom);
 let last=a.zoom;
 for(let i=1;i<=20;i++){const n=shotRail(i/20);assert.ok(n.zoom>=last);last=n.zoom}
 assert.throws(()=>orbitPose(1,{radius:0}));
});
