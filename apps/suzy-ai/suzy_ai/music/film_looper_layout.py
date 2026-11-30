"""Compact Accelerando instrument view. Move real DOM nodes, never clone controls.

The shared Futureproof engine and event handlers stay untouched. All native,
local and vocal clip containers remain bound to the existing loop state.
"""
from html.parser import HTMLParser
from html import escape
import json

from .voice_harmony import VOICE_PALETTES


class _Locator(HTMLParser):
    def __init__(self, source, tag, attribute, value):
        super().__init__(convert_charrefs=False)
        self.source = source
        self.tag = tag
        self.attribute = attribute
        self.value = value
        self.offsets = [0]
        for line in source.splitlines(keepends=True):
            self.offsets.append(self.offsets[-1] + len(line))
        self.depth = 0
        self.start = None
        self.end = None
        self.feed(source)

    def _source_index(self):
        line, column = self.getpos()
        return self.offsets[line - 1] + column

    def handle_starttag(self, tag, attrs):
        if tag != self.tag or self.end is not None:
            return
        if self.depth:
            self.depth += 1
        elif dict(attrs).get(self.attribute) == self.value:
            self.start = self._source_index()
            self.depth = 1

    def handle_endtag(self, tag):
        if tag != self.tag or not self.depth:
            return
        self.depth -= 1
        if not self.depth:
            self.end = self.source.index(">", self._source_index()) + 1


def _take(source, tag, value, attribute="id"):
    match = _Locator(source, tag, attribute, value)
    if match.start is None or match.end is None:
        raise ValueError("Film looper layout anchor missing: " + value)
    return source[:match.start] + source[match.end:], source[match.start:match.end]


def compact_looper(page, *, sketch=False):
    """Restructure only the Film Club document, before its script elements."""
    markup, end, scripts = page.partition("</main>")
    if not end:
        raise ValueError("Film looper main anchor missing")

    # Keep the working mascot (including id=toaster and its animation).
    markup = markup.replace("<h1>SUZY//TOAST 🍞</h1>", "<h1>SUZY//TOAST</h1>", 1)
    markup = markup.replace("Play it. Loop it. Add a voice. Make it evolve.",
                            "LIVE LOOPER", 1)
    markup = markup.replace("FILM CLUB · PYRAMID / SOFT RESET · MAKE ART NOT WAR",
                            "ACCELERANDO", 1)
    markup = markup.replace("<title>SUZY//TOAST · PLAY</title>",
                            "<title>SUZY//TOAST · LOOPER / FILM CLUB · SOFT RESET</title>", 1)

    markup, rhythm = _take(markup, "button", "rhythm")
    markup, clock = _take(markup, "div", "pedalClock")
    markup, status = _take(markup, "output", "filmMixerStatus")
    markup, message = _take(markup, "div", "message")
    markup, warning = _take(markup, "div", "warning")
    markup, note_bank = _take(markup, "section", "note-bank", "class")
    markup, groove = _take(markup, "div", "filmControlBar")
    markup, cues = _take(markup, "details", "filmCueTools")
    markup, full_record = _take(markup, "details", "filmRecordStudio")
    markup, transport = _take(markup, "div", "deck-transport", "class")
    markup, audio_layer = _take(markup, "div", "audio-loop-pedal", "class")
    markup, clips = _take(markup, "div", "clips-pyramid")
    markup, wav = _take(markup, "button", "savePyramidLoop")
    wav = wav.replace("SAVE PYRAMID WAV", "EXPORT WAV")
    markup, deck = _take(markup, "section", "deck-pyramid")
    # Old track selector still has a listener in the shared engine. Keep it
    # inert and hidden, not as a pretend backing-track playback control.
    deck, _ = _take(deck, "div", "deck-head", "class")
    deck = deck.replace('id="select-pyramid"', 'id="select-pyramid" hidden', 1)
    deck = deck.replace("PLAY THIS TRACK", "Select internal loop bus", 1)
    deck, _ = _take(deck, "div", "pyramid-orbit-intro", "class")
    deck, lanes = _take(deck, "div", "instrument-lanes", "class")
    deck, pads = _take(deck, "div", "pads-pyramid")
    deck, source = _take(deck, "div", "instrument-source", "class")
    deck, tools = _take(deck, "div", "instrument-tools", "class")
    # Primary native instrument lanes: actual clip rows and record controls.
    markup, drums = _take(markup, "div", "nativeDrumLane")
    markup, voice = _take(markup, "section", "voiceLane-pyramid")
    # Existing lane containers (including generated chord-pad targets) are
    # preserved. Collapse duplicate chord banks, leave them available.
    lane_specs = (
        ("section", "instrument-pyramid-chords", "FM KEYS", "pyramid:chords"),
        ("section", "instrument-pyramid-textureLow", "SUB BASS", "pyramid:textureLow"),
        ("section", "instrument-pyramid-lead", "SUPERSAW", "pyramid:lead"),
        ("section", "instrument-pyramid-textureHigh", "PIXEL GLASS", "pyramid:textureHigh"),
    )
    rows = []
    prompt_slots = ("promptPyramid", "promptFishes", "promptViolin", "promptGuitar", "promptJazzDrums")
    prompt_fields = []
    for prompt_id in prompt_slots:
        markup, prompt = _take(markup, "textarea", prompt_id)
        markup, _ = _take(markup, "label", prompt_id, "for")
        prompt_fields.append(prompt)
    for number, (tag, lane_id, name, role) in enumerate(lane_specs, 1):
        lanes, lane = _take(lanes, tag, lane_id)
        rows.append(_lane(lane, "MAGENTA %02d" % number, role, prompt_fields[number - 1]))
    # The drum rack uses the same recording controls as the other lanes.
    # Put its redundant saved-volume control and trigger pad bank together
    # in the per-lane drawer (the primary mixer still controls this track).
    drums, drum_select = _take(drums, "button", "selectDrumChords")
    drums, drum_pads = _take(drums, "div", "nativeDrumPads")
    drums, drum_level = _take(drums, "label", "nativeDrumSavedLevel", "for")
    # Range inputs are void elements, not closing-tag containers.
    import re
    pattern = re.compile(r'<input id="nativeDrumSavedLevel"[^>]*>')
    match = pattern.search(drums)
    if match is None:
        raise ValueError("Film drum volume anchor missing")
    drum_slider = match.group(0)
    drums = drums[:match.start()] + drums[match.end():]
    drums = _lane(drums, "MAGENTA 05", "drums:drums", prompt_fields[4])
    last = drums.rfind("</details>")
    drums = drums[:last] + drum_select + drum_pads + drum_level + drum_slider + drums[last:]
    rows.append(drums)
    voice = _lane(voice, "VOICE / HARMONY", None)
    # Keep shared engine's archived deck and old source controls available.
    # Insert the stripped primary deck back inside its original deck group.
    markup = markup.replace('<div id="decks">', '<div id="decks">' + deck, 1)

    markup, native_mix = _take(markup, "div", "instrument-mixer", "class")
    markup, ai_primary = _take(markup, "div", "film-ai-primary", "class")
    markup, ai_faders = _take(markup, "div", "ai-faders", "class")
    # Archived channel faders live with the archived deck, not the main rack.
    archived = []
    for role in ("chords", "lead", "voice"):
        native_mix, label = _take(native_mix, "label", "roleLevel-fishes-" + role, "for")
        archived.append(label)
    native_mix = native_mix.replace("01 / LOOP MIXER", "MIXER", 1)
    native_mix = native_mix.replace(
        "Independent saved PCM track volumes, including native Mac memory loops. "
        "The LIVE AI VOLUME controls the single current Magenta-generated stereo sound. "
        "Voice loops are separate from Scarlett live monitoring.",
        "Saved layers · independent of the live generator.", 1)

    # Only the audition surface is removed; no shared loop controls deleted.
    markup, _ = _take(markup, "details", "filmInstrumentTools")
    markup, ai_setup = _take(markup, "section", "ai-strip", "class")
    ai_setup = ai_setup.replace("<h2>AI makes the atmosphere</h2>", "<h3>MRT2 diagnostics</h3>", 1)
    start = ai_setup.index("<p>")
    finish = ai_setup.index("</p>", start) + len("</p>")
    ai_setup = ai_setup[:start] + ai_setup[finish:]
    ai_setup, model_help = _take(ai_setup, "div", "aiModelHelp")
    ai_setup, editor_button = _take(ai_setup, "button", "filmOpenGooglePrompts")
    ai_setup, editor_status = _take(ai_setup, "output", "filmGoogleEditorStatus")
    editor_button = editor_button.replace("↗ OPEN CURRENT GOOGLE PROMPT WINDOW · NO RESTART", "PLUGIN EDITOR ↗")
    ai_primary = ai_primary.replace("🧩 OPEN GOOGLE MODEL SELECTOR", "CHOOSE MODEL ↗")
    markup, voice_setup = _take(markup, "section", "live-voice-monitor", "class")
    voice_setup, monitor = _take(voice_setup, "div", "monitor-controls", "class")
    voice_setup, vocal_status = _take(voice_setup, "div", "vocal-recorder-status", "class")
    voice_setup, vocal_fx = _take(voice_setup, "div", "vocal-fx-settings", "class")
    voice_setup, _ = _take(voice_setup, "p", "vocal-fx-note", "class")
    voice_panel = ('<section id="filmVoice" aria-label="Voice instrument">' +
        voice + _VOICE_CONTROLS.replace('<!--VOICE_PALETTES-->', _palette_controls() if sketch else '').replace(
            '<option value="voice" selected>', '<option value="split" selected>Split · voice + local / Magenta</option><option value="voice">' if sketch else '<option value="voice" selected>') + vocal_status + monitor +
        '<details><summary>VOICE ECHO / TONE</summary>' +
        vocal_fx + '</details></section>')
    markup, drum_setup = _take(markup, "section", "jazzDrumDeck")
    markup, old_decks = _take(markup, "section", "classicDecks")
    markup, session = _take(markup, "section", "film-mixer-first", "class")
    # First strip remaining in the existing mixer is the true tempo control.
    session, tempo = _take(session, "div", "strip", "class")
    if 'id="tempo"' not in tempo:
        raise ValueError("Film tempo strip moved")
    session, rhythm_mix = _take(session, "div", "strip", "class")
    if 'id="rhythmLevel"' not in rhythm_mix:
        raise ValueError("Rhythm level strip moved")
    session, style = _take(session, "select", "drumStyle")
    session, _ = _take(session, "label", "drumStyle", "for")
    style = style.replace("</select>", """
<option value="techno">Warehouse techno</option>
<option value="electro">Electro / syncopation</option>
<option value="garage">UK garage / shuffle</option>
<option value="jungle">Jungle / broken beat</option>
</select>""", 1)
    groove = groove.replace("ACCELERANDO · Em → E7 → Am → E · 100 BPM", "GROOVE", 1)
    groove = groove.replace("Two interlocking grooves, one 4/4 clock.", "", 1)
    rhythm_panel = ('<div class="film-rhythm">' + rhythm + tempo +
                    '<label>STYLE' + style + '</label>' + rhythm_mix +
                    '<label>LIVE BEAT SPEED <output id="filmBeatSpeedValue">100%</output>'
                    '<input id="filmBeatSpeed" type="range" min="50" max="200" step="5" value="100">'
                    '</label><small>Beat speed changes during takes; saved loops keep their clock.</small>' +
                    groove + '</div>')
    # Keep the rhythm button, source controls and loop pedals in sight.
    transport = transport.replace("RECORD FIRST LOOP", "RECORD KEYS", 1)
    # The generic layer list includes native and vocal takes as well as local
    # clips. Collapse that duplicate list, not the actual lane clip rows.
    local = ('<section class="film-local"><h3>LOCAL INSTRUMENT / YOUR AUDIO</h3>' +
             source + tools + transport + audio_layer +
             '<details><summary>All saved clips</summary>' + clips + '</details></section>')
    master_pedal = ('<div class="film-master-record"><label>RECORD SOURCE '
        '<select id="filmRecordSource">'
        '<option value="pyramid:chords">Magenta 01</option>'
        '<option value="pyramid:textureLow">Magenta 02</option>'
        '<option value="pyramid:lead">Magenta 03</option>'
        '<option value="pyramid:textureHigh">Magenta 04</option>'
        '<option value="drums:drums">Magenta 05</option>'
        '<option value="local">Local instrument</option>'
        '<option value="voice">Microphone / voice</option>'
        '</select></label><button id="filmRecordLoop" type="button">● RECORD LOOP</button>'
        '<output id="filmRecordFeedback" role="status">Choose a source, start rhythm, record.</output></div>')
    workspace = (
        clock + '<section id="filmLooper" aria-label="Live looper">' +
        '<div class="film-transport"><h2>LOOPER</h2>' + master_pedal + wav +
        '<span class="film-memory-note">Export before refresh.</span></div>' +
        voice_panel +
        (_TRACE_PANEL if sketch else '') +
        '<section id="filmMagentaPlayer" aria-label="Magenta instrument player">' +
        '<div class="film-player-heading"><h3>MAGENTA / MRT2</h3>' +
        status + '</div>' + ai_primary + ai_faders +
        '<div class="film-player-help">' + model_help + '</div>' +
        '<details class="film-player-editor"><summary>Native plugin settings</summary>' +
        editor_button + editor_status + '</details></section>' +
        rhythm_panel + _composition_panel(sketch) +
        '<div class="film-native-status"><output id="filmLaneSelection" role="status">Select a sound · Z X C V</output></div>' +
        message + warning +
        '<div class="film-play-pads"><small id="filmMainChordLabel">KEYS Z X C V · Em → E7 → Am → E</small>' + pads + '</div>' +
        local + '<div class="film-rack" aria-label="Live loop lanes">' + "".join(rows) + '</div>' +
        '</section>' +
        '<section id="filmMixer" aria-label="Mixer and native audio">' +
        native_mix + '</section>' +
        '<details class="film-advanced"><summary>SETUP / ROUTING / PROMPTS</summary>' +
        ai_setup + voice_setup + drum_setup + session + cues + '</details>' +
        full_record +
        '<details class="film-advanced"><summary>ARCHIVE / ALTERNATE KEYS</summary>' +
        note_bank + '<div class="instrument-mixer-grid">' + "".join(archived) +
        '</div>' + old_decks + '</details>'
    )
    markup = markup.replace("</header>", "</header>" + workspace, 1)
    markup = markup.replace("PLAY THIS TRACK", "Select alternate bus")
    # All the actual controls remain in the DOM; only the UI is reorganized.
    markup = markup.replace("</style>", _STYLE + "</style>", 1)
    # This script was exclusively the removed audition surface. Its asset
    # endpoint remains available for older callers, but the new UI never
    # sends an audition chord or starts a second engine on selection.
    scripts = scripts.replace('<script src="/film-club/soft-reset/audition.js" defer></script>', "", 1)
    # Preserve runtime control state, but name the slots independently of
    # their initial prompt. A musician can change a slot's timbre.
    import re
    scripts, renamed = re.subn(
        r'"● RECORD "\+\(role==="textureLow"\?"CELLO".*?\+" TAKE"',
        '"● RECORD LOOP"', scripts, count=1, flags=re.DOTALL)
    if renamed != 1:
        raise ValueError("Native record button label changed")
    scripts = scripts.replace(':"● RECORD AI DRUM TAKE";', ':"● RECORD LOOP";', 1)
    for old_label, new_label in (
        ("PYRAMID PIANO", "MAGENTA 01"), ("PYRAMID VIOLIN", "MAGENTA 03"),
        ("PYRAMID LOW CELLO / HARMONIUM", "MAGENTA 02"),
        ("PYRAMID GLASS BELLS / HARP", "MAGENTA 04"),
        ("AI JAZZ DRUMS", "MAGENTA 05"),
    ):
        # Only replace the native label map, not protocol or other code.
        scripts = scripts.replace(':"' + old_label + '"', ':"' + new_label + '"', 1)
    for old, new in (("FM KEYS", "MAGENTA 01"), ("SUB BASS", "MAGENTA 02"),
                     ("SUPERSAW", "MAGENTA 03"), ("PIXEL GLASS", "MAGENTA 04"),
                     ("AI BEAT", "MAGENTA 05")):
        markup = markup.replace("<strong>" + old + "</strong>", "<strong>" + new + "</strong>")
        markup = markup.replace("● RECORD " + old + " TAKE", "● RECORD LOOP")
        markup = markup.replace("● RECORD " + old + "</button>", "● RECORD LOOP</button>")
    # On-screen chord pads follow the selected lane just like keyboard
    # shortcuts. Pointer-up must release the same lane even after selection.
    start = scripts.index('document.querySelectorAll(".pad").forEach(el=>{\n const which=')
    stop = scripts.index('\nconst isTyping=', start)
    pads_script = scripts[start:stop]
    pads_script = pads_script.replace('beginChord(which,index,key)', 'filmPadDown(which,index,key,el)').replace('endChord(key)', 'filmPadUp(key,el)')
    scripts = scripts[:start] + """
function filmPadDown(which,index,key,el){
 const parts=activeNativeLane?.split(":");
 const lane=activeChordLane||(parts?{which:parts[0],role:parts[1]}:null);
 if(lane&&aiNativeReady){
  beginLaneHarmony(lane.which,lane.role,which,index,key,el);
 }else beginChord(which,index,key);
}
function filmPadUp(key,el){
 if(laneChordHeld.has(key))endLaneHarmony(key,el);
 else endChord(key);
}
""" + pads_script + scripts[stop:]
    scripts = _live_rhythm(scripts)
    if sketch:
        markup = markup.replace("KEYS Z X C V · Em → E7 → Am → E", "KEYS Z X C V · F♯m7 → Dmaj7 → Amaj7 → Esus4", 1)
        markup = markup.replace("ACCELERANDO", "NIGHT SKETCH", 1)
        markup = markup.replace('Voice + instrument</option>', 'Linked · Voice + Magenta</option>', 1)
        markup = markup.replace('Voice + instrument shares the chord with live accompaniment. The dedicated voice pads always change the voice alone.',
                                'Linked sends the same palette chord to voice and Magenta from keys or pads. Split separates the two banks.', 1)
    scripts = _voice_hooks(scripts)
    if sketch:
        scripts = _linked_harmony_hooks(_trace_hooks(_split_keyboard_hooks(_palette_native_hooks(scripts))))
        scripts = scripts.replace("</body>", '<script src="/toaster/performance-trace.js" defer></script></body>', 1)
    scripts = scripts.replace("</body>", '<script src="/toaster/voice-instrument.js" defer></script><script src="/toaster/composition.js" defer></script></body>', 1)
    return markup + end + scripts


_TRACE_PANEL = """
<details id="filmTracePanel" class="film-trace">
<summary>PERFORMANCE BLACK BOX · diagnostics</summary>
<div class="film-trace-controls">
<button type="button" id="traceToggle">STOP TRACE</button>
<button type="button" id="traceClear">NEW TRACE</button>
<button type="button" id="traceMark">MARK ANOMALY</button>
<button type="button" id="traceExport">EXPORT QA JSON</button>
<output id="traceStatus" role="status">Initializing trace…</output>
</div>
<small>Local, bounded event log. Musical keys, routing, levels, MIDI commands and native status. No audio recordings, prompts, file paths or control tokens. Mark an unexpected sound, then export before refreshing.</small>
<pre id="traceRecent" aria-label="Recent performance trace"></pre>
</details>
"""


_VOICE_CONTROLS = """
<div class="film-vocoder">
<label>VOICE EFFECT <select id="vocoderMode"><option value="dry">Dry voice / VE-22</option>
<option value="vocoder">Polyphonic vocoder</option>
<option value="harmony">Vocal choir · pitch harmonizer</option></select></label>
<label>EFFECT MIX <input id="vocoderMix" type="range" min="0" max="100" value="100">
<output id="vocoderMixValue">100%</output></label>
<label>CHORD ROUTING <select id="vocoderKeys"><option value="voice" selected>Voice only</option><option value="linked">Voice + instrument</option><option value="instrument">Instrument only</option></select></label>
<div id="voiceChoirSettings" hidden><label>CHOIR REGISTER <select id="vocalRegister"><option value="close">Near my singing range</option><option value="played">Exact played notes</option></select></label>
<label>ORIGINAL VOICE <input id="vocalLead" type="range" min="0" max="100" value="0"><output id="vocalLeadValue">0%</output></label>
<output id="vocalPitchStatus" role="status">Pitch tracking · sing a clear single note.</output></div>
<!--VOICE_PALETTES-->
<div class="voice-keyboard"><div id="vocoderChords" aria-label="Latched voice chords"></div><div><strong>ACTIVE VOICE CHORD</strong> <output id="voiceActiveChord" role="status"></output></div></div>
<output id="vocoderStatus" role="status">Dry voice · choose a voice effect, then monitor or record.</output>
<small>Sing and press Z X C V. Voice only plays the effect; Voice + instrument shares the chord with live accompaniment. The dedicated voice pads always change the voice alone. The chord holds until the next press. LOOP VOICE captures the selected effect. Use headphones; set EFFECT MIX to 100% to hear the effect alone.</small>
</div>
"""


def _palette_controls():
    data = escape(json.dumps(VOICE_PALETTES, ensure_ascii=False), quote=True)
    options = "".join(
        '<option value="' + bank["id"] + '">' + escape(bank["name"]) + '</option>'
        for bank in VOICE_PALETTES
    )
    return ('<label>HARMONY PALETTE <select id="voicePalette" data-palettes="' +
            data + '">' + options + '</select></label>'
            '<output id="voicePaletteInfo" role="status">Floating minor opening</output>'
            '<output id="linkedHarmonyStatus" role="status">Linked mode: select to share harmony</output>'
            '<div id="filmSplitKeys" class="film-split-keys"><strong>LOCAL + VOICE · Z X C V</strong>'
            '<span> MAGENTA ONLY · B N M ,</span><output id="filmSplitAIChord" role="status"></output>'
            '<div id="filmSplitAIPads" aria-label="Independent Magenta chord pads"></div></div>'
            '<small>Choose a chord palette. Split keeps local synth and vocal effect independent '
            'of Magenta. Existing PCM and indexed MIDI pitches stay unchanged.</small>')


def _voice_hooks(scripts):
    # Only Film/Sketch uses this optional voice DSP. The existing worklet
    # still records PCM on the original clock and owns loop duration.
    def once(old, new):
        nonlocal scripts
        if scripts.count(old) != 1:
            raise ValueError("Voice integration anchor changed: " + old[:60])
        scripts = scripts.replace(old, new, 1)
    once(" monitorSource=ctx.createMediaStreamSource(stream);",
         """ const routedVoice=await window.SuzyVoiceInstrument.createSource(ctx,stream);
 if(monitorPreparing!==preparing){routedVoice.disconnect();return;}
 monitorSource=routedVoice;""")
    once("  const d=inheritPedalPeriod(which);\n  const first=!d.locked;\n  const steps=first?Math.min(256,Math.floor(120/tickSeconds())):d.lengthSteps;",
         """  source=await window.SuzyVoiceInstrument.createSource(ctx,stream);
  if(vocalArming!==arming){source.disconnect();return;}
  const d=inheritPedalPeriod(which);
  const first=!d.locked;
  const steps=first?Math.min(256,Math.floor(120/tickSeconds())):d.lengthSteps;""")
    once('  source=ctx.createMediaStreamSource(stream);\n  processor=new AudioWorkletNode(ctx,"suzy-vocal-capture",',
         '  processor=new AudioWorkletNode(ctx,"suzy-vocal-capture",')
    once('  take={kind:"vocal",scene:which,processor,source,silent,finished:false,watchdog:null,',
         '  take={kind:"vocal",voiceEffect:window.SuzyVoiceInstrument.mode(),scene:which,processor,source,silent,finished:false,watchdog:null,')
    once('const layer={id:crypto.randomUUID(),kind:"vocal",buffer:clip,muted:false,source:null,gain:null,bars:clipSteps/rhythmBarSteps(),',
         'const layer={id:crypto.randomUUID(),kind:"vocal",voiceEffect:take.voiceEffect,buffer:clip,muted:false,source:null,gain:null,bars:clipSteps/rhythmBarSteps(),')
    once('$("vocalPeak").textContent="Last raw input peak: "+db.toFixed(1)',
         '$("vocalPeak").textContent="Last "+(take.voiceEffect||"dry")+" capture peak: "+db.toFixed(1)')
    once('if(hot>0)warn(Error("Vocal input near clipping. Turn DOWN VE-22 or Scarlett input gain. Browser headroom cannot repair clipped ADC input."));',
         'if(hot>0)warn(Error("Vocal capture near clipping. Reduce hardware gain; check the raw mic meter."));')
    once('function beginChord(which,index,key){',
         'function beginChord(which,index,key){\n if(window.SuzyVoiceInstrument?.useChord(which,index))return;')
    once('function beginLaneHarmony(which,role,harmony,index,key,pad=null){',
         'function beginLaneHarmony(which,role,harmony,index,key,pad=null){\n if(window.SuzyVoiceInstrument?.useChord(harmony,index,true))return;')
    once('layer.kind==="vocal"?"🎙 Voice":"✦ AI"',
         'layer.kind==="vocal"?(layer.voiceEffect==="vocoder"?"🎙 Vocoder":layer.voiceEffect==="harmony"?"🎙 Harmony":"🎙 Voice"):"✦ AI"')
    return scripts


def _palette_native_hooks(scripts):
    # Resolve the live bank at note-on, not later in the asynchronous queue.
    # The ordinary local chord recorder and loop playback still use SCENES.
    anchor = ' const take={which,role,harmony,index,down:true,started:false};'
    if scripts.count(anchor) != 1:
        raise ValueError("Native live harmony anchor changed")
    scripts = scripts.replace(anchor,
        ' const livePalette=window.SuzyVoiceInstrument?.nativePalette(harmony);\n' +
        ' const liveChord=livePalette?.names[index]||SCENES[harmony].names[index];\n' + anchor, 1)
    anchor = 'const soundBank=harmony==="pyramid"?"sketch":harmony;'
    if scripts.count(anchor) != 1:
        raise ValueError("Native sketch bank anchor changed")
    scripts = scripts.replace(anchor,
        'const soundBank=livePalette?.id||(harmony==="pyramid"?"sketch":harmony);', 1)
    # Limit display changes to this lane handler, not other engine functions.
    start = scripts.index("function beginLaneHarmony(")
    end = scripts.index("function endLaneHarmony(", start)
    lane = scripts[start:end].replace('+" "+SCENES[harmony].names[index]+', '+" "+liveChord+')
    scripts = scripts[:start] + lane + scripts[end:]
    # The old ordinary chord route ignored the selected palette unless
    # USE SOUND had first selected a native lane. Resolve one live bank
    # on key-down and carry it through to both local and native note-on.
    def once(old, new):
        nonlocal scripts
        if scripts.count(old) != 1:
            raise ValueError("Live voice chord anchor changed: " + old[:80])
        scripts = scripts.replace(old, new, 1)
    once(' const notes=SCENES[which].notes[index],start=ctx.currentTime+.008,voices=[];',
         ' const liveBank=window.SuzyVoiceInstrument?.nativePalette(which);\n'
         ' const notes=(liveBank||SCENES[which]).notes[index],start=ctx.currentTime+.008,voices=[];')
    once('const h={which,index,voices,start,instrument,native,event:null};',
         'const h={which,index,voices,start,instrument,native,event:null,liveChord:(liveBank||SCENES[which]).names[index]};')
    once('h.aiChordToken=aiNote(which,index);',
         'h.aiChordToken=aiNote(which,index,{liveBank});')
    once('tell(SCENES[which].names[index]+" · "+(native?',
         'tell(h.liveChord+" · "+(native?')
    once('tell(SCENES[h.which].names[h.index]+" · RELEASED (soft decay)");',
         'tell((h.liveChord||SCENES[h.which].names[h.index])+" · RELEASED (soft decay)");')
    once('function aiNote(which,index,{loopEvent=null,legato=false}={}){',
         'function aiNote(which,index,{loopEvent=null,legato=false,liveBank=null}={}){')
    once('textureHeldNotes=SCENES.pyramid.notes[index].map(note=>note+bassOctave);',
         'textureHeldNotes=(liveBank||SCENES.pyramid).notes[index].map(note=>note+bassOctave);')
    once('await aiFetch("chord",legato?{index,legato:true,harmony:which==="pyramid"?"sketch":"fishes"}:',
         'await aiFetch("chord",liveBank?{index,legato,harmony:liveBank.id}:legato?{index,legato:true,harmony:which==="pyramid"?"sketch":"fishes"}:')
    return scripts


def _split_keyboard_hooks(scripts):
    # Night Sketch only. The local deck's Web Audio bus and the AU are
    # separate instruments. Do not use a source toggle to play either.
    def once(old, new):
        nonlocal scripts
        if scripts.count(old) != 1:
            raise ValueError("Split keyboard anchor changed: " + old[:80])
        scripts = scripts.replace(old, new, 1)
    once('function localInstrumentAudible(which){\n return decks[which].enabled',
         'function filmSplitKeyboard(){return window.SuzyVoiceInstrument?.splitEnabled?.()===true;}\n'
         'function localInstrumentAudible(which){\n if(filmSplitKeyboard()&&which==="pyramid")return decks[which].enabled&&!aiSolo;\n return decks[which].enabled')
    once('function nativeInstrumentEnabled(which){\n return decks[which].enabled',
         'function nativeInstrumentEnabled(which){\n if(filmSplitKeyboard()&&which==="pyramid")return false;\n return decks[which].enabled')
    once(' if(heldKeys.has(key))endChord(key);\n choose(which);',
         ' if(heldKeys.has(key))endChord(key);\n if(filmSplitKeyboard()&&which==="pyramid"){scene=which;updateMix();updateOverdubBalance();}\n else choose(which);')
    once('else if(!native&&decks[which].instrumentSource==="ai"&&!localKeysOnly&&!localAudioOverdubActive(which))',
         'else if(!native&&!localInstrumentAudible(which)&&decks[which].instrumentSource==="ai"&&!localKeysOnly&&!localAudioOverdubActive(which))')
    once('function filmPadDown(which,index,key,el){\n const parts=',
         'function filmPadDown(which,index,key,el){\n if(filmSplitKeyboard()){if(which==="pyramid")beginChord(which,index,key);else filmSplitNativeDown(index,key,el);return;}\n const parts=')
    once('  const chord=CHORD_LAYOUT[chordKey];\n  // Shortcuts select harmony;',
         '  const chord=CHORD_LAYOUT[chordKey];\n'
         '  if(filmSplitKeyboard()){\n'
         '   if(chord.which==="pyramid")beginChord("pyramid",chord.index,"key:"+chordKey);\n'
         '   else filmSplitNativeDown(chord.index,"key-lane:"+chordKey);\n'
         '   return;\n  }\n  // Shortcuts select harmony;')
    once('e.preventDefault();beginNote(NOTE_LAYOUT[e.key.toLowerCase()],"key-note:"+e.key.toLowerCase());',
         'e.preventDefault();if(filmSplitKeyboard())scene="pyramid";beginNote(NOTE_LAYOUT[e.key.toLowerCase()],"key-note:"+e.key.toLowerCase());')
    once('window.addEventListener("blur",()=>{releaseAllChords();releaseAllDrumPads();});',
         'window.addEventListener("blur",()=>{releaseAllChords();releaseAllDrumPads();for(const key of [...laneChordHeld.keys()])endLaneHarmony(key);});')
    once('if(document.hidden){releaseAllChords();releaseAllDrumPads();}',
         'if(document.hidden){releaseAllChords();releaseAllDrumPads();for(const key of [...laneChordHeld.keys()])endLaneHarmony(key);}')
    once('function filmPadUp(key,el){',
         """function filmSplitNativeDown(index,key,pad=null){
 if(!filmSplitKeyboard())return;
 if(!aiNativeReady)return warn(Error("Enable Magenta and choose its model first."));
 if(nativeTakeArming)return;
 const parts=activeNativeLane?.split(":");
 const lane=nativeTake||activeChordLane||(parts?{which:parts[0],role:parts[1]}:{which:"pyramid",role:"chords"});
 beginLaneHarmony(lane.which,lane.role,"pyramid",index,key,pad);
 window.SuzyVoiceInstrument?.showNativeChord(index);
}
function filmPadUp(key,el){""")
    once('   if(!aiNativeReady)return;\n   // Harmony override prevents',
         '   if(!aiNativeReady||laneChordOwner!==key)return;\n   // Harmony override prevents')
    # Per-lane click targets must use the same harmony as the AI keys.
    once(' const livePalette=window.SuzyVoiceInstrument?.nativePalette(harmony);',
         ' if(filmSplitKeyboard())harmony="pyramid";\n const livePalette=window.SuzyVoiceInstrument?.nativePalette(harmony);')
    return scripts


def _trace_hooks(scripts):
    """Observe existing engine paths without changing their routing."""
    def once(old, new):
        nonlocal scripts
        if scripts.count(old) != 1:
            raise ValueError("Performance trace anchor changed: " + old[:80])
        scripts = scripts.replace(old, new, 1)

    once('async function aiFetch(action,data={}){',
         'async function aiFetch(action,data={},source="other"){\n'
         ' const trace=window.SuzyTrace;\n'
         ' const request=trace?.request(action,data,source);\n try{')
    once(' if(!response.ok||result.error)throw Error(result.error||"MRT2 native host unavailable");\n return result;\n}',
         ' trace?.response(request,action,response.status??(response.ok?200:0),result);\n'
         ' if(!response.ok||result.error)throw Error(result.error||"MRT2 native host unavailable");\n'
         ' return result;\n }catch(error){trace?.failure(request,action);throw error;}\n}')
    once('const s=await r.json();aiDisplay(s);',
         'const s=await r.json();window.SuzyTrace?.host(s);aiDisplay(s);')
    once('const h={which,index,voices,start,instrument,native,event:null,liveChord:(liveBank||SCENES[which]).names[index]};heldKeys.set(key,h);',
         'const h={which,index,voices,start,instrument,native,event:null,liveChord:(liveBank||SCENES[which]).names[index]};heldKeys.set(key,h);\n'
         ' window.SuzyTrace?.event("local-chord",{key,which,index,chord:h.liveChord,notes,localVoices:voices.length,native,instrument,transpose:decks[which].transpose});')
    once(' heldKeys.delete(key);\n const now=ctx?.currentTime??0;',
         ' heldKeys.delete(key);\n window.SuzyTrace?.event("local-release",{key,which:h.which,index:h.index,native:h.native});\n const now=ctx?.currentTime??0;')
    once('const h={voice,midi:playedMidi,scene,start,instrument,native,event:null};heldNotes.set(key,h);',
         'const h={voice,midi:playedMidi,scene,start,instrument,native,event:null};heldNotes.set(key,h);\n'
         ' window.SuzyTrace?.event("local-note",{key,note:playedMidi,localVoices:voice?1:0,native,instrument});')
    once('laneChordHeld.set(key,take);laneChordOwner=key;',
         'laneChordHeld.set(key,take);laneChordOwner=key;\n'
         ' window.SuzyTrace?.event("native-lane",{key,which,role,harmony,index,chord:liveChord,notes:(livePalette||SCENES[harmony]).notes[index]});')
    once(' held.down=false;laneChordHeld.delete(key);',
         ' window.SuzyTrace?.event("native-release",{key,which:held.which,role:held.role,index:held.index,started:held.started});\n held.down=false;laneChordHeld.delete(key);')
    once('await aiFetch("chord",bassOctave?{index,harmony:soundBank,legato:true,octave:bassOctave}:\n     {index,harmony:soundBank,legato:true});',
         'await aiFetch("chord",bassOctave?{index,harmony:soundBank,legato:true,octave:bassOctave}:\n     {index,harmony:soundBank,legato:true},"native-lane:"+key);')
    once('await aiFetch("chord",liveBank?{index,legato,harmony:liveBank.id}:legato?{index,legato:true,harmony:which==="pyramid"?"sketch":"fishes"}:\n      {index,harmony:which==="pyramid"?"sketch":"fishes"});',
         'await aiFetch("chord",liveBank?{index,legato,harmony:liveBank.id}:legato?{index,legato:true,harmony:which==="pyramid"?"sketch":"fishes"}:\n      {index,harmony:which==="pyramid"?"sketch":"fishes"},loopEvent?"scheduled-loop":"ordinary-ai-chord");')
    once('aiChordOwner={token,which,loopEvent};',
         'aiChordOwner={token,which,loopEvent};\n window.SuzyTrace?.event("ai-chord-queued",{which,index,source:loopEvent?"scheduled-loop":"ordinary-ai-chord"});')
    once('await aiFetch("note",{note:voice.note});',
         'await aiFetch("note",{note:voice.note},"drum-pad:"+key);')
    once('await aiFetch(on?"note":"note-off",{note});',
         'await aiFetch(on?"note":"note-off",{note},"melody");')
    once('if(next!==null&&aiNativeReady)aiMelody(next,true);',
         'if(next!==null&&aiNativeReady){window.SuzyTrace?.event("voice-follow-note",{note:next});aiMelody(next,true);}')
    once('  const chord=CHORD_LAYOUT[chordKey];\n  if(filmSplitKeyboard()){',
         '  const chord=CHORD_LAYOUT[chordKey];\n  window.SuzyTrace?.event("key-down",{key:chordKey,which:chord.which,index:chord.index,split:filmSplitKeyboard()});\n  if(filmSplitKeyboard()){')
    once('  if(laneChordHeld.has("key-lane:"+chordKey))endLaneHarmony("key-lane:"+chordKey);',
         '  window.SuzyTrace?.event("key-up",{key:chordKey,split:filmSplitKeyboard()});\n  if(laneChordHeld.has("key-lane:"+chordKey))endLaneHarmony("key-lane:"+chordKey);')
    once('function warn(e){$("warning").textContent=e?.message||String(e);}',
         'function warn(e){$("warning").textContent=e?.message||String(e);window.SuzyTrace?.event("warning",{category:"engine-warning"});}')
    return scripts


def _linked_harmony_hooks(scripts):
    # In linked mode every live chord entry point shares the current
    # palette. Do not reinterpret already recorded indexed MIDI events.
    def once(old, new):
        nonlocal scripts
        if scripts.count(old) != 1:
            raise ValueError("Linked harmony anchor changed: " + old[:80])
        scripts = scripts.replace(old, new, 1)
    once('function filmPadDown(which,index,key,el){\n if(filmSplitKeyboard())',
         'function filmPadDown(which,index,key,el){\n if(window.SuzyVoiceInstrument?.linkedEnabled?.()){filmLinkedChordDown(index,key,el);return;}\n if(filmSplitKeyboard())')
    once('  if(filmSplitKeyboard()){\n   if(chord.which==="pyramid")',
         '  if(window.SuzyVoiceInstrument?.linkedEnabled?.()){filmLinkedChordDown(chord.index,"key-lane:"+chordKey);return;}\n  if(filmSplitKeyboard()){\n   if(chord.which==="pyramid")')
    once('function filmSplitNativeDown(index,key,pad=null){',
         """function filmLinkedChordDown(index,key,pad=null){
 if(!window.SuzyVoiceInstrument?.linkedEnabled?.())return;
 if(recording?.kind==="chords"||audioPrint){warn(Error("Finish the local MIDI/audio take before playing linked Magenta chords."));return;}
 if(!aiNativeReady||!ctx||!stageStarted){warn(Error("Start rhythm and enable Magenta before playing linked chords."));return;}
 if(nativeTakeArming)return;
 const parts=activeNativeLane?.split(":");
 const lane=nativeTake||activeChordLane||(parts?{which:parts[0],role:parts[1]}:{which:"pyramid",role:"chords"});
 beginLaneHarmony(lane.which,lane.role,"pyramid",index,key,pad);
}
function filmSplitNativeDown(index,key,pad=null){""")
    # Move the voice update after the native readiness checks, and normalize
    # legacy lane pads before resolving either the voice or native bank.
    once(' if(window.SuzyVoiceInstrument?.useChord(harmony,index,true))return;\n if(!ctx||!stageStarted)',
         ' const linked=window.SuzyVoiceInstrument?.linkedEnabled?.()===true;\n'
         ' if(!linked&&window.SuzyVoiceInstrument?.useChord(harmony,index,true))return;\n'
         ' if(!ctx||!stageStarted)')
    once(' if(filmSplitKeyboard())harmony="pyramid";\n const livePalette=',
         ' if(linked&&(recording?.kind==="chords"||audioPrint||nativeTakeArming))return warn(Error("Finish preparing or recording the other take before playing linked harmony."));\n'
         ' if(filmSplitKeyboard()||linked)harmony="pyramid";\n'
         ' if(linked)window.SuzyVoiceInstrument.useChord(harmony,index,true);\n'
         ' const livePalette=')
    once(' laneChordHeld.set(key,take);laneChordOwner=key;',
         ' laneChordHeld.set(key,take);laneChordOwner=key;\n'
         ' if(linked)window.SuzyVoiceInstrument.linkPending(key,liveChord,(livePalette||SCENES[harmony]).notes[index]);')
    once('   await aiFetch("chord",bassOctave?{index,harmony:soundBank,legato:true,octave:bassOctave}:\n     {index,harmony:soundBank,legato:true},"native-lane:"+key);',
         '   const result=await aiFetch("chord",bassOctave?{index,harmony:soundBank,legato:true,octave:bassOctave}:\n     {index,harmony:soundBank,legato:true},"native-lane:"+key);\n'
         '   if(linked&&laneChordOwner===key)window.SuzyVoiceInstrument.linkAck(key,result?.held_notes,bassOctave);')
    once('  await aiCommandQueue;\n })().catch(warn);\n tell("✦ "+nativeLaneLabel(which,role)',
         '  await aiCommandQueue;\n })().catch(error=>{if(linked)window.SuzyVoiceInstrument.linkError(key);warn(error);});\n tell("✦ "+nativeLaneLabel(which,role)')
    return scripts


def _composition_panel(sketch):
    bank = "sketch" if sketch else "accelerando"
    return """<section id="toastComposition" data-bank="%s" aria-label="Composition workspace">
<div class="composition-heading"><h3>SONG / SCENES</h3><output id="compositionStatus" role="status">Capture your mix, change it, capture another. Recall without deleting loops.</output></div>
<div class="composition-controls"><label>Section <input id="compositionName" maxlength="40" value="Intro"></label>
<button id="compositionSave" type="button">+ SAVE SCENE</button><button id="compositionNext" type="button">NEXT SCENE</button>
<button id="compositionExport" type="button">EXPORT CUES</button></div>
<div id="compositionScenes" aria-label="Ordered saved scenes"></div>
<div class="composition-controls"><label>Direction <select id="compositionIntent"><option value="contrast">Contrast</option><option value="space">Space</option><option value="energy">Energy</option><option value="resolve">Resolve</option></select></label>
<button id="compositionIdea" type="button">IDEA</button><button id="compositionAI" type="button">ASK LOCAL AI</button>
<output id="compositionSuggestion" role="status">Suggestions only · you choose what to play.</output></div>
<small>Scene recall changes layer mute/level and rhythm level, not pitch, tempo or the recorded audio. New layers are muted in earlier scenes. Export cues for video editing; audio remains in TOAST.</small>
</section>""" % bank


def _live_rhythm(scripts):
    # Film-only changes to the existing scheduler. Recorded PCM stays at
    # its original rate, and rhythm speed is separate from master BPM.
    scripts = scripts.replace('house:"Electro house · four-on-the-floor"});',
        'house:"Electro house · four-on-the-floor",techno:"Warehouse techno",electro:"Electro / syncopation",garage:"UK garage / shuffle",jungle:"Jungle / broken beat"});', 1)
    anchor = '}else if(drumStyle==="drive"){'
    patterns = """}else if(["techno","electro","garage","jungle"].includes(drumStyle)&&drumMeter==="4/4"){
  const s=beat%8;
  if(drumStyle==="techno"){kick=s%2===0;snare=s===2||s===6;hat=s%2===1;}
  if(drumStyle==="electro"){kick=[0,3,5].includes(s);snare=[2,6].includes(s);hat=[1,3,5,7].includes(s);}
  if(drumStyle==="garage"){kick=[0,3,4,7].includes(s);snare=[2,6].includes(s);hat=[1,5,7].includes(s);}
  if(drumStyle==="jungle"){kick=[0,3,5,7].includes(s);snare=[2,4,6].includes(s);hat=s%2===1;}
 }else if(drumStyle==="drive"){"""
    if scripts.count(anchor) != 1:
        raise ValueError("Rhythm pattern anchor changed")
    scripts = scripts.replace(anchor, patterns, 1)
    scripts = scripts.replace('function pulse(time,count){', 'function pulse(time,count,beatInterval=tickSeconds()){', 1)
    scripts = scripts.replace('const at=time+tickSeconds()*fraction;', 'const at=time+beatInterval*fraction;', 1)
    scripts = scripts.replace('const kinetic=drumStyle==="drive"||drumStyle==="frame"||drumStyle==="house";',
        'const kinetic=["drive","frame","house","techno","electro","garage","jungle"].includes(drumStyle);', 1)
    scheduler_anchor = 'function schedule(time,count){'
    scheduler = """
let filmBeatPhase=0,filmBeatIndex=0,filmLastMasterTick=null;
function filmLivePulse(time,count){
 const interval=tickSeconds();
 const speed=clamp(Number($("filmBeatSpeed").value)/100,.5,2);
 if(filmLastMasterTick===null||count!==filmLastMasterTick+1){
  filmBeatPhase=0;filmBeatIndex=count;
 }
 filmLastMasterTick=count;
 while(filmBeatPhase<speed-1e-9){
  pulse(time+interval*filmBeatPhase/speed,filmBeatIndex++,interval/speed);
  filmBeatPhase+=1;
 }
 filmBeatPhase-=speed;
}
"""
    if scripts.count(scheduler_anchor) != 1 or scripts.count(' pulse(time,count);') != 1:
        raise ValueError("Rhythm scheduler anchor changed")
    scripts = scripts.replace(scheduler_anchor, scheduler + scheduler_anchor, 1)
    scripts = scripts.replace(' pulse(time,count);',' filmLivePulse(time,count);',1)
    guard = 'recording||nativeTake||nativeTakeArming||audioPrint||vocalArming||setRecorder||hasAudioLoops()||[...Object.values(decks),drumDeck].some(d=>d.layers.some(l=>l.nativeLive))'
    scripts = scripts.replace('if(recording||hasAudioLoops()){','if('+guard+'){',1)
    scripts = scripts.replace(' if(pendingBpm===null)return;\n bpm=pendingBpm;',
        ' if(pendingBpm===null)return;\n if('+guard+'){pendingBpm=null;$("tempo").value=String(bpm);$("tempoValue").textContent=bpm+" BPM";return;}\n bpm=pendingBpm;',1)
    return scripts


def _lane(lane, name, role, prompt=None):
    # Remove static sales/rehearsal copy, not any live status or clip rows.
    lane, _ = _take(lane, "div", "tiny", "class")
    begin = lane.find("<h3>")
    if begin == -1:  # The native drum lane has no heading in Futureproof.
        begin = finish = lane.index(">") + 1
    else:
        finish = lane.index("</h3>", begin) + len("</h3>")
    select = ('<button type="button" class="film-select" data-film-select="' +
              role + '" aria-pressed="false">USE SOUND</button>') if role else ""
    lane = lane[:begin] + '<div class="film-lane-name"><h3>' + name + '</h3>' + select + '</div>' + lane[finish:]
    if role:
        which, instrument = role.split(":")
        lane = lane.replace("● RECORD PIANO TAKE", "● RECORD FM KEYS").replace(
            "● RECORD VIOLIN TAKE", "● RECORD SUPERSAW").replace(
            "● RECORD CELLO TAKE", "● RECORD SUB BASS").replace(
            "● RECORD GLASS TAKE", "● RECORD PIXEL GLASS").replace(
            "● RECORD AI DRUM TAKE", "● RECORD AI BEAT")
        lane, keys = _take(lane, "div", "nativeChords-" + which + "-" + instrument)
        close = "</section>" if lane.rstrip().endswith("</section>") else "</div>"
        index = lane.rfind(close)
        prompt_box = ('<div class="film-prompt"><label for="' +
                      prompt.split('id="', 1)[1].split('"', 1)[0] +
                      '">INSTRUMENT PROMPT</label>' + prompt +
                      '<button type="button" data-film-apply>APPLY EDITED BANK</button>'
                      '<small>Apply between takes, after exporting native loops.</small></div>') if prompt else ""
        lane, buttons = _take(lane, "div", "lane-buttons", "class")
        index = lane.rfind(close)
        lane = lane[:index] + prompt_box + buttons + '<details class="film-chords"><summary>CHORD PADS</summary>' + keys + '</details>' + lane[index:]
    return lane


_STYLE = """
/* Performance view only. No placeholder waveforms or synthetic status. */
.film-performance #filmVoice{border:1px solid #a98cb6;border-radius:9px;background:#32283b;padding:9px;margin:7px 0}
.film-performance #filmVoice .instrument-lane{padding:6px;background:transparent;border:0;margin:0}
.film-performance #filmVoice .film-lane-name h3{font:850 14px ui-monospace,monospace;color:var(--mint)}
.film-performance #filmVoice #vocalRecordPyramid{background:var(--mint);color:#18352b;font-size:14px;padding:9px 15px}
.film-performance #filmVoice .monitor-controls,.film-performance .film-vocoder{display:flex;flex-wrap:wrap;align-items:center;gap:7px 10px;font-size:11px}
.film-performance .film-vocoder label,.film-performance #filmVoice .monitor-controls label{display:grid;gap:3px;font:700 10px ui-monospace,monospace}
.film-performance .film-split-keys{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;flex-basis:100%;font:700 11px ui-monospace,monospace;color:var(--mint)}
.film-performance .film-split-keys[hidden]{display:none}
.film-performance #filmSplitAIPads{display:flex;flex-wrap:wrap;gap:5px}
.film-performance #filmSplitAIPads button{min-height:36px;background:#29443d;color:#d2ffed}
.film-performance #filmSplitAIPads button.on{background:#fff0ad;color:#413622}
.film-performance .film-trace{margin:8px 0;padding:8px;border:1px solid #6c6577;border-radius:8px;font:11px ui-monospace,monospace}
.film-performance .film-trace-controls{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}
.film-performance #traceRecent{max-height:180px;overflow:auto;white-space:pre-wrap;font-size:10px}
.film-performance .voice-keyboard{display:flex;align-items:center;gap:12px;flex-wrap:wrap;flex-basis:100%}
.film-performance .voice-keyboard strong{font-size:10px;color:var(--mint)}
.film-performance #voiceActiveChord{font-size:12px;color:var(--mint)}
.film-performance #voiceChoirSettings:not([hidden]){display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.film-performance #voiceChoirSettings[hidden]{display:none}
.film-performance #vocoderChords{display:flex;gap:5px;flex-wrap:wrap}
.film-performance #vocoderChords button{min-height:42px;min-width:92px}
.film-performance #vocoderChords button[aria-pressed=true]{background:var(--mint);color:#18352b}
.film-performance .film-vocoder small{flex-basis:100%;font-size:10px;color:var(--muted)}
.film-performance #vocoderStatus{font-size:11px;color:var(--mint)}
.film-performance #filmVoice .vocal-recorder-status{padding:5px;margin:5px 0;font-size:10px}
.film-performance #filmVoice .monitor-controls input[type=range]{width:92px}
.film-performance #filmVoice .monitor-controls>span{font-size:10px}
.film-performance #filmVoice details{margin-top:5px;font-size:11px}

.film-performance #toastComposition{border:1px solid #9c81ab;border-radius:10px;padding:10px;margin:8px 0;background:#302638}
.film-performance .composition-heading,.film-performance .composition-controls{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:5px 0}
.film-performance .composition-heading h3{font:850 13px ui-monospace,monospace;margin:0;color:var(--mint)}
.film-performance .composition-heading output,.film-performance #compositionSuggestion{font-size:12px;flex:1;min-width:160px}
.film-performance #compositionScenes{display:flex;gap:6px;flex-wrap:wrap}
.film-performance #compositionScenes button[aria-pressed=true]{background:var(--mint);color:#18352b}
.film-performance #compositionName{width:120px;background:#241c2c;color:#fff;border:1px solid #78607b;border-radius:5px;padding:5px}

.film-performance #filmMagentaPlayer{display:grid;grid-template-columns:minmax(0,1fr) minmax(180px,.7fr);gap:5px 12px;border:1px solid #8bbba7;border-radius:9px;padding:9px;margin:6px 0;background:#20332f}
.film-performance .film-player-heading{display:flex;align-items:center;gap:10px;flex-wrap:wrap;grid-column:1/-1}
.film-performance .film-player-heading h3{margin:0;color:var(--mint);font:850 13px ui-monospace,monospace}
.film-performance #filmMagentaPlayer .film-ai-primary{display:flex;align-items:center;gap:5px;flex-wrap:wrap;grid-column:auto;order:0}
.film-performance #filmMagentaPlayer #aiGoogleModel{background:var(--mint);color:#18352b}
.film-performance #filmMagentaPlayer .ai-faders{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0;margin:0}
.film-performance #filmMagentaPlayer .ai-faders small{display:none}
.film-performance #filmMagentaPlayer .ai-faders label{font-size:10px}
.film-performance .film-player-help,.film-performance .film-player-editor{grid-column:1/-1;font-size:11px;color:var(--muted)}
.film-performance .film-player-editor summary{cursor:pointer}
.film-performance #filmMagentaPlayer #aiModelHelp{font-size:11px;margin:0}
.film-performance #filmMixer{grid-template-columns:1fr!important}
@media(max-width:700px){.film-performance #filmMagentaPlayer{grid-template-columns:1fr}}

.film-performance .film-master-record{display:flex;flex:1;align-items:center;gap:8px;flex-wrap:wrap}
.film-performance .film-master-record label,.film-performance .film-rhythm label{display:grid;gap:3px;font:750 11px ui-monospace,monospace}
.film-performance #filmRecordLoop{background:#b5f1d6;color:#18352b;min-height:44px;font-size:15px;padding:9px 16px}
.film-performance #filmRecordLoop[data-recording="true"]{background:#ffc0b8;color:#402332}
.film-performance #filmRecordFeedback{font-size:11px;color:var(--muted)}
.film-performance .film-rhythm{display:flex;align-items:center;gap:9px;flex-wrap:wrap;padding:7px;border:1px solid #67536b;border-radius:8px;margin:7px 0}
.film-performance .film-rhythm .strip{min-width:140px;max-width:190px;padding:5px}
.film-performance .film-rhythm input[type=range]{display:block;width:100%;min-width:110px}
.film-performance .film-rhythm .film-control-bar{width:100%;margin:0;padding:4px 6px}
.film-performance .film-rhythm .strip small{display:none}
.film-performance .film-rhythm>small{font-size:10px}
.film-performance .film-play-pads .pads{grid-template-columns:repeat(4,minmax(0,1fr));margin:6px 0}
.film-performance .film-play-pads .pad{min-height:38px;height:42px;padding:4px;font-size:12px}
.film-performance .film-rack .film-prompt{grid-column:1/-1;display:grid;grid-template-columns:minmax(100px,1fr) minmax(0,5fr) auto;align-items:center;gap:5px;font-size:10px}
.film-performance .film-prompt textarea{width:100%;min-height:46px;max-height:100px;resize:vertical;font:11px/1.35 system-ui}
.film-performance .film-prompt small{grid-column:2/-1;font-size:10px}
.film-performance .film-local .instrument-tools,.film-performance .film-local .instrument-source{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:5px 0}
.film-performance .film-local .instrument-source small{font-size:10px}
@media(max-width:700px){.film-performance .film-rack .film-prompt{grid-template-columns:1fr}.film-performance .film-prompt small{grid-column:1}}
.film-performance main{max-width:1240px;padding:8px 14px 36px}
.film-performance header{min-height:0;padding:4px 0;gap:10px;margin-bottom:8px}
.film-performance header .brand{gap:8px}
.film-performance header .toaster{zoom:.57}
.film-performance header h1{font:900 25px/1.05 ui-monospace,monospace;letter-spacing:-.05em}
.film-performance header .tiny,.film-performance header p{font-size:10px;margin:2px 0}
.film-performance #pedalClock{min-height:58px;max-width:1220px}
.film-performance #pedalCueBig{font-size:23px;min-width:76px;padding:5px 9px}
.film-performance #filmLooper,.film-performance #filmMixer{border:1px solid #947595;border-radius:12px;padding:10px;background:#241e2d;margin:8px 0}
.film-performance .film-transport{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px}
.film-performance .film-transport h2{font:900 18px ui-monospace,monospace;color:var(--mint);margin-right:7px}
.film-performance .film-transport .strip{padding:3px 8px;min-width:118px;max-width:170px}
.film-performance .film-transport .strip small{display:none}
.film-performance .film-transport .strip input{margin:0}
.film-performance .film-memory-note{font-size:10px;color:var(--muted)}
.film-performance .film-native-status{display:flex;gap:10px;align-items:center;flex-wrap:wrap;font:700 11px ui-monospace,monospace;color:var(--mint);margin:0 0 8px}
.film-performance #filmMixerStatus{margin:0;font-size:11px}
.film-performance .film-rack{display:grid;gap:6px}
.film-performance .film-rack>.instrument-lane{display:grid;grid-template-columns:minmax(112px,145px) minmax(190px,auto) minmax(160px,1fr);align-items:center;gap:5px 9px;padding:7px 9px;margin:0;border-radius:8px;min-width:0;background:#292332}
.film-performance .film-rack>.instrument-lane:focus-within{border-color:var(--mint)}
.film-performance .film-rack h3{font:850 13px ui-monospace,monospace;color:#fff2e9;margin:0}
.film-performance .film-lane-name{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.film-performance .film-select[aria-pressed=true]{background:var(--mint);color:#18352b}
.film-performance #filmLooper button,.film-performance #filmMixer button{font-size:11px;min-height:31px;padding:5px 9px;border-radius:6px}
.film-performance .film-rack .lane-buttons{gap:5px;flex-wrap:wrap}
.film-performance .film-rack .lane-status{min-height:0;font-size:10px;line-height:1.3;overflow-wrap:anywhere}
.film-performance .film-rack .lane-clips{grid-column:1/-1;margin:0;gap:4px;min-width:0}
.film-performance .film-rack .lane-clips:has(> .subtle:only-child){margin:0;font-size:10px}
.film-performance .film-rack .lane-clips:has(> .subtle:only-child) .subtle{font-size:10px}
.film-performance #filmLooper #message{margin:0;min-height:0;color:var(--muted);font-size:10px}
.film-performance #filmLooper #warning:empty{display:none}
.film-performance #filmLooper #warning{margin:3px 0;color:#ffc5b3}
.film-performance #filmLooper .film-local #audioPrintStatus-pyramid{font-size:10px}
.film-performance .film-rack .film-chords{justify-self:start}
.film-performance .film-rack .clip{padding:4px 7px;gap:5px;border-radius:5px;background:#1e1925}
.film-performance .film-rack .clip>span:first-child{flex:1;min-width:130px}
.film-performance .film-rack .clip input[type=range]{width:74px}
.film-performance .film-rack .clip label{font-size:10px}
.film-performance .film-rack .clip button:disabled{opacity:.35}
.film-performance .film-rack .film-chords{grid-column:1/-1;font-size:10px}
.film-performance .film-chords>summary{cursor:pointer;color:var(--muted)}
.film-performance .film-rack>.instrument-lane>small{display:none}
.film-performance .film-rack .native-harmony-selector{padding:5px;margin:4px 0}
.film-performance .native-harmony-row[data-harmony=pyramid]{grid-template-columns:85px repeat(4,minmax(0,1fr))}
.film-performance .film-rack .native-harmony-label{display:none}
.film-performance .film-rack .drum-pads{grid-column:1/-1;margin:4px 0;gap:5px}
.film-performance .film-rack .drum-pad{min-height:35px}
.film-performance #nativeDrumLane>button,.film-performance #nativeDrumLane>label,.film-performance #nativeDrumSavedLevel{grid-column:1/-1}
.film-performance #nativeDrumLane>label,.film-performance #nativeDrumSavedLevel{font-size:10px}
.film-performance .film-local{padding:8px 0 0}
.film-performance .film-local h3,.film-performance .film-mrt2 h3{font:850 12px ui-monospace,monospace;color:var(--mint);margin:0 0 5px}
.film-performance .film-local .audio-loop-pedal{padding:6px;margin:5px 0}
.film-performance .film-local details,.film-performance .film-advanced{margin:6px 0;padding:6px 9px;border:1px solid #65556b;border-radius:8px}
.film-performance .film-advanced>summary,.film-performance .film-local summary{cursor:pointer;font:750 11px ui-monospace,monospace;color:var(--muted)}
.film-performance #filmMixer{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:8px}
.film-performance #filmMixer .instrument-mixer{grid-column:auto;padding:7px}
.film-performance #filmMixer .instrument-mixer-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-top:5px}
.film-performance #filmMixer .instrument-mix-channel{padding:5px;font-size:10px}
.film-performance #filmMixer .instrument-mix-channel strong{font-size:10px}
.film-performance .film-mrt2 .ai-faders{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:6px}
.film-performance .film-mrt2 .ai-faders small{display:none}
.film-performance .film-mrt2 .ai-faders label{font-size:11px}
.film-performance #classicDecks #decks{grid-template-columns:1fr}
.film-performance #select-pyramid[hidden]{display:none!important}
.film-performance #message,.film-performance #warning{font-size:11px}
.film-performance .film-control-bar,.film-performance .film-tools,.film-performance .film-record-small{font-size:11px}
@media(max-width:800px){
 .film-performance #filmMixer{grid-template-columns:1fr}
 .film-performance .film-rack>.instrument-lane{grid-template-columns:minmax(100px,1fr) minmax(130px,2fr)}
 .film-performance .film-rack .lane-status,.film-performance .film-rack .lane-clips:has(> .subtle:only-child){grid-column:1/-1}
}
"""
