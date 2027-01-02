"""Original What I Carried 3D film: persistent connected actor + 12 physical sets.

Blender 4.3+. All likeness inputs and appearance decisions are local JSON,
never embedded in the repo. No photo objects, billboard, or cutout geometry.
A reference image may supply feathered *surface albedo* on the connected
face mesh. Environments are original interpretive models, not surveyed sites.
"""
import argparse, json, math, random, sys, time
from pathlib import Path
from collections import defaultdict
import bpy, numpy as np
from mathutils import Vector, Quaternion
sys.path.insert(0,str(Path(__file__).resolve().parent))
from connected_motion import sample_rail, look_weights
from connected_skin import component_count
from open_weight.blender_controls import ControlExporter
from open_weight.production_camera import camera_pose
from open_weight.physical_performance import pose_at
from open_weight.production_performance import performance_pose, shutter_pose
from open_weight.character_surface import garment_coordinates, skin_pigment, iris_surface, crown_edge, relaxed_hand, blink_amount, smile_amount
from portrait_fit import load_fit, sculpt, photo_uv
from year_plan import load_plan
from math import sin,cos,pi,tau

p=argparse.ArgumentParser()
p.add_argument('--actor',required=True);p.add_argument('--plan',required=True)
p.add_argument('--look',required=True);p.add_argument('--fit');p.add_argument('--face-reference')
p.add_argument('--portrait-albedo',action='store_true',help='Opt in to experimental photo UV projection; off for clean geometry controls')
p.add_argument('--output',required=True);p.add_argument('--fps',type=int,default=12)
p.add_argument('--seconds',type=int,default=6);p.add_argument('--size',type=int,default=360)
p.add_argument('--samples',type=int,default=6);p.add_argument('--preview',action='store_true')
p.add_argument('--months',default='1-12');p.add_argument('--threads',type=int,default=7)
p.add_argument('--start-frame',type=int,default=0);p.add_argument('--end-frame',type=int)
p.add_argument('--control-output',help='Local directory for aligned depth, silhouette and camera metadata')
p.add_argument('--production-camera',action='store_true',help='Use the film portrait-to-world dolly and continuous year orbit')
p.add_argument('--production-performance',action='store_true',help='Use twelve directed physical gestures with anticipation and release')
p.add_argument('--physical-performance',action='store_true',help='World-space planted-foot IK, locomotion and body counter-motion')
p.add_argument('--no-practical-shutter',action='store_true',help='Clean geometry for Wan; do not obstruct transition depth with review scenery')
p.add_argument('--only-shutter-windows',action='store_true',help='Re-render just the practical transition windows, for clean control replacement')
p.add_argument('--orbit-proof',action='store_true',help='Run one complete 360-degree camera turn over one selected chapter range; control QA only')
args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
if args.physical_performance and not (args.production_camera and args.production_performance and args.no_practical_shutter):
 p.error('--physical-performance requires the production camera, performance and clean controls (no practical shutter)')
out=Path(args.output).resolve();out.mkdir(parents=True,exist_ok=True)
plan=load_plan(args.plan,require_images=False)
looks=json.loads(Path(args.look).read_text())['looks']
assert len(looks)==12
data=json.loads(Path(args.actor).read_text());body=data['connectedBody']
assert component_count(body['index'],len(body['sourceIndex']))==1
fit=load_fit(args.fit) if args.fit else None
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
S=bpy.context.scene
S.render.engine='CYCLES';S.cycles.samples=args.samples;S.cycles.use_denoising=False
S.cycles.use_light_tree=False;S.cycles.use_adaptive_sampling=False;S.cycles.max_bounces=2;S.cycles.diffuse_bounces=0;S.cycles.glossy_bounces=0
S.cycles.transparent_max_bounces=2
S.render.threads_mode='FIXED';S.render.threads=args.threads
S.render.resolution_x=args.size;S.render.resolution_y=round(args.size*16/9/2)*2
S.render.resolution_percentage=100;S.render.fps=args.fps;S.render.image_settings.file_format='PNG'
S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=.05
def coll(name):
 c=bpy.data.collections.new(name);S.collection.children.link(c);return c
actor_col=coll('PERSISTENT HEROINE — single rig')
env_col=coll('CHAPTER SCENERY')
def move(o,c):
 for old in list(o.users_collection):old.objects.unlink(o)
 c.objects.link(o);return o
def mat(name,color,rough=.55,metal=0,em=0,texture=0,scale=35):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 b=m.node_tree.nodes.get('Principled BSDF')
 b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
 if em:
  b.inputs['Emission Color'].default_value=(*color,1);b.inputs['Emission Strength'].default_value=em
 if texture:
  n=m.node_tree.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=3
  b2=m.node_tree.nodes.new('ShaderNodeBump');b2.inputs['Strength'].default_value=texture;b2.inputs['Distance'].default_value=.045 if scale<25 else .006
  m.node_tree.links.new(n.outputs['Fac'],b2.inputs['Height']);m.node_tree.links.new(b2.outputs['Normal'],b.inputs['Normal'])
 return m
def shader(m):return m.node_tree.nodes.get('Principled BSDF')
def setcolor(m,c):
 shader(m).inputs['Base Color'].default_value=(*c,1)
 if 'Film pigment' in m.node_tree.nodes:m.node_tree.nodes['Film pigment'].outputs[0].default_value=(*c,1)
def stabilize(m):
 # Deterministic cinematic pigment shading for CPU review. Uses actual
 # geometric normals, textured pigment, distance haze, and an edge fill.
 # No screen-space photograph or stochastic diffuse bounce.
 if not m.use_nodes or m.node_tree.nodes.get('Film pigment'):return
 b=shader(m)
 if not b or b.inputs['Emission Strength'].default_value>0:return
 n=m.node_tree.nodes;l=m.node_tree.links
 source=b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].is_linked else None
 rgb=n.new('ShaderNodeRGB');rgb.name='Film pigment';rgb.outputs[0].default_value=b.inputs['Base Color'].default_value
 g=n.new('ShaderNodeNewGeometry');dot=n.new('ShaderNodeVectorMath');dot.operation='DOT_PRODUCT';dot.name='Film key direction';dot.inputs[1].default_value=(.39,.55,.74)
 l.new(g.outputs['Normal'],dot.inputs[0])
 remap=n.new('ShaderNodeMapRange');remap.inputs['From Min'].default_value=-1;remap.inputs['From Max'].default_value=1
 remap.inputs['To Min'].default_value=.075;remap.inputs['To Max'].default_value=1.52;l.new(dot.outputs['Value'],remap.inputs[0])
 shade=n.new('ShaderNodeMixRGB');shade.blend_type='MULTIPLY';shade.inputs[0].default_value=1
 l.new(source or rgb.outputs[0],shade.inputs[1]);l.new(remap.outputs[0],shade.inputs[2])
 noise=next((x for x in n if x.bl_idname=='ShaderNodeTexNoise'),None)
 color=shade.outputs[0]
 if m.name.startswith('Old Vancouver red brick'):
  tex=n.new('ShaderNodeTexCoord');brick=n.new('ShaderNodeTexBrick')
  brick.inputs['Color1'].default_value=(.42,.17,.10,1);brick.inputs['Color2'].default_value=(.20,.065,.038,1)
  brick.inputs['Mortar'].default_value=(.19,.17,.14,1);brick.inputs['Mortar Size'].default_value=.025
  brick.inputs['Scale'].default_value=5.8;brick.inputs['Brick Width'].default_value=.52;brick.inputs['Row Height'].default_value=.23
  sep=n.new('ShaderNodeSeparateXYZ');l.new(tex.outputs['Object'],sep.inputs[0])
  coords=n.new('ShaderNodeCombineXYZ');l.new(sep.outputs['X'],coords.inputs['X']);l.new(sep.outputs['Z'],coords.inputs['Y'])
  l.new(coords.outputs[0],brick.inputs['Vector']);l.new(brick.outputs['Color'],shade.inputs[1])
 if noise:
  nr=n.new('ShaderNodeMapRange');nr.inputs['To Min'].default_value=.60;nr.inputs['To Max'].default_value=1.25;l.new(noise.outputs['Fac'],nr.inputs[0])
  pigment=n.new('ShaderNodeMixRGB');pigment.blend_type='MULTIPLY';pigment.inputs[0].default_value=.55;l.new(color,pigment.inputs[1]);l.new(nr.outputs[0],pigment.inputs[2]);color=pigment.outputs[0]
 # Atmospheric depth on distant scenery; subtle cool rim illumination.
 camera=n.new('ShaderNodeCameraData');fog=n.new('ShaderNodeMapRange');fog.inputs['From Min'].default_value=8;fog.inputs['From Max'].default_value=42;fog.inputs['To Max'].default_value=.62
 l.new(camera.outputs['View Distance'],fog.inputs[0])
 mist=n.new('ShaderNodeMixRGB');l.new(fog.outputs[0],mist.inputs[0]);l.new(color,mist.inputs[1]);mist.inputs[2].default_value=(.11,.19,.27,1)
 em=n.new('ShaderNodeEmission');l.new(mist.outputs[0],em.inputs[0])
 # A little real direct illumination adds contact/occlusion to the analytic art.
 mix=n.new('ShaderNodeMixShader');mix.inputs[0].default_value=1.0;l.new(b.outputs[0],mix.inputs[1]);l.new(em.outputs[0],mix.inputs[2])
 l.new(em.outputs[0],n.get('Material Output').inputs['Surface'])
def mesh(name,vs,fs,materials,collection=actor_col):
 d=bpy.data.meshes.new(name);d.from_pydata(vs,[],fs);d.update()
 o=bpy.data.objects.new(name,d);collection.objects.link(o)
 for m in materials:d.materials.append(m)
 return o
def box(name,loc,scale,m,collection=env_col,bevel=0,rz=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=scale
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.rotation_euler.z=rz;o.data.materials.append(m)
 if bevel:
  b=o.modifiers.new('Soft edges','BEVEL');b.width=bevel;b.segments=2;o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return move(o,collection)
def ell(name,loc,scale,m,collection=env_col,segments=24):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=12,radius=1,location=loc);o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(m)
 for f in o.data.polygons:f.use_smooth=True
 return move(o,collection)
def cyl(name,loc,r,depth,m,collection=env_col,n=24,rot=None,r2=None):
 if r2 is None:bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=depth,location=loc)
 else:bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r2,depth=depth,location=loc)
 o=bpy.context.object;o.name=name;o.data.materials.append(m)
 if rot:o.rotation_euler=rot
 for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
 return move(o,collection)
def curve(name,pts,r,m,collection=actor_col,cyclic=False):
 d=bpy.data.curves.new(name,'CURVE');d.dimensions='3D';d.resolution_u=8;d.bevel_depth=r;d.bevel_resolution=1
 s=d.splines.new('POLY');s.points.add(len(pts)-1)
 for pt,co in zip(s.points,pts):pt.co=(*co,1)
 s.use_cyclic_u=cyclic;o=bpy.data.objects.new(name,d);collection.objects.link(o);d.materials.append(m);return o
def orient(p):return (p[0],p[2],p[1])
def point_at(o,loc):o.rotation_euler=(Vector(loc)-o.location).to_track_quat('-Z','Y').to_euler()
# Anatomical performer from one mesh, using shared topology for face, neck and body.
def stance(v):
 x,y,z=v
 return (x*(.70+.30*min(1,max(0,y/.87))) if y<.87 else x,y,z)
for j in data['joints']:j['position']=stance(j['position'])
joints={j['name']:j for j in data['joints']}
ad=bpy.data.armatures.new('Connected anatomical rig');arm=bpy.data.objects.new('Heroine',ad);actor_col.objects.link(arm)
bpy.context.view_layer.objects.active=arm;arm.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
children={}
for j in data['joints']:
 if j['parent'] and j['parent'] not in children:children[j['parent']]=j['name']
for j in data['joints']:
 b=ad.edit_bones.new(j['name']);b.head=orient(j['position'])
 b.tail=orient(joints[children[j['name']]]['position']) if j['name'] in children else b.head+Vector((0,.025,.045))
 if (b.tail-b.head).length<.012:b.tail=b.head+Vector((0,0,.06))
 if j['parent']:b.parent=ad.edit_bones[j['parent']]
bpy.ops.object.mode_set(mode='OBJECT')
def bind(o,bone):
 bpy.context.view_layer.update();world=o.matrix_world.copy();o.parent=arm;o.parent_type='BONE';o.parent_bone=bone
 bpy.context.view_layer.update();o.matrix_world=world;return o
def deform(o,src):
 groups=[o.vertex_groups.new(name=j['name']) for j in data['joints']]
 for i in range(len(src['position'])//3):
  for j,w in zip(src['skinIndex'][4*i:4*i+4],src['skinWeight'][4*i:4*i+4]):
   if w>0:groups[j].add([i],w,'REPLACE')
 mod=o.modifiers.new('Anatomical deformation','ARMATURE');mod.object=arm;mod.use_deform_preserve_volume=True;o.parent=arm
 return o
skin=mat('Skin: integrated mapped albedo',(.50,.29,.19),.53,texture=.08,scale=145);shader(skin).inputs['Subsurface Weight'].default_value=.045
top=mat('Light streetwear textile',(.14,.04,.05),.88,texture=.20,scale=185)
pants=mat('Denim / trousers',(.045,.065,.095),.86,texture=.18,scale=165)
shoes=mat('Sneaker canvas',(.032,.038,.043),.78,texture=.18,scale=100)
sole=mat('Rubber soles',(.49,.5,.49),.65,texture=.10,scale=95)
shirt_pattern=top.node_tree.nodes.new('ShaderNodeTexChecker');shirt_pattern.inputs['Scale'].default_value=9
shirt_mix=top.node_tree.nodes.new('ShaderNodeMixRGB');shirt_mix.blend_type='MIX';shirt_mix.inputs[0].default_value=0
shirt_mix.inputs[1].default_value=(.12,.04,.05,1);shirt_pattern.inputs['Color1'].default_value=(.38,.075,.035,1);shirt_pattern.inputs['Color2'].default_value=(.035,.085,.09,1)
top.node_tree.links.new(shirt_pattern.outputs['Color'],shirt_mix.inputs[2]);top.node_tree.links.new(shirt_mix.outputs[0],shader(top).inputs['Base Color'])
raw=np.array(body['position']).reshape(-1,3);fs=np.array(body['index']).reshape(-1,3)
# Artist-designed hem/neckline rather than jagged material boundaries from
# the older weight-based clothing classifier.
fm=[]
for f in fs:
 x,y,z=raw[f].mean(axis=0)
 if y>1.425 or abs(x)>.395:fm.append(0)
 elif y<.076:fm.append(3)
 elif y<1.015 and abs(x)<.27:fm.append(2)
 else:fm.append(1)
fm=np.array(fm)
incident=[set() for _ in raw]
for f,m in zip(fs,fm):
 for i in f:incident[i].add(m)
# Add fabric ease continuously at shared seam vertices, no separated head or torso.
v=[]
for q,inds in zip(raw,incident):
 x,y,z=sculpt(tuple(q),fit)
 x,y,z=stance((x,y,z))
 if y>1.43: # a slightly stronger chin and full human head, smoothly blended at neck
  fade=min(1,max(0,(y-1.43)/.065));x*=1+.055*fade;y+=.006*fade
 if 1 in inds and 0 not in inds and 1.02<y<1.39 and abs(x)<.20:
  # Relaxed shirt drapes across torso instead of tracing the chest.
  f=max(0,1-abs(y-1.19)/.22);z+=.010*f*max(0,1-abs(x)/.19)*(1 if z>0 else -1)
  x*=1.035
  # Tailored loose shirt across shoulders and softened chest silhouette.
  shoulder=math.exp(-((y-1.335)/.06)**2-((abs(x)-.17)/.073)**2)
  y-=.019*shoulder;x*=1-.10*shoulder
  if z>0:
   bust=math.exp(-((y-1.253)/.073)**2-((abs(x)-.058)/.065)**2)
   z-=.041*bust
 v.append(orient((x,y,z)))
hero=mesh('ONE connected head / neck / body',v,[tuple(reversed(f)) for f in fs],[skin,top,pants,shoes])
# Continuous rest-space coverage rather than assigning ragged triangles to
# skin and cloth. This also prevents a sleeve swatch on the inward thumb.
garment=hero.data.color_attributes.new(name='garment_rest',type='FLOAT_COLOR',domain='POINT')
pigment=hero.data.color_attributes.new(name='skin_pigment',type='FLOAT_COLOR',domain='POINT')
hand_ids={k for k,j in enumerate(data['joints']) if j['name'] in ('handL','handR')}
for i,point in enumerate(raw):
 weight=sum(w for k,w in zip(body['skinIndex'][4*i:4*i+4],body['skinWeight'][4*i:4*i+4]) if k in hand_ids)
 a,b,c=garment_coordinates(tuple(point),weight)
 garment.data[i].color=(a,b,c,1)
 pigment.data[i].color=(*skin_pigment(tuple(point)),1)
for f in hero.data.polygons:f.material_index=0;f.use_smooth=True
hero.data.update()
skin['character_surface']=True
n=skin.node_tree.nodes;l=skin.node_tree.links
skin_color=n.new('ShaderNodeVertexColor');skin_color.layer_name=pigment.name
garment_color=n.new('ShaderNodeVertexColor');garment_color.layer_name=garment.name
sep=n.new('ShaderNodeSeparateColor');l.new(garment_color.outputs['Color'],sep.inputs['Color'])
# Station is stored per point. The sleeves fade cleanly along a continuous
# wrist/upper-arm line, retaining a small edge transition for antialiasing.
sleeve_node=n.new('ShaderNodeValue');sleeve_node.outputs[0].default_value=.40
delta=n.new('ShaderNodeMath');delta.operation='SUBTRACT';l.new(sleeve_node.outputs[0],delta.inputs[0]);l.new(sep.outputs[2],delta.inputs[1])
ramp=n.new('ShaderNodeMapRange');ramp.interpolation_type='SMOOTHERSTEP';ramp.inputs['From Min'].default_value=-.007;ramp.inputs['From Max'].default_value=.007;l.new(delta.outputs[0],ramp.inputs[0])
coverage=n.new('ShaderNodeMath');coverage.operation='MULTIPLY';l.new(ramp.outputs[0],coverage.inputs[0]);l.new(sep.outputs[0],coverage.inputs[1])
denim=n.new('ShaderNodeRGB');denim.outputs[0].default_value=(.045,.065,.095,1)
shirt_color=n.new('ShaderNodeRGB');shirt_color.outputs[0].default_value=(.14,.04,.05,1)
shirt_checker=n.new('ShaderNodeTexChecker');shirt_checker.inputs['Scale'].default_value=11
shirt_checker.inputs['Color1'].default_value=(.38,.075,.035,1);shirt_checker.inputs['Color2'].default_value=(.035,.085,.09,1)
plaid=n.new('ShaderNodeMixRGB');l.new(shirt_color.outputs[0],plaid.inputs[1]);l.new(shirt_checker.outputs[0],plaid.inputs[2])
clothing_mix=n.new('ShaderNodeMixRGB');l.new(coverage.outputs[0],clothing_mix.inputs[0]);l.new(skin_color.outputs['Color'],clothing_mix.inputs[1]);l.new(plaid.outputs[0],clothing_mix.inputs[2])
lower_mix=n.new('ShaderNodeMixRGB');l.new(sep.outputs[1],lower_mix.inputs[0]);l.new(clothing_mix.outputs[0],lower_mix.inputs[1]);l.new(denim.outputs[0],lower_mix.inputs[2]);l.new(lower_mix.outputs[0],shader(skin).inputs['Base Color'])
# Use ring-normal based cloth volume, but preserve the skin boundary.
base=hero.shape_key_add(name='Basis');street=hero.shape_key_add(name='Relaxed clothing ease')
for i,(xyz,inds) in enumerate(zip(raw,incident)):
 if 0 in inds:continue
 x,y,z=xyz;cloth=.008 if 1 in inds else .006 if 2 in inds else .003
 # Normal from actual anatomical surface.
 n=hero.data.vertices[i].normal
 street.data[i].co=base.data[i].co+n*cloth
street.value=.65
handcurl=hero.shape_key_add(name='Relaxed finger curl')
blink=hero.shape_key_add(name='Natural eyelid closure')
smile=hero.shape_key_add(name='Soft expressive smile')
for i,q in enumerate(raw):
 x,y,z=q
 side=1 if x>0 else -1
 wrist=joints['hand'+('L' if side>0 else 'R')]['position']
 weight=sum(w for k,w in zip(body['skinIndex'][4*i:4*i+4],body['skinWeight'][4*i:4*i+4]) if k in hand_ids)
 handcurl.data[i].co=Vector(base.data[i].co)+Vector(orient(relaxed_hand(tuple(q),wrist,side,weight)))-Vector(orient(tuple(q)))
 if z>.116 and 1.46<y<1.50:
  corner=math.exp(-((abs(x)-.023)/.012)**2-((y-1.481)/.014)**2)
  smile.data[i].co.z+=.0036*corner
  smile.data[i].co.x+=side*.0017*corner
 # eyelid vertices only, tapered smoothly into cheek / brow.
 if z>.122 and 1.526<y<1.565:
  for eye_x,eye_y,eye_z in data['eyes']:
   factor=max(0.,1-abs(x-eye_x)/.019)*max(0.,1-abs(y-eye_y)/.018)
   factor*=min(1.,max(0.,(z-.122)/.014))
   if factor>0:blink.data[i].co.z+=(eye_y-y)*factor*.92
handcurl.value=.75
deform(hero,body)
# Relax pinched upper-arm cloth around the shoulder after armature deformation.
# Exclude face, neckline, hands and legs so authored likeness stays unchanged.
shoulder_group=hero.vertex_groups.new(name='Shoulder cloth relaxation')
for i,(x,y,z) in enumerate(raw):
 weight=max(0.,1.-abs(y-1.337)/.087)*max(0.,1.-abs(abs(x)-.192)/.115)
 if weight>.01:shoulder_group.add([i],weight,'REPLACE')
relax=hero.modifiers.new('Relax shoulder fabric after posing','CORRECTIVE_SMOOTH')
relax.factor=.75;relax.iterations=5;relax.vertex_group=shoulder_group.name

# Feather a private portrait as a material on the mesh, never a photo object.
if args.portrait_albedo and args.face_reference and fit:
 im=bpy.data.images.load(str(Path(args.face_reference).resolve()))
 uv=hero.data.uv_layers.new(name='Local artist calibrated face UV')
 mask=hero.data.color_attributes.new(name='face_blend',type='FLOAT_COLOR',domain='POINT')
 coords=[]
 for i,v in enumerate(raw):
  ref=photo_uv(v,fit)
  if ref:
   u,yy,w=ref
   # Keep actual eye, brow and mouth relief visible; softened reference ends at jaw.
   w=min(.90,w)
   coords.append((u,1-yy));mask.data[i].color=(w,w,w,1)
  else:coords.append((.5,.5));mask.data[i].color=(0,0,0,1)
 for loop in hero.data.loops:uv.data[loop.index].uv=coords[loop.vertex_index]
 n=skin.node_tree.nodes;l=skin.node_tree.links
 tex=n.new('ShaderNodeTexImage');tex.image=im;tex.extension='CLIP';tex.interpolation='Linear'
 uvn=n.new('ShaderNodeUVMap');uvn.uv_map=uv.name;l.new(uvn.outputs['UV'],tex.inputs['Vector'])
 attr=n.new('ShaderNodeVertexColor');attr.layer_name=mask.name
 mix=n.new('ShaderNodeMixRGB');mix.inputs[1].default_value=(.48,.265,.175,1)
 l.new(attr.outputs['Color'],mix.inputs[0]);l.new(tex.outputs['Color'],mix.inputs[2]);l.new(mix.outputs[0],clothing_mix.inputs[1])
# Physical visible iris/pupil placed at the front of the globe. The old
# pupil was behind the white sphere, giving the heroine blank white eyes.
eyewhite=mat('Warm sclera',(.45,.41,.36),.5)
iris=mat('Muted green-grey iris',(.032,.055,.043),.45)
pupil=mat('Dark pupil',(.008,.009,.010),.45)
browmat=mat('Soft brown lash and brow',(.093,.054,.033),.78)
for material in (eyewhite,iris,pupil,browmat):material['character_surface']=True
for src in data['meshes']:
 if src['material']!=4:continue
 pts=np.array(src['position']).reshape(-1,3);faces=np.array(src['index']).reshape(-1,3)
 eye=mesh('Rigged eye geometry',[orient(sculpt(tuple(v),fit)) for v in pts],[tuple(reversed(f)) for f in faces],[eyewhite]);deform(eye,src)
 for f in eye.data.polygons:f.use_smooth=True
# Query the rest head mesh surface for subtle anatomical brow and mouth
# details. Attachment positions follow the same head transform.
face_tri=np.array([orient(sculpt(tuple(q),fit)) for q in raw])[fs]
def front_depth(x,z):
 a=face_tri[:,:,0];b=face_tri[:,:,2]
 d=(b[:,1]-b[:,2])*(a[:,0]-a[:,2])+(a[:,2]-a[:,1])*(b[:,0]-b[:,2])
 ok=np.abs(d)>1e-10;d=np.where(ok,d,1.)
 u=((b[:,1]-b[:,2])*(x-a[:,2])+(a[:,2]-a[:,1])*(z-b[:,2]))/d
 w=((b[:,2]-b[:,0])*(x-a[:,2])+(a[:,0]-a[:,2])*(z-b[:,2]))/d
 r=1-u-w;valid=ok&(u>=0)&(w>=0)&(r>=0)
 return float(np.max((u*face_tri[:,0,1]+w*face_tri[:,1,1]+r*face_tri[:,2,1])[valid])) if np.any(valid) else .12
eyes_detail=[]
for q in data['eyes']:
 x,y,z=sculpt(q,fit)
 globe,iris_z,pupil_z=iris_surface(z)
 # Small convex colored cornea and pupil. Keep pupils within the eye aperture.
 eye_iris=bind(ell('Visible iris',(x,iris_z,y),(.0061,.0020,.0061),iris,actor_col,24),'head')
 eye_pupil=bind(ell('Visible pupil',(x,pupil_z,y),(.0038,.00115,.0038),pupil,actor_col,20),'head')
 eyes_detail.extend((eye_iris,eye_pupil))
 # A natural tapered eyebrow placed on the skin rather than floating.
 side=math.copysign(1,x);pts=[]
 for j in range(13):
  f=j/12;xx=side*(.016+.033*f);zz=1.563+.0045*sin(pi*f)-.001*f
  pts.append((xx,front_depth(xx,zz)+.0022,zz))
 bind(curve('Tapered brow',pts,.0017,browmat),'head')
# 3D hair with one persistent topology and a grooming length morph.
hairmat=mat('Hair strands: base / dye',(.33,.24,.13),.39,texture=.08,scale=160)
hn=hairmat.node_tree.nodes;hl=hairmat.node_tree.links
ha=hn.new('ShaderNodeVertexColor');ha.layer_name='dye'
hmix=hn.new('ShaderNodeMixRGB');hl.new(ha.outputs['Color'],hmix.inputs[0]);hl.new(hmix.outputs[0],shader(hairmat).inputs['Base Color'])
hcap=mat('Hair scalp / roots',(.31,.22,.13),.43,texture=.12,scale=180)
# The closed outer crown conforms around the actual head bounds. It meets
# the layered side/back curtain instead of leaving bald patches.
cv=[];cf=[];NA=80;NZ=16
for j in range(NZ+1):
 for i in range(NA):
  a=tau*i/NA;edge=crown_edge(a)
  theta=math.acos(max(-1,min(1,(edge-1.552)/.134)))*(j+.001)/(NZ+.001)
  ripple=1+.011*sin(a*19+theta*4)
  cv.append((.092*sin(theta)*sin(a)*ripple,.054+.108*sin(theta)*cos(a)*ripple,1.552+.134*cos(theta)))
for j in range(NZ):
 for i in range(NA):
  k=j*NA+i;q=j*NA+(i+1)%NA;cf.append((k,q,q+NA,k+NA))
crown=mesh('Continuous scalp-covering crown',cv,cf,[hcap]);crown['character_hair']=True
for face in crown.data.polygons:face.use_smooth=True
bind(crown,'head')
rr=random.Random(5051);hv=[];hf=[];hd=[];hle=[]
def lock(points,long_points,w,thick):
 start=len(hv);N=6;L=len(points)
 for j,(p,q) in enumerate(zip(points,long_points)):
  p=Vector(p);q=Vector(q);t=Vector(points[min(L-1,j+1)])-Vector(points[max(0,j-1)])
  normal=Vector((p.x,p.y-.05,max(0.,p.z-1.57))).normalized()
  across=t.cross(normal).normalized()
  if across.length<.01:across=Vector((1,0,0))
  other=across.cross(t).normalized();f=j/(L-1);taper=max(.12,sin(pi*(.12+.86*f))**.55)
  for k in range(N):
   a=tau*k/N;offset=across*(w*taper*cos(a))+other*(thick*taper*sin(a))
   hv.append(tuple(p+offset));hle.append(tuple(q+offset));hd.append(max(0,(f-.56)/.44))
 for j in range(L-1):
  for k in range(N):
   a=start+j*N+k;b=start+j*N+(k+1)%N;hf.append((a,b,b+N,a+N))
 hf.extend([tuple(range(start+N-1,start-1,-1)),tuple(range(start+(L-1)*N,start+L*N))])
# Continuous side-and-back hair sheet, shaped as the real layered hairstyle.
# Grooved surface and broad overlapping swept locks read as hair, not rigid
# noodles; no gap between the crown and the lower hair.
NA=70;NL=14;start=len(hv)
for j in range(NL+1):
 f=j/NL
 for i in range(NA+1):
  a=.73+(tau-1.46)*i/NA;sn,cs=sin(a),cos(a)
  groove=.0035*sin(38*a+f*3)+.0018*sin(67*a-f*5)
  root=1-max(0,1-f/.22)**2
  xx=(.066+.018*root+.023*f+groove+.010*sin(f*pi*1.4+a*2)*f)*sn
  yy=.044+(.075+.025*root+.015*f+groove)*cs + .016*sin(pi*f)+.013*sin(f*pi*1.7+a*3)*f
  zz=1.638-.207*f+(.020*sin(a*5+.8)+.006*sin(a*21))*f*f
  hv.append((xx,yy,zz));hle.append((xx+sn*.018*f,yy+.009*sin(a*5)*f,zz-.15*f*f));hd.append(max(0,(f-.45)/.55))
for j in range(NL):
 for i in range(NA):
  k=start+j*(NA+1)+i;hf.append((k,k+1,k+NA+2,k+NA+1))
# Side-swept fringe on the scalp: overlapping broad sculpted locks.
for i in range(17):
 f=i/16;x=.054-.033*f
 pts=[(x,.076,1.668-.004*f),(x-.008,.135,1.637-.010*f),(x-.035,.156,1.612-.010*f),(x-.062,.153,1.590-.012*f),(max(-.088,x-.072),.130,1.567-.012*f)]
 lock(pts,pts,.009+.002*sin(pi*f),.0045)
hair=mesh('Continuous sculpted hair locks',hv,hf,[hairmat]);hair.shape_key_add(name='Basis');lengthkey=hair.shape_key_add(name='Hair length morph')
for i,v in enumerate(hle):lengthkey.data[i].co=v
attr=hair.data.color_attributes.new(name='dye',type='FLOAT_COLOR',domain='POINT')
for i,f in enumerate(hd):attr.data[i].color=(f,f,f,1)
for f in hair.data.polygons:f.use_smooth=True
mod=hair.modifiers.new('Smooth groom','SUBSURF');mod.levels=1;mod.render_levels=1
solid=hair.modifiers.new('Continuous hair body','SOLIDIFY');solid.thickness=.0025
for material in (hairmat,hcap):material['character_surface']=True
bind(hair,'head')
# Clear glasses are 3D rims with subtly-rounded rectangular lenses.
frame=mat('Warm translucent acetate',(.33,.24,.18),.54);frame['character_surface']=True
glasses=[]
for q in data['eyes']:
 x,y,z=sculpt(q,fit);pts=[]
 for j in range(48):
  a=tau*j/48;pts.append((x+.031*math.copysign(abs(cos(a))**.65,cos(a)),z+.036,y+.022*math.copysign(abs(sin(a))**.65,sin(a))))
 glasses.append(bind(curve('Acetate lens rim',pts,.00125,frame,cyclic=True),'head'))
 glasses.append(bind(curve('Glasses temple',[(x+math.copysign(.030,x),z+.032,y),(x+math.copysign(.054,x),.065,y+.002),(x+math.copysign(.055,x),.012,y-.012)],.0021,frame),'head'))
glasses.append(bind(curve('Glasses bridge',[(-.004,.154,1.551),(0,.158,1.555),(.004,.154,1.551)],.0021,frame),'head'))
# Baseball cap and knit beanie are local grooming choices, never photo pixels.
hat_mat=mat('Hat twill',(.02,.11,.065),.81,texture=.23,scale=120);hat_brim=mat('Hat brim',(.22,.035,.025),.82,texture=.19)
hat=[]
hat.append(bind(ell('Ball cap crown',(0,.049,1.651),(.101,.115,.061),hat_mat,actor_col),'head'))
cap_vs=[];cap_fs=[]
for i in range(25):
 a=-1.16+2.32*i/24;cap_vs.extend([(.085*sin(a),.055+.083*cos(a),1.633),(.117*sin(a),.073+.145*cos(a),1.612+.010*abs(sin(a)))])
 if i:cap_fs.append((2*i-2,2*i-1,2*i+1,2*i))
cap=mesh('Curved baseball visor',cap_vs,cap_fs,[hat_brim]);m=cap.modifiers.new('Brim thickness','SOLIDIFY');m.thickness=.004
hat.append(bind(cap,'head'))
# Footwear, actual rubber sole & laces. Not bare mannequin feet.
for side in ['L','R']:
 x=joints['foot'+side]['position'][0]
 bind(ell('Trainer upper',(x,.069,.065),(.055,.126,.052) if args.physical_performance else (.053,.107,.046),shoes,actor_col),'foot'+side)
 bind(box('Trainer rubber sole',(x,.071,.019 if args.physical_performance else .022),(.116,.258,.036) if args.physical_performance else (.108,.213,.028),sole,actor_col,.011),'foot'+side)
 for j in range(3):bind(curve('Trainer lace',[(x-.029,.128-j*.016,.092),(x+.029,.128-j*.016,.092)],.002,sole),'foot'+side)
# Seam details, canvas backpack with checker webbing, and jersey stripe.
seam=mat('Stitching',(.15,.17,.18),.9);backpack=mat('Canvas pack',(.04,.045,.048),.83,texture=.18)
straps=[]
straps.append(bind(box('Backpack',(0,-.115,1.18),(.242,.123,.30),backpack,actor_col,.036),'chest'))
for side in [-1,1]:
 pts=[(side*.105,.061,1.355),(side*.117,.116,1.27),(side*.115,.13,1.20),(side*.113,.09,1.10),(side*.104,.064,1.05)]
 straps.append(bind(curve('Backpack webbing',pts,.013,backpack),'chest'))
rust=mat('Checker rust',(.52,.12,.045),.8);ivory=mat('Checker cream',(.74,.68,.49),.85)
for j in range(10):
 f=j/9;z=1.31-.24*f;y=.10+.031*sin(pi*f)
 straps.append(bind(box('Checker webbing',(-.115,y+.008,z),(.027,.008,.020),rust if j%2 else ivory,actor_col,.001),'chest'))
zipper=bind(curve('Seam / zip',[(0,.10,1.36),(0,.124,1.27),(0,.129,1.21),(0,.095,1.12),(0,.086,1.05)],.0027,seam),'chest')
# Set camera and physical lighting once; no performer-facing camera parent.
cam_data=bpy.data.cameras.new('Unwrapped orbit camera');cam=bpy.data.objects.new('Unwrapped orbit camera',cam_data);S.collection.objects.link(cam);S.camera=cam
cam.data.sensor_fit='VERTICAL';cam.data.sensor_height=36
cam.data.dof.use_dof=False
lights=[]
def spot(name,loc,energy,color,size,at):
 d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.color=color;d.shape='DISK';d.size=size
 o=bpy.data.objects.new(name,d);S.collection.objects.link(o);o.location=loc;point_at(o,at);lights.append(o);return o
key=spot('Warm motivated key',(2.8,3.4,4),300,(1,.77,.58),4,(0,0,1))
fill=spot('Soft open shade',(-3.3,2.1,3),180,(.54,.76,1),4,(0,0,1))
rim=spot('Edge light',(1,-3.3,3.2),360,(.48,.72,1),3,(0,0,1.1))
world=bpy.data.worlds.new('Chapter atmosphere');S.world=world;world.use_nodes=True
bg=world.node_tree.nodes.get('Background')
# Smooth stable rig motion; purposefully not chasing the camera.
for b in arm.pose.bones:b.rotation_mode='QUATERNION'
def aim_bone(name,direction):
 bone=arm.pose.bones[name]
 rest=bone.bone.matrix_local.to_quaternion()
 basis=bone.parent.matrix.to_quaternion() @ bone.parent.bone.matrix_local.to_quaternion().inverted() @ rest
 local=basis.inverted() @ Vector(direction).normalized()
 bone.rotation_quaternion=Vector((0,1,0)).rotation_difference(local)

def lock_foot(side,foot):
 # Analytic two-link IK in armature space: solve the knee in the forward
 # plane, then align the shoe to its independently keyed world orientation.
 thigh=arm.pose.bones['thigh'+side];shin=arm.pose.bones['shin'+side];ankle=arm.pose.bones['foot'+side]
 target=arm.matrix_world.inverted() @ Vector(foot['position'])
 hip=thigh.head.copy();axis=target-hip
 length=axis.length;axis.normalize()
 l1=(ad.bones['shin'+side].head_local-ad.bones['thigh'+side].head_local).length
 l2=(ad.bones['foot'+side].head_local-ad.bones['shin'+side].head_local).length
 d=min(l1+l2-.001,max(abs(l1-l2)+.001,length))
 along=(l1*l1-l2*l2+d*d)/(2*d)
 pole=Vector((0,1,0));pole=(pole-axis*pole.dot(axis)).normalized()
 knee=hip+axis*along+pole*math.sqrt(max(0,l1*l1-along*along))
 aim_bone('thigh'+side,knee-hip);bpy.context.view_layer.update()
 aim_bone('shin'+side,target-shin.head);bpy.context.view_layer.update()
 desired=Quaternion((0,0,1),foot['yaw']-arm.rotation_euler.z) @ Quaternion((1,0,0),foot['pitch']) @ ankle.bone.matrix_local.to_quaternion()
 basis=ankle.parent.matrix.to_quaternion() @ ankle.parent.bone.matrix_local.to_quaternion().inverted() @ ankle.bone.matrix_local.to_quaternion()
 ankle.rotation_quaternion=basis.inverted() @ desired
 bpy.context.view_layer.update()
 # Actual evaluated rig error, not just an ideal mathematical target.
 return ((arm.matrix_world @ ankle.head)-Vector(foot['position'])).length

def update_character(t):
 w=look_weights(t)
 mix=lambda k:sum(float(l[k])*v for l,v in zip(looks,w))
 rgb=lambda k:tuple(sum(v*l[k][j] for l,v in zip(looks,w)) for j in range(3))
 setcolor(hcap,rgb('hair'));hmix.inputs[1].default_value=(*rgb('hair'),1);hmix.inputs[2].default_value=(*rgb('tip'),1)
 lengthkey.value=mix('length');street.value=mix('ease')
 blink.value=blink_amount(t);smile.value=smile_amount(t);handcurl.value=.70+.19*sin(tau*t*5)**2
 shirt_mix.inputs[1].default_value=(*rgb('top'),1);shirt_mix.inputs[0].default_value=mix('plaid')
 setcolor(pants,rgb('pants'));setcolor(hat_mat,rgb('hat_color'));setcolor(hat_brim,rgb('hat_color'))
 denim.outputs[0].default_value=(*rgb('pants'),1);shirt_color.outputs[0].default_value=(*rgb('top'),1);plaid.inputs[0].default_value=mix('plaid')
 # Accessories appear/disappear only during the cross-month changes.
 for k,objects in [('glasses',glasses),('hat',hat),('pack',straps)]:
  a=mix(k)
  for o in objects:o.hide_render=a<.5
 zipper.hide_render=mix('zip')<.5
 sleeve_node.outputs[0].default_value=min(.405,mix('sleeve'))
 if args.physical_performance:
  physical=pose_at(t*60)
  pose=performance_pose(t)
  arm.location=physical['pelvis'];arm.rotation_euler.z=physical['heading']
  for b in arm.pose.bones:b.rotation_quaternion=Quaternion()
  # Pelvic side tilt is countered in the spine; gaze leads the shoulders.
  arm.pose.bones['root'].rotation_quaternion=Quaternion((1,0,0),physical['pelvis_roll'])
  arm.pose.bones['spine'].rotation_quaternion=Quaternion((1,0,0),-physical['pelvis_roll']*.7)
  arm.pose.bones['chest'].rotation_quaternion=Quaternion((0,1,0),-physical['counter_twist']) @ Quaternion((1,0,0),.025*physical['walk']+pose['breath']*.55)
  arm.pose.bones['head'].rotation_quaternion=Quaternion((0,1,0),physical['head_yaw']+physical['counter_twist']*.35) @ Quaternion((1,0,0),-physical['head_pitch'])
  bpy.context.view_layer.update()
  for k,(side,sign) in enumerate([('L',1),('R',-1)]):
   f=physical['feet'][sign]
   err=lock_foot(side,f)
   if err>.025:print('FOOT_IK_RESIDUAL',round(t*60,3),side,round(err,4),flush=True)
  for k,(side,sign) in enumerate([('L',1),('R',-1)]):
   action=physical['acting'];swing=physical['stride']*sign
   upper=Vector((sign*.17,-.24*swing,-.99))
   lower=Vector((sign*.065,.12-.20*swing,-.98))
   # When she stops, let the chapter's intention emerge. Keep elbows close
   # to the torso and avoid the repeated palms-out mannequin gesture.
   for index,(name,base) in enumerate((('upper',upper),('lower',lower))):
    x,y,z=pose['arms'][2*k+index]
    target=Vector((sign*x*.67,y,z))
    aim_bone(name+side,base.lerp(target,action*.90))
    bpy.context.view_layer.update()
   arm.pose.bones['hand'+side].rotation_quaternion=Quaternion((0,1,0),sign*.12)
  handcurl.value=.84-.25*physical['acting']
  bpy.context.view_layer.update()
  return physical
 if args.production_performance:
  pose=performance_pose(t)
  # Solve each bone in its parent's posed frame. This makes the elbow and
  # wrist directions meaningful rather than arbitrary rotations in rest axes.
  arm.rotation_euler.z=pose['body_twist']*.35
  arm.pose.bones['spine'].rotation_quaternion=Quaternion((0,1,0),pose['body_twist']*.4)
  arm.pose.bones['chest'].rotation_quaternion=Quaternion((0,1,0),pose['body_twist']*.5) @ Quaternion((1,0,0),pose['breath'])
  arm.pose.bones['head'].rotation_quaternion=Quaternion((0,1,0),pose['head_yaw']) @ Quaternion((1,0,0),pose['head_pitch'])
  bpy.context.view_layer.update()
  def aim(name,direction):
   bone=arm.pose.bones[name]
   rest=bone.bone.matrix_local.to_quaternion()
   basis=bone.parent.matrix.to_quaternion() @ bone.parent.bone.matrix_local.to_quaternion().inverted() @ rest
   local=basis.inverted() @ Vector(direction).normalized()
   bone.rotation_quaternion=Vector((0,1,0)).rotation_difference(local)
  for k,(side,sign) in enumerate([('L',1),('R',-1)]):
   x,y,z=pose['arms'][2*k]
   aim('upper'+side,(sign*x,y,z))
  bpy.context.view_layer.update()
  for k,(side,sign) in enumerate([('L',1),('R',-1)]):
   x,y,z=pose['arms'][2*k+1]
   aim('lower'+side,(sign*x,y,z))
   arm.pose.bones['hand'+side].rotation_quaternion=Quaternion((0,1,0),sign*(.05+pose['breath']))
  bpy.context.view_layer.update()
  return
 phase=t*tau*5
 for side,sign in [('L',1),('R',-1)]:
  b=arm.pose.bones['upper'+side];child=arm.pose.bones['lower'+side]
  current=(ad.bones['lower'+side].head_local-ad.bones['upper'+side].head_local).normalized()
  reach=.08+.07*sin(phase+sign*1.3)+.06*max(0,sin(2*pi*t*3+sign))
  desired=Vector((math.copysign(.10+.045*sin(phase+sign),current.x),reach,-.94)).normalized()
  rot=current.rotation_difference(desired);q=ad.bones['upper'+side].matrix_local.to_quaternion()
  b.rotation_quaternion=q.inverted()@rot@q
  child.rotation_quaternion=Quaternion((1,0,0),.18+.22*sin(phase*.73+sign))
  arm.pose.bones['hand'+side].rotation_quaternion=Quaternion((0,1,0),.08*sin(phase+sign))
 arm.pose.bones['chest'].rotation_quaternion=Quaternion((0,1,0),.035*sin(phase*.5))
 # A slow curious glance and weight shift, never a camera-facing billboard.
 arm.pose.bones['head'].rotation_quaternion=Quaternion((0,1,0),.16*sin(tau*t*3))
 arm.pose.bones['spine'].rotation_quaternion=Quaternion((0,1,0),.026*cos(phase*.5))
 arm.rotation_euler.z=.018*sin(tau*t*2)
# Original architectural models, each independently oriented to the current shot.
# The actor and camera are not children of the scenery transform.
def clear_env():
 for o in list(env_col.objects):bpy.data.objects.remove(o,do_unlink=True)
 for d in list(bpy.data.meshes):
  if not d.users:bpy.data.meshes.remove(d)
 for d in list(bpy.data.curves):
  if not d.users:bpy.data.curves.remove(d)
 for m in list(bpy.data.materials):
  if not m.users:bpy.data.materials.remove(m)
def scene_for(i,variant=0):
 clear_env()
 rr=random.Random(1217+i*23+variant)
 root=bpy.data.objects.new('Physical set',None);env_col.objects.link(root)
 # Align each physical environment to its shot, never rotate performer.
 root.rotation_euler.z=-2*tau*(i+.5)/12
 def parent(o):o.parent=root;return o
 def B(name,l,s,m,b=0,rz=0):return parent(box(name,l,s,m,env_col,b,rz))
 def E(name,l,s,m,n=16):return parent(ell(name,l,s,m,env_col,n))
 def C(name,l,r,d,m,n=24,rot=None,r2=None):return parent(cyl(name,l,r,d,m,env_col,n,rot,r2))
 def L(name,pts,r,m):return parent(curve(name,pts,r,m,env_col))
 def batch(name,items,mats):
  vs=[];fs=[];mi=[]
  for (x,y,z),(a,b,c),m in items:
   k=len(vs)
   for dx,dy,dz in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]:
    vs.append((x+dx*a/2,y+dy*b/2,z+dz*c/2))
   fs.extend(tuple(k+i for i in f) for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
   mi.extend([m]*6)
  o=parent(mesh(name,vs,fs,mats,env_col))
  for q,m in zip(o.data.polygons,mi):q.material_index=m
  return o
 concrete=mat('Weathered concrete',(.22,.25,.25),.8,texture=.29,scale=22)
 asphalt=mat('Rain-dark pavement',(.037,.052,.059),.40,texture=.28,scale=45)
 stone=mat('Coastal stone',(.14,.16,.15),.85,texture=.30,scale=11)
 grass=mat('Grass',(.09,.17,.045),.93,texture=.44,scale=21)
 leaf=mat('West Coast cedar',(.043,.105,.055),.94,texture=.28,scale=14)
 leaf2=mat('Leaf lit edge',(.11,.19,.07),.9,texture=.21,scale=17)
 bark=mat('Bark',(.13,.073,.041),.91,texture=.44,scale=18)
 water=mat('Harbour water',(.035,.12,.16),.24,metal=.32,texture=.25,scale=8)
 deep=mat('Distant mountain shadow',(.065,.10,.14),.96)
 far=mat('Distant blue mountain',(.14,.20,.25),.92)
 brick=mat('Old Vancouver red brick',(.24,.093,.065),.92,texture=.4,scale=34)
 brick2=mat('Mortar / pale masonry',(.27,.25,.21),.84,texture=.22,scale=38)
 metal=mat('Painted steel',(.08,.115,.12),.39,metal=.45)
 dark=mat('Iron / dark vinyl',(.027,.039,.045),.72)
 cream=mat('Ivory painted wood',(.63,.60,.49),.74,texture=.12,scale=25)
 glass=mat('Glass / sky reflection',(.12,.25,.34),.22,metal=.45)
 amber=mat('Warm window glow',(.83,.51,.22),.3,em=1.3)
 pale=mat('Cool luminous glass',(.28,.54,.68),.38,em=.45)
 red=mat('Red enamel',(.45,.025,.033),.55)
 timber=mat('Wood / warm grain',(.24,.133,.068),.67,texture=.33,scale=25)
 earth=mat('Infield clay',(.26,.116,.055),.87,texture=.22,scale=36)
 white=mat('Field markings',(.8,.79,.68),.67)
 def ground(m):B('Ground plane',(0,0,-.10),(45,45,.18),m)
 def tree(x,y,s):
  C('Cedar trunk',(x,y,s*.41),s*.028,s*.82,bark,12)
  for j in range(3):
   z=.55*s+j*.16*s;r=s*(.22-.045*j);C('Evergreen canopy',(x,y,z),r,s*.56,leaf if j%2==0 else leaf2,12,r2=.01*s)
 def decid(x,y,s):
  C('Tree trunk',(x,y,s*.40),s*.025,s*.8,bark,10)
  for j in range(3):
   E('Leaf crown',(x+rr.uniform(-.3,.3)*s,y+rr.uniform(-.22,.22)*s,s*(.77+j*.08)),(.32*s,.27*s,.32*s),leaf2 if j==1 else leaf,12)
 def mountain(x,y,width,height,m):
  pts=[]
  for j in range(49):
   f=j/48;sl=(sin(pi*f)**.87)*( .78+.15*sin(tau*f*2.1)+.065*cos(tau*f*5.3)+.025*sin(tau*f*12))
   pts.append((x-width/2+width*f,y+.22*sin(tau*f*3),height*sl))
  vs=pts+[(k[0],k[1]+2,k[2]-.35) for k in pts]
  fs=[tuple(range(len(pts))),tuple(reversed(range(len(pts),2*len(pts))))]
  for j in range(len(pts)-1):fs.append((j,j+1,j+1+len(pts),j+len(pts)))
  parent(mesh('North Shore ridgeline',vs,fs,[m],env_col))
 def coastal(shore='stone'):
  ground(concrete if shore=='stone' else grass)
  B('Tidal water',(0,-20,-.08),(65,32,.07),water)
  if shore=='stone':
   B('Seawall parapet',(0,-3.1,.16),(25,.37,.33),stone,.025)
   for x in range(-9,10):B('Seawall expansion joints',(x*.92,-3.1,.33),(.025,.38,.01),dark)
  else:
   B('Beach sand',(0,-3.1,-.03),(24,2.8,.08),earth)
   for j in range(8):B('Drift wood',(rr.uniform(-8,8),rr.uniform(-4.1,-2.7),.11),(rr.uniform(.6,1.8),.10,.11),timber,.04,rr.random())
  for k in range(7):mountain(-31+k*10,-38,17,rr.uniform(4,9),far)
  for k in range(5):mountain(-24+k*12,-34,17,rr.uniform(3,7),deep)
 def towers():
  windows=[];towers=[]
  for j in range(22):
   x=-16+j*1.5;y=-13-rr.uniform(0,5);h=rr.uniform(2.4,7.5);ww=rr.uniform(.8,1.4)
   towers.append(((x,y,h/2),(ww,1.5,h),j%2))
   for k in range(int(h/.43)):
    for q in [-.28,.02,.31]:
     if rr.random()<.70:windows.append(((x+q,y+.76,.3+k*.43),(.16,.025,.23),rr.randrange(2)))
  batch('Distant skyline buildings',towers,[dark,metal]);batch('Lit residential windows',windows,[amber,pale])
 def interior(floor=timber,wall=brick2):
  ground(floor)
  B('Rear wall',(0,-5.2,2.0),(17,.25,4),wall)
  B('Ceiling',(0,-2,4.05),(17,7,.12),dark)
  B('Left wall',(-7.8,-2.5,2),(.20,5.5,4),wall);B('Right wall',(7.8,-2.5,2),(.20,5.5,4),wall)
  for x in [-4,0,4]:B('Ceiling light',(x,-2,3.96),(2,.21,.045),amber,.025)
 def workdesk(x=-1.75,y=-1.65):
  B('Desk top',(x,y,.82),(1.7,.68,.08),timber,.02)
  for k in [-.73,.73]:B('Desk pedestal',(x+k,y,.40),(.09,.55,.78),dark,.015)
  B('Laptop base',(x,y+.06,.88),(.42,.28,.022),metal,.012)
  B('Laptop upright display',(x,y-.09,1.045),(.42,.027,.31),dark,.013)
  B('Laptop lit screen',(x,y-.072,1.046),(.38,.008,.27),pale)
  for j in range(8):B('Midi keys',(x-.64+j*.065,y+.11,.89),(.056,.25,.025),cream,.002)
  for j in range(6):
   if j%3!=2:B('Black midi keys',(x-.61+j*.065,y+.06,.918),(.03,.12,.024),dark)
  B('Interface',(x+.56,y+.04,.90),(.22,.18,.08),metal,.01)
  for j in range(4):C('Knob',(x+.48+.05*j,y+.11,.949),.014,.022,amber if j==0 else metal,12)
 def lamp(x,y):
  C('Historic lamp pole',(x,y,1.78),.048,3.56,metal,12)
  C('Lamp base',(x,y,.13),.12,.26,metal,12)
  E('Lamp glass',(x,y,3.56),(.14,.14,.22),amber)
 def heritage():
  ground(asphalt)
  B('Sidewalk',(0,-2.8,-.018),(22,2.0,.16),concrete)
  for x in np.arange(-11,12,.7):B('Paving joint',(float(x),-2.8,.064),(.012,1.9,.009),dark)
  # Brick pilasters with recessed windows, cornices, street-level storefronts.
  wins=[];bricks=[];trims=[]
  for i,x in enumerate([-8,-4,0,4,8]):
   h=5.0+(i%3)*.65;B('Water Street heritage block',(x,-6,h/2),(3.94,3,h),brick if i%2==0 else brick2)
   for floor in range(1,int(h/1.3)+1):
    z=floor*1.23+.38
    if z>h-.35:continue
    for xx in [-1.25,0,1.25]:
     wins.append(((x+xx,-4.465,z),(.76,.07,.89),rr.randrange(2)))
     trims.append(((x+xx,-4.39,z-.47),(.89,.17,.12),0))
     trims.append(((x+xx,-4.40,z+.47),(.90,.15,.15),0))
   B('Stone storefront lintel',(x,-4.36,1.79),(3.96,.29,.22),brick2)
   for xx in [-1.34,0,1.34]:
    wins.append(((x+xx,-4.44,.90),(.87,.09,1.48),rr.randrange(2)))
   B('Cornice',(x,-4.35,h-.14),(4.03,.4,.27),brick2,.016)
   for xx in [-1.9,1.9]:B('Pilaster',(x+xx,-4.35,h/2),(.18,.22,h),brick2)
  batch('Recessed heritage windows',wins,[amber,glass]);batch('Masonry window surrounds',trims,[brick2])
  for x in [-3.5,3.5]:lamp(x,-2.0)
 def arena():
  ice=mat('Rink ice',(.49,.72,.77),.21,metal=.10,texture=.1,scale=38)
  ground(ice);B('Center ice blue line',(0,0,.005),(.15,24,.009),pale)
  B('Rink boards',(0,-5,.52),(27,.15,1.04),cream,.03)
  B('Yellow kickplate',(0,-4.91,.08),(27,.04,.16),amber)
  B('Rink glazing',(0,-5.12,1.72),(27,.05,1.33),glass)
  seat=mat('Arena indigo seating',(.055,.105,.19),.69)
  seats=[]
  for row in range(10):
   y=-5.7-row*.55;z=.7+row*.31
   B('Rising bleacher section',(0,y,z-.13),(23,.58,.28),dark)
   for k in range(-20,21):seats.append(((k*.52,y,z+.21),(.43,.30,.36),0))
  batch('Arena seating bowl',seats,[seat])
  B('Center-hung scoreboard',(0,-4.0,5.2),(3.8,1.6,1.3),dark,.05)
  B('Scoreboard luminous panels',(0,-3.15,5.2),(3.5,.05,1.0),pale)
 if i==0:
  ground(concrete);B('Vanier Park grass verge',(0,-4.4,.01),(28,5,.08),grass)
  # Space Centre/Museum shared building: low base, broad raised basket-shaped roof.
  B('Museum base',(0,-7.2,.75),(9.2,4.5,1.50),stone,.07)
  C('Planetarium cylindrical volume',(0,-6.8,1.85),2.65,1.6,cream,64)
  C('Distinctive broad sloping roof',(0,-6.8,2.93),3.5,.9,metal,64,r2=2.12)
  C('Upper roof lip',(0,-6.8,3.39),2.12,.13,cream,64)
  for x in np.arange(-3.7,3.8,.65):B('Museum entry glazing',(float(x),-4.91,.83),(.48,.09,1.12),amber)
  for x in [-6.1,6.4,8.2]:tree(x,-5.3,3.8)
  C('Fountain pool',(0,-3.1,.06),1.13,.12,stone,64);C('Fountain water',(0,-3.1,.128),1.02,.016,water,64)
 elif i==1:
  coastal();B('Production equipment case',(-1.36,-1.5,.34),(.64,.44,.66),dark,.04)
  C('Comic prop paper roll',(-1.36,-1.5,.81),.15,.27,cream,32);C('Paper core',(-1.36,-1.5,.95),.055,.02,dark,24)
  lamp(2.9,-2.5)
 elif i==2:
  interior();workdesk()
  B('Bookcase',(2.3,-3.5,1.24),(1.45,.36,2.4),timber,.02)
  for z in [.35,.9,1.45,2.0]:
   B('Shelf',(2.3,-3.23,z),(1.34,.43,.05),timber)
   for j in range(8):B('Books',(1.76+j*.145,-3.06,z+.16),(.10,.22,.29),[red,cream,metal][j%3])
  C('Microphone stand',(1.2,-1.5,.79),.016,1.58,metal,12);E('Microphone head',(1.2,-1.5,1.58),(.055,.051,.10),dark)
 elif i==3:
  coastal()
  for x,y,s in [(-2.8,-1.4,4.5),(-4.8,-3.6,5.3),(3.5,-2.5,4.8),(5.9,-3.4,5.1),(-6,-5,4.8)]:
   tree(x,y,s)
  B('Seawall path border',(3.9,0,.018),(1.35,17,.06),grass)
  for x in [-2.8,3.5]:E('Mossy rock',(x,-.8,.12),(.40,.34,.26),stone)
 elif i==4:
  ground(concrete)
  # Wrap the entire orbit in a spatial terminal rather than one backdrop wall.
  # Original, interpretive domestic concourse, not a surveyed specific gate.
  B('Airport roof',(0,.0,3.9),(19,12,.24),cream)
  for y in range(-5,6,2):
   B('Exposed crossbeam',(0,y,3.72),(18,.16,.29),timber,.02)
   for x in [-6,0,6]:
    B('Concourse strip light',(x,y+.23,3.58),(2.9,.065,.037),pale,.015)
  for side in [-1,1]:
   x=side*8.6
   B('Concourse side wall',(x,0,1.77),(.18,11.8,3.54),glass)
   for y in range(-5,6):
    B('Side glass mullion',(x,y,1.77),(.23,.095,3.54),metal)
   B('Side glazing transom',(x,0,2.68),(.23,11.8,.10),metal)
   for y in [-3.7,0,3.7]:
    B('Load-bearing pier',(side*7.85,y,1.91),(.32,.32,3.82),cream,.03)
  # Opposite glazing: layered interior gate/service frontage with signs, glass,
  # recessed door openings and shallow fixtures. Always beyond the camera radius.
  B('Concourse back wall',(0,6.1,1.82),(18,.18,3.64),brick2)
  for x in [-6.3,-3.15,0,3.15,6.3]:
   B('Gate glazed recess',(x,5.97,1.34),(2.55,.08,2.68),glass,.025)
   for dx in [-1.25,0,1.25]:
    B('Gate frame',(x+dx,5.89,1.33),(.075,.12,2.66),metal)
   B('Gate lintel',(x,5.86,2.82),(2.55,.16,.26),dark,.02)
   B('Wayfinding luminous panel',(x,5.76,2.82),(1.42,.02,.105),pale)
  for x in [-5.8,-5.15,-4.5,4.5,5.15,5.8]:
   B('Opposite waiting seat',(x,4.5,.48),(.57,.56,.13),dark,.04)
   B('Opposite waiting seatback',(x,4.71,.79),(.57,.10,.61),dark,.04)
   B('Seat pedestal',(x,4.5,.22),(.09,.45,.44),metal)
  for x in [-4.2,4.2]:
   B('Concourse kiosk',(x,2.5,.68),(.48,.45,1.36),metal,.04)
   B('Kiosk display',(x,2.255,1.08),(.35,.025,.36),pale,.02)
  for k in range(-7,8):
   B('Domestic terminal glazing mullion',(k*.92,-5.15,1.78),(.07,.12,3.56),metal)
   B('Glazing transom',(k*.92,-5.15,2.8),(.94,.11,.06),metal)
  B('Flat Sea Island apron',(0,-15,-.08),(40,15,.14),asphalt)
  # Jet fuselage / wings out on apron, no specific gate or artwork.
  E('Aircraft fuselage',(1,-10,1.15),(3.0,.47,.53),cream)
  E('Aircraft windshield',(3.57,-10.0,1.28),(.31,.43,.21),glass)
  B('Aircraft tail',(-1.45,-10,2.0),(.15,.13,1.67),cream,0,-.2)
  B('Wing',(.5,-10,1.07),(.8,4.5,.11),cream,0,.22)
  for x in [-3.0,-2.35,-1.7,1.7,2.35,3.0]:
   B('Terminal seat',(x,-2.4,.47),(.57,.54,.12),dark,.04)
   B('Terminal seatback',(x,-2.67,.80),(.57,.10,.62),dark,.04)
   B('Terminal seat supports',(x,-2.4,.22),(.06,.46,.44),metal)
  B('Domestic wayfinding',(0,-3.8,2.75),(3.2,.15,.45),dark)
  for x in [-.8,0,.8]:B('Wayfinding light',(x,-3.715,2.75),(.48,.012,.17),pale)
 elif i==5:
  coastal()
  # Coal Harbour promenade toward North Shore, no downtown skyline across water.
  for x in [-5,-3,3,5]:C('Promenade bollards',(x,-2.35,.42),.075,.84,metal,12)
  L('Harbour railing',[(-12,-3.4,.77),(12,-3.4,.77)],.035,metal)
  for x in [-7,-2,3,8]:
   E('Moored vessel hull',(x,-8,.15),(1.0,.33,.27),cream)
   C('Sail mast',(x,-8,1.18),.018,1.9,metal,10)
 elif i==6:
  ground(concrete);B('UBC Main Mall green median',(0,-3.8,-.041),(5.2,19,.07),grass)
  for x in [-4.1,4.1]:
   for y in [-1.8,-4.9,-8,-11.2]:decid(x,y,3.7)
  for x in [-8.0,8.0]:
   B('Main Mall academic building',(x,-6,1.92),(5,8,3.85),brick2)
   wins=[]
   for y in range(-9,-1):
    for z in [.8,1.9,3.0]:wins.append(((x-math.copysign(2.51,x),y,z),(.03,.51,.7),0))
   batch('Academic windows',wins,[glass])
  B('Moving case',(-1.45,-1.2,.31),(.83,.43,.62),dark,.065);B('Packed carton',(1.6,-1.8,.25),(.49,.48,.50),timber,.02)
 elif i==7:
  ground(grass);B('Base path clay',(0,.3,-.021),(25,3.4,.032),earth)
  B('Foul line',(0,-1.45,.03),(25,.065,.013),white)
  # Covered neighborhood grandstand, green structural frame and open field.
  B('Field side fence',(0,-4.1,.54),(21,.12,1.08),metal)
  seats=[];stands=[]
  for row in range(7):
   y=-4.7-row*.39;z=.48+row*.27
   stands.append(((0,y,z-.12),(20,.42,.26),0))
   for j in range(-19,20):seats.append(((j*.49,y,z+.17),(.42,.27,.31),0))
  batch('Covered grandstand steps',stands,[concrete]);batch('Ballpark seats',seats,[metal])
  B('Grandstand shallow roof',(0,-6.2,3.60),(21,4.2,.15),metal)
  for x in np.linspace(-9,9,7):
   B('Roof support',(float(x),-4.7,2.34),(.09,.09,2.55),metal)
   B('Roof truss',(float(x),-6.2,3.48),(.09,3.8,.12),dark)
  for x in [-11,11,13]:tree(x,-8.1,4.8)
  C('Ballpark light pole',(8,-9,4.9),.06,9.8,metal,12)
  for j in range(4):B('Stadium floodlight',(7.7+j*.20,-8.9,9.8),(.18,.09,.15),amber)
 elif i==8:heritage()
 elif i==9:
  if variant==0:
   coastal('sand')
   for x in [-5,5.8]:tree(x,-1.6,3.8)
  else:
   interior(asphalt,dark)
   # Symbolic electronic-performance set, not a surveyed actual stage.
   B('Stage riser',(0,-2.1,-.088),(12,5,.16),dark)
   workdesk(-1.9,-1.8)
   B('Toaster instrument',(1.5,-1.75,.87),(.39,.24,.25),metal,.07)
   B('Toaster slot',(1.5,-1.75,1.004),(.25,.033,.006),dark)
   for j in range(6):C('Instrument knobs',(1.36+j*.055,-1.63,.89),.017,.035,amber,12,(pi/2,0,0))
   for x in [-4,0,4]:
    B('Stage light truss',(x,-3.0,3.5),(3,.10,.10),metal)
    E('Stage lamp',(x,-2.8,3.38),(.12,.12,.10),pale)
 elif i==10:
  if variant==0:heritage()
  else:
   interior(timber);workdesk(-1.9,-1.8)
   B('Window frame',(1.2,-5.04,2.14),(3.85,.09,2.4),dark)
   for x in [-.7,.55,1.85,3.1]:B('Window mullions',(x,-4.98,2.12),(.045,.05,2.3),cream)
   B('Window night glow',(1.2,-4.99,2.14),(3.7,.008,2.2),glass)
   B('Instrument case',(2,-1.75,.57),(.39,.15,1.12),dark,.06)
 elif i==11:
  if variant==0:
   ground(concrete)
   B('Ferry deck',(0,0,-.087),(10,9,.16),metal)
   B('Marine water',(0,-16,-.18),(65,30,.05),water)
   for x in np.arange(-7,7.1,.8):C('Ferry railing post',(float(x),-3.8,.56),.023,1.1,metal,12)
   L('Ferry top rail',[(-7,-3.8,1.10),(7,-3.8,1.10)],.045,cream)
   L('Ferry lower rail',[(-7,-3.8,.57),(7,-3.8,.57)],.022,cream)
   for k in range(6):mountain(-24+k*10,-28,13,rr.uniform(2,5.5),far)
  else:arena()
 # Lighting per chapter; motivated daylight/venue temperatures. No fake backdrop plate.
 palettes=[((.14,.22,.32),.65,(1,.76,.52)),((.14,.24,.34),.70,(.66,.79,1)),
 ((.13,.15,.23),.48,(1,.63,.38)),((.38,.47,.54),.88,(1,.91,.78)),
 ((.45,.52,.57),.9,(1,.83,.61)),((.25,.40,.52),.83,(1,.76,.52)),
 ((.36,.47,.53),.88,(1,.89,.75)),((.24,.37,.48),.80,(1,.83,.64)),
 ((.15,.18,.27),.57,(1,.57,.32)),((.30,.42,.52),.76,(1,.86,.65)),
 ((.11,.16,.25),.60,(1,.67,.38)),((.26,.36,.48),.80,(1,.86,.74))]
 c, strength,kc=palettes[i];bg.inputs[0].default_value=(*c,1);bg.inputs[1].default_value=strength*.55
 key.data.color=kc;key.data.energy=250 if i in (0,2,8,10) else 300
 fill.data.energy=100;rim.data.energy=190
 if variant and i==9:key.data.color=(.66,.43,1);rim.data.color=(.35,.82,1);bg.inputs[1].default_value=.20
 elif variant and i==11:key.data.color=(.80,.92,1);rim.data.color=(.30,.64,1)
 else:rim.data.color=(.53,.73,1)
 for material in bpy.data.materials:stabilize(material)
 # Analytic soft contact shadow, fixed to the actor's stance. No screen layer.
 shadow=bpy.data.materials.new('Contact shadow');shadow.use_nodes=True
 ns=shadow.node_tree.nodes;ns.clear();ls=shadow.node_tree.links
 tex=ns.new('ShaderNodeTexCoord');sep=ns.new('ShaderNodeVectorMath');sep.operation='DISTANCE';sep.inputs[1].default_value=(.5,.5,0)
 split=ns.new('ShaderNodeSeparateXYZ');xy=ns.new('ShaderNodeCombineXYZ');ls.new(tex.outputs['Generated'],split.inputs[0]);ls.new(split.outputs['X'],xy.inputs['X']);ls.new(split.outputs['Y'],xy.inputs['Y']);ls.new(xy.outputs[0],sep.inputs[0])
 ramp=ns.new('ShaderNodeMapRange');ramp.inputs['From Min'].default_value=.06;ramp.inputs['From Max'].default_value=.52;ramp.inputs['To Min'].default_value=.62 if args.physical_performance else .38;ramp.inputs['To Max'].default_value=0
 ls.new(sep.outputs['Value'],ramp.inputs[0]);transparent=ns.new('ShaderNodeBsdfTransparent');black=ns.new('ShaderNodeEmission');black.inputs[0].default_value=(.01,.02,.03,1)
 mix=ns.new('ShaderNodeMixShader');ls.new(ramp.outputs[0],mix.inputs[0]);ls.new(transparent.outputs[0],mix.inputs[1]);ls.new(black.outputs[0],mix.inputs[2]);output=ns.new('ShaderNodeOutputMaterial');ls.new(mix.outputs[0],output.inputs['Surface'])
 parent(mesh('Soft grounded contact',[(-.52,-.27,.003),(.52,-.27,.003),(.52,.36,.003),(-.52,.36,.003)],[(0,1,2,3)],[shadow],env_col))
 if args.physical_performance:
  for side in ('L','R'):
   o=parent(mesh('Foot contact '+side,[(-.15,-.16,.006),(.15,-.16,.006),(.15,.24,.006),(-.15,.24,.006)],[(0,1,2,3)],[shadow],env_col))
   o['contact']=side
 bpy.context.view_layer.update()

# A stylized practical scene change, not a neural morph. Slats cross BEHIND
# the heroine at each boundary, revealing a new physical set on their exit.
# Do not parent the performer or the camera to this geometry.
shutter_col=coll('Memory shutters — moving practical scenery')
shutter=bpy.data.objects.new('Articulated memory shutter',None);shutter_col.objects.link(shutter)
slats=[]
if args.production_performance and not args.no_practical_shutter:
 colors=[(.055,.15,.19),(.09,.27,.28),(.16,.31,.30),(.27,.20,.14),(.36,.24,.13)]
 materials=[mat('Patinated memory copper %d'%k,c,.43,metal=.55,texture=.16,scale=14) for k,c in enumerate(colors)]
 glow=mat('Warm seam light',(.56,.28,.09),.4,em=.8)
 for k in range(16):
  x=(k-7.5)*.224
  o=box('Moving curved panel rib',(x,0,1.38),(.226,.10,3.3),materials[min(4,abs(k-7)//2)],shutter_col,.014,rz=.04*sin(k*.6))
  o.parent=shutter;slats.append(o)
  o=box('Etched seam',(x-.107,.059,1.38),(.009,.008,3.29),glow,shutter_col,.003)
  o.parent=shutter;slats.append(o)
 for m in materials:stabilize(m)

def update_shutter(i,j,N,azimuth):
 if not slats:return
 # Eleven chapter boundaries and three intra-chapter changes.
 x=shutter_pose(i*N+j,N)
 for o in slats:o.hide_render=x is None
 if x is None:return
 front=Vector((sin(azimuth),cos(azimuth),0))
 right=Vector((cos(azimuth),-sin(azimuth),0))
 shutter.location=-1.10*front+x*right
 shutter.rotation_euler.z=-azimuth

controls=ControlExporter(S,args.control_output,actor_col, near=.65 if args.production_camera else 1.8) if args.control_output else None
if controls:
 purpose='blocking-review' if slats else 'wan-conditioning'
 marker=Path(args.control_output)/'source-purpose.json'
 marker.parent.mkdir(parents=True,exist_ok=True)
 if marker.exists() and json.loads(marker.read_text()).get('purpose')!=purpose:
  p.error('Do not mix shuttered review and clean Wan controls in one directory')
 marker.write_text(json.dumps({'purpose':purpose,'practical_shutters':bool(slats)},indent=2)+'\n')


def render_frame(i,j,N):
 t=(i+j/N)/12;physical=update_character(t)
 proof_end=args.end_frame if args.end_frame is not None else N
 phase=(j-args.start_frame)/max(1,proof_end-args.start_frame-1)
 rail=sample_rail(phase,revolutions=1) if args.orbit_proof else sample_rail(t,revolutions=2)
 # Continuous composition; wider for the full figure, tighter as the orbit returns.
 x,y,z=rail['position'];r=math.hypot(x,y)
 dolly=sin(pi*12*t)**2
 radius=3.22+.20*sin(pi*t)**2-.42*dolly
 cam.location=(x/r*radius,y/r*radius,1.22+.17*sin(tau*t))
 point_at(cam,(0,0,.73+.14*dolly));cam.data.lens=45+2*dolly
 if args.production_camera:
  rail=camera_pose((i*N+j)/(12*N-1))
  cam.location=rail['position'];point_at(cam,rail['target']);cam.data.lens=rail['lens']
 if physical:
  x,y,_=physical['pelvis'];offset=Vector((x,y,0))
  # The physical orbit is translated with the actor; no tracking fake and
  # no per-frame zoom. Widen the framing so actual footfalls stay on screen.
  camera_xy=Vector((cam.location.x,cam.location.y,0))
  # Keep the full body in view during the walking pass, including soles.
  if camera_xy.length<2.60:
   camera_xy=camera_xy.normalized()*2.60
  cam.location=Vector((camera_xy.x+x,camera_xy.y+y,cam.location.z-.12))
  point_at(cam,offset+Vector((0,0,.84)))
  cam.data.lens=min(39,cam.data.lens)
  shadow=bpy.data.objects.get('Soft grounded contact')
  if shadow:shadow.location=shadow.parent.matrix_world.inverted() @ Vector((x,y,0))
  for side,sign in (('L',1),('R',-1)):
   contact=bpy.data.objects.get('Foot contact '+side)
   if contact:
    foot=physical['feet'][sign];fx,fy,_=foot['position']
    contact.location=contact.parent.matrix_world.inverted() @ Vector((fx,fy,0))
    contact.rotation_euler.z=foot['yaw']-contact.parent.rotation_euler.z
    contact.hide_render=foot['position'][2]>.104
  bpy.context.view_layer.update()
 # Lighting tracks a motivated off-camera source, not the model.
 a=rail['azimuth']
 update_shutter(i,j,N,a)
 for m in bpy.data.materials:
  if m.use_nodes and m.node_tree.nodes.get('Film key direction'):
   m.node_tree.nodes['Film key direction'].inputs[1].default_value=(.57*sin(a+.55),.57*cos(a+.55),.82)
 key.location=(2.8*sin(a+.72),2.8*cos(a+.72),3.4);point_at(key,(0,0,1.09))
 fill.location=(3.1*sin(a-1.2),3.1*cos(a-1.2),2.5);point_at(fill,(0,0,1.1))
 rim.location=(2.9*sin(a+pi),2.9*cos(a+pi),3);point_at(rim,(0,0,1.1))
 path=out/f'{i+1:02d}';path.mkdir(exist_ok=True)
 S.render.filepath=str(path/f'frame-{j:05d}.png')
 print('FRAME',i+1,j,'azimuth',round(math.degrees(rail['azimuth']),1),flush=True)
 if controls:controls.before_frame(i+1,j,cam)
 bpy.ops.render.render(write_still=True)
 if controls:controls.after_frame(i+1,j,cam,rail['azimuth'],Path(S.render.filepath))

lo,hi=(int(x) for x in args.months.split('-'));assert 1<=lo<=hi<=12
N=args.fps*args.seconds
end=N if args.end_frame is None else args.end_frame
assert 0<=args.start_frame<end<=N
if args.orbit_proof and (lo!=hi or args.preview or end-args.start_frame<2):
 p.error('--orbit-proof requires one chapter, a contiguous range of at least two frames and no --preview')
if args.production_camera and (args.orbit_proof or args.fps!=16 or args.seconds!=5):
 p.error('--production-camera requires the continuous 16fps / 5s chapter rail')
if args.only_shutter_windows and (not args.production_performance or not args.no_practical_shutter or args.preview):p.error('--only-shutter-windows requires performance, no shutter, and contiguous source rendering')
if controls and args.preview:p.error('--control-output requires contiguous frames, not --preview')
for i in range(lo-1,hi):
 scene_for(i);variant=0
 frames=[0,N//2,N-1] if args.preview else range(args.start_frame,end)
 for j in frames:
  v=1 if i in (9,10,11) and j>=N//2 else 0
  if v!=variant:scene_for(i,v);variant=v
  if args.only_shutter_windows and shutter_pose(i*N+j,N) is None:continue
  render_frame(i,j,N)
 print('CHAPTER_COMPLETE',i+1,flush=True)
