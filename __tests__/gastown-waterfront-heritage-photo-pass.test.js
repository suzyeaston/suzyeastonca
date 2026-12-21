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

test('center rear arcade is wider and leads directly to the live WCE ramp',()=>{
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
  assert.ok(root.userData.sharedTransitEntrance.includes('SkyTrain and SeaBus signed'));
});

test('west staircase and exterior return have continuous traversable geometry and correct tread surface heights',()=>{
  const {root,model}=stationScene();
  const named=n=>root.children.filter(child=>child.name===n);
  const treads=named('Waterfront west stair stone tread');
  const returning=named('Waterfront west exterior return stair tread');
  assert.equal(treads.length,18);
  assert.equal(returning.length,18);
  for(const n of [...treads,...returning]){
    const p=model.toWorld(world,n.position.x,n.position.z);
    const top=n.position.y+n.geometry.args[1]/2;
    assert.ok(Math.abs(model.surfaceYFor(world,p)-top)<1e-8,'feet match tread surface '+n.position.x+','+n.position.z);
  }
  assert.ok(treads.at(-1).position.y+treads.at(-1).geometry.args[1]/2>2.5);
  for(let x=-18;x>=-55;x-=0.1){
    const p=model.toWorld(world,x,-4);
    assert.ok(model.isWalkableInterior(world,p)||model.isWalkableForecourt(world,p),'west exit open at '+x);
  }
  for(let z=-4;z<=9;z+=0.1){
    const p=model.toWorld(world,-54.5,z);
    assert.ok(model.isWalkableForecourt(world,p),'exit links back to public forecourt at '+z);
  }
  assert.equal(model.isWalkableInterior(world,model.toWorld(world,-35,-12)),false);
  assert.equal(model.isWalkableWestExitLanding(world,model.toWorld(world,-58,-4)),false);
  assert.ok(named('Waterfront west wing continuous plaster barrel vault').length===1);
  assert.ok(named('Waterfront west wing cream passage arch').length>=5);
  assert.ok(named('WEST EXIT  /  STAIRS').length===1);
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
  assert.equal(roofs.length,2,'two disjoint canopies span behind the station');
  const east=roofs.find(n=>n.name==='West Coast Express platform roof canopy');
  const west=roofs.find(n=>n.name==='WCE covered west boarding canopy');
  assert.ok(east.position.x-east.geometry.args[0]/2>=3);
  assert.ok(west.position.x+west.geometry.args[0]/2<=-35);
  const sign=root.children.find(n=>n.name==='WEST COAST EXPRESS · WATERFRONT');
  assert.ok(sign && sign.position.x>=20,
    'the giant blue sign moved behind the station, outside the concourse');
  const platform=root.children.find(n=>n.name==='West Coast Express Waterfront boarding platform');
  assert.ok(platform.geometry.args[0]>=110,
    'the below-grade stopped train retains its boarding apron');
  assert.ok(root.userData.canopyDoesNotIntersectHeritageHall);
});
