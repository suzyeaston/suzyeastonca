# WHAT I CARRIED — production cut

**Director: Suzy Easton.** This continues merged PR #965 and #966, not a new model,
paid API, still montage or disconnected avatar project. The existing
Wan/VACE workflow and local photo references remain the source of truth.

## Picture direction

[Film treatment](film_treatment.json) maps all twelve months to physical
performance, a real or clearly interpretive Vancouver environment, dated
wardrobe, light/material direction and a motif-based transition. Early-year
music and humour; the world opens; things need to be carried; the performer
finds her own frequency. Sensitive experiences appear only as symbols.

The production camera is a real dolly/orbit in 3D world space: two continuous
turns, close portrait passages at the opening, midpoint and conclusion,
medium/full-body views of the city between them, variable physical focal
length. Keep one connected actor. The *beauty* and depth sequences are
blocking and conditioning, not finished art. Geometry is deliberately
interpretive rather than surveyed architecture. Material richness, character
likeness, finer acting, real architectural accuracy and transformations must
be judged on **generated** picture, not assumed from controls.

The edit has 960 native frames at 16fps, 60 seconds before optional titles or
soundtrack. Each month owns 80 frames (five seconds). The 11 dedicated
20-frame transition shots replace the last 10 frames of one month and first
10 of the next, exactly preserving the timeline. The 81st chapter frame and
21st bridge frame are model context only, never delivered. The bridge uses
the actual outgoing/incoming generated frames plus the permanent photo
reference. Those are VACE references, not hard endpoint constraints. Review
every seam; this design does not guarantee a seamless morph or exact face.

## Character surface repair

Director rejected the v2 white-eyed, jagged-hair proxy. See
[character QA notes](QA-CHARACTER.md). The connected actor now uses actual
visible iris/pupil geometry, closed crown and layered hair, continuous
rest-space garment coverage and a hand-weight override, softer shoulders,
and modest blinking, smiling and finger curl. This is clean conditioning,
not the finished likeness. Review the new unshuttered geometry with
`blocking_review.py --character-qa`; the final film requires actual Wan
chapter and bridge inference using the local photographs.

## Private assets — never commit

Keep all photos, cropped reference regions, local private plans, actor fits,
inputs and results under an ignored local directory (or outside the repo).
Each reference is an actual image, used only for model conditioning, never
as a cutout, matte overlay, or slideshow.

Create `local/references.json` with one stable face photo and twelve ordered
month photos using local relative or absolute paths:

```json
{
  "identity": "references/identity.jpg",
  "months": [
    {"month":1,"photo":"references/01.jpg","status":"dated"},
    {"month":2,"photo":"references/02.jpg","status":"confirmed"}
  ]
}
```

Continue through month 12. Mark uncertain dates `date-unconfirmed`.
Do not silently invent an exact date. The shared photo determines identity;
the month photo guides the evolving hair/clothing. Prepare rectangular
reference regions without UI or other people's faces.

## Render the year geometry and prepare chapters

From `cinema/live3d`, with the same connected actor, plan, fit and look files
used in #965:

```sh
blender -b -t 7 --python render_connected_year.py -- \
  --actor /private/connected-actor.json --plan /private/year.json \
  --look /private/looks.json --fit /private/fit.json \
  --output open_weight/local/production/beauty \
  --control-output open_weight/local/production/controls \
  --production-camera --production-performance --physical-performance --no-practical-shutter --fps 16 --seconds 5 --size 360 --samples 2 --months 1-12

python open_weight/production.py prepare-chapters \
  --beauty open_weight/local/production/beauty \
  --controls open_weight/local/production/controls \
  --refs /private/references.json \
  --output open_weight/local/production/chapter-jobs
```

For the current physical-performance pass, `--physical-performance` drives a world-space gait track, independent foot targets, analytic two-bone leg IK, pelvis weight shift and arm counter-swing. It is authored motion, not mocap; the old performance-only mode is retained for comparison. The camera translates to follow the trajectory while its original unwrapped orbit and depth alignment remain intact. Render the full clean source again when changing motion; do not mix v3 and v4 frame IDs.

For legacy revised blocking, `--production-performance` drives twelve distinct
physical gestures with anticipation and release; a recurrent copper/teal
practical shutter passes behind the figure at actual set changes. It is
deliberately a theatrical transition, not a generated environment morph.
Render Wan input with `--no-practical-shutter` as in the command above,
so the depth at each bridge has both environments unobstructed.
The blocking-only export may omit that switch and use
`python open_weight/blocking_review.py --beauty /private/review/beauty --output /private/review/What-I-Carried.mp4`.
A matching clean source may reuse the non-shutter frames and regenerate
only the 14 shutter windows with `--no-practical-shutter --only-shutter-windows`
using the same actor, plan, resolution and camera arguments. Merge only
matching frame IDs into a separate tree, never overwrite the review.
The photo UV experiment is opt-in (`--portrait-albedo --face-reference`):
prior close-ups exposed projection artifacts. The stable identity and
monthly photographs are still required and passed to Wan as references.
Clean connected geometry is a more useful control than a broken photo texture.

The preparer validates all 960 actual geometric frames, the unreset camera
rail, all references and depth/matte alignment before creating chapter jobs.

## Local inference — a capable CUDA workstation is required

Reuse the official local Wan VACE runtime and checkpoint from #965 (no API,
no automatic downloads). The experimental native quantized CPU runner accepts
only one reference; it cannot produce the multi-reference chapter/transition
queue and must not silently drop references. The existing CPU-only proof
took almost 15 minutes for 17 low-resolution frames and failed artistic QA.
Do not treat it as usable production footage or promise the full queue fits
an 8 GB Mac. Use the Mac as the controller/editor, and a suitable local
inference workstation for this queue.

The queue defaults to dry run. Add `--execute` on the configured local CUDA
host explicitly. 35 sampling steps is a starting quality setting, not a
verified quality guarantee. All input files must remain at the validated
locations; if moving bundles to another machine, re-prepare jobs against
that host's resolved paths.

```sh
python open_weight/production.py render-queue --kind chapter \
  --jobs open_weight/local/production/chapter-jobs \
  --results open_weight/local/production/chapter-results \
  --vace-dir /path/to/VACE --checkpoint-dir /path/to/weights \
  --steps 35 --execute
```

Review chapters for likeness, hands/eyes, authentic movement, geography and
unwanted artifacts. A seed is not a likeness lock. Regenerate unsatisfactory
shots in a **new result version**, with a new private job when changing
inputs. Existing good outputs can be reused only with matching receipts.
The queue resumes verified outputs and refuses a partial/stale result folder
rather than overwriting it.

## Generate the transitions and complete QA cut

```sh
python open_weight/production.py prepare-bridges \
  --beauty open_weight/local/production/beauty \
  --controls open_weight/local/production/controls \
  --refs /private/references.json \
  --chapter-jobs open_weight/local/production/chapter-jobs \
  --chapter-results open_weight/local/production/chapter-results \
  --output open_weight/local/production/bridge-jobs

python open_weight/production.py render-queue --kind bridge \
  --jobs open_weight/local/production/bridge-jobs \
  --results open_weight/local/production/bridge-results \
  --vace-dir /path/to/VACE --checkpoint-dir /path/to/weights \
  --steps 35 --execute

python open_weight/production.py assemble \
  --chapter-jobs open_weight/local/production/chapter-jobs \
  --chapter-results open_weight/local/production/chapter-results \
  --bridge-jobs open_weight/local/production/bridge-jobs \
  --bridge-results open_weight/local/production/bridge-results \
  --output open_weight/local/production/What-I-Carried-QA.mp4
```

This *requires* 12 actual chapter renders and 11 actual bridge renders with
valid model/backend and matching job, receipt and encoded-video SHA256
hashes. Every source is frame-counted, all dimensions must match, the full
cut is FFmpeg-decode tested and a silent 960-frame edit manifest with month
timings accompanies it. The assembler cannot pass off old proxies as
generated results. No cross-fades, repeated stills or fake parallax.
Provenance is integrity validation, not cryptographic proof of inference.

Leave the film silent for Suzy's existing Magenta composition workflow.
Before final release, inspect the complete MP4 in motion and reject/redo any
clip with unresolved character, acting, setting or transition defects.
Do not merge the draft PR until Suzy approves the actual cut.

## Tests

```sh
python -m unittest test_open_weight test_film_production
```

Synthetic video fixtures validate the exact edit and refusal paths. They are
never assets for the movie.
