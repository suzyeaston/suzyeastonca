"""Original cinematic art-direction cut, not a reconstructed 3D performance.

Twenty-four distinct photo-guided integrated concept shots (two per chapter),
with disciplined match cuts, optical push/truck motion, a separate animated
perspective atmosphere layer, and stable editorial typography. All source art,
photo references and personal manifests remain private local inputs. Keep the
connected 3D rig as a separate technical prototype; stills cannot establish a
continuous real-world human camera orbit or natural body motion.
"""
from __future__ import annotations
import argparse, hashlib, json, math, random, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np
from year_plan import load_plan, timeline, MONTHS

FPS = 24
W,H = 720,1280
OW,OH = 360,640
DEFAULT_FONTS = Path("/usr/share/fonts/truetype/artifacts")

def load_shots(path):
    path=Path(path)
    d=json.loads(path.read_text())
    entries=d["chapters"]
    if [e["month"] for e in entries]!=list(MONTHS):
        raise ValueError("Exactly 12 ordered months are required")
    seen=set()
    for e in entries:
        if len(e["shots"])!=2:
            raise ValueError("Each month requires two distinct camera keyframes")
        for s in e["shots"]:
            p=(path.parent/s["file"]).resolve()
            if not p.is_file():raise FileNotFoundError(p)
            with Image.open(p) as im: iw,ih=im.size
            bounds=s.get("bounds")
            if bounds is None:
                n=s.get("panels",3);i=s["panel"]
                if type(i) is not int or not 0<=i<n:raise ValueError("Invalid panel")
                bounds=[i/n,0,(i+1)/n,1]
            if not (len(bounds)==4 and 0<=bounds[0]<bounds[2]<=1 and 0<=bounds[1]<bounds[3]<=1):
                raise ValueError("Invalid crop bounds")
            x0,y0,x1,y1=[round(a*b) for a,b in zip(bounds,(iw,ih,iw,ih))]
            # Preserve the intended tile, excluding only the seam pixel.
            if x0>0:x0+=1
            if x1<iw:x1-=1
            key=(hashlib.sha256(p.read_bytes()).hexdigest(),x0,y0,x1,y1)
            if key in seen:raise ValueError("Reused visual keyframe")
            seen.add(key)
            s.update({"file":str(p),"crop":(x0,y0,x1-x0,y1-y0)})
    return entries

def wrap(txt,font,size,max_px,max_lines):
    f=ImageFont.truetype(str(font),size);lines=[];line=""
    for word in txt.split():
        cand=(line+" "+word).strip()
        if f.getlength(cand)<=max_px:line=cand
        else:
            if not line or f.getlength(word)>max_px:raise ValueError(f"Word too wide: {word}")
            lines.append(line);line=word
    if line:lines.append(line)
    if len(lines)>max_lines:raise ValueError(f"Text exceeds {max_lines} lines: {txt}")
    return "\n".join(lines)

def atmosphere(month, shot, frames, dark=False):
    """Separate synthetic 3D particle field (not an image warp or a face filter).
    Slow depth-dependent trucking, perspective, and physically small highlights.
    All glyphs and gradients belong to the independent compositing layer.
    """
    rng=random.Random(month*101+shot*7+991)
    rain=month in (0,1,8,10)
    palette=[(209,228,242),(175,210,236),(236,189,142),(190,212,172),(215,228,242),(239,216,167),
             (222,214,160),(247,212,151),(240,183,126),(206,197,241),(157,201,241),(211,221,243)]
    color=palette[month%12]
    particles=[(rng.uniform(-1.7,1.7),rng.uniform(-1.15,1.15),rng.uniform(.75,3.7),
                rng.uniform(.12,.54),rng.uniform(0,2*math.pi),rng.uniform(.35,1.25)) for _ in range(38 if rain else 30)]
    # Transparent top and bottom scrims, no opaque UI panel.
    y=np.arange(OH,dtype=np.float32)/OH
    bottom=np.clip((y-.65)/.30,0,1)**1.85
    top=np.maximum(0,1-y/.17)**2*.33
    alpha=np.minimum(1,bottom*.85+top)
    if dark:alpha=np.minimum(.86,alpha*.52+.38)
    base=np.zeros((OH,OW,4),dtype=np.uint8)
    base[:,:,:3]=[4,7,12];base[:,:,3]=(alpha[:,None]*255).astype(np.uint8)
    baseim=Image.fromarray(base)
    for k in range(frames):
        t=k/FPS
        layer=Image.new("RGBA",(OW,OH));d=ImageDraw.Draw(layer)
        for X,Y,Z,s,phase,rad in particles:
            # Continuous separate depth field; close specks move more quickly.
            xx=X-.045*t+math.sin(t*.43+phase)*.018
            yy=((Y+(s*0.65*t if rain else -s*.12*t)+1.1)%2.2)-1.1
            px=OW/2+xx/Z*OW*.72;py=OH/2+yy/Z*OH*.77
            if not 0<px<OW or not 0<py<OH:continue
            # Clear centre portrait and lower text safe area.
            if .23*OW<px<.77*OW and .12*OH<py<.70*OH:continue
            a=int((.51+.49*math.sin(t*1.3+phase))*(26 if rain else 34)/max(1,Z*.82))
            if a<6:continue
            rr=max(.45,rad/Z)
            if rain:d.line((px,py,px-2/Z,py-10/Z),fill=(*color,a),width=1)
            else:d.ellipse((px-rr,py-rr,px+rr,py+rr),fill=(*color,a))
        yield Image.alpha_composite(layer,baseim).tobytes()

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--plan",required=True);ap.add_argument("--shots",required=True);ap.add_argument("--output",required=True)
    ap.add_argument("--font-dir",default=str(DEFAULT_FONTS));ap.add_argument("--preview-month",type=int)
    cfg=ap.parse_args()
    plan=load_plan(cfg.plan,require_images=False);shots=load_shots(cfg.shots)
    out=Path(cfg.output).resolve();out.parent.mkdir(parents=True,exist_ok=True)
    work=out.parent/f".{out.stem}-cinema";work.mkdir(exist_ok=True)
    f=Path(cfg.font_dir)
    bold=f/"barlow-condensed/BarlowCondensed_700Bold.ttf"
    body=f/"dm-sans/DMSans_400Regular.ttf"
    mono=f/"dm-mono/DMMono_400Regular.ttf"
    serif=f/"cormorant-garamond/CormorantGaramond_700Bold.ttf"
    for font in (bold,body,mono,serif):
        if not font.is_file():raise FileNotFoundError(font)
    def file(name,txt):
        p=work/(name+".txt");p.write_text(txt);return p
    def draw(font,p,size,x,y,color="white",line=3,shadow=1):
        return f"drawtext=fontfile='{font}':textfile='{p}':fontsize={size}:fontcolor={color}:x={x}:y={y}:line_spacing={line}:shadowcolor=black@0.65:shadowx={shadow}:shadowy=2"
    def render(i,j,frames,which=None):
        c=plan["chapters"][i];s=shots[i]["shots"][j]
        x,y,w,h=s["crop"];m=c["month"].upper()
        name=f"{i+1:02}-{j+1}" if which is None else which
        segment=work/f"{name}.mp4"
        # Upsampled before zoompan, for smooth fractional-pixel movement.
        # This is deliberately a small optical move across a keyframe, not
        # optical-flow morphing or a claim of a new captured perspective.
        phase=f"(1-cos(PI*on/{frames-1}))/2"
        z=f"1.015+0.050*{phase}" if j==0 else f"1.065-0.045*{phase}"
        pan=f"iw/2-iw/zoom/2+iw*0.008*({phase}-0.5)*{'1' if j==0 else '-1'}"
        zoom=f"zoompan=z='{z}':x='{pan}':y='ih/2-ih/zoom/2':d={frames}:s={W}x{H}:fps={FPS}"
        v=(f"[0:v]crop={w}:{h}:{x}:{y},scale=1440:2560:force_original_aspect_ratio=increase:flags=lanczos,"
           f"crop=1440:2560,setsar=1,{zoom}[plate];"
           f"[1:v]scale={W}:{H}:flags=bilinear[atmos];[plate][atmos]overlay=shortest=1,")
        color="0x"+''.join(f"{round(a*255):02x}" for a in c["accent"])
        if which:
            title=plan["title"] if which=="intro" else plan["end"]
            line=wrap(title,serif,92,W-90,3)
            t=file(name+"-title",line);sub=file(name+"-sub",plan["subtitle"] if which=="intro" else "2026  /  2027")
            v+=draw(serif,t,92,46,505,color="0xf7f0e0",line=-5,shadow=2)+","+draw(mono,sub,28,50,854,color="0xf7f0e0")
            v+=","+("fade=t=in:st=0:d=0.38" if which=="intro" else "fade=t=out:st=2.45:d=0.55")
        else:
            t=file(f"{i+1:02}-title",wrap(c["title"],bold,46,W-88,2))
            b=file(f"{i+1:02}-detail",wrap(c["detail"],body,27,W-88,4))
            label=file(f"{i+1:02}-month",m)
            tl=t.read_text().count("\n")+1;bl=b.read_text().count("\n")+1
            # Fit within mobile playback safe area, including two-line headline.
            by=H-115-(bl*32+5)
            ty=by-12-tl*48
            if ty<860:raise ValueError(f"Caption too tall: {m}")
            v+=draw(mono,label,25,44,51,color=color)+","+draw(bold,t,46,44,ty,line=0)+","+draw(body,b,27,44,by,line=5)
        cmd=["ffmpeg","-hide_banner","-loglevel","error","-y","-filter_complex_threads","2",
             "-i",s["file"],"-f","rawvideo","-pixel_format","rgba","-video_size",f"{OW}x{OH}","-framerate",str(FPS),"-i","pipe:0",
             "-filter_complex",v,"-frames:v",str(frames),"-c:v","libx264","-preset","veryfast","-crf","18","-threads","2","-pix_fmt","yuv420p","-an",str(segment)]
        p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
        try:
            for data in atmosphere(i,j,frames,dark=which is not None):p.stdin.write(data)
        finally:
            p.stdin.close()
        if p.wait():raise RuntimeError(f"Encoding failed: {name}")
        print(f"ENCODED {name} {frames}",flush=True)
        return segment
    if cfg.preview_month:
        i=cfg.preview_month-1
        if not 0<=i<12:raise ValueError("Preview month must be 1–12")
        seq=[render(i,0,60),render(i,1,60)]
    else:
        seq=[render(0,0,72,"intro")]
        for i in range(12):seq.extend((render(i,0,60),render(i,1,60)))
        seq.append(render(11,1,72,"outro"))
    concat=work/"concat.txt";concat.write_text("".join(f"file '{p}'\n" for p in seq))
    subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-f","concat","-safe","0","-i",str(concat),"-c","copy","-movflags","+faststart",str(out)],check=True)
    if not cfg.preview_month:
        out.with_suffix(".json").write_text(json.dumps({"title":plan["title"],"silent":True,"frameRate":FPS,"visualTechnique":"photoreal concept keyframes; matched editorial angles and optical movement; not continuous captured 3D motion","cues":timeline(FPS,5)},indent=2))
if __name__=="__main__":main()
