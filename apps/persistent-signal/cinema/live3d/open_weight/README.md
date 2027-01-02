# Open-weight cinema: VACE motion lab

**Film production:** see [What I Carried — production cut](PRODUCTION.md) for the
twelve-chapter treatment, continuous camera, multi-reference local VACE queue,
eleven generated world-transition shots and provenance-checked 60-second edit.
This document remains the #965 technical baseline; its CPU pilot did not pass
creative QA.

The 3D pipeline is our **performance and camera controller**, not the final
look. No still montage, face cutout, screen warp or proprietary video API.
Generate an original cinematic moving image from real geometry and locally
supplied identity references. The small model is a viability experiment;
neither identity consistency nor visual fidelity is established yet.

## Backend and limits

- [VACE (Apache-2.0 source)](https://github.com/ali-vilab/VACE) provides
  video-to-video depth conditioning and reference-to-video.
- [Wan2.1-VACE-1.3B (Apache-2.0 weights)](https://huggingface.co/Wan-AI/Wan2.1-VACE-1.3B)
  is the first backend, targeting 480p-area/81 frames. The published complete
  checkpoint is about 19 GB **on disk**, not a VRAM specification.
- Official runner tested upstream with Linux/CUDA and PyTorch. This adapter
  explicitly requires a local CUDA-capable machine for generation and enables
  model offload plus CPU T5. The 8 GB Mac is a control/editor workstation,
  not a validated VACE inference machine. The community
  [MLX port](https://huggingface.co/bahae98/Wan2.1-VACE-1.3B-MLX)
  recommends 32 GB unified RAM; do not assume it works on the 8 GB machine.
- No hosted inference, paid service, automatic model downloads, prompt
  extension service or asset uploads. Inference uses an external official
  local checkout, not bundled model code. Model and runtime licenses remain
  their respective upstream licenses.

### Install separately on a GPU workstation

Follow VACE's upstream installation instructions (Python 3.10, compatible
CUDA/PyTorch, its requirements and Wan dependency). In that same Python
environment install Pillow and ensure FFmpeg and FFprobe are on PATH.
Download official weights once, separately from all private inputs:

```sh
git clone https://github.com/ali-vilab/VACE.git /path/to/VACE
# Follow the upstream prerequisites before executing the runner.
hf download Wan-AI/Wan2.1-VACE-1.3B --local-dir /path/to/weights
```

The command adapter follows upstream's `vace/vace_wan_inference.py` CLI; it
does not install these dependencies. Keep a tested upstream revision and
locked Python environment before production. Only use trusted upstream weights.

## 1. True geometry-controlled orbit proof

Run from `cinema/live3d`. The same connected rig produces a beauty preview,
normalized inverse-distance Z (near bright, far dark; fixed across every
frame), heroine silhouette matte and camera matrix/azimuth metadata. Masks
are for alignment review, not passed as VACE edit masks.

```sh
blender -b -t 7 --python render_connected_year.py -- \
  --actor /private/connected-actor.json --plan /private/year.json \
  --look /private/looks.json --fit /private/fit.json \
  --face-reference /private/portrait.webp \
  --output open_weight/local/orbit/beauty \
  --control-output open_weight/local/orbit/controls \
  --fps 16 --seconds 6 --months 5-5 --end-frame 81 --size 320 --samples 2 \
  --orbit-proof
```

This special proof makes a full 360-degree sweep in 81 frames at 16 fps;
the proof flag does not change the default two-revolution year rail. The
beauty image is a proxy only. The depth and identity reference use different
inputs; the model is not just applying a filter to a proxy frame.

## 2. Prepare and run one shot (offline)

Provide a text file with an **original**, scene-specific prompt. Keep the face,
neck and body coherent; select ordinary clothes, glasses and hair to match the
reference; direct material, weather, light, perspective and mood. Example:
a woman with side-swept hair and transparent glasses, in a moving cinematic
orbit inside a glass terminal. Natural weight shifts and hands, reflected
sunlight on polished floors, believable planes beyond windows, warm/cool
light mixing, organic cloth. Preserve her identity and spatial camera motion.
No copied shots, footage, artist likeness, or music.

```sh
python open_weight/vace_workflow.py prepare \
  --beauty open_weight/local/orbit/beauty --controls open_weight/local/orbit/controls \
  --month 5 --frames 81 --prompt-file /private/airport-prompt.txt \
  --reference /private/portrait.webp --output open_weight/local/orbit/job

# Dry-run validates controls and parameters; never loads or downloads weights.
python open_weight/vace_workflow.py run \
  --job open_weight/local/orbit/job/job.json --vace-dir /path/to/VACE \
  --checkpoint-dir /path/to/weights --output open_weight/local/orbit/result

# On the configured GPU host only; explicit opt-in to local inference:
python open_weight/vace_workflow.py run \
  --job open_weight/local/orbit/job/job.json --vace-dir /path/to/VACE \
  --checkpoint-dir /path/to/weights --output open_weight/local/orbit/result \
  --execute
```

The adapter verifies exact frame counts, 16fps, silent portrait streams,
grayscale/depth/matte alignment and monotonic unwrapped camera angles.
It sets offline environment flags and uses the depth-conditioning input with
one to three local reference images. No mask is sent for depth generation.
Inference outputs a locally generated, **unreviewed** MP4; a seed controls
repeatability but does not guarantee an identical person from every angle.
It is not legitimate to label `beauty.mp4` or `depth.mp4` as AI film footage.

## 3. Only after likeness/motion approval: all twelve months

Use the same renderer invocation without `--orbit-proof` or `--end-frame`,
with `--months 1-12 --seconds 5 --fps 16`. Use separate local year output
directories. This yields 960 actual rendered frames; the original continuous
camera rail is preserved. Supply a private JSON array of 12 original prompts
in January–December order (see `prompts.example.json` for art direction).
The preparer refuses missing months, depth mismatches or an angle reset.
The 81-frame model jobs use 80 displayed frames plus the next chapter's first
control for context. December repeats its final frame as the model-only tail;
that tail is never displayed. This is a scheduling/conditioning mechanism,
not a promise of seamless generative transitions.

```sh
python open_weight/vace_workflow.py prepare --year \
  --beauty open_weight/local/year/beauty --controls open_weight/local/year/controls \
  --prompt-file /private/prompts.json --reference /private/portrait.webp \
  --output open_weight/local/year/jobs
# Run each jobs/01..12/job.json with the same references and seed, explicitly
# enabling --execute, saving to year/results/01..12. Review each generated clip.
python open_weight/vace_workflow.py collect-year \
  --results open_weight/local/year/results --output open_weight/local/year/generated
python assemble_connected_year.py --plan /private/year.json \
  --frames open_weight/local/year/generated --fps 16 --seconds 5 \
  --output open_weight/local/year/what-i-carried-qa.mp4
```

The assembler preserves the 66-second edit, all 12 months and silent score
cue timeline. A separately directed generative transition/continuity pass
is future work; the current sets still use match cuts rather than genuine
world morphs. Full-year generation is intentionally gated by a successful
reference-conditioned orbit proof. No private prompt, image, message, mask,
checkpoint, generated frame, or MP4 should ever be committed.

## Experimental native Mac/CPU route (quantized)

An alternate backend is provided for the 8 GB Mac experiment:
[stable-diffusion.cpp's Wan VACE CLI](https://github.com/leejet/stable-diffusion.cpp/blob/master/docs/models/wan.md).
It supports VACE control-frame directories plus a reference image. Build
or obtain a trusted local `sd-cli` with VACE support; for Apple Silicon,
follow upstream Metal build instructions. This is **not** a verified
8 GB configuration. Unified memory includes the operating system, text
encoder, VAE, activations and frame buffers as well as diffusion weights.

Candidate open-weight files for a small proof (download individually; check
upstream licenses, checksums, and compatibility before use):

- [Wan VACE GGUF](https://huggingface.co/moonbox-dev/Wan2.1-VACE-1.3B-GGUF),
  Q4_K_M diffusion transformer alone: 1.47 GB (Apache-2.0).
- [UMT5 XXL encoder GGUF](https://huggingface.co/city96/umt5-xxl-encoder-gguf):
  separately quantized text encoder.
- [Wan 2.1 VAE safetensors](https://huggingface.co/Comfy-Org/Wan-2.1/blob/main/split_files/vae/wan_2.1_vae.safetensors):
  separate compatible video autoencoder.

First prepare a **17-frame** test job (for a complete quick proof, render
`--orbit-proof --end-frame 17 --seconds 2 --fps 16`, and prepare
`--frames 17`). The native runner defaults to 288×512/20 steps and accepts
exactly one identity reference. It extracts the 16fps control video into
a local PNG sequence, checks sd-cli capabilities, invokes the native
binary, and verifies generated frame count, dimensions and silent MP4.
Increasing the frame count and resolution is a separate memory/quality test.

```sh
python open_weight/native_vace.py --job open_weight/local/native/job/job.json \
  --binary /path/to/sd-cli --diffusion /path/to/wan2-1-vace-Q4_K_M.gguf \
  --t5 /path/to/umt5-xxl-encoder-Q4_K_M.gguf \
  --vae /path/to/wan_2.1_vae.safetensors \
  --output open_weight/local/native/result
# Explicit --execute enables local generation only once the hardware and
# compatible checkpoint files are available. Omit it for the dry-run.
```

The quantization and native backend are candidates, not established
working Mac inference. No automatic downloads or generated art claim.
If the short clip exhausts memory or loses identity, stop and evaluate a
higher-memory local workstation or a different efficiency-oriented backend.

### Native CPU inference proof — 2027-01-02

The first real, local VACE render completed end-to-end on an x86-64
Linux CPU worker (9.7 GiB host RAM, no GPU). Runtime:
stable-diffusion.cpp master-1352-400a530, Wan VACE 1.3B Q4_K_M,
UMT5 XXL Q4_K_M, Wan 2.1 VAE. The three checkpoints total approximately
5.1 GiB; they are not checked into this repository.

- May airport pilot, one local reference, 17 depth controls covering
  0–360 degrees in 22.5-degree increments.
- 192×336, 16 fps, 10 Euler sampling steps, 8 CPU threads, seed 2026.
- Total wall time 14m52s (sampling 473.65s, decoding 182.47s).
- Verified H.264 MP4: 17 decoded frames, 1.0625 seconds, no audio.
- A separate slow review copy repeats each generated frame four times
  and spatially scales it 2×; there is no synthesized interpolation or
  additional image detail.

**Technical gate passed; creative gate failed.** The generated footage
has a coherent approximate full-body figure and airport-like environment
but shows obvious low-resolution geometric/color artifacts. The subject
often turns away from the viewer, and neither facial likeness nor a clear
complete generated orbit is established. Grounded controls are not a
guarantee of the generated camera path. Do not use this pilot as a
finished chapter or start the twelve-month render on its basis. Next:
test a slower, more densely sampled orbit with a higher resolution and
more denoising steps on a suitable local compute host; first validate
identity in close/medium shots, then integrate the geometric conditioning.
Apple Silicon/8 GB execution remains unverified. No private assets or
generated media are included in this PR.
