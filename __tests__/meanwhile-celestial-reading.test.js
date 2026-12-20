const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("Meanwhile design overrides global arcade typography without changing style.css", () => {
  const styles = read("assets/css/blog.css");
  const main = read("style.css");
  assert.match(main, /Press Start 2P/, "arcade remains available");
  assert.match(styles, /MEANWHILE \/ AFTER THE NOISE/);
  assert.match(styles, /#main-content\.se-signal-log \.se-signal-log__article-body :is\(p,/);
  assert.match(styles, /background: transparent;/);
  assert.match(styles, /--sl-reading: "DM Sans"/);
  assert.match(styles, /font-family: "Cormorant Garamond"/);
});

test("Meanwhile fixes sticky header overlap and honors small screens / reduced motion", () => {
  const styles = read("assets/css/blog.css");
  assert.match(styles, /body:is\(\.blog, \.single-post, \.category/);
  assert.match(styles, /padding-top: 0;/);
  assert.match(styles, /position: sticky;/);
  assert.match(styles, /background: #080d10;/);
  assert.match(styles, /@media \(max-width: 700px\)/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
});

test("single post keeps WordPress content but removes exactly matching duplicate opening heading", () => {
  const source = read("single.php");
  assert.match(source, /apply_filters\( 'the_content', get_the_content\(\) \)/);
  assert.match(source, /preg_match\(/);
  assert.match(source, /if \( \$opening_text === \$post_title \)/);
  assert.match(source, /echo \$rendered_content/);
  assert.match(source, /'uncategorized' !== \$cat->slug/);
});

test("blog fonts are loaded only when blog assets are enqueued", () => {
  const source = read("inc/blog.php");
  assert.match(source, /function se_enqueue_blog_assets\(\)/);
  assert.match(source, /se_blog_is_active\(\)/);
  assert.match(source, /se-meanwhile-type/);
  assert.match(source, /'main-styles', 'se-meanwhile-type'/);
});

test("Film Club article delegates its page title to the WordPress single-post template", () => {
  const article = read("content/meanwhile/2026-11-everything-works-except-for-art.md");
  assert.match(article, /^title: "Make Art Not War: The November 2026 BC \+ AI Film Club Prompt Challenge"$/m);
  assert.doesNotMatch(article, /^# Make Art Not War: The November 2026 BC \+ AI Film Club Prompt Challenge$/m);
  assert.equal((article.match(/<!-- PHOTO:/g) || []).length, 7);
  assert.match(article, /^status: publish$/m);
});

test("Meanwhile imported photo captions are styled separately from article paragraphs", () => {
  const styles = read("assets/css/blog.css");
  assert.match(styles, /figure\.se-meanwhile-photo > figcaption/);
  assert.match(styles, /font-size: clamp\(0\.78rem, 1vw, 0\.87rem\)/);
  assert.match(styles, /max-width: 48ch/);
});

test("Room Tone leads with Science World and uses the compact shared photo layout", () => {
  const article = read("content/meanwhile/2026-12-room-tone.md");
  assert.match(article, /^featured_image: science-world-blue\.webp$/m);
  const photos = [...article.matchAll(/<!-- PHOTO:\s*([^ |]+)\s*\|/g)].map(match => match[1]);
  assert.equal(photos[0], "science-world-blue.webp");
  assert.equal(photos.length, 8);
  assert.equal(new Set(photos).size, photos.length);
  assert.ok(!photos.includes("canucks-triptych.webp"));
  assert.match(article, /night before the MLS Cup final/);
  assert.doesNotMatch(article, /se-meanwhile-photo-pair" style=/);
  assert.doesNotMatch(article, /^\*Meanwhile \/ Saturday,/m);
});

test("blog media preserve aspect ratio within smaller responsive bounds", () => {
  const styles = read("assets/css/blog.css");
  assert.match(styles, /max-width: min\(100%, 480px\)/);
  assert.match(styles, /max-height: 340px/);
  assert.match(styles, /object-fit: contain/);
  assert.match(styles, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /width: min\(100%, 420px\)/);
  assert.doesNotMatch(read("single.php"), /a little space to listen/);
});
