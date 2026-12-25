<?php
/**
 * Vancouver Tech Events aggregation helpers.
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit; // Exit if accessed directly.
}

require_once __DIR__ . '/vancouver-tech-events-archive.php';

/**
 * BC kept UTC-7 permanently after its final clock change on March 8, 2026.
 * Older PHP/IANA timezone databases still assume a November 2026 fall-back.
 * This fixed post-transition offset keeps parsing and rendering consistent
 * across hosting environments. For historical dates, retain IANA rules.
 *
 * @param int|null $timestamp Unix timestamp, or null for upcoming local dates.
 */
function suzy_vte_vancouver_timezone( ?int $timestamp = null ): DateTimeZone {
    // 2026-03-08 10:00 UTC = the final Vancouver switch to UTC-7.
    $permanent_pacific_start = 1772964000;
    if ( null === $timestamp || $timestamp >= $permanent_pacific_start ) {
        return new DateTimeZone( '-07:00' );
    }

    return new DateTimeZone( 'America/Vancouver' );
}

/**
 * Returns a list of external event sources for Vancouver tech events.
 *
 * @return array<int, array<string, mixed>>
 */
function suzy_get_vancouver_tech_event_sources(): array {
    return [
        [
            'id'     => 'meetup_techvan',
            'label'  => 'Meetup: TechVAN',
            'url'    => 'https://www.meetup.com/techvancouverorg/events/ical/',
            'source' => 'Meetup TechVAN',
            'format' => 'ics',
        ],
        [
            'id'     => 'meetup_vandev',
            'label'  => 'Meetup: Vancouver Developers',
            'url'    => 'https://www.meetup.com/vancouver-developer-meetup/events/ical/',
            'source' => 'Meetup Vancouver Developers',
            'format' => 'ics',
        ],
        [
            'id'     => 'meetup_aws',
            'label'  => 'Meetup: Vancouver AWS',
            'url'    => 'https://www.meetup.com/vanawsug/events/ical/',
            'source' => 'Meetup Vancouver AWS',
            'format' => 'ics',
        ],
        // Direct technical/entrepreneurial group calendars; keep explicit event dates.
        [
            'id' => 'meetup_vandevops', 'label' => 'Meetup: Vancouver DevOps',
            'url' => 'https://www.meetup.com/devops-vancouver-bc-canada/events/ical/',
            'source' => 'Meetup Vancouver DevOps', 'format' => 'ics',
        ],
        [
            'id' => 'meetup_platform_engineers', 'label' => 'Meetup: Platform Engineers Vancouver',
            'url' => 'https://www.meetup.com/platform-engineers-vancouver/events/ical/',
            'source' => 'Meetup Platform Engineers Vancouver', 'format' => 'ics',
        ],
        [
            'id' => 'meetup_van_founders', 'label' => 'Meetup: Vancouver Founders',
            'url' => 'https://www.meetup.com/vantechfounders/events/ical/',
            'source' => 'Meetup Vancouver Founders', 'format' => 'ics',
        ],
        // Organizer calendars verified 2026-09-26; city discovery is not exhaustive.
        [
            'id'     => 'luma_yvr_crypto',
            'label'  => 'Events @ DCTRL / Vancouver decentralized tech',
            'url'    => 'https://luma.com/yvr',
            'slug'   => 'yvr',
            'source' => 'Events @ DCTRL / Vancouver decentralized tech',
            'format' => 'luma_calendar',
        ],
        [
            'id'     => 'luma_dc604',
            'label'  => 'DC604 DEFCON Vancouver',
            'url'    => 'https://luma.com/dc604',
            'slug'   => 'dc604',
            'source' => 'DC604 DEFCON Vancouver',
            'format' => 'luma_calendar',
        ],
        [
            'id'     => 'luma_vancitysec',
            'label'  => 'VanCitySec',
            'url'    => 'https://luma.com/vancitysec',
            'slug'   => 'vancitysec',
            'source' => 'VanCitySec',
            'format' => 'luma_calendar',
        ],
        [
            'id'     => 'luma_vancouver_dev',
            'label'  => 'Vancouver.dev',
            'url'    => 'https://luma.com/vancouver.dev',
            'slug'   => 'vancouver.dev',
            'source' => 'Vancouver.dev',
            'format' => 'luma_calendar',
        ],
        [
            'id'     => 'luma_vantug',
            'label'  => 'VanTUG',
            'url'    => 'https://luma.com/Vantug',
            'slug'   => 'Vantug',
            'source' => 'VanTUG',
            'format' => 'luma_calendar',
        ],
        [
            'id'     => 'luma_code_together',
            'label'  => 'Code Together Vancouver',
            'url'    => 'https://luma.com/code-together-vancouver',
            'slug'   => 'code-together-vancouver',
            'source' => 'Code Together Vancouver',
            'format' => 'luma_calendar',
        ],
        [
            'id'     => 'luma_whitehat',
            'label'  => 'White-Hat Security Community',
            'url'    => 'https://luma.com/WhiteHatSecurityCommunityVancouver',
            'slug'   => 'WhiteHatSecurityCommunityVancouver',
            'source' => 'White-Hat Security Community',
            'format' => 'luma_calendar',
        ],
        [
            'id'     => 'luma_vancouver_impact',
            'label'  => 'Vancouver Impact',
            'url'    => 'https://luma.com/vancouverimpact',
            'slug'   => 'vancouverimpact',
            'source' => 'Vancouver Impact',
            'format' => 'luma_calendar',
        ],
        [
            'id'     => 'luma_vancouver',
            'label'  => 'Luma Vancouver',
            'url'    => 'https://luma.com/vancouver',
            'source' => 'Luma Vancouver',
            'format' => 'html_luma',
        ],
        [
            'id' => 'luma_zspace', 'label' => 'Luma: Z-Space Vancouver',
            'url' => 'https://luma.com/zspace', 'slug' => 'zspace',
            'calendar_api_id' => 'cal-BaFYeEjYq1HG2Ro',
            'source' => 'Z-Space Vancouver', 'format' => 'luma_calendar',
        ],
        // Category discovery catches independent organizers outside our
        // curated calendar subscriptions (e.g. creative AI / generative art).
        [
            'id'          => 'luma_discover_ai',
            'label'       => 'Luma Vancouver AI discovery',
            'url'         => 'https://luma.com/discover/vancouver/ai',
            'source'      => 'Luma Vancouver AI',
            'format'      => 'html_luma',
            'discovery'   => true,
            'max_details' => 20,
        ],
        [
            'id'          => 'luma_discover_tech',
            'label'       => 'Luma Vancouver tech discovery',
            'url'         => 'https://luma.com/discover/vancouver/tech',
            'source'      => 'Luma Vancouver Tech',
            'format'      => 'html_luma',
            'discovery'   => true,
            'max_details' => 16,
        ],
        [
            'id'              => 'luma_bc_ai',
            'label'           => 'Luma: BC + AI Events',
            'url'             => 'https://luma.com/vancouver-ai',
            'slug'            => 'vancouver-ai',
            'calendar_api_id' => 'cal-9QLMVT9CQVtX1u0',
            'source'          => 'BC + AI Events',
            'format'          => 'luma_calendar',
        ],
        [
            'id'              => 'luma_vtj',
            'label'           => 'Luma: Vancouver Tech Journal',
            'url'             => 'https://luma.com/vantechjournal',
            'slug'            => 'vantechjournal',
            'calendar_api_id' => 'cal-i2SXCQcJZBMq8NN',
            'source'          => 'Vancouver Tech Journal',
            'format'          => 'luma_calendar',
        ],
        [
            'id'     => 'luma_cloud_native',
            'label'  => 'Cloud Native Vancouver (CNCF)',
            'url'    => 'https://luma.com/cloudnativevan',
            'slug'   => 'cloudnativevan',
            'source' => 'Cloud Native Vancouver',
            'format' => 'luma_calendar',
        ],
        // Public hacker and FOSS organizer calendars, checked December 1, 2026.
        [
            'id' => 'luma_cyber_meetups', 'label' => 'Vancouver Cyber Meetups',
            'url' => 'https://luma.com/vancouver-cyber-meetups', 'slug' => 'vancouver-cyber-meetups',
            'source' => 'Vancouver Cyber Meetups', 'format' => 'luma_calendar',
        ],
        [
            'id' => 'luma_vanlug', 'label' => 'VanLUG / Vancouver Linux Users Group',
            'url' => 'https://luma.com/vanlug', 'slug' => 'vanlug',
            'source' => 'VanLUG', 'format' => 'luma_calendar',
        ],
        [
            'id' => 'luma_vantechweek', 'label' => 'Vancouver Tech Week',
            'url' => 'https://luma.com/vantechweek', 'slug' => 'vantechweek',
            'source' => 'Vancouver Tech Week', 'format' => 'luma_calendar',
        ],
        // Eventbrite listings are separate from Luma and Meetup. Parse actual
        // event pages for dates rather than trusting search snippets.
        [
            'id'     => 'eventbrite_vancouver_tech',
            'label'  => 'Eventbrite Vancouver Tech',
            'url'    => 'https://www.eventbrite.ca/d/canada--vancouver/tech/',
            'source' => 'Eventbrite Vancouver Tech',
            'format' => 'html_eventbrite',
        ],
        [
            'id'     => 'eventbrite_vancouver_ai',
            'label'  => 'Eventbrite Vancouver AI',
            'url'    => 'https://www.eventbrite.ca/d/canada--vancouver/artificial-intelligence/',
            'source' => 'Eventbrite Vancouver AI',
            'format' => 'html_eventbrite',
        ],
        // AI sessions can be marketed as business or leadership conferences.
        [
            'id'     => 'eventbrite_vancouver_ai_keyword',
            'label'  => 'Eventbrite Vancouver AI (all categories)',
            'url'    => 'https://www.eventbrite.ca/d/canada--vancouver/ai/',
            'source' => 'Eventbrite Vancouver AI',
            'format' => 'html_eventbrite',
            'ai_only' => true,
        ],
        [
            'id'     => 'eventbrite_vancouver_leadership_ai',
            'label'  => 'Eventbrite Vancouver leadership conferences (AI)',
            'url'    => 'https://www.eventbrite.ca/d/canada--vancouver/leadership-conference/',
            'source' => 'Eventbrite Vancouver leadership conferences',
            'format' => 'html_eventbrite',
            'ai_only' => true,
        ],
        // Search neighbouring municipalities and data-focused listings, not just tech categories.
        [
            'id'     => 'eventbrite_burnaby_ai_keyword',
            'label'  => 'Eventbrite Burnaby AI (all categories)',
            'url'    => 'https://www.eventbrite.ca/d/canada--burnaby/ai/',
            'source' => 'Eventbrite Burnaby AI',
            'format' => 'html_eventbrite',
            'ai_only' => true,
        ],
        [
            'id'     => 'eventbrite_vancouver_data_ai',
            'label'  => 'Eventbrite Vancouver data events (AI)',
            'url'    => 'https://www.eventbrite.ca/d/canada--vancouver/data/',
            'source' => 'Eventbrite Vancouver data events',
            'format' => 'html_eventbrite',
            'ai_only' => true,
        ],
        [
            'id'     => 'bctech_tnet',
            'label'  => 'BC Tech / T-Net Events',
            'url'    => 'https://www.bctechnology.com/events/',
            'source' => 'BC Tech',
            'format' => 'html_tnet',
        ],
        [
            'id'     => 'meetup_search',
            'label'  => 'Meetup Search Events',
            'url'    => 'https://www.meetup.com/find/ca--vancouver/technology/',
            'source' => 'Meetup Search',
            'format' => 'html_meetup_search',
        ],
    ];
}

/**
 * Fetches raw events from all configured sources and normalizes them.
 *
 * @return array<int, array<string, mixed>>
 */
function suzy_fetch_vancouver_tech_events_raw( bool $debug = false, array &$debug_report = [] ): array {
    $sources = suzy_get_vancouver_tech_event_sources();
    $events  = [];

    foreach ( $sources as $source ) {
        $format = isset( $source['format'] ) ? $source['format'] : 'ics';

        switch ( $format ) {
            case 'ics':
                $result = suzy_fetch_vancouver_tech_events_from_ics( $source, $debug );
                break;
            case 'html_luma':
                $result = suzy_fetch_vancouver_tech_events_from_html_luma( $source, $debug );
                break;
            case 'luma_calendar':
                $result = suzy_fetch_vancouver_tech_events_from_luma_calendar( $source, $debug );
                break;
            case 'html_tnet':
                $result = suzy_fetch_vancouver_tech_events_from_html_tnet( $source, $debug );
                break;
            case 'html_eventbrite':
                $result = suzy_fetch_vancouver_tech_events_from_html_eventbrite( $source, $debug );
                break;
            case 'html_meetup_search':
                $result = suzy_fetch_vancouver_tech_events_from_html_meetup_search( $source, $debug );
                break;
            default:
                $result = new WP_Error( 'vte_unknown_format', 'Unknown event source format.' );
                break;
        }

        $source_events = [];
        $meta          = [];

        if ( is_array( $result ) ) {
            $source_events = $result['events'] ?? [];
            $meta          = $result['meta'] ?? [];
        }

        $debug_entry = [
            'id'           => $source['id'] ?? '',
            'label'        => $source['label'] ?? ( $source['id'] ?? 'source' ),
            'format'       => $format,
            'status'       => 'ok',
            'count'        => is_array( $source_events ) ? count( $source_events ) : 0,
            'message'      => '',
            'http_status'  => $meta['http_status'] ?? null,
            'content_type' => $meta['content_type'] ?? null,
            'bytes'        => $meta['bytes'] ?? null,
            'parser'       => $meta['parser'] ?? strtoupper( $format ),
        ];

        if ( is_wp_error( $result ) ) {
            $debug_entry['status']  = 'error';
            $debug_entry['message'] = $result->get_error_message();
            $source_events          = [];
        } elseif ( empty( $source_events ) && (int) ( $meta['http_status'] ?? 0 ) >= 400 ) {
            $debug_entry['status']  = 'error';
            $debug_entry['message'] = 'Source request failed; use the organizer calendar link.';
        } elseif ( empty( $source_events ) ) {
            $debug_entry['status']  = 'empty';
            $debug_entry['message'] = $debug_entry['message'] ?: 'No events returned.';
        }

        if ( ! empty( $source_events ) && is_array( $source_events ) ) {
            $events = array_merge( $events, $source_events );
        }

        if ( $debug ) {
            $debug_report[] = $debug_entry;
        }
    }

    return $events;
}

/**
 * Fetch events from an ICS feed.
 *
 * @param array<string, mixed> $source Source configuration.
 * @return array<string, mixed>|WP_Error
 */
function suzy_fetch_vancouver_tech_events_from_ics( array $source, bool $debug = false ) {
    if ( empty( $source['url'] ) ) {
        return [];
    }

    $transient_key = 'suzy_vte_ics_' . md5( $source['url'] );

    if ( ! $debug ) {
        $cached = get_transient( $transient_key );
        if ( false !== $cached && is_array( $cached ) ) {
            return $cached;
        }
    }

    $response = wp_remote_get(
        $source['url'],
        [
            'timeout' => 15,
            'headers' => [
                'User-Agent' => 'suzy-vancouver-tech-events/1.1',
                'Accept'     => 'text/calendar, */*',
            ],
        ]
    );

    if ( is_wp_error( $response ) ) {
        return $debug ? $response : [];
    }

    $body         = wp_remote_retrieve_body( $response );
    $status_code  = wp_remote_retrieve_response_code( $response );
    $content_type = wp_remote_retrieve_header( $response, 'content-type' );
    $bytes        = is_string( $body ) ? strlen( $body ) : 0;

    if ( empty( $body ) ) {
        return [
            'events' => [],
            'meta'   => [
                'http_status'  => $status_code,
                'content_type' => $content_type,
                'bytes'        => $bytes,
                'parser'       => 'ICS',
            ],
        ];
    }

    $lines          = preg_split( '/\r\n|\r|\n/', $body );
    $unfolded_lines = [];
    foreach ( $lines as $line ) {
        if ( '' === $line ) {
            continue;
        }
        if ( isset( $unfolded_lines[ count( $unfolded_lines ) - 1 ] ) && ( str_starts_with( $line, ' ' ) || str_starts_with( $line, "\t" ) ) ) {
            $unfolded_lines[ count( $unfolded_lines ) - 1 ] .= ltrim( $line );
        } else {
            $unfolded_lines[] = $line;
        }
    }

    $events          = [];
    $current_event   = [];
    $in_event        = false;
    $timezone_string = 'America/Vancouver';

    foreach ( $unfolded_lines as $line ) {
        if ( 'BEGIN:VEVENT' === trim( $line ) ) {
            $in_event      = true;
            $current_event = [];
            continue;
        }

        if ( 'END:VEVENT' === trim( $line ) ) {
            if ( ! empty( $current_event['SUMMARY'] ) && ! empty( $current_event['DTSTART'] ) ) {
                $events[] = [
                    'title'    => (string) $current_event['SUMMARY'],
                    'start'    => (int) $current_event['DTSTART'],
                    'end'      => isset( $current_event['DTEND'] ) ? (int) $current_event['DTEND'] : null,
                    'location' => isset( $current_event['LOCATION'] ) ? (string) $current_event['LOCATION'] : null,
                    'url'      => isset( $current_event['URL'] ) ? (string) $current_event['URL'] : '',
                    'source'   => isset( $source['source'] ) ? (string) $source['source'] : '',
                ];
            }

            $in_event      = false;
            $current_event = [];
            continue;
        }

        if ( ! $in_event ) {
            continue;
        }

        $parts = explode( ':', $line, 2 );
        if ( count( $parts ) < 2 ) {
            continue;
        }

        [$property, $value] = $parts;

        $property = trim( $property );
        $value    = trim( $value );

        if ( str_starts_with( $property, 'DTSTART' ) ) {
            $current_event['DTSTART'] = suzy_vte_parse_ics_datetime( $property, $value, $timezone_string );
            continue;
        }

        if ( str_starts_with( $property, 'DTEND' ) ) {
            $current_event['DTEND'] = suzy_vte_parse_ics_datetime( $property, $value, $timezone_string );
            continue;
        }

        $property_key = strtoupper( $property );

        switch ( $property_key ) {
            case 'SUMMARY':
                $current_event['SUMMARY'] = $value;
                break;
            case 'LOCATION':
                $current_event['LOCATION'] = $value;
                break;
            case 'URL':
            case 'X-MICROSOFT-SKYPETEAMSMEETINGURL':
                $current_event['URL'] = $value;
                break;
        }
    }

    $result = [
        'events' => $events,
        'meta'   => [
            'http_status'  => $status_code,
            'content_type' => $content_type,
            'bytes'        => $bytes,
            'parser'       => 'ICS',
        ],
    ];

    if ( ! $debug ) {
        set_transient( $transient_key, $result, 30 * MINUTE_IN_SECONDS );
    }

    return $result;
}

/**
 * Parse an ICS datetime line into a Unix timestamp.
 *
 * @param string $property        The property with optional parameters (e.g., DTSTART;TZID=America/Vancouver).
 * @param string $value           The datetime value.
 * @param string $fallback_tz_str Fallback timezone string.
 * @return int|null
 */
function suzy_vte_parse_ics_datetime( string $property, string $value, string $fallback_tz_str ) {
    $tzid = null;

    if ( str_contains( $property, 'TZID=' ) ) {
        $property_parts = explode( ';', $property );
        foreach ( $property_parts as $part ) {
            if ( str_starts_with( $part, 'TZID=' ) ) {
                $tzid = substr( $part, 5 );
                break;
            }
        }
    }

    $value = trim( $value );

    $format = 'Ymd\THis';
    $tz     = null;

    if ( str_ends_with( $value, 'Z' ) ) {
        $format = 'Ymd\THis\Z';
        $tz     = new DateTimeZone( 'UTC' );
    } elseif ( $tzid ) {
        try {
            $tz = 'America/Vancouver' === $tzid ? suzy_vte_vancouver_timezone() : new DateTimeZone( $tzid );
        } catch ( Exception $e ) {
            $tz = null;
        }
    }

    if ( null === $tz ) {
        try {
            $tz = 'America/Vancouver' === $fallback_tz_str ? suzy_vte_vancouver_timezone() : new DateTimeZone( $fallback_tz_str );
        } catch ( Exception $e ) {
            $tz = wp_timezone();
        }
    }

    // Date-only values.
    if ( preg_match( '/^\d{8}$/', $value ) ) {
        $format = 'Ymd';
    }

    $dt = DateTime::createFromFormat( $format, $value, $tz );
    if ( ! $dt ) {
        $fallback = strtotime( $value );
        return false !== $fallback ? $fallback : null;
    }

    return $dt->getTimestamp();
}

/**
 * Extract canonical Eventbrite event URLs from a category/search result page.
 * We only accept event detail links, never search dates or promotional cards.
 *
 * @return array<int, string>
 */
function suzy_vte_eventbrite_event_urls( string $html, string $base_url, int $limit = 12 ): array {
    if ( '' === trim( $html ) || $limit < 1 ) {
        return [];
    }

    $dom = new DOMDocument();
    libxml_use_internal_errors( true );
    $dom->loadHTML( '<?xml encoding="UTF-8">' . $html );
    libxml_clear_errors();
    $xpath = new DOMXPath( $dom );
    $urls = [];

    foreach ( $xpath->query( '//a[@href]' ) as $anchor ) {
        $absolute = suzy_vte_make_absolute_url( trim( $anchor->getAttribute( 'href' ) ), $base_url );
        $host = strtolower( (string) wp_parse_url( $absolute, PHP_URL_HOST ) );
        $path = (string) wp_parse_url( $absolute, PHP_URL_PATH );
        if ( ! in_array( $host, [ 'www.eventbrite.com', 'eventbrite.com', 'www.eventbrite.ca', 'eventbrite.ca' ], true ) ) {
            continue;
        }
        // Search result tracking queries are not part of the event identity.
        if ( ! preg_match( '~^/e/[^/?]*-tickets-(\d+)/?$~i', $path, $matches ) ) {
            continue;
        }

        $canonical = 'https://www.eventbrite.com' . rtrim( $path, '/' );
        $urls[ $matches[1] ] = $canonical;
        if ( count( $urls ) >= $limit ) {
            break;
        }
    }

    return array_values( $urls );
}

/**
 * Discover events from Eventbrite's Vancouver technology search pages.
 * A genuine published date on the event detail page is required; no inferred
 * or AI-generated dates are ever inserted into the calendar.
 *
 * @return array<string, mixed>|WP_Error
 */
function suzy_vte_event_has_ai_content( array $details ): bool {
    $text = (string) ( $details['title'] ?? '' ) . ' ' . (string) ( $details['description'] ?? '' );
    $text = html_entity_decode( strip_tags( $text ), ENT_QUOTES | ENT_HTML5, 'UTF-8' );
    return (bool) preg_match( '/\b(?:ai|geoai|artificial intelligence|machine learning|large language models?|llms?|agentic ai|generative ai|genai|deep learning)\b/i', $text );
}

function suzy_fetch_vancouver_tech_events_from_html_eventbrite( array $source, bool $debug = false ) {
    if ( empty( $source['url'] ) ) {
        return $debug ? new WP_Error( 'vte_eventbrite_url', 'Missing Eventbrite discovery URL.' ) : [];
    }

    $transient_key = 'suzy_vte_eventbrite_v2_' . md5( $source['url'] );
    if ( ! $debug ) {
        $cached = get_transient( $transient_key );
        if ( false !== $cached && is_array( $cached ) ) {
            return $cached;
        }
    }

    $response = wp_remote_get(
        $source['url'],
        [
            'timeout' => 15,
            'headers' => [
                'User-Agent' => 'Mozilla/5.0 (compatible; SuzyVancouverTechEvents/1.0)',
                'Accept'     => 'text/html,application/xhtml+xml',
            ],
        ]
    );
    if ( is_wp_error( $response ) ) {
        return $debug ? $response : [];
    }

    $status = (int) wp_remote_retrieve_response_code( $response );
    $body = (string) wp_remote_retrieve_body( $response );
    $events = [];
    if ( $status >= 200 && $status < 300 && '' !== $body ) {
        foreach ( suzy_vte_eventbrite_event_urls( $body, $source['url'] ) as $url ) {
            $details = suzy_vte_fetch_event_json_ld( $url, $debug );
            if ( ! is_array( $details ) || empty( $details['title'] ) || empty( $details['start'] ) ) {
                continue;
            }
            $ai_relevant = suzy_vte_event_has_ai_content( $details );
            if ( ! empty( $source['ai_only'] ) && ! $ai_relevant ) {
                continue;
            }
            $events[] = [
                'ai_relevant' => $ai_relevant,
                'title'    => (string) $details['title'],
                'start'    => (int) $details['start'],
                'end'      => ! empty( $details['end'] ) ? (int) $details['end'] : null,
                'location' => $details['location'] ?? null,
                'url'      => $url,
                'source'   => $source['source'] ?? 'Eventbrite Vancouver',
            ];
        }
    }

    $result = [
        'events' => $events,
        'meta' => [
            'http_status'  => $status,
            'content_type' => wp_remote_retrieve_header( $response, 'content-type' ),
            'bytes'        => strlen( $body ),
            'parser'       => 'Eventbrite search + detail JSON-LD',
        ],
    ];
    if ( ! $debug ) {
        set_transient( $transient_key, $result, 30 * MINUTE_IN_SECONDS );
    }
    return $result;
}

/**
 * Identify public Luma event URLs without treating category, calendar, user or
 * auth pages as events. Preserve case because Luma event slugs are case-sensitive.
 */
function suzy_vte_luma_public_event_slug( string $url ): ?string {
    $parsed = wp_parse_url( $url );
    if ( ! is_array( $parsed ) || ! in_array( strtolower( (string) ( $parsed['host'] ?? '' ) ), [ 'luma.com', 'www.luma.com', 'lu.ma', 'www.lu.ma' ], true ) ) {
        return null;
    }

    $path = (string) ( $parsed['path'] ?? '' );
    if ( ! preg_match( '~^/(?:event/)?([A-Za-z0-9][A-Za-z0-9._-]{5,99})/?$~', $path, $matches ) ) {
        return null;
    }

    $reserved = [ 'discover', 'vancouver', 'calendar', 'category', 'pricing', 'support', 'sign-in', 'signup', 'login', 'user', 'event', 'events', 'create', 'help', 'about', 'tech', 'ai' ];
    return in_array( strtolower( $matches[1] ), $reserved, true ) ? null : $matches[1];
}

/**
 * Resolve a public event's actual start/end from Luma, never its search card.
 * If the public URL resolver is unavailable, the existing detail parser follows.
 */
function suzy_vte_fetch_luma_public_event( string $url, string $source ): ?array {
    $slug = suzy_vte_luma_public_event_slug( $url );
    if ( null === $slug ) {
        return null;
    }

    $response = wp_remote_get(
        add_query_arg( [ 'url' => $slug ], 'https://api.lu.ma/url' ),
        [
            'timeout' => 4,
            'headers' => [
                'User-Agent' => 'suzy-vancouver-tech-events/1.2',
                'Accept' => 'application/json',
            ],
        ]
    );
    if ( is_wp_error( $response ) || (int) wp_remote_retrieve_response_code( $response ) >= 400 ) {
        return null;
    }

    $data = json_decode( (string) wp_remote_retrieve_body( $response ), true );
    if ( ! is_array( $data ) ) {
        return null;
    }

    foreach ( [ $data['data'] ?? null, $data ] as $entry ) {
        $event = suzy_vte_normalize_luma_entry( $entry, $source );
        if ( $event && ! empty( $event['start'] ) ) {
            // The resolver can omit a shareable slug even for valid events.
            $event['url'] = $url;
            return $event;
        }
    }

    return null;
}

/**
 * Fetch events from a Luma place/discover HTML page via __NEXT_DATA__ (with link scrape fallback).
 *
 * @param array<string, mixed> $source Source configuration.
 * @return array<string, mixed>|WP_Error
 */
function suzy_fetch_vancouver_tech_events_from_html_luma( array $source, bool $debug = false ) {
    if ( empty( $source['url'] ) ) {
        return [];
    }

    $transient_key = 'suzy_vte_luma_v2_' . md5( $source['url'] );

    if ( ! $debug ) {
        $cached = get_transient( $transient_key );
        if ( false !== $cached && is_array( $cached ) ) {
            return $cached;
        }
    }

    $response = wp_remote_get(
        $source['url'],
        [
            'timeout'    => 15,
            'user-agent' => 'suzy-vancouver-tech-events/1.1',
            'headers'    => [
                'Accept' => 'text/html, */*',
            ],
        ]
    );

    if ( is_wp_error( $response ) ) {
        return $debug ? $response : [];
    }

    $body         = wp_remote_retrieve_body( $response );
    $status_code  = wp_remote_retrieve_response_code( $response );
    $content_type = wp_remote_retrieve_header( $response, 'content-type' );
    $bytes        = is_string( $body ) ? strlen( $body ) : 0;

    if ( empty( $body ) ) {
        return [
            'events' => [],
            'meta'   => [
                'http_status'  => $status_code,
                'content_type' => $content_type,
                'bytes'        => $bytes,
                'parser'       => 'HTML Luma',
            ],
        ];
    }

    $events = suzy_vte_parse_luma_next_data_events( $body, $source['source'] ?? 'Luma Vancouver' );
    $parser = 'Luma __NEXT_DATA__';

    // Fallback: scrape event anchors if structured data is missing.
    if ( empty( $events ) || ! empty( $source['discovery'] ) ) {
        $parser  = empty( $events ) ? 'HTML Luma' : 'Luma __NEXT_DATA__ + HTML discovery';
        $dom     = new DOMDocument();
        libxml_use_internal_errors( true );
        $dom->loadHTML( $body );
        libxml_clear_errors();
        $xpath = new DOMXPath( $dom );

        $anchors = $xpath->query( '//a[@href]' );
        $seen    = [];
        $tz      = suzy_vte_vancouver_timezone();
        $max_details = ! empty( $source['discovery'] ) ? max( 1, min( 24, (int) ( $source['max_details'] ?? 16 ) ) ) : 24;
        $details_requested = 0;
        $deadline = microtime( true ) + 8.0; // Category pages must not stall WordPress.
        $known_urls = [];
        foreach ( $events as $existing_event ) {
            if ( ! empty( $existing_event['url'] ) ) {
                $known_urls[ (string) $existing_event['url'] ] = true;
            }
        }

        foreach ( $anchors as $anchor ) {
            if ( ! empty( $source['discovery'] ) && microtime( true ) > $deadline ) {
                break;
            }
            $href = trim( $anchor->getAttribute( 'href' ) );
            if ( empty( $href ) ) {
                continue;
            }

            $absolute_url = suzy_vte_make_absolute_url( $href, $source['url'] );
            if ( empty( $absolute_url ) || isset( $seen[ $absolute_url ] ) || isset( $known_urls[ $absolute_url ] ) ) {
                continue;
            }

            $parsed = wp_parse_url( $absolute_url );
            $host   = $parsed['host'] ?? '';
            $path   = $parsed['path'] ?? '';

            if ( empty( $host ) || ( false === stripos( $host, 'luma.com' ) && false === stripos( $host, 'lu.ma' ) ) ) {
                continue;
            }

            if ( null === suzy_vte_luma_public_event_slug( $absolute_url ) ) {
                continue;
            }

            $seen[ $absolute_url ] = true;
            if ( ++$details_requested > $max_details ) {
                break; // Bound synchronous outbound requests on page-cache misses.
            }

            if ( ! empty( $source['discovery'] ) ) {
                $resolved_event = suzy_vte_fetch_luma_public_event( $absolute_url, $source['source'] ?? 'Luma Discovery' );
                if ( $resolved_event ) {
                    $events[] = $resolved_event;
                }
                // Avoid a second slow request for every card on category pages.
                continue;
            }

            $title_node = $xpath->query( './/*[self::h2 or self::h3]', $anchor )->item( 0 );
            $title      = $title_node ? trim( $title_node->textContent ) : trim( $anchor->textContent );
            if ( empty( $title ) && $anchor->parentNode ) {
                $title = trim( $anchor->parentNode->textContent );
            }

            $card_text = $anchor->parentNode ? trim( $anchor->parentNode->textContent ) : '';
            $start     = suzy_vte_parse_human_datetime( $card_text, $tz );

            $detail_data = suzy_vte_fetch_event_json_ld( $absolute_url, $debug );
            if ( $detail_data ) {
                $title = $detail_data['title'] ?: $title;
                $start = $detail_data['start'] ?: $start;
                $end   = $detail_data['end'] ?? null;
                $loc   = $detail_data['location'] ?? null;
            } else {
                $end = null;
                $loc = null;
            }

            if ( empty( $title ) || null === $start ) {
                continue;
            }

            $events[] = [
                'title'    => $title,
                'start'    => (int) $start,
                'end'      => $end ? (int) $end : null,
                'location' => $loc,
                'url'      => $absolute_url,
                'source'   => $source['source'] ?? 'Luma Vancouver',
            ];
        }
    }

    $result = [
        'events' => $events,
        'meta'   => [
            'http_status'  => $status_code,
            'content_type' => $content_type,
            'bytes'        => $bytes,
            'parser'       => $parser,
        ],
    ];

    if ( ! $debug ) {
        set_transient( $transient_key, $result, 30 * MINUTE_IN_SECONDS );
    }

    return $result;
}

/**
 * Fetch events from a Luma calendar slug via HTML + public calendar API.
 *
 * HTML __NEXT_DATA__ is tried first so featured rooms still populate when
 * api.lu.ma is blocked. API pages fill in the rest (e.g. Futureproof).
 *
 * @param array<string, mixed> $source Source configuration.
 * @return array<string, mixed>|WP_Error
 */
function suzy_fetch_vancouver_tech_events_from_luma_calendar( array $source, bool $debug = false ) {
    $slug = isset( $source['slug'] ) ? trim( (string) $source['slug'], '/' ) : '';
    if ( '' === $slug && ! empty( $source['url'] ) ) {
        $path = wp_parse_url( (string) $source['url'], PHP_URL_PATH );
        $slug = trim( (string) $path, '/' );
    }

    if ( '' === $slug && empty( $source['calendar_api_id'] ) && empty( $source['url'] ) ) {
        return $debug ? new WP_Error( 'vte_luma_slug', 'Missing Luma calendar slug.' ) : [];
    }

    $cache_key     = $slug !== '' ? $slug : md5( (string) ( $source['url'] ?? $source['calendar_api_id'] ?? '' ) );
    $transient_key = 'suzy_vte_luma_cal_v4_' . md5( $cache_key );

    if ( ! $debug ) {
        $cached = get_transient( $transient_key );
        if ( false !== $cached && is_array( $cached ) && ! empty( $cached['events'] ) ) {
            return $cached;
        }
    }

    $source_label  = $source['source'] ?? 'Luma';
    $events_by_key = [];
    $parsers       = [];
    $bytes         = 0;
    $status        = null;

    // 1) HTML scrape first — featured items survive even when the API is blocked.
    if ( ! empty( $source['url'] ) ) {
        $html_response = wp_remote_get(
            $source['url'],
            [
                'timeout' => 15,
                'headers' => [
                    'User-Agent' => 'suzy-vancouver-tech-events/1.2',
                    'Accept'     => 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
                ],
            ]
        );

        if ( ! is_wp_error( $html_response ) ) {
            $html_body   = (string) wp_remote_retrieve_body( $html_response );
            $bytes      += strlen( $html_body );
            $status      = wp_remote_retrieve_response_code( $html_response );
            $html_events = suzy_vte_parse_luma_next_data_events( $html_body, $source_label );
            foreach ( $html_events as $event ) {
                $key = suzy_vte_event_dedupe_key( $event );
                if ( '' !== $key ) {
                    $events_by_key[ $key ] = $event;
                }
            }
            if ( ! empty( $html_events ) ) {
                $parsers[] = 'Luma Calendar __NEXT_DATA__';
            }
        }
    }

    // 2) Calendar API for the fuller future list.
    $calendar_id = '';
    if ( ! empty( $source['calendar_api_id'] ) ) {
        $calendar_id = (string) $source['calendar_api_id'];
    } elseif ( '' !== $slug ) {
        $resolved = suzy_vte_resolve_luma_calendar_api_id( $slug, $debug );
        if ( ! is_wp_error( $resolved ) && is_string( $resolved ) && '' !== $resolved ) {
            $calendar_id = $resolved;
        }
    }

    if ( '' !== $calendar_id ) {
        $cursor = null;
        $pages  = 0;

        do {
            $query = [
                'calendar_api_id'  => $calendar_id,
                'period'           => 'future',
                'pagination_limit' => 50,
            ];
            if ( $cursor ) {
                $query['pagination_cursor'] = $cursor;
            }

            $api_url  = add_query_arg( $query, 'https://api.lu.ma/calendar/get-items' );
            $response = wp_remote_get(
                $api_url,
                [
                    'timeout' => 15,
                    'headers' => [
                        'User-Agent' => 'suzy-vancouver-tech-events/1.2',
                        'Accept'     => 'application/json',
                    ],
                ]
            );

            if ( is_wp_error( $response ) ) {
                break;
            }

            $status = wp_remote_retrieve_response_code( $response );
            $body   = wp_remote_retrieve_body( $response );
            $bytes += is_string( $body ) ? strlen( $body ) : 0;
            $data   = json_decode( (string) $body, true );

            if ( ! is_array( $data ) ) {
                break;
            }

            $page_entries = isset( $data['entries'] ) && is_array( $data['entries'] ) ? $data['entries'] : [];
            foreach ( $page_entries as $entry ) {
                $normalized = suzy_vte_normalize_luma_entry( $entry, $source_label );
                if ( ! $normalized ) {
                    continue;
                }
                $key = suzy_vte_event_dedupe_key( $normalized );
                if ( '' !== $key ) {
                    $events_by_key[ $key ] = $normalized;
                }
            }

            $has_more = ! empty( $data['has_more'] );
            $cursor   = $has_more && ! empty( $data['next_cursor'] ) ? (string) $data['next_cursor'] : null;
            $pages++;
        } while ( $cursor && $pages < 6 );

        if ( $pages > 0 ) {
            $parsers[] = 'Luma Calendar API';
        }
    }

    $events = array_values( $events_by_key );
    $result = [
        'events' => $events,
        'meta'   => [
            'http_status'  => $status,
            'content_type' => 'application/json',
            'bytes'        => $bytes,
            'parser'       => $parsers ? implode( '+', array_unique( $parsers ) ) : 'Luma Calendar',
        ],
    ];

    // Only cache non-empty payloads so a failed pass does not blank the feed.
    if ( ! $debug && ! empty( $events ) ) {
        set_transient( $transient_key, $result, 30 * MINUTE_IN_SECONDS );
    }

    return $result;
}

/**
 * Whether an event is the canonical Futureproof Festival.
 *
 * Matches the Luma slug futureproof-festival, or a clearly equivalent
 * "Futureproof Festival…" title. Intentionally narrow — not fuzzy title matching.
 *
 * @param array<string, mixed> $event Event.
 */
function suzy_vte_is_futureproof_event( array $event ): bool {
    $url   = strtolower( (string) ( $event['url'] ?? '' ) );
    $title = strtolower( trim( (string) ( $event['title'] ?? '' ) ) );

    if ( false !== strpos( $url, 'futureproof-festival' ) ) {
        return true;
    }

    return (bool) preg_match( '/\bfutureproof\s+festival\b/', $title );
}

/**
 * Stable identity key for cross-source event dedupe.
 *
 * Futureproof records share one canonical key so curated + live copies collapse.
 * Known event URLs identify an occurrence; other records use title|start|location.
 *
 * @param array<string, mixed> $event Event.
 */
function suzy_vte_event_identity_key( array $event ): string {
    if ( suzy_vte_is_futureproof_event( $event ) ) {
        return 'futureproof-festival-2026';
    }

    // This specific Dec 5 listing appeared under multiple discovery URLs.
    // Limit the alias to the verified title, local date and venue or canonical URL.
    if ( strcasecmp( trim( (string) ( $event['title'] ?? '' ) ), 'Simulations for Moving the Hearts of the People' ) === 0
        && ! empty( $event['start'] )
        && ( new DateTimeImmutable( '@' . (int) $event['start'] ) )->setTimezone( suzy_vte_vancouver_timezone( (int) $event['start'] ) )->format( 'Y-m-d' ) === '2026-12-05'
        && ( suzy_vte_luma_public_event_slug( (string) ( $event['url'] ?? '' ) ) === 'lw2uk2s2'
            || preg_match( '/\b(?:z[\s-]?space|505 hamilton)\b/i', (string) ( $event['location'] ?? '' ) ) ) ) {
        return 'zspace-simulations-2026-12-05';
    }

    // These two ticket pages describe the same dated ExpoPlaza conference.
    // Do not conflate future editions or the separate Christmas gala.
    $expo_path = (string) wp_parse_url( (string) ( $event['url'] ?? '' ), PHP_URL_PATH );
    $expo_host = strtolower( (string) wp_parse_url( (string) ( $event['url'] ?? '' ), PHP_URL_HOST ) );
    if ( in_array( $expo_host, [ 'eventbrite.ca', 'www.eventbrite.ca', 'eventbrite.com', 'www.eventbrite.com' ], true )
        && preg_match( '~^/e/[^/?]*-tickets-(?:1993250920159|1995466717669)/?$~', $expo_path )
        && ! empty( $event['start'] )
        && ( new DateTimeImmutable( '@' . (int) $event['start'] ) )->setTimezone( suzy_vte_vancouver_timezone( (int) $event['start'] ) )->format( 'Y-m-d' ) === '2026-12-04' ) {
        return 'expoplaza-latina-2026-12-04';
    }

    $title    = strtolower( trim( (string) ( $event['title'] ?? '' ) ) );
    $start    = isset( $event['start'] ) ? (int) $event['start'] : 0;
    $location = isset( $event['location'] ) ? strtolower( trim( (string) $event['location'] ) ) : '';

    if ( '' === $title ) {
        return '';
    }

    $url = wp_parse_url( (string) ( $event['url'] ?? '' ) );
    if ( is_array( $url ) && ! empty( $url['host'] ) && ! empty( $url['path'] ) ) {
        $host = strtolower( $url['host'] );
        $host = in_array( $host, [ 'lu.ma', 'www.lu.ma', 'www.luma.com' ], true ) ? 'luma.com' : $host;
        // Only strip tracking queries for known event hosts; other hosts may use ?id=.
        if ( in_array( $host, [ 'www.eventbrite.com', 'eventbrite.com', 'www.eventbrite.ca', 'eventbrite.ca' ], true )
            && preg_match( '~^/e/[^/?]*-tickets-(\d+)/?$~i', $url['path'], $eventbrite_match ) ) {
            // Two verified single-day Dec 10 listings; stale card times must not
            // create a second occurrence for the same ticket.
            if ( in_array( $eventbrite_match[1], [ '2004503991398', '2004869480586' ], true )
                && $start > 0
                && ( new DateTimeImmutable( '@' . $start ) )->setTimezone( suzy_vte_vancouver_timezone( $start ) )->format( 'Y-m-d' ) === '2026-12-10' ) {
                return 'eventbrite:' . $eventbrite_match[1] . '|2026-12-10';
            }
            return 'eventbrite:' . $eventbrite_match[1] . '|' . $start;
        }
        if ( in_array( $host, [ 'luma.com', 'www.meetup.com', 'meetup.com' ], true ) ) {
            $host = 'meetup.com' === $host ? 'www.meetup.com' : $host;
            return $host . rtrim( $url['path'], '/' ) . '|' . $start;
        }
    }

    return $title . '|' . $start . '|' . $location;
}

/**
 * Merge two Futureproof (or other same-identity) records into one.
 *
 * Prefer populated fields from $preferred (live Luma/BC+AI); $fallback (curated)
 * only fills blanks. Always preserves spotlight => true for Futureproof.
 *
 * @param array<string, mixed> $preferred Preferred (usually live) record.
 * @param array<string, mixed> $fallback  Fallback (usually curated) record.
 * @return array<string, mixed>
 */
function suzy_vte_merge_event_records( array $preferred, array $fallback ): array {
    $merged = $preferred;

    foreach ( [ 'title', 'start', 'end', 'location', 'url', 'source' ] as $field ) {
        $pref_value = $preferred[ $field ] ?? null;
        $pref_empty = null === $pref_value || '' === $pref_value;

        if ( $pref_empty ) {
            $fallback_value = $fallback[ $field ] ?? null;
            if ( null !== $fallback_value && '' !== $fallback_value ) {
                $merged[ $field ] = $fallback_value;
            }
        }
    }

    if ( suzy_vte_is_futureproof_event( $preferred ) || suzy_vte_is_futureproof_event( $fallback ) ) {
        $merged['spotlight'] = true;
    } elseif ( ! empty( $preferred['spotlight'] ) || ! empty( $fallback['spotlight'] ) ) {
        $merged['spotlight'] = true;
    }

    if ( ! empty( $preferred['ai_relevant'] ) || ! empty( $fallback['ai_relevant'] ) ) {
        $merged['ai_relevant'] = true;
    }

    // Curated is only a fallback marker — drop it once merged into a live record.
    if ( empty( $preferred['curated'] ) ) {
        unset( $merged['curated'] );
    }

    return $merged;
}

/**
 * Build a stable dedupe key for a normalized event.
 *
 * @param array<string, mixed> $event Event.
 */
function suzy_vte_event_dedupe_key( array $event ): string {
    if ( suzy_vte_is_futureproof_event( $event ) ) {
        return suzy_vte_event_identity_key( $event );
    }

    $title    = strtolower( trim( (string) ( $event['title'] ?? '' ) ) );
    $start    = isset( $event['start'] ) ? (int) $event['start'] : 0;
    $location = isset( $event['location'] ) ? strtolower( trim( (string) $event['location'] ) ) : '';
    $url      = isset( $event['url'] ) ? strtolower( trim( (string) $event['url'] ) ) : '';

    if ( '' === $title && '' === $url ) {
        return '';
    }

    return $title . '|' . $start . '|' . $location . '|' . $url;
}

/**
 * Resolve a Luma calendar slug to its calendar_api_id.
 *
 * @param string $slug  Calendar slug.
 * @param bool   $debug Debug mode.
 * @return string|WP_Error|null
 */
function suzy_vte_resolve_luma_calendar_api_id( string $slug, bool $debug = false ) {
    $transient_key = 'suzy_vte_luma_cal_id_' . md5( $slug );

    if ( ! $debug ) {
        $cached = get_transient( $transient_key );
        if ( false !== $cached && is_string( $cached ) && '' !== $cached ) {
            return $cached;
        }
    }

    $api_url  = add_query_arg( [ 'url' => $slug ], 'https://api.lu.ma/url' );
    $response = wp_remote_get(
        $api_url,
        [
            'timeout' => 12,
            'headers' => [
                'User-Agent' => 'suzy-vancouver-tech-events/1.1',
                'Accept'     => 'application/json',
            ],
        ]
    );

    $calendar_id = null;

    if ( ! is_wp_error( $response ) ) {
        $data = json_decode( (string) wp_remote_retrieve_body( $response ), true );
        if ( is_array( $data ) ) {
            if ( isset( $data['data']['calendar']['api_id'] ) ) {
                $calendar_id = (string) $data['data']['calendar']['api_id'];
            } elseif ( isset( $data['calendar']['api_id'] ) ) {
                $calendar_id = (string) $data['calendar']['api_id'];
            }
        }
    }

    // Scrape the public calendar page when the URL lookup misses.
    if ( empty( $calendar_id ) ) {
        $html_response = wp_remote_get(
            'https://luma.com/' . rawurlencode( $slug ),
            [
                'timeout' => 12,
                'headers' => [
                    'User-Agent' => 'suzy-vancouver-tech-events/1.1',
                    'Accept'     => 'text/html, */*',
                ],
            ]
        );

        if ( is_wp_error( $html_response ) ) {
            return $debug ? $html_response : null;
        }

        $html = (string) wp_remote_retrieve_body( $html_response );
        if ( preg_match( '/<script[^>]*id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/is', $html, $matches ) ) {
            $payload = json_decode( $matches[1], true );
            $api_id  = $payload['props']['pageProps']['initialData']['data']['calendar']['api_id'] ?? null;
            if ( is_string( $api_id ) && '' !== $api_id ) {
                $calendar_id = $api_id;
            }
        }
    }

    if ( $calendar_id && ! $debug ) {
        set_transient( $transient_key, $calendar_id, DAY_IN_SECONDS );
    }

    return $calendar_id ?: null;
}

/**
 * Parse Luma events out of a page's __NEXT_DATA__ payload.
 *
 * @param string $html   Raw HTML.
 * @param string $source Source label.
 * @return array<int, array<string, mixed>>
 */
function suzy_vte_parse_luma_next_data_events( string $html, string $source ): array {
    if ( ! preg_match( '/<script[^>]*id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/is', $html, $matches ) ) {
        return [];
    }

    $payload = json_decode( $matches[1], true );
    if ( ! is_array( $payload ) ) {
        return [];
    }

    $data = $payload['props']['pageProps']['initialData']['data'] ?? null;
    if ( ! is_array( $data ) ) {
        return [];
    }

    // A featured list can coexist with the regular event list.
    $items = [];
    foreach ( [ 'featured_items', 'events', 'entries' ] as $collection ) {
        if ( ! empty( $data[ $collection ] ) && is_array( $data[ $collection ] ) ) {
            $items = array_merge( $items, $data[ $collection ] );
        }
    }

    $events = [];
    foreach ( $items as $item ) {
        $normalized = suzy_vte_normalize_luma_entry( $item, $source );
        if ( $normalized ) {
            $key = suzy_vte_event_identity_key( $normalized );
            $events[ $key ] = isset( $events[ $key ] )
                ? suzy_vte_merge_event_records( $events[ $key ], $normalized ) : $normalized;
        }
    }

    return array_values( $events );
}

/**
 * Normalize a Luma calendar/place entry into the shared event shape.
 *
 * @param mixed  $entry  Raw entry.
 * @param string $source Source label.
 * @return array<string, mixed>|null
 */
function suzy_vte_normalize_luma_entry( $entry, string $source ): ?array {
    if ( ! is_array( $entry ) ) {
        return null;
    }

    $event = isset( $entry['event'] ) && is_array( $entry['event'] ) ? $entry['event'] : $entry;
    $title = trim( (string) ( $event['name'] ?? '' ) );
    if ( '' === $title ) {
        return null;
    }

    $tz_name = ! empty( $event['timezone'] ) ? (string) $event['timezone'] : 'America/Vancouver';
    try {
        $tz = 'America/Vancouver' === $tz_name ? suzy_vte_vancouver_timezone() : new DateTimeZone( $tz_name );
    } catch ( Exception $e ) {
        $tz = suzy_vte_vancouver_timezone();
    }

    $start = suzy_vte_parse_iso_datetime( isset( $event['start_at'] ) ? (string) $event['start_at'] : null, $tz );
    if ( null === $start && ! empty( $entry['start_at'] ) ) {
        $start = suzy_vte_parse_iso_datetime( (string) $entry['start_at'], $tz );
    }
    if ( null === $start ) {
        return null;
    }

    $end = suzy_vte_parse_iso_datetime( isset( $event['end_at'] ) ? (string) $event['end_at'] : null, $tz );

    $url_slug = trim( (string) ( $event['external_url'] ?? $event['url'] ?? '' ), '/' );
    $url      = '';
    if ( '' !== $url_slug ) {
        if ( str_starts_with( $url_slug, 'http://' ) || str_starts_with( $url_slug, 'https://' ) ) {
            $url = $url_slug;
        } else {
            $url = 'https://luma.com/' . ltrim( $url_slug, '/' );
        }
    }

    $calendar_name = '';
    if ( isset( $entry['calendar']['name'] ) ) {
        $calendar_name = trim( (string) $entry['calendar']['name'] );
    }

    $location = suzy_vte_extract_location_from_luma_event( $event );

    return [
        'title'    => $title,
        'start'    => (int) $start,
        'end'      => $end ? (int) $end : null,
        'location' => $location,
        'url'      => $url,
        'source'   => $calendar_name !== '' ? $calendar_name : $source,
    ];
}

/**
 * Pull a readable location string from a Luma event payload.
 *
 * @param array<string, mixed> $event Event data.
 * @return string|null
 */
function suzy_vte_extract_location_from_luma_event( array $event ): ?string {
    if ( 'online' === strtolower( (string) ( $event['location_type'] ?? '' ) ) ) {
        return 'Online';
    }
    $geo = $event['geo_address_info'] ?? null;
    if ( is_array( $geo ) ) {
        // Keep the venue AND the city when the public payload provides both.
        // A venue-only string can hide an out-of-town address.
        $name = trim( (string) ( $geo['address'] ?? '' ) );
        if ( '' === $name ) { $name = trim( (string) ( $geo['short_address'] ?? '' ) ); }
        $full = trim( (string) ( $geo['full_address'] ?? '' ) );
        $city = trim( (string) ( $geo['city_state'] ?? '' ) );
        $parts = [];
        foreach ( [ $name, $full, $city ] as $part ) {
            if ( '' === $part ) { continue; }
            $joined = implode( ', ', $parts );
            if ( '' !== $joined && false !== stripos( $joined, $part ) ) { continue; }
            if ( count( $parts ) === 1 && false !== stripos( $part, $parts[0] ) ) { $parts = [ $part ]; continue; }
            $parts[] = $part;
        }
        if ( $parts ) { return implode( ', ', $parts ); }
    }

    $virtual = $event['virtual_info'] ?? null;
    if ( is_array( $virtual ) && ! empty( $virtual['location'] ) ) {
        return 'Online';
    }
    return null;
}

/**
 * Fetch JSON-LD structured data from an event detail page.
 *
 * @param string $url   Event URL.
 * @param bool   $debug Debug mode.
 * @return array<string, mixed>|null
 */
function suzy_vte_fetch_event_json_ld( string $url, bool $debug = false ) {
    $transient_key = 'suzy_vte_event_detail_v2_' . md5( $url );

    if ( ! $debug ) {
        $cached = get_transient( $transient_key );
        if ( false !== $cached ) {
            return isset( $cached['missing'] ) ? null : $cached;
        }
    }

    $response = wp_remote_get(
        $url,
        [
            'timeout' => 12,
            'headers' => [
                'User-Agent' => 'suzy-vancouver-tech-events/1.1',
                'Accept'     => 'text/html, */*',
            ],
        ]
    );

    if ( is_wp_error( $response ) ) {
        return null;
    }

    $body = wp_remote_retrieve_body( $response );
    if ( empty( $body ) ) {
        return null;
    }

    $dom = new DOMDocument();
    libxml_use_internal_errors( true );
    $dom->loadHTML( $body );
    libxml_clear_errors();
    $xpath = new DOMXPath( $dom );
    $nodes = $xpath->query( '//script[@type="application/ld+json"]' );

    $tz = suzy_vte_vancouver_timezone();

    $detail = null;

    foreach ( $nodes as $node ) {
        $json = trim( $node->textContent );
        if ( empty( $json ) ) {
            continue;
        }

        $data = json_decode( $json, true );
        if ( ! $data ) {
            continue;
        }

        if ( isset( $data['@type'] ) && 'Event' === $data['@type'] ) {
            $detail = [
                'title'    => $data['name'] ?? '',
                'description' => is_string( $data['description'] ?? null ) ? $data['description'] : '',
                'start'    => suzy_vte_parse_iso_datetime( $data['startDate'] ?? null, $tz ),
                'end'      => suzy_vte_parse_iso_datetime( $data['endDate'] ?? null, $tz ),
                'location' => suzy_vte_extract_location_from_json_ld( $data['location'] ?? null ),
            ];
            break;
        }

        if ( isset( $data[0] ) && is_array( $data[0] ) ) {
            foreach ( $data as $item ) {
                if ( isset( $item['@type'] ) && 'Event' === $item['@type'] ) {
                    $detail = [
                        'title'    => $item['name'] ?? '',
                        'description' => is_string( $item['description'] ?? null ) ? $item['description'] : '',
                        'start'    => suzy_vte_parse_iso_datetime( $item['startDate'] ?? null, $tz ),
                        'end'      => suzy_vte_parse_iso_datetime( $item['endDate'] ?? null, $tz ),
                        'location' => suzy_vte_extract_location_from_json_ld( $item['location'] ?? null ),
                    ];
                    break 2;
                }
            }
        }
    }

    if ( ! $detail ) {
        $title_node = $xpath->query( '//h1' )->item( 0 );
        $title      = $title_node ? trim( $title_node->textContent ) : '';

        $time_nodes = $xpath->query( '//time' );
        $start      = null;
        $end        = null;

        if ( $time_nodes->length > 0 ) {
            $start_attr = $time_nodes->item( 0 )->getAttribute( 'datetime' );
            $start_text = $start_attr ?: trim( $time_nodes->item( 0 )->textContent );
            $start      = $start_attr ? suzy_vte_parse_iso_datetime( $start_attr, $tz ) : suzy_vte_parse_human_datetime( $start_text, $tz );
        }

        if ( $time_nodes->length > 1 ) {
            $end_attr = $time_nodes->item( 1 )->getAttribute( 'datetime' );
            $end_text = $end_attr ?: trim( $time_nodes->item( 1 )->textContent );
            $end      = $end_attr ? suzy_vte_parse_iso_datetime( $end_attr, $tz ) : suzy_vte_parse_human_datetime( $end_text, $tz );
        }

        $location_node = $xpath->query( "//*[contains(@class,'location') or contains(@class,'Location')]" )->item( 0 );
        $location      = $location_node ? trim( $location_node->textContent ) : null;

        if ( $title || null !== $start || $location ) {
            $detail = [
                'title'    => $title,
                'start'    => $start,
                'end'      => $end,
                'location' => $location,
            ];
        }
    }

    if ( ! $debug ) {
        set_transient( $transient_key, $detail ? $detail : [ 'missing' => true ], 30 * MINUTE_IN_SECONDS );
    }

    return $detail;
}

/**
 * Extract a displayable location string from JSON-LD location fields.
 *
 * @param mixed $location Location data.
 * @return string|null
 */
function suzy_vte_extract_location_from_json_ld( $location ): ?string {
    if ( is_string( $location ) ) { return trim( $location ) ?: null; }
    if ( ! is_array( $location ) || ! $location ) { return null; }
    if ( in_array( 'VirtualLocation', (array) ( $location['@type'] ?? [] ), true ) ) { return 'Online'; }
    // Schema.org allows multiple locations; prefer a physical location for
    // hybrid events rather than losing the venue to a virtual link.
    if ( isset( $location[0] ) ) {
        $online = false;
        foreach ( $location as $entry ) {
            $resolved = suzy_vte_extract_location_from_json_ld( $entry );
            if ( 'Online' === $resolved ) { $online = true; continue; }
            if ( $resolved ) { return $resolved; }
        }
        return $online ? 'Online' : null;
    }
    $parts = [];
    foreach ( [ $location['name'] ?? '', $location['address'] ?? '' ] as $part ) {
        $values = is_array( $part ) ? [ $part['streetAddress'] ?? '', $part['addressLocality'] ?? '', $part['addressRegion'] ?? '' ] : [ $part ];
        foreach ( $values as $value ) {
            if ( ! is_scalar( $value ) ) { continue; }
            $value = trim( (string) $value );
            if ( '' !== $value && false === stripos( implode( ', ', $parts ), $value ) ) { $parts[] = $value; }
        }
    }
    return $parts ? implode( ', ', $parts ) : null;
}

/**
 * Parse ISO8601 date string into timestamp.
 *
 * @param string|null      $value Date string.
 * @param DateTimeZone     $tz    Timezone.
 * @return int|null
 */
function suzy_vte_parse_iso_datetime( ?string $value, DateTimeZone $tz ): ?int {
    if ( empty( $value ) ) {
        return null;
    }

    try {
        $dt = new DateTime( $value, $tz );
        return $dt->getTimestamp();
    } catch ( Exception $e ) {
        $fallback = strtotime( $value );
        return false !== $fallback ? $fallback : null;
    }
}

/**
 * Parse BC Tech / T-Net event datetime from the detail text.
 *
 * Examples seen on the site:
 * - "January 1, 2026 (6:30 PM to 8:30 PM)"
 * - "January 22, 2026 (5 PM to 7 PM)"
 * - "January 12 to 15, 2026."
 */
function suzy_vte_parse_tnet_datetime( string $text, DateTimeZone $tz ): ?int {
    $clean = preg_replace( '/\s+/', ' ', trim( $text ) );
    if ( empty( $clean ) ) {
        return null;
    }

    $date_str = null;

    // Multi-day: "January 12 to 15, 2026"
    if ( preg_match( '/\b([A-Za-z]+)\s+(\d{1,2})\s+to\s+(\d{1,2}),\s*(\d{4})\b/i', $clean, $m ) ) {
        $date_str = sprintf( '%s %d, %d', $m[1], (int) $m[2], (int) $m[4] );
    } elseif ( preg_match( '/\b([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})\b/i', $clean, $m ) ) {
        // Single day: "January 1, 2026"
        $date_str = sprintf( '%s %d, %d', $m[1], (int) $m[2], (int) $m[3] );
    }

    if ( null === $date_str ) {
        return null;
    }

    // Prefer the first time in a range: "(6:30 PM to 8:30 PM)" or "(5 PM to 7 PM)"
    $time_str = null;
    if ( preg_match( '/\(\s*([0-9]{1,2}(?::[0-9]{2})?\s*[AP]M)\s*(?:to|\-)/i', $clean, $tm ) ) {
        $time_str = trim( $tm[1] );
    } elseif ( preg_match( '/\b([0-9]{1,2}(?::[0-9]{2})?\s*[AP]M)\b/i', $clean, $tm ) ) {
        $time_str = trim( $tm[1] );
    }

    // If no time is present, default to noon to avoid “midnight weirdness”.
    $dt_input = $date_str . ' ' . ( $time_str ? $time_str : '12:00 PM' );

    try {
        $dt = new DateTime( $dt_input, $tz );
        return $dt->getTimestamp();
    } catch ( Exception $e ) {
        return null;
    }
}

/**
 * Fetch BC Tech / T-Net HTML events and parse them.
 *
 * @param array<string, mixed> $source Source configuration.
 * @return array<string, mixed>|WP_Error
 */
function suzy_fetch_vancouver_tech_events_from_html_tnet( array $source, bool $debug = false ) {
    if ( empty( $source['url'] ) ) {
        return [];
    }

    $transient_key = 'suzy_vte_tnet_' . md5( $source['url'] );

    if ( ! $debug ) {
        $cached = get_transient( $transient_key );
        if ( false !== $cached && is_array( $cached ) ) {
            return $cached;
        }
    }

    $response = wp_remote_get(
        $source['url'],
        [
            'timeout' => 15,
            'headers' => [
                'User-Agent' => 'suzy-vancouver-tech-events/1.1',
                'Accept'     => 'text/html, */*',
            ],
        ]
    );

    if ( is_wp_error( $response ) ) {
        return $debug ? $response : [];
    }

    $body         = wp_remote_retrieve_body( $response );
    $status_code  = wp_remote_retrieve_response_code( $response );
    $content_type = wp_remote_retrieve_header( $response, 'content-type' );
    $bytes        = is_string( $body ) ? strlen( $body ) : 0;

    $events = [];

    if ( ! empty( $body ) ) {
        $dom = new DOMDocument();
        libxml_use_internal_errors( true );
        $dom->loadHTML( $body );
        libxml_clear_errors();
        $xpath = new DOMXPath( $dom );
        $tz    = suzy_vte_vancouver_timezone();

        $rows = $xpath->query( '//table//tr' );
        foreach ( $rows as $row ) {
            $cells = $row->getElementsByTagName( 'td' );
            if ( $cells->length < 2 ) {
                continue;
            }

            $date_text  = trim( $cells->item( 0 )->textContent );
            $title_node = $cells->item( 1 );
            $title      = trim( $title_node->textContent );
            $link_nodes = $title_node->getElementsByTagName( 'a' );
            $link       = $link_nodes->length > 0 ? $link_nodes->item( 0 )->getAttribute( 'href' ) : '';
            $url        = suzy_vte_make_absolute_url( $link, $source['url'] );

            $details_text = trim( $title_node->textContent );

            // Use the “real” date that includes year/time inside the details.
            $start = suzy_vte_parse_tnet_datetime( $details_text, $tz );

            // Fallback: try combined text if the pattern changes.
            if ( null === $start ) {
                $start = suzy_vte_parse_human_datetime( $date_text . ' ' . $details_text, $tz );
            }

            // Optional: make title cleaner (anchor text usually == actual event title).
            if ( $link_nodes->length > 0 ) {
                $anchor_title = trim( $link_nodes->item( 0 )->textContent );
                if ( ! empty( $anchor_title ) ) {
                    $title = $anchor_title;
                }
            }

            if ( empty( $title ) || null === $start ) {
                continue;
            }

            $events[] = [
                'title'    => $title,
                'start'    => (int) $start,
                'end'      => null,
                'location' => null,
                'url'      => $url,
                'source'   => $source['source'] ?? 'BC Tech',
            ];
        }

        // Fallback: generic event cards.
        if ( empty( $events ) ) {
            $cards = $xpath->query( "//*[contains(@class,'event') or contains(@class,'Event')]");
            foreach ( $cards as $card ) {
                $title_node = $card->getElementsByTagName( 'a' )->item( 0 );
                $title      = $title_node ? trim( $title_node->textContent ) : trim( $card->textContent );
                $link       = $title_node ? $title_node->getAttribute( 'href' ) : '';
                $url        = suzy_vte_make_absolute_url( $link, $source['url'] );
                $start      = suzy_vte_parse_human_datetime( trim( $card->textContent ), $tz );

                if ( empty( $title ) || null === $start ) {
                    continue;
                }

                $events[] = [
                    'title'    => $title,
                    'start'    => (int) $start,
                    'end'      => null,
                    'location' => null,
                    'url'      => $url,
                    'source'   => $source['source'] ?? 'BC Tech',
                ];
            }
        }
    }

    $result = [
        'events' => $events,
        'meta'   => [
            'http_status'  => $status_code,
            'content_type' => $content_type,
            'bytes'        => $bytes,
            'parser'       => 'HTML T-Net',
        ],
    ];

    if ( ! $debug ) {
        set_transient( $transient_key, $result, 30 * MINUTE_IN_SECONDS );
    }

    return $result;
}

/**
 * Fetch events from Meetup search HTML listings.
 *
 * @param array<string, mixed> $source Source configuration.
 * @return array<string, mixed>|WP_Error
 */
function suzy_fetch_vancouver_tech_events_from_html_meetup_search( array $source, bool $debug = false ) {
    if ( empty( $source['url'] ) ) {
        return [];
    }

    $transient_key = 'suzy_vte_meetup_search_' . md5( $source['url'] );

    if ( ! $debug ) {
        $cached = get_transient( $transient_key );
        if ( false !== $cached && is_array( $cached ) ) {
            return $cached;
        }
    }

    $response = wp_remote_get(
        $source['url'],
        [
            'timeout' => 15,
            'headers' => [
                'User-Agent' => 'suzy-vancouver-tech-events/1.1',
                'Accept'     => 'text/html, */*',
            ],
        ]
    );

    if ( is_wp_error( $response ) ) {
        return $debug ? $response : [];
    }

    $body         = wp_remote_retrieve_body( $response );
    $status_code  = wp_remote_retrieve_response_code( $response );
    $content_type = wp_remote_retrieve_header( $response, 'content-type' );
    $bytes        = is_string( $body ) ? strlen( $body ) : 0;

    $events = [];

    if ( ! empty( $body ) ) {
        $dom = new DOMDocument();
        libxml_use_internal_errors( true );
        $dom->loadHTML( '<?xml encoding="UTF-8">' . $body );
        libxml_clear_errors();
        $xpath = new DOMXPath( $dom );
        $tz    = suzy_vte_vancouver_timezone();

        $anchors = $xpath->query( "//a[contains(@href,'/events/') or contains(@href,'/e/')]" );
        $seen    = [];

        foreach ( $anchors as $anchor ) {
            $href = trim( $anchor->getAttribute( 'href' ) );
            if ( empty( $href ) ) {
                continue;
            }

            $url = suzy_vte_make_absolute_url( $href, $source['url'] );
            if ( empty( $url ) || isset( $seen[ $url ] ) ) {
                continue;
            }

            $seen[ $url ] = true;

            $anchor_text = preg_replace( '/\s+/', ' ', trim( $anchor->textContent ) );
            $title_node  = $xpath->query( './/*[self::h2 or self::h3]', $anchor )->item( 0 );
            $title       = $title_node ? trim( $title_node->textContent ) : $anchor_text;

            $date_node = $xpath->query( './/time', $anchor )->item( 0 );
            if ( ! $date_node && $anchor->parentNode ) {
                $date_node = $xpath->query( './/time', $anchor->parentNode )->item( 0 );
            }

            $date_text   = $date_node ? trim( $date_node->textContent ) : '';
            $date_offset = null;
            $date_regex  = '/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Sept|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?\s*[·•]?\s*\d{1,2}:\d{2}\s*(?:AM|PM)(?:\s*(?:PST|PDT|PT))?/i';

            if ( preg_match( $date_regex, $anchor_text, $matches, PREG_OFFSET_CAPTURE ) ) {
                $date_text   = trim( $matches[0][0] );
                $date_offset = (int) $matches[0][1];
            } elseif ( empty( $date_text ) ) {
                $date_text = $anchor_text;
            }

            $start = suzy_vte_parse_meetup_find_datetime( $date_text, $tz );

            if ( null !== $date_offset ) {
                $title_candidate = trim( substr( $anchor_text, $date_offset + strlen( $date_text ) ) );
                $title_candidate = ltrim( $title_candidate, " ·•-–" );
                $title_candidate = preg_replace( '/\s+by\s+.+$/i', '', $title_candidate );
                $title_candidate = preg_replace( '/\b\d+\+?\s+attendees\b/i', '', $title_candidate );
                $title_candidate = preg_replace( '/\s+Meetup$/i', '', $title_candidate );
                $title_candidate = trim( preg_replace( '/\s+/', ' ', $title_candidate ) );

                if ( ! empty( $title_candidate ) ) {
                    $title = $title_candidate;
                }
            }

            $location = stripos( $anchor_text, 'online' ) !== false ? 'Online' : null;

            if ( empty( $title ) || null === $start ) {
                continue;
            }

            $events[] = [
                'title'    => $title,
                'start'    => (int) $start,
                'end'      => null,
                'location' => $location,
                'url'      => $url,
                'source'   => $source['source'] ?? 'Meetup Search',
            ];
        }
    }

    $result = [
        'events' => $events,
        'meta'   => [
            'http_status'  => $status_code,
            'content_type' => $content_type,
            'bytes'        => $bytes,
            'parser'       => 'HTML Meetup Search',
        ],
    ];

    if ( ! $debug ) {
        set_transient( $transient_key, $result, 30 * MINUTE_IN_SECONDS );
    }

    return $result;
}

/**
 * Parse a human-readable date/time string using Vancouver timezone.
 *
 * @param string           $text Date/time text.
 * @param DateTimeZone     $tz   Timezone instance.
 * @return int|null
 */
function suzy_vte_parse_human_datetime( string $text, DateTimeZone $tz ): ?int {
    $clean = preg_replace( '/\s+/', ' ', trim( $text ) );
    if ( empty( $clean ) ) {
        return null;
    }

    try {
        $dt = new DateTime( $clean, $tz );
        return $dt->getTimestamp();
    } catch ( Exception $e ) {
        $fallback = strtotime( $clean );
        return false !== $fallback ? $fallback : null;
    }
}

/**
 * Parse Meetup "Find" page dates, inferring the year when missing.
 *
 * @param string       $text Date/time text.
 * @param DateTimeZone $tz   Timezone instance.
 * @return int|null
 */
function suzy_vte_parse_meetup_find_datetime( string $text, DateTimeZone $tz ): ?int {
    $clean = preg_replace( '/\s+/', ' ', trim( $text ) );
    if ( empty( $clean ) ) {
        return null;
    }

    $clean = str_replace( [ '·', '•' ], ' ', $clean );
    $clean = preg_replace( '/\b(?:PST|PDT|PT)\b/i', '', $clean );
    $clean = preg_replace(
        '/^(?:Every\s+)?(?:Sun|Mon|Tue|Tues|Wed|Thu|Thur|Thurs|Fri|Sat|Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b[,\s]*/i',
        '',
        $clean
    );
    $clean = trim( preg_replace( '/\s+/', ' ', $clean ) );

    if ( preg_match( '/\b\d{4}\b/', $clean ) ) {
        return suzy_vte_parse_human_datetime( $clean, $tz );
    }

    $year = (int) wp_date( 'Y' );

    try {
        $dt = new DateTime( $clean . ' ' . $year, $tz );
    } catch ( Exception $e ) {
        return suzy_vte_parse_human_datetime( $clean, $tz );
    }

    $now = new DateTime( 'now', $tz );
    if ( $dt->getTimestamp() < ( $now->getTimestamp() - DAY_IN_SECONDS ) ) {
        $dt->modify( '+1 year' );
    }

    return $dt->getTimestamp();
}

/**
 * Make an absolute URL from a possibly relative path.
 *
 * @param string $url      URL or path.
 * @param string $base_url Base URL.
 * @return string
 */
function suzy_vte_make_absolute_url( string $url, string $base_url ): string {
    if ( empty( $url ) ) {
        return '';
    }

    if ( str_starts_with( $url, 'http://' ) || str_starts_with( $url, 'https://' ) ) {
        return $url;
    }

    $parsed_base = wp_parse_url( $base_url );
    if ( ! $parsed_base ) {
        return $url;
    }

    $scheme = $parsed_base['scheme'] ?? 'https';
    $host   = $parsed_base['host'] ?? '';
    $path   = $parsed_base['path'] ?? '';

    if ( str_starts_with( $url, '/' ) ) {
        return $scheme . '://' . $host . $url;
    }

    $dir = rtrim( dirname( $path ), "/\\" );
    return $scheme . '://' . $host . $dir . '/' . ltrim( $url, '/' );
}

/**
 * Curated Futureproof spotlight — FALLBACK only when the live Luma event is missing.
 *
 * @return array<int, array<string, mixed>>
 */
function suzy_get_vancouver_tech_spotlight_events(): array {
    $parse = static function ( string $iso ): ?int {
        try {
            $dt = new DateTimeImmutable( $iso );
            return $dt->getTimestamp();
        } catch ( Exception $e ) {
            return null;
        }
    };

    $events = [
        [
            'title'     => 'Futureproof Festival 2026',
            'start'     => $parse( '2026-10-29T01:00:00.000Z' ),
            'end'       => $parse( '2026-10-31T05:00:00.000Z' ),
            'location'  => 'H.R. MacMillan Space Centre',
            'url'       => 'https://luma.com/futureproof-festival',
            'source'    => 'BC + AI Events',
            'spotlight' => true,
            'curated'   => true,
        ],
    ];

    return array_values(
        array_filter(
            $events,
            static function ( $event ) {
                return ! empty( $event['start'] );
            }
        )
    );
}

/**
 * Returns a cached list of upcoming Vancouver tech events.
 *
 * @return array<int, array<string, mixed>>
 */
/**
 * Limited, source-checked one-off events missed by our older Luma-only coverage.
 * These are a dated fallback, not a substitute for ongoing organizer feeds.
 * The upcoming-event filter removes each item automatically after it ends.
 *
 * @return array<int, array<string, mixed>>
 */
function suzy_get_vancouver_tech_verified_fallback_events(): array {
    $tz = suzy_vte_vancouver_timezone();
    $at = static function ( string $local ) use ( $tz ): int {
        return ( new DateTimeImmutable( $local, $tz ) )->getTimestamp();
    };

    return [
        [
            'title' => 'MiningTech North America 2026',
            'start' => $at( '2026-11-09 09:20:00' ),
            'end' => $at( '2026-11-10 17:00:00' ),
            'location' => 'Vancouver Convention Centre',
            'url' => 'https://www.miningtechnorthamerica.com/',
            'source' => 'MiningTech North America (official)',
            'curated' => true,
        ],
        [
            'title' => 'OARC 47: DNS Infrastructure Workshop',
            'start' => $at( '2026-11-09 10:00:00' ),
            'end' => $at( '2026-11-10 17:00:00' ),
            'location' => 'Morris J Wosk Centre for Dialogue',
            'url' => 'https://indico.dns-oarc.net/event/58/',
            'source' => 'DNS-OARC (official)',
            'curated' => true,
        ],
        [
            'title' => 'AI Builders Guild Vancouver: Build, Demo & Connect',
            'start' => $at( '2026-11-09 18:30:00' ),
            'end' => $at( '2026-11-09 21:30:00' ),
            'location' => 'The Beaumont Studios',
            'url' => 'https://www.eventbrite.com/e/ai-builders-guild-vancouver-build-demo-connect-tickets-2002478930386',
            'source' => 'Eventbrite: Mammoth Interactive',
            'curated' => true,
        ],
        // Official event agenda (Nov 18, 2 pm through Nov 19, 11 pm).
        // Safety net while Luma's public discovery/JSON endpoints are blocked.
        [
            'title' => 'DEFRAG: Archive of Synthetic Dreams',
            'start' => $at( '2026-11-18 14:00:00' ),
            'end' => $at( '2026-11-19 23:00:00' ),
            'location' => 'The Permanent, 330 W Pender St',
            'url' => 'https://luma.com/3fkowyad',
            'source' => 'Ministry of Next',
            'curated' => true,
        ],
        // Organizer's current main program: https://expoplazalatina.ca/
        // The separately ticketed evening reception is not included.
        [
            'title' => 'ExpoPlaza Latina 2026: Beyond the Future of Workforce',
            'start' => $at( '2026-12-04 09:00:00' ),
            'end' => $at( '2026-12-04 17:00:00' ),
            'location' => 'Vancouver Convention Centre',
            'url' => 'https://www.eventbrite.ca/e/beyond-the-future-of-workforce-expoplaza-2026-tickets-1993250920159',
            'source' => 'Latincouver / ExpoPlaza Latina',
            'ai_relevant' => true,
            'curated' => true,
        ],
        // Source-checked fallback for a creative-computing event on Z-Space's calendar.
        [
            'title' => 'Simulations for Moving the Hearts of the People',
            'start' => $at( '2026-12-05 17:30:00' ),
            'end' => $at( '2026-12-05 20:00:00' ),
            'location' => 'Z-Space, 505 Hamilton St, Vancouver',
            'url' => 'https://luma.com/lw2uk2s2',
            'source' => 'Z-Space Vancouver',
            'curated' => true,
        ],
        // Organizer-confirmed Dec 10 listings. SFU's room and Oracle's revised
        // time were verified against the current Eventbrite detail pages.
        [
            'title' => 'Adventures in Geospatial AI – Origins, Applications & Critical Implications',
            'start' => $at( '2026-12-10 15:30:00' ),
            'end' => $at( '2026-12-10 16:30:00' ),
            'location' => 'ASB 10900, SFU Big Data Hub, Burnaby',
            'url' => 'https://www.eventbrite.ca/e/adventures-in-geospatial-ai-origins-applications-critical-implications-tickets-2004503991398',
            'source' => 'SFU Geography',
            'ai_relevant' => true,
            'curated' => true,
        ],
        [
            'title' => 'The Golden Hour : An Oracle Data & AI Evening',
            'start' => $at( '2026-12-10 17:30:00' ),
            'end' => $at( '2026-12-10 20:30:00' ),
            'location' => 'Thrive Cowork, 717 W Pender St, Vancouver',
            'url' => 'https://www.eventbrite.ca/e/the-golden-hour-an-oracle-data-ai-evening-tickets-2004869480586',
            'source' => 'BC Oracle Users Group',
            'ai_relevant' => true,
            'curated' => true,
        ],
    ];
}

/** Keep ongoing events, and discard finished events on every cache read. */
function suzy_vte_upcoming_events( array $events, ?int $now = null ): array {
    $now = $now ?? time();
    return array_values( array_filter( $events, static function ( $event ) use ( $now ) {
        if ( empty( $event['start'] ) ) {
            return false;
        }
        $start = (int) $event['start'];
        $end = ! empty( $event['end'] ) ? (int) $event['end'] : $start;
        return $end > $start ? $end >= $now : $start >= $now - 6 * HOUR_IN_SECONDS;
    } ) );
}

function suzy_get_vancouver_tech_events(): array {
    // Only show debug output when explicitly requested AND user is an admin.
    $debug          = ( isset( $_GET['vte_debug'] ) && '1' === $_GET['vte_debug'] && current_user_can( 'manage_options' ) );
    $transient_key  = 'suzy_vancouver_tech_events_cache_v13';
    $cached         = $debug ? false : get_transient( $transient_key );
    $debug_report   = [];
    $cache_bypassed = $debug;

    if ( false !== $cached && is_array( $cached ) ) {
        return [
            'events'         => suzy_vte_upcoming_events( $cached ),
            'debug'          => $debug ? $debug_report : null,
            'cache_bypassed' => $cache_bypassed,
        ];
    }

    $events = suzy_fetch_vancouver_tech_events_raw( $debug, $debug_report );
    // Curated Futureproof is appended as a fallback; live Luma wins on merge.
    $events = array_merge( $events, suzy_get_vancouver_tech_spotlight_events(), suzy_get_vancouver_tech_verified_fallback_events() );

    // Capture source-verified past and future listings before upcoming-only filtering.
    // Empty or blocked fetches never erase historical data.
    if ( ! $debug ) {
        suzy_vte_archive_capture( $events );
    }

    // Mark Futureproof as the only spotlight — no membership / source bias.
    foreach ( $events as &$event ) {
        if ( suzy_vte_is_futureproof_event( $event ) ) {
            $event['spotlight'] = true;
        } else {
            unset( $event['member'], $event['spotlight'] );
        }
    }
    unset( $event );

    $events = suzy_vte_upcoming_events( $events );

    // Dedupe across sources. Futureproof uses a canonical identity so curated +
    // live copies (different titles) collapse into one spotlight record.
    $seen_keys = [];
    $deduped   = [];

    foreach ( $events as $event ) {
        $key = suzy_vte_event_identity_key( $event );
        if ( '' === $key ) {
            continue;
        }

        if ( isset( $seen_keys[ $key ] ) ) {
            $existing_index = $seen_keys[ $key ];
            $existing       = $deduped[ $existing_index ];

            if ( in_array( $key, [ 'expoplaza-latina-2026-12-04', 'eventbrite:2004503991398|2026-12-10', 'eventbrite:2004869480586|2026-12-10' ], true ) && ! empty( $event['curated'] ) ) {
                $deduped[ $existing_index ] = suzy_vte_merge_event_records( $event, $existing );
            } elseif ( suzy_vte_is_futureproof_event( $event ) || suzy_vte_is_futureproof_event( $existing ) ) {
                // Prefer live (non-curated) fields; curated only fills blanks.
                $existing_curated = ! empty( $existing['curated'] );
                $incoming_curated = ! empty( $event['curated'] );

                if ( $existing_curated && ! $incoming_curated ) {
                    $deduped[ $existing_index ] = suzy_vte_merge_event_records( $event, $existing );
                } elseif ( ! $existing_curated && $incoming_curated ) {
                    $deduped[ $existing_index ] = suzy_vte_merge_event_records( $existing, $event );
                } else {
                    $deduped[ $existing_index ] = suzy_vte_merge_event_records( $existing, $event );
                }
            } else {
                $deduped[ $existing_index ] = suzy_vte_merge_event_records( $existing, $event );
            }
            continue;
        }

        $seen_keys[ $key ] = count( $deduped );
        $deduped[]         = $event;
    }

    $events = $deduped;

    // Internal fallback marker — never expose on the public feed.
    $events = array_map(
        static function ( $event ) {
            unset( $event['curated'] );
            return $event;
        },
        $events
    );

    // Sort ascending by start time.
    usort(
        $events,
        static function ( $a, $b ) {
            $a_start = isset( $a['start'] ) ? (int) $a['start'] : 0;
            $b_start = isset( $b['start'] ) ? (int) $b['start'] : 0;

            return $a_start <=> $b_start;
        }
    );

    // Preserve more than one busy week of listings across the expanded sources.
    // The page is paginated; retain a bounded aggregate rather than hiding later AI dates.
    if ( count( $events ) > 200 ) {
        $events = array_slice( $events, 0, 200 );
    }

    if ( ! $debug ) {
        // Cache for 30 minutes.
        set_transient( $transient_key, $events, 30 * MINUTE_IN_SECONDS );
    }

    return [
        'events'         => $events,
        'debug'          => $debug ? $debug_report : null,
        'cache_bypassed' => $cache_bypassed,
    ];
}

/**
 * Render events markup for the Vancouver Tech Events list.
 *
 * @param array<int, array<string, mixed>>|null $events Optional pre-fetched events.
 * @return string
 */
function suzy_render_vancouver_tech_events_html( ?array $events = null ): string {
    if ( null === $events ) {
        $events = suzy_get_vancouver_tech_events();
    }

    $debug_data      = null;
    $cache_bypassed  = false;
    if ( isset( $events['events'] ) ) {
        $debug_data     = $events['debug'] ?? null;
        $cache_bypassed = ! empty( $events['cache_bypassed'] );
        $events         = $events['events'];
    }

    ob_start();
    ?>
    <section class="vancouver-tech-events">
        <p class="vancouver-tech-events__kicker pixel-font">yvr calendar</p>
        <h1>Vancouver Tech Events</h1>
        <p>Vancouver tech, maker, security and developer communities. Luma, Meetup, Eventbrite and conferences. Times are Vancouver local time. Check organizers before attending; some sites block automated discovery.</p>
        <p><a href="<?php echo esc_url( home_url( '/vancouver-events/' ) ); ?>">Browse all Vancouver events across tech, music &amp; culture</a></p>

        <?php if ( empty( $events ) ) : ?>
            <p>Nothing upcoming right now. Sources still get checked on the next pass.</p>
        <?php else : ?>
            <?php
            $spotlight_events = array_values(
                array_filter(
                    $events,
                    static function ( $event ) {
                        return ! empty( $event['spotlight'] );
                    }
                )
            );

            // Spotlight renders in its dedicated section only — skip it here
            // so Futureproof does not also appear in the chronological list.
            $events_by_date = [];
            foreach ( $events as $event ) {
                if ( ! empty( $event['spotlight'] ) ) {
                    continue;
                }
                $start    = isset( $event['start'] ) ? (int) $event['start'] : time();
                $date_key = wp_date( 'Y-m-d', $start, suzy_vte_vancouver_timezone( $start ) );
                if ( ! isset( $events_by_date[ $date_key ] ) ) {
                    $events_by_date[ $date_key ] = [];
                }
                $events_by_date[ $date_key ][] = $event;
            }
            ksort( $events_by_date );
            ?>

            <?php if ( ! empty( $spotlight_events ) ) : ?>
                <section class="vte-spotlight" aria-labelledby="vte-spotlight-title">
                    <p class="vte-spotlight__kicker pixel-font">on the board</p>
                    <h2 id="vte-spotlight-title">Futureproof Festival</h2>
                    <p class="vte-spotlight__intro">Oct 28–30 at the Space Centre.</p>
                    <ul class="vte-event-list vte-event-list--spotlight">
                        <?php foreach ( $spotlight_events as $event ) : ?>
                            <?php echo suzy_vte_render_event_list_item( $event, true ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
                        <?php endforeach; ?>
                    </ul>
                </section>
            <?php endif; ?>

            <?php foreach ( $events_by_date as $date_key => $date_events ) : ?>
                <h2 class="vte-date">
                    <?php
                    $timezone = suzy_vte_vancouver_timezone( (int) ( $date_events[0]['start'] ?? time() ) );
                    $date_dt  = DateTime::createFromFormat( 'Y-m-d H:i:s', $date_key . ' 12:00:00', $timezone );
                    $date_ts  = $date_dt ? $date_dt->getTimestamp() : (int) ( $date_events[0]['start'] ?? time() );
                    $format = 'l, ' . get_option( 'date_format' );
                    echo esc_html( wp_date( $format, $date_ts, $timezone ) );
                    ?>
                </h2>
                <ul class="vte-event-list">
                    <?php foreach ( $date_events as $event ) : ?>
                        <?php echo suzy_vte_render_event_list_item( $event, ! empty( $event['spotlight'] ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
                    <?php endforeach; ?>
                </ul>
            <?php endforeach; ?>
        <?php endif; ?>
        <?php echo suzy_vte_render_archive_html(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
        <details class="vte-community-links">
            <summary>More community calendars &amp; open nights</summary>
            <p>Check the organizer for the latest schedule, cancellations and RSVP requirements. This list is not exhaustive.</p>
            <ul>
                <li><a href="https://luma.com/user/usr-XQ1OMFlMqL7Ajax" target="_blank" rel="noopener noreferrer">DCTRL hosted events &amp; open houses</a> · <a href="https://www.dctrl.wtf/" target="_blank" rel="noopener noreferrer">Visit DCTRL</a></li>
                <li><a href="https://vanhack.ca/events-calendar" target="_blank" rel="noopener noreferrer">Vancouver Hack Space calendar</a> · Tuesday public nights, workshops, electronics and maker projects. Check their calendar before heading over; these dates are not imported into the list above.</li>
                <li><a href="https://luma.com/user/usr-DXRlf45W4X0wrwl" target="_blank" rel="noopener noreferrer">Vancouver Java User Group (Luma organizer)</a> · Check published dates and registration with the host.</li>
                <li><a href="https://www.vancouverconventioncentre.com/events" target="_blank" rel="noopener noreferrer">Vancouver Convention Centre upcoming conferences</a></li>
                <li><a href="https://indico.dns-oarc.net/" target="_blank" rel="noopener noreferrer">DNS-OARC workshops</a></li>
                <?php foreach ( suzy_get_vancouver_tech_event_sources() as $source ) : ?>
                    <?php if ( ! in_array( $source['format'] ?? '', [ 'luma_calendar', 'html_eventbrite' ], true ) && empty( $source['discovery'] ) ) { continue; } ?>
                    <li><a href="<?php echo esc_url( $source['url'] ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $source['label'] ); ?></a></li>
                <?php endforeach; ?>
            </ul>
        </details>
        <?php if ( ! empty( $debug_data ) ) : ?>
            <div class="vte-debug" style="margin-top:2rem; padding:1rem; border:1px dashed #888; background:#111; color:#ddd;">
                <strong>DEBUG</strong>
                <p style="margin:0.5rem 0;">Cache bypassed: <?php echo $cache_bypassed ? 'yes' : 'no'; ?></p>
                <ul style="list-style: disc; padding-left:1.2rem; margin:0;">
                    <?php foreach ( $debug_data as $entry ) : ?>
                        <li>
                            <strong><?php echo esc_html( $entry['label'] ?? 'Source' ); ?></strong>
                            — status: <?php echo esc_html( $entry['status'] ?? 'unknown' ); ?>,
                            parser: <?php echo esc_html( $entry['parser'] ?? '' ); ?>,
                            count: <?php echo isset( $entry['count'] ) ? (int) $entry['count'] : 0; ?>
                            <?php if ( isset( $entry['http_status'] ) ) : ?>
                                , HTTP: <?php echo esc_html( (string) $entry['http_status'] ); ?>
                            <?php endif; ?>
                            <?php if ( isset( $entry['content_type'] ) ) : ?>
                                , Content-Type: <?php echo esc_html( (string) $entry['content_type'] ); ?>
                            <?php endif; ?>
                            <?php if ( isset( $entry['bytes'] ) ) : ?>
                                , Bytes: <?php echo esc_html( (string) $entry['bytes'] ); ?>
                            <?php endif; ?>
                            <?php if ( ! empty( $entry['message'] ) ) : ?>
                                <br><small><?php echo esc_html( $entry['message'] ); ?></small>
                            <?php endif; ?>
                        </li>
                    <?php endforeach; ?>
                </ul>
            </div>
        <?php endif; ?>
    </section>
    <?php

    return ob_get_clean();
}

/**
 * Render a single Vancouver tech event list item.
 *
 * @param array<string, mixed> $event     Event data.
 * @param bool                 $spotlight Whether this is the Futureproof spotlight.
 * @return string
 */
function suzy_vte_render_event_list_item( array $event, bool $spotlight = false ): string {
    $spotlight = $spotlight || ! empty( $event['spotlight'] );
    $classes   = 'vte-event';
    if ( $spotlight ) {
        $classes .= ' vte-event--spotlight';
    }

    ob_start();
    ?>
    <li class="<?php echo esc_attr( $classes ); ?>">
        <?php if ( $spotlight ) : ?>
            <span class="vte-spotlight-badge pixel-font">spotlight</span>
        <?php endif; ?>
        <a href="<?php echo esc_url( $event['url'] ?? '' ); ?>" target="_blank" rel="noopener noreferrer" class="vte-title">
            <?php echo esc_html( $event['title'] ?? '' ); ?>
        </a>
        <div class="vte-meta">
            <?php if ( isset( $event['start'] ) ) : ?>
                <span class="vte-time">
                    <?php
                    $time_label = $spotlight
                        ? wp_date( 'D, M j · ' . get_option( 'time_format' ), (int) $event['start'], suzy_vte_vancouver_timezone( (int) $event['start'] ) )
                        : wp_date( get_option( 'time_format' ), (int) $event['start'], suzy_vte_vancouver_timezone( (int) $event['start'] ) );
                    echo esc_html( $time_label );
                    ?>
                </span>
            <?php endif; ?>
            <?php if ( ! empty( $event['location'] ) ) : ?>
                <span class="vte-location"><?php echo esc_html( $event['location'] ); ?></span>
            <?php endif; ?>
            <span class="vte-source"><?php echo esc_html( $event['source'] ?? '' ); ?></span>
        </div>
    </li>
    <?php

    return ob_get_clean();
}

/**
 * Shortcode to render Vancouver Tech Events list.
 *
 * @return string
 */
function suzy_vancouver_tech_events_shortcode(): string {
    return suzy_render_vancouver_tech_events_html();
}
add_shortcode( 'vancouver_tech_events', 'suzy_vancouver_tech_events_shortcode' );
