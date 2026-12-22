/*
 * Waterfront Station exterior, Cordova Street.
 *
 * Reference-led, original procedural geometry: not a survey-accurate digital twin.
 * Architectural cues: 1914 CPR Beaux-Arts station, red masonry, Ionic colonnade,
 * cornices and balustrade, arched glazing, gold CPR inscription, and the three
 * black domed "THE STATION" entrance canopies.
 * No third-party photography or textures are embedded in the simulator.
 */
(function (window) {
  'use strict';

  const REFERENCE = Object.freeze({
    id: 'waterfront-station-exterior-v1',
    label: 'Waterfront Station / CPR',
    architecture: 'Beaux-Arts, 1914',
    sources: [
      'https://www.cadillacfairview.com/office/properties/the-station/',
      'https://www.translink.ca/translink/schedules-and-maps/skytrain',
      'https://srarch.net/projects/waterfront-station-renovation',
      'https://buzzer.translink.ca/?p=69647',
      'https://vancurious.ca/waterfront-station',
      'https://vanasitwas.wordpress.com/2018/03/29/re-inventing-cpr-waterfront-station/',
      'https://www.seabc.ca/wordpress/files/notable_structures/Vancouver_Notable_Structures_IABSE_SEABC_2017.pdf#page=10',
      'https://www.dtvan.ca/wp-content/uploads/2025/04/DowntownVanPAS_2025_Public_FINAL_REV01.pdf#page=75',
      'https://assets.cadillacfairview.com/m/2d0439811405d2b7/original/2820-200-Granville-Suite-Sheet.pdf#page=2',
      'https://vancouver.ca/files/cov/committees/dpb-report-320-granville-dp-2016-00666.pdf#page=9',
      'https://www.straight.com/news/658516/christina-demarco-what-about-northern-end-granville-street',
      'https://council.vancouver.ca/20150513/documents/cfsc3presentation.pdf#page=4',
      'https://bids.vancouver.ca/bidopp/RFP/documents/Appendix6-GranvilleExtensionREPORT.pdf#page=4',
      'https://www.translink.ca/-/media/translink/documents/schedules-and-maps/skytrain-accessible-entrance-maps/waterfront_station_elevator_map.pdf',
      'https://infomaps.translink.ca/system_maps/wce_station_maps/waterfront_station.pdf',
      'https://buzzer.translink.ca/2015/03/skytrain-explorer-waterfront-station/',
      'https://www.flickr.com/photos/time-to-look/51238018266/',
      'https://commons.wikimedia.org/wiki/File:Expo_Line_platform_of_Waterfront_station.jpg',
      'https://www.translink.ca/schedules-and-maps/seabus',
      'https://www.best.bc.ca/storiesandnews/walking-over-the-inlet-thank-you-seabus'
    ]
  });

  // Position the facade across the near-side walkway of the authored corridor.
  // This is a local world-space stage, not a claimed GIS building footprint.
  function anchorFor(world) {
    if (world && world.station && Number.isFinite(world.station.x) && Number.isFinite(world.station.z) && Number.isFinite(world.station.yaw)) {
      return { x: world.station.x, z: world.station.z, yaw: world.station.yaw };
    }
    const start = (world && world.spawn) || (world && world.route && world.route.centerline && world.route.centerline[0]) || {};
    const yaw = Number.isFinite(start.yaw) ? start.yaw + 0.1 : -0.77;
    const x = Number.isFinite(start.x) ? start.x : -16.48;
    const z = Number.isFinite(start.z) ? start.z : -57.65;
    // Give the 17-metre roofline room in the initial first-person view.
    const frontageDistance = 22;
    return {
      // Spawn is outside the facade along the object's +Z axis.
      x: x - (Math.sin(yaw) * frontageDistance),
      z: z - (Math.cos(yaw) * frontageDistance),
      yaw
    };
  }

  function toWorld(world, x, z) {
    const anchor = anchorFor(world);
    return {
      // Match Three.js Group.rotation.y exactly. The old 2D conversion used
      // the opposite sign, putting commuters on the wrong side of the station.
      x: anchor.x + (x * Math.cos(anchor.yaw)) + (z * Math.sin(anchor.yaw)),
      z: anchor.z - (x * Math.sin(anchor.yaw)) + (z * Math.cos(anchor.yaw))
    };
  }

  function isWalkableForecourt(world, point) {
    if (!world || !world.spawn || !point) return false;
    const anchor = anchorFor(world);
    const dx = point.x - anchor.x;
    const dz = point.z - anchor.z;
    const localX = dx * Math.cos(anchor.yaw) - dz * Math.sin(anchor.yaw);
    const localZ = dx * Math.sin(anchor.yaw) + dz * Math.cos(anchor.yaw);
    // Connected public forecourt and eastern accessible-side walking approach.
    const mainFrontage = Math.abs(localX) <= 55 && localZ >= 4.7 && localZ <= 31;
    const lotSidePassage = localX >= 52.5 && localX <= 64
      && localZ >= -10 && localZ <= 9;
    return mainFrontage || lotSidePassage || isWestExitLandingLocal(localX,localZ);
  }

  // A bounded, public-facing *interpretation* of the historic main hall.
  // Coordinates use the same transform as the station shell and are not
  // surveyed interior floor plans. The far end is deliberately closed.
  function localFor(world, point) {
    const a = anchorFor(world);
    const dx = point.x - a.x, dz = point.z - a.z;
    return {
      x: dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw),
      z: dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)
    };
  }

  // West-wing staircase has the same authored profile for geometry and feet.
  // Continue onto the real raised Granville Square podium, with clearance
  // for the illustrative WCE consist below. The dimensions are game-scale.
  const WEST_STAIR = Object.freeze({startX:-25,tread:0.4,riser:0.16,steps:28,
    exitX:-53.25});
  const WEST_RISE=WEST_STAIR.steps*WEST_STAIR.riser;
  function stairCount(distance,ascending=false){
    // At a shared tread edge use the higher surface, matching the solid riser.
    const count=ascending ? (distance<-1e-8?0:Math.floor(distance/WEST_STAIR.tread+1e-8)+1)
      : Math.ceil(distance/WEST_STAIR.tread-1e-8);
    return Math.max(0,Math.min(WEST_STAIR.steps,count));
  }
  // The SEABC structural guide gives the tower's landmark point. In the
  // civic station-local frame this is approximately (-105.33,-64.13).
  // A continuous L-shaped deck connects the west doorway to the plaza.
  const GRANVILLE = Object.freeze({
    lat:49.28673,lon:-123.11239, x:-105.3262,z:-64.135,
    width:32,depth:30,deckY:WEST_RISE,
    planters:[[-120,-21],[-85,-21],[-120,-38],[-85,-38],[-119,-4]]
  });
  // Reference: the city site plan shows Sinclair Centre spanning the full
  // block from Cordova to Hastings and Granville to Howe. These dimensions
  // are game-scale estimates relative to the existing civic 320 Granville
  // parcel; they are not surveyed boundaries.
  const SINCLAIR_BLOCK=Object.freeze({x1:-165,x2:-94,z1:32,z2:118});
  // Only the short crossing over Cordova is a bridge. South of that, the
  // real elevated sidewalk follows the heritage streetwall to Hastings,
  // where the rising road meets it. The wall edge replaces the second rail.
  const CORDOVA_BRIDGE=Object.freeze({
    x1:-93.4,x2:-88.6,deckStart:1.4,deckEnd:32,landingEnd:118,
    landingX1:-93.65,landingX2:-87.8,roadStart:32,streetLevelZ:112,
    cornerX1:-114,cornerEnd:123,roadX1:-85.6,roadX2:-63.5,
    deckY:WEST_RISE,clearance:0.45
  });
  // Context blocks are illustrative streetwall envelopes, not surveyed parcels.
  // The same rectangles drive the scenery and the minimap (scenic, not navmesh).
  const DISTRICT_BLOCKS=Object.freeze([
    {name:'250 Howe',rect:[-163,-132,-48,5],height:57,floors:15,style:'green'},
    {name:'Waterfront Centre / 200 Burrard',rect:[-260,-223,-49,5],height:82,floors:21,style:'green'},
    {name:'Fairmont Waterfront / Canada Place',rect:[-220,-188,-64,-5],height:78,floors:23,style:'green'},
    {name:'Cordova west commercial streetwall',rect:[-260,-188,32,85],height:34,floors:8,style:'stone'},
    {name:'Howe downtown office backdrop',rect:[-253,-196,88,118],height:92,floors:24,style:'glass'},
    {name:'Granville south west heritage streetwall',rect:[-160,-94,144,177],height:27,floors:7,style:'stone'},
    {name:'Granville south west office backdrop',rect:[-160,-94,181,212],height:64,floors:16,style:'glass'},
    {name:'Bank of Commerce / 698 West Hastings',rect:[-59,-27,144,173],height:19,floors:3,style:'stone'},
    {name:'Granville south east commercial streetwall',rect:[-59,-25,177,212],height:42,floors:10,style:'stone'},
    {name:'Granville beyond Pender west backdrop',rect:[-160,-94,234,266],height:78,floors:20,style:'glass'},
    {name:'Granville beyond Pender east backdrop',rect:[-59,-24,234,266],height:56,floors:14,style:'stone'}
  ]);
  function granvilleRoadY(z){
    const b=CORDOVA_BRIDGE;
    return (WEST_RISE-0.14)*Math.max(0,Math.min(1,(z-b.roadStart)/(b.streetLevelZ-b.roadStart)));
  }
  // Route 10 northbound uses Granville and turns east onto Cordova.
  // The sampled right turn supplies a single alignment for the wires and bus.
  function granvilleTrolleyLocalPath(){
    const points=[{x:-69,z:254},{x:-69,z:112},{x:-69,z:36}];
    for(let i=1;i<=12;i++){
      const a=i*Math.PI/24;
      points.push({x:-57.5-11.5*Math.cos(a),z:36-11.5*Math.sin(a)});
    }
    return [...points,{x:0.7,z:24.5},{x:56,z:25.7},{x:105,z:27}]
      .map(p=>({...p,y:granvilleRoadY(p.z)}));
  }
  function granvilleTrolleyPathFor(world){
    if(!world||!world.spawn)return [];
    const west=granvilleTrolleyLocalPath().slice(0,-2).map(p=>({...toWorld(world,p.x,p.z),y:p.y}));
    const route=world.route&&world.route.centerline;
    if(!Array.isArray(route)||route.length<7)return west;
    const east=route.slice(1,7).map((p,j)=>{
      const a=route[j],b=route[j+2],dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz)||1;
      return {x:p.x-dz/n*3.2,z:p.z+dx/n*3.2,y:0};
    });
    return west.concat(east);
  }
  function isSpanLocal(x,z){
    const b=CORDOVA_BRIDGE,e=1e-7;
    return x>=b.x1+b.clearance-e&&x<=b.x2-b.clearance+e&&z>=b.deckStart-e&&z<=b.deckEnd+e;
  }
  function isSidewalkLocal(x,z){
    const b=CORDOVA_BRIDGE,e=1e-7;
    return (x>=b.landingX1+0.35-e&&x<=b.landingX2-0.35+e&&z>=b.deckEnd-e&&z<=b.landingEnd+e)
      || (x>=b.cornerX1+0.35-e&&x<=b.landingX2-0.35+e&&z>=b.landingEnd-e&&z<=b.cornerEnd-0.35+e);
  }
  function isCordovaBridgeLocal(x,z){return isSpanLocal(x,z)||isSidewalkLocal(x,z);}
  function isWalkableCordovaBridge(world,point){
    if(!world||!world.spawn||!point)return false;
    const {x,z}=localFor(world,point);
    return isCordovaBridgeLocal(x,z);
  }
  function isOnCordovaBridgeSpan(world,point){
    if(!world||!world.spawn||!point)return false;
    const {x,z}=localFor(world,point);
    return isSpanLocal(x,z);
  }
  function rectFor(world,[x1,x2,z1,z2]){
    return [[x1,z1],[x2,z1],[x2,z2],[x1,z2]].map(([x,z])=>toWorld(world,x,z));
  }
  function granvillePublicSurfacesFor(world){
    if(!world||!world.spawn)return [];
    const b=CORDOVA_BRIDGE;
    return [
      [-128,-53.25,-11,2],[-128,-79,-84,-11],
      [b.x1,b.x2,2,b.deckEnd],
      [b.landingX1,b.landingX2,b.deckEnd,b.landingEnd],
      [b.cornerX1,b.landingX2,b.landingEnd,b.cornerEnd]
    ].map(rect=>rectFor(world,rect));
  }
  function granvilleStreetContextFor(world){
    if(!world||!world.spawn)return {roads:[],buildings:[]};
    const b=CORDOVA_BRIDGE,s=SINCLAIR_BLOCK;
    return {
      roads:[[-284,0.7,16.8,27.6],[b.roadX1,b.roadX2,27.6,266],[-284,-18,b.cornerEnd,138],[-185,-165,-55,138],[-284,-263,-55,138],[-180,-18,217,230]]
        .map(rect=>rectFor(world,rect)),
      buildings:[ [s.x1,s.x2,s.z1,s.z2],...DISTRICT_BLOCKS.map(b=>b.rect) ].map(rect=>rectFor(world,rect))
    };
  }
  function isWestExitLandingLocal(x,z){
    if(isCordovaBridgeLocal(x,z))return true;
    const bridge=x>=-127.5&&x<=-53.05&&z>=-10.5&&z<=1.5;
    const plaza=x>=-127.5&&x<=-79.5&&z>=-83.5&&z<=-10.5;
    if(!bridge&&!plaza)return false;
    // Private tower and landscaping are scenery, not a walk-through shell.
    if(Math.abs(x-GRANVILLE.x)<=GRANVILLE.width/2+0.4 &&
      Math.abs(z-GRANVILLE.z)<=GRANVILLE.depth/2+0.4)return false;
    if(x>=-117.4&&x<=-109.6&&z>=-33.4&&z<=-24.6)return false; // landscaped water feature
    return !GRANVILLE.planters.some(([px,pz])=>Math.hypot(x-px,z-pz)<2.05);
  }
  function isWalkableWestExitLanding(world,point){
    if(!world||!world.spawn||!point)return false;
    const {x,z}=localFor(world,point);
    return isWestExitLandingLocal(x,z);
  }

  // Game-scale public circulation; directions are relative to the player
  // entering from the historic hall (-Z): Expo hard left, WCE ahead-left,
  // SeaBus straight ahead. Grades are authored, not measured elevations.
  const TRANSFER=Object.freeze({
    hallEnd:-33,junctionEnd:-42.9,junctionHalf:4,
    seaStart:-42.9,seaHalf:2.65,seaEnd:-66,seaBendY:-0.16,seaTerminalY:-0.85,
    terminalX:-126.58,terminalZ:-98.97,terminalDepth:18,terminalHalf:9.3,
    expoStart:-4,expoSteps:54,expoTread:0.32,expoRiser:0.20,expoEnd:-25,
    expoZ:-35.35,expoHalf:1.75,expoPlatformEnd:-78,expoPlatformHalf:3.75,
    wceStart:-4,wceSteps:29,wceTread:0.52,wceRiser:5.5/29,wceEnd:-20.1,
    wceZ:-41,wceOffset:0.15,wceHalf:1.25,wceShiftZ:-12,wcePlatformY:-5.5,
    gateZ:-29.1,gateHousingX:Object.freeze([-3.85,-2.35,-0.8,0.8,2.35,3.85])
  });
  const EXPO_STAIR_END=TRANSFER.expoStart-TRANSFER.expoSteps*TRANSFER.expoTread;
  const EXPO_BOTTOM=-TRANSFER.expoSteps*TRANSFER.expoRiser;
  const WCE_STAIR_END=TRANSFER.wceStart-TRANSFER.wceSteps*TRANSFER.wceTread;
  function transferSteps(distance,tread,count){
    return Math.max(0,Math.min(count,Math.floor(distance/tread+1e-8)+1));
  }
  function wceCenterZ(x){
    const t=Math.max(0,Math.min(1,(TRANSFER.wceStart-x)/(TRANSFER.wceSteps*TRANSFER.wceTread)));
    return TRANSFER.wceZ-t*TRANSFER.wceOffset;
  }
  const SEA_LINK=Object.freeze((()=>{
    const dx=TRANSFER.terminalX,dz=TRANSFER.terminalZ-TRANSFER.seaEnd,length=Math.hypot(dx,dz);
    return {dx,dz,length,ux:dx/length,uz:dz/length,yaw:Math.atan2(-dx,-dz)};
  })());
  const clamp01=x=>Math.max(0,Math.min(1,x));
  function seaStraightY(z){
    const t=TRANSFER;
    // Level turning pad at the bend prevents a lip between pitched slabs.
    return t.seaBendY*clamp01((t.seaStart-z)/(t.seaStart-t.seaEnd-2.84));
  }
  function seaLinkY(distance){
    const t=TRANSFER;
    return t.seaBendY+(t.seaTerminalY-t.seaBendY)*clamp01((distance-2.84)/(SEA_LINK.length-2.84));
  }
  function seaLinkSample(distance,offset=0){
    const a=SEA_LINK;
    return {x:a.ux*distance-a.uz*offset,z:TRANSFER.seaEnd+a.uz*distance+a.ux*offset};
  }
  function seaLinkCoordinates(x,z){
    const a=SEA_LINK,dz=z-TRANSFER.seaEnd;
    return {along:x*a.ux+dz*a.uz,across:-x*a.uz+dz*a.ux};
  }
  function seaLinkRegion(x,z){
    const t=TRANSFER,{along,across}=seaLinkCoordinates(x,z);
    if(along>=SEA_LINK.length-1e-7&&along<=SEA_LINK.length+t.terminalDepth-0.55&&Math.abs(across)<=t.terminalHalf)
      return 'terminal';
    if(along>=-0.01&&along<=SEA_LINK.length+1e-7&&Math.abs(across)<=t.seaHalf+1e-7)return 'sea-link';
    return null;
  }
  function transitRegionLocal(x,z,y){
    const t=TRANSFER,e=1e-7;
    if(x>=t.wceEnd-e&&x<t.wceStart-e&&Math.abs(z-wceCenterZ(x))<=t.wceHalf+e
      &&(!Number.isFinite(y)||Math.abs(y+transferSteps(t.wceStart-x,t.wceTread,t.wceSteps)*t.wceRiser)<0.7))return 'wce';
    if(x<t.expoStart-e&&x>=t.expoEnd-e&&Math.abs(z-t.expoZ)<=t.expoHalf+e
      &&(!Number.isFinite(y)||Math.abs(y+transferSteps(t.expoStart-x,t.expoTread,t.expoSteps)*t.expoRiser)<0.7))return 'expo';
    // The island platform is below the WCE apron / street. A walker on
    // the upper level cannot snap down to it merely by crossing its plan.
    if(x<=t.expoEnd+e&&x>=t.expoPlatformEnd&&Math.abs(z-t.expoZ)<=t.expoPlatformHalf
      &&(!Number.isFinite(y)||y<=EXPO_BOTTOM+0.7)
      &&!([-37,-49,-61,-72].some(cx=>Math.abs(x-cx)<1.25)&&Math.abs(Math.abs(z-t.expoZ)-2.75)<0.50))return 'expo-platform';
    if(z<t.seaStart-e&&z>=t.seaEnd-e&&Math.abs(x)<=t.seaHalf+e)return 'sea';
    const link=seaLinkRegion(x,z);if(link)return link;
    if(Math.abs(x)<=2.65&&Math.abs(z-t.seaEnd)<=2.65)return 'sea-link';
    if(Math.abs(x)<=t.junctionHalf+e&&z>=t.junctionEnd-e&&z<=-31.8+e)return 'junction';
    if(Math.abs(x)<=4.1&&z>=-30.2&&z<=-27.9)return 'gates';
    return null;
  }
  function transferFloor(x,z,region){
    const t=TRANSFER;
    if(region==='sea')return seaStraightY(z);
    if(region==='sea-link')return seaLinkY(seaLinkCoordinates(x,z).along);
    if(region==='terminal')return t.seaTerminalY;
    if(region==='expo-platform')return EXPO_BOTTOM;
    if(region==='expo')return -transferSteps(t.expoStart-x,t.expoTread,t.expoSteps)*t.expoRiser;
    if(region==='wce')return -transferSteps(t.wceStart-x,t.wceTread,t.wceSteps)*t.wceRiser;
    return 0;
  }
  function rawWceApron(world,point){
    const t=TRANSFER,z=point.z-t.wceShiftZ;
    return point.x>=-19.6&&point.x<=35&&z>=-13.9&&z<=-5.75;
  }
  function transitRegionFor(world,point){
    if(!world||!point)return null;
    const {x,z}=localFor(world,point);
    const region=transitRegionLocal(x,z,point.y);
    if(rawWceApron(world,point)&&Number.isFinite(point.y)&&Math.abs(point.y-TRANSFER.wcePlatformY)<0.7&&
      (['sea','sea-link','junction'].includes(region)||(region==='expo'&&Math.abs(transferFloor(x,z,region)-point.y)>0.7)))return null;
    return region;
  }
  function transitLabelFor(world,point){
    return ({gates:'Waterfront Compass fare gates',junction:'Waterfront transit interchange',
      wce:'West Coast Express access',expo:'Expo Line stairs','expo-platform':'Waterfront Expo Line platform',
      sea:'SeaBus sloping walkway','sea-link':'SeaBus sloping walkway',terminal:'Waterfront SeaBus waiting terminal'})[transitRegionFor(world,point)]||null;
  }
  function transitPublicSurfacesFor(world){
    const t=TRANSFER;
    const sw=(a,b,w)=>[seaLinkSample(a,-w),seaLinkSample(b,-w),seaLinkSample(b,w),seaLinkSample(a,w)].map(p=>[p.x,p.z]);
    return [
      [[-4,-31.8],[4,-31.8],[4,t.junctionEnd],[-4,t.junctionEnd]],
      [[-t.seaHalf,t.seaStart],[t.seaHalf,t.seaStart],[t.seaHalf,t.seaEnd],[-t.seaHalf,t.seaEnd]],
      sw(0,SEA_LINK.length,t.seaHalf),sw(SEA_LINK.length,SEA_LINK.length+t.terminalDepth,t.terminalHalf),
      [[t.expoStart,t.expoZ-t.expoHalf],[t.expoEnd,t.expoZ-t.expoHalf],[t.expoEnd,t.expoZ+t.expoHalf],[t.expoStart,t.expoZ+t.expoHalf]],
      [[t.expoEnd,t.expoZ-t.expoPlatformHalf],[t.expoPlatformEnd,t.expoZ-t.expoPlatformHalf],[t.expoPlatformEnd,t.expoZ+t.expoPlatformHalf],[t.expoEnd,t.expoZ+t.expoPlatformHalf]],
      [[t.wceStart,t.wceZ-t.wceHalf],[t.wceEnd,wceCenterZ(t.wceEnd)-t.wceHalf],[t.wceEnd,wceCenterZ(t.wceEnd)+t.wceHalf],[t.wceStart,t.wceZ+t.wceHalf]]
    ].map(poly=>poly.map(([x,z])=>toWorld(world,x,z)));
  }
  function isWalkableInterior(world, point) {
    if (!world || !world.spawn || !point) return false;
    const { x, z } = localFor(world, point);
    const region=transitRegionFor(world,point);
    // The compact gate housings are solid, but every open aisle is walkable.
    if(Math.abs(z-TRANSFER.gateZ)<0.86&&TRANSFER.gateHousingX.some(gx=>Math.abs(x-gx)<0.34))return false;
    const grandHall = Math.abs(x) <= 18.9 && z >= -32.2 && z <= 5.1 && (!Number.isFinite(point.y)||point.y>-0.7);
    const eastPassage = x >= 18.3 && x <= 56.5 && z >= -6.15 && z <= -1.85;
    const westPassage = x <= -18.3 && x >= WEST_STAIR.exitX-0.2
      && z >= -6.15 && z <= -1.85;
    const stationEastExitVestibule = x >= -15.5 && x <= -8.5
      && z >= -35.4 && z <= -31.5;
    return !!region || (grandHall || eastPassage || westPassage || stationEastExitVestibule) && (!Number.isFinite(point.y)||point.y>-0.7);
  }

  function isWalkableWestCoastExpress(world, point) {
    if (!world || !world.spawn || !point) return false;
    if(!rawWceApron(world,point))return false;
    const {x,z}=localFor(world,point),region=transitRegionLocal(x,z,point.y);
    if(region==='expo-platform'||region==='wce'||(region==='expo'&&(!Number.isFinite(point.y)||Math.abs(transferFloor(x,z,region)-point.y)<0.7)))return false;
    if(Number.isFinite(point.y)&&Math.abs(point.y-TRANSFER.wcePlatformY)>0.7)return false;
    return true;
  }

  function surfaceYFor(world, point) {
    if (!world || !point) return 0;
    const local = localFor(world, point);
    if (isWestExitLandingLocal(local.x,local.z)) return WEST_RISE;
    if (local.x<=-18.3 && local.x>=WEST_STAIR.exitX-0.2 && local.z>=-6.15 && local.z<=-1.85) {
      return stairCount(WEST_STAIR.startX-local.x,true)*WEST_STAIR.riser;
    }
    const region=transitRegionFor(world,point);
    if(region)return transferFloor(local.x,local.z,region);
    if(isWalkableInterior(world,point))return 0;
    return isWalkableWestCoastExpress(world, point) ? TRANSFER.wcePlatformY : 0;
  }
  function canMoveTransit(world,from,to){
    if(!world||!from||!to)return true;
    const a=transitRegionFor(world,from),b=transitRegionFor(world,to);
    if(!a&&!b)return true;
    // Walking across a rail or through a wall must never snap between levels.
    if(Math.abs(to.y-from.y)>0.66)return false;
    if(a&&!b&&!isWalkableInterior(world,to))return a==='wce'&&isWalkableWestCoastExpress(world,to);
    if(!a&&b&&!isWalkableInterior(world,from))return b==='wce'&&isWalkableWestCoastExpress(world,from);
    if(a==='expo-platform'&&b!=='expo-platform'&&b!=='expo')return false;
    if(b==='expo-platform'&&a!=='expo-platform'&&a!=='expo')return false;
    return true;
  }

  function parkingExitFor(world) {
    if (!world || !world.spawn) return null;
    const sideDoor = sideEntranceFor(world);
    return {
      threshold: toWorld(world, -12.0, -32.0),
      approach: toWorld(world, -12.0, -30.5),
      destination: sideDoor.approach,
      label: 'Station East surface parking exit (left rear arch)',
      approximateTransition: true
    };
  }

  function isAtParkingExit(world, point) {
    if (!world || !point || (Number.isFinite(point.y)&&Math.abs(point.y)>0.7)) return false;
    const {x,z}=localFor(world,point);
    return x >= -15.3 && x <= -8.7 && z <= -34.0 && z >= -35.4;
  }

  function sideEntranceFor(world) {
    if (!world || !world.spawn) return null;
    return {
      threshold: toWorld(world, 55.1, -4.0),
      approach: toWorld(world, 60.1, -4.0),
      forecourt: toWorld(world, 23.0, 8.0),
      interior: toWorld(world, 18.0, -4.0),
      label: 'Waterfront Station east side access'
    };
  }

  function arrivalYaw(world, point) {
    const anchor = anchorFor(world);
    const spawn = point || (world && world.spawn) || { x: anchor.x, z: anchor.z + 13 };
    return Math.atan2(-(anchor.x - spawn.x), -(anchor.z - spawn.z));
  }

  // Original procedural brick pattern, not an unlicensed photo.
  function brickTexture(THREE) {
    if (!window.document || !window.document.createElement) return null;
    const canvas = window.document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#9e887b';
    ctx.fillRect(0, 0, 512, 512);
    const brickW = 76, brickH = 23;
    for (let row = 0; row < 24; row += 1) {
      const shift = row % 2 ? brickW / 2 : 0;
      for (let col = -1; col < 8; col += 1) {
        const shade = (row * 17 + col * 31 + 113) % 7;
        const palette = ['#a24738', '#984333', '#b45341', '#ad5140', '#8c3e35', '#b45b46', '#9d493b'];
        ctx.fillStyle = palette[shade];
        const bx = col * brickW + shift + 2, by = row * brickH + 2;
        ctx.fillRect(bx, by, brickW - 3, brickH - 3);
        ctx.fillStyle = 'rgba(234,178,143,0.13)';
        ctx.fillRect(bx + 3, by + 3, brickW - 11, 2);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(7, 2.4);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  }

  function textTexture(THREE, text, options) {
    const settings = options || {};
    const canvas = window.document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 1024, 128);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = settings.font || 'bold 68px Georgia, serif';
    ctx.fillStyle = settings.color || '#dec8a6';
    ctx.fillText(text, 512, 64, 985);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function create(THREE, world) {
    if (!THREE || !THREE.Group || !world || !world.spawn) return null;
    const anchor = anchorFor(world);
    const root = new THREE.Group();
    root.name = 'Waterfront Station exterior / 1914 CPR station';
    root.position.set(anchor.x, 0, anchor.z);
    root.rotation.y = anchor.yaw;

    const brick = new THREE.MeshStandardMaterial({
      color: 0xffeee1, map: brickTexture(THREE), roughness: 0.87, metalness: 0.01,
      emissive: 0x43170f, emissiveIntensity: 0.15
    });
    const stone = new THREE.MeshStandardMaterial({ color: 0xd5cbbd, roughness: 0.83, metalness: 0.02 });
    const stoneShadow = new THREE.MeshStandardMaterial({ color: 0xb4a99a, roughness: 0.84, metalness: 0.02 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xbc9c60, roughness: 0.45, metalness: 0.34 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x14191f, roughness: 0.48, metalness: 0.3 });
    const canopyBlack = new THREE.MeshStandardMaterial({ color: 0x12181f, roughness: 0.58, metalness: 0.08, side: THREE.DoubleSide });
    const glass = new THREE.MeshStandardMaterial({
      color: 0x57717c, emissive: 0x182d36, emissiveIntensity: 0.14,
      roughness: 0.16, metalness: 0.42, transparent: true, opacity: 0.87
    });
    const pavement = new THREE.MeshStandardMaterial({ color: 0x8d8177, roughness: 0.88, metalness: 0.02 });

    function box(name, x, y, z, w, h, d, material) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.name = name;
      mesh.position.set(x, y, z);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    }
    function cylinder(name, x, y, z, top, bottom, height, material, sides) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, sides || 16), material);
      mesh.name = name;
      mesh.position.set(x, y, z);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    }
    function sign(text, x, y, z, w, h, color, font) {
      const texture = textTexture(THREE, text, { color, font });
      const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide, depthWrite: false });
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
      panel.position.set(x, y, z);
      panel.renderOrder = 2;
      panel.name = text;
      root.add(panel);
      return panel;
    }
    function archWindow(x, width, height) {
      const radius = width / 2;
      const centerY = height - radius;
      const shape = new THREE.Shape();
      shape.moveTo(-radius, 0);
      shape.lineTo(radius, 0);
      shape.lineTo(radius, centerY);
      shape.absarc(0, centerY, radius, 0, Math.PI, false);
      shape.lineTo(-radius, 0);
      const pane = new THREE.Mesh(new THREE.ShapeGeometry(shape), glass);
      pane.position.set(x, 0.5, 0.19);
      pane.name = 'Arched ground-floor glazing';
      root.add(pane);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.12, 8, 22, Math.PI), stone);
      arch.position.set(x, centerY + 0.5, 0.3);
      root.add(arch);
      [-radius, radius].forEach(side => box('Arched stone jamb', x + side, centerY * 0.5 + 0.5, 0.3, 0.18, centerY, 0.2, stone));
      box('Window sill', x, 0.5, 0.36, width + 0.34, 0.2, 0.32, stone);
      box('Window mullion', x, height * 0.5 + 0.2, 0.34, 0.09, height - 0.6, 0.13, iron);
    }

    // Large, single-volume public hall. Authoring scale approximates the
    // *character* of the 1914 station and is not a measured interior plan.
    // The east wing is split at ground level so the side-entry corridor has
    // real visual and pedestrian continuity with the main concourse.
    box('Red-brick CPR station body', -38, 8.1, -20.5, 30, 16.2, 27, brick);
    box('West wing corridor header',-38,12.8,-4,30,6.8,6,brick);
    box('West wing Cordova edge',-38,8.1,-0.5,30,16.2,1,brick);
    for (const side of [-1, 1]) {
      if (side > 0) {
        box('CPR station east wing', 38, 8.1, -20.5, 30, 16.2, 27, brick);
        box('East wing corridor header', 38, 11.55, -3.75, 30, 9.3, 7.5, brick);
        box('East wing Cordova edge', 38, 3.0, -0.42, 30, 6, 0.85, brick);
      }
    }
    box('CPR station hall upper masonry', 0, 15.4, -17, 46, 2.2, 34, brick);
    // Left exit, generous central transit aperture, right scenic coffee bay.
    for (const [x,width] of [[-19.55,6.9],[-6.4,3.8],[13.7,18.6]]) {
      box('CPR station hall rear masonry', x, 7.8, -33.75, width, 15.6, 0.5, brick);
    }
    box('Waterfront rear arcade heritage lintel', 0, 13.55, -33.75, 8.8, 4.1, 0.5, brick);
    box('Waterfront station-side left arcade lintel', -12.0, 13.55, -33.75, 8.8, 4.1, 0.5, brick);
    box('Projecting central entry block', -15.5, 7.2, -0.15, 22, 14.4, 1.2, brick);
    box('Projecting east entry block', 15.5, 7.2, -0.15, 22, 14.4, 1.2, brick);
    box('Entry block crosshead above hall', 0, 9.5, -0.15, 9, 9.3, 1.2, brick);
    box('Ground-floor ashlar plinth', -38, 0.5, -0.12, 30, 1, 0.62, stoneShadow);
    box('Ground-floor ashlar east plinth', 38, 0.5, -0.12, 30, 1, 0.62, stoneShadow);
    box('Primary stone belt course', 0, 10.3, 0.32, 107.5, 0.62, 0.82, stone);
    box('Upper stone belt course', 0, 15.5, -0.05, 107.4, 0.46, 0.84, stone);
    // Keep the colonnade's shallow stone entablature above the capitals,
    // without letting a deep arcade-size slab read as a huge street awning.
    // The true roof stays over the historic masonry envelope.
    box('Projecting entablature', 0, 11.0, 1.35, 53.5, 0.96, 2.9, stone);
    box('Entablature frieze', 0, 11.65, 1.53, 53.2, 0.44, 2.8, stoneShadow);
    box('Pediment and cornice', 0, 16.55, -17.4, 108.5, 0.65, 33.2, stone);
    box('Upper coping', 0, 17.07, -17.4, 108.5, 0.18, 33.2, stoneShadow);
    box('Central raised parapet', 0, 17.75, -0.3, 23, 1.25, 0.78, stone);
    box('Lower roof', 0, 16.5, -17.4, 106, 0.25, 33.2, iron);

    // Photo-led public hall. Ivory plaster is an interior finish, independent
    // of the red-brick exterior shell. Use softly lit materials so profiles
    // remain visible in the simulator's evening and low-quality presets.
    const hallFloor = new THREE.MeshStandardMaterial({color:0xd6c9b3,roughness:0.62,emissive:0x74644f,emissiveIntensity:0.32});
    const hallTrim = new THREE.MeshStandardMaterial({color:0xede6d8,roughness:0.79,emissive:0xb4a58c,emissiveIntensity:0.38});
    const hallDark = new THREE.MeshStandardMaterial({color:0x786558,roughness:0.84,emissive:0x352a22,emissiveIntensity:0.25});
    const terrazzo = new THREE.MeshStandardMaterial({color:0xdfd4bf,roughness:0.75,emissive:0x70624e,emissiveIntensity:0.28});
    const rose = new THREE.MeshBasicMaterial({color:0xb89491});
    const inset = new THREE.MeshBasicMaterial({color:0xd4c9b4});
    const archDark = new THREE.MeshBasicMaterial({color:0x7b5844});
    const warmLight = new THREE.MeshBasicMaterial({color:0xffedcf});
    const yellow = new THREE.MeshStandardMaterial({color:0xf0c331,roughness:0.65});

    box('Waterfront public concourse tiled floor',0,0.046,-16,44.4,0.09,35.7,hallFloor);
    box('Waterfront east entrance passage floor',37.85,0.046,-4,31.3,0.09,6.18,hallFloor);
    // The previous slab's underside was above the exterior masonry underside
    // (14.30m), so the brick showed through every coffer. The complete backing
    // and visible recesses are now BELOW it and extend to the plaster lining.
    box('Waterfront concourse coffered ceiling',0,14.17,-17,45.8,0.24,34.6,hallTrim);
    box('Waterfront east connector plaster ceiling',37.25,6.72,-4,32.5,0.20,6.15,hallTrim);
    for(let z=-32;z<=0;z+=2){
      box('Concourse stone floor joint',0,0.098,z,42.0,0.008,0.025,hallDark);
    }
    for(let x=-20;x<=20;x+=2){
      box('Concourse longitudinal tile joint',x,0.098,-16.5,0.025,0.008,33.0,hallDark);
    }
    // Terrazzo mosaic: slender dark outlines and muted ochre/rose perimeter
    // inlays instead of broad, runway-like pink lines through every tile.
    for(const x of [-17.8,17.8]){
      box('Concourse terrazzo longitudinal border',x,0.111,-16.3,0.48,0.016,33.0,hallDark);
      box('Concourse terrazzo longitudinal warm inlay',x,0.123,-16.3,0.23,0.012,33.0,rose);
    }
    for(const z of [-31.8,-1.0]){
      box('Concourse terrazzo cross border',0,0.111,z,35.8,0.016,0.48,hallDark);
      box('Concourse terrazzo cross warm inlay',0,0.123,z,35.8,0.012,0.23,rose);
    }
    for(const x of [-12,-4,4,12]){
      for(const z of [-26,-18,-10]){
        box('Concourse terrazzo inset',x,0.104,z,1.4,0.012,1.4,terrazzo);
        box('Concourse mosaic central diamond',x,0.116,z,0.65,0.012,0.65,hallDark).rotation.y=Math.PI/4;
      }
    }
    // Broad stepped plaster coffers with warm recessed faces and shadowed
    // mouldings. There is just one grid; no second grid or opaque fake skylight
    // crosses the exposed faces. A few luminous recesses suggest daylight.
    const cofferShadow=new THREE.MeshBasicMaterial({color:0xc3b6a0});
    const clerestory=new THREE.MeshBasicMaterial({color:0xe0e2d9});
    for(let x=-20;x<=20;x+=4){
      box('Waterfront ceiling longitudinal coffer rib',x,13.84,-17,0.34,0.42,34.0,hallTrim);
    }
    for(let z=-33;z<=-1;z+=4){
      box('Waterfront ceiling transverse coffer rib',0,13.84,z,44.2,0.42,0.34,hallTrim);
    }
    for(let x=-18;x<=18;x+=4){
      for(let z=-31;z<=-3;z+=4){
        box('Waterfront coffer stepped outer molding',x,14.008,z,3.65,0.12,3.65,cofferShadow);
        box('Waterfront coffer ivory inset molding',x,13.934,z,3.28,0.07,3.28,hallTrim);
        const lit=Math.abs(x)===14 && [-27,-15,-7].includes(z);
        box(lit?'Waterfront luminous upper concourse glazing':'Waterfront recessed blue-grey coffer panel',
          x,13.885,z,2.94,0.055,2.94,lit?clerestory:inset);
      }
    }
    // Columns are free-standing in front of the wall lining with readable
    // bases, curved shafts and capitals rather than featureless white strips.
    for(const side of [-1,1]){
      box('Concourse cream crown molding',side*21.14,13.45,-17,0.52,0.42,34.0,hallTrim);
      box('Concourse rose frieze',side*21.27,12.25,-17,0.20,1.48,34.0,rose);
      for(let z=-30;z<=0;z+=6){
        // Keep Station East's existing side-entry bay clear.
        if(z===-6) continue;
        cylinder('Waterfront hall Ionic column',side*19.9,6.52,z,0.46,0.57,11.2,hallTrim,18);
        cylinder('Waterfront hall column plinth',side*19.9,0.39,z,0.71,0.75,0.74,stone,18);
        cylinder('Waterfront hall column necking',side*19.9,11.99,z,0.62,0.47,0.30,hallTrim,18);
        box('Waterfront hall column capital',side*19.9,12.34,z,1.22,0.35,1.14,hallTrim);
        for(const dz of [-0.42,0.42]){
          const volute=new THREE.Mesh(new THREE.TorusGeometry(0.19,0.055,8,14),hallTrim);
          volute.name='Waterfront interior Ionic volute';
          volute.position.set(side*19.9-side*0.45,12.13,z+dz);
          volute.rotation.y=Math.PI/2;
          root.add(volute);
        }
      }
    }
    // Heritage interior finishes. These light-colored veneers live entirely
    // inside the masonry shell; the public exterior keeps its original brick.
    // Segmented bays leave the existing east-side circulation opening usable.
    const plaster = new THREE.MeshBasicMaterial({ color: 0xe8decf });
    const upperIvory = new THREE.MeshBasicMaterial({ color: 0xf5eddd });
    const roseShadow = new THREE.MeshBasicMaterial({ color: 0xa77e91 });
    const gilding = new THREE.MeshBasicMaterial({ color: 0xc7a16d });
    const daylight = new THREE.MeshBasicMaterial({ color: 0xd9e8e8 });
    const daylightShade = new THREE.MeshBasicMaterial({ color: 0xb6d2d6 });
    const timber = new THREE.MeshStandardMaterial({ color: 0x604332, roughness: 0.72 });
    const interiorGlass = new THREE.MeshStandardMaterial({
      color: 0x7b9b9d, roughness: 0.16, metalness: 0.17,
      transparent: true, opacity: 0.56, depthWrite: false
    });

    // Landscape frieze evokes the Canadian mountain paintings high above the
    // hall, without reproducing a specific Langford painting or photograph.
    const landscapes=[0,1,2,3].map(seed=>{
      const canvas=window.document.createElement('canvas');
      canvas.width=384;canvas.height=96;
      const ctx=canvas.getContext('2d');
      for(let y=0;y<96;y++){
        const t=y/96;
        ctx.fillStyle='rgb('+Math.round(178+35*t)+','+Math.round(191+19*t)+','+Math.round(195-13*t)+')';
        ctx.fillRect(0,y,384,1);
      }
      for(let layer=0;layer<3;layer++){
        ctx.fillStyle=['#89989a','#717f78','#586c63'][layer];
        for(let x=0;x<384;x+=2){
          const ridge=Math.abs(Math.sin(x/42+seed*1.6+layer))*23+
            Math.abs(Math.sin(x/17+seed+layer*2))*11;
          const y=27+layer*18-ridge;
          ctx.fillRect(x,y,2,96-y);
        }
      }
      ctx.fillStyle='#b4b7a6';
      ctx.fillRect(0,81,384,15);
      const map=new THREE.CanvasTexture(canvas);
      map.colorSpace=THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({map,color:0xf4e7cf});
    });

    // Continuous cream plaster liners: no random gaps exposing masonry.
    // The east entrance is a deliberate open slot below its cream lintel.
    for(const side of [-1,1]){
      const surfaceX=side*21.29;
      const segments=[[-20.4,27.2],[-0.5,1.0]];
      for(const [z,depth] of segments){
        box('Waterfront continuous interior plaster lining',surfaceX,6.94,z,0.18,13.88,depth,plaster);
        box('Historic hall dado wall',side*21.13,0.78,z,0.22,1.56,depth,stone);
      }
      if(side>0) box('Waterfront east entrance plaster lintel',surfaceX,10.39,-4,0.18,6.98,6.4,plaster);
      else box('Waterfront west entrance plaster lintel',surfaceX,11.50,-4,0.18,4.76,6.4,plaster);
      for(const z of [-29,-23,-17,-11]){
        box('Waterfront ivory interior wall bay',side*21.09,5.7,z,0.17,11.4,5.9,plaster);
        box('Waterfront rose upper heritage frieze bay',side*20.99,12.2,z,0.12,1.55,5.6,rose);
        box('Waterfront ivory cornice below pink frieze',side*20.89,11.33,z,0.30,0.26,5.8,upperIvory);
        box('Waterfront detailed upper crown molding',side*20.89,13.14,z,0.32,0.34,5.85,upperIvory);
        box('Heritage gilded mural picture frame',side*20.89,12.27,z,0.18,0.91,3.7,gilding);
        box('Heritage landscape mural inset',side*20.77,12.27,z,
          0.08,0.70,3.40,landscapes[([-29,-23,-17,-11].indexOf(z)+(side>0?1:0))%landscapes.length]);
      }
      // Clear sash glazing, with deep shadow reveals and smaller panes.
      // Restore the hall windows where the misplaced Rogue facade used to be.
      const windows=[-28,-22,-16,-10.5];
      for(const z of windows){
        box('Waterfront tall window shadow reveal',side*20.92,6.65,z,0.14,6.8,4.05,roseShadow);
        box('Waterfront tall station window daylight',side*20.80,6.65,z,0.09,6.25,3.60,daylight);
        box('Waterfront tall station window upper blue light',side*20.74,8.74,z,0.05,2.0,3.50,daylightShade);
        for(const dz of [-1.82,0,1.82]){
          box('Waterfront sash window white mullion',side*20.67,6.65,z+dz,0.13,6.42,0.14,upperIvory);
        }
        for(const y of [3.46,5.4,7.5,9.86]){
          box('Waterfront sash window glazing bar',side*20.64,y,z,0.14,0.12,3.70,upperIvory);
        }
        box('Waterfront tall window lower shadow',side*20.56,3.28,z,0.22,0.24,3.96,stone);
      }
    }
    // Pale interior face along the Cordova end; the central public doorway
    // remains physically open. Dress the other bays as framed inset glazing.
    for(const side of [-1,1]){
      box('Waterfront Cordova-end cream plaster lining',side*13.3,6.94,-0.91,17.5,13.88,0.18,plaster);
      for(const x of [7.7,14.0,19.6].map(x=>side*x)){
        box('Waterfront Cordova inset shadow reveal',x,6.0,-1.05,3.8,7.0,0.12,roseShadow);
        box('Waterfront Cordova inset sash',x,6.0,-1.15,3.42,6.60,0.09,daylight);
        for(const dx of [-1.72,0,1.72]) box('Waterfront Cordova sash mullion',x+dx,6,-1.24,0.1,6.7,0.12,upperIvory);
        for(const y of [2.65,4.9,7.1,9.36]) box('Waterfront Cordova sash rail',x,y,-1.25,3.51,0.12,0.12,upperIvory);
        box('Waterfront Cordova sash sill',x,2.53,-1.34,3.92,0.22,0.30,stone);
      }
    }
    box('Waterfront Cordova interior entry lintel',0,9.35,-0.91,9.1,9.1,0.18,plaster);
    box('Waterfront Cordova rose frieze',0,12.25,-1.05,42.2,1.48,0.18,rose);
    box('Waterfront Cordova ivory crown',0,13.24,-1.15,42.2,0.36,0.30,upperIvory);
    // Rear wall: left exit, broad central transit entrance, Starbucks on the right. A complete
    // plaster backdrop above the door heads hides the actual brick envelope.
    box('Waterfront rear cream upper wall',0,12.04,-33.18,43.5,3.85,0.16,plaster);
    for(const [x,w] of [[-19.35,5.8],[-6.28,4.03],[6.28,4.03],[19.35,5.8]]){
      box('Waterfront rear plaster pier',x,5.1,-33.18,w,10.2,0.18,plaster);
      box('Waterfront rear pier stone dado',x,0.77,-33.02,w,1.54,0.19,stone);
    }
    for(const x of [-16.06,16.06]){
      box('Waterfront outer rear arch plaster reveal',x,5.1,-33.17,0.82,10.2,0.20,plaster);
      box('Waterfront outer rear arch dado reveal',x,0.77,-33.01,0.82,1.54,0.19,stone);
    }
    box('Waterfront rear rose clock frieze',0,12.28,-33.02,43.5,1.45,0.14,rose);
    box('Waterfront rear ivory molded crown',0,13.18,-32.91,43.5,0.34,0.35,upperIvory);
    box('Waterfront rear ivory picture rail',0,11.25,-32.91,43.5,0.33,0.30,upperIvory);
    for(const [i,x] of [-15.6,-8.2,8.2,15.6].entries()){
      box('Waterfront rear golden heritage panel frame',x,12.32,-32.83,4.85,0.93,0.09,gilding);
      box('Waterfront rear landscape painting',x,12.32,-32.71,4.55,0.72,0.07,landscapes[i]);
    }
    // A pair of opposing clocks, a distinctive feature in modern photographs.
    // Face, rim, tick marks and hands deliberately use non-coplanar surfaces.
    function interiorClock(z,faceDirection){
      const face=new THREE.Mesh(new THREE.CylinderGeometry(0.72,0.72,0.07,32),brass);
      face.name=faceDirection>0?'Waterfront historic arcade clock surround':'Waterfront Cordova clock surround';
      face.rotation.x=Math.PI/2;
      face.position.set(0,12.25,z);
      root.add(face);
      const dial=new THREE.Mesh(new THREE.CylinderGeometry(0.62,0.62,0.05,32),upperIvory);
      dial.name=faceDirection>0?'Waterfront gold-rimmed heritage clock face':'Waterfront Cordova-facing heritage clock face';
      dial.rotation.x=Math.PI/2;
      dial.position.set(0,12.25,z+faceDirection*0.065);
      root.add(dial);
      for(let i=0;i<12;i++){
        const angle=i*Math.PI/6;
        const tick=box('Heritage clock hour index',Math.sin(angle)*0.50,
          12.25+Math.cos(angle)*0.50,z+faceDirection*0.105,0.037,0.10,0.022,hallDark);
        tick.rotation.z=-angle;
      }
      const hour=box('Waterfront heritage clock hour hand',0.12,12.39,z+faceDirection*0.13,0.055,0.35,0.025,hallDark);
      hour.rotation.z=-0.65;
      const minute=box('Waterfront heritage clock minute hand',-0.13,12.43,z+faceDirection*0.14,0.04,0.48,0.025,hallDark);
      minute.rotation.z=0.38;
    }
    interiorClock(-32.75,1);
    interiorClock(-1.29,-1);
    // A real opening at x=-12 leads to a luminous short vestibule. The
    // simulator transitions at its far threshold to the mapped Station East
    // side door. No black wall or inaccessible fake doorway.
    const exitWall=new THREE.MeshBasicMaterial({color:0xece6d9});
    const exitLight=new THREE.MeshBasicMaterial({color:0xf5f0e5});
    const exitSky=new THREE.MeshBasicMaterial({color:0xcbdfe4});
    box('Station East left-arch exit vestibule floor',-12,0.08,-34.35,
      6.8,0.14,3.0,terrazzo);
    for (const x of [-15.4,-8.6]) {
      box('Station East left-arch ivory vestibule side wall',x,3.6,-34.4,
        0.13,7.2,3.0,exitWall);
      box('Station East left-arch timber handrail',x+(x<0?0.12:-0.12),1.0,-34.4,
        0.08,0.14,2.5,timber);
    }
    box('Station East left-arch vestibule ceiling',-12,7.55,-34.4,
      7.1,0.17,3.0,exitLight);
    box('Station East left-arch exit daylight beyond threshold',-12,3.8,-35.82,
      6.65,7.3,0.06,exitSky);
    box('Station East left-arch exterior door frame',-12,3.7,-35.72,
      6.8,0.18,0.19,upperIvory);
    const parkingWayfinding=sign('EXIT  /  STATION EAST PARKING',-12,8.48,-32.79,
      6.95,0.50,'#fff7df','bold 57px Arial, sans-serif');
    parkingWayfinding.name='Station East parking exit left-arch wayfinding';
    const cordovaDirection=sign('CORDOVA MAIN EXIT',0.0,4.71,0.0,
      5.3,0.42,'#f6f1e5','bold 62px Arial, sans-serif');
    cordovaDirection.rotation.y=Math.PI;
    root.userData.heritageInteriorPhotoPass2026=true;
    root.userData.stationEastLotWayfinding='left rear arch; independent of central transit entrance';
    root.userData.parkingExitInteractiveTransition=true;
    for(const z of [-25,-16,-7]){
      cylinder('Waterfront concourse pendant stem',0,12.76,z,0.065,0.065,2.35,brass,10);
      cylinder('Waterfront pendant brass collar',0,11.58,z,0.25,0.21,0.22,brass,16);
      const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.53,18,12),warmLight);
      lamp.name='Historic concourse pendant glow';
      lamp.position.set(0,11.05,z);
      root.add(lamp);
      cylinder('Waterfront pendant brass finial',0,10.49,z,0.09,0.14,0.16,brass,12);
    }
    // Fill the square corners ABOVE a semicircular opening without putting
    // an opaque slab across it. Shape coordinates lie in the arch plane.
    function archSpandrels(name,x,y,z,r,top,rotation,material){
      for(const side of [-1,1]){
        const shape=new THREE.Shape();
        shape.moveTo(0,r);
        for(let i=1;i<=24;i++){
          const a=i*Math.PI/48;
          shape.lineTo(side*r*Math.sin(a),r*Math.cos(a));
        }
        shape.lineTo(side*r,top);
        shape.lineTo(0,top);
        shape.lineTo(0,r);
        const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),material);
        mesh.name=name;
        mesh.position.set(x,y,z);
        mesh.rotation.y=rotation;
        root.add(mesh);
      }
    }
    const archPlaster=new THREE.MeshBasicMaterial({color:0xe8decf,side:THREE.DoubleSide});
    // Rear arch surrounds have a lower spring line and clear glazed insets.
    // Left and central arches stay unobstructed; only the right bay is retail.
    for(const x of [-12,0,12]){
      const radius=x===0?4.15:3.62, spring=x===0?6.30:6.78;
      const arch=new THREE.Mesh(new THREE.TorusGeometry(radius,0.24,8,28,Math.PI),hallTrim);
      arch.name='Historic concourse arcade arch';
      arch.position.set(x,spring,-32.98);
      root.add(arch);
      archSpandrels('Waterfront rear plaster arch spandrel',x,spring,-33.08,radius+0.07,radius+0.17,0,archPlaster);
      for(const edge of [-1,1]){
        cylinder('Arcade opening ivory pier',x+edge*(radius+0.08),spring/2,-32.98,0.28,0.34,spring,hallTrim,16);
      }
      if(x===12){
        // Recessed opaque backing behind the simulated, non-enterable shops.
        // The arched transom is tinted glass rather than a massive white slab.
        const archPane=new THREE.Shape();
        archPane.moveTo(-3.36,0);
        archPane.lineTo(3.36,0);
        archPane.absarc(0,0,3.36,0,Math.PI,false);
        archPane.lineTo(-3.36,0);
        const pane=new THREE.Mesh(new THREE.ShapeGeometry(archPane),daylightShade);
        pane.name='Waterfront rear arched transom glazing';
        pane.position.set(x,6.78,-33.03);
        root.add(pane);
        for(const dx of [-1.55,0,1.55]){
          box('Waterfront rear transom sash bar',x+dx,8.02,-32.96,0.11,2.48,0.10,upperIvory);
        }
        box('Waterfront rear transom sill',x,6.76,-32.91,6.84,0.16,0.20,upperIvory);
        box('Concourse arch recessed opening',x,3.39,-33.43,6.82,6.78,0.16,archDark);
      }
    }

    // User QA: Starbucks takes the former neutral glazed bay on the right.
    // The former cafe aperture is now the shared public transit entrance.
    const coffeeGreen=new THREE.MeshBasicMaterial({color:0x154a38});
    const coffeeWood=new THREE.MeshBasicMaterial({color:0x785440});
    const coffeeWarm=new THREE.MeshBasicMaterial({color:0xd7b78c});
    const retailDark=new THREE.MeshBasicMaterial({color:0x293438});
    const coffeeX=12,coffeeZ=-33.23;
    box('Waterfront Starbucks warm shop interior',coffeeX,2.94,coffeeZ,6.35,5.55,0.12,coffeeWarm);
    box('Waterfront Starbucks timber counter',coffeeX,0.74,coffeeZ+0.35,5.8,1.48,0.45,coffeeWood);
    box('Waterfront Starbucks espresso counter top',coffeeX,1.5,coffeeZ+0.37,6.0,0.13,0.46,retailDark);
    for(const x of [-2.0,0,2.0]){
      box('Waterfront Starbucks coffee menu board',coffeeX+x,3.82,coffeeZ+0.17,1.67,0.87,0.08,retailDark);
      for(let y=3.61;y<=4.05;y+=0.14){
        box('Waterfront Starbucks menu lettering',coffeeX+x,y,coffeeZ+0.22,1.12,0.035,0.018,upperIvory);
      }
    }
    box('Waterfront Starbucks green fascia',coffeeX,5.52,coffeeZ+0.25,6.6,0.82,0.22,coffeeGreen);
    sign('STARBUCKS COFFEE',coffeeX,5.52,coffeeZ+0.38,6.15,0.55,'#ffffff','bold 68px Arial, sans-serif');
    box('Waterfront shopfront glass doors',coffeeX,2.72,coffeeZ+0.55,6.24,4.37,0.075,interiorGlass);
    for(const x of [-3.03,0,3.03]){
      box('Waterfront Starbucks dark shopfront mullion',coffeeX+x,2.72,coffeeZ+0.63,0.12,4.65,0.12,retailDark);
    }
    root.userData.retailLocationApproximate=true;
    // Modern transit wayfinding lives beneath the restored CPR arches.
    // Contrasting navy/cream panels stay above head height on the public side.
    const transitNavy = new THREE.MeshStandardMaterial({ color: 0x193849, roughness: 0.72 });
    const transitBlue = new THREE.MeshStandardMaterial({ color: 0x266a9d, roughness: 0.66 });
    const fareBlue = new THREE.MeshStandardMaterial({ color: 0x2c7b86, roughness: 0.7 });
    const displayGlass = new THREE.MeshStandardMaterial({ color: 0x152938, roughness: 0.16, metalness: 0.15 });
    box('Waterfront blue directional fascia',-12,8.85,-33.0,7.0,1.0,0.14,transitBlue);
    sign('STATION EAST',-12,8.87,-32.89,6.65,0.55,'#ffffff','bold 68px Arial, sans-serif');
    box('Waterfront shared transit entrance blue fascia',0,5.80,-32.86,7.68,1.15,0.16,transitNavy);
    sign('SKYTRAIN  /  SEABUS',0,6.00,-32.76,7.24,0.43,'#ffffff','bold 68px Arial, sans-serif');
    sign('WEST COAST EXPRESS',0,5.56,-32.76,7.24,0.37,'#d9eaff','bold 62px Arial, sans-serif');
    // A connected paid concourse begins beyond the historic arch.
    sign('WATERFRONT STATION', 0, 12.0, -33.06, 8.0, 0.47,
      '#ead8bd', 'bold 66px Georgia, serif');
    const gateSteel=new THREE.MeshStandardMaterial({color:0xb8c1c5,roughness:0.42,metalness:0.45});
    const gateGreen=new THREE.MeshBasicMaterial({color:0x55df9d});
    const gateGlass=new THREE.MeshBasicMaterial({color:0x80c9d7,transparent:true,opacity:0.28,depthWrite:false});
    for(const x of TRANSFER.gateHousingX){
      box('Waterfront fare gate narrow housing',x,0.55,TRANSFER.gateZ,0.43,1.1,1.58,gateSteel);
      box('Waterfront fare gate black top',x,1.12,TRANSFER.gateZ,0.45,0.11,1.61,displayGlass);
      box('Waterfront Compass green fare reader',x,1.21,TRANSFER.gateZ+0.47,0.32,0.09,0.38,fareBlue);
      box('Waterfront fare gate status panel',x,0.88,TRANSFER.gateZ+0.80,0.29,0.23,0.035,displayGlass);
      box('Waterfront fare gate green arrow',x,0.88,TRANSFER.gateZ+0.825,0.14,0.045,0.025,gateGreen);
      for(const side of [-1,1]){
        box('Waterfront fare gate parked glass wing',x+side*0.24,0.75,TRANSFER.gateZ-0.17,0.035,0.66,0.63,gateGlass);
      }
    }
    // Simulated gates remain open for exploration; no fares are collected.
    for (const x of [-16.8, 16.8]) {
      box('Waterfront ticket machine enclosure', x, 1.25, -20.7,
        1.48, 2.48, 0.9, transitNavy);
      box('Waterfront ticket machine display', x, 1.71, -20.16,
        1.05, 0.8, 0.08, displayGlass);
      box('Waterfront ticket machine green reader', x, 0.98, -20.15,
        0.44, 0.18, 0.09, fareBlue);
    }

    // The blank black advertising blocks formerly swallowed the shopfronts.
    // Keep the hall open, with compact readable ticket displays at its flanks.
    for(const x of [-19.55,19.55]){
      box('Waterfront compact wall information display',x,2.25,-15.8,0.28,1.72,2.05,displayGlass);
      const info=sign('TRANSIT INFORMATION',x+(x<0?0.18:-0.18),2.64,-15.8,1.94,0.27,'#e8f7ff','bold 56px Arial, sans-serif');
      info.rotation.y=x<0?Math.PI/2:-Math.PI/2;
    }

    // Three public routes: Expo hard left, WCE ahead-left, SeaBus straight.
    const t=TRANSFER, transferTile=new THREE.MeshStandardMaterial({color:0xc6c5bc,roughness:0.86});
    const transferRail=new THREE.MeshStandardMaterial({color:0x78868c,roughness:0.42,metalness:0.45});
    const transferWall=new THREE.MeshBasicMaterial({color:0xe3e3df});
    const transferDado=new THREE.MeshBasicMaterial({color:0x9aadb4});
    const transferGlass=new THREE.MeshBasicMaterial({color:0xc0dce3,transparent:true,opacity:0.24,depthWrite:false,side:THREE.DoubleSide});
    const transferCeiling=new THREE.MeshBasicMaterial({color:0xe6e6df});
    const seaSteel=new THREE.MeshBasicMaterial({color:0x874847});
    const seaCeiling=new THREE.MeshBasicMaterial({color:0xd9d1a5});
    const stepEdge=new THREE.MeshBasicMaterial({color:0x666d6b});
    const lightStrip=new THREE.MeshBasicMaterial({color:0xfff7e4});
    const transitYellow=new THREE.MeshBasicMaterial({color:0xe9bd35});
    const floorBox=(name,x,y,z,w,d,mat=transferTile)=>box(name,x,y-0.13,z,w,0.26,d,mat);
    const blade=(label,x,y,z,w,angle=0,color=transitNavy)=>{
      const board=box('Waterfront transfer directional sign',x,y,z,w,0.62,0.12,color);
      board.rotation.y=angle;
      const face=sign(label,x+Math.sin(angle)*0.075,y,z+Math.cos(angle)*0.075,w-0.22,0.43,'#ffffff','bold 62px Arial, sans-serif');
      face.rotation.y=angle;
    };
    const junctionDepth=-33.7-t.junctionEnd,junctionMid=(t.junctionEnd-33.7)/2;
    floorBox('Waterfront shared transit entrance terrazzo landing',0,0,junctionMid,8.5,junctionDepth);
    box('Waterfront paid interchange ceiling',0,4.45,junctionMid,8.7,0.22,junctionDepth,transferCeiling);
    for(let z=-34.5;z>t.junctionEnd;z-=2){
      box('Waterfront paid interchange strip light',0,4.30,z,5.8,0.06,0.15,lightStrip);
      for(const x of [-3.8,3.8])box('Waterfront interchange tiled floor border',x,0.013,z,0.16,0.025,1.85,transferDado);
    }
    // Two openings along the same left-hand wall, not mirrored store doors.
    const openings=[[t.wceZ-1.48,t.wceZ+1.48],[t.expoZ-1.98,t.expoZ+1.98]];
    let edge=t.junctionEnd;
    for(const [a,b] of openings){
      if(a>edge)box('Waterfront interchange cream return wall',-4.19,2.21,(a+edge)/2,0.19,4.42,a-edge,transferWall);
      box('Waterfront interchange side opening header',-4.19,3.98,(a+b)/2,0.19,0.85,b-a,transferWall);
      edge=b;
    }
    if(edge<-33.7)box('Waterfront interchange cream return wall',-4.19,2.21,(edge-33.7)/2,0.19,4.42,-33.7-edge,transferWall);
    box('Waterfront interchange cream return wall',4.19,2.21,junctionMid,0.19,4.42,junctionDepth,transferWall);
    for(const x of [-3.45,3.45])box('Waterfront SeaBus approach entrance pier',x,2.21,t.seaStart,1.18,4.42,0.15,transferWall);
    blade('←  EXPO LINE',-1.95,3.70,-34.2,3.55,0,transitBlue);
    blade('↖  WEST COAST EXPRESS',-1.92,3.70,-39.2,3.55);
    blade('↑  SEABUS',1.94,3.70,-34.2,3.55);
    blade('SEABUS  /  LONSDALE QUAY',0,3.17,t.seaStart,5.4);

    // Continuous descending covered overpass. One height function drives
    // the pitch of the floor, roof, glazing and the player's feet.
    const link=SEA_LINK,bayLength=3.4;
    function seaBay(a,b,sample,height,yaw,sidePanels=true){
      const y1=height(a),y2=height(b),y=(y1+y2)/2,d=b-a,tilt=Math.atan2(y2-y1,d);
      const part=(name,offset,cy,w,h,mat,length=d)=>{
        const v=sample((a+b)/2,offset);
        const mesh=box(name,v.x,cy,v.z,w,h,Math.hypot(length,(y2-y1)*length/d),mat);
        mesh.rotation.order='YXZ';mesh.rotation.x=tilt;mesh.rotation.y=yaw;
        return mesh;
      };
      part('SeaBus elevated pedestrian bridge deck',0,y-0.13/Math.cos(tilt),5.68,0.26,transferTile,d+0.015);
      part('SeaBus covered walkway roof',0,y+3.62,5.88,0.23,seaCeiling,d+0.02);
      part('SeaBus walkway overhead strip light',0,y+3.47,0.20,0.065,lightStrip,d*0.66);
      for(const side of [-1,1]){
        const off=side*2.84;
        if(sidePanels){
          part('SeaBus overpass pale lower panel',off,y+0.48,0.14,0.96,transferWall);
          part('SeaBus overpass glazed side panel',off,y+2.17,0.09,2.38,transferGlass);
          part('SeaBus overpass handrail',side*2.67,y+1.05,0.09,0.10,transferRail);
          const v=sample(a,off);
          box('SeaBus glazed walkway structural mullion',v.x,y1+1.77,v.z,0.15,3.54,0.15,seaSteel);
        }
        part('SeaBus overpass underdeck structural girder',side*2.45,y-0.37,0.22,0.48,transferRail);
      }
    }
    const straightLen=t.seaStart-t.seaEnd-2.84;
    for(let a=0;a<straightLen-1e-8;){
      const b=Math.min(straightLen,a+bayLength);
      seaBay(a,b,(d,off)=>({x:off,z:t.seaStart-d}),d=>seaStraightY(t.seaStart-d),0);
      a=b;
    }
    floorBox('SeaBus overpass turning landing',0,t.seaBendY,t.seaEnd,5.68,5.68);
    box('SeaBus overpass turning roof',0,t.seaBendY+3.62,t.seaEnd,5.88,0.23,5.88,seaCeiling);
    // The outer corner is guarded while the two inner openings stay clear.
    box('SeaBus turn end guard',0,t.seaBendY+0.58,t.seaEnd-2.84,5.68,1.16,0.13,transferWall);
    box('SeaBus turn outer guard',2.84,t.seaBendY+0.58,t.seaEnd,0.13,1.16,5.68,transferWall);
    for(let a=0;a<link.length-1e-8;){
      const b=a===0?2.84:Math.min(link.length,a+bayLength);
      seaBay(a,b,seaLinkSample,seaLinkY,link.yaw,a>0);
      if(a>link.length-38&&Math.round(a/bayLength)%4===0){
        for(const off of [-2.1,2.1]){
          const v=seaLinkSample((a+b)/2,off),y=seaLinkY((a+b)/2);
          box('SeaBus approach concrete support',v.x,(y-6.2)/2,v.z,0.64,y+6.2,0.64,stoneShadow);
        }
      }
      a=b;
    }
    // A genuine, open doorway into a walkable south terminal waiting room.
    // The original harbour shell is replaced, not layered in front of it.
    const end=link.length,terminalY=t.seaTerminalY,terminalHalf=t.terminalHalf+0.45,terminalDepth=t.terminalDepth;
    const hallPart=(name,d,off,y,w,h,len,mat)=>{
      const v=seaLinkSample(end+d,off),mesh=box(name,v.x,terminalY+y,v.z,w,h,len,mat);
      mesh.rotation.y=link.yaw;return mesh;
    };
    hallPart('SeaBus terminal waiting room floor',terminalDepth/2,0,-0.13,terminalHalf*2,0.26,terminalDepth,transferTile);
    hallPart('SeaBus terminal white waiting hall roof',terminalDepth/2,0,4.45,terminalHalf*2+0.8,0.35,terminalDepth+0.6,transferCeiling);
    for(const side of [-1,1]){
      const width=terminalHalf-2.84;
      hallPart('SeaBus terminal entry glazing',0,side*(2.84+width/2),2,width,4,0.16,transferGlass);
      hallPart('SeaBus terminal door frame',0,side*2.84,1.85,0.18,3.7,0.22,transferRail);
      hallPart('SeaBus terminal low window wall',terminalDepth/2,side*terminalHalf,0.50,0.18,1,terminalDepth,transferWall);
      hallPart('SeaBus terminal panorama window',terminalDepth/2,side*terminalHalf,2.58,0.12,3.16,terminalDepth,transferGlass);
      for(let d=0;d<=terminalDepth;d+=3){
        hallPart('SeaBus terminal steel window mullion',d,side*terminalHalf,2.2,0.19,4.4,0.18,transferRail);
      }
      for(const d of [4,8,12]){
        hallPart('SeaBus terminal blue bench seat',d,side*(terminalHalf-0.35),0.52,0.56,0.16,2.6,transitBlue);
        hallPart('SeaBus terminal blue bench back',d,side*(terminalHalf-0.12),0.87,0.13,0.62,2.6,transitBlue);
      }
    }
    for(let d=2;d<terminalDepth;d+=4)hallPart('SeaBus waiting hall overhead light',d,0,4.20,13.6,0.08,0.20,lightStrip);
    // End window and closed simulated boarding doors keep the water off limits.
    hallPart('SeaBus terminal waterfront boarding glazing',terminalDepth,0,2.53,terminalHalf*2,3.74,0.15,transferGlass);
    hallPart('SeaBus terminal waterfront low barrier',terminalDepth,0,0.52,terminalHalf*2,1.04,0.20,transferWall);
    for(const off of [-terminalHalf,-4.5,0,4.5,terminalHalf])hallPart('SeaBus boarding door mullion',terminalDepth,off,2.1,0.15,4.2,0.15,transferRail);
    for(const off of [-6,6]){
      const v=seaLinkSample(end+terminalDepth-0.22,off);
      blade('LONSDALE QUAY  /  WAIT HERE',v.x,terminalY+3.65,v.z,6.4,link.yaw);
    }
    const seaEntry=seaLinkSample(end-0.24);
    blade('SEABUS  /  DEPARTURES',seaEntry.x,terminalY+3.12,seaEntry.z,5.4,link.yaw);
    const seaReturn=seaLinkSample(end+1.1);
    blade('WATERFRONT STATION  /  EXIT',seaReturn.x,terminalY+3.12,seaReturn.z,5.4,link.yaw+Math.PI);
    const queue=seaLinkSample(end+11.5);
    blade('NORTH VANCOUVER  ·  SIMULATED SERVICE',queue.x,terminalY+3.76,queue.z,9.4,link.yaw);

    // Expo hard-left stair flight to an original underground island
    // platform. The descent clears the WCE deck before the lower room.
    for(let i=0;i<t.expoSteps;i++){
      const x=t.expoStart-(i+0.5)*t.expoTread,y=-(i+1)*t.expoRiser;
      floorBox('Expo Line descending stair tread',x,y,t.expoZ,t.expoTread,3.84);
      box('Expo Line stair anti-slip nosing',x+t.expoTread/2-0.027,y+0.008,t.expoZ,0.055,0.018,3.81,stepEdge);
      for(const z of [t.expoZ-1.98,t.expoZ+1.98]){
        box('Expo Line tiled stairwell wall',x,y+1.65,z,t.expoTread+0.022,3.7,0.18,transferWall);
        box('Expo Line blue ceramic tile band',x,y+1.18,z+(z<t.expoZ?0.10:-0.10),t.expoTread+0.022,0.26,0.025,transitBlue);
      }
    }
    const expoRun=t.expoStart-EXPO_STAIR_END,expoTilt=Math.atan2(-EXPO_BOTTOM,expoRun);
    for(const z of [t.expoZ-1.86,t.expoZ+1.86]){
      box('Expo Line stainless stair handrail',(t.expoStart+EXPO_STAIR_END)/2,EXPO_BOTTOM/2+1.03,z,Math.hypot(expoRun,EXPO_BOTTOM),0.09,0.09,transferRail).rotation.z=expoTilt;
    }
    box('Expo Line sloped stairwell ceiling',(t.expoStart+EXPO_STAIR_END)/2,EXPO_BOTTOM/2+3.65,t.expoZ,Math.hypot(expoRun,EXPO_BOTTOM),0.20,4.14,transferCeiling).rotation.z=expoTilt;
    for(let i=1;i<=10;i++){
      const x=t.expoStart-expoRun*i/11,y=EXPO_BOTTOM*i/11;
      box('Expo Line stairwell strip light',x,y+3.49,t.expoZ,0.13,0.05,2.95,lightStrip);
    }
    const expoMid=(EXPO_STAIR_END+t.expoEnd)/2,expoLen=EXPO_STAIR_END-t.expoEnd;
    floorBox('Expo Line lower entrance landing',expoMid,EXPO_BOTTOM,t.expoZ,expoLen,3.84);
    box('Expo Line lower entrance ceiling',expoMid,EXPO_BOTTOM+3.65,t.expoZ,expoLen,0.20,4.14,transferCeiling);
    for(const z of [t.expoZ-1.98,t.expoZ+1.98]){
      box('Expo Line lower tiled landing wall',expoMid,EXPO_BOTTOM+1.82,z,expoLen,3.65,0.18,transferWall);
      box('Expo Line lower entrance blue tile band',expoMid,EXPO_BOTTOM+1.15,z+(z<t.expoZ?0.1:-0.1),expoLen,0.29,0.03,transitBlue);
    }
    blade('EXPO LINE  ↓',-4.03,3.30,t.expoZ,3.72,Math.PI/2,transitBlue);
    blade('CONCOURSE  ↑',EXPO_STAIR_END-0.12,EXPO_BOTTOM+2.98,t.expoZ,3.45,-Math.PI/2);
    const stationStart=t.expoEnd,stationEnd=t.expoPlatformEnd-0.45,stationLen=stationStart-stationEnd,stationMid=(stationStart+stationEnd)/2;
    const concreteWall=new THREE.MeshBasicMaterial({color:0xbdbfbb});
    const tunnel=new THREE.MeshBasicMaterial({color:0x30383e});
    const trackBed=new THREE.MeshBasicMaterial({color:0x515657});
    const trainWhite=new THREE.MeshBasicMaterial({color:0xe6e9e8});
    const trainBlue=new THREE.MeshBasicMaterial({color:0x205384});
    const trainWindow=new THREE.MeshBasicMaterial({color:0x273e50});
    const trackHalf=9.1,tunnelEnd=stationEnd-46;
    floorBox('Expo Waterfront island platform floor',stationMid,EXPO_BOTTOM,t.expoZ,stationLen,8.2);
    box('Expo Waterfront concrete station ceiling',stationMid,EXPO_BOTTOM+4.55,t.expoZ,stationLen,0.30,trackHalf*2,concreteWall);
    box('Expo Waterfront continuous track bed',stationMid,EXPO_BOTTOM-1.23,t.expoZ,stationLen,0.28,trackHalf*2,trackBed);
    for(const side of [-1,1]){
      const z=t.expoZ+side*6.2;
      box('Expo Waterfront yellow tactile platform strip',stationMid,EXPO_BOTTOM+0.012,t.expoZ+side*3.88,stationLen,0.022,0.34,transitYellow);
      box('Expo Waterfront concrete side wall',stationMid,EXPO_BOTTOM+1.65,t.expoZ+side*trackHalf,stationLen,5.8,0.25,concreteWall);
      box('Expo Waterfront blue ceramic wall band',stationMid,EXPO_BOTTOM+1.5,t.expoZ+side*(trackHalf-0.14),stationLen,0.30,0.05,transitBlue);
      for(const off of [-0.72,0.72]){
        box('Expo Line steel rail',(stationStart+tunnelEnd)/2,EXPO_BOTTOM-0.94,z+off,stationStart-tunnelEnd,0.10,0.10,transferRail);
      }
      for(let x=stationStart-0.5;x>tunnelEnd;x-=1.35)box('Expo Line track sleeper',x,EXPO_BOTTOM-1.02,z,0.19,0.12,2.2,stepEdge);
      box('Expo Waterfront end wall',stationStart,EXPO_BOTTOM+1.7,t.expoZ+side*5.6,0.30,5.7,7.2,concreteWall);
      // Dark tunnel shoulders and roof, with open mouths at the tracks.
      box('Expo Line tunnel roof',(stationEnd+tunnelEnd)/2,EXPO_BOTTOM+3.9,z,46,0.32,4.9,tunnel);
      for(const off of [-2.4,2.4])box('Expo Line tunnel wall',(stationEnd+tunnelEnd)/2,EXPO_BOTTOM+1.4,z+off,46,5.0,0.23,tunnel);
      box('Expo Line tunnel portal header',stationEnd,EXPO_BOTTOM+3.7,z,0.36,1.1,4.9,tunnel);
      const wSign=sign('WATERFRONT',stationMid,EXPO_BOTTOM+2.60,t.expoZ+side*(trackHalf-0.25),8.5,0.65,'#ffffff','bold 70px Arial, sans-serif');
      wSign.rotation.y=side===1?Math.PI:0;
      box('Expo Waterfront station name blue panel',stationMid,EXPO_BOTTOM+2.6,t.expoZ+side*(trackHalf-0.19),9,0.78,0.10,transitBlue);
    }
    box('Expo Waterfront island platform end fence',stationEnd+0.04,EXPO_BOTTOM+0.65,t.expoZ,0.12,1.3,8.15,transferRail);
    box('Expo Waterfront dark platform end wall',stationEnd,EXPO_BOTTOM+2.8,t.expoZ,0.22,3.2,7.9,tunnel);
    for(let x=stationStart-3;x>stationEnd+2;x-=5.5){
      box('Expo Waterfront fluorescent ceiling light',x,EXPO_BOTTOM+4.31,t.expoZ,3.9,0.08,0.22,lightStrip);
      for(const z of [t.expoZ-2.85,t.expoZ+2.85])box('Expo Waterfront platform overhead light',x,EXPO_BOTTOM+4.31,z,3.9,0.08,0.17,lightStrip);
    }
    for(const x of [-37,-49,-61,-72]){
      box('Expo Waterfront slim concrete column',x,EXPO_BOTTOM+2.12,t.expoZ+2.75,0.42,4.24,0.42,concreteWall);
      for(const off of [-2.75,2.75])box('Expo Waterfront platform bench seat',x,EXPO_BOTTOM+0.5,t.expoZ+off,2.2,0.13,0.55,transferRail);
    }
    blade('WATERFRONT  /  EXPO LINE',stationStart-1.1,EXPO_BOTTOM+3.30,t.expoZ,5.8,Math.PI/2,transitBlue);
    blade('EXIT  /  SEABUS  /  WCE',stationStart-1.1,EXPO_BOTTOM+3.30,t.expoZ,5.8,-Math.PI/2);
    blade('1  KING GEORGE',-40,EXPO_BOTTOM+3.25,t.expoZ-2.35,5.4,Math.PI/2,transitBlue);
    blade('2  PRODUCTION WAY–UNIVERSITY',-42,EXPO_BOTTOM+3.25,t.expoZ+2.35,6.4,Math.PI/2,transitBlue);
    // Train groups are procedural, short two-car consists. Park, depart,
    // return through tunnel, and dwell again; never actual TransLink data.
    const expoTrains=[];
    function trainPart(group,name,x,y,z,w,h,d,mat){
      const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
      m.name=name;m.position.set(x,y,z);group.add(m);return m;
    }
    for(const side of [-1,1]){
      const train=new THREE.Group();train.name='Waterfront Expo Line simulated train '+(side<0?1:2);
      train.position.set(-109,EXPO_BOTTOM-0.88,t.expoZ+side*6.2);root.add(train);
      for(const c of [-7.5,7.5]){
        trainPart(train,'SkyTrain white passenger car',c,1.66,0,14.6,2.75,2.85,trainWhite);
        trainPart(train,'SkyTrain blue lower skirt',c,0.56,0,14.6,0.48,2.9,trainBlue);
        trainPart(train,'SkyTrain navy roof',c,3.08,0,14.45,0.20,2.74,trainBlue);
        for(const face of [-1,1]){
          trainPart(train,'SkyTrain yellow belt',c,1.05,face*1.44,14.3,0.12,0.04,transitYellow);
          for(const dx of [-5.5,-2.75,0,2.75,5.5]){
            trainPart(train,'SkyTrain dark passenger window',c+dx,2.16,face*1.44,1.65,0.87,0.05,trainWindow);
            if(Math.abs(dx)===2.75)trainPart(train,'SkyTrain paired sliding door seam',c+dx,1.56,face*1.46,0.04,2.05,0.04,transferRail);
          }
        }
        for(const x of [c-7.32,c+7.32]){
          trainPart(train,'SkyTrain end windscreen',x,2.16,0,0.06,1.1,2.30,trainWindow);
          for(const z of [-0.9,0.9])trainPart(train,'SkyTrain running lamp',x,0.93,z,0.08,0.16,0.22,lightStrip);
        }
      }
      expoTrains.push(train);
    }
    root.userData.expoTrainMotion={trains:expoTrains,cycleSeconds:48,dwellX:stationMid,tunnelX:-108};
    // WCE ahead-left: a longer descent to its lowered apron, leaving
    // the stair-free SeaBus walkway above the passing train.
    for(let i=0;i<t.wceSteps;i++){
      const x=t.wceStart-(i+0.5)*t.wceTread,z=wceCenterZ(x),y=-(i+1)*t.wceRiser;
      floorBox('West Coast Express diagonal access stair tread',x,y,z,t.wceTread,2.82);
      box('WCE access contrasting stair nosing',x+t.wceTread/2-0.025,y+0.008,z,0.055,0.018,2.80,stepEdge);
      for(const side of [-1,1]){
        box('WCE access stair handrail',x,y+1.02,z+side*1.37,t.wceTread+0.04,0.09,0.09,transferRail);
        box('WCE access rail post',x,y+0.52,z+side*1.37,0.06,1.05,0.06,transferRail);
      }
    }
    floorBox('West Coast Express platform access landing',(WCE_STAIR_END+t.wceEnd)/2,t.wcePlatformY,wceCenterZ(t.wceEnd),WCE_STAIR_END-t.wceEnd,2.82);
    blade('WEST COAST EXPRESS  ↓',-4.04,3.34,t.wceZ,2.85,Math.PI/2);
    // Repeating opaque bridge parts use one unit cube per material/name
    // on WebGL, rather than hundreds of separate draw calls. Keep the
    // individual fallback for test stubs and older Three.js builds.
    if(typeof THREE.InstancedMesh==='function'&&typeof THREE.Object3D==='function'&&typeof root.remove==='function'){
      const groups=new Map();
      for(const mesh of root.children){
        if(!/^SeaBus (?:elevated pedestrian bridge deck|covered walkway roof|walkway overhead strip light|overpass pale lower panel|overpass handrail|glazed walkway structural mullion|overpass underdeck structural girder)$/.test(mesh.name||''))continue;
        if(!mesh.geometry||!mesh.geometry.parameters)continue;
        const key=mesh.name;
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(mesh);
      }
      const dummy=new THREE.Object3D();
      for(const [name,meshes] of groups){
        if(meshes.length<4)continue;
        const instances=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),meshes[0].material,meshes.length);
        instances.name=name;
        meshes.forEach((mesh,index)=>{
          const {width,height,depth}=mesh.geometry.parameters;
          dummy.position.copy(mesh.position);dummy.rotation.copy(mesh.rotation);
          dummy.scale.set(width,height,depth);dummy.updateMatrix();
          instances.setMatrixAt(index,dummy.matrix);
          root.remove(mesh);mesh.geometry.dispose();
        });
        instances.instanceMatrix.needsUpdate=true;
        if(typeof instances.computeBoundingSphere==='function')instances.computeBoundingSphere();
        root.add(instances);
      }
    }
    root.userData.transitInterchange={approximate:true,paidGateSimulation:'open for exploration',seaBusDeckY:t.seaTerminalY,
      expoLowerLandingY:EXPO_BOTTOM,westCoastExpress:'ahead-left stairs to apron',onwardBoarding:false,
      expoPlatformPlayable:true,seaBusWaitingHallPlayable:true,seaBusStairFree:true};
    root.userData.westCoastExpressConnection='central paid concourse, left-oblique steps to platform';
    root.userData.realStationExitUnverified = true;
    root.userData.leftArcadeSeparateFromRogue = true;
    root.userData.wceConnectionSurveyed = false;
    root.userData.interiorApproximate = true;
    root.userData.publicHallOnly = false;
    root.userData.heritageHallReference = 'SRA renovation / TransLink 2022 customer service photos / 5050 Travelog corridor photograph / SEABC concourse photos / user screenshot QA';
    root.userData.ornamentProcedural = true;
    root.userData.interiorHallDimensions = { width: 44.4, depth: 35.7, ceiling: 14.45 };
    root.userData.eastEntryConnectsToHall = true;

    // The user-facing direction is FROM the main hall (+X); right is +Z,
    // left is -Z. Keep the existing route and exterior footprint while
    // rebuilding the passage as a bright, vaulted heritage arcade.
    const entranceIvory = new THREE.MeshStandardMaterial({color:0xe9ddc9,roughness:0.8,
      emissive:0x8d7960,emissiveIntensity:0.32});
    const vaultPlaster = new THREE.MeshStandardMaterial({color:0xf1e7d6,roughness:0.82,
      emissive:0xbca98b,emissiveIntensity:0.33,side:THREE.DoubleSide});
    const corridorDado = new THREE.MeshStandardMaterial({color:0xc4b39d,roughness:0.66,
      emissive:0x7a6a56,emissiveIntensity:0.24});
    const corridorFloorJoint = new THREE.MeshStandardMaterial({color:0xada08c,roughness:0.75});
    const entranceGreen = new THREE.MeshStandardMaterial({color:0x274746,roughness:0.54,metalness:0.24});
    const entranceGlass = new THREE.MeshStandardMaterial({
      color:0x87aeb4,transparent:true,opacity:0.23,roughness:0.18,
      metalness:0.16,side:THREE.DoubleSide,depthWrite:false
    });
    // Photograph of the western wing from its upper landing (Wes Hiebert,
    // 2018) shows a tall vaulted passage, stone treads and brass handrails.
    // Pair the existing east opening with a true west opening and a playable
    // stair flight. Original game geometry, not measured real-world stairs.
    const westZ=-4, westSpring=5.70, westR=2.98;
    const westVault=new THREE.Mesh(new THREE.CylinderGeometry(westR,westR,32.5,
      40,1,true,0,Math.PI),vaultPlaster);
    westVault.name='Waterfront west wing continuous plaster barrel vault';
    westVault.position.set(-37.25,westSpring,westZ);
    westVault.rotation.z=Math.PI/2;
    root.add(westVault);
    box('Waterfront west wing plaster vault backing',-37.25,9.02,westZ,32.5,0.18,6.14,hallTrim);
    archSpandrels('Waterfront west stair portal spandrel',-21.19,westSpring,westZ,3.0,3.45,Math.PI/2,archPlaster);
    for(const side of [-1,1]){
      const z=westZ+3*side;
      box('Waterfront west wing cream wall',-37.25,westSpring/2,z,32.5,westSpring,0.18,entranceIvory);
      box('Waterfront west wing spring molding',-37.25,westSpring-0.10,z-side*0.10,32.5,0.18,0.16,hallTrim);
    }
    const upperStart=WEST_STAIR.startX-WEST_STAIR.steps*WEST_STAIR.tread;
    const westFloorTop=0.091;
    box('Waterfront west stair lower hall landing',(-22.2+WEST_STAIR.startX)/2,westFloorTop-0.07,westZ,
      Math.abs(WEST_STAIR.startX+22.2),0.14,6.18,terrazzo);
    for(let i=0;i<WEST_STAIR.steps;i++){
      const x=WEST_STAIR.startX-(i+0.5)*WEST_STAIR.tread;
      const y=(i+1)*WEST_STAIR.riser;
      box('Waterfront west stair stone tread',x,y/2,westZ,WEST_STAIR.tread,y,6.12,stone);
      box('Waterfront west stair dark anti-slip nosing',x+WEST_STAIR.tread/2-0.032,y+0.004,westZ,
        0.064,0.008,5.76,hallDark);
    }
    box('Waterfront west stair elevated interior landing',(upperStart+WEST_STAIR.exitX)/2,
      WEST_RISE-0.08,westZ,upperStart-WEST_STAIR.exitX,0.16,6.18,terrazzo);
    for(const x of [-21.2,-24.1,-33.2,-40.0,-46.5,-53.15]){
      const rib=new THREE.Mesh(new THREE.TorusGeometry(2.90,0.12,10,36,Math.PI),hallTrim);
      rib.name='Waterfront west wing cream passage arch';
      rib.position.set(x,westSpring,westZ);rib.rotation.y=Math.PI/2;root.add(rib);
      for(const z of [-6.86,-1.14]){
        const base=stairCount(WEST_STAIR.startX-x,true)*WEST_STAIR.riser;
        box('Waterfront west wing molded jamb',x,(westSpring+base)/2,z,
          0.35,westSpring-base,0.30,entranceIvory);
      }
    }
    // Right/left brass rails follow the visible tread profile outside the
    // walking width. The handrail slope is continuous across the flight.
    for(const z of [-6.55,-1.45]){
      const rail=box('Waterfront west staircase brass handrail',
        (WEST_STAIR.startX+upperStart)/2,1.02+WEST_RISE/2,z,
        Math.hypot(WEST_STAIR.steps*WEST_STAIR.tread,WEST_RISE),0.085,0.085,brass);
      rail.rotation.z=-Math.atan2(WEST_RISE,WEST_STAIR.steps*WEST_STAIR.tread);
      for(let i=0;i<=WEST_STAIR.steps;i+=3){
        const x=WEST_STAIR.startX-i*WEST_STAIR.tread;
        box('Waterfront west stair brass rail post',x,i*WEST_STAIR.riser+0.48,z,0.09,0.96,0.09,brass);
      }
      box('Waterfront west elevated landing handrail',(upperStart+WEST_STAIR.exitX)/2,
        WEST_RISE+1.02,z,upperStart-WEST_STAIR.exitX,0.085,0.085,brass);
    }
    for(const x of [-23.6,-35.7,-43.7,-50.2]){
      const y=stairCount(WEST_STAIR.startX-x,true)*WEST_STAIR.riser+1.85;
      for(const side of [-1,1]){
        const z=westZ+side*2.64;
        const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.16,12,8),warmLight);
        bulb.name='Waterfront west stair warm wall sconce';
        bulb.position.set(x,y,z);root.add(bulb);
        box('Waterfront west stair brass sconce mount',x,y-0.15,z+side*0.16,0.14,0.35,0.12,brass);
      }
    }
    box('Waterfront west exit navy sign fascia',-21.1,5.20,westZ,0.14,0.68,4.72,transitNavy);
    const westSign=sign('GRANVILLE SQUARE  /  WEST EXIT',-21.0,5.20,westZ,4.4,0.39,'#ffffff','bold 63px Arial, sans-serif');
    westSign.rotation.y=Math.PI/2;
    // Open exterior doors on the elevated end, not an opaque fake window.
    for(const z of [-6.63,-1.37]){
      box('Waterfront west exit green outer door jamb',-53.16,WEST_RISE+1.30,z,0.20,2.6,0.16,entranceGreen);
    }
    box('Waterfront west exit green door head',-53.16,WEST_RISE+2.62,westZ,0.20,0.16,5.55,entranceGreen);
    box('Waterfront west exit high glazed transom',-53.15,WEST_RISE+3.02,westZ,
      0.055,0.6,4.5,entranceGlass);
    // Return the Cordova elevation's masonry rhythm around the west end.
    // Keep the stair opening at z=-7..-1 completely clear.
    const westSashGlass=new THREE.MeshStandardMaterial({color:0x39525b,roughness:0.27,metalness:0.25});
    for(const [y,h] of [[1,1.7],[10.3,0.52],[15.5,0.46]]){
      box('Waterfront west return ashlar belt',-53.15,y,-20.45,0.5,h,26.8,stoneShadow);
    }
    for(const z of [-31,-25.2,-19.4,-13.6]){
      box('Waterfront west brick pilaster',-53.12,8.1,z+2.6,0.30,14.1,0.46,stoneShadow);
      box('Waterfront west upper stone window casing',-53.17,13.58,z,0.22,3.24,2.2,stone);
      box('Waterfront west upper sash glass',-53.32,13.58,z,0.10,2.77,1.72,westSashGlass);
      box('Waterfront west upper sash mullion',-53.40,13.58,z,0.10,2.75,0.11,iron);
      box('Waterfront west upper sash rail',-53.40,13.58,z,0.12,0.11,1.73,stoneShadow);
      const radius=1.55, spring=2.35;
      const shape=new THREE.Shape();
      shape.moveTo(-radius,0);shape.lineTo(radius,0);shape.lineTo(radius,spring);
      shape.absarc(0,spring,radius,0,Math.PI,false);shape.lineTo(-radius,0);
      const pane=new THREE.Mesh(new THREE.ShapeGeometry(shape),westSashGlass);
      pane.name='Waterfront west arched wing glazing';pane.position.set(-53.28,5.0,z);
      pane.rotation.y=-Math.PI/2;root.add(pane);
      const arch=new THREE.Mesh(new THREE.TorusGeometry(radius,0.13,8,24,Math.PI),stone);
      arch.name='Waterfront west limestone window arch';arch.position.set(-53.40,5.0+spring,z);
      arch.rotation.y=-Math.PI/2;root.add(arch);
      for(const side of [-1,1])box('Waterfront west limestone window jamb',-53.4,5.0+spring/2,z+side*radius,0.25,spring,0.23,stone);
      box('Waterfront west window sill',-53.42,5,z,0.4,0.22,3.4,stone);
      box('Waterfront west arched sash mullion',-53.43,6.75,z,0.10,3.45,0.09,iron);
    }
    box('Waterfront west doorway stone header',-53.39,9.45,-4,0.65,0.32,6.4,stone);
    // Granville Square was built over railway tracks. Keep the podium
    // continuous at the top of the flight, not a stair down into the yard.
    // These two adjoining slabs share an edge and leave the tower approach
    // open; the separate skyline model owns the single 200 Granville tower.
    const plazaStone=new THREE.MeshStandardMaterial({color:0xb9b7af,roughness:0.86});
    const plazaEdge=new THREE.MeshStandardMaterial({color:0x8e9392,roughness:0.77});
    const planterMat=new THREE.MeshStandardMaterial({color:0xaaa9a2,roughness:0.88});
    const foliage=new THREE.MeshStandardMaterial({color:0x526d40,roughness:0.94});
    const deck=(name,x1,x2,z1,z2)=>{
      box(name,(x1+x2)/2,WEST_RISE-0.26,(z1+z2)/2,x2-x1,0.52,z2-z1,plazaStone);
      // Fine paving joints instead of a texture stretched over the entire plaza.
      for(let x=x1+3;x<x2-0.1;x+=3){
        box('Granville Square paving joint',x,WEST_RISE+0.006,(z1+z2)/2,
          0.025,0.009,z2-z1-0.08,plazaEdge);
      }
      for(let z=z1+3;z<z2-0.1;z+=3){
        box('Granville Square paving joint',(x1+x2)/2,WEST_RISE+0.007,z,
          x2-x1-0.08,0.009,0.025,plazaEdge);
      }
    };
    deck('Granville Square raised station approach',-128,-53.25,-11,2);
    deck('Granville Square public plaza podium',-128,-79,-84,-11);
    function guard(x1,z1,x2,z2){
      const length=Math.hypot(x2-x1,z2-z1),mx=(x1+x2)/2,mz=(z1+z2)/2;
      const yaw=-Math.atan2(z2-z1,x2-x1);
      for(const [y,h,d,mat] of [[0.24,0.48,0.30,plazaEdge],[1.12,0.08,0.10,iron]]){
        const beam=box('Granville Square parapet and rail',mx,WEST_RISE+y,mz,length,h,d,mat);
        beam.rotation.y=yaw;
      }
      for(let i=0;i<=Math.ceil(length/3);i++){
        const t=i/Math.ceil(length/3);
        box('Granville Square railing upright',x1+(x2-x1)*t,WEST_RISE+0.75,z1+(z2-z1)*t,0.09,0.8,0.09,iron);
      }
    }
    const b=CORDOVA_BRIDGE,sc=SINCLAIR_BLOCK,bridgeX=(b.x1+b.x2)/2;
    // The mouth remains open, but the two-sided guard ends at Cordova's
    // south abutment. A building-backed sidewalk continues from there.
    guard(-128,2,b.x1,2);guard(b.x2,2,-53.25,2);guard(-128,-84,-128,2);
    deck('Cordova pedestrian bridge concrete deck',b.x1,b.x2,2,b.deckEnd);
    guard(b.x1,2,b.x1,b.deckEnd);guard(b.x2,2,b.x2,b.deckEnd);
    for(const z of [8,31.1]){
      box('Cordova pedestrian bridge concrete abutment',bridgeX,
        (WEST_RISE-0.52)/2,z,b.x2-b.x1-0.4,WEST_RISE-0.52,1.4,plazaEdge);
    }
    deck('Granville Street public sidewalk landing',b.landingX1,b.landingX2,b.deckEnd,b.landingEnd);
    deck('West Hastings public corner sidewalk',b.cornerX1,b.landingX2,b.landingEnd,b.cornerEnd);
    // Continuous stone wall beneath the elevated walk, not a second airborne
    // bridge. The street-side rail ceases once the grade catches up.
    box('Sinclair Centre elevated sidewalk retaining base',(b.landingX1+b.landingX2)/2,
      (WEST_RISE-0.52)/2,(b.deckEnd+b.streetLevelZ)/2,b.landingX2-b.landingX1,
      WEST_RISE-0.52,b.streetLevelZ-b.deckEnd,plazaEdge);
    guard(b.landingX2,b.deckEnd,b.landingX2,103);
    const asphalt=new THREE.MeshStandardMaterial({color:0x42464a,roughness:0.97});
    const foundation=new THREE.MeshStandardMaterial({color:0x807f77,roughness:0.96});
    const whitePaint=new THREE.MeshStandardMaterial({color:0xe0dcd0,roughness:0.88});
    function gradeStrip(name,x1,x2,z1,z2,y1,y2,material){
      const theta=Math.atan2(y1-y2,z2-z1),thickness=0.20;
      const mesh=box(name,(x1+x2)/2,(y1+y2)/2-thickness/2*Math.cos(theta),
        (z1+z2)/2-thickness/2*Math.sin(theta),x2-x1,thickness,
        Math.hypot(z2-z1,y2-y1),material);
      mesh.rotation.x=theta;
      return mesh;
    }
    const roadTop=z=>(WEST_RISE-0.14)*Math.max(0,Math.min(1,(z-b.roadStart)/(b.streetLevelZ-b.roadStart)));
    // Ground the north/south city blocks, remove the empty blue void under
    // the building, and let the roadway extend under the short crossing.
    box('Granville and Cordova continuous district ground',-100,-1.18,72,166,2,140,foundation);
    box('West Cordova district ground',-224,-1.18,43.5,120,2,197,foundation);
    box('Granville south district ground',-100,WEST_RISE-1.14,204.5,166,2,123,foundation);
    gradeStrip('West Cordova roadway below pedestrian bridge',-284,0.7,16.8,27.6,0,0,asphalt);
    gradeStrip('West Cordova north sidewalk',-284,-53.25,2,16.8,0.12,0.12,plazaStone);
    gradeStrip('West Cordova south sidewalk',-284,sc.x2,27.6,32,0.12,0.12,plazaStone);
    // Close the viewer-facing edge of the rail podium, rather than showing
    // the illustrative track bed protruding up through the public street.
    box('Granville Square Cordova retaining fascia',-90.625,(WEST_RISE-0.52)/2,1.98,
      74.75,WEST_RISE-0.52,0.32,plazaEdge);
    gradeStrip('West Cordova station apron',-53.25,-24.55,0.2,4.8,0.12,0.12,plazaStone);
    gradeStrip('West Cordova / Granville corner pavement',sc.x2,b.roadX1,27.6,32,0.12,0.12,plazaStone);
    gradeStrip('Granville intersection road apron',b.roadX1,b.roadX2,27.6,32,0,0,asphalt);
    gradeStrip('Granville Street uphill roadway',b.roadX1,b.roadX2,b.roadStart,b.streetLevelZ,0,WEST_RISE-0.14,asphalt);
    gradeStrip('Granville Street level approach to Hastings',b.roadX1,b.roadX2,b.streetLevelZ,b.cornerEnd,WEST_RISE-0.14,WEST_RISE-0.14,asphalt);
    gradeStrip('Sinclair Centre west block hillside',-181,sc.x2,sc.z1,b.streetLevelZ,0.10,WEST_RISE-0.04,foundation);
    gradeStrip('Sinclair Centre upper block hillside',-181,sc.x2,b.streetLevelZ,b.landingEnd,WEST_RISE-0.04,WEST_RISE-0.04,foundation);
    gradeStrip('Granville Street lower curb at Sinclair',b.landingX2,b.roadX1,b.roadStart,b.streetLevelZ,0.12,WEST_RISE,plazaStone);
    gradeStrip('Granville Street lower curb at Hastings',b.landingX2,b.roadX1,b.streetLevelZ,b.cornerEnd,WEST_RISE,WEST_RISE,plazaStone);
    gradeStrip('Granville Street uphill east sidewalk',b.roadX2,-57.45,b.roadStart,b.streetLevelZ,0.12,WEST_RISE,plazaStone);
    gradeStrip('Granville Street east sidewalk toward Hastings',b.roadX2,-57.45,b.streetLevelZ,b.cornerEnd,WEST_RISE,WEST_RISE,plazaStone);
    gradeStrip('320 Granville and Royal Bank block grade',-57.45,-18,32,b.streetLevelZ,0.10,WEST_RISE-0.04,foundation);
    gradeStrip('Royal Bank upper block hillside',-57.45,-18,b.streetLevelZ,b.landingEnd,WEST_RISE-0.04,WEST_RISE-0.04,foundation);
    gradeStrip('West Hastings north sidewalk',-181,b.cornerX1,b.landingEnd,b.cornerEnd,WEST_RISE,WEST_RISE,plazaStone);
    gradeStrip('West Hastings north sidewalk east corner',b.roadX2,-50,b.landingEnd,b.cornerEnd,WEST_RISE,WEST_RISE,plazaStone);
    gradeStrip('West Hastings cross street',-284,-18,b.cornerEnd,138,WEST_RISE-0.14,WEST_RISE-0.14,asphalt);
    gradeStrip('West Hastings south sidewalk',-284,-18,138,143,WEST_RISE,WEST_RISE,plazaStone);
    const level=WEST_RISE-0.14;
    gradeStrip('Howe Street north approach',-185,-165,-55,16.8,0,0,asphalt);
    gradeStrip('Howe Street uphill roadway',-185,-165,27.6,112,0,level,asphalt);
    gradeStrip('Howe Street approach to Hastings',-185,-165,112,123,level,level,asphalt);
    gradeStrip('Burrard Street north approach',-284,-263,-55,16.8,0,0,asphalt);
    gradeStrip('Burrard Street south approach',-284,-263,27.6,123,0,level,asphalt);
    gradeStrip('Granville roadway through Hastings and towards Pender',b.roadX1,b.roadX2,138,266,level,level,asphalt);
    gradeStrip('West Pender cross street',-180,-18,217,230,level+0.005,level+0.005,asphalt);
    for(const [x1,x2] of [[-94,b.roadX1],[b.roadX2,-59]]){
      gradeStrip('Granville south pedestrian sidewalk',x1,x2,143,217,WEST_RISE,WEST_RISE,plazaStone);
      gradeStrip('Granville sidewalk beyond Pender',x1,x2,230,266,WEST_RISE,WEST_RISE,plazaStone);
    }
    for(let z=147;z<259;z+=8){
      if(z>=215&&z<=232)continue;
      box('Granville south centre lane dash',(b.roadX1+b.roadX2)/2,level+0.025,z,.12,.018,3.4,whitePaint);
    }
    for(const z of [141,144,214,233])box('Granville south crossing stripe',(b.roadX1+b.roadX2)/2,level+0.025,z,b.roadX2-b.roadX1-0.4,0.025,0.26,whitePaint);
    // Original compact textured blockouts: four facades per building, no
    // imported street-view imagery or hundreds of individually drawn windows.
    const greenGlass=new THREE.MeshStandardMaterial({color:0x426e69,roughness:0.32,metalness:0.22});
    function districtFacade(style,floors,bays){
      const cv=window.document.createElement('canvas');cv.width=512;cv.height=1024;
      const cx=cv.getContext('2d');
      const colors=style==='stone'?['#c7bfb0','#394b50','#e6dacc']:
        style==='green'?['#54746f','#294a4c','#91aaa1']:['#63747e','#283f50','#9bafb9'];
      cx.fillStyle=colors[0];cx.fillRect(0,0,512,1024);
      const w=512/bays,h=1024/floors;
      for(let row=0;row<floors;row++)for(let col=0;col<bays;col++){
        const x=col*w,y=row*h,trim=style==='stone'?w*.16:w*.045;
        cx.fillStyle=colors[2];cx.fillRect(x+trim*.55,y+h*.11,w-trim*1.1,h*.74);
        cx.fillStyle=(row+col*5)%19===0?'#8b9789':colors[1];
        cx.fillRect(x+trim,y+h*.15,w-trim*2,h*.65);
        if(style==='stone'){cx.fillStyle=colors[2];cx.fillRect(x+w*.49,y+h*.15,w*.03,h*.65);}
        cx.fillStyle=colors[0];cx.fillRect(x,y+h*.84,w,h*.16);
      }
      const map=new THREE.CanvasTexture(cv);map.colorSpace=THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({map,roughness:style==='stone'?.85:.46,metalness:style==='stone'?0:.18});
    }
    for(const item of DISTRICT_BLOCKS){
      const [x1,x2,z1,z2]=item.rect,x=(x1+x2)/2,z=(z1+z2)/2,w=x2-x1,d=z2-z1;
      const y=z1>=144?WEST_RISE:0;
      const f=districtFacade(item.style,item.floors,Math.max(5,Math.round(w/3.5)));
      const side=districtFacade(item.style,item.floors,Math.max(5,Math.round(d/3.5)));
      box(item.name+' contextual building',x,y+item.height/2,z,w,item.height,d,[side,side,stoneShadow,stoneShadow,f,f]);
      box(item.name+' roof coping',x,y+item.height+0.2,z,w+0.22,.4,d+0.22,stoneShadow);
      box(item.name+' recessed ground floor',x,y+1.8,z2+.06,w*.88,3.25,.12,greenGlass);
      if(item.name==='250 Howe'){
        box('250 Howe green-glass upper setback',x+2,y+item.height+2,z,w-4,4,d-4,greenGlass);
        for(let floor=1;floor<=item.floors;floor+=3)
          box('250 Howe pale horizontal facade band',x,y+floor*item.height/item.floors,z2+.1,w,.18,.2,stone);
      }
    }
    // Classical Bank of Commerce corner at Hastings, not another anonymous tower.
    for(const x of [-55,-48,-41,-34]){
      cylinder('Bank of Commerce Ionic stone column',x,WEST_RISE+6.5,143.75,.52,.59,11.2,stone,12);
      box('Bank of Commerce column capital',x,WEST_RISE+12.18,143.75,1.35,.48,1.3,stone);
    }
    box('Bank of Commerce classical cornice',-43,WEST_RISE+13,143.65,32,.72,1.1,stone);
    // Birks clock: freestanding street furniture at the southeast corner.
    cylinder('Birks clock ornamental street post',-61.5,WEST_RISE+2.1,145.7,.10,.19,4.2,iron,12);
    box('Birks clock dark case',-61.5,WEST_RISE+4.45,145.7,.83,.98,.83,iron);
    for(const side of [-1,1]){
      const dial=cylinder('Birks clock cream dial',-61.5,WEST_RISE+4.45,145.7+side*.43,.32,.32,.045,stone,24);
      dial.rotation.x=Math.PI/2;
      const hand=box('Birks clock hour hand',-61.5,WEST_RISE+4.53,145.7+side*.46,.035,.16,.025,iron);
      hand.rotation.z=-.6;
      box('Birks clock minute hand',-61.5,WEST_RISE+4.56,145.7+side*.46,.025,.21,.025,iron);
    }
    // Render twin contact wires using the exact same route centreline.
    const wirePath=granvilleTrolleyLocalPath();
    for(let i=1;i<wirePath.length-2;i++){
      const a=wirePath[i-1],c=wirePath[i],dx=c.x-a.x,dz=c.z-a.z,dy=c.y-a.y,n=Math.hypot(dx,dz);
      for(const offset of [-.53,.53]){
        const wire=box('Granville route 10 trolley contact wire',(a.x+c.x)/2-dz/n*offset,
          (a.y+c.y)/2+5.55,(a.z+c.z)/2+dx/n*offset,.045,.045,Math.hypot(n,dy)+.12,iron);
        wire.rotation.order='YXZ';wire.rotation.y=Math.atan2(dx,dz);wire.rotation.x=-Math.atan2(dy,n);
      }
    }
    for(const z of [48,81,112,151,184,209,247]){
      const y=granvilleRoadY(z);
      cylinder('Granville trolley span pole',-61.2,y+3.5,z,.075,.12,7,iron,10);
      box('Granville overhead trolley span wire',-74,y+6.4,z,25.6,.035,.035,iron);
    }
    for(const x of [-48,-21]){
      cylinder('Cordova trolley span pole',x,3.5,28.6,.075,.12,7,iron,10);
      box('Cordova overhead trolley span wire',x,6.4,22.2,.035,.035,12.8,iron);
    }
    root.userData.granvilleDistrict={approximate:true,scenicOnly:true,buildings:DISTRICT_BLOCKS.map(b=>b.name),
      trolleyRoute:10,trolleyWireHeight:5.55};
    // Make the intersection legible from above, with ordinary street
    // markings, north/south sidewalks, and signals instead of a gateway.
    for(let x=-278;x<-101;x+=7.5)
      box('Cordova centre lane marking',x,0.018,22.2,3.4,0.018,0.12,whitePaint);
    for(let x=-49;x<-1;x+=7.5)
      box('Cordova centre lane marking',x,0.018,22.2,3.4,0.018,0.12,whitePaint);
    const laneX=(b.roadX1+b.roadX2)/2;
    for(let z=39;z<b.streetLevelZ-3;z+=8){
      const dash=box('Granville uphill centre lane dash',laneX,roadTop(z)+0.025,z,0.12,0.018,3.4,whitePaint);
      dash.rotation.x=Math.atan2(-(WEST_RISE-0.14),b.streetLevelZ-b.roadStart);
    }
    for(const z of [34,37,115,118]){
      const line=box('Granville crossing white line',laneX,roadTop(z)+0.023,z,b.roadX2-b.roadX1-0.4,0.025,0.25,whitePaint);
      if(z<b.streetLevelZ)line.rotation.x=Math.atan2(-(WEST_RISE-0.14),b.streetLevelZ-b.roadStart);
    }
    for(const x of [-96,-99,-55,-52])box('Cordova crossing white line',x,0.025,22.2,0.25,0.025,10.4,whitePaint);
    for(const x of [-94,-97,-55,-52])
      box('Hastings crossing white line',x,WEST_RISE-0.115,130.5,0.25,0.025,14.4,whitePaint);
    for(const [x,z,y] of [[-96,30,0.12],[-60,30,0.12],[-86,121,WEST_RISE],[-62,121,WEST_RISE]]){
      cylinder('Granville intersection signal pole',x,y+2.1,z,0.10,0.13,4.2,iron,10);
      box('Granville traffic signal housing',x,y+3.92,z,0.34,0.76,0.34,iron);
      for(let i=0;i<3;i++){
        const lensMaterial=new THREE.MeshStandardMaterial({color:[0xb64239,0xd6a349,0x316a57][i],roughness:0.44});
        box('Granville traffic signal lens',x,y+4.18-i*0.25,z-0.18,0.19,0.19,0.035,lensMaterial);
      }
    }
    // Modest streetside wayfinding and lighting, no overhead game gate.
    const label=sign('GRANVILLE ST',b.x2+0.36,WEST_RISE+2.2,3.0,1.6,0.28,'#ffffff','bold 75px Arial, sans-serif');
    label.rotation.y=Math.PI;
    box('Granville pedestrian wayfinding post',b.x2+0.36,WEST_RISE+1.05,3.1,0.09,2.1,0.09,iron);
    for(const z of [39,60,83,109]){
      const lightX=b.landingX2+0.31;
      cylinder('Granville sidewalk streetlamp pole',lightX,WEST_RISE+2.15,z,0.07,0.11,4.3,iron,10);
      box('Granville sidewalk streetlamp arm',lightX+0.48,WEST_RISE+4.25,z,1.1,0.09,0.09,iron);
      box('Granville sidewalk streetlamp luminaire',lightX+0.96,WEST_RISE+4.21,z,0.39,0.15,0.21,plazaStone);
    }
    root.userData.cordovaPedestrianBridge={...b,approximate:true,clearSpanMeters:b.deckEnd-2,
      connects:'Granville Square to Sinclair Centre sidewalk and West Hastings'};
    guard(-128,-84,-79,-84);guard(-79,-84,-79,-11);
    guard(-79,-11,-53.25,-11);
    guard(-53.25,-11,-53.25,-7);guard(-53.25,-1,-53.25,2);
    for(const [x,z] of GRANVILLE.planters){
      cylinder('Granville Square circular concrete planter',x,WEST_RISE+0.42,z,1.8,1.9,0.84,planterMat,24);
      cylinder('Granville Square planter soil',x,WEST_RISE+0.85,z,1.63,1.63,0.07,hallDark,20);
      cylinder('Granville Square young tree trunk',x,WEST_RISE+2.1,z,0.10,0.17,2.6,hallDark,10);
      const crown=new THREE.Mesh(new THREE.SphereGeometry(1.65,12,8),foliage);
      crown.name='Granville Square young tree canopy';crown.position.set(x,WEST_RISE+3.7,z);root.add(crown);
      cylinder('Granville Square circular bench surround',x,WEST_RISE+0.49,z,1.94,1.94,0.13,brass,24);
    }
    // A shallow landscaped reflecting pool is a recognizable amenity
    // in the property brochure. Keep it clear of the main approach.
    box('Granville Square raised reflecting pool stone basin',-113.5,WEST_RISE+0.28,-29,7.0,0.56,8.0,planterMat);
    box('Granville Square reflective water surface',-113.5,WEST_RISE+0.57,-29,6.45,0.035,7.45,
      new THREE.MeshStandardMaterial({color:0x67939a,roughness:0.19,metalness:0.20}));
    // Podium support is scenic and away from the passenger-track envelope.
    for(const [x,z] of [[-126,-76],[-81,-76],[-126,-47],[-81,-47],[-126,-14]]){
      box('Granville Square reinforced concrete podium support',x,(WEST_RISE-2.52)/2,z,1.3,WEST_RISE+1.48,1.3,plazaEdge);
    }
    box('Granville Square wayfinding blade',-70,WEST_RISE+1.48,-10.9,5.8,0.62,0.12,transitNavy);
    sign('200 GRANVILLE  /  PLAZA',-70,WEST_RISE+1.48,-10.82,5.5,0.41,'#ffffff','bold 60px Arial, sans-serif');
    // The landmark itself is rendered once by GastownWaterfrontSkyline.
    root.userData.granvilleSquarePlaza={deckY:WEST_RISE,approximate:true,
      tower:{lat:GRANVILLE.lat,lon:GRANVILLE.lon},returnVia:'Waterfront west stairway'};
    root.userData.westStairExitPlayable=true;
    root.userData.westStairExitSurveyed=false;
    root.userData.sharedTransitEntrance='central arch; fare gates; SeaBus overpass, Expo stairs and WCE access playable';
    const vault = new THREE.Mesh(
      new THREE.CylinderGeometry(2.98,2.98,32.5,40,1,true,0,Math.PI),vaultPlaster);
    vault.name='Waterfront Station East continuous plaster barrel vault';
    vault.position.set(37.25,3.50,-4);
    vault.rotation.z=Math.PI/2;
    root.add(vault);
    // Thin, continuous paving across the FULL clear width. No blue void
    // between the old narrow floor and the sides of the connector.
    for(let x=22;x<=53;x+=1.5){
      box('Station East terrazzo transverse joint',x,0.098,-4,0.025,0.008,5.88,corridorFloorJoint);
    }
    for(const z of [-6.67,-5.0,-3.0,-1.33]){
      box('Station East terrazzo longitudinal joint',37.25,0.098,z,32.5,0.008,0.025,corridorFloorJoint);
    }
    for(const z of [-6.73,-1.27]){
      box('Station East terrazzo perimeter inlay',37.25,0.101,z,32.5,0.012,0.16,hallDark);
    }

    // Real arched entrance, not a rectangular hole with clipped columns.
    archSpandrels('Station East hall portal cream spandrel',21.19,3.50,-4,3.0,3.40,-Math.PI/2,archPlaster);
    for(const side of [-1,1]){
      const wallZ=-4+side*3.0;
      box('Station East arched arcade cream inner wall',37.25,1.76,wallZ,32.5,3.52,0.18,entranceIvory);
      box('Station East arcade stone dado',37.25,0.57,wallZ-side*0.11,32.5,1.14,0.11,corridorDado);
      box('Station East molded dado cap',37.25,1.16,wallZ-side*0.15,32.5,0.11,0.14,hallTrim);
      box('Station East spring-line molded band',37.25,3.43,wallZ-side*0.12,32.5,0.19,0.18,hallTrim);
    }
    for(const x of [21.2,25.5,34.5,39.5,48.0,53.25]){
      const arcadeArch=new THREE.Mesh(new THREE.TorusGeometry(2.90,0.11,10,40,Math.PI),hallTrim);
      arcadeArch.name='Waterfront Station East cream passage arch';
      arcadeArch.position.set(x,3.50,-4);
      arcadeArch.rotation.y=Math.PI/2;
      root.add(arcadeArch);
      for(const z of [-6.87,-1.13]){
        box('Station East arcade jamb',x,1.75,z,0.32,3.5,0.26,entranceIvory);
        box('Station East arcade molded capital',x,3.44,z,0.45,0.17,0.32,hallTrim);
        box('Station East arcade molded foot',x,0.18,z,0.44,0.36,0.34,corridorDado);
      }
    }
    // Wall-mounted warm globes make the architectural rhythm legible without
    // adding dozens of real-time lights to the mobile-friendly scene.
    for(const [x,side] of [[23.5,1],[31.0,-1],[36.5,1],
      [36.5,-1],[45,1],[50.5,-1],[50.5,1]]){
      const z=-4+side*2.64;
      box('Station East brass sconce backplate',x,2.72,z+side*0.19,0.22,0.42,0.11,brass);
      box('Station East brass sconce arm',x,2.64,z+side*0.08,0.10,0.09,0.26,brass);
      const globe=new THREE.Mesh(new THREE.SphereGeometry(0.16,12,8),warmLight);
      globe.name='Station East warm wall sconce globe';
      globe.position.set(x,2.85,z);
      root.add(globe);
    }
    // Shallow authored storefronts are non-enterable; their face geometry
    // stays OUTSIDE the public walk envelope. One restaurant on the right,
    // with one customer service centre on the left just beyond the hall.
    const rogueX=29.8, rogueZ=-1.0;
    const rogueWarm=new THREE.MeshBasicMaterial({color:0xd5ad77});
    const rogueOak=new THREE.MeshStandardMaterial({color:0x624331,roughness:0.65,
      emissive:0x483022,emissiveIntensity:0.26});
    const rogueBlack=new THREE.MeshBasicMaterial({color:0x292624});
    box('Waterfront Rogue illuminated timber shopfront',rogueX,1.86,rogueZ-0.20,7.25,3.70,0.16,rogueOak);
    for(const dx of [-1.66,1.66]){
      box('Waterfront Rogue amber restaurant interior',rogueX+dx,1.86,rogueZ-0.31,3.1,2.78,0.035,rogueWarm);
      box('Waterfront Rogue dining booth back',rogueX+dx,0.64,rogueZ-0.37,2.65,0.72,0.09,rogueOak);
      box('Waterfront Rogue sidewall glazed doors',rogueX+dx,1.91,rogueZ-0.48,3.05,2.63,0.045,entranceGlass);
    }
    for(const dx of [-3.36,-1.72,0,1.72,3.36]){
      box('Waterfront Rogue oak door mullion',rogueX+dx,1.77,rogueZ-0.55,0.12,2.97,0.12,rogueOak);
    }
    box('Waterfront Rogue timber header',rogueX,3.18,rogueZ-0.55,7.0,0.55,0.16,rogueBlack);
    const rogueSign=sign('ROGUE KITCHEN & WETBAR',rogueX,3.18,rogueZ-0.65,6.7,0.40,'#f4dfb5','bold 56px Georgia, serif');
    rogueSign.rotation.y=Math.PI;
    for(const dx of [-2.4,2.4]){
      const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.11,10,8),warmLight);
      lamp.name='Waterfront Rogue warm interior pendant';
      lamp.position.set(rogueX+dx,2.72,rogueZ-0.39);
      root.add(lamp);
    }
    // Distinct blue/white transit frontage with simplified service counters.
    const serviceX=25.1,serviceZ=-7.0;
    const serviceBlue=new THREE.MeshBasicMaterial({color:0x163c59});
    box('Waterfront customer service illuminated interior',serviceX,1.79,serviceZ+0.22,6.8,3.58,0.18,daylight);
    box('Waterfront customer service desk',serviceX,0.66,serviceZ+0.40,6.2,1.30,0.16,upperIvory);
    for(const dx of [-1.85,0,1.85]){
      box('Waterfront customer service monitor',serviceX+dx,1.45,serviceZ+0.45,0.60,0.35,0.08,retailDark);
    }
    box('Waterfront customer service glazed frontage',serviceX,1.88,serviceZ+0.58,6.48,2.62,0.045,entranceGlass);
    for(const dx of [-3.24,-1.6,0,1.6,3.24]){
      box('Waterfront customer service dark mullion',serviceX+dx,1.80,serviceZ+0.65,0.10,2.95,0.09,entranceGreen);
    }
    box('Waterfront customer service navy fascia',serviceX,3.16,serviceZ+0.65,6.8,0.48,0.12,serviceBlue);
    sign('TRANSLINK CUSTOMER SERVICE',serviceX,3.16,serviceZ+0.73,6.48,0.39,'#ffffff','bold 56px Arial, sans-serif');
    // Wall signs and framed posters evoke the photo without reusing imagery.
    for(const [x,side,label,color] of [[23.5,1,'HAPPY HOUR',rogueBlack],
      [38,1,'WATERFRONT STATION',serviceBlue],[50.5,1,'TRANSIT INFORMATION',serviceBlue]]){
      const z=-4+side*2.82;
      box('Station East framed wall poster',x,1.96,z,1.60,0.94,0.08,timber);
      box('Station East framed wall poster inset',x,1.96,z-side*0.06,1.46,0.80,0.035,color);
      const poster=sign(label,x,1.96,z-side*0.09,1.42,0.29,'#f3e7ce','bold 48px Arial, sans-serif');
      poster.rotation.y=side>0?Math.PI:0;
    }
    root.userData.rogueSidewallOrientation='right (+Z) when walking from hall toward Station East (+X)';
    root.userData.rogueSidewallBays=[rogueX-1.66,rogueX+1.66];
    root.userData.rogueDoesNotOccupyRearWall=true;
    root.userData.retailOrientation='Starbucks in right rear bay; customer service near hall on corridor left; Rogue on corridor right';
    root.userData.eastCorridorStyle='continuous plaster barrel vault; warm wall sconces; full-width terrazzo';
    root.userData.eastCorridorSurveyed=false;
    // Green-framed glass transom at the outer portal, matching the look of
    // the photographed Station East side entrance rather than a blank wall.
    for (const z of [-5.46,-4.5,-3.5,-2.54]) {
      box('Station East green transom mullion',53.44,4.95,z,
        0.12,1.40,0.075,entranceGreen);
    }
    box('Station East green transom sill',53.45,4.25,-4,
      0.14,0.18,3.90,entranceGreen);
    box('Station East green transom lintel',53.45,5.65,-4,
      0.14,0.18,3.90,entranceGreen);
    box('Station East entrance glazed transom',53.4,4.95,-4,
      0.052,1.40,3.80,entranceGlass);
    for (const z of [-5.54,-2.46]) {
      box('Station East deep green door stile',53.51,2.04,z,
        0.16,3.87,0.12,entranceGreen);
    }
    root.userData.sideEntranceStyle='cream arched arcade, dark green framed glazing';
    // East Station / parking-lot entrance shares the historic hall volume.
    // This is a plausible visual public connector, not a surveyed doorway.
    // No opaque pane spans the passage: visitors may walk in from the lot.
    const sideDoorGlass = new THREE.MeshStandardMaterial({
      color:0x37615e,roughness:0.19,metalness:0.12,
      transparent:true,opacity:0.66,side:THREE.DoubleSide
    });
    for (const dz of [-1.53, 1.53]) {
      box('Station East open leaf glass door', 53.3, 1.91, -4.0 + dz,
        0.10, 3.5, 0.54, sideDoorGlass);
      box('Station East entrance stone jamb', 53.36, 2.04,
        -4.0 + dz * 1.15, 0.3, 4.08, 0.26, stone);
    }
    box('Station East entrance stone header', 53.38, 4.12, -4.0,
      0.38, 0.35, 4.5, stone);
    box('Station East entrance small awning', 54.25, 4.4, -4.0,
      2.45, 0.28, 4.8, stoneShadow);
    const sideLabel = sign('STATION SIDE ACCESS', 53.54, 5.42, -4.0,
      3.7, 0.42, '#f5e5be', 'bold 60px Arial, sans-serif');
    sideLabel.rotation.y = Math.PI / 2;
    box('Station East to Cordova pedestrian connection', 59.05, 0.063, 1.0,
      11.1, 0.125, 14.4, pavement);
    box('Waterfront east entry tactile threshold', 55.7, 0.13, -4.0,
      2.3, 0.055, 3.0, stoneShadow);
    box('Station East access tactile paving edge', 56.9, 0.146, -4.0,
      0.12, 0.014, 3.25, brass);
    for (let i = 0; i < 4; i += 1) {
      box('Station East side path expansion joint ' + i,
        54.2 + i * 2.5, 0.132, 1.0,
        0.035, 0.008, 13.6, stoneShadow);
    }

    // Colonnade: pale Ionic columns and scroll-like capitals.
    const colX = [-24, -17.2, -10.4, -3.5, 3.5, 10.4, 17.2, 24];
    colX.forEach((x, index) => {
      cylinder('Ionic column ' + (index + 1), x, 5.85, 2.25, 0.47, 0.59, 9.5, stone, 18);
      cylinder('Column base', x, 0.92, 2.25, 0.73, 0.78, 0.35, stoneShadow, 18);
      cylinder('Column upper ring', x, 10.56, 2.25, 0.63, 0.56, 0.22, stone, 18);
      box('Ionic capital abacus', x, 10.86, 2.25, 1.62, 0.27, 1.1, stone);
      [-0.58, 0.58].forEach(dx => {
        const volute = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.063, 8, 12), stoneShadow);
        volute.position.set(x + dx, 10.66, 2.86);
        root.add(volute);
      });
    });

    // Incised historic railway name, above the central entrance.
    sign('CANADIAN PACIFIC RAILWAY', 0, 11.58, 2.94, 36, 0.95, '#75634a', '62px Georgia, serif');

    // Upper-storey sash windows / vertical brick rhythm.
    for (let x = -48; x <= 48; x += 4.8) {
      box('Upper window surround', x, 13.58, 0.63, 2.18, 3.24, 0.15, stone);
      box('Upper dark glazing', x, 13.57, 0.72, 1.72, 2.76, 0.06, glass);
      box('Vertical sash mullion', x, 13.56, 0.77, 0.11, 2.72, 0.11, iron);
      box('Upper sash rail', x, 13.3, 0.8, 1.76, 0.1, 0.11, stoneShadow);
      box('Window keystone', x, 15.23, 0.81, 0.37, 0.24, 0.18, stone);
    }
    [-48, -43, -38, -33, 33, 38, 43, 48].forEach(x => archWindow(x, 2.9, 4.3));

    // The Cordova Street doors sit behind modern black domed THE STATION awnings.
    [-7, 0, 7].forEach((x, i) => {
      // The middle portal is physically open; no opaque face spans the
      // entrance at x=0. Outer portals remain reference-led glazing.
      if (i !== 1) {
        box('Portal shadow', x, 2.25, 0.6, 3.45, 4.5, 0.13, iron);
        box('Door glazed pair', x, 1.93, 0.72, 2.55, 3.58, 0.12, glass);
      }
      [-0.68, 0.68].forEach(dx => {
        box('Entry gate glass panel', x + (i === 1 ? Math.sign(dx) * 1.52 : dx),
          1.91, 0.81, 1.14, 3.18, 0.08, glass);
        box('Entry gate stile', x + (i === 1 ? Math.sign(dx) * 1.02 : dx * 0.1), 1.9, 0.9, 0.08, 3.42, 0.12, iron);
        cylinder('Door handle', x + (i === 1 ? Math.sign(dx) * 1.1 : dx + (dx > 0 ? -0.29 : 0.29)), 1.62, 0.96, 0.025, 0.025, 0.28, brass, 8);
      });
      box('Portal transom', x, 3.72, 0.82, 3.2, 0.17, 0.22, stone);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), canopyBlack);
      dome.scale.set(2.04, 0.86, 1.32);
      dome.position.set(x, 4.28, 1.99);
      dome.name = 'Black dome entrance canopy ' + (i + 1);
      root.add(dome);
      box('Canopy street-facing valance', x, 4.17, 3.05, 3.85, 0.46, 0.18, canopyBlack);
      sign('THE STATION', x, 4.19, 3.16, 3.68, 0.34, '#f7f7ec', 'bold 78px Arial, sans-serif');
    });

    // Decorative terra cotta panels and parapet balustrade.
    for (let x = -52; x <= 52; x += 2.6) {
      box('Balustrade post', x, 17.54, 0.12, 0.22, 0.65, 0.28, stone);
      if (Math.abs(x) > 28) box('Street-facing brick pilaster', x, 8.0, 0.25, 0.42, 13.9, 0.4, stoneShadow);
    }
    box('Balustrade coping', 0, 17.96, 0.13, 106.2, 0.16, 0.45, stone);

    // Entrance threshold / flush pedestrian paving. Physical transit fare gates
    // are *inside* the station, not freestanding fences across Cordova Street.
    box('Stone entrance landing', 0, 0.055, 3.9, 49, 0.11, 4.8, pavement);
    box('Cordova station forecourt', 0, 0.038, 11.5, 49, 0.075, 10.3, pavement);
    // The central 49 m slab left the west/east station wings over an empty
    // background after the lot/rail grade pass. Fill ONLY the public frontage
    // close to the building; do not raise the road or bridge the lower alley.
    for (const x of [-39.75, 39.75]) {
      box('Station wing public forecourt paving', x, 0.038, 10.75,
        30.5, 0.075, 11.9, pavement);
    }
    root.userData.stationWingPavingAtStreetGrade = true;
    for (let x = -24; x <= 24; x += 4) {
      box('Forecourt paving joint', x, 0.079, 11.5, 0.038, 0.008, 10.1, stoneShadow);
    }
    for (let z = 8; z <= 16; z += 4) {
      box('Forecourt cross joint', 0, 0.079, z, 48.6, 0.008, 0.04, stoneShadow);
    }
    [-17.2, -3.5, 10.4].forEach(x => box('Landing stone seam', x, 0.12, 4.1, 0.06, 0.012, 4.1, stoneShadow));
    sign('601 WEST CORDOVA', 29.5, 5.15, 0.48, 6.5, 0.49, '#d4c8b2', 'bold 61px Georgia, serif');

    const blueSign = new THREE.MeshStandardMaterial({ color: 0x1256a2, roughness: 0.48 });
    box('Transit wayfinding sign', -28.5, 3.42, 4.1, 1.35, 0.83, 0.16, blueSign);
    sign('T', -28.5, 3.42, 4.24, 0.86, 0.69, '#ffffff', 'bold 90px Arial, sans-serif');
    cylinder('Transit sign pole', -28.5, 1.52, 4.05, 0.06, 0.06, 3.04, iron);

    // Angel of Victory / Winged Victory memorial, 601 West Cordova.
    // City Public Art Registry: artwork 24, east of the front entrance.
    // An original low-poly *interpretation*, not a scan or sculptural replica.
    // Preserve the recognizable iconography: patinated winged angel lifting a
    // fallen soldier, on a granite pedestal with commemorative bronze plaque.
    // The historical memorial is solemn, not an interactive NPC.
    const memorial = new THREE.Group();
    memorial.name = 'Angel of Victory / Coeur de Lion MacCarthy (interpretation)';
    memorial.position.set(40.5, 0, 11.0);
    root.add(memorial);
    const granite = new THREE.MeshStandardMaterial({ color: 0xa5a49f, roughness: 0.94 });
    const graniteEdge = new THREE.MeshStandardMaterial({ color: 0x858680, roughness: 0.95 });
    const patina = new THREE.MeshStandardMaterial({
      color: 0x47776e, roughness: 0.76, metalness: 0.48,
      side: THREE.DoubleSide
    });
    const patinaDeep = new THREE.MeshStandardMaterial({
      color: 0x335f59, roughness: 0.77, metalness: 0.52,
      side: THREE.DoubleSide
    });
    const plaque = new THREE.MeshStandardMaterial({ color: 0x554b37, roughness: 0.68, metalness: 0.58 });
    function monumentBox(name,x,y,z,w,h,d,material){
      const piece = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
      piece.name=name;piece.position.set(x,y,z);memorial.add(piece);
      return piece;
    }
    function monumentSphere(name,x,y,z,r,material,sx,sy,sz){
      const piece = new THREE.Mesh(new THREE.SphereGeometry(r,12,8),material);
      piece.name=name;piece.position.set(x,y,z);
      piece.scale.set(sx||1,sy||1,sz||1);memorial.add(piece);
      return piece;
    }
    function monumentLink(name,a,b,r,material){
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const length=Math.hypot(dx,dy,dz);
      const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r*0.78,r,length,10),material);
      mesh.name=name;
      mesh.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
      // Cylinder's local +Y axis follows the limb via a real quaternion.
      // Older unit-test THREE doubles do not have Quaternion.setFromUnitVectors.
      if(mesh.quaternion&&typeof mesh.quaternion.setFromUnitVectors==='function'){
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),
          new THREE.Vector3(dx/length,dy/length,dz/length));
      }else{
        mesh.rotation.z=-Math.atan2(dx,dy);
      }
      memorial.add(mesh);return mesh;
    }
    monumentBox('Angel of Victory granite base',0,0.38,0,2.7,0.76,2.3,graniteEdge);
    monumentBox('Angel of Victory granite pedestal',0,1.32,0,2.16,1.23,1.79,granite);
    monumentBox('Angel of Victory pedestal upper molding',0,2.01,0,2.5,0.16,2.01,graniteEdge);
    monumentBox('Angel of Victory memorial plaque',0,1.38,0.906,1.55,0.82,0.05,plaque);
    const plaqueText = textTexture(THREE,'1914 - 1918  /  1939 - 1945',{
      font:'bold 45px Georgia, serif',color:'#dfd4b6'
    });
    const plaqueFront=new THREE.Mesh(new THREE.PlaneGeometry(1.43,0.22),
      new THREE.MeshBasicMaterial({map:plaqueText,transparent:true,side:THREE.DoubleSide}));
    plaqueFront.name='Angel of Victory war remembrance dates';
    plaqueFront.position.set(0,1.30,0.945);
    memorial.add(plaqueFront);
    // Bronze figures above the base; about seven feet of figurative sculpture.
    monumentSphere('Angel draped torso',0.05,3.22,-0.05,0.55,patina,0.76,1.42,0.63);
    monumentSphere('Angel head',0.02,4.16,-0.04,0.28,patina,0.82,1.07,0.85);
    monumentSphere('Angel robe folds',0.04,2.58,0.03,0.62,patinaDeep,0.85,0.9,0.8);
    for(const side of [-1,1]){
      const wing=new THREE.Shape();
      wing.moveTo(side*0.20,3.58);
      wing.lineTo(side*0.62,4.26);
      wing.lineTo(side*0.90,4.99);
      wing.lineTo(side*1.08,5.63);
      wing.lineTo(side*1.38,5.34);
      wing.lineTo(side*1.57,4.92);
      wing.lineTo(side*1.48,4.44);
      wing.lineTo(side*1.14,3.95);
      wing.lineTo(side*0.56,3.48);
      const feather=new THREE.Mesh(new THREE.ShapeGeometry(wing),patina);
      feather.name='Angel of Victory raised bronze wing';
      feather.position.z=-0.28;
      memorial.add(feather);
      for(let t=0;t<4;t++){
        monumentLink('Angel of Victory wing feather rib',
          [side*(0.30+t*0.07),3.65,-0.26],
          [side*(1.12+t*0.12),4.70+t*0.20,-0.26],0.026,patinaDeep);
      }
    }
    monumentLink('Angel raised arm',[0.30,3.82,0.02],[0.67,5.08,0.12],0.13,patina);
    monumentSphere('Angel raised hand',0.69,5.14,0.12,0.12,patina);
    monumentLink('Angel supporting arm',[-0.30,3.54,0.20],[-0.88,3.15,0.62],0.14,patina);
    // The carried figure is visibly distinct and horizontal, not a second
    // standing pedestrian or a generic winged trophy.
    monumentSphere('Fallen soldier supported torso',-0.62,3.20,0.58,0.34,
      patinaDeep,1.67,0.69,0.76);
    monumentSphere('Fallen soldier head',-1.30,3.03,0.64,0.22,patinaDeep);
    monumentLink('Fallen soldier lower legs',[-0.12,3.12,0.57],[0.66,2.80,0.60],0.12,patinaDeep);
    monumentLink('Fallen soldier hanging arm',[-0.85,3.06,0.77],[-0.98,2.42,0.92],0.105,patinaDeep);
    memorial.userData.reference = {
      title:'Angel of Victory',artist:'Coeur de Lion MacCarthy',
      source:'https://covapp.vancouver.ca/PublicArtRegistry/ArtworkDetail.aspx?ArtworkId=24',
      installed:'1921 (registry); unveiled 1922 (Veterans Affairs Canada)',
      placement:'east of station front entrance',
      fidelity:'original, approximate procedural interpretation'
    };
    root.userData.memorialIncluded = true;

    root.userData.reference = REFERENCE;
    root.userData.sideEntrance = sideEntranceFor(world);
    return root;
  }

  // Small authored crowd at the exterior doors, using the simulator's existing
  // skeletal sway/stride and waypoint patrol system (no extra AI calls).
  function commutersFor(world) {
    if (!world || !world.spawn) return [];
    const walks = [
      [[-22, 7], [-8, 7], [0, 8]],
      [[-4, 6.8], [5, 6.8], [13, 8.0]],
      [[20, 8.3], [8, 8.3], [-7, 9.2]],
      [[-16, 10.6], [-2, 10.6], [11, 10.6]],
      [[14, 5.8], [6, 6.2], [0, 7.5]],
      [[-9, 8.7], [-18, 8.7], [-25, 7.8]],
      [[-2, 4.9], [-8, 5.8], [-13, 7]],
      [[22, 6.3], [15, 7.5], [6, 7.5]]
    ];
    return walks.map((points, index) => {
      const path = points.map(([x, z]) => toWorld(world, x, z));
      const start = path[index % path.length];
      return {
        id: 'waterfront-commuter-' + index,
        role: 'commuter',
        behavior: 'route_walk',
        dialogId: 'pedestrian_route_tip',
        silhouetteScale: 0.86 + (index % 4) * 0.045,
        interactRadius: 1.8,
        idleSpot: start,
        patrol: path,
        yaw: (index % 2 ? 0.5 : -0.5)
      };
    });
  }

  // Interior crowds use the same deterministic NPC system and idle sway as
  // outdoor commuters, but remain on connected, public pedestrian pathways.
  function interiorCommutersFor(world) {
    if (!world || !world.spawn) return [];
    const paths = [
      [[-7,-5],[-7,-13],[-6,-22],[-8,-27]],
      [[8,-28],[7,-20],[8,-11],[7,-4]],
      [[-3,-26],[-2,-18],[0,-10],[1,-5]],
      [[4,-6],[5,-12],[4,-20],[3,-26]],
      [[-11,-14],[-9,-19],[-10,-24],[-12,-19]],
      [[12,-24],[13,-17],[11,-10],[10,-6]],
      [[-5,-17],[0,-15],[6,-17],[2,-21]],
      [[-9,-9],[-5,-8],[-2,-11],[-6,-13]],
      [[9,-10],[6,-8],[4,-13],[8,-15]],
      [[0,-27],[0,-30.7],[0,-35],[0,-30.7]]
    ];
    const sea=SEA_LINK.length;
    const waiters=[
      [[-32,TRANSFER.expoZ,EXPO_BOTTOM],[-46,TRANSFER.expoZ,EXPO_BOTTOM],[-56,TRANSFER.expoZ,EXPO_BOTTOM]],
      [4,8,12].map(d=>{const p=seaLinkSample(sea+d,-4.3);return [p.x,p.z,TRANSFER.seaTerminalY];}),
      [[-44,TRANSFER.expoZ+1,EXPO_BOTTOM],[-63,TRANSFER.expoZ+1,EXPO_BOTTOM]],
      [5,9,13].map(d=>{const p=seaLinkSample(sea+d,4.3);return [p.x,p.z,TRANSFER.seaTerminalY];})
    ];
    paths.splice(3,0,...waiters);
    return paths.map((route,index) => {
      const patrol=route.map(([x,z,y])=>({...toWorld(world,x,z),...(Number.isFinite(y)?{y}:{})}));
      return {
        id:'waterfront-indoor-commuter-'+index,
        role:'commuter', behavior:'route_walk',
        dialogId:'pedestrian_route_tip',
        silhouetteScale:0.84+(index%4)*0.045,
        interactRadius:1.75, idleSpot:patrol[0], patrol,
        yaw:index%2?0.25:-0.25
      };
    });
  }

  function platformCommutersFor(world) {
    if (!world || !world.spawn) return [];
    // The original illustrative long platform overlaps the rear heritage
    // footprint at its western end; use only the clear east boarding apron.
    const patrols = [
      [[24,-9.3],[29,-9.5],[33,-9.1]],
      [[23,-10.2],[29,-10.0],[33,-10.3]],
      [[14,-9.1],[17,-9.1],[20,-9.1]]
    ];
    return patrols.map((route,index)=>{
      const patrol=route.map(([x,z])=>({x,z:z+TRANSFER.wceShiftZ,y:TRANSFER.wcePlatformY}));
      return {
        id:'waterfront-wce-platform-commuter-'+index,
        role:'commuter',behavior:'route_walk',
        dialogId:'pedestrian_route_tip',
        silhouetteScale:0.87+index*0.03,interactRadius:1.8,
        idleSpot:patrol[0],patrol,yaw:0.4
      };
    });
  }

  function animate(root,seconds){
    const motion=root&&root.userData&&root.userData.expoTrainMotion;
    if(!motion||!Number.isFinite(seconds))return;
    const ease=x=>x*x*(3-2*x);
    motion.trains.forEach((train,index)=>{
      const phase=((seconds+index*24)%motion.cycleSeconds+motion.cycleSeconds)%motion.cycleSeconds;
      let progress=0;
      if(phase<12)progress=ease(phase/12);
      else if(phase<26)progress=1;
      else if(phase<38)progress=1-ease((phase-26)/12);
      train.position.x=motion.tunnelX+(motion.dwellX-motion.tunnelX)*progress;
    });
  }

  window.GastownWaterfrontStation = Object.freeze({
    reference: REFERENCE,
    granvilleSquare: GRANVILLE,
    cordovaBridge: CORDOVA_BRIDGE,
    sinclairBlock: SINCLAIR_BLOCK,
    isOnCordovaBridgeSpan,
    granvilleStreetContextFor,
    granvilleTrolleyPathFor,
    isWalkableCordovaBridge,
    granvillePublicSurfacesFor,
    anchorFor,
    toWorld,
    arrivalYaw,
    arrivalPitch: () => 0.095,
    isWalkableForecourt,
    isWalkableInterior,
    isWalkableWestExitLanding,
    parkingExitFor,
    isAtParkingExit,
    isWalkableWestCoastExpress,
    surfaceYFor,
    transitInterchange: TRANSFER,
    transitLabelFor,
    transitPublicSurfacesFor,
    canMoveTransit,
    sideEntranceFor,
    create,
    animate,
    commutersFor,
    interiorCommutersFor,
    platformCommutersFor
  });
})(window);
