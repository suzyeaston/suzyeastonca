<?php
// WordPress-free regression checks. Run: php tests/VancouverMusicCultureTest.php
define( 'ABSPATH', __DIR__ );
define( 'DAY_IN_SECONDS', 86400 );
define( 'HOUR_IN_SECONDS', 3600 );
define( 'MINUTE_IN_SECONDS', 60 );
$GLOBALS['options'] = [];
$GLOBALS['transients'] = [];
$GLOBALS['http_calls'] = [];
$GLOBALS['scheduled'] = [];
function add_action(...$args) { $GLOBALS['actions'][] = $args[0]; }
function add_filter(...$args) { $GLOBALS['filters'][] = $args[0]; }
function wp_parse_url($u, $component=-1) { return parse_url($u, $component); }
function wp_date($fmt,$ts,$tz=null) { return (new DateTimeImmutable('@'.$ts))->setTimezone($tz ?: new DateTimeZone('UTC'))->format($fmt); }
function get_option($key,$fallback=false) {
    if ($key === 'time_format') return 'g:i a';
    return $GLOBALS['options'][$key] ?? $fallback;
}
function update_option($key,$value,$autoload=null) { $GLOBALS['options'][$key] = $value; $GLOBALS['autoload'][$key] = $autoload; return true; }
function get_transient($key) { return $GLOBALS['transients'][$key] ?? false; }
function set_transient($key,$val,$duration) { $GLOBALS['transients'][$key]=$val; return true; }
function is_wp_error($v) { return false; }
function is_admin() { return $GLOBALS['is_admin'] ?? false; }
function home_url($path='') { return 'https://www.suzyeaston.ca' . $path; }
function wp_next_scheduled($event) { return $GLOBALS['scheduled'][$event] ?? false; }
function wp_schedule_event($time,$recurrence,$event) { $GLOBALS['scheduled'][$event] = $time; $GLOBALS['recurrence'] = $recurrence; return true; }
function get_template_directory() { return dirname(__DIR__); }
function get_template_directory_uri() { return 'https://www.suzyeaston.ca/wp-content/themes/suzysmusic'; }
function status_header($status) { $GLOBALS['status'] = $status; }
function wp_enqueue_style(...$args) { $GLOBALS['styles'][] = $args[0]; }
class WP_Query { public $is_404 = true; }
function suzy_fetch_vancouver_tech_events_from_html_luma(...$args) {
    return ['events'=>[
        ['title'=>'Music & sound art listening lab','start'=>strtotime('2026-11-26T02:00:00Z'),'url'=>'https://luma.com/MusicalSound','location'=>'Vancouver, Canada','source'=>'Luma'],
        ['title'=>'Enterprise cloud conference','start'=>strtotime('2026-11-26T02:00:00Z'),'url'=>'https://luma.com/Cloud123','location'=>'Vancouver, Canada','source'=>'Luma'],
        ['title'=>'Music festival elsewhere','start'=>strtotime('2026-11-26T02:00:00Z'),'url'=>'https://luma.com/Elsewhere123','location'=>'Seattle','source'=>'Luma'],
    ]];
}
function wp_remote_get($url,$opts=[]) {
    $GLOBALS['http_calls'][] = $url;
    if (str_contains($url,'8east.ca')) {
        if (str_contains($url,'ical=1')) {
            return ['code'=>200,'body'=>"BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:8EAST Improvisation Workshop\r\nDTSTART;TZID=America/Vancouver:20261122T140000\r\nURL:https://www.8east.ca/event/improv-workshop/\r\nEND:VEVENT\r\nEND:VCALENDAR"];
        }
        if (!empty($GLOBALS['8east_block_json'])) {
            return ['code'=>403,'body'=>'REST temporarily blocked'];
        }
        return ['code'=>200,'body'=>json_encode(['events'=>[
            ['title'=>'Free Improvisation Jam','url'=>'https://www.8east.ca/event/free-improv-jam/','start_date'=>'2026-11-19 19:00:00','end_date'=>'2026-11-19 22:00:00','venue'=>['venue'=>'8EAST','city'=>'Vancouver']],
            ['title'=>'Private off-city show','url'=>'https://www.8east.ca/event/elsewhere/','start_date'=>'2026-11-20 18:00:00','venue'=>['venue'=>'Elsewhere','city'=>'Surrey']]
        ]])];
    }
    if (str_contains($url,'roundhouse.ca')) {
        return ['code'=>403,'body'=>'blocked'];
    }
    if (str_contains($url,'squarespace')) {
        return ['code'=>200,'body'=>json_encode(['items'=>[[
            'title'=>'Modular Spatial Audio Lab','startDate'=>strtotime('2026-11-27T02:00:00Z')*1000,
            'endDate'=>strtotime('2026-11-27T04:00:00Z')*1000,
            'urlId'=>'modular-spatial-audio-lab'
        ]]])];
    }
    if (str_contains($url,'upstartandcrow.com')) {
        if (str_contains($url,'ical=1')) {
            return ['code'=>200,'body'=>"BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nSUMMARY:Poetry Salon and Artist Talk\r\nDTSTART;TZID=America/Vancouver:20261128T190000\r\nDTEND;TZID=America/Vancouver:20261128T210000\r\nLOCATION:Upstart & Crow\, Vancouver\r\nURL:https://upstartandcrow.com/event/poetry-salon/\r\nEND:VEVENT\r\nEND:VCALENDAR"];
        }
        return ['code'=>403,'body'=>'REST blocked'];
    }
    if (str_contains($url,'redgate.tv')) {
        return ['code'=>200,'body'=>'<html><body><main><a href="https://www.paypal.com">Sunday November 15th: EVIL SUMMER CAMP $15 Doors at 8 PM (film screening)</a><a href="https://www.paypal.com">Friday November 13th: GOLERS $15 advance Doors at 8 PM</a><a>Thursday November 12th: UNTITLED SHOW no confirmed time</a></main></body></html>'];
    }
    if (str_contains($url,'rhythmchanges.ca')) {
        return ['code'=>200,'body'=>'<html><body><h4>Saturday, November 14</h4><ul><li>8:00 PM - Frankie\'s, Thomas Marriott Quartet ($28)</li><li>9:30 PM - Tyrant Studios, Dark Matter Machine ($20)</li><li>9:00 PM - Surrey Venue, Out-of-town show ($20)</li></ul><h4>Sunday, November 15</h4><ul><li>2:00 PM - 8EAST, Improvised Music Jam (by donation)</li></ul></body></html>'];
    }
    if (str_contains($url,'quockerwodger.ca')) {
        return ['code'=>200,'body'=>"BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:Local Guitar Bands\r\nCATEGORIES:Indie Rock\r\nDTSTART:20261205T030000Z\r\nLOCATION:Green Auto\r\nURL:https://quockerwodger.ca/shows/example/\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:Out of city Punk\r\nDTSTART:20261205T030000Z\r\nLOCATION:Unknown Hall\, Victoria\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:Unknown venue\r\nDTSTART:20261205T030000Z\r\nLOCATION:Unknown Hall\r\nEND:VEVENT\r\nEND:VCALENDAR"];
    }
    if (str_contains($url,'humanitix.com/host/') || str_contains($url,'humanitix.com/us/events/')) {
        return ['code'=>200,'body'=>'<a href="https://events.humanitix.com/local-folk-show?ref=1">Folk</a><a href="https://events.humanitix.com/local-folk-show">Duplicate</a><a href="https://events.humanitix.com/elsewhere-show">Elsewhere</a><a href="https://evil.example/steal">Bad</a><a href="https://events.humanitix.com/local-folk-show/tickets">Tickets</a>'];
    }
    if (str_contains($url,'events.humanitix.com/')) {
        $node = ['@type'=>'MusicEvent','name'=>'Fixture Folk Concert','startDate'=>'2026-12-15T19:30:00-07:00','endDate'=>'2026-12-15T22:00:00-07:00','location'=>['name'=>'Gallery @ Artech','address'=>['streetAddress'=>'336 E 1st Ave','addressLocality'=>str_contains($url,'elsewhere')?'North Vancouver':'Vancouver','addressRegion'=>'BC','addressCountry'=>'CA']]];
        return ['code'=>200,'body'=>'<script type="application/ld+json">'.json_encode(['@graph'=>[$node]]).'</script>'];
    }
    return ['code'=>404,'body'=>'not found'];
}
function wp_remote_retrieve_response_code($r) { return $r['code']; }
function wp_remote_retrieve_body($r) { return $r['body']; }
require_once __DIR__ . '/../inc/vancouver-music-culture.php';
$checks=0;
function check_vmc($good,$message) {
    global $checks;
    if (!$good) { fwrite(STDERR,"FAILED: $message\n"); exit(1); }
    ++$checks;
}
check_vmc( count(suzy_vmc_sources()) === 15, 'fifteen configured automatic sources including Beaumont, comedy and cinema' );
check_vmc( count(suzy_vmc_directory()) >= 10, 'organizer directory spans more than one ecosystem' );
$directory = suzy_vmc_directory();
$groups = suzy_vmc_directory_groups();
check_vmc(count($directory) === 49, '49 source-checked venues and cultural calendars');
check_vmc(count($groups) === 8, 'venues grouped into eight readable cultural scenes');
check_vmc(count(array_unique(array_column($directory, 'url'))) === count($directory), 'one distinct link per venue or organizer');
foreach ($directory as $entry) {
    check_vmc(isset($groups[$entry['group']]), 'directory entry belongs to a known group');
    check_vmc(str_starts_with($entry['url'], 'https://'), 'directory link is HTTPS');
}
$labels = implode(' ', array_column($directory, 'label'));
foreach (['Green Auto', 'Red Gate', 'Tyrant Studios', 'VIVO Media Arts', 'UNIT/PITT', 'Upstart & Crow', 'Poetry House', 'Rhythm Changes'] as $needle) {
    check_vmc(str_contains($labels, $needle), 'missing scene-space discovered: ' . $needle);
}
check_vmc(!str_contains($labels, 'Massy Arts'), 'permanently closed gallery not promoted as active');
check_vmc(!in_array('https://massyarts.com/', array_column($directory, 'url'), true), 'closed venue has no misleading link');

$seeds = suzy_vmc_verified_events();
check_vmc( count($seeds) >= 12, 'verified dated safety net includes music and culture' );
check_vmc(in_array('Dead Peasant: Lisa Baldissera in conversation', array_column($seeds, 'title'), true), 'Upstart & Crow book-launch verified listing added');
check_vmc(in_array('Radio Discord: Gregor Craigie book launch', array_column($seeds, 'title'), true), 'Upstart & Crow Dec 1 verified listing added');

$seedcats = array_column($seeds,'category');
foreach (['music-tech','poetry','ideas','experimental','arts'] as $category) {
    check_vmc(in_array($category,$seedcats,true),'verified events include '.$category);
}
check_vmc(suzy_vmc_at('2026-11-18 18:00') === strtotime('2026-11-19T01:00:00Z'),'Vancouver November UTC-7');
check_vmc(suzy_vmc_tz(strtotime('2025-12-01T02:00:00Z'))->getName() === 'America/Vancouver','older dates keep historical PST');
check_vmc(suzy_vmc_infer_category('4D Sound and Modular Synths') === 'music-tech','music tech classifier');
check_vmc(suzy_vmc_infer_category('A Poet Reads New Works') === 'poetry','poetry classifier');
check_vmc(suzy_vmc_infer_category('Philosophy Discussion') === 'ideas','philosophy classifier');
// Live QA regressions: cached records are corrected at read time.
$music_audit = [
    [ 'Kingfisher Bluez Christmas Party - ALL AGES MATINEE at Commodore Ballroom', 'Commodore Ballroom', 'Quockerwodger Media (independent listings)', 'arts', 'indie' ],
    [ 'Kingfisher Bluez Christmas Party - 19+ EVENING SHOW at Commodore Ballroom', 'Commodore Ballroom', 'Quockerwodger Media (independent listings)', 'arts', 'indie' ],
    [ 'Ikuko May Quartet w/ Andrew Skepasts, Steve Lloyd Smith, & Buff Allen', '2nd Floor Gastown', 'Rhythm Changes (secondary jazz listing)', 'arts', 'jazz' ],
    [ 'JP Carter’s Fringe Bananas', '8EAST', '8EAST / NOW Society', 'arts', 'experimental' ],
    [ 'Meredith Louise w/ Madeleine Elkins, Elias Cerpa, Marcus Abramzik, & Arthur Delahooke', 'Guilt & Co.', 'Rhythm Changes (secondary jazz listing)', 'arts', 'jazz' ],
    [ 'UNKLE at Hollywood Theatre', 'Hollywood Theatre', 'Quockerwodger Media (independent listings)', 'arts', 'electronic' ],
    [ 'Tiny Habits at Vogue Theatre', 'Vogue Theatre', 'Quockerwodger Media (independent listings)', 'arts', 'indie' ],
    [ 'HOUSE PARTY RAVE at The Pearl', 'The Pearl', 'Quockerwodger Media (independent listings)', 'arts', 'electronic' ],
    [ 'Steph Tolev at Vogue Theatre', 'Vogue Theatre', 'Quockerwodger Media (independent listings)', 'arts', 'comedy' ],
    [ 'Gianmarco Soresi at Vogue Theatre', 'Vogue Theatre', 'Quockerwodger Media (independent listings)', 'arts', 'comedy' ],
    [ 'Film Screening at Hollywood Theatre', 'Hollywood Theatre', 'Quockerwodger Media (independent listings)', 'music', 'film' ],
    [ 'Beetle Pinning Workshop', 'Lobe', 'Lobe / spatial sound', 'music-tech', 'arts' ],
    [ 'Pet Photos with Santa', 'Roundhouse', 'Roundhouse Arts', 'arts', 'arts' ],
    [ 'Open Mic Night', 'Local room', 'Local organizer', 'arts', 'jams' ],
];
foreach ( $music_audit as [$title, $location, $source, $category, $expected] ) {
    $record = suzy_vmc_normalize(compact('title','location','source','category') + ['url'=>'https://example.com/show', 'start'=>suzy_vmc_at('2026-12-13 18:00')]);
    check_vmc($record['category'] === $expected, 'cached classification: ' . $title);
    check_vmc(suzy_vmc_normalize($record)['category'] === $expected, 'classification idempotent: ' . $title);
}
check_vmc(suzy_vmc_infer_category('Christmas Party', 'music') === 'music', 'party is not art substring');
check_vmc(suzy_vmc_infer_category('JP Carter', 'experimental') === 'experimental', 'artist surname does not match art substring');
check_vmc(suzy_vmc_infer_category('A Reading from an Author') === 'poetry', 'literature preserved');
check_vmc(suzy_vmc_matches_category(['category'=>'indie'], 'music'), 'legacy music filter includes indie');
check_vmc(suzy_vmc_matches_category(['category'=>'electronic'], 'music'), 'legacy music filter includes electronic');
check_vmc(suzy_vmc_matches_category(['category'=>'jams'], 'music'), 'legacy music filter includes jams');
check_vmc(!suzy_vmc_matches_category(['category'=>'arts'], 'music'), 'legacy music filter excludes nonmusical art');
check_vmc(!suzy_vmc_matches_category(['category'=>'experimental','title'=>'Improvisation Workshop'], 'music'), 'workshop is not automatically a live concert');
$duplicate = ['source'=>'Quockerwodger Media (independent listings)', 'location'=>'Rickshaw Theatre', 'category'=>'arts', 'url'=>'https://example.com/keithmas'];
$keithmas = suzy_vmc_dedupe(array_merge([
    $duplicate + ['title'=>'Keithmas XVII - A Food Bank Fundrager at Rickshaw Theatre','start'=>suzy_vmc_at('2026-12-12 19:00')],
    $duplicate + ['title'=>'Keithmas XVII - A Foodbank Fundrager at Rickshaw Theatre','start'=>suzy_vmc_at('2026-12-12 20:00')],
], array_values(array_filter($seeds, static fn($e) => str_starts_with($e['title'], 'Keithmas XVII')))));
check_vmc(count($keithmas) === 1 && $keithmas[0]['origin'] === 'verified' && $keithmas[0]['start'] === suzy_vmc_at('2026-12-12 19:00'), 'confirmed Keithmas doors and show time collapse to one official event');
$indie_seed = array_values(array_filter($seeds, static fn($e) => $e['title'] === 'Indie Sleaze Night'))[0];
$secondary_indie = ['title'=>'Indie Sleaze Night at Rickshaw Theatre','start'=>$indie_seed['start'],'url'=>'https://example.com/indie','source'=>'Quockerwodger Media','location'=>'Rickshaw Theatre','category'=>'indie'];
$indie_once = suzy_vmc_dedupe([$secondary_indie, $indie_seed]);
check_vmc(count($indie_once) === 1 && $indie_once[0]['origin'] === 'verified', 'venue suffix alias merges with verified listing at same room and time');
$separate_set = array_merge($secondary_indie, ['start'=>$indie_seed['start']+3600]);
check_vmc(count(suzy_vmc_dedupe([$indie_seed, $separate_set])) === 2,'different times never dedupe by generic venue suffix');
$willi = array_values(array_filter($seeds, static fn($e) => $e['title'] === 'Willi Carlisle'))[0];
$willi_secondary = ['title'=>'Willi Carlisle at The Pearl','url'=>'https://example.com/willi','location'=>'The Pearl','source'=>'Quockerwodger Media','category'=>'music'];
$once = suzy_vmc_dedupe([$willi_secondary + ['start'=>$willi['start']], $willi_secondary + ['start'=>$willi['start']+3600], $willi]);
check_vmc(count($once) === 1 && $once[0]['time_note'] === 'Doors 7 PM; show 8 PM; with Amelia Day', 'venue-confirmed doors and set time become one listing');
$fringe = ['start'=>suzy_vmc_at('2026-12-11 20:00'), 'category'=>'music'];
$fringe_once = suzy_vmc_dedupe([
    $fringe + ['title'=>'Fringe Bananas: JP Carter / Tyson Naylor / Russell Sholberg / Jesus Caballero','url'=>'https://rhythmchanges.ca/gig-list-vancouver/','location'=>'8EAST, Vancouver','source'=>'Rhythm Changes'],
    $fringe + ['title'=>'JP Carter’s Fringe Bananas','url'=>'https://www.8east.ca/event/fringe-bananas/','location'=>'8EAST','source'=>'8EAST / NOW Society'],
]);
check_vmc(count($fringe_once) === 1 && $fringe_once[0]['source'] === '8EAST / NOW Society', 'verified lineup alias uses organizer rather than secondary gig listing');
check_vmc(suzy_vmc_record_category(['title'=>'Jazz jam with host Gordy Li','source'=>'Rhythm Changes','category'=>'music']) === 'jams', 'jazz jam enters legacy open mics and jams');
$admiral = suzy_vmc_normalize(['title'=>'Gabriel Mark Hasselbach','start'=>suzy_vmc_at('2026-12-13 17:00'),'url'=>'https://rhythmchanges.ca/gig-list-vancouver/','location'=>'Admiral Pub, Vancouver','source'=>'Rhythm Changes','category'=>'music']);
check_vmc(str_contains($admiral['location'], 'Burnaby'), 'Admiral Pub correctly identifies actual city');
$kingfisher = suzy_vmc_dedupe([
    ['title'=>'Kingfisher Bluez Christmas Party - ALL AGES MATINEE at Commodore Ballroom','start'=>suzy_vmc_at('2026-12-13 13:00'),'url'=>'https://example.com/matinee','source'=>'Quockerwodger Media','location'=>'Commodore Ballroom','category'=>'arts'],
    ['title'=>'Kingfisher Bluez Christmas Party - 19+ EVENING SHOW at Commodore Ballroom','start'=>suzy_vmc_at('2026-12-13 18:00'),'url'=>'https://example.com/evening','source'=>'Quockerwodger Media','location'=>'Commodore Ballroom','category'=>'arts'],
]);
check_vmc(count($kingfisher) === 2 && array_column($kingfisher,'category') === ['indie','indie'], 'two distinct Kingfisher performances stay separate and correctly categorized');
check_vmc(count(array_filter($seeds, static fn($e) => $e['title'] === 'PISS' && $e['category'] === 'punk')) === 3, 'three venue-confirmed punk shows remain separate');
check_vmc(count(array_filter($seeds, static fn($e) => $e['title'] === 'Wolves in The Throne Room' && $e['category'] === 'metal')) === 1, 'venue-confirmed metal listing captured');
check_vmc(suzy_vmc_normalize(['title'=>'Bad','url'=>'javascript:alert(1)','start'=>time()]) === null,'reject dangerous URLs');
check_vmc(suzy_vmc_normalize(['title'=>'No start','url'=>'https://example.com/event']) === null,'reject missing times');
$fixture = suzy_vmc_sources()[0];
$tribe = suzy_vmc_parse_tribe(json_decode(wp_remote_get($fixture['endpoint'])['body'],true),$fixture);
check_vmc(count($tribe) === 1,'skip out of town Tribe items');
$monthly = suzy_vmc_parse_squarespace(['items'=>[['title'=>'4DSOUND Workshop','startDate'=>strtotime('2026-11-24T01:00:00Z')*1000,'urlId'=>'4dsound-workshop']]],suzy_vmc_sources()[2]);
check_vmc(count($monthly) === 1 && $monthly[0]['start'] === strtotime('2026-11-24T01:00:00Z'),'convert Squarespace ms timestamps');
check_vmc(str_starts_with($monthly[0]['url'],'https://roadrunner-red-yde9.squarespace.com/new-events/'),'Squarespace detail URL constrained to organizer host');

$ical_body = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nSUMMARY:Free Improvisation Night\r\nDTSTART;TZID=America/Vancouver:20261119T190000\r\nDTEND;TZID=America/Vancouver:20261119T210000\r\nLOCATION:8EAST\, Vancouver\r\nURL:https://www.8east.ca/event/improv/\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:Cancelled Show\r\nSTATUS:CANCELLED\r\nDTSTART:20261120T020000Z\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:All Day Placeholder\r\nDTSTART;VALUE=DATE:20261122\r\nEND:VEVENT\r\nEND:VCALENDAR";
$ical = suzy_vmc_parse_ical($ical_body, $fixture);
check_vmc(count($ical) === 1,'iCalendar parser rejects cancelled and untimed all-day entries');
check_vmc($ical[0]['start'] === strtotime('2026-11-20T02:00:00Z'),'iCalendar timezone conversion is Vancouver-correct');
check_vmc($ical[0]['location'] === '8EAST, Vancouver','iCalendar escaped venue separator decoded');
check_vmc(suzy_vmc_ical_timestamp('DTSTART;VALUE=DATE-TIME', '20261119T190000') === strtotime('2026-11-20T02:00:00Z'),'DATE-TIME is not mistaken for untimed DATE');
check_vmc(suzy_vmc_ical_timestamp('DTSTART;VALUE=DATE', '20261119') === 0,'all-day date has no invented start hour');
$redgate = suzy_vmc_sources()[5];
$redgate_mock = wp_remote_get($redgate['endpoint'])['body'];
$redgate_parsed = suzy_vmc_parse_redgate_html($redgate_mock, $redgate, suzy_vmc_at('2026-11-14 12:00'));
check_vmc(count($redgate_parsed) === 2,'Red Gate tickets parser imports two timed organizer listings');
check_vmc(in_array('GOLERS', array_column($redgate_parsed,'title'), true),'Red Gate show name extracted without PayPal ticket content');
check_vmc(str_contains($redgate_parsed[0]['time_note'], 'show time unconfirmed'),'doors time is labelled, not misrepresented as performance start');
check_vmc(suzy_vmc_yearless_date('Friday', 'November', 13, suzy_vmc_at('2026-11-14 12:00')) === '2026-11-13', 'yearless dates only resolve with a matching weekday near crawl');
check_vmc(suzy_vmc_yearless_date('Saturday', 'November', 13, suzy_vmc_at('2026-11-14 12:00')) === '', 'weekday mismatch cannot create a future event');
$jazz = suzy_vmc_sources()[6];
$jazz_parsed = suzy_vmc_parse_jazz_html(wp_remote_get($jazz['endpoint'])['body'], $jazz, suzy_vmc_at('2026-11-14 12:00'));
check_vmc(count($jazz_parsed) === 3,'Vancouver jazz parser selects three known city rooms, not Surrey');
check_vmc(in_array('Tyrant Studios, Vancouver', array_column($jazz_parsed, 'location'), true),'Tyrant Studios included from secondary jazz source');
check_vmc(in_array('Frankie\'s, Vancouver', array_column($jazz_parsed, 'location'), true),'Frankies included from secondary jazz source');
check_vmc(count(suzy_vmc_dedupe([
    ['title'=>'Night A','start'=>suzy_vmc_at('2026-11-15 20:00'),'url'=>$redgate['url']],
    ['title'=>'Night B','start'=>suzy_vmc_at('2026-11-15 20:00'),'url'=>$redgate['url']],
])) === 2, 'distinct Red Gate events on a shared tickets page do not collide');
$GLOBALS['8east_block_json'] = true;
unset($GLOBALS['transients']['suzy_vmc_source_' . md5('8east')]);
$eight_fallback = suzy_vmc_fetch_source(suzy_vmc_sources()[0]);
check_vmc(str_contains($eight_fallback['status'], 'iCalendar fallback'), '8EAST iCalendar rescues blocked organizer JSON');
check_vmc(in_array('8EAST Improvisation Workshop', array_column($eight_fallback['events'],'title'), true), 'fallback actually imports 8EAST event data');
unset($GLOBALS['transients']['suzy_vmc_source_' . md5('8east')]);
$GLOBALS['8east_block_json'] = false;
$fallback_source = suzy_vmc_sources()[4];
$ics_fallback = suzy_vmc_fetch_source($fallback_source);
check_vmc(str_contains($ics_fallback['status'], 'iCalendar fallback'), 'Upstart and Crow falls back to timed iCalendar when REST is blocked');
check_vmc(in_array('Poetry Salon and Artist Talk',array_column($ics_fallback['events'],'title'),true),'Upstart & Crow iCalendar events enter the collected feed');

$underground = suzy_vmc_fetch_source(suzy_vmc_sources()[7]);
check_vmc($underground['status'] === 'ok' && count($underground['events']) === 1, 'regional ICS imports only known Vancouver rooms');
check_vmc($underground['events'][0]['category'] === 'indie', 'explicit ICS genre is classified');
check_vmc(str_contains($underground['events'][0]['time_note'], 'Secondary calendar'), 'secondary calendar timing labelled');
$genre_ical = "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:Unnamed band at Vogue Theatre\r\nCATEGORIES:Metal\r\nDTSTART:20261212T030000Z\r\nLOCATION:Vogue Theatre\r\nURL:https://example.com/metal\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:Unnamed comedian at Vogue Theatre\r\nCATEGORIES:Comedy\r\nDTSTART:20261212T030000Z\r\nLOCATION:Vogue Theatre\r\nURL:https://example.com/comedy\r\nEND:VEVENT\r\nEND:VCALENDAR";
$genre_events = suzy_vmc_dedupe(suzy_vmc_parse_ical($genre_ical, suzy_vmc_sources()[7]));
check_vmc(array_column($genre_events,'category') === ['metal','comedy'], 'structured genres override misleading venue suffix and survive normalization');
check_vmc(suzy_vmc_infer_category('Hardcore Punk Night') === 'punk', 'punk classification');
check_vmc(suzy_vmc_infer_category('Death Metal Night') === 'metal', 'metal classification');
check_vmc(suzy_vmc_infer_category('Indie Sleaze Night') === 'indie', 'indie classification');
check_vmc(in_array('Pointed Sticks - Final Show', array_column($seeds,'title'), true), 'venue sourced punk seed');
$humanitix = suzy_vmc_fetch_source(suzy_vmc_sources()[8]);
check_vmc($humanitix['status'] === 'ok' && count($humanitix['events']) === 1, 'Humanitix imports local detail and skips North Vancouver');
check_vmc($humanitix['events'][0]['start'] === strtotime('2026-12-16T02:30:00Z'), 'Humanitix event offset retained');
check_vmc($humanitix['events'][0]['category'] === 'acoustic', 'folk concert classified as acoustic');
check_vmc(count(suzy_vmc_humanitix_links('<a href="https://evil.example/test">x</a><a href="https://events.humanitix.com/test/tickets">y</a><a href="/not-a-city-event">z</a>')) === 0, 'external and non-detail links rejected');
check_vmc(count(suzy_vmc_humanitix_links('<a href="/local-folk-show">x</a>', true)) === 1, 'organizer relative event link supported');
check_vmc(suzy_vmc_humanitix_time('2026-12-01') === 0, 'date-only Humanitix listing cannot invent time');
check_vmc(suzy_vmc_humanitix_time('2026-02-31T19:30:00-07:00') === 0, 'invalid date rejected');
$aaron = "Aaron Wylder: Songs for a Winter's Night";
check_vmc(in_array($aaron, array_column(suzy_vmc_events(suzy_vmc_at('2026-12-01 21:00')), 'title'), true), 'verified Artech listing remains visible during show');
check_vmc(!in_array($aaron, array_column(suzy_vmc_events(suzy_vmc_at('2026-12-01 22:01')), 'title'), true), 'finished Artech show no longer upcoming');
check_vmc(in_array($aaron, array_column(suzy_vmc_history(suzy_vmc_at('2026-12-01 22:01')), 'title'), true), 'verified Artech show retained in archive');
$original=$seeds[0];
check_vmc(count(suzy_vmc_dedupe([$original,$original])) === 1,'same event occurrence dedupes');
$next_now=suzy_vmc_at('2026-11-13 18:00');
check_vmc(!in_array('BlackGate: contemporary acoustic & electronic music',array_column(suzy_vmc_events($next_now),'title'),true),'finished events do not appear in upcoming');
check_vmc(in_array('Twisted Poets Literary Salon',array_column(suzy_vmc_events($next_now),'title'),true),'poetry present in upcoming');
check_vmc(in_array('at the root: listening party, poetry & open mic',array_column(suzy_vmc_history($next_now),'title'),true),'archive seeds actual historical events');
suzy_vmc_collect();
$statuses = get_option('suzy_vmc_source_status_v1',[]);
check_vmc(count($statuses['sources'] ?? []) === 15,'all fifteen sources separately report coverage');
check_vmc(str_contains($statuses['sources'][1]['status'],'HTTP 403'),'blocked source represented without fabricated events');
$live = get_option('suzy_vmc_latest_v1',[]);
check_vmc(in_array('Local Guitar Bands', array_column($live,'title'), true), 'new ICS source reaches collector storage');
check_vmc(count(array_filter($live, static fn($e) => $e['title'] === 'Fixture Folk Concert')) === 1, 'Humanitix cross-source duplicate reaches collector once');
check_vmc(in_array('Free Improvisation Jam',array_column($live,'title'),true),'Tribe source ingested');
check_vmc(in_array('Modular Spatial Audio Lab',array_column($live,'title'),true),'Squarespace source ingested');
check_vmc(in_array('Music & sound art listening lab',array_column($live,'title'),true),'Luma local cultural event ingested');
check_vmc(in_array('Poetry Salon and Artist Talk',array_column($live,'title'),true),'Upstart & Crow iCalendar fallback reached upcoming collector');
check_vmc(!in_array('Enterprise cloud conference',array_column($live,'title'),true),'exclude unrelated tech events');
check_vmc(!in_array('Music festival elsewhere',array_column($live,'title'),true),'exclude nonlocal Luma events');
$before = count(suzy_vmc_history(strtotime('2026-12-31T23:59:00Z')));
$archive = get_option('suzy_vmc_archive_v1',[]);
check_vmc(count($archive) >= count($seeds),'collector preserves verification seed into history storage');
check_vmc($GLOBALS['autoload']['suzy_vmc_archive_v1'] === false,'archive option not autoloaded');
unset($GLOBALS['transients']['suzy_vmc_source_'.md5('roundhouse')]);
$GLOBALS['http_calls']=[];
suzy_vmc_capture_history([]);
check_vmc(count(get_option('suzy_vmc_archive_v1',[])) === count($archive),'empty source cannot erase history');
suzy_vmc_schedule();
check_vmc(isset($GLOBALS['scheduled']['suzy_vmc_refresh']),'hourly collection scheduled');
check_vmc($GLOBALS['recurrence'] === 'hourly','hourly interval configured');
$_SERVER['REQUEST_URI']='/vancouver-music-culture/?vmc_category=poetry';
check_vmc(suzy_vmc_is_route(),'exact music culture route recognized');
$_SERVER['REQUEST_URI']='/vancouver-music-culture-else/';
check_vmc(!suzy_vmc_is_route(),'other routes not hijacked');
$_SERVER['REQUEST_URI']='/vancouver-tech-events/';
check_vmc(!suzy_vmc_is_route(),'tech calendar remains separate');

foreach ( ['String Quartet Concert'=>'classical','Acoustic Folk Night'=>'acoustic','Hip-Hop Showcase'=>'hiphop','Jazz Fusion'=>'jazz','Heavy Rock Night'=>'rock','Comedy Showcase'=>'comedy','Film Screening'=>'film'] as $name=>$genre ) {
    check_vmc(suzy_vmc_infer_category($name)===$genre,'specific category: '.$name);
}
$source_map = array_column(suzy_vmc_sources(),null,'id');
$missing_ical = "BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Ian Asher\nDTSTART:20261230T013000Z\nLOCATION:PNE Forum\nCATEGORIES:house\nURL:https://example.com/ian\nEND:VEVENT\nBEGIN:VEVENT\nSUMMARY:Ben Cai\nDTSTART:20261230T020000Z\nLOCATION:Guilt & Co.\nCATEGORIES:Jazz Fusion\nURL:https://example.com/ben\nEND:VEVENT\nBEGIN:VEVENT\nSUMMARY:Elsewhere\nDTSTART:20261230T030000Z\nLOCATION:PNE Forum\, Burnaby\nURL:https://example.com/no\nEND:VEVENT\nEND:VCALENDAR";
$missing = suzy_vmc_parse_ical($missing_ical,$source_map['quockerwodger']);
check_vmc(count($missing)===2 && array_column($missing,'category')===['electronic','jazz'],'December 29 bare venue aliases accepted, regional conflict rejected');
$beaumont_html = '<h1>Dream Ball NYE 2027</h1><h2>Date &amp; time</h2><p>Thursday, December 31, 2026</p><p>9 PM – 3 AM</p><h2>Venue</h2><p>The Beaumont Studios</p>';
$beaumont = suzy_vmc_parse_beaumont_detail($beaumont_html,'https://thebeaumontstudios.com/event/dream-ball-nye-2027/',$source_map['beaumont']);
check_vmc(count($beaumont)===1 && $beaumont[0]['end']===suzy_vmc_at('2027-01-01 03:00'),'Beaumont explicit overnight event rolls into next day');
check_vmc(count(suzy_vmc_beaumont_links('<a href="/event/local-show/">ok</a><a href="https://evil.example/event/wrong/">bad</a>'))===1,'Beaumont detail URLs stay organizer-local');
$lmg = suzy_vmc_parse_lmg_detail('<h1>The Laugh Gallery with Graham Clark – January 7, 2027 at Little Mountain Gallery</h1><p>Thursday, January 7 7:30 pm Raccoon Room</p>','https://littlemountaingallery.ca/shows/the-laugh-gallery-with-graham-clark-42/',$source_map['little_mountain']);
check_vmc(count($lmg)===1 && $lmg[0]['start']===suzy_vmc_at('2027-01-07 19:30') && $lmg[0]['category']==='comedy','explicit Graham Clark occurrence captured');
$cinema_fixture = '<article><div>1:45pm • Tuesday, Dec 29, 2026</div><h3>Nuisance Bear</h3><p>Doors 1:15 pm | Movie 1:45 pm</p><a href="/events/46150-nuisance-bear">Find Tickets</a></article><article><div>7:00pm • Tuesday, Dec 29, 2026</div><h3>When Harry Met Sally</h3><p>Doors 6:30 pm | Movie 7:00 pm</p><a href="/events/46152-when-harry-met-sally">Find Tickets</a></article><article><h3>Unknown Show</h3><a href="/events/999-no-date">Find Tickets</a></article>';
$cinema = suzy_vmc_parse_cinema_html($cinema_fixture,$source_map['rio'],suzy_vmc_at('2026-12-25 12:00'));
check_vmc(count($cinema)===2 && $cinema[0]['start']===suzy_vmc_at('2026-12-29 13:45') && $cinema[0]['category']==='film','Rio per-screening time parsed without borrowing adjacent card date');
$park_fixture = '<article><div>Tue, Dec 29, 2:30 pm</div><h3>Dune: Part Three (Presented in 70mm)</h3><p>Doors 2:00 pm | Movie 2:30 pm</p><a href="/events/45992-dune-part-three-presented-in-70mm">Find Tickets</a></article><article><div>Tue, Dec 29, 6:00 pm</div><h3>Dune: Part Three (Presented in 70mm)</h3><a href="/events/45993-dune-part-three-presented-in-70mm">Find Tickets</a></article>';
$park = suzy_vmc_parse_cinema_html($park_fixture,$source_map['park'],suzy_vmc_at('2026-12-25 12:00'));
check_vmc(count($park)===2 && $park[0]['start']===suzy_vmc_at('2026-12-29 14:30') && $park[1]['start']===suzy_vmc_at('2026-12-29 18:00'),'Park keeps separate screening occurrences and validates weekday');
check_vmc(suzy_vmc_cinema_ticket_url('https://evil.example/events/45992-dune','tickets.theparktheatre.ca')==='','cinema rejects foreign ticket hosts');
check_vmc(count(array_filter($seeds,static fn($e)=>$e['title']==='The Laugh Gallery with Graham Clark' && $e['category']==='comedy'))===1,'dated Graham Clark seed present');
$nye_seed = array_values(array_filter(suzy_vmc_dedupe($seeds),static fn($e)=>wp_date('Y-m-d',$e['start'],suzy_vmc_tz($e['start']))==='2026-12-31'));
check_vmc(count($nye_seed)>=50,'NYE date has at least fifty independently dated culture listings');
$nye_park = array_values(array_filter($nye_seed,static fn($e)=>str_starts_with($e['url'],'https://tickets.theparktheatre.ca/events/')));
check_vmc(count($nye_park)===2 && $nye_park[0]['id']!==$nye_park[1]['id'],'both dated 70mm NYE screenings retain distinct occurrence IDs');
$nye_vantek = array_values(array_filter($nye_seed,static fn($e)=>$e['title']==='VANTEK: Countdown 2027'));
check_vmc(count($nye_vantek)===1 && $nye_vantek[0]['end']===suzy_vmc_at('2027-01-01 10:00'),'warehouse event retains official overnight end');

$verified_lobe = array_values(array_filter($seeds,static fn($e)=>$e['title']==='4Directions Lobe Fundraiser'))[0];
$bad_lobe = array_merge($verified_lobe,[
    'url'=>'https://roadrunner-red-yde9.squarespace.com/new-events/4directions-lobe-fundraiser',
    'start'=>suzy_vmc_at('2026-12-30 16:30'), 'end'=>0, 'origin'=>'feed',
]);
$corrected_lobe = suzy_vmc_dedupe([$bad_lobe,$verified_lobe]);
check_vmc(count($corrected_lobe)===1 && $corrected_lobe[0]['start']===suzy_vmc_at('2026-12-30 18:30') && $corrected_lobe[0]['origin']==='verified','Lobe conflicting secondary time dedupes to confirmed doors');
$ny_lobe = array_values(array_filter($nye_seed,static fn($e)=>$e['title']==='Lucky Star NYE at Lobe Studio!'));
check_vmc(count($ny_lobe)===1 && $ny_lobe[0]['end']===suzy_vmc_at('2027-01-01 03:00') && str_contains($ny_lobe[0]['time_note'],'4 AM'),'spatial sound NYE retains disputed closing-time caveat');
foreach ( ['NEW YEARS EVE AT THE COBALT'=>'punk','NEW YEARS EVE BASH: Punk at Strange Fellows'=>'punk','Candlelit Kirtan'=>'acoustic','Glitch New Years Eve Party'=>'arts'] as $title=>$category ) {
    check_vmc(count(array_filter($nye_seed,static fn($e)=>$e['title']===$title && $e['category']===$category))===1,'grassroots NYE occurrence: '.$title);
}
check_vmc(count(array_filter($seeds,static fn($e)=>$e['title']==='No AI Community Showcase' && $e['category']==='music'))===1,'community music listings are not confused with AI meetups');

foreach ( ['New Years Eve at Green Auto'=>'indie','DRUM N BASS NYE 2027'=>'electronic','19:69 NYE'=>'electronic','The Tim Sars Band – NYE'=>'jazz','NYE Comedy Classic – Charlie Demers, Kelsey Hamilton & Ryan Williams'=>'comedy','Platform9 x No Point Music: Into 2027'=>'electronic'] as $title=>$category ) {
    check_vmc(count(array_filter($nye_seed,static fn($e)=>$e['title']===$title && $e['category']===$category))===1,'audited underground and local event: '.$title);
}
$clubhouse = array_values(array_filter($nye_seed,static fn($e)=>$e['title']==='19:69 NYE'))[0];
check_vmc($clubhouse['end']===suzy_vmc_at('2027-01-01 08:00') && str_contains($clubhouse['location'],'private location'),'private venue is not guessed and overnight ending retained');
$tic = array_values(array_filter($nye_seed,static fn($e)=>$e['title']==='NYE at TIC'));
check_vmc(count($tic)===3 && count(array_unique(array_column($tic,'id')))===3,'three improv performances stay separate');
$soldout = array_values(array_filter($nye_seed,static fn($e)=>$e['title']==='Midnight Cocktail NYE with Dane B2B DJ D.Dee'));
check_vmc(count($soldout)===1 && str_contains($soldout[0]['time_note'],'Sold out'),'sold-out label preserved');
$guilt = array_values(array_filter($nye_seed,static fn($e)=>$e['title']==='NYE with Dawn Pemberton & NaRai Dawn'))[0];
$guilt_secondary = array_merge($guilt, ['title'=>'NYE at Guilt & Co','location'=>'Guilt & Co','source'=>'Quockerwodger Media (independent listings)','start'=>suzy_vmc_at('2026-12-31 20:00'),'url'=>'https://example.com/guilt','origin'=>'feed','id'=>'secondary-guilt']);
$merged_guilt = suzy_vmc_dedupe([$guilt_secondary,$guilt]);
check_vmc(count($merged_guilt)===1 && $merged_guilt[0]['url']===$guilt['url'] && $merged_guilt[0]['start']===suzy_vmc_at('2026-12-31 21:00'),'NYE Guilt duplicate uses artist-confirmed music start');
check_vmc(count(suzy_vmc_dedupe([array_merge($guilt_secondary,['start'=>suzy_vmc_at('2026-12-30 20:00')]),$guilt]))===2,'dated secondary alias does not rewrite different dates');

echo "Passed $checks Vancouver Music & Culture checks.\n";


