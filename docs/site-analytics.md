# Site analytics

Independent Analytics was installed on 2026-12-20 and the owner subsequently
requested its removal because the counts did not reflect expected blog visits.
The **Remove WordPress Analytics** workflow uses the existing production SSH
secrets and native WP-CLI to uninstall only Independent Analytics. It verifies
that the plugin and its directory are absent. It is idempotent and requires no
theme upload, new credentials or changes to Wordfence. No reinstall action is
available. The old PHP and WP-CLI installers are removed from main. Do not rerun
historical installer jobs.

The workflow runs QA without production secrets on pull requests and runs
removal only on main when its workflow/script changes or by explicit dispatch.
Check for the VERIFIED uninstall message; a failed connection or missing
confirmation means production state is unknown. The uninstall uses the normal
plugin uninstall routine without any separate analytics database purge. Keep
the previous provisioning marker as a safeguard against historical installer
runs. If analytics is intentionally reintroduced, retire this removal workflow
first.

For alternative traffic estimates, review cPanel access reports or Google
Search Console. Referrer filters, logged-in exclusions, blockers and bot
filtering make traffic totals from different sources non-equivalent.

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

