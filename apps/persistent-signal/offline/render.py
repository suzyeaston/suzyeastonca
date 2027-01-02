#!/usr/bin/env python3
"""Persistent Signal: continuous illustrated portrait stage.
One coherent cutout per wardrobe, anchored at the face. A weighted mesh,
a continuous virtual camera and separately moving world layers. No action
pose optical flow, no floating gait, no duplicated faces. Silent film.
Optional locally supplied stills: assets/film-memory.webp, assets/arena.webp.
"""
from pathlib import Path
import numpy as np, math, json, os, sys, subprocess
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFont, ImageColor, ImageFilter
from functools import lru_cache
ROOT=Path(__file__).resolve().parent.parent; A=ROOT/'assets'
W,H=360,640
FPS=int(os.environ.get('FILM_FPS','24'))
STORY=json.loads((ROOT/'story.json').read_text()); CH=STORY['chapters']; N=STORY['chapterSeconds']; LENGTH=len(CH)*N
NEAR=Image.Resampling.NEAREST
BOLD='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
MONO='/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
REG='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def clamp(x,a=0,b=1):return max(a,min(b,x))
def sm(x):x=clamp(x);return x*x*(3-2*x)
def tiles(im,c,r):return [im.crop((round(i%c*im.width/c),round(i//c*im.height/r),round((i%c+1)*im.width/c),round((i//c+1)*im.height/r))) for i in range(c*r)]
@lru_cache(maxsize=100)
def font(name,size):return ImageFont.truetype(name,size)
Y,X=np.mgrid[0:H,0:W].astype(np.float32)
GRADE=(1-np.clip(np.maximum(0,(Y-470)/170)*.87+np.maximum(0,(105-Y)/105)*.63+0.10*((X-W/2)/W)**2,0,.93))[:,:,None]
def key(im):
    arr=np.array(im.convert('RGB')); r,g,b=arr.astype(np.int16).transpose(2,0,1)
    green=(g>r*1.28+17)&(g>b*1.28+17)&(g>105)
    # Only remove connected green background, not costume green: alpha is supplied
    # by the keyed plate, retaining non-green subject pixels and internal openings.
    mask=(~green).astype(np.uint8)
    l,n=ndimage.label(mask)
    if n>0:
        counts=np.bincount(l.ravel());ids=np.flatnonzero(counts>45);ids=ids[ids!=0];mask=np.isin(l,ids).astype(np.uint8)
    # Tighten the keyed edge and remove green spill only at the matte boundary.
    edge=ndimage.binary_dilation(mask==0,iterations=2)&(mask!=0)
    spill=edge&(g>r+5)&(g>b+5)&(g>95)
    mask[spill]=0
    edge=ndimage.binary_dilation(mask==0,iterations=3)&(mask!=0)
    arr[:,:,1]=np.where(edge,np.minimum(g,np.maximum(r,b)),g).astype(np.uint8)
    a=Image.fromarray(np.dstack((arr,mask*255)),'RGBA')
    bbox=a.getbbox()
    if not bbox:raise ValueError('empty character cell')
    return a

def build_rigs():
    atlas=Image.open(A/'rig-atlas.webp')
    out=[]
    for i,p in enumerate(tiles(atlas,3,4)):
        p=key(p)
        # All portraits occupy identical physical height; no costume-size bob.
        h=370; w=round(p.width*h/p.height)
        p=p.resize((w,h),NEAR)
        box=Image.new('RGBA',(360,390));box.alpha_composite(p,(round(180-.56*w),6));out.append(np.array(box))
    return out

RIG=build_rigs()
WORLD=[np.array(im.resize((360,640),NEAR)) for im in tiles(Image.open(A/'location-atlas.webp').convert('RGB'),4,3)]
# Optional user imagery is loaded only locally. Never downloaded by the script.
def optional(name):
    p=A/name
    return Image.open(p).convert('RGB') if p.exists() else None
FILM=optional('film-memory.webp');ARENA=optional('arena.webp')
ry,rx=np.mgrid[0:390,0:360].astype(np.float32)
def camera(t):
    # one global C1 continuous spline-like orbit/boom for the entire year, never reset
    angle=.88*math.sin(t*.53-.7)+.27*math.sin(t*.89)
    boom=3.35+.61*math.cos(t*.48)+.22*math.sin(t*.27+.7)
    height=2.25+.28*math.sin(t*.39)
    return angle,boom,height
def mesh_actor(m,t,cam,context=0):
    angle,boom,height=cam
    breath=math.sin(t*2.18); shift=math.sin(t*1.47+.8)
    # Inverse deformation field: head stays rigid; shoulders and lower torso
    # move progressively with breathing and stance, lower hair/cloth trails.
    torso=np.clip((ry-115)/245,0,1)
    shoulder=np.exp(-((ry-150)/76)**2)
    outside=np.clip((abs(rx-180)-44)/100,0,1)
    wind=3.2*np.sin(t*4.5+ry*.036)*outside*np.clip((ry-62)/150,0,1)
    # Head and neck shift together, while chest/hips counterbalance.
    neck=np.exp(-((ry-98)/80)**2)
    nod=2.5*math.sin(t*1.14+.8)
    dx=5.4*shift*torso+2.6*breath*shoulder*(rx-180)/90+wind+neck*nod
    dy=3.1*breath*shoulder+3.4*math.sin(t*1.1)*torso+neck*.8*math.sin(t*1.14)
    xx=np.rint(rx-dx).astype(np.int32); yy=np.rint(ry-dy).astype(np.int32)
    good=(xx>=0)&(xx<360)&(yy>=0)&(yy<390)
    arr=RIG[m][np.clip(yy,0,389),np.clip(xx,0,359)].copy();arr[~good]=0
    p=Image.fromarray(arr,'RGBA')
    zoom=3.35/boom
    # Nearer subject drifts less than the foreground, more than distant scenery.
    # Portrait crop deliberately hides legs, eliminating broken foot placement.
    size=clamp(1.15*zoom,.98,1.42)
    size*=1-.22*context
    sx=(1-.045*abs(angle))*size
    p=p.resize((round(p.width*sx),round(p.height*size)),NEAR)
    # Subtle weight shift, not a jump cycle.
    p=p.rotate(1.45*math.sin(t*1.22),NEAR,expand=False)
    pos=(round(W/2-p.width/2+23*angle+5*shift),round(141+104*context-29*(size-1)+14*(height-2.25)))
    layer=Image.new('RGBA',(W,H)); layer.alpha_composite(p,pos)
    return layer

def perspective(arr,cam,t,depth=1):
    angle,boom,height=cam
    zoom=1.30+(3.35/boom-1)*.65
    # Camera plane: shear with depth, shift and dolly. Wide overscan prevents
    # borders. Motion is coherent and much faster at the near floor.
    px=(W/2+(angle*60)*depth + 6*math.sin(t*.3))
    py=(H/2+(height-2.25)*45)
    xx=(X-W/2)/zoom+px+(Y-H/2)*angle*.081*depth
    yy=(Y-H/2)/zoom+py+(X-W/2)*angle*.048
    return arr[np.clip(np.rint(yy).astype(np.int32),0,H-1),np.clip(np.rint(xx).astype(np.int32),0,W-1)]

def cover(im):
    target=W/H; iw,ih=im.size
    if iw/ih>target:
        width=round(ih*target); im=im.crop(((iw-width)//2,0,(iw+width)//2,ih))
    else:
        ht=round(iw/target); im=im.crop((0,(ih-ht)//2,iw,(ih+ht)//2))
    return np.array(im.resize((W,H),NEAR))
ARENA_PLATE=cover(ARENA) if ARENA else None
def world(m,beat,t,cam):
    arr=WORLD[m]; angle,_,_=cam
    if m==11 and beat==1 and ARENA_PLATE is not None:arr=WORLD[11]
    # May second beat goes back to Vancouver, November first is in Gastown.
    if m==4 and beat==1:arr=WORLD[1]
    if m==9 and beat==1:arr=WORLD[1]
    if m==0 and beat==1:arr=WORLD[1]
    if m==3 and beat==0:arr=WORLD[2]
    if m==11 and beat==0:arr=WORLD[6]
    base=Image.fromarray(perspective(arr,cam,t),'RGB').convert('RGBA')
    # User-provided film frame appears within an illuminated, moving screening
    # plane rather than using generic film props. Camera perspective is explicit.
    if m==1 and beat==0 and FILM:
        im=FILM.resize((344,round(344*FILM.height/FILM.width)),NEAR)
        x=round(8-angle*10);y=round(107+6*math.sin(t*.7));d=ImageDraw.Draw(base,'RGBA')
        d.rectangle((x-4,y-4,x+im.width+4,y+im.height+4),fill=(14,12,33,245),outline=(118,220,241,235),width=2)
        base.alpha_composite(im.convert('RGBA'),(x,y))
        # projector beam and reflections animate across actual frame
        d=ImageDraw.Draw(base,'RGBA');d.line((x,y+im.height+6,x+im.width,y+im.height+6),fill=(124,226,255,190),width=2)
    return base

def sweep(a,b,p,cam,t,kind='world'):
    if p<=0:return a
    if p>=1:return b
    # Single broad travelling portal edge. Unlike old block/flow blending, it
    # does not construct intermediate faces or limbs. Near plane crosses camera.
    direction=1 if int(t//N)%2==0 else -1
    coord=(X if direction>0 else W-X)+.24*(Y-H/2)
    line=-90+p*(W+180)
    mask=np.uint8(coord<line)*255
    out=Image.composite(b,a,Image.fromarray(mask))
    if kind=='world':
        d=ImageDraw.Draw(out,'RGBA');lx=line if direction>0 else W-line
        slope=-76*direction
        d.polygon([(lx-13-slope,0),(lx+3-slope,0),(lx+3+slope,H),(lx-13+slope,H)],fill=(8,13,32,232))
        d.line((lx+4-slope,0,lx+4+slope,H),fill=(118,233,232,210),width=2)
    return out

# deterministic atmosphere and moving props; all positions are functions of
# global time, not randomized per-frame. Depth changes are deliberate.
rng=np.random.default_rng(2026)
PART=rng.random((90,5))
def scenery(base,m,beat,t,cam):
    angle,boom,_=cam; rgba=Image.new('RGBA',(W,H));d=ImageDraw.Draw(rgba,'RGBA')
    accent=ImageColor.getrgb(CH[m]['accent'])
    rainy=m in (0,1,3,6,7,10)
    if rainy:
        for j,(a,b,c,e,f) in enumerate(PART[:52]):
            x=int((a*W-t*(7+14*c)-angle*14)%W);y=int((b*H+t*(35+115*c))%H);l=int(4+13*c)
            d.line((x,y,x-3,y+l),fill=(135,188,225,int(22+54*c)),width=1+(c>.88))
    if m in (0,10):
        # low foreground traffic headlamps and reflected amber lanes
        for j in range(3):
            x=int(((t*(33+7*j)+j*135)%520)-80);y=365+j*8
            d.rounded_rectangle((x,y,x+22,y+4),radius=2,fill=(255,190,99,112))
            d.line((x+5,y+6,x+11,y+38),fill=(255,158,49,50),width=2)
    if m in (4,5,9,11):
        # Birds and water glints travel independently of camera.
        for j,(a,b,c,e,f) in enumerate(PART[:21]):
            x=int((a*W+t*(9+13*c)-angle*19)%W);y=int(345+b*170)
            if m!=9 or beat==0:d.line((x,y,x+5+int(c*16),y),fill=(153,221,239,30+int(c*90)),width=1)
    if m==1 and beat==0:
        # Film strip behind the performer, scrolling as the projected memory moves.
        for side in (9,W-14):
            for k in range(6):
                yy=int(310+((k*26-t*35)%156))
                d.rectangle((side,yy,side+5,yy+9),fill=(218,232,243,105))
    if m in (2,3,8):
        for k in range(10):
            x=int(12+12*k-angle*14);h=8+int(19*abs(math.sin(t*3+k*.49)))
            d.rectangle((x,402-h,x+3,402),fill=accent+(115,))
    if m==4:
        # Godwit-inspired geometric migrating bird (original motif).
        x=int((t*41)%440)-40;y=116+int(17*math.sin(t*1.4));wing=13+15*math.sin(t*6.1)
        d.line([(x-26,y-wing),(x-6,y),(x+12,y-wing/1.3),(x+2,y+8),(x-6,y),(x-26,y-wing)],fill=(81,241,218,195),width=2)
        d.line((x+2,y+8,x+22,y+4),fill=(179,255,235,200),width=2)
    if m in (2,5,6,8,9,11):
        # Harmonic ribbons: shape lives in the world behind the performer.
        for band in range(2 if m in (2,8,9,11) else 1):
            points=[]
            for xx in range(-8,W+8,4):
                yy=118+band*31+17*math.sin(xx*.032-t*(2.2+band*.2))+7*math.sin(xx*.068+t*1.9)
                points.append((xx,int(yy)))
            d.line(points,fill=accent+(65+band*25,),width=2)
    if m==7:
        for k in range(6):
            x=20+k*61;y=94+int(5*math.sin(t*2+k))
            d.rectangle((x,y,x+11,y+2),fill=(252,220,149,140))
    if m==9 and beat==1:
        # Planetarium's star projection imagined as a moving celestial field.
        for j,(a,b,c,e,f) in enumerate(PART[:44]):
            x=(a*W+math.sin(t*.24+b*6)*24)%W;y=75+b*210
            d.rectangle((x,y,x+1+(c>.93),y+1+(c>.93)),fill=(190,215,255,int(45+125*(.5+.5*math.sin(t*2.2+j)))))
        for k in range(3):
            rad=38+k*19; cx=180+int(25*math.sin(t*.4));cy=160
            d.arc((cx-rad,cy-rad,cx+rad,cy+rad),int(t*22+k*73)%360,int(t*22+k*73)%360+100,fill=(148,181,255,135),width=1)
    if m==11 and beat==1:
        for j,(a,b,c,e,f) in enumerate(PART[:32]):
            if math.sin(t*3+j)>0.65:
                xx=int(a*W);yy=100+int(b*410);d.point((xx,yy),fill=(213,246,255,190))
    base.alpha_composite(rgba)

def foreground(img,m,t,cam):
    # Near-plane light motes moving at a different speed; kept off the face.
    d=ImageDraw.Draw(img,'RGBA');accent=ImageColor.getrgb(CH[m]['accent'])
    for j,(a,b,c,e,f) in enumerate(PART[52:64]):
        x=(a*W+t*(22+c*48)+cam[0]*45)%W;y=(b*H-t*(12+c*31))%H
        if x<78 or x>282:d.ellipse((x,y,x+1+c*2,y+1+c*2),fill=accent+(95,))
def wrap(d,text,f,maxwidth):
    result=[];s=''
    for w in text.split():
        c=(s+' '+w).strip()
        if d.textlength(c,font=f)>maxwidth and s:result.append(s);s=w
        else:s=c
    if s:result.append(s)
    return result
def typography(img,m,b,t):
    c=CH[m];beat=c['beats'][b]; accent=ImageColor.getrgb(c['accent'])
    d=ImageDraw.Draw(img,'RGBA');d.text((21,33),'SUZY // 2026',font=font(MONO,11),fill=(250,247,255))
    d.text((19,48),c['month'],font=font(BOLD,25),fill=accent,stroke_width=1,stroke_fill=(8,7,18,180))
    d.text((21,80),beat['date'],font=font(MONO,11),fill=(240,242,251))
    title=beat['title']; fs=19
    while d.textlength(title,font=font(BOLD,fs))>W-40 and fs>12:fs-=1
    d.text((20,516),title,font=font(BOLD,fs),fill=(255,251,242),stroke_width=1,stroke_fill=(10,6,19))
    for i,s in enumerate(wrap(d,beat['detail'],font(REG,13),W-40)[:3]):
        d.text((21,544+i*16),s,font=font(REG,13),fill=(239,239,249))
    if m==11 and t%N>4.1:d.text((21,593),'THERE IS STILL TIME.',font=font(MONO,13),fill=accent)
def compose(t):
    t=clamp(t,0,LENGTH-1/FPS); m=min(11,int(t//N));u=(t%N)/N;n=min(11,m+1);cam=camera(t)
    mid=sm((u-.40)/.19);transition=sm((u-.83)/.17) if n!=m else 0
    img=world(m,0,t,cam)
    if mid:img=sweep(img,world(m,1,t,cam),mid,cam,t,'world')
    if m==11 and ARENA_PLATE is not None:
        arenaMix=sm((u-.69)/.15)
        if arenaMix:img=sweep(img,Image.fromarray(perspective(ARENA_PLATE,cam,t)).convert('RGBA'),arenaMix,cam,t,'world')
    if transition:img=sweep(img,world(n,0,t,cam),transition,cam,t,'world')
    # Grading creates room for text and portrait and connects the mixed media.
    img=Image.fromarray(np.uint8(np.array(img.convert('RGB'))*GRADE)).convert('RGBA')
    scenery(img,m if transition<.5 else n,int(mid>.5),t,cam)
    context=(1-mid) if m==1 else (0.45*mid if m==11 else 0)
    actor=mesh_actor(m,t,cam,context)
    if transition:actor=sweep(actor,mesh_actor(n,t,cam,1 if n==1 else 0),transition,cam,t,'actor')
    # Accurate portrait lighting and matte; no fake floor shadow under a cropped body.
    mask=actor.getchannel('A');rim=Image.new('RGBA',(W,H),(15,9,25,255));rim.putalpha(mask.filter(ImageFilter.MaxFilter(3)).point(lambda x:int(x*.7)))
    img.alpha_composite(rim);img.alpha_composite(actor)
    foreground(img,m,t,cam)
    # lower matte covers cut-off torso naturally and protects captions.
    fade=np.uint8(np.clip((Y-478)/120,0,1)*235);matte=Image.new('RGBA',(W,H),(8,7,19));matte.putalpha(Image.fromarray(fade));img.alpha_composite(matte)
    typography(img,n if transition>.58 else m,0 if transition>.58 else int(mid>.52),t)
    return img.convert('RGB')
def render(out,times):
    cmd=['ffmpeg','-y','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-vf','scale=1080:1920:flags=neighbor,fps=30,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','22','-maxrate','7M','-bufsize','14M','-threads','3','-movflags','+faststart','-an',str(out)]
    p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    try:
        for i,t in enumerate(times):
            p.stdin.write(compose(t).tobytes())
            if i%(N*FPS)==0:print('Rendering',round(t,2),flush=True)
    finally:p.stdin.close()
    if p.wait():raise RuntimeError('ffmpeg failed')
if __name__=='__main__':
    if '--preview' in sys.argv:
        out=Image.new('RGB',(180*4,320*6))
        for m in range(12):
            for bi,u in enumerate([.24,.72]):
                i=m*2+bi;out.paste(compose(m*N+N*u).resize((180,320),NEAR),(i%4*180,i//4*320))
        out.save(ROOT/'contact.png')
        out=Image.new('RGB',(180*4,320*3))
        for i in range(12):out.paste(compose(5.24+i*.10).resize((180,320),NEAR),(i%4*180,i//4*320))
        out.save(ROOT/'transition.png')
    elif '--proof' in sys.argv:
        render(ROOT/'SUZY-2026-motion-proof.mp4',(i/FPS for i in range(12*FPS)))
    else:render(ROOT/'SUZY-2026-PERSISTENT-SIGNAL-CONTINUOUS.mp4',(i/FPS for i in range(round(LENGTH*FPS))))
