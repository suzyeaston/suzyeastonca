# Waterfront Station: concourse photo QA, December 20, 2026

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

