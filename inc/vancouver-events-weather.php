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
    }
    return $out;
}

/** One shared request per cache window, not one request per listing. */
function suzy_yvr_weather_forecast(): array {
    if ( defined( 'SUZY_YVR_WEATHER_DISABLED' ) && SUZY_YVR_WEATHER_DISABLED ) { return []; }
    $key = 'suzy_yvr_open_meteo_v1';
    $cached = get_transient( $key );
    if ( is_array( $cached ) ) { return $cached; }
    $url = 'https://api.open-meteo.com/v1/forecast?latitude=49.2827&longitude=-123.1207&hourly=temperature_2m,precipitation_probability,weather_code&timezone=GMT&timeformat=unixtime&forecast_days=7';
    $response = wp_remote_get( $url, [ 'timeout'=>3, 'redirection'=>0, 'limit_response_size'=>100000 ] );
    $result = [];
    if ( ! is_wp_error( $response ) && (int) wp_remote_retrieve_response_code( $response ) === 200 ) {
        $data = json_decode( wp_remote_retrieve_body( $response ), true );
        if ( is_array( $data ) ) { $result = suzy_yvr_weather_parse( $data ); }
    }
    set_transient( $key, $result, empty( $result ) ? 600 : 1800 );
    return $result;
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
    return $hood !== 'other' && ( $hood !== 'unknown' || preg_match( '/\bvancouver\b/i', $loc ) );
}
