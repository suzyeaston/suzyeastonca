'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const world = JSON.parse(read('assets/world/gastown-water-street.json'));

function loadStation() {
  const win={};
  vm.runInNewContext(read('js/gastown-waterfront-station.js'),{window:win,Math,Number});
  return win.GastownWaterfrontStation;
}

function local(station,x,z,y){
  const point=station.toWorld(world,x,z);
  if(y!==undefined)point.y=y;
  return point;
}
test('central fare gates lead to a real three-way paid interchange, not directly onto WCE',()=>{
  const station=loadStation();
  for(let z=5;z>=-40;z-=0.25){
    const pt=local(station,0,z);
    assert.equal(station.isWalkableInterior(world,pt),true,'central hall and paid concourse '+z);
    assert.equal(station.isAtParkingExit(world,pt),false);
    assert.equal(station.surfaceYFor(world,pt),0);
  }
  const t=station.transitInterchange;
  for(const x of t.gateHousingX)assert.equal(station.isWalkableInterior(world,local(station,x,t.gateZ)),false);
  for(let i=1;i<t.gateHousingX.length;i++){
    const x=(t.gateHousingX[i]+t.gateHousingX[i-1])/2;
    for(const dz of [-0.6,0,0.6])assert.ok(station.isWalkableInterior(world,local(station,x,t.gateZ+dz)));
  }
  assert.equal(station.isWalkableInterior(world,local(station,12,-33)),false);
  assert.equal(station.isWalkableInterior(world,local(station,-6,-35.1)),false);
  assert.equal(station.isWalkableInterior(world,local(station,-12,-34.5)),true);
  assert.equal(station.isWalkableWestCoastExpress(world,local(station,0,-41)),false);
  assert.equal(station.isWalkableInterior(world,local(station,8,-41)),false);
});
test('all three paths are continuous and traversable in either direction at their authored heights',()=>{
  const m=loadStation(),t=m.transitInterchange;
  function walk(points){
    const samples=points.map(([x,z])=>{
      const p=local(m,x,z);assert.ok(m.isWalkableInterior(world,p)||m.isWalkableWestCoastExpress(world,p),JSON.stringify(p));
      p.y=m.surfaceYFor(world,p);return p;
    });
    for(let i=1;i<samples.length;i++){
      assert.ok(m.canMoveTransit(world,samples[i-1],samples[i]),'forward '+i);
      assert.ok(m.canMoveTransit(world,samples[i],samples[i-1]),'return '+i);
      assert.ok(Math.abs(samples[i].y-samples[i-1].y)<0.25,'not a teleport '+i);
    }
    return samples.at(-1);
  }
  const steps=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
  const wce=walk([...steps(24,f=>[-4*f,t.wceZ]),...steps(40,f=>[-4-3.95*f,t.wceZ-1.4*Math.min(1,3.95*f/3.6)]),[-8.05,t.wceZ-1.4]]);
  assert.equal(wce.y,-1);
  assert.ok(m.isWalkableWestCoastExpress(world,wce));
  const expo=walk([...steps(20,f=>[4*f,t.expoZ]),...steps(150,f=>[4+(t.expoEnd-4-0.35)*f,t.expoZ])]);
  assert.ok(Math.abs(expo.y+t.expoSteps*t.expoRiser)<1e-8);
  assert.match(m.transitLabelFor(world,expo),/Expo Line/);
  const sea=walk([...steps(160,f=>[0,-34+(t.seaEnd+34)*f]),...steps(600,f=>[t.terminalX*f,t.seaEnd+(t.terminalZ-t.seaEnd)*f]).slice(0,-2)]);
  assert.ok(Math.abs(sea.y-t.seaSteps*t.seaRiser)<1e-8);
  assert.match(m.transitLabelFor(world,sea),/SeaBus terminal/);
  assert.ok(Math.hypot(sea.x+43,sea.z+139.4)<1,'overpass actually reaches the scenic terminal');
});
test('walkability bounds protect track bed, rail yard, storefronts and both elevated and lower paths',()=>{
  const m=loadStation(),t=m.transitInterchange;
  assert.equal(m.isWalkableWestCoastExpress(world,{x:12,z:-11}),true);
  assert.equal(m.isWalkableWestCoastExpress(world,{x:12,z:-17}),false);
  assert.equal(m.isWalkableWestCoastExpress(world,{x:12,z:-5}),false);
  assert.equal(m.isWalkableWestCoastExpress(world,{x:-27,z:-9}),false);
  assert.equal(m.isWalkableInterior(world,local(m,5,-42)),false);
  assert.equal(m.isWalkableInterior(world,local(m,0,10)),false);
  assert.equal(m.isWalkableInterior(world,local(m,t.expoEnd+1,t.expoZ)),false);
  assert.equal(m.isWalkableInterior(world,local(m,4,-55)),false);
  assert.equal(m.canMoveTransit(world,local(m,0,-46,m.surfaceYFor(world,local(m,0,-46))),local(m,4,-46,-1)),false);
  // WCE apron below the approach retains its distinct floor; no jump onto bridge.
  const under=local(m,0,-46,-1);
  assert.ok(m.isWalkableWestCoastExpress(world,under));
  assert.equal(m.surfaceYFor(world,under),-1);
  assert.ok(m.surfaceYFor(world,local(m,0,-46))>2);
});

test('interior and platform crowds occupy authored walking regions',()=>{
  const station=loadStation();
  const hall=station.interiorCommutersFor(world);
  const platform=station.platformCommutersFor(world);
  assert.ok(hall.length>=9,'heritage hall is populated');
  assert.ok(platform.length>=3,'covered boarding area is populated');
  assert.equal(new Set([...hall,...platform].map(n=>n.id)).size,hall.length+platform.length);
  assert.ok(hall.every(n=>n.role==='commuter'&&
    n.patrol.every(p=>station.isWalkableInterior(world,p))),
    'all indoor NPC waypoints are public concourse positions');
  assert.ok(platform.every(n=>n.patrol.every(p=>station.isWalkableWestCoastExpress(world,p))),
    'all platform NPCs are on the safe apron, not inside the heritage building');
});

test('station geometry and simulator implement the actual platform access',()=>{
  const station=read('js/gastown-waterfront-station.js');
  const wce=read('js/gastown-west-coast-express.js');
  const sim=read('js/gastown-sim.js');
  const names=[
    'Waterfront blue directional fascia',
    'Waterfront ticket machine enclosure',
    'Waterfront fare gate narrow housing',
    'Waterfront luminous upper concourse glazing',
    'West Coast Express diagonal access stair tread',
    'SeaBus elevated pedestrian bridge deck',
    'Expo Line descending stair tread',
    'Waterfront shared transit entrance blue fascia',
    'Waterfront west stair stone tread'
  ];
  for(const name of names)assert.ok(station.includes(name),name);
  assert.match(station,/if\s*\(x===12\)\s*\{/);
  assert.match(station,/Concourse arch recessed opening/);
  assert.match(sim,/stationModel\.interiorCommutersFor\(world\)/);
  assert.match(sim,/stationModel\.platformCommutersFor\(world\)/);
  assert.match(sim,/stationModel\.surfaceYFor\(state\.world,here\)/);
  assert.match(sim,/stationModel\.isWalkableWestExitLanding\(state\.world,here\)/);
  assert.match(sim,/stationModel\.isWalkableWestCoastExpress\(state\.world, point\)/);
  assert.match(wce,/root\.userData\.noPublicRailAccess=true/);
  assert.match(wce,/platformWalkableEasternApron=true/);
});
