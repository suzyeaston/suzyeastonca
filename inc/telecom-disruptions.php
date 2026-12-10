<?php
/**
 * Major Canadian telecommunications disruptions, beside (not inside) the
 * digital-provider pipeline. Official regional TELUS data + attributed news.
 */
defined( 'ABSPATH' ) || exit;

const SUZY_TELECOM_TELUS = 'https://www.telus.com/outages/backend/outagesOverview/consumer';
const SUZY_TELECOM_NEWS = 'https://news.google.com/rss/search';
const SUZY_TELECOM_BELL_SOURCE = 'https://globalnews.ca/news/12184096/bell-outage-december-2026/';

function suzy_telecom_text( $value ): string {
    return is_string( $value ) ? trim( preg_replace( '/\s+/', ' ', wp_strip_all_tags( html_entity_decode( $value, ENT_QUOTES, 'UTF-8' ) ) ) ) : '';
}

function suzy_telecom_names( string $text ): array {
    $patterns = [
        'Bell' => '/\bBell\b/i', 'TELUS' => '/\bTelus\b/i', 'Rogers' => '/\bRogers\b/i',
        'Shaw' => '/\bShaw\b/i', 'Freedom Mobile' => '/\bFreedom Mobile\b/i',
        'Videotron' => '/\bVid[eé]otron\b/ui', 'SaskTel' => '/\bSaskTel\b/i',
        'Eastlink' => '/\bEastlink\b/i', 'TekSavvy' => '/\bTekSavvy\b/i',
        'Koodo' => '/\bKoodo\b/i', 'Public Mobile' => '/\bPublic Mobile\b/i',
        'Fido' => '/\bFido\b/i', 'Virgin Plus' => '/\bVirgin Plus\b/i',
        'Lucky Mobile' => '/\bLucky Mobile\b/i', 'Fizz' => '/\bFizz\b/i', 'Chatr' => '/\bChatr\b/i',
    ];
    return array_keys( array_filter( $patterns, static fn( $p ) => preg_match( $p, $text ) ) );
}

/** Geography comes from the affected-area wording, never the publisher's city. */
function suzy_telecom_geography( string $text ): array {
    $nationwide = (bool) preg_match( '/\b(?:nationwide|national (?:network |wireless |mobile )?outage|Canada[ -]wide|across Canada|throughout Canada|across the country)\b/i', $text );
    $local_text = preg_replace( '/\b(?:Vancouver Island|Richmond Hill)\b/i', '', $text );
    $metro = (bool) preg_match( '/\b(?:Vancouver|Lower Mainland|Burnaby|Richmond|Surrey|Coquitlam|Port Moody|New Westminster|Delta|Langley|Pitt Meadows|Maple Ridge|White Rock)\b/i', $local_text );
    $patterns = [
        'BC' => '/\b(?:British Columbia|B\.?C\.?|Vancouver Island|Victoria|Kelowna|Prince George|Kamloops)\b/i',
        'AB' => '/\b(?:Alberta|Calgary|Edmonton)\b/i', 'SK' => '/\b(?:Saskatchewan|Saskatoon|Regina)\b/i',
        'MB' => '/\b(?:Manitoba|Winnipeg)\b/i', 'ON' => '/\b(?:Ontario|Toronto|Ottawa|Hamilton|Barrie|Sudbury|Windsor|Thunder Bay)\b/i',
        'QC' => '/\b(?:Qu[eé]bec|Montreal|Montréal|Gatineau)\b/ui',
        'NB' => '/\b(?:New Brunswick|Moncton|Fredericton)\b/i', 'NS' => '/\b(?:Nova Scotia|Halifax)\b/i',
        'PE' => '/\b(?:Prince Edward Island|PEI|Charlottetown)\b/i', 'NL' => '/\b(?:Newfoundland|Labrador|St[.]? John[’\']s)\b/ui',
        'YT' => '/\b(?:Yukon|Whitehorse)\b/i', 'NT' => '/\b(?:Northwest Territories|Yellowknife)\b/i', 'NU' => '/\b(?:Nunavut|Iqaluit)\b/i',
    ];
    $regions = array_keys( array_filter( $patterns, static fn( $p ) => preg_match( $p, $text ) ) );
    if ( $metro && ! in_array( 'BC', $regions, true ) ) {
        $regions[] = 'BC';
    }
    $bc_wide = (bool) preg_match( '/\b(?:(?:across|throughout|all of)\s+(?:British Columbia|B\.?C\.?)|(?:British Columbia|B\.?C\.?)[ -]wide)\b/i', $text );
    return [ 'regions' => $nationwide ? [ 'CA' ] : $regions, 'local' => $nationwide || $metro || $bc_wide, 'wide' => $nationwide || $bc_wide ];
}

function suzy_telecom_news_source( string $url ): ?string {
    $host = strtolower( (string) parse_url( $url, PHP_URL_HOST ) );
    $allowed = [
        'cbc.ca'=>'CBC News', 'globalnews.ca'=>'Global News', 'ctvnews.ca'=>'CTV News',
        'citynews.ca'=>'CityNews', 'thestar.com'=>'Toronto Star', 'theglobeandmail.com'=>'The Globe and Mail',
        'bnnbloomberg.ca'=>'BNN Bloomberg', 'radio-canada.ca'=>'Radio-Canada', 'vancouversun.com'=>'Vancouver Sun',
        'theprovince.com'=>'The Province', 'torontosun.com'=>'Toronto Sun', 'nationalpost.com'=>'National Post',
    ];
    foreach ( $allowed as $domain => $name ) {
        if ( $host === $domain || str_ends_with( $host, '.' . $domain ) ) {
            return $name;
        }
    }
    return null;
}

/** Headlines only: require carrier + communications impact + explicit scale/geography. */
function suzy_telecom_news_item( array $item, int $now ): ?array {
    $title = suzy_telecom_text( $item['title'] ?? '' );
    $publisher = suzy_telecom_news_source( (string) ( $item['source_url'] ?? '' ) );
    $url = (string) ( $item['url'] ?? '' );
    $time = strtotime( (string) ( $item['published'] ?? '' ) );
    if ( ! $publisher || ! preg_match( '#^https://news\.google\.com/#i', $url ) || ! $time || $time > $now + 300 || $time < $now - 172800 ) {
        return null;
    }
    $title = preg_replace( '/\s+-\s+[^-]{2,80}$/u', '', $title );
    $names = suzy_telecom_names( $title );
    $geo = suzy_telecom_geography( $title );
    if ( ! $names || ! $geo['regions'] || preg_match( '/\b(?:Bell Centre|Bell Center|Rogers Arena|Rogers Centre|Shaw Centre|planned maintenance|scheduled maintenance|outage drill|mock outage|website|web site|app outage|login|email accounts?|billing|online ordering|single customer|one customer|one building|one home)\b/i', $title ) ) {
        return null;
    }
    if ( ( ! $geo['wide'] && count( $geo['regions'] ) < 2 && ! preg_match( '/\b(?:wireless|cell(?:ular|phone)?|mobile|internet|broadband|fibre|fiber|phone|voice|telecom|network|service|services|connectivity|911)\b/i', $title ) )
        || ! preg_match( '/\b(?:outages?|disruptions?|interruption|network (?:down|failure)|service (?:down|unavailable|restored)|services (?:down|unavailable|restored)|offline|without (?:internet|service|cellphone|cell|phone|mobile)|customers? (?:unable|without)|back online)\b/i', $title ) ) {
        return null;
    }
    $scale = count( $geo['regions'] ) > 1 || $geo['wide']
        || (bool) preg_match( '/\b(?:major|widespread|massive|large[ -]scale|province[ -]wide|city[ -]wide|regional outage|thousands|millions|[1-9][0-9]{3,}\s+(?:customers|users)|[1-9][0-9]?,[0-9]{3}\s+(?:customers|users)|911 (?:calls?|service|lines?|system) (?:affected|disrupted|unavailable|down)|(?:affects?|disrupts?|knocks? out) 911)\b/i', $title );
    if ( ! $scale ) {
        return null;
    }
    $recovering = (bool) preg_match( '/\b(?:being restored|starting to (?:be restored|return)|working to restore|expect(?:s|ed)? (?:services? )?to be restored|service (?:is )?returning|partially restored|(?:some|most) services (?:have been |are )?restored)\b/i', $title );
    $resolved = ! $recovering && (bool) preg_match( '/\b(?:fully restored|(?:service|services|network|connectivity) (?:has been |have been |is |are )?restored|restored after|back (?:online|to normal)|outage (?:has been |is )?(?:resolved|over|ended))\b/i', $title );
    return [
        'id'=>'news-' . substr( hash( 'sha256', $url ), 0, 24 ), 'providers'=>$names, 'regions'=>$geo['regions'],
        'local'=>$geo['local'], 'headline'=>$title, 'detail'=>'Public news report; check the carrier for current service status.',
        'timestamp'=>$time, 'source'=>$publisher, 'url'=>$url, 'status'=>$resolved ? 'resolved' : ( $recovering ? 'recovering' : 'reported' ), 'official'=>false,
    ];
}

function suzy_telecom_news_parse( string $body, int $now ): ?array {
    if ( ! function_exists( 'simplexml_load_string' ) ) {
        return null;
    }
    $xml = @simplexml_load_string( $body, 'SimpleXMLElement', LIBXML_NONET | LIBXML_NOCDATA );
    if ( $xml === false || $xml->getName() !== 'rss' || ! isset( $xml->channel ) ) {
        return null;
    }
    $rows = [];
    foreach ( $xml->channel->item as $entry ) {
        $row = suzy_telecom_news_item( [
            'title'=>(string) $entry->title, 'source_url'=>(string) $entry->source['url'],
            'published'=>(string) $entry->pubDate, 'url'=>(string) $entry->link,
        ], $now );
        if ( $row ) {
            $rows[$row['id']] = $row;
        }
    }
    return array_values( $rows );
}

/** Only regional outages from the carrier's public map; never single-area notices. */
function suzy_telecom_telus_parse( string $body, int $now ): ?array {
    $root = json_decode( $body );
    if ( ! is_object( $root ) || ! is_array( $root->regionalOutages ?? null ) ) {
        return null;
    }
    $data = json_decode( $body, true );
    $rows = [];
    foreach ( $data['regionalOutages'] as $row ) {
        if ( ! is_array( $row ) || ! is_string( $row['_id'] ?? null ) || ! is_array( $row['impactedServices'] ?? null ) ) {
            return null;
        }
        if ( ! empty( $row['isResolved'] ) || ! empty( $row['isCompleted'] ) || ! empty( $row['isPlannedOutage'] )
            || ( $row['eventType'] ?? '' ) !== 'Active outage' ) {
            continue;
        }
        $area = suzy_telecom_text( $row['impactedAreaText'] ?? '' );
        $locations = is_array( $row['infoBoxLocations'] ?? null ) ? array_values( array_filter( $row['infoBoxLocations'], 'is_string' ) ) : [];
        $geo = suzy_telecom_geography( "$area " . implode( ', ', $locations ) );
        $local = suzy_telecom_geography( $area )['local']; // Province marker alone does not locate Vancouver.
        $service = implode( ', ', array_map( 'suzy_telecom_text', $row['impactedServices'] ) );
        $time = strtotime( (string) ( $row['lastUpdate'] ?? $row['_updatedAt'] ?? '' ) );
        if ( ! $geo['regions'] || ! $service || ! $time || $time > $now + 300 || $time < $now - 86400
            || ! preg_match( '/\b(?:internet|wireless|mobility|mobile|phone|voice|data|cellular)\b/i', $service ) ) {
            continue;
        }
        $rows[] = [
            'id'=>'telus-' . $row['_id'], 'providers'=>['TELUS'], 'regions'=>$geo['regions'], 'local'=>$local,
            'headline'=>'TELUS regional outage · ' . ( $area ?: implode( ', ', $locations ) ), 'detail'=>'Affected services: ' . $service,
            'timestamp'=>$time, 'source'=>'TELUS service status', 'url'=>'https://www.telus.com/en/outages', 'status'=>'reported', 'official'=>true,
        ];
    }
    return $rows;
}

function suzy_telecom_fetch( string $url, string $accept ): ?string {
    $response = wp_safe_remote_get( $url, [ 'timeout'=>4, 'redirection'=>2, 'limit_response_size'=>4*1024*1024, 'headers'=>['Accept'=>$accept] ] );
    return ! is_wp_error( $response ) && 200 === wp_remote_retrieve_response_code( $response ) ? wp_remote_retrieve_body( $response ) : null;
}

/** Provider and affected geography must overlap; an unrelated news article cannot close an incident. */
function suzy_telecom_related( array $a, array $b ): bool {
    return abs( $a['timestamp'] - $b['timestamp'] ) <= 12*3600
        && (bool) array_intersect( $a['providers'], $b['providers'] )
        && (bool) array_intersect( $a['regions'], $b['regions'] );
}

function suzy_telecom_backfill(): array {
    return [
        'id'=>'ca-bell-2026-12-08', 'providers'=>['Bell','TELUS','Koodo','Public Mobile'], 'regions'=>['ON','MB'], 'local'=>false,
        'headline'=>'Bell / TELUS wireless outage — Ontario and Manitoba',
        'detail'=>'Dec 8, 2026: wireless service disrupted across parts of both provinces, including some Koodo and Public Mobile customers. TELUS attributed the shared-network disruption to a power issue at a Bell data centre in Toronto. Service was restored that afternoon; Bell internet and landline service remained operational, according to CBC. No confirmed customer total.',
        'timestamp'=>strtotime( '2026-12-08T17:00:00-05:00' ), 'source'=>'Global News / carrier statements', 'url'=>SUZY_TELECOM_BELL_SOURCE, 'status'=>'resolved', 'official'=>false,
    ];
}

/** Keep resolved news as evidence, not a live outage. A newer article is not necessarily a new incident. */
function suzy_telecom_active( array $reports, array $official, int $now ): array {
    $out = $official; // A current official carrier regional notice takes precedence over news.
    usort( $reports, static fn( $a, $b ) => $b['timestamp'] <=> $a['timestamp'] );
    $resolved = array_values( array_filter( $reports, static fn( $r ) => $r['status'] === 'resolved' ) );
    foreach ( $reports as $report ) {
        if ( $report['official'] || $report['status'] === 'resolved' || $report['timestamp'] < $now - 4*3600 ) {
            continue;
        }
        $covered = false;
        foreach ( array_merge( $resolved, $out ) as $other ) {
            // Do not resurrect the same incident from an older/reposted headline after restoration.
            if ( suzy_telecom_related( $report, $other ) && ( $other['status'] !== 'resolved' || $report['timestamp'] <= $other['timestamp'] + 3*3600 ) ) {
                $covered = true;
                break;
            }
        }
        if ( ! $covered ) {
            $out[] = $report;
        }
    }
    return array_slice( $out, 0, 12 );
}

function suzy_telecom_snapshot(): array {
    $key = 'suzy_telecom_snapshot_v1';
    $cached = get_transient( $key );
    if ( is_array( $cached ) ) {
        return $cached;
    }
    $now = time();
    $official_body = suzy_telecom_fetch( SUZY_TELECOM_TELUS, 'application/json' );
    $official = $official_body === null ? null : suzy_telecom_telus_parse( $official_body, $now );
    $current_official = $official ?? [];
    if ( $official !== null ) {
        update_option( 'suzy_telecom_last_telus_v1', [ 'checked_at'=>$now, 'alerts'=>$official ], false );
    } else {
        $last = get_option( 'suzy_telecom_last_telus_v1', [] );
        if ( is_array( $last ) && ( $last['checked_at'] ?? 0 ) > $now - 1800 && is_array( $last['alerts'] ?? null ) ) {
            $current_official = array_map( static function ( $row ) { $row['status'] = 'stale'; return $row; }, $last['alerts'] );
        }
    }
    $queries = [
        '("Bell" OR "Telus" OR "Rogers" OR "Shaw") (outage OR "service disruption" OR "service restored") (wireless OR mobile OR internet OR network OR service OR Canada) when:2d',
        '("Freedom Mobile" OR "SaskTel" OR "Videotron" OR "Eastlink" OR "Koodo" OR "Public Mobile" OR "TekSavvy" OR "Fido" OR "Virgin Plus" OR "Lucky Mobile" OR "Fizz" OR "Chatr") (outage OR "service disruption" OR "service restored") (wireless OR mobile OR internet OR network OR Canada) when:2d',
        '("Bell" OR "Telus" OR "Rogers" OR "Shaw" OR "Freedom Mobile" OR "Koodo" OR "Public Mobile" OR "Fido" OR "TekSavvy") (outage OR disruption OR "service restored") (Vancouver OR "Lower Mainland" OR Burnaby OR Surrey OR Richmond OR "British Columbia") when:2d',
    ];
    $news_ok = 0;
    $news = [];
    foreach ( $queries as $query ) {
        $url = add_query_arg( [ 'q'=>$query, 'hl'=>'en-CA', 'gl'=>'CA', 'ceid'=>'CA:en' ], SUZY_TELECOM_NEWS );
        $body = suzy_telecom_fetch( $url, 'application/rss+xml, application/xml' );
        $rows = $body === null ? null : suzy_telecom_news_parse( $body, $now );
        if ( $rows !== null ) {
            ++$news_ok;
            $news = array_merge( $news, $rows );
        }
    }
    $history = get_option( 'suzy_telecom_history_v1', [] );
    $history = is_array( $history ) ? $history : [];
    $backfill = suzy_telecom_backfill();
    $fresh_records = array_merge( $news, $official ?? [] );
    if ( function_exists( 'suzy_infra_archive_capture' ) && $fresh_records ) {
        suzy_infra_archive_capture( 'telecom', $fresh_records, $now );
    }
    foreach ( array_merge( $fresh_records, [ $backfill ] ) as $row ) {
        $history[$row['id']] = $row;
    }
    $history = array_filter( $history, static fn( $r ) => $r['timestamp'] >= $now - 30*DAY_IN_SECONDS );
    uasort( $history, static fn( $a, $b ) => $b['timestamp'] <=> $a['timestamp'] );
    $history = array_slice( $history, 0, 200, true );
    update_option( 'suzy_telecom_history_v1', $history, false );
    $active = suzy_telecom_active( array_values( $history ), $current_official, $now );
    // Present related news reports as a single episode; retain individual evidence internally.
    $display = [];
    foreach ( array_merge( [ $backfill ], array_values( $history ) ) as $row ) {
        if ( $row['timestamp'] < $now - 30*DAY_IN_SECONDS ) {
            continue;
        }
        $duplicate = false;
        foreach ( $display as $other ) {
            if ( suzy_telecom_related( $row, $other ) ) {
                $duplicate = true;
                break;
            }
        }
        if ( ! $duplicate ) {
            $display[] = $row;
        }
    }
    usort( $display, static fn( $a, $b ) => $b['timestamp'] <=> $a['timestamp'] );
    $snapshot = [ 'checked_at'=>$now, 'telus_available'=>$official !== null, 'news_feeds'=>$news_ok, 'news_total'=>count( $queries ), 'alerts'=>$active, 'history'=>array_slice( $display, 0, 50 ) ];
    set_transient( $key, $snapshot, 300 );
    return $snapshot;
}

add_filter( 'cron_schedules', static function ( $schedules ) {
    $schedules['suzy_telecom_five_minutes'] = [ 'interval'=>300, 'display'=>'Every five minutes (telecom)' ];
    return $schedules;
} );
add_action( 'init', static function () {
    if ( ! wp_next_scheduled( 'suzy_telecom_refresh' ) ) {
        wp_schedule_event( time()+60, 'suzy_telecom_five_minutes', 'suzy_telecom_refresh' );
    }
} );
add_action( 'suzy_telecom_refresh', 'suzy_telecom_snapshot' );
add_action( 'rest_api_init', static function () {
    register_rest_route( 'lousy-outages/v1', '/telecom', [
        'methods'=>'GET', 'permission_callback'=>'__return_true',
        'callback'=>static function () {
            $response = rest_ensure_response( suzy_telecom_snapshot() );
            $response->header( 'Cache-Control', 'no-store' );
            return $response;
        },
    ] );
} );
add_action( 'wp_enqueue_scripts', static function () {
    if ( suzy_power_is_dashboard() || suzy_power_is_events() || is_front_page() || is_page_template( 'page-home.php' ) ) {
        $dir = get_template_directory();
        $uri = get_template_directory_uri();
        wp_enqueue_script( 'suzy-telecom', $uri . '/assets/js/telecom-disruptions.js', [], filemtime( $dir . '/assets/js/telecom-disruptions.js' ), true );
    }
} );

function suzy_telecom_panel( string $context = 'board' ): void {
    ?>
    <section class="suzy-transit suzy-transit--<?php echo esc_attr( $context ); ?> suzy-telecom" data-suzy-telecom="<?php echo esc_attr( $context ); ?>" data-endpoint="<?php echo esc_url( rest_url( 'lousy-outages/v1/telecom' ) ); ?>" aria-label="Major Canadian telecom disruptions" <?php if ( $context !== 'board' ) { echo 'hidden'; } ?>>
        <h2>📶 <?php echo $context === 'events' ? 'Getting there / mobile &amp; internet' : 'CANADA / TELECOM'; ?></h2>
        <p data-telecom-status role="status">Checking carrier and news reports…</p>
        <div data-telecom-alerts></div>
        <?php if ( $context === 'events' ) : ?><p>Connectivity may be affected. Check your carrier and save your route or ticket before leaving.</p><?php endif; ?>
        <nav aria-label="Official carrier status"><a href="https://support.bell.ca/Outage-Check">Bell ↗</a> · <a href="https://www.telus.com/en/outages">TELUS ↗</a> · <a href="https://www.rogers.com/support/outage">Rogers / Shaw ↗</a> · <a href="https://www.freedommobile.ca/en-CA/network-coverage/status">Freedom ↗</a> · <a href="https://www.videotron.com/en/support/outages">Videotron ↗</a> · <a href="https://www.sasktel.com/outages/">SaskTel ↗</a></nav>
        <?php if ( $context === 'board' ) : ?><details><summary>Recent captured disruptions (30 days)</summary><div data-telecom-history></div></details><?php else : ?><p><a href="<?php echo esc_url( home_url( '/lousy-outages/' ) ); ?>">Full outage board »</a></p><?php endif; ?>
        <p class="suzy-transit__attribution">Regional carrier notices and attributed news reports. Not a complete national network status feed. No reports does not mean all services are operational.</p>
        <noscript>Live updates require JavaScript. Check the official carrier links above.</noscript>
    </section>
    <?php
}
