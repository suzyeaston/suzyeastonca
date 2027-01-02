"""Convert CC0 MakeHuman base.obj and default_weights.mhw into a lightweight
clothed skeletal model. Input files are upstream CC0 assets; no private images.
See README for sources. Output is browser-friendly JSON, not a scan of anyone.
"""
import argparse, collections, json, math
from pathlib import Path
import numpy as np
from connected_skin import indexed_surface
def main():
 p=argparse.ArgumentParser();p.add_argument('obj');p.add_argument('weights');p.add_argument('output');p.add_argument('--connected',action='store_true',help='Emit a connected body surface alongside legacy meshes');a=p.parse_args()
 vertices=[];groups=collections.defaultdict(list);name=''
 for line in Path(a.obj).read_text().splitlines():
  s=line.split()
  if not s:continue
  if s[0]=='v':vertices.append(tuple(map(float,s[1:4])))
  elif s[0]=='g':name=s[1]
  elif s[0]=='f':groups[name].append([int(x.split('/')[0])-1 for x in s[1:]])
 v=np.array(vertices,dtype=float)
 def gcenter(g):
  return v[list({i for f in groups[g] for i in f})].mean(axis=0)
 # MakeHuman decimetres, feet on ground. Keep head face orientation +Z.
 def pos(x):return [(x[0])*.1,(x[1]+8.18)*.1,x[2]*.1]
 joints=[('root',None,gcenter('joint-pelvis')),('spine','root',gcenter('joint-spine-3')),('chest','spine',gcenter('joint-spine-1')),('head','chest',np.array([0,6.25,.15]))]
 for side in 'LR':
  side1=side.lower();j=lambda x:gcenter('joint-'+side1+'-'+x)
  joints += [(f'upper{side}','chest',j('shoulder')),(f'lower{side}',f'upper{side}',j('elbow')),(f'hand{side}',f'lower{side}',j('hand')),(f'thigh{side}','root',j('upper-leg')),(f'shin{side}',f'thigh{side}',j('knee')),(f'foot{side}',f'shin{side}',j('ankle'))]
 ids={n:i for i,(n,_,_) in enumerate(joints)}
 def route(k):
  s=k[-1] if k.endswith(('.L','.R')) else ''
  if k.startswith(('finger','metacarpal','wrist')):return 'hand'+s
  if k.startswith('lowerarm'):return 'lower'+s
  if k.startswith('upperarm'):return 'upper'+s
  if k.startswith(('clavicle','shoulder','breast')):return 'chest'
  if k.startswith('upperleg'):return 'thigh'+s
  if k.startswith('lowerleg'):return 'shin'+s
  if k.startswith(('foot','toe')):return 'foot'+s
  if k.startswith('spine'):
   return 'spine' if k in ('spine01','spine02') else 'chest'
  if k.startswith(('root','pelvis')):return 'root'
  if k.startswith('neck'):return 'head'
  return 'head'
 ws=[collections.defaultdict(float) for _ in v]
 for name,rows in json.loads(Path(a.weights).read_text())['weights'].items():
  j=ids[route(name)]
  for i,wt in rows:
   if i<len(v):ws[i][j]+=wt
 # Generate separate triangle groups from actual anatomy; no unclothed torso is emitted.
 # Fit apparel by expanding muscle contours and adding restrained fabric folds.
 # Classify material from anatomical weights rather than an arbitrary box silhouette.
 def material(face):
  x,y,z=v[face].mean(axis=0)
  scores=collections.defaultdict(float)
  for i in face:
   for j,wt in ws[i].items():scores[j]+=wt
  winner=max(scores,key=scores.get) if scores else 0
  name=joints[winner][0]
  if y>6.17 and abs(x)<1.5:return 0
  if name.startswith('hand') and abs(x)>3.82:return 0
  if y< -7.35:return 3
  if y<.65 and not name.startswith(('upper','lower','hand')):return 2
  return 1
 faces=collections.defaultdict(list)
 for f in groups['body']:
  m=material(f)
  for k in range(1,len(f)-1):faces[m].append([f[0],f[k],f[k+1]])
 # Eyes of the original base are separate enclosed geometry.
 for g in ('helper-l-eye','helper-r-eye'):
  for f in groups[g]:
   for k in range(1,len(f)-1):faces[4].append([f[0],f[k],f[k+1]])
 out=[]
 for m,ff in sorted(faces.items()):
  ii=sorted({i for f in ff for i in f});idx={n:j for j,n in enumerate(ii)};pp=[];ss=[];ww=[];cc=[]
  for i in ii:
   x,y,z=v[i].copy()
   # seam-aware cloth ease; keep actual human fingers and face.
   if m==1:
    x*=1.055;z=z*1.12+.025*math.sin(x*9+y*7);y+=.025*math.sin(z*6+x*4)
   elif m==2:
    c=math.copysign(1.25 if y> -3.5 else 1.72,x)
    x=c+(x-c)*1.21;z=z*1.13+.045*math.sin(y*10+x*5)
   elif m==3:
    x+=.065*math.copysign(1,x);z=z*1.07;y=max(y,-8.18)
   # Subtle diffuse contour coloration. Face cheeks and lips are not blank plastic.
   if m==0:
    # head coordinates local frontal plane; lips, nose, cheek tint.
    lip=math.exp(-((y-6.84)/.13)**2-((x)/.36)**4)*max(0,min(1,(z-0.85)/.35))
    cheek=math.exp(-((abs(x)-.54)/.22)**2-((y-7.03)/.22)**2)*max(0,min(1,z))
    rgb=np.array([.50,.28,.19])*(1-lip*.45)+np.array([.46,.18,.20])*lip*.45
    rgb+=cheek*np.array([.058,-.015,-.015])
   elif m==1:
    q=.79+.12*math.sin(x*17+y*22)*math.sin(y*12+z*9)
    rgb=np.array([.045,.085,.054])*q
   elif m==2:
    q=.8+.16*math.sin(y*19+z*21)*math.sin(x*12-y*9)
    rgb=np.array([.035,.057,.085])*q
   elif m==3:rgb=np.array([.025,.028,.035])*(1 if y> -7.95 else 1.85)
   else:rgb=np.array([.78,.79,.76])
   pp.extend(round(z,5) for z in pos([x,y,z]));cc.extend(round(float(z),4) for z in rgb)
   w=sorted(ws[i].items(),key=lambda kv:-kv[1])[:4]
   if not w:w=[(ids['head'] if y>6 else 0,1)]
   w=w+[(0,0)]*(4-len(w));norm=sum(wt for _,wt in w);ss.extend(j for j,_ in w);ww.extend(round(wt/norm,5) for _,wt in w)
  out.append(dict(material=m,position=pp,color=cc,index=[idx[i] for f in ff for i in f],skinIndex=ss,skinWeight=ww))
 d=dict(joints=[dict(name=n,parent=parent,position=pos(co)) for n,parent,co in joints],meshes=out,eyes=[pos(gcenter('joint-l-eye')),pos(gcenter('joint-r-eye'))],source='MakeHuman CC0 base mesh and weights; procedural fitted clothing')
 if a.connected:
  # Preserve the base topology, including head and neck. Do not apply
  # incompatible per-material displacements to the same anatomical vertex.
  def connected_weights(i):
   w=sorted(ws[i].items(),key=lambda kv:-kv[1])[:4]
   if not w:w=[(ids['head'] if v[i][1]>6 else 0,1)]
   w=w+[(0,0)]*(4-len(w));norm=sum(wt for _,wt in w)
   return [j for j,_ in w],[wt/norm for _,wt in w]
  d['connectedBody']=indexed_surface(
    {m:ff for m,ff in faces.items() if m!=4},
    lambda i,incident:[round(x,6) for x in pos(v[i])],connected_weights)
  d['connectedBody']['description']='Single source-index anatomical surface; faceMaterial is per triangle. Wardrobe geometry and personal sculpt pending.'
 Path(a.output).write_text(json.dumps(d,separators=(',',':')))
 print(f'{len(v)} source vertices; {sum(len(x["position"])//3 for x in out)} rendered vertices')
if __name__=='__main__':main()
