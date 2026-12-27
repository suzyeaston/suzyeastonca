# Vancouver hockey in the Events hub

Added a separate Sports / Hockey scene, Canucks and Goldeneyes team facets, a
Hockey night guide mood, and a single Hockey shortcut on the homepage radar and
Events. Surprise me permits official hockey starts but Grassroots continues
to exclude professional sports. The existing date, neighbourhood, search,
save/export and diagnostic paths are shared. No new full homepage panel.

## Official data

- NHL: https://api-web.nhle.com/v1/club-schedule-season/VAN/now (actual response
  confirmed 2026-12-26, 88 games across current/preseason schedule). Only timed
  upcoming scheduled Vancouver home games at Rogers Arena, non-neutral and
  not postponed or completed.
- PWHL: https://www.thepwhl.com/en/teams/vancouver-goldeneyes/schedule
  (official server-rendered vike pageContext schedule data). Only timed
  Goldeneyes home games at Pacific Coliseum, with explicit scheduled status.
  UTC dates are converted using the site's Vancouver permanent Pacific time
  helper, which uses UTC−07:00 after March 2026, not the inconsistent ET labels.
- Cross-checks: https://www.ticketleader.ca/events/detail/pwhl-vancouver-single-game-tickets-2027
  and https://www.nhl.com/canucks/news/game-notes-canucks-vs-sharks-121926.
  The Goldeneyes' calendar download includes a misleading placeholder for
  Detroit on Apr 17, 2027, which the official schedule actually marks TBA.
  Suppress TBA rather than misstate a puck-drop time.
- Venue addresses: https://rogersarena.com/contact-us/ and
  https://pne.ca/plan-your-visit/.

Both live sources were fetched for schema inspection on Dec 26, 2026.
Expected upcoming counts at that snapshot: 24 Canucks games and 9 Goldeneyes
games with confirmed scheduled starts (not including the TBA Detroit game).
The NHL home starts on Dec 28 and 30 are 7:30 pm Vancouver time. Goldeneyes
next home start Jan 2 is 5 pm. The Calgary game Dec 26 and Goldeneyes'
Edmonton Takeover Tour Jan 23 must not enter the local calendar.

The site caches independently for 3 hours; failed refreshes retry after 15
minutes and use last-good data for no more than 48 hours, marked stale.
If no last-good capture is available, the hockey view shows an unavailable
source and direct official schedule links. Source structure changes may
temporarily reduce coverage. No inventory, game-length guesses, away games,
watch parties, standings, or historical hockey import. Existing archives
remain network-free. Playoff games are included only when listed and timed
at the primary home arena. Season roll-forward follows the official sources.
