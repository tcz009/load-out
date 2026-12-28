"""Original Pyro Crew kit, on the same helpers and studio as the prolight kit.
Run: blender -b -t 3 -P scripts/bake-pyro-kit.py [-- prolight-flame-unit]
Shapes follow Tommy's description only: compact black units on wheeled carriers
and lights ready made up on dollies. Props for a game; nothing here works.
Pieces roll toward +z and are held by the handle at -z.
"""
import importlib.util, math, sys, tempfile
from pathlib import Path
spec=importlib.util.spec_from_file_location('prolight',Path(__file__).with_name('bake-prolight-kit.py'))
k=importlib.util.module_from_spec(spec);spec.loader.exec_module(k)
k.ROOT=Path(tempfile.mkdtemp())
base=k.setup_materials
def materials():
 m=base()
 m.update(shell=k.mat('Satin black shell','1b2026',.35,.36),yellow=k.mat('Hazard yellow','f2b90f',.05,.5),
  red2=k.mat('Extinguisher red','b8141c',.25,.28),paper=k.mat('White label','e9ecef',0,.6),
  heat=k.mat('Heat-tinted steel','6b5f63',.85,.3),face=k.mat('Dark lens','20303f',.3,.08,'9fc8ff',.55))
 return m
k.setup_materials=materials
# Twenty-seven of these stand on site at once, so spend triangles only where they show.
def bevel(o,size=.003,segments=2):
 if size<.0045:return
 mod=o.modifiers.new('Soft edges','BEVEL');mod.width=size;mod.segments=2 if size>=.012 else 1;mod.limit_method='ANGLE'
 mod=o.modifiers.new('Weighted shading','WEIGHTED_NORMAL');mod.keep_sharp=True;mod.weight=70
k.bevel=bevel
sides=lambda r,n:min(n,6 if r<.0075 else 9 if r<.015 else 12 if r<.03 else 16 if r<.05 else 24)
plain_cyl,plain_ring,plain_join,plain_light=k.cyl,k.ring,k.apply_and_join,k.lighting
def cyl(name,x,y,z,r,depth,m='case',axis=(0,1,0),n=24,b=.001):
 o=plain_cyl(name,x,y,z,r,depth,m,axis,sides(r,n),b)
 for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
 return o
def ring(name,x,y,z,r,inner,depth,m='edge',axis=(0,0,1),n=28):return plain_ring(name,x,y,z,r,inner,depth,m,axis,sides(r,n))
def join():
 # Flat colours throughout: no picture is mapped on, so no map is shipped.
 for o in k.OBJECTS:
  while o.data.uv_layers:o.data.uv_layers.remove(o.data.uv_layers[0])
 return plain_join()
def light(size):plain_light(size);c=k.bpy.context.scene.cycles;c.samples=160;c.use_denoising=True
k.cyl,k.ring,k.apply_and_join,k.lighting=cyl,ring,join,light
box,rod=k.box,k.rod

def castor(x,z,r,brake=False):
 y=r
 cyl('Tyre',x,y,z,r,r*.62,'rubber',(1,0,0),22,.004)
 cyl('Hub',x,y,z,r*.55,r*.66,'edge',(1,0,0),16,.001)
 for s in (-1,1):box('Fork',x+s*r*.45,y+r*.45,z-.004,r*.12,r*1.25,r*.6,'steel',.002)
 box('Swivel plate',x,r*2+.008,z,r*1.7,.008,r*1.7,'steel',.002);cyl('Swivel',x,r*2,z,r*.5,.014,'edge',n=16)
 if brake:box('Brake pedal',x,y+r*.72,z-r*1.15,r*.8,.008,r*.7,'red',.002)

def tube(points,r,m='bright'):
 for a,b in zip(points,points[1:]):rod('Tube',a,b,r,m,12)
 for p in points[1:-1]:
  k.bpy.ops.mesh.primitive_uv_sphere_add(segments=9,ring_count=5,radius=r*1.02,location=k.pt(*p));o=k.bpy.context.object;k.assign(o,m)
  for f in o.data.polygons:f.use_smooth=True

def flame():
 for x in (-.165,.165):
  for z in (-.165,.165):castor(x,z,.044,z<0)
 box('Carrier plate',0,.112,0,.43,.018,.43,'steel',.006)
 for z in (-.206,.206):box('Carrier lip',0,.128,z,.43,.03,.012,'edge',.003)
 for x in (-.209,.209):box('Carrier lip',x,.128,0,.012,.03,.43,'edge',.003)
 # Push handle, braced back to the carrier.
 tube([(-.13,.12,-.205),(-.13,.70,-.225),(-.13,.94,-.27),(.13,.94,-.27),(.13,.70,-.225),(.13,.12,-.205)],.0125)
 cyl('Grip',0,.94,-.27,.0175,.19,'rubber',(1,0,0),16,.003);rod('Cross brace',(-.13,.56,-.22),(.13,.56,-.22),.009,'bright')
 # Unit: base tray, body with proud corner posts, sloped hood.
 box('Unit tray',0,.142,.02,.37,.04,.35,'black',.008)
 box('Unit body',0,.285,.02,.345,.25,.325,'shell',.016)
 for x in (-.166,.166):
  for z in (-.137,.177):box('Corner post',x,.285,z,.026,.262,.026,'edge',.007)
 box('Hood',0,.425,.02,.36,.035,.34,'black',.012)
 box('Heat deck',0,.449,.02,.27,.016,.25,'heat',.005)
 for i in range(5):
  for s in (-1,1):box('Deck slot',s*.105,.458,-.055+i*.0375,.04,.003,.011,'black',0)
 cyl('Collar base',0,.468,.02,.076,.026,'heat',n=30,b=.003);ring('Collar',0,.505,.02,.062,.046,.06,'heat',(0,1,0),30);ring('Collar rim',0,.533,.02,.069,.046,.010,'edge',(0,1,0),30)
 cyl('Throat',0,.500,.02,.045,.004,'black',n=24,b=0);cyl('Outlet',0,.512,.02,.013,.03,'edge',n=14)
 for a in range(6):
  t=a*math.pi/3;cyl('Collar bolt',.069*math.cos(t),.484,.02+.069*math.sin(t),.006,.007,'bright',n=6,b=.0005)
 # Hazard band all the way round, broken up by dark slashes.
 for z in (-.144,.184):
  box('Hazard band',0,.39,z,.30,.026,.004,'yellow',0)
  for i in range(7):
   o=box('Slash',-.126+i*.042,.39,z+(.0025 if z>0 else -.0025),.015,.0262,.002,'black',0)
 # Front plate: display, keys, round sockets. Cosmetic only.
 box('Front plate',0,.262,.185,.24,.13,.008,'steel',.004);k.screws(0,.262,.19,.108,.053)
 box('Display',-.045,.29,.190,.10,.042,.005,'black',.002);box('Display glow',-.045,.29,.193,.082,.026,.002,'green',0)
 for i in range(4):cyl('Key',.032+i*.022,.29,.191,.007,.006,'edge',(0,0,1),12,.001)
 for i in range(4):
  x=-.081+i*.054;ring('Socket',x,.233,.192,.018,.013,.012,'edge',(0,0,1),20);cyl('Socket face',x,.233,.190,.013,.004,'black',(0,0,1),16,0)
 cyl('Status lamp',.104,.318,.190,.006,.008,'amber',(0,0,1),12,.001)
 # Recessed sides with carry handles and vents.
 for s in (-1,1):
  box('Side recess',s*.1735,.30,.02,.004,.13,.19,'black',.002)
  tube([(s*.174,.335,-.045),(s*.205,.335,-.045),(s*.205,.335,.085),(s*.174,.335,.085)],.0085,'bright')
  for i in range(5):box('Side vent',s*.1762,.262-.0135*i+.02,.02,.002,.005,.14,'steel',0)
 for x in (-.10,.10):
  box('Toggle latch',x,.408,.194,.03,.045,.012,'edge',.003)
 rod('Strap',(-.19,.155,-.10),(.19,.155,-.10),.004,'black')

def head(x,z,aim,lens):
 """One moving light, sat on the dolly bed: base, yoke, tilted barrel."""
 box('Light base',x,.245,z,.235,.10,.225,'shell',.018);box('Base plinth',x,.19,z,.245,.022,.235,'black',.006)
 box('Base display',x,.25,z+.114,.09,.035,.004,'green',0);box('Base bezel',x,.25,z+.1125,.115,.055,.003,'black',0)
 for s in (-1,1):box('Base handle',x+s*.121,.262,z,.012,.02,.12,'rubber',.004)
 cyl('Pan bearing',x,.302,z,.07,.018,'edge',n=26,b=.002);box('Yoke bar',x,.325,z,.225,.032,.085,'shell',.012)
 for s in (-1,1):
  box('Yoke arm',x+s*.103,.42,z,.03,.2,.082,'shell',.013);cyl('Tilt cap',x+s*.119,.462,z,.034,.010,'edge',(1,0,0),22,.002)
 d=k.Vector((0,math.cos(aim),math.sin(aim)));c=k.Vector((x,.468,z));at=lambda t:tuple(c+d*t)
 cyl('Barrel',*at(-.015),.079,.17,'shell',tuple(d),30,.014);cyl('Barrel nose',*at(.085),.086,.055,'black',tuple(d),30,.006);ring('Lens rim',*at(.114),.084,.066,.012,'edge',tuple(d),30)
 cyl('Lens',*at(.108),.067,.006,lens,tuple(d),28,0);cyl('Lens core',*at(.112),.026,.004,'white',tuple(d),18,0)
 for t in (-.075,-.055,-.035):ring('Cooling fin',*at(t),.084,.076,.007,'black',tuple(d),30)

def dolly():
 for x in (-.33,.33):
  for z in (-.37,.37):castor(x,z,.058,z<0)
 # Steel bed with a ply deck let into it.
 for z in (-.44,.44):box('Bed rail',0,.148,z,.82,.045,.04,'steel',.006)
 for x in (-.39,.39):box('Bed rail',x,.148,0,.04,.045,.92,'steel',.006)
 box('Ply deck',0,.166,0,.75,.022,.85,'black',.003);box('Middle bearer',0,.146,0,.74,.03,.05,'steel',.004)
 # Rail frame round the lights and the push handle.
 for x in (-.36,.36):
  tube([(x,.17,.43),(x,.56,.43),(x,.56,-.455)],.017);rod('Handle upright',(x,.17,-.455),(x,.98,-.49),.0185,'bright',14)
  rod('Low rail',(x,.36,.43),(x,.36,-.46),.012,'bright',10)
 rod('Front rail',(-.36,.56,.43),(.36,.56,.43),.017,'bright',12);rod('Back rail',(-.36,.56,-.472),(.36,.56,-.472),.014,'bright',12)
 rod('Push handle',(-.375,.98,-.49),(.375,.98,-.49),.0185,'bright',14)
 for s in (-1,1):cyl('Grip',s*.2,.98,-.49,.024,.2,'rubber',(1,0,0),18,.004)
 head(-.19,.235,.10,'face');head(.19,.235,.10,'blue');head(-.19,-.21,-.10,'blue');head(.19,-.21,-.10,'face')
 # Everything ready plugged: a small box in the middle and its leads.
 box('Power box',0,.215,.012,.15,.075,.13,'case',.009);box('Box lid',0,.256,.012,.155,.010,.135,'edge',.004)
 for i,(sx,sz) in enumerate(((-1,1),(1,1),(-1,-1),(1,-1))):
  a=(sx*.05,.205,.012+sz*.066);b=(sx*.075,.186,.012+sz*.085);c=(sx*.12,.186,sz*.10+.01);tube([a,b,c],.008,'black')
  cyl('Plug',a[0],a[1],a[2]+sz*.002,.013,.018,'yellow' if i%2 else 'blue',(0,0,1),14,.002)
 for x in (-.28,.28):box('Strap ratchet',x,.19,.452,.05,.03,.02,'amber' if x<0 else 'yellow',.004)

def extinguisher():
 cyl('Foot ring',0,.012,0,.079,.024,'black',n=32,b=.005)
 cyl('Bottle',0,.225,0,.075,.40,'red2',n=36,b=.030)
 k.bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=8,radius=.074,location=k.pt(0,.40,0));o=k.bpy.context.object;o.scale=(1,1,.62);k.bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);k.assign(o,'red2')
 for f in o.data.polygons:f.use_smooth=True
 cyl('Neck',0,.452,0,.024,.034,'bright',n=20,b=.003);cyl('Valve',0,.482,0,.021,.036,'black',n=18,b=.003);box('Valve block',0,.488,.012,.032,.03,.06,'black',.006)
 rod('Carry handle',(0,.503,-.005),(0,.512,-.098),.0085,'black',12);rod('Top lever',(0,.516,.01),(0,.548,-.088),.0085,'black',12);cyl('Pin',.022,.508,-.012,.0035,.03,'bright',(1,0,0),10,0);ring('Pin ring',.043,.508,-.012,.014,.011,.003,'bright',(1,0,0),18)
 cyl('Gauge',0,.486,.047,.0165,.010,'bright',(0,0,1),20,.002);cyl('Gauge face',0,.486,.0525,.013,.002,'green',(0,0,1),18,0)
 tube([(.018,.482,0),(.062,.488,.012),(.094,.452,.02),(.100,.37,.024),(.094,.25,.026),(.088,.18,.026)],.0085,'rubber')
 cyl('Nozzle',.086,.145,.026,.0125,.075,'black',n=14,b=.002);ring('Hose clip',.0,.20,0,.0775,.0735,.016,'black',(0,1,0),36);box('Clip',.083,.20,.024,.018,.016,.03,'black',.003)
 # Labels sit just proud of the paint as curved plates.
 def label(y,h,r,span,m):
  n=12;v=[];f=[]
  for i in range(n+1):
   a=(i/n-.5)*span
   for yy in (y-h/2,y+h/2):v.append((r*math.sin(a),yy,r*math.cos(a)))
  for i in range(n):f.append((2*i,2*i+2,2*i+3,2*i+1))
  k.mesh('Label',v,f,m,smooth=True)
 label(.27,.13,.0757,1.7,'paper');label(.315,.026,.0761,1.7,'black');label(.262,.030,.0761,.55,'red');label(.228,.008,.0761,1.2,'steel');label(.216,.005,.0761,1.0,'steel')

k.NAMES=['prolight-flame-unit','prolight-lighting-dolly','prolight-crew-extinguisher'];k.BUILDERS=[flame,dolly,extinguisher]
k.run()
