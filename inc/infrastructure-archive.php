<?php
/**
 * Durable, incident-keyed archive for public infrastructure observations.
 * Separate from the short-lived live caches; no automatic retention cutoff.
 */
defined( 'ABSPATH' ) || exit;

function suzy_infra_archive_table(): string {
    global $wpdb;
    return $wpdb->prefix . 'suzy_infrastructure_archive';
}

function suzy_infra_archive_ready(): bool {
    return get_option( 'suzy_infra_archive_schema', '' ) === '1';
}

function suzy_infra_archive_install(): bool {
    if ( suzy_infra_archive_ready() ) { return true; }
    if ( get_transient( 'suzy_infra_archive_install_retry' ) ) { return false; }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $table = suzy_infra_archive_table();
    $collate = $wpdb->get_charset_collate();
    dbDelta( "CREATE TABLE $table (
        record_key char(64) NOT NULL,
        category varchar(16) NOT NULL,
        first_seen bigint unsigned NOT NULL,
        last_seen bigint unsigned NOT NULL,
        source_time bigint unsigned NOT NULL,
        state varchar(24) NOT NULL,
        state_at bigint unsigned NOT NULL,
        peak_customers bigint unsigned NOT NULL DEFAULT 0,
        payload longtext NOT NULL,
        PRIMARY KEY  (record_key),
        KEY category_time (category,source_time),
        KEY category_state (category,state,last_seen),
        KEY source_time (source_time)
    ) $collate;" );
    if ( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) ) !== $table ) {
        set_transient( 'suzy_infra_archive_install_retry', 1, 300 );
        return false;
    }
    update_option( 'suzy_infra_archive_schema', '1', false );
    return true;
}

/** Convert normalized, already-public source data into bounded archive metadata. */
function suzy_infra_archive_entry( string $category, array $row, int $seen ): ?array {
    $id = $row['id'] ?? '';
    if ( ! is_scalar( $id ) || (string) $id === '' || $seen <= 0 ) { return null; }
    $first = (int) ( $row['first_seen'] ?? $seen );
    $last = (int) ( $row['last_seen'] ?? $seen );
    $first = max( 1, min( $first, $seen ) );
    $last = max( $first, min( $last, $seen ) );
    $peak = 0;
    if ( $category === 'power' ) {
        $peak = max( 0, (int) ( $row['customers'] ?? 0 ) );
        $source_time = (int) ( $row['off'] ?? $first );
        $state = 'listed';
        $payload = [
            'title' => ( ! empty( $row['planned'] ) ? 'Planned power work' : 'Power outage' ) . ' · ' . ( $row['municipality'] ?? 'BC' ),
            'region' => (string) ( $row['region'] ?? '' ), 'source' => 'BC Hydro',
            'url' => 'https://www.bchydro.com/safety-outages/power-outages/outage_map.html',
            'detail' => (string) ( $row['cause'] ?? '' ), 'planned' => ! empty( $row['planned'] ),
            'customers' => $peak, 'estimate' => $row['estimate'] ?? null,
        ];
    } elseif ( $category === 'transit' ) {
        $source_time = (int) ( $row['updated'] ?? $first );
        $state = ! empty( $row['historical_resolved'] ) ? 'resolved' : 'reported';
        $payload = [
            'title' => (string) ( $row['headline'] ?? '' ), 'region' => 'Metro Vancouver',
            'source' => (string) ( $row['source'] ?? 'TransLink' ), 'url' => (string) ( $row['url'] ?? '' ),
            'detail' => (string) ( $row['detail'] ?? '' ),
        ];
    } elseif ( $category === 'telecom' ) {
        $source_time = (int) ( $row['timestamp'] ?? $first );
        $state = in_array( $row['status'] ?? '', [ 'reported', 'recovering', 'resolved' ], true ) ? $row['status'] : 'reported';
        if ( ( $row['status'] ?? '' ) === 'stale' ) { return null; }
        $payload = [
            'title' => (string) ( $row['headline'] ?? '' ), 'region' => implode( ', ', (array) ( $row['regions'] ?? [] ) ),
            'source' => (string) ( $row['source'] ?? '' ), 'url' => (string) ( $row['url'] ?? '' ),
            'detail' => (string) ( $row['detail'] ?? '' ), 'providers' => array_values( (array) ( $row['providers'] ?? [] ) ),
            'official' => ! empty( $row['official'] ),
        ];
    } else { return null; }

    if ( $payload['title'] === '' ) { return null; }
    $source_time = $source_time > 0 ? $source_time : $first;
    // Power start time remains stable; transit/telecom display source update/publication separately.
    return [
        'record_key' => hash( 'sha256', $category . ':' . (string) $id ),
        'category' => $category, 'first_seen' => $first, 'last_seen' => $last,
        'source_time' => $source_time, 'state' => $state, 'state_at' => $last, 'peak_customers' => $peak, 'payload' => $payload,
    ];
}

/** Atomic upsert: retain the first capture and peak impact; older data cannot overwrite newer observations. */
function suzy_infra_archive_write( array $entry ): bool {
    global $wpdb;
    $table = suzy_infra_archive_table();
    $json = wp_json_encode( $entry['payload'] );
    if ( ! is_string( $json ) ) { return false; }
    $query = $wpdb->prepare(
        "INSERT INTO $table (record_key,category,first_seen,last_seen,source_time,state,state_at,peak_customers,payload)
        VALUES (%s,%s,%d,%d,%d,%s,%d,%d,%s)
        ON DUPLICATE KEY UPDATE
        first_seen=LEAST(first_seen,VALUES(first_seen)),
        peak_customers=GREATEST(peak_customers,VALUES(peak_customers)),
        payload=IF(VALUES(last_seen)>=last_seen AND VALUES(source_time)>=source_time,VALUES(payload),payload),
        state=IF(VALUES(state_at)>=state_at AND VALUES(source_time)>=source_time,VALUES(state),state),
        state_at=GREATEST(state_at,VALUES(state_at)),
        source_time=GREATEST(source_time,VALUES(source_time)),
        last_seen=GREATEST(last_seen,VALUES(last_seen))",
        $entry['record_key'], $entry['category'], $entry['first_seen'], $entry['last_seen'],
        $entry['source_time'], $entry['state'], $entry['state_at'], $entry['peak_customers'], $json
    );
    return $wpdb->query( $query ) !== false;
}

function suzy_infra_archive_capture( string $category, array $rows, int $seen, bool $complete_power = false ): bool {
    if ( ! suzy_infra_archive_ready() && ! suzy_infra_archive_install() ) { return false; }
    $ok = true;
    foreach ( $rows as $row ) {
        if ( ! is_array( $row ) ) { $ok = false; continue; }
        $entry = suzy_infra_archive_entry( $category, $row, $seen );
        if ( ! $entry || ! suzy_infra_archive_write( $entry ) ) { $ok = false; }
    }
    // Only a successful, complete BC Hydro poll can mark a record absent; not an exact restoration time.
    if ( $ok && $category === 'power' && $complete_power ) {
        global $wpdb;
        $table = suzy_infra_archive_table();
        $ok = $wpdb->query( $wpdb->prepare(
            "UPDATE $table SET state='not_listed',state_at=%d WHERE category='power' AND state='listed' AND last_seen < %d AND state_at < %d",
            $seen, $seen, $seen
        ) ) !== false;
    }
    return $ok;
}

/** Import retained observations and the two sourced December incidents, once. */
function suzy_infra_archive_migrate(): void {
    if ( get_option( 'suzy_infra_archive_migrated_v1', false ) || ! suzy_infra_archive_install() ) { return; }
    $now = time();
    $transit = get_option( 'suzy_transit_history_v1', [] );
    $transit = is_array( $transit ) ? array_values( array_filter( $transit, static function ( $row ) {
        return is_array( $row ) && ! suzy_transit_access_only( ( $row['headline'] ?? '' ) . ' ' . ( $row['detail'] ?? '' ) );
    } ) ) : [];
    $transit[] = [
        'id' => 'historical-translink-2026-12-07', 'headline' => 'Dec 7, 2026 · Systemwide shutdown (resolved)',
        'detail' => 'Transit Police responded to an explosive-device threat at approximately 3:15 p.m. PT. All three SkyTrain lines, SeaBus and West Coast Express were affected. The system reopened around 5:15 p.m. PT after searches found no explosives.',
        'updated' => strtotime( '2026-12-07T17:15:00-08:00' ), 'source' => 'Transit Police',
        'url' => 'https://transitpolice.ca/news-posts/transit-police-respond-to-threat-against-skytrain-lines-and-stations/',
        'historical_resolved' => true,
    ];
    $telecom = get_option( 'suzy_telecom_history_v1', [] );
    $telecom = is_array( $telecom ) ? array_values( $telecom ) : [];
    $telecom[] = suzy_telecom_backfill();
    $ok_transit = suzy_infra_archive_capture( 'transit', $transit, $now );
    $ok_telecom = suzy_infra_archive_capture( 'telecom', $telecom, $now );
    // Import the currently cached successful power snapshot if available (not older, lost history).
    $power = get_transient( 'suzy_bc_hydro_power_v1' );
    $ok_power = true;
    if ( is_array( $power ) && ! empty( $power['available'] ) && is_array( $power['outages'] ?? null ) && (int) ( $power['checked_at'] ?? 0 ) > 0 ) {
        $ok_power = suzy_infra_archive_capture( 'power', $power['outages'], (int) $power['checked_at'] );
    }
    if ( $ok_transit && $ok_telecom && $ok_power ) {
        update_option( 'suzy_infra_archive_migrated_v1', true, false );
    }
}
add_action( 'init', 'suzy_infra_archive_migrate', 20 );

function suzy_infra_archive_page( string $category, int $page ): array {
    if ( ! suzy_infra_archive_ready() ) { return [ 'available' => false, 'records' => [], 'has_more' => false ]; }
    global $wpdb;
    $table = suzy_infra_archive_table();
    $limit = 25;
    $offset = ( max( 1, min( 100000, $page ) ) - 1 ) * $limit;
    $sql = in_array( $category, [ 'power', 'transit', 'telecom' ], true )
        ? $wpdb->prepare( "SELECT * FROM $table WHERE category=%s ORDER BY source_time DESC,record_key DESC LIMIT %d OFFSET %d", $category, $limit + 1, $offset )
        : $wpdb->prepare( "SELECT * FROM $table ORDER BY source_time DESC,record_key DESC LIMIT %d OFFSET %d", $limit + 1, $offset );
    $rows = $wpdb->get_results( $sql, ARRAY_A );
    if ( ! is_array( $rows ) || $wpdb->last_error ) { return [ 'available' => false, 'records' => [], 'has_more' => false ]; }
    $records = [];
    foreach ( array_slice( $rows, 0, $limit ) as $row ) {
        $payload = json_decode( $row['payload'], true );
        if ( ! is_array( $payload ) ) { continue; }
        $records[] = array_merge( $payload, [
            'category' => $row['category'], 'state' => $row['state'], 'source_time' => (int) $row['source_time'],
            'first_seen' => (int) $row['first_seen'], 'last_seen' => (int) $row['last_seen'],
            'peak_customers' => (int) $row['peak_customers'],
        ] );
    }
    return [ 'available' => true, 'records' => $records, 'has_more' => count( $rows ) > $limit ];
}
add_action( 'rest_api_init', static function () {
    register_rest_route( 'lousy-outages/v1', '/infrastructure-history', [
        'methods' => 'GET', 'permission_callback' => '__return_true',
        'args' => [
            'category' => [ 'default' => 'all', 'validate_callback' => static fn( $v ) => in_array( $v, [ 'all', 'power', 'transit', 'telecom' ], true ) ],
            'page' => [ 'default' => 1, 'validate_callback' => static fn( $v ) => is_scalar( $v ) && ctype_digit( (string) $v ) && (int) $v >= 1 && (int) $v <= 100000 ],
        ],
        'callback' => static function ( $request ) {
            $response = rest_ensure_response( suzy_infra_archive_page( (string) $request->get_param( 'category' ), (int) $request->get_param( 'page' ) ) );
            $response->header( 'Cache-Control', 'no-store' );
            return $response;
        },
    ] );
} );

add_action( 'wp_enqueue_scripts', static function () {
    if ( function_exists( 'suzy_power_is_dashboard' ) && suzy_power_is_dashboard() ) {
        $dir = get_template_directory();
        $uri = get_template_directory_uri();
        wp_enqueue_script( 'suzy-infrastructure-history', $uri . '/assets/js/infrastructure-archive.js', [], filemtime( $dir . '/assets/js/infrastructure-archive.js' ), true );
    }
} );

function suzy_infra_archive_panel(): void {
    ?>
    <section id="infrastructure-history" class="suzy-power" data-infrastructure-archive data-endpoint="<?php echo esc_url( wp_make_link_relative( rest_url( 'lousy-outages/v1/infrastructure-history' ) ) ); ?>">
        <h2>▣ Infrastructure archive</h2>
        <p>Captured BC Hydro outages, major Metro Vancouver transit disruptions and Canadian telecom reports. Earlier coverage is incomplete. Related reports may describe the same incident.</p>
        <details>
            <summary>Browse historical records</summary>
            <p><label>Filter by type <select data-history-category><option value="all">All infrastructure</option><option value="power">BC Hydro power</option><option value="transit">TransLink transit</option><option value="telecom">Canadian telecom</option></select></label></p>
            <p data-history-status role="status">Open to load archive.</p>
            <div class="suzy-power__records" data-history-records></div>
            <p><button type="button" data-history-prev disabled>Previous</button> <button type="button" data-history-next disabled>Next</button></p>
            <p class="suzy-power__note">First/last collected are observation times, not necessarily outage start/restoration. “No longer listed” means absent from a successful BC Hydro snapshot. News reports are attributed evidence, not live carrier status.</p>
            <p class="suzy-power__note">Some of the data used in this product or service is provided by permission of TransLink. TransLink assumes no responsibility for the accuracy or currency of the Data used in this product or service.</p>
        </details>
        <noscript><p>Archive JSON: <a href="<?php echo esc_url( rest_url( 'lousy-outages/v1/infrastructure-history' ) ); ?>">Browse recorded data</a></p></noscript>
    </section>
    <?php
}
