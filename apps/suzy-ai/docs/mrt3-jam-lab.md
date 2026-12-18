# [TOAST] JAM LAB — local accompaniment

MRT3 Base generated a separate percussion stem successfully on Suzy's 8 GB
Apple Silicon Mac on December 12, 2026. This is a first offline audition,
not a real-time performance certification.

## Start the deck

Save and export live TOAST loops before stopping the native stage (Ctrl-C
in its Terminal). Close Logic, Jam, Collider and any other model hosts.
From the current monorepo:

    cd ~/Projects/suzyeastonca/apps/suzy-ai
    python3 -m suzy_ai.music.mrt3_stage

Open http://127.0.0.1:7346/toaster/mrt3 in Chrome.

The browser is a separate TOAST mode and does not start MRT2. The local
server uses the already-installed .venv-mrt3, checks the official v3 assets,
and accepts at most eight seconds of audio per generation. Local loops can
be up to ten seconds; for longer clocks, only the first eight seconds are
sent to MRT3, and its response is aligned at the start of the full cycle. It declines
to start inference while the standard native TOAST port 7345 is occupied.
This is not a complete process scan; the user must close other models.
Keep Activity Monitor open and cancel if memory pressure remains high.

1. Enable voice, use headphones, and choose a first loop length (any whole second from 2 through 10 seconds).
   RECORD FIRST LOOP captures your processed voice and establishes the clock.
   TRY BASS RIFF, LOAD AUDIO and RECORD DRY PHRASE are optional alternatives.
2. Overdub more human layers; change voice sound, harmony and chords freely.
3. Choose what MRT3 listens to: unmuted human layers, the audible mix, or
   the latest human take, or a named recorded take. Pick an instrument and
   direction, acknowledge memory risk,
   and generate.
4. Keep looping while it renders. Every AI response becomes an independent
   mixer channel, layered with earlier takes. Mute or solo tracks to change
   directions; remove a track only if you no longer want it.
5. Export the mix and favourite individual WAVs before refreshing, resetting
   or leaving. Exit the lab before restarting native TOAST.

The browser resamples short inputs to 48 kHz PCM and keeps all audio in
session memory. Server-side processing uses a temporary directory and the
official local MRT3 CLI, with a ten-minute timeout and one render at a time.
There is no cloud generation or automatic download. Cancel requests stop
the child process; terminal diagnostics remain the source of detailed errors.

## QA

    python3 -m unittest -v tests.test_mrt3_lab tests.test_mrt3_stage

These tests use a simulated subprocess and local HTTP server. They do not
verify microphone permission, browser playback, actual generated audio,
real-time operation or memory safety on the Mac. Test these on the actual
device; don't use this lab during a live set.

## Vocal loop station

ENABLE VOICE and allow microphone access. Headphone monitor is off by default;
turn it on at low volume only with headphones. Select dry or four-voice choir. In CHORD PADS mode, twelve latched chord voicings are
available on Z/X/C/V, A/S/D/F and Q/W/E/R or the clickable pads.
Adjust wet mix and natural lead while singing.

RECORD FIRST LOOP counts in with four audible and visible beats, captures a processed mono voice
take, sets the master duration and starts playback. OVERDUB VOICE arms at
a future cycle with a complete four-beat count-in; repeat for up to eight human layers with independent gain,
mute, WAV export and removal. Optional imported/dry audio is added as another
human layer once the clock exists; the dry recorder pauses playback and
releases the vocal monitor. Resume with PLAY MIX and ENABLE VOICE as needed.

The master duration is fixed for the session; longer clips and AI responses
are trimmed for synced mix playback, shorter ones padded. Individual WAVs
retain their original length. AI requests snapshot a single cycle at request
time, not continuous live streaming. Up to eight independent AI audio layers
play together, phase-aligned to the human mix; each has a fader, mute, solo,
WAV and remove. Generate does not stop playback, release
the voice monitor, or clear vocal loops. Rendering alongside browser DSP is
experimental on 8 GB hardware; if audio stutters or memory pressure rises,
stop/cancel the render. Only one MRT3 subprocess runs at a time.

NEW JAM explicitly resets the session after confirmation. All layers are
in-memory, not durable across reloads, so export first.

No extra neural model is loaded; the choir uses the pre-existing
TOAST DSP. Chrome microphone, audible harmony, latency, Scarlett/direct-monitor
routing and actual overdub alignment still need actual Mac listening tests.

## Stage console and monitor diagnosis

Transport and voice instrument are at the top; OPTIONAL AUDIO makes a raw dry
phrase (two through ten seconds), and RECORD FIRST LOOP / OVERDUB VOICE captures
processed vocal layers. Only the latter uses the choir.
The selected mic/interface applies to both paths; enabling voice reveals
available input labels. Switching input releases the previous stream and
turns monitoring off until explicitly enabled again.

Input trim is adjustable from 0 to +30 dB (default +18); FX output passes
through a compressor before capture. The headphone monitor starts muted
and has independent level and a processed/dry diagnostic selector. The
three live meters measure raw input, processed FX and actual headphone
monitor bus separately. Use headphones at low volume. If raw input nearly
silent while singing, check Scarlett input gain and selected mic; if the
monitor bus has signal but headphones are silent, check macOS Sound Output
and physical headphone routing. Dry test changes only what you hear, not
what the vocal loop captures. No new inference model is involved.

## Vocal space / reverb

The voice instrument has an independent 0–70% reverb amount (default 28%)
and eight original mono impulse-response spaces, from close booth to
a 5.2-second frozen vault. Adjustable pre-delay is available (preset, 0,
20, 50 or 90 ms). They are created locally in memory using a single Web Audio
convolver; no model or downloaded impulse response is involved. The reverb
blends with the choir/dry voice before compression and the FX meter,
so both headphone FX monitoring and new vocal takes hear the same space.
Dry input test bypasses all voice effects, including reverb. Existing loops
are unchanged; reverb is printed into a take, and tails beyond the loop
boundary are not captured. Use a longer first loop or leave breathing room
before the boundary for a long decay. Start monitoring at low level with
headphones; audition reverbs alongside MRT3 on the 8 GB Mac.
## Suspended Chamber — expanded harmony

The JAM LAB voice selector is focused on the four-voice choir and dry voice.
Noir jazz and the 16-band vocoder are not exposed in this deck. The shared
TOAST DSP is not removed or modified; other modes can still use it.

The original four pads and their MIDI voicings are preserved. Three rows
provide four-voice colour in the A-major / F-sharp-minor tonal space:

| Keys | Home / float / turn |
| --- | --- |
| Z X C V | F#m7, Amaj7, Dmaj7, E6 |
| A S D F | F#m9 (no 5), Aadd9, Dmaj9 (no 5), Esus4(add9) |
| Q W E R | Bm7/F#, Dmaj7(#11, no 5), Dm(add9)/F, C#7/E# |

The fifth is omitted on the extended ninth and sharp-eleventh voicings to
fit the four available choir voices. The bass can supply the root or fifth.
The borrowed minor-IV chord adds F natural; C#7 uses E# (MIDI F) for a
leading tone toward F# minor. Try Z-S-D-F for an open cycle, C-E-X for
modal mixture, or Q-W-R-A for a minor-centred tension and release.
These are original harmonic recipes, not transcriptions of an existing song.
Pads show their exact note spelling; pitch register still follows the voice
using the existing close-register algorithm. Existing loops remain unchanged
and preserve whichever chords were performed into them.

Musical context: Imogen Heap described improvising with a MIDI-controlled
harmonizer in her 2005 Aurgasm interview
(https://aurgasm.us/2005/10/aurgasm-interview-imogen-heap/).
For modal-mixture and secondary-dominant theory see Music Theory for the
21st-Century Classroom (https://musictheory.pugetsound.edu/mt21c/ModeMixtureSection.html
and https://musictheory.pugetsound.edu/mt21c/SecondaryDominantsInMajorAndMinor.html).

Two additional AI direction presets, GLASS PULSE and SUB CURRENT, suggest sparse
electronic rhythms and bass textures without asking the model to mimic an artist.
Treat the prompt as a direction, not guaranteed instrumentation or tempo.

## Live loop mixer

The transport and mixer sit together above the voice instrument; they stay
visible on larger desktop screens. Every new layer creates its own named
channel with a waveform, live volume fader, mute, solo, WAV and remove.
Every Magenta response has its own strip; optional imported audio has a fixed strip. Scroll
horizontally if the tracks do not all fit. CLEAR SOLO restores the mix;
SOLO toggles each channel independently, so you can audition any combination.
Muting a soloed track still silences it. Removing a soloed track removes only
that track from the solo group.
The master fader controls loop playback, audible-mix AI input and exported
mix; the live microphone monitor remains independent. Human-only and latest
take AI inputs have their existing semantics. No audio is destructively merged.
The top OVERDUB button mirrors the voice recorder, so you can record while
working with the mixer. All channel gains update without restarting the clock.

### Count-in

The voice recorder schedules four short clicks at audio-clock times leading
into the first capture or a later loop boundary. The 2–10-second
loop choices use a 120 BPM beat grid; imported phrases use a beat grid fitted
to their actual duration (not automatic beat detection). The top dock
shows WAIT, 1/4 through 4/4, then REC. Count-in clicks are on by default
and can be disabled independently of the visual cue. They bypass the
recording graph and mix export; use headphones to prevent acoustic bleed.
Cancelling a vocal take cancels scheduled clicks. This is a count-in, not
a continuously running metronome. Optional dry recording remains separate.


### Harmony key, pitch and new directions

Harmony key transposes the entire chamber pad palette for future vocal
performance; previously recorded audio is not rewritten. The mixer Pitch
selector on every human, imported and AI track shifts that take up or down
by up to twelve semitones, preserving its duration and loop clock. Return
to zero to recover the original recording exactly. The active pitch is
used in playback, AI listening snapshots and WAV exports. This lightweight
local granular process is experimental: large shifts can alter timbre,
transients and vocal formants. It does not detect a take's key or perform
automatic reharmonization.

Choosing an AI role loads its own sound-direction default or your last
edited direction for that role. BROKEN HALO, GLASS ORBIT and CLUB AFTERIMAGE
offer broken electronic beats, crystalline synth textures and spacious
club bass/percussion. Prompts are creative suggestions, not guarantees.

## Arrangement / promo editor

Use **ARRANGEMENT** after recording human or AI takes in **LIVE JAM**.
Switching tabs stops the live transport and releases the microphone so the
arrangement can play independently. Return to Live Jam to make more takes;
the timeline remains in memory. Each take is available on its own lane:

- Drag a take label onto a cycle or click an empty cell to place a clip.
- Drag a placed clip along its lane to move it. Select a clip to enter its
  start (one-based cycle) and repeat count, apply, duplicate or remove.
- Set the total number of cycles (including intentional silence), up to
  120 seconds and 64 cycles, with at most 128 clips. Same-lane overlaps
  are rejected; different lanes may play simultaneously.
- Click a ruler cycle to set the preview start. Preview and export use
  the same sample-clock renderer, current mixer gains, mute and pitch.
  Live Solo is ignored so auditioning does not accidentally omit tracks.
  Return to Live Jam to adjust the mixer. Playback is stopped while editing.
- **EXPORT WAV** creates a stereo 48 kHz PCM song from beginning to end,
  not just one loop. Very short edge ramps reduce clicks; the result is
  attenuated only if needed to keep sample peaks at or below −1 dBFS.
- **EXPORT TIMING JSON** records sample rate, master cycle frames, total
  frames, duration, and each clip's frame/second offset, length, repeat
  count and track settings, plus the visual track and effective scene per cycle.
  It is a cue sheet, not a video file or a self-contained project.

No new model or cloud service is involved. Arrangement references active
takes: deleting a take removes its placements, and New Jam/refresh clears
the active timeline. Save a named bank to retain the arrangement. This is
a bounded cycle-based editor, not an arbitrary beat-level DAW. Test actual
Chrome drag/drop, audio output and memory on the Mac.


## AI audio quality / click diagnosis

The browser checks each newly decoded Magenta response before adding it to
the mixer. An offline stereo-linked de-click pass looks for isolated
sub-millisecond impulses with unusually large sample differences and a rapid
polarity reversal relative to adjacent audio. Only detected regions are
interpolated; no blanket low-pass filter or compressor is applied to the
take. The current clean take is used for live playback, AI listening
snapshots, pitch shifts, and arrangement export. The original response
remains in memory. **CLEAN ON / RAW** on each AI mixer strip compares the
cleaned and original versions at the selected pitch (zero pitch to hear or
export the original). The caption reports repair count; the control tooltip
also reports original near-full-scale sample count, which alone does not
prove clipping. The detector is conservative but may occasionally mistake a
sharp intentional transient for a click; bypass it if the musical attack is
affected. It cannot reconstruct sustained clipping or other model distortion.

Live cycle playback and both mix renderers use the same short edge fades.
The live mixer reserves 1 dB of sample-peak headroom; rendered mixes are
attenuated only above −1 dBFS, without making quiet takes louder or changing
relative track gains. This is sample-peak protection, not true-peak mastering.
Capture and original AI sample buffers are not overwritten. To isolate a
remaining defect, solo the generated take, compare CLEAN and RAW at zero
pitch, export its individual WAV, and compare with the arrangement WAV.


## Chamber orchestra / electronic score

The single-instrument menu now defaults to chamber strings and offers solo
violin, viola, cello, contrabass, woodwinds, horn, harp/celesta, felt piano,
harmonic synthesizer, orchestral timpani, cinematic percussion and industrial
pulse. These are editable prompt profiles, **not new model roles or guaranteed
isolated stems**. The network request still uses one of MRT3's seven supported
role strings. Each profile remembers its own draft and labels its resulting
AI take independently in the mixer and arrangement. Mixed ensembles remain
available for deliberate experimentation, not as the default.

For counterpoint, select a particular recorded take under Listen to which
phrase. This feeds its current audio (including pitch and AI de-click settings)
directly to MRT3 at its recorded level, independently of solo/mute/fader
audition settings. The human-only and current audible mix modes remain.
Single-instrument prompts ask for clear instrumentation and dynamic contrast;
MRT3 can still produce unexpected instrumentation or a soft drum response.

Try a score starting with sustained human choir and low cello, introducing
solo violin, bell-like harp and sparse triadic piano, and reserving timpani or
industrial impacts for the climax. LAKE OF GLASS, BELL & SILENCE, and EARTH
PULSE are original prompt recipes for those directions. Use arrangement clips
to let instruments enter and leave; local cycles can now be 2–10 seconds. MRT3 retains its existing eight-second
input guard: for 9–10 second clocks it listens to the first eight seconds,
and its response is placed at the beginning with the remaining time silent
on that AI layer. Human/audio/video loops keep their complete duration.
Longer music is structured in Arrangement (up to 120 seconds).

## MIDI notes harmonizer

The live four-voice choir is a pitch-following granular harmonizer, not the
16-band synth-carrier vocoder. It uses the actual microphone signal and chord
pitch targets; no voice model or additional synth audio is needed. Imogen
Heap described using a keyboard-connected MIDI harmonizer for the voice
harmonies in her 2005 Aurgasm interview
(https://aurgasm.us/2005/10/aurgasm-interview-imogen-heap/).
This is an original implementation of that performance concept, not the same
commercial device, formant algorithm or exact recorded sound.

Connect a USB MIDI keyboard (such as a Keystation), enable Voice with
headphones, click ENABLE MIDI KEYS and allow normal MIDI access in Chrome
on localhost. Select the keyboard in the menu. Play up to four in-range
notes (MIDI 36–96); the four most recently pressed held notes are sent in
their actual played register. Key releases latch the last played chord until
a new note-on, a pad, USE PADS, or MIDI panic. Pad register separately offers
near-sung-pitch or exact-pad voicing. Existing chord pads and their shortcuts still work in CHORD PADS mode. Note-on velocity-zero acts as note-off; all-notes-off resets to pads.
No SysEx, MIDI output, or cloud service. Actual hardware and browser permission
behaviour still require Mac QA; supported pitch ratios may omit far-out notes.

For the musical direction, the composer Felix Rösch describes his original
work *On an Evening, At the Lake* as a piece for strings and synthesizer
(https://www.youtube.com/watch?v=Eq7tYKTJkhI). The Arvo Pärt Centre describes
tintinnabuli as a relationship between a melodic line and triadic line,
with economical material and silence
(https://www.arvopart.ee/en/arvo-part/biography/). These are compositional
principles for original music, not a request to reproduce either piece.

## Built-in performance piano

Select PLAYABLE PIANO in the voice instrument. This is an alternative to
USB MIDI input, requiring neither an external keyboard nor MIDI permission.
In four-voice choir mode, enable voice and (with headphones) monitor the
processed effect, then sing while playing the keys:

| White notes | C | D | E | F | G | A | B | C | D | E |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Computer keys | A | S | D | F | G | H | J | K | L | ; |
| Black notes | C# (W) | D# (E) | | F# (T) | G# (Y) | A# (U) | | C# (O) | D# (P) | |

The default range is C4–E5; octave buttons move the 17-note range down or up
(C2 through E6 overall). For example, hold A+D+G+J for Cmaj7 at the default
octave, or A+E+G for C minor. Click or touch the piano keys too. Up to four
distinct notes feed the exact-pitch harmonizer, prioritizing the most
recently played notes, with the last chord latched after release (green).
Pink indicates physically held notes. Some computer keyboards may limit
simultaneous key presses; try a smaller chord or a USB MIDI controller.
The piano controls the live sung harmony, not a separate piano synth.
Recorded layers and the master clock are not changed by playing new chords.
Switch back to CHORD PADS to restore the original chord shortcuts; RESET TO
PAD restores the selected pad voicing without leaving the piano view.
Shortcuts are suspended while typing or using menus; held-key state clears
on focus loss, octave changes or switching modes. Test keyboard rollover,
touch and audible harmony in Chrome on the actual Mac.

## AI listening QA / feedback diagnosis

Enable **AI LISTENING / QA → Capture next renders** under AI BANDMATE.
For each generation, the console retains the exact 48 kHz, 16-bit PCM
conditioning WAV and the raw WAV returned by MRT3 (before browser decoding,
resampling, de-click repair, pitch adjustment or mixer processing). Download
INPUT WAV and RAW OUTPUT WAV to compare them by ear. Export the per-render
JSON or EXPORT QA JSON for the recent trace list.

The trace includes the input mode, request ID, instrument and prompt, cycle
duration, per-track fader, effective input weight, mute/solo, transposition,
and peak/RMS dBFS. The human/import and AI group RMS measurements are their
separately summed cycle contributions before final peak limiting, not
percentages of the final waveform. The input RMS/peak measure the actual
quantized PCM sent. Returned audio metrics are measured after browser decode;
the raw returned WAV is preserved separately. Silent values are null in JSON.
The audible mix uses live mixer weights (including master, solo, mute and
headroom). Human-only excludes AI, uses unmuted human/import faders and ignores
solo/master. Latest and named-take inputs bypass fader/mute/solo/master.
The microphone monitor is not included; finish the vocal take first.

Each correlated render now prints TOAST_QA JSON lines on the local server containing
the same request ID, validated input WAV SHA-256, output SHA-256, lengths,
role, status and elapsed time. The browser hashes both request and response WAVs and
checks them against the server receipts. MATCH verifies byte integrity at the
CLI file boundary, not that the neural network attended to every instrument.
No server-side audio files persist beyond the existing temporary render
directory; terminal metadata contains no audio or prompt. Browser capture is
opt-in, keeps at most four recent records and 24 MiB of WAV bytes, and clears
on reload or explicit CLEAR QA. Export before leaving; diagnostic JSON contains
track names and prompt text, WAVs contain your music.

### Controlled listening test on the 8 GB Mac

1. Record a clear choir loop, create one chamber-string take, and clear solo.
   Enable QA, leave the choir audible and lower the AI fader (e.g. 20–30%).
2. Select Current audible mix (including AI) and generate a solo cello
   response. Inspect the per-track weights, RMS and both SHA-256 receipts.
   Download input/output WAVs and the JSON. A warning appears if the AI group
   is at least 6 dB above the human/import group or the latter is silent.
3. Mute the newly generated cello, keep the same prompt and role, select
   Human layers (unmuted), and generate again. Compare inputs and outputs.
   Models can vary between requests; do not infer causality from one result.
4. Repeat with only an AI take soloed in audible-mix mode, then clear solo.
   The trace should show zero human weight and a silent human group.
   Use the downloaded WAVs and log to distinguish routing problems, relative
   loudness, and the model's musical response. No additional model is loaded.

Automated tests exercise actual request PCM and fake CLI boundary hashes;
physical Mac microphone, Chrome audio and MRT3 musical behavior remain
on-device QA.


## TOAST//SCORE v1 — a composition with an audit trail

Open **TOAST//SCORE** beside the jam and arrangement tabs. Give the composition
a title and optionally add notes about what you hear or intend. Opening the
score does not stop the jam. The score follows the live session from the first
take; it does not require enabling QA audio capture.

- **EXPORT SCORE JSON** saves the versioned session metadata, event sequence,
  current take revisions, render dependency graph, mixer state and arrangement.
- **EXPORT NOTATION** saves a readable text score with musical control targets,
  render role/prompt, take ancestry, measured conditioning levels, receipt
  status, and the arrangement in audio sample frames.
- **EVENTS JSONL** saves timestamped events in a machine-readable sequence.

Each take has a stable session-scoped identity; pitch and de-click edits create
new revisions and removed takes remain in the ledger. Each AI request records
the exact take revisions and weights used, conditioning group RMS/peak,
headroom and final peak-limiting gain, quantized PCM measurements and byte
receipts. The browser round-trip and server handler elapsed times are separate:
they are not direct measurements of audio callback glitches or GPU compute alone.
Failed or rejected generations do not become successful takes. Capture records
include scheduled sample frames and available capture diagnostics. Voice
notation describes selected chord/note targets and settings, not a transcription
of the singer's performed pitches. The mix and arrangement reflect their
current state at the time of export.

The score records metadata only, with a bounded event/identity history (4,096
events, approximately 3 MiB of event JSON, 256 take identities and 256 render
identities); retention losses are explicitly marked. Export before reset or
reload. No audio is embedded, no additional model is loaded, and nothing is
sent to a cloud service. For the exact conditioning WAV and raw model response,
still opt into the separate bounded QA capture and export those files while
available. Prompts and notes may be personal, so review exports before sharing.

Version 1 is not a project re-import, automatic disk save, deterministic
regeneration, MIDI transcription, or video synchronization system. It does
not change existing mixer normalization, DSP or scheduling priorities. Future
versions can use the stable identities, sample-clock coordinates and ancestry
to build an editable musical score and sync a video timeline. On-device
listening and audio performance still require Mac QA.

Suggested smoke test: record a vocal loop and change chord targets during it;
generate a chamber-string response from human layers, then an AI response from
the audible mix with both tracks active. Check the score's dependencies, input
weights, timing and receipts. Transpose a take, remove one, and arrange the
remaining clips; verify the score preserves their lineage and final arrangement.
Export the three score formats before starting a new session.


## TOAST//SOUNDBANK v1 — keep the samples

Use **BANK** on any mixer strip (including imported/dry audio), or **SAVE ALL
TO BANK** to archive the current revisions of all live tracks. Wait for the
saved-to-disk receipt and pending counter to clear before closing the page.
An unchanged take saved again is idempotent; transposed or de-clicked revisions
are distinct. These are individual 48 kHz PCM16 WAVs of the current take buffer,
before mixer faders, master or timeline processing. They are not the exact
raw model-response or conditioning WAVs (those remain in opt-in QA capture).

The default local storage is:

```
~/Documents/TOAST/
  Soundbank/           # independently readable WAV files
  soundbank.sqlite3    # catalogue and selective score provenance
```

The server prints this path, and the SOUNDBANK tab displays it. Use
`python3 -m suzy_ai.music.mrt3_stage --soundbank-root ~/Music/TOAST` to choose
another local directory. TOAST has no cloud service or WordPress dependency.
If macOS Documents is configured for iCloud syncing, choose a non-synced
directory if desired. Keep the entire directory together for backups; stop
the server before copying it. Nothing is written into the Git repository.

Open **TOAST//SOUNDBANK** to search names, prompts or provenance; filter by origin
or favourites; audition one WAV at a time (stops live mix); download a WAV or
its provenance JSON; or **ADD TO JAM**. A sample establishes the cycle if the
jam is empty and otherwise becomes another imported audio layer with the
existing trim/pad behaviour and eight-human-layer limit. In listening modes
it belongs to the human/import group even if originally AI-made: original
origin, source sample ID, SHA and parent take identity remain in the score
and render trace, so that it isn't mistaken for a fresh model response.

**Auto-archive new voice / AI** is opt-in, remembered by the browser for this
localhost origin. When enabled, new successful voice/dry captures and
completed AI responses queue a local save; it does not archive rejected or
failed renders or recursively copy imported samples. Manual BANK saves remain
available for imported samples and edited revisions. Saves are serialized and
the queue is bounded. If storage fails or the queue is full, keep the take in
the jam and retry; the mixer reports the failure and score records failed save
attempts. Closing a page while saves are pending may interrupt them.

The app stores one WAV per identity/revision/content hash and validates PCM
size, sample rate, channels and checksums. Listing is paginated (40 items);
audio is loaded only when requested. At 4 seconds stereo/48 kHz/PCM16 each
sample is roughly 750 KiB; disk usage grows with saves. Version 1 intentionally
does not delete or overwrite saved samples, restore full sessions, or include
a standalone sampler editor. The score must still be exported separately.
Test actual Chrome/macOS playback, microphone and performance on the 8 GB Mac.

## Named soundbanks — 100 samples each

The library and live mixer are separate. Create as many named banks as needed,
each with up to **100 unique sample references**. Existing WAVs are not copied
when they belong to multiple banks. The global library remains paginated and
has no 100-sample cap.

- From the mixer choose **NAMED BANK**, or from TOAST//SCORE choose **SAVE NAMED
  BANK**. Type a name and press **SAVE CURRENT JAM**. This saves current track
  WAV revisions, adds them to the named bank and saves its current mixer
  snapshot in SQLite. If the name is already in use, select that bank instead.
- To add earlier samples, select the bank in **Open bank**, enable **Browse all
  samples to add to bank**, then use **ADD TO BANK** or **ADD VISIBLE PAGE**.
  A full bank rejects an over-capacity addition atomically. Remove memberships
  to free space; the global WAV is never deleted. Samples in the saved mixer
  snapshot are protected from membership removal until a new snapshot is saved.
- Reopen a bank by name after restarting the local server. Browse, favourite,
  audition or import selected samples. Direct AI samples also offer **ADD AS AI
  LAYER** to retain AI grouping instead of importing them as human/import audio.
- **OPEN SAVED MIXER** restores the last explicitly saved mixer snapshot:
  loop clock, source/voice/AI tracks, gains, mutes, solos, master, loop switch,
  title, notes and the saved audio/film arrangement (if present). It fetches and validates each WAV before replacing the
  current jam, asks before replacing existing live tracks, and never starts
  inference or playback automatically. A missing or damaged sample leaves
  the existing jam intact. The original sample lineage is retained in the
  new score session. Saved WAVs have pitch/cleanup baked in; pitch controls
  restart at zero relative to the archived audio. Raw and cleaned variants
  are not reconstructible unless separately saved.
- Save again into an existing bank to update the saved mixer snapshot while
  preserving its existing members. The app does not restore the old full
  score event ledger or live microphone configuration; export
  those separately. Individual/automatic saves still go to the global
  library until added to a named bank.

The live mixer still supports at most eight human/import tracks, eight AI
tracks and the optional source. The 100-sample bank is storage, not 100
simultaneously decoded buffers. Existing single-sample libraries are migrated
additively when opened; no WAVs or existing catalogue rows are removed.

### TOAST//VISUALS — a world built out of samples

Open **TOAST//VISUALS** to compose an original pixel-art landscape driven by
the current jam. Rendering is entirely local in the browser, with no image
model, remote image calls or extra inference process. Opening the tab
does not stop live mix playback. The scene starts with a sky, moon and waterfront; samples contribute
motifs such as travellers (human/import), towers (strings and orchestral
voices), tides (bass), signals (percussion), and constellations (keys/harp).
A bounded analysis of the actual audio buffers measures approximate RMS,
peak, local waveform variation and envelope movement. These are visual
parameters, not pitch detection, instrument recognition or musical semantics.
Stable sample lineage and the world seed make motif placement reproducible
without moving existing motifs when another layer is added.

- **All layers** represents loaded samples, including muted samples.
  **Audible mix** respects current mixer mute/solo and effective gains.
  **Arrangement** selects the layers active in a particular arrangement cycle;
  previous/next controls let you preview successive scenes.
- Choose a limited palette, portrait/square/landscape format and world seed.
  An optional caption is drawn in a small uppercase bitmap typeface.
- **Export PNG** produces a nearest-neighbour, full-resolution still:
  1080 × 1920 portrait, 1080 × 1080 square, or 1920 × 1080 landscape.
- **Export visual score** saves renderer version, settings, feature catalogue
  and the scene track references, cycle start and duration in audio frames.
  The score also records the latest rendered visual and visual export/settings
  events. Arrangement mode provides the timing foundation for video.
  The same feature data and settings reproduce the same render; re-decoding
  a saved WAV may slightly change the measured features.

Animation is on by default. At up to 12 frames per second, the water moves,
the moon's eclipse drifts, lights and signals respond to the sampled energy of
each take, and travellers' cloaks and lanterns move. A cached, bounded RMS
envelope (up to 192 measurements per take) drives motion from the playing
sample phase, including silent padded tails. When stopped, ambient motion
continues but the renderer does not fabricate audio pulses. Uncheck **Animate
world** to freeze the picture; PNG exports capture the current picture.
Closing the tab stops its animation loop. No new AI model is loaded.

- **Play** starts the existing mix or, in Arrangement mode, the arrangement
  from the selected cycle. The animation follows the Web Audio clock rather
  than an independent timer; the arrangement scene changes at cycle
  boundaries. Stop before switching between live and arrangement playback.
  Leaving Visuals stops an arrangement started there, not the live mix.
- **Export video** (with playback stopped) captures local animation plus one
  cycle of the current audible mix, or the entire arrangement from cycle one.
  Muted/non-solo tracks are excluded from the film mix just as in the
  corresponding audio exporter (arrangements use clip placement and mutes,
  not live solos). Animation and the private audio stream share the playback
  clock, with a short initial recorder lead-in; dropped encoder frames and exact
  audiovisual timing still require device QA. Export uses up to 12 fps, pixel-sharp 720 × 1280 portrait, 720 × 720 square
  or 1280 × 720 landscape, with browser-supported MP4 or WebM encoding.
  It runs in real time, without speaker playback, and is capped at 120 seconds
  and 64 MB. Keep the browser tab visible; cancel if audio rendering or video
  encoding becomes too heavy. No model generation or microphone recording
  should be running while exporting. Chrome codec availability varies; WebM
  may need conversion to MP4 before posting to social media. Browser encoder
  timing and export quality require real-device QA.
- Visual score schema v3 includes animation settings and the per-take
  envelope bins. Video and still export events record the format and timing.

The editable audio and film arrangement, including fallback visual settings,
is archived when saving a named bank. Rendered PNGs and videos are not
automatically archived, and there is no standalone visual-score import UI.
Export the score and media separately. The renderer does not change musical mixer routing or model
inputs.

### Import prerecorded audio directly into Arrangement

**Arrangement → Import prerecorded audio** accepts browser-decodable mono or
stereo WAV, MP3, M4A/AAC, FLAC and other supported audio containers. The file
is read locally by the browser, not uploaded to the MRT3 server or soundbank.
Pick the file, the offset in seconds, and how many consecutive master-cycle
slices to import (1–8). For an empty jam choose a first clock of 2 through 10
seconds; a shorter first recording can establish that shorter clock. Existing
jams keep their established clock. With **Place at selected timeline cycle**,
the slices are automatically laid out consecutively from the ruler's selected
cycle, extending the arrangement when needed. Uncheck it for takes only.

The decoder checks file metadata before allocating PCM (120 seconds, 32 MiB
file maximum); after resampling, each slice is a separate human/import take,
with original filename, import ID, source frame range and part number stored
in TOAST//SCORE. There is no time stretching or overwriting of the original
recording. Existing cycle edge fades still apply to split takes. Short final
slices are padded in playback. At most eight human/import takes (including
existing ones) may be loaded, and the arrangement remains limited to 120
seconds / 64 cycles. Longer recordings can be imported in selected passages,
not as unlimited-length arrangement tracks. A rejected import does not add
partial slices; stop playback before importing. Imported slices can be saved
in the local soundbank or named bank like other takes. Browser decoder format
support and device memory use need local QA.

### Vancouver film sets and animated GIFs

The **Location / film set** menu in TOAST//VISUALS now offers:

- **Waterfront Station / Station East:** a view across West Cordova with
  grouped Ionic columns, upper sash windows, the historic railway inscription
  and three central domed entrances. The Landing and surface lot sit to the
  east; portrait framing crops toward the entrance.
- **Water Street / Steam Clock:** the northwest corner at Water and Cambie.
  Oblique heritage storefront elevations, pavers, bulb strands, multi-globe
  lamps and an elevated sidewalk apron. Two faces of the clock are visible,
  with a brass/glass mechanism, five whistles and animated steam.
- **Gastown / late-night window:** fictional pixel portrait inspired by Suzy
  (blue-tipped hair, over-ear headphones), an amber lamp, spinning vinyl
  highlight, tonearm, record sleeves, and a mug with coffee steam. It is not
  a photograph, exact likeness, or depiction of her real residence.
- **Hastings / Woodward's:** an interpretation from Victory Square, with the
  tall thirteen-storey Dominion Building at the west and a distinct historic
  Woodward's podium at Abbott. The W sits on an open eight-level red steel
  truss above the 1903/08 building, separate from the W43 glazed flatiron
  tower behind it. The street runs across the foreground.
- **Canada Place / Burrard Inlet:** five white sail forms, compressed North
  Shore mountain panorama, ferry-like boat, distant skyline and rippling water.
- **Vancouver after dark · film route:** cycles through those five sets at
  master-loop or arrangement cycle boundaries. Select Arrangement for a
  multi-location exported film with audio. The original Appliance Latent
  Space setting remains available.

The art is original, hand-authored indexed-pixel illustration, not imported
Street View, an exact 3D screenshot or a geographically surveyed view. It
adapts the simulator's architecture from
[`gastown-waterfront-station.js`](../../../js/gastown-waterfront-station.js),
[`gastown-waterfront-skyline.js`](../../../js/gastown-waterfront-skyline.js),
[`gastown-harbour-vista.js`](../../../js/gastown-harbour-vista.js) and
[`gastown-authoring.md`](../../../docs/gastown-authoring.md), revision
815fed6ac9d90b7be4afe95c3cbdf493cbf051f1. The landmark fidelity pass also consults the
[AIBC walking tour guide](https://aibc.ca/wp-content/uploads/2017/06/AIBC-Architectural-Walking-Tours-Backgrounder-Vancouver.pdf)
(NW Water/Cambie corner), the
[City heritage by-law 4837](https://bylaws.vancouver.ca/4837c.PDF)
(separate W and open A-frame tower), the
[Vancouver Heritage Foundation Dominion record](https://www.heritagesitefinder.ca/location/207-w-hastings-st-vancouver-bc/)
(13-storey tower and curved mansard), and
[The Station exterior](https://www.cadillacfairview.com/office/properties/the-station/)
and [Woodward's redevelopment photos](https://www.itc-group.com/portfolio/woodwards-redevelopment-project).
Artwork is still stylized and not survey-accurate; no source photos are
embedded. Boat, weather, window character, perspective and distances are
imaginative, not live conditions. Harbour artwork is unchanged, with
pixel-hash regression tests in all three frame shapes. Old visual scores
retain their scene/seed settings but the four revised sets now render the
updated artwork. A 4-plate
indexed background cache and cached envelopes keep animation work bounded;
city art uses 360 × 640 native portrait pixels (twice the old internal
resolution) with 32 colours. Original PNG/MP4 dimensions remain unchanged.
Take identity drives lights, travellers, signals and water reflections; the
renderer does not alter audio. Visual score schema v3 records scene, route
order, landmark/source information and arrangement timing.

**Export GIF** creates a silent looping animation of the selected scene and
one selected clock cycle (up to 10 seconds, 8 fps; 4 seconds for an empty jam).
The GIF stays at native pixel resolution, with no external encoder or image
model. Use **Export video** for audio and the complete arrangement. Both are
local, and require stopped transport. GIF encoding is intentionally simple
and files may be larger than more aggressively compressed GIFs. Save your
media separately; soundbanks archive film settings and placements, not rendered media.

### Arrange the film alongside music

- Open **Arrangement** after recording or importing a take. The purple
  **Visual track / Film preview** sits above the audio lanes, on their clock.
- Pick a scene, palette, world seed and optional words. Set the starting
  cycle and number of cycles to hold it, then **Add scene** (or click an
  empty visual cell). Select a block to edit and Apply, Duplicate or Remove;
  drag it to an empty cycle to move it. Only one scene can occupy a cycle.
- Choose the film's frame shape and fallback location for unassigned cycles.
  A route clip starts its route at its own first cycle; its subsequent cycles
  follow the route order. Other scenes hold their location and animate with
  the existing audio-reactive renderer. Cuts occur at exact cycle boundaries.
- Click a ruler cycle or a scene block to see its first frame. Play Arrangement
  to watch the scenes follow the audio clock. From Visuals, **Add scene to
  arrangement** places the selected scene at the chosen arrangement cycle.
- **Export video + audio** opens Visuals and records the full arrangement
  from beginning to end (including its visual edits). Browser-supported
  MP4/WebM uses the existing real-time recorder. GIF remains one silent cycle.
  Both timing JSON and visual-score JSON include frame offsets and scene choices.
- Save a named soundbank again after edits. Opening its saved mixer restores
  audio placements and editable film choices, without saving rendered video.
  Older banks remain readable; banks saved before this feature have no timeline.
- First version uses procedural scene clips, not imported MP4 footage, multiple
  video lanes, arbitrary frame-level edits or crossfades. The existing bounds
  (64 cycles / 120 seconds and 128 audio clips) still apply.

### MOSAIC // VIDEO PERFORMANCE (experimental local deck)

Open **MOSAIC // VIDEO LOOPER** in Live Jam. This is part of the MRT3
studio, not a change to the independent public Loop Lab or MOSAIC site.

- Start with four clickable camera squares layered directly on the animated
  artwork. Enable camera preview to see the live camera in the first free
  square; tap any free square to select it. Pick a take length (2–10 seconds) and tap one square. On the first tap the app requests camera
  and, in Voice + video mode, microphone consent. The existing count-in
  arms both recordings on the audio clock. The completed voice enters
  the same mixer and the picture appears in that tile. The first voice
  establishes a shared duration; later tiles follow that clock and
  existing loops keep playing. The **Audio / Takes** sidebar defaults to
  **Natural voice · dry**, a separate capture from the trimmed microphone
  through safety compression, bypassing the choir, tone, slap and reverb
  rack. The monitor switches to dry on capture. Choose **Voice instrument
  below** explicitly to print the lower rack (including choir/harmony).
  That printed patch cannot be undone. Use headphones.
- Each MOSAIC voice has a side mixer strip: level, mute, solo, reverb,
  stereo chorus and slap echo; FX start at zero and apply on slider release.
  FX OFF restores the captured sound. The master and faders control the
  same shared mix (not a second audio track); edited buffers feed Magenta,
  arrangement, WAV and movie export. Effects are rendered at the fixed
  cycle length, with circular delays, and existing playback stays in phase.
  The captured original stays in memory for reversible FX; soundbank/WAV
  saves contain the current rendered audio, not editable effect settings.
  Existing recordings with printed choir cannot be converted back to dry.
- **+ ADD CAMERA TILE** expands the capture grid; removing a picture
  frees its slot but preserves its voice. Picture only follows an existing
  audio clock and does not consume a voice layer. Imported video is also
  picture-only. No hard tile-count cap, but the 96 MiB session budget,
  decoder pressure and 120s import guard still apply. Save original
  clips before refresh; video storage is not yet persistent.
- The interactive stage uses the exact original shared
  `home-gastown-night.gif` and `home-suzy-harbour.gif` from the monorepo's
  brand assets, decoded locally by Chrome ImageDecoder with actual GIF
  frame durations and driven by the shared audio/export clock.
  Other existing live pixel scenes remain available. Ghost blend reveals
  the animated art through the camera, Framed retains an opaque camera,
  Neon Contrast alters its colour; Green-screen key removes green pixels
  against a solid green backdrop. This is not automatic AI person
  segmentation. Live preview and saved takes use the same composited square
  positions and treatment; exported movies include only saved visible clips,
  not the live camera or recording controls.
  GIF decode uses a bounded frame cache and the two allowlisted localhost
  routes, no extra downloads or external services.
- Stop playback; export one mix cycle or the entire existing audio
  arrangement, with visible videos repeating over the selected animated
  world. It snapshots the current mixer/arrangement audio and captures the
  canvas with that single PCM soundtrack (MP4 if supported, WebM fallback).
  No camera soundtrack, no second Magenta stream, no external files/API.
  The visual deck does not yet place individual camera clips on arrangement
  cycles, automate cuts, or store video in the soundbank. Export is real
  time, limited to 120s / 64 MiB, and requires a visible tab.
- Browser MediaRecorder start/stop, video seek and compositor timing are
  best-effort, not sample-accurate; camera encoding can lag the worklet
  capture. Test on the 8 GB Mac with Scarlett, camera and Chrome before
  relying on this for a performance. In particular, compare lip sync in a
  second overdub and the movie, try more than nine short clips, check audio
  only (no doubled mic), permission denial, cancellation, and camera
  release on closing the deck or leaving the Live Jam view. Existing
  audio limits (8 human/8 AI) are unchanged.
