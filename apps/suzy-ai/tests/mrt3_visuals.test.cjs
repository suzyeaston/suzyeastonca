const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const V=require("../suzy_ai/music/mrt3_visuals.js");
const sample=a=>({length:a.length,numberOfChannels:1,getChannelData:()=>a});
const signal=(freq,amp)=>sample(Float32Array.from({length:48000},(_,i)=>amp*Math.sin(i*freq*2*Math.PI/48000)));
const hash=rgba=>crypto.createHash("sha256").update(rgba).digest("hex");
test("bounded waveform analysis measures level, local variation, silence and texture",()=>{
 const quiet=V.features(signal(100,.1)),loud=V.features(signal(100,.5)),high=V.features(signal(4000,.5)),silence=V.features(sample(new Float32Array(48000)));
 assert.ok(loud.rms>quiet.rms*4);assert.ok(high.texture>loud.texture);assert.equal(silence.rms,0);assert.equal(silence.peak,0);assert.equal(silence.motion,0);
});
test("visual world is deterministic, adding samples introduces motifs without moving existing track positions",()=>{
 const v={id:"V1",group:"human",weight:.7,features:V.features(signal(180,.2))},m={id:"M1",group:"ai",profile:"strings",weight:.6,features:V.features(signal(400,.15))};
 const opts={seed:"original",format:"portrait",palette:"afterimage",tracks:[v],caption:"Sea of glass"};
 const a=V.makeScene(opts),b=V.makeScene(opts),c=V.makeScene({...opts,tracks:[v,m]});
 assert.equal(hash(a.rgba),hash(b.rgba));assert.notEqual(hash(a.rgba),hash(c.rgba));
 assert.deepEqual(a.descriptors.find(t=>t.id==="V1"),c.descriptors.find(t=>t.id==="V1"));
 assert.equal(c.descriptors.find(t=>t.id==="M1").type,"tower");
 assert.notEqual(hash(c.rgba),hash(V.makeScene({...opts,tracks:[v,{...m,features:V.features(signal(400,.7))}]}).rgba));
 assert.equal(hash(c.rgba),hash(V.makeScene({...opts,tracks:[m,v]}).rgba));
});
test("original palettes, dimensions and seed variation produce export-size finite images",()=>{
 for(const [format,[w,h,s]] of Object.entries(V.FORMATS)){
  const a=V.makeScene({format,seed:"a"}),b=V.makeScene({format,seed:"b",palette:"glacial"});
  assert.equal(a.rgba.length,w*h*4);assert.equal(a.width*s,format==="landscape"?1920:1080);
  assert.equal(a.height*s,format==="portrait"?1920:1080);assert.notEqual(hash(a.rgba),hash(b.rgba));
  assert.ok(a.rgba.every((x,i)=>i%4!==3||x===255));
  const unique=new Set();for(let i=0;i<a.rgba.length;i+=4)unique.add(Array.from(a.rgba.slice(i,i+3)).join(","));
  assert.ok(unique.size<=V.PALETTES.afterimage.length);
 }
});

test("animation has deterministic motion and reacts to time-local energy without moving sample identities",()=>{
 const sr=48000,data=new Float32Array(sr);data.fill(.6,sr/2);
 const envelope=V.envelope({...sample(data),sampleRate:sr});
 assert.equal(envelope.length,24);assert.equal(envelope[0],0);assert.ok(envelope[18]>.59);
 const track={id:"M1",group:"ai",profile:"percussion",weight:1,features:V.features(sample(data)),envelope};
 assert.equal(V.pulseAt(track,.2),0);assert.ok(V.pulseAt(track,.8)>.9);
 assert.equal(V.pulseAt({...track,muted:true},.8),0);
 assert.equal(V.pulseAt({...track,length_fraction:.5},.8),0);
 const opts={seed:"motion",format:"portrait",tracks:[track],time:4,phase:.2};
 const a=V.makeScene(opts),b=V.makeScene({...opts,time:4.5}),c=V.makeScene({...opts,phase:.8});
 assert.equal(hash(a.rgba),hash(V.makeScene(opts).rgba));
 assert.notEqual(hash(a.rgba),hash(b.rgba));assert.notEqual(hash(a.rgba),hash(c.rgba));
 assert.deepEqual(a.descriptors,b.descriptors);assert.deepEqual(a.descriptors,c.descriptors);
});
test("audio clock loops on exact boundaries and arrangement clamps to the last scene",()=>{
 assert.deepEqual(V.frameClock(4.25,4),{time:4.25,cycle:1,phase:.0625});
 assert.deepEqual(V.frameClock(8,4,3,true),{time:8,cycle:2,phase:0});
 assert.equal(V.frameClock(12,4,3,true).cycle,2);
 assert.equal(V.frameClock(0,0).phase,null);
});
