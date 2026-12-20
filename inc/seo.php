<?php
/**
 * SEO, structured data, and conversion analytics helpers.
 *
 * Single source of truth for page meta and JSON-LD. header.php consumes this;
 * do not add a parallel SEO plugin layer without removing the manual tags first.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * @return string
 */
/**
 * A dedicated image for the personal Meanwhile essay linked from Facebook/Threads.
 * Its JPEG is reproducibly built before the production theme deployment.
 */
function se_what_we_leave_open_social_image_url() {
    return get_template_directory_uri() . '/assets/brand/what-we-leave-open-social.jpg';
}

/**
 * @param WP_Post $post
 */
function se_post_social_image_url( WP_Post $post ) {
    if ( 'an-orchestra-in-8gb' === $post->post_name ) {
        return get_template_directory_uri() . '/assets/brand/orchestra-in-8gb-social.jpg';
    }

    if ( 'the-toaster-was-a-decoy' === $post->post_name ) {
        return get_template_directory_uri() . '/assets/brand/toaster-was-a-decoy-social.jpg';
    }

    if ( 'what-we-leave-open' === $post->post_name ) {
        return se_what_we_leave_open_social_image_url();
    }

    if ( has_post_thumbnail( $post ) ) {
        $thumb = wp_get_attachment_image_url( get_post_thumbnail_id( $post ), 'large' );
        if ( is_string( $thumb ) && '' !== $thumb ) {
            return $thumb;
        }
    }

    return se_default_og_image();
}

function se_default_og_image() {
	// Existing deployed site artwork, rather than a missing legacy arcade asset.
	return get_template_directory_uri() . '/assets/brand/home-suzy-harbour.png';
}

/**
 * @return array<int, string>
 */
function se_person_same_as() {
	return [
		'https://www.linkedin.com/in/suzyeaston/',
		'https://github.com/suzyeaston',
		'https://suzyeaston.bandcamp.com',
		'https://soundcloud.com/suzyeaston',
		'https://instagram.com/suzyeaston',
		'https://youtube.com/@suzyeaston',
	];
}

/**
 * @return array<int, string>
 */
function se_person_knows_about() {
	return [
		'Applied artificial intelligence',
		'Workflow automation',
		'Systems integration',
		'Systems engineering',
		'API integration',
		'WordPress development',
		'Software debugging',
		'Creative technology',
		'QA automation',
	];
}

/**
 * @return array<string, mixed>
 */
function se_person_schema() {
	return [
		'@type'       => 'Person',
		'name'        => 'Suzy Easton',
		'url'         => home_url( '/' ),
		'jobTitle'    => 'Musician, Systems Engineer and Creative Technologist',
		'description' => 'Vancouver-based musician, systems engineer and creative technologist making music, open technical experiments and useful software.',
		'knowsAbout'  => se_person_knows_about(),
		'homeLocation' => [
			'@type' => 'Place',
			'name'  => 'Vancouver, British Columbia',
			'address' => [
				'@type'           => 'PostalAddress',
				'addressLocality' => 'Vancouver',
				'addressRegion'   => 'BC',
				'addressCountry'  => 'CA',
			],
		],
		'sameAs' => se_person_same_as(),
	];
}

/**
 * @return array<string, mixed>
 */
function se_website_schema( $description = '' ) {
	$graph = [
		'@type'       => 'WebSite',
		'name'        => 'Suzy Easton',
		'alternateName' => 'suzyeaston.ca',
		'url'         => home_url( '/' ),
		'description' => $description ?: get_bloginfo( 'description' ),
		'inLanguage'  => get_bloginfo( 'language' ),
		'publisher'   => [
			'@type' => 'Person',
			'name'  => 'Suzy Easton',
			'url'   => home_url( '/' ),
		],
		'potentialAction' => [
			'@type'       => 'SearchAction',
			'target'      => home_url( '/?s={search_term_string}' ),
			'query-input' => 'required name=search_term_string',
		],
	];

	return $graph;
}

/**
 * @return array<string, string>
 */
function se_home_meta() {
	return [
		'title'       => 'Suzy Easton | Music, Software & Experiments',
		'description' => 'Music, code, AI experiments and field notes from Vancouver. A living archive of Suzy Easton\'s performances, projects and work in progress.',
		'keywords'    => 'Suzy Easton, Vancouver musician, creative technologist, experimental music, software projects, AI music, field notes',
	];
}

/**
 * @return array<int, array<string, mixed>>
 */
function se_service_area_served() {
	return [
		[
			'@type' => 'City',
			'name'  => 'Vancouver',
			'containedInPlace' => [
				'@type' => 'AdministrativeArea',
				'name'  => 'British Columbia',
				'containedInPlace' => [
					'@type' => 'Country',
					'name'  => 'Canada',
				],
			],
		],
		[
			'@type' => 'Country',
			'name'  => 'Canada',
		],
	];
}

/**
 * @return array<string, mixed>
 */
function se_home_structured_data( $description ) {
	$graph = [
		se_website_schema( $description ),
		se_person_schema(),
		[
			'@type'       => 'ProfilePage',
			'name'        => 'Suzy Easton',
			'url'         => home_url( '/' ),
			'description' => $description,
			'mainEntity'  => se_person_schema(),
		],
	];

	return [
		'@context' => 'https://schema.org',
		'@graph'   => $graph,
	];
}

/**
 * Resolve page meta for the current request.
 *
 * @return array{title: string, description: string, keywords: string, image: string, url: string}
 */
function se_page_meta() {
	global $wp;

	$site_name   = 'Suzy Easton';
	$default_img = se_default_og_image();
	$keywords    = 'Suzy Easton, musician, creative technologist';

	if ( is_front_page() ) {
		$home       = se_home_meta();
		$meta_title = $home['title'];
		$meta_desc  = $home['description'];
		$keywords   = $home['keywords'];
	} elseif ( is_page_template( 'page-asmr-lab.php' ) ) {
		$meta_title = 'ASMR Lab – experimental predecessor now under major redevelopment';
		$meta_desc  = 'ASMR Lab is Suzy\'s earlier audio/visual prototype that inspired the Gastown simulator and is now being rebuilt in public.';
		$keywords   = 'ASMR Lab, Gastown simulator predecessor, creative tech prototype, Suzy Easton';
	} elseif ( is_page_template( 'page-ai-art.php' ) || is_page( 'ai-art' ) ) {
		$ai_art     = function_exists( 'se_ai_art_meta' ) ? se_ai_art_meta() : [];
		$meta_title = (string) ( $ai_art['title'] ?? 'MACHINE VISIONS | Suzy Easton' );
		$meta_desc  = (string) ( $ai_art['description'] ?? 'AI-assisted films, stills and visual experiments by Suzy Easton.' );
		$keywords   = (string) ( $ai_art['keywords'] ?? 'MACHINE VISIONS, AI art, Suzy Easton' );
	} elseif ( is_page_template( 'page-lousy-outages.php' ) ) {
		$meta_title = 'Lousy Outages | Status dashboard for modern chaos';
		$meta_desc  = 'A retro status dashboard for provider incidents, SaaS weirdness, community reports, and alerts when things go sideways.';
		$keywords   = 'lousy outages status dashboard, outage tracker, retro status board';
	} elseif ( function_exists( 'se_afterimage_is_request' ) && se_afterimage_is_request() ) {
		$meta_title = 'AFTERIMAGE / Vancouver | Creative work atlas';
		$meta_desc  = 'An interactive map of creative employers, film and games studios, engineering jobs and emerging technology signals across Vancouver.';
		$keywords   = 'AFTERIMAGE, Vancouver creative technology jobs, engineering, film VFX, music technology, career atlas, Suzy Easton';
	} elseif ( function_exists( 'suzy_yvr_events_is_route' ) && suzy_yvr_events_is_route() ) {
		$meta_title = 'Vancouver Events | Tech, Music, Art & Culture';
		$meta_desc  = 'One source-backed Vancouver calendar for technology, independent live music, poetry, sound art, philosophy, talks and local cultural events. Filter by scene, topic and date.';
		$keywords   = 'Vancouver events, tech events Vancouver, music events Vancouver, art, poetry, sound art, AI meetups, cultural calendar';
	} elseif ( function_exists( 'suzy_vmc_is_route' ) && suzy_vmc_is_route() ) {
		$meta_title = 'Vancouver Music & Culture Events | Local Sound, Poetry & Big Ideas';
		$meta_desc  = 'An independent Vancouver calendar for local concerts, music technology, experimental sound, poetry readings, philosophy, artist talks and cultural gatherings.';
		$keywords   = 'Vancouver music events, experimental sound, poetry Vancouver, artist talks, music technology, 8EAST, Western Front, Lobe, philosophy events';
	} elseif ( is_page_template( 'page-vancouver-tech-events.php' ) || is_page( 'vancouver-tech-events' ) ) {
		$meta_title = 'Vancouver Tech Events | Meetup, Luma, BC Tech in one feed';
		$meta_desc  = 'Upcoming Vancouver tech events from Meetup, Luma, and BC Tech — plus a Futureproof Festival spotlight.';
		$keywords   = 'Vancouver tech events, Meetup Vancouver, Luma Vancouver, Futureproof Festival, BC Tech events, Suzy Easton';
	} elseif ( is_page_template( 'page-track-analyzer.php' ) ) {
		$meta_title = "Suzy's Track Analyzer | AI-assisted song feedback";
		$meta_desc  = 'Upload an MP3 and get direct AI-assisted notes on lyrics, structure, feel, and production direction.';
		$keywords   = 'track analyzer, music AI tool, Suzy Easton, mix feedback';
	} elseif ( is_page_template( 'page-arcade.php' ) ) {
		$meta_title = 'Canucks Puck Bash - Retro Hockey Arcade';
		$meta_desc  = "Shoot, score, and hear 'Don't You Forget About Me' in this 80s-style hockey arcade game.";
		$keywords   = 'Canucks arcade game, retro hockey game, Suzy Easton arcade';
	} elseif ( is_page_template( 'page-coffee-for-builders.php' ) ) {
		$meta_title = 'Coffee for Builders in Vancouver | Suzy Easton';
		$meta_desc  = 'Coffee chats in Vancouver for people building things—tech, music, civic projects, and sports takes. Low-key, public, and intentional.';
		$keywords   = 'coffee chats Vancouver, builders, Suzy Easton, tech, music, civic projects, sports takes';
	} elseif ( is_home() && ! is_front_page() ) {
		$blog_meta  = se_blog_archive_meta();
		$meta_title = $blog_meta['title'];
		$meta_desc  = $blog_meta['description'];
		$keywords   = $blog_meta['keywords'];
	} elseif ( is_category() ) {
		$blog_meta  = se_blog_category_meta();
		$meta_title = $blog_meta['title'];
		$meta_desc  = $blog_meta['description'];
		$keywords   = $blog_meta['keywords'];
	} elseif ( is_singular( 'post' ) ) {
		$post       = get_queried_object();
		$blog_meta  = ( $post instanceof WP_Post ) ? se_blog_post_meta( $post ) : se_blog_archive_meta();
		$meta_title = $blog_meta['title'];
		$meta_desc  = $blog_meta['description'];
		$keywords   = $blog_meta['keywords'];
		if ( $post instanceof WP_Post ) {
			$default_img = se_post_social_image_url( $post );
		}
	} else {
		$meta_title = wp_title( '|', false, 'right' ) . $site_name;
		$meta_desc  = get_bloginfo( 'description' );
		$keywords   = 'Suzy Easton, musician, creative technologist, Vancouver artist';
	}

	if ( is_singular() ) {
		$meta_url = get_permalink();
	} else {
		$meta_url = home_url( add_query_arg( [], $wp->request ) );
	}

	if ( function_exists( 'suzy_vmc_is_route' ) && suzy_vmc_is_route() ) {
		$meta_url = home_url( '/vancouver-music-culture/' );
	}
	if ( function_exists( 'suzy_yvr_events_is_route' ) && suzy_yvr_events_is_route() ) {
		$meta_url = home_url( '/vancouver-events/' );
	}

	return [
		'title'       => $meta_title,
		'description' => $meta_desc,
		'keywords'    => $keywords,
		'image'       => $default_img,
		'url'         => $meta_url,
	];
}

/**
 * @return array<string, mixed>
 */
function se_page_structured_data() {
	$meta = se_page_meta();

	if ( is_front_page() ) {
		return se_home_structured_data( $meta['description'] );
	}

	if ( ( is_page_template( 'page-ai-art.php' ) || is_page( 'ai-art' ) ) && function_exists( 'se_ai_art_structured_data' ) ) {
		return se_ai_art_structured_data();
	}

	if ( is_home() && ! is_front_page() ) {
		return se_blog_archive_structured_data();
	}

	if ( is_singular( 'post' ) ) {
		$post = get_queried_object();
		if ( $post instanceof WP_Post ) {
			return se_blog_post_structured_data( $post );
		}
	}

	if ( is_category() ) {
		$meta = se_blog_category_meta();
		return [
			'@context' => 'https://schema.org',
			'@graph'   => [
				se_website_schema( $meta['description'] ),
				se_person_schema(),
				[
					'@type'       => 'CollectionPage',
					'name'        => $meta['title'],
					'url'         => get_term_link( get_queried_object() ),
					'description' => $meta['description'],
				],
			],
		];
	}

	return [
		'@context' => 'https://schema.org',
		'@graph'   => [
			se_website_schema( $meta['description'] ),
			se_person_schema(),
		],
	];
}

/**
 * @return array<string, string>
 */
function se_get_utm_query_args() {
	$utm = [];

	// phpcs:ignore WordPress.Security.NonceVerification.Recommended
	foreach ( $_GET as $key => $value ) {
		if ( preg_match( '/^utm_/', (string) $key ) && is_scalar( $value ) ) {
			$utm[ (string) $key ] = sanitize_text_field( wp_unslash( (string) $value ) );
		}
	}

	return $utm;
}

/**
 * Append current-request UTM params to an internal URL.
 *
 * @param string $url
 */
function se_preserve_utm_url( $url ) {
	$utm = se_get_utm_query_args();

	if ( empty( $utm ) ) {
		return $url;
	}

	return add_query_arg( $utm, $url );
}

/**
 * @param string               $event_name
 * @param array<string, mixed> $payload
 */
function se_seo_track_event( $event_name, $payload = [] ) {
	$payload = array_merge(
		[
			'surface' => se_seo_current_surface(),
		],
		is_array( $payload ) ? $payload : []
	);

	/**
	 * Site-wide conversion analytics hook.
	 *
	 * @param string               $event_name
	 * @param array<string, mixed> $payload
	 */
	do_action( 'se_seo_event', $event_name, $payload );
}

/**
 * @return string
 */
function se_seo_current_surface() {
	if ( is_front_page() ) {
		return 'home';
	}

	if ( is_home() || is_singular( 'post' ) || is_category() ) {
		return 'blog';
	}

	return 'site';
}

function se_enqueue_seo_analytics_assets() {
	if ( is_admin() ) {
		return;
	}

	$dir = get_template_directory();
	$uri = get_template_directory_uri();
	$js  = '/assets/js/seo-analytics.js';

	if ( ! file_exists( $dir . $js ) ) {
		return;
	}

	wp_enqueue_script(
		'se-seo-analytics',
		$uri . $js,
		[],
		filemtime( $dir . $js ),
		true
	);

	wp_localize_script(
		'se-seo-analytics',
		'SeSeoConfig',
		[
			'surface' => se_seo_current_surface(),
		]
	);
}
add_action( 'wp_enqueue_scripts', 'se_enqueue_seo_analytics_assets', 20 );

function se_seo_analytics_bootstrap() {
	if ( is_admin() ) {
		return;
	}

	$surface = se_seo_current_surface();
	?>
	<script>
	(function () {
		function seTrackEvent(name, data) {
			var payload = Object.assign({ event: name, surface: <?php echo wp_json_encode( $surface ); ?> }, data || {});
			window.dispatchEvent(new CustomEvent('se-seo:event', { detail: payload }));
			if (window.dataLayer) {
				window.dataLayer.push(payload);
			}
		}
		window.seTrackEvent = seTrackEvent;

	})();
	</script>
	<?php
}
add_action( 'wp_head', 'se_seo_analytics_bootstrap', 98 );

/**
 * The calendar's canonical landing page remains crawlable. The filter matrix
 * is for humans, not an effectively unbounded collection of indexed URLs.
 * WordPress's virtual robots.txt retains existing directives and sitemaps.
 */
function se_calendar_robots_txt( $output, $public ) {
    if ( ! $public ) {
        return $output;
    }
    // Add a separate wildcard group only when necessary and preserve every
    // existing directive. WordPress core emits User-agent: * by default.
    $rules = array(
        'Disallow: /vancouver-events?*yve_',
        'Disallow: /vancouver-events/?*yve_',
        'Disallow: /vancouver-music-culture?*vmc_',
        'Disallow: /vancouver-music-culture/?*vmc_',
        'Disallow: /vancouver-tech-events?*vte_',
        'Disallow: /vancouver-tech-events/?*vte_',
    );
    $group = "User-agent: *\n" . implode( "\n", $rules );
    if ( false === strpos( $output, $group ) ) {
        $output = rtrim( $output ) . "\n\n" . $group . "\n";
    }
    return $output;
}
add_filter( 'robots_txt', 'se_calendar_robots_txt', 20, 2 );
