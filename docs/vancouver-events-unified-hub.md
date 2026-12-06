# Vancouver Events: One calendar, several scenes

## Intent
Combine the existing Vancouver Tech Events and Vancouver Music & Culture calendars at the **presentation layer**, while keeping each collector and historical archive the source of truth.

Public route: **/vancouver-events/**

The new URL is a theme-managed exact route, so it is available without creating another WordPress Page post. The original `/vancouver-tech-events/` and `/vancouver-music-culture/` routes remain working for deep source exploration and archived coverage. No forced redirects at launch.

## One shared feed

- Upcoming tech: `suzy_get_vancouver_tech_events()['events']` (its existing 30-minute cache and source behavior).
- Upcoming cultural listings: `suzy_vmc_events()` (already cached; no new network requests).
- Tech archive: `suzy_vte_archive_listings()` (persisted source-observed listings plus verified backfill).
- Culture archive: `suzy_vmc_history()` (separate persistent index plus verified seeds).
- Shared presentation adapter: `inc/vancouver-events.php`.
- Rendering: `page-vancouver-events.php` and `assets/css/vancouver-events.css`.

No data migration or new external feed adapters. This avoids breaking existing event ingestion and keeps useful historical records in place.

## Filtering design

| Control | Values | Why |
| --- | --- | --- |
| View | Upcoming, Historical archive | Same URL for the two timelines |
| Scene | Everything, Tech, Music & Culture | Broad entry point |
| Topic | Seven tech and six cultural categories | Detailed, source-aware filtering |
| When (upcoming) | All, next 7, 30, or 90 days | Practical planning windows |
| Year + month (archive) | Years that have records, all months or specific month | Event-listing history/trend exploration |
| Search | Title, venue/location, source/organizer | Venue discovery without 26-item dropdown |
| Pagination | 24 records/page | Keep mobile readable and archive bounded |

Parameters are namespaced (`yve_view`, `yve_track`, `yve_topic`, `yve_period`, `yve_year`, `yve_month`, `yve_q`, `yve_page`) to avoid clashing with WordPress's own public `page`, `year` and other query variables. Form submissions are server-rendered, keyboard accessible and work without JavaScript. Filters are combinable; bad values reset to safe defaults.

## Deduplication, provenance and boundaries

- Normalize source records only if title, timestamp and external event URL exist.
- Two appearances with **the same normalized title and exact start time** become a single card with multiple scene/topic badges and combined source attribution. This is conservative: different event titles on a shared Red Gate ticket URL remain distinct.
- Organizer-verified detail links take precedence when duplicate records disagree, but source names and category memberships are retained.
- Venue and source text stays visible. The source's explicit `time_note`, including Red Gate **doors time, not show time**, is retained.
- The archive is a record of **captured listings**, not proof that attendance or the event itself occurred. Missing months are shown as unknown rather than zero attendance.
- Tech and culture source limits and upstream blocking remain real constraints. Combining datasets does **not** mean every local event is covered. The source owners keep collecting under their own existing contracts.

## Navigation

- The homepage's Tech teaser links to `/vancouver-events/?yve_track=tech`, and its Music & Culture teaser links to `/vancouver-events/?yve_track=culture`. The original specialist source pages remain linked nearby.
- The homepage project selector has a single `Vancouver Events` entry.
- Projects includes the unified event browser alongside the underlying specialist implementations.
- Both specialist pages link back to the unified browser.
- Dedicated title, description and canonical link in `inc/seo.php`.

## QA and staged adoption

1. CI must pass PHP lint, behavior-level fixture tests, Node integration tests, existing Tech and Music & Culture suites, and production manifest validation.
2. **Before merging** review PR screenshots/markup for filters, mobile wrapping, accessible controls, visual continuity and correctness of time labels.
3. **After merging** inspect production `/vancouver-events/`, combined upcoming cards, source URLs, dates, filtering, paging and archive year/month. Confirm that filtering Tech shows the same tech records and filtering Culture shows the same cultural records as their focused pages.
4. Check a known event appearing in both sources is shown once; check two distinct shows using the same venue ticket URL remain distinct. Verify no newly created record is missing its source or time note.
5. Keep existing specialist routes public while the combined page is QA'd. Consider a later PR to simplify the two separate homepage teaser panels after visual feedback.

## Development tests

- `php -l inc/vancouver-events.php && php -l page-vancouver-events.php`
- `php tests/VancouverEventsHubTest.php`
- `node --test __tests__/vancouver-events-hub.test.js`
- Existing `Vancouver Music & Culture QA` workflow includes the new tests plus the prior regressions and theme manifest validation.

The combined layout is the proposed first iteration: an upcoming/archive switch, scene/topic filters and searchable event list. No map, RSVP workflow, tickets, account system or speculative recommendation algorithm is added in this PR.

## Dec 1: City Quest / hacker district

The public Luma calendars for Vancouver Cyber Meetups, VanLUG and Vancouver Tech Week
are configured as three additional tech sources (24 total). The DCTRL source
keeps its existing slug and ID but reflects its current organizer name.
The aggregate cache version is bumped. Public calendars were verified; actual
WordPress ingestion remains to be checked. VanLUG is regional, so the existing
tech collector may show Metro Vancouver locations as well as city events.

The unified hub has non-exclusive topic facets across both source tracks:
security/CTF, radio/mesh, hardware, privacy, FOSS, game jams, robotics,
creative coding, hackathons, electronic music, jams and immersive art.
Classification uses title keywords and specific organizer hints; it is not
exhaustive or a claim about any participant. Topic IDs and existing event IDs
stay unchanged; filters and saved lineup are compatible. The mission board
shows real unfiltered counts for the selected timeline, not fabricated scores.
The homepage ranking boosts hands-on topics without removing the existing
BC+AI preference. Keyboard focus, mobile layout and reduced-motion remain.
Additional hacker and cultural portals are clearly browse-only links; VHS
recurrence and additional cultural feed adapters require separate validation.

## City Quest geography and weather
Neighborhood tags use explicit venue/location strings and a conservative venue lookup,
not geocoding or official boundary polygons. Unidentified locations remain unknown.
The neighborhood filter composes with topic, scene, time and search, including archive
and pagination. Zone counts are for the whole selected timeline.
Open-Meteo supplies a shared Vancouver citywide hourly forecast for the next seven
days via a fixed-coordinate, no-key request; one response is cached for 30 minutes
(empty response for ten). Temperatures are Celsius, precipitation probability is
not a rain guarantee, and forecast data is attributed. No predictions are shown
for past, online, out-of-city or beyond-range listings. A missing forecast does not
break the calendar. No user location is collected. Open-Meteo's free hosted endpoint
is for non-commercial use; if the site's usage changes, configure
SUZY_YVR_WEATHER_DISABLED=true in wp-config.php until a compliant service is chosen.
Live production data and visual layout still need verification after deployment.

## Active neighbourhood navigation and Canadian English
The world map and the filter dropdown now share only neighbourhoods with matching
listings after scene, topic, time and text filters; the all-neighbourhoods option
remains available even with zero results. The unknown-location bucket is retained
when populated. A stale deep link to an empty neighbourhood resets to all areas
with an explicit notice. Internal keys and existing URLs remain compatible.
Public labels use Canadian English; proper names, source titles and identifiers
are not rewritten. WordPress database posts and external embedded content are
outside the repository copy audit.

## Dec 6: more reliable location labels and creative-technology discovery

Venue aliases are evaluated against location text, not organizer names or guesses
from event titles. Roundhouse remains Yaletown; Lobe / 713 E Hastings is Strathcona;
Waves Howe and Z-Space / 505 Hamilton are Downtown; Henry Angus is UBC;
Killer Ice Cream is Kitsilano; St. Andrew's-Wesley is West End.
If only Vancouver is explicit, show a separate city-only bucket rather than
pretending the neighbourhood is known. Online and regional events remain separate,
and genuinely unidentified locations stay unknown. City-only listings can use
the existing citywide forecast; virtual, regional and unknown ones cannot.

Venue references: https://lobestudio.ca/about, https://creativebc.com/2020/08/lobe/,
https://wavescoffee.ca/location/howe/, https://z-space.ca/space/,
https://www.heritagesitefinder.ca/location/505-hamilton-st-vancouver-bc,
https://ubcproperties.com/project/henry-angus-building/,
https://killericecream.ca/contact/, https://standrewswesley.com/our-location/.

The tech collector now also subscribes directly to the public Z-Space Luma calendar
(https://luma.com/zspace; calendar ID confirmed through https://news.z-space.ca/calendar/).
Creative tech title matching includes computer simulation, digital twins,
worldbuilding and TouchDesigner; not all simulations are presumed to be AI.
The verified Dec 5 event https://luma.com/lw2uk2s2 is retained as a dated
fallback, classified as creative tech, and legacy aliases are reconciled on archive
read without deleting history. The aggregate cache version is bumped.
No external geocoder or additional per-card requests. Production ingestion and
visual QA remain to be checked.
