const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

test('homepage features MOSAIC after the hero and retains the outage dashboard', () => {
  const home = read('page-home.php');
  const feature = "get_template_part( 'parts/home-mosaic-performance' )";
  assert.ok(home.indexOf(feature) > home.indexOf('suzy-granville-portrait.webp'));
  assert.ok(home.indexOf(feature) < home.indexOf('parts/home-lousy-outages'));
  assert.equal(home.split(feature).length, 2);
});
test('real MP4 and poster use opt-in, accessible native playback', () => {
  const part = read('parts/home-mosaic-performance.php').replace(/<\?php[\s\S]*?\?>/g, '');
  const video = part.match(/<video\b[^>]*>/)[0];
  assert.match(video, /\bcontrols\b/);
  assert.match(video, /\bplaysinline\b/);
  assert.match(video, /preload="none"/);
  assert.match(video, /aria-describedby="home-mosaic-caption"/);
  assert.doesNotMatch(video, /\bautoplay\b|\bmuted\b/);
  assert.match(part, /<source[^>]*type="video\/mp4"/);
  assert.match(part, /Hide and Seek[\s\S]*Imogen Heap/);
  const mp4 = fs.readFileSync(path.join(root, 'assets/brand/mosaic-lunch-break.mp4'));
  const jpg = fs.readFileSync(path.join(root, 'assets/brand/mosaic-lunch-break.jpg'));
  assert.equal(mp4.subarray(4, 8).toString(), 'ftyp');
  assert.ok(mp4.indexOf('moov') < mp4.indexOf('mdat'), 'MP4 fast start');
  assert.equal(jpg.readUInt16BE(0), 0xffd8);
  assert.ok(mp4.length < 2 * 1024 * 1024);
});
test('deploy includes the media and part before the referencing homepage', () => {
  const manifest = read('scripts/theme_deploy_manifest.py');
  for (const asset of ['assets/css/home-yvr-radar-deck.css', 'assets/brand/mosaic-lunch-break.mp4', 'assets/brand/mosaic-lunch-break.jpg', 'parts/home-mosaic-performance.php']) {
    const index = manifest.indexOf('"' + asset + '"');
    assert.ok(index >= 0 && index < manifest.indexOf('"page-home.php"'), asset);
  }
  const css = read('assets/css/home-yvr-radar-deck.css');
  assert.match(css, /\.home-mosaic-spotlight\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);
  assert.match(css, /\.home-mosaic-spotlight\s*\{[^}]*scroll-margin-top:\s*calc\(var\(--se-header-height/);
  assert.match(css, /@media \(max-width: 660px\)[\s\S]*\.home-mosaic-spotlight\s*\{\s*grid-template-columns: minmax\(0, 1fr\)/);
});
