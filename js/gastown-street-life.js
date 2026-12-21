(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GastownStreetLife = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Creative local-world scene, not a live GIS or vehicle tracking feed.
  function peopleFor(world, station) {
    if (!world || !world.parkingLot || !station || !station.sideEntranceFor) return [];
    const lot = world.parkingLot;
    if (!Array.isArray(lot.polygon) || lot.polygon.length < 7) return [];
    // The real parcel has a clear drive aisle between the Cordova entrance
    // and the harbour fence. Keep our walkers in that aisle instead of
    // accidentally putting them behind Waterfront Station's masonry walls.
    const entrance = { x: (lot.polygon[0].x + lot.polygon[1].x) / 2,
      z: (lot.polygon[0].z + lot.polygon[1].z) / 2 };
    const rear = { x: (lot.polygon[4].x + lot.polygon[5].x) / 2,
      z: (lot.polygon[4].z + lot.polygon[5].z) / 2 };
    const dx = rear.x - entrance.x, dz = rear.z - entrance.z;
    const length = Math.hypot(dx,dz) || 1;
    const lateral = { x: -dz/length, z: dx/length };
    function point(t, side) { return {
      x: entrance.x + dx*t + lateral.x*side,
      z: entrance.z + dz*t + lateral.z*side
    }; }
    const characters = [
      {id:'lot-chat-1',cue:'parking-smalltalk',t:0.26,side:-1.4},
      {id:'lot-chat-2',cue:'parking-smalltalk',t:0.34,side:1.4},
      {id:'lot-highfive-1',cue:'parking-highfive',t:0.49,side:-1.3},
      {id:'lot-highfive-2',cue:'parking-highfive',t:0.54,side:1.5},
      {id:'lot-walker-1',cue:'',t:0.69,side:-1.5},
      {id:'lot-walker-2',cue:'',t:0.75,side:1.2}
    ];
    return characters.map((item,i) => {
      const patrol = [point(item.t,item.side),point(Math.min(0.83,item.t+0.045),item.side)];
      return {
        id:item.id, role:'commuter',
        name:item.cue==='parking-highfive'?'Ticketed driver':'Parking lot reviewer',
        voiceCue:item.cue,
        dialogId:item.cue==='parking-highfive'?'parking_high_five':'parking_small_talk',
        behavior:'route_walk', interactRadius:2.9, silhouetteScale:0.93+(i%3)*0.045,
        patrol, idleSpot:patrol[0],
        companionGroup:i<2?'station-chat':i<4?'station-high-five':undefined
      };
    });
  }

  function bubble(THREE, label) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 96;
    const ctx = canvas.getContext('2d'); if (!ctx) return null;
    ctx.fillStyle = '#0c1b23'; ctx.strokeStyle = '#a8d8eb'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(20, 10); ctx.lineTo(236, 10); ctx.quadraticCurveTo(246, 10, 246, 20);
    ctx.lineTo(246, 67); ctx.quadraticCurveTo(246, 76, 236, 76);
    ctx.lineTo(142, 76); ctx.lineTo(128, 91); ctx.lineTo(116, 76);
    ctx.lineTo(20, 76); ctx.quadraticCurveTo(10, 76, 10, 65);
    ctx.lineTo(10, 20); ctx.quadraticCurveTo(10, 10, 20, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f4f7f8'; ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 128, 44);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map:texture, transparent:true, depthWrite:false}));
    sprite.position.set(0, 2.65, 0); sprite.scale.set(2.6, 0.98, 1);
    return sprite;
  }

  function makeBus(THREE, route=3) {
    const root = new THREE.Group(); root.name = route===3?'Illustrated Route 3 Waterfront electric trolley (non-live)':'Illustrated Route '+route+' Waterfront electric trolley (non-live)';
    root.userData.route=route;
    const blue = new THREE.MeshStandardMaterial({color:0x0866ae, roughness:0.6});
    const grey = new THREE.MeshStandardMaterial({color:0xc7d1d4, roughness:0.64});
    const steel = new THREE.MeshStandardMaterial({color:0x454e55, roughness:0.58});
    const yellow = new THREE.MeshStandardMaterial({color:0xf9bb31});
    const glass = new THREE.MeshStandardMaterial({color:0x203646, roughness:0.25, metalness:0.19});
    const tyre = new THREE.MeshStandardMaterial({color:0x181e24, roughness:0.9});
    const lamp = new THREE.MeshBasicMaterial({color:0xffecc1});
    function box(w,h,d,x,y,z,material) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
      m.position.set(x,y,z); root.add(m); return m;
    }
    box(2.55,2.75,10.65,0,1.85,0,grey);
    box(2.59,0.75,10.68,0,0.96,0,blue);
    box(2.60,0.18,10.70,0,1.42,0,yellow);
    box(2.60,0.12,10.71,0,3.25,0,blue);
    // Characteristic twin trolley collectors, rooftop electrical housing and
    // slim window mullions. Original geometry, deliberately light on draw calls.
    box(1.38,0.33,3.4,0,3.48,1.2,grey);
    function pole(start,end,radius,material) {
      const dx=end[0]-start[0], dy=end[1]-start[1], dz=end[2]-start[2];
      const length=Math.hypot(dx,dy,dz);
      const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,6),material);
      mesh.position.set((start[0]+end[0])/2,(start[1]+end[1])/2,(start[2]+end[2])/2);
      // Both collector poles lean rearward along local Z. No heavyweight
      // vector/quaternion dependencies in the lightweight scene test mock.
      mesh.rotation.x=Math.atan2(dz,dy);
      root.add(mesh);
    }
    for (const x of [-0.53,0.53]) {
      box(0.45,0.14,0.52,x,3.69,2.9,steel);
      pole([x,3.76,2.9],[x,5.42,5.8],0.055,steel);
      box(0.2,0.15,0.37,x,5.43,5.8,steel);
    }
    // Doors, mirrors, rear markers and low-profile bike rack distinguish the
    // vehicle from the old rectangular Route 50 placeholder.
    // +X is the right/curb side when the trolley faces local -Z.
    const doorPanels=[];
    for (const z of [-2.7,2.65]) {
      for (const half of [-1,1]) {
        const panel=box(0.075,1.64,0.53,1.34,1.82,z+half*0.28,glass);
        panel.name='Curbside trolley folding passenger door';
        doorPanels.push({mesh:panel,baseZ:panel.position.z,slide:half*0.50});
      }
      box(0.08,1.74,0.055,1.41,1.82,z,grey);
    }
    root.userData.doorPanels=doorPanels;
    for (const x of [-1.44,1.44]) {
      box(0.32,0.42,0.12,x,2.6,-5.25,steel);
    }
    box(1.9,0.14,0.28,0,0.72,-5.53,steel);
    box(1.82,0.09,0.12,0,1.04,-5.56,steel);
    for (const side of [-1,1]) {
      for (let i=-4;i<=4;i++) box(0.045,0.86,0.92,side*1.29,2.33,i*1.1,glass);
      for (const z of [-3.5,3.5]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.55,0.18,12),tyre);
        wheel.rotation.z = Math.PI/2; wheel.position.set(side*1.35,0.60,z); root.add(wheel);
      }
    }
    box(2.3,1.5,0.05,0,2.3,-5.35,glass);
    box(2.32,0.36,0.07,0,3.12,-5.43,tyre);
    for (const x of [-0.82,0.82]) box(0.27,0.13,0.06,x,1.15,-5.4,lamp);
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96;
      const cx = cv.getContext('2d');
      if (cx) {
        cx.fillStyle = '#091313'; cx.fillRect(0,0,512,96);
        cx.fillStyle = '#ffd158'; cx.font='bold 46px monospace'; cx.fillText(route===3?'3 WATERFRONT':route+' WATERFRONT',12,65);
        const t = new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace;
        const board = new THREE.Mesh(new THREE.PlaneGeometry(2.12,0.34),new THREE.MeshBasicMaterial({map:t}));
        board.position.set(0,3.12,-5.48); board.rotation.y=Math.PI; root.add(board);
      }
    }
    // Original website house-ad, locally generated, with no third-party
    // transit branding or remote textures. Keep TransLink bus livery intact.
    // One panel faces each side of the illustrated electric trolley.
    if (typeof document !== 'undefined' && document.createElement) {
      const adCanvas = document.createElement('canvas');
      adCanvas.width = 1024;
      adCanvas.height = 256;
      const ctx = adCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#11151d';
        ctx.fillRect(0, 0, 1024, 256);
        ctx.fillStyle = '#75fa73';
        ctx.font = 'bold 91px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('MAKE ART NOT WAR', 512, 128, 965);
        const adTexture = new THREE.CanvasTexture(adCanvas);
        adTexture.colorSpace = THREE.SRGBColorSpace;
        const adMaterial = new THREE.MeshBasicMaterial({
          map: adTexture, side: THREE.DoubleSide
        });
        for (const side of [-1, 1]) {
          const panel = new THREE.Mesh(new THREE.PlaneGeometry(4.75, 1.15), adMaterial);
          panel.name = 'MAKE ART NOT WAR trolley side advertisement';
          // Local bus runs along Z; plane local X is aligned with Z after yaw.
          panel.position.set(side * 1.354, 1.96, 0.22);
          panel.rotation.y = side * Math.PI / 2;
          root.add(panel);
        }
        root.userData.advertiser = 'MAKE ART NOT WAR';
      }
    }
    return root;
  }


  // Original lightweight meshes, not third-party models or live traffic.
  // Traffic follows the existing illustrated Cordova route; no road-network API.
  function makeStreetCar(THREE, index) {
    const car = new THREE.Group();
    car.name = 'Illustrated moving street car ' + (index + 1);
    const colors = [0x71858b, 0x9b4840, 0xc2ad8e, 0x334e69, 0x687b62, 0x9c9b94];
    const paint = new THREE.MeshStandardMaterial({color: colors[index % colors.length], roughness: 0.58});
    const glass = new THREE.MeshStandardMaterial({color:0x253b48, roughness:0.27});
    const rubber = new THREE.MeshStandardMaterial({color:0x1a2024,roughness:0.9});
    const headlight = new THREE.MeshBasicMaterial({color:0xffedc5});
    const taillight = new THREE.MeshBasicMaterial({color:0xa93c3c});
    function box(w,h,d,x,y,z,mat) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
      mesh.position.set(x,y,z);car.add(mesh);
    }
    box(1.9,0.65,4.15,0,0.68,0,paint);
    box(1.62,0.61,2.25,0,1.18,-0.18,glass);
    for(const side of [-1,1]) {
      for(const z of [-1.35,1.27]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.35,0.17,10),rubber);
        wheel.position.set(side*0.97,0.38,z);
        wheel.rotation.z = Math.PI/2;car.add(wheel);
      }
      box(0.3,0.16,0.06,side*0.67,0.65,-2.11,headlight);
      box(0.3,0.16,0.06,side*0.67,0.65,2.11,taillight);
    }
    return car;
  }

  // Vancouver-flavoured, ORIGINAL procedural soundscape. This does not
  // contain recorded conversations, unknown-language commuter samples,
  // copyrighted transit announcements, or externally hosted media.
  function makeLocalAmbience() {
    let ctx=null, master=null, active=false, nextGull=3.5, nextHorn=23, lastRoadWhoosh=-30;
    let currentWeather='clear', roadNoiseGain=null, rainNoiseGain=null;
    const AudioCtor = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    function makeTone(start,peak,end,length,volume) {
      if(!ctx || !active) return;
      const now=ctx.currentTime, osc=ctx.createOscillator(), amp=ctx.createGain();
      osc.type='sine';
      osc.frequency.setValueAtTime(start,now);
      osc.frequency.linearRampToValueAtTime(peak,now+length*0.5);
      osc.frequency.linearRampToValueAtTime(end,now+length);
      amp.gain.setValueAtTime(0.0001,now);
      amp.gain.linearRampToValueAtTime(volume,now+length*0.22);
      amp.gain.exponentialRampToValueAtTime(0.0001,now+length);
      osc.connect(amp);amp.connect(master);osc.start(now);osc.stop(now+length+0.02);
    }
    function initialize() {
      ctx=new AudioCtor();
      master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
      const sampleCount=Math.floor(ctx.sampleRate*2);
      const buffer=ctx.createBuffer(1,sampleCount,ctx.sampleRate);
      const samples=buffer.getChannelData(0);
      let seed=14071986;
      for(let i=0;i<samples.length;i++) {
        seed=(Math.imul(1664525,seed)+1013904223)>>>0;
        samples[i]=(seed/2147483648-1)*0.55;
      }
      // Clear weather: light, filtered city air. Rain: a separately gated,
      // brighter wash. Never leave a rain-like hiss playing when clear.
      for(const spec of [
        {type:'lowpass',hz:220,level:0.017,kind:'road'},
        {type:'highpass',hz:1200,level:0.10,kind:'rain'}
      ]) {
        const noise=ctx.createBufferSource();noise.buffer=buffer;noise.loop=true;
        const filter=ctx.createBiquadFilter();filter.type=spec.type;filter.frequency.value=spec.hz;
        const volume=ctx.createGain();volume.gain.value=spec.kind==='rain'?0:spec.level;
        noise.connect(filter);filter.connect(volume);volume.connect(master);noise.start();
        if(spec.kind==='rain')rainNoiseGain=volume;else roadNoiseGain=volume;
      }
      setWeather(currentWeather);
    }
    function setWeather(weather) {
      currentWeather=['clear','fog','drizzle','rain','thunderstorm'].includes(weather)?weather:'clear';
      if(!ctx)return;
      const rainLevel=currentWeather==='thunderstorm'?0.16:currentWeather==='rain'?0.10:currentWeather==='drizzle'?0.035:0;
      if(rainNoiseGain)rainNoiseGain.gain.setTargetAtTime(rainLevel,ctx.currentTime,0.4);
      if(roadNoiseGain)roadNoiseGain.gain.setTargetAtTime(rainLevel?0.008:0.017,ctx.currentTime,0.4);
    }
    function start() {
      if(!AudioCtor) return false;
      try {
        if(!ctx) initialize();
        active=true;
        master.gain.setTargetAtTime(0.75,ctx.currentTime,0.35);
        if(ctx.state==='suspended') ctx.resume().catch(()=>{});
        return true;
      } catch(error) {
        active=false;
        return false; // Ambient failure must never block the walk.
      }
    }
    function stop() {
      active=false;
      if(master && ctx) master.gain.setTargetAtTime(0,ctx.currentTime,0.16);
    }
    function update(seconds) {
      if(!active || !ctx || (typeof document!=='undefined' && document.hidden)) return;
      if(seconds>=nextGull) {
        makeTone(890,1190,740,0.48,0.015);
        nextGull=seconds+9.5+(Math.sin(seconds*0.3)+1)*3.7;
      }
      if(seconds>=nextHorn) {
        makeTone(115,128,110,1.45,0.008);
        nextHorn=seconds+44;
      }
      // Soft intermittent street-crossing tone, vehicle hiss and a
      // waterfront ferry horn. These are procedural effects, not recordings.
      if(Math.floor(seconds)%17===3 && seconds-lastRoadWhoosh>16){
        makeTone(175,280,110,1.2,0.014);lastRoadWhoosh=seconds;
      }
    }
    return {start,stop,update,setWeather};
  }

  // The authored W Cordova route runs SE from Waterfront. Its mapped Spencer
  // Building/Harbour Centre frontage is on the right-hand (south) sidewalk.
  // This is a game-world stop, not a claim about today's TransLink service.
  function makeHarbourCentreStop(THREE,root,segments,world) {
    if(segments.length<5 || !world || !Array.isArray(world.buildings) ||
       !world.buildings.some(building=>building.id==='feature-16'))return null;
    const seg=segments[3],distance=seg.from+seg.length*0.4;
    const dx=seg.b.x-seg.a.x,dz=seg.b.z-seg.a.z,norm=Math.hypot(dx,dz)||1;
    const f={x:dx/norm,z:dz/norm},right={x:-dz/norm,z:dx/norm};
    const bus={x:seg.a.x+dx*0.4,z:seg.a.z+dz*0.4};
    // Front boarding door: 2.7m forward from bus centre, 1.35m on right.
    const door={x:bus.x+f.x*2.7+right.x*1.35,z:bus.z+f.z*2.7+right.z*1.35};
    const curb={x:door.x+right.x*2.05,z:door.z+right.z*2.05};
    const stopRoot=new THREE.Group();stopRoot.name='Harbour Centre eastbound bus stop';
    const steel=new THREE.MeshStandardMaterial({color:0x596f7d,roughness:0.75});
    const blue=new THREE.MeshStandardMaterial({color:0x096fab,roughness:0.63});
    const skin=new THREE.MeshStandardMaterial({color:0xd3a17e,roughness:0.9});
    const navy=new THREE.MeshStandardMaterial({color:0x293947,roughness:0.9});
    const coats=[0x4f7991,0xc28055,0x7c739e,0x66946d,0x9e606c];
    const yaw=Math.atan2(-dx,-dz);
    function block(group,name,w,h,d,x,y,z,material){
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
      mesh.name=name;mesh.position.set(x,y,z);group.add(mesh);return mesh;
    }
    function put(group,x,z){group.position.set(x,0.12,z);}
    const pole=new THREE.Group();pole.name='Route 3 bus stop sign and pole';
    put(pole,curb.x-f.x*2.25+right.x*0.55,curb.z-f.z*2.25+right.z*0.55);
    const post=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.055,3.05,7),steel);
    post.name='Bus stop post';post.position.y=1.53;pole.add(post);
    block(pole,'Blue BUS STOP sign',0.81,0.94,0.10,0,3.18,0,blue);
    if(typeof document!=='undefined'&&document.createElement){
      const cv=document.createElement('canvas');cv.width=256;cv.height=320;
      const ctx=cv.getContext('2d');
      if(ctx){
        ctx.fillStyle='#086eb1';ctx.fillRect(0,0,256,320);
        ctx.fillStyle='#ffffff';ctx.font='bold 47px sans-serif';
        ctx.textAlign='center';ctx.fillText('BUS',128,70);
        ctx.fillText('STOP',128,135);ctx.font='bold 112px sans-serif';
        ctx.fillText('3',128,268);
        const texture=new THREE.CanvasTexture(cv);texture.colorSpace=THREE.SRGBColorSpace;
        const sign=new THREE.Mesh(new THREE.PlaneGeometry(0.82,0.96),
          new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide}));
        sign.position.set(0,3.18,0.057);sign.name='BUS STOP 3 route label';
        pole.add(sign);
      }
    }
    pole.rotation.y=yaw;stopRoot.add(pole);
    const bench=new THREE.Group();bench.name='Harbour Centre waiting bench';
    put(bench,curb.x-f.x*5.0+right.x*0.68,curb.z-f.z*5.0+right.z*0.68);
    bench.rotation.y=yaw;
    block(bench,'Bus bench seat',0.52,0.12,1.6,0,0.5,0,steel);
    block(bench,'Bus bench backrest',0.10,0.75,1.6,0.26,0.87,0,blue);
    stopRoot.add(bench);

    function commuter(i,name) {
      const person=new THREE.Group();person.name=name;
      const jacket=new THREE.MeshStandardMaterial({color:coats[i%coats.length],roughness:0.84});
      block(person,'coat',0.48,0.71,0.31,0,1.03,0,jacket);
      const head=new THREE.Mesh(new THREE.SphereGeometry(0.23,8,6),skin);
      head.position.y=1.63;person.add(head);
      for(const side of [-1,1]){
        block(person,'leg',0.18,0.67,0.21,side*0.13,0.35,0,navy);
        block(person,'arm',0.15,0.61,0.19,side*0.34,0.96,0,jacket);
      }
      stopRoot.add(person);return person;
    }
    const boarding=Array.from({length:3},(_,i)=>
      commuter(i,'Harbour Centre boarding commuter '+(i+1)));
    const alighting=Array.from({length:2},(_,i)=>{
      const person=commuter(i+3,'Harbour Centre alighting commuter '+(i+1));
      person.visible=false;return person;
    });
    root.add(stopRoot);
    root.userData.busStop={
      name:'Harbour Centre eastbound bus stop',direction:'eastbound',
      curbSide:'right',distance,position:{x:curb.x,z:curb.z}
    };
    return {distance,dwellSeconds:8,door,curb,f,right,boarding,alighting};
  }

  function updateHarbourCentrePassengers(stop,visiting) {
    if(!stop)return;
    const {f,right,door,curb}=stop,elapsed=visiting?visiting.elapsed:0;
    const clamp=value=>Math.max(0,Math.min(1,value));
    const lerp=(a,b,t)=>a+(b-a)*t;
    stop.boarding.forEach((person,i)=>{
      const from={x:curb.x-f.x*(1.75+i*1.15)+right.x*(0.2+(i%2)*0.42),
        z:curb.z-f.z*(1.75+i*1.15)+right.z*(0.2+(i%2)*0.42)};
      const t=visiting?clamp((elapsed-2.45-i*1.1)/1.2):0;
      person.visible=t<0.99;
      person.position.set(lerp(from.x,door.x,t),0.12,lerp(from.z,door.z,t));
      person.rotation.y=Math.atan2(from.x-door.x,from.z-door.z);
      person.userData.boardingProgress=t;
    });
    stop.alighting.forEach((person,i)=>{
      const start=0.45+i*0.95,t=clamp((elapsed-start)/1.5);
      const dest={x:curb.x+f.x*(2+i*1.3)+right.x*0.8,
        z:curb.z+f.z*(2+i*1.3)+right.z*0.8};
      person.visible=!!visiting&&elapsed>=start;
      person.position.set(lerp(door.x,dest.x,t),0.12,lerp(door.z,dest.z,t));
      person.rotation.y=Math.atan2(door.x-dest.x,door.z-dest.z);
      person.userData.alightingProgress=person.visible?t:0;
    });
  }

  function granvilleTrolleySample(path,seconds,index=0){
    if(!Array.isArray(path)||path.length<2)return null;
    let total=0;
    const segments=path.slice(1).map((b,i)=>{
      const a=path[i],length=Math.hypot(b.x-a.x,b.z-a.z),from=total;
      total+=length;return {a,b,length,from};
    }).filter(s=>s.length>0);
    if(!total)return null;
    const speed=5.2,period=total/speed+6;
    const phase=((seconds+39+index*period/2)%period+period)%period;
    const distance=Math.min(total,phase*speed);
    const seg=segments.find(s=>distance<=s.from+s.length)||segments[segments.length-1];
    const t=(distance-seg.from)/seg.length,dx=seg.b.x-seg.a.x,dz=seg.b.z-seg.a.z,dy=seg.b.y-seg.a.y;
    return {x:seg.a.x+dx*t,z:seg.a.z+dz*t,y:seg.a.y+dy*t+.12,
      yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,seg.length),visible:phase<total/speed};
  }
  function create(THREE, world, station) {
    const root = new THREE.Group(); root.name='Station East street life';
    const ambience=makeLocalAmbience();
    // Keep the lot central aisle open: do not generate a marker pillar or lantern.
    const centerline = world && world.route && world.route.centerline;
    let buses=[], segments=[], total=0, cars=[], lotCar=null, stop=null;
    let waterCars=[], waterSegments=[], waterTotal=0;
    const granvillePath=station&&station.granvilleTrolleyPathFor?station.granvilleTrolleyPathFor(world):[];
    const granvilleBuses=granvillePath.length>1?[makeBus(THREE,10),makeBus(THREE,10)]:[];
    granvilleBuses.forEach((bus,index)=>{
      bus.name+=' / Granville northbound '+(index+1);bus.rotation.order='YXZ';root.add(bus);
    });
    if(Array.isArray(centerline) && centerline.length>=3) {
      const first=centerline.slice(0,9);
      const points=first.map((pt,i)=>{
        const before=first[Math.max(i-1,0)],after=first[Math.min(i+1,first.length-1)];
        const dx=after.x-before.x,dz=after.z-before.z,norm=Math.hypot(dx,dz)||1;
        return {x:pt.x-dz/norm*3.2,z:pt.z+dx/norm*3.2};
      });
      for(let i=1;i<points.length;i++) {
        const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.z-a.z);
        segments.push({a,b,length,from:total});total+=length;
      }
      buses=[makeBus(THREE),makeBus(THREE)];
      buses.forEach((bus,i)=>{bus.name+=' / vehicle '+(i+1);root.add(bus);});
      cars=Array.from({length:4},(_,i)=>makeStreetCar(THREE,i));
      cars.forEach(car=>root.add(car));
      stop=makeHarbourCentreStop(THREE,root,segments,world);

      // Water Street is NOT the Cordova trolley corridor. Run separate
      // mapped one-way WESTBOUND traffic from the Cambie/Steam Clock end
      // back toward Waterfront. No eastbound motor vehicles are spawned.
      const waterRoute=centerline.slice(7);
      for(let i=1;i<waterRoute.length;i++){
        const a=waterRoute[i-1],b=waterRoute[i];
        const length=Math.hypot(b.x-a.x,b.z-a.z);
        waterSegments.push({a,b,from:waterTotal,length});
        waterTotal+=length;
      }
      if(waterTotal>15){
        waterCars=Array.from({length:3},(_,i)=>makeStreetCar(THREE,i+5));
        waterCars.forEach((car,i)=>{
          car.name='Water Street one-way westbound car '+(i+1);
          car.userData.travelDirection='westbound';
          root.add(car);
        });
        root.userData.waterStreetTraffic={
          direction:'westbound',oneWay:true,
          start:'Water & Cambie',end:'Waterfront / Water Street',
          laneOffsetMetres:1.75
        };
      }
    }
    if(world && world.parkingLot && world.parkingLot.center && world.parkingLot.polygon && world.parkingLot.polygon.length>=2) {
      const lot=world.parkingLot;
      const entrance={x:(lot.polygon[0].x+lot.polygon[1].x)/2,z:(lot.polygon[0].z+lot.polygon[1].z)/2};
      const end={x:entrance.x+(lot.center.x-entrance.x)*0.78,z:entrance.z+(lot.center.z-entrance.z)*0.78};
      lotCar={mesh:makeStreetCar(THREE,4),entrance,end};
      lotCar.mesh.name='Slow moving illustrated Station East arrival';
      root.add(lotCar.mesh);
    }
    function along(distance,lateral,reverse,mesh) {
      if(!total || !segments.length) return;
      const d=((distance%total)+total)%total;
      const segment=segments.find(s=>d<=s.from+s.length)||segments[segments.length-1];
      const t=Math.max(0,Math.min(1,(d-segment.from)/(segment.length||1)));
      const dx=segment.b.x-segment.a.x,dz=segment.b.z-segment.a.z;
      const norm=Math.hypot(dx,dz)||1;
      mesh.position.set(segment.a.x+dx*t+dz/norm*lateral,0.12,segment.a.z+dz*t-dx/norm*lateral);
      mesh.rotation.y=Math.atan2(-dx,-dz)+(reverse?Math.PI:0);
    }
    function alongWaterWestbound(progress,mesh){
      if(!waterTotal||!waterSegments.length)return;
      const travel=((progress%waterTotal)+waterTotal)%waterTotal;
      const distance=waterTotal-travel;
      const seg=waterSegments.find(s=>distance<=s.from+s.length)||
        waterSegments[waterSegments.length-1];
      const t=Math.max(0,Math.min(1,(distance-seg.from)/(seg.length||1)));
      const dx=seg.b.x-seg.a.x,dz=seg.b.z-seg.a.z;
      const norm=Math.hypot(dx,dz)||1;
      // Westbound travel's right-hand lane is the NORTH curb.
      const northOffset=1.75;
      mesh.position.set(seg.a.x+dx*t+dz/norm*northOffset,0.12,
        seg.a.z+dz*t-dx/norm*northOffset);
      mesh.rotation.y=Math.atan2(-dx,-dz)+Math.PI;
    }
    function update(seconds) {
      granvilleBuses.forEach((bus,index)=>{
        const sample=granvilleTrolleySample(granvillePath,seconds,index);
        bus.position.set(sample.x,sample.y,sample.z);
        bus.rotation.y=sample.yaw;bus.rotation.x=sample.pitch;bus.visible=sample.visible;
      });
      // Eastbound trolleys keep right (south side) on W Cordova.
      let visiting=null;
      buses.forEach((bus,index)=>{
        if(!stop){
          along(seconds*4.1+20+index*total/2,0,false,bus);
          return;
        }
        const speed=4.1,approach=stop.distance/speed;
        const period=total/speed+stop.dwellSeconds;
        const phase=((seconds+20/speed+index*period/2)%period+period)%period;
        const dwelling=phase>=approach&&phase<approach+stop.dwellSeconds;
        const elapsed=dwelling?phase-approach:0;
        const distance=phase<approach?phase*speed:
          dwelling?stop.distance:stop.distance+(phase-approach-stop.dwellSeconds)*speed;
        along(distance,0,false,bus);
        const clamp=value=>Math.max(0,Math.min(1,value));
        const opening=dwelling?Math.min(clamp(elapsed/0.65),
          clamp((stop.dwellSeconds-elapsed)/0.65)):0;
        (bus.userData.doorPanels||[]).forEach(panel=>{
          panel.mesh.position.z=panel.baseZ+panel.slide*opening;
        });
        bus.userData.atStop=dwelling;bus.userData.doorOpen=opening;
        if(dwelling)visiting={bus,elapsed};
      });
      cars.forEach((car,index)=>{
        // Opposing westbound cars keep right (north side) on W Cordova.
        const distance=seconds*(3.0+index*0.5)+index*total/4;
        along(total-distance,6.4,true,car);
      });
      updateHarbourCentrePassengers(stop,visiting);
      waterCars.forEach((car,index)=>{
        // Spacing and speeds vary, but ALL cars remain westbound.
        alongWaterWestbound(seconds*(3.1+index*0.35)+index*waterTotal/3,car);
      });
      if(lotCar) {
        const cycle=(seconds*0.115)%2, inbound=cycle<1;
        const t=inbound?cycle:2-cycle;
        const {entrance,end,mesh}=lotCar;
        const dx=end.x-entrance.x,dz=end.z-entrance.z;
        mesh.position.set(entrance.x+dx*t,0.12,entrance.z+dz*t);
        mesh.rotation.y=Math.atan2(-dx,-dz)+(inbound?0:Math.PI);
      }
      ambience.update(seconds);
    }
    update(0);
    return {root,update,startAudio:ambience.start,stopAudio:ambience.stop,setWeather:ambience.setWeather};
  }

  // Water Street heritage art-direction layer. GIS route points are authoritative;
  // facades and street furniture are illustrative, never surveyed placements.
  // Draw-call budget: shared materials and a small number of sampled frontage bays.
  function createWaterStreetDetails(THREE, world) {
    const root = new THREE.Group();
    root.name = 'Water Street / heritage streetscape and Steam Clock walk';
    const route = world && world.route && world.route.centerline;
    if (!Array.isArray(route) || route.length < 13) return root;
    const iron = new THREE.MeshStandardMaterial({color:0x252b2c,roughness:0.62,metalness:0.46});
    const stone = new THREE.MeshStandardMaterial({color:0xb8aa94,roughness:0.88});
    const lightStone = new THREE.MeshStandardMaterial({color:0xd4c7b0,roughness:0.86});
    const brick = [
      new THREE.MeshStandardMaterial({color:0x8a463b,roughness:0.9}),
      new THREE.MeshStandardMaterial({color:0x9e5844,roughness:0.9}),
      new THREE.MeshStandardMaterial({color:0x786356,roughness:0.9}),
      new THREE.MeshStandardMaterial({color:0x6e3a32,roughness:0.9})
    ];
    const shop = new THREE.MeshStandardMaterial({color:0x253940,roughness:0.65,metalness:0.16});
    const glass = new THREE.MeshStandardMaterial({color:0x375467,roughness:0.24,metalness:0.24});
    const warmGlass = new THREE.MeshStandardMaterial({color:0x74919a,emissive:0x71512e,emissiveIntensity:0.18,roughness:0.3});
    const foliage = new THREE.MeshStandardMaterial({color:0x3f5037,roughness:0.9});
    const wood = new THREE.MeshStandardMaterial({color:0x6c4935,roughness:0.85});
    const globe = new THREE.MeshStandardMaterial({color:0xffe6bb,emissive:0xffc883,emissiveIntensity:0.24,roughness:0.46});
    const darkRoad = new THREE.MeshStandardMaterial({color:0x624039,roughness:0.84,metalness:0.03});
    function box(group,name,x,y,z,w,h,d,mat) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
      m.position.set(x,y,z);m.name=name;m.castShadow=false;m.receiveShadow=true;
      group.add(m);return m;
    }
    function cylinder(group,name,x,y,z,r,h,mat,edges) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,edges||8),mat);
      m.position.set(x,y,z);m.name=name;m.castShadow=false;group.add(m);return m;
    }
    function join(group,name,a,b,r,mat) {
      const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
      const len=Math.hypot(dx,dy,dz);
      if(len<0.01)return;
      const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,6),mat);
      mesh.name=name;
      mesh.position.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
      if(mesh.quaternion && typeof mesh.quaternion.setFromUnitVectors==='function' && THREE.Vector3) {
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(dx,dy,dz).normalize());
      } else {
        mesh.rotation.x=Math.atan2(dz,dy);
        mesh.rotation.z=-Math.atan2(dx,Math.hypot(dy,dz));
      }
      group.add(mesh);
    }
    function frame(i) {
      const a=route[i],b=route[i+1],dx=b.x-a.x,dz=b.z-a.z;
      const length=Math.hypot(dx,dz)||1;
      return {x:(a.x+b.x)/2,z:(a.z+b.z)/2,length,
        yaw:Math.atan2(-dx,-dz)};
    }
    function slab(i,width,material,y) {
      const f=frame(i);
      const pane=new THREE.Mesh(new THREE.PlaneGeometry(width,f.length+0.16),material);
      pane.rotation.set(-Math.PI/2,f.yaw,0,'YXZ');
      pane.position.set(f.x,y||0.04,f.z);
      pane.name='Water Street brick roadway / historic paver lane';
      pane.receiveShadow=true;pane.renderOrder=2;root.add(pane);
    }
    // Self-authored repeating brick pattern. No third-party Street View
    // imagery or geolocation textures are reproduced in the simulator.
    let paving=darkRoad;
    if(typeof document!=='undefined' && document.createElement && THREE.CanvasTexture) {
      const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
      const cx=canvas.getContext('2d');
      if(cx) {
        cx.fillStyle='#634037';cx.fillRect(0,0,256,256);
        for(let row=0;row<16;row++){
          for(let col=-1;col<9;col++){
            const x=col*34+(row%2)*17,y=row*16,shade=(row*11+col*7+53)%5;
            cx.fillStyle=['#895244','#78443a','#995c4e','#70463d','#815248'][Math.abs(shade)];
            cx.fillRect(x+1,y+1,32,14);
            cx.fillStyle='rgba(228,182,143,.07)';cx.fillRect(x+2,y+2,30,1);
          }
        }
        const texture=new THREE.CanvasTexture(canvas);
        texture.wrapS=THREE.RepeatWrapping;texture.wrapT=THREE.RepeatWrapping;
        texture.repeat.set(1.4,4);
        texture.colorSpace=THREE.SRGBColorSpace;
        texture.anisotropy=4;
        paving=new THREE.MeshStandardMaterial({map:texture,color:0xb6a49a,roughness:0.79,metalness:0.09});
      }
    }
    // Indices 9-15 belong to Water Street, not the West Cordova trolley zone.
    for(let i=7;i<route.length-1;i++)slab(i,10.4,paving,0.055);

    function sign(group,label,x,y,z,w,mat) {
      // Simple original shop signs; no historic or current tenant claims.
      const plate=box(group,label+' signboard',x,y,z,w,0.43,0.16,mat);
      plate.userData.displayLabel=label;return plate;
    }
    // The GIS building meshes supply the wall footprints. This is furniture
    // on the sidewalks only, not a pedestrianized or blocked roadway.
    //
    // Three.js heading convention: local -Z points east along the route,
    // local X is CROSS-STREET. The previous code mistakenly used local Z for
    // the curb offset, putting whole rows of chain bollards, lamps and trees
    // directly into the driving lane.
    const roadwayHalfWidth=5.2; // illustrated paver slab: 10.4 m
    const sidewalkX=roadwayHalfWidth+2.2;
    for(let i=7;i<route.length-1;i++){
      const f=frame(i);
      for(const side of [-1,1]) {
        const street=new THREE.Group();
        street.name='Water Street heritage sidewalk furniture';
        street.position.set(f.x,0,f.z);
        street.rotation.y=f.yaw;
        street.userData={
          sideOfWaterStreet:side<0?'north':'south',
          roadwayHalfWidth, sidewalkOffset:side*sidewalkX,
          mappedRouteSegment:i
        };
        root.add(street);
        const x=side*sidewalkX;

        // Real short chains frame the Steam Clock's north-side sidewalk,
        // not the roadway, and certainly not every block of Water Street.
        if(i===route.length-2 && side===-1){
          const chainX=side*(roadwayHalfWidth+0.85);
          for(let n=-1;n<=1;n++){
            const z=n*5.1;
            cylinder(street,'Black cast iron chain bollard',chainX,0.48,z,0.085,0.95,iron);
            cylinder(street,'Bollard spherical cap',chainX,1.02,z,0.13,0.18,iron);
            if(n<1){
              const next=z+5.1;
              join(street,'Sagging heritage curb chain',
                {x:chainX,y:0.87,z},{x:chainX,y:0.65,z:(z+next)/2},0.023,iron);
              join(street,'Sagging heritage curb chain',
                {x:chainX,y:0.65,z:(z+next)/2},
                {x:chainX,y:0.87,z:next},0.023,iron);
            }
          }
        }
        // Distinctive five-globe Gastown lamps line the SIDEWALK, not
        // the centre of the street. Local Z is the along-street position.
        if(i%2===1){
          cylinder(street,'Gastown five-globe iron lamppost',x,2.65,0,0.10,5.2,iron);
          const globeOffsets=[
            {dx:0,dz:0,y:5.65},
            {dx:-0.48,dz:0,y:4.96},{dx:0.48,dz:0,y:4.96},
            {dx:0,dz:-0.48,y:4.96},{dx:0,dz:0.48,y:4.96}
          ];
          globeOffsets.forEach(offset=>{
            if(offset.dx||offset.dz)join(street,'Lamp ornate bracket',
              {x,y:4.74,z:0},
              {x:x+offset.dx,y:offset.y-0.12,z:offset.dz},
              0.045,iron);
            const orb=new THREE.Mesh(new THREE.SphereGeometry(0.23,9,7),globe);
            orb.name='Five globe heritage street light';
            orb.position.set(x+offset.dx,offset.y,offset.dz);
            street.add(orb);
          });
        }
        if(i%3===1) {
          // Trees stand inside sidewalk grates. Crown branches are modest
          // enough to stay above the sidewalk instead of cutting through
          // traffic at Suzy's head height.
          const treeX=side*(sidewalkX+0.35),treeZ=3.3;
          cylinder(street,'Water Street mature tree trunk',treeX,2,treeZ,0.21,3.8,wood);
          for(const arm of [-1,1]){
            join(street,'Gastown street tree winter branches',
              {x:treeX,y:3.4,z:treeZ},
              {x:treeX+arm*0.9,y:5.5,z:treeZ+0.65},0.065,wood);
            join(street,'Gastown mature tree branching crown',
              {x:treeX+arm*0.65,y:4.85,z:treeZ+0.4},
              {x:treeX+arm*1.25,y:6.7,z:treeZ+1.15},0.034,wood);
            join(street,'Gastown mature tree fine canopy',
              {x:treeX+arm*0.8,y:5.2,z:treeZ+0.6},
              {x:treeX+arm*1.2,y:6.85,z:treeZ-0.7},0.025,wood);
          }
          box(street,'Iron street-tree grate',treeX,0.15,treeZ,1.6,0.04,1.6,iron);
        }
        if(i===11 || i===14){
          box(street,'Gastown sidewalk bench seat',side*(sidewalkX+0.38),
            0.56,-2,0.5,0.12,1.6,wood);
          for(const z of [-2.55,-1.45])
            box(street,'Iron bench leg',side*(sidewalkX+0.38),
              0.3,z,0.14,0.54,0.09,iron);
          box(street,'Gastown bicycle rack',side*(sidewalkX+0.16),
            0.56,3.0,0.55,1,0.13,iron);
        }
      }
    }
    // A compact serviced delivery van at the curb, not a free-floating
    // fast traffic car; place it after the Steam Clock plaza approach.
    const vf=frame(12),delivery=new THREE.Group();
    delivery.name='Water Street parked local delivery van';
    delivery.position.set(vf.x,0.12,vf.z);
    // Parked on the north/right curb for westbound vehicles.
    delivery.rotation.y=vf.yaw+Math.PI;
    box(delivery,'White courier van body',4.3,1.45,-3.4,2.1,2.25,4.6,lightStone);
    box(delivery,'Van windscreen',4.3,1.75,-5.74,1.85,1.12,0.09,glass);
    for(const x of [3.15,5.45])for(const z of [-4.8,-2.3]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(0.46,0.46,0.15,10),iron);
      wheel.rotation.z=Math.PI/2;wheel.position.set(x,0.52,z);delivery.add(wheel);
    }
    root.add(delivery);

    // The old route abruptly stopped at Cambie: the camera saw a hard
    // white void between the Steam Clock and the mapped buildings. Extend
    // illustrative road surfaces along the real public street corridors,
    // without changing navmesh, GIS footprints or collision boundaries.
    const clock=(world.landmarks||[]).find(p=>p.id==='steam-clock');
    if(clock){
      const intersection=new THREE.Group();
      intersection.name='Water and Cambie open brick intersection';
      const asphalt=new THREE.MeshStandardMaterial({color:0x6c6158,roughness:0.97});
      const brickCorner=new THREE.MeshStandardMaterial({color:0x89574a,roughness:0.93});
      // Different street types need distinct vertical layers. Previous PR
      // placed five overlapping surfaces at y=0.046, directly under the
      // existing y=0.055 brick lane. Depth fighting caused the clock-side
      // sidewalk to flash and paint broad triangles while moving/flying.
      function pavement(name,a,b,width,material,height){
        const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
        if(length<0.1)return;
        const pane=new THREE.Mesh(new THREE.PlaneGeometry(width,length),material);
        pane.name=name;
        pane.rotation.set(-Math.PI/2,Math.atan2(-dx,-dz),0,'YXZ');
        pane.position.set((a.x+b.x)/2,height,(a.z+b.z)/2);
        pane.receiveShadow=false;
        pane.renderOrder=height>=0.10?5:3;
        pane.userData={surfaceLevel:height,nonCollidable:true};
        intersection.add(pane);
      }
      const end=route[route.length-1],prior=route[route.length-2];
      const dir={x:(end.x-prior.x)/Math.hypot(end.x-prior.x,end.z-prior.z),
        z:(end.z-prior.z)/Math.hypot(end.x-prior.x,end.z-prior.z)};
      // Continue the Water Street brick road from the Steam Clock toward
      // Abbott rather than ending at a featureless cliff.
      const waterBeyond=[
        end,
        {x:end.x+dir.x*24,z:end.z+dir.z*24},
        {x:end.x+dir.x*51,z:end.z+dir.z*51}
      ];
      for(let i=1;i<waterBeyond.length;i++)
        pavement('Water Street east-of-Cambie paved continuation',
          waterBeyond[i-1],waterBeyond[i],10.4,paving,0.071);
      // Cambie runs north to the waterfront and south to W Cordova.
      // These shallow planes replace the void while retaining open views.
      pavement('Cambie Street northbound connection to the waterfront',
        {x:214,z:112},{x:203,z:173},10.3,asphalt,0.081);
      pavement('Cambie Street southbound connection to W Cordova',
        {x:203,z:172},{x:189,z:220},10.3,asphalt,0.081);
      pavement('Water and Cambie brick raised intersection apron',
        {x:end.x-dir.x*4,z:end.z-dir.z*4},
        {x:end.x+dir.x*12,z:end.z+dir.z*12},15.2,brickCorner,0.108);
      // Small sidewalk corner aprons stay beside, not across, the road.
      const side={x:-dir.z,z:dir.x};
      for(const sign of [-1,1]){
        const a={x:end.x+side.x*sign*8,z:end.z+side.z*sign*8};
        const b={x:a.x+dir.x*8,z:a.z+dir.z*8};
        pavement('Water and Cambie pedestrian corner sidewalk',a,b,3.2,stone,0.134);
      }
      intersection.userData={
        reference:'Water Street continues toward Abbott; Cambie crosses north-south',
        openWestboundVehicleLane:true,navmeshUnchanged:true,
        surfaceOnly:true,sourceRouteTerminal:route[route.length-1].id,
        nonCoplanarSurfaceLevels:[0.071,0.081,0.108,0.134]
      };
      root.add(intersection);

      // Grounded storefront overlays use ACTUAL City GIS footprint edges,
      // rather than introducing unrelated boxes in the intersection.
      const corner=new THREE.Group();
      corner.name='Water and Cambie feature-aligned heritage corner shops';
      const redBrick=new THREE.MeshStandardMaterial({color:0x9b5145,roughness:0.92});
      const creamBrick=new THREE.MeshStandardMaterial({color:0xc2b49f,roughness:0.94});
      const darkSash=new THREE.MeshStandardMaterial({color:0x33464b,roughness:0.46});
      const metal=new THREE.MeshStandardMaterial({color:0x444b49,roughness:0.71});
      const awningGlass=new THREE.MeshStandardMaterial({color:0x536d6e,roughness:0.27,metalness:0.15});
      function facade(id,edgeA,edgeB,label,bodyMaterial) {
        const building=(world.buildings||[]).find(b=>b.id===id);
        if(!building||!Array.isArray(building.footprint))return;
        const pa=building.footprint[edgeA],pb=building.footprint[edgeB];
        if(!pa||!pb)return;
        const dx=pb.x-pa.x,dz=pb.z-pa.z,len=Math.hypot(dx,dz);
        if(len<5)return;
        const g=new THREE.Group();
        g.name='Water & Cambie mapped '+label+' frontage';
        g.position.set((pa.x+pb.x)/2,0,(pa.z+pb.z)/2);
        g.rotation.y=Math.atan2(-dz,dx);
        g.userData={
          sourceFootprintId:id,civicEdge:[edgeA,edgeB],
          shopName:label,referenceApproximation:true,nonCollidable:true
        };
        corner.add(g);
        // Extend a deliberately shallow layer OUTWARD from the mapped wall;
        // no free-standing billboard or building mass intersects the street.
        // The old full-height 14m cream rectangle was the huge blank
        // paper wall in the user's clock screenshots. Civic GIS already
        // provides a solid building: only APPLY storefront trim and glass.
        // Two-sided detail prevents a blank back when flying past Cambie.
        const bays=Math.max(3,Math.min(7,Math.floor(len/3.1)));
        const bayWidth=len/bays;
        for(const face of [-1,1]){
          box(g,label+' stone low storefront plinth',0,0.48,face*0.11,
            len,0.92,0.12,bodyMaterial);
          box(g,label+' ground-floor plate glass',0,1.82,face*0.23,
            len*0.88,2.9,0.12,glass);
          box(g,label+' dark storefront fascia',0,3.64,face*0.31,
            len*0.93,0.55,0.13,metal);
          for(let bay=0;bay<bays;bay++){
            const x=(bay+0.5)*bayWidth-len/2;
            for(const y of [5.6,8.85,11.9]){
              box(g,label+' heritage sash windows',x,y,face*0.25,
                bayWidth-0.47,1.85,0.13,darkSash);
            }
            box(g,label+' ground-floor shop window',x,1.65,face*0.35,
              bayWidth-0.30,2.30,0.10,awningGlass);
          }
          for(let bay=1;bay<bays;bay++){
            const x=bay*bayWidth-len/2;
            box(g,label+' brick pilaster',x,8.25,face*0.27,
              0.30,10.8,0.16,bodyMaterial);
          }
          box(g,label+' projecting heritage cornice',0,14.05,face*0.2,
            len+0.26,0.37,0.46,creamBrick);
          box(g,label+' recessed doorway',0,1.60,face*0.42,
            Math.min(2.4,len/4),3.05,0.09,darkSash);
          box(g,label+' entrance awning',0,3.92,face*0.72,
            Math.min(5.5,len*0.7),0.20,1.32,metal);
        }
        g.userData.opaqueFullHeightOverlay=false;
        g.userData.facadeSides=2;
        // Storefront sign follows the sightline of the original user
        // Street View photos. No third-party Google textures embedded.
        if(typeof document!=='undefined'&&THREE.CanvasTexture&&THREE.PlaneGeometry){
          const canvas=document.createElement('canvas');canvas.width=768;canvas.height=112;
          const ctx=canvas.getContext('2d');
          if(ctx){
            ctx.fillStyle='#2f3b3c';ctx.fillRect(0,0,768,112);
            ctx.fillStyle='#f4e9d9';ctx.textBaseline='middle';ctx.textAlign='center';
            ctx.font='bold 54px Georgia,serif';ctx.fillText(label.toUpperCase(),384,56,710);
            const tx=new THREE.CanvasTexture(canvas);tx.colorSpace=THREE.SRGBColorSpace;
            const panel=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(8,len*0.82),0.53),
              new THREE.MeshBasicMaterial({map:tx,side:THREE.DoubleSide}));
            panel.name=label+' legible storefront lettering';
            panel.position.set(0,3.69,0.32);g.add(panel);
          }
        }
      }
      facade('feature-86',2,3,'The Latest Scoop',redBrick);
      facade('feature-57',2,3,'Water St Cafe',creamBrick);
      corner.userData.gisAlignedStorefronts=true;
      corner.userData.mappedIds=['feature-86','feature-57'];
      root.add(corner);
    }

    // The earlier Water Street was a canyon of anonymous, dark extrusions.
    // Dress ACTUAL mapped wall edges rather than adding free-standing blocks.
    // These thin architectural skins carry no collision geometry. This is
    // intentionally a stylized facade rhythm, not a parcel-level survey.
    const heritageFrontages=new THREE.Group();
    heritageFrontages.name='Water Street mapped heritage streetwall details';
    root.add(heritageFrontages);
    const facadePaint=[
      new THREE.MeshStandardMaterial({color:0x986353,roughness:0.93}),
      new THREE.MeshStandardMaterial({color:0xbbb09d,roughness:0.93}),
      new THREE.MeshStandardMaterial({color:0x977264,roughness:0.91}),
      new THREE.MeshStandardMaterial({color:0xb0a28e,roughness:0.91}),
      new THREE.MeshStandardMaterial({color:0xa15245,roughness:0.91})
    ];
    const darkFrame=new THREE.MeshStandardMaterial({color:0x283a3d,roughness:0.65});
    const ironFacade=new THREE.MeshStandardMaterial({color:0x343d3c,roughness:0.72,metalness:0.22});
    const warmStone=new THREE.MeshStandardMaterial({color:0xcfc2a9,roughness:0.9});
    const warehouseBrick=new THREE.MeshStandardMaterial({color:0x9e564a,roughness:0.93});
    const sashWood=new THREE.MeshStandardMaterial({color:0x493b33,roughness:0.84});
    // Named Gastown references describe regional typologies. Civic footprints
    // remain authoritative; unverified addresses are not assigned to IDs.
    const heritageReferences={
      warehouse:'https://www.heritagesitefinder.ca/location/353-water-st-vancouver-bc',
      edwardian:'https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=2549',
      hotel:'https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=2547',
      flatiron:'https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=2559'
    };
    const awning=new THREE.MeshStandardMaterial({color:0x293f36,roughness:0.78});
    const storefront=new THREE.MeshStandardMaterial({color:0x49636a,roughness:0.26,metalness:0.13});
    let mappedFrontageCount=0;
    const streetRoute=route.slice(7);
    function onSegment(p,a,b) {
      const dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz||1;
      const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/den));
      return {x:a.x+t*dx,z:a.z+t*dz};
    }
    (world.buildings||[]).forEach((building,index)=>{
      if(mappedFrontageCount>=14 || !Array.isArray(building.footprint_local))return;
      const points=building.footprint_local;
      if(points.length<3)return;
      const yaw=building.yaw||0,c=Math.cos(yaw),si=Math.sin(yaw);
      const worldToLocal=p=>{
        const dx=p.x-building.x,dz=p.z-building.z;
        return {x:dx*c-dz*si,z:dx*si+dz*c};
      };
      const localRoute=streetRoute.map(worldToLocal);
      let best=null;
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[(i+1)%points.length];
        const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
        if(len<9 || len>58)continue;
        const mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
        for(let j=0;j<localRoute.length-1;j++){
          const near=onSegment(mid,localRoute[j],localRoute[j+1]);
          const dist=Math.hypot(near.x-mid.x,near.z-mid.z);
          // Avoid walls facing away from the walking route and deeply
          // inset parcel segments with no pedestrian frontage.
          if(dist>20 || (best && best.dist<=dist))continue;
          best={a,b,len,mid,near,dist};
        }
      }
      if(!best)return;
      const {a,b,len,mid,near}=best;
      const localToWorld=p=>({x:building.x+p.x*c+p.z*si,
        z:building.z-p.x*si+p.z*c});
      const edgeWorld=localToWorld(mid),roadWorld=localToWorld(near);
      const northSide=edgeWorld.z<roadWorld.z;
      const typology=building.x<148&&!northSide?'flatiron'
        :building.x>171&&!northSide?'hotel'
        :northSide?'warehouse':'edwardian';
      const ex=(b.x-a.x)/len,ez=(b.z-a.z)/len;
      const side=(ex*(near.z-mid.z)-ez*(near.x-mid.x))>=0?1:-1;
      const frontage=new THREE.Group();
      frontage.name='Mapped Water Street heritage frontage '+building.id;
      frontage.position.set(building.x,0,building.z);
      frontage.rotation.y=-yaw;
      heritageFrontages.add(frontage);
      const wall=new THREE.Group();
      wall.name='Footprint edge trim and historic sash';
      wall.position.set(mid.x,0,mid.z);
      wall.rotation.y=-Math.atan2(ez,ex);
      frontage.add(wall);
      const w=Math.min(len*0.91,38),height=Math.max(9.5,Math.min(19.2,building.height||13));
      const material=typology==='warehouse'?(index%2?warehouseBrick:facadePaint[0])
        :typology==='hotel'?facadePaint[1]
        :typology==='flatiron'?facadePaint[4]:facadePaint[3];
      const trimStone=typology==='warehouse'?warmStone:lightStone;
      wall.userData.architecturalTypology=typology;
      wall.userData.historicReference=heritageReferences[typology];
      wall.userData.provenance='heritage-inspired facade, not an exact address assignment';
      // All layers are within 0.4m of the actual civic footprint wall.
      const front=side*0.17;
      box(wall,'Heritage mapped masonry facade',0,height/2,front,w,height,0.14,material);
      box(wall,'Limestone shopfront plinth',0,0.62,front+side*0.11,w,1.2,0.16,stone);
      box(wall,'Historic projecting cornice',0,height-0.27,front+side*0.12,w+0.26,0.34,0.46,trimStone);
      box(wall,'Gastown corbelled parapet cap',0,height-0.04,front+side*0.14,w+0.21,0.16,0.45,trimStone);
      for(const x of [-w*0.34,0,w*0.34])
        box(wall,'Historic cornice bracket',x,height-0.58,front+side*0.23,0.31,0.43,0.29,trimStone);
      if(typology==='warehouse')box(wall,'Warehouse sandstone belt course',0,
        height*0.63,front+side*0.20,w,0.18,0.25,warmStone);
      box(wall,'Ground floor glazing band',0,2.43,front+side*0.15,w*0.9,2.4,0.11,storefront);
      box(wall,'Dark storefront fascia',0,3.75,front+side*0.23,w*0.94,0.48,0.19,darkFrame);
      for(const x of [-w*0.33,-w*0.11,w*0.11,w*0.33])
        box(wall,'Historic cast iron storefront column',x,1.91,front+side*0.23,0.13,3.5,0.16,ironFacade);
      box(wall,'Heritage storefront transom lintel',0,3.58,front+side*0.24,
        w*0.92,0.15,0.17,typology==='hotel'?warmStone:ironFacade);
      // A row of shop canopies makes Water Street legible from pedestrian
      // height without inventing real tenant names or signage.
      if(index%3!==0)box(wall,'Gastown shop entrance awning',0,3.48,front+side*0.62,w*0.35,0.12,0.92,awning);
      const bays=Math.max(3,Math.min(7,Math.floor(w/3.5))),floors=Math.min(3,Math.floor((height-4)/2.8));
      for(let floor=0;floor<floors;floor++){
        const y=5.15+floor*2.85;
        for(let n=0;n<bays;n++){
          const x=((n+0.5)/bays-0.5)*w*0.89;
          box(wall,'Heritage upper sash window',x,y,front+side*0.17,w*0.65/bays,1.72,0.10,glass);
          box(wall,'Stone window sill',x,y-0.92,front+side*0.24,w*0.79/bays,0.10,0.22,trimStone);
          if(floor===0||typology==='warehouse'){
            box(wall,'Two-over-two wood sash meeting rail',x,y,
              front+side*0.25,w*0.67/bays,0.075,0.08,sashWood);
            box(wall,'Historic segmental stone window lintel',x,y+0.93,
              front+side*0.24,w*0.77/bays,0.14,0.16,trimStone);
          }
        }
      }
      wall.userData.mappedFootprintId=building.id;
      wall.userData.northSideOfWaterStreet=northSide;
      mappedFrontageCount++;
    });
    root.userData.mappedHeritageFrontages=mappedFrontageCount;
    root.userData.referenceApproximation=true;
    root.userData.routeStart=7;
    root.userData.routeEnd=route.length-1;
    return root;
  }

  return Object.freeze({peopleFor,bubble,create,createWaterStreetDetails,granvilleTrolleySample});
});
