<?php
/** Single homepage event scanner, using the same normalized records as the hub. */
if ( ! function_exists( 'suzy_yvr_events_home_preview' ) ) { return; }
$radar_now = time();
$radar_events = suzy_yvr_events_home_preview( suzy_yvr_events_records( 'upcoming', $radar_now ), 5, $radar_now );
if ( count( $radar_events ) > 1 ) {
    $lead = 0;
    foreach ( $radar_events as $i => $candidate ) {
        if ( suzy_yvr_events_home_score( $candidate, $radar_now, false ) > suzy_yvr_events_home_score( $radar_events[ $lead ], $radar_now, false ) ) { $lead = $i; }
    }
    $hero_event = array_splice( $radar_events, $lead, 1 );
    $radar_events = array_merge( $hero_event, $radar_events );
}
?>
<section class="home-event-radar" data-event-encounter aria-labelledby="home-event-radar-title">
    <header class="home-event-radar__head">
        <div>
            <p class="pixel-font home-event-radar__kicker">YVR / AFTER DARK</p>
            <h2 id="home-event-radar-title" class="pixel-font">VANCOUVER EVENTS</h2>
            <p class="home-event-radar__sub">A handpicked atlas of gigs, art, technology and hockey.</p>
        </div>
        <svg class="home-event-radar__sprite" viewBox="0 0 48 24" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="#f5a4df" d="M20 0h8v4h4v4h8v4h4v8h-8v-4h-8v8h-8v-8h-8v4H4v-8h4V8h8V4h4z"/><path fill="#9bffdc" d="M22 4h4v8h-4zM8 12h4v4H8zm28 0h4v4h-4z"/><path fill="#f9ed82" d="M22 20h4v4h-4z"/></svg>
    </header>
    <div class="home-event-radar__hud">
        <span class="home-event-radar__hud-label"><i aria-hidden="true"></i><span data-encounter-state>CITY INDEX</span></span>
        <span aria-hidden="true" class="home-event-radar__meter"><i></i><i></i><i></i><i></i><i></i><i></i></span>
        <span class="home-event-radar__count"><?php echo esc_html( sprintf( '%02d ENCOUNTERS', count( $radar_events ) ) ); ?></span>
        <button type="button" class="home-event-radar__replay" data-encounter-replay hidden>↻ Replay</button>
    </div>
    <div class="home-event-radar__field">
    <div class="home-event-radar__scan" aria-hidden="true"></div>
    <?php if ( empty( $radar_events ) ) : ?>
        <p class="home-event-radar__sub">No upcoming encounters in the current index. Browse the full calendar.</p>
    <?php else : ?>
        <ol class="home-event-radar__list">
            <?php foreach ( $radar_events as $index => $event ) :
                $event_start = (int) $event['start'];
                $tz = suzy_vte_vancouver_timezone( $event_start );
                $scene = count( $event['tracks'] ) > 1 ? 'MIXED' : ( in_array( 'sports', $event['tracks'], true ) ? 'HOCKEY' : ( in_array( 'tech', $event['tracks'], true ) ? 'TECH' : 'CULTURE' ) );
                $genre = '';
                foreach ( [ 'punk', 'metal', 'indie' ] as $key ) { if ( in_array( 'culture:' . $key, $event['topics'], true ) ) { $genre = $key; break; } }
                $accent = $genre ?: strtolower( $scene );
                ?>
                <li class="home-event-radar__item home-event-radar__item--<?php echo esc_attr( $accent ); ?><?php echo 0 === $index ? ' home-event-radar__item--lead' : ''; ?>" style="--arrival:<?php echo (int) $index; ?>" data-encounter-item>
                    <span class="home-event-radar__target" aria-hidden="true"><i></i><b><?php echo esc_html( sprintf( '%02d', $index + 1 ) ); ?></b></span>
                    <div class="home-event-radar__packet">
                    <div class="home-event-radar__meta">
                        <span class="home-event-radar__scene"><?php echo esc_html( $genre ? strtoupper( $genre ) : $scene ); ?></span>
                        <time datetime="<?php echo esc_attr( wp_date( 'c', $event_start, $tz ) ); ?>"><?php echo esc_html( wp_date( 'D M j / g:i a', $event_start, $tz ) . ( $event_start >= 1772964000 ? ' PCT' : ' ' . wp_date( 'T', $event_start, $tz ) ) ); ?></time>
                    </div>
                    <a class="home-event-radar__title" href="<?php echo esc_url( $event['url'] ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $event['title'] ); ?></a>
                    <p class="home-event-radar__venue"><?php echo esc_html( $event['location'] ?: $event['source'] ); ?></p>
                    <?php if ( ! empty( $event['time_note'] ) ) : ?><p class="home-event-radar__note"><?php echo esc_html( $event['time_note'] ); ?></p><?php endif; ?>
                    </div>
                </li>
            <?php endforeach; ?>
        </ol>
    <?php endif; ?>
    </div>
    <a class="home-event-radar__portal" href="<?php echo esc_url( home_url( '/vancouver-events/' ) ); ?>">
        <svg class="home-event-radar__portal-art" viewBox="0 0 112 80" aria-hidden="true" focusable="false">
            <g fill="none" stroke-width="1.5"><ellipse cx="56" cy="40" rx="48" ry="32" stroke="#9b74e4" stroke-dasharray="4 4"/><ellipse cx="56" cy="40" rx="37" ry="27" stroke="#ff9be5"/><ellipse cx="56" cy="40" rx="27" ry="20" stroke="#78ffe5"/><path stroke="#c6a0ff" d="M0 40h25m62 0h25M56 0v14m0 52v14M16 12l19 15m42 26 19 15M16 68l19-15m42-26 19-15"/></g>
            <path fill="#e3fff6" d="M53 22h6v8h8v6h9v8h-9v-4h-8v15h-6V40h-8v4h-9v-8h9v-6h8z"/><path fill="#ff9be5" d="M53 55h6v9h-6z"/>
        </svg>
        <span class="home-event-radar__portal-copy"><span class="home-event-radar__portal-kicker">YVR / FREE ROAM</span><span class="home-event-radar__portal-title">EXPLORE VANCOUVER</span><span class="home-event-radar__portal-sub">All upcoming events / archive</span></span>
        <span class="home-event-radar__portal-arrow" aria-hidden="true">»</span>
    </a>
    <nav class="home-event-radar__links" aria-label="Explore Vancouver event channels">
        <a href="<?php echo esc_url( home_url( '/vancouver-events/?yve_track=tech' ) ); ?>">Tech</a>
        <a href="<?php echo esc_url( home_url( '/vancouver-events/?yve_track=culture' ) ); ?>">Music &amp; culture</a>
        <a href="<?php echo esc_url( home_url( '/vancouver-events/?yve_track=sports' ) ); ?>">Hockey</a>
        <a href="<?php echo esc_url( home_url( '/vancouver-events/?yve_view=archive' ) ); ?>">Archive</a>
    </nav>
    <p class="home-event-radar__sources">Verify listings with organizers. <a href="<?php echo esc_url( home_url( '/vancouver-tech-events/' ) ); ?>">Tech sources</a> / <a href="<?php echo esc_url( home_url( '/vancouver-music-culture/' ) ); ?>">Venue directory</a></p>
</section>
