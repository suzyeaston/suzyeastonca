<section id="feature-previews" class="home-feature-previews" aria-labelledby="feature-previews-title">
    <p class="home-section-kicker pixel-font"><?php echo esc_html( 'live previews' ); ?></p>
    <h2 id="feature-previews-title" class="pixel-font"><?php echo esc_html( 'FEATURE BUILDS' ); ?></h2>
    <p class="home-feature-previews__lede"><?php echo esc_html( 'Terminal windows into the stuff. No brochureware.' ); ?></p>

    <div class="home-feature-previews__grid home-feature-previews__grid--single">
        <article class="home-feature-preview home-feature-preview--static" aria-labelledby="home-preview-gastown-title">
            <header class="home-feature-preview__head">
                <p class="home-feature-preview__label pixel-font"><?php echo esc_html( 'civic arcade world' ); ?></p>
                <h3 id="home-preview-gastown-title" class="home-feature-preview__title pixel-font"><?php echo esc_html( 'Gastown Simulator' ); ?></h3>
                <p class="home-feature-preview__tagline"><?php echo esc_html( 'Walk from Waterfront Station to the Steam Clock, then turn toward Canada Place and the mountains.' ); ?></p>
            </header>

            <div class="home-feature-preview__terminal">
                <div class="home-feature-preview__scan" aria-hidden="true"></div>
                <div class="home-feature-preview__shell">
                    <div class="home-feature-preview__shell-bar pixel-font">
                        <span class="home-feature-preview__dots" aria-hidden="true"><i></i><i></i><i></i></span>
                        <span class="home-feature-preview__path">gastown@yvr — sim --corridor</span>
                        <span class="home-feature-preview__build">civic GIS / 3D</span>
                    </div>
                    <div class="home-feature-preview__shell-body">
                        <p class="home-feature-preview__prompt pixel-font"><span class="home-feature-preview__sigil">$</span> ./walk --from=waterfront<span class="home-feature-preview__caret" aria-hidden="true"></span></p>
                        <p class="home-feature-preview__verdict home-feature-preview__verdict--ok"><?php echo esc_html( 'CORRIDOR LIVE' ); ?></p>
                        <p class="home-feature-preview__verdict-sub"><?php echo esc_html( 'Real street geometry, wandering locals, and a Canada Place harbour vista.' ); ?></p>
                        <p class="home-feature-preview__meta"><?php echo esc_html( 'Waterfront Station → Water Street → Steam Clock' ); ?></p>
                    </div>
                </div>

                <div class="home-feature-preview__readout" aria-hidden="true">
                    <div class="home-feature-preview__cell home-feature-preview__cell--ok">
                        <span class="home-feature-preview__value">292m</span>
                        <span class="home-feature-preview__stat-label pixel-font"><?php echo esc_html( 'ROUTE' ); ?></span>
                    </div>
                    <div class="home-feature-preview__cell home-feature-preview__cell--warn">
                        <span class="home-feature-preview__value">06</span>
                        <span class="home-feature-preview__stat-label pixel-font"><?php echo esc_html( 'LANDMARKS' ); ?></span>
                    </div>
                    <div class="home-feature-preview__cell home-feature-preview__cell--dim">
                        <span class="home-feature-preview__value">01</span>
                        <span class="home-feature-preview__stat-label pixel-font"><?php echo esc_html( 'HARBOUR' ); ?></span>
                    </div>
                    <div class="home-feature-preview__cell home-feature-preview__cell--dim">
                        <span class="home-feature-preview__value">3D</span>
                        <span class="home-feature-preview__stat-label pixel-font"><?php echo esc_html( 'WORLD' ); ?></span>
                    </div>
                </div>
            </div>

            <a class="pixel-button home-feature-preview__cta" href="<?php echo esc_url( home_url( '/gastown-sim/' ) ); ?>"><?php echo esc_html( 'Walk Gastown' ); ?></a>
        </article>

    </div>
</section>
