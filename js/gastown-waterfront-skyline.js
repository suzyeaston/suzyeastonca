/*
 * Vancouver's actual downtown waterfront skyline around Waterfront Station.
 * Original, low-poly silhouettes informed by named, existing architecture,
 * not licensed photogrammetry or a fictional wall of skyscrapers.
 *
 * Latitude/longitude are published address/parcel point anchors; outlines,
 * heights (unless explicitly cited) and ornament are ARTISTIC APPROXIMATIONS.
 * Tower meshes are scenic; the station module supplies the walkable raised
 * Granville Square plaza and excludes the office footprint.
 * Ground north is -Z, east is +X. No extra axis flip.
 */
(function (window) {
  'use strict';
  const R = 6371008.8, DEG = Math.PI / 180;
  const LANDMARKS = Object.freeze([
    Object.freeze({
      id:'granville-square-200', name:'200 Granville Square',
      address:'200 Granville Street', lat:49.28673, lon:-123.11239,
      style:'1973 concrete grid office tower, raised public plaza and roof harbour control room',
      source:'https://www.seabc.ca/wordpress/files/notable_structures/Vancouver_Notable_Structures_IABSE_SEABC_2017.pdf#page=10',
      width:32, depth:30, height:122, scenicOnly:true
    }),
    Object.freeze({
      id:'royal-bank-675', name:'Royal Bank Tower / Six Seven Five',
      address:'675 West Hastings Street', lat:49.285301, lon:-123.113428,
      style:'1931 setback Art Deco limestone tower',
      source:'https://675westhastings.com/the-building/',
      width:23, depth:23, height:64, scenicOnly:true
    }),
    Object.freeze({
      id:'sinclair-centre', name:'Sinclair Centre former Post Office',
      address:'757 West Hastings Street', lat:49.2859953285, lon:-123.1139781864,
      style:'Four interconnected heritage buildings, limestone Federal Building and 1910 Beaux-Arts clock tower',
      source:'https://www.sinclaircentre.com/?page_id=14',
      width:71, depth:86, height:43, scenicOnly:true
    }),
    Object.freeze({
      id:'hastings-601', name:'601 West Hastings',
      address:'601 West Hastings Street', lat:49.28484963, lon:-123.1128793,
      style:'2021 25-storey glazed office tower with lifted corner podium',
      source:'https://pci-group.com/projects/601-west-hastings/',
      width:18, depth:20, height:107.8, scenicOnly:true
    }),
    Object.freeze({
      id:'woodwards-w43', name:"Woodward's W43 / restored W sign",
      address:'128 West Cordova Street', lat:49.28297, lon:-123.10808,
      style:'2009 red-framed glass W43 tower, historic masonry base and elevated W',
      source:'https://www.seabc.ca/wordpress/files/notable_structures/Vancouver_Notable_Structures_IABSE_SEABC_2017.pdf',
      width:24, depth:22, height:122.3, scenicOnly:true
    }),
    Object.freeze({
      id:'dominion-207', name:'Dominion Building / 207 West Hastings',
      address:'207 West Hastings Street', lat:49.282902, lon:-123.109644,
      style:'1909-10 red-and-cream heritage building with green mansard crown',
      source:'https://localhistory.vpl.ca/link/buildings1114',
      width:22, depth:20, height:45, scenicOnly:true
    })
  ]);

  function project(world, point) {
    const o = world && world.meta && world.meta.gis && world.meta.gis.origin;
    if (!o || !Number.isFinite(o.lat) || !Number.isFinite(o.lon)
      || !point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)) return null;
    return {
      x:(point.lon-o.lon)*R*DEG*Math.cos(o.lat*DEG),
      z:-(point.lat-o.lat)*R*DEG
    };
  }

  function create(THREE,world) {
    if (!THREE || !THREE.Group || !THREE.Mesh || !THREE.MeshStandardMaterial) return null;
    if (!project(world,LANDMARKS[0])) return null;
    const root=new THREE.Group();
    root.name='Verified Vancouver waterfront skyline / off-corridor scenery';
    root.userData.scenicOnly=true;
    root.userData.landmarkCount=LANDMARKS.length;
    root.userData.coordinateSystem='+X east / -Z north';
    const mat=(color,roughness=0.8,metalness=0.05)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
    const granite=mat(0xa7a39a),sandstone=mat(0xc5b9a3);
    const limestone=mat(0xb9b6aa),bronze=mat(0x52575a,0.65,0.32);
    const bronzeGlass=mat(0x364c52,0.32,0.18);
    const shadow=mat(0x334955,0.3,0.12),blueGlass=mat(0x52768a,0.22,0.15);
    const paleSilver=mat(0xaabac1,0.58,0.27),clockFace=mat(0xf1e6c7);
    const dark=mat(0x303638),copper=mat(0x6e7772,0.64,0.3);

    function block(parent,name,x,y,z,w,h,d,material) {
      const obj=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
      obj.name=name;obj.position.set(x,y,z);
      obj.castShadow=false;obj.receiveShadow=false;
      parent.add(obj);return obj;
    }
    function cylinder(parent,name,x,y,z,top,bottom,h,material,segments=12) {
      const obj=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,h,segments),material);
      obj.name=name;obj.position.set(x,y,z);
      obj.castShadow=false;obj.receiveShadow=false;
      parent.add(obj);return obj;
    }
    function newLandmark(ref) {
      const center=project(world,ref);
      const group=new THREE.Group();
      group.name=ref.name;
      group.position.set(center.x,0,center.z);
      group.userData={
        landmarkId:ref.id,reference:ref.source,anchor:{lat:ref.lat,lon:ref.lon},
        style:ref.style,address:ref.address,illustrativeMassing:true,
        footprintWidth:ref.width,footprintDepth:ref.depth,heightApprox:ref.height,
        scenicOnly:true,collidable:false
      };
      root.add(group);
      return group;
    }
    // Shared low-cost façade grids. Do not turn every window into a draw call.
    function officeGrid(g,tag,w,h,d,stone,glazing,floors) {
      const top=Math.max(7,h-3),y=top/2+2;
      for(const side of [-1,1]){
        for(let i=-3;i<=3;i++){
          block(g,tag+' front vertical pier',i*w/8,y,side*(d/2+0.07),
            0.20,top,0.13,stone);
        }
        for(let i=-3;i<=3;i++){
          block(g,tag+' side vertical pier',side*(w/2+0.07),y,
            i*d/8,0.13,top,0.20,stone);
        }
        for(let row=2;row<floors;row+=3) {
          const bandY=2+row*(top/floors);
          block(g,tag+' front floor ribbon',0,bandY,side*(d/2+0.11),
            w+0.15,0.13,0.10,stone);
          block(g,tag+' side floor ribbon',side*(w/2+0.11),bandY,0,
            0.10,0.13,d+0.15,stone);
        }
        block(g,tag+' glazed front elevation',0,y,side*(d/2+0.015),
          w-1.3,top-1.2,0.045,glazing);
        block(g,tag+' glazed side elevation',side*(w/2+0.015),y,0,
          0.045,top-1.2,d-1.3,glazing);
      }
    }

    // Granville Square is the actual destination of the west stairs.
    // Correct the old address-pin location to the structural guide's tower
    // point. The station module owns the raised deck and public walk bounds.
    {
      const ref=LANDMARKS[0],g=newLandmark(ref),w=ref.width,d=ref.depth;
      const station=window.GastownWaterfrontStation;
      const plaza=station&&station.granvilleSquare;
      const base=plaza?plaza.deckY:4.48;
      if(plaza&&typeof station.toWorld==='function'){
        const center=station.toWorld(world,plaza.x,plaza.z);
        g.position.set(center.x,0,center.z);
        g.rotation.y=station.anchorFor(world).yaw;
      }
      const concrete=mat(0xbcbab2,0.86),glazing=mat(0x42545b,0.28,0.19);
      const lobbyGlass=mat(0x567078,0.25,0.18),frame=mat(0x424d50,0.48,0.25);
      const lobbyHeight=5.4,shaftBottom=base+lobbyHeight,shaftHeight=109;
      const roof=shaftBottom+shaftHeight;
      block(g,'200 Granville Square podium structure below plaza',0,(base-0.5)/2,0,w,base-0.5,d,concrete);
      block(g,'200 Granville Square recessed glass lobby',0,base+lobbyHeight/2,0,w-1.2,lobbyHeight,d-1.2,lobbyGlass);
      block(g,'200 Granville Square dark bronze office shaft',0,shaftBottom+shaftHeight/2,0,w,shaftHeight,d,glazing);
      // The original heavyweight concrete exterior has a regularly spaced
      // frame on all elevations; use continuous piers and floor-by-floor
      // spandrels, not the previous sparse every-third-floor ribbons.
      // Four instanced grids keep the high-rise at four draw calls, not
      // 152 individual piers/spandrels. A cheap sparse proxy is used only
      // in test/minimal environments that lack Three's InstancedMesh.
      function gridBatch(name,w,h,d,positions){
        if(THREE.InstancedMesh&&THREE.Object3D){
          const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(w,h,d),concrete,positions.length);
          mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=false;
          const dummy=new THREE.Object3D();
          positions.forEach(([x,y,z],i)=>{
            dummy.position.set(x,y,z);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
          });
          mesh.instanceMatrix.needsUpdate=true;g.add(mesh);
        }else{
          // The production renderer always supports instancing; keep the
          // fallback under the original six-landmark laptop mesh budget.
          for(let i=0;i<positions.length;i+=8){
            for(const [x,y,z] of positions.slice(i,i+2))block(g,name,x,y,z,w,h,d,concrete);
          }
        }
      }
      const frontPiers=[],sidePiers=[],frontBands=[],sideBands=[];
      for(let bay=0;bay<=8;bay++)for(const side of [-1,1]){
        frontPiers.push([-w/2+bay*w/8,shaftBottom+shaftHeight/2,side*(d/2+0.12)]);
        sidePiers.push([side*(w/2+0.12),shaftBottom+shaftHeight/2,-d/2+bay*d/8]);
      }
      for(let floor=0;floor<=28;floor++)for(const side of [-1,1]){
        const y=shaftBottom+floor*shaftHeight/28;
        frontBands.push([0,y,side*(d/2+0.14)]);
        sideBands.push([side*(w/2+0.14),y,0]);
      }
      gridBatch('Granville Square front concrete grid pier',0.58,shaftHeight,0.28,frontPiers);
      gridBatch('Granville Square side concrete grid pier',0.28,shaftHeight,0.58,sidePiers);
      gridBatch('Granville Square front concrete floor spandrel',w+0.28,0.53,0.29,frontBands);
      gridBatch('Granville Square side concrete floor spandrel',0.29,0.53,d+0.28,sideBands);
      // Photographic reference: continuous glass entry canopy, substantial
      // stone piers, a dark metal entrance frame and street number 200.
      for(const x of [-13,-8,-4,4,8,13]){
        block(g,'200 Granville lobby stone pier',x,base+lobbyHeight/2,d/2-0.08,0.7,lobbyHeight,0.8,concrete);
      }
      for(const x of [-3,-1,1,3]){
        block(g,'200 Granville entrance door mullion',x,base+1.52,d/2+0.04,0.075,3.04,0.12,frame);
      }
      block(g,'200 Granville entrance lintel',0,base+3.12,d/2+0.04,6.1,0.17,0.12,frame);
      block(g,'200 Granville glazed canopy',0,base+4.25,d/2+2.0,16,0.20,4.4,lobbyGlass);
      block(g,'200 Granville canopy metal fascia',0,base+4.25,d/2+4.22,16.2,0.30,0.14,frame);
      // Original lettering, not an embedded image of the real façade.
      if(window.document&&window.document.createElement){
        const canvas=window.document.createElement('canvas');
        canvas.width=1024;canvas.height=128;
        const ctx=canvas.getContext('2d');
        if(ctx){
          ctx.fillStyle='#263235';ctx.fillRect(0,0,1024,128);
          ctx.fillStyle='#f4f5f2';ctx.font='bold 80px Arial, sans-serif';
          ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('200 GRANVILLE',512,64);
          const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
          const plate=new THREE.Mesh(new THREE.PlaneGeometry(8.8,0.85),
            new THREE.MeshBasicMaterial({map}));
          plate.castShadow=false;plate.receiveShadow=false;
          plate.name='200 GRANVILLE entrance sign';plate.position.set(0,base+3.67,d/2+0.15);g.add(plate);
        }
      }
      block(g,'Granville Square mechanical rooftop',0,roof+2.1,0,17,4.2,14,concrete);
      block(g,'Granville Square harbour air-control room',0,roof+5.6,0,9,2.8,10,glazing);
      block(g,'Granville Square roof line',0,roof+7.24,0,11,0.48,12,concrete);
      g.userData.plazaConnected=!!plaza;
      g.userData.officeStoreys=28;
      g.userData.entryElevation=base;
    }

    // The former Royal Bank's receding stone tiers, rather than a monolithic
    // blue skyscraper. 16-storey scheme above an articulated classical base.
    {
      const g=newLandmark(LANDMARKS[1]);
      function royalFacade(floors,bays){
        if(!window.document||!THREE.CanvasTexture)return limestone;
        const c=window.document.createElement('canvas');c.width=512;c.height=768;
        const ctx=c.getContext('2d'),w=c.width/bays,h=c.height/floors;
        ctx.fillStyle='#bfb7a6';ctx.fillRect(0,0,c.width,c.height);
        for(let floor=0;floor<floors;floor++)for(let i=0;i<bays;i++){
          const x=i*w,y=floor*h;
          ctx.fillStyle='#8f8d81';ctx.fillRect(x+w*.17,y+h*.10,w*.66,h*.77);
          ctx.fillStyle='#364951';ctx.fillRect(x+w*.22,y+h*.15,w*.56,h*.63);
          ctx.fillStyle='#d3caba';ctx.fillRect(x+w*.48,y+h*.15,w*.04,h*.63);
          ctx.fillRect(x+w*.12,y+h*.84,w*.76,h*.055);
        }
        const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
        return new THREE.MeshStandardMaterial({map,roughness:.81});
      }
      const tier=(name,y,w,h,d,floors,bays)=>{
        const f=royalFacade(floors,bays);
        block(g,name,0,y,0,w,h,d,[f,f,limestone,limestone,f,f]);
        block(g,name+' cornice',0,y+h/2,0,w+.5,.32,d+.5,sandstone);
      };
      tier('Royal Bank limestone lower commercial block',13,25,26,23,7,7);
      tier('Royal Bank Art Deco middle setback',36,21,21,19,6,6);
      tier('Royal Bank tower upper setback',54,16,15,16,4,5);
      block(g,'Royal Bank flat stepped crown',0,62,0,17.5,1,17.5,bronze);
      for(const side of [-1,1]){
        for(let i=-3;i<=3;i++){
          block(g,'Royal Bank lower limestone pilaster',i*3.1,6,side*11.62,.32,10,.25,sandstone);
          block(g,'Royal Bank lower side limestone pilaster',side*12.6,6,i*2.85,.25,10,.32,sandstone);
        }
        block(g,'Royal Bank front limestone belt course',0,11.2,side*11.66,25,.34,.3,sandstone);
        block(g,'Royal Bank side limestone belt course',side*12.65,11.2,0,.3,.34,23,sandstone);
      }
      block(g,'Royal Bank heavy stone entry canopy',0,4.5,11.9,11,0.6,1.8,granite);
    }

    // Sinclair Centre fills the entire Cordova/Granville/Hastings/Howe
    // block. The 1937 Federal Building is the first facade encountered
    // south of Cordova; the clock is at Hastings, not at the bridge mouth.
    // City site plan proportions are approximate, not surveyed geometry.
    {
      const g=newLandmark(LANDMARKS[2]);
      const station=window.GastownWaterfrontStation;
      g.rotation.y=station&&station.anchorFor?station.anchorFor(world).yaw:
        (world.station&&Number.isFinite(world.station.yaw)?world.station.yaw:-0.7819126536);
      const ground=-0.25;
      // Original procedural masonry/glazing: texture the four elevations
      // rather than making hundreds of separate window meshes.
      function facade(bays,floors,variant){
        if(!window.document||!THREE.CanvasTexture)return limestone;
        const c=window.document.createElement('canvas');c.width=1024;c.height=1024;
        const ctx=c.getContext('2d');
        if(!ctx||!ctx.fillRect)return limestone;
        const W=c.width,H=c.height,dx=W/bays,dy=H/floors;
        const palette={
          federal:['#d4cfc2','#b6b3a7','#ebe4d5','#50616a'],
          post:['#c7b9a6','#9d9283','#e1d4bd','#384f59'],
          winch:['#d8c7ad','#ad9f8a','#eee0c8','#455b62'],
          customs:['#bcb4a5','#938b80','#d9d0bd','#405460']
        }[variant];
        const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
        rect(palette[0],0,0,W,H);
        for(let row=0;row<Math.ceil(H/25);row++){
          rect(palette[1],0,row*25,W,1.7);
          for(let x=(row%2)*46;x<W;x+=92)rect(palette[1],x,row*25,1.3,25);
        }
        for(let floor=0;floor<floors;floor++){
          const base=floor===floors-1,top=floor*dy;
          if(base)rect(palette[1],0,top+dy*0.06,W,dy*0.93);
          for(let j=0;j<bays;j++){
            const ww=dx*(variant==='federal'?0.57:0.59),xx=(j+0.5)*dx-ww/2;
            const yy=top+dy*(base?0.12:0.19),hh=dy*(base?0.77:0.59);
            rect(palette[2],xx-5,yy-6,ww+10,hh+11);
            rect('#827b70',xx-2,yy-2,ww+4,hh+5);
            if(base&&variant!=='federal'&&ctx.beginPath&&ctx.arc&&ctx.fill){
              ctx.fillStyle=palette[2];ctx.beginPath();ctx.arc(xx+ww/2,yy+ww/2,ww/2+6,Math.PI,0);ctx.fill();
              ctx.fillStyle=palette[3];ctx.beginPath();ctx.arc(xx+ww/2,yy+ww/2,ww/2,Math.PI,0);ctx.fill();
              rect(palette[3],xx,yy+ww/2,ww,Math.max(1,hh-ww/2));
            }else rect(palette[3],xx,yy,ww,hh);
            rect('#798d92',xx+3,yy+hh*0.12,Math.max(2,ww*0.15),hh*0.70);
            rect('#a1aaa4',xx+ww/2-1.3,yy+3,2.6,hh-6);
            rect('#a1aaa4',xx+2,yy+hh*0.36,ww-4,2.4);
            rect(palette[2],xx-7,yy+hh+2,ww+14,4);
          }
          // Horizontal belt courses and stronger stone base at street level.
          rect(palette[1],0,top+dy-5,W,3);
          rect(palette[2],0,top+dy-3,W,3);
        }
        if(variant==='federal'||variant==='winch'){
          for(let j=0;j<=bays;j++){
            rect(palette[1],j*dx-6,dy*0.13,12,H-dy*1.14);
            rect(palette[2],j*dx-3,dy*0.13,5,H-dy*1.14);
          }
        }
        const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
        if(THREE.LinearMipmapLinearFilter)map.minFilter=THREE.LinearMipmapLinearFilter;
        return new THREE.MeshStandardMaterial({map,roughness:0.82,metalness:0.02});
      }
      function building(name,x,z,w,d,h,floors,variant){
        const side=facade(10,floors,variant),front=facade(8,floors,variant);
        const core=block(g,'Sinclair Centre '+name+' masonry core',x,ground+h/2,z,w,h,d,
          [side,side,limestone,limestone,front,front]);
        core.userData={heritageBuilding:name,storeys:floors,facadeVariant:variant};
        block(g,'Sinclair Centre '+name+' stone plinth',x,ground+0.6,z,w+0.12,1.2,d+0.12,granite);
        block(g,'Sinclair Centre '+name+' belt course',x,ground+6.5,z,w+0.28,0.3,d+0.28,sandstone);
        block(g,'Sinclair Centre '+name+' projecting cornice',x,ground+h-0.2,z,w+0.8,0.7,d+0.8,sandstone);
        return core;
      }
      const east=18.75,west=-18.75,north=-23,south=23,w=33.5,d=40;
      building('Federal Building',east,north,w,d,31,7,'federal');
      building('Former Main Post Office',east,south,w,d,28,5,'post');
      building('Customs Examining Warehouse',west,north,w,d,26,6,'customs');
      building('Winch Building',west,south,w,d,28,5,'winch');
      function mansard(name,x,z,h,w,d){
        const roof=block(g,name,x,h+2.2,z,w,4.4,d,copper);
        const pos=roof.geometry.attributes&&roof.geometry.attributes.position;
        if(pos&&pos.getY&&pos.setX&&pos.setZ){
          for(let i=0;i<pos.count;i++)if(pos.getY(i)>0){
            pos.setX(i,pos.getX(i)*0.76);pos.setZ(i,pos.getZ(i)*0.76);
          }
          pos.needsUpdate=true;roof.geometry.computeVertexNormals();
        }
      }
      mansard('Sinclair Centre post office mansard roof',east,south,27.7,w-0.8,d-0.8);
      mansard('Sinclair Centre Winch roof',west,south,27.7,w-0.8,d-0.8);
      block(g,'Sinclair Centre Federal Building roof parapet',east,31.1,north,w-0.5,0.85,d-0.5,limestone);
      // Glazed cross-shaped atrium connections, including the Granville
      // entrance between Federal and Main Post Office.
      block(g,'Sinclair Centre interior north-south glass atrium',0,10,0,4,20,85.8,bronzeGlass);
      block(g,'Sinclair Centre interior east-west glass atrium',0,10,0,70.8,20,6,bronzeGlass);
      block(g,'Sinclair Centre interior glass atrium roof',0,20.35,0,70.8,0.7,6,blueGlass);
      block(g,'Sinclair Centre Granville glazed entrance',35.48,5,0,0.20,9.6,5.7,blueGlass);
      block(g,'Sinclair Centre Granville stone entrance canopy',35.75,7.1,0,1.0,0.36,6,sandstone);
      block(g,'Sinclair Centre entrance mullion',35.62,5,0,0.12,9.6,0.12,bronze);
      // The 43m tower belongs to the Hastings/Granville corner of the
      // former Post Office. Its four faces have actual dials, not blank discs.
      const tx=30,tz=36.5,streetElevation=4.48,clockY=streetElevation+34.0;
      block(g,'Sinclair Centre post office clock tower shaft',tx,(26+streetElevation+39)/2,tz,
        8.4,streetElevation+39-26,8.4,sandstone);
      block(g,'Sinclair Centre belfry cornice',tx,streetElevation+39,tz,9.0,0.66,9.0,granite);
      cylinder(g,'Sinclair Centre historic roof dome',tx,streetElevation+40.1,tz,3.7,4.3,1.8,copper,20);
      cylinder(g,'Sinclair Centre curved dome crown',tx,streetElevation+41.4,tz,2.4,3.7,1.4,copper,20);
      cylinder(g,'Sinclair Centre dome cap',tx,streetElevation+42.4,tz,0.8,2.4,0.9,copper,20);
      let dial=clockFace;
      if(window.document&&THREE.CanvasTexture){
        const c=window.document.createElement('canvas');c.width=c.height=256;
        const ctx=c.getContext('2d');
        if(ctx&&ctx.beginPath&&ctx.arc&&ctx.stroke&&ctx.moveTo&&ctx.lineTo){
          ctx.fillStyle='#f0e3c4';ctx.fillRect(0,0,256,256);
          ctx.strokeStyle='#403a30';ctx.lineWidth=6;ctx.beginPath();ctx.arc(128,128,118,0,Math.PI*2);ctx.stroke();
          for(let i=0;i<12;i++){
            const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(128+98*Math.sin(a),128-98*Math.cos(a));
            ctx.lineTo(128+112*Math.sin(a),128-112*Math.cos(a));ctx.stroke();
          }
          ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(128,128);ctx.lineTo(82,93);
          ctx.moveTo(128,128);ctx.lineTo(175,63);ctx.stroke();
          const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
          dial=new THREE.MeshStandardMaterial({map,roughness:0.67});
        }
      }
      for(const side of [-1,1]){
        const front=cylinder(g,'Sinclair Centre clock face / Cordova',tx,clockY,tz+side*4.25,1.83,1.83,0.13,dial,32);
        front.rotation.x=Math.PI/2;
        const flank=cylinder(g,'Sinclair Centre clock face / Granville',tx+side*4.25,clockY,tz,1.83,1.83,0.13,dial,32);
        flank.rotation.z=Math.PI/2;
      }
      g.userData.sinclairBuildings=4;
      g.userData.blockPlanApproximate=true;
      g.userData.clockTowerPosition={x:tx,z:tz};
    }

    // The 2021 25-storey 601 West Hastings / Waterfront Hub tower rises
    // behind the older streetwall; its corner was designed with a folded,
    // lifted podium rather than a featureless giant vertical slab.
    {
      const g=newLandmark(LANDMARKS[3]);
      block(g,'601 West Hastings lifted glazed podium',0,6.2,0,20,12.4,21,paleSilver);
      block(g,'601 West Hastings sculpted glass office shaft',0,60,0,18,95,20,blueGlass);
      officeGrid(g,'601 West Hastings',18,99,20,paleSilver,shadow,25);
      block(g,'601 West Hastings rooftop setback',0,109,0,15,2.8,17,paleSilver);
      block(g,'601 West Hastings angled plaza overhang',2,13.4,9.3,17,0.55,3.1,paleSilver);
    }

    // Woodward's is southeast of the playable Water Street corridor. The
    // actual 128 W Cordova location, not the parking lot, sets the skyline.
    {
      const g=newLandmark(LANDMARKS[4]);
      const rust=mat(0x873c36),red=mat(0xc85a45),darkGlass=mat(0x344b58,0.27,0.17);
      const frame=mat(0x737c7b,0.61,0.24),heritage=mat(0x945346),wRed=mat(0xf04b32,0.58,0.08);
      const balcony=mat(0xc5c6be,0.74,0.11),warmGlass=mat(0x486775,0.35,0.16);
      // W43's real footprint is a triangular flatiron between converging
      // old/new city grids. The previous 23x21m BLOCK created the notorious
      // featureless blade in the screenshot, even after facade decorations.
      // This thin, tapered six-vertex outline has a gently rounded Cordova
      // nose, and is extruded vertically. In simple test environments without
      // ExtrudeGeometry, retain a box fallback but flag the geometry mode.
      let flatironOutline=null;
      if(THREE.Shape&&THREE.ExtrudeGeometry){
        flatironOutline=new THREE.Shape();
        flatironOutline.moveTo(-10.5,4.5);
        flatironOutline.quadraticCurveTo(-13.1,6.4,-12.6,8.0);
        flatironOutline.quadraticCurveTo(-12.1,11.0,-8.6,11.5);
        flatironOutline.lineTo(10.4,11.2);
        flatironOutline.lineTo(12.1,-9.9);
        flatironOutline.quadraticCurveTo(11.6,-12.3,7.2,-12.2);
        flatironOutline.closePath();
        const shape=new THREE.ExtrudeGeometry(flatironOutline,{
          depth:122.3,steps:1,bevelEnabled:false,curveSegments:6
        });
        // Shape XY -> world XZ; extrusion local +Z -> world +Y.
        shape.rotateX(-Math.PI/2);
        const shaft=new THREE.Mesh(shape,darkGlass);
        shaft.name="Woodward's W43 glazed residential shaft";
        shaft.castShadow=false;shaft.receiveShadow=false;
        g.add(shaft);
      } else {
        block(g,"Woodward's W43 glazed residential shaft",0,61.15,0,23,122.3,21,darkGlass);
      }
      g.userData.woodwardsPlan='triangular flatiron with rounded Cordova corner';
      g.userData.woodwardsUsesExtrudedMassing=!!flatironOutline;
      const glassSkin=mat(0x567482,0.30,0.21);
      function facadeStrip(name,x1,z1,x2,z2,y,h,thickness,material){
        const dx=x2-x1,dz=z2-z1;
        const mesh=block(g,name,(x1+x2)/2,y,(z1+z2)/2,
          Math.hypot(dx,dz),h,thickness,material);
        mesh.rotation.y=-Math.atan2(dz,dx);
        return mesh;
      }
      // Glass is on three visible elevations rather than only the "front"
      // of an opaque rectangle. Orange metal fins evoke the real screen.
      facadeStrip("Woodward's W43 north glazed curtainwall",-8.8,-11.59,
        10.2,-11.32,63,112,0.17,glassSkin);
      facadeStrip("Woodward's W43 diagonal south glazed curtainwall",-10.25,-4.55,
        7.10,12.25,63,112,0.17,glassSkin);
      facadeStrip("Woodward's W43 east return glazing",12.20,-9.3,
        12.20,9.4,63,112,0.17,glassSkin);
      for(const [x,z] of [[-12.2,-8.0],[-8.7,-11.55],[10.4,-11.20],
        [12.16,-9.9],[12.16,9.9],[7.2,12.25]]){
        block(g,"Woodward's rust red vertical outside corner frame",x,61,z,
          0.31,120,0.31,rust);
      }
      for(let i=0;i<8;i++){
        const t=(i+0.5)/8;
        block(g,"Woodward's orange north steel screen mullion",
          -8.6+19.0*t,62,-11.67,0.22,116,0.22,red);
        block(g,"Woodward's orange diagonal steel screen mullion",
          -10.25+(17.35*t),62,-4.55+(16.8*t),
          0.22,116,0.22,red);
      }
      // Nine beveled-looking glass bays at the rounded corner instead of
      // a rectangular slab with stripes stuck to its face.
      for(let bay=-4;bay<=4;bay++){
        const x=-10.55+bay*0.52;
        const z=-7.8-1.55*Math.sqrt(Math.max(0,1-(bay/5)**2));
        const panel=block(g,"Woodward's bowed north facade glass bay",
          x,63,z,0.43,111.5,0.14,warmGlass);
        panel.rotation.y=-bay*0.13;
        block(g,"Woodward's curved brick mullion",
          x+0.24,62.9,z-0.06,0.12,112,0.20,rust);
      }
      // Floor-by-floor crescent balconies wrapped around the rounded nose.
      // Instancing is essential: 35 balconies cost ONE draw call on a small
      // MacBook, instead of 35 expensive standalone meshes.
      const balconySlab=new THREE.CylinderGeometry(2.25,2.25,0.18,12,1,
        0,-Math.PI*0.12,Math.PI*1.20);
      if(THREE.InstancedMesh&&THREE.Object3D){
        const floors=35;
        const stack=new THREE.InstancedMesh(balconySlab,balcony,floors);
        stack.name="Woodward's rounded corner balcony stack";
        stack.castShadow=false;stack.receiveShadow=false;
        const marker=new THREE.Object3D();
        for(let i=0;i<floors;i++){
          marker.position.set(-11.0,8.4+i*3.17,-7.55);
          marker.rotation.y=0.28;
          marker.updateMatrix();
          stack.setMatrixAt(i,marker.matrix);
        }
        stack.instanceMatrix.needsUpdate=true;
        g.add(stack);
      } else {
        for(let y=8.4;y<120;y+=12){
          const slab=new THREE.Mesh(balconySlab,balcony);
          slab.name="Woodward's rounded corner balcony stack fallback";
          slab.position.set(-11.0,y,-7.55);
          slab.rotation.y=0.28;slab.castShadow=false;slab.receiveShadow=false;
          g.add(slab);
        }
      }
      // Thin white balconies emphasize the real W43's rhythm; avoid thick
      // 11-metre-spaced full-red facades, which made it read as a red slab.
      for(let y=9;y<120;y+=10.3){
        facadeStrip("Woodward's curved pale balcony fascia",-8.5,-11.82,
          10.5,-11.52,y,0.28,0.38,balcony);
        facadeStrip("Woodward's east elevation pale balcony return",12.35,-9.4,
          12.35,9.1,y,0.28,0.37,balcony);
      }
      // The main horizontal balcony ribbons have 3.17m storey spacing.
      // Do not allocate one mesh per storey when Three can instance them.
      if(THREE.InstancedMesh&&THREE.Object3D){
        for(const edge of [
          {name:"Woodward's north horizontal balcony lattice",
            a:[-8.6,-11.76],b:[10.35,-11.49]},
          {name:"Woodward's angled horizontal balcony lattice",
            a:[-10.3,-4.75],b:[7.25,12.42]}
        ]){
          const dx=edge.b[0]-edge.a[0],dz=edge.b[1]-edge.a[1];
          const rail=new THREE.InstancedMesh(
            new THREE.BoxGeometry(Math.hypot(dx,dz),0.15,0.23),red,35);
          rail.name=edge.name;
          rail.castShadow=false;rail.receiveShadow=false;
          const dummy=new THREE.Object3D();
          for(let floor=0;floor<35;floor++){
            dummy.position.set((edge.a[0]+edge.b[0])/2,8.5+floor*3.17,
              (edge.a[1]+edge.b[1])/2);
            dummy.rotation.y=-Math.atan2(dz,dx);
            dummy.updateMatrix();rail.setMatrixAt(floor,dummy.matrix);
          }
          rail.instanceMatrix.needsUpdate=true;g.add(rail);
        }
      }
      if(flatironOutline){
        const roofGeometry=new THREE.ExtrudeGeometry(flatironOutline,{
          depth:0.60,steps:1,bevelEnabled:false,curveSegments:6
        });
        roofGeometry.rotateX(-Math.PI/2);
        const roof=new THREE.Mesh(roofGeometry,heritage);
        roof.name="Woodward's planted tower roof edge";
        roof.position.y=122.3;
        roof.castShadow=false;roof.receiveShadow=false;g.add(roof);
      } else {
        block(g,"Woodward's planted tower roof edge",0,122.4,0,25.2,0.55,23.5,heritage);
      }
      // Rebuilt brick frontage and supported W are a separate low-rise
      // element, not an out-of-scale sign painted across the glass shaft.
      block(g,"Woodward's heritage brick base",-24,11.6,0,28,23.2,24,heritage);
      block(g,"Woodward's heritage stone cornice",-24,23.4,0,29,0.65,25,sandstone);
      for(let floor=0;floor<4;floor++){
        block(g,"Woodward's heritage upper-storey window band",-24,6+floor*4.0,-12.1,24,2.0,0.12,shadow);
      }
      // Articulated restored 1903/08 storefront rather than a generic slab.
      for(const x of [-34,-27,-20,-14]){
        block(g,"Woodward's restored heritage brick pier",x,12.3,-12.17,
          0.50,20.2,0.34,heritage);
        block(g,"Woodward's lower retail entrance glazing",x+2.2,2.5,-12.20,
          3.7,4.2,0.13,warmGlass);
      }
      block(g,"Woodward's heritage retail canopy",-24,4.96,-13.3,
        28.2,0.42,2.3,balcony);
      block(g,"Woodward's heritage podium roof pavilion",-24,25.7,0,
        22,3.2,19,heritage);
      const signX=-25,signZ=-13;
      for(const x of [-5,5])block(g,"Woodward's W steel lattice upright",
        signX+x,34.4,signZ,0.30,21.0,0.35,frame);
      function stroke(name,x1,y1,x2,y2,thickness,material){
        const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy);
        const node=block(g,name,signX+(x1+x2)/2,(y1+y2)/2,signZ,
          len,thickness,0.55,material);
        node.rotation.z=Math.atan2(dy,dx);
      }
      for(let y=26;y<45;y+=6){
        stroke("Woodward's W crisscross steel truss",-5,y,5,y+6,0.22,frame);
        stroke("Woodward's W crisscross steel truss",5,y,-5,y+6,0.22,frame);
      }
      const wp=[[-5,51],[-2.5,45],[0,49],[2.5,45],[5,51]];
      for(let i=0;i<wp.length-1;i++)stroke("Woodward's replica red W sign",
        wp[i][0],wp[i][1],wp[i+1][0],wp[i+1][1],1.1,wRed);
      // The red W must read in silhouette from BOTH directions, including
      // the Steam Clock/Water Street approach. Offset a second face slightly.
      const frontSign=4;
      for(let i=0;i<frontSign;i++){
        const before=wp[i],after=wp[i+1];
        const dx=after[0]-before[0],dy=after[1]-before[1];
        const length=Math.hypot(dx,dy);
        const back=block(g,"Woodward's W backlit reverse face",
          signX+(before[0]+after[0])/2,(before[1]+after[1])/2,
          signZ+0.70,length,1.1,0.12,wRed);
        back.rotation.z=Math.atan2(dy,dx);
      }
      g.userData.landmarkDetails='W43 curved residential glass tower, pale balcony ribbons, heritage podium and two-sided rooftop W';
      g.userData.woodwardsCurvedFacade=true;
      g.userData.woodwardsWVisibleBothSides=true;
    }
    // Dominion Trust Building, 207 West Hastings: 1909-10 brick and
    // cream-stone vertical rhythm, and a dark green mansard crown.
    {
      const g=newLandmark(LANDMARKS[5]);
      const terracotta=mat(0x8e4b40),slate=mat(0x40544d),heritageWindow=mat(0x34434b,0.35,0.08);
      block(g,'Dominion Building red brick heritage tower',0,19,0,22,38,20,terracotta);
      for(const z of [-10.15,10.15]){
        for(let y=6;y<=35;y+=5.1)
          block(g,'Dominion Building tall sash band',0,y,z,18,2.7,0.12,heritageWindow);
        for(const x of [-8,-3,3,8])
          block(g,'Dominion Building stone window pilaster',x,21,z,0.48,33,0.2,sandstone);
      }
      block(g,'Dominion Building pale stone cornice',0,38.2,0,24,0.8,22,sandstone);
      block(g,'Dominion Building green mansard roof',0,42.1,0,20,7,18,slate);
      block(g,'Dominion Building copper crest',0,45.7,0,13,0.7,12,copper);
    }
    return root;
  }
  window.GastownWaterfrontSkyline=Object.freeze({LANDMARKS,project,create});
})(window);
