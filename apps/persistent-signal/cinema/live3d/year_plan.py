"""Strict full-year chapter plan. Images and dates are supplied locally only.

The orbit is a global perspective camera path. Each chapter has a fixed
radial orientation and its own physical set. The identity sculpture is a
photographic relief, not a substitute face scan or a skinned human avatar.
"""
import json, math, hashlib
from pathlib import Path
MONTHS=("January","February","March","April","May","June","July","August","September","October","November","December")
MOTIFS=("guitar","film","sound","forest","airport","circuit","moving","baseball","stars","toaster","keys","ferry")
REFERENCE_STATUS=("confirmed","dated","date-unconfirmed")
def load_plan(path, require_images=True):
    path=Path(path)
    v=json.loads(path.read_text())
    chapters=v["chapters"]
    if len(chapters)!=12 or [c["month"] for c in chapters]!=list(MONTHS):
        raise ValueError("Exactly 12 ordered chapters are required")
    seen=set()
    for c in chapters:
        if c["motif"] not in MOTIFS or c["reference_status"] not in REFERENCE_STATUS:
            raise ValueError("Unsupported motif or reference status")
        if not c["title"].strip() or not c["detail"].strip():
            raise ValueError("Every chapter needs a title and detail")
        if len(c["accent"])!=3 or not all(type(n) in (int,float) and math.isfinite(n) and 0<=n<=1 for n in c["accent"]):
            raise ValueError("Accent must be RGB in [0,1]")
        file=(path.parent/c["portrait"]).resolve()
        if require_images:
            if not file.is_file(): raise ValueError(f"Missing portrait for {c['month']}")
            digest=hashlib.sha256(file.read_bytes()).hexdigest()
            if digest in seen: raise ValueError(f"Reused portrait in {c['month']}")
            seen.add(digest)
        c["portrait"]=str(file)
    return v

def rail(month,phase):
    if not 0<=month<12 or not 0<=phase<=1: raise ValueError("Invalid month/phase")
    # Monotonically advance through 360 degrees over the full twelve chapters.
    # Orientation of each relief is the *fixed* mid-angle for that chapter.
    angle=math.tau*(month+phase)/12
    mid=math.tau*(month+.5)/12
    f=math.sin(math.pi*phase)**2
    radius=5.65-.65*f
    height=2.10+.20*math.sin(math.tau*phase)
    return (radius*math.sin(angle),radius*math.cos(angle),height),mid

def timeline(fps,seconds=5,intro=3,outro=3):
    if type(fps)!=int or fps<1 or not all(type(s)==int and s>0 for s in (seconds,intro,outro)):
        raise ValueError("Use positive integer seconds and frame rate")
    cues=[dict(section="Intro",startFrame=0,endFrame=intro*fps)]
    for i,month in enumerate(MONTHS):
        cues.append(dict(section=month,startFrame=(intro+i*seconds)*fps,endFrame=(intro+(i+1)*seconds)*fps))
    cues.append(dict(section="Outro",startFrame=(intro+12*seconds)*fps,endFrame=(intro+12*seconds+outro)*fps))
    for c in cues:
        c["startSeconds"]=c["startFrame"]/fps;c["endSeconds"]=c["endFrame"]/fps
    return cues
