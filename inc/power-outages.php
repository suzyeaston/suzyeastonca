<?php
/**
 * Physical power outages, separate from the digital-service incident pipeline.
 * BC Hydro's public map feed is not a versioned API; fail closed on bad data.
 */
defined( 'ABSPATH' ) || exit;
require_once __DIR__ . '/vancouver-events-weather.php';
require_once __DIR__ . '/infrastructure-archive.php';

const SUZY_POWER_FEED = 'https://www.bchydro.com/power-outages/app/outages-map-data.json';
const SUZY_POWER_MAP = 'https://www.bchydro.com/safety-outages/power-outages/outage_map.html';

function suzy_power_timestamp( $value ): ?int {
    return is_int( $value ) && $value > 0 ? intdiv( $value, 1000 ) : null;
}

function suzy_power_normalize( string $body ): ?array {
    // Decode as objects so an empty JSON object isn't mistaken for an empty list.
    $data = json_decode( $body );
    if ( ! is_array( $data ) ) {
        return null;
    }
    $records = [];
    foreach ( $data as $row ) {
        if ( ! is_object( $row ) || ! isset( $row->id, $row->municipality, $row->area, $row->cause, $row->numCustomersOut, $row->dateOff )
            || ! is_int( $row->id ) || ! is_string( $row->municipality ) || trim( $row->municipality ) === ''
            || ! is_string( $row->area ) || ! is_string( $row->cause ) || ! is_int( $row->numCustomersOut ) || $row->numCustomersOut < 0
            || ! suzy_power_timestamp( $row->dateOff ) ) {
            return null;
        }
        // Restoration records and future outages are not current power failures.
        if ( ( $row->showDateOn ?? false ) === true || $row->numCustomersOut === 0 || suzy_power_timestamp( $row->dateOff ) > time() ) {
            continue;
        }
        $records[ $row->id ] = [
            'id' => $row->id,
            'municipality' => sanitize_text_field( $row->municipality ),
            'region' => sanitize_text_field( is_string( $row->regionName ?? null ) ? $row->regionName : '' ),
            'area' => sanitize_text_field( $row->area ),
            'cause' => sanitize_text_field( $row->cause ),
            'planned' => stripos( $row->cause, 'planned work' ) !== false,
            'customers' => $row->numCustomersOut,
            'crew' => sanitize_text_field( is_string( $row->crewStatusDescription ?? null ) ? $row->crewStatusDescription : '' ),
            'off' => suzy_power_timestamp( $row->dateOff ),
            'estimate' => ( $row->showEtr ?? false ) === true ? suzy_power_timestamp( $row->crewEtr ?? null ) : null,
            'updated' => suzy_power_timestamp( $row->lastUpdated ?? null ),
        ];
    }
    $records = array_values( $records );
    usort( $records, static function ( $a, $b ) {
        return strcasecmp( $a['municipality'], $b['municipality'] ) ?: ( $b['customers'] <=> $a['customers'] );
    } );
    return $records;
}

function suzy_power_snapshot(): array {
    $key = 'suzy_bc_hydro_power_v1';
    $cached = get_transient( $key );
    if ( is_array( $cached ) ) {
        return $cached;
    }
    $snapshot = [ 'available' => false, 'checked_at' => time(), 'outages' => [] ];
    $response = wp_safe_remote_get( SUZY_POWER_FEED, [
        'timeout' => 8,
        'redirection' => 2,
        'limit_response_size' => 4 * 1024 * 1024,
        'headers' => [ 'Accept' => 'application/json' ],
    ] );
    if ( ! is_wp_error( $response ) && 200 === wp_remote_retrieve_response_code( $response ) ) {
        $records = suzy_power_normalize( wp_remote_retrieve_body( $response ) );
        if ( null !== $records ) {
            $snapshot['available'] = true;
            $snapshot['outages'] = $records;
            if ( function_exists( 'suzy_infra_archive_capture' ) ) {
                suzy_infra_archive_capture( 'power', $records, $snapshot['checked_at'], true );
            }
        }
    }
    // Short negative cache prevents hammering the utility if its feed is down.
    set_transient( $key, $snapshot, $snapshot['available'] ? 5 * MINUTE_IN_SECONDS : MINUTE_IN_SECONDS );
    return $snapshot;
}

/** BC Hydro sometimes reports a single outage against multiple municipalities. */
function suzy_power_municipalities( array $row ): array {
    return preg_split( '/\s*[,;\/]\s*|\s+&\s+/u', strtolower( trim( (string) ( $row['municipality'] ?? '' ) ) ), -1, PREG_SPLIT_NO_EMPTY ) ?: [];
}

function suzy_power_is_metro( array $row ): bool {
    $metro = [
        'vancouver', 'burnaby', 'richmond', 'surrey', 'delta', 'white rock',
        'city of langley', 'township of langley', 'langley', 'maple ridge', 'pitt meadows',
        'coquitlam', 'port coquitlam', 'port moody', 'new westminster', 'north vancouver',
        'city of north vancouver', 'district of north vancouver', 'west vancouver',
        'anmore', 'belcarra', 'bowen island', 'lions bay', 'tsawwassen first nation',
        'university endowment lands', 'ubc', 'electoral area a',
    ];
    return (bool) array_intersect( suzy_power_municipalities( $row ), $metro );
}

function suzy_power_totals( array $rows ): array {
    $totals = [ 'outages'=>0, 'customers'=>0, 'unplanned_outages'=>0, 'unplanned_customers'=>0, 'planned_outages'=>0, 'planned_customers'=>0 ];
    foreach ( $rows as $row ) {
        ++$totals['outages'];
        $customers = (int) ( $row['customers'] ?? 0 );
        $totals['customers'] += $customers;
        $kind = ! empty( $row['planned'] ) ? 'planned' : 'unplanned';
        ++$totals[$kind . '_outages'];
        $totals[$kind . '_customers'] += $customers;
    }
    return $totals;
}

function suzy_power_summaries( array $rows ): array {
    $metro = array_values( array_filter( $rows, 'suzy_power_is_metro' ) );
    $city = array_values( array_filter( $rows, static fn( $row ) => in_array( 'vancouver', suzy_power_municipalities( $row ), true ) ) );
    $out = [ 'bc'=>suzy_power_totals( $rows ), 'metro'=>suzy_power_totals( $metro ), 'city'=>suzy_power_totals( $city ) ];
    // Local operational thresholds, not official utility severity ratings.
    $out['metro']['significant'] = $out['metro']['unplanned_customers'] >= 100
        || ( $out['metro']['unplanned_outages'] >= 3 && $out['metro']['unplanned_customers'] >= 50 );
    $out['bc']['significant'] = $out['bc']['unplanned_customers'] >= 1000
        || ( $out['bc']['unplanned_outages'] >= 10 && $out['bc']['unplanned_customers'] >= 250 );
    // Escalate concurrent unplanned impact without implying a shared cause.
    $out['bc']['major'] = $out['bc']['unplanned_customers'] >= 5000;
    $out['metro']['major'] = $out['metro']['unplanned_customers'] >= 5000;
    return $out;
}

function suzy_power_scope_snapshot( array $snapshot, $scope ): array {
    if ( 'vancouver' === $scope ) {
        $snapshot['outages'] = array_values( array_filter( $snapshot['outages'], static function ( $row ) {
            return in_array( 'vancouver', suzy_power_municipalities( $row ), true );
        } ) );
    } elseif ( 'metro' === $scope ) {
        $snapshot['outages'] = array_values( array_filter( $snapshot['outages'], 'suzy_power_is_metro' ) );
    }
    return $snapshot;
}

function suzy_power_context_snapshot( array $snapshot, $scope, int $now ): array {
    // Compute geographic totals before limiting the detail records.
    $snapshot['scope'] = in_array( $scope, [ 'metro', 'vancouver' ], true ) ? $scope : 'bc';
    $snapshot['summary'] = $snapshot['available'] ? suzy_power_summaries( $snapshot['outages'] ) : null;
    $snapshot['weather'] = suzy_yvr_weather_context( $now );
    return suzy_power_scope_snapshot( $snapshot, $scope );
}

add_filter( 'cron_schedules', static function ( $schedules ) {
    $schedules['suzy_power_five_minutes'] = [ 'interval' => 300, 'display' => 'Every five minutes (power)' ];
    return $schedules;
} );
add_action( 'init', static function () {
    if ( ! wp_next_scheduled( 'suzy_power_refresh' ) ) {
        wp_schedule_event( time() + 60, 'suzy_power_five_minutes', 'suzy_power_refresh' );
    }
} );
add_action( 'suzy_power_refresh', 'suzy_power_snapshot' );

add_action( 'rest_api_init', static function () {
    register_rest_route( 'lousy-outages/v1', '/power', [
        'methods' => 'GET',
        'permission_callback' => '__return_true',
        'callback' => static function ( $request ) {
            $response = rest_ensure_response( suzy_power_context_snapshot( suzy_power_snapshot(), $request->get_param( 'scope' ), time() ) );
            $response->header( 'Cache-Control', 'no-store' );
            return $response;
        },
    ] );
} );

function suzy_power_is_dashboard(): bool {
    return is_page_template( 'page-lousy-outages.php' ) || is_page( 'lousy-outages' );
}

function suzy_power_is_events(): bool {
    return is_page_template( [ 'page-vancouver-events.php', 'page-vancouver-tech-events.php', 'page-vancouver-music-culture.php' ] )
        || is_page( [ 'vancouver-events', 'vancouver-tech-events', 'vancouver-music-culture' ] );
}

add_action( 'wp_enqueue_scripts', static function () {
    $dir = get_template_directory();
    $uri = get_template_directory_uri();
    if ( suzy_power_is_dashboard() || suzy_power_is_events() ) {
        wp_enqueue_style( 'suzy-power-outages', $uri . '/assets/css/power-outages.css', [], filemtime( $dir . '/assets/css/power-outages.css' ) );
        wp_enqueue_script( 'suzy-power-outages', $uri . '/assets/js/power-outage-advisory-v2.js', [], filemtime( $dir . '/assets/js/power-outage-advisory-v2.js' ), true );
    }
    if ( is_front_page() || is_page_template( 'page-home.php' ) ) {
        // Distinct asset URLs and DOM contract: cached dashboard scripts cannot claim this HUD.
        wp_enqueue_style( 'yvr-power-hud', $uri . '/assets/css/yvr-power-hud.css', [], filemtime( $dir . '/assets/css/yvr-power-hud.css' ) );
        wp_enqueue_script( 'yvr-power-hud', $uri . '/assets/js/yvr-power-grid-v2.js', [], filemtime( $dir . '/assets/js/yvr-power-grid-v2.js' ), true );
    }
} );

function suzy_power_panel( bool $events = false ): void {
    ?>
    <section class="suzy-power<?php echo $events ? ' suzy-power--events' : ''; ?>" data-suzy-power="<?php echo $events ? 'metro' : 'bc'; ?>" data-endpoint="<?php echo esc_url( $events ? add_query_arg( 'scope', 'metro', wp_make_link_relative( rest_url( 'lousy-outages/v1/power' ) ) ) : wp_make_link_relative( rest_url( 'lousy-outages/v1/power' ) ) ); ?>" aria-label="<?php echo $events ? 'Metro Vancouver power and weather advisory' : 'BC Hydro power and Vancouver weather'; ?>" <?php if ( $events ) { echo 'hidden'; } ?>>
        <div class="suzy-power__header"><h2><?php echo $events ? '⚡ Getting there / power &amp; weather' : '⚡ BC Hydro / Power outages'; ?></h2></div>
        <p class="suzy-power__status" role="status"><?php echo $events ? '' : 'Checking BC Hydro…'; ?></p>
        <p class="suzy-power__weather" data-power-weather hidden></p>
        <div class="suzy-power__records"></div>
        <p class="suzy-power__links"><a href="<?php echo esc_url( SUZY_POWER_MAP ); ?>" target="_blank" rel="noopener noreferrer">BC Hydro map ↗</a> · <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo forecast ↗</a> · <a href="https://weather.gc.ca/?layers=alert" target="_blank" rel="noopener noreferrer">Environment Canada alerts ↗</a>
        <?php if ( $events ) : ?> · <a href="<?php echo esc_url( home_url( '/lousy-outages/' ) ); ?>">Full outage board</a><?php endif; ?></p>
        <noscript><p>Live updates require JavaScript. Check the official map and weather links above.</p></noscript>
    </section>
    <?php
}

/** Compact, in-flow homepage HUD. Never a dismissible popup. */
function suzy_power_home_window(): void {
    ?>
    <section class="yvr-power-hud" data-yvr-power-hud data-state="loading" data-endpoint="<?php echo esc_url( add_query_arg( 'scope', 'metro', wp_make_link_relative( rest_url( 'lousy-outages/v1/power' ) ) ) ); ?>" aria-labelledby="yvr-power-hud-title">
        <div class="yvr-power-hud__main">
            <header class="yvr-power-hud__heading">
                <h2 id="yvr-power-hud-title">⚡ YVR / POWER GRID</h2>
                <span class="yvr-power-hud__verdict"><i aria-hidden="true"></i><span data-hud-verdict>SCANNING</span></span>
            </header>
            <div class="yvr-power-hud__stats" aria-label="Power outage totals">
                <div><strong data-hud-stat="outages">—</strong><span data-hud-label="outages">METRO OUTAGES</span></div>
                <div><strong data-hud-stat="customers">—</strong><span data-hud-label="customers">METRO CUSTOMERS OUT</span></div>
            </div>
        </div>
        <div class="yvr-power-hud__details">
            <p data-hud-region hidden></p>
            <p data-hud-weather hidden></p>
            <p data-hud-incident hidden></p>
            <p data-hud-restoration hidden></p>
            <p data-hud-status role="status">Connecting to BC Hydro…</p>
            <nav aria-label="Power outage links"><a href="<?php echo esc_url( home_url( '/lousy-outages/' ) ); ?>">Full outage board »</a><a href="<?php echo esc_url( SUZY_POWER_MAP ); ?>" target="_blank" rel="noopener noreferrer">BC Hydro map ↗</a><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo ↗</a><a href="https://weather.gc.ca/?layers=alert" target="_blank" rel="noopener noreferrer">Environment Canada alerts ↗</a></nav>
            <noscript><p>Live updates require JavaScript. Check the official map.</p></noscript>
        </div>
    </section>
    <?php
}

