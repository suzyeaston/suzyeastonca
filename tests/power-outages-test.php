<?php
// Run directly: php tests/power-outages-test.php
define( 'ABSPATH', __DIR__ );
function add_action( ...$args ) {}
function add_filter( ...$args ) {}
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
$rows = [
    ['municipality'=>'Belcarra, Port Moody','customers'=>27,'planned'=>false],
    ['municipality'=>'Surrey','customers'=>280,'planned'=>false],
    ['municipality'=>'Surrey','customers'=>1,'planned'=>false],
    ['municipality'=>'University Endowment Lands','customers'=>1,'planned'=>false],
    ['municipality'=>'Langley, Maple Ridge','customers'=>5103,'planned'=>false],
    ['municipality'=>'Qualicum Beach','customers'=>941,'planned'=>false],
    ['municipality'=>'Kamloops','customers'=>432,'planned'=>true],
    ['municipality'=>'Abbotsford','customers'=>1,'planned'=>false],
];
$s = suzy_power_summaries($rows);
verify( 5, $s['metro']['outages'], 'metro includes combined municipalities once' );
verify( 5412, $s['metro']['customers'], 'metro customer totals' );
verify( 0, $s['city']['outages'], 'no Vancouver city outage during regional disruption' );
verify( 8, $s['bc']['outages'], 'province total includes all records' );
verify( 432, $s['bc']['planned_customers'], 'planned customers kept distinct' );
verify( true, $s['metro']['significant'], 'meaningful metro interruption' );
verify( true, $s['bc']['significant'], 'significant BC interruption' );
verify( false, suzy_power_is_metro(['municipality'=>'Vancouver Island, Port Hardy']), 'no distant Vancouver Island false match' );
verify( false, suzy_power_is_metro(['municipality'=>'Abbotsford']), 'Fraser Valley is not Metro Vancouver' );
verify( false, suzy_power_summaries([['municipality'=>'Surrey','customers'=>1,'planned'=>false]])['metro']['significant'], 'routine single-customer outage not a venue advisory' );
verify( false, suzy_power_summaries([['municipality'=>'Vancouver','customers'=>500,'planned'=>true]])['metro']['significant'], 'planned work does not trigger major local advisory' );
verify( 5, count(suzy_power_scope_snapshot(['available'=>true,'outages'=>$rows],'metro')['outages']), 'scoped Metro detail only' );
verify( true, $s['metro']['major'], 'Metro escalation at 5000 unplanned customers' );
verify( true, $s['bc']['major'], 'BC escalation at 5000 unplanned customers' );
$storm = suzy_power_summaries([['municipality'=>'Surrey','customers'=>309,'planned'=>false],['municipality'=>'Qualicum Beach','customers'=>4910,'planned'=>false],['municipality'=>'Kamloops','customers'=>432,'planned'=>true]]);
verify( true, $storm['bc']['major'], '5219 unplanned province-wide, major despite smaller Metro impact' );
verify( false, $storm['metro']['major'], 'Metro separate from province-wide escalation' );
verify( false, suzy_power_summaries([['municipality'=>'Kamloops','customers'=>4999,'planned'=>false],['municipality'=>'Kamloops','customers'=>1,'planned'=>true]])['bc']['major'], 'planned work excluded from threshold' );
verify( true, suzy_power_summaries([['municipality'=>'Kamloops','customers'=>5000,'planned'=>false]])['bc']['major'], 'threshold inclusive' );
$hour = intdiv(time(),3600)*3600;
$forecast = suzy_yvr_weather_parse(['hourly'=>['time'=>[$hour,$hour+3600,$hour+7200],'temperature_2m'=>[9,9,8],'weather_code'=>[61,63,65],'precipitation_probability'=>[70,90,90],'wind_gusts_10m'=>[45,68,51],'precipitation'=>[1,4,8]]]);
$outlook = suzy_yvr_weather_outlook($forecast,$hour+1800);
verify( 68, $outlook['gust_max'], 'forecast gust across next six hours' );
verify( 8.0, $outlook['precip_max'], 'hourly precipitation amount' );
verify( true, $outlook['elevated'], 'weather-only advisory threshold' );
verify( null, suzy_yvr_weather_outlook([],time()), 'missing weather stays unknown' );
verify( 90, $outlook['rain_max'], 'next six hours maximum hourly probability' );
verify( null, $outlook['precip_total'], 'incomplete precipitation window not reported as total' );
$hours = [];
for ($i=0; $i<=6; $i++) { $hours[$hour+$i*3600] = ['temp'=>11,'phrase'=>'Overcast','rain'=>41+$i,'gust'=>40,'precip_mm'=>3.0]; }
$wet = suzy_yvr_weather_outlook($hours,$hour+1800);
verify( 18.0, $wet['precip_total'], 'six-hour cumulative rainfall' );
verify( true, $wet['elevated'], 'sustained rain escalates even without hourly spike' );
$props = ['feature_name_en'=>'Metro Vancouver - North Shore including West Vancouver and North Vancouver','alert_type'=>'warning','alert_short_name_en'=>'Rainfall','risk_colour_en'=>'Yellow','expiration_datetime'=>gmdate('c',time()+3600),'alert_text_en'=>'An atmospheric river will arrive tonight.'];
$feature = ['properties'=>$props];
$other = ['properties'=>array_merge($props,['feature_name_en'=>'Prince George'])];
$expired = ['properties'=>array_merge($props,['expiration_datetime'=>gmdate('c',time()-1)])];
$ne = ['properties'=>array_merge($props,['feature_name_en'=>'Metro Vancouver - northeast including Coquitlam and Maple Ridge'])];
$alerts = suzy_yvr_weather_alerts_parse(['type'=>'FeatureCollection','features'=>[$feature,$other,$expired,$ne]],time());
verify( 1, count($alerts), 'group regional warning' );
verify( 2, count($alerts[0]['regions']), 'north shore and northeast, not unrelated interior' );
verify( true, $alerts[0]['atmospheric_river'], 'official atmospheric river classification' );
verify( [], suzy_yvr_weather_alerts_parse(['type'=>'FeatureCollection','features'=>[$expired,$other]],time()), 'expired and distant warnings omitted' );
verify( null, suzy_yvr_weather_alerts_parse(['type'=>'FeatureCollection','features'=>[],'numberMatched'=>1],time()), 'partial response is unavailable' );
// Dec 10 transition: Metro rainfall ended, Surrey wind remains, South Coast rain continues.
$ended = ['properties'=>array_merge($props,['status_en'=>'Ended'])];
$wind = ['properties'=>array_merge($props,['feature_name_en'=>'Metro Vancouver - southeast including Surrey and Langley','alert_short_name_en'=>'Wind','alert_text_en'=>'Strong winds.'])];
$howe = ['properties'=>array_merge($props,['feature_name_en'=>'Howe Sound','alert_text_en'=>'Rainfall amounts totalling 50 to 90 mm. Strong cold front.'])];
$island = ['properties'=>array_merge($props,['feature_name_en'=>'Inland Vancouver Island','alert_text_en'=>'<p>Rainfall amounts totalling <b>100 to 160 mm</b>.</p>An atmospheric river over the BC coast continues.'])];
$storm = suzy_yvr_weather_alerts_parse(['type'=>'FeatureCollection','features'=>[$ended,$wind,$howe,$island,$other]],time());
verify( 3, count($storm), 'separate local, nearby and coast alerts' );
verify( 'metro', $storm[0]['scope'], 'wind stays local' );
verify( false, $storm[0]['atmospheric_river'], 'do not attribute unrelated wind warning to river' );
verify( '50–90 mm', $storm[1]['rainfall'], 'nearby official rainfall' );
verify( '100–160 mm', $storm[2]['rainfall'], 'coastal official rainfall not merged with nearby totals' );
verify( true, $storm[2]['atmospheric_river'], 'active coastal bulletin identifies atmospheric river' );
verify( ['Inland Vancouver Island'], $storm[2]['regions'], 'coastal region accurately labelled' );
echo "Power outage and weather normalization tests passed.\n";
