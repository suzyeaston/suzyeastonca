<?php
/**
 * Template Name: Projects
 *
 * A deliberately curated, source-backed portfolio. Status labels describe
 * what exists today, not features that might be built later.
 */
get_header();

$project_url = static function ( string $slug, string $fallback_path = '' ): string {
    $page = get_page_by_path( $slug );
    if ( $page instanceof WP_Post ) {
        return get_permalink( $page );
    }
    return home_url( '' !== $fallback_path ? $fallback_path : '/' . trim( $slug, '/' ) . '/' );
};

/**
 * One card renderer keeps badges, links, status and accessible headings
 * consistent for new builds and older experiments.
 */
$render_project = static function ( array $project, bool $featured = false ): void {
    ?>
    <article class="projects-card<?php echo $featured ? ' projects-card--featured' : ''; ?>">
        <?php if ( ! empty( $project['art'] ) ) : ?>
            <figure class="projects-card__art">
                <div class="projects-art-frame" data-toast-scene="<?php echo esc_attr( $project['art'] ); ?>">
                    <img src="<?php echo esc_url( get_template_directory_uri() . '/assets/brand/toast-projects-' . $project['art'] . '.png' ); ?>" alt="<?php echo esc_attr( $project['art_alt'] ); ?>" width="640" height="360" loading="lazy" decoding="async">
                </div>
                <figcaption>TOAST//VISUALS · <?php echo esc_html( $project['art_caption'] ); ?></figcaption>
            </figure>
        <?php endif; ?>
        <div class="projects-card__body">
            <p class="projects-card__status"><?php echo esc_html( $project['status'] ); ?></p>
            <h3 class="projects-card__title"><?php echo esc_html( $project['title'] ); ?></h3>
            <p class="projects-card__description"><?php echo esc_html( $project['description'] ); ?></p>
            <?php if ( ! empty( $project['detail'] ) ) : ?>
                <details class="projects-card__details">
                    <summary>Build notes</summary>
                    <p class="projects-card__proof"><?php echo esc_html( $project['detail'] ); ?></p>
                </details>
            <?php endif; ?>
            <ul class="projects-badges" aria-label="<?php echo esc_attr( $project['title'] . ' technologies and focus' ); ?>">
                <?php foreach ( $project['tags'] as $tag ) : ?>
                    <li><?php echo esc_html( $tag ); ?></li>
                <?php endforeach; ?>
            </ul>
            <div class="projects-card__actions">
                <?php foreach ( $project['links'] as $link ) : ?>
                    <a class="projects-link" href="<?php echo esc_url( $link['url'] ); ?>"<?php echo ! empty( $link['external'] ) ? ' target="_blank" rel="noopener noreferrer"' : ''; ?>><?php echo esc_html( $link['label'] ); ?></a>
                <?php endforeach; ?>
            </div>
        </div>
    </article>
    <?php
};

$featured_projects = [
    [
        'title' => 'SUZY//TOAST · The Appliance Latent Space',
        'art' => 'window',
        'art_alt' => 'Pixel art of a headphone-wearing vinyl listener in a warmly lit Gastown window on a rainy night.',
        'art_caption' => 'Late-night window',
        'status' => 'Performed October 29, 2026 · local MRT3 JAM LAB in development',
        'description' => 'A musician-led, local-first instrument that has grown from the Futureproof Festival performance at Vancouver’s H.R. MacMillan Space Centre into an audiovisual composition workstation. Sing into a chord-controlled choir, layer human and AI takes, shape an evolving arrangement and turn it into a short film.',
        'detail' => 'The October set ran on an 8 GB MacBook Pro using Magenta RealTime 2 Small, a native Swift Audio Unit host, a Python bridge and independently captured loops; the physical toaster remained a prototype. The separate December JAM LAB uses Magenta RealTime 3 Base for locally rendered audio-conditioned accompaniment, with chamber instruments, vocal harmony, reverb, MIDI and keyboard controls. It is not live MRT3 streaming or a certified real-time 8 GB upgrade.',
        'tags' => [ 'Magenta RT2 / RT3', 'Apple Silicon / MLX', 'Swift', 'Python', 'Web Audio', 'Vocal looping', 'Audiovisual composition' ],
        'links' => [
            [ 'label' => 'Explore JAM LAB', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/apps/suzy-ai/docs/mrt3-jam-lab.md', 'external' => true ],
            [ 'label' => 'Current source', 'url' => 'https://github.com/suzyeaston/suzyeastonca/tree/main/apps/suzy-ai', 'external' => true ],
            [ 'label' => 'An Orchestra in 8GB', 'url' => home_url( '/2026/11/02/an-orchestra-in-8gb/' ) ],
        ],
    ],
    [
        'title' => 'Gastown Simulator',
        'art' => 'gastown',
        'art_alt' => 'Rainy Water Street rendered in pixel art, with the Steam Clock and illuminated heritage buildings.',
        'art_caption' => 'Water Street',
        'status' => 'Playable desktop prototype · evolving',
        'description' => 'A walkable, filmable version of Vancouver’s Waterfront Station, Water Street and Steam Clock corridor, with a Canada Place and Burrard Inlet vista. Explore by foot or camera, meet fictional characters, experiment with weather and use the city as a creative scene.',
        'detail' => 'Built with Three.js/WebGL, Vancouver open-data references, custom geometry, procedural ambience and extensive regression testing. Its landmark geometry also informs TOAST’s original pixel-art Vancouver film sets. Stylized geography, not a surveyed digital twin or live view.',
        'tags' => [ 'Three.js', 'WebGL', 'Civic data', 'World-building', 'Interactive filmmaking' ],
        'links' => [
            [ 'label' => 'Enter Gastown', 'url' => $project_url( 'gastown-sim' ) ],
            [ 'label' => 'Read build notes', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/docs/gastown-authoring.md', 'external' => true ],
        ],
    ],
    [
        'title' => 'Lousy Outages',
        'art' => 'hastings',
        'art_alt' => 'Pixel art of the Woodward’s district at night, glowing windows and wet streets.',
        'art_caption' => 'Hastings / Woodward’s',
        'status' => 'Live digital + civic infrastructure console',
        'description' => 'A WordPress-native independent incident console spanning cloud, AI and developer-service status feeds, BC Hydro power outages, major TransLink disruptions and Canadian telecom reports. The homepage and Vancouver calendars surface relevant disruptions and weather context.',
        'detail' => 'Provider ingestion, incident history and lifecycle logic, JSON/RSS views, diagnostics and a durable power, transit and telecom archive. Official reports, attributed news and stale or unavailable feeds are distinguished; silence is not an all-clear. Experimental subscription and entitlement features are not represented as universally enabled.',
        'tags' => [ 'PHP / WordPress', 'REST API', 'RSS', 'Incident lifecycle', 'Civic infrastructure', 'Historical archive' ],
        'links' => [
            [ 'label' => 'Open status console', 'url' => $project_url( 'lousy-outages' ) ],
            [ 'label' => 'Browse infrastructure history', 'url' => home_url( '/lousy-outages/#infrastructure-history' ) ],
            [ 'label' => 'View plugin source', 'url' => 'https://github.com/suzyeaston/suzyeastonca/tree/main/lousy-outages', 'external' => true ],
            [ 'label' => 'Archive architecture', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/docs/infrastructure-archive.md', 'external' => true ],
        ],
    ],
];

$project_sections = [
    [
        'id' => 'vancouver-projects',
        'title' => 'Vancouver / Civic Signals',
        'intro' => 'Maps, local discovery and cultural infrastructure. Source-backed observations, not invented completeness.',
        'items' => [
            [
                'title' => 'AFTERIMAGE / Vancouver',
                'status' => 'Experimental city + creative-work atlas',
                'description' => 'A Vancouver field guide to creative employers, sourced job leads, civic developments and community networks. A zoomable street map helps connect film, VFX, games, music tech and engineering without pretending every listing is current.',
                'tags' => [ 'MapLibre', 'OpenFreeMap', 'Python', 'Civic research', 'Source provenance' ],
                'links' => [
                    [ 'label' => 'Explore atlas', 'url' => $project_url( 'afterimage' ) ],
                    [ 'label' => 'View source', 'url' => 'https://github.com/suzyeaston/afterimage-vancouver', 'external' => true ],
                ],
            ],
            [
                'title' => 'Vancouver Events / Unified Calendar',
                'status' => 'Unified city calendar · neighbourhoods, weather & archive',
                'description' => 'One searchable calendar over the existing technology and independent music/culture collectors. Browse by scene, topic, time and neighbourhood; build a saved lineup, check citywide forecast context and compare preserved historical listings.',
                'detail' => 'The combined interface reuses both original caches and archives, with shared weather and infrastructure advisories. Ambiguous locations remain unknown or city-only; no venue disruption or event cancellation is inferred. It does not claim comprehensive coverage.',
                'tags' => [ 'Event aggregation', 'PHP', 'Neighbourhoods', 'Weather context', 'Historical archive' ],
                'links' => [
                    [ 'label' => 'Explore all events', 'url' => $project_url( 'vancouver-events' ) ],
                    [ 'label' => 'Read build notes', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/docs/vancouver-events-unified-hub.md', 'external' => true ],
                ],
            ],
            [
                'title' => 'Vancouver Tech Events',
                'status' => 'Public calendar + accumulating archive',
                'description' => 'A multi-source local tech-events calendar with historical listings, year and topic filters, and monthly counts. The archive distinguishes captured listings from proof that events occurred.',
                'tags' => [ 'PHP', 'Event aggregation', 'WP-Cron', 'Historical data', 'Source transparency' ],
                'links' => [
                    [ 'label' => 'Open tech calendar', 'url' => $project_url( 'vancouver-tech-events' ) ],
                    [ 'label' => 'Coverage notes', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/docs/vancouver-tech-events-coverage.md', 'external' => true ],
                ],
            ],
            [
                'title' => 'Vancouver Music & Culture',
                'status' => 'Public cultural directory + calendar',
                'description' => 'A home for independent gigs, jazz jams, experimental sound, electronic music, punk, metal, poetry, philosophy and smaller Vancouver rooms. A curated venue and organizer directory sits alongside a growing historical event archive.',
                'detail' => 'Configured automated sources, including independent concert calendars and Humanitix discovery, are separate from the larger browse-only venue directory. A linked venue is not a promise of complete ingestion.',
                'tags' => [ 'Local music', 'Independent venues', 'Experimental arts', 'Multi-source research' ],
                'links' => [
                    [ 'label' => 'Explore culture', 'url' => $project_url( 'vancouver-music-culture' ) ],
                    [ 'label' => 'Source audit', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/docs/vancouver-music-culture-coverage.md', 'external' => true ],
                ],
            ],
        ],
    ],
    [
        'id' => 'music-ai-projects',
        'title' => 'Sound / Moving Images',
        'intro' => 'Music as a system you can play, record, remix or move through. The human musician stays in charge.',
        'items' => [
            [
                'title' => 'TOAST//VISUALS · Vancouver After Dark',
                'status' => 'Local JAM LAB module · editable film timeline',
                'description' => 'Original audio-reactive pixel worlds inspired by Vancouver: Canada Place and Burrard Inlet, the Steam Clock, Waterfront Station, Hastings and Woodward’s, and a late-night vinyl room. Arrange scenes alongside recorded musical takes on the same clock, with editable holds, palettes and captions.',
                'detail' => 'Local PNG, animated GIF, visual-score and video-with-audio export. Procedural film sets draw on the Gastown simulator’s landmark references, not photographs or live footage. The video lane uses loop-boundary cuts; external video import and device-level encoder QA are not complete.',
                'tags' => [ 'Canvas', 'Procedural pixel art', 'Audio-reactive animation', 'Film timeline', 'Local export' ],
                'links' => [
                    [ 'label' => 'Explore visual workflow', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/apps/suzy-ai/docs/mrt3-jam-lab.md#arrange-the-film-alongside-music', 'external' => true ],
                    [ 'label' => 'View renderer', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/apps/suzy-ai/suzy_ai/music/mrt3_visuals.js', 'external' => true ],
                ],
            ],
            [
                'title' => 'MOSAIC · Multitrack Video Studio',
                'status' => 'Public local-first browser studio',
                'description' => 'Record a little orchestra of yourself in a 2 × 2 or 3 × 3 video grid. Layer camera and microphone takes, loop the ensemble, shape scenes and apply video effects before exporting a performance.',
                'detail' => 'Camera and microphone access are opt-in; recordings stay in the browser. MOSAIC is a separate audiovisual workspace, not an automatically synchronized TOAST mixer.',
                'tags' => [ 'Web Audio', 'MediaRecorder', 'Canvas', 'Video looping', 'Browser storage' ],
                'links' => [
                    [ 'label' => 'Open MOSAIC', 'url' => $project_url( 'mosaic' ) ],
                    [ 'label' => 'View studio source', 'url' => 'https://github.com/suzyeaston/suzyeastonca/tree/main/assets/mosaic', 'external' => true ],
                ],
            ],
            [
                'title' => 'Loop Lab',
                'status' => 'Playable browser recording prototype',
                'description' => 'A small tape-machine experiment for recording a first loop, overdubbing locally, arranging layers and exporting a WAV mix. No upload and no AI required to make noise; an earlier companion to MOSAIC and TOAST.',
                'tags' => [ 'Web Audio', 'MediaRecorder', 'Looping', 'WAV export' ],
                'links' => [ [ 'label' => 'Open Loop Lab', 'url' => $project_url( 'loop-lab' ) ] ],
            ],
            [
                'title' => 'The Appliance · Browser Instrument',
                'status' => 'Public audiovisual prototype',
                'description' => 'An earlier programmable instrument with notes, chords, rhythm patterns, interactive synthesis, synchronized visuals, local vocal takes and saved scenes. Related to TOAST, but distinct from both the native live AI Audio Unit setup and the local MRT3 JAM LAB.',
                'detail' => 'The browser instrument’s latent/neural controls are disabled; seeded variations are musical transformations, not a running latent model.',
                'tags' => [ 'TypeScript', 'Web Audio', 'Sequencing', 'Canvas', 'Local storage' ],
                'links' => [
                    [ 'label' => 'Play browser version', 'url' => $project_url( 'appliance-latent-space' ) ],
                    [ 'label' => 'View source', 'url' => 'https://github.com/suzyeaston/appliance-latent-space-live', 'external' => true ],
                ],
            ],
            [
                'title' => 'SUZY//PIRATE RADIO',
                'status' => 'Receiver + relay prototype · not on air yet',
                'description' => 'An independent internet-radio experiment for original music, improvised sets, field recordings and conversations. A receiver, source transmitter and relay architecture exist; the public stream is not connected yet.',
                'tags' => [ 'Node.js', 'Python / FFmpeg', 'Streaming', 'Broadcast architecture' ],
                'links' => [
                    [ 'label' => 'Visit receiver', 'url' => $project_url( 'radio' ) ],
                    [ 'label' => 'Read code', 'url' => 'https://github.com/suzyeaston/suzyeastonca/tree/main/radio-station', 'external' => true ],
                ],
            ],
            [
                'title' => 'Skywhale Airways',
                'status' => 'Published collaborative film + WebGL microsite',
                'description' => 'A collaboratively created AI Film Club project and psychedelic airport for time travellers. A scroll-driven Three.js experience uses shader transitions, music-reactive effects, parallax and a downloadable visual artifact lab.',
                'tags' => [ 'Creative collaboration', 'Three.js', 'GLSL', 'Web Audio', 'Vite' ],
                'links' => [
                    [ 'label' => 'Board Skywhale', 'url' => 'https://skywhaleairways.com/', 'external' => true ],
                    [ 'label' => 'Project credits & code', 'url' => 'https://github.com/suzyeaston/skywhale-airways', 'external' => true ],
                ],
            ],
            [
                'title' => 'MACHINE VISIONS',
                'status' => 'Exhibition + publishing framework',
                'description' => 'A gallery system for selected AI-assisted films, stills and process notes, with structured metadata and deliberate publication. A framework in progress, not a claim that every work in the catalogue is exhibited.',
                'tags' => [ 'Moving image', 'Publishing', 'Metadata', 'Creative tooling' ],
                'links' => [
                    [ 'label' => 'See framework', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/docs/ai-art.md', 'external' => true ],
                ],
            ],
        ],
    ],
    [
        'id' => 'systems-projects',
        'title' => 'Local Intelligence / Open Systems',
        'intro' => 'Publishing boundaries, reproducible inputs and real infrastructure underneath the creative work.',
        'items' => [
            [
                'title' => 'SUZY//AI',
                'status' => 'Open-source local-first research',
                'description' => 'A performer-led musical AI environment exploring local models, memory, prompt control, real-time audio and live looping. Human approval shapes what the instrument learns and what enters the mix.',
                'tags' => [ 'Local models', 'Python', 'Swift', 'MIDI', 'Human-in-the-loop' ],
                'detail' => 'Active development is consolidated in the suzyeaston.ca monorepo. The native MRT2 performance host remains separate from the experimental MRT3 accompaniment lab; models and recordings stay local.',
                'links' => [
                    [ 'label' => 'Current architecture', 'url' => 'https://github.com/suzyeaston/suzyeastonca/tree/main/apps/suzy-ai', 'external' => true ],
                    [ 'label' => 'Original repository', 'url' => 'https://github.com/suzyeaston/suzy-ai', 'external' => true ],
                ],
            ],
            [
                'title' => 'TOAST//SCORE + TOAST//SOUNDBANK',
                'status' => 'Local JAM LAB modules · composition provenance and persistence',
                'description' => 'A composition ledger that records human takes, AI request lineage, measured audio levels, render receipts and arrangement decisions. Named local soundbanks preserve original sample revisions and let a musician reopen a saved mixer, audio timeline and film timeline.',
                'detail' => 'Local WAV files and a SQLite catalogue, with up to 100 samples per named bank (not 100 simultaneous live tracks). Score JSON, notation and event exports make model conditioning inspectable; provenance records what was supplied, not proof of what the model understood.',
                'tags' => [ 'SQLite', 'Python', 'PCM / WAV', 'Event ledger', 'Measured provenance', 'Local-first' ],
                'links' => [
                    [ 'label' => 'Read JAM LAB documentation', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/apps/suzy-ai/docs/mrt3-jam-lab.md', 'external' => true ],
                    [ 'label' => 'View soundbank source', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/apps/suzy-ai/suzy_ai/music/mrt3_soundbank.py', 'external' => true ],
                ],
            ],
            [
                'title' => 'POP//CONTEXT',
                'status' => 'Local evidence pipeline · v0.1',
                'description' => 'Turns a selected media window into inspectable transcript, representative frames and timestamped evidence. The pipeline stops before interpretation; integration into SUZY//AI memory is not automatic.',
                'tags' => [ 'Python', 'Media analysis', 'Local-first', 'Reproducibility' ],
                'links' => [ [ 'label' => 'View pipeline', 'url' => 'https://github.com/suzyeaston/pop-context', 'external' => true ] ],
            ],
            [
                'title' => 'SUZY//WORLD',
                'status' => 'Open-source WordPress knowledge plugin',
                'description' => 'A deliberately published public music knowledge layer with structured artists, albums, review versions, tags and REST endpoints. Private AI context is not dumped into the public database.',
                'tags' => [ 'WordPress plugin', 'MariaDB', 'REST API', 'Publication controls' ],
                'links' => [ [ 'label' => 'Explore repository', 'url' => 'https://github.com/suzyeaston/suzy-world', 'external' => true ] ],
            ],
            [
                'title' => 'suzyeaston.ca / The Workshop',
                'status' => 'Production WordPress platform',
                'description' => 'The custom PHP/JavaScript site running these experiments: music interfaces, civic-data visualizations, event aggregation, status intelligence, GitHub Actions deployments and Git-to-WordPress writing.',
                'tags' => [ 'PHP', 'JavaScript', 'WordPress', 'GitHub Actions', 'CI / QA' ],
                'links' => [
                    [ 'label' => 'Browse source', 'url' => 'https://github.com/suzyeaston/suzyeastonca', 'external' => true ],
                    [ 'label' => 'Read field notes', 'url' => $project_url( 'blog' ) ],
                ],
            ],
        ],
    ],
    [
        'id' => 'experiments-projects',
        'title' => 'Small Instruments / Earlier Experiments',
        'intro' => 'Useful sketches and smaller tools. They still belong in the lab, just not ahead of the newer work.',
        'items' => [
            [
                'title' => 'Pacific Power Play',
                'status' => 'Playable browser hockey experiment',
                'description' => 'A retro arcade hockey cabinet inspired by the 1993–94 Canucks and a fictional matchup against the Soviet KLM line. Pick a roster, skate, shoot and play in a little Pacific Coliseum-inspired world.',
                'tags' => [ 'JavaScript', 'Arcade game', 'Vancouver hockey' ],
                'links' => [
                    [ 'label' => 'Play hockey', 'url' => $project_url( 'pacific-power-play' ) ],
                    [ 'label' => 'View game source', 'url' => 'https://github.com/suzyeaston/suzyeastonca/blob/main/js/pacific-power-play.js', 'external' => true ],
                ],
            ],
            [
                'title' => 'Track Analyzer',
                'status' => 'Music feedback experiment',
                'description' => 'Upload an MP3 to explore rough-mix feedback around lyrics, arrangement, structure and feel.',
                'tags' => [ 'Music', 'Audio feedback', 'Prototype' ],
                'links' => [ [ 'label' => 'Open analyzer', 'url' => $project_url( 'suzys-track-analyzer' ) ] ],
            ],
            [
                'title' => 'ASMR Lab',
                'status' => 'Earlier audiovisual experiment · rebuild in progress',
                'description' => 'Procedural audio and route-based ambience experiments that helped inspire the Gastown simulator. The legacy console remains available while the main lab is rebuilt.',
                'tags' => [ 'Sound design', 'Web ambience' ],
                'links' => [ [ 'label' => 'Open ASMR Lab', 'url' => $project_url( 'asmr-lab' ) ] ],
            ],
            [
                'title' => 'Riff Generator',
                'status' => 'Songwriting sketch',
                'description' => 'Small prompt-driven riffs and song starts for breaking out of a blank page.',
                'tags' => [ 'Songwriting', 'Creative prompts' ],
                'links' => [ [ 'label' => 'Try generator', 'url' => $project_url( 'riff-generator' ) ] ],
            ],
            [
                'title' => 'Albini QA / Recording Oracle',
                'status' => 'Recording-culture experiment',
                'description' => 'An archival, quote-backed prompt experiment for tough arrangement and recording decisions.',
                'tags' => [ 'Recording', 'Production', 'Archive' ],
                'links' => [ [ 'label' => 'Open oracle', 'url' => $project_url( 'albini-qa' ) ] ],
            ],
        ],
    ],
];
?>
<main id="main-content" class="projects-page">
    <div class="projects-shell">
        <section class="projects-hero projects-section" aria-labelledby="projects-title">
            <div class="projects-hero__copy">
                <p class="projects-eyebrow projects-hero__eyebrow pixel-font">music // systems // worlds</p>
                <h1 id="projects-title" class="projects-hero__title">Projects</h1>
                <p class="projects-lead projects-hero__lead">I used to build songs on stage. Now I also build instruments, simulations, infrastructure and strange useful software. The through-line is still improvisation, and the human stays at the controls.</p>
                <p class="projects-hero__support">A selected map of what’s playable, operating, developing or deliberately experimental. Every card links to an actual project, source or build note.</p>
            </div>
            <figure class="projects-hero__art">
                <div class="projects-art-frame" data-toast-scene="harbour">
                    <img src="<?php echo esc_url( get_template_directory_uri() . '/assets/brand/toast-projects-harbour.png' ); ?>" alt="Original TOAST pixel art of the moonlit Vancouver harbour, with Canada Place's five sails, mountains, a crescent moon and reflections across Burrard Inlet." width="640" height="360" fetchpriority="high" decoding="async">
                </div>
                <figcaption>Burrard Inlet / Canada Place <span>TOAST//VISUALS</span>
                    <button type="button" class="projects-motion-toggle" data-projects-motion-toggle hidden>Pause motion</button>
                </figcaption>
            </figure>
            <nav class="projects-actions" aria-label="Jump to project collections">
                <a class="projects-link" href="#featured-projects">Featured</a>
                <a class="projects-link" href="#vancouver-projects">Vancouver</a>
                <a class="projects-link" href="#music-ai-projects">Sound / Film</a>
                <a class="projects-link" href="#systems-projects">Systems</a>
                <a class="projects-link" href="#experiments-projects">Experiments</a>
            </nav>
        </section>

        <section id="featured-projects" class="projects-section" aria-labelledby="featured-projects-title">
            <div class="projects-section-header">
                <p class="projects-section__kicker">CURRENT SIGNAL / SELECTED WORK</p>
                <h2 id="featured-projects-title" class="pixel-font">Featured</h2>
                <p>Three sides of the same practice: musical instruments, playable worlds and operational systems. The latest TOAST development connects all three.</p>
            </div>
            <div class="projects-grid projects-grid--featured">
                <?php foreach ( $featured_projects as $project ) { $render_project( $project, true ); } ?>
            </div>
        </section>

        <?php foreach ( $project_sections as $section ) : ?>
            <section id="<?php echo esc_attr( $section['id'] ); ?>" class="projects-section projects-section--selected" aria-labelledby="<?php echo esc_attr( $section['id'] . '-title' ); ?>">
                <div class="projects-section-header">
                    <h2 id="<?php echo esc_attr( $section['id'] . '-title' ); ?>" class="pixel-font"><?php echo esc_html( $section['title'] ); ?></h2>
                    <p><?php echo esc_html( $section['intro'] ); ?></p>
                </div>
                <div class="projects-grid">
                    <?php foreach ( $section['items'] as $project ) { $render_project( $project ); } ?>
                </div>
            </section>
        <?php endforeach; ?>

        <section class="projects-section projects-final-cta" aria-labelledby="projects-final-title">
            <h2 id="projects-final-title" class="pixel-font">The build log stays open.</h2>
            <p>Some work ships as code. Some work belongs on stage. Some becomes a field note when the experiment is over. The repositories show the systems; the journal shows what happened while making them.</p>
            <div class="projects-actions">
                <a class="projects-link" href="https://github.com/suzyeaston" target="_blank" rel="noopener noreferrer">Explore GitHub</a>
                <a class="projects-link" href="<?php echo esc_url( $project_url( 'blog' ) ); ?>">Read Meanwhile</a>
            </div>
        </section>
    </div>
</main>
<?php get_footer();