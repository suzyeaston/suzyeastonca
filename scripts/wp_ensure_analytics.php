<?php
/**
 * Provision the free Independent Analytics plugin once, using WordPress.org.
 * CLI-only; included in the existing successful WordPress bootstrap.
 * Later deactivation/removal by the site owner is respected.
 */
// Included only by the authenticated, CLI-only WordPress page provisioner.
if ( PHP_SAPI !== 'cli' || ! defined( 'ABSPATH' ) ) {
    http_response_code( 403 );
    exit;
}
require_once ABSPATH . 'wp-admin/includes/plugin.php';

$slug = 'independent-analytics';
$plugin = 'independent-analytics/iawp.php';
$provisioned = 'se_independent_analytics_provisioned';
$attempted = 'se_independent_analytics_provision_attempted';

function se_analytics_fail( $message, $error = null ) {
    if ( is_wp_error( $error ) ) {
        $message .= ' (' . $error->get_error_code() . ')';
    }
    throw new RuntimeException( $message );
}

function se_analytics_confirm( $status, $plugin ) {
    $GLOBALS['se_analytics_confirmation_emitted'] = true;
    echo 'SUZY_WP_ANALYTICS:' . wp_json_encode( array(
        'plugin' => $plugin,
        'status' => $status,
        'active' => is_plugin_active( $plugin ),
    ) ) . PHP_EOL;
}

register_shutdown_function( static function () use ( $plugin, $provisioned ) {
    if ( ! empty( $GLOBALS['se_analytics_confirmation_emitted'] ) ) {
        return;
    }
    if ( is_plugin_active( $plugin ) ) {
        update_option( $provisioned, 1, false );
        do_action( 'litespeed_purge_all' );
        se_analytics_confirm( 'already_active', $plugin );
    } else {
        se_analytics_confirm( 'unconfirmed', $plugin );
    }
} );

try {
if ( is_multisite() ) {
    se_analytics_fail( 'Automatic analytics provisioning is only intended for this single-site installation.' );
}

if ( is_plugin_active( $plugin ) ) {
    if ( ! get_option( $provisioned ) ) {
        update_option( $provisioned, 1, false );
        if ( ! get_option( $provisioned ) ) {
            se_analytics_fail( 'The analytics provisioning marker could not be saved.' );
        }
        do_action( 'litespeed_purge_all' );
    }
    se_analytics_confirm( 'already_active', $plugin );
    return;
}

// A subsequent deploy must not undo the site's administrator's decision.
if ( get_option( $provisioned ) ) {
    se_analytics_confirm( 'owner_disabled', $plugin );
    return;
}

if ( get_option( $attempted ) ) {
    se_analytics_confirm( 'manual_required', $plugin );
    return;
}
// Make only one automatic attempt. If the host or plugin declines the install,
// the administrator can finish in Plugins without a recurring deployment retry.
update_option( $attempted, 1, false );
if ( ! get_option( $attempted ) ) {
    se_analytics_fail( 'The analytics attempt marker could not be saved.' );
}
$installed = is_file( WP_PLUGIN_DIR . '/' . $plugin );

require_once ABSPATH . 'wp-admin/includes/plugin-install.php';
require_once ABSPATH . 'wp-admin/includes/file.php';
require_once ABSPATH . 'wp-admin/includes/class-wp-upgrader.php';

// A trusted SSH operator, like WP-CLI, can run WordPress management actions.
// Use an existing administrator's capability context, never a new account or password.
$admins = get_users( array( 'role' => 'administrator', 'number' => 1, 'fields' => 'ID' ) );
if ( empty( $admins ) ) {
    se_analytics_fail( 'No administrator account is available for provisioning.' );
}
wp_set_current_user( (int) $admins[0] );
if ( ! current_user_can( 'activate_plugins' ) || ! current_user_can( 'install_plugins' ) ) {
    se_analytics_fail( 'The administrator cannot install or activate plugins.' );
}

if ( ! $installed ) {
    echo "SUZY_WP_ANALYTICS_STAGE:directory_lookup\n";
    $info = plugins_api( 'plugin_information', array( 'slug' => $slug ) );
    if ( is_wp_error( $info ) || ! is_object( $info ) || empty( $info->download_link )
        || $slug !== ( $info->slug ?? '' ) ) {
        se_analytics_fail( 'Unable to locate Independent Analytics in the official WordPress directory.', $info );
    }
    $package = wp_parse_url( $info->download_link );
    if ( ! is_array( $package ) || 'https' !== ( $package['scheme'] ?? '' )
        || 'downloads.wordpress.org' !== ( $package['host'] ?? '' )
        || ! preg_match( '~^/plugin/independent-analytics(?:\\.[0-9][0-9a-zA-Z.\\-]*)?\\.zip$~D', $package['path'] ?? '' ) ) {
        se_analytics_fail( 'Unexpected analytics download URL; refusing to install.' );
    }
    if ( ! empty( $info->requires_php ) && ! is_php_version_compatible( $info->requires_php ) ) {
        se_analytics_fail( 'Independent Analytics requires a newer PHP version.' );
    }
    if ( ! empty( $info->requires ) && ! is_wp_version_compatible( $info->requires ) ) {
        se_analytics_fail( 'Independent Analytics requires a newer WordPress version.' );
    }
    // Use WordPress's own installer; never bypass filesystem permissions,
    // fetch arbitrary packages, or enable paid products or diagnostic sharing.
    echo "SUZY_WP_ANALYTICS_STAGE:package_install\n";
    $upgrader = new Plugin_Upgrader( new Automatic_Upgrader_Skin() );
    $result = $upgrader->install( $info->download_link );
    if ( true !== $result || ! is_file( WP_PLUGIN_DIR . '/' . $plugin ) ) {
        se_analytics_fail( 'WordPress could not install the analytics plugin.', $result );
    }
}

echo "SUZY_WP_ANALYTICS_STAGE:activation\n";
$result = activate_plugin( $plugin );
if ( is_wp_error( $result ) || ! is_plugin_active( $plugin ) ) {
    se_analytics_fail( 'WordPress could not activate the analytics plugin.', $result );
}
update_option( $provisioned, 1, false );
if ( ! get_option( $provisioned ) ) {
    se_analytics_fail( 'Analytics activated, but the one-time provisioning marker could not be saved.' );
}
// Cached anonymous HTML needs to acquire the plugin's tracking script.
do_action( 'litespeed_purge_all' );
se_analytics_confirm( $installed ? 'activated' : 'installed', $plugin );
} catch ( RuntimeException $error ) {
    fwrite( STDERR, 'Analytics provisioning: ' . $error->getMessage() . PHP_EOL );
    se_analytics_confirm( 'unconfirmed', $plugin );
}
