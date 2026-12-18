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

test("Vancouver locations have deterministic distinct original plates, detailed pixels and route order",()=>{
 const scenes=V.CITY_ROUTE;
 assert.deepEqual(scenes,["waterfront","gastown","window","hastings","harbour"]);
 const opts={format:"portrait",palette:"afterimage",seed:"QA film",time:1,phase:.2};
 const frames=scenes.map(scene=>V.makeScene({...opts,scene}));
 assert.equal(new Set(frames.map(f=>hash(f.rgba))).size,scenes.length);
 for(let i=0;i<scenes.length;i++){
  const f=frames[i];
  assert.equal(f.width,360);assert.equal(f.height,640);assert.equal(f.width*f.scale,1080);assert.equal(f.height*f.scale,1920);
  assert.ok(new Set(f.indexed).size>14);
  assert.equal(hash(f.rgba),hash(V.makeScene({...opts,scene:scenes[i]}).rgba));
  assert.notEqual(hash(f.rgba),hash(V.makeScene({...opts,scene:scenes[i],time:2.1}).rgba));
  assert.equal(V.makeScene({...opts,scene:"route",sceneCycle:i}).scene,scenes[i]);
  assert.ok(V.SCENES[scenes[i]].landmarks.length);
 }
 assert.equal(V.resolveScene("route",scenes.length),"waterfront");
 assert.equal(V.formatSpec({scene:"latent",format:"portrait"})[0],180);
 assert.equal(V.formatSpec({scene:"harbour",format:"landscape"})[0],640);
});
test("Vancouver audio-linked window and traveller elements have stable identities",()=>{
 const t={id:"V1",group:"human",weight:.7,features:V.features(signal(180,.2)),envelope:[.1,.2,.5,.1]};
 const m={id:"M1",group:"ai",profile:"strings",weight:.7,features:V.features(signal(250,.2)),envelope:[.05,.6,.6,.05]};
 const opts={scene:"gastown",format:"square",seed:"Vancouver",tracks:[t,m],time:2};
 const a=V.makeScene({...opts,phase:.1}),b=V.makeScene({...opts,phase:.5});
 assert.notEqual(hash(a.rgba),hash(b.rgba));assert.deepEqual(a.descriptors,b.descriptors);
 assert.equal(a.descriptors.find(d=>d.id==="M1").type,"window light");
 assert.equal(a.descriptors.find(d=>d.id==="V1").type,"traveller");
});
test("silent GIF encoder creates a looping palette-based multi-frame stream",()=>{
 const a=V.makeScene({scene:"harbour",format:"square",time:0}),b=V.makeScene({scene:"harbour",format:"square",time:.125});
 const gif=V.encodeGIF([a.indexed,b.indexed],a.width,a.height,a.colors,8);
 const bytes=Buffer.from(gif);
 assert.equal(bytes.subarray(0,6).toString(),"GIF89a");
 assert.equal(bytes.readUInt16LE(6),360);assert.equal(bytes.readUInt16LE(8),360);
 assert.ok(bytes.includes(Buffer.from("NETSCAPE2.0")));assert.equal(bytes.at(-1),0x3b);
 assert.throws(()=>V.encodeGIF([new Uint8Array(3)],360,360,a.colors,8),/frame/);
});

test("harbour artwork is pixel-identical to the approved first edition in every shape",()=>{
 const expected={
  landscape:"9a117cf971b95392b259b78a0a0e0cd9c3c4d7f412036d70c67a51fae0f5dee8",
  portrait:"07b677903abec0dd37af83467e32b429d6bddbfdd0beaf77cdee44be0921e698",
  square:"e6ebf34ba97435b68608c27d750fdecab87b795c73e7bc565b803c925545199b"
 };
 for(const [format,digest] of Object.entries(expected)){
  const frame=V.makeScene({scene:"harbour",seed:"Appliance Latent Space",format,time:1.25});
  assert.equal(hash(frame.rgba),digest);
 }
});

test("reworked Vancouver streets and vinyl room render in each aspect and retain animation",()=>{
 for(const format of ["portrait","landscape","square"]){
  const frames=[];
  for(const scene of ["waterfront","gastown","window","hastings"]){
   const opts={scene,format,seed:"Appliance Latent Space",palette:"afterimage",time:1.25};
   const f=V.makeScene(opts),next=V.makeScene({...opts,time:1.5});
   assert.equal(f.rgba.length,f.width*f.height*4);
   assert.ok(f.indexed.every(c=>c<32));
   assert.ok(new Set(f.indexed).size>18);
   assert.equal(hash(f.rgba),hash(V.makeScene(opts).rgba));
   assert.notEqual(hash(f.rgba),hash(next.rgba));
   frames.push(hash(f.rgba));
   if(scene==="window"){
    const gif=V.encodeGIF([f.indexed,next.indexed],f.width,f.height,f.colors,8);
    assert.equal(Buffer.from(gif).subarray(0,6).toString(),"GIF89a");
   }
  }
  assert.equal(new Set(frames).size,4);
 }
});

test("film clips hold for their exact cycle ranges and route restarts within a clip",()=>{
 const settings={scene:"harbour",palette:"afterimage",seed:"original",caption:"",format:"landscape"};
 const clip={id:1,start:1,repeats:2,scene:"window",palette:"violet",seed:"record",caption:"Late night"};
 const route={...clip,id:2,start:3,repeats:3,scene:"route"};
 V.validateFilmClips([clip,route],7);
 const manifest=V.filmManifest([clip,route],7,192000,settings);
 assert.deepEqual(manifest.frames.map(f=>f.scene),["harbour","window","window","waterfront","gastown","window","harbour"]);
 assert.equal(manifest.frames[3].start_frame,576000);
 assert.equal(manifest.frames[1].caption,"Late night");
 assert.equal(manifest.frames[2].palette,"violet");
 assert.throws(()=>V.validateFilmClips([clip,{...route,start:2}],7),/overlap/);
 assert.throws(()=>V.validateFilmClips([{...clip,repeats:8}],7),/fit/);
 assert.throws(()=>V.validateFilmClips([{...clip,scene:"unknown"}],7),/settings/);
 assert.throws(()=>V.validateFilmClips([clip,{...route,id:1}],7),/fit/);
});

test("ten seconds of silent visual export accepts eighty frames with exact accumulated timing",()=>{
 const frames=Array.from({length:80},()=>Uint8Array.of(0,1,1,0)),colors=["#000000","#ffffff"];
 const bytes=V.encodeGIF(frames,2,2,colors,8);
 let count=0,centiseconds=0;
 for(let i=0;i<bytes.length-7;i++)if(bytes[i]===0x21&&bytes[i+1]===0xf9&&bytes[i+2]===4){count++;centiseconds+=bytes[i+4]+256*bytes[i+5];}
 assert.equal(count,80);assert.equal(centiseconds,1000);
 assert.throws(()=>V.encodeGIF([...frames,frames[0]],2,2,colors,8),/frame count/);
});
