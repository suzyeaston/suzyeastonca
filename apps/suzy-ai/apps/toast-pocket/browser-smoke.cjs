/* Run with node browser-smoke.cjs; requires Playwright Chromium.
   Optional CHROMIUM_PATH points to an installed Chromium executable. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const base = '/preview/pocket/';
const names = new Set(['index.html','style.css','app.mjs','core.mjs','manifest.webmanifest','sw.js','icon-192.png','icon-512.png']);
const types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png'};
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const name=pathname===base?'index.html':pathname.slice(base.length);
  if(pathname.startsWith(base)&&names.has(name)){
    res.writeHead(200,{'Content-Type':types[path.extname(name)]});res.end(fs.readFileSync(path.join(__dirname,name)));
  } else {res.writeHead(404);res.end('Not part of Pocket');}
});
function silence(seconds=0.5){
  const frames=Math.floor(seconds*48000);
  const header=Buffer.alloc(44+frames*2);
  header.write('RIFF',0);header.writeUInt32LE(header.length-8,4);header.write('WAVEfmt ',8);
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);
  header.writeUInt32LE(48000,24);header.writeUInt32LE(96000,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);
  header.write('data',36);header.writeUInt32LE(frames*2,40);return header;
}
async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox','--use-fake-device-for-media-stream']});
    const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true,permissions:['microphone']});
    const page=await ctx.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin+base);
    await page.getByText('Offline ready',{exact:true}).waitFor();
    await page.locator('#record').waitFor({state:'visible'});
    await page.waitForFunction(()=>!document.getElementById('record').disabled);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.equal(await page.locator('#count').innerText(),'0 / 12');

    await page.locator('#files').setInputFiles({name:'test-silence.wav',mimeType:'audio/wav',buffer:silence()});
    await page.getByText('1 take imported. Ready to loop.',{exact:true}).waitFor();
    assert.equal(await page.locator('#count').innerText(),'1 / 12');
    await page.getByRole('button',{name:'Play loops',exact:true}).click();
    await page.getByText('PLAYING',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Mute test-silence.wav',exact:true}).click();
    assert.equal(await page.locator('#export').isDisabled(),true);
    await page.getByRole('button',{name:'Unmute test-silence.wav',exact:true}).click();
    await page.getByRole('button',{name:'Stop loops',exact:true}).click();
    await page.locator('input[type=range]').evaluate(slider=>{slider.value='40';slider.dispatchEvent(new Event('input'));slider.dispatchEvent(new Event('change'));});

    await page.getByRole('button',{name:'Record take',exact:true}).click();
    await page.getByText('RECORDING',{exact:true}).waitFor();
    await page.waitForTimeout(1100);
    await page.getByRole('button',{name:'Stop & keep',exact:true}).click();
    await page.getByText('Take kept.',{exact:false}).waitFor();
    assert.equal(await page.locator('#count').innerText(),'2 / 12');

    const downloadPromise=page.waitForEvent('download');
    await page.getByRole('button',{name:'Export WAV mix',exact:false}).click();
    const dl=await downloadPromise;
    assert.equal(dl.suggestedFilename(),'toast-pocket-mix.wav');
    const bytes=fs.readFileSync(await dl.path());
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.readUInt16LE(22),2);
    assert.equal(bytes.readUInt32LE(24),48000);
    await page.getByText('WAV mix ready.',{exact:false}).waitFor();

    await ctx.setOffline(true);
    await page.reload();
    await page.getByText('Local sound bank restored.',{exact:false}).waitFor();
    await page.getByText('Offline ready',{exact:true}).waitFor();
    assert.equal(await page.locator('#count').innerText(),'2 / 12');
    assert.equal(await page.locator('input[type=range]').first().inputValue(),'40');
    await page.getByRole('button',{name:'Play loops',exact:true}).click();
    await page.getByText('PLAYING',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Stop loops',exact:true}).click();
    assert.equal(await page.evaluate(async()=>{try{await fetch('/not-pocket');return false;}catch{return true;}}),true);
    page.once('dialog',dialog=>dialog.accept());
    await page.getByRole('button',{name:'Remove test-silence.wav',exact:true}).click();
    await page.getByText('Take removed.',{exact:true}).waitFor();
    assert.equal(await page.locator('#count').innerText(),'1 / 12');
    await page.reload();
    await page.getByText('Local sound bank restored.',{exact:false}).waitFor();
    assert.equal(await page.locator('#count').innerText(),'1 / 12');
    assert.deepEqual(errors,[]);
    if(process.env.POCKET_SCREENSHOT) await page.screenshot({path:process.env.POCKET_SCREENSHOT,fullPage:true});
    console.log('PASS: offline shell, local import, loop/mute, fake mic, WAV export, storage restore, deletion, narrow scope, mobile width.');
  } finally {try {await browser?.close();} finally {server.close();}}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
