# Infrastructure archive

Durable WordPress database table `{prefix}suzy_infrastructure_archive` (schema version 1), separate from live cache/options. One record per category and upstream source ID; no age-based expiry. Atomic upsert preserves earliest observation, latest collected report, and maximum observed affected customers for power. Retention is subject to site database backups and any future explicit retention policy.

- Power: BC Hydro province-wide active records (including planned work, labelled separately), polled every five minutes via WP-Cron and normal live requests. Only complete successful polls mark absent records “no longer listed”; no exact restoration inferred.
- Transit: qualifying major alerts only, from successful live/fallback observations (not stale cache). First/last collections are not service start/end; no restoration inferred from disappearance.
- Telecom: qualifying individual regional carrier notices and attributed news reports. Source report timestamps, geography, provider names and explicit reported restoration retained. Multiple source reports may refer to one outage, so record counts are not incident counts.
- Migration: imports available 30-day transit/telecom options, the previously documented December 7 TransLink shutdown and December 8 Bell/TELUS disruption, and any valid current cached power snapshot. Lost snapshots cannot be reconstructed; older coverage is incomplete.
- Existing recent 30-day sections and live alerts stay unchanged. Filterable, paginated read-only archive at `/wp-json/lousy-outages/v1/infrastructure-history?category=all&page=1`, linked on Lousy Outages. Pages of 25, no archive fetch until opened.

WP-Cron runs when WordPress cron is triggered; continuous monitoring depends on the site's cron configuration, feed uptime and database availability. No third-party API keys or private source data recorded. Production migration/table creation and visual verification are deployment QA items.
