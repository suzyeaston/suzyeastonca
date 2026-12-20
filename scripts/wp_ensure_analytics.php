<?php
/**
 * Dedicated analytics CLI, staged outside public_html by the SSH workflow.
 * It never prints visitor data, credentials, or arbitrary plugin output.
 */
if ( PHP_SAPI !== 'cli' ) {
    http_response_code( 403 );
    exit;
}
if ( 3 !== $argc || ! is_file( rtrim( $argv[1], '/' ) . '/wp-load.php' )
    || ! in_array( $argv[2], array( 'status', 'provision' ), true ) ) {
    fwrite( STDERR, "Invalid analytics CLI invocation.\n" );
    exit( 2 );
}

$phase = 'before_bootstrap';
$reported = false;
function se_analytics_stage( $stage ) {
    global $phase;
    $phase = $stage;
    echo PHP_EOL . 'SUZY_ANALYTICS_STAGE:' . $phase . PHP_EOL;
    flush();
}
function se_analytics_report( array $record ) {
    global $reported;
    $reported = true;
    echo PHP_EOL . 'SUZY_WP_ANALYTICS:' . json_encode( $record, JSON_UNESCAPED_SLASHES ) . PHP_EOL;
    flush();
}
register_shutdown_function( static function () {
    global $reported, $phase;
    if ( ! $reported ) {
        se_analytics_report( array( 'status' => 'aborted', 'phase' => $phase ) );
    }
} );

se_analytics_stage( 'before_bootstrap' );
define( 'WP_USE_THEMES', false );
require_once rtrim( $argv[1], '/' ) . '/wp-load.php';
se_analytics_stage( 'wordpress_loaded' );
require_once ABSPATH . 'wp-admin/includes/plugin.php';
$plugin = 'independent-analytics/iawp.php';
$slug = 'independent-analytics';
$provisioned = 'se_independent_analytics_provisioned';

function se_analytics_state( $status, $plugin, $provisioned ) {
    return array(
        'status' => $status,
        'plugin' => $plugin,
        'installed' => is_file( WP_PLUGIN_DIR . '/' . $plugin ),
        'active' => is_plugin_active( $plugin ),
        'provisioned' => (bool) get_option( $provisioned ),
    );
}
function se_analytics_failure( $code, $error = null ) {
    $detail = is_wp_error( $error ) ? sanitize_key( $error->get_error_code() ) : '';
    se_analytics_report( array( 'status' => 'error', 'code' => $code, 'detail' => $detail ) );
    exit( 1 );
}
function se_analytics_finish( $plugin, $provisioned ) {
    if ( ! is_plugin_active( $plugin ) || ! is_file( WP_PLUGIN_DIR . '/' . $plugin ) ) {
        se_analytics_failure( 'activation_not_confirmed' );
    }
    if ( ! get_option( $provisioned ) ) {
        update_option( $provisioned, 1, false );
        if ( ! get_option( $provisioned ) ) {
            se_analytics_failure( 'marker_not_saved' );
        }
        do_action( 'litespeed_purge_all' );
    }
    se_analytics_report( se_analytics_state( 'active', $plugin, $provisioned ) );
}
if ( is_multisite() ) {
    se_analytics_failure( 'multisite_not_supported' );
}
if ( 'status' === $argv[2] ) {
    se_analytics_report( se_analytics_state( 'status', $plugin, $provisioned ) );
    return;
}
if ( is_plugin_active( $plugin ) ) {
    se_analytics_finish( $plugin, $provisioned );
    return;
}
// Never undo an owner's later deactivation or removal.
if ( get_option( $provisioned ) ) {
    se_analytics_report( se_analytics_state( 'owner_disabled', $plugin, $provisioned ) );
    return;
}

require_once ABSPATH . 'wp-admin/includes/plugin-install.php';
require_once ABSPATH . 'wp-admin/includes/file.php';
require_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';
$admins = get_users( array( 'role' => 'administrator', 'number' => 1, 'fields' => 'ID' ) );
if ( empty( $admins ) ) {
    se_analytics_failure( 'no_admin' );
}
wp_set_current_user( (int) $admins[0] );
if ( ! current_user_can( 'activate_plugins' ) || ! current_user_can( 'install_plugins' ) ) {
    se_analytics_failure( 'insufficient_capabilities' );
}
if ( ! is_file( WP_PLUGIN_DIR . '/' . $plugin ) ) {
    se_analytics_stage( 'directory_lookup' );
    $info = plugins_api( 'plugin_information', array( 'slug' => $slug ) );
    if ( is_wp_error( $info ) || ! is_object( $info ) || empty( $info->download_link )
        || $slug !== ( $info->slug ?? '' ) ) {
        se_analytics_failure( 'directory_lookup_failed', $info );
    }
    $package = wp_parse_url( $info->download_link );
    if ( ! is_array( $package ) || 'https' !== ( $package['scheme'] ?? '' )
        || 'downloads.wordpress.org' !== ( $package['host'] ?? '' )
        || ! preg_match( '~^/plugin/independent-analytics(?:\\.[0-9][0-9a-zA-Z.\\-]*)?\\.zip$~D', $package['path'] ?? '' ) ) {
        se_analytics_failure( 'unexpected_package_url' );
    }
    if ( ! empty( $info->requires_php ) && ! is_php_version_compatible( $info->requires_php ) ) {
        se_analytics_failure( 'php_version_incompatible' );
    }
    if ( ! empty( $info->requires ) && ! is_wp_version_compatible( $info->requires ) ) {
        se_analytics_failure( 'wordpress_version_incompatible' );
    }
    se_analytics_stage( 'package_install' );
    $upgrader = new Plugin_Upgrader( new Automatic_Upgrader_Skin() );
    $result = $upgrader->install( $info->download_link );
    if ( true !== $result || ! is_file( WP_PLUGIN_DIR . '/' . $plugin ) ) {
        se_analytics_failure( 'package_install_failed', $result );
    }
}
se_analytics_stage( 'activation' );
$result = activate_plugin( $plugin );
if ( is_wp_error( $result ) || ! is_plugin_active( $plugin ) ) {
    se_analytics_failure( 'plugin_activation_failed', $result );
}
se_analytics_finish( $plugin, $provisioned );
