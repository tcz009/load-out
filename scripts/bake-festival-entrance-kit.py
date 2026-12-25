"""Original game props inspired by visually observed public Mojo product images:
https://mojobarriers.com/products/gates-exits/line-up-gate/
https://mojobarriers.com/products/gates-exits/gatekeeper/
The fair rides are fictional designs. No operational, structural or security
specification; purely scenic game geometry. Blender 4.3, +Y up +Z front.
"""
import bpy,math,random
from math import pi,sin,cos
from mathutils import Vector
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parents[1]
out=root/'public/assets/festival-entrance-kit'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global verts,faces,materials,smooth,group,groups
    verts=defaultdict(list);faces=defaultdict(list);materials={};smooth=defaultdict(set);group="";groups={}
def mat(name,col,metal=0,rough=.65,emit=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    if emit:p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=emit
    materials[name]=m;return name
def mesh(m,v,f):
    m=(group,m)
    n=len(verts[m]);verts[m].extend(v);faces[m].extend([tuple(n+i for i in p) for p in f])
def box(m,x,y,z,w,d,h):
    X=w/2;Y=d/2;Z=h/2
    mesh(m,[(x+a*X,y+b*Y,z+c*Z) for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def beam(m,a,b,r,n=10,r2=None):
    a,b=Vector(a),Vector(b);delta=b-a
    if delta.length<.000001:return
    direction=delta.normalized();u=direction.cross(Vector((0,1,0)))
    if u.length<.01:u=direction.cross(Vector((1,0,0)))
    u.normalize();v=direction.cross(u);r2=r if r2 is None else r2
    pts=[tuple(p+rr*(u*cos(2*pi*i/n)+v*sin(2*pi*i/n))) for p,rr in [(a,r),(b,r2)] for i in range(n)]
    mesh(m,pts,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
def ball(m,x,y,z,rx,ry,rz,n=14,rings=8):
    pts=[(x+rx*sin(pi*j/rings)*cos(2*pi*i/n),y+ry*sin(pi*j/rings)*sin(2*pi*i/n),z+rz*cos(pi*j/rings)) for j in range(rings+1) for i in range(n)]
    key=(group,m);smooth[key].update(range(len(faces[key]),len(faces[key])+rings*n));mesh(m,pts,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(rings) for i in range(n)])
def quad(m,points):mesh(m,points,[(0,1,2,3)])
def lettering(txt,m,x,y,z,size,side=0):
    # front is -Y, side=+/-1 indicates side facing respective X.
    bpy.ops.object.text_add(location=(x,y,z),rotation=(pi/2,0,side*pi/2))
    o=bpy.context.object;o.data.body=txt;o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.size=size;o.data.extrude=.0015;o.data.materials.append(materials[m]);bpy.ops.object.convert(target='MESH')
    o.name=txt
def cross_front(bg,fg,x,y,z,size):
    box(bg,x,y,z,size,.03,size);box(fg,x,y-.022,z,size*.72,.016,size*.205);box(fg,x,y-.024,z,size*.205,.017,size*.72)
def cross_side(bg,fg,x,y,z,size,s):
    box(bg,x,y,z,.016,size,size);box(fg,x+s*.012,y,z,.015,size*.72,size*.21);box(fg,x+s*.014,y,z,.015,size*.21,size*.72)
def extrude_x(m,w,points): # y/z outline
    n=len(points);vs=[(x,a,b) for x in (-w/2,w/2) for a,b in points];mesh(m,vs,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
def gates_palette():
    global frame,meshmetal,dark,plate,edge,light,black
    frame=mat('Brushed aluminium frame',(.56,.60,.65),.68,.30);meshmetal=mat('Perforated aluminium mesh',(.40,.44,.47),.65,.40)
    dark=mat('Dark hardware',(.075,.085,.096),.30,.46);plate=mat('Aluminium treadplate',(.43,.47,.50),.65,.45)
    edge=mat('Polished tread details',(.64,.67,.69),.68,.33);light=mat('Generic display glass',(.05,.15,.19),.22,.27);black=mat('Black scenic housing',(.028,.035,.04),.3,.44)
def panel(a,b,z0=.11,z1=1.18,lattice=True):
    # Simple artistic screen grid, not engineering dimensions.
    a=Vector(a);b=Vector(b);length=(b-a).length
    for p in [a,b]:beam(frame,(p.x,p.y,z0),(p.x,p.y,z1),.022,8)
    for z in [z0,z1,(z0+z1)/2]:beam(frame,(a.x,a.y,z),(b.x,b.y,z),.019,8)
    if lattice:
        # low-poly two-sided strips produce true open spaces.
        nx=max(3,round(length/.043));nz=26
        for i in range(1,nx):
            t=i/nx;p=a.lerp(b,t);q=a.lerp(b,min(.998,t+.012));quad(meshmetal,[(p.x,p.y,z0),(q.x,q.y,z0),(q.x,q.y,z1),(p.x,p.y,z1)])
        for j in range(1,nz):
            z=z0+(z1-z0)*j/nz;quad(meshmetal,[(a.x,a.y,z),(b.x,b.y,z),(b.x,b.y,z+.006),(a.x,a.y,z+.006)])
def lane(turn):
    gates_palette()
    # scene geometry oriented toward negative Blender Y (+Z in GLTF).
    # Shared unfunctional floor plate with shallow visually tapered ends.
    floorx=-.17 if turn else .17
    box(plate,floorx,0,.055,.65,1.89,.09)
    for sign in [-1,1]:
        quad(frame,[(floorx-.325,sign*.94,.1),(floorx+.325,sign*.94,.1),(floorx+.325,sign*1.14,.007),(floorx-.325,sign*1.14,.007)])
    for i in range(18):
        for j in range(5):
            yy=-.85+i*.10;xx=floorx-.26+j*.124
            beam(edge,(xx-.032,yy-.018,.104),(xx+.032,yy+.018,.104),.005,4)
    # Rectangular railing side; faceted tall mesh side housing from reference.
    s=1 if turn else -1
    points=[(s*.18,-1.03),(s*.31,-1.12),(s*.46,-1.12),(s*.52,-1.03),(s*.52,.98),(s*.45,1.085),(s*.31,1.085),(s*.18,.985),(s*.18,-1.03)]
    for a,b in zip(points,points[1:]):panel(a,b,.074,1.15)
    # visual side frame and sparse horizontal rails on opposite side.
    x=-s*.52
    for y in [-1.0,0,1.0]:
        beam(frame,(x,y,.055),(x,y,1.18),.028,8)
        box(frame,x,y,.03,.14,.12,.06)
    for z in [.16,.46,.74,1.18]:beam(frame,(x,-1.02,z),(x,1.02,z),.025,8)
    if turn:
        # Scenic cap over the faceted housing; rotor is separately pivoted.
        pts=points[:-1];n=len(pts)
        v=[(x,y,1.15) for x,y in pts]+[(.35+(x-.35)*.72,y*.91,1.29) for x,y in pts]
        mesh(frame,v,[tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
        box(black,.345,-.54,1.303,.16,.23,.022);box(light,.345,-.55,1.321,.12,.16,.014)
        # Visual cross rotor with its own anchored Y-up pivot.
        cx=-.11;cy=.03
        beam(frame,(cx,cy,.12),(cx,cy,1.04),.047,16)
        start_group("TurnstileRotor",(cx,cy,.12))
        for ang in [0,pi/2,pi,3*pi/2]:
            dx=cos(ang)*.37;dy=sin(ang)*.37
            panel((cx,cy),(cx+dx,cy+dy),.45,.94,True)
        stop_group()
    else:
        # Two short, individually pivoted visual leaves; closed game pose.
        for name,y in [("LineupFrontLeaf",-.66),("LineupRearLeaf",.66)]:
            start_group(name,(-.18,y,.17));panel((-.18,y),(.47,y),.17,1.08);stop_group()
        box(frame,-.35,-.82,.31,.29,.40,.055)
    # Pedestrian lane entry visually framed by broad silver edge strips.
    for yy in [-.94,.94]:box(edge,floorx,yy,.102,.64,.055,.018)
def line_gate():lane(False)
def turnstile():lane(True)
def start_group(name,origin,parent=None):
    global group
    group=name;groups[name]=(Vector(origin),parent)
def stop_group():
    global group
    group=""
def fair_palette():
    global red,cream,blue,sky,gold,steel,white,black,deck,purple,green,pink,bulb,glow,glass
    red=mat('Carnival ruby red',(.64,.025,.055),.22,.38);cream=mat('Painted ivory',(.9,.84,.68),.12,.47)
    blue=mat('Fairground teal blue',(.024,.28,.49),.22,.40);sky=mat('Bright cyan paint',(.03,.57,.79),.12,.38)
    gold=mat('Gilded trim',(.91,.46,.047),.36,.31);steel=mat('Painted steel frame',(.42,.47,.54),.53,.40)
    white=mat('Ivory frame',(.91,.90,.82),.18,.44);black=mat('Black metal deck',(.046,.063,.08),.18,.58)
    deck=mat('Platform charcoal checkerplate',(.18,.22,.25),.4,.58);purple=mat('Amethyst paint',(.40,.07,.54),.20,.37)
    green=mat('Fairground emerald',(.035,.53,.29),.16,.40);pink=mat('Hot pink paint',(.72,.045,.26),.16,.40)
    bulb=mat('Warm marquee bulbs',(.96,.72,.22),.1,.26,.55);glow=mat('Cool festoon bulbs',(.31,.77,1),.1,.30,.45);glass=mat('Smoked viewing glass',(.09,.21,.29),.35,.21)
def circle(m,c,r,plane='xz',n=48,t=.06):
    cx,cy,cz=c
    def p(a):return (cx+r*cos(a),cy,cz+r*sin(a)) if plane=='xz' else (cx+r*cos(a),cy+r*sin(a),cz)
    for i in range(n):beam(m,p(i*2*pi/n),p((i+1)*2*pi/n),t,7)
def ferris():
    fair_palette()
    # Scenic ride silhouette with bright spokes and 12 open-sided colourful gondolas.
    box(deck,0,0,.11,14.40,6.60,.22)
    box(blue,0,-3.21,.24,14.42,.14,.35)
    for i in range(17):ball(bulb,-6.9+i*.86,-3.30,.25,.10,.048,.10,9,6)
    # floor approach and a tiny ticket booth, not operational.
    box(steel,0,-3.53,.09,2.22,.64,.18)
    for s in [-1,1]:
        for y in [-2.4,2.4]:
            beam(white,(s*5.1,y,.22),(0,y*.27,9.45),.18,10)
            beam(blue,(s*5.1,y,.22),(s*3.3,y*.77,3.30),.095,8)
        beam(white,(s*5.1,-2.4,.26),(s*5.1,2.4,.26),.13,8)
    # hub axle and main two wheel planes.
    beam(gold,(0,-1.06,9.45),(0,1.06,9.45),.40,20);beam(red,(0,-1.18,9.45),(0,-.74,9.45),.73,24)
    start_group("FerrisRotor",(0,0,9.45))
    for y in [-.58,.58]:
        circle(white,(0,y,9.45),7.82,n=56,t=.09);circle(blue,(0,y,9.45),7.28,n=56,t=.075)
        for i in range(12):
            a=i*2*pi/12
            beam(white,(0,y,9.45),(7.80*cos(a),y,9.45+7.80*sin(a)),.072,8)
            beam(steel,(3.8*cos(a),y,9.45+3.8*sin(a)),(7.26*cos(a+.26),y,9.45+7.26*sin(a+.26)),.035,6)
    # ring crossmembers, evenly-spaced decorative bulbs front.
    for i in range(48):
        a=i*2*pi/48;x=7.82*cos(a);z=9.45+7.82*sin(a)
        ball(bulb if i%2==0 else glow,x,-.69,z,.105,.07,.105,8,5)
        if i%4==0:beam(white,(x,-.58,z),(x,.58,z),.07,8)
    stop_group()
    # gondolas hang upright, alternating candy colours and golden trim.
    for i in range(12):
        a=i*2*pi/12;x=7.82*cos(a);z=9.45+7.82*sin(a);M=[red,blue,gold,purple,green,pink][i%6]
        start_group(f"FerrisGondola_{i+1:02}",(x,0,z),"FerrisRotor")
        beam(steel,(x,-.58,z),(x,.58,z),.097,8)
        for s in [-1,1]:beam(cream,(x+s*.47,0,z-.15),(x+s*.62,0,z-1.04),.045,8)
        box(M,x,0,z-.93,1.40,1.12,.35)
        box(cream,x,0,z-.738,1.42,1.14,.075)
        for s in [-1,1]:
            box(M,x+s*.69,0,z-.52,.10,1.14,.55)
            beam(cream,(x+s*.64,-.52,z-.63),(x+s*.64,-.52,z-.17),.04,8)
            beam(cream,(x+s*.64,.52,z-.63),(x+s*.64,.52,z-.17),.04,8)
        for sign in [-1,1]:
            beam(gold,(x-.65,sign*.56,z-.44),(x+.65,sign*.56,z-.44),.055,7)
            box(black,x,sign*.36,z-.69,1.02,.26,.10)
        # curved cap canopy in ride paint, separate small trim.
        box(M,x,0,z-.12,1.52,1.25,.14);box(gold,x,-.65,z-.12,1.53,.07,.12)
    stop_group()
    # little colourful booth as scenic support.
    box(blue,-5.5,-2.05,1.10,1.80,1.30,1.70);box(cream,-5.5,-2.05,2.02,1.94,1.44,.18)
    box(black,-5.5,-2.722,1.40,1.32,.05,.59);box(glass,-5.5,-2.757,1.43,1.14,.05,.47)
    box(gold,-5.5,-2.79,1.08,1.46,.19,.10)
    box(red,-5.5,-2.77,2.17,1.92,.10,.34);lettering('TICKETS',white,-5.5,-2.83,2.17,.24)
    box(red,2.2,-3.30,.62,6.9,.21,.48);lettering('BIG WHEEL',cream,2.2,-3.42,.62,.37)
def car(x,y,a,M):
    # Original stylized dodgem with seat, wheel, bumper and pole.
    def p(xx,yy,zz):
        return (x+xx*cos(a)-yy*sin(a),y+xx*sin(a)+yy*cos(a),zz)
    # rounded elliptical body built from sculpted rings, no operational details
    n=20;profile=[(.53,.83,.29),(.63,.93,.36),(.55,.80,.54),(.36,.60,.63)]
    vs=[p(rx*cos(i*2*pi/n),ry*sin(i*2*pi/n),z) for rx,ry,z in profile for i in range(n)]
    mesh(M,vs,[tuple(range((len(profile)-1)*n,len(profile)*n))]+[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(profile)-1) for i in range(n)])
    for i in range(20):beam(black,p(.64*cos(i*2*pi/n),.94*sin(i*2*pi/n),.32),p(.64*cos((i+1)*2*pi/n),.94*sin((i+1)*2*pi/n),.32),.07,6)
    seat=p(0,.23,.66);ball(black,*seat,.31,.24,.17,12,7)
    beam(gold,p(0,-.36,.62),p(0,-.30,.88),.031,8);circle(black,p(0,-.30,.89),.13,'xy',12,.023)
    for s in [-1,1]:ball(bulb,*p(s*.30,-.70,.52),.11,.07,.06,9,6)
    beam(steel,p(.32,.45,.54),p(.32,.45,3.1),.037,7)
def dodgems():
    fair_palette()
    box(black,0,0,.17,13.8,9.8,.34);box(deck,0,0,.365,13.2,9.20,.10)
    # large visible canopy with alternating tent stripes and open front.
    for s in [-1,1]:
        for j in range(8):
            x=-6.92+j*1.73;xx=x+1.73
            M=blue if j%2==0 else cream
            quad(M,[(x,0,5.25),(xx,0,5.25),(xx,s*4.93,3.96),(x,s*4.93,3.96)])
            beam(gold,(x,0,5.265),(x,s*4.95,3.975),.035,6)
    # frame and rim signage.
    for xx in [-6.65,6.65]:
        for yy in [-4.62,-1.55,1.55,4.62]:beam(white,(xx,yy,.42),(xx,yy,4.02),.075,10)
    for xx in [-6.65,-3.35,0,3.35,6.65]:
        beam(white,(xx,4.65,.42),(xx,4.65,4.02),.075,10)
    for yy in [-4.75,4.75]:
        box(red,0,yy,4.04,13.85,.24,.44)
        box(gold,0,yy,4.30,13.85,.28,.08)
        for i in range(23):ball(bulb,-6.7+i*.61,yy+( -.15 if yy<0 else .15),4.04,.09,.055,.09,8,5)
    for x in [-6.75,6.75]:
        box(red,x,0,4.04,.20,9.70,.43)
        for i in range(12):ball(glow,x+(-.13 if x<0 else .13),-4.3+i*.78,4.03,.065,.09,.09,8,5)
        box(blue,x,0,.75,.16,9.55,.67)
    box(blue,0,4.65,.75,13.4,.18,.67)
    # front signs stay above open view of cars.
    box(red,0,-4.97,4.47,7.5,.20,.91)
    box(gold,0,-5.08,4.47,7.63,.045,.99);box(red,0,-5.11,4.47,7.42,.065,.82)
    lettering('DODGEMS',cream,0,-5.16,4.47,.69)
    for s in [-1,1]:
        for i in range(6):ball(bulb,s*(4.02+i*.40),-4.92,4.48,.12,.08,.12,8,5)
    # front board and short ramp; no real ride mechanics.
    for s in [-1,1]:
        box(red,s*4.45,-4.76,.74,4.05,.15,.66)
        box(gold,s*4.45,-4.86,.89,4.07,.045,.11)
        for i in range(6):ball(bulb,s*(2.65+i*.71),-4.90,.73,.08,.048,.08,8,5)
    box(steel,0,-5.02,.16,2.55,.69,.19)
    for i,(x,y,a,M) in enumerate([(-4,-2,.35,red),(-1.65,-1.5,-.5,blue),(1.5,-1.8,.5,purple),(4.1,-1.7,-.8,gold),(-3.6,1.5,-1.1,pink),(-.50,1.7,.8,green),(2.8,1.6,-.15,sky)]):
        start_group(f"DodgemCar_{i+1:02}",(x,y,.42));car(x,y,a,M)
    stop_group()
def bake(name,build,scale,target,position):
    import os
    if os.environ.get('ONLY') and name not in os.environ['ONLY'].split(','):return
    reset();build()
    # merge original text and mesh by material without duplicating textures.
    # Named rigid visual group pivots. No operational simulation or real machinery.
    nodes={}
    for name_g,(origin,parent) in groups.items():
        g=bpy.data.objects.new(name_g,None);bpy.context.collection.objects.link(g);nodes[name_g]=g
        if parent:
            g.parent=nodes[parent];g.location=origin-groups[parent][0]
        else:g.location=origin
    # Use a vertex-coloured PBR material to keep each moving car/gondola a single draw.
    coloured=mat("Game ride moving painted parts",(.95,.95,.95),.16,.48)
    p=materials[coloured].node_tree.nodes.get('Principled BSDF')
    vc=materials[coloured].node_tree.nodes.new('ShaderNodeVertexColor');vc.layer_name='RideColour'
    materials[coloured].node_tree.links.new(vc.outputs['Color'],p.inputs['Base Color'])
    for name_g in groups:
        if not (name_g.startswith("FerrisGondola_") or name_g.startswith("DodgemCar_")):continue
        vv=[];ff=[];cc=[];ss=[]
        origin=groups[name_g][0]
        for key in [k for k in verts if k[0]==name_g]:
            matname=key[1];start=len(vv);startf=len(ff)
            vv.extend([tuple(Vector(v)-origin) for v in verts[key]])
            ff.extend([tuple(start+i for i in f) for f in faces[key]])
            cc.extend([materials[matname].diffuse_color[:]]*len(verts[key]))
            ss.extend(startf+i for i in smooth[key])
        data=bpy.data.meshes.new(name_g+" painted assembly");data.from_pydata(vv,[],ff);data.update()
        attr=data.color_attributes.new(name="RideColour",type='FLOAT_COLOR',domain='POINT')
        for i,c in enumerate(cc):attr.data[i].color=c
        for i in ss:data.polygons[i].use_smooth=True
        o=bpy.data.objects.new(name_g+" mesh",data);bpy.context.collection.objects.link(o);o.parent=nodes[name_g];o.data.materials.append(materials[coloured])
    for key in verts:
        name_g,name_m=key
        if name_g.startswith("FerrisGondola_") or name_g.startswith("DodgemCar_"):continue
        origin=groups[name_g][0] if name_g else Vector((0,0,0))
        data=bpy.data.meshes.new((name_g+" " if name_g else "")+name_m);data.from_pydata([tuple(Vector(v)-origin) for v in verts[key]],[],faces[key]);data.update()
        for idx in smooth[key]:data.polygons[idx].use_smooth=True
        o=bpy.data.objects.new((name_g+" " if name_g else "")+name_m,data);bpy.context.collection.objects.link(o);o.data.materials.append(materials[name_m])
        if name_g:o.parent=nodes[name_g]
    glb=out/'models'/f'{name}.glb';glb.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_materials='EXPORT')
    print(name,'TRIANGLES',sum(len(p.vertices)-2 for o in bpy.context.scene.objects if o.type=='MESH' for p in o.data.polygons),'DRAW OBJECTS',sum(o.type=='MESH' for o in bpy.context.scene.objects))
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=64;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=4
    s.world=bpy.data.worlds.new('Studio');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.70,.78,.91,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.55
    def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
    for label,pos,power,color in [('Key',(-6,-12,14),1500,(1,.9,.8)),('Fill',(10,-5,11),1100,(.78,.87,1)),('Rim',(0,10,14),1200,(.9,1,1))]:
        d=bpy.data.lights.new(label,'AREA');d.energy=power;d.shape='DISK';d.size=6;d.color=color;o=bpy.data.objects.new(label,d);bpy.context.collection.objects.link(o);o.location=pos;aim(o,target)
    d=bpy.data.lights.new('Sun','SUN');d.energy=1.5;d.angle=math.radians(15);o=bpy.data.objects.new('Sun',d);bpy.context.collection.objects.link(o);o.location=(-6,-8,14);aim(o,target)
    cam=bpy.data.cameras.new('Inventory');co=bpy.data.objects.new('Inventory',cam);bpy.context.collection.objects.link(co);co.location=position;aim(co,target);cam.type='ORTHO';cam.ortho_scale=scale;s.camera=co
    s.render.resolution_x=512;s.render.resolution_y=512;s.render.resolution_percentage=100;s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.view_settings.view_transform='AgX'
    png=out/'images'/f'{name}.png';png.parent.mkdir(parents=True,exist_ok=True);s.render.filepath=str(png);bpy.ops.render.render(write_still=True)
bake('entry-lineup-gate',line_gate,2.95,(0,0,.62),(3,-4,2.8))
bake('entry-turnstile',turnstile,2.95,(0,0,.66),(-3,-4,2.8))
bake('fair-ferris-wheel',ferris,22.5,(0,0,9.0),(10,-32,15))
bake('fair-dodgems',dodgems,19.1,(0,0,2.5),(10,-22,13))
