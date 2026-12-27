"""Original fictional, low-poly game props.
Run: blender -b -t 3 -P scripts/bake-prolight-kit.py
Everything built from native mesh geometry; no vendor artwork or third-party assets.
Game coordinates x width, y up, z front, converted to Blender x,-z,y.
"""
import bpy, math, os, random, sys, json
from mathutils import Vector
from pathlib import Path
from collections import defaultdict

ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'public/assets/prolight-kit'
(OUT/'models').mkdir(parents=True,exist_ok=True)
(OUT/'images').mkdir(parents=True,exist_ok=True)
NAMES=['prolight-mirror-ball','prolight-pinspot','prolight-led-starcloth','prolight-uv-bar','prolight-gobo-projector','prolight-battery-uplight','prolight-led-tape','prolight-confetti-unit','prolight-co2-plume']

def pt(x,y,z): return (x,-z,y)
def mat(name,hexcol,metal=0,rough=.55,emission=None,estr=1):
 c=tuple(int(hexcol[i:i+2],16)/255 for i in (0,2,4))
 # Convert sRGB input to linear.
 def lin(v): return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
 c=tuple(lin(i) for i in c)
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if emission:
  ec=[lin(int(emission[i:i+2],16)/255) for i in (0,2,4)];p.inputs['Emission Color'].default_value=(*ec,1);p.inputs['Emission Strength'].default_value=estr
 return m

def setup_materials():
 return {
 'case':mat('Charcoal powdercoat','28313a',.42,.39),
 'edge':mat('Satin aluminium','8998a6',.76,.27),
 'black':mat('Moulded ABS black','10151c',.08,.44),
 'steel':mat('Dark galvanised steel','53606d',.73,.33),
 'rubber':mat('Rubber feet','11151a',0,.86),
 'bright':mat('Brushed silver','bbc4ce',.82,.25),
 'glass':mat('Optical glass blue-grey','6e9bad',.38,.17),
 'lens':mat('Clear cold lens','c2e5f1',.35,.2,'b0d5ed',.30),
 'blue':mat('Cyan LED','58c6ff',.12,.25,'389cff',2),
 'white':mat('Cool white LED','d5eaff',.12,.24,'dcf0ff',2),
 'purple':mat('UV violet lens','6b37c1',.13,.23,'733cff',2),
 'amber':mat('Warm indicator','ffb950',.1,.3,'ffb049',1.5),
 'green':mat('Green indicator','5cda98',.1,.3,'40db84',1.2),
 'red':mat('Red indicator','be3a3e',.15,.35,'db404b',.8),
 'cloth':mat('Matte black show textile','24242c',0,.87),
 'seam':mat('Dark sewn trim','363a47',0,.73),
 'gobo':mat('Black geometric image mask','10141c',.22,.35),
 'mirror':mat('Mirror tile polished silver','e0e2e6',.99,.07),
 'mirror2':mat('Mirror tile cool variation','c4cddb',.97,.15),
 'mirror3':mat('Mirror tile subtle warm variation','ede7dc',.98,.13),
 'silver':mat('Stainless trim','697780',.78,.24),
 }
M={}
OBJECTS=[]
ROTOR=None
ROTOR_PARTS=[]

def assign(o,m):
 o.data.materials.append(M[m] if isinstance(m,str) else m);OBJECTS.append(o);return o

def bevel(o,size=.003,segments=2):
 if not size:return
 mod=o.modifiers.new('Soft edges','BEVEL');mod.width=size;mod.segments=segments;mod.limit_method='ANGLE'
 mod=o.modifiers.new('Weighted shading','WEIGHTED_NORMAL');mod.keep_sharp=True;mod.weight=70

def box(name,x,y,z,w,h,d,m='case',b=.003):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pt(x,y,z));o=bpy.context.object;o.name=name;o.dimensions=(w,d,h)
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);assign(o,m);bevel(o,b);return o

def cyl(name,x,y,z,r,depth,m='case',axis=(0,1,0),n=24,b=.001):
 bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=depth,location=pt(x,y,z));o=bpy.context.object;o.name=name
 o.rotation_euler=Vector(pt(*axis)).to_track_quat('Z','Y').to_euler();assign(o,m)
 for poly in o.data.polygons:poly.use_smooth=True
 bevel(o,b);return o

def rod(name,a,b,r,m='steel',n=10):
 v=Vector(b)-Vector(a);c=(Vector(a)+Vector(b))/2
 return cyl(name,*c,r,v.length,m,tuple(v.normalized()),n,.0002)

def ring(name,x,y,z,r,inner,depth,m='edge',axis=(0,0,1),n=28):
 # Real open ring: outward tube, back/front annuli, inner tube, no black disc pretending hole.
 verts=[];faces=[];q=Vector(pt(*axis)).to_track_quat('Z','Y');center=Vector(pt(x,y,z))
 for along in [-depth/2,depth/2]:
  for rad in [r,inner]:
   for i in range(n):
    a=2*math.pi*i/n;verts.append(tuple(center+q@Vector((rad*math.cos(a),rad*math.sin(a),along))))
 for i in range(n):
  j=(i+1)%n
  faces.extend([(i,j,2*n+j,2*n+i),(n+j,n+i,3*n+i,3*n+j),(j,i,n+i,n+j),(2*n+i,2*n+j,3*n+j,3*n+i)])
 return mesh(name,verts,faces,m,blender_coords=True,smooth=True)

def mesh(name,verts,faces,m,blender_coords=False,smooth=False):
 me=bpy.data.meshes.new(name);me.from_pydata(verts if blender_coords else [pt(*v) for v in verts],[],faces);me.update()
 o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);assign(o,m)
 if smooth:
  for poly in me.polygons:poly.use_smooth=True
 return o

def screws(x,y,z,w,h,axis=(0,0,1),r=.004):
 for dx in [-w,w]:
  for dy in [-h,h]:cyl('Recessed fastener',x+dx,y+dy,z,r,.003,'bright',axis,8,.0005)

def foot(x,z,w=.035,d=.045,h=.013):
 box('Rubber foot',x,h/2,z,w,h,d,'rubber',min(.006,h/3))

def vents(x,y,z,count=5,vertical=True,step=.014,w=.012,h=.056):
 for i in range(count):
  a=(i-(count-1)/2)*step
  box('Recess cooling slot',x+(a if vertical else 0),y+(0 if vertical else a),z,w,h,.002,'black',.0008)

def panel(x,y,z,w,h):
 box('Recessed control plate',x,y,z,w,h,.006,'black',.002)
 box('Status display',x+.012,y+.008,z-.004,w*.32,h*.26,.002,'green',.0008)
 for dx in [-1,0,1]:
  cyl('Menu key',x+dx*.013,y-.011,z-.005,.0045,.003,'edge',(0,0,1),10,.0002)
 for dx in [-w*.30,w*.30]:
  cyl('Dark connector',x+dx,y+.009,z-.006,.007,.005,'steel',(0,0,1),12,.0005)

def yoke(width,baseY,z,h):
 # Discrete heavy plate and fork arms, with bolt heads and no unsupported components.
 box('Yoke foot',0,.018,z,width,.018,.15,'steel',.004)
 for side in [-1,1]:
  x=side*(width/2-.012)
  box('Yoke cheek',x,h/2+baseY,z,.016,h,.043,'steel',.004)
  cyl('Yoke knob',x+side*.014,baseY+h-.025,z,.026,.018,'black',(1,0,0),16,.002)
  cyl('Knob centre',x+side*.024,baseY+h-.025,z,.008,.006,'edge',(1,0,0),12,.0006)
 for x in [-width*.35,width*.35]:foot(x,z,.038,.065,.010)

def enclosure(w,h,d,lower=.015):
 for x in [-w*.34,w*.34]:
  for z in [-d*.34,d*.34]:foot(x,z,w*.22,d*.20,min(.014,lower))
 box('Main powder-coated shell',0,lower+h/2,0,w,h,d,'case',min(.012,w*.05))
 box('Upper cover',0,lower+h-.004,0,w*.99,.008,d*.99,'steel',.003)
 box('Front bezel',0,lower+h*.55,d/2+.001,w*.90,h*.73,.005,'black',.003)
 return lower+h

def mirrorball():
 global ROTOR
 # Goalpost scenic frame (not a real structural model).
 for x in [-.76,.76]:
  box('Low floor plinth',x,.035,0,.075,.05,.75,'steel',.007)
  for z in [-.29,.29]:foot(x,z,.062,.075,.012)
  box('Square upright',x,1.355,0,.074,2.59,.074,'steel',.004)
  for side in [-1,1]:rod('Decorative brace',(x,.095,side*.30),(x,.52,0),.014,'edge')
  box('Stage joint cap',x,2.63,0,.09,.07,.09,'edge',.003)
  for y in [.15,2.5]:cyl('Upright pin',x,y,.042,.014,.008,'black',(0,0,1),12)
 box('Scenic overhead crossrail',0,2.655,0,1.60,.09,.085,'steel',.003)
 box('Motor clamp',0,2.59,0,.15,.07,.14,'black',.005)
 cyl('Motor housing',0,2.51,0,.089,.10,'case',n=24)
 ring('Motor trim',0,2.457,0,.087,.035,.013,'edge',(0,1,0),24)
 rod('Decorative suspension pin',(0,2.45,0),(0,2.405,0),.013,'bright',12)
 # Faceted mirrored panels with actual narrow troughs.
 cy=2.05;r=.35
 bpy.ops.object.empty_add(type='PLAIN_AXES', location=pt(0,cy,0));ROTOR=bpy.context.object;ROTOR.name='mirror-ball-rotor'
 bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=14,radius=.346,location=pt(0,cy,0));core=bpy.context.object;core.name='Mirror-ball black grout core';assign(core,'black')
 ROTOR_PARTS.append(core)
 verts=[];faces=[]
 bands=19; rng=random.Random(85);mats=[]
 for j in range(bands):
  a0=math.pi*j/bands;a1=math.pi*(j+1)/bands
  count=max(5,round(40*math.sin((a0+a1)/2)))
  for i in range(count):
   t0=2*math.pi*(i+(j%2)*.5)/count;t1=2*math.pi*(i+1+(j%2)*.5)/count
   a0s=a0+.006;a1s=a1-.006; t0s=t0+.006;t1s=t1-.006
   base=len(verts)
   for a,t in [(a0s,t0s),(a1s,t0s),(a1s,t1s),(a0s,t1s)]:
    verts.append((r*math.sin(a)*math.cos(t),cy+r*math.cos(a),r*math.sin(a)*math.sin(t)))
   faces.append((base,base+3,base+2,base+1));mats.append(rng.choices([0,1,2],[8,2,1])[0])
 tile=mesh('Rotating mirror facets',verts,faces,'mirror')
 tile.data.materials.append(M['mirror2']);tile.data.materials.append(M['mirror3'])
 for poly,index in zip(tile.data.polygons,mats):poly.material_index=index
 ROTOR_PARTS.append(tile)

def pinspot():
 yoke(.238,.024,-.027,.215)
 # Front +Z. A stepped tubular mini spotlight with a recessed lens.
 cyl('Rear barrel',0,.222,-.048,.067,.125,'case',(0,0,1),24,.002)
 cyl('Focus barrel',0,.222,.044,.071,.085,'black',(0,0,1),28,.002)
 ring('Lens surround',0,.222,.105,.080,.058,.035,'edge',(0,0,1),28)
 cyl('Inner glass',0,.222,.114,.055,.013,'lens',(0,0,1),28,.001)
 ring('Optical retaining ring',0,.222,.122,.060,.052,.009,'black',(0,0,1),28)
 for i in range(10):
  a=2*math.pi*i/10; rod('Cooling rib',(.061*math.cos(a),.222+.061*math.sin(a),-.122),(.061*math.cos(a),.222+.061*math.sin(a),-.032),.0035,'steel',6)
 cyl('Rear connector',0,.222,-.117,.027,.018,'black',(0,0,1),16,.001)
 cyl('Indicator',.041,.242,-.118,.004,.005,'green',(0,0,1),8)

def starcloth():
 for x in [-1.46,1.46]:
  box('Stage foot',x,.028,0,.08,.036,.50,'steel',.004)
  foot(x,-.19,.06,.06,.012);foot(x,.19,.06,.06,.012)
  rod('Backdrop upright',(x,.05,0),(x,2.18,0),.025,'steel',12)
  cyl('Top clamp',x,2.13,.035,.034,.024,'edge',(0,0,1),14)
 rod('Backdrop crossbar',(-1.47,2.18,0),(1.47,2.18,0),.022,'steel',12)
 # Pleats are actual curved low-poly cloth, visible at front and back.
 verts=[];faces=[]; nx=112; ny=8
 def clothz(x,y):return .025+.026*math.sin((x+1.4)*math.pi*8)+.012*math.sin(y*2+x*6)
 for j in range(ny+1):
  y=.11+(2.09-.11)*j/ny
  for i in range(nx+1):
   x=-1.39+2.78*i/nx;verts.append((x,y,clothz(x,y)))
 for j in range(ny):
  for i in range(nx):
   n=j*(nx+1)+i; faces.append((n,n+1,n+nx+2,n+nx+1))
 o=mesh('Draped black starcloth',verts,faces,'cloth',smooth=True);solid=o.modifiers.new('Fabric thickness','SOLIDIFY');solid.thickness=.007
 rod('Weighted lower sewn hem',(-1.39,.11,.025),(1.39,.11,.025),.011,'seam',8)
 for x in [-1.39,1.39]:
  rod('Vertical cloth hem',(x,.11,.025),(x,2.09,.025),.012,'seam',8)
 for x in [i*.20-1.3 for i in range(14)]:rod('Textile hanging loop',(x,2.1,.024),(x,2.18,0),.008,'black',8)
 rng=random.Random(1993)
 for i in range(105):
  x=rng.uniform(-1.34,1.34);y=rng.uniform(.17,2.04);z=clothz(x,y)+.010
  col='white' if i%4 else 'blue'
  rad=.008 if i%7 else .012
  # Flat emissive eight-gon is enough at game scale; avoid 100+ tiny beveled cylinders.
  vv=[(x+rad*math.cos(k*math.pi/4),y+rad*math.sin(k*math.pi/4),z) for k in range(8)]
  mesh('Star point',vv,[tuple(range(8))],col)

def uvbar():
 for x in [-.465,.465]:
  box('Floor bracket',x,.018,0,.058,.012,.15,'steel',.003)
  box('End cheek',x,.062,0,.026,.094,.128,'steel',.004)
  cyl('End clamp pin',x,.062,.061,.014,.012,'edge',(0,0,1),10)
 box('Extruded UV housing',0,.058,-.012,.91,.100,.117,'case',.005)
 box('Inset dark UV face',0,.061,.050,.89,.073,.01,'black',.003)
 for i in range(16):
  x=-.41+i*.0547
  ring('LED optical pocket',x,.064,.058,.022,.016,.010,'steel',(0,0,1),16)
  cyl('UV emitter',x,.064,.065,.014,.005,'purple',(0,0,1),16,.0004)
 for y in [.035,.06,.088]:box('Extrusion rear cooling fin',0,y,-.067,.88,.006,.014,'steel',.001)
 for x in [-.43,.43]:foot(x,-.035,.035,.05,.013)

def gobo():
 yoke(.275,.026,-.05,.238)
 box('Projector cast body',0,.222,-.085,.218,.224,.210,'case',.012)
 box('Black front face',0,.222,.025,.202,.208,.018,'black',.006)
 cyl('Focus barrel',0,.235,.075,.084,.11,'black',(0,0,1),32,.003)
 for i in range(3):ring('Focus grip ring',0,.235,.050+i*.029,.089,.081,.012,'steel',(0,0,1),28)
 ring('Front lens shield',0,.235,.155,.093,.071,.040,'edge',(0,0,1),32)
 cyl('Blue coated lens',0,.235,.163,.069,.013,'glass',(0,0,1),32,.001)
 # Geometric non-functional aperture detail evokes a pattern projector.
 ring('Inset aperture',0,.235,.172,.058,.049,.004,'gobo',(0,0,1),24)
 for k in range(6):
  a=2*math.pi*k/6;rod('Decorative pattern spoke',(.013*math.cos(a),.235+.013*math.sin(a),.174),(.046*math.cos(a),.235+.046*math.sin(a),.174),.0025,'gobo',6)
 for side in [-1,1]:
  for i in range(5):box('Cooling side louvre',side*.111,.20+i*.02,-.1,.004,.008,.115,'black',.001)
 panel(0,.207,-.194,.126,.060)
 cyl('Rear indicator',.066,.291,-.193,.006,.003,'green',(0,0,1),10)

def uplight():
 h=enclosure(.216,.222,.216,.015)
 box('Optical top panel',0,.237,0,.194,.022,.194,'black',.006)
 for i,(x,z) in enumerate([(-.048,-.048),(.048,-.048),(-.048,.048),(.048,.048)]):
  ring('LED bowl',x,.247,z,.041,.029,.016,'edge',(0,1,0),20)
  cyl('LED uplight lens',x,.253,z,.027,.009,['lens','blue','white','glass'][i],(0,1,0),24,.001)
 # Recessed carry grip and display on visible front.
 box('Carry handle pocket',0,.145,.112,.13,.043,.008,'black',.004)
 box('Recessed handle bar',0,.145,.119,.085,.016,.012,'edge',.004)
 box('Battery meter',0,.067,.111,.075,.022,.006,'black',.002)
 for i in range(4):box('Battery segment',-.025+i*.016,.067,.115,.011,.011,.005,'green',.001)
 for i in range(5):box('Vent louvre',.110,.056+i*.021,-.03,.003,.008,.105,'black',.001)

def tape():
 # Fixture strip on a low freestanding scenic face.
 for x in [-.76,.76]:
  box('Trim panel stage foot',x,.025,0,.14,.040,.25,'steel',.006)
  for z in [-.085,.085]:foot(x,z,.075,.065,.01)
  box('Panel stand',x,.315,-.045,.06,.55,.06,'steel',.004)
 box('Dark scenic trim panel',0,.36,0,2,.555,.06,'case',.006)
 for x in [-.99,.99]: box('Aluminium panel end trim',x,.36,.004,.014,.55,.065,'edge',.002)
 box('LED channel aluminium rail',0,.565,.035,1.94,.055,.022,'edge',.002)
 box('Inset white diffuser',0,.565,.048,1.9,.039,.009,'white',.002)
 for i in range(40):
  x=-.927+i*.0475;box('Segmented diffuser dot',x,.565,.054,.016,.027,.003,'blue' if i%4 else 'white',.001)
 for y in [.095,.632]:box('Panel edging',0,y,.009,1.97,.010,.068,'steel',.002)

def confetti():
 h=enclosure(.34,.20,.38,.015)
 # Distinct broad low base and abstract angled outlet, no real pneumatic internals.
 for x in [-.132,.132]:
  box('Decorative outlet support',x,.31,0,.035,.205,.12,'steel',.006)
  cyl('Pivot cap',x+(.022 if x>0 else -.022),.348,.015,.042,.012,'black',(1,0,0),16,.002)
 axis=(0,.82,.57)
 cyl('Angled scenic outlet shell',0,.365,.020,.108,.23,'black',axis,28,.004)
 ring('Large outlet collar',0,.455,.083,.111,.086,.046,'edge',axis,28)
 cyl('Dark sealed cosmetic outlet',0,.466,.09,.082,.018,'black',axis,28,.001)
 ring('Colour accent ring',0,.481,.101,.105,.09,.015,'amber',axis,24)
 rod('Decorative collar guard',(-.116,.40,.05),(-.116,.49,.04),.009,'steel')
 rod('Decorative collar guard',(.116,.40,.05),(.116,.49,.04),.009,'steel')
 box('Abstract show-cue display',0,.085,.195,.104,.042,.006,'black',.004)
 box('Ready indicator',0,.085,.200,.056,.019,.005,'green',.001)
 for x in [-.126,.126]:box('Colour stripe',x,.15,.195,.035,.010,.006,'amber',.001)

def plume():
 h=enclosure(.292,.199,.324,.015)
 # Fictional scenic tower. The effect is a visual particle cue only.
 cyl('Vertical black upper housing',0,.322,0,.102,.214,'black',(0,1,0),28,.004)
 for i in range(3):ring('Silver casing collar',0,.239+i*.052,0,.108,.095,.015,'steel',(0,1,0),24)
 ring('Broad plume cosmetic aperture',0,.447,0,.108,.073,.045,'edge',(0,1,0),30)
 cyl('Dark sealed outlet face',0,.458,0,.070,.011,'black',(0,1,0),30,.0008)
 ring('Top rim',0,.477,0,.103,.078,.025,'black',(0,1,0),30)
 box('Control panel bezel',0,.092,.168,.118,.052,.007,'black',.004)
 box('Blue show-cue indicator',-.015,.095,.173,.052,.022,.005,'blue',.001)
 for x in [.025,.045]:cyl('Decorative status key',x,.088,.173,.007,.006,'edge',(0,0,1),10)
 for x in [-.105,.105]:
  box('Folding cosmetic handle',x,.146,-.17,.06,.018,.016,'steel',.003)

BUILDERS=[mirrorball,pinspot,starcloth,uvbar,gobo,uplight,tape,confetti,plume]

def reset():
 global OBJECTS,ROTOR_PARTS,ROTOR,M
 bpy.ops.wm.read_factory_settings(use_empty=True)
 OBJECTS=[];ROTOR_PARTS=[];ROTOR=None
 M=setup_materials()

def apply_and_join():
 # Combine static parts into a single multi-material mesh, keeping only the
 # rotating sphere as an independent node/mesh. Draw calls stay material-bound.
 for o in OBJECTS:
  bpy.context.view_layer.objects.active=o;o.select_set(True)
  for mod in tuple(o.modifiers):
   try:bpy.ops.object.modifier_apply(modifier=mod.name)
   except RuntimeError:pass
  o.select_set(False)
 def join_group(objs,name,parent=None):
  if not objs:return None
  bpy.ops.object.select_all(action='DESELECT')
  for o in objs:o.select_set(True)
  bpy.context.view_layer.objects.active=objs[0]
  if len(objs)>1:bpy.ops.object.join()
  o=bpy.context.object;o.name=name
  # Move mesh object origin to the game's floor while keeping world vertex positions.
  bpy.context.scene.cursor.location=(0,0,0) if parent is None else parent.location
  bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
  if parent is not None:
   mw=o.matrix_world.copy();o.parent=parent;o.matrix_world=mw
  return o
 static=join_group([o for o in OBJECTS if o not in ROTOR_PARTS],'fixture-static')
 rotor=join_group(ROTOR_PARTS,'mirror-ball-mesh',ROTOR) if ROTOR_PARTS else None
 return [o for o in (static,rotor) if o]

def bounds(objs):
 bpy.context.view_layer.update();coords=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box]
 # Blender x/y/z -> game width/height/depth.
 mins=[min(v[i] for v in coords) for i in range(3)]
 maxs=[max(v[i] for v in coords) for i in range(3)]
 return mins,maxs

def lighting(size):
 scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=40;scene.cycles.use_denoising=False
 scene.cycles.max_bounces=5;scene.cycles.diffuse_bounces=2;scene.cycles.glossy_bounces=2
 scene.render.resolution_x=512;scene.render.resolution_y=512;scene.render.resolution_percentage=100
 scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.film_transparent=True
 scene.render.threads_mode='FIXED';scene.render.threads=3
 scene.view_settings.view_transform='AgX'
 world=bpy.data.worlds.new('Neutral studio world');world.use_nodes=True;world.node_tree.nodes.get('Background').inputs[0].default_value=(.34,.38,.46,1);world.node_tree.nodes.get('Background').inputs[1].default_value=.38;scene.world=world

def add_lamp(name,pos,target,power,color,size):
 data=bpy.data.lights.new(name,'AREA');data.energy=power;data.color=color;data.shape='DISK';data.size=size
 ob=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(ob);ob.location=pos;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()

def render(name,objs,mins,maxs):
 scene=bpy.context.scene;center=Vector(tuple((a+b)*.5 for a,b in zip(mins,maxs)));span=max(maxs[i]-mins[i] for i in range(3))
 lighting(span)
 for key,loc,power,color,sz in [
  ('Soft key',(-1.6,-2.2,2.8),440,(.94,.97,1),1.45),('Cool fill',(2.2,-1.5,1.2),280,(.72,.86,1),1.65),('Warm rim',(1,2.0,2.3),510,(1,.87,.72),1.0)
 ]:
  add_lamp(key,center+Vector(loc)*span,center,power*span*span,color,sz*span)
 data=bpy.data.cameras.new('Product camera');data.type='ORTHO';data.sensor_fit='VERTICAL';cam=bpy.data.objects.new('Product camera',data);bpy.context.collection.objects.link(cam)
 # Less steep view for panels/goalpost, steeper for compact floor fixtures.
 lean=.40 if name in ['prolight-mirror-ball','prolight-led-starcloth','prolight-led-tape'] else .63
 direction=Vector((.72,-1.45,lean*1.65)).normalized();cam.location=center+direction*span*3.6
 cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler();scene.camera=cam
 q=cam.rotation_euler.to_quaternion().inverted()
 points=[q@((o.matrix_world@Vector(v))-center) for o in objs for v in o.bound_box]
 extent=max(max(abs(p.x) for p in points),max(abs(p.y) for p in points))
 data.ortho_scale=extent*2/.84
 scene.render.filepath=str(OUT/'images'/f'{name}.png');bpy.ops.render.render(write_still=True)

def run():
 report=json.loads((ROOT/'prolight-geometry.json').read_text()) if (ROOT/'prolight-geometry.json').exists() else {}
 for name,make in zip(NAMES,BUILDERS):
  if '--' in sys.argv and sys.argv[-1] not in [name,'all']:continue
  print('BUILDING',name,flush=True);reset();make()
  objs=apply_and_join();mins,maxs=bounds(objs)
  # Export before adding studio lighting; only actual game objects.
  bpy.ops.object.select_all(action='DESELECT')
  for o in objs:o.select_set(True)
  if ROTOR:ROTOR.select_set(True)
  bpy.ops.export_scene.gltf(filepath=str(OUT/'models'/f'{name}.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=False,export_materials='EXPORT',export_animations=False,export_cameras=False,export_lights=False)
  tris=0
  for o in objs:o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
  report[name]={'bounds':[mins,maxs],'dims':[round(maxs[0]-mins[0],4),round(maxs[2]-mins[2],4),round(maxs[1]-mins[1],4)],'triangles':tris,'materials':sum(len(o.data.materials) for o in objs),'glbBytes':(OUT/'models'/f'{name}.glb').stat().st_size}
  print('GEOMETRY',name,report[name],flush=True)
  render(name,objs,mins,maxs)
  report[name]['pngBytes']=(OUT/'images'/f'{name}.png').stat().st_size
  (ROOT/'prolight-geometry.json').write_text(json.dumps(report,indent=2))
if __name__=='__main__':run()
