const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

test('analytics installer is CLI-only, official, one-time and reads back activation', () => {
  const php = read('scripts/wp_ensure_analytics.php');
  assert.match(php, /PHP_SAPI !== 'cli'/);
  assert.match(php, /plugins_api\( 'plugin_information'/);
  assert.match(php, /downloads\.wordpress\.org/);
  assert.match(php, /is_php_version_compatible/);
  assert.match(php, /is_wp_version_compatible/);
  assert.match(php, /new Plugin_Upgrader\(/);
  assert.ok(php.indexOf('get_option( $provisioned )') < php.indexOf('$upgrader->install'));
  assert.match(php, /owner_disabled/);
  assert.match(php, /activate_plugin\( \$plugin \)/);
  assert.match(php, /! is_plugin_active\( \$plugin \)/);
  assert.match(php, /SUZY_WP_ANALYTICS:/);
  assert.doesNotMatch(php, /delete_option|deactivate_plugins|delete_plugins/);
});

test('analytics provisioning uses deployed authenticated CLI, validates output, and cleans up', () => {
  const py = read('scripts/ensure_wordpress_public_pages.py');
  assert.match(py, /run_staged_php\(client, ANALYTICS_SCRIPT, "SUZY_WP_ANALYTICS:", "status"\)/);
  assert.match(py, /state\.get\("active"\) is not True/);
  assert.match(py, /command -v wp/);
  assert.match(py, /allow_exit=True/);
  assert.match(py, /state = analytics_state\(client\)/);
  assert.match(py, /status == "owner_disabled"/);
  assert.match(py, /finally:\s*client\.exec_command\("rm -f "/);
  assert.match(read('.github/workflows/deploy-production.yml'), /run: python3 scripts\/ensure_wordpress_public_pages\.py/);
});

test('social fallback is a deployed real asset and dedicated post cards stay intact', () => {
  const seo = read('inc/seo.php');
  assert.match(seo, /return get_template_directory_uri\(\) \. '\/assets\/brand\/home-suzy-harbour\.png';/);
  assert.doesNotMatch(seo, /\/arcade\/og-image\.png/);
  assert.match(seo, /orchestra-in-8gb-social\.jpg/);
  assert.match(seo, /toaster-was-a-decoy-social\.jpg/);
  assert.match(read('scripts/theme_deploy_manifest.py'), /"assets\/brand\/home-suzy-harbour\.png"/);
  assert.match(read('header.php'), /\? 'summary' : 'summary_large_image'/);
});

test('crawler hints only discourage calendar query variants, never the hub or organizer links', () => {
  const seo = read('inc/seo.php');
  const staticRobots = read('robots.txt');
  for (const [route, prefix] of [['vancouver-events', 'yve_'], ['vancouver-music-culture', 'vmc_'], ['vancouver-tech-events', 'vte_']]) {
    for (const slash of ['', '/']) {
      const rule = 'Disallow: /' + route + slash + '?*' + prefix;
      assert.ok(seo.includes(rule), rule);
      assert.ok(staticRobots.includes(rule), rule);
    }
    assert.ok(!staticRobots.split('\n').includes('Disallow: /' + route));
  }
  assert.match(seo, /add_filter\( 'robots_txt', 'se_calendar_robots_txt'/);
  assert.match(seo, /home_url\( '\/vancouver-events\/' \)/);
  const page = read('page-vancouver-events.php');
  for (const line of page.split('\n').filter(l => l.includes('<a ') && (l.includes('href="<?php echo esc_url( add_query_arg(') || l.includes('href="<?php echo esc_url( $link_for_page(')))) {
    assert.match(line, /rel="nofollow"/);
  }
  assert.match(page, /rel="noopener noreferrer"/);
});
