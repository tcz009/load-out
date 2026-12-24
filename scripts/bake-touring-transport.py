"""Original game props, no manufacturer logos. Rebuild with blender -b -t 3 -P scripts/bake-touring-transport.py."""
import bpy, math, sys, json, importlib.util
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parent.parent
spec=importlib.util.spec_from_file_location('fixture_helpers', ROOT/'scripts/bake-prolight-kit.py')
H=importlib.util.module_from_spec(spec);spec.loader.exec_module(H)
OUT=ROOT/'public/assets/touring-transport'
(OUT/'models').mkdir(parents=True,exist_ok=True);(OUT/'images').mkdir(parents=True,exist_ok=True)
# Small fasteners and shallow trims do not need extra bevel segments.
_original_bevel=H.bevel
def game_bevel(obj,size=.003,segments=2):
 if size>=.012:_original_bevel(obj,size,1)
H.bevel=game_bevel
box,cyl,mesh=H.box,H.cyl,H.mesh
def rounded(name,x,y,z,w,h,d,m,b=.05):return box(name,x,y,z,w,h,d,m,b)
def setup():
 H.reset()
 H.M={k:H.mat(k,*v) for k,v in {
 'paint':('262b33',.55,.31),'trim':('111418',.15,.47),'silver':('abb2bd',.74,.23),'rubber':('17191b',0,.89),
 'window':('1e303b',.57,.12),'glass':('344c5d',.43,.16),'curtain':('292831',.08,.81),
 'white':('f3ecdc',.17,.25,'e9e9ef',.38),'red':('962b22',.2,.29,'ba352d',.32),'amber':('e8a034',.23,.28,'e8a034',.3),
 'steel':('4c5660',.7,.35),'grille':('080b0e',.12,.83),'plate':('e9b944',.15,.66),
 'pavement':('46494b',.03,.89),'marking':('e7b24d',.03,.74),'whitepaint':('e4e1d8',.03,.8),'black':('1c2024',.11,.73),
 }.items()}
def perimeter(w,d,r):
 arr=[]
 # CCW plan around four corner quarter arcs
 for cx,cz,angle in [(w/2-r,d/2-r,0),(-w/2+r,d/2-r,90),(-w/2+r,-d/2+r,180),(w/2-r,-d/2+r,270)]:
  for i in range(5):
   a=math.radians(angle+90*i/4);arr.append((cx+math.cos(a)*r,cz+math.sin(a)*r))
 return arr
def loft(name,levels,m):
 v=[];f=[]
 for y,w,d,r in levels:v.extend([(x,y,z) for x,z in perimeter(w,d,r)])
 n=20
 for j in range(len(levels)-1):
  for i in range(n):f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
 f.extend([tuple(reversed(range(n))),tuple((len(levels)-1)*n+i for i in range(n))])
 return mesh(name,v,f,m,smooth=False)
def wheel(side,z,y=.52,r=.51):
 x=side*1.19
 cyl('Touring tyre',x,y,z,r,.285,'rubber',(1,0,0),36,.026)
 cyl('Machined wheel rim',side*1.345,y,z,.31,.065,'silver',(1,0,0),32,.013)
 cyl('Hub recess',side*1.382,y,z,.232,.021,'steel',(1,0,0),28,.005)
 cyl('Hub centre',side*1.40,y,z,.127,.038,'silver',(1,0,0),24,.009)
 for i in range(10):
  a=math.pi*2*i/10
  cyl('Wheel vent',side*1.40,y+.22*math.sin(a),z+.22*math.cos(a),.041,.012,'grille',(1,0,0),12)
  cyl('Wheel lug',side*1.425,y+.102*math.sin(a),z+.102*math.cos(a),.018,.013,'steel',(1,0,0),8)
def side_skirt(side,axles):
 # Side body shell has actual semicircular wheel openings; black chassis behind.
 zmin,zmax=-6.45,6.45;points=[(zmin,.34)]
 for a in sorted(axles):
  points.append((a-.61,.34))
  for i in range(11):
   angle=math.pi-math.pi*i/10;points.append((a+.59*math.cos(angle),.51+.59*math.sin(angle)))
  points.append((a+.61,.34))
 points.extend([(zmax,.34),(zmax,1.27),(zmin,1.27)])
 x=side*1.235;v=[(x,y,z) for z,y in points]
 mesh('Wheel arch cutout body skirt',v,[tuple(range(len(v)))], 'paint')
 # Thin lower rocker trim away from tyres.
 for a,b in [(-6.43,-4.97),(-2.60,3.80),(5.22,6.43)]:
  box('Lower black rub rail',side*1.242,.42,(a+b)/2,.035,.14,b-a,'trim',.016)
def front_panel(name,y,z,w,h,d,m):
 rounded(name,0,y,z,w,h,d,m,min(.12,h*.15))
def coach(double=False):
 roof=4.13 if double else 3.77;windowTop=roof-.37
 axles=[4.43,-3.38,-4.61]
 rounded('Underframe',0,.61,0,2.00,.50,12.7,'trim',.11)
 # Lower sill and sculpted upper hull with pill-shaped corners.
 loft('Smooth main coach body',[(1.12,2.44,12.90,.26),(1.38,2.50,13.14,.32),(roof-.36,2.50,13.14,.34),(roof-.12,2.36,13.02,.44),(roof,2.18,12.65,.44)],'paint')
 for side in [-1,1]:
  side_skirt(side,axles)
  for z in axles:wheel(side,z)
  # Deep tinted coach glazing, separated pillars and continuous trim.
  if double:
   rows=[(2.00,.69),(3.32,.92)]
  else:rows=[(roof-1.02,1.18)]
  for y,h in rows:
   for i in range(7):
    z=4.24-i*1.50
    # Single-piece executive windows: each panel sits on a dark rubber frame.
    rounded('Rubber glazing gasket',side*1.247,y,z,.055,h+0.085,1.37,'trim',.035)
    rounded('Smoked privacy glazing',side*1.272,y,z,.026,h,1.28,'window',.021)
    # Slim cool highlight on upper window glass and subtle interior curtain strips.
    box('Window top reflection',side*1.288,y+h*.33,z,.009,.036,1.14,'glass',.006)
    for dz in [-.40,.40]:box('Privacy curtain silhouette',side*1.286,y,z+dz,.008,h*.80,.025,'curtain',.002)
  # Individual luggage/band equipment hatches and their recessed locks.
  for j,z in enumerate([2.9,1.25,-.4,-2.05]):
   rounded('Luggage hatch recessed seam',side*1.243,.91,z,.033,.95,1.58,'trim',.025)
   rounded('Luggage bay flush body panel',side*1.266,.91,z,.021,.88,1.49,'paint',.023)
   rounded('Luggage lock inset',side*1.285,1.14,z+.44,.021,.080,.19,'steel',.008)
  # Both sides have access/service doors; passenger entrance at kerb side (UK).
  passenger=side==-1
  z=5.46 if passenger else 5.39
  dh=2.56 if passenger else 2.01
  rounded('Door surround',side*1.250,.44+dh/2,z,.06,dh,1.02,'trim',.047)
  rounded('Body colour door',side*1.285,.46+dh/2,z,.024,dh-.069,.92,'paint',.039)
  rounded('Door glass',side*1.302,2.15 if passenger else 2.04,z,.015,.94 if passenger else .70,.82,'glass',.020)
  box('Door handle',side*1.324,1.42,z-.27,.034,.093,.20,'silver',.011)
  # Slender anodised belt stripe and amber marker lamps.
  for y in [1.47,roof-.35]:box('Coach body belt trim',side*1.26,y,-.25,.026,.042,11.50,'silver',.005)
  for z in [-5.9,-2.3,1.1,4.0]:rounded('Amber side marker',side*1.27,.63,z,.042,.106,.25,'amber',.021)
  for i in range(5):box('Engine cooling vent',side*1.268,1.17+i*.080,-5.73,.034,.033,.91,'grille',.003)
  # Aerodynamic wing mirrors.
  H.rod('Mirror stalk',(side*1.12,2.48,5.95),(side*1.43,2.61,6.24),.048,'trim',12)
  rounded('Mirror housing',side*1.44,2.71,6.28,.19,.39,.25,'paint',.047)
  rounded('Mirror glass',side*1.44,2.71,6.145,.14,.31,.028,'glass',.014)
 # Distinct front, large wraparound windscreen, pillars, front fascia and rear.
 front_panel('Front lower bumper',.63,6.47,2.44,.48,.30,'trim')
 front_panel('Front sculpted body',1.16,6.43,2.35,.67,.27,'paint')
 front_panel('Lower front smoked windscreen',2.41 if not double else 2.04,6.48,2.29,1.33 if not double else .88,.17,'trim')
 front_panel('Windscreen tinted glass',2.43 if not double else 2.06,6.58,2.17,1.22 if not double else .78,.065,'glass')
 if double:
  front_panel('Upper-deck panoramic smoked window',3.37,6.48,2.31,.95,.16,'trim')
  front_panel('Upper-deck panoramic glass',3.37,6.58,2.17,.85,.059,'window')
 # Wipers and split centre pillar.
 box('Windscreen vertical join',0,2.42 if not double else 2.06,6.622,.040,1.20 if not double else .75,.023,'trim',.006)
 for x in [-.52,.52]:
  a=(x-.30,1.90 if not double else 1.70,6.64);b=(x+.20,2.08 if not double else 1.86,6.64)
  H.rod('Wiper blade',a,b,.018,'trim',8)
 for side in [-1,1]:
  x=side*.82
  rounded('Headlight bezel',x,1.05,6.58,.69,.26,.14,'trim',.041)
  rounded('Headlight LED glass',x,1.06,6.658,.56,.17,.028,'white',.021)
  rounded('Lower amber indicator',x,.73,6.627,.45,.107,.033,'amber',.010)
  rounded('Rear tail lamp',side*.98,1.19,-6.57,.37,.67,.13,'trim',.052)
  for y,m in [(1.38,'red'),(1.15,'red'),(.98,'amber')]:rounded('Rear light element',side*.98,y,-6.652,.26,.128,.042,m,.018)
 front_panel('Front grille',.87,6.59,.74,.18,.09,'grille')
 front_panel('Front numberplate',.60,6.65,.46,.11,.025,'whitepaint')
 front_panel('Rear engine hatch',1.39,-6.44,2.19,1.80,.28,'paint')
 front_panel('Rear smoked upper window',roof-.93,-6.49,2.08,.96,.14,'window')
 for j in range(7):front_panel('Rear horizontal ventilation',.67+j*.10,-6.60,1.39,.045,.025,'grille')
 front_panel('Rear registration plate',.59,-6.65,.46,.111,.034,'plate')
 # Roofline vent pods (not an articulated operational vehicle).
 for z in [-4.2,-.8,2.7]:
  rounded('Low-profile roof HVAC pod',0,roof+.025,z,1.47,.12,1.44,'paint',.042)
  for j in range(5):box('Roof pod grille',0,roof+.091,z+(.5-j*.17),1.18,.010,.045,'grille',.003)
def bay():
 # Portable game ground markings; no physical dock duplicated.
 rounded('Modular asphalt loading apron',0,.040,0,3.8,.08,15.8,'pavement',.035)
 for side in [-1,1]:
  x=side*1.75
  box('Continuous side bay line',x,.086,0,.10,.012,15.55,'marking')
  for i in range(10):box('Reflective edge datum',side*1.60,.088,-6.8+i*1.47,.12,.014,.52,'whitepaint')
 for z in [-7.66,7.66]:box('Bay threshold',0,.087,z,3.48,.013,.18,'marking')
 # Clear hashed apron ends; centre remains empty. Yellow visual lane number 01.
 for end in [-1,1]:
  for i in range(7):
   o=box('End chevron stripe',-1.47+i*.49,.090,end*6.75,.11,.012,1.25,'marking',.001)
   o.rotation_euler[2]=end*.48
 # Seven-segment number made as native mesh, no font dependency.
 def digit(num,x,z):
  seg=[(0,.36,.37,.07),(.21,.19,.065,.31),(.21,-.19,.065,.31),(0,-.36,.37,.07),(-.21,-.19,.065,.31),(-.21,.19,.065,.31),(0,0,.37,.07)]
  use=[0,1,2,3,4,5] if num==0 else [1,2]
  for i in use:
   dx,dz,w,d=seg[i];box('Painted loading bay number',x+dx,.092,z+dz,w,.012,d,'whitepaint')
 digit(0,-.30,5.5);digit(1,.32,5.5)
# Render matching product images from exactly exported mesh.
def render(name,objs,mins,maxs):
 scene=bpy.context.scene;center=Vector(tuple((a+b)*.5 for a,b in zip(mins,maxs)));span=max(maxs[i]-mins[i] for i in range(3))
 H.lighting(span);scene.cycles.samples=64;scene.cycles.use_denoising=False
 for key,loc,power,color,sz in [('Key',(-1,-1,2.2),390,(.96,.98,1),1.45),('Fill',(2,-1.5,1.4),320,(.8,.9,1),1.65),('Rim',(1,2,1.6),510,(1,.89,.77),1.35)]:
  H.add_lamp(key,center+Vector(loc)*span,center,power*span*span,color,sz*span)
 data=bpy.data.cameras.new('Product camera');data.type='ORTHO';cam=bpy.data.objects.new('Product camera',data);bpy.context.collection.objects.link(cam)
 direction=Vector((-1.6,-.95,.74 if 'coach' in name or 'deck' in name else 1.8)).normalized();cam.location=center+direction*span*3.6
 cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();scene.camera=cam
 q=cam.rotation_euler.to_quaternion().inverted();points=[q@((o.matrix_world@Vector(v))-center) for o in objs for v in o.bound_box]
 data.ortho_scale=max(max(abs(p.x) for p in points),max(abs(p.y) for p in points))*2/.88
 scene.render.filepath=str(OUT/'images'/f'{name}.png');bpy.ops.render.render(write_still=True)
def run():
 report={}
 for name,make in [('touring-sleeper-coach',lambda:coach(False)),('touring-sleeper-double-deck',lambda:coach(True)),('touring-loading-bay',bay)]:
  setup();make();objs=H.apply_and_join();mins,maxs=H.bounds(objs)
  bpy.ops.object.select_all(action='DESELECT')
  for o in objs:o.select_set(True)
  bpy.ops.export_scene.gltf(filepath=str(OUT/'models'/f'{name}.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=False,export_materials='EXPORT',export_animations=False)
  tris=0
  for o in objs:o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
  report[name]={'bounds':[mins,maxs],'dims':[round(maxs[0]-mins[0],4),round(maxs[2]-mins[2],4),round(maxs[1]-mins[1],4)],'triangles':tris,'materials':len(objs[0].data.materials)}
  print('GEOMETRY',name,report[name],flush=True)
  render(name,objs,mins,maxs)
  (OUT/'geometry.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__':run()
