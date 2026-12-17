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
- Revised December 16, 2026: Suzy supplied a photograph of downtown
  Vancouver from across Burrard Inlet to correct the original illustration's
  geographically inconsistent mountain backdrop. The image shows Canada
  Place left of Harbour Centre, under open blue sky, with water reflections.
  The revised artwork uses that view as its composition reference and keeps
  the original illustrative portrait, bass, and jersey.
- Created with built-in ImageGen: 12 frames × 150 ms, 352 × 352, infinite
  loop. The still is the first composited frame exported to a PNG.
- Assets: `assets/brand/home-suzy-harbour.gif` and
  `assets/brand/home-suzy-harbour.png`. The homepage uses a versioned
  asset URL to prevent a cached first-edition image from being reused.

Revision prompt (condensed):

> Edit the existing illustrated square artwork, not the interface. Preserve
> the blonde bassist with glasses and black jersey with red and gold stripes,
> a four-string bass and foreground railing. Replace the geography using the
> supplied photo of Vancouver at blue hour: Canada Place's five white sails
> on the left, tall rectangular office towers in the centre-right, Harbour
> Centre's orange-lit saucer and mast on the right, full moon in open blue
> sky and gold/cyan/pink water reflections. No mountains or snowy silhouettes.
> Keep the camera, figure, and skyline stable, with subtle animation in water
> reflections and lights. No labels, text or logo.

A follow-up ImageGen correction removed the extra tuner-like post and
kept exactly four cloverleaf tuning keys and four corresponding circular
posts in a single row. The headstock was visually checked on every frame.

The art is a stylized interpretation of the supplied photograph, not a
surveyed skyline. The responsive square layout and playback behavior remain
unchanged.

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
