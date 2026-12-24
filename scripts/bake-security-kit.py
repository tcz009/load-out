"""Original game scenic props: festival security generic uniforms and fictional
check-in desk/radio transport case. No operational procedures or real-world
access control advice. Run Blender 4.3 background. +Y up, +Z front.
"""
import bpy,math,random
from math import pi,sin,cos
from mathutils import Vector
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parents[1]
out=root/'public/assets/security-kit'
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
    global navy,black,yellow,reflect,skin1,skin2,hair,white,steel,wood,paper,ink,blue,red,case,foam
    navy=mat('Security midnight navy',(.024,.043,.065));black=mat('Rubber and equipment black',(.025,.031,.038))
    yellow=mat('Fluorescent yellow vest',(.88,.89,.055));reflect=mat('Silver reflective tape',(.76,.79,.78),.3,.35)
    skin1=mat('Warm skin',(.66,.43,.29));skin2=mat('Deep skin',(.31,.17,.105));hair=mat('Hair',(.045,.032,.027))
    white=mat('White fictional markings',(.95,.96,.94));steel=mat('Anodised aluminium',(.54,.60,.64),.65,.30)
    wood=mat('Laminate table grey',(.23,.25,.27));paper=mat('Blank clipboard paper',(.85,.87,.83))
    ink=mat('Printed neutral grey',(.18,.20,.21));blue=mat('Generic cyan pass card',(.035,.43,.60));red=mat('Generic amber pass card',(.91,.35,.05))
    case=mat('Flightcase dark phenolic shell',(.06,.075,.085),.15,.50);foam=mat('Protective grey foam',(.085,.097,.11))
def radio(x,y,z,scale=1):
    # Passive inventory scenery only.
    box(black,x,y,z+.08*scale,.08*scale,.048*scale,.16*scale)
    box(wood,x,y-.027*scale,z+.11*scale,.054*scale,.010*scale,.048*scale)
    for k in range(3):box(ink,x,y-.027*scale,z+(.036+.015*k)*scale,.052*scale,.008*scale,.006*scale)
    beam(black,(x+.024*scale,y,z+.16*scale),(x+.024*scale,y,z+.247*scale),.008*scale,8)
    box(steel,x-.021*scale,y,z+.165*scale,.025*scale,.028*scale,.012*scale)
def card(x,y,z,m,theta=0):
    # No real names, QR codes or access data, just harmless coloured scenic passes.
    box(m,x,y,z,.075,.114,.009)
    box(white,x,y+.014,z+.006,.049,.049,.003)
    box(ink,x,y-.027,z+.006,.05,.008,.004)
    for k in range(10):
        a=k*2*pi/10;b=(k+1)*2*pi/10
        beam(black,(x+.058*cos(a),y+.14+.077*sin(a),z+.008),(x+.058*cos(b),y+.14+.077*sin(b),z+.008),.004,5)
def security_crew():
    palette()
    for i,x in enumerate([-.43,.43]):
        skin=skin1 if not i else skin2
        h=1.82 if not i else 1.75;S=h/1.8;z=lambda v:v*S
        for s in [-1,1]:
            lx=x+s*.108
            ball(black,lx,-.055,z(.073),.090,.162,z(.073),16,8)
            box(black,lx,-.045,z(.023),.166,.27,z(.046))
            beam(navy,(lx,.02,z(.14)),(x+s*.12,.015,z(.53)),.079,10,.092)
            beam(navy,(x+s*.12,.015,z(.53)),(x+s*.105,0,z(.94)),.091,10,.103)
            box(case,lx+s*.06,.02,z(.58),.095,.12,.18)
        ball(navy,x,0,z(1.115),.238,.128,z(.273),20,10)
        box(black,x,0,z(.937),.38,.22,.061)
        box(steel,x,-.127,z(.935),.06,.026,.05)
        # vest contour and double reflective stripes
        for s in [-1,1]:
            for yy in [-.135,.135]:
                quad(yellow,[(x+s*.037,yy,z(.99)),(x+s*.184,yy,z(.99)),(x+s*.209,yy,z(1.33)),(x+s*.086,yy,z(1.385))])
                for zz in [1.047,1.138]:
                    quad(reflect,[(x+s*.040,yy*1.013,z(zz)),(x+s*.187,yy*1.013,z(zz)),(x+s*.19,yy*1.013,z(zz+.027)),(x+s*.048,yy*1.013,z(zz+.027))])
        box(black,x,-.149,z(1.28),.285,.025,.091)
        lettering('SECURITY',white,x,-.166,z(1.28),.053)
        box(black,x,.152,z(1.28),.29,.029,.10)
        # neutral professional pose, one carrying a clipboard and the other radio.
        for s in [-1,1]:
            ax=x+s*.23
            ball(navy,ax,0,z(1.315),.092,.095,.113,14,8)
            elbow=(x+s*.30,.015,z(1.075))
            beam(navy,(ax,0,z(1.32)),elbow,.078,10,.069)
            hand=(x+s*(.30 if i==1 else .24),-.075 if s==1 else -.105,z(1.01 if i==0 and s==1 else .865))
            beam(navy,elbow,hand,.061,10,.049);ball(skin,*hand,.054,.047,.065,12,8)
            if i==0 and s==1:
                box(wood,hand[0]-.065,hand[1]-.05,hand[2]-.02,.21,.025,.30)
                box(paper,hand[0]-.065,hand[1]-.068,hand[2]-.02,.176,.009,.246)
                box(steel,hand[0]-.065,hand[1]-.078,hand[2]+.10,.06,.015,.028)
            if i==1 and s==-1:
                radio(hand[0],hand[1]-.054,hand[2]-.12,.73)
        beam(skin,(x,0,z(1.37)),(x,0,z(1.48)),.064,12)
        ball(skin,x,-.006,z(1.60),.104,.098,z(.136),20,12)
        for s in [-1,1]:
            ball(skin,x+s*.101,-.006,z(1.60),.019,.025,.035,10,6)
            ball(hair,x+s*.037,-.098,z(1.63),.011,.005,.008,10,6)
            beam(hair,(x+s*.024,-.095,z(1.65)),(x+s*.054,-.094,z(1.655)),.004,6)
        ball(skin,x,-.105,z(1.598),.018,.024,.023,12,8)
        beam(hair,(x-.021,-.094,z(1.564)),(x+.021,-.094,z(1.566)),.0045,6)
        ball(hair,x,.027,z(1.67),.104,.087,z(.069),14,8)
        ball(navy,x,0,z(1.706),.119,.105,.067,16,8);box(navy,x,-.090,z(1.719),.20,.13,.026)
def desk():
    palette()
    # folding rectangular table, tubular feet and braces
    box(wood,0,0,.832,1.56,.70,.065)
    box(black,0,0,.791,1.55,.69,.043)
    for s in [-1,1]:
        for y in [-.24,.24]:
            beam(steel,(s*.655,y,.04),(s*.60,y,.783),.027,9)
            box(black,s*.655,y,.026,.075,.075,.05)
        beam(steel,(s*.655,-.24,.18),(s*.655,.24,.18),.019,8)
        beam(steel,(s*.655,-.24,.21),(s*.44,-.24,.78),.017,8)
        beam(steel,(s*.655,.24,.21),(s*.44,.24,.78),.017,8)
    # navy skirt keeps signs clear and makes a recognisable checkpoint scene.
    box(navy,0,-.325,.56,1.43,.055,.43)
    box(yellow,0,-.358,.70,1.37,.028,.045)
    box(reflect,0,-.36,.41,1.37,.028,.028)
    lettering('SECURITY',white,0,-.363,.555,.165)
    # clipboard and blank printed neutral strokes, not genuine IDs or access rules.
    box(wood,-.45,-.08,.879,.23,.31,.028);box(paper,-.45,-.08,.895,.204,.276,.006)
    box(steel,-.45,.055,.904,.073,.046,.022)
    for k in range(5):box(ink,-.45,-.03-k*.035,.900,.135,.004,.003)
    beam(black,(-.32,.07,.906),(-.32,-.12,.906),.006,8)
    # open accessories tray with coloured generic cards and lanyards.
    box(case,.18,.05,.878,.45,.42,.03)
    for s in [-1,1]:box(steel,.18+s*.215,.05,.911,.025,.42,.075);box(steel,.18,.05+s*.20,.911,.45,.026,.075)
    card(.05,-.05,.912,blue);card(.25,-.04,.912,red);card(.17,-.08,.926,yellow)
    radio(.62,.12,.869,1)
    # folded hi-vis tabard on rear edge of desk.
    box(yellow,-.06,.24,.889,.34,.16,.039)
    box(reflect,-.06,.23,.913,.33,.035,.006)
def radio_case():
    palette()
    # flightcase base, recessed foam, genuine dimensional edges and ball corners.
    box(case,0,0,.119,.66,.46,.22)
    box(foam,0,0,.235,.59,.39,.032)
    for s in [-1,1]:
        box(steel,s*.325,0,.115,.02,.46,.22)
        box(steel,0,s*.225,.115,.66,.02,.22)
        for t in [-1,1]:
            ball(steel,s*.325,t*.225,.026,.035,.035,.032,12,6)
            ball(steel,s*.325,t*.225,.22,.035,.035,.032,12,6)
    # upright open lid facing front; lined inside and aluminium edge rails.
    box(case,0,.224,.454,.66,.055,.44)
    box(foam,0,.187,.454,.59,.041,.366)
    for s in [-1,1]:
        box(steel,s*.324,.207,.454,.025,.065,.44)
        box(steel,0,.207,.454+s*.218,.66,.065,.022)
        ball(steel,s*.325,.23,.672,.034,.032,.033,12,6)
        box(steel,s*.20,.235,.238,.10,.04,.055)
        box(steel,s*.19,-.241,.161,.080,.033,.095)
        box(black,s*.19,-.263,.16,.038,.023,.055)
    # case insert compartments and miniature radios, not operational access instructions.
    for x in [-.215,-.075,.065]:
        box(case,x,.015,.257,.105,.17,.038)
        radio(x,.035,.268,.89)
    for i,m in enumerate([blue,red,yellow]):
        card(.20,-.10+i*.032,.26+i*.014,m)
    box(foam,.195,.085,.28,.16,.13,.06)
    box(steel,0,-.246,.095,.21,.04,.08);box(black,0,-.278,.10,.145,.045,.044)
    box(black,0,.149,.46,.27,.018,.105);lettering('RADIOS',white,0,.133,.46,.063)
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
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=64;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=4
    s.world=bpy.data.worlds.new('Studio');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.70,.78,.91,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.55
    def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
    for label,pos,power,color in [('Key',(-4,-6,9),900,(1,.9,.8)),('Fill',(6,-3,7),600,(.78,.87,1)),('Rim',(0,6,8),800,(.9,1,1))]:
        d=bpy.data.lights.new(label,'AREA');d.energy=power;d.shape='DISK';d.size=6;d.color=color;o=bpy.data.objects.new(label,d);bpy.context.collection.objects.link(o);o.location=pos;aim(o,target)
    d=bpy.data.lights.new('Sun','SUN');d.energy=1.5;d.angle=math.radians(15);o=bpy.data.objects.new('Sun',d);bpy.context.collection.objects.link(o);o.location=(-6,-8,14);aim(o,target)
    cam=bpy.data.cameras.new('Inventory');co=bpy.data.objects.new('Inventory',cam);bpy.context.collection.objects.link(co);co.location=position;aim(co,target);cam.type='ORTHO';cam.ortho_scale=scale;s.camera=co
    s.render.resolution_x=512;s.render.resolution_y=512;s.render.resolution_percentage=100;s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.view_settings.view_transform='AgX'
    png=out/'images'/f'{name}.png';png.parent.mkdir(parents=True,exist_ok=True);s.render.filepath=str(png);bpy.ops.render.render(write_still=True)
bake('security-crew',security_crew,2.42,(0,0,.92),(1.3,-6,2.5))
bake('security-checkin-desk',desk,2.06,(0,0,.55),(2.8,-4,2.35))
bake('security-radio-case',radio_case,1.08,(0,0,.34),(1.0,-2.2,1.65))
