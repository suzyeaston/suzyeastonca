"""Original twelve-chapter, photo-anchored 3D moving diorama.

This deliberately uses photographic relief sculptures instead of falsely claiming
the generic skeletal actor is the subject. Alpha determines the contour, dense
UVs carry the actual photograph, closed side/back geometry supplies depth.
A real perspective camera travels one full global revolution; each month's
fixed sculpture faces its own radial sector. Rendered frames contain no text;
the accompanying editor adds titles without distorting the scene.
"""
import argparse, math, random, sys, json
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector, Quaternion
sys.path.insert(0,str(Path(__file__).resolve().parent))
from year_plan import load_plan, rail

p=argparse.ArgumentParser()
p.add_argument("--plan",required=True);p.add_argument("--output",required=True)
p.add_argument("--size",type=int,default=360);p.add_argument("--fps",type=int,default=8)
p.add_argument("--seconds",type=int,default=5);p.add_argument("--samples",type=int,default=2)
p.add_argument("--month",type=int,choices=range(1,13));p.add_argument("--preview",action="store_true");p.add_argument("--atlas",help="Optional local original 4x3 environment atlas; no people in art");p.add_argument("--actor",help="Optional local CC0 skeletal body JSON; attaches a photographic relief head rather than its generic face")
args=p.parse_args(sys.argv[sys.argv.index("--")+1:]); plan=load_plan(args.plan)
out=Path(args.output).resolve();out.mkdir(parents=True,exist_ok=True)
S=bpy.context.scene; tau=math.tau
S.render.engine="CYCLES";S.cycles.samples=args.samples;S.cycles.use_denoising=False
S.cycles.max_bounces=1;S.cycles.diffuse_bounces=0;S.cycles.glossy_bounces=0
S.render.resolution_x=args.size;S.render.resolution_y=round(args.size*16/9);S.render.resolution_percentage=100
S.render.threads_mode="FIXED";S.render.threads=6;S.render.fps=args.fps
S.render.image_settings.file_format="PNG";S.render.image_settings.color_mode="RGB"
S.view_settings.view_transform="Standard";S.view_settings.look="None";S.view_settings.exposure=0
S.world=bpy.data.worlds.new("Midnight atmosphere");S.world.use_nodes=True
S.world.node_tree.nodes["Background"].inputs[0].default_value=(.002,.005,.014,1)
S.world.node_tree.nodes["Background"].inputs[1].default_value=.4

def clear():
    bpy.ops.object.select_all(action="SELECT");bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.meshes):
        if not m.users:bpy.data.meshes.remove(m)
    for m in list(bpy.data.materials):
        if not m.users:bpy.data.materials.remove(m)
    for im in list(bpy.data.images):
        if not im.users:bpy.data.images.remove(im)

def mat(name,c,shaded=True):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;n.clear()
    link=m.node_tree.links.new;o=n.new("ShaderNodeOutputMaterial");em=n.new("ShaderNodeEmission");link(em.outputs[0],o.inputs[0])
    em.inputs[0].default_value=(*c,1)
    if shaded:
        g=n.new("ShaderNodeNewGeometry");d=n.new("ShaderNodeVectorMath");d.operation="DOT_PRODUCT"
        d.inputs[1].default_value=(.46,-.51,.73);link(g.outputs["Normal"],d.inputs[0])
        ramp=n.new("ShaderNodeMapRange");ramp.inputs["From Min"].default_value=-1;ramp.inputs["From Max"].default_value=1
        ramp.inputs["To Min"].default_value=.42;ramp.inputs["To Max"].default_value=1.15
        link(d.outputs["Value"],ramp.inputs["Value"]);link(ramp.outputs[0],em.inputs["Strength"])
    return m

def attach(o,parent):
    if parent:o.parent=parent
    return o
def cube(name,loc,scale,m,parent=None,bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name
    o.scale=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(m)
    if bevel:
        b=o.modifiers.new("Machined edges","BEVEL");b.width=bevel;b.segments=2
        o.modifiers.new("Stable normals","WEIGHTED_NORMAL")
    return attach(o,parent)
def cyl(name,loc,r,depth,m,parent=None,n=32,rot=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=depth,location=loc)
    o=bpy.context.object;o.name=name;o.data.materials.append(m)
    if rot:o.rotation_euler=rot
    for f in o.data.polygons:
        f.use_smooth=len(f.vertices)==4
    return attach(o,parent)
def sphere(name,loc,scale,m,parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=1,location=loc)
    o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(m)
    for f in o.data.polygons:f.use_smooth=True
    return attach(o,parent)
def curve(name,pts,r,m,parent=None,cyclic=False):
    d=bpy.data.curves.new(name,"CURVE");d.dimensions="3D";d.resolution_u=12;d.bevel_depth=r;d.bevel_resolution=2
    s=d.splines.new("POLY");s.points.add(len(pts)-1)
    for pt,co in zip(s.points,pts):pt.co=(*co,1)
    s.use_cyclic_u=cyclic;o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);d.materials.append(m)
    return attach(o,parent)
def ring(name,loc,r,t,m,parent=None,plane="xy",segments=64):
    x,y,z=loc
    pts=[(x+r*math.cos(tau*i/segments),y+r*math.sin(tau*i/segments),z) if plane=="xy" else (x+r*math.cos(tau*i/segments),y,z+r*math.sin(tau*i/segments)) for i in range(segments)]
    return curve(name,pts,t,m,parent,True)
def mesh(name,verts,faces,m,parent=None):
    d=bpy.data.meshes.new(name);d.from_pydata(verts,[],faces);d.update()
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);d.materials.append(m)
    return attach(o,parent)

def relief(path,parent,metal,crop=None,height_limit=2.5,width_limit=2.05,center=1.5):
    im=bpy.data.images.load(path,check_existing=True);w,h=im.size
    # Image is untouched. We only read its pre-existing alpha for mesh topology.
    pixels=np.empty(w*h*4,dtype=np.float32);im.pixels.foreach_get(pixels)
    alpha=pixels.reshape(h,w,4)[:,:,3]
    crop=crop or [0,0,1,1]
    x0,vtop,x1,vbottom=crop;v0=1-vbottom;v1=1-vtop
    aspect=w*(x1-x0)/(h*(v1-v0))
    nx=68;ny=round(nx/aspect);ny=max(36,min(128,ny))
    width=min(width_limit,height_limit*aspect);height=width/aspect
    depth_scale=height/2.5
    photo=bpy.data.materials.new("Original photograph • full resolution UV");photo.use_nodes=True
    n=photo.node_tree.nodes;n.clear();l=photo.node_tree.links.new;t=n.new("ShaderNodeTexImage");t.image=im;t.interpolation="Linear"
    e=n.new("ShaderNodeEmission");l(t.outputs["Color"],e.inputs[0]);o=n.new("ShaderNodeOutputMaterial")
    l(e.outputs[0],o.inputs[0])
    # Closed front/back shell, back and sides are deliberately sculpture material.
    occupied=set()
    for j in range(ny):
        for i in range(nx):
            u=(i+.5)/nx;v=(j+.5)/ny
            uu=x0+u*(x1-x0);vv=v0+v*(v1-v0)
            # Head crop is a rounded solid silhouette, not a rectangular face card.
            if crop!=[0,0,1,1] and ((u-.5)/.52)**2+((v-.49)/.58)**2>1:continue
            if alpha[min(h-1,int(vv*h)),min(w-1,int(uu*w))]>.63:occupied.add((i,j))
    if not occupied:raise ValueError("Empty portrait alpha")
    rows={}
    for i,j in occupied:
        a,b=rows.get(j,(i,i));rows[j]=(min(a,i),max(b,i))
    verts=[];uv=[];f=[];mats=[];ids={}
    def vid(i,j,side):
        key=(i,j,side)
        if key in ids:return ids[key]
        u=i/nx;v=j/ny;x=(u-.5)*width;z=center+(v-.5)*height
        a,b=rows.get(min(ny-1,j),(0,nx-1));mid=(a+b+1)/2;span=max(1,(b-a+1)/2)
        t=max(0,1-((i-mid)/span)**2)
        # Low relief, not an anatomical depth estimate. Physical thickness and rounded contour.
        depth=.065+.12*t+.035*math.sin(math.pi*v)
        y=depth*depth_scale if side==0 else (-.12-.09*t)*depth_scale
        ids[key]=len(verts);verts.append((x,y,z));uv.append((x0+u*(x1-x0),v0+v*(v1-v0)));return ids[key]
    for i,j in sorted(occupied):
        c=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
        # front normals +Y, back -Y
        front=[vid(*q,0) for q in c];back=[vid(*q,1) for q in c]
        f.extend([tuple(reversed(front)),tuple(back)]);mats.extend([0,1])
        for k,neighbour in enumerate(((i,j-1),(i+1,j),(i,j+1),(i-1,j))):
            if neighbour not in occupied:
                z=(k+1)%4;f.append((front[k],front[z],back[z],back[k]));mats.append(1)
    actor=mesh("Photographic memory sculpture (closed relief, not a scan)",verts,f,photo,parent)
    actor.data.materials.append(metal)
    layer=actor.data.uv_layers.new(name="Original photo coordinates")
    for poly,idx in zip(actor.data.polygons,mats):
        poly.material_index=idx
        for loop in poly.loop_indices:layer.data[loop].uv=uv[actor.data.loops[loop].vertex_index]
    return actor

def rigged_body(c,parent,metal):
    """Genuine weighted CC0 body; use the photo relief in place of all generic
    facial geometry. This is still a stylized, non-photogrammetric performer.
    The whole body has natural independent shoulder and torso motion."""
    data=json.loads(Path(args.actor).read_text())
    conv=lambda p: (p[0],p[2],p[1])
    ad=bpy.data.armatures.new("Performer skeleton")
    arm=bpy.data.objects.new("Performer",ad);bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active=arm;arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    joints={j["name"]:j for j in data["joints"]}
    children={j["parent"]:j["name"] for j in reversed(data["joints"]) if j["parent"]}
    for j in data["joints"]:
        b=ad.edit_bones.new(j["name"]);b.head=conv(j["position"])
        b.tail=conv(joints[children[j["name"]]]["position"]) if j["name"] in children else b.head+Vector((0,.022,.06))
        if (b.tail-b.head).length<.015:b.tail=b.head+Vector((0,0,.06))
        if j["parent"]:b.parent=ad.edit_bones[j["parent"]]
    bpy.ops.object.mode_set(mode="OBJECT")
    mats=[mat("Skin tone",(.63,.39,.25)),mat("Month wardrobe",c["jacket"]),mat("Month trousers",c["trousers"]),mat("Trainers",(.045,.048,.06))]
    for d in data["meshes"]:
        m=d["material"]
        if m==4:continue
        vs=[d["position"][i:i+3] for i in range(0,len(d["position"]),3)]
        inds=d["index"]
        fs=[tuple(inds[i:i+3]) for i in range(0,len(inds),3)]
        if m==0:
            # Remove *all* generic head geometry. Preserve only hands.
            fs=[f for f in fs if max(vs[q][1] for q in f)<1.42]
        # conversion has negative determinant; reverse winding.
        obj=mesh("Weighted body surface",list(map(conv,vs)),[tuple(reversed(f)) for f in fs],mats[m])
        for f in obj.data.polygons:f.use_smooth=True
        groups=[obj.vertex_groups.new(name=j["name"]) for j in data["joints"]]
        for i in range(len(vs)):
            for j,w in zip(d["skinIndex"][i*4:i*4+4],d["skinWeight"][i*4:i*4+4]):
                if w>0:groups[j].add([i],w,"REPLACE")
        md=obj.modifiers.new("Anatomical deformation","ARMATURE");md.object=arm;md.use_deform_preserve_volume=True;obj.parent=arm
    # Photo head is an actual closed UV-mapped relief. Retain unaltered facial
    # features and hair in the reference, instead of fitting another face.
    hair_color=tuple(c.get("hair",(.35,.22,.10)))
    hm=mat("Stylized hair at side/back",hair_color)
    head=relief(c["portrait"],None,hm,c["head_crop"],.275,.235,1.555)
    def bind(obj,bone):
        w=obj.matrix_basis.copy();obj.parent=arm;obj.parent_type="BONE";obj.parent_bone=bone
        bpy.context.view_layer.update();obj.matrix_world=w
    # The front of the CC0 head was ~.14 m from the global origin.
    head.location.y=.08
    bind(head,"head")
    # Back of skull and a real crown, never another generic face.
    back=sphere("Volumetric stylized back of hair",(0,-.008,1.573),(.092,.085,.125),hm)
    bind(back,"head")
    if c.get("backpack"):
        pack=cube("Month backpack",(0,-.11,1.17),(.23,.13,.29),mat("Backpack textile",(.035,.045,.055)),bevel=.04);bind(pack,"chest")
        for side in [-1,1]:
            strap=curve("Checker strap",[(side*.105,.057,1.35),(side*.115,.12,1.25),(side*.115,.09,1.08)],.014,metal);bind(strap,"chest")
    # Relax anatomically weighted arms from the T pose using bone space.
    for b in arm.pose.bones:b.rotation_mode="QUATERNION"
    def pose(t):
        for side,sign in [('L',1),('R',-1)]:
            upper=arm.pose.bones['upper'+side]
            child=arm.pose.bones['lower'+side]
            current=(ad.bones['lower'+side].head_local-ad.bones['upper'+side].head_local).normalized()
            desired=Vector((sign*.16,.11+.11*math.sin(t*math.tau+sign),-.96)).normalized()
            # account for whichever axis each anatomical shoulder uses
            desired.x=math.copysign(abs(desired.x),current.x)
            rot=current.rotation_difference(desired)
            q=ad.bones['upper'+side].matrix_local.to_quaternion()
            upper.rotation_quaternion=q.inverted()@rot@q
            child.rotation_quaternion=Quaternion((1,0,0),.12*math.sin(t*math.tau+sign))
        arm.pose.bones['chest'].rotation_quaternion=Quaternion((0,1,0),.025*math.sin(t*math.tau))
        arm.pose.bones['head'].rotation_quaternion=Quaternion((0,1,0),.031*math.sin(t*math.tau))
    arm.parent=parent;arm.scale=(1.38,1.38,1.38);arm.location.z=.195
    shoe_m=mat("Sneaker dark fabric",(.026,.035,.045));sole_m=mat("Rubber sole",(.23,.25,.26))
    for side in ("L","R"):
        x=joints["foot"+side]["position"][0]
        shoe=sphere("Sneaker upper",(x,.070,.069),(.065,.12,.064),shoe_m);bind(shoe,"foot"+side)
        sole=cube("Sneaker sole",(x,.074,.022),(.135,.24,.035),sole_m,bevel=.013);bind(sole,"foot"+side)
    zipper=curve("Zip seam",[(0,.087,1.35),(0,.122,1.23),(0,.108,1.12),(0,.073,1.03)],.0035,mat("Zipper",(.035,.038,.045)));bind(zipper,"chest")
    pose(0);return arm,pose

def scene_for(i,c):
    clear();rr=random.Random(1203+i);accent=c["accent"]
    def blend(a,b,f):return tuple(a[k]*(1-f)+b[k]*f for k in range(3))
    midnight=mat("Ink navy",(.018,.027,.055));slate=mat("Wet blue stone",(.036,.070,.095))
    mid=mat("Bronzed teal",(.075,.14,.17));brass=mat("Satin copper",(.40,.22,.09))
    dark=mat("Dark ceramic",(.015,.025,.04));bright=mat("Chapter light",tuple(.16+.76*x for x in accent),False)
    wash=mat("Chapter atmosphere",tuple(.045+.12*x for x in accent),False)
    ice=mat("White edge light",(.62,.78,.88),False);paper=mat("Warm paper",(.80,.69,.51))
    red=mat("Signal red",(.62,.085,.115));gold=mat("Amber",(.73,.43,.13));green=mat("Moss",(.12,.29,.18))
    parent=bpy.data.objects.new("Fixed chapter sector",None);bpy.context.collection.objects.link(parent)
    parent.rotation_euler.z=-rail(i,.5)[1]
    # Cinematic proscenium and floor in a coherent three-dimensional space.
    cyl("Circular terrazzo deck",(0,0,-.07),5.4,.14,slate,parent,96)
    for j in range(6):ring("Circular joints",(0,0,.009),.82+j*.78,.008,mid,parent)
    for j in range(24):
        a=tau*j/24
        curve("Radial inlaid brass",[(.84*math.cos(a),.84*math.sin(a),.013),(4.95*math.cos(a),4.95*math.sin(a),.013)],.008,brass,parent)
    cyl("Raised memory platform",(0,0,.095),1.08,.19,mid,parent,64)
    ring("Light inlay",(0,0,.20),1.04,.015,bright,parent)
    # Distant horizon bands, window geometry, actual curved arches and flying dust.
    for n in range(0 if args.atlas else 3):
        pts=[]
        for j in range(61):
            a=-math.pi+math.pi*j/60
            x=8*math.cos(a);y=8*math.sin(a)
            z=1.2+n*.35+(.15+.12*n)*math.sin(j*.7+i)
            pts.append((x,y,z))
        vv=[(x,y,-.14) for x,y,z in pts]+pts
        faces=[(j,j+1,61+j+1,61+j) for j in range(60)]
        mesh("Coastal horizon",vv,faces,[midnight,slate,wash][n],parent)
    for j in range(0 if args.atlas else 12):
        x=(j-5.5)*1.0;y=-5.1-.35*rr.random();h=rr.uniform(1.8,4.4)
        cube("Distant lit tower",(x,y,h/2),(.83,.62,h),midnight,parent,.035)
        for xx in [-.25,0,.25]:
            for z in np.arange(.45,h-.14,.38):
                if rr.random()<.62:cube("Distant window",(x+xx,y+.316,float(z)),(.12,.018,.14),wash if rr.random()<.6 else bright,parent)
    if args.atlas:
        im=bpy.data.images.load(str(Path(args.atlas).resolve()),check_existing=True)
        am=bpy.data.materials.new("Original environment artwork on fixed cyclorama");am.use_nodes=True
        ns=am.node_tree.nodes;ns.clear();links=am.node_tree.links.new
        tex=ns.new("ShaderNodeTexImage");tex.image=im;tex.interpolation="Linear"
        em=ns.new("ShaderNodeEmission");links(tex.outputs["Color"],em.inputs[0])
        op=ns.new("ShaderNodeOutputMaterial");links(em.outputs[0],op.inputs[0])
        # 3D cylindrical backdrop, physically behind the relief and set.
        v=[];f=[];n=48
        for j in range(n+1):
            angle=-.82+1.64*j/n;x=6.8*math.sin(angle);y=-6.8*math.cos(angle)
            v.extend([(x,y,-.3),(x,y,5.6)])
            if j<n:f.append((2*j,2*j+2,2*j+3,2*j+1))
        bg=mesh("Curved scenery cyclorama",v,f,am,parent)
        uv=bg.data.uv_layers.new(name="Chapter tile")
        # grid is read as authored; slight edge inset prevents neighboring tile bleed.
        col,row=i%4,i//4
        for poly in bg.data.polygons:
            for l in poly.loop_indices:
                ix=bg.data.loops[l].vertex_index;u=(ix//2)/n;vv=ix%2
                uv.data[l].uv=((col+.012+.976*u)/4,(2-row+.012+.976*vv)/3)
    for x in [-2.25,2.25]:
        cyl("Fluted proscenium column",(x,-1.6,1.5),.12,3.0,mid,parent,32)
        for k in range(5):
            b=tau*k/5
            curve("Column copper filament",[(x+.123*math.cos(b),-1.6+.123*math.sin(b),.20),(x+.123*math.cos(b),-1.6+.123*math.sin(b),2.86)],.008,brass,parent)
        sphere("Lantern",(x,-1.6,3.05),(.16,.16,.26),bright,parent)
    for rad in [1.70,2.03]:
        curve("Arch",[(rad*math.cos(math.pi*j/48),-1.6,1.9+rad*math.sin(math.pi*j/48)) for j in range(49)],.024,brass if rad>1.8 else bright,parent)
    if args.actor:
        memory,perform=rigged_body(c,parent,brass)
        # Separate physical archival relief (whole original photograph) for the
        # opening portrait beat, replaced by the rig only at the match cut.
        archive=relief(c["portrait"],parent,brass)
        archive.location.z=.17
        def visible(obj,yes):
            obj.hide_render=not yes
            for ch in obj.children_recursive:ch.hide_render=not yes
        def act(phase):
            archive_on=phase<.32
            visible(archive,archive_on);visible(memory,not archive_on)
            perform(phase)
    else:
        memory=relief(c["portrait"],parent,brass);memory.location.z=.17
        perform=lambda t:None
        act=perform
    # Physical symbolic geometry, not generic repeated backdrops. Anchored to the floor.
    motif=c["motif"]; movers=[]
    def prop(name,loc,scale,material=mid):return cube(name,loc,scale,material,parent,.035)
    def guitar(x,y,tilt=0.0):
        g=bpy.data.objects.new("Guitar sculpture",None);bpy.context.collection.objects.link(g);g.parent=parent;g.location=(x,y,.18);g.rotation_euler.y=tilt
        sphere("Lower bout",(0,0,.54),(.34,.09,.34),brass,g);sphere("Upper bout",(0,0,.88),(.24,.075,.28),gold,g)
        cyl("Sound hole",(0,.092,.82),.09,.012,dark,g,32,(math.pi/2,0,0))
        cube("Neck",(0,0,1.28),(.105,.075,.83),paper,g,.02);cube("Headstock",(0,0,1.74),(.17,.08,.22),brass,g,.03)
        for a in range(5):curve("Guitar string",[(.015*(a-2),.102,.42),(.015*(a-2),.055,1.78)],.004,ice,g)
    if motif=="guitar":
        guitar(-1.35,-.36,-.2);prop("Amp",(1.32,-.48,.50),(.69,.55,1.0),dark)
        for j in range(8):curve("Amp grille",[(1.02,.0,.24+j*.07),(1.62,.0,.24+j*.07)],.009,brass,parent)
    elif motif=="film":
        for x,z in [(-1.35,1.21),(1.38,.87)]:
            reel=cyl("Film reel",(x,-.3,z),.45,.13,brass,parent,48,(math.pi/2,0,0))
            for k in range(6):
                a=tau*k/6;cyl("Reel aperture",(x+.27*math.cos(a),-.214,z+.27*math.sin(a)),.085,.033,dark,parent,24,(math.pi/2,0,0))
            ring("Reel edge",(x,-.21,z),.42,.018,bright,parent,"xz")
        cyl("Paper roll trophy",(1.17,.64,.65),.24,.35,paper,parent,40);cyl("Roll centre",(1.17,.64,.832),.08,.01,dark,parent)
    elif motif in ("sound","circuit","toaster"):
        prop("Desk",(-1.38,-.15,.35),(.99,.66,.70),dark);prop("Control surface",(-1.38,-.15,.73),(.97,.60,.14),mid)
        for j in range(10):
            x=-1.76+j*.082;cyl("Control knob",(x,.04,.83),.033,.06,brass,parent,16)
        for j in range(15):
            x=1.00+j*.052;h=.07+.38*(.5+.5*math.sin(j*1.33))
            bar=prop("Signal bar",(x,-.20,.28+h/2),(.038,.07,h),bright);movers.append((bar,h,j))
        if motif=="toaster":
            prop("Chrome toaster",(1.35,-.25,.65),(.69,.38,.43),brass)
            for x in [1.22,1.48]:prop("Toaster slot",(x,-.25,.873),(.11,.29,.015),dark)
        elif motif=="circuit":
            for k in range(7):
                curve("Circuit trace",[(.92,-.35,.3+k*.07),(1.2,-.35,.3+k*.07),(1.65,-.35,.6+k*.07)],.012,bright,parent)
        else:
            cyl("Mic stand",(1.3,-.3,.8),.024,1.2,brass,parent);sphere("Microphone",(1.3,-.3,1.41),(.10,.10,.18),mid,parent)
    elif motif=="forest":
        for x,y in [(-1.65,-.42),(1.55,-.56),(-1.9,-1.3),(1.94,-1.2)]:
            cyl("Cedar trunk",(x,y,.9),.04,1.8,brass,parent,12)
            for k in range(3):
                sphere("Green canopy",(x,y,1.6+k*.28),(.32-.055*k,.32-.055*k,.41),green,parent)
        for j in range(5):prop("Stepping stone",(-1.45+j*.65,.9,.11),(.39,.28,.08),mid)
    elif motif=="airport":
        for x in [-1.45,1.45]:
            prop("Luggage shell",(x,.15,.55),(.57,.35,.86),mid)
            curve("Suitcase handle",[(x-.14,.1,1),(x-.14,.1,1.25),(x+.14,.1,1.25),(x+.14,.1,1)],.018,brass,parent)
            for j in range(4):curve("Case ribs",[(x-.18+j*.12,.34,.17),(x-.18+j*.12,.34,.92)],.012,bright,parent)
        curve("Flight path",[(-2,-1,2.5),(-.7,-1,2.9),(.6,-1,3.1),(2,-1,3.3)],.02,bright,parent)
    elif motif=="moving":
        for j in range(5):
            x=-1.28+(.14 if j%2 else -.12);y=-.1-j%2*.28;z=.25+j*.21
            prop("Moving box",(x,y,z),(.61,.51,.36),paper)
            prop("Box tape",(x,y+.261,z),(.09,.018,.36),brass)
        guitar(1.43,-.34,.19)
    elif motif=="baseball":
        for j in range(4):prop("Stadium bench",(1.47,-.9+j*.24,.18+j*.14),(.72,.18,.14),red)
        ball=sphere("Baseball",(-1.28,.18,.74),(.38,.38,.38),paper,parent)
        for y in [-.075,.075]:
            curve("Baseball stitch arc",[(-1.28+.355*math.cos(tau*k/48),.18+y,.74+.355*math.sin(tau*k/48)) for k in range(48)],.015,red,parent,True)
        prop("Bat",(-1.58,-.21,.56),(.085,.085,1.06),gold)
    elif motif=="stars":
        for x,z in [(-1.32,1.05),(1.41,.93)]:
            ring("Orbital ring",(x,-.4,z),.48,.018,bright,parent,"xz");sphere("Small planet",(x,-.41,z),(.21,.21,.21),wash,parent)
        for k in range(44):
            x=rr.uniform(-2.5,2.5);z=rr.uniform(1.0,3.8)
            if abs(x)>1.05:sphere("Star",(x,-1.9,z),(.018,.018,.018),ice,parent)
    elif motif=="keys":
        for k in range(3):
            x=1.20+k*.16;ring("Key bow",(x,-.15,1.05),.13,.026,brass,parent,"xz")
            prop("Key shaft",(x,-.15,.71),(.055,.055,.6),gold)
            prop("Key teeth",(x+.055,-.15,.48),(.13,.055,.08),gold)
        prop("Small desk",(-1.35,-.25,.36),(.75,.55,.72),mid)
        prop("Laptop screen",(-1.35,-.35,1.0),(.67,.065,.43),wash)
        for j in range(7):prop("Laptop glow",(-1.57+j*.07,-.31,.94),(.04,.016,.08+(.04*j% .17)),bright)
    elif motif=="ferry":
        prop("Ferry hull",(-1.35,-.35,.32),(1.16,.50,.26),mid)
        prop("Ferry cabin",(-1.35,-.35,.55),(1.01,.42,.26),paper)
        for j in range(5):prop("Ferry windows",(-1.74+j*.19,-.127,.58),(.12,.012,.12),bright)
        for j in range(2):curve("Hockey sticks",[(1.16+j*.20,-.2,.18),(1.42+j*.2,-.2,.28),(1.42+j*.2,-.2,1.27)],.025,brass,parent)
        cyl("Hockey puck",(1.52,.12,.17),.12,.065,dark,parent)
    # Dust motes are physical points with independent positions and trajectories.
    dust=[]
    for j in range(27):
        x=rr.uniform(-2.3,2.3);y=rr.uniform(-1.5,.9);z=rr.uniform(.25,3.3)
        if abs(x)>1.02:
            o=sphere("Memory dust",(x,y,z),(.014,.014,.014),bright,parent)
            dust.append((o,x,y,z,rr.random()*tau))
    camd=bpy.data.cameras.new("35mm cinema camera");cam=bpy.data.objects.new("Physical orbit",camd);bpy.context.collection.objects.link(cam);S.camera=cam;camd.lens=49;camd.sensor_width=36;camd.clip_end=80
    return parent,memory,movers,dust,cam,act

def draw(i,c):
    parent,memory,movers,dust,cam,act=scene_for(i,c)
    od=out/f"{i+1:02}";od.mkdir(exist_ok=True)
    total=args.seconds*args.fps;indices=[0,total//2,total-1] if args.preview else range(total)
    for j in indices:
        phase=j/total;position,_=rail(i,phase)
        if args.actor and phase<.32:
            cam.location=(position[0],position[1],2.04);target=Vector((0,0,1.68));cam.data.lens=43
        elif args.actor:
            # The camera path is still a global 360 degree rail. Use a portrait-to-wide dolly.
            wide=math.sin(math.pi*phase)**2
            scale=.75+.21*wide
            cam.location=(position[0]*scale,position[1]*scale,1.90)
            target=Vector((0,0,1.75-.48*wide));cam.data.lens=37-3*wide
        else:
            cam.location=position;target=Vector((0,0,1.56));cam.data.lens=39
        cam.rotation_euler=(target-cam.location).to_track_quat("-Z","Y").to_euler()
        # The sculpture has real, subtle in-world lift. No screen-space warping.
        if args.actor:act(phase)
        else:memory.location.z=.17+.035*math.sin(tau*phase)
        for o,h,n in movers:o.scale.z=.66+.34*math.sin(phase*tau*2+n*.7)
        for o,x,y,z,a in dust:o.location=(x+.05*math.sin(tau*phase+a),y,z+.13*math.sin(tau*phase+a))
        S.render.filepath=str(od/f"frame-{j:05}.png");bpy.ops.render.render(write_still=True)
    print(f"CHAPTER_COMPLETE {i+1:02}",flush=True)

for i,c in enumerate(plan["chapters"]):
    if args.month is None or i+1==args.month: draw(i,c)
