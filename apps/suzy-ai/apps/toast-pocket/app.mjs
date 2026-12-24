import { MAX_TAKES, MAX_SECONDS, SAMPLE_RATE, clampGain, phaseOffset, activeTakes,
  safeMaster, mixDuration, validateBlob, validateBuffer, wavBuffer } from './core.mjs';

const $ = id => document.getElementById(id);
const ui = Object.fromEntries(['play','record','import','files','status','takes','empty','count','clock','export','offline','transport-state'].map(id => [id,$(id)]));
const deck = document.querySelector('.deck');
const Audio = window.AudioContext || window.webkitAudioContext;
const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const takes = [];
let db, context, master, transportStart = 0, playing = false, starting = false;
let busy = true, capture = null, recordingStart = 0, disposed = false;
let storageFailed = false;
const DB_NAME = 'suzy-toast-pocket-v1';

function status(message) {
  ui.status.textContent = message + (storageFailed ? ' Storage unavailable or full; download takes before leaving.' : '');
}
function syncButtons() {
  ui.play.disabled = starting || (!playing && (!takes.length || busy));
  ui.play.innerHTML = playing ? '<span aria-hidden="true">■</span> Stop loops' : '<span aria-hidden="true">▶</span> Play loops';
  ui.record.disabled = busy || (!capture && takes.length >= MAX_TAKES);
  ui.record.innerHTML = capture ? '<span aria-hidden="true">■</span> Stop &amp; keep' : '<span aria-hidden="true">●</span> Record take';
  ui.import.disabled = busy || !!capture || takes.length >= MAX_TAKES;
  ui.export.disabled = busy || !!capture || activeTakes(takes).length === 0;
  ui.count.textContent = takes.length + ' / ' + MAX_TAKES;
  ui.empty.hidden = !!takes.length;
  deck.classList.toggle('playing', playing);
  deck.classList.toggle('recording', !!capture);
  ui['transport-state'].textContent = capture ? 'RECORDING' : playing ? 'PLAYING' : 'STOPPED';
}
function openDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('takes', {keyPath:'id'});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Storage blocked'));
  });
}
function readAll() {
  return new Promise((resolve,reject) => {
    const tx = db.transaction('takes','readonly');
    const req = tx.objectStore('takes').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.onabort = () => reject(tx.error);
  });
}
async function persist(take, remove = false) {
  if (!db) {storageFailed = true; return;}
  try {
    await new Promise((resolve,reject) => {
      const tx = db.transaction('takes','readwrite');
      const store = tx.objectStore('takes');
      if (remove) store.delete(take.id);
      else {
        const {id,name,blob,level,muted,created} = take;
        store.put({id,name,blob,level,muted,created});
      }
      tx.oncomplete = resolve;
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } catch (_) {
    storageFailed = true;
    status('Could not save this change locally.');
  }
}
async function decode(blob) {
  validateBlob(blob);
  if (!Offline) throw new Error('Audio decoding is unavailable in this browser.');
  const decoder = new Offline(1,1,SAMPLE_RATE);
  return validateBuffer(await decoder.decodeAudioData(await blob.arrayBuffer()));
}
function extension(blob) {
  const mime = blob.type.toLowerCase();
  if (mime.includes('mp4') || mime.includes('aac')) return '.m4a';
  if (mime.includes('webm')) return '.webm';
  if (mime.includes('ogg')) return '.ogg';
  if (mime.includes('mpeg')) return '.mp3';
  if (mime.includes('flac')) return '.flac';
  if (mime.includes('wav')) return '.wav';
  return '';
}
function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename.replace(/[\\/:*?"<>|]/g,'_');
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
function el(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}
function updatePad(take, card, pad, meta, percent) {
  card.classList.toggle('muted',take.muted);
  pad.setAttribute('aria-pressed',String(take.muted));
  pad.setAttribute('aria-label',(take.muted ? 'Unmute ' : 'Mute ') + take.name);
  meta.textContent = take.buffer.duration.toFixed(1) + 's · ' + (take.muted ? 'MUTED' : 'LIVE');
  percent.textContent = Math.round(take.level * 100) + '%';
}
function render() {
  ui.takes.replaceChildren();
  takes.forEach(take => {
    const card = el('article','take');
    const pad = el('button','take-pad'); pad.type = 'button';
    const name = el('span','pad-name',take.name);
    const meta = el('span','pad-meta');
    pad.append(name, meta);
    const label = el('label'); label.append(el('span',null,'LEVEL'));
    const percent = el('span'); label.append(percent);
    const slider = el('input'); slider.type='range'; slider.min='0'; slider.max='100'; slider.step='1';
    slider.id='level-'+take.id; slider.value=String(Math.round(take.level*100)); label.htmlFor=slider.id;
    slider.setAttribute('aria-label','Level for ' + take.name);
    const actions=el('div','mini-actions');
    const save=el('button',null,'↓ Save'); save.type='button'; save.setAttribute('aria-label','Download original '+take.name);
    const remove=el('button','remove','Remove'); remove.type='button'; remove.setAttribute('aria-label','Remove '+take.name);
    actions.append(save,remove); card.append(pad,label,slider,actions);
    updatePad(take,card,pad,meta,percent);
    pad.addEventListener('click', () => {
      take.muted=!take.muted; updatePad(take,card,pad,meta,percent); updateMix(); syncButtons(); void persist(take);
    });
    slider.addEventListener('input', () => {
      take.level=clampGain(Number(slider.value)/100); updatePad(take,card,pad,meta,percent); updateMix(); syncButtons();
    });
    slider.addEventListener('change', () => void persist(take));
    save.addEventListener('click', () => {
      const ext=extension(take.blob);
      download(take.blob, take.name + (ext&&!take.name.toLowerCase().endsWith(ext)?ext:''));
    });
    remove.addEventListener('click', async () => {
      if (!confirm('Remove "'+take.name+'" from this deck?')) return;
      stopTake(take); takes.splice(takes.indexOf(take),1);
      if (!takes.length) stopAll(); else updateMix();
      render(); await persist(take,true); status('Take removed.');
    });
    ui.takes.append(card);
  });
  syncButtons();
}
async function getContext() {
  if (!Audio) throw new Error('Web Audio is unavailable in this browser.');
  if (!context || context.state==='closed') {
    context=new Audio(); master=context.createGain(); master.gain.value=.85; master.connect(context.destination);
    context.addEventListener('statechange', () => {
      if (playing && context.state!=='running') { stopAll(); status('Audio paused by the device. Tap Play loops to restart.'); }
    });
  }
  await context.resume();
  if (context.state!=='running') throw new Error('Audio is paused. Tap again after unlocking the device.');
}
function updateMix() {
  if (!context || !master) return;
  const now=context.currentTime;
  master.gain.setTargetAtTime(safeMaster(takes),now,.012);
  for (const take of takes) if (take.gain) {
    take.gain.gain.setTargetAtTime(take.muted?0:clampGain(take.level),now,.012);
  }
}
function stopTake(take) {
  if (take.source) {
    try {take.source.stop();} catch (_) {}
    take.source.disconnect(); take.gain.disconnect(); take.source=null; take.gain=null;
  }
}
function startTake(take, when) {
  stopTake(take);
  const source=context.createBufferSource(); source.buffer=take.buffer; source.loop=true;
  const gain=context.createGain(); gain.gain.value=take.muted?0:clampGain(take.level);
  source.connect(gain); gain.connect(master);
  source.start(when,phaseOffset(when-transportStart,take.buffer.duration));
  take.source=source; take.gain=gain;
}
function stopAll() {
  for (const take of takes) stopTake(take);
  playing=false; syncButtons();
}
async function play() {
  if (playing) {stopAll(); status('Transport stopped.'); return;}
  if (starting || !takes.length) return;
  starting=true; syncButtons();
  try {
    await getContext();
    if (disposed || document.hidden) return;
    transportStart=context.currentTime+.03; master.gain.value=safeMaster(takes);
    for (const take of takes) startTake(take,transportStart);
    playing=true;status('Looping your takes. Tap a pad to mute it.');
  } catch (error) {stopAll(); status(error.message || 'Could not start audio.');}
  finally {starting=false;syncButtons();}
}
async function add(blob,name) {
  if (takes.length>=MAX_TAKES) throw new Error('The deck is full. Export or remove a take.');
  const buffer=await decode(blob);
  const id=window.crypto.randomUUID ? crypto.randomUUID() : Date.now()+'-'+Math.random().toString(36).slice(2);
  const take={id,name:name.slice(0,80),blob,buffer,created:Date.now(),level:.85,muted:false};
  takes.push(take);
  if (playing && context.state==='running') {
    startTake(take,Math.max(transportStart,context.currentTime+.03));updateMix();
  }
  render(); await persist(take);
}
async function importFiles(files) {
  if (busy || capture || !files.length) return;
  busy=true;syncButtons();
  let count=0,errors=[];
  try {
    for (const file of files) {
      if (takes.length>=MAX_TAKES) {errors.push('Deck full.');break;}
      try {await add(file,file.name || 'Imported audio');count++;}
      catch(error) {errors.push(error.message || 'Audio format could not be decoded.');}
    }
    status((count?count+' take'+(count===1?'':'s')+' imported. ':'')+ (errors.length?errors[0]:'Ready to loop.'));
  } finally {busy=false;syncButtons();}
}
function finishCapture(session, discard=false) {
  if (!session || session!==capture) return;
  session.discard ||= discard;
  clearTimeout(session.timer);
  busy=true;syncButtons();
  if (session.recorder.state!=='inactive') {
    try {session.recorder.stop();} catch(_) {session.stream.getTracks().forEach(track=>track.stop());capture=null;busy=false;syncButtons();status('Recording interrupted.');}
  }
}
async function record() {
  if (capture) {finishCapture(capture);return;}
  if (busy || takes.length>=MAX_TAKES) return;
  busy=true;syncButtons();
  let stream;
  try {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Recording requires a supported browser on HTTPS or localhost.');
    // This permission request is deliberate, never automatic.
    stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
    if (document.hidden || disposed) {stream.getTracks().forEach(track=>track.stop());status('Recording cancelled when app was hidden.');return;}
    const recorder=new MediaRecorder(stream);
    const session={recorder,stream,chunks:[],timer:null,discard:false};
    capture=session;
    recorder.ondataavailable=event => {if (event.data.size) session.chunks.push(event.data);};
    recorder.onerror=() => {session.discard=true;finishCapture(session,true);};
    recorder.onstop=async () => {
      clearTimeout(session.timer);
      stream.getTracks().forEach(track=>track.stop());
      if (capture===session) capture=null;
      busy=true;syncButtons();
      try {
        if (session.discard) {status('Recording interrupted and discarded.');return;}
        const mime=recorder.mimeType || session.chunks[0]?.type || '';
        await add(new Blob(session.chunks,{type:mime}),'Mic take '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'}));
        status('Take kept. Play loops to hear it, or record another layer.');
      } catch(error) {status(error.message || 'Could not decode recording.');}
      finally {busy=false;syncButtons();}
    };
    recorder.start();
    recordingStart=performance.now();
    session.timer=setTimeout(()=>finishCapture(session),MAX_SECONDS*1000);
    for (const track of stream.getTracks()) track.addEventListener('ended',()=>finishCapture(session,true),{once:true});
    status('Recording your microphone. Tap Stop & keep (30-second limit).');
  } catch(error) {
    stream?.getTracks().forEach(track=>track.stop());
    capture=null;status(error.name==='NotAllowedError'?'Microphone permission was denied. You can still import audio.':error.message || 'Recording could not start.');
  } finally {busy=false;syncButtons();}
}
async function exportMix() {
  const active=activeTakes(takes);
  if (busy || capture || !active.length) return;
  busy=true;syncButtons();status('Printing WAV mix…');
  try {
    const frames=Math.ceil(mixDuration(active)*SAMPLE_RATE);
    const offline=new Offline(2,frames,SAMPLE_RATE); const bus=offline.createGain();
    bus.gain.value=safeMaster(active);bus.connect(offline.destination);
    for (const take of active) {
      const source=offline.createBufferSource(),gain=offline.createGain();
      source.buffer=take.buffer;source.loop=true;gain.gain.value=clampGain(take.level);
      source.connect(gain);gain.connect(bus);source.start(0);
    }
    const rendered=await offline.startRendering();
    download(new Blob([wavBuffer(rendered)],{type:'audio/wav'}),'toast-pocket-mix.wav');
    status('WAV mix ready. Save it to Files or share it from your device.');
  } catch(error) {status(error.message || 'Could not export mix.');}
  finally {busy=false;syncButtons();}
}
function clock() {
  const elapsed=capture?(performance.now()-recordingStart)/1000:playing?Math.max(0,context.currentTime-transportStart):0;
  ui.clock.textContent=elapsed.toFixed(1).padStart(4,'0');
  requestAnimationFrame(clock);
}
async function installOffline() {
  if (!('serviceWorker' in navigator)) {ui.offline.textContent='Offline unavailable';return;}
  try {
    await navigator.serviceWorker.register('./sw.js',{scope:'./'});
    await navigator.serviceWorker.ready;
    ui.offline.textContent='Offline ready';ui.offline.classList.add('ready');
  } catch(_) {ui.offline.textContent='Offline unavailable';}
}
ui.play.addEventListener('click',play);
ui.record.addEventListener('click',record);
ui.import.addEventListener('click',()=>ui.files.click());
ui.files.addEventListener('change',()=>{void importFiles(Array.from(ui.files.files));ui.files.value='';});
ui.export.addEventListener('click',exportMix);
document.addEventListener('visibilitychange',()=> {
  if (document.hidden) {
    stopAll(); if (capture) finishCapture(capture,true);
    status('Audio stopped while the app was hidden.');
  }
});
window.addEventListener('pagehide',()=>{disposed=true;stopAll();if(capture)finishCapture(capture,true);});
window.addEventListener('pageshow',()=>{disposed=false;});
async function init() {
  try {
    db=await openDB();
    const stored=(await readAll()).sort((a,b)=>a.created-b.created).slice(0,MAX_TAKES);
    let skipped=0;
    for (const item of stored) {
      try {takes.push({...item,level:clampGain(item.level),muted:!!item.muted,buffer:await decode(item.blob)});}
      catch(_){skipped++;}
    }
    if (skipped) status('Some saved takes could not be decoded; their originals were not deleted.');
    else if (takes.length) status('Local sound bank restored. Tap Play loops.');
  } catch(_) {storageFailed=true;status('Local storage could not be opened.');}
  finally {busy=false;render();}
}
syncButtons();void init();void installOffline();clock();
