<?php
/**
 * Metro Vancouver transit disruptions. Independent of digital provider incidents.
 * Live data: TransLink's enhanced GTFS-RT JSON and classic Alerts JSON.
 */
defined( 'ABSPATH' ) || exit;

const SUZY_TRANSIT_FEED = 'https://s3.ca-central-1.amazonaws.com/translink-realtime-alerts-prod/alerts_enhanced.json';
const SUZY_TRANSIT_CLASSIC = 'https://getaway.translink.ca/api/allalerts';
const SUZY_TRANSIT_ALERTS = 'https://www.translink.ca/alerts';
const SUZY_TRANSIT_X = 'https://x.com/TransLink';

function suzy_transit_text( $value ): string {
    return is_string( $value ) ? trim( preg_replace( '/\s+/', ' ', wp_strip_all_tags( $value ) ) ) : '';
}

function suzy_transit_translation( $value ): string {
    foreach ( $value['translation'] ?? [] as $translation ) {
        if ( is_array( $translation ) && in_array( $translation['language'] ?? 'en', [ 'en', 'en-CA', 'en-US' ], true ) ) {
            return suzy_transit_text( $translation['text'] ?? '' );
        }
    }
    return '';
}

function suzy_transit_active( array $periods, int $now, bool $classic = false ): bool {
    if ( ! $periods ) {
        return true;
    }
    foreach ( $periods as $period ) {
        if ( ! is_array( $period ) ) {
            continue;
        }
        $start = $period[ $classic ? 'startUnixTimestamp' : 'start' ] ?? 0;
        $end = $period[ $classic ? 'endUnixTimestamp' : 'end' ] ?? 0;
        if ( is_numeric( $start ) && is_numeric( $end ) && (int) $start <= $now && ( ! (int) $end || (int) $end > $now ) ) {
            return true;
        }
    }
    return false;
}

/**
 * Station access notices do not mean trains have stopped. Require independent
 * operational evidence when a notice mentions an entrance/exit/access point.
 */
function suzy_transit_access_only( string $text ): bool {
    if ( ! preg_match( '/\b(?:entrances?|entryways?|exits?|access points?|station access)\b/i', $text ) ) {
        return false;
    }
    return ! preg_match( '/\b(?:no (?:train |rail |skytrain |bus |seabus )?service|(?:train|rail|skytrain|seabus|bus) service (?:is |has been |temporarily )?(?:suspended|cancelled|halted|stopped|disrupted|impacted)|service (?:is |has been |temporarily )?(?:suspended|halted|stopped|disrupted)|trains? (?:are )?(?:stopped|not running)|major delays?|significant delays?|severe delays?|(?:system[ -]?wide|network[ -]?wide) (?:shutdown|closure|suspension|disruption)|(?:all|multiple) (?:skytrain )?stations? (?:are |have been )?(?:closed|evacuated))\b/i', $text );
}

/** Only meaningful mobility disruptions; never match a keyword in isolation. */
function suzy_transit_major( string $text, string $effect, string $cause, bool $critical, ?bool $rail, bool $network ): bool {
    $text = strtolower( $text );
    if ( suzy_transit_access_only( $text ) ) {
        return false;
    }
    if ( preg_match( '/\b(?:all.clear|normal service (?:has )?resumed|service (?:has been |is )?restored|service (?:has )?returned to normal|no longer suspended|no longer in effect|fully reopened)\b/i', $text ) ) {
        return false;
    }
    $wide = $network || (bool) preg_match( '/\b(?:system[ -]?wide|network[ -]?wide|all (?:three |3 )?(?:skytrain |train |rail )?lines|all skytrain (?:trains|stations|service)|entire (?:skytrain |transit )?(?:system|network|line))\b/i', $text );
    $rail = $rail ?? (bool) preg_match( '/\b(?:skytrain|expo line|millennium line|canada line|seabus|west coast express)\b/i', $text );
    $impact = in_array( $effect, [ 'NO_SERVICE', 'SIGNIFICANT_DELAYS' ], true )
        || (bool) preg_match( '/\b(?:no (?:train |rail |skytrain |bus |seabus )?service|not (?:running|operating|in service)|service (?:is |has been |temporarily )?(?:suspended|cancelled|halted|stopped|disrupted)|shutdown|shut down|suspension|major delays?|significant delays?|severe delays?|major disruption|service (?:is |has been )?impacted|evacuat(?:ed|ion|ing)|stations? (?:is |are )?closed|trains? (?:are )?(?:stopped|not running))\b/i', $text );
    $planned = in_array( $cause, [ 'CONSTRUCTION', 'MAINTENANCE' ], true )
        || (bool) preg_match( '/\b(?:planned (?:work|maintenance|closure)|scheduled maintenance|construction work|platform change|single tracking|reduced frequency)\b/i', $text );
    $routine = (bool) preg_match( '/\b(?:trip (?:is |has been )?cancelled|stop (?:moved|closed)|elevator|escalator|holiday schedule|schedule change|detour|platform assignment)\b/i', $text );
    $emergency = (bool) preg_match( '/\b(?:police incident|security incident|bomb threat|emergency)\b/i', $text );
    if ( $wide && ( $impact || ( $critical && $emergency ) ) && ! $planned && ! $routine ) {
        return true;
    }
    if ( $routine || $planned ) {
        return false;
    }
    // A genuine emergency, suspension or major delay on a rail/ferry line matters, even without "systemwide".
    return $impact && ( $rail || ( $critical && $network ) );
}

function suzy_transit_record( string $id, string $headline, string $detail, int $updated, string $source, string $url = SUZY_TRANSIT_ALERTS ): array {
    return [ 'id' => $id, 'headline' => $headline, 'detail' => $detail, 'updated' => $updated, 'source' => $source, 'url' => $url ];
}

function suzy_transit_normalize( string $body, int $now ): ?array {
    $shape = json_decode( $body );
    if ( ! is_object( $shape ) || ! is_array( $shape->entity ?? null ) ) {
        return null;
    }
    $data = json_decode( $body, true );
    $stamp = $data['header']['timestamp'] ?? 0;
    if ( ! is_array( $data ) || ! isset( $data['entity'] ) || ! is_array( $data['entity'] ) || ! array_is_list( $data['entity'] )
        || ( $data['header']['incrementality'] ?? '' ) !== 'FULL_DATASET' || ! is_numeric( $stamp ) || $stamp < $now - 900 || $stamp > $now + 120 ) {
        return null;
    }
    $out = [];
    foreach ( $data['entity'] as $entry ) {
        if ( ! is_array( $entry ) || ! is_scalar( $entry['id'] ?? null ) || ! is_array( $entry['alert'] ?? null ) ) {
            return null;
        }
        $a = $entry['alert'];
        $headline = suzy_transit_translation( $a['header_text'] ?? [] );
        $detail = suzy_transit_translation( $a['description_text'] ?? [] );
        $effect_text = suzy_transit_translation( $a['service_effect_text'] ?? [] );
        if ( ! $headline || ! is_array( $a['active_period'] ?? [] ) || ! is_array( $a['informed_entity'] ?? [] ) ) {
            return null;
        }
        if ( ! empty( $entry['is_deleted'] ) || in_array( $a['alert_lifecycle'] ?? '', [ 'CLOSED', 'EXPIRED', 'RESOLVED' ], true )
            || ! suzy_transit_active( $a['active_period'] ?? [], $now ) ) {
            continue;
        }
        $rail = null;
        $network = false;
        foreach ( $a['informed_entity'] ?? [] as $entity ) {
            if ( ! is_array( $entity ) ) {
                return null;
            }
            if ( isset( $entity['route_type'] ) ) {
                $rail = (bool) $rail || in_array( (int) $entity['route_type'], [ 1, 2, 4 ], true );
            }
            $network = $network || ( ! empty( $entity['agency_id'] ) && ! isset( $entity['route_id'] ) && ! isset( $entity['route_type'] ) && ! isset( $entity['stop_id'] ) && ! isset( $entity['trip'] ) );
        }
        if ( suzy_transit_major( "$headline $effect_text $detail", (string) ( $a['effect'] ?? '' ), (string) ( $a['cause'] ?? '' ), ( $a['severity_level'] ?? '' ) === 'SEVERE', $rail, $network ) ) {
            $id = (string) $entry['id'];
            $out[$id] = suzy_transit_record( 'tl-' . $id, $headline, $detail, (int) ( $a['last_modified_timestamp'] ?? $stamp ), 'TransLink' );
        }
    }
    return array_values( $out );
}

/** The classic feed is useful if the enhanced endpoint fails; it has no feed-level timestamp. */
function suzy_transit_normalize_classic( string $body, int $now ): ?array {
    if ( ! is_array( json_decode( $body ) ) ) {
        return null;
    }
    $data = json_decode( $body, true );
    if ( ! is_array( $data ) || ! array_is_list( $data ) ) {
        return null;
    }
    $out = [];
    foreach ( $data as $row ) {
        if ( ! is_array( $row ) || ! isset( $row['alertId'], $row['header'], $row['closed'] ) || ! is_array( $row['activePeriods'] ?? [] ) ) {
            return null;
        }
        $updated = (int) ( $row['lastModifiedUnixTimestamp'] ?? 0 );
        if ( $row['closed'] || ! suzy_transit_active( $row['activePeriods'] ?? [], $now, true ) || $updated < $now - 10800 || $updated > $now + 120 ) {
            continue;
        }
        $title = suzy_transit_text( $row['header'] );
        $detail = suzy_transit_text( $row['description'] ?? '' );
        $summary = suzy_transit_text( $row['alertText'] ?? '' );
        $route = suzy_transit_text( $row['routeLongName'] ?? '' );
        $rail = in_array( (int) ( $row['mode'] ?? -1 ), [ 1, 2, 4 ], true ) || (int) ( $row['group'] ?? -1 ) === 1;
        if ( $title && suzy_transit_major( "$title $summary $detail $route", (string) ( $row['effect'] ?? '' ), '', ! empty( $row['critical'] ), $rail, false ) ) {
            $id = (string) $row['alertId'];
            $out[$id] = suzy_transit_record( 'tl-' . $id, $title, $detail, $updated, 'TransLink classic alerts' );
        }
    }
    return array_values( $out );
}

function suzy_transit_get_json( string $url, array $headers = [] ): ?string {
    $response = wp_safe_remote_get( $url, [
        'timeout' => 5, 'redirection' => 0, 'limit_response_size' => 4 * 1024 * 1024,
        'headers' => array_merge( [ 'Accept' => 'application/json' ], $headers ),
    ] );
    return ! is_wp_error( $response ) && 200 === wp_remote_retrieve_response_code( $response ) ? wp_remote_retrieve_body( $response ) : null;
}

/** Optional official X API; recent posts are evidence, not an authoritative all-clear. */
function suzy_transit_x_reports( int $now ): array {
    $token = defined( 'SUZY_TRANSLINK_X_BEARER' ) ? SUZY_TRANSLINK_X_BEARER : getenv( 'SUZY_TRANSLINK_X_BEARER' );
    if ( ! is_string( $token ) || ! $token || get_transient( 'suzy_transit_x_backoff' ) ) {
        return [];
    }
    $url = add_query_arg( [
        'query' => 'from:TransLink -is:reply -is:retweet', 'max_results' => 30,
        'tweet.fields' => 'created_at', 'start_time' => gmdate( 'Y-m-d\TH:i:s\Z', $now - 1800 ),
    ], 'https://api.x.com/2/tweets/search/recent' );
    $body = suzy_transit_get_json( $url, [ 'Authorization' => 'Bearer ' . $token ] );
    // Bound paid API requests, including failures and rate limits.
    set_transient( 'suzy_transit_x_backoff', 1, $body === null ? 900 : 120 );
    $data = json_decode( $body ?? '', true );
    $rows = is_array( $data['data'] ?? null ) ? $data['data'] : [];
    usort( $rows, static fn( $a, $b ) => strcmp( $b['created_at'] ?? '', $a['created_at'] ?? '' ) );
    foreach ( $rows as $row ) {
        $id = (string) ( $row['id'] ?? '' );
        $text = suzy_transit_text( $row['text'] ?? '' );
        $time = strtotime( $row['created_at'] ?? '' );
        if ( ! ctype_digit( $id ) || ! $time || $time < $now - 1800 || $time > $now + 120 ) {
            continue;
        }
        // A newer all-clear makes an older closure report unreliable. Do not infer current status.
        if ( preg_match( '/\b(?:all.clear|service (?:has |is )?(?:resumed|restored|resuming)|reopening|regular service)\b/i', $text ) ) {
            return [];
        }
        if ( suzy_transit_major( $text, '', '', false, null, false ) ) {
            return [ suzy_transit_record( 'x-' . $id, $text, '', $time, 'TransLink on X (recent report)', SUZY_TRANSIT_X . '/status/' . $id ) ];
        }
    }
    return [];
}

/** Capture the last 30 days, max 100 distinct official alerts. Never infer restoration from a failed request. */
function suzy_transit_log( array $records, int $now ): array {
    $history = get_option( 'suzy_transit_history_v1', [] );
    $history = is_array( $history ) ? $history : [];
    foreach ( $records as $row ) {
        $id = $row['id'];
        $row['first_seen'] = $history[$id]['first_seen'] ?? $now;
        $row['last_seen'] = $now;
        $history[$id] = $row;
    }
    // Reclassify previously captured access-only notices from the old filter.
    $history = array_filter( $history, static fn( $row ) => ( $row['last_seen'] ?? 0 ) >= $now - 30 * DAY_IN_SECONDS
        && ! suzy_transit_access_only( ( $row['headline'] ?? '' ) . ' ' . ( $row['detail'] ?? '' ) ) );
    uasort( $history, static fn( $a, $b ) => $b['last_seen'] <=> $a['last_seen'] );
    $history = array_slice( $history, 0, 100, true );
    update_option( 'suzy_transit_history_v1', $history, false );
    return array_values( $history );
}

function suzy_transit_snapshot(): array {
    $key = 'suzy_transit_snapshot_v2';
    $cached = get_transient( $key );
    if ( is_array( $cached ) ) {
        return $cached;
    }
    $now = time();
    $body = suzy_transit_get_json( SUZY_TRANSIT_FEED );
    $records = $body === null ? null : suzy_transit_normalize( $body, $now );
    $state = 'live';
    $last_confirmed = $now;
    if ( $records === null ) {
        $state = 'fallback';
        $last_confirmed = null;
        $body = suzy_transit_get_json( SUZY_TRANSIT_CLASSIC );
        $records = $body === null ? null : suzy_transit_normalize_classic( $body, $now );
        if ( ! $records ) {
            $reports = suzy_transit_x_reports( $now );
            $records = $reports;
        }
        if ( ! $records ) {
            $state = 'unknown';
            $last = get_option( 'suzy_transit_last_live_v1', [] );
            if ( is_array( $last ) && ( $last['checked_at'] ?? 0 ) >= $now - 1800 && ! empty( $last['alerts'] ) ) {
                $records = array_values( array_filter( $last['alerts'], static fn( $row ) => ! suzy_transit_access_only( ( $row['headline'] ?? '' ) . ' ' . ( $row['detail'] ?? '' ) ) ) );
                if ( $records ) {
                    $state = 'stale';
                    $last_confirmed = $last['checked_at'];
                }
            }
        }
    }
    $records = $records ?? [];
    if ( $state === 'live' || $state === 'fallback' ) {
        update_option( 'suzy_transit_last_live_v1', [ 'checked_at' => $now, 'alerts' => $records ], false );
    }
    $fresh_records = in_array( $state, [ 'live', 'fallback' ], true ) ? $records : [];
    if ( function_exists( 'suzy_infra_archive_capture' ) && $fresh_records ) {
        suzy_infra_archive_capture( 'transit', $fresh_records, $now );
    }
    $history = suzy_transit_log( $fresh_records, $now );
    $snapshot = [ 'state' => $state, 'checked_at' => $now, 'last_confirmed' => $last_confirmed, 'alerts' => $records, 'history' => $history ];
    set_transient( $key, $snapshot, $state === 'live' ? 120 : 90 );
    return $snapshot;
}

add_filter( 'cron_schedules', static function ( $schedules ) {
    $schedules['suzy_transit_two_minutes'] = [ 'interval' => 120, 'display' => 'Every two minutes (transit)' ];
    return $schedules;
} );
add_action( 'init', static function () {
    if ( ! wp_next_scheduled( 'suzy_transit_refresh' ) ) {
        wp_schedule_event( time() + 60, 'suzy_transit_two_minutes', 'suzy_transit_refresh' );
    }
} );
add_action( 'suzy_transit_refresh', 'suzy_transit_snapshot' );
add_action( 'rest_api_init', static function () {
    register_rest_route( 'lousy-outages/v1', '/transit', [
        'methods' => 'GET', 'permission_callback' => '__return_true',
        'callback' => static function () {
            $response = rest_ensure_response( suzy_transit_snapshot() );
            $response->header( 'Cache-Control', 'no-store' );
            return $response;
        },
    ] );
} );

add_action( 'wp_enqueue_scripts', static function () {
    if ( suzy_power_is_dashboard() || suzy_power_is_events() || is_front_page() || is_page_template( 'page-home.php' ) ) {
        $dir = get_template_directory();
        $uri = get_template_directory_uri();
        wp_enqueue_style( 'suzy-transit', $uri . '/assets/css/transit-disruptions.css', [], filemtime( $dir . '/assets/css/transit-disruptions.css' ) );
        wp_enqueue_script( 'suzy-transit', $uri . '/assets/js/transit-disruptions.js', [], filemtime( $dir . '/assets/js/transit-disruptions.js' ), true );
    }
} );

function suzy_transit_panel( string $context = 'board' ): void {
    ?>
    <section class="suzy-transit suzy-transit--<?php echo esc_attr( $context ); ?>" data-suzy-transit="<?php echo esc_attr( $context ); ?>" data-endpoint="<?php echo esc_url( rest_url( 'lousy-outages/v1/transit' ) ); ?>" aria-label="Metro Vancouver transit disruptions" <?php if ( $context !== 'board' ) { echo 'hidden'; } ?>>
        <h2>🚆 <?php echo $context === 'events' ? 'Getting there / transit disruption' : 'YVR / TRANSIT'; ?></h2>
        <p data-transit-status role="status">Checking TransLink…</p>
        <div data-transit-alerts></div>
        <?php if ( $context === 'events' ) : ?><p>Allow extra travel time. Check your route before leaving; venue operations may be unaffected.</p><?php endif; ?>
        <nav aria-label="Transit update sources"><a href="<?php echo esc_url( SUZY_TRANSIT_ALERTS ); ?>">Official alerts ↗</a> · <a href="<?php echo esc_url( SUZY_TRANSIT_X ); ?>">@TransLink on X ↗</a><?php if ( $context !== 'board' ) : ?> · <a href="<?php echo esc_url( home_url( '/lousy-outages/' ) ); ?>">Full outage board</a><?php endif; ?></nav>
        <?php if ( $context === 'board' ) : ?>
            <details><summary>Recent captured disruptions (30 days)</summary><div data-transit-history></div>
            </details>
            <p><strong>Dec 7, 2026 · Systemwide shutdown (resolved)</strong><br>Transit Police responded to an explosive-device threat at approximately 3:15 p.m. PT. All three SkyTrain lines, SeaBus and West Coast Express were affected; the system reopened around 5:15 p.m. PT after searches found no explosives. <a href="https://transitpolice.ca/news-posts/transit-police-respond-to-threat-against-skytrain-lines-and-stations/">Transit Police statement ↗</a> · Historical entry, not an active alert.</p>
        <?php endif; ?>
        <p class="suzy-transit__attribution">Some of the data used in this product or service is provided by permission of TransLink. TransLink assumes no responsibility for the accuracy or currency of the Data used in this product or service.</p>
        <noscript>Live updates require JavaScript. Use the official links above.</noscript>
    </section>
    <?php
}
