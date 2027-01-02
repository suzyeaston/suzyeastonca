"""Export a labeled, frame-exact geometry review (never the generated film)."""
from __future__ import annotations

import argparse
import calendar
import hashlib
import json
from pathlib import Path
from PIL import Image
import subprocess
import tempfile

FPS=16
FRAMES=80
MONTHS=12
LABEL="PERFORMANCE + TRANSITION BLOCKING"
SUBLABEL="NOT THE WAN-GENERATED FILM"


def run(*args):
    subprocess.run(args,check=True)


def probe(path):
    return json.loads(subprocess.check_output([
        'ffprobe','-v','error','-count_frames','-show_streams','-show_format',
        '-of','json',str(path)],text=True))


def review(beauty, output, character_qa=False, physical_qa=False):
    width,height=(720,1280) if character_qa or physical_qa else (480,852)
    factor=width/480
    header=("LOCOMOTION + ACTING QA" if physical_qa else "CHARACTER SURFACE + PERFORMANCE QA" if character_qa else LABEL)
    beauty=Path(beauty).resolve()
    output=Path(output).resolve()
    if output.exists():
        raise FileExistsError(output)
    native=None
    for month in range(1,MONTHS+1):
        directory=beauty/f'{month:02d}'
        expected={f'frame-{f:05d}.png' for f in range(FRAMES)}
        if not directory.is_dir() or {p.name for p in directory.glob('frame-*.png')}!=expected:
            raise ValueError(f'Incomplete or ambiguous chapter {month}')
        for frame in sorted(directory.glob('frame-*.png')):
            with Image.open(frame) as im:
                if native is None:native=list(im.size)
                if list(im.size)!=native:raise ValueError(f'Mismatched frame size: {frame}')
                im.verify()
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='blocking-review-',dir=output.parent) as temp:
        temp=Path(temp)
        for month in range(1,MONTHS+1):
            # Preserve composition and native cadence. Lanczos is only playback
            # scaling; it adds no native detail. No generated interpolated frames.
            label=calendar.month_name[month].upper()+" 2026"
            vf=(
                f'scale={width}:{height}:flags=lanczos,setsar=1,'
                f'drawbox=x=0:y=0:w=iw:h={round(42*factor)}:color=0x09121d@0.94:t=fill,'
                f"drawtext=text='{header}':fontcolor=white:fontsize={round(15*factor)}:x={round(13*factor)}:y={round(5*factor)},"
                f"drawtext=text='{SUBLABEL}':fontcolor=0xa9c6d5:fontsize={round(12*factor)}:x={round(13*factor)}:y={round(23*factor)},"
                f'drawbox=x=0:y=ih-{round(31*factor)}:w=iw:h={round(31*factor)}:color=0x09121d@0.94:t=fill,'
                f"drawtext=text='{label}':fontcolor=white:fontsize={round(16*factor)}:x={round(13*factor)}:y=h-{round(24*factor)}"
            )
            run('ffmpeg','-nostdin','-v','error','-framerate',str(FPS),
                '-i',str(beauty/f'{month:02d}'/'frame-%05d.png'),
                '-frames:v',str(FRAMES),'-vf',vf,'-an','-c:v','libx264',
                '-preset','fast','-crf','17','-pix_fmt','yuv420p','-threads','2',
                str(temp/f'{month:02d}.mp4'))
        manifest=temp/'concat.txt'
        manifest.write_text(''.join(f"file '{month:02d}.mp4'\n" for month in range(1,MONTHS+1)))
        staged=temp/'review.mp4'
        run('ffmpeg','-nostdin','-v','error','-f','concat','-safe','0','-i',str(manifest),
            '-c','copy','-movflags','+faststart',str(staged))
        meta=probe(staged)
        streams=meta['streams']
        if len(streams)!=1 or streams[0]['codec_type']!='video':
            raise ValueError('Blocking review must be a silent video')
        v=streams[0]
        if (int(v['nb_read_frames'])!=FPS*60 or v['r_frame_rate']!='16/1'
                or abs(float(meta['format']['duration'])-60)>.001):
            raise ValueError('Blocking review has unexpected frame count, cadence or duration')
        # Decode entire file, not just its header.
        run('ffmpeg','-nostdin','-v','error','-xerror','-i',str(staged),'-f','null','-')
        staged.replace(output)
        print(json.dumps({'kind':'geometry-blocking-review','frames':960,'fps':16,
                          'duration':60,'sha256':hashlib.sha256(output.read_bytes()).hexdigest(),
                          'native_size':native,'playback_size':[width,height],
                          'audio':False,'output':str(output)},indent=2))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--beauty',required=True)
    parser.add_argument('--output',required=True)
    parser.add_argument('--character-qa',action='store_true',help='Character review header and 720p portrait playback')
    parser.add_argument('--physical-qa',action='store_true',help='Physical performance label and 720p portrait playback')
    cli=parser.parse_args()
    review(cli.beauty,cli.output,cli.character_qa,cli.physical_qa)
