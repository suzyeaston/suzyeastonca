<?php
/**
 * A deliberately public performance excerpt, selected by Suzy.
 * This is a finished demo, not a local camera take or session recording.
 */
$mosaic_clip = get_template_directory_uri() . '/assets/brand/mosaic-lunch-break.mp4';
$mosaic_poster = get_template_directory_uri() . '/assets/brand/mosaic-lunch-break.jpg';
?>
<section id="mosaic-performance" class="home-mosaic-spotlight" aria-labelledby="home-mosaic-title">
    <div class="home-mosaic-spotlight__copy">
        <p class="home-mosaic-spotlight__kicker pixel-font">MOSAIC // field notes</p>
        <h2 id="home-mosaic-title">Seven instances of Suzy.</h2>
        <p>Yesterday I went for a run. Today I spent my lunch break running seven instances of myself in 8-bit Gastown.</p>
        <p>I&rsquo;m building TOAST / MOSAIC, a local audiovisual instrument for stacking voice and video loops, shaping harmonies and effects, and jamming with Magenta RealTime v3. Vancouver gets to be part of the instrument, too.</p>
        <a class="home-mosaic-spotlight__link" href="<?php echo esc_url( home_url( '/projects/' ) ); ?>">More experiments &rarr;</a>
    </div>
    <figure class="home-mosaic-spotlight__player">
        <video controls playsinline preload="none" width="960" height="540" poster="<?php echo esc_url( $mosaic_poster ); ?>" aria-label="Seven synchronized camera tiles of Suzy singing against animated pixel-art Gastown" aria-describedby="home-mosaic-caption">
            <source src="<?php echo esc_url( $mosaic_clip ); ?>" type="video/mp4" />
            <a href="<?php echo esc_url( $mosaic_clip ); ?>">Watch the MOSAIC performance</a>
        </video>
        <figcaption id="home-mosaic-caption">
            <span><cite>Hide and Seek</cite> (Imogen Heap) &middot; vocal performance by Suzy</span>
            <time datetime="2026-12-18">2026.12.18</time>
        </figcaption>
    </figure>
</section>
