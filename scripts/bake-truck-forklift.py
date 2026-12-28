"""Original truck-mounted forklift, on the same helpers and studio as the prolight kit.
Run: blender -b -t 3 -P scripts/bake-truck-forklift.py
A three-wheeled machine that hangs on the back of a lorry: two fixed wheels on
the ends of low front legs, one steered wheel in the tail, operator on the left,
engine on the right, and a mast that slides forward between the legs. No maker's
name, badge or livery. Game art only.
Origin: on the ground between the two front wheels. Forks point to +z.
"""
import importlib.util, json, math, tempfile
from pathlib import Path
spec=importlib.util.spec_from_file_location('prolight',Path(__file__).with_name('bake-prolight-kit.py'))
k=importlib.util.module_from_spec(spec);spec.loader.exec_module(k)
bpy,Vector=k.bpy,k.Vector
k.ROOT=Path(tempfile.mkdtemp())
OUT=Path(__file__).resolve().parent.parent/'public/assets/site-service-kit'
(OUT/'models').mkdir(parents=True,exist_ok=True)
k.reset()
k.M=k.M|{'paint':k.mat('Paint','c4512a',.25,.42),'dark':k.mat('Dark frame','20262b',.35,.5),'steel':k.mat('Bright steel','8d989f',.78,.32),
 'rubber':k.mat('Tyre','15181b',0,.88),'seat':k.mat('Seat','2c3036',0,.8),'amber':k.mat('Beacon','ffae2b',.05,.3,'ff9a1c',.7),
 'red':k.mat('Tail lamp','c4262a',.05,.35,'c4262a',.35),'white':k.mat('Reflective white','eceee9',0,.45),'galv':k.mat('Galvanised','9aa5a8',.6,.42)}
def bevel(o,size=.003,segments=2):
 if size<.006:return
 m=o.modifiers.new('Soft edges','BEVEL');m.width=size;m.segments=2 if size>=.03 else 1;m.limit_method='ANGLE'
 m=o.modifiers.new('Weighted shading','WEIGHTED_NORMAL');m.keep_sharp=True;m.weight=70
k.bevel=bevel
_cyl=k.cyl
def cyl(name,x,y,z,r,depth,m='dark',axis=(0,1,0),n=16,b=0):
 o=_cyl(name,x,y,z,r,depth,m,axis,n,b)
 for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
 return o
k.cyl=cyl
def box(x,y,z,w,h,d,m='dark',b=.008):return k.box('b',x,y,z,w,h,d,m,b)
def rod(a,b,r,m='dark',n=8):return k.rod('r',a,b,r,m,n)
groups=[]
def group(name,parent,origin,make):
 """Everything `make` builds becomes one mesh turning about `origin`."""
 k.OBJECTS.clear();make()
 for o in k.OBJECTS:
  bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True)
  for m in tuple(o.modifiers):bpy.ops.object.modifier_apply(modifier=m.name)
  while o.data.uv_layers:o.data.uv_layers.remove(o.data.uv_layers[0])
 bpy.ops.object.select_all(action='DESELECT')
 for o in k.OBJECTS:o.select_set(True)
 bpy.context.view_layer.objects.active=k.OBJECTS[0]
 if len(k.OBJECTS)>1:bpy.ops.object.join()
 o=bpy.context.object;o.name=name;o.data.name=name
 bpy.context.scene.cursor.location=k.pt(*origin);bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
 if parent:w=o.matrix_world.copy();o.parent=parent;o.matrix_parent_inverse.identity();o.matrix_world=w
 groups.append(o);return o
def extrude(profile,x,w,m,b=.02):
 """A side profile [(z,y)...] given thickness across the machine."""
 n=len(profile);v=[(x-w/2,y,z) for z,y in profile]+[(x+w/2,y,z) for z,y in profile]
 f=[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
 o=k.mesh('p',v,f,m);bpy.context.view_layer.objects.active=o;bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT');bevel(o,b);return o

def body():
 # Low front legs, stepped up to the tail frame, wheel carried outboard at the tip.
 for s in (-1,1):
  extrude([(-1.2,.20),(.10,.20),(.16,.26),(.16,.40),(.02,.47),(-1.2,.56)],s*.74,.17,'paint',.02)
  box(s*.74,.52,-.62,.15,.02,.95,'dark',0)                     # grip strip
  cyl('Hub housing',s*.83,.38,0,.12,.1,'dark',(1,0,0),14)
  box(s*.74,.33,.168,.13,.10,.012,'white',0);box(s*.74,.33,.174,.045,.10,.008,'red',0)
  cyl('Leg lamp',s*.74,.44,.10,.04,.05,'white',(0,.35,1),12)
  box(s*.66,.36,-.55,.02,.09,1.2,'steel',0)                    # rail the mast slides along
  # Chain eye the lorry's tie-down hooks to.
  k.ring('Eye',s*.80,.60,-.95,.05,.026,.022,'steel',(1,0,0),12)
 # Tail frame with the arch for the steered wheel.
 box(0,.38,-1.24,1.65,.30,.16,'paint',.025)
 for s in (-1,1):extrude([(-1.2,.24),(-1.2,.66),(-2.02,.66),(-2.14,.55),(-2.14,.34),(-2.0,.24)],s*.52,.62,'paint',.03)
 box(0,.84,-1.75,.5,.12,.72,'paint',.02);box(0,.72,-1.36,.44,.30,.08,'dark')
 box(0,.60,-2.12,.42,.36,.07,'paint',.02)
 # Engine cover on the right, louvres on the outside and the back.
 extrude([(-1.22,.64),(-1.22,1.20),(-1.36,1.30),(-1.92,1.26),(-2.12,1.05),(-2.12,.64)],-.45,.74,'paint',.04)
 for i in range(6):
  box(-.823,.78+i*.065,-1.66,.012,.028,.52,'dark',0)
 for i in range(5):box(-.45,.76+i*.06,-2.124,.52,.026,.014,'dark',0)
 cyl('Exhaust',-.70,1.42,-1.42,.034,.36,'steel');box(-.45,1.305,-1.62,.30,.02,.30,'dark',0)
 # Operator's side: floor, seat, controls and hydraulic tank.
 box(.44,.67,-1.32,.76,.05,.62,'dark',.01);extrude([(-1.62,.66),(-1.62,.92),(-2.08,.92),(-2.12,.66)],.45,.74,'paint',.03)
 box(.40,.96,-1.70,.46,.10,.44,'seat',.03);box(.40,1.26,-1.93,.46,.54,.10,'seat',.035)
 for s in (-1,1):box(.40+s*.25,1.11,-1.74,.05,.05,.30,'seat',.015)
 box(.40,.92,-1.05,.36,.50,.10,'dark',.02);rod((.40,1.14,-1.08),(.40,1.24,-1.22),.026)
 for i in range(3):rod((.10+i*.045,1.08,-1.22),(.10+i*.045,1.28,-1.24),.008,'steel',6);cyl('Knob',.10+i*.045,1.29,-1.24,.017,.035,'dark',n=8)
 box(.145,.86,-1.24,.16,.42,.12,'dark',.015);box(.80,.44,-1.42,.05,.04,.30,'dark',0)
 # Overhead guard: four posts, slats across the top.
 for x in (.10,.78):
  rod((x,.62,-1.10),(x,2.18,-1.24),.028);rod((x,.88,-2.06),(x,2.18,-1.98),.028);rod((x,2.18,-1.24),(x,2.18,-1.98),.028)
 for i in range(7):box(.44,2.19,-1.25-i*.12,.70,.022,.045,'dark',0)
 rod((.10,1.45,-1.13),(.10,1.45,-2.02),.018);cyl('Beacon seat',.68,2.225,-1.92,.055,.03,'dark',n=12)
 # Tail lamps, reflectors and the triangle.
 for s in (-1,1):
  cyl('Tail lamp',s*.70,.50,-2.145,.045,.03,'red',(0,0,1),12);cyl('Indicator',s*.58,.50,-2.145,.036,.03,'amber',(0,0,1),12)
  for i in range(4):box(s*(.33+i*.13),.37,-2.146,.065,.06,.01,'red' if i%2 else 'white',0)
 k.mesh('Triangle',[(-.13,.62,-2.162),(.13,.62,-2.162),(0,.80,-2.162),(-.13,.62,-2.155),(.13,.62,-2.155),(0,.80,-2.155)],[(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],'red')
root=bpy.data.objects.new('TruckForklift',None);bpy.context.collection.objects.link(root)
group('Body',root,(0,0,0),body)
group('Beacon',root,(.68,2.24,-1.92),lambda:cyl('Lens',.68,2.295,-1.92,.045,.11,'amber',n=12))
def steering():
 k.ring('Rim',.40,1.255,-1.235,.155,.130,.026,'dark',(0,.82,-.57),18);cyl('Boss',.40,1.25,-1.23,.034,.03,'dark',(0,.82,-.57),10)
 for a in (0,120,240):
  c,s=math.cos(math.radians(a)),math.sin(math.radians(a));rod((.40,1.25,-1.23),(.40+.14*c,1.25+.14*s*.57,-1.23+.14*s*.82),.009,'dark',6)
group('SteeringWheel',root,(.40,1.25,-1.23),steering)
def wheel(x,z,r,w,nuts=6):
 def make():
  o=cyl('Tyre',x,r,z,r,w,'rubber',(1,0,0),28);bevel(o,.03)
  for i in range(14):
   a=2*math.pi*i/14
   for s in (-1,1):
    c=Vector((x+s*w*.25,r+math.cos(a+s*.11)*(r-.004),z+math.sin(a+s*.11)*(r-.004)));b=box(0,0,0,w*.40,.018,.055,'rubber',0)
    b.rotation_euler=(-(a+s*.11),0,0);b.location=k.pt(*c)
    bpy.context.view_layer.objects.active=b;bpy.ops.object.select_all(action='DESELECT');b.select_set(True);bpy.ops.object.transform_apply()
  for s in (-1,1):
   cyl('Rim',x+s*(w/2-.012),r,z,r*.58,.03,'galv',(1,0,0),20);cyl('Cap',x+s*(w/2+.008),r,z,r*.2,.03,'dark',(1,0,0),12)
   for i in range(nuts):a=2*math.pi*i/nuts;cyl('Nut',x+s*(w/2+.006),r+math.cos(a)*r*.36,z+math.sin(a)*r*.36,.016,.02,'dark',(1,0,0),6)
 return make
group('WheelFrontLeft',root,(.98,.38,0),wheel(.98,0,.38,.26));group('WheelFrontRight',root,(-.98,.38,0),wheel(-.98,0,.38,.26))
def fork_leg():
 cyl('Slew ring',0,.79,-1.75,.17,.05,'steel',n=18);rod((-.185,.76,-1.75),(-.185,.38,-1.75),.04,'dark');rod((.185,.76,-1.75),(.185,.38,-1.75),.04,'dark');box(0,.77,-1.75,.42,.05,.14,'dark')
steer=group('SteerRear',root,(0,0,-1.75),fork_leg)
group('WheelRear',steer,(0,.36,-1.75),wheel(0,-1.75,.36,.27))
# Mast: slides forward on the legs. Outer rails, inner rails that rise half way, carriage.
def outer():
 for s in (-1,1):
  box(s*.33,1.13,-.80,.07,2.02,.15,'dark',.01);box(s*.60,.40,-.84,.12,.14,.34,'dark',.015)
 for y,h in ((.20,.10),(1.10,.07),(2.10,.08)):box(0,y,-.86,.73,h,.06,'dark')
 box(0,.40,-.86,1.24,.11,.10,'dark',.015)
 for s in (-1,1):cyl('Lift ram',s*.22,1.0,-.86,.032,1.6,'steel',n=10)
 for i in range(4):rod((-.10+i*.05,.42,-.92),(-.10+i*.05,2.06,-.90),.011,'dark',6)
reach=group('MastReach',root,(0,0,-.80),outer)
def inner():
 for s in (-1,1):box(s*.255,1.13,-.795,.055,1.96,.11,'steel',.006)
 box(0,2.07,-.80,.52,.06,.08,'steel');box(0,.32,-.80,.50,.07,.05,'steel')
 for s in (-1,1):box(s*.12,1.2,-.735,.025,1.66,.02,'steel',0)
mast=group('MastInner',reach,(0,0,-.80),inner)
def carriage():
 for y in (.20,.56):box(0,y,-.64,1.20,.10,.06,'dark')
 for s in (-1,1):box(s*.255,.38,-.70,.07,.44,.08,'dark')
 for i in range(6):box(-.55+i*.22,.82,-.64,.035,.46,.03,'dark',0)
 box(0,1.05,-.64,1.20,.05,.035,'dark')
lift=group('Carriage',mast,(0,0,-.64),carriage)
FORK=.42;TIP=1.04
def forks():
 for s in (-1,1):
  box(s*FORK,.36,-.585,.13,.62,.045,'steel',.008)
  extrude([(-.605,.045),(-.56,.09),(TIP-.35,.09),(TIP-.02,.066),(TIP,.052),(TIP-.02,.045)],s*FORK,.13,'steel',0)
group('Forks',lift,(0,0,-.585),forks)
def empty(name,parent,at):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);bpy.context.view_layer.update()
 if parent:o.parent=parent;o.matrix_parent_inverse.identity();bpy.context.view_layer.update();o.matrix_world.translation=Vector(k.pt(*at))
 return o
empty('ForkSocket',lift,(0,.09,-.56));empty('SeatPoint',root,(.40,1.02,-1.70))
# What stays on the lorry. Same origin as the machine when it hangs there, on the ground below it.
kit=bpy.data.objects.new('LorryMount',None);bpy.context.collection.objects.link(kit)
HANG=.36;FY=.66   # wheels clear of the road; top of the tines in their pockets
def pockets():
 for s in (-1,1):
  for x in (-.085,.085):box(s*FORK+x,FY-.02,.70,.02,.14,.62,'galv',0)
  for y in (-.095,.045):box(s*FORK,FY+y,.70,.19,.02,.62,'galv',0)
  box(s*FORK,FY+.15,.62,.12,.20,.10,'dark')
 box(0,FY+.10,.86,1.30,.10,.10,'dark');box(0,FY+.10,.46,1.30,.10,.10,'dark')
group('LorryPockets',kit,(0,0,0),pockets)
def chains():
 for s in (-1,1):
  a,b=Vector((s*.94,1.02,.36)),Vector((s*.80,.60+HANG,-.95));n=17
  for i in range(n):
   u=(i+.5)/n;p=a.lerp(b,u);d=(b-a).normalized()
   q=k.ring('Link',0,0,0,.026,.014,.012,'steel',(1,0,0) if i%2 else (0,1,0),8);q.scale=(1,1,1)
   q.location=k.pt(*p)
   bpy.context.view_layer.objects.active=q;bpy.ops.object.select_all(action='DESELECT');q.select_set(True);bpy.ops.object.transform_apply()
  rod(tuple(a),tuple(b),.009,'steel',6);box(*a.lerp(b,.45),.05,.05,.20,'red',0)
group('LorryChains',kit,(0,0,0),chains)
bpy.ops.object.select_all(action='SELECT')
f=OUT/"models/truck-forklift.glb"
bpy.ops.export_scene.gltf(filepath=str(f),export_format='GLB',use_selection=True,export_yup=True,export_apply=False,export_animations=False,export_cameras=False,export_lights=False)
tris=0
for o in groups:o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
print('MODEL',json.dumps({'bytes':f.stat().st_size,'triangles':tris,'draws':sum(len({p.material_index for p in o.data.polygons}) for o in groups)}))
# A studio picture to look at, not shipped.
for o in [kit,*kit.children]:o.hide_render=True
machine=[o for o in groups if o.parent is not kit]
mins,maxs=k.bounds(machine)
(k.ROOT/'images').mkdir()
plain=k.lighting
def light(size):plain(size);c=bpy.context.scene.cycles;c.samples=64;c.use_denoising=True;bpy.context.scene.render.resolution_x=bpy.context.scene.render.resolution_y=360
k.lighting=light;k.OUT=k.ROOT
k.render('truck-forklift',machine,mins,maxs)
print('PICTURE',k.ROOT/'images/truck-forklift.png')
