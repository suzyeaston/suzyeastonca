<?php
// Run directly: php tests/power-outages-test.php
define( 'ABSPATH', __DIR__ );
function add_action( ...$args ) {}
function sanitize_text_field( $value ) { return trim( strip_tags( $value ) ); }
require __DIR__ . '/../inc/power-outages.php';

function verify( $expected, $actual, $label ) {
    if ( $expected !== $actual ) {
        fwrite( STDERR, $label . ': ' . var_export( $actual, true ) . PHP_EOL );
        exit( 1 );
    }
}
$now = time() * 1000;
$row = [ 'id' => 1, 'municipality' => 'Vancouver', 'area' => 'Test area',
    'cause' => 'Equipment failure', 'numCustomersOut' => 145,
    'crewStatusDescription' => 'Crew on-site', 'dateOff' => $now - 3600000,
    'showEtr' => true, 'crewEtr' => $now + 7200000, 'dateOn' => $now + 7200000 ];
$planned = array_merge( $row, [ 'id' => 2, 'cause' => 'Planned work being done on our equipment', 'showEtr' => false ] );
$restored = array_merge( $row, [ 'id' => 3, 'showDateOn' => true ] );
$future = array_merge( $row, [ 'id' => 4, 'dateOff' => $now + 60000 ] );
$result = suzy_power_normalize( json_encode( [ $row, $planned, $restored, $future, $row ] ) );
verify( 2, count( $result ), 'active records only, deduplicated' );
verify( 145, $result[0]['customers'], 'affected customers' );
verify( intdiv( $now + 7200000, 1000 ), $result[0]['estimate'], 'milliseconds to seconds' );
verify( true, $result[1]['planned'], 'planned work' );
verify( null, $result[1]['estimate'], 'hidden restoration estimate' );
verify( [], suzy_power_normalize( '[]' ), 'valid empty feed' );
verify( null, suzy_power_normalize( '{}' ), 'invalid empty object' );
verify( null, suzy_power_normalize( '[{}]' ), 'malformed record' );
verify( null, suzy_power_normalize( '<html>unavailable</html>' ), 'HTTP error body' );
$snapshot = [ 'available' => true, 'outages' => [ [ 'municipality' => 'Vancouver' ], [ 'municipality' => 'Port Hardy' ], [ 'municipality' => 'North Vancouver' ] ] ];
verify( [ [ 'municipality' => 'Vancouver' ] ], suzy_power_scope_snapshot( $snapshot, 'vancouver' )['outages'], 'Vancouver only' );
verify( $snapshot, suzy_power_scope_snapshot( $snapshot, null ), 'province-wide dashboard unchanged' );
echo "Power outage normalization tests passed.\n";
