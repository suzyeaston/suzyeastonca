const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const mount=require('../assets/js/home-pixel-motion.js');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

function mock(reduced=false) {
    function element(attrs={}) {
        return {attrs:{...attrs},listeners:{},hidden:true,dataset:{},
            getAttribute(k){return this.attrs[k]??null;},
            setAttribute(k,v){this.attrs[k]=v;},
            addEventListener(k,v){this.listeners[k]=v;},
            fire(k){this.listeners[k]?.();}};
    }
    const frames=['harbour','gastown'].map(name=>{
        const img=element({src:name+'.png'});img.dataset.motionSrc=name+'.gif';
        const toggle=element({'aria-label':'Pause '+name+' animation'});
        return {querySelector(sel){return sel.startsWith('img')?img:toggle;},img,toggle};
    });
    const doc=element();doc.hidden=false;
    doc.querySelectorAll=()=>frames;
    let intersection;
    const preference=element();preference.matches=reduced;
    const host={matchMedia:()=>preference,IntersectionObserver:class{
        constructor(fn){intersection=fn;} observe(){}
    }};
    const show=(i,on=true)=>intersection([{target:frames[i],isIntersecting:on,intersectionRatio:on?1:0}]);
    return {frames,doc,host,show,preference,motion:mount(doc,host)};
}
test('GIF playback begins only for visible scenes; independent controls and offscreen/document pause',()=>{
    const {frames,show,doc}=mock();
    assert.deepEqual(frames.map(f=>f.img.attrs.src),['harbour.png','gastown.png']);
    show(0);assert.equal(frames[0].img.attrs.src,'harbour.gif');
    assert.equal(frames[1].img.attrs.src,'gastown.png');
    show(1);
    frames[0].toggle.fire('click');
    assert.equal(frames[0].img.attrs.src,'harbour.png');
    assert.equal(frames[0].toggle.attrs['aria-label'],'Play harbour animation');
    assert.equal(frames[1].img.attrs.src,'gastown.gif');
    show(1,false);assert.equal(frames[1].img.attrs.src,'gastown.png');
    show(1);doc.hidden=true;doc.fire('visibilitychange');
    assert.equal(frames[1].img.attrs.src,'gastown.png');
    doc.hidden=false;doc.fire('visibilitychange');
    assert.equal(frames[1].img.attrs.src,'gastown.gif');
    frames[0].toggle.fire('click');assert.equal(frames[0].img.attrs.src,'harbour.gif');
});
test('reduced motion stays static until opt-in; broken GIF falls back without affecting another scene',()=>{
    const {frames,show,preference}=mock(true);
    show(0);show(1);
    assert.equal(frames[0].img.attrs.src,'harbour.png');
    frames[0].toggle.fire('click');assert.equal(frames[0].img.attrs.src,'harbour.gif');
    frames[0].img.fire('error');
    assert.equal(frames[0].img.attrs.src,'harbour.png');assert.equal(frames[0].toggle.hidden,true);
    preference.listeners.change({matches:false});
    assert.equal(frames[0].img.attrs.src,'harbour.png');
    assert.equal(frames[1].img.attrs.src,'gastown.gif');
    preference.listeners.change({matches:true});
    assert.equal(frames[1].img.attrs.src,'gastown.png');
});
function gifInfo(bytes) {
    assert.equal(bytes.subarray(0,6).toString(),'GIF89a');
    const width=bytes.readUInt16LE(6),height=bytes.readUInt16LE(8);
    let p=13, count=0, loop=false;
    if (bytes[10]&128) p+=3*(2**((bytes[10]&7)+1));
    function blocks(){while(bytes[p]){p+=1+bytes[p];assert.ok(p<bytes.length);}p++;}
    while(p<bytes.length) {
        const marker=bytes[p++];
        if(marker===0x3b) break;
        if(marker===0x21){const label=bytes[p++];if(label===0xff&&bytes.subarray(p+1,p+12).toString()==='NETSCAPE2.0') loop=true;blocks();}
        else if(marker===0x2c){count++;const flags=bytes[p+8];p+=9;if(flags&128)p+=3*(2**((flags&7)+1));p++;blocks();}
        else assert.fail('Invalid GIF block: '+marker);
    }
    return {width,height,count,loop};
}
for(const [name,w,h,minFrames] of [['home-suzy-harbour',352,352,12],['home-gastown-night',320,180,36]]){
    test(name+' GIF loops, has multiple frames, and a matching-size PNG poster',()=>{
        const gif=fs.readFileSync(path.join(root,'assets/brand',name+'.gif'));
        const png=fs.readFileSync(path.join(root,'assets/brand',name+'.png'));
        const info=gifInfo(gif);
        assert.equal(info.width,w);assert.equal(info.height,h);
        assert.ok(info.count>=minFrames);assert.ok(info.loop);
        assert.equal(png.readUInt32BE(16),w);assert.equal(png.readUInt32BE(20),h);
        assert.ok(gif.length<900000);
    });
}
test('homepage portrait stays static, retains alerts and Gastown progressive motion, and deploys assets first',()=>{
    const home=read('page-home.php'), gastown=read('parts/home-gastown-spotlight.php');
    const manifest=read('scripts/theme_deploy_manifest.py'),functions=read('functions.php');
    const css=read('assets/css/home-yvr-radar-deck.css');
    assert.match(home,/home-pixel-hero[\s\S]*home-hero-title[\s\S]*suzy-granville-portrait\.webp/);
    assert.doesNotMatch(home,/data-motion-src|data-home-motion-toggle|suzy-granville-intro\.gif/);
    assert.ok(home.indexOf('suzy-granville-portrait.webp')<home.indexOf('parts/home-lousy-outages'));
    assert.ok(home.indexOf('parts/home-lousy-outages')<home.indexOf('parts/home-vancouver-event-radar'));
    assert.match(gastown,/home-gastown-night\.png[\s\S]*data-motion-src[^\n]+home-gastown-night\.gif/);
    assert.match(gastown,/<details[\s\S]*gastown-station-east-lookout\.svg/);
    assert.match(css,/\.home-pixel-hero\s*\{[\s\S]*grid-column:\s*1\s*\/\s*-1/);
    assert.match(css,/@media \(max-width: 580px\)[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
    assert.match(functions,/wp_enqueue_script\( 'home-pixel-motion'/);
    for(const asset of ['assets/brand/suzy-granville-portrait.webp','assets/brand/home-gastown-night.png','assets/brand/home-gastown-night.gif','assets/js/home-pixel-motion.js']){
        assert.ok(manifest.indexOf('"'+asset+'"')>0);
        assert.ok(manifest.indexOf('"'+asset+'"')<manifest.indexOf('"page-home.php"'));
    }
});
