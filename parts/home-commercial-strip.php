<?php
$teaser  = function_exists( 'get_lousy_outages_home_teaser_data' ) ? get_lousy_outages_home_teaser_data() : [];
$lo_url  = (string) ( $teaser['dashboard_url'] ?? home_url( '/lousy-outages/' ) );
$copy    = function_exists( 'se_home_lo_flyover_copy' ) ? se_home_lo_flyover_copy( $teaser ) : [
    'banner'    => 'LOUSY OUTAGES → monitoring providers',
    'report'    => 'latest report: no major active incident summary available right now',
    'tone'      => 'ok',
    'highlight' => false,
];
$tone      = sanitize_html_class( (string) ( $copy['tone'] ?? 'ok' ) );
$highlight = ! empty( $copy['highlight'] );
$banner    = (string) ( $copy['banner'] ?? 'LOUSY OUTAGES → monitoring providers' );
$report    = (string) ( $copy['report'] ?? 'latest report: no major active incident summary available right now' );
$scene_label = $banner . ' — view Lousy Outages status';
?>
<aside
    class="home-lo-flyover home-lo-flyover--<?php echo esc_attr( $tone ); ?><?php echo $highlight ? ' home-lo-flyover--hot' : ''; ?>"
    aria-label="<?php echo esc_attr( 'Lousy Outages live status' ); ?>"
    data-lo-flyover
    data-lo-endpoint="<?php echo esc_url( wp_make_link_relative( function_exists( 'se_lousy_outages_home_summary_endpoint' ) ? se_lousy_outages_home_summary_endpoint() : rest_url( 'lousy-outages/v1/summary' ) ) ); ?>"
    data-lo-dashboard-url="<?php echo esc_url( $lo_url ); ?>"
>
    <div class="home-lo-flyover__module">
        <a
            class="home-lo-flyover__scene-link"
            href="<?php echo esc_url( $lo_url ); ?>"
            aria-label="<?php echo esc_attr( $scene_label ); ?>"
            data-lo-flyover-scene-link
        >
            <div class="home-lo-flyover__scene" aria-hidden="true">
                <div class="home-lo-flyover__sky">
                    <span class="home-lo-flyover__star home-lo-flyover__star--1"></span>
                    <span class="home-lo-flyover__star home-lo-flyover__star--2"></span>
                    <span class="home-lo-flyover__star home-lo-flyover__star--3"></span>
                    <span class="home-lo-flyover__star home-lo-flyover__star--4"></span>
                    <span class="home-lo-flyover__star home-lo-flyover__star--5"></span>
                    <span class="home-lo-flyover__star home-lo-flyover__star--6"></span>
                    <span class="home-lo-flyover__star home-lo-flyover__star--7"></span>
                    <span class="home-lo-flyover__signal home-lo-flyover__signal--1"></span>
                    <span class="home-lo-flyover__signal home-lo-flyover__signal--2"></span>
                    <span class="home-lo-flyover__signal home-lo-flyover__signal--3"></span>
                    <div class="home-lo-flyover__horizon">
                        <div class="home-lo-flyover__mountains"></div>
                        <div class="home-lo-flyover__skyline"></div>
                    </div>
                </div>

                <div class="home-lo-flyover__water">
                    <div class="home-lo-flyover__bay"></div>
                    <div class="home-lo-flyover__waterline"></div>
                    <div class="home-lo-flyover__shimmer"></div>
                    <div class="home-lo-flyover__harbour-glow"></div>
                </div>

                <div class="home-lo-flyover__track">
                    <span class="home-lo-flyover__craft">
                        <span class="home-lo-flyover__orca" aria-hidden="true">
                            <span class="home-lo-flyover__orca-fluke"></span>
                            <span class="home-lo-flyover__orca-body"></span>
                            <span class="home-lo-flyover__orca-belly"></span>
                            <span class="home-lo-flyover__orca-patch"></span>
                            <span class="home-lo-flyover__orca-dorsal"></span>
                            <span class="home-lo-flyover__orca-head"></span>
                            <span class="home-lo-flyover__orca-eye"></span>
                            <span class="home-lo-flyover__orca-spray"></span>
                        </span>
                        <span class="home-lo-flyover__tether" aria-hidden="true"></span>
                        <span class="home-lo-flyover__banner-skin">
                            <span class="home-lo-flyover__banner-text" data-lo-flyover-banner><?php echo esc_html( $banner ); ?></span>
                        </span>
                    </span>
                </div>
            </div>
        </a>

        <div class="home-lo-flyover__ascii-ocean" data-ascii-ocean>
            <div class="home-lo-flyover__ocean-art" aria-hidden="true">
                <?php foreach ( [ '  .   ~    .    ~      .     ~    .     ', ' ~~~---~~~--~~~~---~~~--~~~~---~~~--~~ ', ' .::~~~::..::~~~~::..::~~~::..::~~~~::. ', ' /~~\\__/~~\\___/~~~\\__/~~\\___/~~~\\_ ', ' ~~==~~===~~==~~===~~==~~===~~==~~=== ', '  . . : : . . : : . . : : . : . : . ' ] as $row => $wave ) : ?>
                    <span class="home-lo-flyover__ascii-wave" style="--wave-row:<?php echo (int) $row; ?>"><?php echo esc_html( str_repeat( $wave, 12 ) ); ?></span>
                <?php endforeach; ?>
            </div>
            <button type="button" data-ocean-toggle hidden>Pause ocean</button>
        </div>
        <div class="home-lo-flyover__readout">
            <p class="home-lo-flyover__report" data-lo-flyover-report><?php echo esc_html( $report ); ?></p>
            <a
                class="home-lo-flyover__cta"
                href="<?php echo esc_url( $lo_url ); ?>"
                aria-label="<?php echo esc_attr( $scene_label ); ?>"
            ><?php echo esc_html( 'CHECK TELEMETRY ↗' ); ?></a>
        </div>
    </div>
</aside>
