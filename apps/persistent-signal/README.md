# Home Is a Frequency

**Suzy Easton // 2026** — a 48-second, twelve-chapter personal film rendered as an animated 3-D pixel-art portrait. The motion director borrows the same actual Suzy avatar model used in Gastown Simulator; the scene plate changes as she walks, runs, flies, plays music, and changes her appearance.

## Watch and remix

Serve the **repository root**, rather than opening the HTML file directly:

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000/apps/persistent-signal/](http://localhost:8000/apps/persistent-signal/) in a WebGL-capable browser. The film has a director's cut, front portrait, orbit, follow, aerial and first-person camera controls, lens zoom, timeline scrubbing, and a silent WebM recorder (MediaRecorder/canvas capture required). For your own story, edit `story.json`: month, title, short caption, world tile, hairstyle, glasses, clothing palette, action, lens choreography and prop. Swap the 4×3 `assets/worlds.webp` for your own artwork. The avatar is an original stylized character; replace the rig with your own character if making a personal film.

The timeline is based on Suzy's creative work, community, tech career, relationships, movement through Vancouver, returning to performance, grief, family and independence. The warm orbit is a symbolic connection, not a portrait or claim about another person. The small golden constellation represents family. All public text is written for the film; no private archive, identifying relationship details, contact information, chat quotation, or real home address is included. In-between hairstyles and clothes are interpretations rather than verified photographs. The story is a reflection, not a judgment on anyone.

## Technology

- `../../js/gastown-suzy-avatar.js`: the actual shared Gastown Simulator procedural humanoid, walking/running/flying animation and hair locks, plus this film's wardrobe and performance props. No fork of the simulator avatar is required.
- The camera director translates the simulator's 3.35 m front / 3.25 m rear boom, shoulder-height framing and clamped inverse-square-root zoom into autonomous 3-D shot paths, continuous orbit, push-ins, follow and aerial views. It does **not** load the full live Gastown street map or collision raycaster.
- Original pixel-art world plates, low-resolution 270×480 WebGL composition, 3-D light gates and transition rings. The plates remain 2-D while the avatar, props, lighting and camera are genuinely 3-D.
- No music is embedded. Pair with original music or a soundtrack you have the rights to use.
- `window.SignalFilm.frameAt(seconds)`, `setView(view)`, `setZoom(zoom)`, `getPose()` and `duration` are available to automate film rendering.

## Offline MP4 rendering

The offline exporter uses the same real Three.js avatar, director and scene positions but a simpler CPU flat-shaded painter, so its lighting and transparent materials differ from the browser's WebGL version. It doesn't require a browser. Dependencies: Node 18+, Python 3 with Pillow, FFmpeg.

From `apps/persistent-signal/`:

```sh
curl -fsSL https://unpkg.com/three@0.160.1/build/three.min.js -o assets/three.min.js
python3 -m pip install Pillow
python3 offline/render.py home-is-a-frequency.mp4
```

The MP4 is silent, 1080×1920, 30 fps with a 15 fps pixel animation cadence. Use `FILM_FPS=24` for a smoother sampled cadence; optional second/third CLI arguments select an in/out time. A filename ending in .png captures a single frame. The pinned third-party Three.js dependency is MIT; the original model and software follow the repository's MIT license. Respect the artist's likeness and use your own visual identity when adapting the project.

## Verification

```sh
node --check film.js
node --check offline/frame-stream.cjs
node offline/frame-stream.cjs 2 0 2 > /tmp/signal-frames.jsonl
```

The offline frame stream exercises the actual Three.js scene graph and camera. Browser recording should be verified on the target browser; MediaRecorder support varies.
