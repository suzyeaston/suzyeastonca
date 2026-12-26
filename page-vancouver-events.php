<?php
/*
Template Name: Vancouver Events
*/
get_header();
require_once __DIR__ . '/inc/vancouver-events-weather.php';

$filters = suzy_yvr_events_filters( $_GET );
$events_all = suzy_yvr_events_records( $filters['view'] );
$years = 'archive' === $filters['view'] ? suzy_yvr_events_archive_years( $events_all ) : [];
if ( 'archive' === $filters['view'] && ! in_array( $filters['year'], $years, true ) ) {
    $filters['year'] = $years[0] ?? '';
}
$hoods = suzy_yvr_neighborhoods();
$hood_counts = suzy_yvr_neighbourhood_counts( $events_all, $filters );
$active_hoods = array_intersect_key( $hoods, $hood_counts );
$hood_reset = ! isset( $active_hoods[$filters['neighborhood']] );
if ( $hood_reset ) { $filters['neighborhood'] = 'all'; $filters['page'] = 1; }
$events_filtered = suzy_yvr_events_filter( $events_all, $filters );
$per_page = suzy_yvr_events_page_size( $filters );
$total = count( $events_filtered );
$pages = max( 1, (int) ceil( $total / $per_page ) );
$page = min( $filters['page'], $pages );
$events_shown = array_slice( $events_filtered, ( $page - 1 ) * $per_page, $per_page );
$topics = suzy_yvr_events_topics();
$weather_now = time();
$nye = 'upcoming' === $filters['view'] ? suzy_yvr_nye_board( $events_all, $weather_now ) : [];
$forecast = 'upcoming' === $filters['view'] && array_filter( $events_shown, static fn( $e ) => suzy_yvr_weather_local( $e ) && $e['start'] >= $weather_now && $e['start'] < $weather_now + 7 * 86400 ) ? suzy_yvr_weather_forecast() : [];
$facet_counts = [];
foreach ( $events_all as $record ) {
    foreach ( $record['topics'] as $tag ) { $facet_counts[ $tag ] = ( $facet_counts[ $tag ] ?? 0 ) + 1; }
}
$mission_groups = [
    '01 / HACKER DISTRICT' => [ 'hacker:all'=>'All hacker culture', 'hacker:security'=>'Security / CTF', 'hacker:radio'=>'Radio / mesh', 'hacker:hardware'=>'Hardware lab', 'hacker:privacy'=>'Privacy / cypherpunk', 'hacker:foss'=>'Linux / FOSS', 'hacker:games'=>'Game jams', 'hacker:robotics'=>'Robotics', 'hacker:creative'=>'Creative coding', 'hacker:build'=>'Hackathons' ],
    '02 / AFTER DARK' => [ 'culture:music'=>'Live music', 'culture:punk'=>'Punk', 'culture:metal'=>'Metal', 'culture:indie'=>'Indie / noise rock', 'culture:rock'=>'Heavy rock', 'culture:classical'=>'Classical', 'culture:acoustic'=>'Acoustic / folk', 'culture:jazz'=>'Jazz / blues', 'culture:hiphop'=>'Hip-hop / R&B', 'culture:experimental'=>'Experimental', 'culture:electronic'=>'Electronic', 'culture:jams'=>'Jams / open mics', 'culture:music-tech'=>'Sound art', 'culture:immersive'=>'Immersive' ],
    '03 / FUTURE CITY' => [ 'tech:ai'=>'AI', 'tech:developer'=>'Dev', 'tech:infrastructure'=>'Infrastructure', 'tech:creative'=>'Creative tech', 'culture:poetry'=>'Words', 'culture:ideas'=>'Ideas', 'culture:arts'=>'Art', 'culture:film'=>'Cinema', 'culture:comedy'=>'Comedy', 'tech:startup'=>'Startups' ],
];
$base = home_url( '/vancouver-events/' );

$guide_choice = suzy_yvr_guide_choice( $_GET );
$guide_moods = suzy_yvr_guide_moods();
$guide_windows = suzy_yvr_guide_windows();
$guide_picks = [];
if ( 'upcoming' === $filters['view'] ) {
    $guide_picks = suzy_yvr_guide_picks( $events_all, $guide_choice['mood'], $guide_choice['when'], $weather_now );
    // An untouched landing page can look to tomorrow when tonight's window is empty.
    // Explicit choices are never silently changed.
    if ( ! $guide_choice['explicit'] && ! $guide_picks ) {
        $guide_choice['when'] = 'tomorrow';
        $guide_picks = suzy_yvr_guide_picks( $events_all, $guide_choice['mood'], 'tomorrow', $weather_now );
    }
}
$calendar_open = suzy_yvr_guide_calendar_open( $filters, $_GET );

$base_args = [
    'yve_view' => $filters['view'], 'yve_browse' => '1',
    'yve_track' => $filters['track'],
    'yve_topic' => $filters['topic'], 'yve_hood' => $filters['neighborhood'],
    'yve_q' => $filters['q'],
];
if ( 'archive' === $filters['view'] ) {
    $base_args['yve_year'] = $filters['year'];
    $base_args['yve_month'] = $filters['month'];
} else {
    $base_args['yve_period'] = $filters['period'];
    $base_args['yve_focus'] = $filters['focus'];
    $base_args['yve_day'] = $filters['day'];
}
$link_for_page = static function ( int $number ) use ( $base_args, $base ): string {
    return add_query_arg( array_merge( $base_args, [ 'yve_page' => $number ] ), $base ) . '#events';
};
$months = array_fill( 1, 12, 0 );
if ( 'archive' === $filters['view'] ) {
    foreach ( $events_filtered as $event ) {
        $start = (int) $event['start'];
        ++$months[ (int) wp_date( 'n', $start, suzy_vte_vancouver_timezone( $start ) ) ];
    }
}
?>
<main id="main-content" class="yve" role="main">

    <?php if ( 'upcoming' === $filters['view'] ) : ?>
        <section id="suzy-guide" class="yve__guide" aria-labelledby="yve-guide-title">
            <div class="yve__guide-intro">
                <figure class="yve__guide-portrait">
                    <div class="yve__guide-portrait-label"><span class="pixel-font">PLAYER 1</span><span>SUZY</span></div>
                    <img src="<?php echo esc_url( get_template_directory_uri() . '/assets/brand/suzy-granville-portrait.webp?v=1' ); ?>"
                        width="704" height="704" decoding="async" alt="Pixel-art Suzy with lavender and blue hair, clear glasses, white headphones and her bass on rainy Granville Street, looking south toward Smithe Street with the Orpheum and Vogue signs on different blocks.">
                    <figcaption class="yve__guide-portrait-caption">
                        <span>Granville &amp; Smithe</span>
                    </figcaption>
                </figure>
                <div class="yve__guide-console">
                    <header class="yve__guide-dialogue">
                        <h1 id="yve-guide-title" class="pixel-font">Vancouver Events</h1>
                        <p class="yve__guide-greeting">What's up? What should we do after work today?</p>
                        <p class="yve__guide-response"><?php echo esc_html( $guide_moods[$guide_choice['mood']][1] ); ?> Pick a vibe and a time.</p>
                    </header>
                    <form class="yve__guide-form" action="<?php echo esc_url( $base . '#suzy-guide' ); ?>" method="get">
                        <fieldset class="yve__guide-moods">
                            <legend>What's the mood?</legend>
                            <?php foreach ( $guide_moods as $key => $mood ) : ?>
                                <label class="yve__guide-mood">
                                    <input type="radio" name="yve_mood" value="<?php echo esc_attr( $key ); ?>"<?php echo $guide_choice['mood'] === $key ? ' checked' : ''; ?>>
                                    <span><?php echo esc_html( $mood[0] ); ?></span>
                                </label>
                            <?php endforeach; ?>
                        </fieldset>
                        <div class="yve__guide-actions">
                            <div class="yve__field"><label for="yve-guide-when">When?</label><select name="yve_when" id="yve-guide-when">
                                <?php foreach ( $guide_windows as $key => $label ) : ?>
                                    <option value="<?php echo esc_attr( $key ); ?>"<?php echo $guide_choice['when'] === $key ? ' selected' : ''; ?>><?php echo esc_html( $label ); ?></option>
                                <?php endforeach; ?>
                            </select></div>
                            <button type="submit" class="yve__guide-go">Find my side quests →</button>
                        </div>
                    </form>
                </div>
            </div>
            <div class="yve__guide-results" aria-labelledby="yve-guide-results-title">
                <div class="yve__guide-results-header"><h2 id="yve-guide-results-title">Side quests</h2><span><?php echo esc_html( $guide_windows[$guide_choice['when']] ); ?> · Vancouver time</span></div>
                <?php if ( ! $guide_picks ) : ?>
                    <p class="yve__guide-empty">Nothing promising captured for this combo. Try a different vibe or time — empty listings don't mean the city is dead.</p>
                    <a class="yve__guide-alternative" rel="nofollow" href="<?php echo esc_url( add_query_arg( [ 'yve_when' => 'week', 'yve_mood' => $guide_choice['mood'] ], $base ) . '#suzy-guide' ); ?>">Look at the next 7 days →</a>
                <?php else : ?>
                    <div class="yve__guide-picks">
                        <?php foreach ( $guide_picks as $event ) :
                            $start = (int) $event['start'];
                            $tz = suzy_vte_vancouver_timezone( $start );
                            ?>
                            <article class="yve__guide-pick">
                                <time datetime="<?php echo esc_attr( gmdate( 'c', $start ) ); ?>"><?php echo esc_html( wp_date( 'D M j · g:i a', $start, $tz ) ); ?></time>
                                <h3><a href="<?php echo esc_url( $event['url'] ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $event['title'] ); ?> ↗</a></h3>
                                <p><?php echo esc_html( $event['location'] ?: 'Location details with organizer' ); ?></p>
                                <?php if ( ! empty( $event['time_note'] ) ) : ?><p class="yve__guide-note"><?php echo esc_html( $event['time_note'] ); ?></p><?php endif; ?>
                                <button type="button" class="yve__save" data-yve-save data-yve-event="<?php echo esc_attr( wp_json_encode( [
                                    'id' => $event['id'], 'title' => $event['title'], 'start' => $start, 'end' => $event['end'],
                                    'url' => $event['url'], 'location' => $event['location'], 'source' => $event['source'], 'timeNote' => $event['time_note'],
                                ] ) ); ?>" aria-pressed="false">♡ Save event</button>
                            </article>
                        <?php endforeach; ?>
                    </div>
                    <p class="yve__guide-footnote">A shortlist from captured listings, not live ticket inventory. Check with the organizer.</p>
                <?php endif; ?>
            </div>
        </section>
    <?php else : ?>
        <header class="yve__hero"><div class="yve__hero-copy"><h1>Vancouver Events Archive</h1><p class="yve__lead">The gigs and gatherings we've captured.</p></div></header>
    <?php endif; ?>
    <nav class="yve__jump yve__guide-jump" aria-label="Explore the city">
        <?php if ( 'archive' === $filters['view'] ) : ?><a href="<?php echo esc_url( $base ); ?>">Back to Pixel Suzy</a><?php endif; ?>
        <a href="#events">All listings ↓</a><a href="#filters">Search &amp; filters ↓</a><a href="#yve-lineup">♡ My lineup</a>
        <?php if ( 'upcoming' === $filters['view'] ) : ?><a href="#cinema">Now playing ↓</a><?php endif; ?>
        <?php if ( $nye ) : ?><a href="#new-years-eve">NYE 2026 ↓</a><?php endif; ?>
        <?php if ( 'upcoming' === $filters['view'] ) : ?><a rel="nofollow" href="<?php echo esc_url( add_query_arg( [ 'yve_view' => 'archive' ], $base ) . '#events' ); ?>">Archive ↗</a><?php endif; ?>
    </nav>

    <?php if ( 'upcoming' === $filters['view'] && function_exists( 'suzy_power_panel' ) ) { suzy_power_panel( true ); } ?>
    <?php if ( 'upcoming' === $filters['view'] && function_exists( 'suzy_transit_panel' ) ) { suzy_transit_panel( 'events' ); } ?>
    <?php if ( 'upcoming' === $filters['view'] && function_exists( 'suzy_telecom_panel' ) ) { suzy_telecom_panel( 'events' ); } ?>

    <section id="yve-lineup" class="yve__lineup" aria-labelledby="yve-lineup-title">
        <details class="yve__lineup-drawer">
            <summary><span id="yve-lineup-title" class="pixel-font">♡ MEMORY CARD / MY LINEUP</span><span id="yve-lineup-count" class="yve__lineup-counter" aria-live="polite">0</span><span class="yve__drawer-hint">Open / export</span></summary>
            <div class="yve__lineup-top">
                <div><p>Tap <strong>♡ Save event</strong> to collect your picks. No account needed.</p></div>
                <div class="yve__lineup-controls">
                    <button type="button" data-yve-export="ics" disabled>↓ Calendar (.ics)</button>
                    <button type="button" data-yve-export="csv" disabled>↓ Spreadsheet (.csv)</button>
                    <button type="button" id="yve-lineup-clear" disabled>Clear lineup</button>
                </div>
            </div>
            <p class="yve__lineup-privacy">Saved only on this device/browser; saving doesn't reserve a spot or RSVP.</p>
            <p id="yve-lineup-empty" class="yve__lineup-empty">NO SAVED EVENTS YET</p>
            <ol id="yve-lineup-items" class="yve__saved-items" aria-label="Your saved events"></ol>
            <noscript><p>Enable JavaScript to save and export events.</p></noscript>
        </details>
        <p id="yve-lineup-message" class="yve__lineup-message" role="status" aria-live="polite"></p>
    </section>

    <?php if ( $nye ) : ?>
        <details id="new-years-eve" class="yve__drawer yve__drawer--nye" data-yve-drawer><summary><span>✦ New Year's Eve 2026</span><span class="yve__drawer-meta"><?php echo count( $nye['cards'] ); ?> picks</span></summary>
        <section class="yve__nye" aria-labelledby="yve-nye-title">
            <header class="yve__nye-header">
                <div>
                    <p class="yve__nye-date">THU · DEC 31, 2026</p>
                    <h2 id="yve-nye-title" class="pixel-font">NEW YEAR'S EVE // 2026</h2>
                    <p>Ring in 2027 with DIY dancefloors, real musicians, comedy, 70mm and a few side quests.</p>
                </div>
                <span class="yve__nye-sprite" aria-hidden="true"></span>
            </header>
            <?php if ( $nye['arcade_open'] ) : ?>
                <aside class="yve__nye-sidequest" aria-label="Daytime side quest">
                    <div><h3>HIGH SCORE / VanCity Pinball &amp; Arcade</h3><p>Retro cabinets and pinball on Commercial Drive. Special holiday hours: 1–10 PM, 1739 Venables St. Not a midnight party.</p></div>
                    <a href="https://vancitypinball.com/" target="_blank" rel="noopener noreferrer">Hours &amp; admission ↗</a>
                </aside>
            <?php endif; ?>
            <?php if ( empty( $nye['cards'] ) ) : ?>
                <p class="yve__nye-note">No matching upcoming picks captured. Check the organizer calendars below.</p>
            <?php else : ?>
                <?php foreach ( [ array_slice( $nye['cards'], 0, 6 ), array_slice( $nye['cards'], 6 ) ] as $extra => $picks ) :
                    if ( ! $picks ) { continue; }
                    if ( $extra ) : ?><details class="yve__nye-more"><summary>Explore <?php echo count( $picks ); ?> more NYE picks</summary><?php endif; ?>
                <div class="yve__nye-grid">
                    <?php foreach ( $picks as $pick ) : ?>
                        <article class="yve__nye-card">
                            <p class="yve__nye-scene"><?php echo esc_html( $pick['scene'] ); ?></p>
                            <h3><?php echo esc_html( $pick['venue'] ); ?></h3>
                            <p class="yve__nye-description"><?php echo esc_html( $pick['description'] ); ?></p>
                            <?php foreach ( $pick['events'] as $event ) : ?>
                                <div class="yve__nye-occurrence">
                                    <time datetime="<?php echo esc_attr( gmdate( 'c', $event['start'] ) ); ?>"><?php echo esc_html( wp_date( 'g:i a', $event['start'], suzy_vte_vancouver_timezone( $event['start'] ) ) ); ?></time>
                                    <a href="<?php echo esc_url( $event['url'] ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $event['title'] ); ?> ↗</a>
                                    <?php if ( $event['time_note'] ) : ?><p class="yve__nye-time"><?php echo esc_html( $event['time_note'] ); ?></p><?php endif; ?>
                                    <button type="button" class="yve__save" data-yve-save data-yve-event="<?php echo esc_attr( wp_json_encode( [
                                        'id' => $event['id'], 'title' => $event['title'], 'start' => $event['start'], 'end' => $event['end'],
                                        'url' => $event['url'], 'location' => $event['location'], 'source' => $event['source'], 'timeNote' => $event['time_note'],
                                    ] ) ); ?>" aria-pressed="false">♡ Save event</button>
                                </div>
                            <?php endforeach; ?>
                        </article>
                    <?php endforeach; ?>
                </div>
                <?php if ( $extra ) : ?></details><?php endif; endforeach; ?>
            <?php endif; ?>
            <a class="yve__browse-day" rel="nofollow" href="<?php echo esc_url( add_query_arg( [ 'yve_day' => '2026-12-31' ], $base ) . '#events' ); ?>">Browse all Dec 31 listings ↓</a>
            <p class="yve__nye-note">Hacker watchlist: no confirmed Dec 31 build night captured. Check <a href="https://www.dctrl.wtf/" target="_blank" rel="noopener noreferrer">DCTRL</a> and <a href="https://vanhack.ca/events-calendar" target="_blank" rel="noopener noreferrer">Vancouver Hack Space</a> for holiday changes.</p>
            <p class="yve__nye-note">Organizer and artist listings checked Dec 25. Prices are published prices, not guaranteed inventory. All times Vancouver local. Check tickets, doors and availability before heading out.</p>
        </section></details>
    <?php endif; ?>

    <?php if ( 'upcoming' === $filters['view'] ) : ?>
        <details id="cinema" class="yve__drawer yve__drawer--cinema" data-yve-drawer><summary><span>▣ Now playing</span><span class="yve__drawer-meta">Rio + Park · 7 days</span></summary>
        <section class="yve__marquee" aria-labelledby="yve-cinema-title">
            <header class="yve__marquee-header">
                <h2 id="yve-cinema-title" class="pixel-font">NOW PLAYING</h2>
                <p>Support independent cinema · Next 7 days</p>
            </header>
            <div class="yve__marquee-grid">
            <?php foreach ( [
                'Rio Theatre' => [ 'slug' => 'rio', 'url' => 'https://riotheatre.ca/calendar/', 'host' => 'riotheatretickets.ca', 'neighbourhood' => 'Broadway & Commercial' ],
                'The Park Theatre' => [ 'slug' => 'park', 'url' => 'https://www.theparktheatre.ca/', 'host' => 'tickets.theparktheatre.ca', 'neighbourhood' => 'Cambie Village' ],
            ] as $theatre => $info ) :
                $programme = suzy_yvr_cinema_programme( $events_all, $info['host'], $weather_now );
            ?>
                <article class="yve__cinema yve__cinema--<?php echo esc_attr( $info['slug'] ); ?>">
                    <header class="yve__cinema-sign"><h3><?php echo esc_html( $theatre ); ?></h3><p class="yve__cinema-location"><?php echo esc_html( $info['neighbourhood'] ); ?></p></header>
                    <?php if ( empty( $programme ) ) : ?>
                        <p class="yve__cinema-empty">No showtimes captured. Check the theatre's schedule.</p>
                    <?php else : ?>
                        <?php foreach ( [ array_slice( $programme, 0, 5 ), array_slice( $programme, 5 ) ] as $extra => $shows ) :
                            if ( ! $shows ) { continue; }
                            if ( $extra ) : ?><details class="yve__cinema-more"><summary>More shows (<?php echo count( $shows ); ?>)</summary><?php endif; ?>
                        <ul class="yve__cinema-list">
                        <?php foreach ( $shows as $show ) : ?>
                            <li>
                                <h4><?php echo esc_html( $show['title'] ); ?></h4>
                                <?php foreach ( $show['days'] as $day => $screenings ) : ?>
                                    <div class="yve__cinema-day">
                                        <span class="yve__cinema-date"><?php echo esc_html( wp_date( 'D M j', $screenings[0]['start'], suzy_vte_vancouver_timezone( $screenings[0]['start'] ) ) ); ?></span>
                                        <div class="yve__showtimes">
                                        <?php foreach ( $screenings as $screening ) :
                                            $tz = suzy_vte_vancouver_timezone( $screening['start'] );
                                            $sold_out = preg_match( '/\bsold[\s-]+out\b/i', $screening['title'] . ' ' . ( $screening['time_note'] ?? '' ) );
                                            $label = wp_date( 'g:i a', $screening['start'], $tz );
                                            ?>
                                            <a href="<?php echo esc_url( $screening['url'] ); ?>" target="_blank" rel="noopener noreferrer" aria-label="<?php echo esc_attr( $show['title'] . ' — ' . wp_date( 'D M j, g:i a', $screening['start'], $tz ) . ( $sold_out ? ' — listed as sold out' : ' — box office' ) ); ?>"><time datetime="<?php echo esc_attr( gmdate( 'c', $screening['start'] ) ); ?>"><?php echo esc_html( $label ); ?></time><?php if ( $sold_out ) : ?> <span>Sold out</span><?php endif; ?></a>
                                        <?php endforeach; ?>
                                        </div>
                                    </div>
                                <?php endforeach; ?>
                            </li>
                        <?php endforeach; ?>
                        </ul>
                        <?php if ( $extra ) : ?></details><?php endif; endforeach; ?>
                    <?php endif; ?>
                    <a class="yve__cinema-schedule" href="<?php echo esc_url( $info['url'] ); ?>" target="_blank" rel="noopener noreferrer">Full schedule &amp; tickets ↗</a>
                </article>
            <?php endforeach; ?>
            </div>
            <p class="yve__marquee-note">Captured box-office listings · Verify showtimes and availability with the theatres.</p>
        </section></details>
    <?php endif; ?>

    <details id="filters" class="yve__drawer" data-yve-drawer<?php echo 'archive' === $filters['view'] ? ' open' : ''; ?>><summary><span>⌕ Search &amp; filters</span><span class="yve__drawer-meta">Topics · neighbourhoods · dates</span></summary>
    <section class="yve__filter-panel" aria-labelledby="yve-filter-heading">
        <div class="yve__filter-heading">
            <h2 id="yve-filter-heading" class="pixel-font">TUNE THE DIAL</h2>
            <p>Scene / topic / neighbourhood / date / search</p>
        </div>
        <form action="<?php echo esc_url( $base . '#events' ); ?>" class="yve__filters" method="get">
            <input type="hidden" name="yve_browse" value="1"><input type="hidden" name="yve_view" value="<?php echo esc_attr( $filters['view'] ); ?>">
            <div class="yve__field">
                <label for="yve-track">Scene</label>
                <select id="yve-track" name="yve_track">
                    <?php foreach ( [ 'all' => 'Everything', 'tech' => 'Tech & engineering', 'culture' => 'Music & culture' ] as $value => $label ) : ?>
                        <option value="<?php echo esc_attr( $value ); ?>"<?php echo $filters['track'] === $value ? ' selected' : ''; ?>><?php echo esc_html( $label ); ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
            <div class="yve__field">
                <label for="yve-topic">Topic</label>
                <select id="yve-topic" name="yve_topic">
                    <?php foreach ( $topics as $value => $label ) : ?>
                        <option value="<?php echo esc_attr( $value ); ?>"<?php echo $filters['topic'] === $value ? ' selected' : ''; ?>><?php echo esc_html( $label ); ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
            <div class="yve__field"><label for="yve-hood">Neighbourhood</label><select id="yve-hood" name="yve_hood">
                <?php foreach ( $active_hoods as $zone => $label ) : ?><option value="<?php echo esc_attr( $zone ); ?>"<?php echo $filters['neighborhood'] === $zone ? ' selected' : ''; ?>><?php echo esc_html( $label ); ?></option><?php endforeach; ?>
            </select></div>
            <?php if ( 'archive' === $filters['view'] ) : ?>
                <div class="yve__field yve__field--small">
                    <label for="yve-year">Year</label>
                    <select id="yve-year" name="yve_year">
                        <?php foreach ( $years as $year ) : ?>
                            <option value="<?php echo esc_attr( $year ); ?>"<?php echo $filters['year'] === $year ? ' selected' : ''; ?>><?php echo esc_html( $year ); ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
                <div class="yve__field yve__field--small">
                    <label for="yve-month">Month</label>
                    <select id="yve-month" name="yve_month">
                        <option value="all">All months</option>
                        <?php foreach ( range( 1, 12 ) as $month ) : ?>
                            <option value="<?php echo (int) $month; ?>"<?php echo (string) $month === $filters['month'] ? ' selected' : ''; ?>><?php echo esc_html( wp_date( 'F', strtotime( sprintf( '2026-%02d-01 12:00 UTC', $month ) ) ) ); ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
            <?php else : ?>
                <div class="yve__field">
                    <label for="yve-focus">Discovery</label>
                    <select id="yve-focus" name="yve_focus">
                        <option value="all"<?php echo 'all' === $filters['focus'] ? ' selected' : ''; ?>>All listings</option>
                        <option value="grassroots"<?php echo 'grassroots' === $filters['focus'] ? ' selected' : ''; ?>>Grassroots picks</option>
                    </select>
                </div>
                <div class="yve__field">
                    <label for="yve-day">Specific date (overrides window)</label>
                    <input id="yve-day" type="date" name="yve_day" value="<?php echo esc_attr( $filters['day'] ); ?>">
                </div>
                <div class="yve__field yve__field--small">
                    <label for="yve-period">When</label>
                    <select id="yve-period" name="yve_period">
                        <?php foreach ( [ 'all' => 'All upcoming', '7' => 'Next 7 days', '30' => 'Next 30 days', '90' => 'Next 90 days' ] as $value => $label ) : ?>
                            <option value="<?php echo esc_attr( $value ); ?>"<?php echo $filters['period'] === (string) $value ? ' selected' : ''; ?>><?php echo esc_html( $label ); ?></option>
                        <?php endforeach; ?>
                    </select>
                </div>
            <?php endif; ?>
            <div class="yve__field yve__field--search">
                <label for="yve-search">Search events, venues &amp; organizers</label>
                <input id="yve-search" name="yve_q" type="search" maxlength="80" value="<?php echo esc_attr( $filters['q'] ); ?>" placeholder="Try: mesh, CTF, synth, DCTRL, open mic">
            </div>
            <div class="yve__filter-actions">
                <button type="submit">Apply filters</button>
                <a rel="nofollow" href="<?php echo esc_url( add_query_arg( [ 'yve_view' => $filters['view'] ], $base ) ); ?>">Clear</a>
            </div>
        </form>
    </section>

    <section class="yve__mission-board" aria-labelledby="yve-mission-title">
        <div class="yve__mission-header">
            <div><p class="yve__kicker pixel-font">SELECT YOUR DISTRICT</p><h2 id="yve-mission-title">Mission board</h2></div>
            <div class="yve__mission-counter"><strong><?php echo (int) count( $events_all ); ?></strong> known listings</div>
        </div>
        <a class="yve__all-missions" rel="nofollow" href="<?php echo esc_url( add_query_arg( array_merge( $base_args, [ 'yve_track'=>'all', 'yve_topic'=>'all', 'yve_q'=>'' ] ), $base ) . '#events' ); ?>"<?php echo 'all' === $filters['topic'] && 'all' === $filters['track'] ? ' aria-current="page"' : ''; ?>>00 / ALL MISSIONS</a>
        <div class="yve__district-grid">
        <?php foreach ( $mission_groups as $district => $channels ) : ?>
            <section class="yve__district">
                <h3><?php echo esc_html( $district ); ?></h3>
                <nav class="yve__channels" aria-label="<?php echo esc_attr( $district ); ?>">
                <?php foreach ( $channels as $channel => $label ) :
                    // Facets intentionally cross the two underlying collection tracks.
                    $channel_args = array_merge( $base_args, [ 'yve_track'=>'all', 'yve_topic'=>$channel, 'yve_q'=>'' ] );
                    ?>
                    <a rel="nofollow" href="<?php echo esc_url( add_query_arg( $channel_args, $base ) . '#events' ); ?>"<?php echo $filters['topic'] === $channel ? ' aria-current="page"' : ''; ?>><span><?php echo esc_html( $label ); ?></span><span class="yve__channel-count" aria-label="<?php echo (int) ( $facet_counts[ $channel ] ?? 0 ); ?> known listings"><?php echo (int) ( $facet_counts[ $channel ] ?? 0 ); ?></span></a>
                <?php endforeach; ?>
                </nav>
            </section>
        <?php endforeach; ?>
        </div>
        <p class="yve__mission-note">Counts reflect known listings in the selected timeline, before other filters. Zero means none captured, not none happening.</p>
    </section>

    <section class="yve__city-zones" aria-labelledby="yve-zones-title">
        <div class="yve__mission-header"><div><p class="yve__kicker pixel-font">WORLD MAP / YVR</p><h2 id="yve-zones-title">Choose your neighbourhood</h2></div></div>
        <?php if ( $hood_reset ) : ?><p class="yve__mission-note" role="status">That neighbourhood has no matching listings. Showing all matching areas instead.</p><?php endif; ?>
        <nav class="yve__zone-grid" aria-label="Neighbourhood filters">
            <?php foreach ( $active_hoods as $zone => $label ) : ?>
                <a rel="nofollow" href="<?php echo esc_url( add_query_arg( array_merge( $base_args, [ 'yve_hood'=>$zone ] ), $base ) . '#events' ); ?>"<?php echo $filters['neighborhood'] === $zone ? ' aria-current="page"' : ''; ?>><span><?php echo esc_html( $label ); ?></span><span class="yve__channel-count"><?php echo (int) ( $hood_counts[$zone] ?? 0 ); ?></span></a>
            <?php endforeach; ?>
        </nav>
        <p class="yve__mission-note">Only areas with matching listings are shown. Counts reflect the current scene, topic, date and search filters. Unidentified locations remain accessible.</p>
    </section>

    </details>

    <details id="events" class="yve__drawer yve__drawer--calendar" data-yve-drawer<?php echo $calendar_open ? ' open' : ''; ?>><summary><span>All <?php echo 'archive' === $filters['view'] ? 'archived' : 'upcoming'; ?> listings</span><span class="yve__drawer-meta"><?php echo (int) $total; ?> matching</span></summary>
    <section class="yve__results" aria-labelledby="yve-events-title">
        <header class="yve__results-header">
            <p class="yve__kicker pixel-font"><?php echo 'archive' === $filters['view'] ? 'PAST ENCOUNTERS' : 'AVAILABLE MISSIONS'; ?></p>
            <h2 id="yve-events-title"><?php echo 'archive' === $filters['view'] ? 'Previously listed events' : 'Upcoming across Vancouver'; ?></h2>
            <p class="yve__results-count" role="status"><?php echo (int) $total; ?> matching <?php echo 1 === $total ? 'listing' : 'listings'; ?> from <?php echo (int) count( $events_all ); ?> known <?php echo 'archive' === $filters['view'] ? 'past' : 'upcoming'; ?> events.<?php if ( $total > $per_page ) : ?> Showing <?php echo (int) ( ( $page - 1 ) * $per_page + 1 ); ?>–<?php echo (int) min( $total, $page * $per_page ); ?>.<?php endif; ?></p>
        </header>
        <?php if ( 'upcoming' === $filters['view'] ) : ?>
            <nav class="yve__discovery" aria-label="Discovery filters">
                <?php foreach ( [ 'all' => 'All listings', 'grassroots' => 'Grassroots picks' ] as $focus => $label ) : ?>
                    <a rel="nofollow" href="<?php echo esc_url( add_query_arg( array_merge( $base_args, [ 'yve_focus' => $focus ] ), $base ) . '#events' ); ?>"<?php echo $filters['focus'] === $focus ? ' aria-current="page"' : ''; ?>><?php echo esc_html( $label ); ?></a>
                <?php endforeach; ?>
                <a href="#filters">Change date / filters ↑</a>
                <?php if ( $filters['day'] ) : ?><a rel="nofollow" href="<?php echo esc_url( add_query_arg( array_merge( $base_args, [ 'yve_day' => '', 'yve_period' => 'all' ] ), $base ) . '#events' ); ?>">Clear selected date ×</a><?php endif; ?>
            </nav>
            <?php if ( 'grassroots' === $filters['focus'] ) : ?><p class="yve__discovery-note">A selective mix of practical tech, DIY music, cinema, comedy and creative community events. Switch to All listings for the complete index.</p><?php endif; ?>
            <?php if ( '2026-12-31' === $filters['day'] ) : ?>
                <nav class="yve__discovery yve__scene-filters" aria-label="Browse NYE scenes">
                    <?php foreach ( [ 'all'=>'All scenes', 'culture:indie'=>'DIY / indie', 'culture:punk'=>'Punk', 'culture:rock'=>'Rock', 'culture:jazz'=>'Jazz / blues', 'culture:acoustic'=>'Acoustic', 'culture:hiphop'=>'Hip-hop / R&B', 'culture:electronic'=>'Electronic', 'culture:music-tech'=>'Sound art', 'culture:comedy'=>'Comedy', 'culture:film'=>'Cinema', 'culture:arts'=>'Social / art' ] as $scene => $label ) : ?>
                        <a rel="nofollow" href="<?php echo esc_url( add_query_arg( array_merge( $base_args, [ 'yve_track'=>'all', 'yve_topic'=>$scene, 'yve_hood'=>'all', 'yve_q'=>'' ] ), $base ) . '#events' ); ?>"<?php echo $filters['topic'] === $scene && 'all' === $filters['track'] && 'all' === $filters['neighborhood'] && '' === $filters['q'] ? ' aria-current="page"' : ''; ?>><?php echo esc_html( $label ); ?></a>
                    <?php endforeach; ?>
                </nav>
            <?php endif; ?>
        <?php endif; ?>
        <?php if ( 'archive' === $filters['view'] ) : ?>
            <p class="yve__caveat">This archive counts captured listings, not everything that happened in Vancouver. A missing month means incomplete coverage, <strong>not zero events</strong>.</p>
            <?php if ( $total > 0 ) : ?>
                <?php $max_month = max( 1, max( $months ) ); ?>
                <div class="yve__histogram" role="img" aria-label="Known event listings by month in the selected archive year and filters">
                    <?php foreach ( $months as $month => $count ) : ?>
                        <div class="yve__month">
                            <span class="yve__month-bar" style="height: <?php echo (int) round( 70 * $count / $max_month ); ?>px"></span>
                            <span><?php echo esc_html( wp_date( 'M', strtotime( sprintf( '2026-%02d-01 12:00 UTC', $month ) ) ) ); ?></span>
                            <small><?php echo $count ? (int) $count : '–'; ?></small>
                        </div>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        <?php endif; ?>

        <?php if ( 'upcoming' === $filters['view'] ) : ?><p class="yve__weather-credit">All times Vancouver local. Citywide forecasts at listed event times (within seven days); weather and ticket availability can change. Data: <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (CC BY 4.0). Confirm details with organizers.</p><?php endif; ?>
        <?php if ( empty( $events_shown ) ) : ?>
            <p class="yve__empty">No captured listings match these filters. Try a different topic or time window. That doesn't necessarily mean there are no events in town.</p>
        <?php else : ?>
            <?php foreach ( suzy_yvr_events_group_days( $events_shown ) as $day => $day_events ) : ?>
            <section class="yve__day-group" aria-labelledby="yve-day-<?php echo esc_attr( $day ); ?>">
                <h3 id="yve-day-<?php echo esc_attr( $day ); ?>" class="yve__day-heading"><?php echo esc_html( wp_date( 'l, M j, Y', $day_events[0]['start'], suzy_vte_vancouver_timezone( $day_events[0]['start'] ) ) ); ?></h3>
                <?php
                    $temps = $rain = [];
                    foreach ( $day_events as $weather_event ) {
                        $sample = suzy_yvr_weather_local( $weather_event ) ? suzy_yvr_weather_at( $forecast, (int) $weather_event['start'], $weather_now ) : null;
                        if ( ! $sample ) { continue; }
                        $temps[] = (int) $sample['temp'];
                        if ( null !== $sample['rain'] ) { $rain[] = (int) $sample['rain']; }
                    }
                    if ( $temps ) :
                    $temp_range = min( $temps ) === max( $temps ) ? (string) min( $temps ) : min( $temps ) . '–' . max( $temps );
                ?>
                    <p class="yve__day-weather">☁ Citywide at listed event times: <?php echo esc_html( $temp_range ); ?>°C<?php if ( $rain ) : ?> · up to <?php echo (int) max( $rain ); ?>% chance of precipitation<?php endif; ?></p>
                <?php endif; ?>
            <ol class="yve__event-list">
                <?php foreach ( $day_events as $event ) :
                    $start = (int) $event['start'];
                    $timezone = suzy_vte_vancouver_timezone( $start );
                    $end = (int) $event['end'];
                    $crosses_days = $end > $start && wp_date( 'Y-m-d', $end - 1, suzy_vte_vancouver_timezone( $end - 1 ) ) !== wp_date( 'Y-m-d', $start, $timezone );
                    ?>
                    <li class="yve__event<?php echo in_array( 'hacker:all', $event['topics'], true ) ? ' yve__event--hacker' : ''; ?><?php echo in_array( 'tech', $event['tracks'], true ) ? ' yve__event--tech' : ' yve__event--culture'; ?><?php foreach ( [ 'punk', 'metal', 'indie' ] as $genre ) { if ( in_array( 'culture:' . $genre, $event['topics'], true ) ) { echo ' yve__event--' . esc_attr( $genre ); } } ?>">
                        <div class="yve__event-top">
                            <time datetime="<?php echo esc_attr( wp_date( 'c', $start, $timezone ) ); ?>"><?php echo esc_html( wp_date( 'g:i a', $start, $timezone ) ); ?> <?php echo $start >= 1772964000 ? 'PCT' : esc_html( wp_date( 'T', $start, $timezone ) ); ?></time>
                            <div class="yve__tags">
                                <?php foreach ( $event['tracks'] as $track ) : ?>
                                    <span class="yve__tag yve__tag--<?php echo esc_attr( $track ); ?>"><?php echo 'tech' === $track ? 'Tech' : 'Music & Culture'; ?></span>
                                <?php endforeach; ?>
                            </div>
                            <button type="button" class="yve__save" data-yve-save data-yve-event="<?php echo esc_attr( wp_json_encode( [
                                'id' => $event['id'],
                                'title' => $event['title'],
                                'start' => $start,
                                'end' => $end,
                                'url' => $event['url'],
                                'location' => $event['location'],
                                'source' => $event['source'],
                                'timeNote' => $event['time_note'],
                            ] ) ); ?>" aria-pressed="false">♡ Save event</button>
                        </div>
                        <h4 class="yve__event-title"><a href="<?php echo esc_url( $event['url'] ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $event['title'] ); ?></a></h4>
                        <?php if ( $crosses_days ) : ?>
                            <p class="yve__multi-day">Through <?php echo esc_html( wp_date( 'M j, Y', $end - 1, suzy_vte_vancouver_timezone( $end - 1 ) ) ); ?></p>
                        <?php endif; ?>
                        <div class="yve__field-intel"><span>⌖ <?php echo esc_html( $hoods[$event['neighborhood']] ?? $hoods['unknown'] ); ?></span><?php if ( preg_match( '/\bsold[\s-]+out\b/i', $event['title'] . ' ' . $event['time_note'] ) ) : ?><span class="yve__soldout">Listed as sold out</span><?php endif; ?></div>
                        <p class="yve__event-meta"><?php echo esc_html( $event['location'] ?: 'Location details with organizer' ); ?> <span aria-hidden="true">·</span> <?php echo esc_html( $event['source'] ); ?> <span aria-hidden="true">·</span> <span class="yve__source-kind"><?php echo 'verified' === $event['origin'] ? 'Organizer / box office' : 'Captured listing'; ?></span></p>
                        <div class="yve__topic-tags">
                            <?php foreach ( $event['topics'] as $topic ) : ?>
                                <span><?php echo esc_html( preg_replace( '/^(?:Culture|Tech|Hacker(?: culture)?)\s*·\s*/u', '', $topics[ $topic ] ?? $topic ) ); ?></span>
                            <?php endforeach; ?>
                        </div>
                        <?php if ( ! empty( $event['time_note'] ) ) : ?><p class="yve__time-note"><?php echo esc_html( $event['time_note'] ); ?></p><?php endif; ?>
                    </li>
                <?php endforeach; ?>
            </ol>
            </section>
            <?php endforeach; ?>
        <?php endif; ?>
        <?php if ( $pages > 1 ) : ?>
            <nav class="yve__pagination" aria-label="Event results pages">
                <?php if ( $page > 1 ) : ?><a rel="nofollow" href="<?php echo esc_url( $link_for_page( $page - 1 ) ); ?>">Previous page</a><?php endif; ?>
                <span>Page <?php echo (int) $page; ?> of <?php echo (int) $pages; ?></span>
                <?php if ( $page < $pages ) : ?><a rel="nofollow" href="<?php echo esc_url( $link_for_page( $page + 1 ) ); ?>">Next page</a><?php endif; ?>
            </nav>
        <?php endif; ?>
    </section>

    </details>

    <footer class="yve__footer">
        <details class="yve__drawer" data-yve-drawer><summary><span>Go deeper</span><span class="yve__drawer-meta">Independent source directories</span></summary>
        <p>Independent calendars, together. This is a discovery index, not proof that an event happened or was attended. Source links, venue browsing and diagnostics are below.</p>
        <nav class="yve__channels yve__channels--sources" aria-label="Underground music sources">
            <a href="https://www.citr.ca/" target="_blank" rel="noopener noreferrer">CiTR / Discorder ↗</a>
            <a href="https://www.mikidrummer.ca/shows/vancouver-punk-shows.html" target="_blank" rel="noopener noreferrer">Punk BC ↗</a>
            <a href="https://rickshawtheatre.com/" target="_blank" rel="noopener noreferrer">Rickshaw ↗</a>
            <a href="https://quockerwodger.ca/shows/" target="_blank" rel="noopener noreferrer">Quockerwodger ↗</a>
            <a href="https://thebeaumontstudios.com/events/" target="_blank" rel="noopener noreferrer">Beaumont Studios ↗</a>
            <a href="https://vanrecital.com/concerts/" target="_blank" rel="noopener noreferrer">Vancouver Recital Society ↗</a>
            <a href="https://friendsofchambermusic.ca/concerts/" target="_blank" rel="noopener noreferrer">Chamber Music ↗</a>
            <a href="https://www.earlymusic.bc.ca/Events/" target="_blank" rel="noopener noreferrer">Early Music ↗</a>
            <a href="https://roguefolk.bc.ca/concerts/" target="_blank" rel="noopener noreferrer">Rogue Folk ↗</a>
            <a href="https://www.fortunesoundclub.com/calendar" target="_blank" rel="noopener noreferrer">Fortune Sound ↗</a>
        </nav>
        <h3>Tech &amp; hacker field guide / direct links</h3>
        <p>Organizer calendars and community sites. Some are browse-only; verify dates directly.</p>
        <nav class="yve__channels yve__channels--sources" aria-label="Tech and hacker community sources">
            <?php foreach ( [ 'BC + AI'=>'https://luma.com/vancouver-ai', 'DCTRL'=>'https://luma.com/yvr', 'Vancouver Hack Space'=>'https://vanhack.ca/events-calendar', 'DC604'=>'https://luma.com/dc604', 'Vancouver Cyber Meetups'=>'https://luma.com/vancouver-cyber-meetups', 'VanLUG'=>'https://vanlug.ca/events/', 'Vancouver Mesh'=>'https://vancouvermesh.ca/', 'VECTOR'=>'https://vectorradio.ca/', 'Vancouver Tech Week'=>'https://luma.com/vantechweek', 'BSides Vancouver'=>'https://www.bsidesvancouver.com/', 'Cloud Native Vancouver'=>'https://www.meetup.com/vancouver-cloud-native-meetup/', 'Platform Engineers'=>'https://www.meetup.com/platform-engineers-vancouver/', 'Vancouver DevOps'=>'https://www.meetup.com/devops-vancouver-bc-canada/', 'Vancouver Founders'=>'https://www.meetup.com/vantechfounders/', 'SFU VentureLabs'=>'https://venturelabs.ca/' ] as $label => $url ) : ?>
                <a href="<?php echo esc_url( $url ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $label ); ?> ↗</a>
            <?php endforeach; ?>
        </nav>
        <h3>More cultural portals / browse directly</h3>
        <nav class="yve__channels yve__channels--sources" aria-label="Additional independent culture sources">
            <?php foreach ( [ 'Headliner'=>'https://headliner.guide/vancouver/feeds', 'Resident Advisor'=>'https://ra.co/events/ca/vancouver', 'Therapy Sound'=>'https://therapysound.ca/schedule', 'China Cloud'=>'https://admitone.com/organizer/china_cloud_studios/6643bae1d1ab45fd68ef84e5', 'Zameen Art House'=>'https://zameenarthouse.com/events/', 'KW Studios'=>'https://kwstudios.ca/events', 'This Week In Van'=>'https://www.twiv.ca/calendar' ] as $label => $url ) : ?>
                <a href="<?php echo esc_url( $url ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $label ); ?> ↗</a>
            <?php endforeach; ?>
        </nav>
        <div class="yve__sources">
            <a href="<?php echo esc_url( home_url( '/vancouver-tech-events/' ) ); ?>">Tech sources &amp; detailed archive</a>
            <a href="<?php echo esc_url( home_url( '/vancouver-music-culture/#sources' ) ); ?>">Music &amp; Culture venue directory</a>
        </div>
        <p class="yve__fine-print">Coverage is incomplete. Some venue calendars block automated access, community sources can be wrong, and doors times may differ from performance times. Please check each organizer.</p>
        </details>
    </footer>
</main>
<?php get_footer(); ?>
