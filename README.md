<div align="center">

<img src="assets/brand/suzanne-logo.svg" width="200" alt="suzanne arcade logo">

# suzyeaston.ca

**music // machines // moving images // vancouver**

[ENTER THE WORLD](https://suzyeaston.ca/) · [MEANWHILE](https://suzyeaston.ca/blog/) · [PLAY](https://suzyeaston.ca/gastown-sim/) · [LISTEN](https://suzyeaston.ca/music-releases/)

</div>

```text
        .         *                   .            *
              .          /\_/\                         .
   SPACE       .        /     \       .       KEEP EXPLORING
                        \___  /__
                       /    \/   \___
       ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~
   VANCOUVER     /    MUSIC     /     MACHINES     /     ???
```

A website that is slowly turning into a video game. A musical instrument that used to be a toaster. A city I keep rebuilding in a browser. A radio station, an outage monitor, a film studio, and a blog about what happens in between.

I'm a musician and creative technologist from Vancouver. I spent years playing bass, studying composition and improvisation, working in recording studios and record stores, and then building software and infrastructure. These are not separate lives anymore.

In October 2026 I performed my first solo electronic set at Futureproof Festival with a microphone, live loops and an 8GB MacBook. In November I made a film inside the Vancouver I'd been building since March. Now the instruments and the website are moving into the same codebase.

A note can sound wrong until you hear the next one. Suddenly the whole phrase means something else. That's how I think about improvisation, and increasingly how I think about software.

**Still building. Still playing. ♡**

Built in Vancouver, BC, on the shared, unceded, ancestral territories of the xʷməθkʷəy̓əm (Musqueam), Sḵwx̱wú7mesh Úxwumixw (Squamish Nation), and səlilwətaɬ (Tsleil-Waututh) Nations.

## 01 / choose your room

| Enter | What's inside | Runtime |
| :--- | :--- | :--- |
| [GASTOWN SIMULATOR](https://suzyeaston.ca/gastown-sim/) | Walk, fly, film and get lost in a slightly impossible Vancouver. | Three.js / WordPress |
| [SUZY//TOAST](apps/suzy-ai/LOCAL-DEVELOPMENT.md) | Playable generative audio, MIDI, vocal looping and a deliberately human performance interface. | Local Mac; web edition planned |
| [MOSAIC](https://suzyeaston.ca/mosaic/) | Record yourself into a grid of little audiovisual selves. Layer, arrange, play, export. | Browser |
| [LOOP LAB](https://suzyeaston.ca/loop-lab/) | Record, overdub, arrange and export a WAV mix. | Browser |
| [MACHINE VISIONS](https://suzyeaston.ca/ai-art/) | Moving-image experiments and an exhibition framework. | WordPress / browser |
| [AFTERIMAGE / VANCOUVER](https://suzyeaston.ca/afterimage/) | A creative-work atlas of the city. | External app / site bridge |
| [SUZY PIRATE RADIO](https://suzyeaston.ca/radio/) | Independent internet radio; a receiver for a real stream. | Separate radio host |
| [LOUSY OUTAGES](https://suzyeaston.ca/lousy-outages/) | Watching the machines that watch the machines. Provider incidents, history and status. | WordPress plugin |
| [VANCOUVER EVENTS](https://suzyeaston.ca/vancouver-events/) | Tech, music, culture and reasons to leave the house. | WordPress |
| [MEANWHILE](https://suzyeaston.ca/blog/) | Field notes from a life in music and machines. | WordPress / Markdown |
| [RECORDS](https://suzyeaston.ca/music-releases/) | Music releases and listening. | Website |
| [OTHER EXPERIMENTS](https://suzyeaston.ca/projects/) | Track Analyzer, ASMR Lab, arcade experiments and whatever happens next. | Various |

The homepage is its own little universe: a killer whale in space, an ASCII ocean, arcade-inspired navigation and a city waiting to be explored. The site is not a résumé with a navigation menu.

## 02 / an orchestra in 8GB

**SUZY//TOAST** began as *The Appliance Latent Space*, an experiment in turning a domestic appliance into a musical controller. The physical toaster became optional. The music didn't.

The question isn't whether AI can generate music. It's how a musician can play a generative system, make decisions in real time and keep the things worth keeping. I come at that from jazz: timing, listening, harmony, repetition, accident and response. The irregularities are sometimes the best part.

```mermaid
flowchart LR
    H["Human / keys / MIDI"] --> UI["Browser performance controls"]
    UI --> P["Python / localhost"]
    P --> S["Swift audio host"]
    S --> M["Magenta RealTime 2 AU"]
    M --> PCM["Native PCM capture / loops"]
    V["Voice / VE-22 / Scarlett"] --> W["Web Audio / AudioWorklet"]
    PCM --> MIX["Performance / arrangement"]
    W --> MIX
```

- One real Google Magenta RealTime 2 Audio Unit, not five imaginary model stems. Prompt roles steer a shared generator.
- Native Swift audio graph and a Python command boundary; Web Audio handles the browser's own instruments and vocal path.
- MIDI describes what to play. PCM preserves what came out. The loops are musical material, not instructions to regenerate it.
- SUZY//AI also contains local-first Qwen inference, musical planning and other experiments; text inference does not belong in a real-time audio callback.
- Current development includes the Film Club electronic palette, guarded prompt reloads, shared timing, capture and live performance controls. The original Futureproof scene remains part of the instrument.

**Current state:** TOAST and SUZY//AI are now developed here in [apps/suzy-ai/](apps/suzy-ai/). The original 676-commit history was preserved in [#838](https://github.com/suzyeaston/suzyeastonca/pull/838); the latest soundbank and development cutover landed in [#839](https://github.com/suzyeaston/suzyeastonca/pull/839). Automated Python, Node, native DSP, browser and Swift checks passed on that update. The next job is listening and playing on the actual Mac, not collecting more green lights for their own sake.

The installed Google AU and model are external. A browser cannot load a macOS Audio Unit; a public TOAST web instrument is a separate planned runtime, not an existing public route. The JUCE plug-in is an effect/loop companion, not the generative model; distribution remains subject to licensing and device QA.

[Local Mac setup and performance QA](apps/suzy-ai/LOCAL-DEVELOPMENT.md) · [Instrument README](apps/suzy-ai/README.md) · [Original appliance concept and control vocabulary](docs/appliance-latent-space/README.md) · [Migration tracker](https://github.com/suzyeaston/suzyeastonca/issues/837)

## 03 / the city is a film set

Gastown Simulator started in March 2026. The corridor from Waterfront Station into Gastown keeps drawing me back: the rail yards, harbour, West Cordova, Water Street, the Steam Clock, the way the buildings meet the water.

The November BC+AI Film Club challenge, **Make Art Not War**, gave me a reason to go back inside with a camera. The simulator was already there.

The world has a third-person avatar, walking/running/flight, camera tools, weather and lighting, traffic, NPC encounters, Waterfront Station, Station East and an imagined visit to the Multimodal Media Lab at The Landing. It's built from Three.js, selected City of Vancouver open data, visual references, generated geometry and procedural sound.

It's a stylized, filmable Vancouver, not a survey, live traffic feed or authoritative digital twin. The imagined rooms and conversations are deliberately invented.

[Walk into Gastown](https://suzyeaston.ca/gastown-sim/) · [World authoring](docs/gastown-authoring.md) · [Film scene notes](docs/gastown-film-scene-v11.md) · [Audio attribution](docs/vancouver-audio-attribution.md)

Film Club has also led to ASMR Lab, little films, visual experiments and the ongoing question of how much control an artist wants over the tools. MOSAIC is a different kind of instrument: an a cappella-style browser recording grid with local takes, effects, arrangements and format-dependent exports. The camera and microphone require permission; important recordings should be downloaded before browser storage disappears.

[Play MOSAIC](https://suzyeaston.ca/mosaic/) · [MOSAIC source and integration](docs/mosaic-studio.md) · [MACHINE VISIONS publishing](docs/ai-art.md)

## 04 / meanwhile

The writing is part of the project. Not a press release at the end of it.

| From the field | |
| :--- | :--- |
| [The World Is Yours](https://www.suzyeaston.ca/2026/11/28/the-world-is-yours/) · Nov 28 | Improvisation, timing, making music with machines and the website becoming a video game. |
| [No Checkout Tomorrow](https://www.suzyeaston.ca/2026/11/22/no-checkout-tomorrow/) · Nov 22 | A return to music, platform engineering and a place to build again. |
| [Make Art Not War](https://www.suzyeaston.ca/2026/11/13/make-art-not-war-november-2026-bc-ai-film-club-prompt-challenge/) · Nov 13 | Film Club and a film made inside a playable Vancouver. |
| [Who's on First, What's in the Suitcase?](https://www.suzyeaston.ca/2026/11/06/whos-on-first-whats-in-the-suitcase/) · Nov 6 | The difference between saying a system can do something and demonstrating it. |
| [An Orchestra in 8GB](https://www.suzyeaston.ca/2026/11/02/an-orchestra-in-8gb/) · Nov 2 | Inside TOAST: Swift, Magenta, PCM loops and the problem of time. |
| [The Toaster Was a Decoy](https://www.suzyeaston.ca/2026/11/02/the-toaster-was-a-decoy/) · Nov 2 | Basecamp, Futureproof and a portable creative environment. |

Source posts live in [content/meanwhile/](content/meanwhile/), with Markdown front matter, descriptive photo markers and media archives. The [publishing workflow](.github/workflows/publish-meanwhile.yml) validates opted-in posts and imports them into WordPress over SSH, separately from the theme deploy. Only posts with `status: publish` publish; the database and Media Library remain the published content store. [Publishing guide](content/meanwhile/README.md).

## 05 / behind the arcade

This is the canonical engineering hub for the things that have moved here. One place for development, not one runtime for everything.

```text
suzyeastonca/
├── apps/
│   └── suzy-ai/          SUZY//AI, TOAST, native host, MIDI, performance
├── assets/ + js/         browser worlds, audio, visuals, styles
├── page-*.php            WordPress pages, routes and interfaces
├── inc/ + parts/         theme integration and shared components
├── lousy-outages/        standalone monitoring plugin
├── radio-station/        Node relay + Python/FFmpeg transmitter
├── content/meanwhile/    posts and publishing media
├── data/ + scripts/      civic data, world builds, import and deploy
├── schemas/              data and publishing contracts
├── __tests__/ + tests/   regression and browser QA
├── src/                  ancillary Astro / Preact scaffold
├── .github/workflows/    independent CI and deployment pipelines
├── docs/                 engineering field notes
└── projects.json         where each project belongs
```

The production website is WordPress/PHP. Astro is a separate front-end scaffold, not the production hosting stack. This repo is not a full WordPress database export or a copy of every external service.

### Source ownership

- **Here:** TOAST/SUZY//AI, Gastown, Loop Lab, Lousy Outages, radio code, the public appliance prototype, theme and publishing.
- **Vendored:** MOSAIC's website snapshot is under `assets/mosaic/`. [mosaic-studio](https://github.com/suzyeaston/mosaic-studio) remains its implementation source until a verified cutover.
- **External:** AFTERIMAGE's own application lives in [afterimage-vancouver](https://github.com/suzyeaston/afterimage-vancouver); [Skywhale Airways](https://github.com/suzyeaston/skywhale-airways) is separately maintained here as a related repository, not an imported app. The WordPress AFTERIMAGE bridge is [page-afterimage.php](page-afterimage.php).
- **Legacy:** [suzy-ai](https://github.com/suzyeaston/suzy-ai) remains available for history and a known-good checkout, not a second place to submit new TOAST features. Older experimental drafts are deferred, not silently merged.

[Project registry](projects.json) · [Architecture decision](docs/architecture/monorepo.md) · [Engineering instructions](AGENTS.md) · [PR template](.github/PULL_REQUEST_TEMPLATE.md)

The rule: build in the canonical project, make focused PRs, and keep deployment boundaries explicit.

### Infrastructure is part of the art

[Lousy Outages](lousy-outages/README.md) ingests provider status, tracks incident lifecycles and exposes history, RSS, email notification and entitlement foundations. Code presence does not establish that every notification or paid flow is enabled. Public REST entry point:

```http
GET /wp-json/lousy-outages/v1/status
```

[Release and deployment notes](docs/lousy-outages-release-and-cleanup.md) · [Provider coverage](docs/lousy-outages-provider-coverage.md).

[Suzy Pirate Radio](radio-station/README.md) contains a Node MP3 relay and Python/FFmpeg source transmitter with a Docker/Caddy example. The [WordPress receiver](template-yvr-radio.php) needs a configured real stream. It doesn't fabricate a broadcast, and the theme deploy doesn't launch the station. A persistent host, HTTPS, source token and end-to-end test are needed. [Integration notes](docs/pirate-radio.md).

[Vancouver Events](docs/vancouver-events-unified-hub.md) joins tech and music/culture listings at the presentation layer while retaining independent collectors and archives. Original [tech](https://suzyeaston.ca/vancouver-tech-events/) and [music/culture](https://suzyeaston.ca/vancouver-music-culture/) routes remain available.

## 06 / build it yourself

### Website

Node/npm and Docker Compose for local WordPress. Use Playwright for browser QA.

```sh
npm install
npm test
npm run build           # ancillary Astro build, NOT WordPress deploy

npm run local:start
npm run local:setup     # http://localhost:8080
npx playwright install chromium
npm run test:e2e
npm run local:stop
```

[Local WordPress guide](docs/local-wordpress.md) covers WP-CLI, MariaDB, local credentials and reset. Never reuse demo credentials in production. Refresh Gastown civic data/world geometry with `npm run build:gastown-world` (external City data; inspect generated diffs). Radio checks: `node --test radio-station/server.test.mjs`; full audio requires FFmpeg.

### TOAST on a Mac

From a clean, up-to-date checkout of this repository, with Python 3.11+ (3.12 shown), a compatible Swift compiler/SDK and the existing Google MRT2 AU/model installed:

```bash
cd apps/suzy-ai
# Create once; reuse an existing compatible environment.
python3.12 -m venv .venv-mac
.venv-mac/bin/python -m pip install -e '.[live-midi]'
bash scripts/build-toaster-magenta.sh
.venv-mac/bin/python -m suzy_ai.music.magenta_stage
```

Open [TOAST Live](http://127.0.0.1:7345/toaster/live) or [Film Club](http://127.0.0.1:7345/film-club/pyramid/) after the localhost server starts. Export important loops before stopping the previous server; keep the old checkout as a fallback. These commands don't install Google's AU or download model weights. For Apple Silicon setup, exact interpreter paths, testing and troubleshooting, use [LOCAL-DEVELOPMENT.md](apps/suzy-ai/LOCAL-DEVELOPMENT.md).

New TOAST PRs target this repo. Local tests from the application directory:

```bash
.venv-mac/bin/python -m unittest discover -s tests -v
node --test tests/*.test.cjs
```

## 07 / what ships

| Pipeline | What it does |
| :--- | :--- |
| [Deploy to Production](.github/workflows/deploy-production.yml) | Path-filtered WordPress theme/plugin uploads over SSH/SFTP via an explicit manifest. |
| [Publish Meanwhile](.github/workflows/publish-meanwhile.yml) | Import ready posts and media on trusted main runs. |
| [TOAST QA](.github/workflows/toast-qa.yml) | Scoped Python, Node, Chrome, native DSP and Swift checks. Not an AU release or WordPress deploy. |
| [Gastown GIS QA](.github/workflows/gastown-gis-qa.yml) | Simulator geometry, scene behavior and regressions. |
| [MOSAIC QA](.github/workflows/mosaic-qa.yml) | Website snapshot integration checks. |
| [Radio Check](.github/workflows/radio-check.yml) | Radio checks, not station hosting. |
| [Release Lousy Outages](.github/workflows/release-lousy-outages.yml) | Plugin release workflow. |

Merging documentation alone doesn't upload the theme or plugin. A passing test is evidence of what was tested, not proof of a running broadcast, working headphones, published films or enabled paid features. [Production deployment guide](docs/deploy-production.md).

## 08 / the next phrase

- Play TOAST again. Refine clock domains, loop handoffs, sound design, expressive timing and the electronic palette on the actual rig.
- Make more music and films. Take the laptop and voice out into the world again.
- Explore a playable browser TOAST with deliberate microphone permission, local audio, shared musical vocabulary and an honest account of what runs where.
- Keep evolving Gastown, the arcade, the event calendar and the other rooms.
- Bring more of the related projects into this development hub when it makes sense, without breaking their independent runtimes.

AI as an improvisational tool. The musician chooses what becomes music. Models, code and machines are material to work with, not a substitute for paying attention.

Keep personal state, recordings, credentials, subscriber information and unlicensed assets out of Git. Respect consent and provenance. Don't mistake simulation for observation. See [SECURITY.md](SECURITY.md).

## Licence

The root software is [MIT](LICENSE). Imported SUZY//AI retains its [Apache-2.0 licence](apps/suzy-ai/LICENSE). Other dependencies, datasets, recordings, images and third-party media have their own terms; check attribution and distribution rights. In particular, resolve JUCE licensing before distributing a built AU.

---

<div align="center">

**The world is yours. ♡**

[website](https://suzyeaston.ca/) / [music](https://suzyeaston.ca/music-releases/) / [blog](https://suzyeaston.ca/blog/) / [github](https://github.com/suzyeaston)

</div>
