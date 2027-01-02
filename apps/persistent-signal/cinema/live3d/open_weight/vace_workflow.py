"""Local VACE orchestration. Nothing downloads or executes at prepare/dry-run.

The official upstream Wan VACE runner is an external, user-installed backend.
Geometric depth constrains the generated video; reference images guide identity.
The hero matte is for QA, NOT an inpainting mask for depth conditioning.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

FPS = 16
MONTH_FRAMES = 80
SCHEMA = 'persistent-signal.vace-job.v1'
MODEL = 'Wan-AI/Wan2.1-VACE-1.3B'
MONTHS = ('January', 'February', 'March', 'April', 'May', 'June',
          'July', 'August', 'September', 'October', 'November', 'December')


def read_json(path):
    return json.loads(Path(path).read_text())


def write_json(path, data):
    Path(path).write_text(json.dumps(data, indent=2) + '\n')


def sha256_file(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def verify_input_receipt(job_path):
    """Optional production receipt; legacy #965 jobs remain supported."""
    job_path = Path(job_path).resolve()
    receipt_path = job_path.parent / 'input-receipt.json'
    if not receipt_path.exists():
        return {'job_sha256': sha256_file(job_path)}
    job = read_json(job_path)
    expected = read_json(receipt_path)
    actual = {'job_sha256': sha256_file(job_path),
              'depth_sha256': sha256_file(job_path.parent / 'depth.mp4'),
              'reference_sha256': [sha256_file(p) for p in job['reference_images']]}
    if expected != actual:
        raise ValueError('Production inputs changed after preparation')
    return {'job_sha256': actual['job_sha256'],
            'input_receipt_sha256': sha256_file(receipt_path)}


def validate_count(n):
    if not 5 <= n <= 81 or (n - 1) % 4:
        raise ValueError('VACE requires 4k+1 frames (5 to 81 for this adapter)')


def checked_image(path, size=None, grayscale=False):
    from PIL import Image
    with Image.open(path) as image:
        image.load()
        if size is not None and image.size != size:
            raise ValueError(f'Control dimension mismatch: {path}')
        if grayscale:
            if image.mode != 'L' or image.getextrema()[0] == image.getextrema()[1]:
                raise ValueError(f'Expected a nonconstant grayscale control: {path}')
        return image.size


def source_frame(beauty, controls, month, frame):
    folder = controls / f'{month:02d}'
    meta = read_json(folder / f'control-{frame:05d}.json')
    expected = {'schema': 'persistent-signal.geometric-control.v1',
                'month': month, 'frame': frame, 'fps': FPS,
                'depth_encoding': 'inverse-distance-near-white',
                'beauty_file': f'frame-{frame:05d}.png',
                'depth_file': f'depth-{frame:05d}.png',
                'hero_mask_file': f'hero-mask-{frame:05d}.png'}
    if any(meta.get(k) != v for k, v in expected.items()):
        raise ValueError(f'Invalid control metadata for {month:02d}/{frame:05d}')
    size = (meta['width'], meta['height'])
    if not all(type(x) is int and x > 0 and x % 2 == 0 for x in size) or size[0] >= size[1]:
        raise ValueError('Expected even-sized portrait source frames')
    matrix = meta['camera_world']
    if (len(matrix) != 4 or any(len(row) != 4 for row in matrix)
            or not all(math.isfinite(x) for row in matrix for x in row)):
        raise ValueError('Invalid camera transform')
    if not math.isfinite(meta['azimuth_degrees_unwrapped']):
        raise ValueError('Invalid azimuth')
    if not 0 < meta['depth_near_m'] < meta['depth_far_m']:
        raise ValueError('Invalid depth interval')
    paths = {'beauty': beauty / f'{month:02d}' / meta['beauty_file'],
             'depth': folder / meta['depth_file'], 'hero-mask': folder / meta['hero_mask_file']}
    for name, path in paths.items():
        checked_image(path, size, grayscale=name != 'beauty')
    return meta, paths


def probe(path):
    result = subprocess.run(['ffprobe', '-v', 'error', '-count_frames',
                             '-show_streams', '-of', 'json', str(path)],
                            check=True, capture_output=True, text=True)
    streams = json.loads(result.stdout)['streams']
    video = [s for s in streams if s['codec_type'] == 'video']
    if len(video) != 1 or any(s['codec_type'] == 'audio' for s in streams):
        raise ValueError(f'Expected one silent video stream: {path}')
    v = video[0]
    if v['width'] >= v['height']:
        raise ValueError(f'Expected portrait video: {path}')
    from fractions import Fraction
    if Fraction(v['avg_frame_rate']) != FPS:
        raise ValueError(f'Expected {FPS} fps: {path}')
    return int(v['nb_read_frames']), (v['width'], v['height'])


def encode(paths, dest):
    # Stage links in a private temporary directory so FFmpeg sees exact ordering.
    # Lossless H.264 avoids adding temporal artifacts to the geometric controls.
    dest = Path(dest)
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        tmp = Path(tmp)
        for i, path in enumerate(paths):
            try:
                (tmp / f'{i:05d}.png').symlink_to(path.resolve())
            except OSError:
                shutil.copyfile(path, tmp / f'{i:05d}.png')
        video = tmp / 'control.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-framerate', str(FPS),
                        '-i', str(tmp / '%05d.png'), '-frames:v', str(len(paths)),
                        '-an', '-c:v', 'libx264', '-crf', '0', '-pix_fmt', 'yuv420p',
                        '-threads', '2', str(video)], check=True)
        if probe(video)[0] != len(paths):
            raise ValueError('Control encoding changed frame count')
        video.replace(dest)


def validate_sequence(records, allow_pad=False):
    if not records:
        raise ValueError('Missing controls')
    azimuths = [meta['azimuth_degrees_unwrapped'] for meta, _ in records]
    if any(b < a or (a == b and not (allow_pad and i == len(azimuths)-2))
           for i, (a, b) in enumerate(zip(azimuths, azimuths[1:]))):
        raise ValueError('Camera must move monotonically; no reset or duplicate frames')
    interval = {(m['depth_near_m'], m['depth_far_m'], m['width'], m['height']) for m, _ in records}
    if len(interval) != 1:
        raise ValueError('Control normalization and dimensions must stay fixed')
    return azimuths


def prepare_job(records, dest, prompt, references, seed, deliver_frames, pad=False):
    validate_count(len(records))
    if type(seed) is not int or seed < 0:
        raise ValueError('Choose a nonnegative integer seed')
    if not 1 <= deliver_frames <= len(records):
        raise ValueError('Invalid delivery frame count')
    azimuths = validate_sequence(records, pad)
    dest = Path(dest).resolve()
    dest.mkdir(parents=True, exist_ok=False)
    for name in ('beauty', 'depth', 'hero-mask'):
        encode([paths[name] for _, paths in records], dest / f'{name}.mp4')
    job = {'schema': SCHEMA, 'model': MODEL, 'fps': FPS,
           'frames': len(records), 'deliver_frames': deliver_frames,
           'month': records[0][0]['month'], 'start_frame': records[0][0]['frame'],
           'seed': seed, 'depth': 'depth.mp4', 'beauty': 'beauty.mp4',
           'qa_mask': 'hero-mask.mp4', 'prompt': prompt,
           'reference_images': [str(Path(p).resolve()) for p in references],
           'azimuth_degrees_unwrapped': azimuths,
           'source_frames': [[m['month'], m['frame']] for m, _ in records],
           'final_frame_padded': pad, 'state': 'controls-only'}
    write_json(dest / 'job.json', job)
    return job


def private_inputs(prompt_file, references):
    if not 1 <= len(references) <= 3:
        raise ValueError('Use one to three local identity reference images')
    for path in references:
        if ',' in str(path):
            raise ValueError('Reference filenames cannot contain commas (upstream delimiter)')
        checked_image(path)
    return Path(prompt_file).read_text().strip()


def year_indices(month):
    """80 displayed frames + 1 context frame; last month pads only the tail.
    Frames are not interpolated, warped, or fabricated from stills.
    """
    if type(month) is not int or not 1 <= month <= 12:
        raise ValueError('Month must be 1..12')
    next_frame = (month + 1, 0) if month != 12 else (month, MONTH_FRAMES - 1)
    return [(month, f) for f in range(MONTH_FRAMES)] + [next_frame]


def prepare(args):
    beauty, controls = Path(args.beauty).resolve(), Path(args.controls).resolve()
    root = Path(args.output).resolve()
    raw = private_inputs(args.prompt_file, args.reference)
    if args.year:
        prompts = json.loads(raw)
        if not isinstance(prompts, list) or len(prompts) != 12 or any(
                not isinstance(p, str) or not p.strip() for p in prompts):
            raise ValueError('Year mode needs a local JSON array of 12 nonempty month prompts')
        # Preflight every single frame before encoding; do not quietly skip a month.
        all_records = {(m, f): source_frame(beauty, controls, m, f)
                       for m in range(1, 13) for f in range(MONTH_FRAMES)}
        timeline = list(all_records.values())
        az = validate_sequence(timeline)
        if not 700 <= az[-1] - az[0] <= 720:
            raise ValueError('Expected the continuous two-revolution full-year rail')
        root.mkdir(parents=True, exist_ok=False)
        for m in range(1, 13):
            prepare_job([all_records[k] for k in year_indices(m)], root / f'{m:02d}',
                        prompts[m-1], args.reference, args.seed, MONTH_FRAMES, m == 12)
        write_json(root / 'year.json', {'schema': SCHEMA, 'fps': FPS,
                   'months': list(MONTHS), 'jobs': [f'{m:02d}/job.json' for m in range(1,13)],
                   'display_frames': 960, 'status': 'controls-only'})
    else:
        validate_count(args.frames)
        if not 1 <= args.month <= 12 or args.start < 0 or not raw:
            raise ValueError('Invalid month, frame range or prompt')
        records = [source_frame(beauty, controls, args.month, f)
                   for f in range(args.start, args.start + args.frames)]
        prepare_job(records, root, raw, args.reference, args.seed, args.frames)
    print(f'Prepared local control bundle: {root}')


def load_job(job_path, steps):
    job_path = Path(job_path).resolve()
    job = read_json(job_path)
    if job.get('schema') != SCHEMA or job.get('model') != MODEL or job.get('fps') != FPS:
        raise ValueError('Unsupported job schema or model')
    validate_count(job['frames'])
    if not 1 <= job['deliver_frames'] <= job['frames'] or not 1 <= steps <= 100:
        raise ValueError('Invalid delivery frame count or sample steps')
    if type(job['seed']) is not int or job['seed'] < 0 or not job['prompt'].strip():
        raise ValueError('Invalid seed or prompt')
    refs = [Path(p) for p in job['reference_images']]
    if not 1 <= len(refs) <= 3 or any(',' in str(p) or not p.is_absolute() for p in refs):
        raise ValueError('Expected one to three absolute local reference paths without commas')
    for path in refs:
        checked_image(path)
    depth = job_path.parent / 'depth.mp4'
    if job['depth'] != depth.name or probe(depth)[0] != job['frames']:
        raise ValueError('Missing or misaligned depth control')
    return job, depth, refs


def command_for(job_path, vace_dir, checkpoint_dir, result_dir, steps, python=sys.executable):
    job, depth, refs = load_job(job_path, steps)
    entry = Path(vace_dir).resolve() / 'vace/vace_wan_inference.py'
    checkpoint = Path(checkpoint_dir).resolve()
    result = Path(result_dir).resolve()
    # VACE's public CLI uses 480p as an area target, preserving the source aspect.
    cmd = [python, str(entry), '--model_name', 'vace-1.3B', '--size', '480p',
           '--ckpt_dir', str(checkpoint), '--frame_num', str(job['frames']),
           '--src_video', str(depth), '--src_ref_images', ','.join(map(str, refs)),
           '--prompt', job['prompt'], '--base_seed', str(job['seed']),
           '--sample_steps', str(steps), '--offload_model', 'True', '--t5_cpu',
           '--use_prompt_extend', 'plain', '--save_dir', str(result)]
    # No --src_mask: a heroine silhouette is NOT a VACE depth edit mask.
    return job, cmd


def run_job(args):
    result = Path(args.output).resolve()
    job, command = command_for(args.job, args.vace_dir, args.checkpoint_dir,
                               result, args.steps)
    provenance = verify_input_receipt(args.job)
    if not args.execute:
        print(json.dumps({'status': 'dry-run', 'frames': job['frames'],
                          'model': MODEL, 'sample_steps': args.steps,
                          'local_inference_only': True,
                          'note': 'No model loaded, downloaded or run.'}, indent=2))
        return
    checkout = Path(args.vace_dir).resolve()
    checkpoint = Path(args.checkpoint_dir).resolve()
    if not (checkout / 'vace/vace_wan_inference.py').is_file() or not checkpoint.is_dir():
        raise ValueError('Install the official VACE checkout and local model weights first')
    env = dict(os.environ, HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1', HF_HUB_DISABLE_TELEMETRY='1')
    subprocess.run([sys.executable, '-c',
                    'import torch; assert torch.cuda.is_available(), "CUDA GPU required for official VACE backend"'],
                   check=True, env=env)
    result.mkdir(parents=True, exist_ok=False)
    subprocess.run(command, cwd=checkout, env=env, check=True)
    video = result / 'out_video.mp4'
    actual, size = probe(video)
    if actual != job['frames']:
        raise ValueError(f'VACE returned {actual} frames, expected {job["frames"]}')
    if provenance != verify_input_receipt(args.job):
        raise ValueError('Inputs changed during generation; result not accepted')
    write_json(result / 'result.json', {'schema': SCHEMA, 'status': 'generated-unreviewed',
               'backend': 'official-local-vace', 'model': MODEL,
               'month': job['month'], 'start_frame': job['start_frame'],
               'frames': actual, 'deliver_frames': job['deliver_frames'],
               'fps': FPS, 'size': list(size), 'seed': job['seed'], 'steps': args.steps,
               'video_sha256': sha256_file(video), **provenance})
    print(f'Generated, unreviewed silent clip: {video}')


def collect_year(results, output):
    """Extract exactly 80 generated frames per month for the existing assembler."""
    results, output = Path(results).resolve(), Path(output).resolve()
    verified = []
    for month in range(1,13):
        folder = results / f'{month:02d}'
        meta = read_json(folder / 'result.json')
        video = folder / 'out_video.mp4'
        if (meta.get('schema') != SCHEMA or meta.get('status') != 'generated-unreviewed'
                or meta.get('month') != month or meta.get('start_frame') != 0
                or meta.get('frames') != 81 or meta.get('deliver_frames') != MONTH_FRAMES
                or probe(video)[0] != 81):
            raise ValueError(f'Month {month:02d} not a valid generated year clip')
        verified.append(video)
    if len({probe(p)[1] for p in verified}) != 1:
        raise ValueError('Generated monthly video dimensions differ')
    output.mkdir(parents=True, exist_ok=False)
    for month, video in enumerate(verified, 1):
        folder = output / f'{month:02d}'
        folder.mkdir()
        subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(video),
                        '-frames:v', str(MONTH_FRAMES), '-start_number', '0',
                        '-threads', '2', str(folder / 'frame-%05d.png')], check=True)
        if len(list(folder.glob('frame-*.png'))) != MONTH_FRAMES:
            raise ValueError(f'Month {month:02d} incomplete after decoding')
    print('960 generated chapter frames ready for silent editorial assembly; visual QA required')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest='action', required=True)
    q = sub.add_parser('prepare')
    for name in ('beauty', 'controls', 'output', 'prompt-file'):
        q.add_argument('--'+name, required=True)
    q.add_argument('--reference', action='append', required=True)
    q.add_argument('--seed', type=int, default=2026)
    q.add_argument('--month', type=int, default=1)
    q.add_argument('--start', type=int, default=0)
    q.add_argument('--frames', type=int, default=17)
    q.add_argument('--year', action='store_true')
    r = sub.add_parser('run')
    for name in ('job', 'vace-dir', 'checkpoint-dir', 'output'):
        r.add_argument('--'+name, required=True)
    r.add_argument('--steps', type=int, default=30)
    r.add_argument('--execute', action='store_true')
    c = sub.add_parser('collect-year')
    c.add_argument('--results', required=True)
    c.add_argument('--output', required=True)
    a = p.parse_args()
    if a.action == 'prepare':
        prepare(a)
    elif a.action == 'run':
        run_job(a)
    else:
        collect_year(a.results, a.output)


if __name__ == '__main__':
    main()
