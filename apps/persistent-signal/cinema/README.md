# Cinematic director — angle-labelled art

This opt-in director is the next iteration of Persistent Signal. It replaces the earlier periodic mesh, wave and strip-motion treatment with stable, upright frames, purposeful dolly/truck moves, and separate actual camera-angle illustrations. Every eight-second chapter has a front/hero angle and a second side/rear angle; captions span both views, and edits occur on the four-second beat. Optional straight foreground passes can hide selected chapter match cuts. Particles are sparse and restricted away from the central performer.

**Two different workflows, clearly distinguished:**

- `render.py` is a silent illustrated film editor. It assembles distinct angle-labelled artwork with rigid optical framing and deliberate match cuts. It does not fabricate unseen views, roll the horizon, warp faces, or claim a continuous 360° reconstruction of a person. Supply independently illustrated front, profile and rear views yourself. More angular keyframes or actual volumetric footage are needed for a true seamless full orbit.
- `orbit-camera.js` exposes a true 360-degree perspective camera orbit around an actual 3D subject, at a constant radius, elevation and upright horizon, for use in the Gastown Simulator or another Three.js scene. It has no dependencies and does not modify the live simulator. The camera adapter is opt-in and must be called by a scene with a genuine 3D actor. Use `nearestView` to choose appropriate directional sprite views rather than mirroring portraits.

## Local project and export

Python 3.10+, Pillow, NumPy and FFmpeg. Copy `project.example.json` to `project.json`, place your authorized artwork in `private/`, and set paths relative to the project JSON. Each chapter must contain two distinct image files and their azimuths (degrees, metadata describing the painted camera). Angle 0 is the first portrait; angle 1 is its second authored view. Use `anchor: [0.5, 0.5]` to frame a character, adjusting for each artwork as needed.

```sh
python3 -m pip install Pillow numpy
python3 render.py --project project.json --output renders/review.jpg --preview
python3 render.py --project project.json --output renders/film.mp4
```

The default render uses 540×960 working frames, nearest-neighbour 1080×1920 output, 24 fps, 2.5 s opening, eight seconds per chapter, and two-second ending. For 12 chapters, duration is 100.5 s, preserving the Magenta cue grid. No audio or external music is created or embedded. Fonts may be configured using CINEMA_TITLE_FONT, CINEMA_BODY_FONT and CINEMA_MONO_FONT.

## Three.js camera motion

```js
// Include orbit-camera.js; center is the actor's world-space look-at point.
CinemaOrbit.applyOrbit(camera, elapsedSeconds, {
  center: [actor.position.x, actor.position.y + 1.45, actor.position.z],
  radius: 5, height: .35, period: 32, direction: 1
});
```

Drive from the timeline clock, not accumulated frame deltas, for deterministic seek and export. Use a physical actor, depth-separated props and actual environment meshes. The orbit does not rotate the performer, deform their face, or switch the Gastown camera controller.

## QA

```sh
node --test orbit-camera.test.cjs
python3 -m unittest -v test_render.py
```

The local project, portraits, contact sheets, personal timelines, private messages and rendered films remain local; this public repo receives only reusable code and a fictional example. The older renderer and game remain unchanged. Review the draft PR before deployment.

Production-design reference (for general camera and compositing techniques only): [Accelerando — behind the scenes](https://www.youtube.com/watch?v=yOOgPyjtir8). This project uses original supplied artwork and no copied music, costumes, characters or imagery from that reference.
