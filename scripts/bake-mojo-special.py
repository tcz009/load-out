"""Original Mojo-inspired scenic game props, independently authored.
No operational or structural guidance. Run Blender 4.3 background. +Y up, +Z front.
"""
import bpy,math,random
from math import pi,sin,cos
from mathutils import Vector
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parents[1]
out=root/'public/assets/mojo-special'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global verts,faces,materials,smooth
    verts=defaultdict(list);faces=defaultdict(list);materials={};smooth=defaultdict(set)
def mat(name,col,metal=0,rough=.65,emit=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    if emit:p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=emit
    materials[name]=m;return name
def mesh(m,v,f):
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
    smooth[m].update(range(len(faces[m]),len(faces[m])+rings*n));mesh(m,pts,[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(rings) for i in range(n)])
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

def palette():
    global black,black2,alu,plate,bolt,glass,screen,deck
    black=mat('Black moulded polymer',(.025,.031,.038),0,.47)
    black2=mat('Raised moulded ribs',(.055,.064,.071),0,.48)
    alu=mat('Anodised aluminium',(.63,.68,.71),.72,.3)
    plate=mat('Brushed stainless steel',(.70,.74,.76),.78,.30)
    bolt=mat('Fasteners',(.38,.42,.45),.85,.3)
    screen=mat('Opaque black sight screen',(.018,.022,.026),0,.53)
    deck=mat('Raised anti-slip deck',(.18,.20,.22),.15,.61)
    glass=mat('See-through polycarbonate',(.68,.85,.9),0,.16)
    m=materials[glass];m.diffuse_color=(.68,.85,.9,.21)
    m.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.21
    m.surface_render_method='BLENDED'
def lower():
    # Black perforated-looking open mesh, reinforced grid, silver footplate and braces.
    box(alu,0,-.23,.035,1,.78,.07)
    box(alu,0,-.60,.021,1,.045,.042)
    for i in range(9):box(plate,0,-.57+i*.075,.075,.94,.010,.008)
    for x in [-.475,.475]:
        box(black,x,.07,.60,.05,.07,1.10)
        beam(alu,(x,.12,1.02),(x,.61,.06),.025,8)
        box(alu,x,.365,.035,.05,.54,.065)
    for z in [.10,.453,.807,1.14]:
        box(black,0,.07,z,.98,.065,.045)
    for x in [-.165,.165]:box(black,x,.07,.62,.038,.065,1.04)
    # Native open perforations: narrow metal grid, no opaque sheet.
    for i in range(32):
        x=-.45+i*.9/31
        box(black2,x,.07,.62,.008,.02,1.02)
    for i in range(33):
        z=.13+i*.99/32
        box(black2,0,.07,z,.91,.02,.008)
    beam(black,(-.475,.04,1.155),(.475,.04,1.155),.028,12)
def high_fence():
    palette();lower()
    for x in [-.476,.476]:
        box(alu,x,.075,1.785,.045,.072,1.23)
        for z in [1.24,1.49,1.76,2.03,2.29]:
            beam(bolt,(x,.012,z),(x,-.010,z),.011,8)
    # Single plane prevents opaque multi-layered transparency in glTF.
    quad(glass,[(-.453,.04,1.18),(.453,.04,1.18),(.453,.04,2.38),(-.453,.04,2.38)])
    quad(glass,[(-.453,.042,2.38),(.453,.042,2.38),(.453,.042,1.18),(-.453,.042,1.18)])
def sight_screen():
    palette();lower()
    for x in [-.48,.48]:
        box(alu,x,.075,1.77,.038,.064,1.22)
        for z in [1.28,1.58,1.88,2.18]:
            beam(plate,(x,.035,z),(x,-.008,z),.011,8)
    box(screen,0,.04,1.77,.927,.022,1.18)
def walkway():
    palette()
    # Single continuous deck, no plate gaps; structural shape only.
    box(alu,0,0,.36,3,1,.09)
    box(deck,0,0,.414,3,1,.012)
    for x in [-1.46,-.5,.5,1.46]:
        for y in [-.45,.45]:
            box(alu,x,y,.174,.06,.06,.348);box(plate,x,y,.014,.13,.13,.028)
    for y in [-.43,.43]:box(alu,0,y,.27,2.96,.044,.055)
    for x in [-1.47,0,1.47]:box(alu,x,0,.32,.055,.96,.055)
    # subtle nonslip lines, continuous surface.
    for x in [-1.46,1.46]:box(plate,x,0,.419,.012,.96,.005)
def serving_front():
    palette()
    # black floor plate with short drainage grooves and stepped brace feet.
    box(black,0,-.28,.034,1,.64,.068)
    for x in [-.40,.40]:box(black,x,.28,.034,.18,.64,.068)
    box(black,0,.01,.57,.99,.105,1.10)
    for x in [-.46,.46]:
        box(black2,x,.01,.57,.066,.14,1.10)
        # rear stainless triangular brace
        beam(plate,(x,.095,1.065),(x,.55,.08),.026,8)
        box(alu,x,.55,.083,.10,.14,.04)
        for z in [.36,.87]:beam(bolt,(x,-.065,z),(x,-.085,z),.013,8)
    for i in range(5):
        x=-.30+i*.15;box(black2,x,-.051,.54,.009,.015,.82)
    for i in range(5):
        x=-.35+i*.175;box(black2,x,-.41,.07,.066,.013,.006)
    box(plate,0,-.005,1.153,1,.37,.054)
    beam(alu,(-.47,.11,1.115),(.47,.11,1.115),.012,8)
def rotated_box(m,x,y,z,w,d,h,a):
    X=w/2;Y=d/2;Z=h/2
    mesh(m,[(x+u*X*cos(a)-v*Y*sin(a),y+u*X*sin(a)+v*Y*cos(a),z+k*Z) for u,v,k in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def serving_corner():
    palette()
    # Fixed visual pose with centre hinge pin and alternating knuckles.
    a=math.radians(22.5)
    for sign in [-1,1]:
        theta=sign*a
        for x in [0.265]:
            cx=sign*x*cos(a);cy=.265*sin(a)-.096
            rotated_box(black,cx,cy,.56,.46,.095,1.12,theta)
        for shift in [.065,.365,.46]:
            cx=sign*shift*cos(a);cy=shift*sin(a)-.096
            rotated_box(black2,cx,cy,.56,.025,.104,1.12,theta)
    beam(bolt,(0,-.096,.015),(0,-.096,1.105),.023,12)
    for i in range(7):
        z=.05+i*.15
        beam(black2,(0,-.096,z),(0,-.096,z+.106),.039,12)
def bake(name,build,scale,target,position):
    reset();build()
    # merge original text and mesh by material without duplicating textures.
    for name_m in verts:
        data=bpy.data.meshes.new(name_m);data.from_pydata(verts[name_m],[],faces[name_m]);data.update()
        for idx in smooth[name_m]:data.polygons[idx].use_smooth=True
        o=bpy.data.objects.new(name_m,data);bpy.context.collection.objects.link(o);o.data.materials.append(materials[name_m])
    glb=out/'models'/f'{name}.glb';glb.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_materials='EXPORT')
    print(name,'TRIANGLES',sum(len(p.vertices)-2 for o in bpy.context.scene.objects if o.type=='MESH' for p in o.data.polygons),'DRAW OBJECTS',sum(o.type=='MESH' for o in bpy.context.scene.objects))
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.use_denoising=True;s.render.threads_mode='FIXED';s.render.threads=2
    s.world=bpy.data.worlds.new('Studio');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.70,.78,.91,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.55
    def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
    for label,pos,power,color in [('Key',(-4,-6,9),900,(1,.9,.8)),('Fill',(6,-3,7),600,(.78,.87,1)),('Rim',(0,6,8),800,(.9,1,1))]:
        d=bpy.data.lights.new(label,'AREA');d.energy=power;d.shape='DISK';d.size=6;d.color=color;o=bpy.data.objects.new(label,d);bpy.context.collection.objects.link(o);o.location=pos;aim(o,target)
    d=bpy.data.lights.new('Sun','SUN');d.energy=1.5;d.angle=math.radians(15);o=bpy.data.objects.new('Sun',d);bpy.context.collection.objects.link(o);o.location=(-6,-8,14);aim(o,target)
    cam=bpy.data.cameras.new('Inventory');co=bpy.data.objects.new('Inventory',cam);bpy.context.collection.objects.link(co);co.location=position;aim(co,target);cam.type='ORTHO';cam.ortho_scale=scale;s.camera=co
    s.render.resolution_x=512;s.render.resolution_y=512;s.render.resolution_percentage=100;s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.view_settings.view_transform='AgX'
    png=out/'images'/f'{name}.png';png.parent.mkdir(parents=True,exist_ok=True);s.render.filepath=str(png);bpy.ops.render.render(write_still=True)

bake('mojo-high-fence',high_fence,2.95,(0,0,1.18),(3.5,-5.0,3.25))
bake('mojo-sight-screen',sight_screen,2.95,(0,0,1.18),(3.5,-5.0,3.25))
bake('mojo-security-walkway',walkway,3.65,(0,0,.25),(3.7,-4.8,3.5))
bake('mojo-serving-front',serving_front,1.95,(0,0,.57),(3.5,4.8,3.0))
bake('mojo-serving-corner',serving_corner,1.55,(0,0,.56),(1.7,-4.0,2.1))
