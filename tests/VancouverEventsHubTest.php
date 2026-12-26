<?php
// WordPress-free integration fixture: php tests/VancouverEventsHubTest.php
define( 'ABSPATH', __DIR__ );
define( 'DAY_IN_SECONDS', 86400 );
define( 'HOUR_IN_SECONDS', 3600 );
$GLOBALS['registered_filters'] = [];
$GLOBALS['registered_actions'] = [];
$GLOBALS['tech_calls'] = 0;
$GLOBALS['music_calls'] = 0;
$GLOBALS['history_calls'] = 0;
function add_filter( $name, ...$args ) { $GLOBALS['registered_filters'][] = $name; }
function add_action( $name, ...$args ) { $GLOBALS['registered_actions'][] = $name; }
function wp_parse_url( $url, $component = -1 ) { return parse_url( $url, $component ); }
function wp_date( $format, $timestamp, $timezone = null ) {
    return ( new DateTimeImmutable( '@' . $timestamp ) )->setTimezone( $timezone ?: new DateTimeZone( 'UTC' ) )->format( $format );
}
function suzy_vte_vancouver_timezone( ?int $time = null ) {
    return null === $time || $time >= 1772964000 ? new DateTimeZone( '-07:00' ) : new DateTimeZone( 'America/Vancouver' );
}
// Stub the tech data owner's classifier; its real rules have their own fixture suite.
function suzy_vte_archive_topics( array $event ): array {
    $title = strtolower( $event['title'] ?? '' );
    $topics = [];
    if ( preg_match( '/\bai\b/', $title ) ) { $topics[] = 'ai'; }
    if ( preg_match( '/\b(?:film|music)\b/', $title ) ) { $topics[] = 'creative'; }
    if ( str_contains( $title, 'security' ) ) { $topics[] = 'security'; }
    return $topics ?: ['other'];
}
function suzy_vte_archive_topic( array $event ): string { return suzy_vte_archive_topics( $event )[0]; }
function is_admin() { return $GLOBALS['admin'] ?? false; }
function home_url( $path = '' ) { return 'https://www.suzyeaston.ca' . $path; }
function get_template_directory() { return dirname( __DIR__ ); }
function get_template_directory_uri() { return 'https://www.suzyeaston.ca/wp-content/themes/suzy'; }
function status_header( $code ) { $GLOBALS['status'] = $code; }
function wp_enqueue_style(...$args) { $GLOBALS['enqueued'][] = $args[0]; }
class WP_Query { public $is_404 = true; }

function fixture_time( $value ) { return strtotime( $value . ' -07:00' ); }
function suzy_get_vancouver_tech_events() {
    ++$GLOBALS['tech_calls'];
    return [ 'events' => [
        [ 'title' => 'AI Music and Technology Night', 'start' => fixture_time('2026-11-16 19:00'), 'url' => 'https://luma.com/abc', 'location' => 'Vancouver Lab', 'source' => 'Tech organizer' ],
        [ 'title' => 'Security Workshop', 'start' => fixture_time('2026-11-20 18:30'), 'url' => 'https://meetup.com/secure', 'location' => 'Downtown', 'source' => 'Security Meetup' ],
        [ 'title' => 'Poor record', 'start' => 0, 'url' => 'javascript:alert(1)', 'source' => 'Untrusted' ],
    ] ];
}
function suzy_vmc_events( ?int $now = null ) {
    ++$GLOBALS['music_calls'];
    return [
        [ 'title' => 'AI Music and Technology Night', 'start' => fixture_time('2026-11-16 19:00'), 'url' => 'https://luma.com/abc?utm_source=listing', 'location' => 'Vancouver Lab', 'source' => 'Culture calendar', 'category' => 'music-tech', 'origin' => 'verified' ],
        [ 'title' => 'Improvised Jazz', 'start' => fixture_time('2026-11-18 20:00'), 'url' => 'https://redgate.tv/tickets/', 'location' => 'Red Gate', 'source' => 'Rhythm Changes', 'category' => 'experimental', 'time_note' => 'Doors at 8 PM; show time unconfirmed' ],
        [ 'title' => 'Different Local Gig', 'start' => fixture_time('2026-11-18 20:00'), 'url' => 'https://redgate.tv/tickets/', 'location' => 'Red Gate', 'source' => 'Red Gate', 'category' => 'music' ],
    ];
}
function suzy_vte_archive_listings( ?int $now = null ) {
    ++$GLOBALS['history_calls'];
    return [
        [ 'title' => 'AI Archives Conference', 'start' => fixture_time('2026-11-07 12:00'), 'url' => 'https://luma.com/old-ai', 'location' => 'Downtown Vancouver', 'source' => 'Tech source', 'origin' => 'verified' ],
        [ 'title' => 'Security Talk in 2025', 'start' => strtotime('2025-11-07T18:00:00-08:00'), 'url' => 'https://luma.com/old-sec', 'source' => 'Tech source' ],
    ];
}
function suzy_vmc_history( ?int $now = null ) {
    ++$GLOBALS['history_calls'];
    return [
        [ 'title' => 'Poetry Salon', 'start' => fixture_time('2026-11-08 18:30'), 'url' => 'https://upstartandcrow.com/event/past', 'location' => 'Upstart & Crow', 'source' => 'Organizer', 'category' => 'poetry' ],
        [ 'title' => 'AI Archives Conference', 'start' => fixture_time('2026-11-07 12:00'), 'url' => 'https://luma.com/old-ai', 'source' => 'Culture source', 'category' => 'arts' ],
    ];
}
require_once __DIR__ . '/../inc/vancouver-events.php';
$tests = 0;
function check_hub( $condition, $message ) {
    global $tests;
    if ( ! $condition ) { fwrite(STDERR, "FAILED: $message\n"); exit(1); }
    ++$tests;
}
$now = fixture_time('2026-11-14 12:00');
$upcoming = suzy_yvr_events_records( 'upcoming', $now );
check_hub( count( $upcoming ) === 4, 'two original feeds combine without losing different gigs or duplicating the same event' );
check_hub( $upcoming[0]['title'] === 'AI Music and Technology Night', 'upcoming events sorted chronologically' );
check_hub( count( $upcoming[0]['tracks'] ) === 2, 'shared music-tech event has both scene badges' );
check_hub( in_array( 'tech:ai', $upcoming[0]['topics'], true ), 'tech subject retained on shared event' );
check_hub( in_array( 'culture:music-tech', $upcoming[0]['topics'], true ), 'culture subject retained on shared event' );
check_hub( $upcoming[0]['origin'] === 'verified', 'organizer-verified provenance retained' );
check_hub( count( array_filter( $upcoming, static fn ( $e ) => $e['url'] === 'https://redgate.tv/tickets/' ) ) === 2, 'shared ticket page can represent separate gigs' );
check_hub( in_array( 'Doors at 8 PM; show time unconfirmed', array_column( $upcoming, 'time_note' ), true ), 'doors note not lost' );
check_hub( $GLOBALS['tech_calls'] === 1 && $GLOBALS['music_calls'] === 1, 'uses each existing upcoming collection once' );
check_hub( null === suzy_yvr_events_normalize( [ 'title' => 'Bad', 'start' => $now, 'url' => 'javascript:alert(1)' ], 'tech' ), 'unsafe event URL discarded' );
check_hub( null === suzy_yvr_events_normalize( [ 'title' => 'Missing date', 'url' => 'https://example.com' ], 'culture' ), 'untimed events discarded' );

$radar = suzy_yvr_events_home_preview( $upcoming, 2, $now );
check_hub( count( $radar ) === 2 && count( array_unique( array_column( $radar, 'id' ) ) ) === 2, 'homepage preview is bounded and unique' );
check_hub( $radar[0]['start'] <= $radar[1]['start'], 'homepage preview sorted by start' );
check_hub( suzy_yvr_events_home_preview( [], 6, $now ) === [], 'empty homepage preview handled' );
$radar_fixture = [];
foreach ( range( 1, 8 ) as $i ) {
    $radar_fixture[] = [ 'id' => (string) $i, 'start' => $i, 'tracks' => [ $i <= 5 ? 'culture' : 'tech' ] ];
}
$alias_fixture = [
    [ 'id' => 'a', 'start' => 1, 'tracks' => [ 'culture' ], 'title' => 'Fall Improvisation Workshops 2026 - Alex Motta', 'location' => '8EAST' ],
    [ 'id' => 'b', 'start' => 1, 'tracks' => [ 'culture' ], 'title' => 'Fall Improvisation Workshop: Alex Motta', 'location' => '8EAST, Vancouver' ],
    [ 'id' => 'c', 'start' => 2, 'tracks' => [ 'culture' ], 'title' => 'Fall Improvisation Workshop: Alex Motta', 'location' => '8EAST, Vancouver' ],
];
check_hub( array_column( suzy_yvr_events_home_preview( $alias_fixture, 6, 0 ), 'id' ) === [ 'a', 'c' ], 'preview collapses same-time venue aliases but preserves separate dates and existing IDs' );
$curated_fixture = [
    [ 'id'=>'market', 'start'=>$now+100, 'tracks'=>['culture'], 'topics'=>['culture:arts'], 'title'=>'Holiday Market', 'location'=>'Roundhouse' ],
    [ 'id'=>'sale', 'start'=>$now+200, 'tracks'=>['tech'], 'topics'=>['tech:other'], 'title'=>'Holiday Fashion Sale' ],
    [ 'id'=>'punk', 'start'=>$now+86400, 'tracks'=>['culture'], 'topics'=>['culture:punk','culture:music'], 'title'=>'Punk Night', 'location'=>'Rickshaw Theatre' ],
    [ 'id'=>'metal', 'start'=>$now+172800, 'tracks'=>['culture'], 'topics'=>['culture:metal','culture:music'], 'title'=>'Metal Night' ],
    [ 'id'=>'community', 'start'=>$now+259200, 'tracks'=>['tech'], 'topics'=>['tech:ai'], 'title'=>'AI Ethical Futures Lab', 'source'=>'BC + AI Events' ],
    [ 'id'=>'past', 'start'=>$now-10, 'tracks'=>['tech'], 'topics'=>['tech:ai'], 'title'=>'Old AI Meetup' ],
    [ 'id'=>'sold', 'start'=>$now+1000, 'tracks'=>['culture'], 'topics'=>['culture:punk'], 'title'=>'Punk Gig', 'time_note'=>'listed sold out' ],
    [ 'id'=>'far', 'start'=>$now+40*86400, 'tracks'=>['tech'], 'topics'=>['tech:ai'], 'title'=>'Distant AI Meetup' ],
    [ 'id'=>'dev', 'start'=>$now+86400, 'tracks'=>['tech'], 'topics'=>['tech:developer'], 'title'=>'Developer Workshop' ],
];
$curated_ids = array_column( suzy_yvr_events_home_preview( $curated_fixture, 4, $now ), 'id' );
check_hub( in_array( 'punk', $curated_ids, true ) && in_array( 'community', $curated_ids, true ) && in_array( 'metal', $curated_ids, true ), 'editorial preview prioritizes music and relevant community events' );
check_hub( ! array_intersect( ['market','sale','past','sold','far'], $curated_ids ), 'weak, expired, sold out and distant events do not displace relevant picks' );
check_hub( ! suzy_yvr_events_home_community( ['title'=>'BC + AI event','source'=>'Unknown'] ), 'title alone cannot earn organizer bonus' );
$balanced = suzy_yvr_events_home_preview( $radar_fixture, 6, 0 );
check_hub( count( array_filter( $balanced, static fn( $e ) => in_array( 'tech', $e['tracks'], true ) ) ) === 3, 'culture-heavy feed still has three tech previews' );
check_hub( count( $balanced ) === 6, 'mixed scene preview has six signals' );
$filters = suzy_yvr_events_filters( [ 'yve_track' => 'culture', 'yve_topic' => 'culture:experimental', 'yve_q' => 'Red Gate', 'yve_period' => '7' ] );
$matched = suzy_yvr_events_filter( $upcoming, $filters, $now );
check_hub( count( $matched ) === 1 && $matched[0]['title'] === 'Improvised Jazz', 'scene+topic+venue+date filters combine' );
$tech = suzy_yvr_events_filter( $upcoming, suzy_yvr_events_filters( [ 'yve_track' => 'tech' ] ), $now );
check_hub( count( $tech ) === 2, 'tech scene returns cross-category match plus standalone tech event' );
$music = suzy_yvr_events_filter( $upcoming, suzy_yvr_events_filters( [ 'yve_track' => 'culture' ] ), $now );
check_hub( count( $music ) === 3, 'culture scene returns cross-category match plus two gigs' );
$short = suzy_yvr_events_filter( $upcoming, suzy_yvr_events_filters( [ 'yve_period' => '3' ] ), $now );
check_hub( count( $short ) === 4, 'invalid window resets safely to all upcoming' );
$short = suzy_yvr_events_filter( $upcoming, suzy_yvr_events_filters( [ 'yve_period' => '7' ] ), $now );
check_hub( count( $short ) === 4, 'seven-day window includes all near-term fixture events' );

$punk = suzy_yvr_events_normalize( [ 'title' => 'Punk Night', 'start' => $now + 3600, 'url' => 'https://example.com/punk', 'category' => 'punk' ], 'culture' );
check_hub( in_array( 'culture:punk', $punk['topics'], true ) && in_array( 'culture:music', $punk['topics'], true ), 'genre listings remain discoverable in broad live music filter' );
check_hub( count( suzy_yvr_events_filter( [ $punk ], suzy_yvr_events_filters( [ 'yve_topic' => 'culture:punk' ] ), $now ) ) === 1, 'punk quick filter returns genre listing' );
$radio = suzy_yvr_events_normalize( [ 'title'=>'DCTRL Radio Club', 'start'=>$now+3600, 'url'=>'https://luma.com/radio', 'source'=>'DCTRL' ], 'tech' );
check_hub( in_array('hacker:radio',$radio['topics'],true) && in_array('hacker:all',$radio['topics'],true), 'radio club has specific and aggregate facets' );
foreach (['indie','punk','metal','electronic','jams','experimental'] as $genre) {
    $gig = suzy_yvr_events_normalize(['title'=>'Evening Show', 'start'=>$now+3600, 'url'=>'https://example.com/gig', 'category'=>$genre], 'culture');
    check_hub(in_array('culture:' . $genre,$gig['topics'],true) && in_array('culture:music',$gig['topics'],true), 'live music filter retains genre: ' . $genre);
}
$nonmusical = suzy_yvr_events_normalize(['title'=>'Film Screening', 'start'=>$now+3600, 'url'=>'https://example.com/film', 'category'=>'arts'], 'culture');
check_hub(!in_array('culture:music',$nonmusical['topics'],true),'film is not a live concert');
$workshop = suzy_yvr_events_normalize(['title'=>'Improvisation Workshop', 'start'=>$now+3600, 'url'=>'https://example.com/workshop', 'category'=>'experimental'], 'culture');
check_hub(!in_array('culture:music',$workshop['topics'],true),'experimental workshop remains separate from live performances');
$jazz_jam = suzy_yvr_events_normalize(['title'=>'Jazz jam with host Gordy Li','start'=>$now+3600,'url'=>'https://example.com/jam','category'=>'music'],'culture');
check_hub(in_array('culture:jams',$jazz_jam['topics'],true) && in_array('culture:music',$jazz_jam['topics'],true),'jazz jam visible in open mic and broad music filters');
check_hub(suzy_yvr_neighborhood('Admiral Pub, 4125 E Hastings St, Burnaby, BC') === 'other','verified Admiral Pub address is outside Vancouver');
$creative = suzy_yvr_events_normalize( [ 'title'=>'Algorave and Live Coding', 'start'=>$now+3600, 'url'=>'https://example.com/algorave', 'category'=>'music' ], 'culture' );
check_hub( in_array('hacker:creative',$creative['topics'],true) && in_array('culture:electronic',$creative['topics'],true), 'cross-scene music and hacker tags coexist' );
check_hub( count(suzy_yvr_events_filter([$radio,$creative],suzy_yvr_events_filters(['yve_topic'=>'hacker:all']),$now))===2, 'all hacker filter crosses source tracks' );
check_hub( count(suzy_yvr_events_filter([$radio,$creative],suzy_yvr_events_filters(['yve_topic'=>'hacker:radio']),$now))===1, 'specific hacker filter is selective' );
check_hub( count(suzy_yvr_events_filter([$radio],suzy_yvr_events_filters(['yve_q'=>'mesh']),$now))===1, 'search includes facet labels' );

$film = suzy_yvr_events_normalize(['title'=>'AI Film Club with Kevin Friel | Dec 10','start'=>$now+3600,'url'=>'https://luma.com/film','location'=>'375 Water St','source'=>'BC + AI Events'],'tech');
check_hub( in_array('tech:ai',$film['topics'],true) && in_array('tech:creative',$film['topics'],true), 'AI filmmaking appears in both filters' );
foreach ( ['tech:ai','tech:creative'] as $topic ) {
    check_hub( count(suzy_yvr_events_filter([$film],suzy_yvr_events_filters(['yve_topic'=>$topic]),$now)) === 1, 'film discoverable under '.$topic );
}
$mahjong = suzy_yvr_events_normalize(['title'=>'Lucky Tile Mahjong 101 - Intro to Mahjong','start'=>$now+3600,'url'=>'https://luma.com/mahjong','source'=>'Personal'],'tech');
check_hub( $mahjong['tracks'] === ['culture'] && $mahjong['topics'] === ['culture:arts'], 'personal leisure remains listed but not misclassified as technology' );
$ai_games = suzy_yvr_events_normalize(['title'=>'AI Mahjong Strategy Workshop','start'=>$now+3600,'url'=>'https://luma.com/ai-mahjong','source'=>'Personal'],'tech');
check_hub( in_array('tech',$ai_games['tracks'],true) && in_array('tech:ai',$ai_games['topics'],true), 'AI-related leisure crossover remains tech' );

$generic=suzy_yvr_events_normalize(['title'=>'Enterprise Sales Networking','start'=>$now+3600,'url'=>'https://example.com/sales'],'tech');
check_hub(!in_array('hacker:all',$generic['topics'],true),'generic business event not tagged hacker');
foreach ( ['Intro to 3D Printing'=>'hardware','Linux Link'=>'foss','Northstar Hackathon'=>'build','Hands-on Bitcoin Paperwallet Workshop using Tails'=>'privacy','Game Jam'=>'games','Physical AI Robotics'=>'robotics','Hack The Box Meetup'=>'security'] as $title=>$tag ) {
    $event=suzy_yvr_events_normalize(['title'=>$title,'start'=>$now+3600,'url'=>'https://example.com/fixture'],'tech');
    check_hub(in_array('hacker:'.$tag,$event['topics'],true),'facet: '.$title);
}
$archives = suzy_yvr_events_records( 'archive', $now );
check_hub( count( $archives ) === 3, 'historical archives combined and cross-source occurrences deduplicated' );
check_hub( $archives[0]['title'] === 'Poetry Salon', 'past events sorted newest first' );
check_hub( $GLOBALS['tech_calls'] === 1 && $GLOBALS['music_calls'] === 1, 'archive view never refetches remote upcoming sources' );
check_hub( $GLOBALS['history_calls'] === 2, 'archive reads each existing persistent index once' );
check_hub( suzy_yvr_events_archive_years( $archives ) === [ '2026', '2025' ], 'archive year choices descending' );
$archive_filter = suzy_yvr_events_filters( [
    'yve_view' => 'archive', 'yve_year' => '2026', 'yve_month' => '11',
    'yve_topic' => 'culture:poetry', 'yve_q' => 'Upstart',
] );
$matches = suzy_yvr_events_filter( $archives, $archive_filter, $now );
check_hub( count( $matches ) === 1 && $matches[0]['title'] === 'Poetry Salon', 'archive filters support year, month, topic and organizer' );
$invalid = suzy_yvr_events_filters( [
    'yve_view' => 'delete', 'yve_track' => 'all; DROP TABLE',
    'yve_topic' => 'not-a-topic', 'yve_year' => '3000',
    'yve_month' => '23', 'yve_page' => '-200', 'yve_q' => [ 'malformed' ],
] );
check_hub( $invalid['view'] === 'upcoming' && $invalid['track'] === 'all' && $invalid['topic'] === 'all', 'invalid enumerations are rejected' );
check_hub( $invalid['year'] === '' && $invalid['month'] === 'all' && $invalid['page'] === 1 && $invalid['q'] === '', 'unsafe year/month/page/search values discarded' );
check_hub( strlen( suzy_yvr_events_filters( [ 'yve_q' => str_repeat( 'x', 300 ) ] )['q'] ) === 80, 'search length bounded' );

$_SERVER['REQUEST_URI'] = '/vancouver-events/?yve_track=tech&yve_view=archive';
check_hub( suzy_yvr_events_is_route(), 'exact hub request resolves with filters' );
$_SERVER['REQUEST_URI'] = '/vancouver-tech-events/';
check_hub( ! suzy_yvr_events_is_route(), 'legacy tech route remains independent' );
$_SERVER['REQUEST_URI'] = '/vancouver-music-culture/';
check_hub( ! suzy_yvr_events_is_route(), 'legacy culture route remains independent' );
$GLOBALS['admin'] = true;
$_SERVER['REQUEST_URI'] = '/vancouver-events/';
check_hub( ! suzy_yvr_events_is_route(), 'admin requests are never rewritten' );
check_hub( in_array( 'template_include', $GLOBALS['registered_filters'], true ), 'route template hook registered' );
check_hub( in_array( 'wp_enqueue_scripts', $GLOBALS['registered_actions'], true ), 'style enqueued only by route guard' );

require_once __DIR__ . '/../inc/vancouver-events-weather.php';
check_hub( suzy_yvr_neighborhood('8EAST, 8 E Pender, Vancouver') === 'chinatown', 'known Chinatown venue' );
check_hub( suzy_yvr_neighborhood('Gallery @ Artech, 336 E 1st Ave') === 'mount-pleasant', 'Artech neighborhood' );
check_hub( suzy_yvr_neighborhood('North Vancouver') === 'other', 'outside city not misclassified' );
check_hub( suzy_yvr_neighborhood('Vancouver') === 'vancouver', 'known city without invented neighbourhood' );
check_hub( suzy_yvr_neighborhood('Venue TBD') === 'unknown', 'genuinely unknown location stays unknown' );
check_hub( suzy_yvr_neighborhood('Online Vancouver') === 'online', 'virtual location stays separate' );
check_hub( suzy_yvr_neighborhood('Vancouver, WA') === 'other', 'Vancouver Washington stays outside city' );
foreach ([
    'Upstart &amp; Crow Studio' => 'granville-island',
    'Guilt &amp; Co., Vancouver' => 'gastown',
    "Frankie's, Vancouver" => 'downtown',
    'Frankie’s, Vancouver' => 'downtown',
    'Parker Street Studios' => 'strathcona',
    '375 Water St' => 'gastown',
    'Multimodal Media Lab' => 'gastown',
    'DCTRL' => 'gastown',
    'DCTRL, 436 W Pender St' => 'downtown',
    'Vogue Theatre' => 'downtown',
    'Northeastern University - Vancouver' => 'downtown',
    'Vancouver Playhouse' => 'downtown',
    'Robson Square' => 'downtown',
    'UBC Robson Square' => 'downtown',
    'Sylvia Hotel' => 'west-end',
    'Provence Marinaside' => 'yaletown',
    'Ethọ́s Lab' => 'mount-pleasant',
    'Ethos Lab' => 'mount-pleasant',
    'Brewing August' => 'kitsilano',
    'The Naam' => 'kitsilano',
    'Mel Lehan Hall @ St. James' => 'kitsilano',
    'Deville Coffee - The Post' => 'downtown',
    'Alibi Room' => 'gastown',
    'La Fabrique St-George' => 'mount-pleasant',
    'Flamingo Room' => 'commercial-drive',
    'And-Co Offices' => 'coal-harbour',
    'Coleman Technologies Inc.' => 'other',
    'Comox Valley' => 'other',
    'H.R. MacMillan Space Centre' => 'kitsilano',
    'HR MacMillan Space Center' => 'kitsilano',
    'Space Centre' => 'kitsilano',
    'Vanier Park, 1100 Chestnut Street, Vancouver' => 'kitsilano',
    '1100 Chestnut St' => 'kitsilano',
    'FriendsQuarters' => 'gastown',
    'Friends Quarters, Downtown Vancouver' => 'gastown',
    '#200 - 116 West Hastings Street' => 'gastown',
    '116 W. Hastings St, Vancouver' => 'gastown',
    'FriendsQuarters, Burnaby' => 'other',
    'FriendsQuarters online' => 'online',
    'Hastings Street, Vancouver' => 'vancouver',
    'The Beaumont Studios' => 'mount-pleasant',
    '326 W 5th Avenue' => 'mount-pleasant',
    'Morris J. Wosk Centre for Dialogue' => 'downtown',
    '580 West Hastings Street' => 'downtown',
    'UBC Learning Exchange, 612 Main St, Vancouver' => 'chinatown',
    'UBC Learning Exchange' => 'chinatown',
    'UBC' => 'ubc',
    'Downtown Vancouver' => 'downtown',
    'Vancouver Hack Space' => 'commercial-drive',
    '1601 Venables St' => 'commercial-drive',
    'Britannia Library' => 'commercial-drive',
    '1661 Napier Street' => 'commercial-drive',
    'Green Auto' => 'commercial-drive',
    '1822 Pandora St' => 'commercial-drive',
    "Frankie's Jazz Club" => 'downtown',
    'Roundhouse Arts & Recreation Centre' => 'yaletown',
    'Lobe, 713 E Hastings St, Vancouver' => 'strathcona',
    '713 East Hastings Street' => 'strathcona',
    'Waves Coffee House - Howe' => 'downtown',
    'Thrive Cowork, 717 W Pender St' => 'downtown',
    'ASB 10900, SFU Big Data Hub, Burnaby' => 'other',
    'Henry Angus Building' => 'ubc',
    'Killer Ice Cream' => 'kitsilano',
    "St. Andrew's-Wesley United Church, Vancouver" => 'west-end',
    'St. Andrew’s–Wesley United Church' => 'west-end',
    'Z-Space' => 'downtown',
    '505 Hamilton St, Vancouver' => 'downtown',
    'Waves Coffee House' => 'unknown',
    'Z-Space, Burnaby' => 'other',
] as $venue => $zone ) {
    check_hub( suzy_yvr_neighborhood($venue) === $zone, 'venue alias: '.$venue );
}
// The exact venue-only strings used by the BC + AI feed must work without a city or address.
foreach ( [
    ['Vancouver AI Community Meetup: December 2026', 'H.R. MacMillan Space Centre', 'kitsilano'],
    ['AI Happy Hour at FriendsQuarters #8: What Actually Shipped', 'FriendsQuarters', 'gastown'],
] as [$title, $location, $zone] ) {
    $event = suzy_yvr_events_normalize(['title'=>$title,'start'=>$now+3600,'url'=>'https://luma.com/fixture','location'=>$location,'source'=>'BC + AI Events'], 'tech');
    check_hub( $event['neighborhood'] === $zone, 'BC + AI listing resolves: '.$title );
    check_hub( count(suzy_yvr_events_filter([$event],suzy_yvr_events_filters(['yve_hood'=>$zone]),$now)) === 1, 'BC + AI listing appears in neighbourhood filter: '.$title );
    check_hub( suzy_yvr_weather_local($event), 'BC + AI venue eligible for citywide forecast: '.$title );
}
check_hub( suzy_yvr_weather_local(['location'=>'Vancouver']), 'explicit city is eligible for citywide weather' );
check_hub( !suzy_yvr_weather_local(['location'=>'Venue TBD']), 'unknown venue does not receive citywide weather' );
$hood_event = suzy_yvr_events_normalize(['title'=>'Jam','start'=>$now+3600,'url'=>'https://example.com/jam','location'=>'8EAST, Vancouver'],'culture');
check_hub( count(suzy_yvr_events_filter([$hood_event],suzy_yvr_events_filters(['yve_hood'=>'chinatown']),$now))===1,'hood filter combines with hub records' );
check_hub( count(suzy_yvr_events_filter([$hood_event],suzy_yvr_events_filters(['yve_hood'=>'gastown']),$now))===0,'hood excludes other zones' );
check_hub( suzy_yvr_events_filters(['yve_hood'=>['bad']])['neighborhood']==='all','invalid neighborhood safe default' );
$hour = intdiv($now+3600,3600)*3600;
$forecast = suzy_yvr_weather_parse(['hourly'=>['time'=>[$hour,$hour+3600],'temperature_2m'=>[7.4,null],'weather_code'=>[61,0],'precipitation_probability'=>[80,0]]]);
check_hub( suzy_yvr_weather_at($forecast,$hour+1800,$now) === ['temp'=>7,'phrase'=>'Rain','rain'=>80], 'forecast at event hour with Celsius and precipitation' );
check_hub( suzy_yvr_weather_at($forecast,$hour+3600,$now)===null, 'missing weather never fabricated' );
check_hub( suzy_yvr_weather_at($forecast,$hour,$hour+1)===null, 'past weather never presented as forecast' );
check_hub( suzy_yvr_weather_at($forecast,$hour+8*86400,$now)===null,'long range omitted' );
check_hub( !suzy_yvr_weather_local(['location'=>'Burnaby, BC']) && !suzy_yvr_weather_local(['location'=>'Online Vancouver']), 'nonlocal and virtual forecast suppressed' );
check_hub( suzy_yvr_weather_local($hood_event), 'known local venue eligible' );
$unknown_event = suzy_yvr_events_normalize(['title'=>'Unknown gig','start'=>$now+3600,'url'=>'https://example.com/unknown','location'=>'Venue TBD'],'culture');
$hood_filters = suzy_yvr_events_filters(['yve_hood'=>'gastown']);
$active = suzy_yvr_active_neighbourhoods([$hood_event,$unknown_event],$hood_filters,$now);
check_hub( array_keys($active) === ['all','chinatown','unknown'], 'only populated zones plus all; stale selected zone excluded' );
check_hub( suzy_yvr_neighbourhood_counts([$hood_event,$unknown_event],$hood_filters,$now) === ['all'=>2,'chinatown'=>1,'unknown'=>1], 'counts independent of current neighbourhood selection' );
check_hub( array_keys(suzy_yvr_active_neighbourhoods([$hood_event],suzy_yvr_events_filters(['yve_q'=>'no match']),$now)) === ['all'], 'zero results keep only reset choice' );
check_hub( suzy_yvr_neighborhoods()['all'] === 'All neighbourhoods', 'Canadian spelling in public label' );
$city_only = suzy_yvr_events_normalize(['title'=>'City gig','start'=>$now+3600,'url'=>'https://example.com/city','location'=>'Vancouver'],'culture');
check_hub( array_keys(suzy_yvr_active_neighbourhoods([$city_only],suzy_yvr_events_filters([]),$now)) === ['all','vancouver'], 'city-only bucket is independently filterable' );
$base = ['title'=>'Two feeds','start'=>$now+3600,'url'=>'https://example.com/two'];
$combined_location = suzy_yvr_events_merge([$base + ['location'=>'Vancouver']],[$base + ['location'=>'Z-Space','category'=>'arts']]);
check_hub( count($combined_location) === 1 && $combined_location[0]['neighborhood'] === 'downtown', 'specific duplicate venue upgrades city-only location' );

foreach ( ['classical','acoustic','hiphop','jazz','rock'] as $genre ) {
    $gig = suzy_yvr_events_normalize(['title'=>'Evening Show','start'=>$now+3600,'url'=>'https://example.com/show','category'=>$genre],'culture');
    check_hub(in_array('culture:'.$genre,$gig['topics'],true) && in_array('culture:music',$gig['topics'],true),'specific music facet: '.$genre);
}
$comedy = suzy_yvr_events_normalize(['title'=>'The Laugh Gallery with Graham Clark','start'=>$now+3600,'url'=>'https://example.com/laugh','category'=>'comedy'],'culture');
check_hub(in_array('culture:comedy',$comedy['topics'],true) && !in_array('culture:music',$comedy['topics'],true),'comedy is discoverable without mislabelling as concert');
$film = suzy_yvr_events_normalize(['title'=>'Dune: Part Three','start'=>$now+3600,'url'=>'https://example.com/film','category'=>'film'],'culture');
check_hub(in_array('culture:film',$film['topics'],true) && !in_array('culture:music',$film['topics'],true),'film separate from music');
check_hub(suzy_yvr_neighborhood('The Park Theatre, 3440 Cambie St, Vancouver')==='cambie-village','Park theatre mapped to Cambie Village');
// A real NYE occurrence can be featured without creating another saved ID.
$nye_now = fixture_time('2026-12-25 12:00');
$nye_time = fixture_time('2026-12-31 15:30');
$nye_park = ['title'=>'Dune: Part Three (Presented in 70mm)','category'=>'film','location'=>'The Park Theatre, Vancouver','source'=>'The Park Theatre','origin'=>'verified'];
$nye_am = suzy_yvr_events_normalize($nye_park + ['start'=>$nye_time,'url'=>'https://tickets.theparktheatre.ca/events/45998-dune-part-three-presented-in-70mm'],'culture');
$nye_pm = suzy_yvr_events_normalize($nye_park + ['start'=>fixture_time('2026-12-31 19:00'),'url'=>'https://tickets.theparktheatre.ca/events/45999-dune-part-three-presented-in-70mm'],'culture');
$nye_red = suzy_yvr_events_normalize(['title'=>'NEW YEARS EVE','category'=>'electronic','location'=>'Red Gate, Vancouver','start'=>fixture_time('2026-12-31 20:00'),'url'=>'https://redgate.tv/tickets/?source=calendar'],'culture');
$nye_other = suzy_yvr_events_normalize(['title'=>'NEW YEARS EVE','category'=>'electronic','start'=>fixture_time('2026-12-30 20:00'),'url'=>'https://redgate.tv/tickets/'],'culture');
$nye_wrong = suzy_yvr_events_normalize(['title'=>'Unrelated show','category'=>'electronic','start'=>fixture_time('2026-12-31 20:00'),'url'=>'https://redgate.tv/tickets/'],'culture');
$nye_cancelled = array_merge($nye_pm, ['time_note'=>'Cancelled']);
$nye_board = suzy_yvr_nye_board([$nye_pm,$nye_am,$nye_red,$nye_other,$nye_wrong],$nye_now);
check_hub(count($nye_board['cards'])===2 && $nye_board['arcade_open'], 'NYE board only features the sourced dates and titles, with separate arcade hours');
check_hub($nye_board['cards'][0]['events'][0]['id']===$nye_red['id'] && count($nye_board['cards'][0]['events'])===1, 'query parameters normalize without duplicating the wrong Red Gate occurrence');
check_hub(array_column($nye_board['cards'][1]['events'],'id')===[$nye_am['id'],$nye_pm['id']], 'Park screenings grouped but retain two original saved IDs, ordered by showtime');
check_hub(count(suzy_yvr_nye_board([$nye_am,$nye_cancelled],$nye_now)['cards'][0]['events'])===1,'cancelled listing not featured');
check_hub(suzy_yvr_nye_board([$nye_am],fixture_time('2026-12-31 16:00'))['cards']===[], 'expired show with no known end not featured');
check_hub(!suzy_yvr_nye_board([$nye_am],fixture_time('2026-12-31 22:00'))['arcade_open'], 'arcade side quest disappears at closing');
check_hub(suzy_yvr_nye_board([$nye_am],fixture_time('2027-01-01 00:00'))===[] && suzy_yvr_nye_board([$nye_am],fixture_time('2026-12-17 23:59'))===[], 'NYE edition expires at Vancouver midnight and has a bounded opening date');


$park_tomorrow = array_merge($nye_am, ['start'=>fixture_time('2027-01-01 10:00'), 'url'=>'https://tickets.theparktheatre.ca/events/46000-dune-part-three','id'=>'tomorrow']);
$park_wrong_host = array_merge($nye_am,['url'=>'https://example.com/events/999-dune']);
$park_past = array_merge($nye_am,['start'=>$nye_now-1]);
$park_future = array_merge($nye_am,['start'=>$nye_now+7*DAY_IN_SECONDS]);
$programme = suzy_yvr_cinema_programme([$nye_pm,$nye_am,$nye_am,$park_tomorrow,$park_wrong_host,$park_past,$park_future,$nye_cancelled], 'tickets.theparktheatre.ca', $nye_now);
check_hub(count($programme)===1 && $programme[0]['title']===$nye_park['title'], 'marquee groups repeated titles rather than repeating the film');
check_hub(array_keys($programme[0]['days'])===['2026-12-31','2027-01-01'], 'cinema groups by Vancouver-local dates, only the seven-day window');
check_hub(array_column($programme[0]['days']['2026-12-31'],'url')===[$nye_am['url'],$nye_pm['url']], 'each screening preserves its distinct box-office URL in order, duplicate row removed');
check_hub(suzy_yvr_cinema_programme([$park_wrong_host],'example.com',$nye_now)===[], 'untrusted host never displayed on the cinema marquee');
$next_day = suzy_yvr_events_filters(['yve_day'=>'2026-12-31','yve_period'=>'7']);
check_hub(array_column(suzy_yvr_events_filter([$nye_other,$nye_am,$nye_pm,$park_tomorrow],$next_day,$now),'id')===[$nye_am['id'],$nye_pm['id']], 'specific Vancouver date takes precedence over relative time window');
check_hub(suzy_yvr_events_filters(['yve_day'=>'2026-02-30','yve_focus'=>'anything'])['day']==='', 'invalid dates fail closed to all dates');
check_hub(suzy_yvr_events_filters(['yve_day'=>['bad']])['day']==='', 'malformed date arrays are rejected');
$archive_focus = suzy_yvr_events_filters(['yve_view'=>'archive','yve_focus'=>'grassroots','yve_day'=>'2026-12-31']);
check_hub($archive_focus['focus']==='all' && $archive_focus['day']==='', 'archive ignores upcoming-only discovery filters');
$day_groups = suzy_yvr_events_group_days([$nye_other,$nye_am,$nye_pm,$park_tomorrow]);
check_hub(array_keys($day_groups)===['2026-12-30','2026-12-31','2027-01-01'] && array_column($day_groups['2026-12-31'],'id')===[$nye_am['id'],$nye_pm['id']], 'date dividers preserve sorted event identities');
$healing = suzy_yvr_events_normalize(['title'=>'Healing Containers','start'=>$now+3600,'url'=>'https://luma.com/healing','source'=>'Sit Together Sundays YVR'],'tech');
$book = suzy_yvr_events_normalize(['title'=>'I Who Have Never Known Men By Jacqueline Harpman','start'=>$now+3600,'url'=>'https://luma.com/book','source'=>'Book organizer'],'tech');
$generic = suzy_yvr_events_normalize(['title'=>'Professional Networking Lunch','start'=>$now+3600,'url'=>'https://luma.com/lunch','source'=>'Business organizer'],'tech');
check_hub($healing['tracks']===['culture'] && $book['topics']===['culture:poetry'],'obvious social and literary listings no longer masquerade as tech');
$online_ai = array_merge($ai_games,['neighborhood'=>'online']);
$focus_fixture = [$radio,$creative,$punk,$ai_games,$healing,$book,$generic,$online_ai];
$focused = suzy_yvr_events_filter($focus_fixture,suzy_yvr_events_filters(['yve_focus'=>'grassroots']),$now);
check_hub(array_column($focused,'id')===array_column([$radio,$creative,$punk,$ai_games,$book],'id'),'grassroots discovery mixes arts and hands-on tech without generic networking or online events');
check_hub(count(suzy_yvr_events_filter($focus_fixture,suzy_yvr_events_filters([]),$now))===count($focus_fixture),'normal listings are not removed by opt-in focus');
check_hub(!suzy_yvr_events_grassroots(array_merge($punk,['time_note'=>'Sold out'])),'explicitly sold-out events not surfaced in grassroots discovery');
check_hub(suzy_yvr_events_grassroots(array_merge($generic,['topics'=>['tech:ai'],'source'=>'BC + AI Events'])),'known local community provenance can qualify a relevant event');


$vibe = suzy_yvr_events_normalize(['title'=>'Saturday Morning Vibe & Build 🌊 (Golden Horn)','start'=>fixture_time('2026-12-26 10:00'),'url'=>'https://www.meetup.com/vancouver-vibe-coders/events/317726562/?source=search','source'=>'Meetup Search'],'tech');
check_hub($vibe['neighborhood']==='cambie-village' && $vibe['end']===fixture_time('2026-12-26 12:00') && $vibe['origin']==='verified','organizer confirms Golden Horn cafe and event time');
check_hub(in_array('tech:ai',$vibe['topics'],true) && suzy_yvr_events_grassroots($vibe),'known creative AI builders included in grassroots');
$asi = suzy_yvr_events_normalize(['title'=>'ASI Existential Threat Discussion','start'=>fixture_time('2026-12-26 17:00'),'url'=>'https://www.meetup.com/vancouver-discussing-ai-safety-and-existential-risk/events/317729461/','source'=>'Meetup Search'],'tech');
check_hub($asi['neighborhood']==='other' && $asi['topics']===['tech:ai'] && $asi['end']===fixture_time('2026-12-26 19:00'),'ASI discussion correctly labelled Burnaby and AI, not security');
$yg = suzy_yvr_events_normalize(['title'=>'YG BUILD CLUB','start'=>fixture_time('2026-12-26 10:00'),'url'=>'https://luma.com/m95jkxsu','location'=>'Young Guns Studio, Vancouver','source'=>'Personal'],'tech');
check_hub($yg['tracks']===['culture'] && suzy_yvr_events_grassroots($yg),'cross-disciplinary creative build club remains discoverable without falsely labelling it software engineering');
$vibe_other = suzy_yvr_events_normalize(['title'=>'Saturday Morning Vibe & Build','start'=>fixture_time('2027-01-02 10:00'),'url'=>'https://www.meetup.com/vancouver-vibe-coders/events/317726562/','source'=>'Meetup Search'],'tech');
check_hub($vibe_other['neighborhood']==='unknown' && $vibe_other['origin']==='feed','dated event correction cannot invent later recurring information');

check_hub(suzy_yvr_events_page_size($next_day)>=50 && suzy_yvr_events_page_size(suzy_yvr_events_filters([]))===24 && suzy_yvr_events_page_size($archive_focus)===24,'day plans surface late events without shrinking archive pagination');
$green = suzy_yvr_events_normalize(['title'=>'New Years Eve at Green Auto','category'=>'indie','location'=>'Green Auto, Vancouver','start'=>fixture_time('2026-12-31 20:00'),'url'=>'https://gigpit.ca/shows/event:-WQhZTx4aFg','source'=>'Green Auto'],'culture');
$clubhouse = suzy_yvr_events_normalize(['title'=>'19:69 NYE','category'=>'electronic','location'=>'Vancouver (private location; details with organizer)','start'=>fixture_time('2026-12-31 20:00'),'end'=>fixture_time('2027-01-01 08:00'),'url'=>'https://ra.co/events/2612293','source'=>'19:69'],'culture');
$kw = suzy_yvr_events_normalize(['title'=>'DRUM N BASS NYE 2027','category'=>'electronic','location'=>'KW Studios, Vancouver','start'=>fixture_time('2026-12-31 20:00'),'url'=>'https://www.showpass.com/drum-n-bass-nye-2027/','source'=>'KW Studios'],'culture');
$audited_board = suzy_yvr_nye_board([$nye_am,$kw,$clubhouse,$green],$nye_now);
check_hub(array_column($audited_board['cards'],'venue')===['Green Auto','19:69 NYE','KW Studios','The Park Theatre'],'DIY, underground and local sound-system events lead the board');
check_hub(count(suzy_yvr_nye_board([$green,array_merge($clubhouse,['time_note'=>'Sold out'])],$nye_now)['cards'])===1,'sold-out underground occurrence stays out of featured board');
$marquee_css = file_get_contents(__DIR__ . '/../assets/css/vancouver-events.css');
check_hub(preg_match('/\\.yve \\.yve__cinema-list h4\\s*\\{[^}]*background:\\s*transparent/s',$marquee_css)===1,'cream marquee titles explicitly override dark theme heading backgrounds');


$guide_now = fixture_time('2026-12-31 16:00');
check_hub(suzy_yvr_guide_window('tonight',$guide_now)===[fixture_time('2026-12-31 17:00'),fixture_time('2027-01-01 00:00')], 'guide tonight is the actual Vancouver local after-work window at the year boundary');
check_hub(suzy_yvr_guide_window('tomorrow',$guide_now)===[fixture_time('2027-01-01 00:00'),fixture_time('2027-01-02 00:00')], 'guide tomorrow crosses into the real new year');
check_hub(suzy_yvr_guide_window('weekend',$guide_now)===[fixture_time('2027-01-02 00:00'),fixture_time('2027-01-04 00:00')], 'guide weekend is Saturday-Sunday');
check_hub(suzy_yvr_guide_window('weekend',fixture_time('2027-01-03 12:00'))===[fixture_time('2027-01-03 12:00'),fixture_time('2027-01-04 00:00')], 'guide on Sunday never suggests already started Saturday events');
check_hub(suzy_yvr_guide_choice(['yve_when'=>['bad'],'yve_mood'=>'javascript:bad'])===['mood'=>'wildcard','when'=>'tonight','explicit'=>false], 'malformed guide query values fail closed');
$guide_radio = array_merge($radio,['location'=>'DCTRL, Vancouver','neighborhood'=>'gastown','start'=>fixture_time('2026-12-31 19:00')]);
$guide_punk = array_merge($punk,['location'=>'The Cobalt, Vancouver','neighborhood'=>'chinatown','start'=>fixture_time('2026-12-31 20:00')]);
$guide_online = array_merge($guide_radio,['neighborhood'=>'online','id'=>'online-guide']);
$guide_sold = array_merge($guide_punk,['time_note'=>'Sold out','id'=>'sold-guide']);
$guide_future = array_merge($guide_punk,['start'=>fixture_time('2027-01-01 20:00'),'id'=>'tomorrow-guide']);
$guide_fixture = [$nye_am,$nye_pm,$guide_radio,$guide_punk,$guide_online,$guide_sold,$guide_future,$generic,$healing];
check_hub(array_column(suzy_yvr_guide_picks($guide_fixture,'nerd','tonight',$guide_now),'id')===[$guide_radio['id']], 'nerd mood includes hands-on local tech and excludes online and unrelated culture');
check_hub(array_column(suzy_yvr_guide_picks($guide_fixture,'film','tonight',$guide_now),'id')===[$nye_pm['id']], 'film mood preserves correct evening screening identity and excludes earlier matinee');
check_hub(array_column(suzy_yvr_guide_picks($guide_fixture,'noise','tonight',$guide_now),'id')===[$guide_punk['id']], 'noise mode excludes sold-out and wrong-date events');
check_hub(count(suzy_yvr_guide_picks([$nye_am,$nye_pm],'film','week',$guide_now-3600))===1, 'shortlist groups identical movie titles, while full listings keep showtimes');
$guide_wild = suzy_yvr_guide_picks($guide_fixture,'wildcard','tonight',$guide_now);
check_hub(count($guide_wild)===3 && count(array_intersect(array_column($guide_wild,'id'),[$guide_radio['id'],$guide_punk['id'],$nye_pm['id']]))===3, 'wildcard surfaces a diverse mix, at most three actual events');
check_hub(suzy_yvr_guide_picks($guide_fixture,'laugh','tonight',$guide_now)===[], 'empty mood stays empty rather than fabricating an event');
check_hub(!suzy_yvr_guide_calendar_open(suzy_yvr_events_filters([]),[]) && suzy_yvr_guide_calendar_open($next_day,[]) && suzy_yvr_guide_calendar_open($archive_focus,[]) && suzy_yvr_guide_calendar_open(suzy_yvr_events_filters([]),['yve_browse'=>'1']), 'landing collapsed; date, archive and explicit browse links stay open');

// Frozen reproduction of Suzy's Dec 26 00:38 Vancouver "weird / tonight" search.
$dec26_now = fixture_time('2026-12-26 00:38');
$dec26_start = fixture_time('2026-12-26 17:00');
$dec27_midnight = fixture_time('2026-12-27 00:00');
$make_weird = static fn( $id, $title, $start ) => array_merge($kw, ['id'=>$id, 'title'=>$title, 'start'=>$start, 'end'=>0, 'neighborhood'=>'strathcona']);
$at_five = $make_weird('at-five', 'Sound installation', $dec26_start);
$before_five = $make_weird('before-five', 'Early sound installation', $dec26_start-1);
$before_midnight = $make_weird('last-minute', 'Late experimental music', $dec27_midnight-1);
$at_midnight = $make_weird('midnight', 'Midnight sound art', $dec27_midnight);
$unrelated_nye = $make_weird('nye-date', 'NYE sound art', fixture_time('2026-12-31 21:00'));
$wrong_mood = array_merge($guide_punk, ['id'=>'punk-not-weird', 'start'=>$dec26_start]);
$unknown_hood = array_merge($at_five, ['id'=>'unknown-hood', 'neighborhood'=>'unknown']);
$unavailable = array_merge($at_five, ['id'=>'unavailable', 'time_note'=>'Sold out']);
$fixture = [$before_five, $at_five, $before_midnight, $at_midnight, $unrelated_nye, $wrong_mood, $unknown_hood, $unavailable];
$guide_audit = suzy_yvr_guide_search($fixture, 'weird', 'tonight', $dec26_now, 3, true);
check_hub($guide_audit['from']===$dec26_start && $guide_audit['until']===$dec27_midnight, 'Dec 26 Vancouver evening window is half-open');
check_hub($guide_audit['eligible']===2 && count($guide_audit['picks'])===2 && count(array_intersect(array_column($guide_audit['picks'],'id'),['at-five','last-minute']))===2, 'only the two starts inside tonight match');
check_hub($guide_audit['decisions']['before-five']['reason']==='before_window' && $guide_audit['decisions']['midnight']['reason']==='after_window' && $guide_audit['decisions']['nye-date']['reason']==='after_window', 'diagnostics explain exact date boundary exclusions');
check_hub($guide_audit['decisions']['punk-not-weird']['reason']==='mood_mismatch' && $guide_audit['decisions']['unknown-hood']['reason']==='location_unknown' && $guide_audit['decisions']['unavailable']['reason']==='unavailable', 'diagnostics distinguish mood, location and availability exclusions');
$no_debug = suzy_yvr_guide_search($fixture, 'weird', 'tonight', $dec26_now);
check_hub($no_debug['picks']===$guide_audit['picks'] && $no_debug['decisions']===[], 'debug cannot change recommendations and disabled trace collects no rows');
$trace = suzy_yvr_filter_trace($fixture, $guide_audit['decisions'], $guide_audit['picks'], $dec26_now, ['mode'=>'guide'], 2);
check_hub($trace['evaluated']===8 && $trace['matched']===2 && $trace['displayed']===2 && array_sum($trace['reason_counts'])===8, 'every examined listing accounted for exactly once');
check_hub($trace['rows_included']===2 && $trace['rows_omitted']===6 && array_column($trace['rows'],'selection')===['shortlisted','shortlisted'], 'bounded trace retains displayed picks first');
check_hub($trace['evaluated_at_local']==='2026-12-26T00:38:00-07:00', 'trace includes authoritative local offset and clock');
$empty_guide = suzy_yvr_guide_search([$unrelated_nye], 'weird', 'tonight', $dec26_now, 3, true);
check_hub($empty_guide['picks']===[] && $empty_guide['eligible']===0, 'no-match tonight remains empty despite relevant NYE listing');
$guide_query = ['yve_mood'=>'weird', 'yve_when'=>'tonight'];
check_hub(suzy_yvr_events_scope(suzy_yvr_events_filters($guide_query),$guide_query)==='guide', 'explicit guide isolated from calendar and seasonal boards');
check_hub(suzy_yvr_events_scope(suzy_yvr_events_filters([]),[])==='landing', 'landing retains independent discovery boards');
check_hub(suzy_yvr_events_scope($next_day,$guide_query)==='calendar' && suzy_yvr_events_scope($archive_focus,$guide_query)==='calendar', 'calendar/archive wins over stray guide params');
check_hub(suzy_yvr_filter_debug_enabled(['yve_debug'=>'1']) && !suzy_yvr_filter_debug_enabled([]) && !suzy_yvr_filter_debug_enabled(['yve_debug'=>['1']]), 'trace flag explicit and rejects array values');
$empty_hood = suzy_yvr_events_filters(['yve_day'=>'2026-12-26','yve_hood'=>'gastown','yve_q'=>'Sound']);
$calendar_trace = [];
$calendar_match = suzy_yvr_events_filter($fixture,$empty_hood,$dec26_now,$calendar_trace);
check_hub($calendar_match===[] && $calendar_trace['nye-date']['reason']==='day_mismatch' && $calendar_trace['at-five']['reason']==='neighbourhood_mismatch','empty neighbourhood does not broaden across neighbourhoods or dates');
$selected_zones = suzy_yvr_selected_neighbourhoods(suzy_yvr_neighborhoods(),['all'=>2,'strathcona'=>2],'gastown');
check_hub(isset($selected_zones['gastown']) && !isset($selected_zones['kitsilano']), 'selected zero-count hood remains visible');
$ctx = suzy_yvr_calendar_trace_context($empty_hood,$dec26_now,1,1);
check_hub(!isset($ctx['q']) && $ctx['query_bytes']===5 && $ctx['from_local']==='2026-12-26T00:00:00-07:00' && $ctx['until_exclusive_local']==='2026-12-27T00:00:00-07:00', 'calendar trace provides normalized dates but not raw free text');
$text_decisions = [];
$text_filter = suzy_yvr_events_filters(['yve_day'=>'2026-12-26','yve_q'=>'installation']);
$text_matches = suzy_yvr_events_filter($fixture,$text_filter,$dec26_now,$text_decisions);
check_hub(count($text_matches)===4 && $text_decisions['last-minute']['reason']==='text_no_match', 'text search uses actual predicate');
$multi = suzy_yvr_guide_search([$nye_am,$nye_pm],'film','week',$guide_now-3600,3,true);
check_hub($multi['eligible']===2 && count($multi['picks'])===1 && count(array_filter($multi['decisions'], static fn($d)=>$d['selection']==='duplicate_title'))===1, 'trace distinguishes matching duplicate showtime from exclusions');

// Live Dec 26 QA found semantic contamination via shared arts/jams tags.
$comedy_open_mic = suzy_yvr_events_normalize(['title'=>'Open Mic','category'=>'comedy','location'=>'Little Mountain Gallery, 110 Water St, Vancouver','start'=>fixture_time('2026-12-30 21:30'),'url'=>'https://example.com/comedy'], 'culture');
$standup = suzy_yvr_events_normalize(['title'=>'Sunday Night Stand-Up Comedy Showcase','category'=>'comedy','location'=>'Gastown','start'=>fixture_time('2026-12-27 20:30'),'url'=>'https://example.com/standup'], 'culture');
$lobe = suzy_yvr_events_normalize(['title'=>'4Directions Lobe Fundraiser','category'=>'music-tech','location'=>'Lobe, Vancouver','start'=>fixture_time('2026-12-30 18:30'),'url'=>'https://example.com/lobe'], 'culture');
$ceremony = suzy_yvr_events_normalize(['title'=>"Emergence - New Year's Ceremony",'category'=>'arts','location'=>'Vancouver','time_note'=>'Alcohol-free dance and sound bath','start'=>fixture_time('2026-12-31 18:00'),'url'=>'https://example.com/emergence'], 'culture');
$folk = suzy_yvr_events_normalize(['title'=>'Acoustic evening','category'=>'acoustic','location'=>'Vancouver','start'=>fixture_time('2026-12-26 19:00'),'url'=>'https://example.com/folk'], 'culture');
$actual_qa_fixture = [$comedy_open_mic,$standup,$lobe,$ceremony,$kw,$nye_pm,$folk];
$weird = suzy_yvr_guide_search($actual_qa_fixture,'weird','week',$dec26_now,3,true);
check_hub($weird['eligible']===3 && $weird['picks'][0]['id']===$lobe['id'], 'weird prioritizes sound art and accepts explicitly unusual arts events');
check_hub($weird['decisions'][$comedy_open_mic['id']]['reason']==='comedy_not_weird' && $weird['decisions'][$standup['id']]['reason']==='comedy_not_weird', 'ordinary comedy is not experimental art');
$noise = suzy_yvr_guide_search($actual_qa_fixture,'noise','week',$dec26_now,3,true);
check_hub($noise['decisions'][$comedy_open_mic['id']]['reason']==='comedy_not_music', 'comedy open mic is not a music gig');
$quiet = suzy_yvr_guide_search($actual_qa_fixture,'quiet','week',$dec26_now,3,true);
check_hub($quiet['eligible']===1 && $quiet['picks'][0]['id']===$folk['id'], 'quiet matches acoustic not ordinary blockbuster cinema');
check_hub(suzy_yvr_guide_window('today',$dec26_now)===[$dec26_now,$dec27_midnight], 'today covers remaining local calendar day, including daytime');
check_hub(suzy_yvr_guide_window('today',fixture_time('2026-12-31 20:00'))===[fixture_time('2026-12-31 20:00'),fixture_time('2027-01-01 00:00')], 'today crosses year correctly');
$today = suzy_yvr_guide_search([$before_five,$at_five,$at_midnight],'weird','today',$dec26_now,1,true);
check_hub($today['eligible']===2 && count($today['picks'])===1 && count($today['remaining'])===1 && $today['remaining'][0]['id']!==$today['picks'][0]['id'], 'exactly all same-window alternatives remain reachable');
check_hub(count($multi['remaining'])===1 && $multi['remaining'][0]['id']!==$multi['picks'][0]['id'], 'alternate showtimes stay reachable without duplicated featured cards');
foreach (array_keys(suzy_yvr_guide_moods()) as $qa_mood) {
    foreach (array_keys(suzy_yvr_guide_windows()) as $qa_when) {
        $qa = suzy_yvr_guide_search($actual_qa_fixture,$qa_mood,$qa_when,$dec26_now,3,true);
        $all = array_merge($qa['picks'],$qa['remaining']);
        check_hub(count($all)===$qa['eligible'] && count(array_unique(array_column($all,'id')))===count($all), 'all matches reachable once: '.$qa_mood.'/'.$qa_when);
        check_hub(count(array_filter($all, static fn($e)=>$e['start'] < $qa['from'] || $e['start'] >= $qa['until']))===0, 'all visible matches respect date bounds: '.$qa_mood.'/'.$qa_when);
    }
}

// Official hockey fixtures: representative public schema, frozen at Dec 26, 2026.
$nhl_home = [
    'id'=>2026020625, 'gameType'=>2, 'gameDate'=>'2026-12-28',
    'venue'=>['default'=>'Rogers Arena'], 'neutralSite'=>false,
    'startTimeUTC'=>'2026-12-29T02:30:00Z', 'gameState'=>'FUT', 'gameScheduleState'=>'OK',
    'homeTeam'=>['abbrev'=>'VAN'],
    'awayTeam'=>['abbrev'=>'LAK','placeName'=>['default'=>'Los Angeles'],'commonName'=>['default'=>'Kings']],
    'gameCenterLink'=>'/gamecenter/lak-vs-van/2026/12/28/2026020625',
];
$nhl_games = [
    $nhl_home, $nhl_home,
    array_replace($nhl_home,['id'=>2,'homeTeam'=>['abbrev'=>'CGY']]),
    array_replace($nhl_home,['id'=>3,'venue'=>['default'=>'Rogers Place']]),
    array_replace($nhl_home,['id'=>4,'neutralSite'=>true]),
    array_replace($nhl_home,['id'=>5,'gameScheduleState'=>'PPD']),
    array_replace($nhl_home,['id'=>6,'gameState'=>'FINAL']),
    array_replace($nhl_home,['id'=>7,'startTimeUTC'=>'2026-12-29T00:00:00']),
    array_replace($nhl_home,['id'=>8,'gameDate'=>'2026-12-29']),
];
$canucks_raw = suzy_yvr_hockey_parse_nhl(json_encode(['currentSeason'=>20262027,'games'=>$nhl_games]));
check_hub(count($canucks_raw)===1, 'NHL excludes away, nonlocal, neutral, postponed, final, invalid UTC, wrong local date and duplicate IDs');
check_hub($canucks_raw[0]['start']===fixture_time('2026-12-28 19:30'), 'UTC NHL puck drop maps to correct Vancouver date and time');
check_hub($canucks_raw[0]['url']==='https://www.nhl.com/gamecenter/lak-vs-van/2026/12/28/2026020625', 'NHL official game link');
check_hub(null===suzy_yvr_hockey_parse_nhl('broken') && []===suzy_yvr_hockey_parse_nhl('{"currentSeason":20262027,"games":[]}'), 'invalid feed distinguished from empty schedule');
check_hub(null===suzy_yvr_hockey_utc('2027-02-30T00:00:00Z'), 'invalid date rejected');
$pwhl_game = [
    'game_id'=>'405','title'=>'New York @ Vancouver - 2027-01-02','date_played'=>'2027-01-03T00:00:00Z',
    'venue_name'=>'Pacific Coliseum | Vancouver, BC','game_status'=>'7:00 p.m. ET',
    'home_team'=>['home_team_name'=>'VANCOUVER GOLDENEYES'],
    'visiting_team'=>['visiting_team_name'=>'NEW YORK SIRENS'],
];
$pwhl_games = [
    $pwhl_game, $pwhl_game,
    array_replace($pwhl_game,['game_id'=>'406','venue_name'=>'Rogers Place | Edmonton, AB']),
    array_replace($pwhl_game,['game_id'=>'407','home_team'=>['home_team_name'=>'TORONTO SCEPTRES']]),
    array_replace($pwhl_game,['game_id'=>'408','game_status'=>'TBA']),
    array_replace($pwhl_game,['game_id'=>'409','game_status'=>'Postponed']),
    array_replace($pwhl_game,['game_id'=>'410','game_status'=>'Final']),
    array_replace($pwhl_game,['game_id'=>'411','title'=>'New York @ Vancouver - 2027-01-03']),
];
$pwhl_page = '<script id="vike_pageContext" type="application/json">' . json_encode(['props'=>['pageData'=>['content'=>[['schedule_block'=>['schedule'=>[['games'=>$pwhl_games]]]]]]]]) . '</script>';
$goldeneyes_raw = suzy_yvr_hockey_parse_pwhl($pwhl_page);
check_hub(count($goldeneyes_raw)===1, 'PWHL rejects away, Takeover Tour, TBA placeholder, postponed, final and inconsistent local dates');
check_hub($goldeneyes_raw[0]['start']===fixture_time('2027-01-02 17:00'), 'PWHL uses UTC not inconsistent ET label or placeholder');
check_hub($goldeneyes_raw[0]['url']==='https://www.thepwhl.com/en/stats/game-center/405', 'PWHL game center link');
check_hub(null===suzy_yvr_hockey_parse_pwhl('<html>Blocked</html>'), 'missing schedule payload is not a successful empty feed');
$games = suzy_yvr_events_merge([],[],array_merge($canucks_raw,$goldeneyes_raw));
check_hub(count($games)===2 && $games[0]['tracks']===['sports'] && $games[0]['topics']===['sports:hockey','sports:canucks'], 'hockey has distinct normalized scene and team facets');
check_hub($games[0]['neighborhood']==='downtown' && $games[1]['neighborhood']==='hastings-sunrise', 'both local arenas map to actual discovery neighbourhoods');
$duplicate_hockey = suzy_yvr_events_merge([], [array_merge($canucks_raw[0],['category'=>'arts','source'=>'Generic listing'])], $canucks_raw);
check_hub(count($duplicate_hockey)===1 && $duplicate_hockey[0]['tracks']===['sports'] && $duplicate_hockey[0]['source']==='NHL / Vancouver Canucks', 'official sports record replaces exact wrong-scene duplicate');
check_hub($games[0]['end']===0 && $games[1]['end']===0, 'no invented end times');
$hockey_now = fixture_time('2026-12-26 08:00');
$hockey_mix = array_merge($games,[$guide_punk]);
check_hub(count(suzy_yvr_events_filter($hockey_mix,suzy_yvr_events_filters(['yve_track'=>'sports']),$hockey_now))===2, 'sports scene finds both teams');
check_hub(count(suzy_yvr_events_filter($hockey_mix,suzy_yvr_events_filters(['yve_topic'=>'sports:goldeneyes']),$hockey_now))===1, 'Goldeneyes facet independent of scene filter');
check_hub(count(suzy_yvr_events_filter($games,suzy_yvr_events_filters(['yve_day'=>'2026-12-28']),$hockey_now))===1, 'date query returns only actual home game date');
check_hub(count(suzy_yvr_events_filter($games,suzy_yvr_events_filters(['yve_focus'=>'grassroots']),$hockey_now))===0, 'professional games do not masquerade as grassroots');
check_hub(suzy_yvr_guide_search($hockey_mix,'hockey','tonight',$hockey_now,3,true)['eligible']===0, 'no home game tonight; no future leakage');
$hockey_week = suzy_yvr_guide_search($hockey_mix,'hockey','week',$hockey_now,3,true);
check_hub($hockey_week['eligible']===1 && $hockey_week['picks'][0]['id']===$games[0]['id'], 'hockey week returns only in-window home game');
check_hub(suzy_yvr_guide_search($games,'noise','week',$hockey_now,3,true)['eligible']===0, 'sports are not music picks');
check_hub(suzy_yvr_guide_search($games,'wildcard','week',$hockey_now,3,true)['eligible']===1, 'wildcard may include hockey without changing grassroots classification');

echo "Passed $tests unified Vancouver Events tests.\n";


