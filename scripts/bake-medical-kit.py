"""Original generic first-aid game props for LOAD OUT. No third party logos,
medical instructions, or protected Red Cross emblem. Blender 4.3 background.
GlTF +Y up, +Z facing front, ground-centred pivot, metre-like game dimensions.
"""
import bpy,math,random
from math import pi,sin,cos
from mathutils import Vector
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parents[1]
out=root/'public/assets/medical-kit'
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
def tent():
    white=mat('Off-white canvas',(.88,.90,.84));green=mat('Medical green',(.025,.31,.16));trim=mat('Dark green webbing',(.015,.16,.09));steel=mat('Anodised aluminium',(.54,.60,.63),.65,.36);black=mat('Floor mat',(.075,.09,.08));shadow=mat('Canvas lining',(.72,.77,.70));window=mat('Clear window blue-grey',(.24,.39,.44),.1,.35);grey=mat('Hardware',(.23,.26,.27));text=mat('White signage',(.96,.96,.89));bedding=mat('Medical bench vinyl',(.08,.21,.17))
    # hinged-looking ridge panels with subtle sewn seam strips, open front entrance.
    for s in [-1,1]:
        quad(white,[(0,-3.04,3.35),(0,3.04,3.35),(s*3.05,3.04,2.45),(s*3.05,-3.04,2.45)])
        for yy in [-3,-1.5,0,1.5,3]:beam(trim,(0,yy,3.363),(s*3.053,yy,2.462),.012,5)
        # skirt and side white canvas panels, with clear framed windows.
        box(green,s*3.014,0,2.385,.065,6.10,.30)
        box(white,s*2.99,0,1.23,.055,6.00,2.27)
        for yy in [-2,-.0,2]:
            box(trim,s*3.023,yy,1.42,.055,1.61,1.16)
            box(window,s*3.06,yy,1.42,.038,1.43,.98)
            box(steel,s*3.085,yy,1.42,.02,.025,.98)
        box(trim,s*3.014,0,.17,.07,6.10,.24)
        for yy in [-3,-1.5,0,1.5,3]:
            beam(steel,(s*2.95,yy,.065),(s*2.95,yy,2.48),.038,8)
            beam(grey,(s*3.004,yy,1.0),(s*3.004,yy,2.21),.012,5)
            box(grey,s*2.95,yy,.055,.24,.23,.09)
    box(black,0,0,.047,5.85,5.85,.09)
    box(white,0,3.00,1.27,6,.075,2.33)
    mesh(white,[(-3.05,3.04,2.45),(3.05,3.04,2.45),(0,3.04,3.35)],[(0,1,2)])
    mesh(white,[(-3.05,-3.04,2.45),(0,-3.04,3.35),(3.05,-3.04,2.45)],[(0,1,2)])
    beam(green,(-3.05,-3.047,2.45),(0,-3.047,3.35),.035,6);beam(green,(0,-3.047,3.35),(3.05,-3.047,2.45),.035,6)
    box(green,0,-3.062,2.40,6.10,.09,.32)
    lettering('FIRST AID',text,0,-3.118,2.4,.33)
    for s in [-1,1]:
        box(white,s*2.25,-3.00,1.18,1.50,.075,2.20)
        box(green,s*1.53,-3.045,1.18,.13,.085,2.20)
        # rolled back entrance flap with straps
        beam(shadow,(s*1.62,-3.075,.16),(s*1.62,-3.075,2.25),.10,10)
        for zz in [.54,1.52,2.02]:beam(trim,(s*1.62,-3.075,zz),(s*1.62,-3.075,zz+.06),.115,10)
        cross_front(green,text,s*2.25,-3.06,1.47,.67)
    # recognisable reception table, bench, and zipped kit bags; no treatment mechanics.
    box(steel,-1.84,.86,.76,1.55,.64,.065)
    for xx in [-2.48,-1.19]:
        for yy in [.60,1.10]:beam(steel,(xx,yy,.09),(xx,yy,.73),.028,7)
    box(bedding,-1.84,.86,.83,.63,.38,.11)
    box(bedding,1.84,1.01,.69,.72,1.73,.14)
    for xx in [1.58,2.10]:
        for yy in [.26,1.76]:beam(steel,(xx,yy,.10),(xx,yy,.65),.029,7)
    box(green,-1.3,.83,.94,.40,.31,.22);box(text,-1.3,.64,.95,.17,.01,.10)
def crew():
    uniform=mat('Dark clinical green',(.035,.17,.12));pants=mat('Utility green trousers',(.026,.10,.075));vest=mat('High visibility lime',(.74,.86,.055));reflect=mat('Silver reflective stripes',(.73,.75,.69),.3,.38);boots=mat('Work boots',(.035,.045,.042));skin1=mat('Warm skin',(.57,.32,.20));skin2=mat('Deep skin',(.28,.13,.075));hair=mat('Hair',(.067,.044,.033));white=mat('First aid symbol white',(.96,.97,.92));green=mat('First aid patch green',(.011,.3,.13));radio=mat('Radio black',(.018,.027,.027))
    # Pair of generic crew with distinct complexion, silhouettes and pose.
    for i,x in enumerate([-.43,.43]):
        skin=skin1 if i==0 else skin2
        h=1.80 if i==0 else 1.72;scale=h/1.8
        z=lambda v:v*scale
        # two tapered boots and trousers
        for s in [-1,1]:
            lx=x+s*.105;ball(boots,lx,-.047,z(.074),.087,.155,z(.074),16,8);box(boots,lx,-.047,z(.025),.164,.27,z(.048))
            beam(pants,(lx,.02,z(.14)),(x+s*.12,.015,z(.54)),.075,10,.092)
            beam(pants,(x+s*.12,.015,z(.54)),(x+s*.10,0,z(.94)),.09,10,.102)
            box(pants,lx+s*.052,.02,z(.53),.09,.115,.17)
        ball(uniform,x,0,z(1.12),.235,.127,z(.27),16,8)
        # vest panels front/back; tapered from shoulder to waist
        for s in [-1,1]:
            for yy in [-.13,.13]:
                quad(vest,[(x+s*.045,yy,z(1.00)),(x+s*.18,yy,z(1.00)),(x+s*.205,yy,z(1.34)),(x+s*.083,yy,z(1.39))])
                quad(reflect,[(x+s*.045,yy*1.012,z(1.105)),(x+s*.187,yy*1.012,z(1.105)),(x+s*.19,yy*1.012,z(1.145)),(x+s*.052,yy*1.012,z(1.145))])
        # arms; one bent hand at belt, other relaxed
        for s in [-1,1]:
            ax=x+s*.22;ey=.015 if s<0 else -.075
            ball(uniform,ax,0,z(1.305),.09,.09,.10,10,6)
            beam(uniform,(ax,0,z(1.32)),(x+s*.285,.005,z(1.08)),.072,10,.070)
            hand=(x+s*(.27 if i==0 else .24),ey,z(.87 if s<0 else 1.02))
            beam(uniform,(x+s*.285,.005,z(1.08)),hand,.063,10,.051);ball(skin,*hand,.054,.047,.065,10,6)
        beam(skin,(x,0,z(1.38)),(x,0,z(1.48)),.065,10)
        ball(skin,x,-.005,z(1.60),.103,.098,z(.137),20,12)
        for s in [-1,1]:
            ball(skin,x+s*.100,-.006,z(1.60),.019,.025,.035,10,6)
            ball(hair,x+s*.037,-.098,z(1.63),.011,.005,.008,10,6)
            beam(hair,(x+s*.024,-.095,z(1.65)),(x+s*.054,-.094,z(1.655)),.004,6)
        ball(skin,x,-.103,z(1.598),.016,.025,.022,12,6)
        beam(hair,(x-.022,-.094,z(1.565)),(x+.022,-.094,z(1.566)),.0045,6)
        ball(hair,x,.026,z(1.67),.105,.085,z(.069),14,8)
        # understated cap; recognisable from top-view play.
        ball(uniform,x,0,z(1.704),.115,.101,.067,14,6);box(uniform,x,-.087,z(1.719),.20,.13,.026)
        cross_front(green,white,x+.105,-.151,z(1.25),.09)
        box(radio,x-.112,-.155,z(1.25),.058,.048,.103)
        beam(radio,(x-.112,-.157,z(1.29)),(x-.112,-.157,z(1.37)),.009,6)
def ambulance():
    body=mat('Ambulance warm white',(.88,.89,.84),.13,.44);green=mat('Medical green livery',(.025,.36,.16),.06,.46);yellow=mat('Reflective fluorescent yellow',(.85,.87,.045),.13,.42);dark=mat('Moulded bumper rubber',(.027,.032,.037),.15,.52);glass=mat('Tinted vehicle glazing',(.035,.078,.11),.25,.24);trim=mat('Dark window seal',(.012,.020,.022));rubber=mat('Tyres',(.035,.035,.037),0,.66);alloy=mat('Alloy hub and chrome',(.55,.58,.64),.75,.3);head=mat('Clear headlamps',(.84,.91,1),.25,.2,.08);red=mat('Tail lamp red',(.62,.028,.018),.1,.30,.03);blue=mat('Blue light bar',(.035,.24,.80),.25,.19,.1);white=mat('First aid emblem white',(.98,.98,.93));plate=mat('Registration yellow',(.90,.72,.045));orange=mat('Marker lamp',(.92,.42,.07),.1,.3)
    # Separate lower chassis, rounded cutaway van nose, sloping windscreen, tall rear body.
    box(dark,0,.05,.60,1.88,5.42,.32)
    extrude_x(body,2.03,[(-2.79,.79),(-2.83,1.17),(-2.66,1.44),(-2.34,1.52),(-1.54,2.25),(-1.32,2.48),(2.66,2.48),(2.80,2.35),(2.8,.79)])
    # dashboard/cab windshield actual wedge panel, no simulated screen.
    quad(glass,[(-.86,-2.38,1.54),(.86,-2.38,1.54),(.88,-1.52,2.27),(-.88,-1.52,2.27)])
    for xx in [-.87,.87]:beam(trim,(xx,-2.39,1.525),(xx,-1.52,2.285),.034,7)
    beam(trim,(-.87,-2.385,1.525),(.87,-2.385,1.525),.031,7)
    beam(trim,(-.88,-1.52,2.285),(.88,-1.52,2.285),.032,7)
    for xx in [-.55,.55]:beam(dark,(xx,-2.38,1.53),(xx+.23,-2.15,1.77),.019,6)
    box(dark,0,-2.82,.83,2.07,.18,.30);box(dark,0,2.80,.73,2.07,.20,.23)
    box(dark,0,-2.86,1.16,.93,.075,.27)
    for zz in [1.09,1.18,1.27]:box(alloy,0,-2.912,zz,.87,.03,.027)
    for s in [-1,1]:
        box(head,s*.70,-2.79,1.28,.53,.21,.22)
        box(orange,s*.90,-2.81,1.18,.13,.14,.065)
        # side cab glazing and black side mirror; front door seam
        xx=s*1.03
        quad(glass,[(xx,-2.30,1.57),(xx,-1.50,2.25),(xx,-.64,2.25),(xx,-.64,1.57)])
        for yy in [-.57,.14,2.52]:box(trim,s*1.04,yy,1.62,.025,.020,1.43)
        box(dark,s*1.04,-.75,1.46,.045,.20,.047)
        beam(dark,(s*.98,-2.15,1.66),(s*1.20,-2.18,1.66),.028,7)
        box(dark,s*1.21,-2.19,1.70,.10,.20,.23)
        box(glass,s*1.21,-2.075,1.70,.08,.023,.17)
        # windows at rear sides, body split seams
        box(trim,s*1.037,1.55,1.94,.028,1.58,.64);box(glass,s*1.06,1.55,1.94,.023,1.45,.54)
        # green/yellow blocks on side and lower skirt
        for row in range(2):
            for i in range(8):
                yy=-2.33+i*.62
                box(green if (i+row)%2==0 else yellow,s*1.034,yy,1.01+row*.31,.031,.61,.30)
        box(green,s*1.037,.66,2.35,.028,2.95,.12)
        # side tread recess, wheel hubs with independent dark mesh and embedded rims
        for yy in [-1.72,1.74]:
            # Wheel and hub span X, hub cap is visible from outside.
            beam(rubber,(s*.84,yy,.425),(s*1.083,yy,.425),.425,28)
            beam(alloy,(s*1.086,yy,.425),(s*1.108,yy,.425),.256,24)
            beam(dark,(s*1.11,yy,.425),(s*1.125,yy,.425),.13,20)
            for k in range(5):
                a=k*2*pi/5;beam(alloy,(s*1.127,yy+.17*cos(a),.425+.17*sin(a)),(s*1.139,yy+.17*cos(a),.425+.17*sin(a)),.036,8)
            # dark wheel arch trim follows upper semicircle and doesn't hide tyre hub
            for k in range(13):
                a=k*pi/13;b=(k+1)*pi/13;beam(dark,(s*1.045,yy+.45*cos(a),.425+.45*sin(a)),(s*1.045,yy+.45*cos(b),.425+.45*sin(b)),.023,5)
        cross_side(green,white,s*1.067,.14,1.84,.52,s)
        lettering('FIRST AID',green,s*1.081,.18,2.20,.18,s)
        # rear vertical tail lens
        box(red,s*.91,2.83,1.48,.18,.06,.64)
        box(orange,s*.91,2.865,1.29,.14,.02,.09)
    # rear door glass, centre split, graphic chevrons
    for s in [-1,1]:box(trim,s*.49,2.823,1.88,.81,.04,.69);box(glass,s*.49,2.85,1.88,.72,.028,.61)
    box(trim,0,2.85,1.48,.026,.03,1.58)
    for i in range(6):
        yy=2.868;z=.89+i*.095
        quad(green if i%2==0 else yellow,[(-.79,yy,z),(-.02,yy,z+.19),(-.02,yy,z+.28),(-.79,yy,z+.09)])
        quad(green if i%2==0 else yellow,[(.02,yy,z+.19),(.79,yy,z),(.79,yy,z+.09),(.02,yy,z+.28)])
    box(plate,0,2.90,.82,.47,.035,.14)
    box(white,0,-2.94,.81,.47,.035,.14)
    # green front bonnet stripe and blue emergency support beacon strip.
    quad(green,[(-.67,-2.69,1.462),(.67,-2.69,1.462),(.67,-2.38,1.541),(-.67,-2.38,1.541)])
    box(dark,0,-1.14,2.52,1.63,.35,.11)
    for s in [-1,1]:
        box(blue,s*.54,-1.14,2.62,.45,.31,.15);box(head,s*.19,-1.14,2.58,.19,.25,.082)
    box(green,0,1.35,2.503,1.4,.80,.035)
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
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=96;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=4
    s.world=bpy.data.worlds.new('Studio');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.70,.78,.91,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.55
    def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
    for label,pos,power,color in [('Key',(-4,-6,9),900,(1,.9,.8)),('Fill',(6,-3,7),600,(.78,.87,1)),('Rim',(0,6,8),800,(.9,1,1))]:
        d=bpy.data.lights.new(label,'AREA');d.energy=power;d.shape='DISK';d.size=6;d.color=color;o=bpy.data.objects.new(label,d);bpy.context.collection.objects.link(o);o.location=pos;aim(o,target)
    d=bpy.data.lights.new('Sun','SUN');d.energy=1.5;d.angle=math.radians(15);o=bpy.data.objects.new('Sun',d);bpy.context.collection.objects.link(o);o.location=(-6,-8,14);aim(o,target)
    cam=bpy.data.cameras.new('Inventory');co=bpy.data.objects.new('Inventory',cam);bpy.context.collection.objects.link(co);co.location=position;aim(co,target);cam.type='ORTHO';cam.ortho_scale=scale;s.camera=co
    s.render.resolution_x=512;s.render.resolution_y=512;s.render.resolution_percentage=100;s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.view_settings.view_transform='AgX'
    png=out/'images'/f'{name}.png';png.parent.mkdir(parents=True,exist_ok=True);s.render.filepath=str(png);bpy.ops.render.render(write_still=True)
bake('medical-tent',tent,9.5,(0,0,1.5),(9,-12,8.1))
bake('medical-crew',crew,2.35,(0,0,.89),(1.3,-6,2.55))
bake('medical-ambulance',ambulance,6.65,(0,0,1.25),(8,-10,5.8))
