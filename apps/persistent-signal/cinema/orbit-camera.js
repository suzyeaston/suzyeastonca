/* Deterministic, upright, true orbit for any real 3D actor or simulator target.
 * Art plates are separate camera-angle illustrations, not a volumetric actor.
 * Compatible with Three.js camera.position.set() and camera.lookAt().
 */
(function(root,factory){
 const api=factory();
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.CinemaOrbit=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 const TAU=2*Math.PI;
 function clamp(x,a,b){return Math.max(a,Math.min(b,x));}
 function orbitPose(time,{center=[0,1.5,0],radius=5,height=0.35,period=32,startAzimuth=0,direction=1}={}){
  if(!Number.isFinite(time)||!Number.isFinite(radius)||radius<=0||!Number.isFinite(period)||period<=0||!Number.isFinite(height)||!Number.isFinite(startAzimuth)||![1,-1].includes(direction)||!Array.isArray(center)||center.length!==3||!center.every(Number.isFinite)) throw new Error('Invalid orbit parameters');
  const azimuth=startAzimuth+direction*TAU*time/period;
  return {azimuth,position:[center[0]+radius*Math.sin(azimuth),center[1]+height,center[2]+radius*Math.cos(azimuth)],target:center.slice(),up:[0,1,0]};
 }
 function applyOrbit(camera,time,options){
  const p=orbitPose(time,options);
  camera.position.set(...p.position);
  camera.up.set(...p.up);
  camera.lookAt(...p.target);
  return p;
 }
 // Choose the nearest painted view for a known azimuth. No mesh shear, row strips or flip.
 function nearestView(views,azimuth){
  if(!Array.isArray(views)||!views.length||!Number.isFinite(azimuth)||views.some(v=>!Number.isFinite(v.azimuth))) throw new Error('Provide angle-labelled views');
  const delta=a=>Math.abs(Math.atan2(Math.sin(a-azimuth),Math.cos(a-azimuth)));
  return views.reduce((best,v)=>delta(v.azimuth)<delta(best.azimuth)?v:best,views[0]);
 }
 // 2D optical reframing: an image is rigidly scaled and translated, never distorted.
 function shotRail(u,{fromZoom=1.02,toZoom=1.10,fromX=-0.015,toX=0.018,fromY=0,toY=-.012}={}){
  u=clamp(u,0,1); const e=u*u*(3-2*u);
  return {zoom:fromZoom+(toZoom-fromZoom)*e,x:fromX+(toX-fromX)*e,y:fromY+(toY-fromY)*e};
 }
 return {orbitPose,applyOrbit,nearestView,shotRail};
});
