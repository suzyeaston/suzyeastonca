#!/usr/bin/env python3
"""Illustrated 2.5D timeline director. Original keyframe art; no 3D doll.
Modelled on the simulator's front boom, zoom clamp, shoulder track and
camera-height conventions, adapted for hand-drawn, perspective sprites.
Requires Python 3, Pillow, numpy, scipy, opencv-python-headless, ffmpeg.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageColor
from scipy import ndimage
import cv2
import numpy as np,math,json,subprocess,sys,os
ROOT=Path(__file__).resolve().parents[1]
ART=ROOT/'assets'
W,H=360,640;FPS=int(os.getenv('FILM_FPS','18')); S=288
STORY=json.loads((ROOT/'story.json').read_text()); CH=STORY['chapters']; N=round(STORY['chapterSeconds']*FPS);T=N*len(CH)
NEAR=Image.Resampling.NEAREST; BIC=Image.Resampling.BICUBIC
MONO='/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'
BOLD='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
REG='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def font(p,s):
 try:return ImageFont.truetype(p,s)
 except OSError:return ImageFont.load_default()
def smooth(v):v=max(0,min(1,v));return v*v*(3-2*v)
def lerp(a,b,t):return a+(b-a)*t
def tiles(im,cols,rows):
 return [im.crop((round(x*im.width/cols),round(y*im.height/rows),round((x+1)*im.width/cols),round((y+1)*im.height/rows))) for y in range(rows) for x in range(cols)]
def key(im):
 rgb=np.asarray(im.convert('RGB')).astype(np.int16)
 border=np.concatenate([rgb[:4,:,:].reshape(-1,3),rgb[-4:,:,:].reshape(-1,3),rgb[:,:4,:].reshape(-1,3),rgb[:,-4:,:].reshape(-1,3)])
 bg=np.median(border,axis=0);dist=np.linalg.norm(rgb-bg,axis=-1)
 labs,n=ndimage.label(dist<31);b=np.unique(np.concatenate([labs[0],labs[-1],labs[:,0],labs[:,-1]]));b=b[b>0]
 a=~np.isin(labs,b)&(dist>8)
 # remove tiny disconnected sheet artifacts
 labels,n=ndimage.label(a);counts=np.bincount(labels.ravel());small=np.flatnonzero(counts<7);small=small[small!=0];a&=~np.isin(labels,small)
 return Image.fromarray(np.dstack([rgb.astype(np.uint8),a.astype(np.uint8)*255]),'RGBA')
def make_game_atlas():
 # 4 directions × four gait frames; texture dimensions divisible by four.
 raw=Image.open(ART/'game-atlas-source.png')
 out=Image.new('RGBA',(1024,1024))
 for i,p in enumerate(tiles(raw,4,4)):
  p=key(p).resize((256,256),NEAR)
  out.alpha_composite(p,((i%4)*256,(i//4)*256))
 out.save(ART/'game-atlas.webp',lossless=True,method=6)
 return out
if not (ART/'game-atlas.webp').exists():make_game_atlas()
if '--atlas-only' in sys.argv:sys.exit()
# Three genuine separately drawn key poses for each month. Flow creates only
# short in-betweens: exact originals are retained at contact points.
sheets=[Image.open(ART/f'pose-{k}.webp') for k in 'abc']
poses=[[key(p).resize((S,S),NEAR) for p in tiles(sheet,3,4)] for sheet in sheets]
worlds=[tiles(Image.open(ART/f).convert('RGB'),4,3) for f in ('worlds.webp','world-b.webp')]
grid_y,grid_x=np.mgrid[0:S,0:S].astype(np.float32)
def flow_pair(a,b):
 aa=np.array(a);bb=np.array(b)
 # Flow sees a black keyed silhouette and the original finely shaded body.
 va=cv2.cvtColor((aa[:,:,:3]*(aa[:,:,3:]!=0)).astype(np.uint8),cv2.COLOR_RGB2GRAY)
 vb=cv2.cvtColor((bb[:,:,:3]*(bb[:,:,3:]!=0)).astype(np.uint8),cv2.COLOR_RGB2GRAY)
 alg=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
 f=alg.calc(va,vb,None);g=alg.calc(vb,va,None)
 f=np.clip(f,-50,50);g=np.clip(g,-50,50)
 def tween(t):
  # Blend premultiplied alpha with nearest-neighbour sampling, retaining the
  # authored pixel contours. Alpha cutoff prevents double transparent heads.
  pa=aa.astype(np.float32);pb=bb.astype(np.float32);pa[:,:,:3]*=pa[:,:,3:]/255;pb[:,:,:3]*=pb[:,:,3:]/255
  za=cv2.remap(pa,grid_x-f[:,:,0]*t,grid_y-f[:,:,1]*t,cv2.INTER_NEAREST,borderMode=cv2.BORDER_CONSTANT)
  zb=cv2.remap(pb,grid_x-g[:,:,0]*(1-t),grid_y-g[:,:,1]*(1-t),cv2.INTER_NEAREST,borderMode=cv2.BORDER_CONSTANT)
  primary,secondary=(za,zb) if t<.5 else (zb,za)
  # Prefer a single authored texture, only filling true occlusion gaps.
  z=np.where((primary[:,:,3:]>120),primary,np.where((secondary[:,:,3:]>200),secondary,0));alpha=z[:,:,3:];rgb=z[:,:,:3]*255/np.maximum(alpha,1)
  return Image.fromarray(np.dstack([np.clip(rgb,0,255).astype(np.uint8),(alpha[:,:,0]>104).astype(np.uint8)*255]),'RGBA')
 return [tween(.28),tween(.65)]
loops=[]
for m in range(12):
 a,b,c=(poses[j][m] for j in range(3));ab=flow_pair(a,b);bc=flow_pair(b,c);ca=flow_pair(c,a)
 loops.append([a,a,ab[0],b,b,b,bc[0],c,c,c,ca[0],a])
# Real camera conventions reused: nominal 3.35 m front boom, shoulder 2.25,
# clamped zoom, .12 tracking. No claim of a backside 3D mesh from flat art.
camera=[];offset=0.
for i in range(T):
 m=i//N;u=(i%N)/N;c=CH[m];direction=c['direction'];mode=c['shot']
 d=direction
 target=d*(.85*math.sin(u*math.pi*1.8-.48)+.22*math.sin(u*math.pi*4))
 offset+=(target-offset)*.12
 if mode=='push':boom=lerp(4.25,2.90,smooth(u))
 elif mode=='recede':boom=lerp(2.86,4.30,smooth(u))
 elif mode=='rise':boom=3.74-.55*math.sin(u*math.pi); 
 elif mode=='rush':boom=3.15+.35*math.sin(u*2*math.pi)
 elif mode=='arc':boom=3.35+.65*math.sin(u*math.pi*2-.6)
 else:boom=3.35+.46*math.sin(u*math.pi*2)
 z=3.35/boom
 cy=2.25+.18*math.sin(u*math.pi*2)+(0.22*smooth(u) if mode=='rise' else 0)
 camera.append((offset,boom,cy))
Y,X=np.mgrid[:H,:W]
vignette=np.clip((((X-W/2)/(W*.72))**2+((Y-H/2)/(H*.77))**2-.2)*.45,0,.46)
textshade=np.clip((Y-490)/135,0,1)*.66+np.clip((98-Y)/98,0,1)*.40
shade=(1-np.clip(vignette+textshade,0,.83))[...,None]
def cover(im,zoom,dx,dy,tilt=0):
 scale=max(W/im.width,H/im.height)*zoom; a=max(W,round(im.width*scale));b=max(H,round(im.height*scale))
 p=im.resize((a,b),NEAR)
 if tilt:p=p.rotate(tilt,NEAR,expand=False)
 x=round(np.clip((a-W)/2+dx,0,a-W));y=round(np.clip((b-H)/2+dy,0,b-H))
 return p.crop((x,y,x+W,y+H))
def plate(m,index,i,cam):
 off,boom,cy=cam;u=(i%N)/N;t=i/FPS
 zz=1.15+np.clip((3.35/boom-1)*.32,-.06,.15)
 # A close foreground moves more quickly, creating camera depth rather than a
 # static backdrop; true 3D direction sprites are separate game atlas.
 bg=cover(worlds[index][m],zz,off*38+9*math.sin(t*.79), (cy-2.25)*42+7*math.sin(u*math.pi),0)
 arr=np.array(bg)
 # horizontal perspective shift increases toward near floor
 sh=np.round((np.maximum(0,Y-276)/H)*off*20).astype(int)
 xx=np.clip(X+sh,0,W-1);return Image.fromarray(arr[Y,xx])
noise=[]
for m in range(12):
 rng=np.random.default_rng(624+m);g=rng.random((math.ceil(H/4),math.ceil(W/4)));noise.append(np.repeat(np.repeat(g,4,axis=0),4,axis=1)[:H,:W])
def wipe(a,b,p,m,style=0):
 if p<=0:return a
 if p>=1:return b
 sweep=noise[m]*.62+(X/W)*(.16 if style==0 else -.16)+(Y/H)*.22
 aa=np.asarray(a);bb=np.asarray(b);mask=p>sweep+(0 if style==0 else .16)
 return Image.fromarray(np.where(mask[...,None],bb,aa).astype(np.uint8))
def sprite(m,i,cam,override=None):
 t=i/FPS;u=i%N/N;off,boom,cy=cam;g=CH[m]['gait']
 rate=1.26 if g=='walk' else 1.67 if g=='run' else .91
 seq=loops[m];phase=(t*rate)%1;idx=int(phase*len(seq))%len(seq)
 asset=seq[idx] if override is None else override
 z=3.35/boom;size=int(np.clip(374*z,310,430));asset=asset.resize((size,size),NEAR)
 # Actor advances, leans or performs; animated hair/fabric and alternate
 # authored leg/arm poses are distinct from camera motion.
 sway=(9*math.sin(t*math.pi*rate*2)+off*16) if g!='perform' else 6*math.sin(t*3)
 tilt=1.7*math.sin(t*math.pi*rate*2) if g!='perform' else 1.25*math.sin(t*4)
 asset=asset.rotate(tilt,NEAR,expand=False)
 foot=492+round(5*math.sin(t*rate*2*math.pi)**2)+(9 if g=='run' else 0)
 canvas=Image.new('RGBA',(W,H));canvas.alpha_composite(asset,((W-size)//2+round(sway),foot-size));return canvas
def atmosphere(img,m,i):
 t=i/FPS;c=CH[m];rgb=ImageColor.getrgb(c['accent']);fx=Image.new('RGBA',(W,H));d=ImageDraw.Draw(fx,'RGBA')
 # Water, rain and camera-near particles rotate through the story.
 rainy=m in [0,1,3,6,7,8,11];rng=np.random.default_rng(90+m)
 for k in range(45 if rainy else 28):
  rx,ry,sp=rng.uniform(0,W),rng.uniform(0,H),rng.uniform(30,135)
  if rainy:
   x=int((rx-13*t+W)%W);y=int((ry+sp*t)%H);d.line((x,y,x-3,y+7+k%4),fill=(151,194,239,35+k%5*6))
  else:
   x=int((rx+10*math.sin(t+k))%W);y=int((ry-sp*t*.11)%H);d.rectangle((x,y,x+1,y+1),fill=rgb+(28+k%5*8,))
 # The connection is implied in small reflected warm lights, never a labelled
 # person. A separate soft golden constellation marks family towards year end.
 if c.get('connection',0)>0:
  n=c['connection'];x=W/2+lerp(130,40,n)*math.cos(t*.65);y=246+41*math.sin(t*.8);r=2+n*2
  d.ellipse((x-r,y-r,x+r,y+r),fill=(255,195,132,int(80+n*110)))
  d.ellipse((x-8,y-8,x+8,y+8),outline=(255,177,113,int(15+n*60)))
 if m in (8,9,10,11):
  for j in range(4):
   x=45+j*12+4*math.sin(t*.6+j);y=160+12*math.sin(j*.9+t*.3);d.rectangle((x,y,x+2,y+2),fill=(255,215,143,120))
 img.alpha_composite(fx)
def wrap(draw,s,f,width):
 lines=[];line=''
 for w in s.split():
  a=(line+' '+w).strip()
  if draw.textbbox((0,0),a,font=f)[2]>width and line:lines.append(line);line=w
  else:line=a
 if line:lines.append(line)
 return lines
def typography(img,m,beat,i,alpha):
 c=CH[m];r=ImageColor.getrgb(c['accent']);b=c['beats'][beat];d=ImageDraw.Draw(img,'RGBA')
 # Month and date remain visible long enough for 2 concrete milestones per month.
 # Compact, cinematic type; exact event language rather than generic chapter names.
 d.text((24,39),'SUZY // 2026',font=font(MONO,11),fill=(241,233,247,255))
 d.text((24,53),c['month'],font=font(BOLD,22),fill=r+(255,),stroke_width=1,stroke_fill=(13,9,25,220))
 d.text((24,81),b['date'],font=font(MONO,12),fill=(255,248,238,255))
 # Lower label safe for IG; no generic UI progress bars.
 titlef=font(BOLD,18);title=b['title']
 while d.textbbox((0,0),title,font=titlef)[2]>W-48:titlef=font(BOLD,titlef.size-1)
 d.text((24,519),title,font=titlef,fill=(255,249,238,255),stroke_width=1,stroke_fill=(10,6,20,220))
 sf=font(REG,12);ls=wrap(d,b['detail'],sf,W-48)
 for k,l in enumerate(ls[:3]):d.text((24,543+15*k),l,font=sf,fill=(232,225,240,255),stroke_width=1,stroke_fill=(10,6,20,190))
 if m==11 and i%N>N*.79:d.text((24,590),'THERE IS STILL TIME.',font=font(MONO,12),fill=r+(255,))
def compose(i):
 m=i//N;j=i%N;u=j/N;c=CH[m];nextm=(m+1)%12;cam=camera[i]
 # Two location/milestone shots, smooth rapid depth wipe without losing subject.
 mid=smooth((u-.43)/.095);order=c['worldOrder']
 a=plate(m,order[0],i,cam)
 if mid>0:a=wipe(a,plate(m,order[1],i,cam),mid,m,0)
 trans=smooth((u-.88)/.12)
 if trans>0:a=wipe(a,plate(nextm,CH[nextm]['worldOrder'][0],i,cam),trans,m,1)
 arr=np.asarray(a).astype(np.float32)*shade
 img=Image.fromarray(arr.clip(0,255).astype(np.uint8)).convert('RGBA');atmosphere(img,m,i)
 actor=sprite(m,i,cam)
 if trans>0:actor=wipe(actor,sprite(nextm,i,cam),trans,m,1)
 # Shadow and rim keep the detailed original illustration anchored into the scene.
 bb=actor.getbbox();shadow=Image.new('RGBA',(W,H));d=ImageDraw.Draw(shadow)
 if bb:
  cx=(bb[0]+bb[2])/2;d.ellipse((cx-62,484,cx+62,501),fill=(5,4,13,101))
 img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(4)))
 ar=actor.getchannel('A');edge=ar.filter(ImageFilter.MaxFilter(3));rim=Image.new('RGBA',(W,H),(9,3,17,255));rim.putalpha(edge.point(lambda a:int(a*.64)));img.alpha_composite(rim);img.alpha_composite(actor)
 if trans>.62:typography(img,nextm,0,i,1)
 else:typography(img,m,int(mid>.57),i,1)
 return img.convert('RGB')
def main():
 if '--preview' in sys.argv:
  s=Image.new('RGB',(180*4,320*6))
  for m in range(12):
   for b,f in enumerate([.25,.69]):
    im=compose(m*N+int(f*N)).resize((180,320),NEAR);k=m*2+b;s.paste(im,((k%4)*180,(k//4)*320))
  s.save(ROOT/'v3-contact.png')
  # inspect dense 12-frame motion sequence from a single month
  a=Image.new('RGB',(180*4,320*3))
  for k in range(12):a.paste(compose(N*6+20+k).resize((180,320),NEAR),((k%4)*180,(k//4)*320))
  a.save(ROOT/'v3-motion.png');return
 out=ROOT/'SUZY-2026-PERSISTENT-SIGNAL-DIRECTORS-CUT.mp4'
 cmd=['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-vf','scale=1080:1920:flags=neighbor,fps=30,format=yuv420p','-c:v','libx264','-preset','fast','-crf','19','-movflags','+faststart','-an',str(out)]
 p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
 try:
  for i in range(T):
   p.stdin.write(compose(i).tobytes())
   if i%N==0:print('Rendering',CH[i//N]['month'],flush=True)
 finally:p.stdin.close()
 if p.wait():raise RuntimeError('FFmpeg stopped')
 print(out,flush=True)
if __name__=='__main__':main()
