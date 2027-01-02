"""Local, manually aligned portrait and conservative sculpt controls.

A reference texture is not a face scan.  This module deliberately accepts no
name, identity embedding, or network path.  Coordinates are user-supplied
artist landmarks in normalized, top-left-origin image space.  Keep actual
personal fits outside version control.
"""
import json, math
from pathlib import Path

FIELDS = {"face_width":(.82,1.18,1.),"jaw_width":(.82,1.18,1.),
          "chin_lift":(-.012,.012,0.),"nose_depth":(-.012,.012,0.),
          "cheek_depth":(-.012,.012,0.),"smile":(-.008,.008,0.)}
LANDMARKS=("eye_left","eye_right","forehead","nose","mouth","chin")

def clamp(v,a=0.,b=1.): return max(a,min(b,v))
def smooth(a,b,v):
    p=clamp((v-a)/(b-a))
    return p*p*(3-2*p)
def valid_number(v): return type(v) in (float,int) and math.isfinite(v)

def validate_fit(p):
    if not isinstance(p,dict) or set(p)-{"shape","landmarks","strength"}:
        raise ValueError("expected shape, landmarks and strength")
    shape=p.get("shape",{})
    if not isinstance(shape,dict) or set(shape)-set(FIELDS):
        raise ValueError("unknown face shape control")
    out={}
    for k,(lo,hi,base) in FIELDS.items():
        v=shape.get(k,base)
        if not valid_number(v) or not lo<=v<=hi: raise ValueError(f"{k} outside bounds")
        out[k]=v
    lm=p.get("landmarks")
    if lm is not None:
        if not isinstance(lm,dict) or set(lm)!=set(LANDMARKS):
            raise ValueError("six named landmarks required")
        for name,xy in lm.items():
            if not isinstance(xy,list) or len(xy)!=2 or not all(valid_number(v) and 0<=v<=1 for v in xy):
                raise ValueError(f"invalid point {name}")
        if lm["eye_right"][0]-lm["eye_left"][0]<.04:
            raise ValueError("eye landmarks must be ordered left to right")
        ey=(lm["eye_left"][1]+lm["eye_right"][1])/2
        if not lm["forehead"][1]<ey<lm["nose"][1]<lm["mouth"][1]<lm["chin"][1]:
            raise ValueError("vertical landmark order")
    mix=p.get("strength",.72)
    if not valid_number(mix) or not 0<=mix<=1: raise ValueError("strength outside bounds")
    return {"shape":out,"landmarks":lm,"strength":mix}

def load_fit(path): return validate_fit(json.loads(Path(path).read_text()))

def sculpt(p,fit):
    """Continuous, bounded head deformation; unchanged neck and body.
    Leave eye sockets and scalp scale conservatively consistent with the rig."""
    x,y,z=p
    if not fit or y<1.43 or abs(x)>.13: return tuple(p)
    s=fit["shape"]
    frontal=smooth(.025,.10,z)
    neck=smooth(1.43,1.47,y)
    crown=1-smooth(1.58,1.665,y)
    cheek=math.exp(-((y-1.515)/.043)**2)
    jaw=1-smooth(1.47,1.54,y)
    chin=math.exp(-((y-1.446)/.025)**2-(x/.027)**2)*frontal
    nose=math.exp(-((y-1.51)/.025)**2-(x/.023)**2)*frontal
    cheekvol=math.exp(-((y-1.511)/.027)**2-((abs(x)-.047)/.021)**2)*frontal
    lips=math.exp(-((y-1.477)/.018)**2-((abs(x)-.025)/.013)**2)*frontal
    x2=x*(1+neck*crown*(cheek*(s["face_width"]-1)+jaw*(s["jaw_width"]-1)))
    return x2,y+neck*(chin*s["chin_lift"]+lips*s["smile"]),z+neck*(nose*s["nose_depth"]+cheekvol*s["cheek_depth"])

def photo_uv(p,fit):
    """Piecewise row calibration, using original rest coordinates so the
    material moves with the mesh rather than sliding over a posed actor."""
    if not fit or not fit["landmarks"]: return None
    x,y,z=p
    if not 1.435<y<1.61 or z<.075 or abs(x)>.077:return None
    l=fit["landmarks"]
    le,re=l["eye_left"],l["eye_right"]
    eye=((le[0]+re[0])/2,(le[1]+re[1])/2)
    rows=[(1.44,l["chin"]),(1.478,l["mouth"]),(1.51,l["nose"]),(1.546415,eye),(1.594,l["forehead"])]
    low,high=rows[0],rows[1]
    for a,b in zip(rows,rows[1:]):
        low,high=a,b
        if y<=b[0]:break
    t=clamp((y-low[0])/(high[0]-low[0]))
    cx=low[1][0]*(1-t)+high[1][0]*t
    cy=low[1][1]*(1-t)+high[1][1]*t
    # Compress outer cheeks rather than projecting scenery or hair there.
    ax=abs(x);base=.030775
    dx=(min(ax,base)+max(0,ax-base)*.55)*math.copysign(1,x)/base
    u=cx+dx*(re[0]-le[0])/2
    v=cy+dx*(re[1]-le[1])/2
    # Feather all boundaries, including the hairline and jaw.
    weight=(smooth(.075,.122,z)*(1-smooth(.055,.077,abs(x)))*
            smooth(1.435,1.46,y)*(1-smooth(1.575,1.61,y))*fit["strength"])
    if not (0<=u<=1 and 0<=v<=1):return None
    return u,v,weight
