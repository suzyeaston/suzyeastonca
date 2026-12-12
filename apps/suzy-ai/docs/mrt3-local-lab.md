# SUZY//AI · MRT3 accompaniment lab (2026-12-12)

Magenta RealTime 3, released December 8, 2026, adds audio-conditioned
accompaniment. It accepts actual instrument audio, a style prompt and a target
role. It is not a drop-in replacement for our Google MRT2 Small AUv3.

## Keep the 8 GB performance instrument intact

- TOASTER continues to use the installed local MRT2 Small (230M) AU and its
  existing v2 assets. No UI, native host, model bookmark or launch change.
- MRT3's only official model at launch is Base (2.3B). Google's hardware table
  qualifies the M5 Max, M3 Max, M2 Max and M4 Pro for streaming; it does not
  qualify Air, M1 Pro or M2 Pro. No official Small MRT3 is listed.
- Google documents non-real-time inference on Apple Silicon, but this does
  not establish that all assets plus inference fit within 8 GB unified memory.
  Treat even a short offline render as experimental. Do not install or run
  MRT3 during a performance. Close the other model hosts (including TOASTER,
  Jam, Collider, Logic and Qwen) manually first; this lab kills no processes.
- Version 3.0.0 requires Python 3.12+, updates MLX, and changes the asset
  directory to magenta-rt-v3. Do not move/delete v2 files or upgrade
  .venv-mac in place. Keep downloads and recordings outside git.

## Read-only preflight (no install or model load)

From the SUZY//AI checkout:

```sh
python3 -m suzy_ai.music.mrt3_lab check
```

## Optional offline A/B experiment

Only if there is sufficient disk space and you are comfortable with potential
memory pressure (8 GB is not validated), set up a separate Python 3.12
environment. This is the only step requiring internet to download packages
and official weights. Use Activity Monitor to watch memory pressure; stop on
yellow/red pressure or persistent swapping. There is no hosted inference API
in the lab; local model execution uses Apple's MLX.

```sh
uv venv --python 3.12 .venv-mrt3
uv pip install --python .venv-mrt3/bin/python 'magenta-rt[mlx]==3.0.0'
.venv-mrt3/bin/mrt models init --a2a
.venv-mrt3/bin/mrt models download mrt3_base --a2a
python3 -m suzy_ai.music.mrt3_lab check
```

Record/export a 4-second original dry bass phrase from Scarlett/Logic as
PCM WAV (prefer 48 kHz), e.g. ~/Music/bass-test.wav. Quit all other models.
The render only accepts <=8 seconds and refuses to overwrite output.
Run without any live microphone or browser session:

```sh
python3 -m suzy_ai.music.mrt3_lab render ~/Music/bass-test.wav ~/Music/bass-drums.wav \
  --role drums --prompt "Sparse brushed jazz kit, angular syncopation" --ack-memory-risk
```

Listen to the resulting separate stem alongside the original, evaluating
rhythm, complementary playing, audio quality, memory pressure and elapsed
render time. Import it as a local audio loop in TOASTER/Logic if useful.
A generated file is not proof of good timing or live stability. No substitute
audio is produced if MRT3 fails. A full-duplex integration would require
separate device routing, monitoring, independent mute/feedback prevention and
a sustained hardware audition; don't market the current lab as live jamming.

References:
- https://magenta.withgoogle.com/magenta-realtime-3
- https://github.com/magenta/magenta-realtime/blob/main/CHANGELOG.md
- https://github.com/magenta/magenta-realtime/blob/main/docs/models.md
- https://github.com/magenta/magenta-realtime/blob/main/docs/audio_to_audio.md
- https://huggingface.co/google/magenta-realtime-3 (code Apache-2.0, weights CC-BY-4.0 and model terms)
