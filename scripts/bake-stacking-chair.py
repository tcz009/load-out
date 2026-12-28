"""A padded stacking chair with chrome legs, for the Chair Clear-up job.
Run: blender -b -t 3 -P scripts/bake-stacking-chair.py [-- --pictures DIR]
Original design for the game: no real make, model, badge or logo is copied.

It sits properly on itself: STEP is where the next chair up goes, and the
script stops if the two would cut through each other anywhere. Keep STEP in
step with CHAIR.up and CHAIR.on in src/chairs/chair-plan.ts.

glTF space: x to the sitter's left, y up, z the way they face. Origin on the
floor under the seat. One mesh and one tiny colour strip, so a hall full of
chairs is a single draw.
"""
import bpy, json, math, sys
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'public/assets/festival-kit/models'
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
PICTURES=Path(ARGS[ARGS.index('--pictures')+1]) if '--pictures' in ARGS else None
pi,sin,cos=math.pi,math.sin,math.cos
STEP=(0,.12,.012)
# name: colour, metal, roughness, glow
SWATCH={'chrome':('d6dbe1',.95,.16,None),'cloth':('33363d',0,.93,None),'welt':('23252a',0,.85,None),'shell':('131417',0,.42,None),'rubber':('0b0b0c',0,.8,None)}

def lin(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def swatches(name,table):
 n=len(table);cell=4;w=n*cell
 rgb=lambda h:[int(h[i:i+2],16)/255 for i in(0,2,4)]
 rows={'colour':[], 'surface':[], 'glow':[]}
 for c,m,r,g in table.values():
  rows['colour']+=[(*rgb(c),1)]*cell;rows['surface']+=[(1,r,m,1)]*cell;rows['glow']+=[(*(rgb(g) if g else(0,0,0)),1)]*cell
 mat=bpy.data.materials.new(name);mat.use_nodes=True;t=mat.node_tree;p=t.nodes.get('Principled BSDF')
 def tex(kind):
  im=bpy.data.images.new(name+'-'+kind,w,cell,alpha=False);im.colorspace_settings.name='Non-Color' if kind=='surface' else 'sRGB'
  im.pixels=[v for _ in range(cell) for px in rows[kind] for v in px];im.pack()
  node=t.nodes.new('ShaderNodeTexImage');node.image=im;node.interpolation='Closest';return node
 t.links.new(tex('colour').outputs[0],p.inputs['Base Color'])
 sep=t.nodes.new('ShaderNodeSeparateColor');t.links.new(tex('surface').outputs[0],sep.inputs[0]);t.links.new(sep.outputs['Green'],p.inputs['Roughness']);t.links.new(sep.outputs['Blue'],p.inputs['Metallic'])
 if any(g for *_,g in table.values()):t.links.new(tex('glow').outputs[0],p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=1
 return mat,{k:((i+.5)/n,.5) for i,k in enumerate(table)}

class Part:
 """A growing mesh: points in glTF space and faces with a swatch name."""
 def __init__(s):s.v=[];s.f=[];s.c=[]
 def rings(s,rings,colours,cap=(None,None)):
  """Closed loops of the same number of points, joined up; a cap colour closes an end with a fan."""
  n=len(rings[0]);k=len(s.v);s.v+=[tuple(p) for r in rings for p in r]
  for i in range(len(rings)-1):
   for j in range(n):s.f.append((k+i*n+j,k+i*n+(j+1)%n,k+(i+1)*n+(j+1)%n,k+(i+1)*n+j));s.c.append(colours if isinstance(colours,str) else colours[i])
  for end,c in enumerate(cap):
   if not c:continue
   r=k+(len(rings)-1)*n*end;loop=s.v[r:r+n];m=len(s.v);s.v.append(tuple(sum(p[i] for p in loop)/n for i in range(3)))
   for j in range(n):s.f.append((m,r+(j+1)%n,r+j) if end==0 else (m,r+j,r+(j+1)%n));s.c.append(c)
 def pipe(s,path,r,c,n=7,caps=True):
  """A bent tube through the points."""
  p=[Vector(q) for q in path];side=None;rings=[]
  for i,q in enumerate(p):
   d=((p[i]-p[i-1]).normalized() if i else Vector())+((p[i+1]-p[i]).normalized() if i<len(p)-1 else Vector());d.normalize()
   side=d.cross(Vector((0,0,1)) if abs(d.z)<.8 else Vector((1,0,0))) if side is None else side-d*side.dot(d);side.normalize();up=d.cross(side)
   rings.append([q+(side*cos(2*pi*k/n)+up*sin(2*pi*k/n))*r for k in range(n)])
  s.rings(rings,c,(c,c) if caps else (None,None))

def obj(part,name,mat,uv,parent=None,at=(0,0,0),smooth=38,turn=0):
 me=bpy.data.meshes.new(name);o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
 me.from_pydata([(p[0]-at[0],-(p[2]-at[2]),p[1]-at[1]) for p in part.v],[],part.f)
 layer=me.uv_layers.new(name='UVMap')
 for poly,c in zip(me.polygons,part.c):
  for li in poly.loop_indices:layer.data[li].uv=uv[c]
 me.materials.append(mat);me.validate();me.shade_smooth();me.set_sharp_from_angle(angle=math.radians(smooth));me.update()
 if parent:o.parent=parent
 o.location=(at[0],-at[2],at[1]);o.rotation_euler[2]=turn;return o

def bend(a,b,c,r=.035,n=3):
 """The corner at b, rounded."""
 a,b,c=Vector(a),Vector(b),Vector(c);p=b+(a-b).normalized()*r;q=b+(c-b).normalized()*r
 return [tuple(p*(1-t)**2+b*2*t*(1-t)+q*t*t) for t in (i/n for i in range(n+1))]
def oval(w,h,n=22,k=3.6):
 """A rounded rectangle, w and h across."""
 out=[]
 for i in range(n):
  a=2*pi*(i+.5)/n;c,d=cos(a),sin(a);q=(abs(c)**k+abs(d)**k)**(-1/k);out.append((c*q*w/2,d*q*h/2))
 return out
LEAN=math.radians(16)
def chair():
 p=Part()
 # Seat: a black pan, then the pad with a sewn edge and a soft crown.
 def seat(w,d,y,lift=0):return [(x,y+lift*(1-(2*x/w)**2)-.010*max(0,z/.2)**3,z+.015) for x,z in oval(w,d)]
 p.rings([seat(.36,.34,.399),seat(.392,.382,.401),seat(.400,.390,.412)],'shell',('shell',None))
 p.rings([seat(.400,.390,.412),seat(.408,.398,.424),seat(.406,.396,.434),seat(.392,.382,.447),seat(.30,.29,.4545),seat(.12,.12,.4565)],['welt','cloth','cloth','cloth','cloth'],(None,'cloth'))
 # Back: the same again, leaning and gently curved round the sitter.
 def back(w,h,out):
  r=[]
  for x,u in oval(w,h):
   v=u+.645;s=out+.020*(2*x/.355)**2;r.append((x,v+s*sin(LEAN),-.178-(v-.42)*math.tan(LEAN)+s*cos(LEAN)))
  return r
 p.rings([back(.27,.25,-.013),back(.342,.345,-.010),back(.355,.360,-.002),back(.353,.358,.003)],'shell',('shell',None))
 p.rings([back(.353,.358,.003),back(.357,.362,.008),back(.347,.352,.016),back(.30,.30,.0205),back(.13,.13,.0215)],['welt','cloth','cloth','cloth'],(None,'cloth'))
 for s in (1,-1):
  f0,f1,r1,r0=(s*.272,.012,.262),(s*.215,.405,.205),(s*.212,.405,-.170),(s*.268,.012,-.278)
  p.pipe([f0,*bend(f0,f1,r1),*bend(f1,r1,r0),r0],.0105,'chrome')
  a,b,c=(s*.190,.392,-.060),(s*.190,.392,-.180),(s*.190,.775,-.180-.383*math.tan(LEAN));p.pipe([a,*bend(a,b,c),c],.0095,'chrome')
  for f,t in ((f0,f1),(r0,r1)):
   u=(Vector(t)-Vector(f)).normalized();q=Vector(f);p.pipe([q-u*.012,q+u*.030],.0140,'rubber',8)
  # What the next chair up rests on: four blocks under the pan.
  for z in (.130,-.095):p.pipe([(s*.135,.3385,z),(s*.135,.401,z)],.014,'rubber',6)
 for z in (.13,-.095):p.pipe([(-.212,.397,z),(.212,.397,z)],.008,'chrome',5)
 low=min(v[1] for v in p.v);p.v=[(x,y-low,z) for x,y,z in p.v];return p

def crossing(p):
 """Faces of the next chair up that cut through this one."""
 a=BVHTree.FromPolygons([Vector(v) for v in p.v],p.f);b=BVHTree.FromPolygons([Vector(v)+Vector(STEP) for v in p.v],p.f);return a.overlap(b)

def export(name):
 bpy.ops.object.select_all(action='SELECT');f=OUT/(name+'.glb')
 bpy.ops.export_scene.gltf(filepath=str(f),export_format='GLB',use_selection=True,export_yup=True,export_apply=False,export_animations=False,export_cameras=False,export_lights=False,export_image_format='AUTO')
 objs=[o for o in bpy.data.objects if o.type=='MESH'];tris=0;lo=[9e9]*3;hi=[-9e9]*3;bpy.context.view_layer.update()
 for o in objs:
  o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles)
  for v in o.data.vertices:
   w=o.matrix_world@v.co
   for i,a in enumerate((w.x,w.z,-w.y)):lo[i]=min(lo[i],a);hi[i]=max(hi[i],a)
 print('MODEL',name,json.dumps({'bytes':f.stat().st_size,'triangles':tris,'draws':len(objs),'size':[round(b-a,3) for a,b in zip(lo,hi)],'low':[round(a,3) for a in lo]}),flush=True)
def picture(name,views,size=(960,600),span=None,floor=True):
 sc=bpy.context.scene;sc.render.engine='BLENDER_EEVEE';sc.render.resolution_x,sc.render.resolution_y=size;sc.view_settings.view_transform='AgX'
 try:sc.eevee.taa_render_samples=24
 except Exception:pass
 w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;nt=w.node_tree;bg=nt.nodes['Background'];co=nt.nodes.new('ShaderNodeTexCoord');se=nt.nodes.new('ShaderNodeSeparateXYZ');ra=nt.nodes.new('ShaderNodeValToRGB')
 nt.links.new(co.outputs['Generated'],se.inputs[0]);nt.links.new(se.outputs['Z'],ra.inputs[0]);nt.links.new(ra.outputs[0],bg.inputs[0]);e=ra.color_ramp.elements;e[0].position=0;e[0].color=(.10,.11,.12,1);e[1].position=1;e[1].color=(.55,.68,.85,1);m=e.new(.02);m.color=(.80,.84,.88,1);bg.inputs[1].default_value=.9
 s=bpy.data.lights.new('sun','SUN');s.energy=2.6;s.angle=.15;so=bpy.data.objects.new('sun',s);sc.collection.objects.link(so);so.rotation_euler=(.75,.25,.7)
 if floor:
  bpy.ops.mesh.primitive_plane_add(size=200);g=bpy.data.materials.new('g');g.use_nodes=True;g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.16,.17,.16,1);bpy.context.object.data.materials.append(g)
 cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));sc.collection.objects.link(cam);sc.camera=cam
 for tag,eye,at,lens in views:
  e,a=Vector((eye[0],-eye[2],eye[1])),Vector((at[0],-at[2],at[1]));cam.location=e;cam.rotation_euler=(a-e).to_track_quat('-Z','Y').to_euler();cam.data.lens=lens
  sc.render.filepath=str(PICTURES/f'{name}-{tag}.png');bpy.ops.render.render(write_still=True)
def fresh():bpy.ops.wm.read_factory_settings(use_empty=True)
fresh();p=chair();hit=crossing(p)
if hit:
 for i,j in hit[:12]:print('CROSSES',p.c[i],[round(sum(p.v[k][a] for k in p.f[i])/len(p.f[i]),3) for a in range(3)],p.c[j],[round(sum(p.v[k][a] for k in p.f[j])/len(p.f[j]),3) for a in range(3)])
 sys.exit(f'{len(hit)} faces cross: the chair does not stack')
near=BVHTree.FromPolygons([Vector(v) for v in p.v],p.f);rest=min(near.find_nearest(Vector(v)+Vector(STEP))[3] for v,c in((p.v[k],c) for f,c in zip(p.f,p.c) for k in f) if c=='rubber')
print('STACK clear, blocks rest',round(rest*1000,1),'mm off the seat below')
mat,uv=swatches('StackingChair',SWATCH);obj(p,'stacking-chair',mat,uv);export('seating-stacking-chair')
if PICTURES:
 PICTURES.mkdir(parents=True,exist_ok=True);first=bpy.data.objects['stacking-chair']
 for n in range(1,8):o=first.copy();bpy.context.collection.objects.link(o);o.location=(1,-STEP[2]*n,STEP[1]*n)
 o=first.copy();bpy.context.collection.objects.link(o);o.location=(1,0,0);first.rotation_euler[2]=-.5
 picture('stacking-chair',[('pair',(1.9,1.5,2.7),(.5,.62,0),44),('back',(-1.3,1.1,-1.9),(.3,.5,0),44),('side',(3.6,.9,.1),(1,.75,0),50)],(760,760))
