const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

test("unified calendar uses existing data owners without scraping directly", () => {
  const src = read("inc/vancouver-events.php");
  assert.match(src, /suzy_get_vancouver_tech_events\(\)/);
  assert.match(src, /suzy_vmc_events\( \$now \)/);
  assert.match(src, /suzy_vte_archive_listings\( \$now \)/);
  assert.match(src, /suzy_vmc_history\( \$now \)/);
  assert.match(src, /function suzy_yvr_events_normalize/);
  assert.match(src, /function suzy_yvr_events_merge/);
  assert.match(src, /function suzy_yvr_events_filter/);
  assert.match(src, /array_unique/);
  assert.doesNotMatch(src, /wp_remote_get|curl_exec|file_get_contents\s*\(/);
  assert.doesNotMatch(src, /update_option|wp_schedule_event|set_transient/);
});

test("hub is deployed and routed independently of the focused pages", () => {
  const fn = read("functions.php");
  const manifest = read("scripts/theme_deploy_manifest.py");
  const src = read("inc/vancouver-events.php");
  const seo = read("inc/seo.php");
  assert.match(fn, /require_once get_template_directory\(\) \. '\/inc\/vancouver-events\.php';/);
  for (const p of ["inc/vancouver-events.php", "page-vancouver-events.php", "assets/css/vancouver-events.css"]) {
    assert.ok(manifest.includes('"' + p + '"'), p + " must deploy");
  }
  assert.match(src, /return \$path === 'vancouver-events';/);
  assert.match(src, /pre_handle_404/);
  assert.match(src, /redirect_canonical/);
  assert.match(src, /template_include/);
  assert.match(src, /wp_enqueue_style\( 'suzy-vancouver-events'/);
  assert.match(seo, /Vancouver Events \| Tech, Music, Art & Culture/);
  assert.match(seo, /home_url\( '\/vancouver-events\/' \)/);
  assert.match(read("page-vancouver-tech-events.php"), /suzy_render_vancouver_tech_events_html/);
  assert.match(read("page-vancouver-music-culture.php"), /suzy_vmc_history\(\)/);
});

test("one accessible page supports browsing scenes, topics, dates, search and archive", () => {
  const page = read("page-vancouver-events.php");
  assert.match(page, /<h1[^>]*>Vancouver Events<\/h1>/);
  assert.match(page, /aria-label="Explore the city"/);
  assert.match(page, /yve_view.*archive.*#events/);
  assert.match(page, /id="events"/);
  assert.match(page, /name="yve_view"/);
  for (const f of ["yve_track", "yve_topic", "yve_q", "yve_period", "yve_year", "yve_month"]) {
    assert.ok(page.includes('name="' + f + '"'), f + " filter exists");
  }
  assert.match(page, /<form action="/);
  assert.match(page, /method="get"/);
  assert.match(page, /class="yve__event-list"/);
  assert.match(page, /id="yve-lineup"/);
  assert.match(page, /id="yve-lineup-count"/);
  assert.match(page, /data-yve-save/);
  assert.match(page, /data-yve-event=/);
  assert.match(page, /data-yve-export="ics"/);
  assert.match(page, /data-yve-export="csv"/);
  assert.match(page, /esc_attr\( wp_json_encode/);

  assert.match(page, /role="status"/);
  assert.match(page, /aria-label="Event results pages"/);
  assert.match(page, /yve__histogram/);
  assert.match(page, /incomplete coverage|incomplete|missing month means/i);
  assert.match(page, /time_note/);
  assert.match(page, /esc_html\( \$event\['title'\] \)/);
  assert.match(page, /esc_url\( \$event\['url'\] \)/);
  assert.match(page, /esc_attr\( \$filters\['q'\] \)/);
  assert.match(page, /target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(page, /wp_remote_get\(/);
});

test("homepage and Projects navigate to one hub without removing older source pages", () => {
  const tech = read("parts/home-vancouver-tech-events.php");
  const music = read("parts/home-vancouver-music-culture.php");
  const home = read("page-home.php");
  const radar = read("parts/home-vancouver-event-radar.php");
  assert.match(home, /parts\/home-vancouver-event-radar/);
  assert.match(radar, /suzy_yvr_events_records/);
  const projects = read("page-projects.php");
  const legacyTech = read("inc/vancouver-tech-events.php");
  const legacyCulture = read("page-vancouver-music-culture.php");
  assert.match(tech, /home_url\( '\/vancouver-events\/\?yve_track=tech' \)/);
  assert.match(music, /home_url\( '\/vancouver-events\/\?yve_track=culture' \)/);
  assert.match(home, /Vancouver Events/);
  assert.match(home, /home_url\( '\/vancouver-events\/' \)/);
  assert.match(projects, /Vancouver Events \/ Unified Calendar/);
  assert.match(projects, /Configured automated sources.*separate from the larger browse-only venue directory/);
  assert.match(legacyTech, /Browse all Vancouver events/);
  assert.match(legacyCulture, /All Vancouver events/);
  assert.match(tech, /\/vancouver-tech-events\//);
  assert.match(music, /\/vancouver-music-culture\//);
});

test("filters use namespaced query keys instead of reserved WordPress query vars", () => {
  const src = read("inc/vancouver-events.php");
  const page = read("page-vancouver-events.php");
  for (const key of ["view", "track", "topic", "year", "month", "period", "q", "page"]) {
    assert.ok(src.includes("'yve_" + key + "'"), "collector reads namespaced " + key);
    assert.ok(page.includes("yve_" + key), "page links use namespaced " + key);
  }
  assert.match(src, /max\( 1, min\( 500,/);
  assert.match(src, /preg_match\( '\/\^20\\d\{2\}\$\/'/);
  assert.match(src, /strlen|substr/);
  assert.match(src, /return \$path === 'vancouver-events';/);
});

test("responsive styling is isolated to the hub, not the two original calendars", () => {
  const css = read("assets/css/vancouver-events.css");
  assert.match(css, /\.yve__event-list/);
  assert.match(css, /\.yve__tag--tech/);
  assert.match(css, /\.yve__tag--culture/);
  assert.match(css, /\.yve__filter-panel/);
  assert.match(css, /@media \(max-width: 620px\)/);
  assert.match(css, /:focus-visible/);
  assert.doesNotMatch(read("assets/css/vancouver-music-culture.css"), /\.yve__event/);
});

test("mission board uses real timeline counts, cross-scene filters and accessible navigation", () => {
  const page = read("page-vancouver-events.php");
  const css = read("assets/css/vancouver-events.css");
  const src = read("inc/vancouver-events.php");
  for (const facet of ["hacker:all","hacker:radio","hacker:hardware","hacker:security","hacker:foss","hacker:games","hacker:robotics","hacker:creative","hacker:privacy","hacker:build","culture:electronic","culture:jams","culture:immersive"]) {
    assert.ok(src.includes(facet));
    assert.ok(page.includes(facet));
  }
  assert.match(page, /\$facet_counts/);
  assert.match(page, /aria-labelledby="yve-mission-title"/);
  assert.match(page, /'yve_track'=>'all'/);
  assert.match(page, /aria-current="page"/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /yve__district-grid/);
  assert.match(page, /browse-only/);
});

test("neighborhood and forecast are integrated without changing archive semantics", () => {
 const page = read("page-vancouver-events.php"), src = read("inc/vancouver-events.php"), weather=read("inc/vancouver-events-weather.php");
 assert.match(page, /name="yve_hood"/);
 assert.match(page, /yve__zone-grid/);
 assert.match(page, /Open-Meteo/);
 assert.match(src, /suzy_yvr_neighborhood/);
 assert.match(weather, /timeformat=unixtime/);
 assert.match(weather, /forecast_days=7/);
 assert.match(weather, /set_transient/);
 assert.match(read("scripts/theme_deploy_manifest.py"), /inc\/vancouver-events-weather\.php/);
});

test("world map and dropdown keep a selected zero-match neighbourhood with Canadian copy", () => {
 const page=read("page-vancouver-events.php"), src=read("inc/vancouver-events.php");
 assert.match(page, /Choose your neighbourhood/);
 assert.match(page, /Neighbourhood filters/);
 assert.match(src, /All neighbourhoods/);
 assert.equal((page.match(/foreach \( \$active_hoods as \$zone => \$label \)/g)||[]).length,2);
 assert.match(page, /\$hood_empty/);
 assert.match(page, /suzy_yvr_selected_neighbourhoods/);
 assert.doesNotMatch(page, /Showing all matching areas instead/);
 assert.match(src, /function suzy_yvr_neighbourhood_counts/);
 assert.doesNotMatch(page, /Choose your neighborhood|>Neighborhood<\/label>/);
});


test("BC + AI is the first direct tech community calendar", () => {
  const page = read("page-vancouver-events.php");
  assert.match(page, /aria-label="Tech and hacker community sources"/);
  assert.ok(page.includes("[ 'BC + AI'=>'https://luma.com/vancouver-ai', 'DCTRL'"));
});


test("Pixel Suzy is a real, compact guide using a downtown portrait and server-rendered choices", () => {
  const page = read("page-vancouver-events.php");
  const artwork = "assets/brand/suzy-robson-art-gallery.webp";
  const home = read("page-home.php");
  const homeArtwork = "assets/brand/suzy-granville-portrait.webp";
  assert.ok(page.includes(artwork) && home.includes(homeArtwork));
  assert.ok(!home.includes(artwork), "the homepage uses its own Granville portrait");
  assert.match(page, /Vancouver Art Gallery · Robson Square/);
  assert.match(home, /Granville &amp; Smithe/);
  const portal = home.match(/<a class="home-pixel-hero__art home-pixel-loop home-pixel-loop--portal"[\s\S]*?<\/a>/);
  assert.ok(portal, "the whole portrait is one native link");
  assert.match(portal[0], /home_url\( '\/vancouver-events\/#suzy-guide' \)/);
  assert.ok(portal[0].includes(homeArtwork));
  assert.match(portal[0], /Find a side quest →/);
  assert.match(read("assets/css/home-yvr-radar-deck.css"), /\.home-pixel-loop--portal:focus-visible/);
  assert.ok(read("scripts/theme_deploy_manifest.py").includes('"' + homeArtwork + '"'));
  const homePortrait = fs.readFileSync(path.join(root, homeArtwork));
  assert.equal(homePortrait.subarray(0,4).toString(), 'RIFF');
  assert.equal(homePortrait.subarray(8,12).toString(), 'WEBP');
  assert.ok(homePortrait.length < 800000, "homepage portrait stays under 800 KB");
  assert.doesNotMatch(page, /data-home-motion|data-motion-src|suzy-granville-intro\.gif/);
  assert.doesNotMatch(page, /after work today lol/i);
  const portrait = fs.readFileSync(path.join(root, artwork));
  assert.equal(portrait.subarray(0,4).toString(), 'RIFF');
  assert.equal(portrait.subarray(8,12).toString(), 'WEBP');
  assert.ok(portrait.length < 800000, 'portrait stays under 800 KB');
  assert.ok(fs.existsSync(path.join(root, artwork)), "events artwork must be present");
  assert.ok(read("scripts/theme_deploy_manifest.py").indexOf('"' + artwork + '"') >= 0);
  assert.ok(read("scripts/theme_deploy_manifest.py").indexOf('"' + artwork + '"') < read("scripts/theme_deploy_manifest.py").indexOf('"page-vancouver-events.php"'));
  assert.match(page, /Work's done\. What's our side quest\?/);
  assert.match(page, /name="yve_mood"/);
  assert.match(page, /name="yve_when"/);
  assert.match(page, /suzy_yvr_guide_search/);
  assert.ok(page.indexOf('id="suzy-guide"') < page.indexOf('id="new-years-eve"'));
  for (const id of ["new-years-eve","cinema","filters","events"]) {
    assert.match(page, new RegExp('<details id="' + id + '"[^>]*data-yve-drawer'));
  }
  assert.match(page, /\$calendar_open \? ' open'/);
  assert.match(page, /Name: Vancouver Events/);
  assert.match(read("assets/css/vancouver-events.css"), /\.yve__guide-mood input:focus-visible/);
});

test("explicit searches cannot render unrelated seasonal or cinema cards", () => {
  const page = read("page-vancouver-events.php");
  assert.match(page, /suzy_yvr_events_scope\( \$filters, \$_GET \)/);
  assert.match(page, /'landing' === \$scope && \$nye \) : \?>\s*<details id="new-years-eve"/);
  assert.match(page, /'landing' === \$scope \) : \?>\s*<details id="cinema"/);
  assert.match(page, /'guide' !== \$scope \) : \?>\s*<details id="filters"/);
  assert.match(page, /'calendar' !== \$scope \) : \?>\s*<section id="suzy-guide"/);
  assert.match(page, /\$guide_result\['from'\]/);
  assert.match(page, /\$guide_result\['until'\]/);
  assert.doesNotMatch(page, /\$guide_choice\['when'\] = 'tomorrow'/);
  assert.match(page, /'guide' === \$scope \? \$browse_url \. '#events'/);
});
test("filter trace is opt-in, escaped, request-local and persists across both forms", () => {
  const page = read("page-vancouver-events.php"), src = read("inc/vancouver-events.php");
  assert.match(page, /suzy_yvr_filter_debug_enabled/);
  assert.match(page, /nocache_headers\(\)/);
  assert.equal((page.match(/<input type="hidden" name="yve_debug" value="1">/g)||[]).length,2);
  assert.match(page, /if \( \$debug_enabled \) \{[\s\S]*suzy_yvr_filter_trace/);
  assert.match(page, /id="yve-filter-trace"[\s\S]*esc_html\( wp_json_encode\( \$trace,/);
  assert.match(page, /data-yve-debug-download/);
  assert.match(src, /unset\( \$context\['q'\] \)/);
  assert.doesNotMatch(src, /error_log\(|file_put_contents\(|update_option\(/);
  assert.match(src, /suzy_yvr_events_filter_reason/);
  assert.match(src, /suzy_yvr_guide_filter_reason/);
});

test("same-scope alternatives remain accessible in a compact disclosure, with save controls", () => {
  const page = read("page-vancouver-events.php"), src = read("inc/vancouver-events.php");
  assert.match(page, /<details class="yve__guide-more">/);
  assert.match(page, /foreach \( \$guide_remaining as \$event \)/);
  assert.match(page, /yve__guide-more-list[\s\S]*data-yve-save/);
  assert.match(src, /'remaining' => \$remaining/);
  assert.match(src, /comedy_not_weird/);
  assert.match(src, /comedy_not_music/);
  assert.match(src, /'today' => 'Today \(remaining\)'/);
});

test("home hockey is a separate cached schedule owner, not music or tech", () => {
  const hub = read("inc/vancouver-events.php");
  const hockey = read("inc/vancouver-hockey.php");
  const page = read("page-vancouver-events.php");
  const manifest = read("scripts/theme_deploy_manifest.py");
  assert.ok(manifest.includes('"inc/vancouver-hockey.php"'));
  assert.match(hub, /'archive' === \$view \? \[\] : suzy_yvr_hockey_events\(\)/);
  assert.match(hub, /'sports:hockey'/);
  assert.match(hub, /'sports:canucks'/);
  assert.match(hub, /'sports:goldeneyes'/);
  assert.match(hockey, /api-web\.nhle\.com\/v1\/club-schedule-season\/VAN\/now/);
  assert.match(hockey, /www\.thepwhl\.com\/en\/teams\/vancouver-goldeneyes\/schedule/);
  assert.match(hockey, /get_transient/);
  assert.match(hockey, /set_transient/);
  assert.match(page, /'sports' => 'Sports \/ Hockey'/);
  assert.match(page, /aria-label="Hockey teams"/);
  assert.match(page, /Hockey ↗/);
  assert.match(read("parts/home-vancouver-event-radar.php"), /yve_track=sports/);
});
