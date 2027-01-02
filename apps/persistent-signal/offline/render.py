"""Render the director's cut with the real Three.js model but a simple CPU
painter rasterizer; WebGL mode has richer material and lighting fidelity."""
from pathlib import Path
import subprocess, os, json, sys, math
from PIL import Image, ImageDraw, ImageFont, ImageColor
ROOT=Path(__file__).resolve().parents[1]
W,H=270,480
WORLD=Image.open(ROOT/'assets/worlds.webp').convert('RGB')
FPS=int(os.getenv('FILM_FPS','15'))
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
BOLD='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
MONO='/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
def font(spec):
    import re
    m=re.search(r'(\d+)px',spec)
    size=int(m.group(1)) if m else 10
    try:return ImageFont.truetype(MONO if 'monospace' in spec else BOLD if '800' in spec else FONT,size)
    except OSError:return ImageFont.load_default()
def rgba(s,alpha=1):
    if not isinstance(s,str):return (0,0,0,0)
    try:c=ImageColor.getcolor(s,'RGBA');return c[:3]+(int(c[3]*alpha),)
    except ValueError:return (0,0,0,0)
def composite(frame,rect,color):
    ov=Image.new('RGBA',(W,H));ImageDraw.Draw(ov).rectangle(rect,fill=color);frame.alpha_composite(ov)
def render(data):
    im=Image.new('RGBA',(W,H),(10,9,23,255))
    for cmd in data['draw']:
      tag,*a=cmd
      if tag=='bg':
        sx,sy,tw,th,px,py,ow,oh,alpha=a
        tile=WORLD.crop(tuple(round(v) for v in (sx,sy,sx+tw,sy+th))).resize((round(ow),round(oh)),Image.Resampling.NEAREST)
        stage=Image.new('RGB',(W,H));stage.paste(tile,(round(px),round(py)))
        im=Image.blend(im,stage.convert('RGBA'),alpha)
      elif tag=='3d':
        d=ImageDraw.Draw(im)
        for tri in data['tri']:
          typ,r,g,b,*p=tri
          if typ==1:d.rectangle((p[0],p[1],p[0]+1,p[1]+1),fill=(r,g,b,255))
          else:d.polygon([(p[j],p[j+1]) for j in (0,2,4)],fill=(r,g,b,255))
      elif tag=='rect':
        x,y,w,h,s,alpha=a;col=rgba(s,alpha)
        if col[3]>0:
          if col[3]==255:ImageDraw.Draw(im).rectangle((x,y,x+w,y+h),fill=col)
          else:
            # rain/particle rectangles small: fast cropped alpha composite
            xx,yy,ww,hh=round(x),round(y),max(1,round(w)),max(1,round(h))
            if xx>=0 and yy>=0 and xx<W and yy<H:
              im.alpha_composite(Image.new('RGBA',(ww,hh),col),(xx,yy))
      elif tag=='gradient':
        x,y,w,h,stops,alpha=a;h=max(1,int(h));strip=Image.new('RGBA',(1,h));values=[]
        for j in range(h):
          t=j/max(1,h-1)
          for i in range(len(stops)-1):
            s0,c0=stops[i];s1,c1=stops[i+1]
            if t<=s1 or i==len(stops)-2:
              f=max(0,min(1,(t-s0)/max(.0001,s1-s0)));a0,a1=rgba(c0,alpha),rgba(c1,alpha);values.append(tuple(round(a0[k]+f*(a1[k]-a0[k])) for k in range(4)));break
        strip.putdata(values);im.alpha_composite(strip.resize((round(w),h)),(round(x),round(y)))
      elif tag=='text':
        s,x,y,mw,col,a,spec,align=a
        f=font(spec);d=ImageDraw.Draw(im);box=d.textbbox((0,0),s,font=f)
        while mw and box[2]>mw and f.size>7:
            f=ImageFont.truetype(f.path,f.size-1);box=d.textbbox((0,0),s,font=f)
        # baseline alignment and readable text
        d.text((x-(box[2]-box[0])/2 if align=='center' else x,y-(box[3]-box[1])-box[1]),s,font=f,fill=rgba(col,a))
    return im.convert('RGB')
def main():
    out=sys.argv[1] if len(sys.argv)>1 else 'home-is-a-frequency.mp4'
    start=float(sys.argv[2]) if len(sys.argv)>2 else 0
    end=float(sys.argv[3]) if len(sys.argv)>3 else float("inf")
    cmd=['node',str(ROOT/'offline/frame-stream.cjs'),str(FPS),str(start),str(end)]
    src=subprocess.Popen(cmd,stdout=subprocess.PIPE,text=True)
    if out.endswith('.png'):
        raw=src.stdout.readline();im=render(json.loads(raw));im.resize((540,960),Image.Resampling.NEAREST).save(out);src.terminate();src.wait();return
    enc=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-vf','scale=1080:1920:flags=neighbor,fps=30,format=yuv420p','-c:v','libx264','-preset','fast','-crf','19','-movflags','+faststart','-an',out],stdin=subprocess.PIPE)
    count=0
    try:
      for line in src.stdout:
        data=json.loads(line);frame=render(data);enc.stdin.write(frame.tobytes());count+=1
        if count%(FPS*4)==0:print('Rendered',count/FPS,'seconds',flush=True)
    finally:enc.stdin.close()
    if src.wait() or enc.wait() or not count:raise RuntimeError('Failed offline render')
    print(count,'frames rendered')
if __name__=='__main__':main()
