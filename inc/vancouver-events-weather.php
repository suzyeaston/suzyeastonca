<?php
/** Citywide forecast for the non-commercial event hub; no visitor location or API key. */
if ( ! defined( 'ABSPATH' ) ) { exit; }

function suzy_yvr_weather_phrase( int $code ): string {
    if ( $code === 0 ) { return 'Clear'; }
    if ( $code > 0 && $code <= 3 ) { return $code === 3 ? 'Overcast' : 'Partly cloudy'; }
    if ( in_array( $code, [45,48], true ) ) { return 'Fog'; }
    if ( in_array( $code, [51,53,55,56,57], true ) ) { return 'Drizzle'; }
    if ( in_array( $code, [61,63,65,66,67,80,81,82], true ) ) { return 'Rain'; }
    if ( in_array( $code, [71,73,75,77,85,86], true ) ) { return 'Snow'; }
    if ( in_array( $code, [95,96,99], true ) ) { return 'Thunderstorm'; }
    return '';
}

function suzy_yvr_weather_parse( array $data ): array {
    $hourly = $data['hourly'] ?? [];
    if ( ! is_array( $hourly ) || ! is_array( $hourly['time'] ?? null ) ) { return []; }
    $out = [];
    foreach ( array_slice( $hourly['time'], 0, 168, true ) as $i => $time ) {
        $temp = $hourly['temperature_2m'][$i] ?? null;
        $code = $hourly['weather_code'][$i] ?? null;
        $rain = $hourly['precipitation_probability'][$i] ?? null;
        if ( ! is_numeric( $time ) || (int) $time <= 0 || ! is_numeric( $temp ) || ! is_numeric( $code ) ) { continue; }
        $phrase = suzy_yvr_weather_phrase( (int) $code );
        if ( $phrase === '' ) { continue; }
        $out[(int) $time] = [ 'temp'=>(int) round( (float) $temp ), 'phrase'=>$phrase, 'rain'=>is_numeric( $rain ) && $rain >= 0 && $rain <= 100 ? (int) $rain : null ];
        $gust = $hourly['wind_gusts_10m'][$i] ?? null;
        $precip = $hourly['precipitation'][$i] ?? null;
        if ( is_numeric( $gust ) && $gust >= 0 ) { $out[(int) $time]['gust'] = (int) round( $gust ); }
        if ( is_numeric( $precip ) && $precip >= 0 ) { $out[(int) $time]['precip_mm'] = (float) $precip; }
    }
    return $out;
}

/** One shared request per cache window, not one request per listing. */
function suzy_yvr_weather_forecast(): array {
    if ( defined( 'SUZY_YVR_WEATHER_DISABLED' ) && SUZY_YVR_WEATHER_DISABLED ) { return []; }
    $key = 'suzy_yvr_open_meteo_v2';
    $cached = get_transient( $key );
    if ( is_array( $cached ) ) { return $cached; }
    $url = 'https://api.open-meteo.com/v1/forecast?latitude=49.2827&longitude=-123.1207&hourly=temperature_2m,precipitation_probability,weather_code,wind_gusts_10m,precipitation&wind_speed_unit=kmh&timezone=GMT&timeformat=unixtime&forecast_days=7';
    $response = wp_remote_get( $url, [ 'timeout'=>3, 'redirection'=>0, 'limit_response_size'=>100000 ] );
    $result = [];
    if ( ! is_wp_error( $response ) && (int) wp_remote_retrieve_response_code( $response ) === 200 ) {
        $data = json_decode( wp_remote_retrieve_body( $response ), true );
        if ( is_array( $data ) ) { $result = suzy_yvr_weather_parse( $data ); }
    }
    set_transient( $key, $result, empty( $result ) ? 600 : 1800 );
    return $result;
}

/** Current-hour model outlook and next six hours. Independent of outage causes. */
function suzy_yvr_weather_outlook( array $forecast, int $now ): ?array {
    $hour = intdiv( $now, 3600 ) * 3600;
    if ( ! isset( $forecast[$hour] ) ) { return null; }
    $current = $forecast[$hour];
    $gusts = [];
    $precip = [];
    $thunder = false;
    $chances = [];
    for ( $i = 1; $i <= 6; ++$i ) {
        $row = $forecast[$hour + $i * 3600] ?? [];
        if ( isset( $row['rain'] ) ) { $chances[] = $row['rain']; }
        if ( isset( $row['gust'] ) ) { $gusts[] = $row['gust']; }
        if ( isset( $row['precip_mm'] ) ) { $precip[] = $row['precip_mm']; }
        $thunder = $thunder || ( $row['phrase'] ?? '' ) === 'Thunderstorm';
    }
    $max_gust = $gusts ? max( $gusts ) : null;
    $max_precip = $precip ? max( $precip ) : null;
    return [
        'temp'=>$current['temp'], 'phrase'=>$current['phrase'], 'rain'=>$current['rain'],
        'hour'=>$hour, 'rain_max'=>$chances ? max( $chances ) : null,
        'precip_total'=>count( $precip ) === 6 ? round( array_sum( $precip ), 1 ) : null, 'gust_max'=>$max_gust, 'precip_max'=>$max_precip, 'forecast_hours'=>max( count( $gusts ), count( $precip ) ),
        // Local editorial threshold for displaying an outlook, not an official weather warning.
        'elevated'=>$thunder || $current['phrase'] === 'Thunderstorm' || ( $max_gust !== null && $max_gust >= 60 ) || ( $max_precip !== null && $max_precip >= 7.5 ) || ( count( $precip ) === 6 && array_sum( $precip ) >= 15 ),
    ];
}

/** Forecast at the approximate event start, never historical or out-of-range data. */
function suzy_yvr_weather_at( array $forecast, int $start, int $now ): ?array {
    if ( $start < $now || $start >= $now + 7 * 86400 ) { return null; }
    $hour = intdiv( $start, 3600 ) * 3600;
    return $forecast[$hour] ?? null;
}

function suzy_yvr_weather_local( array $event ): bool {
    $loc = (string) ( $event['location'] ?? '' );
    if ( preg_match( '/\b(?:online|virtual|zoom|remote)\b/i', $loc ) ) { return false; }
    $hood = $event['neighborhood'] ?? suzy_yvr_neighborhood( $loc );
    return ! in_array( $hood, [ 'other', 'online', 'unknown' ], true );
}


/** Keep the alert location explicit: coastal BC is not Metro Vancouver. */
function suzy_yvr_weather_alert_scope( string $region ): ?string {
    if ( preg_match( '/^Metro Vancouver\b/i', $region ) ) { return 'metro'; }
    if ( preg_match( '/^(?:Howe Sound|Sea to Sky|Whistler|Fraser Valley)\b/i', $region ) ) { return 'nearby'; }
    if ( preg_match( '/^(?:(?:West|East|North|South|Inland) Vancouver Island|Greater Victoria|Southern Gulf Islands)\b/i', $region ) ) { return 'coastal'; }
    return null;
}

/** Extract numeric official rainfall totals, never a local-model estimate. */
function suzy_yvr_weather_alert_rainfall( string $body ): ?string {
    if ( preg_match( '/\brainfall\s+(?:amounts?\s+(?:totall?ing|of)|totals?\s+of)\s+(\d{1,3})(?:\s*(?:to|[-–—])\s*(\d{1,3}))?\s*mm\b/iu', $body, $m ) ) {
        return $m[1] . ( ! empty( $m[2] ) ? '–' . $m[2] : '' ) . ' mm';
    }
    return null;
}

/** Official ECCC South Coast warning data is independent of the city-centre model. */
function suzy_yvr_weather_alerts_parse( array $data, int $now ): ?array {
    if ( ( $data['type'] ?? '' ) !== 'FeatureCollection' || ! is_array( $data['features'] ?? null ) ) { return null; }
    // Never interpret a partial page as an all-clear.
    if ( isset( $data['numberMatched'] ) && is_numeric( $data['numberMatched'] ) && (int) $data['numberMatched'] > count( $data['features'] ) ) { return null; }
    $groups = [];
    foreach ( $data['features'] as $feature ) {
        $p = $feature['properties'] ?? null;
        if ( ! is_array( $p ) || ! is_string( $p['feature_name_en'] ?? null ) ) { return null; }
        $region = trim( $p['feature_name_en'] );
        $scope = suzy_yvr_weather_alert_scope( $region );
        if ( $scope === null ) { continue; }
        $status = (string) ( $p['status_en'] ?? '' ) . ' ' . (string) ( $p['display_status'] ?? '' );
        if ( preg_match( '/cancel|ended|expired|rescinded|inactive/i', $status ) ) { continue; }
        $expiry = strtotime( (string) ( $p['expiration_datetime'] ?? '' ) );
        if ( $expiry === false ) { return null; }
        if ( $expiry <= $now ) { continue; }
        $type = trim( (string) ( $p['alert_type'] ?? '' ) );
        $name = trim( (string) ( $p['alert_short_name_en'] ?? $p['alert_name_en'] ?? '' ) );
        $colour = trim( (string) ( $p['risk_colour_en'] ?? '' ) );
        if ( $name === '' ) { return null; }
        $body = html_entity_decode( strip_tags( preg_replace( '/<[^>]+>/', ' ', (string) ( $p['alert_text_en'] ?? '' ) ) ?? '' ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );
        $body = trim( preg_replace( '/\s+/u', ' ', $body ) ?? '' );
        $river = (bool) preg_match( '/\batmospheric river\b/i', $body );
        if ( ! preg_match( '/warning|watch|advisory/i', $type . ' ' . $name ) && ! $river ) { continue; }
        // Distant coastal alerts are useful context for province-wide storm damage, not local travel alerts.
        if ( $scope === 'coastal' && ! $river && ! preg_match( '/rainfall|wind/i', $name ) ) { continue; }
        $rainfall = suzy_yvr_weather_alert_rainfall( $body );
        // Short names can already contain the type and risk colour.
        $title = $name;
        if ( $type !== '' && stripos( $title, $type ) === false ) { $title .= ' ' . $type; }
        if ( preg_match( '/^(yellow|orange|red)$/i', $colour ) && stripos( $title, $colour ) === false ) { $title = ucfirst( $colour ) . ' ' . $title; }
        // Different warnings can have different totals and storm descriptions. Do not merge them indiscriminately.
        $key = strtolower( $title ) . '|' . $scope . '|' . ( $river ? 'river' : '' ) . '|' . $rainfall;
        if ( ! isset( $groups[$key] ) ) { $groups[$key] = [ 'title'=>$title, 'scope'=>$scope, 'regions'=>[], 'atmospheric_river'=>$river, 'rainfall'=>$rainfall ]; }
        $groups[$key]['regions'][$region] = $region;
        $groups[$key]['atmospheric_river'] = $groups[$key]['atmospheric_river'] || $river;
    }
    foreach ( $groups as &$group ) { $group['regions'] = array_values( $group['regions'] ); }
    unset( $group );
    $groups = array_values( $groups );
    $rank = [ 'metro'=>0, 'nearby'=>1, 'coastal'=>2 ];
    usort( $groups, static function ( $a, $b ) use ( $rank ) { return $rank[$a['scope']] <=> $rank[$b['scope']] ?: (int) $b['atmospheric_river'] <=> (int) $a['atmospheric_river']; } );
    return $groups;
}

function suzy_yvr_weather_alerts( int $now ): ?array {
    if ( defined( 'SUZY_YVR_WEATHER_DISABLED' ) && SUZY_YVR_WEATHER_DISABLED ) { return null; }
    $key = 'suzy_yvr_eccc_alerts_v2';
    $cached = get_transient( $key );
    if ( is_array( $cached ) ) { return isset( $cached['data'] ) ? suzy_yvr_weather_alerts_parse( $cached['data'], $now ) : null; }
    // Fixed regional bounding box, not visitor geolocation. Filter official region names server-side.
    $url = 'https://api.weather.gc.ca/collections/weather-alerts/items?f=json&bbox=-128.1,48.0,-121.2,51.0&limit=200';
    $response = wp_remote_get( $url, [ 'timeout'=>4, 'redirection'=>1, 'limit_response_size'=>5000000 ] );
    $data = ! is_wp_error( $response ) && (int) wp_remote_retrieve_response_code( $response ) === 200 ? json_decode( wp_remote_retrieve_body( $response ), true ) : null;
    $alerts = is_array( $data ) ? suzy_yvr_weather_alerts_parse( $data, $now ) : null;
    // Keep only the properties needed for expiry checks; never cache large polygon geometries.
    if ( $alerts !== null ) {
        $data['features'] = array_map( static function ( $feature ) { return [ 'properties'=>$feature['properties'] ]; }, $data['features'] );
    }
    set_transient( $key, $alerts === null ? [] : [ 'data'=>$data ], $alerts === null ? 120 : 300 );
    return $alerts;
}

/** Preserve a live official alert even if the model is unavailable. */
function suzy_yvr_weather_context( int $now ): array {
    $outlook = suzy_yvr_weather_outlook( suzy_yvr_weather_forecast(), $now ) ?? [];
    $alerts = suzy_yvr_weather_alerts( $now );
    $outlook['alerts_available'] = $alerts !== null;
    $outlook['alerts'] = $alerts ?? [];
    $outlook['local_elevated'] = ! empty( $outlook['elevated'] ) || (bool) array_filter( $alerts ?? [], static function ( $alert ) { return $alert['scope'] !== 'coastal'; } );
    $outlook['elevated'] = ! empty( $alerts ) || ! empty( $outlook['elevated'] );
    return $outlook;
}
