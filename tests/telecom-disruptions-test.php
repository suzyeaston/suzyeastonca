<?php
define( 'ABSPATH', __DIR__ );
define( 'DAY_IN_SECONDS', 86400 );
function add_action( ...$args ) {}
function add_filter( ...$args ) {}
function wp_strip_all_tags( $value ) { return strip_tags( $value ); }
require __DIR__ . '/../inc/telecom-disruptions.php';

function check( $expected, $actual, $label ) {
    if ( $expected !== $actual ) {
        fwrite( STDERR, $label . ': ' . var_export( $actual, true ) . PHP_EOL );
        exit( 1 );
    }
}
$now = strtotime( '2026-12-08T18:00:00-05:00' );
function item( $title, $id, $time, $source = 'https://www.cbc.ca' ) {
    return [ 'title'=>$title, 'source_url'=>$source, 'published'=>gmdate('r',$time), 'url'=>'https://news.google.com/rss/articles/' . $id ];
}
$bell = suzy_telecom_news_item( item( 'Bell customers experiencing service outage in Ontario and Manitoba - CTV News', 'bell', $now-3600, 'https://www.ctvnews.ca' ), $now );
check( ['Bell'], $bell['providers'], 'Bell short name recognised' );
check( ['MB','ON'], $bell['regions'], 'affected provinces' );
check( false, $bell['local'], 'Ontario/Manitoba not Vancouver' );
$recovery = suzy_telecom_news_item( item('Bell says wireless service fully restored after customers in Ontario, Manitoba hit by outage - CBC','restored',$now-60),$now );
check( 'resolved', $recovery['status'], 'restored story archived only' );
$recovering = suzy_telecom_news_item( item('Bell, Telus services being restored after outage in Ontario and Manitoba - CityNews Toronto','recovering',$now-20,'https://toronto.citynews.ca'),$now );
check( 'recovering', $recovering['status'], 'partial restoration not resolved' );
check( [], suzy_telecom_active( [$bell,$recovery,$recovering], [], $now ), 'resolved report prevents stale closure alert' );
check( [], suzy_telecom_active( [$bell], [], $now+5*3600 ), 'old news not live' );
check( 1, count( suzy_telecom_active( [$bell], [], $now ) ), 'major fresh report' );
$local = suzy_telecom_news_item( item('Major Rogers mobile outage hits customers across Vancouver','local',$now-10),$now );
check( true, $local['local'], 'Vancouver major outage local warning' );
$island = suzy_telecom_news_item( item('Major TELUS internet outage on Vancouver Island','island',$now-10),$now );
check( false, $island['local'], 'Vancouver Island is not Metro Vancouver' );
$ontario = suzy_telecom_news_item( item('Major Rogers mobile outage in Richmond Hill, Ontario','richmond',$now-10),$now );
check( false, $ontario['local'], 'Richmond Hill is not Richmond BC' );
check( null, suzy_telecom_news_item( item('TELUS internet outage affects one building in Vancouver','building',$now-10),$now ), 'routine neighbourhood incident ignored' );
check( null, suzy_telecom_news_item( item('Rogers Arena power outage in Vancouver','arena',$now-10),$now ), 'carrier-name false positive ignored' );
check( null, suzy_telecom_news_item( item('Major Bell mobile outage across Ontario','rumour',$now-10,'https://random-blog.example'),$now ), 'untrusted publisher ignored' );
check( true, suzy_telecom_news_item( item('Major Rogers network outage across Canada','national',$now-10),$now )['local'], 'explicit national scope' );
check( false, suzy_telecom_backfill()['local'], 'verified historical Bell episode is not Vancouver' );
$telus = [
    '_id'=>'regional-one','_type'=>'outagesRegionalOutage','eventType'=>'Active outage','isResolved'=>false,'isCompleted'=>false,'isPlannedOutage'=>false,
    'impactedAreaText'=>'Vancouver and Lower Mainland','infoBoxLocations'=>['British Columbia'],'impactedServices'=>['Mobility','Internet'],
    'lastUpdate'=>gmdate('c',$now-60),
];
$single = array_merge($telus,['_id'=>'single','_type'=>'outagesSingleAreaOutage','impactedAreaText'=>'Surrey']);
$planned = array_merge($telus,['_id'=>'planned','isPlannedOutage'=>true]);
$resolved = array_merge($telus,['_id'=>'resolved','isResolved'=>true]);
$official = suzy_telecom_telus_parse( json_encode(['regionalOutages'=>[$telus,$planned,$resolved],'outages'=>[$single]]),$now );
check( ['telus-regional-one'], array_column($official,'id'), 'only active official regional outage' );
check( true, $official[0]['local'], 'official Vancouver scope' );
check( true, $official[0]['official'], 'official provenance' );
$province = array_merge($telus,['impactedAreaText'=>'Northern British Columbia']);
check( false, suzy_telecom_telus_parse(json_encode(['regionalOutages'=>[$province]]),$now)[0]['local'], 'province alone is not Vancouver' );
check( [], suzy_telecom_telus_parse('{"regionalOutages":[]}', $now), 'empty valid official feed' );
check( null, suzy_telecom_telus_parse('{"regionalOutages":{}}', $now), 'malformed feed not all-clear' );
check( null, suzy_telecom_news_parse('<html>unavailable</html>', $now), 'news feed failure' );
$rss = '<?xml version="1.0"?><rss version="2.0"><channel><item><title>Bell says wireless service fully restored after customers in Ontario, Manitoba hit by outage - CBC</title><link>https://news.google.com/rss/articles/restored</link><pubDate>'.gmdate('r',$now-60).'</pubDate><source url="https://www.cbc.ca">CBC</source></item></channel></rss>';
check( 'resolved', suzy_telecom_news_parse($rss,$now)[0]['status'], 'actual Google RSS source shape' );
echo "Telecom disruption tests passed.\n";
