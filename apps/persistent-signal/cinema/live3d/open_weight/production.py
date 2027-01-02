"""What I Carried: private production scheduling, real VACE transition shots,
and frame-accurate year assembly. No network, no still-image substitute.
The official local runner from #965 performs inference; this module plans,
validates and edits its results.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from vace_workflow import (FPS, MONTH_FRAMES, MODEL, SCHEMA, MONTHS,
    source_frame, validate_sequence, prepare_job, checked_image, read_json,
    write_json, year_indices, probe)

BRIDGE_HALF = 10
TOTAL = MONTH_FRAMES * 12
TREATMENT = Path(__file__).with_name('film_treatment.json')

def sha(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as f:
        for chunk in iter(lambda: f.read(1024*1024), b''):
            h.update(chunk)
    return h.hexdigest()

def treatment(path=TREATMENT):
    doc = read_json(path)
    chapters = doc['chapters']
    required = ('title','act','place','performance','look','texture','bridge')
    if doc.get('year') != 2026 or [x['month'] for x in chapters] != list(range(1,13)):
        raise ValueError('Production requires January through December 2026')
    if any(not isinstance(c.get(k),str) or not c[k].strip()
           for c in chapters for k in required):
        raise ValueError('Every chapter needs a complete shot direction')
    return doc

def resolve_reference(root, value):
    path = (root / value).resolve()
    checked_image(path)
    if ',' in str(path):
        raise ValueError('Reference path contains upstream delimiter')
    return path

def references(path):
    """Single permanent facial-identity reference plus each chapter's look.
    The private reference manifest may contain relative paths to local photos.
    Explicitly distinguish dates we do not know rather than inventing them.
    """
    path = Path(path).resolve()
    manifest = read_json(path)
    if [m['month'] for m in manifest['months']] != list(range(1,13)):
        raise ValueError('Need 12 ordered month references')
    root = path.parent
    identity = resolve_reference(root, manifest['identity'])
    out = []
    for c in manifest['months']:
        if c['status'] not in ('dated','confirmed','date-unconfirmed'):
            raise ValueError('Each look requires a provenance status')
        photo = resolve_reference(root, c['photo'])
        out.append((identity, photo, c['status']))
    return out

def records(beauty, controls):
    beauty, controls = Path(beauty), Path(controls)
    marker=controls/'source-purpose.json'
    if marker.exists() and read_json(marker).get('purpose')!='wan-conditioning':
        raise ValueError('Theatrical review shutters obscure Wan transition depth; render clean controls')
    all_frames = {(m,f):source_frame(beauty,controls,m,f)
                  for m in range(1,13) for f in range(MONTH_FRAMES)}
    az = validate_sequence(list(all_frames.values()))
    if not 700 <= az[-1]-az[0] <= 720 or max(b-a for a,b in zip(az,az[1:])) > 2:
        raise ValueError('Expected two smooth, continuous camera revolutions')
    return all_frames

def chapter_prompt(doc, chapter, status):
    notes = ('Reference 1 fixes facial identity ONLY. Reference 2 fixes the '
             'current chapter look. Preserve the same natural woman through '
             'the complete shot, never paste a picture or rotate her to fake camera motion.')
    if status == 'date-unconfirmed':
        notes += ' This dated look is uncertain; treat wardrobe as interpretive, not historical fact.'
    return ' '.join((doc['visual_language'], doc['character'], notes,
         'Preserve the moving geometric depth, actual subject translation and real camera parallax. '
         'Follow the authored step and stop cadence: planted foot contacts do not slide, '
         'weight transfers over the supporting leg, knees bend naturally, hips and shoulders '
         'counter-rotate; hands and gaze lead deliberate actions. Do not replace walking '
         'with an idle pose or make the floor glide beneath stationary feet. '
         'Natural breathing, blinking, hands, hair and cloth; keep surfaces and buildings stable. '
         'Genuine animated performance, no still-to-still morph of the face.',
         chapter['place'], chapter['performance'], chapter['look'], chapter['texture'],
         'No titles, captions, logos, heavy coat, mannequin, photographic cutout, '
         'extra limbs, warped face or melting architectural lines.'))

def bridge_indices(month):
    """21 frames for 20 displayed frames spanning each interior month boundary."""
    if type(month) is not int or not 1 <= month < 12:
        raise ValueError('Bridge month must be 1..11')
    return ([(month,f) for f in range(MONTH_FRAMES-BRIDGE_HALF,MONTH_FRAMES)] +
            [(month+1,f) for f in range(BRIDGE_HALF+1)])

def receipt(folder, job):
    """Lock the exact inputs, including photos and local depth control."""
    folder = Path(folder)
    input_files = [folder/'job.json', folder/'depth.mp4']
    input_files.extend(Path(p) for p in job['reference_images'])
    write_json(folder/'input-receipt.json', {
        'job_sha256': sha(input_files[0]), 'depth_sha256':sha(input_files[1]),
        'reference_sha256':[sha(p) for p in input_files[2:]]})

def verify_receipt(folder):
    folder=Path(folder)
    job=read_json(folder/'job.json')
    r=read_json(folder/'input-receipt.json')
    if r['job_sha256']!=sha(folder/'job.json') or r['depth_sha256']!=sha(folder/'depth.mp4'):
        raise ValueError('Job or geometry control changed; prepare a new job')
    if r['reference_sha256']!=[sha(p) for p in job['reference_images']]:
        raise ValueError('Identity references changed; prepare a new job')
    return job, r

def prepare_chapters(beauty, controls, refs, output, plan=TREATMENT, seed=2026):
    doc, photos, all_frames=treatment(plan),references(refs),records(beauty,controls)
    output=Path(output).resolve()
    output.mkdir(parents=True,exist_ok=False)
    for month, (identity, photo, status) in enumerate(photos,1):
        folder=output/f'{month:02d}'
        job=prepare_job([all_frames[k] for k in year_indices(month)],folder,
             chapter_prompt(doc,doc['chapters'][month-1],status),
             list(dict.fromkeys([identity,photo])),seed,MONTH_FRAMES,month==12)
        receipt(folder,job)
    write_json(output/'production.json', {'title':doc['title'],'status':'controls-only',
         'model':MODEL,'fps':FPS,'frames':TOTAL,'chapter_jobs':12,'bridge_jobs':11})

def verified_clip(job_dir, result_dir):
    """Reject preview footage, mismatched render manifests and stale assets."""
    job, r=verify_receipt(job_dir)
    result_dir=Path(result_dir)
    result=read_json(result_dir/'result.json')
    if (result.get('status')!='generated-unreviewed' or result.get('schema')!=SCHEMA
        or result.get('model')!=MODEL or result.get('backend')!='official-local-vace'):
        raise ValueError('Expected an actual local VACE render result')
    if result.get('job_sha256')!=r['job_sha256'] or result.get('input_receipt_sha256')!=sha(Path(job_dir)/'input-receipt.json'):
        raise ValueError('Result not linked to this exact production job and receipt')
    for key in ('month','start_frame','frames','deliver_frames','seed','fps'):
        if result.get(key)!=job[key]:
            raise ValueError(f'Result disagrees with job: {key}')
    video=result_dir/'out_video.mp4'
    if result.get('video_sha256')!=sha(video):
        raise ValueError('Generated footage changed after inference')
    count,size=probe(video)
    if count!=job['frames'] or tuple(result['size'])!=size:
        raise ValueError('Generated clip frame count or dimensions changed')
    return video,size

def render_queue(jobs,results,vace_dir,checkpoint_dir,kind,steps=35,execute=False):
    """Resume completed jobs only when receipt and video hashes still match.
    The official local CUDA runner is deliberately the multi-reference
    production backend. Dry run never invokes model inference.
    """
    if kind not in ('chapter','bridge') or not 1<=steps<=100:
        raise ValueError('Unknown production queue or sampling step count')
    jobs,results=Path(jobs).resolve(),Path(results).resolve()
    count=12 if kind=='chapter' else 11
    pending=[]
    for m in range(1,count+1):
        job_path=jobs/f'{m:02d}'
        job,_=verify_receipt(job_path)
        if job['frames']!=(81 if kind=='chapter' else 21):
            raise ValueError(f'Wrong frame count for {kind} {m:02d}')
        result_dir=results/f'{m:02d}'
        if result_dir.exists():
            verified_clip(job_path,result_dir)
        else:
            pending.append(m)
    if not execute:
        print(json.dumps({'kind':kind,'completed':count-len(pending),
              'pending':pending,'steps':steps,'status':'dry-run'},indent=2))
        return
    if not (Path(vace_dir)/'vace/vace_wan_inference.py').is_file() or not Path(checkpoint_dir).is_dir():
        raise ValueError('Install local official VACE code and weights before execution')
    # Test CUDA before creating a partial result tree.
    subprocess.run([sys.executable,'-c','import torch; assert torch.cuda.is_available(), "CUDA required"'],check=True)
    results.mkdir(parents=True,exist_ok=True)
    for m in pending:
        job_path=jobs/f'{m:02d}'
        result_dir=results/f'{m:02d}'
        command=[sys.executable,str(Path(__file__).with_name('vace_workflow.py')),
                 'run','--job',str(job_path/'job.json'),'--vace-dir',str(Path(vace_dir).resolve()),
                 '--checkpoint-dir',str(Path(checkpoint_dir).resolve()),'--output',str(result_dir),
                 '--steps',str(steps),'--execute']
        print(f'RENDER {kind} {m:02d}',flush=True)
        subprocess.run(command,check=True)
        verified_clip(job_path,result_dir)

def extract_frame(video,frame,dest):
    subprocess.run(['ffmpeg','-v','error','-nostdin','-i',str(video),
                    '-vf',f'select=eq(n\\,{frame})','-frames:v','1','-threads','1',
                    str(dest)],check=True)
    checked_image(dest)
    return dest

def prepare_bridges(beauty,controls,refs,chapter_jobs,chapter_results,output,
                    plan=TREATMENT,seed=2026):
    doc,photos,all_frames=treatment(plan),references(refs),records(beauty,controls)
    jobs,results=Path(chapter_jobs),Path(chapter_results)
    # All chapter renders must be present before generating transition jobs.
    clips=[verified_clip(jobs/f'{m:02d}',results/f'{m:02d}')[0]
           for m in range(1,13)]
    output=Path(output).resolve()
    output.mkdir(parents=True,exist_ok=False)
    anchor_dir=output/'anchors';anchor_dir.mkdir()
    for m in range(1,12):
        # Extract the actual neighbouring generated frames at the replacement
        # window's endpoints, not Blender beauty frames or photographic cutouts.
        prev=extract_frame(clips[m-1],MONTH_FRAMES-BRIDGE_HALF-1,
                           anchor_dir/f'{m:02d}-out.png')
        nxt=extract_frame(clips[m],BRIDGE_HALF,
                          anchor_dir/f'{m:02d}-in.png')
        c,d=doc['chapters'][m-1:m+1]
        prompt=' '.join((doc['visual_language'],doc['character'],
            'A continuous, physically moving camera shot. Reference 1 is the '
            'permanent facial identity; references 2 and 3 depict the outgoing and '
            'incoming generated performance. Preserve the same face, body and '
            'direction. Respect the outgoing and incoming planted footsteps; no sliding, '
            'duplicating legs, freezing the person or resetting the walking phase. '
            'Match the motion and composition of both endpoint images; '
            'the environment changes materially, not the person or camera.',
            c['place'],c['bridge'],d['place'],d['look'],
            'Animated world transformation, natural acting, stable architecture, '
            'no optical dissolve, screen warping or imposed text.'))
        # VACE's image references guide continuity; they are not hard keyframes.
        folder=output/f'{m:02d}'
        job=prepare_job([all_frames[k] for k in bridge_indices(m)],folder,prompt,
                        [photos[m-1][0],prev,nxt],seed,2*BRIDGE_HALF)
        receipt(folder,job)
    write_json(output/'production.json', {'title':doc['title'],'status':'controls-only',
        'model':MODEL,'fps':FPS,'bridge_jobs':11,'display_frames':22*BRIDGE_HALF})

def edit_schedule():
    """Partition the exact year rail: body, generated bridge, body, ..."""
    result=[]
    for month in range(1,13):
        first=0 if month==1 else BRIDGE_HALF
        end=MONTH_FRAMES if month==12 else MONTH_FRAMES-BRIDGE_HALF
        result.append(('chapter',month,first,end))
        if month<12:
            result.append(('bridge',month,0,2*BRIDGE_HALF))
    return result

def assemble(chapter_jobs,chapter_results,bridge_jobs,bridge_results,output):
    """All 23 generated jobs are mandatory. No proxy, freeze, cross-dissolve,
    fabricated interpolation, or missing chapter. Full-frame silent QA cut."""
    cj,cr,bj,br=map(Path,(chapter_jobs,chapter_results,bridge_jobs,bridge_results))
    schedule=edit_schedule()
    files=[];sizes=set();entries=[];cursor=0
    for kind,m,start,end in schedule:
        jobs,results=(cj,cr) if kind=='chapter' else (bj,br)
        video,size=verified_clip(jobs/f'{m:02d}',results/f'{m:02d}')
        sizes.add(size);files.append(video)
        entries.append(dict(kind=kind,month=m,source=[start,end],
                            timeline=[cursor,cursor+end-start],sha256=sha(video)))
        cursor+=end-start
    if cursor!=TOTAL or len(sizes)!=1:
        raise ValueError('Edit must preserve 960 frames and uniform frame dimensions')
    out=Path(output).resolve()
    if out.exists() or out.with_suffix('.json').exists():
        raise FileExistsError('QA output already exists; choose a new version')
    out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as td:
        # Trim and encode local segments separately; avoid 23 concurrent decoders.
        folder=Path(td)
        for i,(video,entry) in enumerate(zip(files,entries)):
            start,end=entry['source']
            subprocess.run(['ffmpeg','-v','error','-nostdin','-i',str(video),
                '-vf',f'trim=start_frame={start}:end_frame={end},setpts=PTS-STARTPTS',
                '-an','-map_metadata','-1','-c:v','libx264','-crf','17','-pix_fmt','yuv420p',
                '-r',str(FPS),'-fps_mode','cfr','-threads','2',str(folder/f'{i:02d}.mp4')],check=True)
            if probe(folder/f'{i:02d}.mp4')[0]!=end-start:
                raise ValueError('Trimmed shot frame count mismatch')
        concat=folder/'concat.txt'
        concat.write_text(''.join(f"file '{i:02d}.mp4'\n" for i in range(len(files))))
        video=folder/'film.mp4'
        subprocess.run(['ffmpeg','-v','error','-nostdin','-f','concat','-safe','0',
                        '-i',str(concat),'-c','copy','-movflags','+faststart',str(video)],check=True)
        if probe(video)!=(TOTAL,next(iter(sizes))):
            raise ValueError('Final film failed frame count or dimension validation')
        subprocess.run(['ffmpeg','-v','error','-nostdin','-i',str(video),'-f','null','-'],check=True)
        os.replace(video,out)
    write_json(out.with_suffix('.json'),{'title':'What I Carried','status':'generated-unreviewed',
         'fps':FPS,'frames':TOTAL,'seconds':TOTAL/FPS,'silent':True,
         'months':[dict(month=name,start_frame=i*MONTH_FRAMES,end_frame=(i+1)*MONTH_FRAMES)
                   for i,name in enumerate(MONTHS)],
         'edit':entries,'sha256':sha(out),'review_required':
         ['identity across all angles','articulated acting','hands and eyes','architectural fidelity',
          'eleven bridge seams','emotional arc','wardrobe continuity']})

def main():
    p=argparse.ArgumentParser(description=__doc__)
    s=p.add_subparsers(dest='mode',required=True)
    for mode in ('prepare-chapters','prepare-bridges'):
        c=s.add_parser(mode)
        for name in ('beauty','controls','refs','output'):
            c.add_argument('--'+name,required=True)
        c.add_argument('--plan',default=TREATMENT)
        c.add_argument('--seed',type=int,default=2026)
        if mode=='prepare-bridges':
            for name in ('chapter-jobs','chapter-results'):
                c.add_argument('--'+name,required=True)
    r=s.add_parser('render-queue')
    for name in ('jobs','results','vace-dir','checkpoint-dir'):
        r.add_argument('--'+name,required=True)
    r.add_argument('--kind',choices=('chapter','bridge'),required=True)
    r.add_argument('--steps',type=int,default=35)
    r.add_argument('--execute',action='store_true')
    a=s.add_parser('assemble')
    for name in ('chapter-jobs','chapter-results','bridge-jobs','bridge-results','output'):
        a.add_argument('--'+name,required=True)
    a=p.parse_args()
    if a.mode=='prepare-chapters':
        prepare_chapters(a.beauty,a.controls,a.refs,a.output,a.plan,a.seed)
    elif a.mode=='prepare-bridges':
        prepare_bridges(a.beauty,a.controls,a.refs,a.chapter_jobs,a.chapter_results,a.output,a.plan,a.seed)
    elif a.mode=='render-queue':
        render_queue(a.jobs,a.results,a.vace_dir,a.checkpoint_dir,a.kind,a.steps,a.execute)
    else:
        assemble(a.chapter_jobs,a.chapter_results,a.bridge_jobs,a.bridge_results,a.output)

if __name__=='__main__':
    main()
