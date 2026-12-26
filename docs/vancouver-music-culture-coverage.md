# Vancouver Music & Culture calendar

Implementation: November 13, 2026. This is a neighbourhood-scale cultural index, not a general concert ticket marketplace. Focus: independent and experimental music, spatial audio, music technology, poetry and literary salons, philosophy, talks, artist-run spaces, and cultural workshops.

## Sources and coverage

Four independent automatic adapters are configured, each with its own error reporting: (1) 8EAST / NOW Society via The Events Calendar public WordPress JSON endpoint, (2) Roundhouse via the same event-plugin format but an independent host, (3) Lobe via its Squarespace event collection JSON, and (4) public Luma Vancouver discovery screened for cultural topics and Vancouver venue location. These JSON endpoints are adapter attempts, not guaranteed integration agreements. The linked organizers may block requests or change formats, and the admin source health view makes this explicit.

Another dozen direct-source links include Western Front, Music on Main, VPL Author Events, Pandora's Collective, Vancouver Curiosity Club, Heart of the City, Eastside Culture Crawl, The Wise, and New Forms Media Society. Their inclusion as links is not a claim that they have fully automated ingestion.

The hourly WP-Cron job refreshes sources with bounded requests and transient failure caches. Public page requests use already captured listings and a small individually verified set of dated listings, without blocking on network calls. WP-Cron is traffic-dependent; if it is disabled or traffic is absent, the remote feeds may become stale.

## Historical archive and interpretation

Saved options are suzy_vmc_latest_v1, suzy_vmc_archive_v1, and suzy_vmc_source_status_v1. They are stored non-autoloaded. The archive retains at most 1,500 normalized records, never discards history because a source feed is empty, and groups by year/start month. The earliest verified seed records are not a complete historical backfill. Empty months are marked as unknown rather than claiming zero cultural events, and the archive never implies verified attendance.

Date parsing uses Vancouver permanent UTC-7 after March 8, 2026 and historic IANA rules before then; Squarespace timestamps are milliseconds converted to Unix seconds. Discovery links require culturally relevant title keywords and Vancouver locations; remote URLs are fixed source endpoints, event links must use HTTPS, and all public fields are escaped.

## Original organizers and dated launch examples

- 8EAST Nov 14 improvisation: https://www.8east.ca/event/fall-improvisation-workshops-2026-matthew-ariaratnam/
- Roundhouse Constellation Nov 13: https://www.roundhouse.ca/event/constellation-festival/2026-11-13/
- Curiosity Club Nov 15 Tolstoy discussion: https://vancouvercuriosityclub.com/events/how-much-land-does-a-man-need-tolstoy-on-greed-secur-06350f242559-226f31b0
- Pandora's Collective Nov 17 poetry gallery: https://www.pandorascollective.com/art--poetry-in-the-gallery.html
- VPL Nov 18 Twisted Poets: https://vpl.bibliocommons.com/v2/events/69698d252c65973d00181b3f
- Lobe Nov 18 immersive listening: https://roadrunner-red-yde9.squarespace.com/new-events/mycoglossia-album-listening-session-in-4d-sound
- Western Front Nov 21 Six Turntables: https://www.westernfront.ca/events/six-turntables
- 8EAST Nov 25 Improv Karaoke: https://www.8east.ca/event/improv-karaoke-67/
- Music on Main Dec 9–11 Winter Solstice: https://www.musiconmain.ca/event/music-for-the-winter-solstice-2026/

One source discrepancy: 8EAST's Concurrence #14 calendar lists Nov 19, but a description mentions Nov 18; the verified seed follows the calendar date and should be rechecked with the organizer.

## Delivery and post-merge QA

The exact public route /vancouver-music-culture/ is served by the theme without requiring a new WordPress Page post. Other slugs are untouched. The CSS is route-scoped; the Projects page and homepage tech-calendar teaser link to this calendar. SEO title and canonical are defined in the existing meta helper.

Tests: php -l inc/vancouver-music-culture.php; php -l page-vancouver-music-culture.php; php tests/VancouverMusicCultureTest.php; node --test __tests__/vancouver-music-culture.test.js __tests__/homepage-vancouver-tech-events.test.js; python3 scripts/theme_deploy_manifest.py validate after generating existing social-card assets.

After merge, verify HTTP 200 and stylesheet, initial seed records across categories, organizer links, category/year controls, archive caveat, mobile layout, and site navigation. In admin mode, inspect source-status results after WP-Cron runs. Do not assume blocked sources produced records. Live visual QA is intentionally after merge.


## November 13: independent venue discovery audit

The first launch only linked twelve organizers, with some obvious missing corners of Vancouver's scene. Research cross-checked artist-run organizations (PAARC), organizers' own published calendars, Vancouver Magazine's December 2025 independent-venue guide, Rhythm Changes' November 2026 jazz gig list, and Upstart & Crow's live event pages.

The directory now contains **26 distinct browse-only links**, grouped across:
- Experimental audio & media: existing 8EAST, Lobe, Western Front, Music on Main, New Forms, plus VIVO Media Arts and UNIT/PITT (including its documented intimate jazz programming).
- Indie gigs & small jazz rooms: Red Gate, Green Auto, Wise Hall, Tyrant Studios, Frankie's Jazz Club, Guilt & Company, Fox Cabaret, Rogue Folk Club, plus Rhythm Changes as an **independent jazz listings calendar**, not a venue.
- Poetry and ideas: VPL, Pandora's, Curiosity Club, Upstart & Crow, Vancouver Poetry House, Artspeak and Word Vancouver.
- Broader arts programming: Roundhouse, Heart of the City and Eastside Culture Crawl.

Primary sources: https://redgate.tv/schedule/ ; https://www.vivomediaarts.com/programming ; https://www.unitpitt.ca/portfolio/caff/ ; https://upstartandcrow.com/events/ ; https://www.vancouverpoetryhouse.com/vanslam/ ; https://www.rhythmchanges.ca/gig-list-vancouver/ ; https://www.foxcabaret.com/ ; https://www.tyrantstudios.com/ . Green Auto public show discovery links to https://do604.com/venues/green-auto instead of asserting an official standalone calendar.

**Exclusion:** Massy Arts Society's homepage (https://massyarts.com/) says permanently closed. It is not added as an active gallery listing. Massy Books is a separate ongoing bookshop; no assumptions about programming at its former gallery were made.

Three individually dated, linked literary listings were seeded from Upstart & Crow's own event detail pages: Michael Foy (Nov 13, 6:30–8pm), Lisa Baldissera (Nov 26, 6:30pm; unknown end), and Gregor Craigie (Dec 1, 6:30pm; unknown end). No recurring dates or event times were invented. Upstart & Crow specifically warns that Eventbrite sometimes displays incorrect times; use its official event page for reference.

**Important distinction:** These additional directory links do NOT turn into automatic collected events. The four existing feed adapters are unchanged until endpoint reliability can be confirmed. More links improve discovery, not automatic coverage. QA should verify grouped links on mobile, direct venue destinations, and that the homepage's next-event preview and tech calendar were not changed.


## November 14, 2026: bringing venues into the actual event feed

**QA gap:** The directory has 26 venues/organizers, but only four were configured for automatic collection. Browsable venue links do not automatically create event cards.

There are now **seven separate configured sources**, with a fallback for one of the originals:

| Source | Collector | Coverage caveat |
| --- | --- | --- |
| 8EAST | Existing JSON; fallback to https://www.8east.ca/events/?ical=1 | The iCalendar content type was observed; WP-Cron still needs live QA |
| Upstart & Crow | JSON; fallback https://upstartandcrow.com/events/?ical=1 | Upcoming event list verified, JSON/ICS availability on production unconfirmed |
| Red Gate | Bounded official HTML https://redgate.tv/tickets/ | Times are **doors**, never claimed to be show starts |
| Rhythm Changes | Bounded jazz listing https://www.rhythmchanges.ca/gig-list-vancouver/ | Secondary source, known Vancouver-city venue whitelist, verify with the venue |
| Roundhouse | Existing JSON | Could block requests |
| Lobe | Existing Squarespace JSON | Format may change |
| Luma discovery | Existing citywide title/venue filter | Limited venue matching |

### Source and safety notes

Red Gate's dated organizer ticket page lists events such as GOLERS (Nov 13), EVIL SUMMER CAMP (Nov 15), Ruby Jones (Nov 18) and CODE-22 (Nov 26). The parser accepts only dated names with explicitly published door hours, resolves the year only when the stated weekday agrees with a date near collection, and puts the **doors-not-show-start** qualification visibly on the calendar and homepage preview. It does not invent show times.

The independent Rhythm Changes November listings include Tyrant Studios, Frankie's, 8EAST, Guilt & Co. and other small Vancouver rooms. The source is not the venue operator: each listing keeps attribution, notes secondary-source uncertainty and excludes suburbs and unknown locations rather than guessing.

The Upstart & Crow events list is dated and publicly browsable, including Nov 26 and December literary discussions. The two attempted structured calendar endpoints (JSON then ICS) are **not yet verified from WordPress production**. The 8EAST ICS response was observed to have text/calendar content, providing a potentially more reliable alternative to JSON.

ICS parsing uses timed entries only; cancels and untimed all-day dates are skipped. All source URLs are fixed in code with content-size and event caps. Transient failures can reuse a source's last known good result for at most 24 hours, preserving upcoming events without claiming indefinitely fresh coverage. Historical records are not deleted when feeds fail. Same-time items sharing a venue tickets URL are deduplicated using title as well as date.

**Configured is not confirmed working:** WP-Cron is traffic-dependent, and each source has a per-source count/status visible to logged-in WordPress administrators. Live checks after merge must verify actual ingestion, not just the presence of source configuration.

### Post-merge QA

Inspect the upcoming calendar, category filters and archived listings. After an hourly WP-Cron refresh, check administrator source statuses and counts for all seven sources. Verify Red Gate door-time warnings, new small-room jazz listings including Tyrant and Frankie's, Upstart literary results, source-attribution labels and absence of suburban dates. Confirm homepage preview and Vancouver Tech Events remain intact.


## November 28: underground frequencies

Added Quockerwodger Media's public iCalendar endpoint (https://www.quockerwodger.ca/ical/shows.ics, observed text/calendar) as the eighth collector. It uses the existing bounded timed ICS adapter, conservative Vancouver-city checks, source attribution and existing cron/cache. Explicit genre labels and title keywords support punk, metal and indie filters; unknown genres remain generic. Feed payload and WordPress production ingestion still need verification. Six dated Rickshaw organizer listings provide immediate coverage, with door-time notes and the Pointed Sticks sold-out status observed November 28. See https://rickshawtheatre.com/ for changes. Source time differences can still yield duplicate occurrences; check during QA. CiTR/Discorder, SHiNDiG, Powerchord, Punk BC and the Rickshaw are browse links, not claimed automatic feeds. The hub adds quick genre filters and compact responsive gig cards while retaining archive and saved lineup. Post-merge: check source count/status after cron, location filtering, duplicate shows, genre filters, mobile readability and save/export.

## December 1, 2026: Humanitix and Gallery @ Artech

The public [Aaron Wylder concert listing](https://events.humanitix.com/aaron-wylder-songs-for-a-winter-s-night)
confirms December 1, 7:30 pm doors, 8 pm show, 10 pm scheduled end, at
Gallery @ Artech, 336 E 1st Ave, Vancouver. The collector had no Humanitix
source. Add a verified dated fallback (not a recurring event), plus the
[organizer profile](https://events.humanitix.com/host/gallery-at-artech) and
[Vancouver music discovery](https://humanitix.com/us/events/ca--bc--vancouver/trending--music)
as independent automatic sources.

Only canonical Humanitix event links are fetched, at most 12 per source
per refresh; JSON-LD must identify a timed event physically in Vancouver,
Canada, not a nearby municipality or online event. Existing hourly collection,
source cache, deduplication, history and unified calendar are reused.
Fixture tests cover details, location checks, bounded links, time parsing,
deduplication and archive transition. Public source pages were checked, but
live WordPress HTTP ingestion is not established by fixture tests; the
upstream pages may change or block requests. Check source status after deployment.

## December 25: Independent culture & cinema marquee

- Expanded the conservative Vancouver venue-name allowlist (PNE Forum, Guilt & Co., Beaumont, Fortune, etc.) and bounded ICS scan. The live Quockerwodger payload could not be retrieved in the audit, so the location-filter hypothesis remains unconfirmed in production. Added December 29 fixture coverage.
- Added explicit classical/chamber, acoustic/folk, jazz/blues, hip-hop/R&B, heavy rock, film and comedy categories; broad live music remains an umbrella. Titles, published genres and source information drive classification; don't infer from the performer alone.
- Configured scoped automatic adapters for https://thebeaumontstudios.com/events/, Little Mountain Gallery and the Laugh Gallery, and the two box-office calendars https://riotheatretickets.ca/events/ and https://tickets.theparktheatre.ca/. Exact occurrence dates and same-host links only; no imagined weekly shows. No public-page scraping: hourly collector and existing cache. HTML adapters were written against organizer page patterns observed in public search results; live payload/WordPress ingestion requires post-merge verification.
- Dated safety-net listings include December 29 PNE/Guilt & Co./Little Mountain Gallery/China Cloud/ANZA events; Jan 7 Graham Clark, Beaumont NYE, and classical recitals. Theatre showtimes link directly to the box office. The original marquee showed up to eight upcoming rows per theatre in a seven-day window (superseded below); no captured rows is not a claim of closure.
- Directory links to Early Music Vancouver, Friends of Chamber Music, Vancouver Recital Society, VSO, Rogue Folk Club, Fortune Sound Club and Blueprint are browse-only until verified integration. 
- VHS recurring open house remains unconfirmed for December 29: deliberately do not generate holiday recurrences.

## December 25: NYE 2026 / ring in 2027

The upcoming hub has a seasonal, editorial New Year's Eve cabinet (Dec 18 through Vancouver-local midnight Jan 1). This is one researched 2026 edition, not a generated annual recurrence. It uses the existing normalized event IDs and save/export controls; separate Park screenings stay individually selectable. The section hides expired and explicitly cancelled/sold-out entries, but no live ticket inventory is asserted. The separately labeled VanCity Pinball holiday hours (1–10 PM Dec 31, https://vancitypinball.com/) are a walk-in activity, not an archived event. DCTRL and Vancouver Hack Space are browse links only because no dated NYE build night was confirmed.

Official sources checked Dec 25: Red Gate tickets and schedule (https://redgate.tv/tickets/), GD/BC's ticket listing and The American (https://www.theamerican.bar/upcomingevents), Dawn Pemberton (https://dawnpemberton.ca/nye-2027/; artist lists music at 9 PM, while https://tockify.com/guiltandcompany/pinboard shows an 8 PM calendar block), Fox Cabaret, Beaumont, VANTEK's promoter listing on RA (https://ra.co/events/2594259), Twisted (https://twisted.ca/cirquenye/), Rolla's official TicketLeader schedule, Vancouver Civic Theatres, Rio and Park box-office detail pages. Exact event URLs live in the dated seed records. Unknown end times are not estimated. Prices reflect organizer-published snapshots, not availability; verify before attending. No confirmed metal/classical NYE concert was invented.

Regression tests cover the date and URL/title match (including shared ticket pages), grouped but distinct screening IDs, unavailable entries, expiry and overnight performance times. No new collector or third-party dependency. PHP and browser rendering are not available in this executor; rely on CI for the PHP suite, and verify the public page/mobile layout and feed deduplication after deployment.

## December 25 follow-up: Grassroots radar and compact marquee

- Added fourteen organizer/promoter-sourced Dec 31 occurrences: Lobe Lucky Star (spatial audio, breakbeat, amapiano), Pale Fire vinyl, Cobalt and Strange Fellows punk, Astoria darkwave/industrial, Glitch arcade, Casa Copal kirtan, Conscious Lab Emergence, EXHILAR8, Waldorf, Birdhouse, Ziggy's, Red Room and Gorg-O-Mish. Alongside the previous twelve occurrences, including two Park screenings, the dated safety net has 26 NYE listings. Six picks are visible initially; additional picks remain available in an expandable section and via the full Dec 31 calendar.
- Also checked Red Gate's Dec 27, Jan 1 and Jan 3 bills, Dec 28 board games, Thievery Corporation Jan 1, Lobe's Dec 30 fundraiser and four Rio Jan 1 screenings. The first week is not a guarantee of comprehensive coverage. The Lobe venue page and ticket listing give 6:30 PM doors and 7 PM session for 4Directions (not the earlier Squarespace calendar time). Lucky Star has a 3 AM ticket-listing vs 4 AM studio-calendar discrepancy; retain the earlier end with a note. The dated normalization aliases apply only to those two URL paths and dates. No inferred ticket availability, dates or recurring events.
- Five newly checked organizers/calendar links are browse-only, not new collector integrations. No unverified Dec 31 BC + AI, DCTRL or Vancouver Hack Space gathering is added.
- Opt-in grassroots discovery mixes real hands-on tech, hacker culture, music, cinema, comedy, literature and selected creative gatherings; generic personal/leisure listings remain searchable without being labelled technology. The editorial lens is intentionally selective, not a statement of event quality. All listings remain available.
- Date picker takes precedence over relative window; local date sections preserve occurrence IDs and pagination, and the seasonal board links directly to Dec 31. No empty-date heading claims that nothing is happening. Marquee groups exact film/show titles and local dates, retains each individual official box-office URL, and expands beyond five title groups without truncating showtimes. No images or flashing animations; square-bulb CSS, readable letterboards, wrapped links and touch-size controls.
- QA fixtures exercise the 26 dated NYE records, source-corrected Lobe time, local dates across the year boundary, distinct cinema links, duplicates, cancelled/sold-out states, malformed inputs, cross-scene discovery and preservation of the ordinary calendar. Live ticket inventory, source health, and rendered mobile layout remain deployment checks.

- Final regular-listing spot check: [Vancouver Vibe Coders' Dec 26 organizer listing](https://www.meetup.com/vancouver-vibe-coders/events/317726562/) confirms 10 AM–noon hands-on AI building at The Golden Horn Turkish Bakery & Cafe, 2857 Cambie St. [ASI discussion organizer listing](https://www.meetup.com/vancouver-discussing-ai-safety-and-existential-risk/events/317729461/) confirms 5–7 PM at Amazing Brentwood in Burnaby; it belongs under AI rather than security. Scope both corrections to the exact dated occurrences. YG BUILD CLUB's [captured Luma event](https://luma.com/m95jkxsu) and [indexed description](https://yourculdesac.com/ca/bc/vancouver/events/2026-12-26-yg-build-club-fe6b63) describe interdisciplinary creative/project work, not a developer-specific event; keep it discoverable as grassroots arts. Tests cover all three.
