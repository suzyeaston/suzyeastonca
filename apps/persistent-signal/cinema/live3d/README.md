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
