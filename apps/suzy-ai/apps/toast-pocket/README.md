# SUZY//TOAST POCKET — FERRY MODE

**An instrument that fits in the palm of your hand.**

> December 24, 2026. Suzy Easton was at the BC Ferries terminal, on her way to family for Christmas Eve, and realized that her AI music instrument should be able to travel with her. No App Store. No laptop required for the pocket deck. Just a little machine to make things with. 

This is the first working browser slice of that idea, not the final phone port of the Mac engine. It is a static, standalone, local-first PWA and a companion to the desktop TOAST and MOSAIC instruments. No generated music, bundled sample bank, API credentials, external scripts, or model weights. Start with your own recordings.

## Run

From the repository root, serve the app's directory:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory apps/suzy-ai/apps/toast-pocket
```

Open http://127.0.0.1:4173/. For a real iPhone, serve the directory as a **top-level HTTPS document**, not in a WordPress iframe. A Wi-Fi LAN HTTP address is not a secure context for microphone access or service workers. Use an authorized HTTPS preview or wait for the reviewed WordPress integration; this PR alone does not deploy one.

In Safari: Share → Add to Home Screen → Open as Web App. After installation, open the app while connected, wait for the *Offline ready* indicator, then test airplane mode. Safari and installed web apps may have separate storage. Do not assume old browser recordings transfer automatically.

## Play

- **Record take:** capture a microphone take; stop manually or at the 30-second limit. The mic is not directly monitored to avoid feedback. Existing loops can continue while you record (use headphones). 
- **Import audio:** select your own mono or stereo recordings in browser-supported formats, max 20 MB and 30 seconds (one second of codec-tail tolerance). Up to 12 takes. No audio is uploaded.
- **Play loops:** all independent-length recordings repeat on one Web Audio transport. Tap a pad to mute/unmute it and set its level. Adding a take while playing joins at the corresponding phase of the existing transport; it does **not** beat-match or compensate recording latency.
- **Save:** download the original source blob. **Export WAV mix:** one stereo 48 kHz/16-bit pass of the longest audible take, with shorter takes repeated and a conservative common master gain. Browser download/share behavior must be verified on iPhone.
- **Persistence:** IndexedDB stores each original blob and mix settings by browser origin. Storage can be denied, cleared or evicted, and the user should download important originals. Recording/playback stop when the page is hidden; interrupted recordings are discarded rather than presenting incomplete audio as complete.

The service worker caches only its own static app shell, without a network dependency after successful activation. It never caches recordings or unrelated WordPress routes. Bump the cache version whenever shell files change.

## Next crossings

1. Real iPhone Safari and installed-web-app QA: permission denial, recording, import, responsive portrait layout, playback through headphones, interruptions, Files export, persistence and airplane-mode reload.
2. Reviewed WordPress delivery at the planned `/toast/` route. Prefer a direct top-level static app with its own narrow service worker scope, no production changes in this PR. Keep the Mac stage and existing Loop Lab/MOSAIC routes untouched.
3. Project transfer format for TOAST and soundbanks (original audio and mix metadata; no implicit sync).
4. Private connected Magenta RT3 inference through an authenticated, explicitly configured service. Nothing in this release exposes the Mac's localhost service publicly.
5. Experimental on-device model runtime only after measured memory, thermal, latency and quality feasibility. No AI badge until genuine model audio is available.

## Validation

```sh
node --test __tests__/toast-pocket.test.js
```

Desktop Chromium smoke test can be run with the repository's Playwright dependency (or an installed Playwright/Chromium environment); see `browser-smoke.cjs`. The smoke test uses a tiny **silent test waveform**, not bundled music. Physical iOS microphone capture, audible latency, export to Files and installation still need device QA. This is not a replacement for the working Mac performance rig.
