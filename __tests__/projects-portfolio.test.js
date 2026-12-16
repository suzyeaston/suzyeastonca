const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const page = read("page-projects.php");

test("2026 portfolio has a single accessible hero and five navigable collections", () => {
  assert.equal((page.match(/<h1\b/g) || []).length, 1);
  assert.match(page, /class="projects-hero__title">Projects<\/h1>/);
  for (const id of [
    "featured-projects", "vancouver-projects", "music-ai-projects",
    "systems-projects", "experiments-projects"
  ]) {
    assert.ok(page.includes("'" + id + "'") || page.includes('id="' + id + '"'), id + " section must exist");
    assert.ok(page.includes('href="#' + id + '"'), id + " navigation must work");
  }
  assert.match(page, /aria-labelledby/);
});

test("main featured projects reflect recent Futureproof, Gastown, and outage work", () => {
  for (const title of ["SUZY//TOAST · The Appliance Latent Space", "Gastown Simulator", "Lousy Outages"]) {
    assert.ok(page.includes(title), title + " is featured");
  }
  assert.match(page, /October 29, 2026/);
  assert.match(page, /8 GB MacBook Pro/);
  assert.match(page, /Magenta RealTime 2 Small/);
  assert.match(page, /Swift Audio Unit host/);
  assert.match(page, /independently captured loops/);
  assert.match(page, /physical toaster remained a prototype/);
  assert.match(page, /Three.js\/WebGL/);
  assert.match(page, /not a surveyed digital twin/);
  assert.match(page, /incident history and lifecycle logic/);
  assert.match(page, /not represented as universally enabled/);
});

test("local culture and civic systems are current and provenance-aware", () => {
  for (const title of ["AFTERIMAGE / Vancouver", "Vancouver Tech Events", "Vancouver Music & Culture"]) {
    assert.ok(page.includes(title), title + " exists");
  }
  assert.match(page, /curated venue and organizer directory/);
  assert.match(page, /Configured automated sources.*separate from the larger browse-only venue directory/);
  assert.doesNotMatch(page, /Twenty-six curated venue/);
  assert.match(page, /captured listings from proof that events occurred/);
  assert.match(page, /source-backed|Source-backed/);
  assert.match(page, /MapLibre/);
});

test("music and local intelligence projects distinguish prototypes from shipping work", () => {
  for (const title of [
    "Loop Lab", "The Appliance · Browser Instrument", "SUZY//PIRATE RADIO",
    "Skywhale Airways", "MACHINE VISIONS", "SUZY//AI", "MOSAIC · Multitrack Video Studio",
    "TOAST//VISUALS · Vancouver After Dark", "TOAST//SCORE + TOAST//SOUNDBANK", "Pacific Power Play",
    "SUZY//WORLD", "POP//CONTEXT", "suzyeaston.ca / The Workshop"
  ]) {
    assert.ok(page.includes(title), title + " exists");
  }
  assert.match(page, /browser instrument’s latent\/neural controls are disabled/);
  assert.match(page, /public stream is not connected yet/);
  assert.match(page, /collaboratively created AI Film Club project/);
  assert.match(page, /gallery system for selected AI-assisted films/);
  assert.match(page, /stops before interpretation/);
  assert.match(page, /Private AI context is not dumped into the public database/);
  assert.match(page, /not a claim that every work in the catalogue is exhibited/);
});

test("earlier experiments remain accessible but are not mistaken for current headline builds", () => {
  const featuredAt = page.indexOf("$featured_projects =");
  const sectionsAt = page.indexOf("$project_sections =");
  assert.ok(featuredAt >= 0 && sectionsAt > featuredAt);
  const featured = page.slice(featuredAt, sectionsAt);
  for (const old of ["Track Analyzer", "ASMR Lab", "Riff Generator", "Albini QA"]) {
    assert.doesNotMatch(featured, new RegExp(old), old + " should not eclipse current featured work");
    assert.ok(page.includes(old), old + " still available");
  }
});

test("project links are explicit, valid source destinations with escaped output", () => {
  for (const route of [
    "gastown-sim", "lousy-outages", "afterimage",
    "vancouver-tech-events", "vancouver-music-culture", "vancouver-events", "loop-lab", "radio", "mosaic", "pacific-power-play",
    "appliance-latent-space", "blog"
  ]) {
    assert.ok(page.includes("'" + route + "'"), route + " internal route should be linked");
  }
  for (const repo of [
    "suzyeaston/suzy-ai", "suzyeaston/suzy-world", "suzyeaston/pop-context",
    "suzyeaston/skywhale-airways", "suzyeaston/afterimage-vancouver",
    "suzyeaston/appliance-latent-space-live"
  ]) assert.ok(page.includes("https://github.com/" + repo), repo + " public source must be linked");
  assert.match(page, /esc_url\( \$link\['url'\] \)/);
  assert.match(page, /esc_html\( \$link\['label'\] \)/);
  assert.match(page, /esc_html\( \$project\['title'\] \)/);
  assert.match(page, /esc_html\( \$project\['status'\] \)/);
  assert.match(page, /esc_attr\( \$project\['title'\]/);
  assert.match(page, /target="_blank" rel="noopener noreferrer"/);
  assert.doesNotMatch(page, /https?:\/\/(localhost|127\.0\.0\.1)/);
});

test("portfolio CSS supports readable cards and narrow screens", () => {
  const css = read("style.css");
  assert.match(css, /\.projects-card__status/);
  assert.match(css, /\.projects-section__kicker/);
  assert.match(css, /\.projects-card__actions a/);
  assert.match(css, /@media \(max-width: 700px\)/);
  assert.match(css, /overflow-wrap: anywhere/);
  const manifest = read("scripts/theme_deploy_manifest.py");
  assert.match(manifest, /"page-projects\.php"/);
  assert.match(manifest, /"style\.css"/);
});

test("December portfolio distinguishes the performed native MRT2 instrument from local experimental MRT3", () => {
  const featured = page.slice(page.indexOf("$featured_projects ="), page.indexOf("$project_sections ="));
  assert.match(featured, /October set ran on an 8 GB MacBook Pro using Magenta RealTime 2 Small/);
  assert.match(featured, /December JAM LAB uses Magenta RealTime 3 Base for locally rendered audio-conditioned accompaniment/);
  assert.match(featured, /not live MRT3 streaming or a certified real-time 8 GB upgrade/);
  assert.match(featured, /suzyeastonca\/blob\/main\/apps\/suzy-ai\/docs\/mrt3-jam-lab\.md/);
  assert.match(featured, /suzyeastonca\/tree\/main\/apps\/suzy-ai/);
  assert.doesNotMatch(featured, /Open browser instrument/);
});

test("film timeline, local soundbank and MOSAIC are distinct projects or named modules", () => {
  assert.match(page, /TOAST\/\/VISUALS · Vancouver After Dark/);
  assert.match(page, /Arrange scenes alongside recorded musical takes on the same clock/);
  assert.match(page, /loop-boundary cuts; external video import and device-level encoder QA are not complete/);
  assert.match(page, /TOAST\/\/SCORE \+ TOAST\/\/SOUNDBANK/);
  assert.match(page, /saved mixer, audio timeline and film timeline/);
  assert.match(page, /100 samples per named bank \(not 100 simultaneous live tracks\)/);
  assert.match(page, /provenance records what was supplied, not proof of what the model understood/);
  assert.match(page, /MOSAIC is a separate audiovisual workspace, not an automatically synchronized TOAST mixer/);
  assert.match(page, /suzyeastonca\/tree\/main\/assets\/mosaic/);
  assert.match(page, /ASMR Lab[\s\S]*rebuild in progress/);
});

test("civic projects describe the expanded outage archive and neighbourhood calendar without overstating coverage", () => {
  assert.match(page, /BC Hydro power outages, major TransLink disruptions and Canadian telecom reports/);
  assert.match(page, /durable power, transit and telecom archive/);
  assert.match(page, /silence is not an all-clear/);
  assert.match(page, /lousy-outages\/#infrastructure-history/);
  assert.match(page, /scene, topic, time and neighbourhood/);
  assert.match(page, /Ambiguous locations remain unknown or city-only/);
  assert.match(page, /does not claim comprehensive coverage/);
  assert.match(page, /docs\/vancouver-events-unified-hub\.md/);
});

test("arcade layout separates body copy from the display font and preserves build notes", () => {
  const css = read("style.css");
  assert.match(css, /\.projects-page :is\(p, li, summary, figcaption\)\s*\{[^}]*font-family: var\(--projects-body\);[^}]*font-size: 16px;[^}]*background: transparent;/);
  assert.match(css, /\.projects-page :is\(h1, h2, h3\)\s*\{[^}]*font-family: var\(--projects-pixel\);[^}]*background: transparent;/);
  assert.match(page, /<details class="projects-card__details">\s*<summary>Build notes<\/summary>/);
  assert.match(css, /\.projects-grid\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.projects-grid--featured\s*\{[^}]*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 700px\)[\s\S]*?\.projects-grid--featured\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /:focus-visible/);
  assert.doesNotMatch(page, /class="pixel-button"/);
});

test("the TOAST artwork is local, responsive, lightweight, and included in production deployments", () => {
  const manifest = read("scripts/theme_deploy_manifest.py");
  const css = read("style.css");
  assert.match(page, /<figure class="projects-hero__art">[\s\S]*?toast-projects-harbour\.png[\s\S]*?width="640" height="360"/);
  assert.match(page, /<figure class="projects-card__art">[\s\S]*?esc_attr\( \$project\['art_alt'\] \)[\s\S]*?loading="lazy"/);
  assert.match(css, /image-rendering: pixelated/);
  for (const scene of ["harbour", "window", "gastown", "hastings"]) {
    const asset = "assets/brand/toast-projects-" + scene + ".png";
    const buffer = fs.readFileSync(path.join(root, asset));
    assert.equal(buffer.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(buffer.readUInt32BE(16), 640);
    assert.equal(buffer.readUInt32BE(20), 360);
    assert.ok(buffer.length < 30_000, asset + " should remain lightweight");
    assert.ok(manifest.includes('"' + asset + '"'), asset + " deploys");
    if (scene !== "harbour") assert.ok(page.includes("'art' => '" + scene + "'"));
  }
  assert.match(read("scripts/build_projects_art.py"), /v\.makeScene/);
});

const mountMotion = require("../assets/js/projects-motion.js");
const visualRenderer = require("../assets/js/toast-projects-renderer.js");

function motionHarness(reduce = false) {
  const listeners = new Map();
  function target(extra = {}) {
    const handlers = new Map();
    const element = Object.assign({
      addEventListener(name, fn) { handlers.set(name, fn); },
      removeEventListener(name) { handlers.delete(name); },
      fire(name, event) { handlers.get(name)?.(event); },
    }, extra);
    listeners.set(element, handlers);
    return element;
  }
  const frames = ["harbour", "window", "gastown", "hastings"].map(scene => ({
    dataset: {toastScene: scene}, children: [],
    appendChild(canvas) { this.children.push(canvas); canvas.parentNode = this; }
  }));
  const toggle = target({hidden: true, textContent: ""});
  const page = {
    querySelector: () => toggle,
    querySelectorAll: () => frames,
  };
  let paints = 0, contextAvailable = true, observer = null, key = 0;
  const raf = new Map();
  const doc = target({hidden: false, createElement() {
    return {
      setAttribute() {},
      getContext() {
        return contextAvailable ? {
          createImageData: (w,h) => ({data: new Uint8ClampedArray(w*h*4)}),
          putImageData() { paints++; },
        } : null;
      },
      remove() {
        const parent = this.parentNode;
        if (parent) parent.children = parent.children.filter(c => c !== this);
        this.parentNode = null;
      }
    };
  }});
  const preference = target({matches: reduce});
  const host = {
    document: doc, matchMedia: () => preference,
    requestAnimationFrame: fn => { raf.set(++key, fn); return key; },
    cancelAnimationFrame: id => raf.delete(id),
    IntersectionObserver: class {
      constructor(cb) { this.cb = cb; observer = this; }
      observe() {}
      disconnect() {}
    },
  };
  const calls = [];
  const renderer = {makeScene(spec) {
    calls.push(spec);
    return { width: 2, height: 2, rgba: new Uint8ClampedArray(16) };
  }};
  const motion = mountMotion(page, renderer, host);
  return {frames, toggle, doc, preference, calls, motion, host, page,
    paints: () => paints, pending: () => raf.size,
    failCanvas: () => {contextAvailable = false;},
    visible(index, isIntersecting = true) {
      observer.cb([{target:frames[index], isIntersecting, intersectionRatio: isIntersecting ? 1 : 0}]);
    },
    tick(now) { const batch = [...raf.values()]; raf.clear(); batch.forEach(fn => fn(now)); }
  };
}

test("public artwork uses the same renderer as JAM LAB and all four real scenes change over time", () => {
  assert.equal(read("assets/js/toast-projects-renderer.js"), read("apps/suzy-ai/suzy_ai/music/mrt3_visuals.js"));
  for (const scene of ["harbour", "window", "gastown", "hastings"]) {
    const opts = {scene, format:"landscape", palette:"afterimage", seed:"Appliance Latent Space", tracks:[]};
    const first = visualRenderer.makeScene({...opts, time:0});
    const next = visualRenderer.makeScene({...opts, time:1});
    assert.equal(first.width,640);
    assert.equal(first.height,360);
    assert.notDeepEqual(first.indexed,next.indexed,scene + " should animate without audio input");
  }
  assert.match(page, /data-toast-scene="harbour"/);
  assert.match(page, /data-toast-scene="<\?php echo esc_attr\( \$project\['art'\] \)/);
  assert.match(page, /data-projects-motion-toggle hidden/);
  const functions = read("functions.php");
  assert.match(functions, /is_page_template\( 'page-projects.php' \)[\s\S]*?wp_enqueue_script\( 'projects-motion',[^\n]*\[ 'toast-projects-renderer' \]/);
  const manifest = read("scripts/theme_deploy_manifest.py");
  for (const asset of ["assets/js/toast-projects-renderer.js", "assets/js/projects-motion.js"])
    assert.ok(manifest.includes('"' + asset + '"'));
});

test("motion controller paints only visible scenes, caps frame rate, and freezes when paused or hidden", () => {
  const h = motionHarness();
  assert.equal(h.pending(),0);
  assert.equal(h.toggle.hidden,false);
  h.visible(0);
  h.tick(0);
  assert.deepEqual(h.calls.map(c=>c.scene),["harbour"]);
  assert.equal(h.paints(),1);
  assert.equal(h.frames[0].children.length,1);
  h.tick(20);
  assert.equal(h.paints(),1);
  h.tick(84);
  assert.equal(h.paints(),2);
  assert.ok(h.calls[1].time > h.calls[0].time);
  assert.deepEqual(h.calls[1].tracks,[]);
  h.visible(0,false);
  assert.equal(h.pending(),0);
  h.visible(1);
  h.tick(1000);
  assert.equal(h.calls.at(-1).scene,"window");
  assert.equal(h.calls.at(-1).time,2);
  h.toggle.fire("click");
  assert.equal(h.toggle.textContent,"Play motion");
  assert.equal(h.pending(),0);
  h.tick(2000);
  assert.equal(h.calls.length,3);
  h.toggle.fire("click");
  h.tick(2100);
  assert.equal(h.calls.at(-1).time,2);
  h.doc.hidden = true;
  h.doc.fire("visibilitychange");
  assert.equal(h.pending(),0);
  h.doc.hidden = false;
  h.doc.fire("visibilitychange");
  assert.equal(h.pending(),1);
  h.motion.destroy();
  assert.equal(h.pending(),0);
  assert.equal(h.frames[0].children.length,0);
  assert.equal(h.toggle.hidden,true);
});

test("reduced motion defaults to static PNGs and a canvas failure stays on the static fallback", () => {
  const h = motionHarness(true);
  h.visible(0);
  h.tick(0);
  assert.equal(h.calls.length,0);
  assert.equal(h.toggle.textContent,"Play motion");
  h.toggle.fire("click");
  h.tick(84);
  assert.equal(h.frames[0].children.length,1);
  h.preference.fire("change",{matches:true});
  assert.equal(h.pending(),0);
  h.preference.fire("change",{matches:false});
  h.visible(0,false);
  h.failCanvas();
  h.visible(2);
  h.tick(168);
  assert.equal(h.frames[2].children.length,0);
  assert.equal(h.pending(),0);
  h.motion.destroy();
});
