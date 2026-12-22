# Waterfront Station: concourse photo QA, December 20, 2026

## Ninth playtest: Expo hard left and stair-free SeaBus link (December 21)

Suzy's latest walk-through corrects the transfer order. From the Compass
gates, take a hard left for Expo Line; continue a little farther into the
interchange for West Coast Express on the left; continue forward along the
SeaBus passage. The previous pass had the Expo stair on the wrong side
and an unnecessary flight of stairs to the covered overpass.

Public visual references:

- [TransLink Waterfront accessible entrance map](https://www.translink.ca/-/media/translink/documents/schedules-and-maps/skytrain-accessible-entrance-maps/waterfront_station_elevator_map.pdf)
  and [WCE station map](https://infomaps.translink.ca/system_maps/wce_station_maps/waterfront_station.pdf):
  confirm separate public access and the link to the SeaBus terminal. The exact turn order follows user QA, not measured plans.
- [Expo Line platform photo](https://commons.wikimedia.org/wiki/File:Expo_Line_platform_of_Waterfront_station.jpg):
  concrete ceiling and walls, platform markings, fluorescent lights and wayfinding.
- [SeaBus covered walkway photo](https://www.flickr.com/photos/time-to-look/51238018266/):
  glazed bays, reddish steel framing and harbour sightlines.
- [BEST: Walking over the inlet](https://www.best.bc.ca/storiesandnews/walking-over-the-inlet-thank-you-seabus):
  enclosed pedestrian walkway and waiting for the boarding doors; describes a separate escalator/elevator descent at the real terminal.
- [TransLink SeaBus](https://www.translink.ca/schedules-and-maps/seabus):
  the passenger ferry connects Waterfront with Lonsdale Quay.

The simulator now has a continuous gently declining, glazed SeaBus
overpass, a walkable waiting room with benches and two marked boarding
bays, and a visible docked catamaran that departs, waits offstage and
returns. The left Expo stair connects to a fully walkable fictional
underground island platform with two tracks, concrete finishes, yellow
edges, route signs, lighting, waiting commuters and two short train
consists arriving, dwelling and departing on staggered loops.

For clearance, the illustrative WCE apron and tracks shift north and
lower in the authored game scene. The terminal descent is compressed
into the ramp rather than reproducing the actual escalator/elevator
arrangement; all dimensions, train lengths, signs, grades and vessel
timing are game-scale interpretations. No live schedules, fare
collection, boarding, tunnel travel, survey or precise facility plan.
The Canada Line is not part of this pass. No third-party photos are
embedded.

QA: regression tests sample forward and reverse routes with prior player
height, check ramp pitch against walking height, verify track exclusion
and parking-exit height guards, ensure SeaBus clearance over WCE
structures, and exercise both animation dwell/departure/return cycles.
Manual browser playtesting is still required to confirm camera
clearance, visual appearance and frame rate.

## Eighth playtest: paid interchange (December 21; superseded above)

User QA identified the shared transit entrance incorrectly leading
straight to the West Coast Express platform without the public transfer
junction. Use the player's harbour-facing orientation: WCE obliquely
left, SeaBus forward to its covered overpass, Expo Line sharply right
and downstairs.

References:
- [TransLink Waterfront accessible entrance map](https://www.translink.ca/-/media/translink/documents/schedules-and-maps/skytrain-accessible-entrance-maps/waterfront_station_elevator_map.pdf):
  shared station entrance and separate public access routes.
- [TransLink WCE Waterfront station map](https://infomaps.translink.ca/system_maps/wce_station_maps/waterfront_station.pdf):
  public station, railway and SeaBus terminal context.
- [TransLink Buzzer station explorer](https://buzzer.translink.ca/2015/03/skytrain-explorer-waterfront-station/):
  historic central arch and station circulation.
- [SeaBus covered walkway photograph](https://www.flickr.com/photos/time-to-look/51238018266/):
  reference for the repeated covered pedestrian bridge bays over the railway.

Implementation: six housing assemblies define five clear gate aisles,
with parked glass wings, Compass readers and status panels. Walk into a
lit paid concourse; the oblique left stairs descend to the existing WCE
apron, straight ahead stairs reach a glazed bridge above the railway
and connect to the existing south SeaBus terminal approach, and right
stairs lead to a blue-tiled lower Expo entrance. The old disconnected
decorative bridge is removed, and the WCE canopy is relocated outside
the transfer paths. Walking heights, minimap surfaces, return routes
and level transitions share the authored geometry; the lower platform
remains distinct from the bridge above. Repeated bridge pieces are
instanced to reduce WebGL draw calls.

The dimensions, bends, stair count, terminal elevation, architectural
details and fare-gate operation are approximations, not survey or
accessibility directions. The gates are open in-game for exploration;
there is no fare collection, live service tracking, ferry boarding or
complete underground Expo platform yet. The separate Canada Line
entrance is outside this pass. Verify visual fidelity and camera
clearance in the deployed browser, especially when turning at the gate
bank and making the return journey.

## Seventh playtest: three viewpoints from the Cordova crossing

Suzy's follow-up captures showed tracks visually intruding into the
station frontage, Cordova ending in the inlet, and Granville ending in
empty sky beyond Hastings. The existing bridge and west stair walkable
bounds are deliberately unchanged.

### References

- [TransLink, Waterfront Station Explorer](https://buzzer.translink.ca/2015/03/skytrain-explorer-waterfront-station/):
  the public west-door connection and pedestrian bridge.
- [Waterfront Station, photograph from Granville and Cordova](https://transcendwebs.com/2021/01/gingerbread-2020-waterfront-station/):
  masonry and window rhythm viewed from the west.
- [Colliers, 250 Howe](https://www.collierscanada.com/en-ca/properties/full-floor-of-recently-renovated-office-space-available-for-sublease/can-3rd-floor-250-howe-street-vancouver-british-columbia-canada/can2010656):
  office building on the northeast corner of Howe and Cordova.
- [Cadillac Fairview, Waterfront Centre site plan and building](https://assets.cadillacfairview.com/m/75f86ae30b8c8473/original/Suite-250-200-Burrard-Suite-Sheet.pdf#page=2):
  the 21-storey 200 Burrard office tower and connection to Fairmont Waterfront.
- [VPL heritage register, Bank of Commerce](https://localhistory.vpl.ca/link/buildings1123):
  1908, 698 West Hastings; [Vancouver Heritage Foundation, Birks clock](https://www.heritagesitefinder.ca/location/birks-clock-vancouver-bc):
  Historic street clock now at the Hastings/Granville corner.
- [KPF, 320 Granville](https://www.kpf.com/project/320-granville):
  curved glazed office tower; lobby massing instead of solid gray frontage.
- [TransLink route 10 timetable and map, effective January 5, 2026](https://infomaps.translink.ca/Public_Timetables/213/tt010.pdf):
  northbound Granville to Cordova to Richards, with a late-weekend Seymour diversion.
  Scene traffic is illustrative daytime service, not live vehicle tracking.

### Implementation

- Continue Cordova west through Howe to Burrard, add continuous sidewalks,
  commercial block foundations and recognizable green-glazed office/hotel
  massing; continue Granville through Hastings toward Pender with the
  Bank of Commerce corner and Birks street clock.
- Add the station's west return ashlar bands, dark arched sash windows,
  pilasters and a continuous podium retaining face. Move the illustrative
  WCE west approach to the harbour side of the station so the tracks no
  longer run into Cordova; preserve eastern boarding access and train animation.
- Add continuous twin contact wires and span supports, plus two illustrated
  Route 10 electric trolleybuses traveling northbound up the game-scale
  alignment and turning east onto Cordova. The existing Route 3 and Water
  Street traffic remain independent; this is not a timetable or traffic solver.
- Give 320 Granville a glass lobby and Royal Bank Tower all-elevation
  stepped stone/window detailing; fix the duplicated compass label function.
- New street areas beyond the previously walkable bridge/sidewalk remain
  scenic context, and minimap footprints match the original blockouts.
  Heights, architectural bays, intersection grades and railway alignments
  are approximate; the geographic references are not a measured digital twin.
  All exterior textures are original procedural artwork.

### Verification

- 48 Gastown Node tests: bridge continuity, retained walk bounds, west
  window clearance, street surface extent, matching context polygons,
  trolley route/direction/grade/wire geometry, rail approach outside Cordova,
  existing hall and WCE access. No live WebGL walkthrough in this pass.
- QA after release: from the bridge face east along Cordova, west toward
  Howe/Burrard, then south along Granville. Watch the #10 trolleybus turn
  onto Cordova; check the wire contact on the bend, the station skin,
  WCE apron, skyline massing, and Mac frame rate. Flag any remaining sightline
  inaccuracies for a follow-up photo-led pass.

## Sixth playtest: Cordova span and Sinclair Centre streetwall

The previous model made the raised sidewalk look like a long viaduct
through empty space. The pedestrian crossing spans West Cordova only;
the continuation along the west side of Granville is a raised sidewalk
against Sinclair Centre, and Granville rises to the Hastings intersection.

- [City of Vancouver, Sinclair Centre heritage site plan (2015)](https://council.vancouver.ca/20150513/documents/cfsc3presentation.pdf#page=4):
  the full block is four connected heritage buildings, with the 1937 Federal
  Building at Cordova/Granville, the former Main Post Office and its clock
  tower at Hastings/Granville, the Winch Building at Hastings/Howe and the
  Customs Examining Warehouse at Cordova/Howe. The glazed atrium connects them.
- [City of Vancouver, Granville extension study](https://bids.vancouver.ca/bidopp/RFP/documents/Appendix6-GranvilleExtensionREPORT.pdf#page=4):
  the existing raised sidewalk on the west side of Granville and the street's
  rising grade. The proposal in this historical report is not represented as built.
- [Sinclair Centre history](https://www.sinclaircentre.com/?page_id=14):
  the 1910 post office clock tower and four heritage buildings.
- The [2016 Granville street views](https://www.straight.com/news/658516/christina-demarco-what-about-northern-end-granville-street)
  and [2018 overpass photographs](https://viewpointvancouver.ca/2018/12/14/the-1970s-are-coming-down-parkade-division-9/)
  inform the concrete sidewalk and street context.

In the station's local frame, the bridge is approximately 30 m long, over
the game-scale 18 m Cordova roadway plus abutments; the separate sidewalk
continues alongside the streetwall to the Hastings corner. Sidewalk
retaining wall, uphill roadway, ground fill, crosswalk markings, traffic
signals and ordinary curbside wayfinding replace the empty gap and overhead
game gate. A modest corner sidewalk connects to the rising street grade.
The minimap shows the actual crossing separately from the building-backed
walk and distinguishes the bridge from Sinclair Centre in the HUD.

Four distinct procedural stone facades, seven Federal Building storeys,
masonry window rows, cornices, mansard roofs, glass atrium, and a four-faced
clock with dials replace the single blank box. The clock tower is at the
Hastings end. Textures are drawn in code (no downloaded photos, no new
dependencies). The block footprint, individual heights, grades, abutments
and exact ornament are illustrative estimates grounded in the plan, not
surveyed or photogrammetric. The street network is scenic; the public
pedestrian connection to the Hastings corner is walkable.

Verification: 46 passing local Node regression tests, covering the short
span, continuous footing, rail edge, building exclusion, rising street,
four heritage quadrants, tower placement, and unchanged WCE/Station
walkability. Manual browser QA: walk from the west stairs to the Cordova
span, walk along the Federal Building and atrium toward Hastings, look
back at the plaza and inspect the street from the bridge. Confirm street
continuity, clock silhouette, camera clearance and Mac performance.
No live WebGL screenshot was rendered locally.

## Fifth playtest: Cordova pedestrian bridge to Granville

The west stair exit now continues from the raised Granville Square podium
toward the city on the elevated west-side pedestrian walkway. The City of
Vancouver's [320 Granville development permit report, p. 9](https://vancouver.ca/files/cov/committees/dpb-report-320-granville-dp-2016-00666.pdf#page=9)
identifies the Cordova bridge and the overpass connection with Sinclair
Centre. A [2006 waterfront study](https://council.vancouver.ca/20060418/documents/p1.pdf#page=5)
documents the plaza's original elevated grade; the [2016 street photo
and description](https://www.straight.com/news/658516/christina-demarco-what-about-northern-end-granville-street)
places the pedestrian walkway on the west side of Granville Street.
[2018 street photography](https://viewpointvancouver.ca/2018/12/14/the-1970s-are-coming-down-parkade-division-9/)
shows the concrete overpass in its urban context.

- Open a six-metre game-scale mouth in the existing plaza parapet. Concrete
  deck, railings, supports and paving joints cross Cordova with no intervening
  collision or teleport. The raised pedestrian approach meets a short
  public sidewalk beside Sinclair Centre as Granville's street grade rises.
- Draw the adjoining roadway, curbs and uphill street grade as authored
  context; the wider road network and Hastings beyond this landing are
  not yet playable. Bridge width, location, railings and grades are
  illustrative rather than surveyed; no proposal is represented as built.
- Keep the existing 4.48 m game elevation and private tower exclusion.
  Show the new public surface on the minimap and identify the walkway in
  the landmark HUD. Test continuous footing, mouth clearance, edge bounds,
  grade continuity and preservation of the existing station/WCE routes.
- Homepage portal has one dark gradient palette with readable mint and
  pink text in normal, hover and keyboard focus states. No extra requests
  or scripts for the latest release note.

### Gastown release checklist

Every player-facing Gastown release PR updates the three fields in
`parts/home-gastown-spotlight.php`: Vancouver-local release date, actual
GitHub PR number (fill after creation), and one short, wry, concrete line.
Verify the date and PR hyperlink before merging. The homepage shows only
the latest dispatch; the PR history preserves older ones. Run the
Gastown tests and check the portal at desktop and narrow widths. Manual
playtest: exit west, turn cityward, cross to the Granville sidewalk,
turn around and return to the concourse, and check the minimap.

## Fourth playtest: west stair clearance and Granville Square

Suzy's screenshots show a freestanding WCE west boarding roof and its maroon
supports actually intersecting the separate rotated west wing. The old
outdoor return steps also descended into an illustrative railway apron,
rather than the elevated public plaza beside 200 Granville.

### References

- [SEABC, Granville Square structural guide](https://www.seabc.ca/wordpress/files/notable_structures/Vancouver_Notable_Structures_IABSE_SEABC_2017.pdf#page=10):
  the reinforced concrete tower and podium plaza were constructed above
  active railway tracks; published landmark point 49.28673, -123.11239.
- [Cadillac Fairview's current Granville Square brochure](https://assets.cadillacfairview.com/m/2d0439811405d2b7/original/2820-200-Granville-Suite-Sheet.pdf#page=2):
  28 office floors, landscaped plaza and water feature; exterior photo
  informs the modern glass canopy, concrete grid and street-number signage.
- [Downtown Van public art strategy, p. 75](https://www.dtvan.ca/wp-content/uploads/2025/04/DowntownVanPAS_2025_Public_FINAL_REV01.pdf#page=75):
  public plaza and current entrance photo.
- [Vancouver As It Was, western wing staircase](https://vanasitwas.wordpress.com/2018/03/29/re-inventing-cpr-waterfront-station/):
  the west doorway rose above Cordova grade around the Project 200 era.
- [Daily Hive, October 2016](https://dailyhive.com/vancouver/vancouver-sun-province-east-vancouver-office):
  the Vancouver Sun and Province were leaving 200 Granville for East Vancouver.

### Changes and QA

- Remove the west WCE canopy, both fascia beams and associated posts, not
  just their collision. The eastern shelter, rail routes and train remain.
- Extend the existing authored stair flight to 28 shallow treads (4.48 m
  elevation) so the new podium slab clears the modeled WCE coach roofs.
  Preserve the vaulted passage and brass rails; adjust jamb and sconce heights.
- Continue into an L-shaped raised terrace with paving joints, parapets,
  circular tree planters, reflecting pool and a walkable approach to 200
  Granville. The obsolete return stair onto the tracks has been removed;
  return to Cordova through the station. The tower/lobby itself is scenic.
- Reposition the existing single Granville landmark to the structural
  reference point (not the old address pin), orient to the station frame,
  add a full 28-storey concrete-and-glass grid, modern glazed entrance and
  canopy, number sign and rooftop harbour-control volume. No legacy tenant
  branding or exact lease claims. Dimensions, approach shape, landscaping,
  support structures and heights are approximate game geometry, not survey.
- Keep the public station, adjoining plaza, and private tower's footprint
  distinct in walk bounds; prevent a plaza boundary from snapping the
  player back to Cordova or allowing a shortcut into the train yard.
- Verify all four modified JavaScript files parse and
  `node --test __tests__/gastown-waterfront*.test.js` passes 32 tests,
  including a cross-model world-coordinate avatar clearance test (WCE
  geometry and coach roofs), plaza height/continuity, tower uniqueness,
  reference point and blocked private footprint. All seven skyline landmark
  regression tests also pass (39 total). Manual browser QA remains
  required: walk up the stairs, continue onto the public plaza, approach the
  tower, turn around and return down the stairs; check camera and train
  clearance, glazing, railings and performance.

## Third playtest: central transit entrance, Starbucks and west stairs

This supersedes the second playtest's shop positions and left-arcade WCE
routing. From the main hall facing the rear arches, the left arch keeps the
existing illustrative Station East parking exit, the **center** arch becomes
a wider shared SkyTrain / SeaBus / WCE entrance, and the **right** glazed bay
becomes Starbucks. At the east hall connector, the Customer Service Centre
remains on the left but moves toward the hall mouth (local x=25.1); Rogue
remains on the right (x=29.8). These are procedural scene coordinates.

### Research

- [TransLink, 2022 Customer Service Centre announcement](https://www.translink.ca/news/2022/september/translink%20opens%20customer%20service%20centre%20at%20waterfront%20station) confirms the customer service centre is next to Starbucks off the Cordova entrance.
- [TransLink, station entrance locations](https://www.translink.ca/-/media/translink/documents/schedules-and-maps/skytrain-accessible-entrance-maps/waterfront_station_elevator_map.pdf) confirms the historic station provides access to SkyTrain, SeaBus and West Coast Express. [Station guide](https://thecanadaline.com/station-guides/waterfront/) notes that a Canada Line branch is reached to the left upon entering from Cordova.
- [Vancouver As It Was, 2018 west-wing staircase photo and history](https://vanasitwas.wordpress.com/2018/03/29/re-inventing-cpr-waterfront-station/) describes the raised west entrance and shows the view down the vaulted, railed interior passage back toward the concourse.
- Suzy's December 20 playtest screenshot fixes the relative rear-bay
  placement and proximity of the office to the cafe; no measured leasing
  plan establishes the model's exact proportions.

### Implementation

- Remove the opaque former center shopfront and rear backing; enlarge the
  center arch, add mode wayfinding and a continuous floor to the existing
  playable WCE ramp. Remove the obsolete behind-shop shortcut. SkyTrain
  and SeaBus are represented at the shared entrance but full onward tunnels,
  platforms and transit operations are not modeled.
- Move the complete Starbucks scenic frontage to the former window bay
  and remove the placeholder glazing. Move the service frontage toward the
  east corridor mouth, preserving the unobstructed walking lane and Rogue.
- Cut an opening in the west wing opposite the east connector, add original
  cream barrel vault and arches, an 18-tread ascending stone stair, brass
  handrails, lighting and an elevated outdoor exit. The short descending
  return to the existing flat game forecourt is an explicitly authored,
  approximate connection rather than a recreation of Granville Square.
- Share tread heights between mesh generation and ground height logic, so
  the avatar can climb, exit and return without a teleport or flight mode.
  Update indoor guidance; do not change the station anchor or outdoor map.

### Validation

- Node syntax checks for both changed scripts; 30/30 Waterfront regression
  tests including sign order, direct center path, no legacy shortcut,
  tread/ground height consistency, and continuous exit/return boundaries.
- Real Three.js r160 isolated scene rays: 777 checks, 0 failures, covering
  sign sightlines, stair treads, open central and west passages, ceilings
  and flooring. This is not a live rendered screenshot or walkthrough.
- Manual QA: start in the historic hall, verify the open center arch and
  right cafe, check customer service on the left of the east connector,
  return to the hall and climb the west steps, exit and walk back. Verify
  visual scale and camera clearance. Exact geometry, furnishing, and
  elevated outdoor landing shape remain approximate.

## Second playtest (historical; retail and WCE routing superseded above)


### Station East corridor correction

Suzy's follow-up screenshots showed Rogue to the left of the corridor mouth,
the customer service centre still in the main hall, and a dark, blocky
connector with visible brick above the ceiling and gaps beside the floor.

### Evidence and authored orientation

- [5050 Travelog, Waterfront Station photographs in lens review](https://www.5050travelog.com/camera-and-lens-reviews/sigma-17-40mm-f18-dc-art-review-fujifilm): the interior corridor image shows a high curved ceiling, repeating arches, polished floor, wall-mounted lights, restaurant signage and a bright termination.
- [TransLink, photos of the Customer Service Centre](https://buzzer.translink.ca/2022/09/photos-translink-customer-service-centre-waterfront-station/): contemporary glazed service frontage and counter appearance; this source does not supply a measured corridor plan.
- [Waterfront Station visitor photographs](https://www.tripadvisor.co.uk/Attraction_Review-g154943-d10117951-Reviews-Waterfront_Station-Vancouver_British_Columbia.html): timber-framed Rogue frontage and warm restaurant lighting.
- The user's on-site familiarity is the controlling source for **which side of the corridor** the shops belong on, superseding the earlier interpretation below. Facing from the main hall toward the Station East side entrance (local +X), Rogue now sits at x=29.8 on the right (+Z), and customer service at x=43.7 on the left (-Z). These are scene coordinates, not published building measurements. Starbucks remains in the previously accepted hall bay.

### Changes

- Replace the low rectangular liner and clipped torus arches with a continuous cream plaster barrel vault, spaced transverse ribs, spring-line and dado moldings, warm sconces, and a genuinely open curved hall portal. The brick header underside is above the vault backing.
- Extend the terrazzo walkway to the walls, add subtle joints and perimeter inlay, and meet the existing exterior landing without overlapping floor faces.
- Build one continuous timber-and-glass Rogue frontage with amber dining cues and one clearly signed modern blue-and-white customer service frontage farther along the opposite wall. Remove the previous duplicate/misplaced shopfronts, reinstate the main hall windows, and restore the vacated bay as neutral glazed joinery.
- Preserve the existing traversable public corridor, rear exit, WCE transition, exterior footprint and geographic anchor. Storefronts remain shallow non-enterable scenic geometry, not fully modeled commercial interiors or a survey.

### Verification

- `node --check js/gastown-waterfront-station.js`
- `node --test __tests__/gastown-waterfront*.test.js`: 28 passing tests, including direction, sign count/facing, vault/header separation, full-width floor, exterior join and walkability.
- Real Three.js r160 scene assembly using an external temporary test harness: 645 sampled rays, all passed after excluding intentional architectural footings on the outer edges from floor-surface failures. Verified no exposed brick above the sampled passage, covered floor, direct sightlines to both shop signs, and unobstructed central lane sightlines. This is a geometry check, not a rendered walkthrough.
- Manual QA after merge/deploy: enter the corridor from the main hall; verify Rogue on the right and customer service farther down on the left; look up at the arches; turn back toward the heritage hall; exit and return without clipping. Confirm normal lighting, third-person camera clearance and performance on the Mac. No exact dimensions, lighting fixtures or shop furnishings have been verified by a survey. No reference photographs are embedded in the scene.

## First playtest (historical; retail orientation superseded above)


Suzy's simulator captures show an exposed masonry ceiling, isolated cream wall panels over red brick, oversize black display blocks and Starbucks on the same sidewall as Rogue. This follow-up replaces the conflicting interior layers rather than adding another layer of decoration.

## Reference and orientation

- [TransLink, Customer Service Centre announcement (2022)](https://buzzer.translink.ca/?p=69647): states that the centre is on Waterfront Station's northeast side, directly to the right of Starbucks.
- [TransLink, photo tour of the customer service centre](https://buzzer.translink.ca/2022/09/photos-translink-customer-service-centre-waterfront-station/): modern glazed service counter in the heritage hall.
- [Daily Hive, 2022 opening photographs](https://dailyhive.com/vancouver/translink-customer-service-centre-waterfront-station-vancouver): corroborates the neighbouring shop/service relationship.
- [Cadillac Fairview, The Station property brochure](https://assets.cadillacfairview.com/m/2339454eb0616283/original/Suite-100-601-W-Cordova-Suite-Sheet.pdf#page=2): wide hall, polished floor, classical columns, coffers, tall windows.
- [SEABC, Notable Structures, Waterfront Station](https://www.seabc.ca/wordpress/files/notable_structures/Vancouver_Notable_Structures_IABSE_SEABC_2017.pdf#page=23): heritage ceiling, terrazzo and steel-frame building.
- [VanCurious, Waterfront Station](https://vancurious.ca/waterfront-station): two opposed clocks, mosaic floor and Adelaide Langford landscape paintings above the cornice.
- [Starbucks Canada, international store history](https://stories.starbucks.ca/about-starbucks-canada/): first international store opened here in 1987.

The authored station's civic anchor yaw is approximately -45 degrees. Local -Z points northeast from the Cordova frontage; local +X is the separately authored Rogue sidewall. Put Starbucks and the Customer Service Centre in neighbouring scenic bays on the northeast return wall, with customer service at local x=+12 to the right of Starbucks (x=0) when facing that wall from inside the hall. This follows TransLink's documented directional relationship, not a verified measured leasing plan. Retain the previous user-QA placement of Rogue on the +X wall and its two arches. No claim is made that the exact lease boundaries, doorway counts, dimensions or furniture match the real building.

## Implementation

- Lower a continuous plaster ceiling below the physical brick shell underside (14.30 m). One grid of stepped coffers and aligned brighter recesses replaces the two intersecting grids and oversized glazing.
- Continuous interior plaster liners and a Cordova-end liner mask the raw brick while preserving the public east opening. Deep sash reveals, toned glazing, Ionic capitals, cornices, original painted landscape panels and opposing clock faces provide architectural contrast.
- Reduce the floor's high-contrast pink lines to perimeter mosaic borders and quieter tile joints; improve simulated terrazzo, pendant detailing and the visible end arches.
- Replace the blank centre/right rear infill with framed, glazed, non-enterable coffee and service façades; remove the two oversized black display blocks. Coffee counters, lettering, menu boards and service desks are original simplified meshes, not third-party photos or scanned textures.
- Keep the same outdoor exterior, civic anchor, Station East entry, left exit vestibule and existing illustrated WCE spur/ramp, all walkable bounds, weather handling and NPC routes. This is a game scene, not a surveyed digital twin or transit wayfinding guide.

## Verification

- `node --check js/gastown-waterfront-station.js`
- `node --test __tests__/gastown-waterfront-*.test.js`: 27 passing, including scene geometry, orientation in the actual civic frame, backing depth, coffer coverage, west/east lining continuity, entry clearance, the existing WCE/parking transitions, outdoor silhouette, and NPC routes.
- Isolated real Three.js r160 scene assembly (using the same major/minor release as the WordPress runtime), with 396 sampled rays: no exposed brick on ceiling and tested sidewall surfaces; direct interior sightlines hit the Starbucks, customer service and Rogue sign meshes. This is geometry/raycast QA, not a screenshot inspection. No bundled dependency or reference photos were added.
- Full live WebGL walkthrough still required: enter from Cordova, turn toward Starbucks and customer service, inspect both side walls and ceiling, approach Station East, walk the existing WCE route and return. Check appearance, camera occlusion and performance on Suzy's Mac. Local headless Chromium was unavailable, so no visual framebuffer screenshots were generated.

