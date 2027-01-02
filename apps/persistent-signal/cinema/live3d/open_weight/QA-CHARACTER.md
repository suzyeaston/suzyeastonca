# What I Carried — heroine surface repair, director QA

The director rejected the v2 character from January, April, May, November
and December screenshots. This is a valid rejection of the **renderer**,
not the subject's appearance. Previous v2 frames are retained for comparison.

## Repairs

* Physical iris and pupil surfaces now sit **in front** of the sclera.
  Previously the pupil was inside the globe, making the eyes appear white.
  Muted iris, dark pupils and fitted brow/acetate details use the stable
  anatomical head; no photo cutout or floating face.
* Continuous sculpted crown and layered side/back hair surface cover the
  scalp and follow the head through the orbit. Broad curved fringe, softer
  outlines and month-specific root/tip colors use the same geometry.
* Continuous per-vertex rest-space garment coordinates replace material
  selection by triangle. Hand weights override garment stations so curled
  thumbs and fingers stay skin-colored; overlapping upper and lower garment
  coverage removes the skin stripe at the waist. No raw photo projection
  is enabled in the clean render.
* Softer shoulder cloth, neutral rest arm positions, subtle finger curl,
  animated eyelid closure and changing corner-of-mouth smile. This is
  authored rig motion, not facial motion capture or exact human anatomy.
* Character QA at native 360×640, three samples, with 720×1280 display
  scaling. The playback upscale adds no new native detail. Practical
  shutters are intentionally off in this cut so Suzy can scrutinize the
  character and the clean depth controls can go directly to Wan.

## Reality check

Even after repair, the physical proxy is stylized, not a recognizable
finished likeness. Facial expression, hair dynamics, human proportions,
contact with props, architectural detail, realistic materials and seamless
generated environment transformations remain open artistic issues.
The next production step must use real Wan inference with the permanent
identity and chapter photos. A CPU-only geometry render cannot establish
an acceptable final visual identity. No private photos/paths are committed.

The previous rendered film duration, 960 frames, physical two-orbit camera,
12 monthly chapters and 11 future transition shots are preserved.
