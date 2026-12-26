<?php
/**
 * Vancouver Events: one view over the existing tech and culture
 * collections and official home-hockey schedules. The hockey owner is separate.
 * Never scrapes the existing collections a second time or changes their archives.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }
require_once __DIR__ . '/vancouver-hockey.php';

function suzy_yvr_events_topics(): array {
    return [
        'all' => 'All topics',
        'tech:ai' => 'Tech · AI & machine learning',
        'tech:developer' => 'Tech · Software & developer',
        'tech:security' => 'Tech · Security & privacy',
        'tech:infrastructure' => 'Tech · Cloud & infrastructure',
        'tech:creative' => 'Tech · Creative technology',
        'tech:startup' => 'Tech · Startups & business',
        'tech:other' => 'Tech · Other',
        'hacker:all' => 'Hacker culture · All',
        'hacker:security' => 'Hacker · Security & CTFs',
        'hacker:radio' => 'Hacker · Radio & mesh networks',
        'hacker:hardware' => 'Hacker · Hardware & electronics',
        'hacker:privacy' => 'Hacker · Cypherpunk & privacy',
        'hacker:foss' => 'Hacker · Linux & open source',
        'hacker:games' => 'Hacker · Game jams & demoscene',
        'hacker:robotics' => 'Hacker · Robotics & physical AI',
        'hacker:creative' => 'Hacker · Creative coding & live coding',
        'hacker:build' => 'Hacker · Hackathons & build nights',
        'culture:experimental' => 'Culture · Experimental & improv',
        'culture:music-tech' => 'Culture · Music technology & sound art',
        'culture:music' => 'Culture · Live local music',
        'culture:punk' => 'Culture · Punk & hardcore',
        'culture:metal' => 'Culture · Metal & heavy',
        'culture:indie' => 'Culture · Indie & alternative rock',
        'culture:rock' => 'Culture · Hard & heavy rock',
        'culture:classical' => 'Culture · Classical & chamber',
        'culture:acoustic' => 'Culture · Acoustic, folk & roots',
        'culture:jazz' => 'Culture · Jazz & blues',
        'culture:hiphop' => 'Culture · Hip-hop, rap & R&B',
        'culture:poetry' => 'Culture · Poetry & literature',
        'culture:ideas' => 'Culture · Philosophy & conversations',
        'culture:arts' => 'Culture · Art, film & performance',
        'culture:film' => 'Culture · Cinema & film',
        'culture:comedy' => 'Culture · Comedy & improv',
        'culture:electronic' => 'Culture · Electronic & underground dance',
        'culture:jams' => 'Culture · Open mics & jams',
        'culture:immersive' => 'Culture · Immersive & audiovisual art',
        'sports:hockey' => 'Sports · Hockey',
        'sports:canucks' => 'Sports · Vancouver Canucks (NHL)',
        'sports:goldeneyes' => 'Sports · Vancouver Goldeneyes (PWHL)',
    ];
}

/** Cross-scene facets use explicit titles, with tightly scoped organizer hints. */
function suzy_yvr_event_facets( array $event, string $track, string $topic ): array {
    if ( 'sports' === $track ) { return [ 'sports:hockey', $topic ]; }
    $title = (string) ( $event['title'] ?? '' );
    $source = (string) ( $event['source'] ?? '' );
    $tags = 'tech' === $track ? array_map( static fn ( $slug ) => 'tech:' . $slug, suzy_vte_archive_topics( $event ) ) : [ $topic ];
    if ( in_array( $topic, [ 'culture:punk', 'culture:metal', 'culture:indie', 'culture:rock', 'culture:classical', 'culture:acoustic', 'culture:jazz', 'culture:hiphop', 'culture:electronic', 'culture:jams' ], true ) ) { $tags[] = 'culture:music'; }
    if ( 'culture:experimental' === $topic && ! preg_match( '/\bworkshops?\b/i', $title ) ) { $tags[] = 'culture:music'; }
    if ( in_array( $topic, [ 'culture:film', 'culture:comedy' ], true ) ) { $tags[] = 'culture:arts'; }
    $rules = [
        'hacker:security' => '\b(?:cyber[\s-]?security|infosec|appsec|ctf|capture the flag|hack the box|htb|owasp|def[\s-]?con|bsides|hack the halls|security workshop|security meetup)\b',
        'hacker:radio' => '\b(?:radio club|amateur radio|ham radio|meshtastic|meshcore|mesh network|software.defined radio|sdr|off.grid communications)\b',
        'hacker:hardware' => '\b(?:hardware hack|hardware workshop|electronics|soldering|arduino|raspberry pi|esp32|3d print(?:ing)?|microcontroller|retro computing|circuit bending|makerspace|maker night)\b',
        'hacker:privacy' => '\b(?:cypherpunk|privacy|cryptography|tails os|using tails|paperwallet|decentralized identity|self.sovereign identity|digital rights)\b',
        'hacker:foss' => '\b(?:linux|foss|open.source|free software|hacktoberfest|installfest|install fest|vanlug|fediverse)\b',
        'hacker:games' => '\b(?:game jam|game development|demoscene|demoparty|chiptune|pico.8|game maker)\b',
        'hacker:robotics' => '\b(?:robotics|robot workshop|physical ai|embodied ai|wearables|robot building)\b',
        'hacker:creative' => '\b(?:creative coding|live coding|algorave|generative art|shader|video synthesis|touchdesigner|processing workshop|p5\.js|circuit bending)\b',
        'hacker:build' => '\b(?:hackathon|build night|builders night|hacker house|hacker night|hack night|open hack|super happy hacker house|ops @ dctrl)\b',
    ];
    foreach ( $rules as $tag => $pattern ) {
        if ( preg_match( '~' . $pattern . '~i', $title ) ) { $tags[] = $tag; }
    }
    if ( in_array( 'tech:security', $tags, true ) || preg_match( '/\b(?:DC604|VanCitySec|Vancouver Cyber Meetups|White.Hat Security Community)\b/i', $source ) ) { $tags[] = 'hacker:security'; }
    if ( preg_match( '/\b(?:VanLUG|Vancouver Linux Users Group)\b/i', $source ) ) { $tags[] = 'hacker:foss'; }
    if ( preg_match( '/\b(?:open mic|jam session|improv karaoke|improvisation jam|open jam|jazz jam|blues jam)\b/i', $title ) ) { $tags[] = 'culture:jams'; }
    if ( preg_match( '/\b(?:techno|house music|hyperpop|algorave|dj set|drum and bass|electronic music|ambient music|rave|modular synth)\b/i', $title ) ) { $tags[] = 'culture:electronic'; }
    if ( preg_match( '/\b(?:immersive|audiovisual|4d sound|spatial sound|projection mapping|video art|generative art)\b/i', $title ) ) { $tags[] = 'culture:immersive'; }
    if ( 'culture' === $track && array_intersect( $tags, [ 'culture:jams', 'culture:electronic' ] )
        && ! in_array( 'culture:arts', $tags, true ) ) { $tags[] = 'culture:music'; }
    foreach ( $tags as $tag ) {
        if ( str_starts_with( $tag, 'hacker:' ) ) { $tags[] = 'hacker:all'; break; }
    }
    return array_values( array_unique( $tags ) );
}

/** Named discovery zones, not official boundary polygons. */
function suzy_yvr_neighborhoods(): array {
    return [
        'all'=>'All neighbourhoods', 'chinatown'=>'Chinatown', 'gastown'=>'Gastown', 'dtes'=>'Downtown Eastside',
        'strathcona'=>'Strathcona', 'mount-pleasant'=>'Mount Pleasant', 'commercial-drive'=>'Commercial Drive / Grandview-Woodland',
        'hastings-sunrise'=>'Hastings-Sunrise', 'downtown'=>'Downtown', 'yaletown'=>'Yaletown', 'west-end'=>'West End',
        'coal-harbour'=>'Coal Harbour', 'false-creek'=>'False Creek / Olympic Village', 'granville-island'=>'Granville Island',
        'kitsilano'=>'Kitsilano', 'fairview'=>'Fairview', 'cambie-village'=>'Cambie Village', 'ubc'=>'UBC / Point Grey', 'other'=>'Other / outside Vancouver',
        'vancouver'=>'Vancouver · neighbourhood unspecified', 'online'=>'Online',
        'unknown'=>'Location not identified',
    ];
}

function suzy_yvr_neighborhood( string $location ): string {
    $location = html_entity_decode( $location, ENT_QUOTES | ENT_HTML5, 'UTF-8' );
    $location = preg_replace( '/[\s\x{00a0}]+/u', ' ', $location ) ?? $location;
    // Virtual listings and explicitly regional venues must not inherit a city tag.
    if ( preg_match( '/\b(?:online|virtual|zoom|remote)\b/i', $location ) ) { return 'online'; }
    if ( preg_match( '/\b(?:north vancouver|west vancouver|burnaby|richmond|surrey|coquitlam|new westminster|delta|langley|port moody|comox valley|victoria\s*,\s*bc|gibsons|coleman technologies(?: inc\.?)?|vancouver\s*,?\s*(?:wa|washington))\b/i', $location ) ) { return 'other'; }
    $explicit = [
        'chinatown'=>'chinatown', 'gastown'=>'gastown', 'strathcona'=>'strathcona', 'mount-pleasant'=>'mount pleasant',
        'commercial-drive'=>'commercial drive|grandview.woodland', 'hastings-sunrise'=>'hastings.sunrise',
        'yaletown'=>'yaletown', 'west-end'=>'west end|davie village', 'coal-harbour'=>'coal harbou?r',
        'false-creek'=>'false creek|olympic village', 'granville-island'=>'granville island',
        'kitsilano'=>'kitsilano', 'fairview'=>'fairview', 'ubc'=>'point grey',
        'dtes'=>'downtown eastside|dtes',
    ];
    foreach ( $explicit as $zone => $pattern ) { if ( preg_match( '~\b(?:' . $pattern . ')\b~iu', $location ) ) { return $zone; } }
    // Venue aliases use verified location names/street addresses, not the event organizer's name.
    // Space Centre: https://www.spacecentre.ca/contact/ ; FriendsQuarters: https://www.friendsquarters.com/contact
    if ( preg_match( '/\b436 w(?:est)?\.? pender\b/i', $location ) ) { return 'downtown'; }
    $venues = [
        'chinatown'=>'8east|8 e(?:ast)?\.? pender|fortune sound club|sun yat.sen|ubc learning exchange|612 main(?:\s+st(?:reet)?)?',
        'gastown'=>'guilt\s*(?:&|and)\s*company|portside pub|guilt\s*(?:&|and)\s*co\.?|alibi room|375 water|multimodal media lab|dctrl(?=\s*(?:,|$))|328 w(?:est)?\.? hastings|little mountain gallery|110 water|friends[\s-]*quarters|116 w(?:est)?\.? hastings',
        'dtes'=>'rickshaw theatre|254 e(?:ast)?\.? hastings',
        'strathcona'=>'firehall arts centre|astoria pub|769 e(?:ast)?\.? hastings|lobe(?: spatial sound(?: studio)?| studio)?(?=\s*(?:,|$))|713 e(?:ast)?\.? hastings|parker street studios|1000 parker',
        'mount-pleasant'=>'red gate|1965 main|pale fire|870 e(?:ast)?\.? broadway|fox cabaret|2321 main|western front|303 e(?:ast)?\.? 8th|gallery\s*@\s*artech|336 e(?:ast)?\.? 1st|anza club|heritage hall|(?:the )?beaumont studios|(?:316|326) w(?:est)?\.? 5th|eth[oọó\x{0301}]+s lab|177 e(?:ast)?\.? 3rd|la fabrique st[. -]*george|7 e(?:ast)?\.? 7th',
        'commercial-drive'=>'rio theatre|1660 e(?:ast)?\.? broadway|the cultch|wise hall|vancouver hack\s*space|1601 venables|1675 venables|1739 venables|glitch east van|vancity pinball|strange fellows|1345 clark|britannia (?:library|branch|community (?:services )?cent(?:re|er))|1661 napier|green auto(?: body)?|1822 pandora|flamingo room|1214 commercial',
        'hastings-sunrise'=>'pne forum|pacific coliseum|rollerland',
        'downtown'=>'rogers arena|800 griffiths way|orpheum theatre|commodore ballroom|the pearl|the permanent|tyrant studios|vancouver convention centre|z[\s-]?space(?: vancouver)?|505 hamilton|waves coffee(?: house)?\s*[-–—]\s*howe|900 howe|thrive cowork|717 w(?:est)?\.? pender|(?:morris j\.? )?wosk centre for dialogue|580 w(?:est)?\.? hastings|frankie[\'’]?s(?: jazz club)?(?=\s*(?:,|$))|755 beatty|vogue theatre|918 granville|northeastern university\s*[-–—]?\s*vancouver|410 w(?:est)?\.? georgia|vancouver playhouse|600 hamilton|robson square|deville coffee\s*[-–—]\s*the post',
        'west-end'=>"st\\.? andrews?['’]?s?[\\s–—-]+wesley|(?:1012|1022) nelson|sylvia hotel",
        'yaletown'=>'roundhouse|181 roundhouse mews|provence marinaside',
        'false-creek'=>'science world|1455 quebec',
        'granville-island'=>'upstart\s*(?:&|and)\s*crow|1387 railspur|improv centre',
        'kitsilano'=>'hollywood theatre|3123 w(?:est)?\.? broadway|killer ice cream|3659 w(?:est)?\.? 4th|(?:h\.?\s*r\.?\s*)?macmillan space cent(?:re|er)|space cent(?:re|er)(?=\s*(?:,|$))|vanier park|1100 chestnut|brewing august|1614 w(?:est)?\.? 3rd|the naam|2724 w(?:est)?\.? 4th|mel lehan hall|3214 w(?:est)?\.? 10th',
        'ubc'=>'chan centre|henry angus building|2053 main mall',
        'cambie-village'=>'the golden horn turkish bakery|2857 cambie|(?:the )?park theatre|3440 cambie',
        'coal-harbour'=>'and[ -]co offices|1575 w(?:est)?\.? georgia',
    ];
    foreach ( $venues as $zone => $pattern ) { if ( preg_match( '~\b(?:' . $pattern . ')\b~iu', $location ) ) { return $zone; } }
    // A named venue beats broad downtown or institutional labels (e.g. FriendsQuarters, downtown Vancouver;
    // UBC Learning Exchange is not the Point Grey campus).
    if ( preg_match( '/\b(?:ubc|university of british columbia)\b/i', $location ) ) { return 'ubc'; }
    if ( preg_match( '/\bdowntown\b/i', $location ) ) { return 'downtown'; }
    // City-only evidence is useful, but is not evidence of a specific neighbourhood.
    if ( preg_match( '/\bvancouver\b/i', $location ) ) { return 'vancouver'; }
    return 'unknown';
}

/** Normalize only source records that have an actual date, title and link. */
function suzy_yvr_events_normalize( array $event, string $track ): ?array {
    if ( ! in_array( $track, [ 'tech', 'culture', 'sports' ], true ) ) { return null; }
    $title = trim( (string) ( $event['title'] ?? '' ) );
    $url = trim( (string) ( $event['url'] ?? '' ) );
    $start = (int) ( $event['start'] ?? 0 );
    $parts = wp_parse_url( $url );
    if ( '' === $title || $start <= 0 || ! is_array( $parts )
        || ! in_array( strtolower( (string) ( $parts['scheme'] ?? '' ) ), [ 'https', 'http' ], true )
        || empty( $parts['host'] ) ) { return null; }

    // Public organizer pages confirm these exact Dec 26 Meetup occurrences.
    // The generic discovery cards omitted the venues and mislabelled AI safety.
    $topic_override = null;
    $host = strtolower( (string) $parts['host'] );
    $path = rtrim( (string) ($parts['path'] ?? ''), '/' );
    $day = wp_date( 'Y-m-d', $start, suzy_vte_vancouver_timezone( $start ) );
    if ( 'tech' === $track && '2026-12-26' === $day ) {
        if ( in_array( $host, [ 'www.meetup.com', 'meetup.com' ], true ) && '/vancouver-vibe-coders/events/317726562' === $path ) {
            $event['location'] = 'The Golden Horn Turkish Bakery & Cafe, 2857 Cambie St, Vancouver';
            $event['source'] = 'Vancouver Vibe Coders / Meetup';
            $event['end'] = $start + 2 * HOUR_IN_SECONDS;
            $event['origin'] = 'verified';
            $topic_override = [ 'tech:ai', 'tech:developer', 'tech:creative', 'hacker:build', 'hacker:all' ];
        } elseif ( in_array( $host, [ 'www.meetup.com', 'meetup.com' ], true ) && '/vancouver-discussing-ai-safety-and-existential-risk/events/317729461' === $path ) {
            $event['location'] = 'The Amazing Brentwood, 4567 Lougheed Hwy, Burnaby, BC';
            $event['source'] = 'Vancouver – Discussing AI Safety and existential risk / Meetup';
            $event['end'] = $start + 2 * HOUR_IN_SECONDS;
            $event['origin'] = 'verified';
            $topic_override = [ 'tech:ai' ];
        } elseif ( 'luma.com' === $host && '/m95jkxsu' === $path && 'YG BUILD CLUB' === strtoupper( $title ) ) {
            // Cross-disciplinary creative/project work, not a software conference.
            $track = 'culture';
            $event['category'] = 'arts';
        }
    }

    // Broad discovery also yields personal social listings. Keep unmistakable
    // leisure events searchable, but don't present them as software/AI meetups.
    if ( 'tech' === $track && [ 'other' ] === suzy_vte_archive_topics( $event )
        && preg_match( '/\b(?:mahjong|bedazzling|trivia night|pickleball|vision board|book club|board games|healing containers|i who have never known men)\b/i', $title ) ) {
        $track = 'culture';
        $event['category'] = preg_match( '/\b(?:book club|i who have never known men)\b/i', $title ) ? 'poetry' : 'arts';
    }
    $topic = 'tech' === $track
        ? 'tech:' . suzy_vte_archive_topic( $event )
        : $track . ':' . (string) ( $event['category'] ?? 'arts' );
    if ( 'sports' === $track && ! in_array( $topic, [ 'sports:canucks', 'sports:goldeneyes' ], true ) ) { return null; }
    if ( ! isset( suzy_yvr_events_topics()[ $topic ] ) ) {
        $topic = $track . ':other';
        if ( 'culture' === $track ) { $topic = 'culture:arts'; }
    }
    $end = (int) ( $event['end'] ?? 0 );
    // Exact title + start is a conservative cross-feed dedupe key. The same
    // generic venue URL at the same time may represent different performances.
    $name_key = strtolower( preg_replace( '/[^\p{L}\p{N}]+/u', '', $title ) );
    return [
        'id' => sha1( $name_key . '|' . $start ),
        'title' => $title,
        'start' => $start,
        'end' => $end >= $start ? $end : 0,
        'url' => $url,
        'location' => trim( (string) ( $event['location'] ?? '' ) ),
        'neighborhood' => suzy_yvr_neighborhood( (string) ( $event['location'] ?? '' ) ),
        'source' => trim( (string) ( $event['source'] ?? 'Organizer listing' ) ),
        'tracks' => [ $track ],
        'topics' => $topic_override ?? suzy_yvr_event_facets( $event, $track, $topic ),
        'origin' => ( ! empty( $event['curated'] ) || ( $event['origin'] ?? '' ) === 'verified' ) ? 'verified' : 'feed',
        'time_note' => trim( (string) ( $event['time_note'] ?? '' ) ),
    ];
}

/** Combine identical occurrences across both feeds without losing provenance. */
function suzy_yvr_events_merge( array $tech, array $culture, array $sports = [] ): array {
    $combined = [];
    foreach ( [ 'tech' => $tech, 'culture' => $culture, 'sports' => $sports ] as $track => $events ) {
        foreach ( $events as $raw ) {
            $item = is_array( $raw ) ? suzy_yvr_events_normalize( $raw, $track ) : null;
            if ( null === $item ) { continue; }
            $id = $item['id'];
            if ( ! isset( $combined[ $id ] ) ) {
                $combined[ $id ] = $item;
                continue;
            }
            $prev = $combined[ $id ];
            // The official sports schedule wins an exact cross-feed duplicate.
            // Do not leave a hockey game in music/tech moods via generic discovery facets.
            if ( 'sports' === $track ) {
                $combined[ $id ] = $item;
                continue;
            }
            // Prefer an organizer-verified detail URL, but retain both topic
            // tags and the sources that reported the same occurrence.
            $better = $item['origin'] === 'verified' && $prev['origin'] !== 'verified';
            if ( $better ) {
                foreach ( [ 'url', 'title', 'location' ] as $key ) {
                    if ( '' !== $item[ $key ] ) { $prev[ $key ] = $item[ $key ]; }
                }
                $prev['origin'] = 'verified';
            }
            $prev['tracks'] = array_values( array_unique( array_merge( $prev['tracks'], $item['tracks'] ) ) );
            $prev['topics'] = array_values( array_unique( array_merge( $prev['topics'], $item['topics'] ) ) );
            $sources = array_filter( array_unique( array_merge( explode( ' · ', $prev['source'] ), [ $item['source'] ] ) ) );
            $prev['source'] = implode( ' · ', $sources );
            // Prefer a resolved local venue over an empty or city-only duplicate.
            if ( '' === $prev['location'] || ( in_array( suzy_yvr_neighborhood( $prev['location'] ), [ 'unknown', 'vancouver' ], true )
                && ! in_array( $item['neighborhood'], [ 'unknown', 'vancouver', 'other', 'online' ], true ) ) ) {
                $prev['location'] = $item['location'];
            }
            $prev['neighborhood'] = suzy_yvr_neighborhood( $prev['location'] );
            if ( '' === $prev['time_note'] ) { $prev['time_note'] = $item['time_note']; }
            if ( $item['end'] > $prev['end'] ) { $prev['end'] = $item['end']; }
            $combined[ $id ] = $prev;
        }
    }
    return array_values( $combined );
}

/**
 * Existing collections remain owners of fetching, caching, source health and
 * historical retention. Archive view performs NO external fetches.
 */
function suzy_yvr_events_records( string $view = 'upcoming', ?int $now = null ): array {
    $now = $now ?? time();
    if ( 'archive' === $view ) {
        $tech = suzy_vte_archive_listings( $now );
        $culture = suzy_vmc_history( $now );
    } else {
        $payload = suzy_get_vancouver_tech_events();
        $tech = is_array( $payload['events'] ?? null ) ? $payload['events'] : [];
        $culture = suzy_vmc_events( $now );
    }
    $sports = 'archive' === $view ? [] : suzy_yvr_hockey_events();
    $events = suzy_yvr_events_merge( $tech, $culture, $sports );
    $events = array_values( array_filter( $events, static function ( $event ) use ( $view, $now ) {
        $finish = $event['end'] > 0 ? $event['end'] : $event['start'];
        return 'archive' === $view ? $finish < $now : $finish >= $now;
    } ) );
    usort( $events, static function ( $a, $b ) use ( $view ) {
        $cmp = $a['start'] <=> $b['start'];
        return 'archive' === $view ? -$cmp : $cmp;
    } );
    return $events;
}

/**
 * One independently researched seasonal edition. Match the same calendar
 * occurrences shown elsewhere on the site, so memory-card IDs stay identical.
 * No fabricated recurrences, sold-out offers or stale annual countdown.
 */
function suzy_yvr_nye_board( array $events, ?int $now = null ): array {
    $now = $now ?? time();
    $tz = suzy_vte_vancouver_timezone( $now );
    $opens = ( new DateTimeImmutable( '2026-12-18 00:00', $tz ) )->getTimestamp();
    $midnight = ( new DateTimeImmutable( '2027-01-01 00:00', $tz ) )->getTimestamp();
    if ( $now < $opens || $now >= $midnight ) { return []; }

    // Original editorial descriptions; prices are published snapshots, not inventory.
    $picks = [
        [ 'DIY / LIVE RECORDING', 'Green Auto', 'Seven-act East Van DIY bill; music recorded on the main stage. $20 advance / $25 door listed.', [ 'https://gigpit.ca/shows/event:-WQhZTx4aFg' ], '/^new years eve at green auto/i' ],
        [ 'SPATIAL SOUND / COMMUNITY', 'Lobe & Cry Baby Hi-Fi', '35-speaker ambient and breakbeat room upstairs; Ama House collective spinning amapiano and house downstairs. $30–40 listed by the promoter.', [ 'https://lobestudio.ca/new-events/nye-party' ], '/^lucky star/i' ],
        [ 'UNDERGROUND / CHESS', '19:69 NYE', 'A three-floor house party with 10 DJs, a listening room and chess. Location supplied by organizer.', [ 'https://ra.co/events/2612293' ], '/^19:69 nye/i' ],
        [ 'LIVE / RAW PUNK', 'The Cobalt', 'Krash, Skraeling, Trenchraid and Brutalize. D-beat, crust and hardcore; a real loud gig.', [ 'https://www.eventbrite.ca/e/new-years-eve-at-the-cobalt-tickets-2006763322117' ], '/^new years eve at the cobalt/i' ],
        [ 'JAZZ / LIVE HORNS', 'The Flamingo Room', 'Tim Sars Band: live brass-led music on the Drive, two sets from 8:30 PM.', [ 'https://www.flamingoroomvan.com/tfr-stage-calendar/the-tim-sars-band' ], '/^the tim sars band/i' ],
        [ 'COMEDY / ROCK OPERA', 'Rio Theatre', 'Kids in the Hall meets rock opera, with members of the Odds and guests including Brent Butt. From $67 + fees.', [ 'https://riotheatretickets.ca/events/45899-kevin-mcdonald-superstar-a-rock-opera-new-year-s-eve-spectacular' ], '/^kevin mcdonald superstar/i' ],
        [ 'BASS / DIY STUDIO', 'KW Studios', 'Seven Vancouver DJs, drum and bass in a community arts space. $25 listed; limited sliding-scale access.', [ 'https://www.showpass.com/drum-n-bass-nye-2027/' ], '/^drum n bass/i' ],
        [ 'VINYL / ART GALLERY', 'Pale Fire', 'Luz Fleming, Stephen Murray and Stan Douglas playing records in a 50-person gallery. $20 advance only.', [ 'https://palefireprojects.com/events' ], '/^new years eve dance party/i' ],
        [ 'ARCADE / SOCIAL', 'Glitch East Van', 'Retro games and a midnight countdown. $10 advance / $15 door, with $5 gameplay included.', [ 'https://www.eventbrite.ca/e/glitch-new-years-eve-party-tickets-2007037557362' ], '/^glitch new years eve/i' ],
        [ 'LIVE / GARAGE ROCK', 'Ventura Room', 'Mo’ Rida with acoustic opener David James; garage rock, punk and rock & roll.', [ 'https://www.venturaroom.com/calendar/nye-rock-n-roll-mo-rida-2026' ], '/^nye rock/i' ],
        [ 'JAZZ / SWING', 'Pourhouse', 'Poorboy Trio playing live swing and blues. $30 listed; dinner separate.', [ 'https://www.pourhousevancouver.com/calendar' ], '/^nye party with the poorboy/i' ],
        [ 'BOARD GAMES / SOCIAL', 'R&B Ale & Pizza House', 'All-ages board-game night; bring your own games. Check ticket details.', [ 'https://www.eventbrite.ca/e/chill-cheers-new-years-eve-party-tickets-2006449344000' ], '/^chill & cheers/i' ],
        [ 'IMPROV / COMEDY', 'The Improv Centre', 'Three live improv showtimes on Granville Island; 11 PM performance is 19+.', [ 'https://purchase.theimprovcentre.ca/EventAvailability?EventId=2001' ], '/^nye at tic/i' ],
        [ 'STAND-UP / COMEDY', 'Forecast Coffee', 'Two stand-up sessions with an optional midnight toast at the late show.', [ 'https://www.eventbrite.ca/e/comedy-in-the-forecast-new-years-eve-early-show-730pm-tickets-2006118050091', 'https://www.eventbrite.ca/e/comedy-in-the-forecast-new-years-eve-late-show-1015pm-tickets-2006119273751' ], '/^comedy in the forecast/i' ],
        [ 'STAND-UP / COMEDY', 'Underground Comedy Club', 'Pick an early show or the late comedy countdown in Gastown.', [ 'https://www.jumpcomedy.com/e/new-years-eve-the-countdown-party/' ], '/^underground comedy club/i' ],
        [ 'STAND-UP / COMEDY', 'Lindsay Family Stage', 'Charlie Demers, Kelsey Hamilton and Ryan Williams; 7 PM show, Granville Island.', [ 'https://www.eventbrite.ca/e/7pm-show-nye-comedy-classic-live-from-granville-island-tickets-2000899536376' ], '/^nye comedy classic/i' ],
        [ 'SOUND SYSTEM / HOUSE', 'Platform9', 'No Point Music joins Platform9 for a Funktion-One-powered night of local selectors.', [ 'https://ra.co/events/2597078' ], '/^platform9/i' ],
        [ 'UNDERGROUND / AFTER HOURS', 'Vertical Migration', 'Late electronic gathering. RA lists 11:59 PM, the description says 12:30 AM. Confirm with organizer.', [ 'https://ra.co/events/2594313' ], '/^vertical migration/i' ],
        [ 'UNDERGROUND / TECHNO', 'DOLLY', 'Innezz b2b SUBDIDI, Max Ulis and a secret guest at a private venue.', [ 'https://ra.co/events/2578571' ], '/^dolly presents/i' ],
        [ 'UNDERGROUND / HARD DANCE', 'NOOSH', 'Julian Wild and more selectors playing until 7 AM; private location.', [ 'https://ra.co/events/2596009' ], '/^noosh year/i' ],
        [ 'CLUB / HOUSE', 'Village Studios', 'Atura with French house, disco and hard groove; custom lighting.', [ 'https://www.villagestudios.life/events/aturanye' ], '/^midnight project nye/i' ],
        [ 'LIVE / PUNK', 'Strange Fellows', 'Skung, The Fomites and Balcony-182 in the back of the brewery. $20.', [ 'https://shop.strangefellowsbrewing.com/products/new-years-eve-bash-1' ], '/^new years eve bash/i' ],
        [ 'ACOUSTIC / COMMUNITY', 'Casa Copal', 'Four hours of candlelit group singing; tea and a midnight singalong. $5–25 sliding scale; register first.', [ 'https://kirtanvancouver.com/events' ], '/^candlelit kirtan/i' ],
        [ 'DIY / DJ', 'Red Gate', 'Five DJs at an independent artist-run space. $25 advance / $35 door.', [ 'https://redgate.tv/tickets/' ], '/^new years eve\b/i' ],
        [ 'LIVE / SOUL', 'Guilt & Co.', 'Dawn Pemberton and NaRai Dawn, two vocalists and a full band; four live sets. $35 listed by the artist.', [ 'https://dawnpemberton.ca/nye-2027/' ], '/dawn pemberton/i' ],
        [ '70MM / SCI-FI', 'The Park Theatre', 'Dune on 70mm film. Pick a screening, leave the countdown optional.', [ 'https://tickets.theparktheatre.ca/events/45998-dune-part-three-presented-in-70mm', 'https://tickets.theparktheatre.ca/events/45999-dune-part-three-presented-in-70mm' ], '/^dune: part three/i' ],
        [ 'LIVE / JAM BAND', 'The American', 'Three sets from Grateful Dead tribute GD/BC. $55 + fees.', [ 'https://www.eventbrite.ca/e/gdbc-new-years-eve-2027-the-american-in-vancouver-bc-tickets-2005109337003' ], '/^gd\/bc/i' ],
        [ 'AV / ART PARTY', 'The Beaumont Studios', 'Four rooms, eight DJs, immersive installations. Published $47.50 Dec 26–30; $50 door.', [ 'https://thebeaumontstudios.com/event/dream-ball-nye-2027/' ], '/^dream ball/i' ],
        [ 'SPACE / DANCE', 'Fox Cabaret', 'Cosmic decor, drag and stand-up before two floors of throwback dancing.', [ 'https://www.foxcabaret.com/monthly-calendar-list/nye202526-cpckc' ], '/^stardust soir/i' ],
        [ 'TECHNO / AFTER HOURS', 'Vantek Warehouse', 'Four stages of warehouse techno, from 10 PM to 10 AM. Listed from $40.', [ 'https://ra.co/events/2594259' ], '/^vantek: countdown/i' ],
        [ 'ROLL / DJ', 'Rollerland', 'Formalwear, wheels and DJ Funkybeak. Skate rentals extra.', [ 'https://ticketleader.evenue.net/events/SKDEC' ], '/new year.s eve skate formal/i' ],
        [ 'SCIENCE / DANCE', 'Science World', 'Three music rooms, LED dancers and aerialists under the geodesic dome. This is a dance party, not a science talk.', [ 'https://twisted.ca/cirquenye/' ], '/^cirque nye/i' ],
        [ 'EARLY / VARIETY', 'Vancouver Playhouse', 'Circus, magic and comedy; a balloon drop before 9:30 PM. All ages.', [ 'https://vancouvercivictheatres.com/events/new-years-eve-variety-show-dec-31-2026/' ], '/new year.s eve variety show/i' ],
        [ 'DARKWAVE / SYNTH', 'Astoria', 'Coffin Club: synthpop, goth, industrial and EBM DJs, with custom visuals.', [ 'https://astoria.pub/events/coffin-club-nye-2026/' ], '/^coffin club/i' ],
        [ 'BASS / CUSTOM LIGHTING', 'Skylight Warehouse', 'Midnight Project Collective brings RamonPang and local DJs: bass, IDM, electro, house and custom lighting. $29–47 listed.', [ 'https://ra.co/events/2604672' ], '/^exhilar8 nye/i' ],
        [ 'MOVEMENT / ALCOHOL-FREE', 'Conscious Lab', 'Tor headlines Emergence, with dance, a sound bath and a phone-free dancefloor for the first portion. $111 listed.', [ 'https://theflyingsage.ca/events/emergence-2026' ], '/^emergence/i' ],
        [ 'FUTURE / ELECTRONIC', 'Waldorf Hotel', 'Waldorf 3027: seven DJs, three rooms, industrial-themed visuals. $35 general admission.', [ 'https://www.eventbrite.ca/e/waldorf-3027-into-the-future-nye-at-the-waldorf-hotel-tickets-2006683216519' ], '/^waldorf 3027/i' ],
        [ 'QUEER / DANCE', 'The Birdhouse', 'A pink-themed celebration featuring Fagofcolour, Bella Sie, UG1Y GRL and Easy Bake Coven. Part of proceeds supports the DTES Women’s Centre.', [ 'https://www.eventbrite.ca/e/super-gay-new-years-eve-2027-tickets-2006078958166' ], '/^super gay new years eve/i' ],
        [ 'UNDERGROUND / AFTER HOURS', "Ziggy's Studio", 'Electric Love-supported relaunch with Kookum, Robbi Em and more. Venue details to ticket holders only.', [ 'https://www.electriclove.dance/events/2026/12/22/ziggys-studio-nye' ], '/^ziggy.s studio/i' ],
        [ 'BASS / SOUND SYSTEM', 'The Red Room', 'Digital Motion and Clearz: Jaenga and Stylust on the PK Sound system.', [ 'https://www.showpass.com/nye2027/' ], '/^jaenga.*stylust/i' ],
        [ 'UNDERGROUND / LATE', 'Gorg-O-Mish', 'Ten hours of underground electronic music with five selectors.', [ 'https://admitone.com/events/other/community/other/nye-at-gorg-dec-31st/ZRVMP2' ], '/^nye at gorg-o-mish/i' ],
    ];
    $url_key = static fn ( $url ) => strtolower( (string) wp_parse_url( $url, PHP_URL_HOST ) . rtrim( (string) wp_parse_url( $url, PHP_URL_PATH ), '/' ) );
    $available = [];
    foreach ( $events as $event ) {
        $start = (int) ( $event['start'] ?? 0 );
        $finish = max( $start, (int) ( $event['end'] ?? 0 ) );
        if ( $finish < $now || '2026-12-31' !== wp_date( 'Y-m-d', $start, suzy_vte_vancouver_timezone( $start ) )
            || preg_match( '/\b(?:sold[\s-]+out|cancelled|canceled)\b/i', (string) ( $event['time_note'] ?? '' ) . ' ' . (string) ( $event['title'] ?? '' ) ) ) { continue; }
        $available[$url_key( $event['url'] ?? '' )][] = $event;
    }
    $cards = [];
    foreach ( $picks as [ $scene, $venue, $description, $urls, $title_pattern ] ) {
        $matches = [];
        foreach ( $urls as $url ) {
            foreach ( $available[$url_key( $url )] ?? [] as $event ) {
                if ( ! preg_match( $title_pattern, $event['title'] ?? '' ) ) { continue; }
                $matches[$event['id']] = $event;
            }
        }
        if ( $matches ) {
            $matches = array_values( $matches );
            usort( $matches, static fn ( $a, $b ) => $a['start'] <=> $b['start'] );
            $cards[] = [ 'scene' => $scene, 'venue' => $venue, 'description' => $description, 'events' => $matches ];
        }
    }
    // A walk-in activity, not a midnight event. Keep it out of the source archive.
    $arcade_closes = ( new DateTimeImmutable( '2026-12-31 22:00', $tz ) )->getTimestamp();
    return [ 'cards' => $cards, 'arcade_open' => $now < $arcade_closes ];
}

/**
 * Box-office occurrences, grouped by identical title and Vancouver date.
 * Each performance retains its own ticket URL and timestamp.
 */
function suzy_yvr_cinema_programme( array $events, string $host, ?int $now = null ): array {
    $now = $now ?? time();
    $host = strtolower( $host );
    if ( ! in_array( $host, [ 'riotheatretickets.ca', 'tickets.theparktheatre.ca' ], true ) ) { return []; }
    usort( $events, static fn ( $a, $b ) => (int) $a['start'] <=> (int) $b['start'] );
    $programme = [];
    $seen = [];
    foreach ( $events as $event ) {
        $start = (int) ( $event['start'] ?? 0 );
        $url = (string) ( $event['url'] ?? '' );
        $title = trim( (string) ( $event['title'] ?? '' ) );
        if ( $start < $now || $start >= $now + 7 * DAY_IN_SECONDS || '' === $title
            || $host !== strtolower( (string) wp_parse_url( $url, PHP_URL_HOST ) )
            || 'https' !== strtolower( (string) wp_parse_url( $url, PHP_URL_SCHEME ) )
            || preg_match( '/\b(?:cancelled|canceled)\b/i', $title . ' ' . ( $event['time_note'] ?? '' ) ) ) { continue; }
        $title_key = strtolower( preg_replace( '/\s+/u', ' ', $title ) );
        $key = $title_key . '|' . $start . '|' . rtrim( (string) wp_parse_url( $url, PHP_URL_PATH ), '/' );
        if ( isset( $seen[$key] ) ) { continue; }
        $seen[$key] = true;
        $day = wp_date( 'Y-m-d', $start, suzy_vte_vancouver_timezone( $start ) );
        if ( ! isset( $programme[$title_key] ) ) { $programme[$title_key] = [ 'title' => $title, 'days' => [] ]; }
        $programme[$title_key]['days'][$day][] = $event;
    }
    return array_values( $programme );
}

/**
 * Opt-in cross-scene discovery lens, not a popularity ranking.
 * Generic business/networking and wellness/retail events remain in All listings.
 */
function suzy_yvr_events_grassroots( array $event ): bool {
    if ( in_array( 'sports', $event['tracks'] ?? [], true ) ) { return false; }
    $title = (string) ( $event['title'] ?? '' );
    if ( in_array( $event['neighborhood'] ?? '', [ 'online', 'other' ], true )
        || preg_match( '/\b(?:sold[\s-]+out|cancelled|canceled)\b/i', $title . ' ' . ( $event['time_note'] ?? '' ) )
        || preg_match( '/\b(?:holiday market|craft market|fashion sale|pop.up shop|shopping|vendor fair|holiday sale|flea market|vision board|healing containers)\b/i', $title ) ) { return false; }
    $topics = $event['topics'] ?? [];
    if ( array_intersect( $topics, [
        'hacker:all', 'culture:experimental', 'culture:music-tech', 'culture:music', 'culture:punk', 'culture:metal',
        'culture:indie', 'culture:rock', 'culture:classical', 'culture:acoustic', 'culture:jazz', 'culture:hiphop',
        'culture:electronic', 'culture:jams', 'culture:immersive', 'culture:film', 'culture:comedy', 'culture:poetry', 'culture:ideas',
    ] ) ) { return true; }
    if ( in_array( 'culture:arts', $topics, true ) && preg_match( '/\b(?:arcade|glitch new years eve|board games|pinball|skate formal|variety show|gallery|exhibition|artist talk|art workshop|community showcase|build club|performance art|sound bath|projection mapping|art installation)\b/i', $title . ' ' . ( $event['time_note'] ?? '' ) ) ) { return true; }
    if ( array_intersect( $topics, [ 'tech:ai', 'tech:developer', 'tech:creative', 'tech:startup', 'tech:security' ] ) ) {
        return suzy_yvr_events_home_community( $event ) || (bool) preg_match( '/\b(?:build(?:ers?|ing)?|coding|coders?|hack(?:athon|ers?|ing)?|demo|tinker|prototype|workshop|lab|cowork(?:ing)?|maker|open.source|game dev|robotics|film club|discussion)\b/i', $title );
    }
    return false;
}


/** A tiny rules-based city guide; no LLM guesses, no external requests or extra event records. */
function suzy_yvr_guide_moods(): array {
    return [
        'wildcard' => [ 'Surprise me', 'A little bit of everything.', [] ],
        'noise' => [ 'Make some noise', 'Let\'s find a gig.', [ 'culture:punk', 'culture:metal', 'culture:indie', 'culture:rock', 'culture:music', 'culture:hiphop', 'culture:jams', 'culture:electronic', 'culture:jazz', 'culture:acoustic', 'culture:classical' ] ],
        'nerd' => [ 'Nerd out', 'Build something. Meet some nerds.', [ 'hacker:all', 'tech:ai', 'tech:developer', 'tech:creative', 'tech:security', 'tech:startup' ] ],
        'weird' => [ 'Get a little weird', 'Sound art, experimental nights, unusual spaces.', [ 'culture:experimental', 'culture:music-tech', 'culture:immersive', 'culture:electronic', 'culture:arts', 'culture:ideas' ] ],
        'film' => [ 'Go to the movies', 'Big screen, little phone.', [ 'culture:film' ] ],
        'laugh' => [ 'Have a laugh', 'Excellent. Stand-up or improv.', [ 'culture:comedy' ] ],
        'quiet' => [ 'Take it easy', 'Acoustic music, jazz, books and chamber music.', [ 'culture:classical', 'culture:acoustic', 'culture:jazz', 'culture:poetry' ] ],
        'hockey' => [ 'Hockey night', 'Canucks at Rogers Arena or Goldeneyes at the Coliseum.', [ 'sports:hockey' ] ],
    ];
}

function suzy_yvr_guide_windows(): array {
    return [ 'tonight' => 'Tonight (after 5 pm)', 'today' => 'Today (remaining)', 'tomorrow' => 'Tomorrow', 'weekend' => 'This / next weekend', 'week' => 'Next 7 days' ];
}

function suzy_yvr_guide_choice( array $input ): array {
    $mood = is_string( $input['yve_mood'] ?? null ) ? $input['yve_mood'] : '';
    $when = is_string( $input['yve_when'] ?? null ) ? $input['yve_when'] : '';
    return [
        'mood' => isset( suzy_yvr_guide_moods()[$mood] ) ? $mood : 'wildcard',
        'when' => isset( suzy_yvr_guide_windows()[$when] ) ? $when : 'tonight',
        'explicit' => isset( suzy_yvr_guide_windows()[$when] ) || isset( suzy_yvr_guide_moods()[$mood] ),
    ];
}

/** Half-open Vancouver-local window: overnight starts remain on their stated date. */
function suzy_yvr_guide_window( string $when, int $now ): array {
    $local = ( new DateTimeImmutable( '@' . $now ) )->setTimezone( suzy_vte_vancouver_timezone( $now ) );
    $today = $local->setTime( 0, 0 );
    if ( 'tomorrow' === $when ) {
        $from = $today->modify( '+1 day' ); $until = $from->modify( '+1 day' );
    } elseif ( 'weekend' === $when ) {
        $weekday = (int) $today->format( 'N' );
        $from = $today->modify( '-' . max( 0, $weekday - 6 ) . ' days' );
        if ( $weekday < 6 ) { $from = $today->modify( '+' . ( 6 - $weekday ) . ' days' ); }
        $until = $from->modify( '+2 days' );
    } elseif ( 'week' === $when ) {
        $from = $today; $until = $today->modify( '+7 days' );
    } elseif ( 'today' === $when ) {
        $from = $today; $until = $today->modify( '+1 day' );
    } else {
        $from = $today->setTime( 17, 0 ); $until = $today->modify( '+1 day' );
    }
    return [ max( $now, $from->getTimestamp() ), $until->getTimestamp() ];
}

/** First failed rule; shared by result selection and diagnostics. */
function suzy_yvr_guide_filter_reason( array $event, string $mood, array $wanted, int $from, int $until ): string {
    $start = (int) ( $event['start'] ?? 0 );
    $topics = $event['topics'] ?? [];
    if ( $start < $from ) { return 'before_window'; }
    if ( $start >= $until ) { return 'after_window'; }
    $hood = $event['neighborhood'] ?? 'unknown';
    if ( 'unknown' === $hood ) { return 'location_unknown'; }
    if ( in_array( $hood, [ 'online', 'other' ], true ) ) { return 'not_local'; }
    if ( preg_match( '/\b(?:sold[\s-]+out|cancelled|canceled)\b/i', ( $event['title'] ?? '' ) . ' ' . ( $event['time_note'] ?? '' ) ) ) { return 'unavailable'; }
    $hockey = in_array( 'sports:hockey', $topics, true );
    if ( $hockey && ! in_array( $mood, [ 'hockey', 'wildcard' ], true ) ) { return 'mood_mismatch'; }
    if ( 'hockey' === $mood && ! $hockey ) { return 'mood_mismatch'; }
    if ( ! $hockey && ! suzy_yvr_events_grassroots( $event ) ) { return 'not_grassroots'; }
    if ( $wanted && ! array_intersect( $topics, $wanted ) ) { return 'mood_mismatch'; }
    // The broad arts facet is also attached to ordinary films and stand-up;
    // it is not evidence of an experimental or unusual experience on its own.
    if ( 'weird' === $mood ) {
        $experimental = array_intersect( $topics, [ 'culture:experimental', 'culture:music-tech', 'culture:immersive' ] );
        if ( in_array( 'culture:film', $topics, true ) && ! $experimental ) { return 'film_not_weird'; }
        if ( in_array( 'culture:comedy', $topics, true ) && ! $experimental && ! in_array( 'culture:electronic', $topics, true ) ) { return 'comedy_not_weird'; }
        if ( ! $experimental && ! array_intersect( $topics, [ 'culture:electronic', 'culture:ideas' ] )
            && ! preg_match( '/\b(?:arcade|pinball|board games|build club|circus|variety show|skate formal|glitch new years eve|gallery|exhibition|installation|artist talk|art workshop|community showcase|performance art|sound bath|projection mapping)\b/i', $event['title'] . ' ' . ( $event['time_note'] ?? '' ) ) ) { return 'arts_not_weird'; }
    }
    // Comedy open mics can carry the shared jams facet; don't turn them into gigs.
    if ( 'noise' === $mood && in_array( 'culture:comedy', $topics, true )
        && ! array_intersect( $topics, [ 'culture:punk', 'culture:metal', 'culture:indie', 'culture:rock', 'culture:music', 'culture:hiphop', 'culture:electronic', 'culture:jazz', 'culture:acoustic', 'culture:classical' ] ) ) { return 'comedy_not_music'; }
    return 'match';
}

/** Rank local records and count all eligible starts, with one shortlisted pick per title. */
function suzy_yvr_guide_search( array $events, string $mood, string $when, int $now, int $limit = 3, bool $debug = false ): array {
    $moods = suzy_yvr_guide_moods();
    $mood = isset( $moods[$mood] ) ? $mood : 'wildcard';
    $wanted = $moods[$mood][2];
    [ $from, $until ] = suzy_yvr_guide_window( $when, $now );
    $candidates = $decisions = [];
    foreach ( $events as $event ) {
        $reason = suzy_yvr_guide_filter_reason( $event, $mood, $wanted, $from, $until );
        if ( $debug ) { $decisions[$event['id']] = [ 'reason' => $reason ]; }
        if ( 'match' === $reason ) { $candidates[] = $event; }
    }
    $rank = static function ( $e ) use ( $now, $mood ) {
        $topics = $e['topics'];
        $score = suzy_yvr_events_home_score( $e, $now );
        if ( in_array( $mood, [ 'wildcard', 'film' ], true ) && in_array( 'culture:film', $topics, true ) ) { $score += 12; }
        if ( in_array( $mood, [ 'wildcard', 'laugh' ], true ) && in_array( 'culture:comedy', $topics, true ) ) { $score += 15; }
        if ( 'weird' === $mood && array_intersect( $topics, [ 'culture:experimental', 'culture:music-tech', 'culture:immersive' ] ) ) { $score += 18; }
        if ( 'noise' === $mood && array_intersect( $topics, [ 'culture:punk', 'culture:metal', 'culture:indie', 'culture:rock' ] ) ) { $score += 12; }
        return $score;
    };
    usort( $candidates, static fn ( $a, $b ) => ( $rank( $b ) <=> $rank( $a ) ) ?: ( $a['start'] <=> $b['start'] ) ?: strcmp( $a['id'], $b['id'] ) );
    $picks = $titles = $venues = $families = [];
    foreach ( [ true, false ] as $diverse ) {
        foreach ( $candidates as $event ) {
            if ( count( $picks ) >= max( 0, min( 6, $limit ) ) ) { break 2; }
            $title = strtolower( preg_replace( '/[^\p{L}\p{N}]+/u', '', $event['title'] ) );
            $venue = strtolower( trim( explode( ',', $event['location'] ?? '', 2 )[0] ) );
            $topics = $event['topics'];
            $family = in_array( 'sports:hockey', $topics, true ) ? 'hockey' : ( array_intersect( $topics, $moods['nerd'][2] ) ? 'nerd'
                : ( in_array( 'culture:film', $topics, true ) ? 'film'
                    : ( in_array( 'culture:comedy', $topics, true ) ? 'laugh'
                        : ( array_intersect( $topics, $moods['noise'][2] ) ? 'noise' : 'weird' ) ) ) );
            if ( isset( $titles[$title] ) || ( $diverse && ( ( $venue && isset( $venues[$venue] ) ) || ( 'wildcard' === $mood && isset( $families[$family] ) ) ) ) ) { continue; }
            $titles[$title] = $venues[$venue] = $families[$family] = true;
            $picks[] = $event;
        }
    }
    if ( $debug ) {
        $picked_ids = array_fill_keys( array_column( $picks, 'id' ), true );
        foreach ( $candidates as $event ) {
            $title = strtolower( preg_replace( '/[^\p{L}\p{N}]+/u', '', $event['title'] ) );
            $decisions[$event['id']]['score'] = $rank( $event );
            $decisions[$event['id']]['selection'] = isset( $picked_ids[$event['id']] ) ? 'shortlisted'
                : ( isset( $titles[$title] ) ? 'duplicate_title' : 'rank_or_diversity_limit' );
        }
    }
    // Keep the shortlist small, but every eligible start must be reachable.
    $picked_ids = array_fill_keys( array_column( $picks, 'id' ), true );
    $remaining = array_values( array_filter( $candidates, static fn ( $e ) => ! isset( $picked_ids[$e['id']] ) ) );
    usort( $remaining, static fn ( $a, $b ) => ( $a['start'] <=> $b['start'] ) ?: strcmp( $a['id'], $b['id'] ) );
    return [ 'picks' => $picks, 'remaining' => $remaining, 'eligible' => count( $candidates ), 'from' => $from, 'until' => $until, 'decisions' => $decisions ];
}

function suzy_yvr_guide_picks( array $events, string $mood, string $when, int $now, int $limit = 3 ): array {
    return suzy_yvr_guide_search( $events, $mood, $when, $now, $limit )['picks'];
}

/** Filtered/index links remain directly browsable without opening the landing guide. */
function suzy_yvr_guide_calendar_open( array $filters, array $input ): bool {
    return 'archive' === ( $filters['view'] ?? '' ) || '1' === ( $input['yve_browse'] ?? '' )
        || ! empty( $filters['day'] ) || ! empty( $filters['q'] ) || ( $filters['page'] ?? 1 ) > 1
        || 'all' !== ( $filters['track'] ?? 'all' ) || 'all' !== ( $filters['topic'] ?? 'all' )
        || 'all' !== ( $filters['neighborhood'] ?? 'all' ) || 'all' !== ( $filters['period'] ?? 'all' )
        || 'all' !== ( $filters['focus'] ?? 'all' );
}

/** Exclusive explicit-search scopes; stale guide params may not override calendar filters. */
function suzy_yvr_events_scope( array $filters, array $input ): string {
    if ( suzy_yvr_guide_calendar_open( $filters, $input ) ) { return 'calendar'; }
    return suzy_yvr_guide_choice( $input )['explicit'] ? 'guide' : 'landing';
}

function suzy_yvr_filter_debug_enabled( array $input ): bool {
    return '1' === ( $input['yve_debug'] ?? '' );
}

function suzy_yvr_selected_neighbourhoods( array $hoods, array $counts, string $selected ): array {
    return array_intersect_key( $hoods, $counts + [ $selected => 0 ] );
}

function suzy_yvr_filter_local_stamp( int $timestamp ): string {
    return wp_date( 'Y-m-d\TH:i:sP', $timestamp, suzy_vte_vancouver_timezone( $timestamp ) );
}

/** Request-local trace over public normalized records, not visitor telemetry.
 * Counts cover all evaluated records. Bounded rows prioritize displayed/matched records.
 */
function suzy_yvr_filter_trace( array $events, array $decisions, array $shown, int $now, array $context, int $row_limit = 500 ): array {
    $shown_ids = array_fill_keys( array_column( $shown, 'id' ), true );
    $counts = $selection_counts = [];
    $buckets = [ [], [], [] ];
    $row_limit = max( 0, min( 500, $row_limit ) );
    foreach ( $events as $event ) {
        $id = $event['id'];
        $decision = $decisions[$id] ?? [ 'reason' => 'not_evaluated' ];
        $reason = $decision['reason'];
        $selection = $decision['selection'] ?? ( 'match' === $reason ? ( isset( $shown_ids[$id] ) ? 'shown' : 'other_page' ) : 'excluded' );
        $counts[$reason] = ( $counts[$reason] ?? 0 ) + 1;
        $selection_counts[$selection] = ( $selection_counts[$selection] ?? 0 ) + 1;
        $bucket = isset( $shown_ids[$id] ) ? 0 : ( 'match' === $reason ? 1 : 2 );
        if ( count( $buckets[$bucket] ) >= $row_limit ) { continue; }
        $buckets[$bucket][] = [
            'id' => $id, 'title' => $event['title'], 'start_local' => suzy_yvr_filter_local_stamp( (int) $event['start'] ),
            'start_epoch' => (int) $event['start'], 'neighbourhood' => $event['neighborhood'] ?? 'unknown',
            'topics' => $event['topics'] ?? [], 'tracks' => $event['tracks'] ?? [], 'source' => $event['source'] ?? '', 'origin' => $event['origin'] ?? '',
            'venue' => $event['location'] ?? '', 'time_note' => $event['time_note'] ?? '',
            'reason' => $reason, 'selection' => $selection, 'score' => $decision['score'] ?? null,
        ];
    }
    $rows = array_slice( array_merge( ...$buckets ), 0, $row_limit );
    return [
        'schema' => 'yve.filter.v1', 'evaluated_at_local' => suzy_yvr_filter_local_stamp( $now ), 'evaluated_at_epoch' => $now,
        'timezone' => 'Vancouver local (site timezone rules)', 'context' => $context,
        'evaluated' => count( $events ), 'matched' => $counts['match'] ?? 0, 'displayed' => count( $shown ),
        'reason_counts' => $counts, 'selection_counts' => $selection_counts,
        'displayed_ids' => array_column( $shown, 'id' ), 'rows_included' => count( $rows ),
        'rows_omitted' => count( $events ) - count( $rows ), 'rows' => $rows,
    ];
}

/** A chosen day is a single planning sheet, without hiding late-night events behind small pages. */
function suzy_yvr_events_page_size( array $filters ): int {
    return 'upcoming' === ( $filters['view'] ?? '' ) && ! empty( $filters['day'] ) ? 100 : 24;
}

/** Chronological date groups retain original event identities and order. */
function suzy_yvr_events_group_days( array $events ): array {
    $groups = [];
    foreach ( $events as $event ) {
        $start = (int) $event['start'];
        $day = wp_date( 'Y-m-d', $start, suzy_vte_vancouver_timezone( $start ) );
        $groups[$day][] = $event;
    }
    return $groups;
}

/** Match known organizer provenance, not a title containing AI. */
function suzy_yvr_events_home_community( array $event ): bool {
    return (bool) preg_match( '/(?:^|·)\s*(?:Luma:\s*)?BC\s*\+\s*AI(?:\s+Events)?\s*(?:·|$)/i', (string) ( $event['source'] ?? '' ) );
}

/** Editorial homepage ranking only. */
function suzy_yvr_events_home_score( array $event, int $now, bool $community_bonus = true ): int {
    $title = (string) ( $event['title'] ?? '' );
    $venue = (string) ( $event['location'] ?? '' );
    $weights = [
        'culture:experimental' => 32, 'culture:music-tech' => 34, 'culture:punk' => 34,
        'culture:metal' => 34, 'culture:indie' => 34, 'culture:music' => 20,
        'culture:poetry' => 19, 'culture:ideas' => 20, 'culture:arts' => 12,
        'tech:ai' => 28, 'tech:creative' => 32, 'tech:developer' => 22,
        'hacker:radio' => 36, 'hacker:hardware' => 35, 'hacker:creative' => 35, 'hacker:build' => 34,
        'hacker:games' => 34, 'hacker:robotics' => 34, 'hacker:foss' => 29, 'hacker:privacy' => 30, 'hacker:security' => 25,
        'culture:electronic' => 34, 'culture:jams' => 32, 'culture:immersive' => 33,
        'tech:security' => 20, 'tech:infrastructure' => 18, 'tech:startup' => 12, 'tech:other' => 2, 'sports:hockey' => 14,
    ];
    $score = 0;
    foreach ( $event['topics'] ?? [] as $topic ) { $score = max( $score, $weights[ $topic ] ?? 0 ); }
    if ( preg_match( '/\b(?:improv(?:isation)?|live music|punk|hardcore|metal|shoegaze|indie rock|synth|sound art|noise music|hackathon|creative coding|film club|robotics|experimental)\b/i', $title ) ) { $score += 9; }
    if ( preg_match( '/\b(?:rickshaw|green auto|red gate|8east|western front|tyrant studios|lobe|fox cabaret|wise hall|vivo|space centre)\b/i', $venue ) ) { $score += 5; }
    if ( preg_match( '/\b(?:holiday market|craft market|fashion sale|pop.up shop|shopping|graphic journaling|vendor fair|holiday sale|flea market)\b/i', $title ) ) { $score -= 38; }
    if ( ( $event['origin'] ?? '' ) === 'verified' ) { $score += 3; }
    $days = max( 0, ( (int) $event['start'] - $now ) / 86400 );
    $score += max( 0, 14 - (int) floor( $days ) );
    if ( $community_bonus && $days <= 14 && suzy_yvr_events_home_community( $event ) ) { $score += 15; }
    return $score;
}

/** Handpicked upcoming encounters; full calendar and saved IDs stay unchanged. */
function suzy_yvr_events_home_preview( array $events, int $limit = 6, ?int $now = null ): array {
    $limit = max( 0, min( 12, $limit ) );
    $now = $now ?? time();
    if ( ! $limit ) { return []; }
    $events = array_values( array_filter( $events, static function ( $event ) use ( $now ) {
        return (int) $event['start'] >= $now && (int) $event['start'] <= $now + 30 * 86400
            && ! preg_match( '/\b(?:sold[\s-]+out|cancelled|canceled)\b/i', (string) ( $event['time_note'] ?? '' ) );
    } ) );
    usort( $events, static fn ( $a, $b ) => ( (int) ( ( $b['origin'] ?? '' ) === 'verified' ) <=> (int) ( ( $a['origin'] ?? '' ) === 'verified' ) ) ?: ( $a['start'] <=> $b['start'] ) );
    // Preview-only alias collapse: same start, same venue, same title after
    // removing a redundant year and normalizing workshop(s). Never change saved IDs.
    $seen_aliases = [];
    $events = array_values( array_filter( $events, static function ( $event ) use ( &$seen_aliases ) {
        $venue = strtolower( trim( explode( ',', (string) ( $event['location'] ?? '' ), 2 )[0] ) );
        $title = strtolower( (string) ( $event['title'] ?? '' ) );
        if ( '' === $venue || '' === $title ) { return true; }
        $title = preg_replace( '/\b20\d{2}\b/u', '', $title );
        $title = preg_replace( '/\bworkshops\b/u', 'workshop', $title );
        $title = preg_replace( '/[^\p{L}\p{N}]+/u', '', $title );
        $key = $event['start'] . '|' . $venue . '|' . $title;
        if ( isset( $seen_aliases[ $key ] ) ) { return false; }
        $seen_aliases[ $key ] = true;
        return true;
    } ) );
    // Only the strongest near-term event gets the community preference.
    $near_community = array_values( array_filter( $events, static fn ( $e ) => suzy_yvr_events_home_community( $e ) && $e['start'] <= $now + 14 * 86400 ) );
    usort( $near_community, static fn ( $a, $b ) => ( suzy_yvr_events_home_score( $b, $now, false ) <=> suzy_yvr_events_home_score( $a, $now, false ) ) ?: ( $a['start'] <=> $b['start'] ) );
    $boost_id = $near_community[0]['id'] ?? '';
    $rank = static fn ( $e ) => suzy_yvr_events_home_score( $e, $now, $e['id'] === $boost_id );
    usort( $events, static fn ( $a, $b ) => ( $rank( $b ) <=> $rank( $a ) ) ?: ( $a['start'] <=> $b['start'] ) ?: strcmp( $a['id'], $b['id'] ) );
    $quota = intdiv( $limit, 2 );
    $selected = [];
    $counts = [ 'tech' => 0, 'culture' => 0 ];
    $genre_counts = [];
    foreach ( [ true, false ] as $balanced ) {
        foreach ( $events as $event ) {
            if ( count( $selected ) >= $limit ) { break 2; }
            if ( isset( $selected[ $event['id'] ] ) ) { continue; }
            $tracks = $event['tracks'];
            $wanted = false;
            foreach ( $tracks as $track ) { if ( isset( $counts[ $track ] ) && $counts[ $track ] < $quota ) { $wanted = true; } }
            if ( $balanced && ! $wanted ) { continue; }
            $genre = '';
            foreach ( [ 'culture:punk', 'culture:metal', 'culture:indie', 'culture:music-tech', 'culture:experimental', 'culture:music' ] as $topic ) {
                if ( in_array( $topic, $event['topics'] ?? [], true ) ) { $genre = $topic; break; }
            }
            if ( $balanced && $genre && ( $genre_counts[ $genre ] ?? 0 ) >= 2 ) { continue; }
            $selected[ $event['id'] ] = $event;
            if ( $genre ) { $genre_counts[ $genre ] = ( $genre_counts[ $genre ] ?? 0 ) + 1; }
            foreach ( $tracks as $track ) { if ( isset( $counts[ $track ] ) ) { ++$counts[ $track ]; } }
        }
    }
    $selected = array_values( $selected );
    usort( $selected, static fn ( $a, $b ) => ( $a['start'] <=> $b['start'] ) ?: strcmp( $a['id'], $b['id'] ) );
    return $selected;
}

/** Whitelist all public query values; unknown values safely become defaults. */
function suzy_yvr_events_filters( array $input ): array {
    $read = static function ( string $key ) use ( $input ): string {
        return isset( $input[ $key ] ) && is_scalar( $input[ $key ] )
            ? trim( (string) $input[ $key ] ) : '';
    };
    $view = in_array( $read( 'yve_view' ), [ 'upcoming', 'archive' ], true ) ? $read( 'yve_view' ) : 'upcoming';
    $track = in_array( $read( 'yve_track' ), [ 'all', 'tech', 'culture', 'sports' ], true ) ? $read( 'yve_track' ) : 'all';
    $topic_options = suzy_yvr_events_topics();
    $topic = isset( $topic_options[ $read( 'yve_topic' ) ] ) ? $read( 'yve_topic' ) : 'all';
    $neighborhood = isset( suzy_yvr_neighborhoods()[ $read( 'yve_hood' ) ] ) ? $read( 'yve_hood' ) : 'all';
    $focus = 'upcoming' === $view && 'grassroots' === $read( 'yve_focus' ) ? 'grassroots' : 'all';
    $day = '';
    if ( 'upcoming' === $view && preg_match( '/^(20\d{2})-(\d{2})-(\d{2})$/D', $read( 'yve_day' ), $parts )
        && checkdate( (int) $parts[2], (int) $parts[3], (int) $parts[1] ) ) { $day = $read( 'yve_day' ); }
    $period = in_array( $read( 'yve_period' ), [ 'all', '7', '30', '90' ], true ) ? $read( 'yve_period' ) : 'all';
    $year = preg_match( '/^20\d{2}$/', $read( 'yve_year' ) ) ? $read( 'yve_year' ) : '';
    $month = preg_match( '/^(?:[1-9]|1[0-2])$/', $read( 'yve_month' ) ) ? $read( 'yve_month' ) : 'all';
    $q = substr( trim( strip_tags( $read( 'yve_q' ) ) ), 0, 80 );
    $page = max( 1, min( 500, (int) $read( 'yve_page' ) ) );
    return compact( 'view', 'track', 'topic', 'neighborhood', 'period', 'year', 'month', 'q', 'page', 'focus', 'day' );
}

/** First failing calendar rule. Date filtering takes precedence in diagnostics. */
function suzy_yvr_events_filter_reason( array $event, array $filters, int $now ): string {
    if ( 'archive' === $filters['view'] ) {
        [ $year, $month ] = explode( '-', wp_date( 'Y-n', $event['start'], suzy_vte_vancouver_timezone( $event['start'] ) ) );
        if ( '' !== $filters['year'] && $year !== $filters['year'] ) { return 'year_mismatch'; }
        if ( 'all' !== $filters['month'] && $month !== $filters['month'] ) { return 'month_mismatch'; }
    } elseif ( '' !== ( $filters['day'] ?? '' ) ) {
        if ( $filters['day'] !== wp_date( 'Y-m-d', $event['start'], suzy_vte_vancouver_timezone( $event['start'] ) ) ) { return 'day_mismatch'; }
    } elseif ( 'all' !== $filters['period'] && $event['start'] > $now + (int) $filters['period'] * DAY_IN_SECONDS ) {
        return 'after_period';
    }
    if ( 'grassroots' === ( $filters['focus'] ?? 'all' ) && ! suzy_yvr_events_grassroots( $event ) ) { return 'not_grassroots'; }
    if ( 'all' !== $filters['track'] && ! in_array( $filters['track'], $event['tracks'], true ) ) { return 'scene_mismatch'; }
    if ( 'all' !== $filters['topic'] && ! in_array( $filters['topic'], $event['topics'], true ) ) { return 'topic_mismatch'; }
    $hood = $event['neighborhood'] ?? suzy_yvr_neighborhood( (string) ( $event['location'] ?? '' ) );
    if ( 'all' !== ( $filters['neighborhood'] ?? 'all' ) && $hood !== $filters['neighborhood'] ) { return 'neighbourhood_mismatch'; }
    if ( '' !== $filters['q'] ) {
        $haystack = implode( ' ', array_merge( [ $event['title'], $event['location'], $event['source'], suzy_yvr_neighborhoods()[ $hood ] ?? '' ], array_map( static fn ( $t ) => suzy_yvr_events_topics()[ $t ] ?? $t, $event['topics'] ) ) );
        if ( false === stripos( $haystack, $filters['q'] ) ) { return 'text_no_match'; }
    }
    return 'match';
}

function suzy_yvr_events_filter( array $events, array $filters, ?int $now = null, ?array &$decisions = null ): array {
    $now = $now ?? time();
    $matches = [];
    foreach ( $events as $event ) {
        $reason = suzy_yvr_events_filter_reason( $event, $filters, $now );
        if ( null !== $decisions ) { $decisions[$event['id']] = [ 'reason' => $reason ]; }
        if ( 'match' === $reason ) { $matches[] = $event; }
    }
    return $matches;
}

/** Normalized public search state; deliberately exclude the actual free-text query. */
function suzy_yvr_calendar_trace_context( array $filters, int $now, int $page, int $pages ): array {
    $context = $filters;
    $context['query_bytes'] = strlen( $context['q'] );
    unset( $context['q'] );
    $context['actual_page'] = $page;
    $context['pages'] = $pages;
    $context['mode'] = 'calendar';
    if ( 'upcoming' === $filters['view'] && '' !== $filters['day'] ) {
        $from = new DateTimeImmutable( $filters['day'] . ' 00:00:00', suzy_vte_vancouver_timezone( $now ) );
        $context['from_local'] = suzy_yvr_filter_local_stamp( $from->getTimestamp() );
        $context['until_exclusive_local'] = suzy_yvr_filter_local_stamp( $from->modify( '+1 day' )->getTimestamp() );
        $context['period_overridden_by_day'] = true;
    } elseif ( 'upcoming' === $filters['view'] && 'all' !== $filters['period'] ) {
        $context['until_inclusive_local'] = suzy_yvr_filter_local_stamp( $now + (int) $filters['period'] * DAY_IN_SECONDS );
    }
    return $context;
}

/** Populate only neighbourhoods with matching listings, independent of the selected zone. */
function suzy_yvr_active_neighbourhoods( array $events, array $filters, ?int $now = null ): array {
    return array_intersect_key( suzy_yvr_neighborhoods(), suzy_yvr_neighbourhood_counts( $events, $filters, $now ) );
}

function suzy_yvr_neighbourhood_counts( array $events, array $filters, ?int $now = null ): array {
    $filters['neighborhood'] = 'all';
    $matches = suzy_yvr_events_filter( $events, $filters, $now );
    $counts = [ 'all' => count( $matches ) ];
    foreach ( $matches as $event ) {
        $zone = $event['neighborhood'] ?? suzy_yvr_neighborhood( (string) ( $event['location'] ?? '' ) );
        if ( ! isset( suzy_yvr_neighborhoods()[ $zone ] ) || $zone === 'all' ) { $zone = 'unknown'; }
        $counts[$zone] = ( $counts[$zone] ?? 0 ) + 1;
    }
    return $counts;
}

function suzy_yvr_events_archive_years( array $events ): array {
    $years = [];
    foreach ( $events as $event ) {
        $start = (int) ( $event['start'] ?? 0 );
        if ( $start > 0 ) {
            $years[ wp_date( 'Y', $start, suzy_vte_vancouver_timezone( $start ) ) ] = true;
        }
    }
    $years = array_map( 'strval', array_keys( $years ) );
    rsort( $years, SORT_NUMERIC );
    return $years;
}

/** Theme-only route works before an editable WordPress Page is created. */
function suzy_yvr_events_is_route(): bool {
    if ( is_admin() ) { return false; }
    $path = trim( (string) wp_parse_url( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), PHP_URL_PATH ), '/' );
    $base = trim( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ), '/' );
    if ( '' !== $base ) {
        if ( ! str_starts_with( $path, $base . '/' ) ) { return false; }
        $path = substr( $path, strlen( $base ) + 1 );
    }
    return $path === 'vancouver-events';
}
add_filter( 'pre_handle_404', static function ( $preempt ) {
    if ( suzy_yvr_events_is_route() ) { status_header( 200 ); return true; }
    return $preempt;
}, 10, 1 );
add_filter( 'redirect_canonical', static function ( $url ) {
    return suzy_yvr_events_is_route() ? false : $url;
} );
add_filter( 'template_include', static function ( $template ) {
    if ( ! suzy_yvr_events_is_route() ) { return $template; }
    $target = get_template_directory() . '/page-vancouver-events.php';
    if ( ! is_file( $target ) ) { return $template; }
    global $wp_query;
    if ( $wp_query instanceof WP_Query ) { $wp_query->is_404 = false; }
    status_header( 200 );
    return $target;
}, 99 );
add_action( 'wp_enqueue_scripts', static function (): void {
    if ( suzy_yvr_events_is_route() ) {
        $css = get_template_directory() . '/assets/css/vancouver-events.css';
        $js = get_template_directory() . '/assets/js/vancouver-events-lineup.js';
        wp_enqueue_style( 'suzy-vancouver-events', get_template_directory_uri() . '/assets/css/vancouver-events.css', [], is_file( $css ) ? (string) filemtime( $css ) : '1.1.0' );
        if ( is_file( $js ) ) {
            wp_enqueue_script( 'suzy-vancouver-events-lineup', get_template_directory_uri() . '/assets/js/vancouver-events-lineup.js', [], (string) filemtime( $js ), true );
        }
    }
}, 15 );


