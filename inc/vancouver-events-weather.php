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
    for ( $i = 1; $i <= 6; ++$i ) {
        $row = $forecast[$hour + $i * 3600] ?? [];
        if ( isset( $row['gust'] ) ) { $gusts[] = $row['gust']; }
        if ( isset( $row['precip_mm'] ) ) { $precip[] = $row['precip_mm']; }
        $thunder = $thunder || ( $row['phrase'] ?? '' ) === 'Thunderstorm';
    }
    $max_gust = $gusts ? max( $gusts ) : null;
    $max_precip = $precip ? max( $precip ) : null;
    return [
        'temp'=>$current['temp'], 'phrase'=>$current['phrase'], 'rain'=>$current['rain'],
        'hour'=>$hour, 'gust_max'=>$max_gust, 'precip_max'=>$max_precip, 'forecast_hours'=>max( count( $gusts ), count( $precip ) ),
        // Local editorial threshold for displaying an outlook, not an official weather warning.
        'elevated'=>$thunder || $current['phrase'] === 'Thunderstorm' || ( $max_gust !== null && $max_gust >= 60 ) || ( $max_precip !== null && $max_precip >= 7.5 ),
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
