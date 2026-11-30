/* Original local voice DSP. A 16-channel envelope vocoder and an
 * experimental three-voice granular pitch harmonizer. No model or uploads. */
(function(){
 "use strict";
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const hz=n=>440*Math.pow(2,(n-69)/12);
 class Band {
  constructor(rate,frequency){
   const w=2*Math.PI*frequency/rate, alpha=Math.sin(w)/(2*2.1), a=1+alpha;
   this.b=alpha/a;this.a1=-2*Math.cos(w)/a;this.a2=(1-alpha)/a;
   this.z1=0;this.z2=0;
  }
  run(x){const y=this.b*x+this.z1;this.z1=this.z2-this.a1*y;this.z2=-this.b*x-this.a2*y;return y;}
 }
 function estimatePitch(samples,rate){
  // Normalized difference on a short downsampled voice window. Prefer the
  // first strong local maximum rather than a lower octave multiple.
  let energy=0;for(let i=0;i<samples.length;i++)energy+=samples[i]*samples[i];
  if(energy/samples.length<.000025)return 0;
  const min=Math.max(2,Math.floor(rate/600)),max=Math.min(samples.length>>1,Math.ceil(rate/75));
  let prev=0,best=0,bestLag=0;
  for(let lag=min;lag<=max;lag++){
   let sum=0,a=0,b=0;
   for(let i=lag;i<samples.length;i++){const x=samples[i],y=samples[i-lag];sum+=x*y;a+=x*x;b+=y*y;}
   const score=sum/Math.sqrt(Math.max(1e-12,a*b));
   if(prev>.82&&score<prev&&lag-1>min)return rate/(lag-1);
   if(score>best){best=score;bestLag=lag;}
   prev=score;
  }
  return best>.78&&bestLag?rate/bestLag:0;
 }
 function targets(notes,pitch){
  const midi=69+12*Math.log2(pitch/440);
  return notes.slice(0,3).map(n=>{
   const nearest=n+12*Math.round((midi-n)/12);
   return Math.pow(2,(nearest-midi)/12);
  });
 }
 function polyblep(t,d){
  if(t<d){const x=t/d;return x+x-x*x-1;}
  if(t>1-d){const x=(t-1)/d;return x*x+x+x+1;}
  return 0;
 }
 class VoiceDSP {
  constructor(rate){
   this.rate=rate;this.mode="dry";this.mix=1;this.notes=[54,57,61,64];
   this.phase=new Float64Array(4);this.freq=new Float64Array(4);
   this.bands=Array.from({length:16},(_,i)=>{
    const freq=100*Math.pow(Math.min(7500,rate*.38)/100,i/15);
    return {voice:new Band(rate,freq),carrier:new Band(rate,freq),env:0};
   });
   this.attack=1-Math.exp(-1/(rate*.006));this.release=1-Math.exp(-1/(rate*.045));
   this.ring=new Float32Array(Math.ceil(rate*.15));this.write=0;
   this.window=Math.round(rate*.045);this.minDelay=Math.round(rate*.012);
   this.grains=new Float64Array([0,.21,.42]);this.ratios=new Float64Array([1,1,1]);this.wanted=[1,1,1];
   this.decimation=Math.max(1,Math.round(rate/4000));this.pitchRate=rate/this.decimation;
   this.pitchBuffer=new Float32Array(256);this.pitchOrdered=new Float32Array(256);
   this.pitchIndex=0;this.pitchCount=0;this.decimCount=0;this.decimSum=0;this.pitch=0;this.voiced=0;
  }
  set(value){
   if(["dry","vocoder","harmony"].includes(value.mode))this.mode=value.mode;
   if(Number.isFinite(value.mix))this.mix=clamp(value.mix,0,1);
   if(Array.isArray(value.notes)&&value.notes.length&&value.notes.length<=4&&value.notes.every(n=>Number.isInteger(n)&&n>=36&&n<=96)){
    this.notes=value.notes.slice();
    for(let i=0;i<this.notes.length;i++)this.freq[i]=hz(this.notes[i]);
    if(this.pitch)this.wanted=targets(this.notes,this.pitch);
   }
  }
  carrier(){
   let total=0;
   for(let i=0;i<this.notes.length;i++){
    const delta=(this.freq[i]||hz(this.notes[i]))/this.rate,t=this.phase[i];
    total+=2*t-1-polyblep(t,delta);this.phase[i]=(t+delta)%1;
   }
   return total/Math.sqrt(this.notes.length);
  }
  read(delay){
   const n=this.ring.length,p=(this.write-delay+n)%n,i=Math.floor(p),a=p-i;
   return this.ring[i]*(1-a)+this.ring[(i+1)%n]*a;
  }
  harmony(x){
   this.decimSum+=x;
   if(++this.decimCount===this.decimation){
    this.pitchBuffer[this.pitchIndex]=this.decimSum/this.decimation;
    this.pitchIndex=(this.pitchIndex+1)%this.pitchBuffer.length;
    this.decimCount=0;this.decimSum=0;
    if(++this.pitchCount>=128){
     this.pitchCount=0;
     for(let i=0;i<256;i++)this.pitchOrdered[i]=this.pitchBuffer[(i+this.pitchIndex)%256];
     this.pitch=estimatePitch(this.pitchOrdered,this.pitchRate);
     if(this.pitch)this.wanted=targets(this.notes,this.pitch);
    }
   }
   this.ring[this.write]=x;
   let wet=0;
   for(let i=0;i<3;i++){
    this.ratios[i]+=.001*(clamp(this.wanted[i]||1,.65,1.55)-this.ratios[i]);
    let p=this.grains[i]+(1-this.ratios[i])/this.window;p-=Math.floor(p);this.grains[i]=p;
    const q=(p+.5)%1,a=Math.sin(Math.PI*p)**2;
    wet+=(a*this.read(this.minDelay+p*this.window)+(1-a)*this.read(this.minDelay+q*this.window))/3;
   }
   this.write=(this.write+1)%this.ring.length;
   this.voiced+=.001*((this.pitch?1:0)-this.voiced);
   return wet*this.voiced+x*(1-this.voiced);
  }
  sample(raw){
   const x=Number.isFinite(raw)?raw:0;
   if(this.mode==="dry"||this.mix===0)return x;
   let wet=0;
   if(this.mode==="harmony")wet=this.harmony(x);
   else {
    const carrier=this.carrier();
    for(const b of this.bands){
     const mag=Math.abs(b.voice.run(x));
     b.env+=(mag>b.env?this.attack:this.release)*(mag-b.env);
     wet+=b.carrier.run(carrier)*b.env;
    }
    wet*=2.2;
   }
   return clamp(x*(1-this.mix)+wet*this.mix,-.95,.95);
  }
 }
 if(typeof module==="object"&&module.exports){module.exports={VoiceDSP,estimatePitch,targets};return;}
 class VoiceProcessor extends AudioWorkletProcessor{
  constructor(){super();this.dsp=new VoiceDSP(sampleRate);this.port.onmessage=e=>this.dsp.set(e.data||{});}
  process(inputs,outputs){
   const out=outputs[0]?.[0];if(!out)return true;
   const input=inputs[0]?.[0];
   for(let i=0;i<out.length;i++)out[i]=this.dsp.sample(input?.[i]||0);
   return true;
  }
 }
 registerProcessor("suzy-voice-fx",VoiceProcessor);
})();