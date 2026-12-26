# Vancouver Events filter QA

Explicit guide searches render only the guide results, not the independent
NYE/cinema programme or the full calendar. Explicit calendar filters render
the full-calendar results without the guide. Landing retains the independent
drawers. A selected neighbourhood or archive year with no records stays selected.

## Reproduce

- /vancouver-events/?yve_mood=weird&yve_when=tonight&yve_debug=1#filter-diagnostics
  reproduces the search shape. On Dec 26, 2026, at 12:38 AM Vancouver local time,
  Tonight means Dec 26 5 PM inclusive through Dec 27 midnight exclusive.
  Dec 31 is excluded. Check the live report's actual timestamp and window.
- /vancouver-events/?yve_browse=1&yve_day=2026-12-31&yve_debug=1#filter-diagnostics
  matches Dec 31 starts only, even if a relative period is selected.

Click Filter diagnostics or inspect the DevTools Console group
[Vancouver Events] Filter QA. Download QA JSON to share a reproduction.
Diagnostics stay enabled through both search forms and calendar pagination.
Use Exit diagnostics to stop generating the report.

The same predicates drive displayed results and first-failed-rule counts.
The report includes normalized filter context, server evaluation time, date
bounds, public event identity, start, venue, source, topics, rejection reason,
rank and selection status. The total accounts for every normalized evaluated
record. Up to 500 rows are retained, prioritizing displayed and matched rows.
Eligible starts can exceed three picks due to ranking and title deduplication.

No visitor identifiers or raw text queries are included; normalized query
length is sufficient to identify an active text filter. No new server logs,
analytics or local storage. Ordinary web-server logging is unchanged.
The report audits captured records and selection, not scraper completeness
or live ticket availability.

## Production baseline — Dec 26, 2026 (about 1:06–1:08 AM Vancouver time)

The deployed filter diagnostics returned 434 upcoming occurrences. Read-only
HTTP checks inspected the actual server-rendered trace, not predicted listings.
All 28 combinations of seven moods and four original windows passed the
date-bound, topic, local-area, count, shortlist and isolated-view checks.
Nine additional calendar queries passed: Dec 31 with a period override (52),
tech next 7 days (8), Gastown next 7 days (17), punk next 7 days (2), Rio
cinema text/topic (16), no-match text (0), page 2 (24 of 434), November 2026
archive (24 of 407), and grassroots next 7 days (24 of 112). Counts are
snapshots, not promises about future source refreshes.

The logic still had editorial defects despite those mechanical passes:
- Weird / week had 43 matches, including routine comedy. The open mic at
  Little Mountain Gallery ranked ahead of spatial sound at Lobe.
- Noise / week recommended the same comedy open mic because it had an open-mic
  facet even though the venue was listing comedy.
- Quiet / week included 40 starts and two film titles in its three picks;
  Dune was the only quiet / tonight recommendation.

Changes: explicit mood-specific rejection reasons, sound-art ranking for weird,
heavy/independent live music preference for noise, acoustic/jazz/classical/
literary quiet choices, a remaining-today window, chronological alternatives
for every same-scope eligible start, and clear city-only guide scope. The
diagnostics count featured cards separately from remaining matching starts.
Movie and comedy browsing remain available as their own moods and in the
unfiltered index. No events are created, removed, or retimed by these rules.
Sources remain incomplete, with captured genre labels that can still be wrong.

Regression fixtures cover the live examples and all 35 updated mood/window
combinations against a frozen Vancouver clock. The production HTTP baseline
does not establish visual/mobile browser QA or live ticket availability.

## Artwork

The static portrait is an original pixel-art illustration from the south side
of Robson Square looking north toward the historic Vancouver Art Gallery.
The rink is below Robson Street, with a shallow glass dome and street-level
terrace behind it. The gallery is farther north, not directly at the top of
an invented continuous staircase. The bird sculpture on the north stairs
is Abraham Etungat's *Bird of Spring*; it is not featured in this viewpoint.
No new sculpture or UBC/gallery storefront signage is invented.

Layout and photographic references:
- https://www.robsonsquare.com/about-us/
- https://www.robsonsquare.com/app/uploads/sites/662/2024/06/Robson-Square_Facility-Rental_Info_Package-2024_v.2.pdf
- https://council.vancouver.ca/20160420/documents/cfsc1c.pdf
- https://covapp.vancouver.ca/PublicArtRegistry/ArtworkDetail.aspx?ArtworkId=77
- https://www.vancouverisawesome.com/events-and-entertainment/downtown-vancouver-free-outdoor-ice-skating-rink-robson-square-open-7912616
- https://www.getyourguide.com/vancouver-l189/yvr-layover-vancouver-city-sightseeing-private-tour-t495884/

The scene remains a stylized interpretation, not a surveyed rendering. Both
homepage and guide use the same static WebP with a new cache-busting version
and updated descriptive alt text; no animation.

For repeatable read-only post-deploy checking, run
`python3 scripts/qa_vancouver_event_filters.py` against production (or pass
`--base-url` for staging). It checks 35 guide combinations and nine calendar
queries with four concurrent requests. It compares the new guide's rendered
event IDs against the diagnostic match set and does not print event contents.
