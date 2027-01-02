# What I Carried — V4 physical performance

## Director feedback

V3 establishes the connected character and changing looks but the performer
mostly stands with symmetric, outward hands; the camera supplies the motion.
Move her through the world's space instead. Preserve the prior identity
references and cinematic treatment. Don't mistake the production rig for the
final character or the scenery models for photographic Vancouver.

## Changed

- Twelve independently paced movement beats in seconds/metres, alternating
  left/right step events and continuous endpoints at every monthly cut.
- Each planted ankle is fixed in world space until lift; the swing path
  clears the surface, eases at touch-down, and has separate shoe orientation.
  Two-bone analytical IK bends the knees toward the direction of travel.
- Pelvis translates and transfers weight; spine and shoulder counter-motion
  oppose the gait; chapter gestures emerge as the character slows/stops.
  The December finale uses two additional planted-foot turning steps to return
  toward the audience rather than ending in profile or snapping the rig.
  Arms are no longer held out in a symmetric mannequin pose.
- Camera carries the original two uninterrupted world-space orbits but follows
  the moving subject and holds a wider full-body frame during footfall QA.
- Corrected procedural floor-contact coordinates, individual foot contact
  patches, and shoe sole coverage; added material contrast and brick pattern.
- Same connected base mesh, existing photographic references, chapter ordering,
  16fps / 5s controls and Wan VACE workflow; no model/provider substitution.

## Review

Run the updated command in PRODUCTION.md. Then:

```sh
python -m unittest test_physical_performance test_open_weight test_film_production
python open_weight/qa_motion.py --controls /private/v4/controls --render-log /private/v4/render.log
python open_weight/blocking_review.py --beauty /private/v4/beauty \
  --output /private/v4/What-I-Carried-2026-physical-performance-QA-v4.mp4 --physical-qa
```

The geometry review is a silent native 16fps 60s sequence, not Wan footage.
Watch the ankles relative to the surface; forward movement must come from
actual body translation, not just an orbit. Check the start/end of each
chapter, side profiles, hip and knee movement, eye direction, and set/camera
collisions. A residual warning from the actual Blender IK indicates a missed
ankle target above 25mm; numerical contact invariants are not proof of
natural-looking acting.

## Remaining artistic blockers

The gait is hand-authored, not measured human mocap; turns, finger articulation,
garment dynamics, character likeness, realistic props/architecture, hair and
natural expressions still need dedicated polish. Some gestures remain
generic, and cuts are intentionally clean for Wan bridge conditioning, not
seamless neural morphs. Do not promote the proxy to the final film. Run the
existing multi-reference CUDA Wan queue with the newly rendered depth,
silhouettes and camera controls, then QA for likeness and actual temporal
quality before approving the final movie.
