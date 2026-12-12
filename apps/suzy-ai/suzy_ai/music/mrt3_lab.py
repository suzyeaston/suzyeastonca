"""Opt-in local MRT3 file-to-file audition; never starts TOASTER or a microphone."""
from __future__ import annotations

import argparse
import json
import os
import platform
from pathlib import Path
import subprocess
import tempfile
import wave

ROOT = Path(__file__).resolve().parents[2]
VENV = ROOT / ".venv-mrt3"
MODEL_ROOT = Path.home() / "Documents/Magenta/magenta-rt-v3"
ROLES = ("bass", "drums", "other", "bass+drums", "bass+other",
         "drums+other", "bass+drums+other")
REQUIRED = (
    "models/mrt3_base/mrt3_base.mlxfn",
    "models/mrt3_base/mrt3_base_state.safetensors",
    "resources/spectrostream/spectrostream_encoder_step.mlxfn",
    "resources/spectrostream/spectrostream_encoder_step_state.safetensors",
    "resources/spectrostream/decoder.safetensors",
    "resources/spectrostream/encoder.safetensors",
    "resources/spectrostream/quantizer.safetensors",
    *("resources/musiccoca/" + name for name in (
        "audio_preprocessor.tflite", "mapper.tflite", "music_encoder.tflite",
        "pretrained_vector_quantizer.tflite", "spm.model", "text_encoder.tflite")),
)


def inspect(*, venv=VENV, model_root=MODEL_ROOT, system=None, machine=None,
            run=subprocess.run):
    """Read-only checks; asset presence does not prove loadability."""
    supported = ((system or platform.system()) == "Darwin"
                 and (machine or platform.machine()) == "arm64")
    missing = [name for name in REQUIRED if not (model_root / name).exists()]
    cli = venv / "bin/mrt"
    python = venv / "bin/python"
    version = None
    if supported and cli.is_file() and python.is_file():
        try:
            p = run([str(python), "-c",
                     "from importlib.metadata import version; print(version('magenta-rt'))"],
                    capture_output=True, text=True, timeout=8, check=False)
            if p.returncode == 0:
                version = p.stdout.strip()
        except (OSError, subprocess.TimeoutExpired):
            pass
    return {"apple_silicon": supported, "package_version": version,
            "missing_assets": missing, "model_root": str(model_root),
            "ready_for_offline_attempt": supported and version == "3.0.0" and not missing,
            "live_audio_supported_by_lab": False,
            "performance_default": "mrt2_small",
            "warning": "MRT3 Base is not qualified for real-time or memory-safe use on an 8 GB Mac."}


def make_command(input_path, output_path, role, prompt, *, venv=VENV):
    return [str(venv / "bin/mrt"), "mlx", "generate", "--model=mrt3_base",
            "--input-audio", str(input_path), "--prompt=" + prompt,
            "--role", role, "-o", str(output_path)]


def validate_input(path):
    if path.suffix.lower() != ".wav":
        raise ValueError("Use a short uncompressed PCM WAV from your own playing.")
    with wave.open(str(path), "rb") as wav:
        duration = wav.getnframes() / wav.getframerate()
        if not 0 < duration <= 8 or wav.getnchannels() not in (1, 2):
            raise ValueError("Export a nonempty mono/stereo WAV of at most 8 seconds.")
    return duration


def render(args):
    source = args.input.expanduser().resolve()
    output = args.output.expanduser().resolve()
    if not args.ack_memory_risk:
        raise ValueError("Close TOASTER, Logic, Jam, Collider and Qwen first; "
                         "then explicitly pass --ack-memory-risk. Offline may still exhaust RAM.")
    if source == output or output.exists() or output.suffix.lower() != ".wav":
        raise ValueError("Choose a new .wav output path; existing files are never overwritten.")
    if not output.parent.is_dir():
        raise ValueError("Output directory must already exist.")
    validate_input(source)
    if not args.prompt.strip() or len(args.prompt) > 500:
        raise ValueError("Enter a nonempty style prompt of at most 500 characters.")
    status = inspect()
    if not status["ready_for_offline_attempt"]:
        raise ValueError("MRT3 preflight incomplete. Run check and follow docs/mrt3-local-lab.md.")
    with tempfile.TemporaryDirectory(prefix=".mrt3-", dir=output.parent) as tmp:
        candidate = Path(tmp) / "accompaniment.wav"
        subprocess.run(make_command(source, candidate, args.role, args.prompt),
                       timeout=600, check=True)
        if not candidate.is_file() or candidate.stat().st_size <= 44:
            raise ValueError("MRT3 produced no usable WAV file.")
        # Exclusive publication prevents replacing a file created during generation.
        os.link(candidate, output)
    print("Local accompaniment saved:", output)
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("check", help="No downloads, model inference, or audio device access")
    audition = sub.add_parser("render", help="Experimental offline-only accompaniment")
    audition.add_argument("input", type=Path)
    audition.add_argument("output", type=Path)
    audition.add_argument("--role", choices=ROLES, default="drums")
    audition.add_argument("--prompt", default="Sparse brushed jazz drums, expressive quiet pulse")
    audition.add_argument("--ack-memory-risk", action="store_true")
    args = parser.parse_args(argv)
    if args.action == "check":
        print(json.dumps(inspect(), indent=2))
        return 0
    try:
        return render(args)
    except (ValueError, OSError, EOFError, wave.Error, subprocess.SubprocessError) as exc:
        parser.exit(1, f"MRT3 audition stopped: {exc}\n")


if __name__ == "__main__":
    raise SystemExit(main())
