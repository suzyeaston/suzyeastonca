# Persistent Signal — Suzy Easton // 2026

An original illustrated pixel-art retrospective with 12 months, 24 milestones, a persistent portrait rig, continuous virtual camera and animated environment layers. Not a voxel character or a sequence of optical-flow-interpolated action poses.

## Watch / remix

Serve the repository root with `python3 -m http.server 8000` and open `http://localhost:8000/apps/persistent-signal/`. Scrub, change the camera mode or zoom, and record a silent WebM where MediaRecorder is supported. Import your own film and arena stills locally (they never leave your browser). Edit `story.json` to personalize your own timeline, dates, captions, and wardrobe.

The portrait atlas is a 3×4 sheet, consistent face anchor and upper-body poses against a green key. The location atlas is a 4×3 sheet of vertical scene plates. The continuous camera and weighted torso mesh animate the same character; moving plane wipes carry costume and scenery changes. Background particles, light, waves and projected motifs use independent time functions. This is cinematic 2.5D, not a full 360° model. The close camera crop deliberately avoids a broken walk cycle.

## Offline export

Install FFmpeg and `python3 -m pip install Pillow numpy scipy`, then:

```sh
cd apps/persistent-signal
python3 offline/render.py --preview
python3 offline/render.py --proof
python3 offline/render.py
```

The final command renders a silent 1080×1920 MP4, 72 seconds, at 30 fps delivery cadence (24 fps animation). Set FILM_FPS to change sampling. Optional `assets/film-memory.webp` and `assets/arena.webp` are local-only imports, ignored by Git. The default artwork substitutes the location plate without these assets. Browser preview uses a lightweight strip rig; offline uses the weighted mesh.

## Location references

- January 8, Multimodal Media Lab, Howe Street — https://bc-ai.ca/events/2026-01-09-ai-film-club-1-08
- February 12, H.R. MacMillan Space Centre — https://bc-ai.ca/events/2026-02-13-ai-film-club-2-12
- H.R. MacMillan Space Centre's conical concrete structure, reflecting pool and crab sculpture — https://www.historicplaces.ca/en/rep-reg/place-lieu.aspx?id=8920
- January 28 and May 27 meetups, Space Centre; March/April Film Club, Water Street — https://bc-ai.ca/events/archive?media=photos
- October Futureproof — https://bc-ai.ca/future-proof-festival
- Jericho Beach — https://hihostels.ca/en/hostels/hi-vancouver-jericho-beach

Scenery is original stylized art based on these references, not photogrammetric reconstruction. The personal film may include separately supplied local stills. Private conversations, contact information, precise home locations and personal relationships are excluded from the public timeline. No external music is embedded.

## Gastown Simulator (optional)

`?avatar=pixel` keeps the existing game model, collisions, controller, and true camera, while substituting a directional illustrated atlas skin. The browser film is separate; it uses the same boom and lens concepts but is not the entire simulator. The optional skin remains opt-in.

## Validation

```sh
node --check film.js
node --check ../../js/gastown-suzy-avatar.js
node offline/test-pixel-avatar.cjs
python3 offline/render.py --preview
```

Keep the PR unmerged until the preview and simulator have been smoke-tested in a browser. Use personal artwork only with permission when remixing. The repository's existing software license applies to the code.


## Cinema cut (new opt-in director)

See [cinema/README.md](cinema/README.md) for the rigid, angle-labelled illustrated editor, clean midpoint match cuts, local-only artwork workflow and standalone true 360° camera adapter for real 3D scenes. This path avoids the previous mesh/wave distortion. The legacy browser preview and simulator remain unchanged.
