# Open-weight cinema: VACE motion lab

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
