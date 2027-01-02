#!/usr/bin/env python3
"""Original angle-labelled cinematics. Uses rigid optical framing of separately
painted viewpoints, not rubber-sheet/mesh deformation. The 3D orbit adapter
in orbit-camera.js is for real volumetric actors; this export is a staged edit.
All user artwork and personal timelines are passed in locally.
"""
import argparse, concurrent.futures, functools, json, math, os, subprocess, tempfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W,H=540,960
FPS=24
INTRO=60
CHAPTER=192
OUTRO=48
def ease(x):
    x=max(0.,min(1.,x));return x*x*(3.-2.*x)
def total_frames(chapters):return INTRO+CHAPTER*chapters+OUTRO
def shot_at(frame,count):
    """Frame-exact shot plan: two angle-labelled shots in each eight-second chapter."""
    if not isinstance(frame,int) or not 0<=frame<total_frames(count) or count<1:
        raise ValueError("frame out of range")
    if frame<INTRO:return 0,0,frame/INTRO,"intro"
    end=INTRO+CHAPTER*count
    if frame>=end:return count-1,0,(frame-end)/OUTRO,"outro"
    idx,local=divmod(frame-INTRO,CHAPTER)
    angle=0 if local<CHAPTER//2 else 1
    phase=(local%(CHAPTER//2))/(CHAPTER//2-1)
    return idx,angle,phase,"chapter"

def validate(project):
    c=project.get("chapters")
    if not isinstance(c,list) or not c:raise ValueError("No chapters")
    if len(c)>48:raise ValueError("Maximum 48 chapters")
    for ch in c:
        if len(ch.get("views",[]))!=2:raise ValueError("Each chapter needs two actual, angle-labelled art viewpoints")
        a,b=ch["views"]
        if a["file"]==b["file"] or a.get("azimuth")==b.get("azimuth"):raise ValueError("Supply distinct art and view angles")
        for v in (a,b):
            if not math.isfinite(v["azimuth"]):raise ValueError("Invalid azimuth")
            if not Path(v["file"]).is_file():raise ValueError("Missing artwork: "+v["file"])
            anchor=v.get("anchor",[.50,.50])
            if len(anchor)!=2 or any(not isinstance(p,(float,int)) or not 0<=p<=1 for p in anchor):raise ValueError("Invalid anchor")
        color=ch.get("color",[247,208,158])
        if len(color)!=3 or any(not 0<=int(x)<=255 for x in color):raise ValueError("Invalid RGB color")
    return project

def font(name,size):
    # Local fonts are optional; user can override font paths on macOS.
    maps={"title":["CINEMA_TITLE_FONT","/usr/share/fonts/truetype/artifacts/barlow-condensed/BarlowCondensed_700Bold.ttf","/System/Library/Fonts/Supplemental/Arial Bold.ttf","DejaVuSans-Bold.ttf"],
          "body":["CINEMA_BODY_FONT","/usr/share/fonts/truetype/artifacts/dm-sans/DMSans_400Regular.ttf","/System/Library/Fonts/Supplemental/Arial.ttf","DejaVuSans.ttf"],
          "mono":["CINEMA_MONO_FONT","/usr/share/fonts/truetype/artifacts/dm-mono/DMMono_400Regular.ttf","/System/Library/Fonts/Menlo.ttc","DejaVuSansMono.ttf"]}
    candidates=maps[name]
    for p in [os.getenv(candidates[0])] + candidates[1:]:
        if not p:continue
        try:return ImageFont.truetype(p,size)
        except OSError:pass
    return ImageFont.load_default(size=size)
HEAD=font("title",44); TITLE=font("title",87); BODY=font("body",23); MONO=font("mono",20)
def wrap(d,text,f,max_width):
    lines=[];current=""
    for word in text.split():
        trial=(current+" "+word).strip()
        if current and d.textlength(trial,font=f)>max_width:
            lines.append(current);current=word
        else:current=trial
    if current:lines.append(current)
    return lines
def grade():
    yy=np.arange(H)[:,None]/(H-1)
    grad=(np.clip((yy-.68)/.32,0,1)**1.7*.84 + np.clip((.12-yy)/.12,0,1)**1.6*.29)
    alpha=Image.fromarray(np.broadcast_to(np.uint8(np.clip(grad,0,1)*255),(H,W)).copy())
    im=Image.new("RGBA",(W,H),(7,10,25,0));im.putalpha(alpha);return im
SHADE=grade()
def overlay(im,layer,alpha=1):
    if alpha<=0:return im
    if alpha<1:
        layer=layer.copy();layer.putalpha(layer.getchannel("A").point(lambda x:round(x*alpha)))
    return Image.alpha_composite(im.convert("RGBA"),layer)
def make_caption(ch):
    layer=Image.new("RGBA",(W,H));d=ImageDraw.Draw(layer)
    col=tuple(ch.get("color",[247,208,158]))
    d.text((32,36),ch.get("month","").upper()+" / "+str(ch.get("year","")),font=MONO,fill=(*col,255),stroke_width=1,stroke_fill=(10,11,20,210))
    lines=wrap(d,ch.get("line",""),HEAD,W-64)
    detail=wrap(d,ch.get("detail",""),BODY,W-64)
    y=H-90-len(lines)*47-len(detail)*32
    for line in lines:
        d.text((32,y),line,font=HEAD,fill=(255,247,230,255),stroke_width=1,stroke_fill=(5,8,18,215));y+=47
    y+=5
    for line in detail:
        d.text((32,y),line,font=BODY,fill=(251,240,225,255),stroke_width=1,stroke_fill=(5,8,18,205));y+=32
    return layer

def rigid_crop(img,phase,angle,anchor):
    """Uniform crop with a one-directional truck and small lens move.
    No mesh remapping, row distortion, periodic oscillation, roll, or mirroring.
    """
    iw,ih=img.size
    # Keep camera travelling in screen direction and preserve portrait proportions.
    phase=ease(phase)
    scale=max(W/iw,H/ih)*(1.045+(.085*phase if angle==0 else .085*(1-phase)))
    cropw,croph=W/scale,H/scale
    # Viewpoint keyframes provide the actual painted azimuth. This rail only reframes.
    drift=(phase-.5)*.065*iw
    cx=min(iw-cropw/2,max(cropw/2,anchor[0]*iw+drift))
    cy=min(ih-croph/2,max(croph/2,anchor[1]*ih+(phase-.5)*.012*ih))
    return img.transform((W,H),Image.Transform.EXTENT,(cx-cropw/2,cy-croph/2,cx+cropw/2,cy+croph/2),Image.Resampling.BICUBIC)

RNG=np.random.default_rng(303); PARTICLES=RNG.random((60,6))
def environment(ch,t):
    """Sparse environmental motion, not screen-space waves or shapes on the actor."""
    layer=Image.new("RGBA",(W,H));d=ImageDraw.Draw(layer);motif=ch.get("motif","dust")
    col=tuple(ch.get("color",[247,208,158]))
    n={"rain":45,"snow":34,"petals":22,"stars":18,"dust":22,"sky":12,"film":15,"sound":10,"wave":14,"thread":12,"summer":13,"lantern":16}.get(motif,12)
    for j,(u,v,a,b,c,e) in enumerate(PARTICLES[:n]):
        x=(u*W-t*(3+14*a))%W
        y=(v*H+t*((80+65*c) if motif=="rain" else (6+17*c)))%H
        if W*.27<x<W*.73 and H*.08<y<H*.78:continue
        if motif=="rain":
            d.line((x,y,x-2,y+5+12*c),fill=(170,200,238,30+int(c*55)),width=1)
        else:
            opacity=int(30+65*c*(.65+.35*math.sin(t*1.5+j)))
            r=.5+1.4*c
            d.ellipse((x-r,y-r,x+r,y+r),fill=(*col,opacity))
    return layer

def occluder(n,center,color):
    """Brief straight foreground pass at selected match cuts. Hard, physical
    screen-space silhouette; depth-of-field edge, no wave or morph."""
    # 12 frames: a close post passes the lens at a constant speed.
    half=6
    if abs(n-center)>half:return None
    t=(n-center+half)/(2*half)
    x=(-.42+1.84*t)*W
    layer=Image.new("RGBA",(W,H));dr=ImageDraw.Draw(layer)
    width=W*.37
    shadow=tuple(int(v*.11) for v in color)
    dr.polygon([(x-width/2,-20),(x+width/2,-20),(x+width/2-20,H+20),(x-width/2-20,H+20)],fill=(*shadow,245))
    dr.line((x+width/2-6,-20,x+width/2-26,H+20),fill=(*tuple(int(v*.29) for v in color),130),width=4)
    return layer.filter(ImageFilter.GaussianBlur(4.0))

PROJ=None;PLATES=None;CAPS=None
def init(project):
    global PROJ,PLATES,CAPS
    PROJ=project;PLATES=[[Image.open(v["file"]).convert("RGB") for v in ch["views"]] for ch in project["chapters"]]
    CAPS=[make_caption(ch) for ch in project["chapters"]]
def frame_at(n):
    chs=PROJ["chapters"];i,angle,phase,section=shot_at(n,len(chs));ch=chs[i]
    # In intro and outro, retain the front-facing plate and continue the elegant rail.
    shot=ch["views"][angle]
    im=rigid_crop(PLATES[i][angle],phase,angle,shot.get("anchor",[.5,.5]))
    im=overlay(im,environment(ch,n/FPS))
    # A small subset of chapter transitions uses a foreground pass. This does NOT
    # interpolate geometry; the edit is made beneath the natural occlusion.
    if section=="chapter":
        for j in PROJ.get("occlusionChapters",[]):
            oc=occluder(n,INTRO+j*CHAPTER,tuple(ch.get("color",[247,208,158])))
            if oc is not None:im=overlay(im,oc)
    im=overlay(im,SHADE)
    if section=="chapter":
        local=(n-INTRO)%CHAPTER
        # Consistent caption across both actual camera angles.
        alpha=min(ease(local/9),ease((CHAPTER-1-local)/10))
        im=overlay(im,CAPS[i],alpha)
    else:
        layer=Image.new("RGBA",(W,H));d=ImageDraw.Draw(layer)
        if section=="intro":
            d.text((32,80),PROJ.get("credit",""),font=MONO,fill=(255,212,166,255),stroke_width=1,stroke_fill=(10,11,20,210))
            lines=wrap(d,PROJ["title"],TITLE,W-64)
            y=H-145-len(lines)*88
            for line in lines:
                d.text((32,y),line,font=TITLE,fill=(255,240,215,255),stroke_width=2,stroke_fill=(10,12,20,215));y+=88
            d.text((36,H-122),PROJ.get("subtitle",""),font=BODY,fill=(255,224,200,255))
        else:
            lines=wrap(d,PROJ.get("end","The next chapter."),HEAD,W-64)
            y=H-134-len(lines)*47
            for line in lines:
                d.text((32,y),line,font=HEAD,fill=(255,243,223,255),stroke_width=1,stroke_fill=(8,10,21,220));y+=47
        im=overlay(im,layer,ease(phase*4))
    return im.convert("RGB")

def segment(job):
    project,i,a,b,path=job;init(project)
    cmd=["ffmpeg","-y","-v","error","-f","rawvideo","-pixel_format","rgb24","-video_size",f"{W}x{H}","-framerate",str(FPS),"-i","-","-vf","scale=1080:1920:flags=neighbor","-an","-c:v","libx264","-crf","20","-preset","veryfast","-threads","1","-pix_fmt","yuv420p","-movflags","+faststart",str(path)]
    p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    try:
        for n in range(a,b):p.stdin.write(frame_at(n).tobytes())
    finally:p.stdin.close()
    if p.wait()!=0:raise RuntimeError("FFmpeg segment failed")
    print(f"Rendered segment {i}: {b-a} frames",flush=True)
    return path
def read_project(path):
    path=Path(path).resolve();p=json.loads(path.read_text())
    for ch in p["chapters"]:
        ch.setdefault("year",p.get("year",""))
        for v in ch["views"]:v["file"]=str((path.parent/v["file"]).resolve())
    return validate(p)
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project",required=True);parser.add_argument("--output",required=True)
    parser.add_argument("--preview",action="store_true",help="Save two angle stills per chapter as JPEG contact sheet")
    parser.add_argument("--workers",type=int,default=min(6,os.cpu_count() or 1))
    args=parser.parse_args();project=read_project(args.project);out=Path(args.output).resolve();out.parent.mkdir(parents=True,exist_ok=True);n=len(project["chapters"])
    init(project)
    if args.preview:
        thumb=(180,320);cols=6;rows=math.ceil(n*2/cols)
        canvas=Image.new("RGB",(thumb[0]*cols,thumb[1]*rows),(8,10,24))
        for i in range(n):
            for ang in range(2):
                k=i*2+ang;frame=INTRO+i*CHAPTER+24+ang*(CHAPTER//2)
                canvas.paste(frame_at(frame).resize(thumb,Image.Resampling.LANCZOS),(k%cols*thumb[0],k//cols*thumb[1]))
        canvas.save(out,quality=92);return
    end=INTRO+n*CHAPTER
    with tempfile.TemporaryDirectory(prefix="cinema-",dir=out.parent) as td:
        p=Path(td);ranges=[(0,INTRO)]+[(INTRO+i*CHAPTER,INTRO+(i+1)*CHAPTER) for i in range(n)]+[(end,end+OUTRO)]
        tasks=[(project,i,a,b,p/f"{i:03}.mp4") for i,(a,b) in enumerate(ranges)]
        with concurrent.futures.ProcessPoolExecutor(max_workers=max(1,args.workers)) as ex:
            paths=list(ex.map(segment,tasks))
        # Temporary names are controlled; escape apostrophes in parent path.
        txt=p/"concat.txt"
        txt.write_text("".join("file '"+str(f).replace("'","'\\''")+"'\n" for f in paths))
        subprocess.check_call(["ffmpeg","-y","-v","error","-f","concat","-safe","0","-i",str(txt),"-c","copy","-movflags","+faststart",str(out)])
if __name__=="__main__":main()
