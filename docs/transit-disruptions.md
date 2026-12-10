# YVR transit disruptions

Runs in the WordPress theme beside the BC Hydro panel, outside the digital-provider alert/notification pipeline. The board is always visible; the homepage and events calendars display an inline warning only for major travel disruptions or a recent, explicitly unverified positive report. No event cancellation or route-specific routing claim is inferred.

## Sources and polling

- Primary: enhanced TransLink GTFS-RT JSON at `https://s3.ca-central-1.amazonaws.com/translink-realtime-alerts-prod/alerts_enhanced.json`. Requires no API key. Reject malformed feeds or feed timestamps older than 15 minutes.
- Backup: existing classic JSON at `https://getaway.translink.ca/api/allalerts`, used if the primary feed fails. This feed lacks a global freshness timestamp, so only recently updated active major alerts (within three hours) are displayed as fallback reports. An empty fallback cannot establish an all-clear.
- Optional official X recent-search API: configure the server-only constant or environment variable `SUZY_TRANSLINK_X_BEARER` with a token that has recent-search access. It checks only @TransLink's original posts from the last 30 minutes, on feed failure when there is no qualifying classic alert. API requests are backed off on error; no paid credentials are bundled or required for the two JSON sources. The direct official X link is always on the board. No unverified scraping or third-party social posts.
- On feed failure, recent previous positive reports remain visibly stale for up to 30 minutes; otherwise status is unknown, never clear.
- WordPress cron schedules collection every two minutes (actual timing depends on the site's WP-Cron runner). The front end also refreshes every two minutes while visible; the shared server cache avoids a request for every page view. Only a fresh primary feed can show no major disruption.
- The bounded log retains up to 100 observed alert IDs over 30 days. Last observed is not restoration time. A source-verified historical note records the Dec 7, 2026 systemwide shutdown separately. No retroactive reconstruction is implied.

## Severity

Systemwide/networkwide or all-line disruption with operational impact; major rail/ferry shutdown/delays; critical systemwide emergency. Ignore ordinary bus trip cancellations, detours, stop moves, platform changes, planned maintenance and expired/upcoming notices. The panel uses actual official alert language instead of inventing affected venues.

## Tests

`php tests/transit-disruptions-test.php` tests the GTFS and classic normalizers, incident capture and failure modes. `node --test __tests__/transit-disruptions.test.js` tests all display contexts and failure state. Both are included in Vancouver Tech Events QA. Post-merge QA should verify live endpoint, on-page styling, production cron, and a simulated systemwide incident; X requires separate credential setup before live API QA.
