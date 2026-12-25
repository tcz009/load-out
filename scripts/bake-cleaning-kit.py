"""Original generic event cleaning game props for LOAD OUT. No third party logos,
medical instructions, or protected Red Cross emblem. Blender 4.3 background.
GlTF +Y up, +Z facing front, ground-centred pivot, metre-like game dimensions.
"""
import bpy,math,random
from math import pi,sin,cos
from mathutils import Vector
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parents[1]
out=root/'public/assets/cleaning-kit'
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
def shell(m,w0,d0,w1,d1,z0,z1,thickness=.025):
    # A hollow tapered rectangular container. Inner walls have real geometry,
    # and a closed bottom; nothing floats across the open mouth.
    def ring(w,d,z):return [(-w/2,-d/2,z),(w/2,-d/2,z),(w/2,d/2,z),(-w/2,d/2,z)]
    v=ring(w0,d0,z0)+ring(w1,d1,z1)+ring(w1-2*thickness,d1-2*thickness,z1)+ring(w0-2*thickness,d0-2*thickness,z0+thickness)
    mesh(m,v,[(3,2,1,0),(12,13,14,15)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]+[(i+4,(i+1)%4+4,(i+1)%4+8,i+8) for i in range(4)]+[(i+8,(i+1)%4+8,(i+1)%4+12,i+12) for i in range(4)])
def bin_public():
    dark=mat('Charcoal powder-coat',(.035,.047,.055),.30,.51);green=mat('Teal event green',(.025,.29,.25),.10,.56);label=mat('Ivory lettering',(.94,.94,.87));rubber=mat('Rubber feet',(.025,.028,.029))
    # Round open-top bin with an actual inner well, domed hood and side aperture.
    n=40; rings=[(.235,.05),(.27,.10),(.294,.86),(.26,.91),(.23,.91),(.235,.13)]
    pts=[(r*cos(2*pi*i/n),r*sin(2*pi*i/n),z) for r,z in rings for i in range(n)]
    faces=[tuple(reversed(range(n))),tuple(5*n+i for i in range(n))]
    for j in range(len(rings)-1):faces += [(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for i in range(n)]
    mesh(green,pts,faces)
    beam(dark,(0,0,.077),(0,0,.113),.273,40)
    # Two true annular rims: the opening remains visible and usable.
    for z,r in [(.84,.297),(.94,.292)]:
        rings=[(r,z-.018),(r,z+.018),(.222,z+.018),(.222,z-.018)]
        mesh(dark,[(rr*cos(2*pi*i/n),rr*sin(2*pi*i/n),zz) for rr,zz in rings for i in range(n)],[(j*n+i,j*n+(i+1)%n,((j+1)%4)*n+(i+1)%n,((j+1)%4)*n+i) for j in range(4) for i in range(n)])
    # open hood arch on rear half, raised handle and rim
    for k in range(20):
        a=(k/20)*pi;b=(k+1)/20*pi
        quad(green,[(.285*cos(a),.285*sin(a),.91),(.285*cos(b),.285*sin(b),.91),(.225*cos(b),.225*sin(b),1.08),(.225*cos(a),.225*sin(a),1.08)])
    beam(dark,(-.18,.12,1.08),(.18,.12,1.08),.028,10)
    box(dark,0,-.298,.56,.285,.014,.20);lettering('LITTER',label,0,-.309,.56,.067)
    for s in [-1,1]:box(rubber,s*.13,0,.028,.15,.30,.055)
def wheelie():
    green=mat('HDPE dark green',(.035,.25,.095));lip=mat('Moulded forest green',(.038,.19,.075));charcoal=mat('Tyre rubber',(.023,.026,.027));steel=mat('Galvanised axle',(.54,.58,.61),.75,.3);white=mat('Label ivory',(.93,.95,.88));slate=mat('Label backing',(.022,.058,.031))
    shell(green,.45,.43,.57,.61,.13,1.01,.025)
    box(lip,0,0,1.04,.60,.67,.08);box(green,0,-.005,1.095,.55,.60,.044)
    for x in [-.18,0,.18]:box(lip,x,0,1.123,.036,.57,.024)
    # Distinct front stiffening ribs, inset recycling label and lower axle.
    for s in [-1,1]:
        beam(lip,(s*.215,-.215,.23),(s*.275,-.305,.90),.019,8)
        beam(charcoal,(s*.246,.245,.15),(s*.326,.245,.15),.15,28)
        beam(steel,(s*.325,.245,.15),(s*.332,.245,.15),.055,16)
    beam(steel,(-.33,.245,.15),(.33,.245,.15),.025,10)
    for x in [-.20,.20]:beam(lip,(x,.27,.96),(x,.39,1.09),.025,8)
    beam(lip,(-.20,.39,1.09),(.20,.39,1.09),.025,12)
    box(slate,0,-.291,.81,.27,.022,.15);lettering('WASTE',white,0,-.305,.81,.048)
def skip():
    steel=mat('Ochre yellow painted steel',(.78,.42,.025),.23,.58);frame=mat('Dark ochre steel ribs',(.44,.21,.018),.36,.55);inside=mat('Scraped darkened steel',(.39,.20,.032),.38,.71);dark=mat('Black steel hardware',(.06,.065,.071),.43,.46);white=mat('Reflective stripe',(.94,.92,.82));red=mat('Red reflector',(.64,.036,.021))
    # Typical open steel yard skip, long axis on Z (game facing -Y).
    shell(steel,1.52,2.20,1.78,3.75,.08,1.26,.065)
    # floor visible deep inside; dark worn interior, real panel ribs and rim.
    box(inside,0,0,.17,1.40,2.12,.05)
    for s in [-1,1]:
        beam(frame,(s*.905,-1.91,1.265),(s*.905,1.91,1.265),.055,8)
        beam(frame,(-.92,s*1.91,1.265),(.92,s*1.91,1.265),.055,8)
        box(frame,s*.61,0,.066,.20,2.30,.13)
        for y in [-1.22,-.47,.47,1.22]:
            # Ribs follow the sloping end sections.
            y0=max(-.98,min(.98,y))
            beam(frame,(s*.78,y0,.13),(s*.91,y,1.23),.048,6)
        # handling ears/lugs
        for y in [-.87,.87]:
            box(frame,s*.925,y,.95,.115,.22,.28)
            beam(dark,(s*.93,y-.07,.96),(s*1.00,y-.07,.96),.047,12)
        for i in range(5):
            box(red if i%2 else white,s*.903,-1.42+i*.14,1.14,.018,.13,.095)
    box(dark,0,-1.903,1.04,.76,.033,.23);lettering('SKIP',white,0,-1.924,1.04,.12)
def cart():
    navy=mat('Janitorial frame blue',(.055,.15,.24));yellow=mat('Safety yellow HDPE',(.88,.65,.034));black=mat('Waste bag graphite',(.024,.028,.03));steel=mat('Steel hand-tool shafts',(.56,.60,.62),.73,.38);rubber=mat('Castor rubber',(.028,.032,.034));wood=mat('Broom bristles ochre',(.30,.17,.07));teal=mat('Green cleaning bottle',(.02,.39,.24));white=mat('Bottle white',(.9,.92,.88));red=mat('Red dustpan',(.60,.038,.025))
    box(navy,0,0,.13,.64,1.12,.075)
    for x in [-.24,.24]:
        for y in [-.45,.45]:
            beam(steel,(x,y,.09),(x,y,.13),.035,8);beam(rubber,(x-.035,y,.058),(x+.035,y,.058),.058,16)
    # Frame uprights, front shelves, rear bag basket.
    for x in [-.26,.26]:
        beam(navy,(x,-.45,.16),(x,-.45,.96),.032,10);beam(navy,(x,.20,.16),(x,.20,1.05),.032,10)
        beam(navy,(x,.20,1.03),(x,.49,1.12),.031,10)
    beam(navy,(-.26,.49,1.12),(.26,.49,1.12),.031,10)
    for z in [.46,.83]:
        box(navy,0,-.15,z,.62,.62,.057)
        for x in [-.30,.30]:box(navy,x,-.15,z+.04,.032,.62,.07)
    box(yellow,-.15,-.14,.58,.23,.31,.18);beam(yellow,(-.25,-.13,.67),(-.25,-.13,.78),.015,6);beam(yellow,(-.05,-.13,.67),(-.05,-.13,.78),.015,6);beam(yellow,(-.25,-.13,.78),(-.05,-.13,.78),.015,6)
    for i,(x,m) in enumerate([(-.18,teal),(.02,white),(.18,teal)]):
        box(m,x,-.15,.93,.115,.16,.16);beam(black,(x,-.15,.999),(x,-.15,1.04),.035,10)
    # suspended sack, visibly open throat with folded rim.
    offset=len(verts[black]);shell(black,.35,.30,.50,.43,.18,.93,.022)
    verts[black][offset:]=[(x,y+.35,z) for x,y,z in verts[black][offset:]]
    # distinct handles with heads: litter picker tongs, broom and dustpan.
    beam(steel,(-.34,.31,.26),(-.34,.15,1.36),.017,10)
    for s in [-1,1]:beam(black,(-.34,.31,.27),(-.34+s*.068,.31,.18),.014,7)
    beam(yellow,(-.34,.15,1.31),(-.34,.15,1.42),.035,8)
    beam(steel,(.31,-.39,.24),(.36,-.32,1.45),.018,10);box(wood,.31,-.39,.16,.28,.115,.14);box(yellow,.31,-.39,.23,.29,.12,.035)
    for k in range(11):box(wood,.31-.126+k*.025,-.392,.153,.011,.13,.14)
    box(red,.33,.23,.45,.28,.31,.045);box(red,.33,.38,.50,.28,.055,.10);beam(steel,(.33,.38,.50),(.33,.35,1.34),.015,8)
    box(black,0,.42,.98,.47,.13,.06)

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
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=40;s.cycles.use_denoising=True;s.render.threads_mode='FIXED';s.render.threads=2
    s.world=bpy.data.worlds.new('Studio');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.70,.78,.91,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.55
    def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
    for label,pos,power,color in [('Key',(-4,-6,9),900,(1,.9,.8)),('Fill',(6,-3,7),600,(.78,.87,1)),('Rim',(0,6,8),800,(.9,1,1))]:
        d=bpy.data.lights.new(label,'AREA');d.energy=power;d.shape='DISK';d.size=6;d.color=color;o=bpy.data.objects.new(label,d);bpy.context.collection.objects.link(o);o.location=pos;aim(o,target)
    d=bpy.data.lights.new('Sun','SUN');d.energy=1.5;d.angle=math.radians(15);o=bpy.data.objects.new('Sun',d);bpy.context.collection.objects.link(o);o.location=(-6,-8,14);aim(o,target)
    cam=bpy.data.cameras.new('Inventory');co=bpy.data.objects.new('Inventory',cam);bpy.context.collection.objects.link(co);co.location=position;aim(co,target);cam.type='ORTHO';cam.ortho_scale=scale;s.camera=co
    s.render.resolution_x=512;s.render.resolution_y=512;s.render.resolution_percentage=100;s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.view_settings.view_transform='AgX'
    png=out/'images'/f'{name}.png';png.parent.mkdir(parents=True,exist_ok=True);s.render.filepath=str(png);bpy.ops.render.render(write_still=True)
bake('cleaning-litter-bin',bin_public,1.30,(0,0,.53),(2,-3,2.15))
bake('cleaning-wheelie-bin',wheelie,1.47,(0,0,.57),(2,-3,2.25))
bake('cleaning-skip',skip,4.45,(0,0,.55),(5,-7,4.8))
bake('cleaning-cart',cart,1.96,(0,0,.72),(2.4,-3.9,2.7))
