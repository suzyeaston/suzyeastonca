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
