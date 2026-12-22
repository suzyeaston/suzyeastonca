<?php
/**
 * Homepage Gastown Simulator spotlight. Original TOAST GIF plus static lookout SVG, no embedded
 * WebGL, location permission, tracking request or third-party map scripts.
 */
$gastown_url = home_url( '/gastown-sim/' );
// Release checklist: update all three fields in each Gastown release PR.
// Date is Vancouver-local; use the real PR number once GitHub assigns it.
$gastown_dispatch = array(
  'date' => '2026-12-21',
  'pr'   => 943,
  'line' => 'The SeaBus got its ramp back. The SkyTrain has a train. Please mind the simulation gap.',
);
?>
<section class="home-gastown-spotlight" aria-labelledby="home-gastown-spotlight-title">
  <div class="home-gastown-spotlight__copy">
    <p class="home-gastown-spotlight__eyebrow pixel-font">GASTOWN / FIELD SIMULATION <span aria-hidden="true">✦</span></p>
    <h2 id="home-gastown-spotlight-title">GASTOWN<br><span>SIMULATOR.</span></h2>
    <p class="home-gastown-spotlight__lead">Vancouver’s harbour, from Station East.</p>
    <p class="home-gastown-spotlight__detail">Spawn beside Waterfront Station at 555 W Cordova. Explore the harbour, then walk the playable streets to the Steam Clock.</p>
    <div class="home-gastown-spotlight__tags" aria-label="Simulator features">
      <span>City GIS geometry</span>
      <span>3D street explorer</span>
      <span>Station East lookout</span>
      <span>Browser-based</span>
    </div>
    <div class="home-gastown-spotlight__actions">
      <a class="home-gastown-spotlight__play" href="<?php echo esc_url( $gastown_url ); ?>">
        <span class="home-world-gate__glyph" aria-hidden="true">◈</span><span><small>WORLD 01 / 555 W CORDOVA</small><strong>ENTER GASTOWN</strong></span><span class="home-world-gate__arrow" aria-hidden="true">»</span>
      </a>
      <p>Desktop experience · keyboard + mouse</p>
    </div>
    <aside class="home-gastown-spotlight__dispatch" aria-label="Latest Gastown update">
      <p class="home-gastown-spotlight__dispatch-meta">
        <span>FIELD UPDATE</span>
        <time datetime="<?php echo esc_attr( $gastown_dispatch['date'] ); ?>"><?php echo esc_html( $gastown_dispatch['date'] ); ?></time>
        <?php if ( $gastown_dispatch['pr'] > 0 ) : ?>
          <a href="<?php echo esc_url( 'https://github.com/suzyeaston/suzyeastonca/pull/' . (int) $gastown_dispatch['pr'] ); ?>">PR #<?php echo esc_html( (string) $gastown_dispatch['pr'] ); ?></a>
        <?php endif; ?>
      </p>
      <p class="home-gastown-spotlight__dispatch-line"><?php echo esc_html( $gastown_dispatch['line'] ); ?></p>
    </aside>
  </div>
  <div class="home-gastown-spotlight__visuals">
    <figure class="home-gastown-spotlight__art home-pixel-loop" data-home-motion>
      <img class="home-gastown-spotlight__pixel-art"
        src="<?php echo esc_url( get_template_directory_uri() . '/assets/brand/home-gastown-night.png' ); ?>"
        data-motion-src="<?php echo esc_url( get_template_directory_uri() . '/assets/brand/home-gastown-night.gif' ); ?>"
        width="320" height="180" loading="lazy" decoding="async"
        alt="Animated TOAST pixel art of Gastown's Steam Clock on a rainy night, with warm heritage storefronts and wet street reflections."
      />
      <figcaption class="home-pixel-loop__caption"><span>Water Street / Steam Clock · TOAST//VISUALS</span><button class="home-pixel-loop__toggle" type="button" data-home-motion-toggle aria-label="Pause Gastown animation" hidden>Pause animation</button></figcaption>
    </figure>
    <details class="home-gastown-spotlight__lookout">
      <summary>View Station East lookout illustration</summary>
      <figure class="home-gastown-spotlight__art" aria-labelledby="home-gastown-art-caption">
    <img
      src="<?php echo esc_url( get_template_directory_uri() . '/assets/illustrations/gastown-station-east-lookout.svg' ); ?>"
      width="1000"
      height="580"
      decoding="async"
      loading="lazy"
      alt="Artist's street-level view of Station East: Waterfront Station on the left, The Landing heritage warehouse on the right, cars in the open-air parking lot, and a cruise ship at Canada Place against Burrard Inlet and the North Shore mountains."
    />
    <figcaption id="home-gastown-art-caption">555 W CORDOVA / STATION EAST LOOKOUT <span>ILLUSTRATED VIEW · SHIP REPRESENTATIVE</span></figcaption>
      </figure>
    </details>
  </div>
</section>
