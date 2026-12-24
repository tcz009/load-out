"""Original stylised game exterior, not a survey. Run Blender 4.3 background.
Sources: Historic England list entry 1272425 and public exterior photograph by
Archer Humphryes (https://www.archerhumphryes.com/cultural/koko).
Current hire brochure updated November 2025: https://hirecms.koko.co.uk/wp-content/uploads/2025/11/KOKO_Hire_2025.pdf
No reference textures are embedded; all visible work is generated geometry.
"""
import bpy, math, os, random
from mathutils import Vector
from pathlib import Path
from collections import defaultdict
from math import pi,sin,cos
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(246)
# Blender Z up, facade looks towards -Y = GLB +Z.
verts=defaultdict(list); faces=defaultdict(list)
materials={}
def mat(name,col,metal=0,rough=.6,emit=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*col,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    if emit:p.inputs['Emission Color'].default_value=(*col,1);p.inputs['Emission Strength'].default_value=emit
    materials[name]=m;return name
cream=mat('Ivory painted stucco',(.72,.69,.62)); stone=mat('Pale moulded stone',(.86,.83,.75)); shade=mat('Recessed stone',(.50,.46,.39))
dark=mat('Black painted steel',(.024,.032,.039),.3,.45); glass=mat('Midnight blue glazing',(.047,.085,.112),.28,.27)
bronze=mat('Aged bronze fittings',(.34,.19,.075),.65,.4); copper=mat('Weathered copper dome',(.24,.145,.11),.61,.43)
rib=mat('Standing seam copper',(.37,.25,.19),.57,.4); roof=mat('Dark lead roof',(.09,.105,.12),.3,.7)
brick=mat('London stock red brick',(.35,.13,.085)); brick2=mat('Warm red brick variation',(.46,.20,.13)); brick3=mat('Dark red brick variation',(.27,.092,.06))
mortar=mat('Weathered brick joints',(.34,.30,.25)); paving=mat('Pavement granite',(.35,.37,.37)); curb=mat('Pavement edge',(.53,.53,.50))
leaf=mat("Terrace planting",(.075,.19,.085)); planter=mat("Terrace planters",(.20,.10,.055)); sign=mat('KOKO lettering champagne',(.94,.76,.55),.45,.35,.18); warm=mat('Lobby amber glow',(.87,.35,.085),.2,.48,.6)
def mesh(m,v,f):
    start=len(verts[m]);verts[m].extend(v);faces[m].extend([tuple(start+i for i in p) for p in f])
def box(m,x,y,z,w,d,h):
    X=w/2;Y=d/2;Z=h/2
    mesh(m,[(x+a*X,y+b*Y,z+c*Z) for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def extrude(m,points,y,depth): # polygon in x/z plane (points CCW when seen from front)
    n=len(points);v=[(a,Y,b) for Y in (y-depth/2,y+depth/2) for a,b in points];f=[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)];mesh(m,v,f)
def arch(m,x,y,z,w,h,d): # z base, rounded head
    r=w/2;spring=z+h-r;points=[(x-r,z),(x+r,z)]+[(x+r*cos(a*pi/16),spring+r*sin(a*pi/16)) for a in range(17)]
    extrude(m,points,y,d)
def tube(m,points,r=.055,n=8):
    # straight segments are cheap; cross-section oriented to each tangent.
    for a,b in zip(points,points[1:]):
        a,b=Vector(a),Vector(b); direction=(b-a).normalized(); u=direction.cross(Vector((0,1,0)))
        if u.length<.01:u=direction.cross(Vector((1,0,0)))
        u.normalize();v=direction.cross(u)
        vs=[tuple(p+r*(u*cos(2*pi*i/n)+v*sin(2*pi*i/n))) for p in [a,b] for i in range(n)]
        fs=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        mesh(m,vs,fs)
def cylinder(m,x,y,z,r,h,n=24):
    vs=[(x+r*cos(2*pi*i/n),y+r*sin(2*pi*i/n),zz) for zz in (z,z+h) for i in range(n)]
    fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh(m,vs,fs)
def lathe(m,x,y,profile,n=48,yscale=1):
    vs=[(x+r*cos(2*pi*i/n),y+r*sin(2*pi*i/n)*yscale,z) for r,z in profile for i in range(n)]
    fs=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(profile)-1) for i in range(n)]
    mesh(m,vs,fs)
def ledge(x,y,z,w,d):
    for dz,W,D,H in [(-.12,w,d,.24),(.07,w+.12,d+.14,.15),(.19,w+.28,d+.28,.09)]:box(stone,x,y,z+dz,W,D,H)
def arch_frame(x,y,z,w,h,th=.19):
    r=w/2;spring=z+h-r
    for a in [-1,1]:box(stone,x+a*(r+th/2),y,z+(h-r)/2,th,.25,h-r)
    for i in range(16):
        a=i*pi/16;b=(i+1)*pi/16
        poly=[(x+r*cos(a),spring+r*sin(a)),(x+(r+th)*cos(a),spring+(r+th)*sin(a)),(x+(r+th)*cos(b),spring+(r+th)*sin(b)),(x+r*cos(b),spring+r*sin(b))]
        extrude(stone,poly,y,.24)
    box(stone,x,y-.03,z+h+th/2,.27,.30,.35)
def window(x,y,z,w,h,rounded=True):
    if rounded:arch(shade,x,y,z,w+.2,h+.15,.16);arch(glass,x,y-.10,z+.06,w,h-.08,.14);arch_frame(x,y-.15,z,w,h,.14)
    else:
        box(shade,x,y,z+h/2,w+.26,.15,h+.28);box(glass,x,y-.13,z+h/2,w,.13,h)
        for a in [-1,1]:box(stone,x+a*(w/2+.07),y-.16,z+h/2,.15,.2,h+.28)
        for b in [z-.08,z+h+.07]:box(stone,x,y-.16,b,w+.30,.2,.15)
    box(stone,x,y-.22,z-.13,w+.45,.5,.18);box(dark,x,y-.23,z+h*.47,.055,.1,h*.89)
    box(dark,x,y-.23,z+h*.56,w*.97,.1,.07)
def oculus(x,y,z,r=.52):
    # circular window ring geometry in facade plane
    N=28; coords=[(x+r*cos(i*2*pi/N),z+r*sin(i*2*pi/N)) for i in range(N)]
    extrude(glass,coords,y,.15)
    for i in range(N):
        a=i*2*pi/N;b=(i+1)*2*pi/N
        extrude(stone,[(x+r*cos(a),z+r*sin(a)),(x+(r+.15)*cos(a),z+(r+.15)*sin(a)),(x+(r+.15)*cos(b),z+(r+.15)*sin(b)),(x+r*cos(b),z+r*sin(b))],y-.12,.20)
    box(stone,x,y-.18,z+r+.19,.22,.28,.24)
def column(x,y,z,h,r=.39):
    box(stone,x,y,z+.12,r*2.6,r*2.6,.24)
    lathe(stone,x,y,[(r*1.25,z+.24),(r*1.25,z+.35),(r*1.02,z+.42),(r*.96,z+.54),(r*.88,z+h-.65),(r*1.04,z+h-.49),(r*1.18,z+h-.38)],24)
    # faint fluting and characteristic two Ionic scrolls on face
    for i in range(8):
        a=(i+0.5)*pi/8+pi
        tube(shade,[(x+r*.91*cos(a),y+r*.91*sin(a),z+.63),(x+r*.84*cos(a),y+r*.84*sin(a),z+h-.71)],.024,4)
    box(stone,x,y,z+h-.26,r*2.8,r*2.3,.45)
    for s in [-1,1]:
        cx=x+s*r*.78;cz=z+h-.35
        points=[(cx+(.19*(1-i/34))*cos(i*pi/10),y-r*1.24,cz+(.19*(1-i/34))*sin(i*pi/10)) for i in range(31)]
        tube(shade,points,.047,6)
        cylinder(stone,cx,y,z+h-.49,.20,.23,12)
    box(stone,x,y,z+h-.025,r*3.0,r*2.5,.16)
# Base slab, paving joints, dark skirting
box(paving,0,0,.1,22,17.0,.2)
box(curb,0,-8.45,.17,22,.19,.30)
for i in range(-10,11):
    box(curb,i,-8.06,.207,.022,.8,.012)
for yy in [-7.25,-7.8]:box(shade,0,yy,.207,21.8,.018,.014)
# Massing; proper side return and differing roof levels.
box(mortar,0,1.25,8.1,19.6,13.0,15.8);box(roof,0,1.3,16.1,19.85,13.15,.35)
for s in [-1,1]:
    for row in range(34):
        zz=.42+row*.45
        for k in range(23):
            yy=-4.65+k*.52+(row%2)*.26
            if yy>7.4:continue
            xx=s*9.872
            v=[(xx,yy-.25,zz-.21),(xx,yy+.25,zz-.21),(xx,yy+.25,zz+.21),(xx,yy-.25,zz+.21)]
            mesh(random.choice([brick,brick,brick,brick2,brick3]),v,[(0,1,2,3) if s>0 else (3,2,1,0)])
    box(cream,s*9.93,-4.25,8,0.22,2.0,15.65)
    for zz in [4.9,8.5,12.1,15.75]:box(stone,s*10,-4.25,zz,.45,2.3,.24)
    for yy in [-2.8,.4,3.6,6.7]:
        for zz in [3,7.0,10.7,13.8]:
            box(stone,s*9.9,yy,zz,.18,1.55,1.95)
            box(glass,s*10.015,yy,zz,.16,1.28,1.67)
            box(dark,s*10.12,yy,zz,.11,.065,1.67)
            box(stone,s*10.12,yy,zz-.92,.42,1.70,.18)
# Front: recessed centre and projecting outer bays.
box(cream,0,-5.14,8.05,12.8,.60,15.7)
for s in [-1,1]:
    box(cream,s*8.08,-5.40,7.95,3.65,1.20,15.5)
    box(stone,s*9.78,-5.55,7.9,.46,.7,15.45)
    for zz in [4.95,8.55,12.02,15.35]:ledge(s*8.08,-5.52,zz,3.75,1.14)
# project foyer
box(cream,0,-5.85,2.42,20.2,1.1,4.30)
box(shade,0,-6.10,.42,20.3,.65,.55)
for i,x in enumerate([-8,-4,0,4,8]):
    arch(glass if i in [1,2,3] else shade,x,-6.45,.5,2.8,3.25,.17)
    arch_frame(x,-6.55,.5,2.8,3.25,.20)
    if i in [1,2,3]:
        for s in [-1,1]:
            box(dark,x+s*.64,-6.63,1.53,1.20,.18,2.02)
            box(glass,x+s*.64,-6.75,1.85,.94,.12,1.1)
            box(bronze,x+s*.15,-6.83,1.41,.055,.08,.42)
            for dz in [1.0,2.45]:box(bronze,x+s*.64,-6.85,dz,.99,.06,.045)
        box(warm,x,-6.73,2.64,1.6,.06,.08)
    elif i==4:
        box(dark,x,-6.7,1.92,1.48,.19,2.0)
        box(warm,x,-6.82,1.92,1.17,.08,.13)
for x in [-10,-6,-2,2,6,10]:
    box(stone,x,-6.22,2.4,.58,.65,4.25);box(stone,x,-6.22,4.35,.82,.77,.28)
ledge(0,-5.89,4.82,20.5,1.65)
# black entrance canopy with slim frame and underside trim
box(dark,0,-6.91,4.13,13.1,1.45,.20);box(dark,0,-7.67,4.14,13.2,.18,.32)
for x in [-6.35,-2.02,2.02,6.35]:
    tube(dark,[(x,-6.43,4.88),(x,-7.48,4.22)],.045,6)
for x in [-4,0,4]:box(warm,x,-7.04,4.016,.2,.45,.03)
# balcony iron rail across foyer roof
for x in [i*.52 for i in range(-19,20)]:box(dark,x,-6.48,5.12,.045,.06,.68)
for zz in [4.86,5.42]:box(dark,0,-6.48,zz,20.0,.07,.07)
# Terrace planters, rendered low-poly sculptural geometry with splayed fronds.
for x in [-5.15,5.15]:
    lathe(planter,x,-6.0,[(.46,5.0),(.52,5.58),(.58,5.61),(.58,5.69)],16)
    cylinder(planter,x,-6.0,5.63,.13,1.20,12)
    for a in range(9):
        t=a*2*pi/9
        for i in range(5):
            l=(i+.5)/5
            cx=x+cos(t)*l*.92;cy=-6.0+sin(t)*l*.92;cz=6.75+.36*sin(pi*l)
            # each compound frond is formed of broad folded leaflets
            u=Vector((-sin(t)*.10,cos(t)*.10,0));c=Vector((cx,cy,cz))
            p0=c-Vector((cos(t)*.16,sin(t)*.16,.04));p1=c+u;p2=c+Vector((cos(t)*.22,sin(t)*.22,-.08));p3=c-u
            mesh(leaf,[tuple(p0),tuple(p1),tuple(p2),tuple(p3),tuple(c+Vector((0,0,.06)))],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)])
# First upper storey: broad arches, side arches blocked.
for x in [-4,0,4]:window(x,-5.53,5.22,2.20,2.90,True)
for x in [-8,8]:arch(shade,x,-6.04,5.26,1.95,2.65,.12);arch_frame(x,-6.19,5.26,1.95,2.65,.15);arch(cream,x,-6.23,5.31,1.62,2.35,.08)
ledge(0,-5.40,8.62,12.95,1.28)
# Colonnade spans square headed and paired round arched levels.
for x in [-4,0,4]:
    for k in [-.62,.62]:
        window(x+k,-5.54,9.04,1.03,1.80,False)
        window(x+k,-5.54,12.13,1.01,2.28,True)
for x in [-8,8]:
    window(x,-6.06,9.06,1.18,1.77,False);oculus(x,-6.06,13.54,.57)
for x in [-6,-2,2,6]:
    column(x,-5.89,8.67,6.49,.40)
# Upper central entablature and dentils
for z,w,d,h in [(15.15,13.3,1.2,.33),(15.51,13.65,1.42,.30),(15.88,14.0,1.64,.27)]:
    box(stone,0,-5.55,z,w,d,h)
for i in range(29):box(stone,-6.8+i*.485,-6.06,15.67,.20,.27,.23)
# paired ogee crowns, arch relief and keystones. Rendered curves are geometry, not texture.
for cx in [-3.6,3.6]:
    span=6.6
    points=[(cx-span/2,15.89),(cx+span/2,15.89)]
    # curved rise is higher in inner half resembling historic twin curved pediments
    curve=[(cx+span/2-i*span/32,15.99+1.02*sin(pi*i/32)**1.15) for i in range(33)]
    extrude(cream,points+curve,-5.45,.78)
    tube(stone,[(a,-5.97,b+.06) for a,b in reversed(curve)],.12,8)
    tube(stone,[(a,-6.05,b-.18) for a,b in reversed(curve)],.07,6)
    box(stone,cx,-6.0,16.66,.35,.25,.40)
for x in [-6.85,6.85]:box(stone,x,-5.5,16.43,.56,1.1,1.0)
# Dome sits just behind facade; ribbed, copper patina not a generic sphere.
domeY=-1.92; domeBase=15.95;R=3.65
cylinder(stone,0,domeY,15.86,3.83,.75,48)
profile=[(R*cos(pi*i/28),domeBase+.6+3.82*sin(pi*i/28)) for i in range(15)]
lathe(copper,0,domeY,profile,64,1)
for k in range(16):
    theta=2*pi*k/16
    tube(rib,[(r*cos(theta),domeY+r*sin(theta),z+.03) for r,z in profile[:-1]],.058,5)
for z,r in [(20.34,.80),(20.66,.58),(21.70,.85),(21.88,.72)]:
    cylinder(stone,0,domeY,z,r,.22,24)
cylinder(cream,0,domeY,20.52,.52,1.28,24)
for a in range(8):
    t=2*pi*a/8
    cylinder(stone,.53*cos(t),domeY+.53*sin(t),20.67,.09,.95,12)
lathe(copper,0,domeY,[(.88,21.92),(.72,22.12),(.47,22.30),(.15,22.42),(.0,22.45)],24)
cylinder(bronze,0,domeY,22.42,.075,.31,12)
# signage black inset fascia and original plain KOKO letter geometry.
box(dark,0,-6.19,10.05,5.3,.32,1.32)
box(bronze,0,-6.365,10.05,5.40,.07,1.38)
box(dark,0,-6.42,10.05,5.21,.10,1.18)
# actual editable geometry lettering, converted and joined by same material
bpy.ops.object.text_add(location=(0,-6.49,10.04),rotation=(pi/2,0,0))
label=bpy.context.object;label.data.body="KOKO";label.data.align_x='CENTER';label.data.align_y='CENTER';label.data.size=1.20;label.data.extrude=.045;label.data.bevel_depth=.018
label.data.materials.append(materials[sign]);bpy.ops.object.convert(target='MESH')
label.name='KOKO marquee'
# Original meshes, merged by material to avoid hundreds of draw calls.
for name in verts:
    data=bpy.data.meshes.new(name);data.from_pydata(verts[name],[],faces[name]);data.update()
    obj=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(obj);obj.data.materials.append(materials[name])
# export original asset, no staging camera/light mesh included
out=root/'public/assets/models/venues/koko-exterior.glb';out.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',export_yup=True,export_materials='EXPORT')
print('TRIANGLES',sum(len(p.vertices)-2 for o in bpy.context.scene.objects if o.type=='MESH' for p in o.data.polygons),'DRAW OBJECTS',sum(o.type=='MESH' for o in bpy.context.scene.objects))
# Render a transparent inventory portrait of the same geometry.
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=128;s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=4
s.world=bpy.data.worlds.new('Studio world');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.53,.62,.78,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.45
def aim(obj,target):obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
def area(name,pos,energy,size,color):
    d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.shape='DISK';d.size=size;d.color=color;o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=pos;aim(o,(0,-3,10))
area('Key',(-14,-19,26),2350,13,(1,.86,.72));area('Fill',(14,-12,19),1750,16,(.72,.85,1));area('Rim',(0,14,28),2400,16,(.9,1,1))
d=bpy.data.lights.new('Sun','SUN');d.energy=2.0;d.angle=math.radians(12);o=bpy.data.objects.new('Sun',d);bpy.context.collection.objects.link(o);o.location=(-12,-18,27);aim(o,(0,0,5))
cam=bpy.data.cameras.new('Inventory');co=bpy.data.objects.new('Inventory',cam);bpy.context.collection.objects.link(co);co.location=(20,-50,24);aim(co,(0,-.8,10.5));cam.type='ORTHO';cam.ortho_scale=30;s.camera=co
s.render.resolution_x=512;s.render.resolution_y=512;s.render.resolution_percentage=100;s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
s.view_settings.view_transform='AgX'
png=root/'public/assets/venue-previews/koko-exterior.png';png.parent.mkdir(parents=True,exist_ok=True);s.render.filepath=str(png);bpy.ops.render.render(write_still=True)
