# Site analytics (free, first party)

The production WordPress deployment provisions the free Independent Analytics
plugin from WordPress.org via the site's existing, single CLI WordPress bootstrap.
The setup prints a clear warning instead of claiming analytics is active if the
host fails to confirm activation. An incomplete installation is not retried automatically. If it warns, open Plugins > Add New in the
WordPress dashboard and install/activate Independent Analytics there. No extra account,
license fee, tracking cookie for visitors, separate analytics server, or Google
Analytics tag is required. Do not opt in to optional diagnostic sharing unless
the owner chooses to. The deployment reads back activation, and subsequent
deployments respect administrator deactivation/removal. WordPress manages
plugin updates; review available security updates in its Plugins screen.

## Owner workflow

- Open the **Analytics** menu in WordPress admin after deployment and skip
  optional data sharing. Start with visitors, views, sessions, pages and referrers.
- In Analytics > Settings > Tracking Rules, keep administrator and logged-in
  visits excluded (the plugin defaults). For visits while signed out, use the
  optional administrator exclusion cookie on your own devices, or ignore your
  own confirmed IP if stable. Do not block an unverified/shared IP. On mobile,
  sign into WordPress in the same browser used to check the site.
- In Wordfence > Tools > Live Traffic, select Security Only. Leave its firewall
  and other security controls enabled. This is a separate site-owner setting.
- Wait for at least a week of post-install data. This cannot reconstruct old
  visits. Referrers may be absent due to apps/browser privacy; JavaScript-capable
  bots can still resemble people and blockers can suppress measurements.
- Use Google Search Console for search impressions, queries and clicks. UTM
  links can be used, but dedicated campaign reporting may require Pro; do not
  upgrade just to measure basic traffic.
- Mention self-hosted analytics in the site's privacy information, and review
  retention using plugin settings. Never commit analytics exports or IPs.

## Crawl and social metadata

The vanilla calendar URLs remain public and canonical. WordPress's virtual
robots.txt discourages repeated filter URLs; a checked-in robots.txt reflects
the same rules if a static file is used. The events hub marks internal filter
and pagination links nofollow, not outbound organizer links. Bots may ignore
these signals; the deployment intentionally does not edit server-level
robots.txt or block them at the firewall. Verify live robots.txt. If it is
served from a static root file, update that file separately without replacing
unrelated directives.

The default social preview points to already-deployed harbour pixel art, not
the missing arcade PNG. Article-specific preview images remain intact. The
square default uses the summary Twitter card.

## QA and rollback

Check the Deploy to Production run for the verified activation message.
Afterwards visit a public page in an anonymous browser, use the Analytics
dashboard to confirm it appears, then verify a logged-in admin visit is
excluded. Check the homepage and a filtered calendar still render, that their
canonical URLs are unchanged, and that the default Open Graph image returns
200. Do not treat the Wordfence log as the source of analytics truth.

Revert the theme change if needed. To stop tracking, deactivate Independent
Analytics in WordPress; future scheduled theme deploys respect that decision.
Remove its data only using its documented uninstall/reset controls if desired;
the deploy does not delete analytics data.
