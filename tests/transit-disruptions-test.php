<?php
// WordPress-free source/classification tests.
define( 'ABSPATH', __DIR__ );
define( 'DAY_IN_SECONDS', 86400 );
function add_action( ...$args ) {}
function add_filter( ...$args ) {}
function wp_strip_all_tags( $value ) { return strip_tags( $value ); }
function get_transient( $key ) { return $GLOBALS['transients'][$key] ?? false; }
function set_transient( $key, $value, $ttl ) { $GLOBALS['transients'][$key] = $value; }
function get_option( $key, $default = false ) { return $GLOBALS['options'][$key] ?? $default; }
function update_option( $key, $value, $autoload = false ) { $GLOBALS['options'][$key] = $value; }
function wp_safe_remote_get( $url, $args ) { return $GLOBALS['responses'][$url] ?? null; }
function is_wp_error( $response ) { return $response === null; }
function wp_remote_retrieve_response_code( $response ) { return 200; }
function wp_remote_retrieve_body( $response ) { return $response; }
require __DIR__ . '/../inc/transit-disruptions.php';

function verify( $expected, $actual, $message ) {
    if ( $expected !== $actual ) {
        fwrite( STDERR, $message . ': ' . var_export( $actual, true ) . PHP_EOL );
        exit( 1 );
    }
}
$now = time();
function feed( array $entries, int $stamp ): string {
    return json_encode( [ 'header' => [ 'timestamp' => $stamp, 'incrementality' => 'FULL_DATASET' ], 'entity' => $entries ] );
}
function entity( $id, $text, $effect, $cause, $type, $start, $end = 0, $severity = 'WARNING' ): array {
    return [ 'id' => $id, 'alert' => [
        'header_text' => [ 'translation' => [ [ 'text' => $text, 'language' => 'en' ] ] ],
        'effect' => $effect, 'cause' => $cause, 'severity_level' => $severity,
        'active_period' => [ [ 'start' => $start, 'end' => $end ] ],
        'informed_entity' => [ $type === null ? [ 'agency_id' => 'TL' ] : [ 'agency_id' => 'TL', 'route_type' => $type, 'route_id' => '123' ] ],
    ] ];
}
$major = entity( '1', 'Systemwide shutdown due to police incident', 'NO_SERVICE', 'POLICE_ACTIVITY', null, $now-120, 0, 'SEVERE' );
$rail = entity( '2', 'Expo Line service suspended between Waterfront and Stadium', 'NO_SERVICE', 'TECHNICAL_PROBLEM', 1, $now-120 );
$cancel = entity( '3', '20 SE Marine Drive trip cancelled near SkyTrain', 'NO_SERVICE', 'TECHNICAL_PROBLEM', 3, $now-120 );
$planned = entity( '4', 'Expo Line reduced service and construction work', 'REDUCED_SERVICE', 'CONSTRUCTION', 1, $now-120 );
$future = entity( '5', 'SkyTrain service suspended', 'NO_SERVICE', 'OTHER_CAUSE', 1, $now+1000 );
$expired = entity( '6', 'SkyTrain service suspended', 'NO_SERVICE', 'OTHER_CAUSE', 1, $now-1000, $now-10 );
$restored = entity( '7', 'Systemwide shutdown: all-clear, service restored', 'NO_SERVICE', 'POLICE_ACTIVITY', null, $now-120 );
$notice = entity( '8', 'System-wide holiday schedule change', 'MODIFIED_SERVICE', 'OTHER_CAUSE', null, $now-120 );
$delay = entity( '9', 'Canada Line experiencing significant delays', 'SIGNIFICANT_DELAYS', 'TECHNICAL_PROBLEM', 1, $now-120 );
$body = feed( [ $major, $rail, $cancel, $planned, $future, $expired, $restored, $notice, $delay, $major ], $now );
verify( ['tl-1','tl-2','tl-9'], array_column( suzy_transit_normalize( $body, $now ), 'id' ), 'meaningful current alerts only; deduplicated' );
verify( [], suzy_transit_normalize( feed( [], $now ), $now ), 'verified empty feed' );
verify( null, suzy_transit_normalize( feed( [], $now-1000 ), $now ), 'stale feed must not show clear' );
verify( null, suzy_transit_normalize( '{"header":{"timestamp":' . $now . ',"incrementality":"FULL_DATASET"},"entity":{}}', $now ), 'invalid entity object' );
verify( null, suzy_transit_normalize( '<html>overloaded</html>', $now ), 'failed endpoint' );
$classic = [ 'alertId'=>'1', 'closed'=>false, 'header'=>'System-wide shutdown due to police incident', 'critical'=>true,
    'effect'=>'NO_SERVICE', 'mode'=>1, 'lastModifiedUnixTimestamp'=>$now-10, 'activePeriods'=>[ ['startUnixTimestamp'=>$now-100,'endUnixTimestamp'=>null] ] ];
verify( ['tl-1'], array_column( suzy_transit_normalize_classic( json_encode( [$classic,$classic] ), $now ), 'id' ), 'classic fallback deduplication' );
verify( [], suzy_transit_normalize_classic( json_encode( [array_merge($classic,['closed'=>true])] ), $now ), 'classic closed' );
verify( null, suzy_transit_normalize_classic( '{}', $now ), 'invalid classic root' );

$GLOBALS['responses'] = [ SUZY_TRANSIT_FEED => $body ];
$GLOBALS['transients'] = $GLOBALS['options'] = [];
$live = suzy_transit_snapshot();
verify( 'live', $live['state'], 'fresh snapshot' );
verify( 3, count( $live['history'] ), 'incident capture' );
$GLOBALS['transients'] = [];
$GLOBALS['responses'] = [ SUZY_TRANSIT_CLASSIC => json_encode( [$classic] ) ];
$fallback = suzy_transit_snapshot();
verify( 'fallback', $fallback['state'], 'classic fallback' );
verify( 3, count( $fallback['history'] ), 'same alert ID does not duplicate history' );
$GLOBALS['transients'] = [];
$GLOBALS['responses'] = [];
verify( 'stale', suzy_transit_snapshot()['state'], 'positive last known report on failure' );
$GLOBALS['transients'] = [];
$GLOBALS['responses'] = [ SUZY_TRANSIT_FEED => feed( [], time() ) ];
verify( 'live', suzy_transit_snapshot()['state'], 'fresh source can clear' );
$GLOBALS['transients'] = [];
$GLOBALS['responses'] = [];
verify( 'unknown', suzy_transit_snapshot()['state'], 'failure cannot show clear' );
echo "Transit disruption tests passed.\n";
