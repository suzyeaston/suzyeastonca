const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');

test('analytics maintenance only uninstalls the named plugin', () => {
  const py = read('scripts/remove_site_analytics.py');
  assert.match(py, /"plugin", "uninstall", SLUG, "--deactivate"/);
  assert.match(py, /SLUG = "independent-analytics"/);
  assert.match(py, /wp_state\(client\) != "absent"/);
  assert.match(py, /VERIFIED: Independent Analytics uninstalled/);
  assert.doesNotMatch(py, /"plugin", "install"|"plugin", "activate"|--all|delete_option|DROP TABLE/);
  assert.ok(!fs.existsSync(path.resolve(__dirname, '../scripts/wp_ensure_analytics.php')));
  assert.ok(!fs.existsSync(path.resolve(__dirname, '../scripts/provision_site_analytics.py')));
});

test('analytics removal uses existing secrets only on main and is isolated from theme deployment', () => {
  const workflow = read('.github/workflows/site-analytics.yml');
  const deploy = read('.github/workflows/deploy-production.yml');
  assert.match(workflow, /github.event_name != 'pull_request' && github.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /LOUSY_SSH_HOST: \$\{\{ secrets.LOUSY_SSH_HOST \}\}/);
  assert.match(workflow, /run: python3 -u scripts\/remove_site_analytics\.py/);
  assert.doesNotMatch(deploy, /remove_site_analytics\.py|wp_ensure_analytics\.php|provision_site_analytics\.py/);
  assert.doesNotMatch(read('scripts/ensure_wordpress_public_pages.py'), /ANALYTICS_SCRIPT|SUZY_WP_ANALYTICS/);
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
