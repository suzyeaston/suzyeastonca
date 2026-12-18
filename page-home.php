<?php
/* Template Name: Homepage */
get_header();
?>

<main id="homepage-content" class="home-layout home-arcade-layout">

    <section class="home-yvr-radar-deck" aria-labelledby="home-hero-title" data-arcade-hero>
        <div class="home-pixel-hero">
            <div class="home-pixel-hero__copy">
                <header class="home-yvr-radar-deck__mast">
                    <p class="home-yvr-radar-deck__kicker pixel-font"><?php echo esc_html( 'music // software // human imagination' ); ?></p>
                    <h1 id="home-hero-title" class="home-yvr-radar-deck__title pixel-font"><?php echo esc_html( 'SUZY EASTON' ); ?></h1>
                </header>
                <?php get_template_part( 'parts/home-hero-pitch' ); ?>
            </div>
            <figure class="home-pixel-hero__art home-pixel-loop" data-home-motion>
                <img
                    src="<?php echo esc_url( get_template_directory_uri() . '/assets/brand/home-suzy-harbour.png?v=2' ); ?>"
                    data-motion-src="<?php echo esc_url( get_template_directory_uri() . '/assets/brand/home-suzy-harbour.gif?v=2' ); ?>"
                    width="352" height="352" decoding="async"
                    alt="Pixel-art portrait of Suzy Easton with her bass guitar on the Vancouver waterfront, wearing a black hockey jersey with red and gold trim, with Canada Place and Harbour Centre across the moonlit harbour beneath a clear blue sky."
                />
                <figcaption class="home-pixel-loop__caption">
                    <span>Burrard Inlet / after dark</span>
                    <button class="home-pixel-loop__toggle" type="button" data-home-motion-toggle aria-label="Pause harbour animation" hidden>Pause animation</button>
                </figcaption>
            </figure>
        </div>

        <?php get_template_part( 'parts/home-mosaic-performance' ); ?>

        <?php get_template_part( 'parts/home-lousy-outages' ); ?>

        <?php if ( function_exists( 'suzy_power_home_window' ) ) { suzy_power_home_window(); } ?>
        <?php if ( function_exists( 'suzy_transit_panel' ) ) { suzy_transit_panel( 'home' ); } ?>
        <?php if ( function_exists( 'suzy_telecom_panel' ) ) { suzy_telecom_panel( 'home' ); } ?>

        <?php get_template_part( 'parts/home-vancouver-event-radar' ); ?>

        <?php get_template_part( 'parts/home', 'mission-meanwhile' ); ?>

        <?php get_template_part( 'parts/home-gastown-spotlight' ); ?>

        <?php get_template_part( 'parts/home-commercial-strip' ); ?>
    </section>

    <?php get_template_part( 'parts/home-feature-previews' ); ?>

    <section id="mission-select" class="home-project-grid home-mission-select crt-block" aria-labelledby="selected-projects-title">
        <p class="home-section-kicker pixel-font"><?php echo esc_html( 'LEVEL SELECT' ); ?></p>
        <h2 id="selected-projects-title" class="pixel-font"><?php echo esc_html( 'CHOOSE YOUR SYSTEM' ); ?></h2>
        <div class="selected-work__grid home-mission-grid">
            <article class="home-project-card selected-work__card home-mission-card home-mission-card--featured"><p class="home-mission-card__label pixel-font"><?php echo esc_html( 'status weather' ); ?></p><h3 class="pixel-font"><?php echo esc_html( 'Lousy Outages' ); ?></h3><p><?php echo esc_html( 'Independent status monitoring for digital services, BC power, Metro Vancouver transit and Canadian telecom.' ); ?></p><a class="pixel-button" href="<?php echo esc_url( home_url( '/lousy-outages/' ) ); ?>"><?php echo esc_html( 'Check status' ); ?></a></article>
            <article class="home-project-card selected-work__card home-mission-card home-mission-card--featured">
                <p class="home-mission-card__label pixel-font"><?php echo esc_html( 'all frequencies' ); ?></p>
                <h3 class="pixel-font"><?php echo esc_html( 'Vancouver Events' ); ?></h3>
                <p><?php echo esc_html( 'One Vancouver calendar for tech, local music, poetry, philosophy and independent culture. Filter the whole city by scene.' ); ?></p>
                <a class="pixel-button" href="<?php echo esc_url( home_url( '/vancouver-events/' ) ); ?>"><?php echo esc_html( 'Explore Vancouver' ); ?></a>
                <p><a href="<?php echo esc_url( home_url( '/vancouver-tech-events/' ) ); ?>">Vancouver Tech Events source archive</a></p>
            </article>
            <article class="home-project-card selected-work__card home-mission-card home-mission-card--featured"><p class="home-mission-card__label pixel-font"><?php echo esc_html( 'creative work atlas' ); ?></p><h3 class="pixel-font"><?php echo esc_html( 'AFTERIMAGE / Vancouver' ); ?></h3><p><?php echo esc_html( 'A living constellation of Vancouver studios, engineering roles, cultural life, and creative possibilities. Explore the city.' ); ?></p><a class="pixel-button" href="<?php echo esc_url( home_url( '/afterimage/' ) ); ?>"><?php echo esc_html( 'Explore the atlas' ); ?></a></article>
            <article class="home-project-card selected-work__card home-mission-card"><p class="home-mission-card__label pixel-font"><?php echo esc_html( 'civic arcade world' ); ?></p><h3 class="pixel-font"><?php echo esc_html( 'Gastown Simulator' ); ?></h3><p><?php echo esc_html( 'A playable Vancouver corridor built from civic data, route logic, street mood, and arcade-map obsession.' ); ?></p><a class="pixel-button" href="<?php echo esc_url( home_url( '/gastown-sim/' ) ); ?>"><?php echo esc_html( 'Walk Gastown' ); ?></a></article>
            <article class="home-project-card selected-work__card home-mission-card"><p class="home-mission-card__label pixel-font"><?php echo esc_html( 'audio notes' ); ?></p><h3 class="pixel-font"><?php echo esc_html( 'Track Analyzer' ); ?></h3><p><?php echo esc_html( 'Upload an MP3 and get clear notes on feel, lyrics, structure, and what might actually help the track.' ); ?></p><a class="pixel-button" href="<?php echo esc_url( home_url( '/suzys-track-analyzer/' ) ); ?>"><?php echo esc_html( 'Analyze track' ); ?></a></article>
            <article class="home-project-card selected-work__card home-mission-card"><p class="home-mission-card__label pixel-font"><?php echo esc_html( 'early music tool' ); ?></p><h3 class="pixel-font"><?php echo esc_html( 'Loop Lab' ); ?></h3><p><?php echo esc_html( 'A browser tape deck for playing first, looping fast, and stacking little mistakes on purpose.' ); ?></p><a class="pixel-button" href="<?php echo esc_url( home_url( '/loop-lab/' ) ); ?>"><?php echo esc_html( 'Make noise' ); ?></a></article>
            <article class="home-project-card selected-work__card home-mission-card"><p class="home-mission-card__label pixel-font"><?php echo esc_html( 'recording oracle' ); ?></p><h3 class="pixel-font"><?php echo esc_html( 'What Would Steve Do' ); ?></h3><p><?php echo esc_html( 'A quote-backed recording prompt machine for mixes with too much nonsense and not enough nerve.' ); ?></p><a class="pixel-button" href="<?php echo esc_url( home_url( '/albini-qa/' ) ); ?>"><?php echo esc_html( 'Ask Steve' ); ?></a></article>
            <article class="home-project-card selected-work__card home-mission-card"><p class="home-mission-card__label pixel-font"><?php echo esc_html( 'soft machine' ); ?></p><h3 class="pixel-font"><?php echo esc_html( 'ASMR Lab' ); ?></h3><p><?php echo esc_html( 'Procedural sound and visual rituals, currently mutating into a stranger browser lab.' ); ?></p><a class="pixel-button" href="<?php echo esc_url( home_url( '/asmr-lab/' ) ); ?>"><?php echo esc_html( 'Enter lab' ); ?></a></article>
            <article class="home-project-card selected-work__card home-mission-card"><p class="home-mission-card__label pixel-font"><?php echo esc_html( 'discography' ); ?></p><h3 class="pixel-font"><?php echo esc_html( 'Music / Records' ); ?></h3><p><?php echo esc_html( 'Solo releases, past bands, touring history, and the music side of the machine.' ); ?></p><a class="pixel-button" href="<?php echo esc_url( home_url( '/music-releases/' ) ); ?>"><?php echo esc_html( 'Listen' ); ?></a></article>
        </div>
    </section>

    <section id="music" class="music-world home-unlocks crt-block" aria-labelledby="music-world-title">
        <p class="home-section-kicker pixel-font"><?php echo esc_html( 'UNLOCKS' ); ?></p>
        <h2 id="music-world-title" class="pixel-font"><?php echo esc_html( 'Music / tools / contact' ); ?></h2>
        <p><?php echo esc_html( 'The records, the builds, and the places where those two things start interfering with each other.' ); ?></p>
        <div class="home-cta-row">
            <a class="pixel-button" href="https://suzyeaston.bandcamp.com" target="_blank" rel="noopener noreferrer"><?php echo esc_html( 'Bandcamp' ); ?></a>
            <a class="pixel-button" href="<?php echo esc_url( home_url( '/bio/' ) ); ?>"><?php echo esc_html( 'Bio' ); ?></a>
            <button class="pixel-button" type="button" data-contact-trigger aria-haspopup="dialog" aria-controls="contact-suzy-modal"><?php echo esc_html( 'Contact' ); ?></button>
        </div>
    </section>

    <section class="home-territory" aria-label="Territory acknowledgement">
        <p><?php echo esc_html( 'This site is made in Vancouver, on the shared, unceded, ancestral territories of the xʷməθkʷəy̓əm (Musqueam), Sḵwx̱wú7mesh Úxwumixw (Squamish Nation), and səlilwətaɬ (Tsleil-Waututh) Nations.' ); ?></p>
    </section>

</main>

<?php get_footer(); ?>

