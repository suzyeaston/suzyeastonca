# Persistent Signal — Suzy Easton // 2026

An original illustrated 16-bit-style personal film: twelve months, 24 specific milestones, 36 distinct artist-directed full-body key poses and 24 scene plates. The new cut deliberately restores the detailed illustrated Suzy from the original film rather than replacing her with the low-poly simulator model.

## Watch / remix

Serve the repository root:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000/apps/persistent-signal/. The browser preview plays the three authored poses per month, changes location at each milestone, and provides front, side-arc, push-in, pull-back and wide framing, lens zoom, scrub and a silent WebM recorder (browser MediaRecorder support required). The preview uses Canvas 2D and is lighter than the full export.

Edit `story.json` to change dates, milestones, captions, hair and wardrobe notes, scene order and camera choreography. Replace the 3×4 monthly pose sheets and 4×3 background sheets in `assets/` with your own original art. The supplied artwork is Suzy's original stylized likeness. Other artists should use their own character and photo references.

## Full-resolution director's cut

```sh
cd apps/persistent-signal
python3 -m pip install Pillow numpy scipy opencv-python-headless
python3 offline/render.py
```

Install FFmpeg first. The program keys the three illustration sheets and computes short optical-flow in-betweens between their intact action poses. It writes a silent 1080×1920 H.264 MP4 (72 seconds at the current timeline length; pixel animation sampled at 18 fps and delivered at 30 fps). `--preview` creates contact sheets. FILM_FPS can override the sampling cadence. The 2.5D director reuses the simulator's front boom (3.35m), nominal shoulder height (2.25m), zoom and smoothing concepts; the film uses illustrated parallax, not a continuous 3D avatar orbit or the complete street simulation. The compressed repository artwork can differ slightly from the full-quality art used to render the delivered MP4.

## Illustrated Gastown avatar (optional)

The same detailed pixel character language is available in Gastown Simulator through **`?avatar=pixel`** after this branch is deployed. For example, add the query parameter to the existing simulator page URL. A 4×4 transparent atlas has front, three-quarter, side and back views, with walking phases and mirrored side directions. The sprite automatically faces the camera and selects the artwork direction based on the real camera position relative to the avatar; the true simulator player model, movement, physics, camera, animation joints and interactions stay intact. No Minecraft-like geometry is visible once the optional atlas has loaded. On an asset failure or when the query is absent, the original game avatar remains unchanged. The atlas demo in the film browser page cycles directions.

## Milestone context and privacy

The public story covers the first Film Club on Jan 8, Rain City Roll Reserve, ASMR Lab, a career reset, Edmonton/Quercus, building AI systems and a summer connection, moving with guitars, baseball and waterfront days, Neon Gods, loss and a birthday, Basecamp and Futureproof, a platform engineering role and new home, and TOAST/MOSAIC, Christmas and hockey. Locations and in-between outfits are interpreted artistically. Private conversations, real addresses, contact information, names of private relationships, medical or financial details, and the underlying private archive are intentionally not included. No external music is embedded.

## Validation

```sh
node --check film.js
node --check ../../js/gastown-suzy-avatar.js
node offline/test-pixel-avatar.cjs
python3 offline/render.py --preview
```

Artwork, camera directions and the offline film were checked locally. The live simulator and browser recording still require a real-browser smoke test after deployment. The existing repository software license applies; use your own likeness when remixing the artwork.
