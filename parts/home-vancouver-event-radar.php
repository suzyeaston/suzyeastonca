<?php
/** Single homepage event scanner, using the same normalized records as the hub. */
if ( ! function_exists( 'suzy_yvr_events_home_preview' ) ) { return; }
$radar_events = suzy_yvr_events_home_preview( suzy_yvr_events_records( 'upcoming' ) );
?>
<section class="home-event-radar" aria-labelledby="home-event-radar-title">
    <header class="home-event-radar__head">
        <div>
            <p class="pixel-font home-event-radar__kicker">YVR // SIGNAL SCANNER</p>
            <h2 id="home-event-radar-title" class="pixel-font">VANCOUVER EVENTS</h2>
            <p class="home-event-radar__sub">Tech / live sound / independent culture</p>
        </div>
        <svg class="home-event-radar__sprite" viewBox="0 0 48 24" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="#f5a4df" d="M20 0h8v4h4v4h8v4h4v8h-8v-4h-8v8h-8v-8h-8v4H4v-8h4V8h8V4h4z"/><path fill="#9bffdc" d="M22 4h4v8h-4zM8 12h4v4H8zm28 0h4v4h-4z"/><path fill="#f9ed82" d="M22 20h4v4h-4z"/></svg>
    </header>
    <?php if ( empty( $radar_events ) ) : ?>
        <p class="home-event-radar__sub">No upcoming signals in the current index. Browse the full calendar.</p>
    <?php else : ?>
        <ol class="home-event-radar__list">
            <?php foreach ( $radar_events as $event ) :
                $event_start = (int) $event['start'];
                $tz = suzy_vte_vancouver_timezone( $event_start );
                $scene = count( $event['tracks'] ) > 1 ? 'MIXED' : ( in_array( 'tech', $event['tracks'], true ) ? 'TECH' : 'CULTURE' );
                $genre = '';
                foreach ( [ 'punk', 'metal', 'indie' ] as $key ) { if ( in_array( 'culture:' . $key, $event['topics'], true ) ) { $genre = $key; break; } }
                $accent = $genre ?: strtolower( $scene );
                ?>
                <li class="home-event-radar__item home-event-radar__item--<?php echo esc_attr( $accent ); ?>">
                    <div class="home-event-radar__meta">
                        <span class="home-event-radar__scene"><?php echo esc_html( $genre ? strtoupper( $genre ) : $scene ); ?></span>
                        <time datetime="<?php echo esc_attr( wp_date( 'c', $event_start, $tz ) ); ?>"><?php echo esc_html( wp_date( 'D M j / g:i a', $event_start, $tz ) . ( $event_start >= 1772964000 ? ' PCT' : ' ' . wp_date( 'T', $event_start, $tz ) ) ); ?></time>
                    </div>
                    <a class="home-event-radar__title" href="<?php echo esc_url( $event['url'] ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $event['title'] ); ?></a>
                    <p class="home-event-radar__venue"><?php echo esc_html( $event['location'] ?: $event['source'] ); ?></p>
                    <?php if ( ! empty( $event['time_note'] ) ) : ?><p class="home-event-radar__note"><?php echo esc_html( $event['time_note'] ); ?></p><?php endif; ?>
                </li>
            <?php endforeach; ?>
        </ol>
    <?php endif; ?>
    <nav class="home-event-radar__links" aria-label="Explore Vancouver event channels">
        <a class="home-event-radar__primary pixel-font" href="<?php echo esc_url( home_url( '/vancouver-events/' ) ); ?>">OPEN FULL CALENDAR +</a>
        <a href="<?php echo esc_url( home_url( '/vancouver-events/?yve_track=tech' ) ); ?>">Tech</a>
        <a href="<?php echo esc_url( home_url( '/vancouver-events/?yve_track=culture' ) ); ?>">Music &amp; culture</a>
        <a href="<?php echo esc_url( home_url( '/vancouver-events/?yve_view=archive' ) ); ?>">Archive</a>
    </nav>
    <p class="home-event-radar__sources">Verify listings with organizers. <a href="<?php echo esc_url( home_url( '/vancouver-tech-events/' ) ); ?>">Tech sources</a> / <a href="<?php echo esc_url( home_url( '/vancouver-music-culture/' ) ); ?>">Venue directory</a></p>
</section>
