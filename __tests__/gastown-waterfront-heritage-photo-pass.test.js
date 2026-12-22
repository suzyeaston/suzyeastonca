'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const world=JSON.parse(read('assets/world/gastown-water-street.json'));
function three(){
  class Vec{set(x,y,z){this.x=x;this.y=y;this.z=z;return this}}
  class Geo{constructor(...args){this.args=args}}
  class Shape{moveTo(){}lineTo(){}absarc(){}}
  class Mat{constructor(o){this.options=o}}
  class N{constructor(g,m){this.geometry=g;this.material=m;this.children=[];this.name='';this.rotation={};this.position=new Vec();this.scale=new Vec();this.userData={}}add(n){this.children.push(n)}}
  class Texture{constructor(){this.repeat={set(){}}}}
  return {Group:N,Mesh:N,BoxGeometry:Geo,CylinderGeometry:Geo,
    PlaneGeometry:Geo,TorusGeometry:Geo,SphereGeometry:Geo,ShapeGeometry:Geo,
    Shape,MeshBasicMaterial:Mat,MeshStandardMaterial:Mat,CanvasTexture:Texture,
    RepeatWrapping:1,SRGBColorSpace:'srgb',DoubleSide:2};
}
function stationScene(){
  const fakeWindow={document:{createElement:()=>({getContext:()=>({
    fillRect(){},clearRect(){},fillText(){}
  })})}};
  new Function('window',read('js/gastown-waterfront-station.js'))(fakeWindow);
  return {model:fakeWindow.GastownWaterfrontStation,
    root:fakeWindow.GastownWaterfrontStation.create(three(),world)};
}
function wceScene(){
  const fakeWindow={document:{createElement:()=>({getContext:()=>({
    fillRect(){},fillText(){}
  })})}};
  new Function('window',read('js/gastown-west-coast-express.js'))(fakeWindow);
  return fakeWindow.GastownWestCoastExpress.create(three(),world);
}
test('photo-led hall has bright cream plaster walls, rose upper panels and natural-light sashes',()=>{
  const {root}=stationScene();
  const named=n=>root.children.filter(child=>child.name===n);
  assert.ok(named('Waterfront ivory interior wall bay').length>=8);
  assert.ok(named('Waterfront rose upper heritage frieze bay').length>=8);
  assert.ok(named('Heritage landscape mural inset').length>=8);
  assert.ok(named('Waterfront tall station window daylight').length>=5);
  assert.ok(named('Waterfront sash window white mullion').length>=10);
  assert.ok(named('Waterfront shopfront glass doors').length +
    named('Waterfront Rogue sidewall glazed doors').length>=3,
    'one independent storefront and both Rogue sidewall entrance bays have glass');
  assert.ok(named('Waterfront gold-rimmed heritage clock face').length===1);
  assert.ok(named('Waterfront Rogue amber restaurant interior').length===2,
    'one Rogue has two glazed bays on the corridor right');
  const walls=named('Waterfront ivory interior wall bay');
  assert.ok(walls.every(n=>n.material.options.color===0xe8decf),
    'masonry remains exterior while inner finish is ivory, not bare red');
  assert.equal(root.userData.heritageInteriorPhotoPass2026,true);
});
test('Starbucks takes the right rear bay, customer service is near the hall on the LEFT and Rogue is on the RIGHT',()=>{
  const {root,model}=stationScene();
  const pane=root.children.find(n=>n.name==='Waterfront tall station window daylight');
  assert.ok(pane.position.x<0,'tall windows on west side');
  const coffees=root.children.filter(n=>n.name.startsWith('STARBUCKS'));
  assert.equal(coffees.length,1);
  const coffee=coffees[0];
  assert.ok(coffee.position.z<-32 && coffee.position.x===12,'Starbucks occupies the former neutral glazed bay');
  assert.equal(coffee.rotation.y??0,0);
  const services=root.children.filter(n=>n.name==='TRANSLINK CUSTOMER SERVICE');
  const rogues=root.children.filter(n=>n.name==='ROGUE KITCHEN & WETBAR');
  assert.equal(services.length,1,'no legacy customer service in the hall');
  assert.equal(rogues.length,1,'one continuous restaurant, no stray hall signs');
  assert.equal(root.children.filter(n=>n.name==='ROGUE').length,0);
  const service=services[0],rogue=rogues[0];
  assert.ok(rogue.position.x>23 && service.position.x<rogue.position.x && service.position.x>21 && service.position.x<28);
  assert.ok(rogue.position.z>-1.85,'right of the +X walking direction');
  assert.ok(service.position.z<-6.15,'left of the +X walking direction');
  assert.equal(rogue.rotation.y,Math.PI,'right shop faces the hallway');
  assert.equal(service.rotation.y??0,0,'left shop faces the hallway');
  for(const shop of [coffee,service,rogue]){
    assert.equal(model.isWalkableInterior(world,model.toWorld(world,shop.position.x,shop.position.z)),false,
      'storefronts are scenery outside the public walking bounds');
  }
  const rogueBays=root.children.filter(n=>n.name==='Waterfront Rogue amber restaurant interior');
  assert.equal(rogueBays.length,2);
  assert.ok(rogueBays.every(n=>n.position.x>23 && n.position.z>-1.85));
  const serviceFront=root.children.find(n=>n.name==='Waterfront customer service glazed frontage');
  assert.ok(serviceFront.position.x<rogue.position.x && serviceFront.position.z<-6.15);
  assert.ok(root.userData.retailLocationApproximate);
  assert.equal(root.userData.eastCorridorSurveyed,false);
  assert.ok(!root.children.some(n=>n.name.startsWith('Waterfront neutral heritage bay')));
  const leftExit=root.children.find(n=>n.name==='Station East parking exit left-arch wayfinding');
  assert.ok(leftExit && leftExit.position.x<0);
  const cordova=root.children.find(n=>n.name==='CORDOVA MAIN EXIT');
  assert.ok(cordova && Math.abs(cordova.rotation.y-Math.PI)<1e-8);
  const leftArcade=root.children.filter(n=>n.name==='Historic concourse arcade arch')
    .find(n=>n.position.x===-12);
  assert.ok(leftArcade && leftArcade.position.z<-30,
    'left rear passage remains independent of the Rogue sidewall');
  assert.equal(root.userData.rogueSidewallOrientation,'right (+Z) when walking from hall toward Station East (+X)');
  assert.equal(root.userData.rogueDoesNotOccupyRearWall,true);
  assert.ok(root.userData.leftArcadeSeparateFromRogue);
  const p=model.sideEntranceFor(world);
  assert.ok(p.approach.x>world.station.x,
    'actual Station East lot remains east of station: no geographic mirror');
  assert.ok(model.isWalkableInterior(world,p.interior));
  const doorway=model.parkingExitFor(world);
  assert.ok(doorway && doorway.approximateTransition,
    'the left passage handoff is transparently labeled a game approximation');
  assert.ok(model.isWalkableInterior(world,doorway.threshold));
  assert.ok(model.isWalkableForecourt(world,doorway.destination));
});
test('east passage vault and floor cover the corridor without exposed masonry or clipping the public path',()=>{
  const {root,model}=stationScene();
  const named=n=>root.children.filter(child=>child.name===n);
  const vault=named('Waterfront Station East continuous plaster barrel vault')[0];
  const [r1,r2,length,, ,open,start,arc]=vault.geometry.args;
  assert.equal(open,true);
  assert.equal(start,0);
  assert.equal(arc,Math.PI);
  assert.equal(vault.rotation.z,Math.PI/2);
  assert.equal(r1,r2);
  assert.ok(vault.position.x-length/2<=21.1 && vault.position.x+length/2>=53.4);
  const header=named('East wing corridor header')[0];
  const roof=named('Waterfront east connector plaster ceiling')[0];
  assert.ok(vault.position.y+r1<roof.position.y-roof.geometry.args[1]/2);
  assert.ok(roof.position.y+roof.geometry.args[1]/2<header.position.y-header.geometry.args[1]/2,
    'the backing and entire vault are below the original brick header');
  const floor=named('Waterfront east entrance passage floor')[0];
  assert.ok(floor.geometry.args[2]>=6.0,'paving reaches both liners, not just the center lane');
  assert.ok(floor.position.x-floor.geometry.args[0]/2<=22.2+1e-6);
  assert.ok(floor.position.x+floor.geometry.args[0]/2>=53.5-1e-6);
  const exterior=named('Station East to Cordova pedestrian connection')[0];
  assert.ok(Math.abs(floor.position.x+floor.geometry.args[0]/2-(exterior.position.x-exterior.geometry.args[0]/2))<1e-6,
    'paving meets the exterior landing without a gap or overlapping floor faces');
  const ribs=named('Waterfront Station East cream passage arch');
  assert.ok(ribs.length>=5);
  assert.ok(ribs.every(n=>n.position.y+n.geometry.args[0]+n.geometry.args[1]<roof.position.y));
  for(const n of [...named('Station East arcade jamb'),...named('Station East arcade molded foot')]){
    const half=n.geometry.args[2]/2;
    assert.ok(n.position.z+half<=-6.15 || n.position.z-half>=-1.85,'supports stay outside the walk envelope');
  }
  assert.ok(named('Station East warm wall sconce globe').length>=6);
  for(let x=19;x<=56;x+=0.5){
    for(const z of [-6,-4,-2]){
      assert.ok(model.isWalkableInterior(world,model.toWorld(world,x,z)),'clear route '+x+','+z);
    }
  }
});

test('center rear arcade is wider and leads to the paid interchange',()=>{
  const {root,model}=stationScene();
  const named=n=>root.children.filter(child=>child.name===n);
  const arches=named('Historic concourse arcade arch');
  const central=arches.find(n=>n.position.x===0);
  assert.ok(central.geometry.args[0]>arches.find(n=>n.position.x===12).geometry.args[0]);
  assert.ok(named('SKYTRAIN  /  SEABUS').length===1);
  assert.ok(named('WEST COAST EXPRESS').length===1);
  assert.ok(named('Waterfront shared transit entrance terrazzo landing').length===1);
  assert.ok(!named('WCE separate connecting spur terrazzo floor').length,'obsolete behind-shop route removed');
  for(let z=-30;z>=-41;z-=0.2){
    assert.ok(model.isWalkableInterior(world,model.toWorld(world,0,z)),'center path '+z);
  }
  assert.equal(model.isWalkableInterior(world,model.toWorld(world,12,-33)),false);
  assert.ok(root.userData.sharedTransitEntrance.includes('SeaBus overpass, Expo stairs and WCE access playable'));
});

test('west staircase leads to a continuous raised Granville Square plaza above the railway',()=>{
  const {root,model}=stationScene();
  const named=n=>root.children.filter(child=>child.name===n);
  const treads=named('Waterfront west stair stone tread');
  assert.equal(treads.length,28);
  assert.equal(named('Waterfront west exterior return stair tread').length,0,
    'do not descend from the raised plaza into the WCE yard');
  for(const n of treads){
    const p=model.toWorld(world,n.position.x,n.position.z);
    const top=n.position.y+n.geometry.args[1]/2;
    assert.ok(Math.abs(model.surfaceYFor(world,p)-top)<1e-8,'feet match tread surface '+n.position.x);
  }
  const plaza=model.granvilleSquare;
  assert.ok(plaza.deckY>4.4,'clear the animated WCE roof below');
  for(let x=-18;x>=-95;x-=0.1){
    const p=model.toWorld(world,x,-4);
    assert.ok(model.isWalkableInterior(world,p)||model.isWalkableForecourt(world,p),'west exit open at '+x);
  }
  for(let z=-4;z>=plaza.z+plaza.depth/2+0.5;z-=0.1){
    const p=model.toWorld(world,plaza.x,z);
    assert.ok(model.isWalkableWestExitLanding(world,p),'public tower approach at '+z);
    assert.equal(model.surfaceYFor(world,p),plaza.deckY);
  }
  for(const n of [...named('Granville Square raised station approach'),...named('Granville Square public plaza podium')]){
    assert.ok(Math.abs(n.position.y+n.geometry.args[1]/2-plaza.deckY)<1e-8);
  }
  assert.equal(model.isWalkableWestExitLanding(world,model.toWorld(world,plaza.x,plaza.z)),false,'private tower blocked');
  assert.equal(model.isWalkableWestExitLanding(world,model.toWorld(world,-129,-4)),false,'parapet bounds');
  assert.equal(model.isWalkableWestExitLanding(world,model.toWorld(world,-120,-21)),false,'planter collision');
  assert.equal(model.isWalkableInterior(world,model.toWorld(world,-35,-12)),false);
  assert.ok(named('Waterfront west wing continuous plaster barrel vault').length===1);
  assert.ok(named('Waterfront west wing cream passage arch').length>=5);
  assert.ok(named('GRANVILLE SQUARE  /  WEST EXIT').length===1);
  assert.ok(root.userData.westStairExitPlayable);
  assert.equal(root.userData.westStairExitSurveyed,false);
  const roof=named('Waterfront west wing plaster vault backing')[0];
  const shell=named('West wing corridor header')[0];
  assert.ok(roof.position.y+roof.geometry.args[1]/2<shell.position.y-shell.geometry.args[1]/2);
});

test('coffer ceiling is entirely inside masonry, without overlapping decorative grids',()=>{
  const {root}=stationScene();
  const named=n=>root.children.filter(child=>child.name===n);
  const extent=(mesh,axis,dim)=>[mesh.position[axis]-mesh.geometry.args[dim]/2,
    mesh.position[axis]+mesh.geometry.args[dim]/2];
  const shell=named('CPR station hall upper masonry')[0];
  const lining=named('Waterfront concourse coffered ceiling')[0];
  const [shellBottom]=extent(shell,'y',1);
  const [liningBottom,liningTop]=extent(lining,'y',1);
  assert.ok(liningTop<shellBottom,'entire plaster slab lies below brick underside');
  assert.ok(extent(lining,'x',0)[0]<-21.5 && extent(lining,'x',0)[1]>21.5);
  assert.ok(extent(lining,'z',2)[0]<-33.7 && extent(lining,'z',2)[1]>0);
  const panels=[...named('Waterfront recessed blue-grey coffer panel'),
    ...named('Waterfront luminous upper concourse glazing')];
  assert.equal(panels.length,80,'one recessed face per grid cell');
  const ribBottom=extent(named('Waterfront ceiling longitudinal coffer rib')[0],'y',1)[0];
  for(const panel of panels){
    const [bottom,top]=extent(panel,'y',1);
    assert.ok(top<liningBottom && bottom>ribBottom,'panel visible under slab, recessed above rib');
  }
  assert.equal(named('Concourse ceiling cross beam').length,0,'remove overlapping legacy grid');
  assert.equal(named('Waterfront skylight mullion').length,0,'no broad skylights crossing coffer ribs');
});

test('full-height plaster masks raw brick but does not cover either public entrance',()=>{
  const {root}=stationScene();
  const linings=root.children.filter(n=>n.name==='Waterfront continuous interior plaster lining');
  const covered=(n,z)=>Math.abs(z-n.position.z)<=n.geometry.args[2]/2;
  for(let z=-33;z<=-1;z+=0.5){
    if(z<=-7) assert.ok(linings.some(n=>n.position.x<0 && covered(n,z)),'west lining at '+z);
    if(z<=-7) assert.ok(linings.some(n=>n.position.x>0 && covered(n,z)),'east lining at '+z);
  }
  assert.ok(!linings.some(n=>n.position.x>0 && covered(n,-4)),'Station East route stays open');
  assert.ok(!linings.some(n=>n.position.x<0 && covered(n,-4)),'west stair route stays open');
  const eastLintel=root.children.find(n=>n.name==='Waterfront east entrance plaster lintel');
  assert.ok(eastLintel.position.y-eastLintel.geometry.args[1]/2>4);
  const front=root.children.filter(n=>n.name==='Waterfront Cordova-end cream plaster lining');
  assert.equal(front.length,2);
  assert.ok(front.every(n=>Math.abs(n.position.x)-n.geometry.args[0]/2>=4.5),'leave central Cordova door clear');
  const closedArches=root.children.filter(n=>n.name==='Concourse arch recessed opening');
  assert.deepEqual(closedArches.map(n=>n.position.x),[12],'only right retail arch is closed');
  assert.ok(root.children.some(n=>n.name==='Waterfront Cordova-facing heritage clock face'));
  assert.ok(root.children.filter(n=>n.name==='Heritage landscape mural inset').every(n=>n.material.options.map),
    'the gold panels contain original landscape textures rather than flat tan blocks');
  assert.ok(!root.children.some(n=>n.name==='Waterfront concourse retail display'),'remove large black blockers');
});

test('WCE canopy and blue banner no longer slice through heritage hall',()=>{
  const root=wceScene();
  const roofs=root.children.filter(n=>n.name==='West Coast Express platform roof canopy'
    || n.name==='WCE covered west boarding canopy');
  assert.equal(roofs.length,1,'only the separate eastern canopy remains');
  const east=roofs.find(n=>n.name==='West Coast Express platform roof canopy');
  const west=roofs.find(n=>n.name==='WCE covered west boarding canopy');
  assert.ok(east.position.x-east.geometry.args[0]/2>=3);
  assert.equal(west,undefined);
  assert.ok(root.children.filter(n=>n.name==='Waterfront platform maroon canopy post').every(n=>n.position.x>=3));
  const sign=root.children.find(n=>n.name==='WEST COAST EXPRESS · WATERFRONT');
  assert.ok(sign && sign.position.x>=20,
    'the giant blue sign moved behind the station, outside the concourse');
  const platform=root.children.find(n=>n.name==='West Coast Express Waterfront boarding platform');
  assert.ok(platform.geometry.args[0]>=110,
    'the below-grade stopped train retains its boarding apron');
  assert.ok(root.userData.canopyDoesNotIntersectHeritageHall);
});


// The prior station-only test missed the clipping because the canopy came
// from another independently positioned model. Sample actual railway box
// geometry in the civic frame at avatar feet, torso, and head along the
// combined station and plaza route, including the animated train.
test('integrated west stairs and plaza never intersect WCE roof, supports or train',()=>{
  const {root,model}=stationScene(),wce=wceScene();
  const boxes=wce.children.filter(n=>n.geometry&&n.geometry.args.length===3);
  const obstacles=boxes.map(n=>({n,x:n.position.x+wce.position.x,
    y:n.position.y+wce.position.y,z:n.position.z+wce.position.z}));
  for(const vehicle of wce.userData.trainMotion.vehicles){
    for(const n of vehicle.children.filter(n=>n.geometry&&n.geometry.args.length===3)){
      obstacles.push({n,x:n.position.x+vehicle.position.x,
        y:n.position.y+vehicle.position.y+wce.position.y,z:n.position.z+vehicle.position.z});
    }
  }
  const check=(x,z)=>{
    const p=model.toWorld(world,x,z),floor=model.surfaceYFor(world,p);
    for(const h of [0.12,0.7,1.2,1.8,2.1]){
      for(const o of obstacles){
        const [w,height,d]=o.n.geometry.args,angle=o.n.rotation.y||0;
        const dx=p.x-o.x,dz=p.z-o.z;
        const lx=dx*Math.cos(angle)-dz*Math.sin(angle);
        const lz=dx*Math.sin(angle)+dz*Math.cos(angle);
        assert.ok(Math.abs(lx)>w/2||Math.abs(lz)>d/2||Math.abs(floor+h-o.y)>height/2,
          'WCE '+o.n.name+' intersects west walk at local '+x+','+z+' height '+h);
      }
    }
  };
  for(let x=-23;x>=-95;x-=0.25)for(const z of [-5.9,-4,-2.1])check(x,z);
  for(let z=-4;z>=-48.5;z-=0.25)check(model.granvilleSquare.x,z);
  const deck=root.children.find(n=>n.name==='Granville Square raised station approach');
  assert.ok(deck.position.y-deck.geometry.args[1]/2>
    Math.max(...obstacles.filter(o=>o.n.name.includes('roof')&&o.n.name!=='West Coast Express platform roof canopy').map(o=>o.y+o.n.geometry.args[1]/2)),
    'deck underside clears the passing coach roof');
});

test('single Granville Square tower is anchored to the raised terrace, with a 28-floor grid and public entrance',()=>{
  const {model}=stationScene();
  const fakeWindow={GastownWaterfrontStation:model,document:{createElement:()=>({getContext:()=>({
    fillRect(){},clearRect(){},fillText(){}
  })})}};
  new Function('window',read('js/gastown-waterfront-skyline.js'))(fakeWindow);
  const skyline=fakeWindow.GastownWaterfrontSkyline;
  const T=three();
  class Object3D extends T.Group{updateMatrix(){this.matrix={...this.position};}}
  class InstancedMesh extends T.Mesh{
    constructor(g,m,count){super(g,m);this.count=count;this.instances=[];this.instanceMatrix={needsUpdate:false};}
    setMatrixAt(i,matrix){this.instances[i]=matrix;}
  }
  T.Object3D=Object3D;T.InstancedMesh=InstancedMesh;
  const root=skyline.create(T,world);
  const towers=root.children.filter(n=>n.userData.landmarkId==='granville-square-200');
  assert.equal(towers.length,1,'avoid duplicate towers');
  const tower=towers[0],ref=skyline.LANDMARKS[0];
  const projected=skyline.project(world,ref);
  assert.ok(Math.hypot(tower.position.x-projected.x,tower.position.z-projected.z)<0.05,'matches referenced geographic point');
  assert.equal(tower.userData.entryElevation,model.granvilleSquare.deckY);
  assert.equal(tower.userData.officeStoreys,28);
  assert.equal(tower.userData.plazaConnected,true);
  assert.equal(tower.children.filter(n=>n.name==='Granville Square front concrete floor spandrel').length,1);
  assert.equal(tower.children.find(n=>n.name==='Granville Square front concrete floor spandrel').count,58);
  assert.equal(tower.children.find(n=>n.name==='Granville Square side concrete grid pier').count,18);
  assert.ok(tower.children.some(n=>n.name==='200 GRANVILLE entrance sign'));
  assert.ok(tower.children.some(n=>n.name==='Granville Square harbour air-control room'));
  assert.ok(tower.children.some(n=>n.name==='200 Granville glazed canopy'));
});

test('Cordova pedestrian bridge is continuously walkable from the west stair landing to Granville Street',()=>{
  const {root,model}=stationScene(),b=model.cordovaBridge,x=(b.x1+b.x2)/2;
  for(let xx=-53.25;xx>=x;xx-=0.1){
    const p=model.toWorld(world,xx,-4);
    assert.ok(model.isWalkableForecourt(world,p)||model.isWalkableInterior(world,p));
    assert.ok(Math.abs(model.surfaceYFor(world,p)-b.deckY)<1e-8);
  }
  for(let z=-4;z<b.landingEnd-0.5;z+=0.1){
    const p=model.toWorld(world,x,z);
    assert.ok(model.isWalkableForecourt(world,p),'continuous walkway at '+z);
    assert.equal(model.surfaceYFor(world,p),b.deckY);
  }
  for(const z of [5,16,31]){
    for(const xx of [b.x1-0.2,b.x2+0.2]){
      assert.equal(model.isWalkableForecourt(world,model.toWorld(world,xx,z)),false,'no stepping off the bridge');
    }
  }
  assert.ok(model.isWalkableCordovaBridge(world,model.toWorld(world,b.landingX1+1,b.deckEnd+8)));
  assert.equal(model.isWalkableForecourt(world,model.toWorld(world,x,b.cornerEnd+0.2)),false);
  for(const z of [33,65,103]){
    assert.equal(model.isOnCordovaBridgeSpan(world,model.toWorld(world,x,z)),false);
    assert.ok(model.isWalkableCordovaBridge(world,model.toWorld(world,x,z)));
    assert.equal(model.isWalkableForecourt(world,model.toWorld(world,b.landingX1-0.2,z)),false);
    assert.equal(model.isWalkableForecourt(world,model.toWorld(world,b.landingX2+0.2,z)),false);
  }
  assert.ok(model.isOnCordovaBridgeSpan(world,model.toWorld(world,x,21)));
  assert.ok(model.isWalkableForecourt(world,model.toWorld(world,b.cornerX1+1,b.landingEnd+2)));
  assert.equal(model.isWalkableForecourt(world,model.toWorld(world,-120,73)),false);
  assert.ok(b.deckEnd-b.deckStart<32);
  assert.ok(root.children.some(n=>n.name==='Sinclair Centre elevated sidewalk retaining base'));
  assert.ok(root.children.some(n=>n.name==='West Cordova roadway below pedestrian bridge'));
  assert.ok(root.children.some(n=>n.name==='Granville and Cordova continuous district ground'));
  const deck=root.children.find(n=>n.name==='Cordova pedestrian bridge concrete deck');
  const landing=root.children.find(n=>n.name==='Granville Street public sidewalk landing');
  assert.ok(deck && landing);
  assert.equal(deck.position.z-deck.geometry.args[2]/2,2);
  assert.equal(deck.position.z+deck.geometry.args[2]/2,b.deckEnd);
  assert.equal(landing.position.z-landing.geometry.args[2]/2,b.deckEnd);
  for(const n of [deck,landing])assert.ok(Math.abs(n.position.y+n.geometry.args[1]/2-b.deckY)<1e-8);
  // A full-width plaza parapet must never cross the mouth of the bridge.
  for(const rail of root.children.filter(n=>n.name==='Granville Square parapet and rail' && Math.abs(n.position.z-2)<1e-8 && Math.abs(n.rotation.y||0)<1e-8)){
    assert.ok(rail.position.x+rail.geometry.args[0]/2<=b.x1+1e-8 ||
      rail.position.x-rail.geometry.args[0]/2>=b.x2-1e-8,'bridge mouth is unobstructed');
  }
  const grade=root.children.find(n=>n.name==='Granville Street uphill roadway');
  assert.ok(grade.rotation.x<0,'Granville street rises toward Hastings');
  const topY=grade.position.y+grade.geometry.args[1]/2*Math.cos(grade.rotation.x)
    -grade.geometry.args[2]/2*Math.sin(grade.rotation.x);
  assert.ok(Math.abs(topY-(b.deckY-0.14))<1e-8,'road meets the raised sidewalk');
  assert.equal(model.granvillePublicSurfacesFor(world).length,5);
  assert.equal(model.granvilleStreetContextFor(world).roads.length,6);
  assert.equal(model.granvilleStreetContextFor(world).buildings.length,12);
  assert.match(read('js/gastown-sim.js'),/stationModel\.isOnCordovaBridgeSpan/);
  assert.match(read('js/gastown-sim.js'),/stationModel\.granvillePublicSurfacesFor\(state\.world\)/);
  assert.match(read('js/gastown-sim.js'),/Granville Street pedestrian connection/);
});


test('bridge sightlines have continuous street surfaces, west elevation details and distinct contextual blocks',()=>{
  const {model,root}=stationScene();
  const child=name=>root.children.find(n=>n.name===name);
  const road=child('West Cordova roadway below pedestrian bridge');
  assert.ok(road.position.x-road.geometry.args[0]/2<=-284);
  assert.ok(child('Granville roadway through Hastings and towards Pender'));
  assert.ok(child('Howe Street north approach'));
  assert.ok(child('Burrard Street north approach'));
  assert.ok(child('Granville Square Cordova retaining fascia'));
  assert.equal(root.children.filter(n=>n.name==='Waterfront west arched wing glazing').length,4);
  assert.ok(root.children.filter(n=>n.name==='Waterfront west arched wing glazing').every(n=>n.position.z<-7));
  for(const label of ['250 Howe','Waterfront Centre / 200 Burrard','Fairmont Waterfront / Canada Place','Bank of Commerce / 698 West Hastings']){
    assert.ok(child(label+' contextual building'),label);
  }
  assert.ok(child('Birks clock ornamental street post'));
  assert.ok(root.userData.granvilleDistrict.scenicOnly);
  assert.equal(root.userData.granvilleDistrict.trolleyRoute,10);
  const route=model.granvilleTrolleyPathFor(world),anchor=model.anchorFor(world);
  const toLocal=p=>({x:(p.x-anchor.x)*Math.cos(anchor.yaw)-(p.z-anchor.z)*Math.sin(anchor.yaw),
    z:(p.x-anchor.x)*Math.sin(anchor.yaw)+(p.z-anchor.z)*Math.cos(anchor.yaw)});
  const start=toLocal(route[0]),end=toLocal(route[route.length-1]);
  assert.ok(Math.abs(start.x+69)<1e-6 && start.z>230);
  assert.ok(end.x>80 && end.z>20 && end.z<30);
  assert.ok(route.every(p=>Number.isFinite(p.y)));
  const wires=root.children.filter(n=>n.name==='Granville route 10 trolley contact wire');
  assert.ok(wires.length>=30 && wires.length%2===0);
  const street=require('../js/gastown-street-life.js');
  let sawGranville=false,sawCordova=false,sawHidden=false;
  for(let t=0;t<100;t+=.25){
    const sample=street.granvilleTrolleySample(route,t);
    assert.ok(Number.isFinite(sample.yaw)&&Number.isFinite(sample.pitch));
    const p=toLocal(sample);
    if(!sample.visible){sawHidden=true;continue;}
    if(p.z>36){
      sawGranville=true;assert.ok(Math.abs(p.x+69)<1e-6);
      assert.ok(sample.y>=.12&&sample.y<=model.cordovaBridge.deckY);
    }
    if(p.x>0){sawCordova=true;assert.ok(p.z>20&&p.z<30);}
  }
  assert.ok(sawGranville&&sawCordova&&sawHidden);
  assert.ok(!model.isWalkableForecourt(world,model.toWorld(world,-150,-25)), 'new blockouts are scenery only');
  assert.equal((read('js/gastown-sim.js').match(/function getFacingLabel\(/g)||[]).length,1);
});
test('western WCE approach stays on the harbour side, rather than crossing Cordova',()=>{
  const {model}=stationScene(),wce=wceScene(),a=model.anchorFor(world);
  for(const route of wce.userData.routeTracks){
    for(let i=0;i<route.length-1;i++){
      for(let t=0;t<=1;t+=.05){
        const p={x:route[i].x+(route[i+1].x-route[i].x)*t,z:route[i].z+(route[i+1].z-route[i].z)*t+wce.position.z};
        const localZ=(p.x-a.x)*Math.sin(a.yaw)+(p.z-a.z)*Math.cos(a.yaw);
        assert.ok(localZ<0,'train tracks never cross the Cordova street frontage');
      }
    }
  }
});


test('stair geometry, ramp pitch, platform and waiting hall match walkable surfaces',()=>{
  const {root,model}=stationScene(),t=model.transitInterchange;
  const named=n=>root.children.filter(child=>child.name===n);
  assert.equal(named('SeaBus stair tread').length,0);
  for(const [n,count] of [['Expo Line descending stair tread',t.expoSteps],['West Coast Express diagonal access stair tread',t.wceSteps]]){
    const treads=named(n);assert.equal(treads.length,count);
    for(const step of treads){
      const p=model.toWorld(world,step.position.x,step.position.z);
      p.y=step.position.y+step.geometry.args[1]/2;
      assert.ok(model.isWalkableInterior(world,p),n);
      assert.ok(Math.abs(model.surfaceYFor(world,p)-p.y)<1e-7,n);
    }
  }
  const decks=named('SeaBus elevated pedestrian bridge deck');
  assert.ok(decks.length>40);
  let pitched=0;
  for(const deck of decks){
    const p=model.toWorld(world,deck.position.x,deck.position.z);
    const pitch=deck.rotation.x||0;
    if(pitch<0)pitched++;
    assert.ok(pitch<=0);
    assert.ok(model.isWalkableInterior(world,p));
    assert.ok(Math.abs(model.surfaceYFor(world,p)-(deck.position.y+deck.geometry.args[1]/(2*Math.cos(pitch))))<0.012);
  }
  assert.ok(pitched>40);
  assert.equal(named('Waterfront fare gate narrow housing').length,t.gateHousingX.length);
  assert.ok(named('SeaBus terminal waiting room floor').length);
  assert.ok(named('SeaBus terminal waterfront boarding glazing').length);
  assert.ok(named('Expo Waterfront island platform floor').length);
  assert.equal(named('Expo Waterfront yellow tactile platform strip').length,2);
  assert.equal(root.userData.transitInterchange.onwardBoarding,false);
  assert.equal(root.userData.transitInterchange.seaBusStairFree,true);
  const motion=root.userData.expoTrainMotion;
  assert.equal(motion.trains.length,2);
  model.animate(root,15);assert.equal(motion.trains[0].position.x,motion.dwellX);
  model.animate(root,22);assert.equal(motion.trains[0].position.x,motion.dwellX);
  model.animate(root,38);assert.equal(motion.trains[0].position.x,motion.tunnelX);
  model.animate(root,60);assert.equal(motion.trains[0].position.x,motion.dwellX);
});
test('the SeaBus ramp clears the separate WCE canopy and animated train',()=>{
  const {model}=stationScene(),wce=wceScene(),t=model.transitInterchange;
  const obstacles=wce.children.filter(n=>n.geometry&&n.geometry.args.length===3&&
    /roof|canopy|fascia|arrival navy|post|information kiosk/.test(n.name)).map(n=>({n,x:n.position.x,y:n.position.y+wce.position.y,z:n.position.z+wce.position.z}));
  for(const v of wce.userData.trainMotion.vehicles)for(const n of v.children.filter(n=>n.geometry&&n.geometry.args.length===3)){
    obstacles.push({n,x:n.position.x+v.position.x,y:n.position.y+v.position.y+wce.position.y,z:n.position.z+v.position.z+wce.position.z});
  }
  const check=(x,z)=>{
    const p=model.toWorld(world,x,z),y=model.surfaceYFor(world,p);
    for(const o of obstacles)for(const h of [0.10,0.8,1.5,2.1]){
      const [w,height,d]=o.n.geometry.args;
      assert.ok(Math.abs(p.x-o.x)>w/2||Math.abs(p.z-o.z)>d/2||Math.abs(y+h-o.y)>height/2,
        o.n.name+' intersects SeaBus walkway '+x+','+z);
    }
  };
  for(let z=t.seaStart;z>=t.seaEnd;z-=0.2)for(const x of [-2.35,0,2.35])check(x,z);
  for(let f=.01;f<.995;f+=.005)check(t.terminalX*f,t.seaEnd+(t.terminalZ-t.seaEnd)*f);
  assert.ok(!read('js/gastown-harbour-vista.js').includes("'Waterfront Station red elevated transfer walkway'"));
});
