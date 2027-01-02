"""Encode all 12 numbered render directories into a silent, exact-timing MP4.
Photo/data remain local. Each title is editable via the same manifest.
FFmpeg filters add typography, not faux camera morphs.
"""
import argparse, json, subprocess
from PIL import ImageFont
from pathlib import Path
from year_plan import load_plan,timeline
def run(*args):subprocess.run(args,check=True)
def wrap_to_pixels(text,font,size,max_width,max_lines):
    metrics=ImageFont.truetype(str(font),size)
    lines=[]; current=""
    for word in text.split():
        candidate=f"{current} {word}".strip()
        if metrics.getlength(candidate)<=max_width:
            current=candidate
        else:
            if not current or metrics.getlength(word)>max_width:
                raise ValueError(f"Word cannot fit in {max_width}px: {word}")
            lines.append(current);current=word
    if current:lines.append(current)
    if len(lines)>max_lines:raise ValueError(f"Caption exceeds {max_lines} lines: {text}")
    return "\n".join(lines)
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--plan",required=True);p.add_argument("--frames",required=True);p.add_argument("--output",required=True)
    p.add_argument("--fps",type=int,default=8);p.add_argument("--seconds",type=int,default=5);p.add_argument("--width",type=int,default=540)
    p.add_argument("--font-dir",default="/usr/share/fonts/truetype/artifacts")
    a=p.parse_args();project=load_plan(a.plan);root=Path(a.frames).resolve();out=Path(a.output).resolve()
    work=out.parent/f".{out.stem}-edit";work.mkdir(exist_ok=True)
    f=Path(a.font_dir);bold=f/"barlow-condensed/BarlowCondensed_700Bold.ttf";body=f/"dm-sans/DMSans_400Regular.ttf";mono=f/"dm-mono/DMMono_400Regular.ttf"
    if not all(x.is_file() for x in (bold,body,mono)):raise ValueError("Provide the three OFL fonts listed in README")
    W=a.width;H=round(W*16/9/2)*2;scale=W/540
    n=lambda num:round(num*scale)
    enc=["-c:v","libx264","-crf","19","-pix_fmt","yuv420p","-r","24","-an"]
    def textfile(name,content):
        x=work/f"{name}.txt";x.write_text(content);return x
    def draw(font,file,size,x,y,color="white",spacing=5):
        return f"drawtext=fontfile='{font}':textfile='{file}':fontsize={n(size)}:fontcolor={color}:x={x}:y={y}:line_spacing={n(spacing)}:shadowcolor=black@0.55:shadowx=1:shadowy=2"
    def encode_month(i,c):
        files=sorted((root/f"{i:02}").glob("frame-*.png"))
        required=a.fps*a.seconds
        if len(files)!=required or any(x.name!=f"frame-{j:05}.png" for j,x in enumerate(files)):raise ValueError(f"Chapter {i:02} incomplete")
        color="0x"+"".join(f"{round(j*255):02x}" for j in c["accent"])
        m=textfile(f"month-{i}",c["month"].upper())
        t=textfile(f"title-{i}",wrap_to_pixels(c["title"],bold,n(40),W-n(48),2))
        d=textfile(f"detail-{i}",wrap_to_pixels(c["detail"],body,n(24),W-n(48),4))
        filter=",".join([f"scale={W}:{H}:flags=lanczos","fps=24",
             f"drawbox=x=0:y=0:w=iw:h={n(92)}:color=0x080c16@0.77:t=fill",
             f"drawbox=x={n(22)}:y={n(87)}:w={n(77)}:h={n(3)}:color={color}:t=fill",
             draw(mono,m,25,n(24),n(32),color),
             f"drawbox=x=0:y={n(720)}:w=iw:h=ih:color=0x080c16@0.89:t=fill",
             draw(bold,t,40,n(24),n(736),spacing=0),
             draw(body,d,24,n(24),n(835),spacing=3)])
        segment=work/f"{i:02}.mp4"
        run("ffmpeg","-hide_banner","-loglevel","error","-y","-framerate",str(a.fps),"-i",str(files[0].parent/"frame-%05d.png"),"-vf",filter,*enc,str(segment))
        return segment
    def card(which,text,sub,color):
        t=textfile(f"{which}-title",wrap_to_pixels(text,bold,n(70),W-n(48),3));b=textfile(f"{which}-sub",sub)
        seg=work/f"{which}.mp4"
        vf=",".join([f"drawbox=x={n(24)}:y={n(320)}:w={n(64)}:h={n(4)}:color={color}:t=fill",
            draw(bold,t,70,n(24),n(348),color,spacing=-4),draw(mono,b,20,n(25),n(645))])
        run("ffmpeg","-hide_banner","-loglevel","error","-y","-f","lavfi","-i",f"color=c=0x080e1e:s={W}x{H}:r=24:d=3","-vf",vf,*enc,str(seg))
        return seg
    segments=[card("intro",project["title"],project["subtitle"],"0xffd39a")]
    for i,c in enumerate(project["chapters"],1):segments.append(encode_month(i,c));print(f"ENCODED {i:02}",flush=True)
    segments.append(card("outro",project["end"],"2026 → 2027","0xa9e6e9"))
    concat=work/"concat.txt";concat.write_text("".join(f"file '{x}'\n" for x in segments))
    run("ffmpeg","-hide_banner","-loglevel","error","-y","-f","concat","-safe","0","-i",str(concat),"-c","copy","-movflags","+faststart",str(out))
    cue=out.with_suffix(".json");cue.write_text(json.dumps({"title":project["title"],"silent":True,"frameRate":24,"uniqueFramesPerSecond":a.fps,"cues":timeline(24,a.seconds)},indent=2))
if __name__=="__main__":main()
