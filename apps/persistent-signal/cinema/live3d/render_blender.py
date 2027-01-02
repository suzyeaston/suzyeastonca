"""Offline original 3D orbit, same simplified CC0 skeletal asset as browser lab.
Usage: blender -b -t 6 --python render_blender.py -- --actor actor.json --output renders --preview
Optional --portrait points to an authorized private April photo; paths are never published.
"""
import bpy, math, json, random, argparse, sys
from mathutils import Vector, Quaternion
from pathlib import Path
from math import sin,cos,pi
sys.path.insert(0,str(Path(__file__).resolve().parent))
from look_profiles import load_look
A=argparse.ArgumentParser();A.add_argument('--actor',required=True);A.add_argument('--output',required=True);A.add_argument('--portrait');A.add_argument('--look-profile');A.add_argument('--month');A.add_argument('--preview',action='store_true');A.add_argument('--frames',type=int,default=144);A.add_argument('--fps',type=int,default=12);A.add_argument('--size',type=int,default=360);A.add_argument('--samples',type=int,default=8);args=A.parse_args(sys.argv[sys.argv.index('--')+1:]);out=Path(args.output).resolve();out.mkdir(parents=True,exist_ok=True)
if args.month and not args.look_profile:A.error("--month requires --look-profile")
look=load_look(args.look_profile,args.month) if args.look_profile else None
random.seed(682);rr=random.random;T=2*pi;D=12
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=args.samples;scene.cycles.use_denoising=False;scene.cycles.use_light_tree=False;scene.cycles.max_bounces=3;scene.cycles.diffuse_bounces=2;scene.cycles.glossy_bounces=2;scene.cycles.transparent_max_bounces=2
scene.render.resolution_x=args.size;scene.render.resolution_y=round(args.size*16/9);scene.render.resolution_percentage=100
scene.render.fps=args.fps;scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB';scene.render.threads_mode='FIXED';scene.render.threads=6
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=.10
def rgba(c):
 if isinstance(c,int):c=((c>>16&255)/255,(c>>8&255)/255,(c&255)/255)
 return tuple(c)+(1,)
def material(name,c,rough=.6,metal=0,emit=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=rgba(c);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 if emit:bs.inputs['Emission Color'].default_value=rgba(c);bs.inputs['Emission Strength'].default_value=emit; m.cycles.emission_sampling='NONE'
 return m
def tx(p):return (p[0],-p[2],p[1])
def smooth(o):
 for f in o.data.polygons:f.use_smooth=True
 return o
def cube(name,p,scale,m,bevel=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=tx(p));o=bpy.context.object;o.name=name;o.scale=(scale[0],scale[2],scale[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if m:o.data.materials.append(m)
 if bevel:mod=o.modifiers.new('Soft manufactured edge','BEVEL');mod.width=bevel;mod.segments=2;o.modifiers.new('Normals','WEIGHTED_NORMAL')
 return o
def sphere(name,p,s,m,seg=20):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=12,radius=1,location=tx(p));o=bpy.context.object;o.name=name;o.scale=(s[0],s[2],s[1]);o.data.materials.append(m);return smooth(o)
def curve(name,points,radius,mat):
 d=bpy.data.curves.new(name,'CURVE');d.dimensions='3D';d.resolution_u=8;d.bevel_depth=radius;d.bevel_resolution=2
 s=d.splines.new('BEZIER');s.bezier_points.add(len(points)-1)
 for i,(bp,co) in enumerate(zip(s.bezier_points,points)):
  bp.co=tx(co);bp.handle_left_type='AUTO';bp.handle_right_type='AUTO';bp.radius=1-.48*i/max(1,len(points)-1)
 o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);d.materials.append(mat);return o
def rod(name,a,b,r,m):
 aa,bb=Vector(tx(a)),Vector(tx(b));d=bb-aa
 bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=r,depth=d.length,location=(aa+bb)*.5);o=bpy.context.object;o.name=name;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.data.materials.append(m);return o
def empty(name,p=(0,0,0)):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.location=tx(p);return o
def parent_keep(o,p):
 w=o.matrix_basis.copy();o.parent=p;bpy.context.view_layer.update();o.matrix_world=w
def bone_parent(o,b):
 w=o.matrix_basis.copy();o.parent=arm;o.parent_type='BONE';o.parent_bone=b;bpy.context.view_layer.update();o.matrix_world=w
# Real rig with weighted full body and fitted clothes. CC0 source, no body scan.
data=json.load(open(args.actor));joints={j['name']:j for j in data['joints']}
armdata=bpy.data.armatures.new('Anatomical skeleton');arm=bpy.data.objects.new('Volumetric performer',armdata);bpy.context.collection.objects.link(arm);bpy.context.view_layer.objects.active=arm;arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
child={}
for j in data['joints']:
 if j['parent'] and j['parent'] not in child:child[j['parent']]=j['name']
for j in data['joints']:
 b=armdata.edit_bones.new(j['name']);b.head=tx(j['position'])
 if j['name'] in child:b.tail=tx(joints[child[j['name']]]['position'])
 else:b.tail=b.head+Vector((0,-.035,.04))
 if (b.tail-b.head).length<.01:b.tail=b.head+Vector((0,0,.08))
 if j['parent']:b.parent=armdata.edit_bones[j['parent']]
bpy.ops.object.mode_set(mode='OBJECT')
photo=None
if args.portrait:
 try:
  im=bpy.data.images.load(str(Path(args.portrait).resolve()));pix=list(im.pixels);photo=(pix,im.size[0],im.size[1])
 except Exception as e:print('local photo unavailable',e)
def color_skin(v,c):
 if photo is None:return c
 x,y,z=v
 if not 1.43<y<1.632 or z<.065:return c
 cl=lambda x,a,b:max(a,min(b,x))
 u=900+6000*x+450*(y-1.546);vv=613-6500*(y-1.546)-1050*x
 pix,w,h=photo;ix=cl(round(u*w/1536),0,w-1);iy=cl(round((1-vv/2048)*(h-1)),0,h-1);i=4*(iy*w+ix)
 mix=cl((z-.065)/.045,0,1)*cl((.076-abs(x))/.025,0,1)*cl((y-1.43)/.025,0,1)*cl((1.632-y)/.022,0,1)*.66
 return tuple(c[j]*(1-mix)+pix[i+j]*mix for j in range(3))
for d in data['meshes']:
 vs=[d['position'][i:i+3] for i in range(0,len(d['position']),3)];inds=d['index'];faces=[tuple(inds[i:i+3]) for i in range(0,len(inds),3)]
 me=bpy.data.meshes.new('Clothed surface '+str(d['material']));me.from_pydata([tx(v) for v in vs],[],faces);me.update();o=bpy.data.objects.new(me.name,me);bpy.context.collection.objects.link(o);smooth(o)
 col=me.color_attributes.new(name='albedo',type='FLOAT_COLOR',domain='POINT')
 for i,v in enumerate(vs):
  c=d['color'][i*3:i*3+3]
  if look and d['material'] in (1,2):
   base=(.045,.085,.054) if d['material']==1 else (.035,.057,.085)
   dest=look['jacket' if d['material']==1 else 'trousers']
   c=tuple(min(1,c[j]*dest[j]/base[j]) for j in range(3))
  col.data[i].color=(* (color_skin(v,c) if d['material']==0 else c),1)
 m=material('Skin / cloth '+str(d['material']),(.5,.5,.5),.76 if d['material']==0 else .88)
 bs=m.node_tree.nodes.get('Principled BSDF');attr=m.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='albedo';m.node_tree.links.new(attr.outputs['Color'],bs.inputs['Base Color'])
 if d['material']==0:bs.inputs['Subsurface Weight'].default_value=.035
 if d['material']==4:bs.inputs['Roughness'].default_value=.35
 if d['material'] in (1,2):
  noise=m.node_tree.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=260;noise.inputs['Detail'].default_value=2
  bump=m.node_tree.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.15;bump.inputs['Distance'].default_value=.008;m.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height']);m.node_tree.links.new(bump.outputs['Normal'],bs.inputs['Normal'])
 me.materials.append(m)
 vgs=[o.vertex_groups.new(name=j['name']) for j in data['joints']]
 for i in range(len(vs)):
  for j,w in zip(d['skinIndex'][i*4:i*4+4],d['skinWeight'][i*4:i*4+4]):
   if w>0:vgs[j].add([i],w,'REPLACE')
 mod=o.modifiers.new('Deforming actual mesh','ARMATURE');mod.object=arm;mod.use_deform_preserve_volume=True;o.parent=arm
bpy.context.view_layer.update()
# Eyes / brow and individually modelled hair.
eye=material('Blue-green iris',(.10,.23,.27),.32);pupil=material('Pupil',(.016,.02,.025),.25);brows=material('Brow',(.22,.135,.08),.9)
for x,y,z in data['eyes']:
 for name,m,sz,dz in [('Iris',eye,.008,.012),('Pupil',pupil,.004,.016)]:bone_parent(sphere(name,(x,y,z+dz),(sz,sz,.003),m), 'head')
 bone_parent(curve('Brow',[(x-.016,1.568,.125),(x,1.573,.130),(x+.016,1.568,.125)],.0021,brows),'head')
hcolors=[(.18,.09,.035),(.37,.23,.10),(.54,.36,.16),(.75,.57,.28),(.42,.27,.12),(.63,.44,.22)]
if look:
 hcolors=[tuple(max(0,min(1,v*(.73+.11*i))) for v in look['hair_base']) for i in range(6)]
hm=[material('Hair strand '+str(i),c,.48,.02) for i,c in enumerate(hcolors)]
tipm=material('Hair tip dye',look['hair_tip'],.48,.02) if look else None
hair=[]
cap=sphere('Scalp',(0,1.627,.025),(.084,.058,.073),hm[2]);bone_parent(cap,'head')
for i in range(80):
 az=T*i/80;s=sin(az);c=cos(az)
 if c>.25 and abs(s)<.73:continue
 ln=(look['hair_length']-.04 if look else .23)+rr()*.10;X=.073*s;Z=.030+.063*c
 pts=[(X,1.651,Z),(X+s*.019,1.601,Z+c*.008),(X+s*.023,1.55-ln*.28,Z-.010),(X+s*.034,1.63-ln,Z-.019),(X+s*.015,1.59-ln,Z-.028)]
 if look:
  # Broad curved locks rather than rigid parallel strands. Roots and tips keep shared bone motion.
  pts=[(x+look['hair_wave']*sin(j*1.55+i*.37)*(j/4),y,z) for j,(x,y,z) in enumerate(pts)]
  o=curve('Wind swept lock',pts[:4],.007+rr()*.003,hm[i%6]);bone_parent(o,'head');hair.append(o)
  # Separate overlapping color segment; follows the same head joint.
  tip=curve('Dye tip',pts[2:],.0045,tipm);bone_parent(tip,'head');hair.append(tip)
 else:
  o=curve('Wind swept lock',pts,.0055+rr()*.003,hm[i%6]);bone_parent(o,'head');hair.append(o)
for i in range(24 if not look or look['fringe']!='none' else 0):
 s=i/23
 if look and look['fringe']=='straight':
  x=-.064+s*.128;pts=[(x*.75,1.669,.05),(x,1.638,.102),(x,1.587+.012*abs(2*s-1),.111)]
 else:pts=[(.06*s,1.669-.013*s,.05),(-.023+s*.055,1.638,.102),(-.075+s*.083,1.594-.014*(1-s),.106)]
 bone_parent(curve('Fringe',pts,.0045,hm[i%6]),'head')
# Real eyewear geometry attached to the head, not painted onto a texture.
if look and look['glasses']!='none':
 frame_mat=material('Glasses frame',(.64,.65,.64) if look['glasses']=='clear' else (.025,.025,.035),.24,.12)
 for x,y,z in data['eyes']:
  pts=[(x+.032*cos(T*j/24),y+.023*sin(T*j/24),z+.023) for j in range(25)]
  bone_parent(curve('Lens rim',pts,.0025,frame_mat),'head')
  outer=x+math.copysign(.032,x)
  bone_parent(rod('Glasses temple',(outer,y,z+.023),(outer,y,.025),.0025,frame_mat),'head')
 ex,ey,ez=data['eyes'][0];fx,fy,fz=data['eyes'][1]
 bone_parent(rod('Eyewear bridge',(ex-math.copysign(.032,ex),ey,ez+.023),(fx-math.copysign(.032,fx),fy,fz+.023),.0025,frame_mat),'head')
# Backpack and red checker webbing; all are physical 3D accessories.
dark=material('Canvas black',(.035,.04,.045),.98);red=material('Checker rust',(.62,.22,.09),.83);cream=material('Checker cream',(.76,.72,.60),.90)
if not look or look['backpack']:
 bone_parent(cube('Backpack',(0,1.17,-.12),(.25,.32,.15),dark,.025),'chest')
 for s in [-1,1]:
  for i in range(13):
   f=i/12;y=1.35-.29*f;z=.045+.096*sin(f*pi)
   bone_parent(cube('Woven checker strap',(s*.112,y,z),(.030,.023,.012),red if (i+s)%2 else cream,.002),'chest')
# Three-dimensional shoe soles and a jacket centre seam.
shoe=material('Charcoal trainer',(.018,.025,.034),.8)
sole=material('Rubber sole',(.20,.22,.25),.86)
for side in ('L','R'):
 x=joints['foot'+side]['position'][0]
 bone_parent(sphere('Trainer upper',(x,.066,.069),(.064,.066,.125),shoe),'foot'+side)
 bone_parent(cube('Trainer sole',(x,.019,.069),(.127,.034,.225),sole,.016),'foot'+side)
zipper=material('Jacket zipper',(.018,.021,.023),.60,.16)
bone_parent(curve('Jacket centre seam',[(0,1.35,.087),(0,1.23,.121),(0,1.13,.102),(0,1.03,.074)],.005,zipper),'chest')
# Set up two-bone IK. The actor reaches deliberately, with a maintained stance.
targets={}
for s in ['L','R']:
 hand=empty('Wrist goal '+s,joints['hand'+s]['position']);pole=empty('Elbow pole '+s,(.55 if s=='L' else -.55,1.08,-.22));con=arm.pose.bones['lower'+s].constraints.new('IK');con.target=hand;con.pole_target=pole;con.chain_count=2;con.use_stretch=False;con.pole_angle=-pi/2 if s=='L' else pi/2;targets[s]=(hand,pole)
for b in arm.pose.bones:b.rotation_mode='XYZ'
# Detailed physically lit harbor deck.
deck=material('Rain-dark stone',(.027,.050,.065),.28,.18)
bs=deck.node_tree.nodes.get('Principled BSDF');n=deck.node_tree.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=23;n.inputs['Detail'].default_value=3
b=deck.node_tree.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=.29;b.inputs['Distance'].default_value=.03;deck.node_tree.links.new(n.outputs['Fac'],b.inputs['Height']);deck.node_tree.links.new(b.outputs['Normal'],bs.inputs['Normal'])
cube('Pier foundation',(0,-.13,0),(13,.26,13),deck)
# Mesh of real tiles (one object so render not slow).
v=[];f=[]
for i in range(-12,13):
 for j in range(-9,10):
  x=i*.49+(j%2)*.245;z=j*.69;x0=x-.235;x1=x+.235;z0=z-.335;z1=z+.335
  k=len(v);v.extend([tx((x0,.008,z0)),tx((x1,.008,z0)),tx((x1,.008,z1)),tx((x0,.008,z1))]);f.append((k,k+1,k+2,k+3))
m=bpy.data.meshes.new('Paving grid');m.from_pydata(v,[],f);m.update();o=bpy.data.objects.new('Paving grid',m);bpy.context.collection.objects.link(o);m.materials.append(deck)
metal=material('Wet railing',(.22,.31,.38),.27,.73);brass=material('Brass detail',(.61,.38,.12),.35,.6);light=material('Warm window',(.95,.50,.18),.3,.0,1.7);cool=material('Blue window',(.10,.28,.55),.3,.1,.40)
for z in [-6.25,6.25]:
 for x in range(-6,7,2):rod('Railing stanchion',(x,0,z),(x,1.05,z),.04,metal)
 for y in [.6,1.05]:rod('Railing rail',(-6.4,y,z),(6.4,y,z),.035,metal)
def area(name,p,target,energy,color,size,typ='AREA'):
 d=bpy.data.lights.new(name,typ);d.energy=energy;d.color=color
 if typ=='AREA':d.shape='DISK';d.size=size
 elif typ=='POINT':d.shadow_soft_size=size
 o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=tx(p);o.rotation_euler=(Vector(tx(target))-o.location).to_track_quat('-Z','Y').to_euler();return o
key=area('Warm cinema key',(2.9,4.2,3.5),(0,1,0),450,(1,.71,.50),3.0)
rim=area('Blue rim',(-3.3,3.4,-3.0),(0,1,0),500,(.45,.68,1),3.2)
fill=area('Soft face fill',(0,2.8,4.1),(0,1.3,0),100,(.80,.89,1),3.5)
for x,z in [(-3.8,-4.1),(4.3,-3.9),(-4.1,4.3),(4,4)]:
 rod('Pier lamp standard',(x,0,z),(x,2.65,z),.052,metal);cube('Lantern',(x,2.75,z),(.22,.34,.22),light,.03);cube('Lantern roof',(x,2.95,z),(.30,.06,.30),brass,.03);area('Lantern glow',(x,2.72,z),(0,0,0),45,(1,.55,.23),.3,'POINT')
# Ocean shader with animated normals, reflective sky.
ocean=material('Tidal water',(.018,.065,.11),.23,.48)
bs=ocean.node_tree.nodes.get('Principled BSDF');n=ocean.node_tree.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=7;n.inputs['Detail'].default_value=2;n.noise_dimensions='4D';n.inputs['W'].default_value=0
b=ocean.node_tree.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=.51;b.inputs['Distance'].default_value=.17;ocean.node_tree.links.new(n.outputs['Fac'],b.inputs['Height']);ocean.node_tree.links.new(b.outputs['Normal'],bs.inputs['Normal']);wave=n
cube('Burrard Inlet water',(0,-.31,0),(125,.08,125),ocean)
# Distant mountains are genuine geometry, layered and softly lit.
for k,(r,h,c) in enumerate([(52,11,(.13,.18,.29)),(41,7,(.075,.12,.20))]):
 vv=[];ff=[];N=100
 for i in range(N+1):
  a=T*i/N;hh=h*(.52+.23*sin(a*7+k)+.15*cos(a*17-k)+.08*sin(a*31+k));x=r*sin(a);z=r*cos(a);vv.extend([tx((x,-.4,z)),tx((x,hh,z))])
 for i in range(N):a=i*2;ff.append((a,a+1,a+3,a+2))
 me=bpy.data.meshes.new('North Shore ridge');me.from_pydata(vv,[],ff);me.update();ob=bpy.data.objects.new('North Shore ridge',me);bpy.context.collection.objects.link(ob);me.materials.append(material('Atmosphere '+str(k),c,.99))
# High-rise structures and actual window geometry, condensed into one mesh per facade.
walls=[material('Tower masonry '+str(i),c,.72,.06) for i,c in enumerate([(.11,.16,.21),(.22,.20,.22),(.08,.13,.19),(.28,.28,.30)])]
wins=[[],[]]
for i in range(25):
 x=(i-12)*1.72;z=-17-rr()*7;h=3.4+rr()*8;w=1.34+rr()*.58;dep=1.9+rr()
 cube('Glass tower',(x,h/2-.22,z),(w,h,dep),walls[i%4]);cube('Tower crown',(x,h-.20,z),(w+.08,.12,dep+.08),metal)
 for k in range(int(w/.25)):
  for j in range(int(h/.43)):
   xx=x-w/2+.13+k*.25;yy=j*.43+.20;zz=z+dep/2+.012
   wins[int(rr()>.50)].append([(xx-.083,yy-.14,zz),(xx+.083,yy-.14,zz),(xx+.083,yy+.14,zz),(xx-.083,yy+.14,zz)])
for i,faces in enumerate(wins):
 vs=[];fs=[]
 for face in faces:k=len(vs);vs.extend(map(tx,face));fs.append((k,k+1,k+2,k+3))
 me=bpy.data.meshes.new('Window grid');me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new('Window grid',me);bpy.context.collection.objects.link(o);me.materials.append(light if i else cool)
# Ferry physically traverses the frame, rather than a layer moving with the shot.
ferry=empty('Moving ferry');hull=material('Ferry navy',(.04,.09,.15),.48,.12);white=material('Ferry ivory',(.74,.78,.78),.42,.09)
for name,p,s,m in [('Hull',(0,.13,0),(4.5,.56,1.45),hull),('Cabin',(0,.69,0),(3.8,.52,1.25),white),('Bridge',(-.3,1.10,0),(2.6,.40,.85),white)]:
 parent_keep(cube(name,p,s,m,.08),ferry)
for x in range(-5,6):
 for z in [-.64,.64]:parent_keep(cube('Passenger window',(x*.3,.73,z),(.23,.26,.025),light,.018),ferry)
# Airport-style glass concourse facing south, symbolic rather than exact YVR CAD.
terminal=empty('Concourse')
for i in range(-5,6):
 x=i*1.38;cube('Concourse column',(x,2.6,10.4),(.11,5.2,.11),metal)
 for y in [1.7,3.4,5.12]:cube('Concourse transom',(x,y,10.4),(1.38,.08,.11),metal)
for i in range(-5,6):cube('Overhead canopy rib',(i*1.38,5.15,8.6),(.1,.12,3.6),metal)
concourse=material('Concourse glass',(.09,.31,.45),.14,.32)
for i in range(-5,5):
 cube('Terminal panel',(i*1.38+.69,2.6,10.48),(1.27,5.08,.035),concourse)
for i in range(-4,5):cube('Terminal interior light',(i*1.5,4.78,10.37),(.95,.07,.08),cool)
# World lighting + visible sunset horizon: use a direction-dependent shader.
world=bpy.data.worlds.new('Coastal dusk');world.use_nodes=True;scene.world=world;nodes=world.node_tree.nodes;links=world.node_tree.links
bg=nodes.get('Background');bg.inputs['Strength'].default_value=.32;coord=nodes.new('ShaderNodeTexCoord');sep=nodes.new('ShaderNodeSeparateXYZ');links.new(coord.outputs['Normal'],sep.inputs[0]);ramp=nodes.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.05;ramp.color_ramp.elements[0].color=(.23,.10,.11,1);ramp.color_ramp.elements[1].position=.8;ramp.color_ramp.elements[1].color=(.025,.065,.19,1);links.new(sep.outputs['Z'],ramp.inputs[0]);links.new(ramp.outputs['Color'],bg.inputs['Color'])
# 3D rain particles, thin emissive-free geometry.
rainMat=material('Rain glints',(.42,.61,.77),.26,.3,.13)
rain=[]
for i in range(95):
 x=(rr()-.5)*11;y=rr()*4;z=(rr()-.5)*11
 o=rod('Falling rain',(0,0,0),(.028,.16,0),.0018,rainMat);rain.append((o,x,y,z,1+rr()*1.8))
# Match true camera orbit in the JS adapter: no turntable rotation or image warp.
cd=bpy.data.cameras.new('Cinematic perspective');cam=bpy.data.objects.new('Cinematic perspective',cd);bpy.context.collection.objects.link(cam);scene.camera=cam;cd.lens=41;cd.sensor_width=36;cd.clip_end=170
clamp=lambda x,a,b:max(a,min(b,x))
def ease(a,b,t):
 u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u)
def frame(t):
 reach=ease(1.0,3.5,t)*(1-ease(6.4,9.6,t));k=ease(4.6,7.2,t)
 arm.pose.bones['spine'].rotation_euler=(.018*sin(t*1.6),.015*sin(t*.9),.025*sin(t*1.3))
 arm.pose.bones['chest'].rotation_euler=(.012*sin(t*2),.045*sin(t*.9),-.016*sin(t))
 arm.pose.bones['head'].rotation_euler=(.025*sin(t*1.4),.055*sin(t*.8),.03*sin(t*1.1))
 targets['L'][0].location=tx((.23+.17*reach,.95+.35*reach,.18+.12*reach));targets['R'][0].location=tx((-.24,.95+.12*reach,.18))
 for i,o in enumerate(hair):o.rotation_euler.y=.012*sin(t*2.5+i*.75)
 ferry.location=tx((-8+t*1.3,.04,8.6));ferry.rotation_euler.z=.13;wave.inputs['W'].default_value=t*.45
 for i,(o,x,y,z,s) in enumerate(rain):
  o.hide_render=k>.96; o.location=tx((x-.03*t,(y+5-(t*s)%5)%5,z))
 key.data.energy=450+100*k;key.data.color=(1,.71+.15*k,.5+.25*k)
 phase=t/D;a=.11+T*phase;radius=2.75
 cam.location=tx((radius*sin(a),1.19,radius*cos(a)));target=Vector(tx((0,.88,0)));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cd.lens=41+1.5*sin(pi*phase)
 bpy.context.view_layer.update()
def render(t,path):
 frame(t);scene.render.filepath=str(path);bpy.ops.render.render(write_still=True)
if args.preview:
 for t in [0,3,6,9]:render(t,out/f'proof-{t:02d}.png')
else:
 for i in range(args.frames):
  t=D*i/args.frames;render(t,out/f'frame-{i:05d}.png')
