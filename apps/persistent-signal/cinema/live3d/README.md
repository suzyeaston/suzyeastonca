# What I Carried — experimental 3D motion lab

A separate technical proof for the 2026 retrospective. Instead of a cut-out or a
warped image, it uses a weighted anatomical mesh, articulated arms, head and
hair, a perspective camera that travels all the way around the actor, and
independent moving props/environment. The waterfront is an original stylized
set, not a geographically surveyed reconstruction. This is **not** a completed
12-month film, a scan of Suzy, or a replacement for the Gastown player avatar.

## Generate the generic actor (local)

The MakeHuman base geometry and skin weights are CC0. Download the upstream
files from the MakeHuman community repository (these are not personal photos):

- https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj
- https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/rigs/default_weights.mhw

From this directory:

```sh
curl -L https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/3dobjs/base.obj -o /tmp/base.obj
curl -L https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/rigs/default_weights.mhw -o /tmp/default_weights.mhw
python3 -m venv .venv
. .venv/bin/activate
pip install numpy
python build_actor.py /tmp/base.obj /tmp/default_weights.mhw actor.json
python test_actor.py actor.json
```

## Preview in a browser

From the repository root, use `python3 -m http.server 8000 --directory apps/persistent-signal`.
Open http://localhost:8000/cinema/live3d/ . The browser implementation reuses
the film's camera orbit helper; it is separate from the Gastown gameplay. It
requires WebGL and the generated local actor JSON. It was syntax checked, but
could not be visually tested in the local environment because Chromium was
unavailable.

## Offline export

The Blender path builds a rig and original geometric set independently of the
web renderer. It is intended for quick silent motion experiments:

```sh
blender -b -t 6 --python render_blender.py -- --actor actor.json --output frames --frames 144 --fps 12 --size 360 --samples 12
ffmpeg -framerate 12 -i frames/frame-%05d.png -vf 'hqdn3d=4:3:6:4,scale=540:960:flags=lanczos,fps=24' -c:v libx264 -crf 19 -pix_fmt yuv420p -movflags +faststart -an motion.mp4
```

For four-angle checks use `--preview`. An optional `--portrait portrait-private.webp`
adds a crude front color projection to the mesh; it does not reconstruct the
person's actual geometry and is not a verified likeness. The browser optionally
uses a local portrait image as well. **Never check in personal photographs, source
message archives, or private film exports.** These are deliberately excluded
from the reusable code. Audio is omitted to allow an independent soundtrack.

Next work: commission/sculpt a real personalized head; design twelve distinct
wardrobe/look variants; choreograph grounded movement; build researched location
sets and matched transitions. Validate WebGL on a supported browser and integrate
the film's camera with the simulator before replacing the game avatar.

## Character appearance (offline prototype)

Create a local `look-private.json` with base grooming and wardrobe controls
and explicitly authored month overrides. Use `look.example.json` for schema
guidance only: it is generic sample data, not a verified personal timeline.
Missing months are rejected rather than silently copying another look.
Color channels are linear RGB, with hair length and wave amplitude in metres.

```sh
python -m unittest test_look_profiles.py
blender -b -t 6 --python render_blender.py -- --actor actor.json --look-profile look.example.json --month 12 --output renders --preview
```

The existing no-profile render remains available. The new profile controls
are currently Blender-only; the browser player and Gastown integration are
follow-up work. Geometry stays generic and face likeness needs its own
approved sculpt or photo-based calibration; this is not a personal 3D scan.
Keep dated private look files, photos and output renders local.

## Portrait and camera QA (iteration 2)

The original motion proof correctly orbited a volumetric actor but the generic
face, long cord-like hair, clipped checkered strap, rigid hand gesture and
washed-out lighting needed correction. The new opt-in path adds conservative
sculpt parameters, artist-aligned locally sampled portrait color, layered
closed-mesh hair ribbons, continuously fitted straps, a smaller hand gesture,
and a deterministic close-to-wide-to-close camera rail.

Create a local `portrait-fit-private.json` from the generic
`portrait-fit.example.json`. Artist coordinates are normalized from the top
left of the corresponding authorized image; **do not** copy the generic
sample's point positions to a different photograph. The image and calibration
are never required for a generic render. They must remain local; this is
a texture and bounded geometry adjustment, not a photogrammetric reconstruction.

```sh
python -m unittest test_look_profiles.py test_portrait_fit.py test_shot_rail.py
python test_actor.py actor.json
blender -b -t 6 --python render_blender.py -- --actor actor.json \
  --look-profile look-private.json --month 04 \
  --portrait portrait-private.webp --portrait-fit portrait-fit-private.json \
  --shot identity --output frames --frames 72 --fps 8 --size 272 --samples 12
ffmpeg -framerate 8 -i frames/frame-%05d.png \
  -vf 'hqdn3d=5:4:8:6,scale=540:960:flags=lanczos,fps=24' \
  -c:v libx264 -crf 19 -pix_fmt yuv420p -movflags +faststart -an qa.mp4
```

For this QA clip the 8 unique frames per second are an intentional low-cost
preview; the final film should use substantially higher spatial and temporal
sampling. Check these beats: starting portrait and fringe, physical profile,
rear view with fitted pack, return to the front, wrist silhouette and no
clipping. It is one uninterrupted original 3D scene. The April test location
is a fictional Vancouver-inspired waterfront set, not a verified geographical
reconstruction. Twelve distinct months, actual scene morphs, browser and
Gastown integration remain unimplemented on this path. Do not publish
relationship identifiers, exact private locations or unsupported event
attendance; keep the film silent for the user's own music.

## Full year — What I Carried (iteration 3, private QA)

The year renderer is independent of the earlier one-scene motion test.
It enforces January through December, with distinct portrait file contents
for all twelve chapters and explicit reference-date status. Each set is
oriented along the same 360-degree perspective camera rail. The opening of
each chapter uses a textured physical relief of the authorized photo; a
match cut reveals the articulated CC0 body with a curved photo-based face
relief, fabricated hair and a month-specific look. This is an artistic
animatic, not a scanned face, lifelike facial animation, or a seamless
360-degree human reconstruction. The original environments combine physical
set pieces with an optional generated twelve-panel art atlas. They are not
documentary photographs or surveyed locations.

Copy `year.example.json` into a local `year-private-qa.json` and replace
all placeholder photographs, wardrobe details, copy and source-date labels
with the approved material. The optional atlas is a 4-column by 3-row
image ordered from January to December; keep it and personal source assets
outside Git. No actual portrait or private manifest is included in the PR.

```sh
python -m unittest test_year_plan.py test_portrait_fit.py test_look_profiles.py test_shot_rail.py
blender -b -t 6 --python render_year.py -- --actor actor.json \
  --plan year-private-qa.json --atlas /path/to/year-art-atlas.png \
  --output frames/year --size 360 --samples 3 --fps 8 --seconds 5
python assemble_year.py --plan year-private-qa.json --frames frames/year \
  --output /path/to/year-qa.mp4 --fps 8 --seconds 5
```

The MP4 is a silent 66-second vertical edit (3 seconds intro, 5 per month,
3 outro); the adjacent JSON provides exact section timings for an independent
soundtrack. The QA render is 8 distinct frames per second, presented at 24fps;
production-quality lighting, motion sampling and an approved fully volumetric
likeness rig are still follow-up work. Do not publish intimate correspondence,
private addresses, unverified source dates or private reference assets.

For typography, install Pillow in the assembly Python environment and provide
the OFL Barlow Condensed Bold, DM Sans Regular, and DM Mono Regular font
files in the directory hierarchy expected by `assemble_year.py`
(`--font-dir` overrides the root). Captions are measured in pixels and
rejected if they cannot fit within the intended number of lines.

## Connected heroine / full-year camera cut (iteration 4)

This separate Blender entry point consumes the indexed connected-body actor
generated by the current `build_actor.py`. The head, neck, torso and limbs
are one deforming mesh, with one armature across the full timeline. Hair,
wardrobe pigment and cloth geometry blend around chapter boundaries.
Accessories switch at thresholds; sets change with match cuts, not
a screen-space wave. The camera moves independently through two complete
hero-relative revolutions over the twelve chapters. Each environment is
physical procedural geometry, built from researched visual cues; the
geometry is interpretive, not a photoreal location scan.

Use the generic `connected-look.example.json` to establish the schema
for a local private appearance manifest (a twelve-element `looks` array in
calendar order). The keys are RGB vectors `hair`, `tip`, `top`, `pants`,
`hat_color`; normalized hair shape-key `length`, cloth `ease`, sleeve cutoff `sleeve` and
binary `plaid`, `glasses`, `hat`, `pack`, `zip`. Dated portraits guide the
authored values rather than becoming image cards. Optional local portrait
fit and face-reference inputs provide bounded sculpting and feathered face
surface color; they do not establish a measured likeness.

```sh
python -m unittest test_connected_heroine.py test_year_plan.py test_portrait_fit.py
blender -b -t 7 --python render_connected_year.py -- --actor actor.json \
  --plan year-private-qa.json --look connected-look-private.json \
  --fit portrait-fit-private.json --face-reference portrait-private.webp \
  --output frames/connected --size 360 --samples 2 --fps 12 --seconds 5 --months 1-12
python assemble_connected_year.py --plan year-private-qa.json --frames frames/connected \
  --output /path/to/connected-qa.mp4 --fps 12 --seconds 5
```

The second review pass also closes the visible rear scalp gap with a volumetric
root/lock layer and relaxes pinched shoulder fabric after posing.
The CPU review shader uses geometric normals, pigment, textures and depth
haze for deterministic stylized shading. A production path should use stronger
face/wardrobe sculpt, higher spatial/temporal sampling, improved natural
materials and detailed location models. The 66-second silent MP4 uses
720 distinct rendered chapter frames at 12 Hz, displayed at 24 fps, plus
opening and closing cards. The captions sit outside the undistorted camera
image. The accompanying cue JSON is available for score synchronization.
No private reference assets, plans, relationship messages or exported
films should be committed. Leave this branch unmerged until visual QA.

## Cinematic likeness / art-direction proof (iteration 5)

The connected-body test demonstrated an actual 3D camera path but not the
intended visual standard. This separate editorial pass evaluates believable
likeness, material/lighting continuity and environmental design before the
next character capture/rig investment. The previous 3D pipeline stays intact.

Reference research: the official [Accelerando behind-the-scenes credits](https://www.youtube.com/watch?v=yOOgPyjtir8)
and [production reporting](https://www.businessinsider.com/grimes-new-music-video-accelerando-ai-artists-2026-10)
describe a live performer, practical set elements, blue-screen photography and
an artist-driven VFX pipeline. The transferable lesson is that a physical
performance, consistent lighting and matched perspectives underpin a credible
world transition. Do not reproduce the reference video's shots, sets or music.

This proof consumes **original, locally supplied cinematic concept keyframes**
grounded in the approved character and locations. Each month has two distinct
views. While separate optical camera moves and a perspective particle field
create motion, these are generated concept images, not a captured performance,
a fully reconstructed 3D stage, a continuous 360-degree orbit, or documentary
photos of the events. The preferred next-stage production approach is motion
capture or multi-angle live performance plates and independently tracked
environments, with the approved likeness and wardrobe fixed across views.

```sh
python -m unittest test_cinematic_year.py test_year_plan.py
python assemble_cinematic_year.py --plan year-private-qa.json \
  --shots private-shots.json --output /path/to/cinematic-qa.mp4
# Optional: review a single five-second month before the whole export.
python assemble_cinematic_year.py --plan year-private-qa.json \
  --shots private-shots.json --preview-month 1 --output /path/to/month-qa.mp4
```

The private shot manifest has exactly twelve ordered `chapters` objects
(`month` and `shots`). Each `shots` array has two different entries, using
`file` and normalized `bounds` (left, top, right, bottom), or
`file`, zero-based `panel`, and `panels` for an equal-width image atlas.
The assembler checks order, crop validity and duplicate images/regions;
then computes the 66-second, 720×1280, 24 fps silent H.264 edit and exact
soundtrack cue JSON. Requirements: Python with Pillow and NumPy, FFmpeg,
and the OFL Barlow Condensed Bold, DM Sans Regular, DM Mono Regular and
Cormorant Garamond Bold fonts (override root with `--font-dir`).
Do not commit any private photo reference, generated portrait, private
chapter/shot manifest, exported MP4 or personal correspondence.
