# Homepage pixel loops

Two original, locally hosted silent GIF loops, used only on the homepage.
The PNG poster is the default HTML source; the motion script swaps in the
GIF only for an intersecting image, when the tab is visible, and when the
visitor has enabled motion. Reduced-motion visitors can explicitly opt in.
Pause returns to the still poster rather than freezing the exact GIF frame.
The original Station East illustration remains available under the Gastown
spotlight.

## Harbour portrait

- Source reference: Suzy's own public GitHub profile banner
  ([profile README](https://github.com/suzyeaston/suzyeaston/blob/main/README.md)).
  The user supplied a screenshot for appearance reference; the new composition
  is not a copy of the hockey artwork.
- Created with built-in ImageGen, 12 frames × 180 ms, 352 × 352, looping.
  The still is the first frame exported to a PNG.
- Assets: `assets/brand/home-suzy-harbour.gif` and
  `assets/brand/home-suzy-harbour.png`.

Generation prompt:

> Create an original looping 8-bit pixel-art animated GIF for Suzy Easton's
> personal website, taking the illustrated blond musician/goalie from the
> GitHub banner as the character identity reference (ignore all browser/UI/text).
> Wide landscape 16:9 or wider, cinematic pixel art like a classic moody retro
> point-and-click adventure. Suzy in the foreground at Vancouver's seawall
> harbour at night, short-to-medium tousled blonde hair with bangs, glasses,
> black vintage hockey jersey with red and gold trim, holding a bass guitar
> with shoulder strap instead of the hockey gear, resting against a railing
> and looking across Burrard Inlet. Canada Place's five white sails, Harbour
> Centre tower and layered North Shore mountains across blue-black water;
> warm amber city windows, crescent moon, soft turquoise and gold reflections.
> Rich but restrained dithering and clean large crisp square pixels, no smooth
> gradients, no text or labels, no logo, no watermark. Keep camera, face,
> guitar, buildings and framing locked throughout all frames; animate only
> rippling water, twinkling small stars, slight hair movement and a subtle
> boat crossing the water. One coherent seamless ambient loop with no cuts
> or flash, quiet and dreamy. Original artwork, not a reproduction of the
> GitHub scene. Make the character readable at thumbnail size and harbour
> recognizable.

ImageGen returned square art, so the layout uses it as an album-cover-like
scene alongside the existing title and pitch. This is an artistic illustration,
not a map or a surveyed view.

## Gastown loop

Generated from the existing TOAST pixel renderer with no audio or inference:
`scene: 'gastown', palette: 'afterimage', format: 'landscape',
seed: 'Appliance Latent Space', tracks: []`. There are 36 frames at 12 fps,
starting at visual time 3 seconds, sampled at 320 × 180 with nearest-neighbour
scaling. Indexed-colour GIF encoding with Pillow uses 80, 80, 90 ms repeated
frame durations and an infinite loop. The first indexed frame is the PNG.
The short loop resets to its initial weather state at the end.

- Assets: `assets/brand/home-gastown-night.gif` and
  `assets/brand/home-gastown-night.png`.
- Renderer: `assets/js/toast-projects-renderer.js` (synced from
  `apps/suzy-ai/suzy_ai/music/mrt3_visuals.js`).
- Rebuild: `python3 scripts/build_home_gastown_gif.py` with Node and Pillow installed.
- Checks: `node --test __tests__/homepage-pixel-motion.test.js`.
