# SUZY//TOAST local development

Development source of truth: [suzyeastonca](https://github.com/suzyeaston/suzyeastonca), under `apps/suzy-ai/`. New changes and PRs go here. The old suzy-ai checkout stays intact as a fallback; do not sync changes back. Native audio QA is pending.

## First local run (Apple Silicon)

Stop the old local TOASTER process normally (Ctrl-C in its terminal). Export important in-memory loops and back up presets/recordings outside Git first. Use a separate clone of the hub or an existing clean hub checkout. Do not reset or overwrite a dirty working tree.

```bash
mkdir -p ~/Projects
cd ~/Projects
# Only if the directory does not already exist:
git clone https://github.com/suzyeaston/suzyeastonca.git
cd suzyeastonca
git switch main
git pull --ff-only origin main
cd apps/suzy-ai
/opt/homebrew/bin/python3.12 -m venv .venv-mac
.venv-mac/bin/python -m pip install -e '.[live-midi]'
bash scripts/build-toaster-magenta.sh
.venv-mac/bin/python -m suzy_ai.music.magenta_stage --bank accelerando
```

If `.venv-mac` already exists, reuse it after checking its Python version (3.11+); do not overwrite it. If the compiler/SDK check fails, use the diagnostics in the build script rather than modifying Apple's SDK. The installed Google MRT2 AU and its existing model stay external; this workflow does not download a model or install a plugin. No need to run scripts/setup-mac.sh solely for TOAST.

Open http://127.0.0.1:7345/film-club/pyramid/ in Chrome. Localhost only. The Accelerando bank is configured before the AU starts; use CHOOSE MODEL in the built-in MAGENTA / MRT2 panel directly under RECORD LOOP once per fresh host if authorization is needed, select the installed mrt2_small, and play Z/X/C/V. Do not reload an already selected bank. To run the original Futureproof bank instead, omit --bank accelerando and open /toaster/live. In Audio MIDI Setup, use 48 kHz for the actual output device (Google requires 48 kHz). Confirm actual audible audio, loop capture/export, timing, CPU and audio routing. Do not interpret prompt readback as proof of model embedding or sound.

## CoreMIDI startup recovery

If python-rtmidi aborts with `MidiInCore::initialize: error creating OS-X MIDI client object (-304)`, the optional external MIDI bridge can be skipped entirely. Run `.venv-mac/bin/python -m suzy_ai.music.magenta_stage --bank accelerando --no-midi`. Native Google AU, browser keys, rhythm and loop capture are separate from that bridge. External MIDI steering/Collider is disabled, not simulated. If native AU itself fails, diagnose separately. To restore hardware MIDI, save work, restart macOS, check Audio MIDI Setup > Window > Show MIDI Studio, and relaunch without `--no-midi`. No reinstall or model deletion required.

## New composition session

For fresh work, export your old takes, stop the server, rebuild the Swift host and run:

```bash
bash scripts/build-toaster-magenta.sh
.venv-mac/bin/python -m suzy_ai.music.magenta_stage --bank sketch
```

Open the same /film-club/pyramid/ route. Night Sketch uses new F-sharp minor/A major voicings and five sparse, harmony-neutral prompts. It does not retune old recorded audio. The old --bank accelerando remains available. Use one tonal centre, record one layer at a time, and leave room for the voice. Magenta is a generative model, not a guarantee of pitch or chord accuracy.

SONG / SCENES saves ordered snapshots of actual clip mute/level states and rhythm volume. Capture an intro, add a layer, capture a lift, then recall the intro or next scene. Recall is manual, not sample-accurate automation; it preserves the audio and loop periods. Finish active loop takes before recalling. A scene mutes later layers that were absent when saved. Snapshots live in session memory, not a saved DAW project; export cue JSON before refresh. Cue export contains names, elapsed bars and settings, not audio/video.

IDEA is a rule-based suggestion. ASK LOCAL AI sends only bounded musical metadata to an existing local OpenAI-compatible model configured with SUZY_AI_MODEL and SUZY_AI_INFERENCE_URL (loopback /v1). It selects a musical direction, never sends MIDI or changes the mix. No audio or camera data is transmitted, no cloud fallback, and no automatic generation. On an 8GB Mac, don't start a second model during a demanding audio take; use IDEA if the model is unavailable.

For a short portrait-format performance video, record the full set and use MOSAIC for consensual camera takes. Capture an intro, a contrast and a return; export the cue sheet to align visuals in editing. No automatic video generation or synchronized camera capture is implemented here.

## Night Sketch harmony palettes

Choose Home, Glass, Lift, Eclipse or Afterglow in the voice panel. They share A major / F-sharp minor pitch classes, with varied seventh, added-note and suspended voicings. The palette changes the next pressed chord, not a sounding carrier or saved loop. Z/X/C/V (and B/N/M/comma in voice-only mode) use the selected palette; the dedicated voice buttons always do. Uncheck "Chord keys control voice only" and USE SOUND on a native instrument lane to play the matching live Magenta voicings with Z/X/C/V. Local chords and archived song decks are unchanged. Native and local recorded MIDI chord playback are not reharmonized. Recorded PCM is not pitch-shifted. Shared scale helps, but dense overlapping sustained chords can still clash: mute incompatible layers or recall a different scene.

Rebuild the native host to support the additional live harmony IDs.

## Linked voice + Magenta (Night Sketch)

Select Linked · Voice + Magenta to make Z/X/C/V, B/N/M/comma and the visible voice pads resolve to the same selected harmony palette and native timbre. Click/hold a pad as you sing; release sends note-off while the vocal carrier remains latched. Both banks use the same four chord indices in linked mode. If no Magenta lane was selected, the chord prompt is used. Split retains separate local/voice and Magenta keyboards; Voice only never sends a chord to Magenta. A linked chord is not playable during legacy local MIDI/audio capture; saved loops are never retuned. The readout compares the native command response's held MIDI notes with expected notes, including the intended low texture octave. An acknowledgement verifies MIDI conditioning, not generated audio pitch. Palette changes take effect at the next chord press. Black Box records linked-harmony-check with expected and actual notes. No native rebuild.

## Performance black box (Night Sketch)

Open PERFORMANCE BLACK BOX beneath the voice panel. Trace starts automatically and retains the last 4096 events in browser memory. NEW TRACE resets the buffer; reproduce an issue, MARK ANOMALY, EXPORT QA JSON. Stop trace when not needed. Contains musical chord key actions, local voice allocation, vocal effect targets and input/output dB, AU request/response IDs and round-trip time, changed native status (including held notes), and periodic routing/mixer/transport snapshots. The trace is observational: it does not change note routing, record raw audio, transmit analytics, include prompt text, model paths, or control tokens. Voice meter samples are aggregated and limited to twice per second (may reflect either monitor or capture node). Host state is polled, not sample-accurate output pitch; native editor actions may appear only in host status. Export before refresh; no persistence. Capture the actual reproduction, not just a screenshot of a status object. Keep the trace file private unless you intend to share your musical MIDI/settings. No native rebuild.

## Split keyboard (Night Sketch)

Split is the default chord routing. Z/X/C/V play the local synth and update the vocal effect carrier/choir; B/N/M/comma play the selected real Magenta instrument independently using the same harmony palette. If no lane was selected, the first Magenta chord selects its chord prompt. No AI fallback to local. Existing chromatic melody keys remain local in split mode. The upper AI pads are momentary; dedicated vocal pads latch the voice only. Selecting a native sound does not switch off the local synth. Existing native PCM and vocal recordings are unchanged; indexed Pyramid MIDI loops use the local synth in Split and retain their original pitches. Original routing modes remain selectable. Only one capture can be armed at once. Magenta is a generative audio stream, so its tails and saved loops can still be audible while playing local keys; use its own mute or fader when desired. No native rebuild.

## One live voice keyboard

In Night Sketch, select Vocoder or Vocal Choir, choose a harmony palette, then sing and press Z/X/C/V. Voice only is the direct vocal instrument. Voice + instrument uses the same live chord voicing for both paths, even without preselecting a Magenta lane. The actual voice chord and MIDI note names are always shown; the palette description is only a musical suggestion. Changing palettes does not retune an already held chord. The dedicated vocal pads change the vocal chord alone. Changing the voice selectors returns keyboard focus to the instrument. Set Effect Mix to 100% to hear only the selected effect; original-voice and register controls are choir-only. During legacy indexed MIDI recording, linked playback uses the original chord bank so existing MIDI events cannot be misinterpreted. PCM loops stay unchanged. No native rebuild needed.

## Vocal choir routing

Vocal choir uses four shifted copies of the real microphone signal, not the vocoder oscillator. Choose Near my singing range to move the entire chord by a common octave, or Exact played notes to target the actual selected MIDI voicing. Original Voice controls an added dry lead (start at zero with Effect Mix 100% for choir alone). Pitch display reports the detected sung pitch and requested target notes, not measured output pitch. This remains an experimental granular pitch shifter, not a commercial formant-preserving harmonizer. Unvoiced consonants retain a small amount of the input for intelligibility. Voice only routes chord keys to the choir; Voice + instrument updates the choir and allows normal instrument note-on; Instrument only leaves the choir latched, with dedicated voice pads still available. Linked native lanes use the selected palette; linked ordinary local keys use their existing chord bank. No change to the working vocoder or prior loops.

## Voice instrument (Film / Night Sketch)

The voice lane, microphone selector, monitor, loop pedal and effects are first. Start the rhythm, select your mic, use headphones, and choose Dry, Vocoder or experimental Chord harmonizer. Vocoder uses a local sixteen-band filter bank with a synthetic chord carrier; harmony mode estimates sung pitch and uses three shifted copies of the actual voice, with a short granular delay. Neither uses a voice model or claims to reproduce a commercial harmonizer. Unvoiced/uncertain pitch falls back to the dry voice in harmony mode. Listen before committing a take.

Chord buttons latch the current palette; with "Chord keys control voice only", Z/X/C/V and other chord pads change the voice chord without also playing Magenta. Uncheck to play instruments separately and use the dedicated voice chord buttons. Keep the selected effect fixed for a take; mix and chord can change as you sing. Monitor through headphones, turn off interface direct monitoring for fully wet effects, and keep hardware gain conservative. LOOP VOICE captures processed PCM before monitor reverb/echo; previously saved takes stay unchanged. The full-set recorder's optional raw mic input remains dry; avoid doubling it with the processed browser monitor in system-audio capture. No audio leaves localhost.

The Google model editor now opens once automatically when the native host is ready in Google-picker mode. It is the actual native AU window, not an embedded browser imitation. Choose the existing model if required; close the window and continue in TOAST. Prompt-bank reloads do not automatically reopen it. Rebuild the Swift host after pulling this change.

## Live looper layout

Accelerando opens with a source-aware RECORD LOOP pedal and live rhythm controls, then editable Magenta instrument slots, voice and local audio. USE SOUND selects Magenta weights without an audition or model reload; RECORD arms that lane and DONE saves actual PCM. Master BPM remains protected during recording and while PCM loops exist; LIVE BEAT SPEED changes only the live browser rhythm, not recorded loops or native model tempo. New synthesized rhythm patterns include techno, electro, garage and jungle-inspired grooves. Prompt edits require applying the bank safely between takes. Each saved clip has its own mute, volume and removal controls; browser-only FX remain disabled for native memory loops. The local keys/audio-layer controls sit below the rack, followed by the mixer. Model setup, alternate keys, archived tracks and detailed routing remain in closed drawers. Export recordings before refreshing.

## MOSAIC companion

Accelerando links to the existing vendored MOSAIC studio at http://127.0.0.1:7345/mosaic/. Open it in a separate tab on demand. Camera and microphone need explicit permission. Export takes before switching from the public site to localhost (browser storage is origin-specific). This is a local audiovisual workspace, not a synchronized TOAST loop mixer; no native audio capture, shared clock or automatic cross-app transfer is claimed. On an 8GB Mac, avoid simultaneous heavy video export and model inference until tested.

## Develop and submit

From the hub root, use a topic branch such as `feat/toast/timing-qa`; edit within apps/suzy-ai, run relevant tests there, inspect git status/diff, stage only intended files, push the branch to origin and open a PR against main. Root TOAST CI is scoped to the app. Avoid git add -A: keep private state, models, binaries and recordings outside Git. For local regression QA run `.venv-mac/bin/python -m unittest discover -s tests -v` and `node --test tests/*.test.cjs` from the application directory.

## Provenance / release gate

The original 676-commit baseline was imported in #838. The 15 changed files from legacy #158 (including #157) are ported byte-for-byte at bc53ec7fbd7e74c89e1a8d795ad7c43472ba67a2; original PR history stays in the legacy repository. Legacy drafts #104 and #65 remain deferred, not silently merged. The privacy fix and scoped CI remain intact. Development ownership moves to this repository now per maintainer direction; physical audio QA, licensing review and distribution approval are separate release gates. Browser TOAST is not deployed.

## Magenta RealTime 3 experiment (December 2026)

Keep the working MRT2 Small native AU on the 8 GB Mac. The separate [MRT3 local accompaniment lab](docs/mrt3-local-lab.md) provides a read-only preflight and an opt-in offline WAV experiment, not live mic streaming. Run `python3 -m suzy_ai.music.mrt3_lab check` from this directory. Do not upgrade the existing AU or `.venv-mac` in place.

## JAM LAB · MRT3 accompaniment deck

Save your live loops, stop the native TOAST server and close other model hosts. Run `python3 -m suzy_ai.music.mrt3_stage` from `apps/suzy-ai`, then open http://127.0.0.1:7346/toaster/mrt3. This is a separate offline TOAST mode using the existing v3 installation, with source and response faders, microphone/file input and WAV export. See [JAM LAB runbook](docs/mrt3-jam-lab.md).
