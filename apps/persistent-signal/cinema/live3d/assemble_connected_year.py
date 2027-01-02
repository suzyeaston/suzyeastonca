"""Encode the connected heroine’s twelve physical sets into a silent review cut.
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
    p.add_argument("--fps",type=int,default=12);p.add_argument("--seconds",type=int,default=5);p.add_argument("--width",type=int,default=540)
    p.add_argument("--font-dir",default="/usr/share/fonts/truetype/artifacts")
    a=p.parse_args();project=load_plan(a.plan,require_images=False);root=Path(a.frames).resolve();out=Path(a.output).resolve()
    work=out.parent/f".{out.stem}-edit";work.mkdir(exist_ok=True)
    f=Path(a.font_dir);bold=f/"barlow-condensed/BarlowCondensed_700Bold.ttf";body=f/"dm-sans/DMSans_400Regular.ttf";mono=f/"dm-mono/DMMono_400Regular.ttf"
    if not all(x.is_file() for x in (bold,body,mono)):raise ValueError("Provide the three OFL fonts listed in README")
    W=a.width;H=round(W*16/9/2)*2;scale=W/540
    n=lambda num:round(num*scale)
    enc=["-c:v","libx264","-preset","veryfast","-threads","2","-crf","18","-pix_fmt","yuv420p","-r","24","-an"]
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
        t=textfile(f"title-{i}",wrap_to_pixels(c["title"],bold,n(33),W-n(40),2))
        d=textfile(f"detail-{i}",wrap_to_pixels(c["detail"],body,n(21),W-n(40),4))
        # Preserve the entire original portrait composition; the modest matte
        # is outside the 3D view rather than hiding the performer’s feet.
        title_lines=t.read_text().count("\n")+1
        title_y=n(793)
        detail_y=title_y+n(36*title_lines+5)
        if detail_y+n(24*(d.read_text().count("\n")+1))>H-n(8):
            raise ValueError(f"Chapter {i:02} title and detail exceed the editorial matte")
        # Extend the periphery with the same footage, then place the unwarped
        # camera image above the caption area. No motion interpolation.
        picture_h=n(784);picture_w=round(picture_h*9/16/2)*2
        graph=(f"[0:v]fps=24,split=2[bg][fg];"
          f"[bg]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=25:2,eq=brightness=-0.12[back];"
          f"[fg]scale={picture_w}:{picture_h}:flags=lanczos[front];"
          f"[back][front]overlay=(W-w)/2:0:shortest=1,"
          f"drawbox=x=0:y={picture_h}:w=iw:h=ih:color=0x0b111b:t=fill,"
          f"drawbox=x={n(20)}:y={picture_h}:w={n(58)}:h={n(3)}:color={color}:t=fill,"
          +draw(mono,m,22,n(17),n(17),color)+","
          +draw(bold,t,33,n(20),title_y,spacing=0)+","
          +draw(body,d,21,n(20),detail_y,spacing=3))
        segment=work/f"{i:02}.mp4"
        run("ffmpeg","-hide_banner","-loglevel","error","-y","-filter_complex_threads","2","-framerate",str(a.fps),"-i",str(files[0].parent/"frame-%05d.png"),"-filter_complex",graph,*enc,str(segment))
        return segment
    def card(which,text,sub,color):
        t=textfile(f"{which}-title",wrap_to_pixels(text,bold,n(70),W-n(48),3));b=textfile(f"{which}-sub",sub)
        seg=work/f"{which}.mp4"
        first=root/("01" if which=="intro" else "12")/("frame-00000.png" if which=="intro" else f"frame-{a.fps*a.seconds-1:05}.png")
        vf=",".join([f"scale={W}:{H}:flags=lanczos","eq=brightness=-0.18:saturation=0.78",
            f"drawbox=x=0:y=0:w=iw:h=ih:color=0x060b15@0.58:t=fill",
            f"drawbox=x={n(24)}:y={n(320)}:w={n(64)}:h={n(4)}:color={color}:t=fill",
            draw(bold,t,70,n(24),n(348),color,spacing=-4),draw(mono,b,20,n(25),n(645)),
            "fade=t=in:st=0:d=0.35" if which=="intro" else "fade=t=out:st=2.5:d=0.5"])
        run("ffmpeg","-hide_banner","-loglevel","error","-y","-loop","1","-framerate","24","-i",str(first),"-t","3","-vf",vf,*enc,str(seg))
        return seg
    segments=[card("intro",project["title"],project["subtitle"],"0xffd39a")]
    for i,c in enumerate(project["chapters"],1):segments.append(encode_month(i,c));print(f"ENCODED {i:02}",flush=True)
    segments.append(card("outro",project["end"],"2026 / 2027","0xa9e6e9"))
    concat=work/"concat.txt";concat.write_text("".join(f"file '{x}'\n" for x in segments))
    run("ffmpeg","-hide_banner","-loglevel","error","-y","-f","concat","-safe","0","-i",str(concat),"-c","copy","-movflags","+faststart",str(out))
    cue=out.with_suffix(".json");cue.write_text(json.dumps({"title":project["title"],"silent":True,"frameRate":24,"uniqueFramesPerSecond":a.fps,"cues":timeline(24,a.seconds)},indent=2))
if __name__=="__main__":main()
