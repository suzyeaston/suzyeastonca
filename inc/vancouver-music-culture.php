<?php
/**
 * Vancouver Music & Culture: smaller rooms, experimental sound, music tech,
 * poetry, creative practice, philosophy and local conversations.
 *
 * This is a source-backed event listing index, not a ticket seller.
 */
if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

require_once __DIR__ . '/vancouver-music-culture-source-parsers.php';

function suzy_vmc_tz( ?int $timestamp = null ): DateTimeZone {
    // B.C. stays at UTC-7 after March 8, 2026; retain historic IANA dates.
    return null === $timestamp || $timestamp >= 1772964000
        ? new DateTimeZone( '-07:00' ) : new DateTimeZone( 'America/Vancouver' );
}

function suzy_vmc_at( string $local ): int {
    return ( new DateTimeImmutable( $local, suzy_vmc_tz() ) )->getTimestamp();
}

/** Direct organizer calendars, not general search-engine result pages. */
function suzy_vmc_sources(): array {
    return [
        [ 'id' => '8east', 'label' => '8EAST / NOW Society', 'url' => 'https://www.8east.ca/events/', 'endpoint' => 'https://www.8east.ca/wp-json/tribe/events/v1/events?per_page=50', 'kind' => 'tribe', 'fallback_endpoint' => 'https://www.8east.ca/events/?ical=1', 'venue' => '8EAST, 8 E Pender St, Vancouver', 'category' => 'experimental' ],
        [ 'id' => 'roundhouse', 'label' => 'Roundhouse Arts', 'url' => 'https://www.roundhouse.ca/events/', 'endpoint' => 'https://www.roundhouse.ca/wp-json/tribe/events/v1/events?per_page=50', 'kind' => 'tribe', 'venue' => 'Roundhouse, Vancouver', 'category' => 'arts' ],
        [ 'id' => 'lobe', 'label' => 'Lobe / spatial sound', 'url' => 'https://lobestudio.ca/', 'endpoint' => 'https://roadrunner-red-yde9.squarespace.com/new-events?format=json', 'kind' => 'squarespace', 'venue' => 'Lobe, 713 E Hastings St, Vancouver', 'category' => 'music-tech' ],
        [ 'id' => 'luma_discovery', 'label' => 'Luma Vancouver discovery', 'url' => 'https://luma.com/discover/vancouver', 'kind' => 'luma', 'category' => 'arts' ],
        [ 'id' => 'upstart', 'label' => 'Upstart & Crow', 'url' => 'https://upstartandcrow.com/events/', 'endpoint' => 'https://upstartandcrow.com/wp-json/tribe/events/v1/events?per_page=50', 'fallback_endpoint' => 'https://upstartandcrow.com/events/?ical=1', 'kind' => 'tribe', 'venue' => 'Upstart & Crow, 1387 Railspur Alley, Vancouver', 'category' => 'poetry' ],
        [ 'id' => 'redgate', 'label' => 'Red Gate Arts Society', 'url' => 'https://redgate.tv/tickets/', 'endpoint' => 'https://redgate.tv/tickets/', 'kind' => 'redgate', 'venue' => 'Red Gate, 1965 Main St, Vancouver', 'category' => 'music' ],
        [ 'id' => 'rhythmchanges', 'label' => 'Rhythm Changes (secondary jazz listing)', 'url' => 'https://www.rhythmchanges.ca/gig-list-vancouver/', 'endpoint' => 'https://www.rhythmchanges.ca/gig-list-vancouver/', 'kind' => 'jazz_html', 'venue' => 'Vancouver jazz venues', 'category' => 'music' ],
        [ 'id' => 'quockerwodger', 'label' => 'Quockerwodger Media (independent listings)', 'url' => 'https://quockerwodger.ca/shows/', 'endpoint' => 'https://www.quockerwodger.ca/ical/shows.ics', 'kind' => 'ical', 'venue' => '', 'category' => 'music', 'city_only' => true, 'secondary' => true ],
        [ 'id' => 'humanitix_artech', 'label' => 'Gallery @ Artech (Humanitix)', 'url' => 'https://events.humanitix.com/host/gallery-at-artech', 'endpoint' => 'https://events.humanitix.com/host/gallery-at-artech', 'kind' => 'humanitix', 'category' => 'arts' ],
        [ 'id' => 'humanitix_music', 'label' => 'Humanitix Vancouver music discovery', 'url' => 'https://humanitix.com/us/events/ca--bc--vancouver/trending--music', 'endpoint' => 'https://humanitix.com/us/events/ca--bc--vancouver/trending--music', 'kind' => 'humanitix', 'category' => 'music' ],
        [ 'id' => 'beaumont', 'label' => 'The Beaumont Studios', 'url' => 'https://thebeaumontstudios.com/events/', 'endpoint' => 'https://thebeaumontstudios.com/events/', 'kind' => 'beaumont_html', 'venue' => 'The Beaumont Studios, Vancouver', 'category' => 'arts' ],
        [ 'id' => 'little_mountain', 'label' => 'Little Mountain Gallery', 'url' => 'https://littlemountaingallery.ca/schedule/', 'endpoint' => 'https://littlemountaingallery.ca/', 'kind' => 'lmg_html', 'venue' => 'Little Mountain Gallery, 110 Water St, Vancouver', 'category' => 'comedy' ],
        [ 'id' => 'laugh_gallery', 'label' => 'The Laugh Gallery / Graham Clark', 'url' => 'https://littlemountaingallery.ca/laugh-gallery-comedy-vancouver/', 'endpoint' => 'https://littlemountaingallery.ca/laugh-gallery-comedy-vancouver/', 'kind' => 'lmg_html', 'venue' => 'Little Mountain Gallery, 110 Water St, Vancouver', 'category' => 'comedy' ],
        [ 'id' => 'rio', 'label' => 'Rio Theatre', 'url' => 'https://riotheatre.ca/calendar/', 'endpoint' => 'https://riotheatretickets.ca/events/', 'kind' => 'cinema_html', 'ticket_host' => 'riotheatretickets.ca', 'venue' => 'Rio Theatre, 1660 E Broadway, Vancouver', 'category' => 'film' ],
        [ 'id' => 'park', 'label' => 'The Park Theatre', 'url' => 'https://www.theparktheatre.ca/', 'endpoint' => 'https://tickets.theparktheatre.ca/', 'kind' => 'cinema_html', 'ticket_host' => 'tickets.theparktheatre.ca', 'venue' => 'The Park Theatre, 3440 Cambie St, Vancouver', 'category' => 'film' ],
    ];
}

/** Browse-only venue and organizer links. These are not claimed as ingested feeds. */
function suzy_vmc_directory_groups(): array {
    return [
        'sound' => 'Experimental sound & creative technology',
        'diy' => 'Independent gigs, jazz & small stages',
        'loud' => 'Punk, metal, indie & underground radio',
        'classical' => 'Classical, chamber, acoustic & roots',
        'beats' => 'Hip-hop, soul & electronic',
        'comedy-cinema' => 'Comedy & independent cinema',
        'words' => 'Poetry, books, philosophy & conversations',
        'community' => 'Community arts & local festivals',
    ];
}

function suzy_vmc_directory(): array {
    return [
        // Experimental studios, artist-run spaces and new media.
        [ 'group' => 'sound', 'label' => '8EAST · improvisation & community jams', 'url' => 'https://www.8east.ca/events/' ],
        [ 'group' => 'sound', 'label' => 'Lobe · 4DSOUND and immersive listening', 'url' => 'https://lobestudio.ca/' ],
        [ 'group' => 'sound', 'label' => 'Western Front · experimental music and artist talks', 'url' => 'https://www.westernfront.ca/' ],
        [ 'group' => 'sound', 'label' => 'VIVO Media Arts · sound, video and digital workshops', 'url' => 'https://www.vivomediaarts.com/programming' ],
        [ 'group' => 'sound', 'label' => 'UNIT/PITT · experimental jazz and critical art', 'url' => 'https://www.unitpitt.ca/events/' ],
        [ 'group' => 'sound', 'label' => 'Music on Main · contemporary music', 'url' => 'https://www.musiconmain.ca/events/' ],
        [ 'group' => 'sound', 'label' => 'New Forms · electronic and audiovisual arts', 'url' => 'https://newformsfestival.com/' ],
        [ 'group' => 'sound', 'label' => 'The Beaumont Studios · artist-run stages and workshops', 'url' => 'https://thebeaumontstudios.com/events/' ],
        [ 'group' => 'diy', 'label' => 'Little Mountain Gallery · improv and independent performance', 'url' => 'https://littlemountaingallery.ca/' ],
        [ 'group' => 'comedy-cinema', 'label' => 'The Laugh Gallery with Graham Clark', 'url' => 'https://littlemountaingallery.ca/laugh-gallery-comedy-vancouver/' ],
        [ 'group' => 'comedy-cinema', 'label' => 'Rio Theatre · screenings and live performance', 'url' => 'https://riotheatre.ca/calendar/' ],
        [ 'group' => 'comedy-cinema', 'label' => 'The Park Theatre · independent cinema', 'url' => 'https://www.theparktheatre.ca/' ],
        [ 'group' => 'classical', 'label' => 'Vancouver Recital Society · solo and chamber recitals', 'url' => 'https://vanrecital.com/concerts/' ],
        [ 'group' => 'classical', 'label' => 'Friends of Chamber Music · chamber ensembles', 'url' => 'https://friendsofchambermusic.ca/concerts/' ],
        [ 'group' => 'classical', 'label' => 'Early Music Vancouver · historical performance', 'url' => 'https://www.earlymusic.bc.ca/Events/' ],
        [ 'group' => 'classical', 'label' => 'Vancouver Symphony Orchestra · concert calendar', 'url' => 'https://www.vancouversymphony.ca/concerts/full-calendar/' ],
        [ 'group' => 'classical', 'label' => 'Rogue Folk Club · acoustic, folk and roots concerts', 'url' => 'https://roguefolk.bc.ca/concerts/' ],
        [ 'group' => 'beats', 'label' => 'Fortune Sound Club · hip-hop, R&B and club culture', 'url' => 'https://www.fortunesoundclub.com/calendar' ],
        [ 'group' => 'beats', 'label' => 'Blueprint · electronic shows and local club nights', 'url' => 'https://thisisblueprint.com/events' ],

        // Prioritize local-scale performers and independent stages, not arena tours.
        [ 'group' => 'diy', 'label' => 'Red Gate Arts Society · DIY concerts and cabaret', 'url' => 'https://redgate.tv/schedule/' ],
        [ 'group' => 'diy', 'label' => 'Green Auto · East Van DIY shows (Do604 listings)', 'url' => 'https://do604.com/venues/green-auto' ],
        [ 'group' => 'diy', 'label' => 'The Wise · community concerts', 'url' => 'https://www.thewisehall.ca/' ],
        [ 'group' => 'diy', 'label' => 'Tyrant Studios · intimate jazz and performances', 'url' => 'https://www.tyrantstudios.com/' ],
        [ 'group' => 'diy', 'label' => 'Frankie’s Jazz Club · local and visiting jazz', 'url' => 'https://www.frankiesjazzclub.ca/' ],
        [ 'group' => 'diy', 'label' => 'Guilt & Company · nightly live music', 'url' => 'https://www.guiltandcompany.com/' ],
        [ 'group' => 'diy', 'label' => 'The Fox Cabaret · independent concerts and ideas nights', 'url' => 'https://www.foxcabaret.com/' ],
        [ 'group' => 'diy', 'label' => 'Rogue Folk Club · roots, folk and Celtic concerts', 'url' => 'https://roguefolk.bc.ca/' ],
        [ 'group' => 'diy', 'label' => 'Rhythm Changes · Vancouver jazz gig list (independent calendar)', 'url' => 'https://www.rhythmchanges.ca/gig-list-vancouver/' ],

        [ 'group' => 'sound', 'label' => 'Pale Fire · gallery and listening events', 'url' => 'https://palefireprojects.com/events' ],
        [ 'group' => 'loud', 'label' => 'Astoria · punk, goth and alternative shows', 'url' => 'https://astoria.pub/events/' ],
        [ 'group' => 'beats', 'label' => 'Electric Love · electronic and festival community', 'url' => 'https://www.electriclove.dance/events' ],
        [ 'group' => 'community', 'label' => 'Kirtan Vancouver · community singing', 'url' => 'https://kirtanvancouver.com/events' ],
        [ 'group' => 'community', 'label' => 'Vancouver Board Games · community games', 'url' => 'https://www.meetup.com/vancouverboardgamesclub/' ],
        [ 'group' => 'loud', 'label' => 'CiTR & Discorder · independent radio and local music journalism', 'url' => 'https://www.citr.ca/' ],
        [ 'group' => 'loud', 'label' => 'CiTR SHiNDiG · local battle of the bands', 'url' => 'https://www.citr.ca/index.php/programs/shindig' ],
        [ 'group' => 'loud', 'label' => 'CiTR Powerchord · metal radio', 'url' => 'https://www.citr.ca/listen/powerchord' ],
        [ 'group' => 'loud', 'label' => 'Rickshaw Theatre · official show listings', 'url' => 'https://rickshawtheatre.com/' ],
        [ 'group' => 'loud', 'label' => 'Punk BC · Vancouver punk and hardcore listings', 'url' => 'https://www.mikidrummer.ca/shows/vancouver-punk-shows.html' ],
        [ 'group' => 'loud', 'label' => 'Quockerwodger Media · independent concert calendar', 'url' => 'https://quockerwodger.ca/shows/' ],

        // Literary and discussion spaces, not just music venues.
        [ 'group' => 'words', 'label' => 'Upstart & Crow · literary studio, book launches & ideas', 'url' => 'https://upstartandcrow.com/events/' ],
        [ 'group' => 'words', 'label' => 'Vancouver Poetry House · Van Slam and spoken word', 'url' => 'https://www.vancouverpoetryhouse.com/vanslam/' ],
        [ 'group' => 'words', 'label' => 'Vancouver Public Library · author events', 'url' => 'https://www.vpl.ca/programs/author-events' ],
        [ 'group' => 'words', 'label' => 'Pandora’s Collective · poetry and readings', 'url' => 'https://www.pandorascollective.com/' ],
        [ 'group' => 'words', 'label' => 'Vancouver Curiosity Club · philosophy and conversation', 'url' => 'https://vancouvercuriosityclub.com/events' ],
        [ 'group' => 'words', 'label' => 'Artspeak · contemporary art and writing', 'url' => 'https://www.artspeak.ca/' ],
        [ 'group' => 'words', 'label' => 'Word Vancouver · books and literary festival', 'url' => 'https://www.wordvancouver.ca/' ],

        // Grassroots programming with mixed art forms.
        [ 'group' => 'community', 'label' => 'Roundhouse · community arts and performance', 'url' => 'https://www.roundhouse.ca/events/' ],
        [ 'group' => 'community', 'label' => 'Heart of the City · neighbourhood arts', 'url' => 'https://www.heartofthecityfestival.com/' ],
        [ 'group' => 'community', 'label' => 'Eastside Culture Crawl · artist studios', 'url' => 'https://culturecrawl.ca/' ],
    ];
}

/**
 * Individually verified event-date safety net, not a synthetic recurrence
 * generator. Keep the original organizer event URLs for rechecking details.
 */
function suzy_vmc_verified_events(): array {
    $raw = [
        [ 'Constellation Festival: film, music, movement & art', '2026-11-13 20:00', '2026-11-13 21:30', 'Roundhouse, 181 Roundhouse Mews, Vancouver', 'https://www.roundhouse.ca/event/constellation-festival/2026-11-13/', 'Roundhouse / Chapel Sound', 'arts' ],
        [ 'Fall Improvisation Workshops: Matthew Ariaratnam', '2026-11-14 14:00', '2026-11-14 15:30', '8EAST, 8 E Pender St, Vancouver', 'https://www.8east.ca/event/fall-improvisation-workshops-2026-matthew-ariaratnam/', 'NOW Society / 8EAST', 'experimental' ],
        [ 'Constellation Festival: multidisciplinary night', '2026-11-14 19:30', '2026-11-14 23:00', 'Roundhouse, 181 Roundhouse Mews, Vancouver', 'https://www.roundhouse.ca/event/constellation-festival/2026-11-14/', 'Roundhouse / Chapel Sound', 'arts' ],
        [ 'How Much Land Does a Man Need? Tolstoy discussion', '2026-11-15 12:30', '2026-11-15 14:00', 'UBC Learning Exchange, 612 Main St, Vancouver', 'https://vancouvercuriosityclub.com/events/how-much-land-does-a-man-need-tolstoy-on-greed-secur-06350f242559-226f31b0', 'Vancouver Curiosity Club', 'ideas' ],
        [ 'Art & Poetry in the Gallery', '2026-11-17 18:30', '2026-11-17 20:00', 'Sidney & Gertrude Zack Gallery, 950 W 41st Ave, Vancouver', 'https://www.pandorascollective.com/art--poetry-in-the-gallery.html', 'Pandora’s Collective', 'poetry' ],
        [ 'Twisted Poets Literary Salon', '2026-11-18 18:00', '2026-11-18 19:45', 'Britannia Library, 1661 Napier St, Vancouver', 'https://vpl.bibliocommons.com/v2/events/69698d252c65973d00181b3f', 'Vancouver Public Library / Pandora’s Collective', 'poetry' ],
        [ 'Mycoglossia: Album Listening Session in 4D Sound', '2026-11-18 18:00', '2026-11-18 21:30', 'Lobe, 713 E Hastings St, Vancouver', 'https://roadrunner-red-yde9.squarespace.com/new-events/mycoglossia-album-listening-session-in-4d-sound', 'Lobe', 'music-tech' ],
        [ 'Concurrence Gathering #14', '2026-11-19 19:00', '2026-11-19 21:00', '8EAST, 8 E Pender St, Vancouver', 'https://www.8east.ca/event/concurrence-gathering-14-presented-by-now/', 'NOW Society / 8EAST', 'experimental' ],
        [ 'Six Turntables: collective listening & remixed archives', '2026-11-21 14:00', '', 'Grand Luxe Hall, Western Front, 303 E 8th Ave, Vancouver', 'https://www.westernfront.ca/events/six-turntables', 'Western Front', 'music-tech' ],
        [ 'Improv Karaoke #67', '2026-11-25 18:30', '2026-11-25 22:00', '8EAST, 8 E Pender St, Vancouver', 'https://www.8east.ca/event/improv-karaoke-67/', 'NOW Society / 8EAST', 'experimental' ],
        [ 'Music for the Winter Solstice 2026', '2026-12-09 19:30', '', 'Heritage Hall, 3102 Main St, Vancouver', 'https://www.musiconmain.ca/event/music-for-the-winter-solstice-2026/', 'Music on Main', 'music' ],
        // Small literary-studio events verified on the organizer's own event pages.
        [ 'Driving Crazy to the Front Door: Michael Foy book launch', '2026-11-13 18:30', '2026-11-13 20:00', 'Upstart & Crow, 1387 Railspur Alley, Vancouver', 'https://upstartandcrow.com/event/driving-crazy-to-the-front-door-book-launch/', 'Upstart & Crow', 'poetry' ],
        [ 'Dead Peasant: Lisa Baldissera in conversation', '2026-11-26 18:30', '', 'Upstart & Crow, 1387 Railspur Alley, Vancouver', 'https://upstartandcrow.com/event/dead-peasant-vancouver-book-launch/', 'Upstart & Crow', 'poetry' ],
        [ 'Radio Discord: Gregor Craigie book launch', '2026-12-01 18:30', '', 'Upstart & Crow, 1387 Railspur Alley, Vancouver', 'https://upstartandcrow.com/event/radio-discord-book-launch-with-gregor-craigie/', 'Upstart & Crow', 'poetry' ],
        [ "Aaron Wylder: Songs for a Winter's Night", '2026-12-01 19:30', '2026-12-01 22:00', 'Gallery @ Artech, 336 E 1st Ave, Vancouver', 'https://events.humanitix.com/aaron-wylder-songs-for-a-winter-s-night', 'Gallery @ Artech (Humanitix)', 'music', 'Doors 7:30 PM; show starts 8 PM' ],
        // Venue-confirmed doors (not set times); ticket status may change.
        [ 'Pointed Sticks - Final Show', '2026-11-28 19:30', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/pointed-sticks-final-show/', 'Rickshaw Theatre', 'punk', 'Doors 7:30 PM; listed sold out on Nov 28' ],
        [ 'Insomnium & Amorphis', '2026-11-30 18:30', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/insomnium-amorphis/', 'Rickshaw Theatre', 'metal', 'Doors 6:30 PM; show time unconfirmed' ],
        [ 'The Meteors', '2026-12-03 19:00', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/the-meteors/', 'Rickshaw Theatre', 'punk', 'Doors 7 PM; show time unconfirmed' ],
        [ 'Guilt Trip', '2026-12-04 18:00', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/guilt-trip/', 'Rickshaw Theatre', 'punk', 'Doors 6 PM; show time unconfirmed' ],
        [ "Ozzy's Birthday Bash - Fundraiser for Parkinson Society BC", '2026-12-05 19:00', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/ozzys-birthday-bash-2026/', 'Rickshaw Theatre', 'metal', 'Doors 7 PM; show time unconfirmed' ],
        [ 'Indie Sleaze Night', '2026-12-11 19:00', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/indie-sleaze-night/', 'Rickshaw Theatre', 'indie', 'Doors 7 PM; show time unconfirmed' ],
        // December 6 QA: venue-confirmed live music, including separate sold-out shows.
        [ 'Keithmas XVII - A Foodbank Fundrager', '2026-12-12 19:00', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/keithmas-xvii-2026/', 'Rickshaw Theatre', 'music', 'Doors 7 PM; venue lists sold out' ],
        [ 'Warm & Toasty: Tripledecker', '2026-12-13 18:45', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/warm-toasty-tripledecker/', 'Rickshaw Theatre', 'indie', 'Doors 6:45 PM; show 7:30 PM' ],
        [ 'Rock The Halls: A Who and Allman Brothers Tribute Bash', '2026-12-18 19:00', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/rock-the-halls-gen-who-allmost-brothers/', 'Rickshaw Theatre', 'music', 'Doors 7 PM' ],
        [ 'Wolves in The Throne Room', '2027-01-12 19:00', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/wolves-in-the-throne-room-3/', 'Rickshaw Theatre', 'metal', 'Doors 7 PM' ],
        [ 'PISS', '2027-01-14 19:00', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/piss-2/', 'Rickshaw Theatre', 'punk', 'Doors 7 PM; venue lists sold out' ],
        [ 'PISS', '2027-01-15 19:00', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/piss-3/', 'Rickshaw Theatre', 'punk', 'Doors 7 PM; venue lists sold out' ],
        [ 'PISS', '2027-01-21 19:00', '', 'Rickshaw Theatre, 254 E Hastings St, Vancouver', 'https://rickshawtheatre.com/show_listings/piss-4/', 'Rickshaw Theatre', 'punk', 'Doors 7 PM; venue lists sold out' ],
        // The Pearl organizer calendar cross-check: retain published doors and show times; do not add cancelled listings.
        [ 'Willi Carlisle', '2026-12-09 19:00', '', 'The Pearl, 881 Granville St, Vancouver', 'https://thepearlvancouver.com/tm-event/willi-carlisle-the-universal-bubba-tour-w-amelia-day/', 'The Pearl', 'music', 'Doors 7 PM; show 8 PM; with Amelia Day' ],
        [ 'Yalda Night Party', '2026-12-18 22:30', '', 'The Pearl, 881 Granville St, Vancouver', 'https://thepearlvancouver.com/tm-event/yalda-night-party/', 'The Pearl', 'electronic', 'Doors and show 10:30 PM' ],
        [ 'PIKETE BELL', '2026-12-19 22:00', '', 'The Pearl, 881 Granville St, Vancouver', 'https://thepearlvancouver.com/tm-event/pikete-bell/', 'The Pearl', 'music', 'Doors and show 10 PM' ],
        [ 'Bridge City Sinners', '2027-01-02 19:00', '', 'The Pearl, 881 Granville St, Vancouver', 'https://thepearlvancouver.com/tm-event/bridge-city-sinners/', 'The Pearl', 'music', 'Doors 7 PM; show 8 PM' ],
        [ 'Concrete Vehicles feat. Semi, Gnawing & Infidelity', '2027-01-22 18:30', '', 'The Pearl, 881 Granville St, Vancouver', 'https://thepearlvancouver.com/tm-event/concrete-vehicles-feat-semi-gnawing-infidelity/', 'The Pearl', 'punk', 'Doors 6:30 PM; show 7 PM' ],
        // December 25 cross-check: individually dated public listings, not synthetic recurrences.
        [ 'Ian Asher', '2026-12-29 18:30', '', 'PNE Forum, Vancouver', 'https://www.ticketleader.ca/events/detail/ianasher', 'TicketLeader / Blueprint', 'electronic', 'Doors and event listed at 6:30 PM' ],
        [ 'Ben Cai', '2026-12-29 19:00', '', 'Guilt & Co., 1 Alexander St, Vancouver', 'https://tockify.com/guiltandcompany/detail/4553/1798596000000', 'Guilt & Co. / Quockerwodger', 'jazz', 'Secondary calendar start; check venue' ],
        [ 'The Bradley McGillivray Blues Band', '2026-12-29 21:00', '', 'Guilt & Co., 1 Alexander St, Vancouver', 'https://tockify.com/guiltandcompany/detail/4554/1798603200000', 'Guilt & Co. / Quockerwodger', 'jazz', 'Secondary calendar start; check venue' ],
        [ 'The Tuesday Show: stand-up comedy', '2026-12-29 19:00', '2026-12-29 21:00', 'China Cloud Studios, Vancouver', 'https://admitone.com/events/vancouver/community/comedy/the-tuesday-show-standup-comedy/U2EX1L', 'AdmitONE / The Tuesday Show', 'comedy', 'Doors and sign-up 7 PM; show 7:30 PM' ],
        [ 'Improv Jam Show', '2026-12-29 19:30', '', 'Little Mountain Gallery, 110 Water St, Vancouver', 'https://littlemountaingallery.ca/shows/improv-jam-show-2026-12-29/', 'Little Mountain Gallery', 'comedy', 'Show 7:30 PM; doors 7 PM' ],
        [ 'Small Stage: Dressed for Dance', '2026-12-29 20:00', '', 'ANZA Club, 3 W 8th Ave, Vancouver', 'https://thedancecentre.ca/event/small-stage/', 'The Dance Centre', 'arts', 'Performance 8 PM' ],
        [ 'Dream Ball NYE 2027', '2026-12-31 21:00', '2027-01-01 03:00', 'The Beaumont Studios, Vancouver', 'https://thebeaumontstudios.com/event/dream-ball-nye-2027/', 'The Beaumont Studios', 'electronic' ],
        // NYE 2026: dated organizer / performer / official ticket listings, checked Dec 25.
        [ 'NEW YEARS EVE', '2026-12-31 20:00', '', 'Red Gate Arts Society, 1965 Main St, Vancouver', 'https://redgate.tv/tickets/', 'Red Gate Arts Society', 'electronic', 'Doors 8 PM; show time unconfirmed' ],
        [ 'GD/BC New Years Eve 2027', '2026-12-31 20:30', '', 'The American, 926 Main St, Vancouver', 'https://www.eventbrite.ca/e/gdbc-new-years-eve-2027-the-american-in-vancouver-bc-tickets-2005109337003', 'GD/BC / The American', 'music', 'Doors 8 PM; music from 8:30 PM; closing time not confirmed' ],
        [ 'NYE with Dawn Pemberton & NaRai Dawn', '2026-12-31 21:00', '', 'Guilt & Co., 1 Alexander St, Vancouver', 'https://dawnpemberton.ca/nye-2027/', 'Dawn Pemberton / Guilt & Co.', 'hiphop', 'Artist lists doors 6 PM, music 9 PM; venue calendar differs, confirm timing' ],
        [ "Stardust Soirée - New Year's Eve at the Fox Cabaret", '2026-12-31 19:00', '2027-01-01 03:00', 'Fox Cabaret, 2321 Main St, Vancouver', 'https://www.foxcabaret.com/monthly-calendar-list/nye202526-cpckc', 'Fox Cabaret', 'electronic', 'Doors 7 PM; drag & comedy 8–10 PM; DJs 10 PM–3 AM' ],
        [ 'VANTEK: Countdown 2027', '2026-12-31 22:00', '2027-01-01 10:00', 'Vantek Warehouse, 1201 Franklin St, Vancouver', 'https://ra.co/events/2594259', 'VANTEK / Resident Advisor', 'electronic', '19+; techno across four stages' ],
        [ 'CIRQUE NYE 2027', '2026-12-31 21:00', '2027-01-01 02:30', 'Science World, 1455 Quebec St, Vancouver', 'https://twisted.ca/cirquenye/', 'Twisted / Science World', 'electronic', '19+; evening DJ and cirque event, not general museum admission' ],
        [ "New Year's Eve Skate Formal with DJ Funkybeak", '2026-12-31 20:00', '2027-01-01 01:00', 'Rollerland at the PNE, Vancouver', 'https://ticketleader.evenue.net/events/SKDEC', 'Rolla Skate Club / TicketLeader', 'arts', '16+; skate party, rental extra' ],
        [ "Kevin McDonald Superstar (A Rock Opera): New Year's Eve Spectacular", '2026-12-31 21:00', '', 'Rio Theatre, 1660 E Broadway, Vancouver', 'https://riotheatretickets.ca/events/45899-kevin-mcdonald-superstar-a-rock-opera-new-year-s-eve-spectacular', 'Rio Theatre', 'comedy', 'Doors 8 PM; show 9 PM; meet & greet is separate' ],
        [ 'Dune: Part Three (Presented in 70mm)', '2026-12-31 15:30', '', 'The Park Theatre, 3440 Cambie St, Vancouver', 'https://tickets.theparktheatre.ca/events/45998-dune-part-three-presented-in-70mm', 'The Park Theatre', 'film', 'Doors 3 PM; film 3:30 PM' ],
        [ 'Dune: Part Three (Presented in 70mm)', '2026-12-31 19:00', '', 'The Park Theatre, 3440 Cambie St, Vancouver', 'https://tickets.theparktheatre.ca/events/45999-dune-part-three-presented-in-70mm', 'The Park Theatre', 'film', 'Doors 6:30 PM; film 7 PM' ],
        [ "Circus3's New Year's Eve Variety Show", '2026-12-31 19:30', '', 'Vancouver Playhouse, 600 Hamilton St, Vancouver', 'https://vancouvercivictheatres.com/events/new-years-eve-variety-show-dec-31-2026/', 'Vancouver Civic Theatres / Circus3', 'arts', 'All ages; show starts 7:30 PM, ends before 9:30 PM' ],
        // Dec 25 second pass: independent art rooms, DIY punk, sound systems and community gatherings.
        [ 'Lucky Star NYE at Lobe Studio!', '2026-12-31 21:00', '2027-01-01 03:00', 'Lobe, 713 E Hastings St, Vancouver', 'https://lobestudio.ca/new-events/nye-party', 'Lobe / Strathcona Spatial Sound Society', 'music-tech', 'Ticket listing ends 3 AM; studio calendar says 4 AM. Confirm closing time.' ],
        [ 'New Years Eve Dance Party: Records at Pale Fire', '2026-12-31 21:00', '2027-01-01 01:00', 'Pale Fire, 870 E Broadway, Vancouver', 'https://palefireprojects.com/events', 'Pale Fire', 'music', 'Advance only; gallery lists $20, capacity 50. Check availability.' ],
        [ 'NEW YEARS EVE AT THE COBALT', '2026-12-31 20:00', '', 'The Cobalt Cabaret, 917 Main St, Vancouver', 'https://www.eventbrite.ca/e/new-years-eve-at-the-cobalt-tickets-2006763322117', 'The Cobalt Cabaret', 'punk', 'Doors 7 PM; ticket listing 8 PM; confirm set times. 19+.' ],
        [ 'NEW YEARS EVE BASH: Punk at Strange Fellows', '2026-12-31 21:00', '', 'Strange Fellows Brewing, 1345 Clark Dr, Vancouver', 'https://shop.strangefellowsbrewing.com/products/new-years-eve-bash-1', 'Strange Fellows Brewing', 'punk', 'Doors 9 PM; set times unconfirmed. 19+.' ],
        [ 'COFFIN CLUB NYE 2026', '2026-12-31 21:00', '', 'Astoria Pub, 769 E Hastings St, Vancouver', 'https://astoria.pub/events/coffin-club-nye-2026/', 'Astoria / Restricted Entertainment', 'electronic', 'Doors 9 PM; darkwave, synthpop, industrial and post-punk DJs. 19+.' ],
        [ 'Glitch New Years Eve Party', '2026-12-31 20:00', '2027-01-01 01:00', 'Glitch East Van, 1675 Venables St, Vancouver', 'https://www.eventbrite.ca/e/glitch-new-years-eve-party-tickets-2007037557362', 'Glitch East Van', 'arts', '19+; advance ticket guarantees entry until 10 PM only.' ],
        [ 'Candlelit Kirtan', '2026-12-31 19:30', '2027-01-01 00:00', 'Casa Copal, 2291 W Broadway, Vancouver', 'https://kirtanvancouver.com/events', 'Kirtan Vancouver / Casa Copal', 'acoustic', 'Doors 7:30 PM; group singing 8 PM–midnight. Registration required.' ],
        [ "Emergence - New Year's Ceremony", '2026-12-31 18:00', '2027-01-01 02:30', 'Conscious Lab, 422 Richards St #200, Vancouver', 'https://theflyingsage.ca/events/emergence-2026', 'The Flying Sage', 'immersive', 'Alcohol-free dance and sound bath; verify organizer details.' ],
        [ 'EXHILAR8 NYE with RamonPang', '2026-12-31 22:00', '2027-01-01 03:00', 'Skylight Warehouse, 1800 Main St, Vancouver', 'https://ra.co/events/2604672', 'Midnight Project Collective / EXHILAR8', 'electronic', '19+; custom lighting and underground bass, techno and IDM.' ],
        [ 'WALDORF 3027 | INTO THE FUTURE', '2026-12-31 21:00', '2027-01-01 03:00', 'The Waldorf Hotel, 1489 E Hastings St, Vancouver', 'https://www.eventbrite.ca/e/waldorf-3027-into-the-future-nye-at-the-waldorf-hotel-tickets-2006683216519', 'Mercury Artists / At The Waldorf', 'electronic', '19+; three rooms, seven DJs.' ],
        [ 'SUPER GAY NEW YEARS EVE 2027', '2026-12-31 21:00', '2027-01-01 03:00', 'The Birdhouse, Vancouver', 'https://www.eventbrite.ca/e/super-gay-new-years-eve-2027-tickets-2006078958166', 'The Birdhouse', 'electronic', '19+; queer dance and drag-adjacent community celebration; check ticket terms.' ],
        [ "Ziggy's Studio NYE 2027", '2026-12-31 22:00', '2027-01-01 07:00', 'Granville Entertainment District, Vancouver (location with ticket)', 'https://www.electriclove.dance/events/2026/12/22/ziggys-studio-nye', "Ziggy's Studio / Electric Love", 'electronic', 'Promoter calendar 10 PM; ticket listing 11 PM. Location via ticket; verify.' ],
        [ 'Jaenga & Stylust - New Years Eve 2027', '2026-12-31 21:00', '2027-01-01 03:45', 'The Red Room, 398 Richards St, Vancouver', 'https://www.showpass.com/nye2027/', 'Digital Motion / Clearz', 'electronic', '19+; bass on PK Sound. Showpass lists 3:45 AM end.' ],
        [ 'NYE at Gorg-O-Mish', '2026-12-31 23:00', '2027-01-01 09:00', 'Gorg-O-Mish, Smithe St, Vancouver', 'https://admitone.com/events/other/community/other/nye-at-gorg-dec-31st/ZRVMP2', 'Gorg-O-Mish', 'electronic', '19+; five underground selectors.' ],
        // Dec 25 late audit: venue, promoter or official box-office listings.
        [ 'New Years Eve at Green Auto', '2026-12-31 20:00', '', 'Green Auto, 1822 Pandora St, Vancouver', 'https://gigpit.ca/shows/event:-WQhZTx4aFg', 'Green Auto / Gigpit', 'indie', '7 PM entry; 8 PM music. Recording on main stage; $20 advance / $25 door listed.' ],
        [ 'DRUM N BASS NYE 2027', '2026-12-31 20:00', '2027-01-01 02:00', 'KW Studios, 111 W Hastings St, Vancouver', 'https://www.showpass.com/drum-n-bass-nye-2027/', 'KW Studios', 'electronic', '7 local DJs; 19+; $25 before fees. Limited NOTAFLOF access per organizer.' ],
        [ 'NYE Rock n\' Roll Extravaganza with Mo\' Rida', '2026-12-31 20:00', '2027-01-01 01:00', 'Ventura Room, Vancouver', 'https://www.venturaroom.com/calendar/nye-rock-n-roll-mo-rida-2026', 'Ventura Room', 'rock', 'Doors 8 PM; David James acoustic opener; garage rock and punk; individual show ticket required.' ],
        [ 'The Tim Sars Band – NYE', '2026-12-31 20:30', '2027-01-01 00:30', 'The Flamingo Room, 1214 Commercial Drive, Vancouver', 'https://www.flamingoroomvan.com/tfr-stage-calendar/the-tim-sars-band', 'The Flamingo Room', 'jazz', 'Calendar block 7:30 PM; music sets 8:30–9:30 and 10 PM–12:30 AM. Check reservations.' ],
        [ 'NYE Party with the Poorboy Trio', '2026-12-31 21:00', '2027-01-01 01:00', 'Pourhouse, 162 Water St, Vancouver', 'https://www.pourhousevancouver.com/calendar', 'Pourhouse', 'jazz', 'Live swing and blues from 9 PM; $30 listed per person; dinner separately.' ],
        [ 'Chill & Cheers New Years Eve Party', '2026-12-31 20:00', '2027-01-01 01:00', 'R&B Ale & Pizza House, 54 E 4th Ave, Vancouver', 'https://www.eventbrite.ca/e/chill-cheers-new-years-eve-party-tickets-2006449344000', 'R&B Ale & Pizza House', 'arts', 'All ages; bring board games. Food and drink included; check ticket terms.' ],
        [ 'NYE at TIC', '2026-12-31 19:00', '', 'The Improv Centre, Granville Island, Vancouver', 'https://purchase.theimprovcentre.ca/EventAvailability?EventId=2001', 'The Improv Centre', 'comedy', 'Earlier improv show; check age guidance and ticket availability.' ],
        [ 'NYE at TIC', '2026-12-31 21:00', '', 'The Improv Centre, Granville Island, Vancouver', 'https://purchase.theimprovcentre.ca/EventAvailability?EventId=2001', 'The Improv Centre', 'comedy', 'Earlier improv show; check age guidance and ticket availability.' ],
        [ 'NYE at TIC', '2026-12-31 23:00', '', 'The Improv Centre, Granville Island, Vancouver', 'https://purchase.theimprovcentre.ca/EventAvailability?EventId=2001', 'The Improv Centre', 'comedy', '11 PM show is 19+ only.' ],
        [ 'Comedy in the Forecast – Early Show', '2026-12-31 19:30', '2026-12-31 21:00', 'Forecast Coffee, 2980 Main St, Vancouver', 'https://www.eventbrite.ca/e/comedy-in-the-forecast-new-years-eve-early-show-730pm-tickets-2006118050091', 'Twins Comedy Productions', 'comedy', '6:30 PM doors; show 7:30 PM.' ],
        [ 'Comedy in the Forecast – Late Show', '2026-12-31 22:15', '2027-01-01 00:00', 'Forecast Coffee, 2980 Main St, Vancouver', 'https://www.eventbrite.ca/e/comedy-in-the-forecast-new-years-eve-late-show-1015pm-tickets-2006119273751', 'Twins Comedy Productions', 'comedy', '9:30 PM doors; show 10:15 PM; midnight toast.' ],
        [ 'Underground Comedy Club – The Pre-Party', '2026-12-31 19:30', '2026-12-31 21:00', 'Underground Comedy Club, 120 W Hastings St, Vancouver', 'https://www.jumpcomedy.com/e/new-years-eve-the-countdown-party/', 'Underground Comedy Club', 'comedy', '7:30 PM show; $39 early-show ticket listed.' ],
        [ 'Underground Comedy Club – The Countdown Party', '2026-12-31 22:00', '', 'Underground Comedy Club, 120 W Hastings St, Vancouver', 'https://www.jumpcomedy.com/e/new-years-eve-the-countdown-party/', 'Underground Comedy Club', 'comedy', '10 PM comedy; ticket package options vary; check closing time.' ],
        [ 'NYE Comedy Classic – Charlie Demers, Kelsey Hamilton & Ryan Williams', '2026-12-31 19:00', '2026-12-31 21:00', 'Lindsay Family Stage, 1585 Johnston St, Granville Island, Vancouver', 'https://www.eventbrite.ca/e/7pm-show-nye-comedy-classic-live-from-granville-island-tickets-2000899536376', 'Jokers Canada', 'comedy', 'Doors 6 PM, show 7 PM; lineup subject to change; no minors.' ],
        [ 'Billy Dixon & His Soultrain Express – NYE', '2026-12-31 21:00', '', 'Frankie\'s Jazz Club, 755 Beatty St, Vancouver', 'https://frankiesjazzclub.turntabletickets.com/?direct=true', 'Frankie\'s Jazz Club', 'jazz', 'Sold out on official box office at audit; check for returns.' ],
        [ 'SJS NYE – Slow Jam Sundays', '2026-12-31 21:00', '', 'Commodore Ballroom, 868 Granville St, Vancouver', 'https://www.ticketmaster.ca/sjs-nye-vancouver-british-columbia-12-31-2026/event/11006569CA2C7E55', 'Commodore Ballroom / Ticketmaster', 'hiphop', 'NYE edition on Thursday; ticket listing 9 PM; end not confirmed.' ],
        [ 'Fortune Sound NYE 2027', '2026-12-31 21:00', '2027-01-01 04:00', 'Fortune Sound Club, 147 E Pender St, Vancouver', 'https://www.fortunesoundclub.com/events/fortune-nye-2027', 'Fortune Sound Club', 'electronic', 'Official club listing 9 PM–4 AM; check lineup and tickets.' ],
        [ 'NEW YEARS EVE COUNTDOWN', '2026-12-31 21:00', '', 'The Pearl, 881 Granville St, Vancouver', 'https://thepearlvancouver.com/tm-event/new-years-eve-countdown/', 'The Pearl / Seoul Society', 'arts', 'Doors 9 PM; Seoul Society presents; 19+. Performer/genre not confirmed.' ],
        [ 'Midnight Project NYE ft. Atura', '2026-12-31 21:00', '2027-01-01 03:00', 'Village Studios, 1024 Davie St, Vancouver', 'https://www.villagestudios.life/events/aturanye', 'Village Studios / Midnight Project', 'electronic', 'French house, disco and hard groove; venue lists 3 AM end, RA lists 4 AM. 19+.' ],
        [ '19:69 NYE', '2026-12-31 20:00', '2027-01-01 08:00', 'Vancouver (private location; details with organizer)', 'https://ra.co/events/2612293', '19:69 / Therapy Sound', 'electronic', 'Three floors; 10 DJs, ambient room, chess, garage and footwork. Location via organizer.' ],
        [ 'Platform9 x No Point Music: Into 2027', '2026-12-31 22:00', '2027-01-01 05:00', 'Platform9, 390 Industrial Ave, Vancouver', 'https://ra.co/events/2597078', 'Platform9 / No Point Music', 'electronic', 'Funktion-One system; Cenk b2b Gentt, Edu Isla, Thomas Workshop and &Rea.' ],
        [ 'Vertical Migration NYE', '2026-12-31 23:59', '2027-01-01 06:00', 'Vancouver (private location; details with organizer)', 'https://ra.co/events/2594313', 'Vertical Migration', 'electronic', 'RA lists 11:59 PM; event description says 12:30 AM Jan 1. Verify entry and location.' ],
        [ 'DOLLY presents... New Year\'s Eve Bash', '2026-12-31 22:00', '2027-01-01 05:00', 'Vancouver (private location; details with organizer)', 'https://ra.co/events/2578571', 'DOLLY', 'electronic', 'Innezz b2b SUBDIDI, Max Ulis and secret guest; private location. RA lists 5 AM end.' ],
        [ 'NOOSH YEAR\'S EVE with Julian Wild', '2026-12-31 21:00', '2027-01-01 07:00', 'Vancouver (private location; details with organizer)', 'https://ra.co/events/2596009', 'NOOSH', 'electronic', '10 DJs; techno and hard dance. Location with organizer.' ],
        [ 'TRANSITION 2027', '2026-12-31 22:00', '2027-01-01 06:00', 'Downtown Vancouver (private location; details with organizer)', 'https://ra.co/events/2610539', 'Lullabyvr', 'electronic', 'Techno and house; lineup TBA, 19+; $20 listed.' ],
        [ 'Midnight Cocktail NYE with Dane B2B DJ D.Dee', '2026-12-31 22:00', '2027-01-01 03:00', 'Inside Voices, 926 Main St (basement), Vancouver', 'https://ra.co/events/2594942', 'Pacific Rhythm', 'electronic', 'Sold out on RA at audit; official ticket resale queue active.' ],
        // Nearby dated community picks, not made-up recurrences.
        [ 'No AI Community Showcase', '2026-12-27 20:00', '', 'Red Gate, 1965 Main St, Vancouver', 'https://redgate.tv/tickets/', 'Red Gate Arts Society', 'music', 'Doors 8 PM; Lavender Flame, Live & Learn, Drywall Diners, Houseguest. $15.' ],
        [ 'Monday Vancouver Board Games', '2026-12-28 17:00', '2026-12-28 21:00', 'Waterfront Centre Food Court, 200 Burrard St, Vancouver', 'https://www.meetup.com/vancouverbg/events/317702945/', 'Vancouver Board Games', 'arts', 'Casual drop-in; organizer notes hosts may arrive after 5 PM.' ],
        [ '4Directions Lobe Fundraiser', '2026-12-30 18:30', '2026-12-30 21:30', 'Lobe, 713 E Hastings St, Vancouver', 'https://lobestudio.ca/new-events/4directions-lobe-fundraiser', 'Lobe / Strathcona Spatial Sound Society', 'music-tech', 'Venue and ticket listing: 6:30 PM doors; session 7 PM.' ],
        [ 'Seaglow', '2027-01-01 20:00', '', 'Red Gate, 1965 Main St, Vancouver', 'https://redgate.tv/tickets/', 'Red Gate Arts Society', 'music', 'Doors 8 PM; Semi, Lotophage and April. $15 advance / $20 door.' ],
        [ 'PHROG', '2027-01-03 20:00', '', 'Red Gate, 1965 Main St, Vancouver', 'https://redgate.tv/tickets/', 'Red Gate Arts Society', 'music', 'Doors 8 PM; Bleako’s Nuclear Disco, Princess Avenue, Lonely Crowd. $15 advance / $20 door.' ],
        [ 'Thievery Corporation', '2027-01-01 19:00', '', 'Commodore Ballroom, Vancouver', 'https://www.ticketmaster.ca/thievery-corporation-vancouver-british-columbia-01-01-2027/event/1100655CC8369AFE', 'Ticketmaster / Commodore Ballroom', 'music', 'Ticket listing 7 PM; confirm doors and set times.' ],
        [ "Monty Python's The Meaning of Life", '2027-01-01 14:00', '', 'Rio Theatre, 1660 E Broadway, Vancouver', 'https://riotheatretickets.ca/events/45976-monty-python-s-the-meaning-of-life', 'Rio Theatre', 'film' ],
        [ 'Kids in the Hall: Brain Candy', '2027-01-01 16:45', '', 'Rio Theatre, 1660 E Broadway, Vancouver', 'https://riotheatretickets.ca/events/45977-kids-in-the-hall-brain-candy', 'Rio Theatre', 'film' ],
        [ "David Lynch's Dune", '2027-01-01 19:00', '', 'Rio Theatre, 1660 E Broadway, Vancouver', 'https://riotheatretickets.ca/events/45978-david-lynch-s-dune', 'Rio Theatre', 'film' ],
        [ 'The Big Lebowski', '2027-01-01 22:00', '', 'Rio Theatre, 1660 E Broadway, Vancouver', 'https://riotheatretickets.ca/events/45979-the-big-lebowski', 'Rio Theatre', 'film' ],
        [ 'Stephanie Archer Bedside Manner Tour', '2027-01-14 19:00', '2027-01-14 21:30', 'The Beaumont Studios, Vancouver', 'https://thebeaumontstudios.com/event/stephanie-archer-bedside-manner-tour/', 'The Beaumont Studios', 'poetry', 'Author conversation and book signing' ],
        [ 'Arielle Beck, piano', '2027-01-24 15:00', '', 'Vancouver Playhouse, 600 Hamilton St, Vancouver', 'https://vanrecital.com/concert/arielle-beck-piano/', 'Vancouver Recital Society', 'classical' ],
        [ 'Dudok Quartet (Netherlands)', '2027-01-31 15:00', '', 'Vancouver Playhouse, 600 Hamilton St, Vancouver', 'https://friendsofchambermusic.ca/concert/dudok-quartet-netherlands/', 'Friends of Chamber Music', 'classical' ],
        [ 'The Laugh Gallery with Graham Clark', '2027-01-07 19:30', '', 'Little Mountain Gallery, 110 Water St, Vancouver', 'https://littlemountaingallery.ca/shows/the-laugh-gallery-with-graham-clark-42/', 'Little Mountain Gallery', 'comedy' ],
        [ 'Crowd Source Comedy', '2027-01-02 19:30', '', 'Little Mountain Gallery, 110 Water St, Vancouver', 'https://littlemountaingallery.ca/shows/crowd-source-comedy-11/', 'Little Mountain Gallery', 'comedy' ],
        [ 'You Can See Everything', '2026-12-26 13:00', '', 'Rio Theatre, 1660 E Broadway, Vancouver', 'https://riotheatretickets.ca/events/46069-you-can-see-everything', 'Rio Theatre', 'film' ],
        [ 'Petunia & The Vipers', '2026-12-26 20:00', '', 'Rio Theatre, 1660 E Broadway, Vancouver', 'https://riotheatretickets.ca/events/45840-petunia-the-vipers', 'Rio Theatre', 'acoustic', 'Live gig: doors 7:15 PM; show 8 PM' ],
        [ 'Nuisance Bear', '2026-12-29 13:45', '', 'Rio Theatre, 1660 E Broadway, Vancouver', 'https://riotheatretickets.ca/events/46150-nuisance-bear', 'Rio Theatre', 'film' ],
        [ 'The Invite', '2026-12-29 16:30', '', 'Rio Theatre, 1660 E Broadway, Vancouver', 'https://riotheatretickets.ca/events/46151-the-invite', 'Rio Theatre', 'film' ],
        [ 'When Harry Met Sally', '2026-12-29 19:00', '', 'Rio Theatre, 1660 E Broadway, Vancouver', 'https://riotheatretickets.ca/events/46152-when-harry-met-sally', 'Rio Theatre', 'film' ],
        [ 'Behemoth!', '2026-12-29 21:30', '', 'Rio Theatre, 1660 E Broadway, Vancouver', 'https://riotheatretickets.ca/events/46153-behemoth', 'Rio Theatre', 'film' ],
        [ 'Dune: Part Three (Presented in 70mm)', '2026-12-26 13:00', '', 'The Park Theatre, 3440 Cambie St, Vancouver', 'https://tickets.theparktheatre.ca/events/45983-dune-part-three-presented-in-70mm', 'The Park Theatre', 'film' ],
        [ 'Dune: Part Three (Presented in 70mm)', '2026-12-26 16:30', '', 'The Park Theatre, 3440 Cambie St, Vancouver', 'https://tickets.theparktheatre.ca/events/45984-dune-part-three-presented-in-70mm', 'The Park Theatre', 'film' ],
        [ 'Dune: Part Three (Presented in 70mm)', '2026-12-26 20:00', '', 'The Park Theatre, 3440 Cambie St, Vancouver', 'https://tickets.theparktheatre.ca/events/45985-dune-part-three-presented-in-70mm', 'The Park Theatre', 'film' ],
        [ 'Dune: Part Three (Presented in 70mm)', '2026-12-29 14:30', '', 'The Park Theatre, 3440 Cambie St, Vancouver', 'https://tickets.theparktheatre.ca/events/45992-dune-part-three-presented-in-70mm', 'The Park Theatre', 'film' ],
        [ 'Dune: Part Three (Presented in 70mm)', '2026-12-29 18:00', '', 'The Park Theatre, 3440 Cambie St, Vancouver', 'https://tickets.theparktheatre.ca/events/45993-dune-part-three-presented-in-70mm', 'The Park Theatre', 'film' ],
        [ 'Dune: Part Three (Presented in 70mm)', '2026-12-29 21:30', '', 'The Park Theatre, 3440 Cambie St, Vancouver', 'https://tickets.theparktheatre.ca/events/45994-dune-part-three-presented-in-70mm', 'The Park Theatre', 'film' ],
        // Historical provenance seeds support archive QA but don't imply full coverage.
        [ 'BlackGate: contemporary acoustic & electronic music', '2026-11-03 19:30', '', 'Roundhouse, Vancouver', 'https://www.musiconmain.ca/event/blackgate/', 'Music on Main', 'music' ],
        [ 'at the root: listening party, poetry & open mic', '2026-11-10 18:30', '2026-11-10 21:30', 'Lobe, 713 E Hastings St, Vancouver', 'https://roadrunner-red-yde9.squarespace.com/new-events', 'Lobe', 'poetry' ],
    ];
    return array_map( static function ( $item ) {
        return [
            'title' => $item[0], 'start' => suzy_vmc_at( $item[1] ),
            'end' => '' !== $item[2] ? suzy_vmc_at( $item[2] ) : 0,
            'location' => $item[3], 'url' => $item[4], 'source' => $item[5],
            'category' => $item[6], 'origin' => 'verified', 'time_note' => $item[7] ?? '',
        ];
    }, $raw );
}

function suzy_vmc_categories(): array {
    return [
        'all' => 'Everything', 'experimental' => 'Experimental & improv',
        'music-tech' => 'Music technology & sound art', 'music' => 'Live local music',
        'punk' => 'Punk, hardcore & psychobilly', 'metal' => 'Metal & heavy music',
        'indie' => 'Indie, alternative & noise rock', 'rock' => 'Hard rock & heavy rock',
        'classical' => 'Classical, chamber & choral', 'acoustic' => 'Acoustic, folk & roots',
        'jazz' => 'Jazz, blues & improvising musicians', 'hiphop' => 'Hip-hop, rap & R&B', 'electronic' => 'Electronic & underground dance',
        'jams' => 'Open mics & jams',
        'poetry' => 'Poetry & literature', 'ideas' => 'Philosophy & conversations',
        'arts' => 'Art & performance', 'film' => 'Cinema & film', 'comedy' => 'Stand-up, sketch & improv comedy',
    ];
}

/** Classify the event, not a substring of a performer name or its venue. */
function suzy_vmc_infer_category( string $title, string $fallback = 'arts' ): string {
    $t = html_entity_decode( $title, ENT_QUOTES | ENT_HTML5, 'UTF-8' );
    // Explicit non-music activities must win over the source's music default.
    if ( preg_match( '/\b(?:film screening|movie screening|cinema screening)\b/i', $t ) ) { return 'film'; }
    if ( preg_match( '/\b(?:stand[ -]up comedy|comedy|comedian|laugh gallery)\b/i', $t ) ) { return 'comedy'; }
    if ( preg_match( '/\b(?:wrestling|wrestlecore|craft workshop|beetle pinning|photo(?:s|graphy)? workshop|art exhibition|dance workshop)\b/i', $t ) ) { return 'arts'; }
    if ( preg_match( '/\b(?:spatial (?:sound|audio)|4d\s*sound|sound art|synth(?:s|esizer(?:s)?)?|modular|listening session|turntables?|music technolog\w*|audiovisual|electroacoustic|audio lab|soundscape)\b/i', $t ) ) { return 'music-tech'; }
    if ( preg_match( '/\b(?:improv(?:isation|ised|ized)?|free jazz|experimental|sound performance|karaoke|concurrence)\b/i', $t ) ) { return 'experimental'; }
    if ( preg_match( '/\b(?:poet(?:s|ry)?|literary|author|book launch|reading|spoken word|zine|story slam)\b/i', $t ) ) { return 'poetry'; }
    if ( preg_match( '/\b(?:philosoph\w*|discussion|conversation|lecture|talk|ethics?|tolstoy|ideas|salon)\b/i', $t ) ) { return 'ideas'; }
    if ( preg_match( '/\b(?:punk|hardcore|psychobilly|post-punk|ska-punk|crust punk)\b/i', $t ) ) { return 'punk'; }
    if ( preg_match( '/\b(?:metal|metalcore|deathcore|thrash|grindcore)\b/i', $t ) ) { return 'metal'; }
    if ( preg_match( '/\b(?:hard rock|heavy rock|stoner rock|hard rockabilly|hard rock concert)\b/i', $t ) ) { return 'rock'; }
    if ( preg_match( '/\b(?:indie|alternative rock|alt-rock|shoegaze|grunge|noise rock|garage rock|rock concert|rock band|rock and roll|rock & roll|emo)\b/i', $t ) ) { return 'indie'; }
    if ( preg_match( '/\b(?:techno|house music|hyperpop|algorave|dj sets?|drum (?:and|&) bass|electronic music|ambient music|rave)\b/i', $t ) ) { return 'electronic'; }
    if ( preg_match( '/\b(?:open mic|jam session|open jam|jazz jam|blues jam)\b/i', $t ) ) { return 'jams'; }
    if ( preg_match( '/\b(?:classical music|classical concert|chamber music|string quartet|piano recital|violin recital|symphony|symphonic|baroque music|early music|choral|choir|opera|classical)\b/i', $t ) ) { return 'classical'; }
    if ( preg_match( '/\b(?:hip[\s-]?hop|rap(?: music| concert| night)?|r&b|rhythm and blues|boom bap|turntablism)\b/i', $t ) ) { return 'hiphop'; }
    if ( preg_match( '/\b(?:acoustic|folk|bluegrass|americana|singer.songwriter|celtic music|roots music)\b/i', $t ) ) { return 'acoustic'; }
    if ( preg_match( '/\b(?:jazz|blues|bebop|hard bop|jazz fusion)\b/i', $t ) ) { return 'jazz'; }
    if ( preg_match( '/\b(?:concerts?|music|albums?|songs?|jazz|folk|gigs?|live bands?|dj|choral|choir|recital|quartet|quintet|sextet|trio|orchestra)\b/i', $t ) ) { return 'music'; }
    if ( preg_match( '/\b(?:art|film|screening|theatre|dance|gallery|exhibition|performance|festival|creative)\b/i', $t ) ) { return 'arts'; }
    return $fallback;
}

/** Reclassify older captured records as well as fresh feeds without another scrape. */
function suzy_vmc_record_category( array $event ): string {
    $title = (string) ( $event['title'] ?? '' );
    $source = (string) ( $event['source'] ?? '' );
    $venue = trim( (string) ( $event['location'] ?? '' ) );
    $category = (string) ( $event['category'] ?? 'arts' );
    $valid = suzy_vmc_categories();
    if ( ! isset( $valid[ $category ] ) || 'all' === $category ) { $category = 'arts'; }
    if ( ( $event['origin'] ?? '' ) === 'verified' ) { return $category; }
    // A venue appended by a secondary feed is not an event genre.
    if ( '' !== $venue ) {
        $title = preg_replace( '/\s+at\s+' . preg_quote( $venue, '/' ) . '\s*$/i', '', $title ) ?? $title;
    }
    // Explicit structured source genre takes priority over title guesses.
    $genre = (string) ( $event['genre'] ?? '' );
    if ( '' !== $genre ) {
        $hint = preg_match( '/(?:^|[,;\s])(?:house|electro|edm|trance)(?:$|[,;\s])/i', $genre ) ? 'electronic' : suzy_vmc_infer_category( $genre, '' );
        if ( isset( $valid[ $hint ] ) && ! in_array( $hint, [ 'all', 'music' ], true ) ) { return $hint; }
        if ( 'music' === $hint ) { $category = 'music'; }
    }
    if ( str_starts_with( $source, 'Quockerwodger Media' ) ) {
        // Confirmed live shows and stand-up acts observed in the December audit.
        // Keep these narrow: do not infer genres from a venue or an artist substring.
        if ( preg_match( '/^(?:Steph Tolev|Gianmarco Soresi)(?:\s|$)/i', $title ) ) { return 'comedy'; }
        if ( preg_match( '/^(?:Kingfisher Bluez Christmas Party|Tiny Habits|The Emo Nightmare Before Christmas)(?:\s|$)/i', $title ) ) { return 'indie'; }
        if ( preg_match( '/^(?:UNKLE|HOUSE PARTY RAVE)(?:\s|$)/i', $title ) ) { return 'electronic'; }
        if ( preg_match( '/^(?:Yaelokre|Pokey LaFarge|The Pineapple Thief|Keithmas XVII|Warm & Toasty: Tripledecker)(?:\s|$)/i', $title ) ) { return 'music'; }
        // This gig feed also carries comedy; retain explicit non-music evidence.
        $inferred = suzy_vmc_infer_category( $title, $category );
        return 'music' === $inferred && in_array( $category, [ 'punk', 'metal', 'indie', 'rock', 'classical', 'acoustic', 'jazz', 'hiphop', 'electronic', 'jams' ], true ) ? $category : $inferred;
    }
    if ( str_starts_with( $source, 'Rhythm Changes' ) ) {
        // Jazz calendar records are concerts even when titles are only artist names.
        $hint = suzy_vmc_infer_category( $title, 'music' );
        return in_array( $hint, [ 'experimental', 'jams' ], true ) ? $hint : 'jazz';
    }
    if ( str_starts_with( $source, '8EAST / NOW Society' ) && 'arts' === $category ) {
        return suzy_vmc_infer_category( $title, 'experimental' );
    }
    if ( str_starts_with( $source, 'Red Gate Arts Society' ) && 'arts' === $category ) {
        return suzy_vmc_infer_category( $title, 'music' );
    }
    if ( 'arts' === $category || 'music' === $category || 'music-tech' === $category ) {
        return suzy_vmc_infer_category( $title, $category );
    }
    return $category;
}

/** Live music is the umbrella filter, not a mutually exclusive genre. */
function suzy_vmc_matches_category( array $event, string $category ): bool {
    $actual = (string) ( $event['category'] ?? '' );
    if ( 'all' === $category || $actual === $category || ( 'arts' === $category && in_array( $actual, [ 'film', 'comedy' ], true ) ) ) { return true; }
    if ( 'music' !== $category ) { return false; }
    if ( in_array( $actual, [ 'punk', 'metal', 'indie', 'rock', 'classical', 'acoustic', 'jazz', 'hiphop', 'electronic', 'jams' ], true ) ) { return true; }
    return 'experimental' === $actual && ! preg_match( '/\bworkshops?\b/i', (string) ( $event['title'] ?? '' ) );
}

/** Validate all records before they can reach the public HTML or persistent history. */
function suzy_vmc_normalize( array $event ): ?array {
    $title = trim( (string) ( $event['title'] ?? '' ) );
    $url = trim( (string) ( $event['url'] ?? '' ) );
    $start = (int) ( $event['start'] ?? 0 );
    $parts = wp_parse_url( $url );
    if ( '' === $title || ! $start || ! is_array( $parts )
        || strtolower( (string) ( $parts['scheme'] ?? '' ) ) !== 'https'
        || empty( $parts['host'] ) || $start < strtotime( '2020-01-01T00:00:00Z' )
        || $start > time() + 730 * DAY_IN_SECONDS ) {
        return null;
    }
    // The venue confirmed one Keithmas show (7 PM doors), not two.
    // Match only the audited date, source, venue and event; never merge matinees into evenings.
    if ( str_starts_with( (string) ( $event['source'] ?? '' ), 'Quockerwodger Media' )
        && preg_match( '/^(?:Keithmas XVII - A Food\s?bank Fundrager|Warm & Toasty: Tripledecker) at Rickshaw Theatre$/i', $title )
        && preg_match( '/^Rickshaw Theatre(?:,|$)/i', (string) ( $event['location'] ?? '' ) ) ) {
        $day = wp_date( 'Y-m-d', $start, suzy_vmc_tz( $start ) );
        if ( '2026-12-12' === $day && str_starts_with( $title, 'Keithmas' ) ) {
            $title = 'Keithmas XVII - A Foodbank Fundrager';
            $start = suzy_vmc_at( '2026-12-12 19:00' );
        } elseif ( '2026-12-13' === $day && str_starts_with( $title, 'Warm & Toasty' ) ) {
            $title = 'Warm & Toasty: Tripledecker';
            $start = suzy_vmc_at( '2026-12-13 18:45' );
        }
    }
    // The Pearl lists 7 PM doors and 8 PM show for one Willi Carlisle occurrence.
    if ( str_starts_with( (string) ( $event['source'] ?? '' ), 'Quockerwodger Media' )
        && 'Willi Carlisle at The Pearl' === $title && 'The Pearl' === ( $event['location'] ?? '' )
        && '2026-12-09' === wp_date( 'Y-m-d', $start, suzy_vmc_tz( $start ) ) ) {
        $title = 'Willi Carlisle';
        $start = suzy_vmc_at( '2026-12-09 19:00' );
    }
    // NYE secondary-feed aliases verified against the organizer on Dec 25.
    // Match the exact local date, venue and known title; never merge generic same-venue events.
    if ( str_starts_with( (string) ( $event['source'] ?? '' ), 'Quockerwodger Media' )
        && '2026-12-31' === wp_date( 'Y-m-d', $start, suzy_vmc_tz( $start ) ) ) {
        $venue = (string) ( $event['location'] ?? '' );
        $aliases = [
            [ '/^NYE at Guilt & Co\\.?$/i', '/^Guilt & Co\\.?(?:,|$)/i', 'NYE with Dawn Pemberton & NaRai Dawn', '21:00' ],
            [ '/^Slow Jam Sundays at Commodore Ballroom$/i', '/^Commodore Ballroom(?:,|$)/i', 'SJS NYE – Slow Jam Sundays', '21:00' ],
            [ '/^Fortune Sound NYE 2027 at Fortune Sound Club$/i', '/^Fortune Sound Club(?:,|$)/i', 'Fortune Sound NYE 2027', '21:00' ],
            [ '/^NEW YEARS EVE COUNTDOWN at The Pearl$/i', '/^The Pearl(?:,|$)/i', 'NEW YEARS EVE COUNTDOWN', '21:00' ],
            [ '/^New Years Eve at Green Auto$/i', '/^Green Auto(?:,|$)/i', 'New Years Eve at Green Auto', '20:00' ],
        ];
        foreach ( $aliases as [ $title_pattern, $venue_pattern, $canonical, $hour ] ) {
            if ( preg_match( $title_pattern, $title ) && preg_match( $venue_pattern, $venue ) ) {
                $title = $canonical;
                $start = suzy_vmc_at( '2026-12-31 ' . $hour );
                break;
            }
        }
    }
    // Two dated Lobe listings verified against the show's public pages and ticket seller.
    $lobe_path = rtrim( (string) ( $parts['path'] ?? '' ), '/' );
    if ( in_array( strtolower( (string) $parts['host'] ), [ 'lobestudio.ca', 'roadrunner-red-yde9.squarespace.com' ], true ) ) {
        $day = wp_date( 'Y-m-d', $start, suzy_vmc_tz( $start ) );
        if ( '2026-12-30' === $day && '/new-events/4directions-lobe-fundraiser' === $lobe_path ) {
            $title = '4Directions Lobe Fundraiser';
            $start = suzy_vmc_at( '2026-12-30 18:30' );
            $event['end'] = suzy_vmc_at( '2026-12-30 21:30' );
        } elseif ( '2026-12-31' === $day && '/new-events/nye-party' === $lobe_path ) {
            $title = 'Lucky Star NYE at Lobe Studio!';
            $start = suzy_vmc_at( '2026-12-31 21:00' );
            $event['end'] = suzy_vmc_at( '2027-01-01 03:00' );
        }
    }
    $location = trim( (string) ( $event['location'] ?? '' ) );
    // The regional jazz feed labels all rooms Vancouver, including this Burnaby venue.
    if ( preg_match( '/^Admiral Pub(?:, Vancouver)?$/i', $location ) ) {
        $location = 'Admiral Pub, 4125 E Hastings St, Burnaby, BC';
    }
    $category = suzy_vmc_record_category( $event );
    $path = strtolower( rtrim( (string) ( $parts['path'] ?? '' ), '/' ) );
    $host = strtolower( (string) $parts['host'] );
    // Schedule pages can link different shows to the same tickets URL and hour.
    // Retain event-specific identity for those aggregator links.
    $identity = $host . $path . '|' . $start;
    // The official cinema ticket ID identifies one screening even if its time moves.
    if ( in_array( $host, [ 'riotheatretickets.ca', 'tickets.theparktheatre.ca' ], true ) && preg_match( '~^/events/\d+-[a-z0-9-]+$~D', $path ) ) {
        $identity = $host . $path;
    }
    if ( in_array( $host, [ 'redgate.tv', 'www.redgate.tv', 'www.rhythmchanges.ca', 'rhythmchanges.ca', 'upstartandcrow.com', 'quockerwodger.ca', 'www.quockerwodger.ca' ], true ) ) {
        $identity .= '|' . strtolower( preg_replace( '/[^\\p{L}\\p{N}]+/u', '', $title ) );
    }
    $end = (int) ( $event['end'] ?? 0 );
    return [
        'id' => sha1( $identity ),
        'title' => substr( $title, 0, 250 ),
        'start' => $start,
        'end' => $end >= $start ? $end : 0,
        'url' => $url, 'location' => substr( $location, 0, 200 ),
        'source' => substr( trim( (string) ( $event['source'] ?? '' ) ), 0, 100 ),
        'category' => $category,
        'genre' => substr( trim( (string) ( $event['genre'] ?? '' ) ), 0, 100 ),
        'time_note' => substr( trim( (string) ( $event['time_note'] ?? '' ) ), 0, 120 ),
        'origin' => ( $event['origin'] ?? '' ) === 'verified' ? 'verified' : 'feed',
        'captured_at' => (int) ( $event['captured_at'] ?? time() ),
    ];
}

/** Compatible with The Events Calendar public REST endpoint. */
function suzy_vmc_parse_tribe( array $json, array $source ): array {
    $events = [];
    foreach ( array_slice( is_array( $json['events'] ?? null ) ? $json['events'] : [], 0, 60 ) as $item ) {
        if ( ! is_array( $item ) ) { continue; }
        $local_start = (string) ( $item['start_date'] ?? '' );
        if ( ! preg_match( '/^20\d{2}-\d{2}-\d{2} \d{2}:\d{2}/', $local_start ) ) { continue; }
        $local_end = (string) ( $item['end_date'] ?? '' );
        try {
            $start = suzy_vmc_at( $local_start );
            $end = preg_match( '/^20\d{2}-\d{2}-\d{2} \d{2}:\d{2}/', $local_end ) ? suzy_vmc_at( $local_end ) : 0;
        } catch ( Exception $e ) { continue; }
        $venue = is_array( $item['venue'] ?? null ) ? $item['venue'] : [];
        $city = strtolower( trim( (string) ( $venue['city'] ?? '' ) ) );
        if ( '' !== $city && 'vancouver' !== $city ) { continue; }
        $events[] = [
            'title' => html_entity_decode( strip_tags( (string) ( $item['title'] ?? '' ) ), ENT_QUOTES, 'UTF-8' ),
            'start' => $start, 'end' => $end,
            'url' => (string) ( $item['url'] ?? '' ),
            'location' => (string) ( $venue['venue'] ?? $source['venue'] ),
            'source' => $source['label'],
            'category' => suzy_vmc_infer_category( (string) ( $item['title'] ?? '' ), $source['category'] ),
        ];
    }
    return $events;
}

/** Squarespace collections return Unix milliseconds, not PHP seconds. */
function suzy_vmc_parse_squarespace( array $json, array $source ): array {
    $events = [];
    $items = is_array( $json['items'] ?? null ) ? $json['items'] : [];
    foreach ( array_slice( $items, 0, 80 ) as $item ) {
        if ( ! is_array( $item ) || empty( $item['startDate'] ) ) { continue; }
        $start = (int) floor( (float) $item['startDate'] / 1000 );
        $end = ! empty( $item['endDate'] ) ? (int) floor( (float) $item['endDate'] / 1000 ) : 0;
        $slug = ltrim( (string) ( $item['urlId'] ?? '' ), '/' );
        $url = ! empty( $item['fullUrl'] ) && str_starts_with( (string) $item['fullUrl'], '/new-events/' )
            ? 'https://roadrunner-red-yde9.squarespace.com' . (string) $item['fullUrl']
            : 'https://roadrunner-red-yde9.squarespace.com/new-events/' . rawurlencode( $slug );
        if ( '' === $slug && empty( $item['fullUrl'] ) ) { continue; }
        $title = html_entity_decode( strip_tags( (string) ( $item['title'] ?? '' ) ), ENT_QUOTES, 'UTF-8' );
        $events[] = [
            'title' => $title, 'start' => $start, 'end' => $end,
            'url' => $url, 'location' => $source['venue'],
            'source' => $source['label'],
            'category' => suzy_vmc_infer_category( $title, $source['category'] ),
        ];
    }
    return $events;
}

function suzy_vmc_fetch_source( array $source ): array {
    $cache_key = 'suzy_vmc_source_' . md5( $source['id'] );
    $cached = get_transient( $cache_key );
    if ( false !== $cached && is_array( $cached ) ) { return $cached; }
    $events = [];
    $status = 'empty';
    if ( 'luma' === $source['kind'] ) {
        // Reuse the constrained Luma discovery parser and resolver. The cultural
        // title + Vancouver-city checks are intentionally stricter than tech.
        $result = suzy_fetch_vancouver_tech_events_from_html_luma(
            [ 'url' => $source['url'], 'source' => $source['label'], 'discovery' => true, 'max_details' => 8 ], false
        );
        $raw = is_array( $result ) ? ( $result['events'] ?? [] ) : [];
        foreach ( $raw as $event ) {
            $title = (string) ( $event['title'] ?? '' );
            $loc = strtolower( (string) ( $event['location'] ?? '' ) );
            if ( ! preg_match( '/music|sound|jazz|poetry|poet|literary|book|philosoph|artist|improv|performance|film|creative/i', $title )
                || ! str_contains( $loc, 'vancouver' ) || preg_match( '/vancouver\s*,?\s*(wa|washington)/', $loc ) ) { continue; }
            $event['category'] = suzy_vmc_infer_category( $title );
            $events[] = $event;
        }
        $status = ! empty( $events ) ? 'ok' : 'empty or blocked';
    } else {
        $response = wp_remote_get( $source['endpoint'], [
            'timeout' => 6, 'redirection' => 2,
            'limit_response_size' => 'humanitix' === $source['kind'] ? 2000000 : 1000000,
            'headers' => [ 'Accept' => 'ical' === $source['kind'] ? 'text/calendar' : ( in_array( $source['kind'], [ 'redgate', 'jazz_html', 'humanitix', 'beaumont_html', 'lmg_html', 'cinema_html' ], true ) ? 'text/html' : 'application/json' ),
                'User-Agent' => 'SuzyMusicCultureCalendar/1.1' ],
        ] );
        if ( is_wp_error( $response ) ) {
            $status = 'request error';
        } else {
            $http_code = (int) wp_remote_retrieve_response_code( $response );
            $body = (string) wp_remote_retrieve_body( $response );
            if ( $http_code >= 200 && $http_code < 300 && strlen( $body ) < ( 'humanitix' === $source['kind'] ? 2000000 : 1000000 ) ) {
                if ( 'ical' === $source['kind'] ) {
                    $events = suzy_vmc_parse_ical( $body, $source );
                } elseif ( 'redgate' === $source['kind'] ) {
                    $events = suzy_vmc_parse_redgate_html( $body, $source );
                } elseif ( 'humanitix' === $source['kind'] ) {
                    $events = suzy_vmc_fetch_humanitix_details( $body, $source );
                } elseif ( 'cinema_html' === $source['kind'] ) {
                    $events = suzy_vmc_parse_cinema_html( $body, $source );
                } elseif ( 'lmg_html' === $source['kind'] ) {
                    $events = suzy_vmc_fetch_lmg_details( $body, $source );
                } elseif ( 'beaumont_html' === $source['kind'] ) {
                    $events = suzy_vmc_fetch_beaumont_details( $body, $source );
                } elseif ( 'jazz_html' === $source['kind'] ) {
                    $events = suzy_vmc_parse_jazz_html( $body, $source );
                } else {
                    $data = json_decode( $body, true );
                    if ( is_array( $data ) ) {
                        $events = 'tribe' === $source['kind']
                            ? suzy_vmc_parse_tribe( $data, $source )
                            : suzy_vmc_parse_squarespace( $data, $source );
                    }
                }
                $status = ! empty( $events ) ? 'ok' : 'empty or unsupported format';
            } else {
                $status = 'HTTP ' . $http_code . ' / unavailable';
            }
        }
        // Some organizer sites expose iCalendar but block their JSON API.
        // Never mistake a failed JSON read for a claim that no events exist.
        if ( empty( $events ) && ! empty( $source['fallback_endpoint'] ) ) {
            $fallback = wp_remote_get( $source['fallback_endpoint'], [
                'timeout' => 6, 'redirection' => 2,
                'headers' => [ 'Accept' => 'text/calendar', 'User-Agent' => 'SuzyMusicCultureCalendar/1.1' ],
            ] );
            if ( ! is_wp_error( $fallback ) && (int) wp_remote_retrieve_response_code( $fallback ) === 200 ) {
                $events = suzy_vmc_parse_ical( (string) wp_remote_retrieve_body( $fallback ), $source );
                if ( ! empty( $events ) ) { $status = 'ok (organizer iCalendar fallback)'; }
            }
        }
    }

    // Stale-if-error: protect recently observed listings for at most 24 hours.
    // It avoids a single 403 making a whole venue vanish from "Upcoming".
    $good_key = 'suzy_vmc_good_' . md5( $source['id'] );
    if ( ! empty( $events ) ) {
        set_transient( $good_key, $events, DAY_IN_SECONDS );
    } else {
        $recent = get_transient( $good_key );
        if ( is_array( $recent ) && ! empty( $recent ) ) {
            $events = $recent;
            $status .= '; last good data (max 24h)';
        }
    }
    $payload = [ 'events' => $events, 'status' => $status ];
    set_transient( $cache_key, $payload, ! empty( $events ) ? 2 * HOUR_IN_SECONDS : 15 * MINUTE_IN_SECONDS );
    return $payload;
}

/** Link a secondary "artist at Venue" title to the same named room and start. */
function suzy_vmc_venue_occurrence_key( array $item ): string {
    $venue = trim( explode( ',', (string) ( $item['location'] ?? '' ), 2 )[0] );
    if ( '' === $venue || preg_match( '/^(?:vancouver|bc|online|tbd|venue tbd|unknown)$/i', $venue ) ) { return ''; }
    $title = (string) $item['title'];
    $title = preg_replace( '/\s+at\s+' . preg_quote( $venue, '/' ) . '\s*$/i', '', $title ) ?? $title;
    // Verified matching December 11 listings share the same group, room and time.
    if ( '8EAST' === strtoupper( $venue ) && (int) $item['start'] === suzy_vmc_at( '2026-12-11 20:00' )
        && preg_match( '/^(?:JP Carter[’\x27]s Fringe Bananas|Fringe Bananas: JP Carter \/ Tyson Naylor \/ Russell Sholberg \/ Jesus Caballero)$/iu', $title ) ) {
        $title = 'Fringe Bananas';
    }
    return strtolower( preg_replace( '/[^\p{L}\p{N}]+/u', '', $title ) ) . '|' . strtolower( $venue ) . '|' . $item['start'];
}

/** Identity + title/date cross-source dedupe for listings that share an organizer. */
function suzy_vmc_dedupe( array $events ): array {
    $by_id = [];
    $by_title_date = [];
    $by_venue_occurrence = [];
    foreach ( $events as $event ) {
        $item = is_array( $event ) ? suzy_vmc_normalize( $event ) : null;
        if ( null === $item ) { continue; }
        $key = strtolower( preg_replace( '/[^\p{L}\p{N}]+/u', '', $item['title'] ) ) . ':' . (string) $item['start'];
        // A current box-office observation supersedes an older safety-net time at the same ticket URL.
        $host = strtolower( (string) wp_parse_url( $item['url'], PHP_URL_HOST ) );
        if ( isset( $by_id[ $item['id'] ] ) && in_array( $host, [ 'riotheatretickets.ca', 'tickets.theparktheatre.ca' ], true ) ) {
            $previous = $by_id[ $item['id'] ];
            if ( 'feed' === $item['origin'] && ( 'verified' === $previous['origin'] || $item['captured_at'] >= $previous['captured_at'] ) ) { $by_id[ $item['id'] ] = $item; }
            continue;
        }
        $venue_key = suzy_vmc_venue_occurrence_key( $item );
        $id = $by_title_date[ $key ] ?? ( '' !== $venue_key ? ( $by_venue_occurrence[ $venue_key ] ?? null ) : null );
        if ( null !== $id ) {
            // Organizer detail beats secondary listings; verified records win first.
            $previous = $by_id[ $id ];
            $secondary = static fn ( $e ) => preg_match( '/^(?:Quockerwodger Media|Rhythm Changes)/', $e['source'] );
            if ( ( 'verified' === $item['origin'] && 'verified' !== $previous['origin'] )
                || ( 'verified' !== $previous['origin'] && $secondary( $previous ) && ! $secondary( $item ) ) ) {
                $by_id[ $id ] = $item;
            }
            $by_title_date[ $key ] = $id;
            if ( '' !== $venue_key ) { $by_venue_occurrence[ $venue_key ] = $id; }
            continue;
        }
        if ( isset( $by_id[ $item['id'] ] ) ) { continue; }
        $by_title_date[ $key ] = $item['id'];
        if ( '' !== $venue_key ) { $by_venue_occurrence[ $venue_key ] = $item['id']; }
        $by_id[ $item['id'] ] = $item;
    }
    return array_values( $by_id );
}

/** Preserve history in an autoload-disabled WordPress option, capped to 1500. */
function suzy_vmc_capture_history( array $events ): void {
    $existing = get_option( 'suzy_vmc_archive_v1', [] );
    $existing = is_array( $existing ) ? $existing : [];
    $merged = suzy_vmc_dedupe( array_merge( $existing, $events ) );
    usort( $merged, static fn ( $a, $b ) => $b['start'] <=> $a['start'] );
    $merged = array_slice( $merged, 0, 1500 );
    if ( $merged !== $existing ) {
        update_option( 'suzy_vmc_archive_v1', $merged, false );
    }
}

function suzy_vmc_collect(): void {
    $events = suzy_vmc_verified_events();
    $statuses = [];
    foreach ( suzy_vmc_sources() as $source ) {
        $result = suzy_vmc_fetch_source( $source );
        $events = array_merge( $events, $result['events'] );
        $statuses[] = [ 'label' => $source['label'], 'status' => $result['status'], 'count' => count( $result['events'] ) ];
    }
    $events = suzy_vmc_dedupe( $events );
    suzy_vmc_capture_history( $events );
    update_option( 'suzy_vmc_latest_v1', $events, false );
    update_option( 'suzy_vmc_source_status_v1', [ 'time' => time(), 'sources' => $statuses ], false );
}

/** The public request never synchronously scrapes multiple external websites. */
function suzy_vmc_events( ?int $now = null ): array {
    $now = $now ?? time();
    $latest = get_option( 'suzy_vmc_latest_v1', [] );
    $records = suzy_vmc_dedupe( array_merge(
        is_array( $latest ) ? $latest : [], suzy_vmc_verified_events()
    ) );
    $upcoming = array_values( array_filter( $records, static function ( $event ) use ( $now ) {
        $start = (int) $event['start'];
        $end = (int) ( $event['end'] ?? 0 );
        return $start >= $now || $end >= $now;
    } ) );
    usort( $upcoming, static fn ( $a, $b ) => $a['start'] <=> $b['start'] );
    return array_slice( $upcoming, 0, 300 );
}

function suzy_vmc_history( ?int $now = null ): array {
    $now = $now ?? time();
    $saved = get_option( 'suzy_vmc_archive_v1', [] );
    $records = suzy_vmc_dedupe( array_merge(
        is_array( $saved ) ? $saved : [], suzy_vmc_verified_events()
    ) );
    $past = array_values( array_filter( $records, static function ( $event ) use ( $now ) {
        $end = (int) ( $event['end'] ?? 0 );
        return ( $end > 0 ? $end : $event['start'] ) < $now;
    } ) );
    usort( $past, static fn ( $a, $b ) => $b['start'] <=> $a['start'] );
    return array_slice( $past, 0, 1500 );
}

function suzy_vmc_schedule(): void {
    if ( ! wp_next_scheduled( 'suzy_vmc_refresh' ) ) {
        wp_schedule_event( time() + 60, 'hourly', 'suzy_vmc_refresh' );
    }
}
add_action( 'init', 'suzy_vmc_schedule' );
add_action( 'suzy_vmc_refresh', 'suzy_vmc_collect' );
add_action( 'wp_enqueue_scripts', static function (): void {
    if ( suzy_vmc_is_route() ) {
        wp_enqueue_style( 'suzy-vancouver-music-culture', get_template_directory_uri() . '/assets/css/vancouver-music-culture.css', [], '1.0.0' );
    }
}, 15 );


/**
 * Exact public path makes the new page deployable without a manual WordPress
 * dashboard post/create operation. Does not intercept unrelated slugs.
 */
function suzy_vmc_is_route(): bool {
    if ( is_admin() ) { return false; }
    $path = trim( (string) wp_parse_url( (string) ( $_SERVER['REQUEST_URI'] ?? '' ), PHP_URL_PATH ), '/' );
    $site_base = trim( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ), '/' );
    if ( '' !== $site_base ) {
        if ( ! str_starts_with( $path, $site_base . '/' ) ) { return false; }
        $path = substr( $path, strlen( $site_base ) + 1 );
    }
    return $path === 'vancouver-music-culture';
}
add_filter( 'pre_handle_404', static function ( $preempt ) {
    if ( suzy_vmc_is_route() ) { status_header( 200 ); return true; }
    return $preempt;
}, 10, 1 );
add_filter( 'redirect_canonical', static function ( $url ) {
    return suzy_vmc_is_route() ? false : $url;
} );
add_filter( 'template_include', static function ( $template ) {
    if ( ! suzy_vmc_is_route() ) { return $template; }
    $target = get_template_directory() . '/page-vancouver-music-culture.php';
    if ( ! is_file( $target ) ) { return $template; }
    global $wp_query;
    if ( $wp_query instanceof WP_Query ) { $wp_query->is_404 = false; }
    status_header( 200 );
    return $target;
}, 99 );


