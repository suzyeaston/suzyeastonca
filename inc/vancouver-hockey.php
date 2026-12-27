<?php
/** Official home-game schedules. No ticket inventory, scores, watch parties or attendance claims. */
if ( ! defined( 'ABSPATH' ) ) { exit; }

function suzy_yvr_hockey_sources(): array {
    return [
        'canucks' => [
            'label' => 'Vancouver Canucks',
            'url' => 'https://api-web.nhle.com/v1/club-schedule-season/VAN/now',
            'schedule' => 'https://www.nhl.com/canucks/schedule',
            'venue' => 'Rogers Arena, 800 Griffiths Way, Vancouver',
        ],
        'goldeneyes' => [
            'label' => 'Vancouver Goldeneyes',
            'url' => 'https://www.thepwhl.com/en/teams/vancouver-goldeneyes/schedule',
            'schedule' => 'https://www.thepwhl.com/en/teams/vancouver-goldeneyes/schedule',
            'venue' => 'Pacific Coliseum, 100 N Renfrew St, Vancouver',
        ],
    ];
}

/** Only accept explicit, valid UTC puck-drop timestamps, never midnight inferred from a date. */
function suzy_yvr_hockey_utc( $value ): ?int {
    if ( ! is_string( $value ) || ! preg_match( '/^20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/D', $value ) ) { return null; }
    $date = DateTimeImmutable::createFromFormat( '!Y-m-d\TH:i:s\Z', $value, new DateTimeZone( 'UTC' ) );
    if ( ! $date || $date->format( 'Y-m-d\TH:i:s\Z' ) !== $value ) { return null; }
    return $date->getTimestamp();
}

function suzy_yvr_hockey_record( string $team, string $game_id, string $opponent, int $start, string $url ): array {
    $source = suzy_yvr_hockey_sources()[ $team ];
    return [
        'title' => $source['label'] . ' vs ' . $opponent,
        'game_id' => $game_id,
        'start' => $start,
        'end' => 0, // No fabricated final horn or duration.
        'url' => $url,
        'location' => $source['venue'],
        'source' => 'canucks' === $team ? 'NHL / Vancouver Canucks' : 'PWHL / Vancouver Goldeneyes',
        'category' => $team,
        'origin' => 'verified',
        'time_note' => 'Scheduled puck drop; check official schedule for changes and tickets.',
    ];
}

/** null = invalid payload; [] = recognized schedule with no qualifying home games. */
function suzy_yvr_hockey_parse_nhl( string $body ): ?array {
    $data = json_decode( $body, true );
    if ( ! is_array( $data['games'] ?? null ) || ! isset( $data['currentSeason'] ) ) { return null; }
    $out = [];
    foreach ( $data['games'] as $game ) {
        if ( ! is_array( $game ) || 'VAN' !== ( $game['homeTeam']['abbrev'] ?? '' )
            || 'Rogers Arena' !== ( $game['venue']['default'] ?? '' )
            || false !== ( $game['neutralSite'] ?? null )
            || ! in_array( $game['gameState'] ?? '', [ 'FUT', 'PRE' ], true )
            || 'OK' !== ( $game['gameScheduleState'] ?? '' )
            || ! in_array( $game['gameType'] ?? null, [ 1, 2, 3 ], true ) ) { continue; }
        $id = (string) ( $game['id'] ?? '' );
        $start = suzy_yvr_hockey_utc( $game['startTimeUTC'] ?? null );
        $opponent = trim( (string) ( $game['awayTeam']['placeName']['default'] ?? '' ) . ' ' . (string) ( $game['awayTeam']['commonName']['default'] ?? '' ) );
        // A scheduled UTC time must also fall on the advertised local game date.
        if ( ! ctype_digit( $id ) || ! $start || ! $opponent || 'VAN' === ( $game['awayTeam']['abbrev'] ?? '' )
            || wp_date( 'Y-m-d', $start, suzy_vte_vancouver_timezone( $start ) ) !== ( $game['gameDate'] ?? '' ) ) { continue; }
        $link = (string) ( $game['gameCenterLink'] ?? '' );
        $url = preg_match( '~^/gamecenter/[a-z0-9-]+/20\d{2}/\d{2}/\d{2}/' . $id . '$~D', $link )
            ? 'https://www.nhl.com' . $link : suzy_yvr_hockey_sources()['canucks']['schedule'];
        $out[$id] = suzy_yvr_hockey_record( 'canucks', $id, $opponent, $start, $url );
    }
    return array_values( $out );
}

/** The official team's server-rendered JSON contains UTC dates, arena and actual status.
 * Do not use the ICS export alone: the 2026/27 file assigns a placeholder date/time to a TBA game.
 */
function suzy_yvr_hockey_parse_pwhl( string $body ): ?array {
    if ( ! preg_match( '~<script\b[^>]*\bid=["\']vike_pageContext["\'][^>]*>(.*?)</script>~s', $body, $match ) ) { return null; }
    $data = json_decode( $match[1], true );
    $content = $data['props']['pageData']['content'] ?? null;
    if ( ! is_array( $content ) ) { return null; }
    $out = [];
    $recognized = false;
    foreach ( $content as $section ) {
        $schedule = $section['schedule_block']['schedule'] ?? null;
        if ( ! is_array( $schedule ) ) { continue; }
        foreach ( $schedule as $block ) {
            if ( ! is_array( $block['games'] ?? null ) ) { continue; }
            $recognized = true;
            foreach ( $block['games'] as $game ) {
                if ( ! is_array( $game )
                    || 'VANCOUVER GOLDENEYES' !== strtoupper( trim( (string) ( $game['home_team']['home_team_name'] ?? '' ) ) )
                    || ! preg_match( '~^Pacific Coliseum\s*\|\s*Vancouver(?:,\s*BC)?$~iD', (string) ( $game['venue_name'] ?? '' ) )
                    // Final, live, cancelled, postponed and TBA rows are not scheduled starts.
                    || ! preg_match( '/^\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\s*(?:ET|PT|PCT|EST|EDT|PST|PDT)$/iD', trim( (string) ( $game['game_status'] ?? '' ) ) ) ) { continue; }
                $id = (string) ( $game['game_id'] ?? '' );
                $start = suzy_yvr_hockey_utc( $game['date_played'] ?? null );
                $opponent = trim( (string) ( $game['visiting_team']['visiting_team_name'] ?? '' ) );
                if ( ! ctype_digit( $id ) || ! $start || '' === $opponent || 'VANCOUVER GOLDENEYES' === strtoupper( $opponent ) ) { continue; }
                // The official title carries the local calendar date, not the UTC date.
                if ( ! preg_match( '/(20\d{2}-\d{2}-\d{2})$/D', (string) ( $game['title'] ?? '' ), $day )
                    || wp_date( 'Y-m-d', $start, suzy_vte_vancouver_timezone( $start ) ) !== $day[1] ) { continue; }
                // Convert all-caps feed labels to readable UTF-8, keeping Montréal intact.
                $opponent = function_exists( 'mb_convert_case' ) ? mb_convert_case( $opponent, MB_CASE_TITLE, 'UTF-8' ) : ucwords( strtolower( str_replace( 'É', 'é', $opponent ) ) );
                $out[$id] = suzy_yvr_hockey_record( 'goldeneyes', $id, $opponent, $start, 'https://www.thepwhl.com/en/stats/game-center/' . $id );
            }
        }
    }
    return $recognized ? array_values( $out ) : null;
}

/** Independently cached official source per league; bounded last-good cache after failures.
 * Request-local status is also used for the small source-health note in the hockey view.
 */
function suzy_yvr_hockey_snapshot(): array {
    static $snapshot = null;
    if ( null !== $snapshot ) { return $snapshot; }
    $snapshot = [];
    foreach ( suzy_yvr_hockey_sources() as $team => $source ) {
        $entry = [ 'state' => 'unavailable', 'checked' => 0, 'events' => [] ];
        // WordPress-free fixtures do not perform external requests.
        if ( ! function_exists( 'get_transient' ) || ! function_exists( 'wp_remote_get' ) ) { $snapshot[$team] = $entry; continue; }
        $key = 'suzy_yvr_hockey_v1_' . $team;
        $cached = get_transient( $key );
        if ( is_array( $cached ) ) { $snapshot[$team] = $cached; continue; }
        $response = wp_remote_get( $source['url'], [
            'timeout' => 6, 'redirection' => 'canucks' === $team ? 1 : 0, 'reject_unsafe_urls' => true, 'limit_response_size' => 2500000,
            'headers' => [ 'Accept' => 'canucks' === $team ? 'application/json' : 'text/html' ],
        ] );
        $parsed = null;
        if ( ! is_wp_error( $response ) && 200 === (int) wp_remote_retrieve_response_code( $response ) ) {
            $body = wp_remote_retrieve_body( $response );
            $parsed = 'canucks' === $team ? suzy_yvr_hockey_parse_nhl( $body ) : suzy_yvr_hockey_parse_pwhl( $body );
        }
        if ( null !== $parsed ) {
            $entry = [ 'state' => 'fresh', 'checked' => time(), 'events' => $parsed ];
            set_transient( $key . '_good', $entry, 2 * DAY_IN_SECONDS );
            set_transient( $key, $entry, 3 * HOUR_IN_SECONDS );
        } else {
            $good = get_transient( $key . '_good' );
            if ( is_array( $good ) && (int) ( $good['checked'] ?? 0 ) >= time() - 2 * DAY_IN_SECONDS ) {
                $entry = $good;
                $entry['state'] = 'stale';
                foreach ( $entry['events'] as &$event ) { $event['time_note'] = 'Cached schedule; live refresh failed. Confirm puck drop and tickets with the team.'; }
                unset( $event );
            }
            set_transient( $key, $entry, 15 * MINUTE_IN_SECONDS );
        }
        $snapshot[$team] = $entry;
    }
    return $snapshot;
}

function suzy_yvr_hockey_events(): array {
    $events = [];
    foreach ( suzy_yvr_hockey_snapshot() as $entry ) { $events = array_merge( $events, $entry['events'] ); }
    return $events;
}
