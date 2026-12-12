/* Original JAM LAB clock and harmony palette. No audio service or model. */
(function(root){
 "use strict";
 const BANKS={
  noir:[["Am7",[57,60,64,67]],["Dm9",[50,53,60,64]],["Fmaj7",[53,57,60,64]],["E7",[52,56,59,62]]],
  chamber:[["F♯m7",[54,57,61,64]],["Amaj7",[57,61,64,68]],["Dmaj7",[50,54,57,61]],["E6",[52,56,59,61]]]
 };
 function nextBoundary(anchor,period,now,lead=.1){
  if(!Number.isFinite(period)||period<=0)throw Error("Invalid loop period");
  return anchor+Math.max(0,Math.ceil((now+lead-anchor)/period))*period;
 }
 function phaseOffset(anchor,period,at){return ((at-anchor)%period+period)%period;}
 function fadeEdges(samples,rate){
  const data=new Float32Array(samples),fade=Math.min(Math.floor(rate*.003),Math.floor(data.length/2));
  for(let i=0;i<fade;i++){const g=i/fade;data[i]*=g;data[data.length-1-i]*=g;}return data;
 }
 function gainFromDb(db){return Math.pow(10,Math.max(0,Math.min(30,Number(db)||0))/20);}
 function rmsDb(data){let energy=0;for(const s of data)energy+=s*s;return Math.max(-72,20*Math.log10(Math.max(1e-12,Math.sqrt(energy/Math.max(1,data.length)))));}
 const api={BANKS,nextBoundary,phaseOffset,fadeEdges,gainFromDb,rmsDb};
 if(typeof module==="object"&&module.exports)module.exports=api;else root.ToastLooper=api;
})(typeof globalThis!=="undefined"?globalThis:this);
