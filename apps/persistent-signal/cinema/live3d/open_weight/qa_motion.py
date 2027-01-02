"""Audit render outputs before a physical-performance QA encode.

Checks actual geometry mattes and log; does not claim biometric likeness,
artistic approval, or inference quality. Private render paths stay local.
"""
import argparse
import json
from pathlib import Path
from PIL import Image

def audit(controls, render_log):
    root=Path(controls)
    log_lines=Path(render_log).read_text().splitlines()
    warnings=[line for line in log_lines if line.startswith('FOOT_IK_RESIDUAL')]
    frames=[tuple(map(int,line.split()[1:3])) for line in log_lines if line.startswith('FRAME ')]
    if frames!=[(m,f) for m in range(1,13) for f in range(80)]:
        raise ValueError('Render log does not describe one complete ordered year')
    if sum(line.startswith('CHAPTER_COMPLETE ') for line in log_lines)!=12:
        raise ValueError('Render log is missing chapter completion markers')
    # Stance target misses are printed by the actual rig evaluator.
    if warnings:
        raise ValueError(f'{len(warnings)} evaluated limb targets exceed 25mm')
    total=0
    bounds=[]
    min_pixels=None
    for month in range(1,13):
        folder=root/f'{month:02d}'
        expected={f'hero-mask-{f:05d}.png' for f in range(80)}
        if {p.name for p in folder.glob('hero-mask-*.png')}!=expected:
            raise ValueError(f'Incomplete or ambiguous silhouettes in month {month}')
        for file in sorted(folder.glob('hero-mask-*.png')):
            with Image.open(file) as im:
                mono=im.convert('L').point(lambda v:255 if v>128 else 0)
                area=mono.histogram()[255]
                box=mono.getbbox()
                w,h=mono.size
                if not box or area < .025*w*h:
                    raise ValueError(f'Heroine lost or severely occluded: {month}/{file.name}')
                if min(box[0],box[1],w-box[2],h-box[3])<2:
                    raise ValueError(f'Heroine clipped at image boundary: {month}/{file.name}')
                bounds.append([box[0]/w,box[1]/h,box[2]/w,box[3]/h])
                min_pixels=area if min_pixels is None else min(min_pixels,area)
                total+=1
    return {'kind':'physical-performance-geometry-QA','frames':total,
            'months':12,'out_of_frame_masks':0,'ik_residual_over_25mm':0,
            'minimum_hero_pixels':min_pixels,
            'union_normalized_bounds':[min(b[0] for b in bounds),min(b[1] for b in bounds),
                     max(b[2] for b in bounds),max(b[3] for b in bounds)],
            'requires_director_review':True,'wan_generated':False}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--controls',required=True)
    p.add_argument('--render-log',required=True)
    args=p.parse_args()
    print(json.dumps(audit(args.controls,args.render_log),indent=2))
