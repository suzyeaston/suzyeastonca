const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const code=read('assets/js/infrastructure-archive.js');
function node(tag=''){
  return {tag,children:[],events:{},textContent:'',open:false,disabled:false,value:'all',
    append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
    addEventListener(name,fn){this.events[name]=fn}};
}
test('history lazily loads, filters and paginates historical records without executing source HTML',async()=>{
 const nodes={},calls=[];
 const panel={dataset:{endpoint:'/wp-json/lousy-outages/v1/infrastructure-history'},querySelector(s){return nodes[s]||=node()}};
 const power={category:'power',state:'not_listed',title:'Langley, Maple Ridge',source:'BC Hydro',url:'https://www.bchydro.com/',peak_customers:5103,source_time:1796883000,first_seen:1796884000,last_seen:1796884300};
 const news={category:'telecom',state:'resolved',title:'<script>Not markup</script>',source:'CBC',url:'javascript:alert(1)'};
 vm.runInNewContext(code,{Intl,Date,URL,window:{location:{href:'https://example.test/lousy-outages/',hash:''},addEventListener(){}},document:{querySelectorAll:()=>[panel],createElement:node},fetch:async url=>{calls.push(url.toString());return {ok:true,json:async()=>({available:true,records:[url.searchParams.get('category')==='telecom'?news:power],has_more:url.searchParams.get('page')==='1'})}}});
 assert.equal(calls.length,0);nodes.details.open=true;nodes.details.events.toggle();await new Promise(r=>setImmediate(r));
 assert.match(calls[0],/category=all&page=1/);
 const text=nodes['[data-history-records]'].children[0].children.map(n=>n.textContent).join(' ');
 assert.match(text,/No longer listed.*5,103.*First collected/);
 assert.equal(nodes['[data-history-next]'].disabled,false);
 nodes['[data-history-next]'].events.click();await new Promise(r=>setImmediate(r));assert.match(calls[1],/page=2/);
 nodes['[data-history-category]'].value='telecom';nodes['[data-history-category]'].events.change();await new Promise(r=>setImmediate(r));assert.match(calls[2],/category=telecom&page=1/);
 const article=nodes['[data-history-records]'].children[0];
 assert.match(article.children[0].textContent,/<script>/);assert.equal(article.children.at(-1).tag,'span');
});
test('archive capture is separate from live feeds and scheduled for BC Hydro',()=>{
 const power=read('inc/power-outages.php'),transit=read('inc/transit-disruptions.php'),telecom=read('inc/telecom-disruptions.php');
 assert.match(power,/suzy_infra_archive_capture\( 'power', \$records, \$snapshot\['checked_at'\], true \)/);
 assert.match(power,/wp_schedule_event\( time\(\) \+ 60, 'suzy_power_five_minutes', 'suzy_power_refresh' \)/);
 assert.match(transit,/suzy_infra_archive_capture\( 'transit', \$fresh_records/);
 assert.match(telecom,/\$fresh_records = array_merge\( \$news, \$official \?\? \[\] \)/);
 assert.match(read('page-lousy-outages.php'),/suzy_infra_archive_panel\(\)/);
 assert.match(read('scripts/theme_deploy_manifest.py'),/"inc\/infrastructure-archive.php"/);
});
