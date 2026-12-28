"""Work gloves for close-up jobs: one right hand in three poses, and a short work sleeve.
Run: blender -b -t 3 -P scripts/bake-work-gloves.py [-- --pictures DIR]
Original cartoon design for the game. No maker's mark, no pictures: plain colours only.

glTF space, 1 unit = 1 metre. Every pose has its origin on the middle of what is held:
 +X  out of the thumb side. A pin points this way, a hammer's head is on this side.
 +Y  the way the forearm points, elbow to hand.
 +Z  out of the palm.
Nodes: Grip_Pin (round a 28 mm bar), Grip_Handle (round a 46 mm bar), Flat (palm on a surface), Sleeve.
Sleeve is its own piece, its origin in the wrist, so an arm can bend there: put it at (0, WRIST, back) of a pose.
The left hand is the same shape with scale.x -1.
"""
import bpy, json, math, sys
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'public/assets/festival-kit/models/work-gloves.glb'
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
PICTURES=Path(ARGS[ARGS.index('--pictures')+1]) if '--pictures' in ARGS else None
pi,sin,cos=math.pi,math.sin,math.cos
bpy.ops.wm.read_factory_settings(use_empty=True)
COLOURS={'Leather':('e6b04e',.82),'Patch':('39434c',.88),'Cuff':('c9d64a',.8),'Sleeve':('3f4a53',.86),'Band':('d6dde0',.42)}
MATS={}
for name,(h,rough) in COLOURS.items():
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];lin=lambda v:v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
 c=(*[lin(int(h[i:i+2],16)/255) for i in (0,2,4)],1);p.inputs['Base Color'].default_value=c;p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=0;m.diffuse_color=c;MATS[name]=m
bl=lambda p:(p[0],-p[2],p[1])# glTF to Blender
def mesh(name,v,f,mat):
 me=bpy.data.meshes.new(name);me.from_pydata([bl(p) for p in v],[],f);me.materials.append(MATS[mat]);o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);return o
def spline(pts,n):
 """A smooth line through the points; each is (x,y,z,radius)."""
 out=[];P=[pts[0],*pts,pts[-1]]
 for i in range(1,len(P)-2):
  for k in range(n):
   t=k/n;a,b,c,d=P[i-1:i+3];out.append([.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-a[q]-3*c[q]+d[q])*t**3) for q in range(4)])
 return out+[list(pts[-1])]
def tube(pts,n=14,flat=1.):
 """A round-ended bar along a line, its own radius at every point."""
 v=[];f=[];p=[Vector(q[:3]) for q in pts];u=None
 # Round ends: a few closing rings beyond each end.
 rows=[]
 for i,q in enumerate(pts):
  d=(p[min(i+1,len(p)-1)]-p[max(i-1,0)]).normalized()
  if u is None:u=Vector((1,0,0));u=(u-d*u.dot(d));u=(u if u.length>.2 else d.cross(Vector((0,0,1)))).normalized()
  else:u=(u-d*u.dot(d)).normalized()
  ends=[(math.sin(a),math.cos(a)) for a in (pi*.48,pi*.36,pi*.2)]
  if i==0:rows+=[(p[0]-d*q[3]*s,d,u.copy(),q[3]*c) for s,c in ends]
  rows.append((p[i],d,u.copy(),q[3]))
  if i==len(pts)-1:rows+=[(p[i]+d*q[3]*s,d,u.copy(),q[3]*c) for s,c in reversed(ends)]
 for c,d,a,r in rows:
  w=d.cross(a);v+=[c+(a*cos(2*pi*j/n)*flat+w*sin(2*pi*j/n))*r for j in range(n)]
 k=len(rows);f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(k-1) for j in range(n)]+[tuple(reversed(range(n))),tuple(range((k-1)*n,k*n))];return v,f
def slab(at,half,p=3.,n=22,m=12):
 """A soft pillow of leather."""
 g=lambda t:math.copysign(abs(t)**(2/p),t);v=[];f=[]
 for i in range(m+1):
  b=-pi/2+pi*i/m
  for j in range(n):a=2*pi*j/n;v.append((at[0]+half[0]*g(cos(b))*g(cos(a)),at[1]+half[1]*g(sin(b)),at[2]+half[2]*g(cos(b))*g(sin(a))))
 f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(m) for j in range(n)];return v,f
def rings(rows,n=22,squash=.84):
 """Cloth round the arm: rows of (y, radius, z offset)."""
 v=[(r*cos(2*pi*j/n),y,z+r*squash*sin(2*pi*j/n)) for y,r,z in rows for j in range(n)];k=len(rows);return v,[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(k-1) for j in range(n)]
def outward(o):
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
def leather(name,parts,tris):
 """Joins the pieces into one soft skin that still creases between the fingers."""
 obs=[mesh(name+str(i),*q,'Leather') for i,q in enumerate(parts)]
 for o in obs:outward(o)
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 o=bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();o.name=name
 for kind,opts in (('REMESH',{'mode':'VOXEL','voxel_size':.0017}),('SMOOTH',{'factor':.5,'iterations':5}),('DECIMATE',{'ratio':1})):
  m=o.modifiers.new(kind,kind)
  for k,x in opts.items():setattr(m,k,x)
  if kind=='DECIMATE':m.ratio=min(1,tris/sum(len(q.vertices)-2 for q in o.data.polygons))
  bpy.ops.object.modifier_apply(modifier=kind)
 o.data.shade_smooth();return o
F=.0108# a gloved finger
XS=(.0305,.0102,-.0102,-.0300)# index to little finger
def closed(name,R):
 """A fist round a bar of radius R lying along X through the origin."""
 back=-(R+.0125);parts=[slab((0,-.026,back-.002),(.042,.043,.0165)),tube([(0,-.05,back,.0275),(0,-.075,back,.0262),(0,-.10,back,.0262)],18)]
 for x,f in zip(XS,(F,F*1.05,F,F*.92)):
  q=R+f*.93;pts=[(x,-.006,-q-.002,f*1.12),(x,.007,-q-.001,f*1.14)]
  # Over the top, round the front and tucked back under to the palm.
  for a in (148,118,90,60,30,0,-30,-56):pts.append((x*(1-.03*(148-a)/200),q*sin(math.radians(a))+(.004 if a>90 else 0),q*cos(math.radians(a)),f*(1.03-.0007*(148-a))))
  parts.append(tube(spline(pts,3),12))
 front=R+2*F
 parts.append(tube(spline([(.020,-.050,back+.004,.0165),(.040,-R-.024,back+.012,.0150),(.0475,-R-.0145,.002,.0134),(.040,-R*.55-.006,front*.80,.0128),(.024,-.001,front+.0065,.0122),(.008,.004,front+.0075,.0112)],4),14))
 return leather(name,parts,1750),back
def flat(name):
 """Palm down on something: fingers together, thumb out. The surface is z = 0."""
 z=-.0135;parts=[slab((0,-.024,z-.001),(.042,.045,.0135)),tube([(0,-.05,z-.006,.0275),(0,-.075,z-.010,.0262),(0,-.10,z-.012,.0262)],18)]
 for x,f,l in zip(XS,(F,F*1.05,F,F*.92),(.070,.079,.073,.056)):parts.append(tube(spline([(x,.004,z,f*1.1),(x*1.05,.018+l*.3,z-.004,f*1.04),(x*1.10,.016+l*.7,z-.001,f),(x*1.12,.012+l,z+.0025,f*.92)],4),12))
 parts.append(tube(spline([(.022,-.048,z,.0165),(.043,-.030,z,.0148),(.058,-.010,z+.001,.0130),(.064,.010,z+.002,.0118)],4),14))
 return leather(name,parts,1450),z-.012
def finish(o,extra):
 """Knuckle patch and cuff go on as their own pieces, then everything is one object."""
 for e in extra:outward(e);e.data.shade_smooth();e.data.set_sharp_from_angle(angle=math.radians(48))
 bpy.ops.object.select_all(action='DESELECT')
 for e in [o,*extra]:e.select_set(True)
 bpy.context.view_layer.objects.active=o;bpy.ops.object.join();return o
def trim(back,knuckle):
 cuff=[(-.082,.0290,back),(-.080,.0325,back),(-.083,.0350,back),(-.092,.0350,back),(-.106,.0372,back),(-.118,.0400,back),(-.121,.0395,back),(-.120,.0350,back)]
 return [mesh('cuff',*rings(cuff),'Cuff'),mesh('patch',*slab((0,-.014,knuckle),(.0325,.0185,.0056),3.4,18,8),'Patch')]
grips=[]
for n,R in (('Grip_Pin',.0140),('Grip_Handle',.0230)):o,b=closed(n,R);grips.append(finish(o,trim(b,b-.0172)))
o,b=flat('Flat');grips.append(finish(o,trim(b,-.0265)))
# A short sleeve with soft folds and one reflective band. Its mouth goes inside the cuff.
WRIST=-.105
up=lambda rows:[(y-WRIST,r,0) for y,r in rows]
S=[(-.108,.0335),(-.118,.0350),(-.140,.0385),(-.152,.0372),(-.166,.0402)];B=[(-.166,.0412),(-.190,.0424)];E=[(-.190,.0412),(-.208,.0440),(-.222,.0428),(-.245,.0462),(-.262,.0452),(-.290,.0480),(-.294,.0440)]
sl=mesh('Sleeve',*rings(up(S)),'Sleeve');sleeve=finish(sl,[mesh('b',*rings(up(B)),'Band'),mesh('e',*rings(up(E)),'Sleeve')]);sleeve.name='Sleeve'
root=bpy.data.objects.new('work-gloves',None);bpy.context.collection.objects.link(root)
for o in [*grips,sleeve]:o.parent=root
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(OUT),export_format='GLB',use_selection=True,export_yup=True,export_apply=False,export_animations=False,export_cameras=False,export_lights=False,export_texcoords=False,export_morph=False)
tri=lambda o:(o.data.calc_loop_triangles(),len(o.data.loop_triangles))[1]
print('MODEL work-gloves',json.dumps({'bytes':OUT.stat().st_size,'triangles':{o.name:tri(o) for o in [*grips,sleeve]},'size':{o.name:[round(d,3) for d in (o.dimensions.x,o.dimensions.z,o.dimensions.y)] for o in [*grips,sleeve]}}),flush=True)
if PICTURES:
 s=bpy.context.scene;s.render.engine='BLENDER_WORKBENCH';s.display.shading.light='STUDIO';s.display.shading.color_type='MATERIAL';s.display.shading.show_cavity=True;s.display.shading.show_shadows=False;s.render.resolution_x=1500;s.render.resolution_y=1000
 cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));bpy.context.collection.objects.link(cam);s.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=.75
 bars=[]
 for i,(o,r) in enumerate(zip(grips,(.014,.023,0))):
  o.location.x=(i-1)*.24
  if r:b=mesh('bar',*tube([(-.05,0,0,r),(.09,0,0,r)],16),'Band');b.location.x=(i-1)*.24;bars.append(b)
 for name,d in (('palm',(.25,.35,1)),('back',(-.35,.5,-1)),('thumb',(1,.45,.55))):
  for i,o in enumerate(grips):
   if name=='thumb':o.location.x=(i-1)*.24*.5;o.location.y=(i-1)*.24*.9
   if name=='thumb' and i<2:bars[i].location=o.location
  e=Vector(bl(Vector(d).normalized()*1.2));cam.location=e+Vector((0,0,-.03));cam.rotation_euler=(-e).to_track_quat('-Z','Y').to_euler();sleeve.hide_render=True;s.render.filepath=str(PICTURES/f'glove-{name}.png');bpy.ops.render.render(write_still=True)
