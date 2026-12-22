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
  assert.equal(station.isWalkableInterior(world,local(station,-6,-35.1)),true);
  assert.equal(station.isWalkableInterior(world,local(station,-12,-34.5)),true);
  assert.equal(station.isWalkableWestCoastExpress(world,local(station,0,-41)),false);
  assert.equal(station.isWalkableInterior(world,local(station,8,-41)),false);
});
test('all three paths are continuous both ways using the previous player height',()=>{
  const m=loadStation(),t=m.transitInterchange;
  function walk(points,startY=0){
    let last=null;
    for(const [x,z] of points){
      const p=local(m,x,z,last?last.y:startY);
      assert.ok(m.isWalkableInterior(world,p)||m.isWalkableWestCoastExpress(world,p),'walkable '+JSON.stringify({x,z,y:p.y}));
      p.y=m.surfaceYFor(world,p);
      if(last){
        assert.ok(m.canMoveTransit(world,last,p),'move '+JSON.stringify({x,z,y:p.y,previous:last.y}));
        assert.ok(Math.abs(p.y-last.y)<0.41,'not a teleport '+JSON.stringify({x,z,y:p.y,previous:last.y}));
      }
      last=p;
    }
    return last;
  }
  const steps=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
  const roundTrip=(points,label,expectedY)=>{
    const end=walk(points);
    assert.ok(Math.abs(end.y-expectedY)<1e-7,JSON.stringify(end));
    assert.match(m.transitLabelFor(world,end)||'West Coast Express apron',label);
    assert.ok(Math.abs(walk(points.slice().reverse(),end.y).y)<1e-7);
    return end;
  };
  const expo=roundTrip(steps(420,f=>[-60*f,t.expoZ]),/Expo Line platform/,-t.expoSteps*t.expoRiser);
  assert.ok(m.isWalkableInterior(world,expo));
  const wce=roundTrip(steps(175,f=>[-20.4*f,t.wceZ-t.wceOffset*Math.min(1,Math.max(0,(20.4*f-4)/(t.wceSteps*t.wceTread)))]),/West Coast Express/,t.wcePlatformY);
  assert.ok(m.isWalkableWestCoastExpress(world,wce));
  const len=Math.hypot(t.terminalX,t.terminalZ-t.seaEnd);
  const sea=roundTrip([...steps(240,f=>[0,-34+(t.seaEnd+34)*f]),
    ...steps(1000,f=>[t.terminalX*f*(len+12)/len,t.seaEnd+(t.terminalZ-t.seaEnd)*f*(len+12)/len])],
    /SeaBus waiting terminal/,t.seaTerminalY);
  assert.ok(Math.hypot(sea.x+49,sea.z+150)<4);
});
test('bounds keep tracks, walls, parking teleport and cross-level snapping off limits',()=>{
  const m=loadStation(),t=m.transitInterchange,ey=-t.expoSteps*t.expoRiser;
  assert.ok(m.isWalkableWestCoastExpress(world,{x:12,z:-22,y:t.wcePlatformY}));
  assert.ok(!m.isWalkableWestCoastExpress(world,{x:12,z:-30,y:t.wcePlatformY}));
  assert.ok(!m.isWalkableWestCoastExpress(world,{x:12,z:-5,y:t.wcePlatformY}));
  assert.ok(!m.isWalkableInterior(world,local(m,5,-42,0)));
  assert.ok(!m.isWalkableInterior(world,local(m,0,10,0)));
  assert.ok(!m.isWalkableInterior(world,local(m,-45,t.expoZ+6.2,ey)));
  assert.ok(!m.isWalkableInterior(world,local(m,t.expoPlatformEnd-1,t.expoZ,ey)));
  assert.ok(!m.isWalkableInterior(world,local(m,-45,t.expoZ,0)));
  assert.ok(!m.isWalkableInterior(world,local(m,4,-55,0)));
  const sea=local(m,0,-46);sea.y=m.surfaceYFor(world,sea);
  assert.ok(!m.canMoveTransit(world,sea,local(m,4,-46,-5.5)));
  assert.ok(!m.isAtParkingExit(world,local(m,-12,-34.5,-4.8)));
  assert.ok(m.isAtParkingExit(world,local(m,-12,-34.5,0)));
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
