<?php
/** The homepage's permanent entry point to the outage dashboard. */
$teaser = function_exists( 'get_lousy_outages_home_teaser_data' ) ? get_lousy_outages_home_teaser_data() : [];
$dashboard_url = (string) ( $teaser['dashboard_url'] ?? home_url( '/lousy-outages/' ) );
$endpoint = function_exists( 'se_lousy_outages_home_summary_endpoint' ) ? se_lousy_outages_home_summary_endpoint() : rest_url( 'lousy-outages/v1/summary' );
$counts = is_array( $teaser['counts'] ?? null ) ? $teaser['counts'] : [];
$lead = is_array( $teaser['lead'] ?? null ) ? $teaser['lead'] : [];
$tone = sanitize_html_class( (string) ( $teaser['tone'] ?? 'unknown' ) );
$tracked = (int) ( $counts['tracked'] ?? 0 );
$sync_bits = [];
if ( ! empty( $teaser['fetched_label'] ) ) { $sync_bits[] = 'Last sync ' . (string) $teaser['fetched_label']; }
if ( $tracked > 0 ) { $sync_bits[] = $tracked . ' providers tracked'; }
$metrics = [
    'down' => [ 'Down', 'down' ],
    'degraded' => [ 'Degraded', 'warn' ],
    'advisory' => [ 'Advisories', 'advisory' ],
    'unknown' => [ 'Unverified', 'dim' ],
    'up' => [ 'Up', 'ok' ],
];
?>
<section id="home-lousy-outages" class="home-feature-preview home-feature-preview--live home-feature-preview--<?php echo esc_attr( $tone ); ?> home-lo-console<?php echo ! empty( $teaser['delayed'] ) ? ' home-feature-preview--delayed' : ''; ?>" aria-labelledby="home-lo-title" data-lo-endpoint="<?php echo esc_url( wp_make_link_relative( $endpoint ) ); ?>" data-lo-dashboard-url="<?php echo esc_url( $dashboard_url ); ?>" data-lo-refresh-interval="300000">
    <div class="home-lo-console__header">
        <div>
            <p class="home-lo-console__kicker pixel-font"><span aria-hidden="true">◆</span> LIVE INFRASTRUCTURE</p>
            <h2 id="home-lo-title" class="pixel-font">LOUSY OUTAGES</h2>
            <p class="home-lo-console__scope">Cloud &amp; apps · BC power · Metro Vancouver transit · Canadian telecom</p>
        </div>
        <a class="home-lo-console__cta pixel-button" href="<?php echo esc_url( $dashboard_url ); ?>">Open outage board <span aria-hidden="true">»</span></a>
    </div>

    <div class="home-lo-console__body" role="status" aria-live="polite">
        <div class="home-lo-console__feed">
            <p class="home-lo-console__label">DIGITAL SERVICES / PROVIDER STATUS</p>
            <div class="home-feature-preview__readout" aria-label="Digital provider status counts">
                <?php foreach ( $metrics as $key => $metric ) : ?>
                    <div class="home-feature-preview__cell home-feature-preview__cell--<?php echo esc_attr( $metric[1] ); ?>" data-lo-preview-stat="<?php echo esc_attr( $key ); ?>">
                        <span class="home-feature-preview__value"><?php echo esc_html( $tracked > 0 && isset( $counts[ $key ] ) ? str_pad( (string) (int) $counts[ $key ], 2, '0', STR_PAD_LEFT ) : '—' ); ?></span>
                        <span class="home-feature-preview__stat-label"><?php echo esc_html( $metric[0] ); ?></span>
                    </div>
                <?php endforeach; ?>
            </div>
        </div>
        <div class="home-lo-console__report">
            <p class="home-lo-console__label">LATEST PROVIDER REPORT</p>
            <strong class="home-lo-console__provider" data-lo-lead-provider<?php echo empty( $lead['provider'] ) ? ' hidden' : ''; ?>><?php echo esc_html( (string) ( $lead['provider'] ?? '' ) ); ?></strong>
            <span class="lo-home-chip lo-home-chip--<?php echo esc_attr( sanitize_html_class( (string) ( $lead['kind'] ?? 'unknown' ) ) ); ?>" data-lo-lead-label><?php echo esc_html( (string) ( $lead['label'] ?? '' ) ); ?></span>
            <a class="home-lo-console__lead" data-lo-lead-link href="<?php echo esc_url( (string) ( $lead['url'] ?? $dashboard_url ) ); ?>"><strong data-lo-lead-title><?php echo esc_html( (string) ( $lead['title'] ?? 'Provider report unavailable' ) ); ?></strong></a>
            <p class="home-feature-preview__meta" data-lo-preview-sync><?php echo esc_html( $sync_bits ? implode( ' · ', $sync_bits ) : 'Awaiting provider status' ); ?></p>
        </div>
    </div>
    <p class="home-lo-console__foot">Status counts above are digital providers only. Local infrastructure updates follow below. Official and attributed reports; no spin, no vibes.</p>
</section>
