<?php
define( 'ABSPATH', __DIR__ );
define( 'ARRAY_A', 'ARRAY_A' );
function add_action( ...$args ) {}
function get_option( $key, $default = false ) { return $key === 'suzy_infra_archive_schema' ? '1' : ( $GLOBALS['options'][$key] ?? $default ); }
function update_option( $key, $value, $autoload = false ) { $GLOBALS['options'][$key] = $value; }
function get_transient( $key ) { return $GLOBALS['transients'][$key] ?? false; }
function wp_json_encode( $value ) { return json_encode( $value ); }
function suzy_transit_access_only( $text ) { return str_contains( $text, 'entrance only' ); }
function suzy_telecom_backfill() { return ['id'=>'bell-backfill','headline'=>'Bell outage restored','timestamp'=>1796770000,'status'=>'resolved','regions'=>['ON','MB']]; }
class InfraTestDb {
    public string $prefix = 'wp_';
    public string $last_error = '';
    public array $queries = [];
    public array $rows = [];
    public bool $fail = false;
    public function prepare( $sql, ...$args ) { return [ $sql, $args ]; }
    public function query( $sql ) { $this->queries[] = $sql; return $this->fail ? false : 1; }
    public function get_results( $sql, $mode ) { $this->queries[] = $sql; return $this->rows; }
}
$wpdb = new InfraTestDb();
require __DIR__ . '/../inc/infrastructure-archive.php';
function check_archive( $expected, $actual, $label ) {
    if ( $expected !== $actual ) { fwrite(STDERR, $label . ': ' . var_export($actual,true) . PHP_EOL); exit(1); }
}
$now = 1796884000;
$power = ['id'=>135,'municipality'=>'Langley, Maple Ridge','region'=>'Lower Mainland','customers'=>5103,'off'=>$now-600,'planned'=>false,'cause'=>'Under investigation'];
$a = suzy_infra_archive_entry('power',$power,$now);
$b = suzy_infra_archive_entry('power',array_merge($power,['customers'=>309]),$now+300);
check_archive($a['record_key'],$b['record_key'],'power stable ID across polls');
check_archive(5103,$a['peak_customers'],'initial observed customers');
check_archive($now-600,$a['source_time'],'source start separate from first capture');
check_archive('listed',$a['state'],'power is listed, not confirmed restored');
check_archive(false,$a['payload']['planned'],'planned classification');
check_archive(true,suzy_infra_archive_capture('power',[$power],$now,true),'successful capture');
check_archive(true,str_contains($wpdb->queries[0][0],'GREATEST(peak_customers,VALUES(peak_customers))'),'peak persists via atomic upsert');
check_archive(true,str_contains($wpdb->queries[0][0],'LEAST(first_seen,VALUES(first_seen))'),'first observation preserved');
check_archive(true,str_contains($wpdb->queries[1][0],"state='not_listed'"),'complete successful poll can mark absent');
$wpdb->queries=[];suzy_infra_archive_capture('power',[],$now+300,false);
check_archive(0,count($wpdb->queries),'incomplete/failed poll cannot close outages');
$wpdb->fail=true;$wpdb->queries=[];suzy_infra_archive_capture('power',[$power],$now+300,true);
check_archive(1,count($wpdb->queries),'failed write prevents marking absence');
$wpdb->fail=false;
$transit=['id'=>'tl-1','headline'=>'Systemwide shutdown','updated'=>$now-100,'first_seen'=>$now-90,'last_seen'=>$now-60];
$t=suzy_infra_archive_entry('transit',$transit,$now);
check_archive($now-90,$t['first_seen'],'migrated first observation');
check_archive($now-60,$t['last_seen'],'migrated last observation');
check_archive('reported',$t['state'],'transit not assumed restored by absence');
check_archive(false,$t['record_key']===$a['record_key'],'category-scoped identifiers');
$news=['id'=>'news-1','headline'=>'Bell service restored','timestamp'=>$now-100,'status'=>'resolved','regions'=>['ON','MB']];
$n=suzy_infra_archive_entry('telecom',$news,$now);
check_archive('resolved',$n['state'],'explicit restoration reports retained');
check_archive('ON, MB',$n['payload']['region'],'regions preserved');
check_archive(null,suzy_infra_archive_entry('telecom',array_merge($news,['status'=>'stale']),$now),'stale fallback not captured');
$wpdb->queries=[];suzy_infra_archive_capture('telecom',[$news],$now);
check_archive(1,count($wpdb->queries),'telecom does not infer closure');
$wpdb->rows=array_fill(0,26, array_merge($a,['payload'=>json_encode($a['payload'])]));
$p=suzy_infra_archive_page('power',2);
check_archive(25,count($p['records']),'bounded page');
check_archive(true,$p['has_more'],'pagination');
check_archive('power',$p['records'][0]['category'],'category exposed');
check_archive(['power',26,25],end($wpdb->queries)[1],'category and offset parameterized');
$wpdb->queries=[];
$GLOBALS['options']['suzy_transit_history_v1'] = [$transit,['id'=>'ignored','headline'=>'entrance only']];
$GLOBALS['options']['suzy_telecom_history_v1'] = [$news];
$GLOBALS['transients']['suzy_bc_hydro_power_v1'] = ['available'=>true,'outages'=>[$power],'checked_at'=>$now];
suzy_infra_archive_migrate();
check_archive(5,count($wpdb->queries),'retained transit, sourced shutdown, news, Bell backfill, power');
check_archive(true,$GLOBALS['options']['suzy_infra_archive_migrated_v1'],'migration flag');
suzy_infra_archive_migrate();
check_archive(5,count($wpdb->queries),'migration idempotent');
echo "Infrastructure archive tests passed.\n";
