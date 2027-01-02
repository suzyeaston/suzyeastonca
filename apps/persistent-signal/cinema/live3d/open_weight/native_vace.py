"""Experimental quantized VACE backend via local stable-diffusion.cpp.
No CUDA requirement. Dry-run default; real 8GB Mac capability not established.
Uses one local reference and a frame directory, because the CLI does not
promise H.264/MP4 control input support.
"""
import argparse
import json
from pathlib import Path
import subprocess
if __package__:
    from .vace_workflow import FPS, MODEL, SCHEMA, load_job, probe, write_json, sha256_file, verify_input_receipt
else:
    from vace_workflow import FPS, MODEL, SCHEMA, load_job, probe, write_json, sha256_file, verify_input_receipt


def native_command(job_path, binary, diffusion, t5, vae, output, width=288,
                   height=512, steps=20, threads=None):
    job, depth, refs = load_job(job_path, steps)
    if len(refs) != 1:
        raise ValueError('Native proof supports exactly one reference; no silent dropping')
    if (width <= 0 or height <= width or width % 16 or height % 16
            or width * height > 480 * 854):
        raise ValueError('Use portrait multiples of 16 within a 480p-area budget')
    output = Path(output).resolve()
    cmd = [str(Path(binary).resolve()), '-M', 'vid_gen',
           '--diffusion-model', str(Path(diffusion).resolve()),
           '--t5xxl', str(Path(t5).resolve()), '--vae', str(Path(vae).resolve()),
           '-p', job['prompt'], '-i', str(output/'reference.png'),
           '--cfg-scale', '6.0', '--sampling-method', 'euler',
           '--seed', str(job['seed']), '--steps', str(steps),
           '-W', str(width), '-H', str(height),
           '--video-frames', str(job['frames']), '--fps', str(FPS),
           '--control-video', str(output/'depth_frames'),
           '--offload-to-cpu', '-o', str(output/'native.avi')]
    if threads is not None:
        if type(threads) is not int or threads < 1:
            raise ValueError('Thread count must be a positive integer')
        cmd.extend(['--threads', str(threads)])
    return job, depth, refs[0], cmd


def main():
    p = argparse.ArgumentParser(description=__doc__)
    for name in ('job', 'binary', 'diffusion', 't5', 'vae', 'output'):
        p.add_argument('--'+name, required=True)
    p.add_argument('--width', type=int, default=288)
    p.add_argument('--height', type=int, default=512)
    p.add_argument('--steps', type=int, default=20)
    p.add_argument('--threads', type=int, help='Bound native CPU computation threads')
    p.add_argument('--execute', action='store_true')
    a = p.parse_args()
    result = Path(a.output).resolve()
    job, depth, ref, cmd = native_command(a.job, a.binary, a.diffusion, a.t5,
                                            a.vae, result, a.width, a.height, a.steps, a.threads)
    provenance = verify_input_receipt(a.job)
    if not a.execute:
        print(json.dumps({'status': 'dry-run', 'backend': 'stable-diffusion.cpp',
                          'frames': job['frames'], 'size': [a.width, a.height],
                          'model': MODEL, 'note': 'Memory and model inference not tested.'}, indent=2))
        return
    for file in (a.binary, a.diffusion, a.t5, a.vae):
        if not Path(file).is_file():
            raise ValueError(f'Missing local binary or weight file: {file}')
    # Stop early if an incompatible upstream executable was supplied.
    help_result = subprocess.run([cmd[0], '-h'], capture_output=True, text=True)
    flags = help_result.stdout + help_result.stderr
    required = ('--diffusion-model', '--t5xxl', '--vae', '--control-video',
                '--video-frames', '--fps', '--offload-to-cpu')
    if any(flag not in flags for flag in required):
        raise ValueError('This sd-cli build does not expose the required VACE options')
    result.mkdir(parents=True, exist_ok=False)
    frames = result/'depth_frames'
    frames.mkdir()
    subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(depth),
                    '-frames:v', str(job['frames']), '-start_number', '0', '-threads','2',
                    str(frames/'frame-%05d.png')], check=True)
    if len(list(frames.glob('frame-*.png'))) != job['frames']:
        raise ValueError('Native control frame count changed')
    from PIL import Image
    with Image.open(ref) as image:
        image.convert('RGB').save(result/'reference.png')
    # All paths are local; no model-source downloader or hosted API invoked.
    subprocess.run(cmd, cwd=result, check=True)
    avi = result/'native.avi'
    if probe(avi)[0] != job['frames']:
        raise ValueError('Native backend did not preserve the control frame count')
    video = result/'out_video.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(avi),
                    '-an', '-map_metadata', '-1', '-map_chapters', '-1', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p',
                    '-threads', '2', str(video)], check=True)
    actual, size = probe(video)
    if actual != job['frames'] or size != (a.width, a.height):
        raise ValueError('Native output geometry or frame count mismatch')
    if provenance != verify_input_receipt(a.job):
        raise ValueError('Inputs changed during generation; result not accepted')
    write_json(result/'result.json', {'schema': SCHEMA, 'status': 'generated-unreviewed',
               'backend': 'stable-diffusion.cpp', 'model': MODEL, 'month': job['month'],
               'start_frame': job['start_frame'], 'frames': actual,
               'deliver_frames': job['deliver_frames'], 'fps': FPS, 'size': list(size),
               'seed': job['seed'], 'steps': a.steps, 'threads': a.threads,
               'video_sha256': sha256_file(video), **provenance})
    print(f'Generated, unreviewed native clip: {video}')


if __name__ == '__main__':
    main()
