<?php
/**
 * Physical power outages, separate from the digital-service incident pipeline.
 * BC Hydro's public map feed is not a versioned API; fail closed on bad data.
 */
defined( 'ABSPATH' ) || exit;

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
        }
    }
    // Short negative cache prevents hammering the utility if its feed is down.
    set_transient( $key, $snapshot, $snapshot['available'] ? 5 * MINUTE_IN_SECONDS : MINUTE_IN_SECONDS );
    return $snapshot;
}

function suzy_power_scope_snapshot( array $snapshot, $scope ): array {
    if ( 'vancouver' === $scope ) {
        $snapshot['outages'] = array_values( array_filter( $snapshot['outages'], static function ( $row ) {
            return 0 === strcasecmp( trim( $row['municipality'] ), 'Vancouver' );
        } ) );
    }
    return $snapshot;
}

add_action( 'rest_api_init', static function () {
    register_rest_route( 'lousy-outages/v1', '/power', [
        'methods' => 'GET',
        'permission_callback' => '__return_true',
        'callback' => static function ( $request ) {
            $response = rest_ensure_response( suzy_power_scope_snapshot( suzy_power_snapshot(), $request->get_param( 'scope' ) ) );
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
        wp_enqueue_script( 'suzy-power-outages', $uri . '/assets/js/power-outages.js', [], filemtime( $dir . '/assets/js/power-outages.js' ), true );
    }
    if ( is_front_page() || is_page_template( 'page-home.php' ) ) {
        // Distinct asset URLs and DOM contract: cached dashboard scripts cannot claim this HUD.
        wp_enqueue_style( 'yvr-power-hud', $uri . '/assets/css/yvr-power-hud.css', [], filemtime( $dir . '/assets/css/yvr-power-hud.css' ) );
        wp_enqueue_script( 'yvr-power-hud', $uri . '/assets/js/yvr-power-hud.js', [], filemtime( $dir . '/assets/js/yvr-power-hud.js' ), true );
    }
} );

function suzy_power_panel( bool $popup = false ): void {
    ?>
    <section class="suzy-power<?php echo $popup ? ' suzy-power--popup' : ''; ?>" data-suzy-power="<?php echo $popup ? 'vancouver' : 'bc'; ?>" data-endpoint="<?php echo esc_url( rest_url( 'lousy-outages/v1/power' ) ); ?>" aria-label="<?php echo $popup ? 'Vancouver power outage alert' : 'BC Hydro power outages'; ?>" <?php if ( $popup ) { echo 'hidden'; } ?>>
        <div class="suzy-power__header">
            <h2><?php echo $popup ? '⚡ Vancouver power alert' : '⚡ BC Hydro / Power outages'; ?></h2>
            <?php if ( $popup ) : ?><button class="suzy-power__dismiss" type="button" aria-label="Dismiss power outage alert">×</button><?php endif; ?>
        </div>
        <p class="suzy-power__status" role="status"><?php echo $popup ? '' : 'Checking BC Hydro…'; ?></p>
        <div class="suzy-power__records"></div>
        <p class="suzy-power__links"><a href="<?php echo esc_url( SUZY_POWER_MAP ); ?>" target="_blank" rel="noopener noreferrer">Official BC Hydro outage map ↗</a>
        <?php if ( $popup ) : ?> · <a href="<?php echo esc_url( home_url( '/lousy-outages/' ) ); ?>">Lousy Outages</a><?php endif; ?></p>
        <noscript><p>Live power updates require JavaScript. Check the official map above.</p></noscript>
    </section>
    <?php
}


/** Compact, in-flow homepage HUD. Never a dismissible popup. */
function suzy_power_home_window(): void {
    ?>
    <section class="yvr-power-hud" data-yvr-power-hud data-state="loading" data-endpoint="<?php echo esc_url( add_query_arg( 'scope', 'vancouver', rest_url( 'lousy-outages/v1/power' ) ) ); ?>" aria-labelledby="yvr-power-hud-title">
        <div class="yvr-power-hud__main">
            <header class="yvr-power-hud__heading">
                <h2 id="yvr-power-hud-title">⚡ YVR / POWER GRID</h2>
                <span class="yvr-power-hud__verdict"><i aria-hidden="true"></i><span data-hud-verdict>SCANNING</span></span>
            </header>
            <div class="yvr-power-hud__stats" aria-label="Vancouver power outages">
                <div><strong data-hud-stat="outages">—</strong><span>ACTIVE OUTAGES</span></div>
                <div><strong data-hud-stat="customers">—</strong><span>CUSTOMERS OUT</span></div>
            </div>
        </div>
        <div class="yvr-power-hud__details">
            <p data-hud-incident hidden></p>
            <p data-hud-restoration hidden></p>
            <p data-hud-status role="status">Connecting to BC Hydro…</p>
            <nav aria-label="Power outage links"><a href="<?php echo esc_url( home_url( '/lousy-outages/' ) ); ?>">Full outage board »</a><a href="<?php echo esc_url( SUZY_POWER_MAP ); ?>" target="_blank" rel="noopener noreferrer">BC Hydro map ↗</a></nav>
            <noscript><p>Live updates require JavaScript. Check the official map.</p></noscript>
        </div>
    </section>
    <?php
}

add_action( 'wp_footer', static function () {
    if ( suzy_power_is_events() ) {
        suzy_power_panel( true );
    }
}, 5 );
