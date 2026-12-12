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
and accepts at most eight seconds of audio per generation. It declines
to start inference while the standard native TOAST port 7345 is occupied.
This is not a complete process scan; the user must close other models.
Keep Activity Monitor open and cancel if memory pressure remains high.

1. TRY BASS RIFF reproduces the musical shape of the successful smoke test.
   Alternatively, LOAD AUDIO or RECORD DRY PHRASE (4/8 sec) (explicit microphone permission).
2. Choose a role and sonic texture. Check the memory acknowledgement.
3. GENERATE RESPONSE. The original is retained; only the response is generated.
4. PLAY MIX starts both aligned stems together. Adjust independent gains,
   mute, solo and loop. Export the mix or the separate WAVs.
5. Exit the lab using Ctrl-C before restarting your native TOAST instrument.
   Import exported audio into TOAST or Logic if desired.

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

After loading the phrase and generating a response (or playing the source
alone), select ENABLE VOICE and allow microphone access. Headphone monitor is
off by default; turn it on at low volume only with headphones. Select dry,
four-voice choir or 16-band vocoder. Z/X/C/V choose latched chord voicings,
also available as clickable pads. Adjust wet mix and natural lead while singing.

RECORD VOICE LOOP arms one cycle, displays the countdown, captures the processed
mono voice using the existing AudioWorklet, and adds it at the current loop phase.
Repeat for up to eight overdubs, each with gain, mute, separate export and removal.
The master loop duration stays fixed while overdubs exist; longer regenerated
responses are trimmed for synchronized mix playback (individual AI WAV retains
its original length). Export MIX includes all unmuted vocal layers. Changing
the source asks before discarding overdubs. Disable voice to release the mic;
starting a new MRT3 render closes microphone monitoring and stops playback.

No extra neural model is loaded; the choir and vocoder use the pre-existing
TOAST DSP. Chrome microphone, audible harmony, latency, Scarlett/direct-monitor
routing and actual overdub alignment still need actual Mac listening tests.

## Stage console and monitor diagnosis

Transport and voice instrument are at the top; FOUNDATION makes a raw dry
phrase (four or eight seconds), and RECORD VOICE LOOP captures the processed
vocal layer over the foundation. Only the latter uses the choir/vocoder.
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
