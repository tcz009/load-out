"""Changeover and hoist kit: rolling riser, access steps, deck trolley, stage fan, impact driver,
marking tape, warning tape, tall ballast block, mesh crowd barrier, running order board,
show drone (crowd and close-up versions), the see-through LED mesh panels, riser skirt,
lighting cart, green Heras cloth, a crew phone grey event matting (loose, palleted, laid)
and a pallet bander: hand tool, strapping trolley, one strap loop and a snipped offcut;
and slip-on fork extensions for the F25 (as fitted, and stored on two bearers).
Run: blender -b -t 3 -P scripts/bake-changeover-kit.py [-- riser steps ... ] [--pictures DIR]
Original designs for the game. No maker, company, event or serial number is copied or written on anything.

glTF space: x to the item's left, y up, z to its front. 1 unit = 1 metre, ground at y=0 (the LED
panels are centred instead, exactly like led-cabinet-500 and led-cabinet-1000, and the phone's
origin is where the palm sits on its back).
Nearly everything on a model shares one material with a tiny colour strip, so a node is one draw.
Parts the game colours or writes on have a material of their own: BoardFace, Screen, DroneLamp, MarkingTape,
WarningTape, HerasCloth, PhoneScreen, EventMat.
"""
import bpy, json, math, sys, tempfile, traceback
import numpy as np
from pathlib import Path
from mathutils import Matrix, Vector
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'public/assets/festival-kit/models'
TMP=Path(tempfile.mkdtemp())
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
PICTURES=Path(ARGS[ARGS.index('--pictures')+1]) if '--pictures' in ARGS else None
pi,sin,cos=math.pi,math.sin,math.cos

# name: colour, metal, roughness
SWATCH={
 'alu':('b9bec2',.85,.38),'aludark':('8b9196',.8,.45),'galv':('a3abad',.75,.46),'steel':('70777c',.8,.42),'iron':('2b2d30',.55,.5),
 'black':('131417',.05,.55),'edge':('0c0d0e',0,.7),'hole':('050505',0,.95),'rubber':('17181a',0,.9),'nylon':('cdbfa3',0,.55),
 'ply':('a98a63',0,.8),'tread':('26272a',0,.92),'green':('49e23c',0,.6),'case':('1c1f23',.1,.55),'shell':('d9dcdc',.1,.42),
 'paint':('1b1c20',.3,.45),'graphite':('2c3036',.05,.5),'cream':('e4dcc6',0,.48),'grip':('15171a',0,.88),'amber':('ff9b21',0,.35),
 'red':('c2202b',0,.42),'grey':('9ba1a6',0,.42),'card':('b08a5c',0,.88),'yellow':('f7cf12',0,.5),'orange':('f07a1c',0,.45),
 'carbon':('34383d',.35,.42),'white':('eceeee',0,.5),'copper':('b06a3a',.9,.35),'board':('5a4230',0,.7),'cloth':('101113',0,.93),'hem':('0f2a20',0,.9),'phone':('22303c',.35,.32),'lens':('05070b',.2,.08),'concrete':('8f908c',0,.94),'matlight':('b9bfc3',0,.62),'matrib':('a3aab0',0,.66),'timber':('b08d62',0,.86),'timberdark':('8f6f4a',0,.9),'strap':('17181b',0,.5),'sleevepaint':('d8960f',0,.52),
}
hexrgb=lambda h:[int(h[i:i+2],16)/255 for i in (0,2,4)]
rng=np.random.default_rng(1228)
def noise(h,w,cells):
 """Soft random blotches, `cells` across."""
 cy=max(2,round(cells*h/w));g=rng.random((cy+1,cells+1));y=np.linspace(0,cy-1e-6,h);x=np.linspace(0,cells-1e-6,w)
 yi,xi=y.astype(int),x.astype(int);f=lambda t:t*t*(3-2*t);fy=f(y-yi)[:,None];fx=f(x-xi)[None]
 a=g[yi][:,xi];b=g[yi][:,xi+1];c=g[yi+1][:,xi];d=g[yi+1][:,xi+1];return (a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy
def deck_tile(h,w):
 """Worn non-slip board: grey-brown, a paler walked patch, dusty scuffs and a few drag marks."""
 v=.215+.05*(noise(h,w,5)-.5)+.05*(noise(h,w,40)-.5)+.035*(rng.random((h,w))-.5)+.10*np.clip(noise(h,w,4)-.56,0,1)
 for _ in range(26):
  y,x,a,n=rng.integers(4,h-4),rng.integers(4,w-4),rng.random()*.7-.35,int(rng.integers(8,44))
  for t in range(n):
   i,j=int(y+t*sin(a)),int(x+t*cos(a))
   if 0<=i<h and 0<=j<w:v[i,j]+=.055
 return np.stack([v*1.04,v*1.0,v*.955],-1)
def concrete_tile(h,w):
 """Cast concrete: cloudy grey, pin holes, a pour line and rain streaks from the top edge."""
 v=.565+.09*(noise(h,w,4)-.5)+.07*(noise(h,w,17)-.5)+.05*(noise(h,w,70)-.5)+.03*(rng.random((h,w))-.5)
 v-=np.linspace(0,1,h)[:,None]**3*.10*noise(h,w,22);v[int(h*.46):int(h*.46)+1]-=.045;v[:int(h*.05)]-=.05
 for _ in range(150):
  y,x=rng.integers(1,h-2),rng.integers(1,w-2);v[y,x]-=.17;v[y+1,x]+=.03
 return np.stack([v,v*.997,v*.97],-1)
def sleeve_tile(h,w):
 """Painted steel fork sleeve, unrolled: heel to tip across, round the section upwards (top face in the middle).
 Gives colour plus roughness and metal, so bare patches shine."""
 y=(np.mgrid[0:h,0:w][0]+.5)/h;x=(np.mgrid[0:h,0:w][1]+.5)/w;top=np.exp(-((y-.5)/.10)**4);under=np.exp(-((np.minimum(y,1-y))/.10)**4);edge=sum(np.exp(-((y-e)/.012)**2) for e in (.137,.363,.637,.863))
 # Bare steel at the tip, along the corners and in long rubs on the top and underside; the sides keep their paint.
 n=.30*noise(h,w,26)+.70*noise(h,w,120);k=n+.05*top+.12*under+.24*edge+.75*np.clip((x-.80)/.20,0,1)**1.3+.20*np.exp(-(x/.008)**2)
 for _ in range(330):
  j,L=int(rng.integers(0,h-1)),int(rng.integers(14,130));i=int(rng.integers(0,w-L));k[j:j+int(rng.integers(1,3)),i:i+L]+=(.05+.34*(top+under))[j,i]*np.sin(np.linspace(0,pi,L))
 m=np.clip((k-.76)/.07,0,1)[...,None];rust=np.clip(1-np.abs(k-.765)/.035,0,1)[...,None]*.35;v=(.93+.10*(noise(h,w,8)-.5))[...,None]
 paint=np.array([.86,.60,.10])*v;steel=np.array([.50,.515,.53])*(.86+.28*noise(h,w,60))[...,None];c=paint*(1-m)+steel*m;c=c*(1-rust)+np.array([.36,.21,.12])*rust
 return np.concatenate([c,.52-.12*m,.82*m],-1)
TILE={'deck':(deck_tile,112,256),'cast':(concrete_tile,224,256),'sleeve':(sleeve_tile,192,512)}

def solid(name,colour,metal=0,rough=.5,glow=None,strength=1,image=None,alpha=1,glowmap=None):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF']
 lin=lambda v:v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
 p.inputs['Base Color'].default_value=(*[lin(v) for v in hexrgb(colour)],1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if glow:p.inputs['Emission Color'].default_value=(*[lin(v) for v in hexrgb(glow)],1);p.inputs['Emission Strength'].default_value=strength
 if image:
  t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=image;m.node_tree.links.new(t.outputs[0],p.inputs['Base Color'])
 if glowmap:
  t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=glowmap;m.node_tree.links.new(t.outputs[0],p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=strength
 if alpha<1:p.inputs['Alpha'].default_value=alpha;m.surface_render_method='BLENDED';m.use_backface_culling=False
 return m
class Kit:
 """One model: its shared colour-strip material, painted patches and extra materials."""
 def __init__(s,name,tiles=(),extra=None):
  bpy.ops.wm.read_factory_settings(use_empty=True);s.name=name;s.extra=extra() if extra else {};s.world={}
  names=list(SWATCH);cell=8;W=512 if 'sleeve' in tiles else 256;rows=math.ceil(len(names)/(W//cell));H=rows*cell+sum(TILE[t][1] for t in tiles)
  col=np.zeros((H,W,3));mr=np.zeros((rows*cell,W,3));s.uv={};per=W//cell
  for i,n in enumerate(names):
   r,c=divmod(i,per);y,x=r*cell,c*cell;h,m,q=SWATCH[n];col[y:y+cell,x:x+cell]=hexrgb(h);mr[y:y+cell,x:x+cell]=(1,q,m);s.uv[n]=((x+cell/2)/W,(y+cell/2)/H)
  s.tiles={};y=rows*cell;full=np.zeros((H,W,3));full[:rows*cell]=mr
  for t in tiles:
   f,h,w=TILE[t];a=np.clip(f(h,w),0,1);col[y:y+h,:w]=a[...,:3];full[y:y+h,:w]=(1,.93 if t=='cast' else .86,0)
   if a.shape[2]>3:full[y:y+h,:w,1:]=a[...,3:]
   s.tiles[t]=(1/W,(y+1)/H,(w-1)/W,(y+h-1)/H);y+=h
  m=bpy.data.materials.new('KitPaint');m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF']
  a=s.image('colour',col,'sRGB','jpg' if tiles else 'png',t);b=s.image('surface',full[::4,::4] if tiles else full,'Non-Color','png',t)
  t.links.new(a.outputs[0],p.inputs['Base Color']);sep=t.nodes.new('ShaderNodeSeparateColor');t.links.new(b.outputs[0],sep.inputs[0])
  t.links.new(sep.outputs['Green'],p.inputs['Roughness']);t.links.new(sep.outputs['Blue'],p.inputs['Metallic']);s.mat=m
 def image(s,kind,rgb,space,ext,tree):
  h,w,_=rgb.shape;im=bpy.data.images.new(kind,w,h,alpha=False);im.colorspace_settings.name=space
  im.pixels=np.concatenate([rgb,np.ones((h,w,1))],-1).astype('f').ravel();f=TMP/f'{s.name}-{kind}.{ext}'
  im.filepath_raw=str(f);im.file_format='JPEG' if ext=='jpg' else 'PNG';im.save(quality=88) if ext=='jpg' else im.save()
  bpy.data.images.remove(im);im=bpy.data.images.load(str(f));im.colorspace_settings.name=space;im.pack();node=tree.nodes.new('ShaderNodeTexImage');node.image=im;return node
 def obj(s,part,name,parent=None,at=(0,0,0),smooth=50,weighted=True):
  """`part` is drawn where it sits on the model; `at` is where it turns or lifts from."""
  me=bpy.data.meshes.new(name);me.from_pydata([(p[0]-at[0],-(p[2]-at[2]),p[1]-at[1]) for p in part.v],[],part.f)
  mats=[];layer=me.uv_layers.new(name='UVMap')
  for poly,c,own in zip(me.polygons,part.c,part.u):
   mt=s.extra.get(c,s.mat)
   if mt not in mats:mats.append(mt);me.materials.append(mt)
   poly.material_index=mats.index(mt)
   for k,li in enumerate(poly.loop_indices):
    if c in s.tiles:u0,v0,u1,v1=s.tiles[c];u,v=own[k];layer.data[li].uv=(u0+(u1-u0)*u,v0+(v1-v0)*v)
    elif own:layer.data[li].uv=own[k]
    else:layer.data[li].uv=s.uv.get(c,(0,0))
  me.shade_smooth();me.set_sharp_from_angle(angle=math.radians(smooth))
  o=s.place(name,me,parent,at)
  if weighted:
   m=o.modifiers.new('w','WEIGHTED_NORMAL');m.keep_sharp=True;m.weight=70;bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.ops.object.modifier_apply(modifier='w')
  return o
 def place(s,name,me=None,parent=None,at=(0,0,0),yaw=0):
  """Another copy of a mesh (stored once in the file), or an empty when there is no mesh."""
  o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);s.world[name]=at;b=s.world[parent.name] if parent else (0,0,0)
  if parent:o.parent=parent
  o.location=(at[0]-b[0],-(at[2]-b[2]),at[1]-b[1]);o.rotation_euler[2]=yaw;return o
 def export(s,morph=False):
  bpy.ops.object.select_all(action='SELECT');f=OUT/(s.name+'.glb')
  bpy.ops.export_scene.gltf(filepath=str(f),export_format='GLB',use_selection=True,export_yup=True,export_apply=False,export_animations=False,export_cameras=False,export_lights=False,export_image_format='AUTO',export_morph=morph,export_morph_normal=False,export_vertex_color='ACTIVE',export_extras=True)
  bpy.context.view_layer.update();lo=[9e9]*3;hi=[-9e9]*3;tris=draws=0
  for o in bpy.data.objects:
   if o.type!='MESH':continue
   o.data.calc_loop_triangles();tris+=len(o.data.loop_triangles);draws+=len({p.material_index for p in o.data.polygons})
   for v in o.data.vertices:
    w=o.matrix_world@v.co
    for i,a in enumerate((w.x,w.z,-w.y)):lo[i]=min(lo[i],a);hi[i]=max(hi[i],a)
  print('MODEL',s.name,json.dumps({'bytes':f.stat().st_size,'triangles':tris,'draws':draws,'size':[round(b-a,3) for a,b in zip(lo,hi)],'low':[round(a,3) for a in lo]}),flush=True)

class Part:
 """A growing mesh in glTF space: points, faces, a colour name per face and optional picture coordinates."""
 def __init__(s):s.v=[];s.f=[];s.c=[];s.u=[]
 def add(s,v,f,c,uv=None):
  n=len(s.v);s.v+=[tuple(p) for p in v];s.f+=[tuple(n+i for i in q) for q in f];s.c+=[c]*len(f) if isinstance(c,str) else list(c);s.u+=uv or [None]*len(f)
 def closed(s,v,f,c,uv=None):
  """Adds a watertight piece and turns it right side out if it was drawn inside out."""
  v=[Vector(p) for p in v];m=sum(v,Vector())/len(v);vol=sum((v[q[0]]-m).dot((v[q[i]]-m).cross(v[q[i+1]]-m)) for q in f for i in range(1,len(q)-1))
  if vol<0:f=[tuple(reversed(q)) for q in f];uv=uv and [u and u[::-1] for u in uv]
  s.add(v,f,c,uv)
 def join(s,q,m=None):s.add([m@Vector(p) for p in q.v] if m else q.v,q.f,q.c,q.u)
 def box(s,x,y,z,w,h,d,c,b=0,top=None,skip=''):
  """Box with a small chamfer `b`; `top` paints the upper face with another colour or patch."""
  W,H,D=w/2,h/2,d/2;S=(-1,1);ctr=Vector((x,y,z))
  if b<=0:
   v=[(i*W,j*H,k*D) for i in S for j in S for k in S];f={'l':(0,1,3,2),'r':(4,6,7,5),'d':(0,4,5,1),'u':(2,3,7,6),'n':(0,2,6,4),'f':(1,5,7,3)};names=[k for k in f if k not in skip];f=[f[k] for k in names];up=names.index('u') if 'u' in names else -1
  else:
   v=[];ix={}
   for i in S:
    for j in S:
     for k in S:
      for a,p in enumerate(((i*W,j*(H-b),k*(D-b)),(i*(W-b),j*H,k*(D-b)),(i*(W-b),j*(H-b),k*D))):ix[i,j,k,a]=len(v);v.append(p)
   q=((-1,-1),(1,-1),(1,1),(-1,1));f=[tuple(ix[i,1,j,1] for i,j in q)];up=0
   f+=[tuple(ix[i,-1,j,1] for i,j in q)]+[tuple(ix[e,i,j,0] for i,j in q) for e in S]+[tuple(ix[i,j,e,2] for i,j in q) for e in S]
   for i in S:
    for j in S:f+=[(ix[i,j,-1,0],ix[i,j,1,0],ix[i,j,1,1],ix[i,j,-1,1]),(ix[i,-1,j,0],ix[i,1,j,0],ix[i,1,j,2],ix[i,-1,j,2]),(ix[-1,i,j,1],ix[1,i,j,1],ix[1,i,j,2],ix[-1,i,j,2])]
    for j in S:
     for k in S:f.append((ix[i,j,k,0],ix[i,j,k,1],ix[i,j,k,2]))
  out=[]
  for q in f:
   a,b1,c1=(Vector(v[i]) for i in q[:3]);n=(b1-a).cross(c1-a);out.append(q if n.dot(sum((Vector(v[i]) for i in q),Vector()))>0 else q[::-1])
  cs=[c]*len(out);uv=[None]*len(out)
  if top and up>=0:cs[up]=top;uv[up]=[((v[i][0]+W)/w,1-(v[i][2]+D)/d) for i in out[up]]
  s.add([Vector(p)+ctr for p in v],out,cs,uv)
 def bar(s,a,b,w,h,c,ch=0,up=(0,1,0)):
  """A straight box section from a to b, w across and h along `up`."""
  a,b=Vector(a),Vector(b);z=(b-a).normalized();x=Vector(up).cross(z).normalized();y=z.cross(x);q=Part();q.box(0,0,0,w,h,(b-a).length,c,ch)
  m=Matrix((x,y,z)).transposed().to_4x4();m.translation=(a+b)/2;s.join(q,m)
 def tube(s,a,b,r,c,n=8,r2=None,caps=True):s.sweep([a,b],r,c,n,caps=caps,r2=r2)
 def sweep(s,pts,r,c,n=8,closed=False,caps=True,r2=None):
  """A round bar along a line of points."""
  p=[Vector(q) for q in pts];k=len(p);rows=[];u=None
  for i in range(k):
   a,b=(p[i-1],p[(i+1)%k]) if closed else (p[max(0,i-1)],p[min(k-1,i+1)]);d=(b-a).normalized()
   if u is None:u=d.cross(Vector((0,1,0)));u=(d.cross(Vector((1,0,0))) if u.length<.1 else u).normalized()
   else:u=(u-d*u.dot(d)).normalized()
   w=d.cross(u);q=r if r2 is None else r+(r2-r)*i/(k-1);stretch=1
   if 0<i<k-1 or closed:stretch=1/max(.5,cos((p[i]-p[i-1]).angle(p[(i+1)%k]-p[i])/2))
   rows.append([p[i]+(u*cos(2*pi*(j+.5)/n)+w*sin(2*pi*(j+.5)/n))*q*stretch**.5 for j in range(n)])
  v=[q for row in rows for q in row];m=k if closed else k-1;f=[(i*n+j,i*n+(j+1)%n,(i+1)%k*n+(j+1)%n,(i+1)%k*n+j) for i in range(m) for j in range(n)]
  if caps and not closed:f+=[tuple(reversed(range(n))),tuple(range((k-1)*n,k*n))]
  s.closed(v,f,c)
 def lathe(s,at,axis,profile,c,n=20,turn=0):
  """profile [(along,radius)...] turned about `axis` from `at`; c is one colour or one per band."""
  d=Vector(axis).normalized();u=d.cross(Vector((0,1,0)));u=(d.cross(Vector((1,0,0))) if u.length<.1 else u).normalized();w=d.cross(u);at=Vector(at);v=[];f=[];cs=[];ring=[]
  for t,r in profile:
   if r<1e-6:ring.append([len(v)]*n);v.append(at+d*t)
   else:ring.append(list(range(len(v),len(v)+n)));v+=[at+d*t+(u*cos(2*pi*i/n+turn)+w*sin(2*pi*i/n+turn))*r for i in range(n)]
  for j in range(len(ring)-1):
   for i in range(n):
    q=(ring[j][i],ring[j][(i+1)%n],ring[j+1][(i+1)%n],ring[j+1][i]);q=tuple(dict.fromkeys(q))
    if len(q)>2:f.append(q);cs.append(c if isinstance(c,str) else c[j])
  s.closed(v,f,cs)
 def ring(s,at,axis,R,r,c,n=24,m=5):s.lathe(at,axis,[(r*sin(2*pi*i/m),R+r*cos(2*pi*i/m)) for i in range(m+1)],c,n)
 def disc(s,at,axis,r,c,n=8):
  d=Vector(axis).normalized();u=d.cross(Vector((0,1,0)));u=(d.cross(Vector((1,0,0))) if u.length<.1 else u).normalized();w=d.cross(u)
  s.add([Vector(at)+(u*cos(2*pi*i/n)+w*sin(2*pi*i/n))*r for i in range(n)],[tuple(range(n))],c)
 def loft(s,rows,c,caps=True):
  """Closed cross-sections of equal length, joined into one skin; c is one colour or f(row,point)."""
  k,n=len(rows),len(rows[0]);v=[p for r in rows for p in r];f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(k-1) for j in range(n)];cs=[c if isinstance(c,str) else c(i,j) for i in range(k-1) for j in range(n)]
  if caps:f+=[tuple(reversed(range(n))),tuple(range((k-1)*n,k*n))];cs+=[c if isinstance(c,str) else c(0,0),c if isinstance(c,str) else c(k-2,0)]
  s.closed(v,f,cs)
 def prism(s,outline,depth,c,b=0,m=None):
  """An (x,y) outline given thickness along z with chamfered edges."""
  n=len(outline);P=[Vector((*p,)) for p in outline];area=sum(P[i-1].x*P[i].y-P[i].x*P[i-1].y for i in range(n));P=P if area>0 else P[::-1];ins=[]
  for i in range(n):
   e1=(P[i]-P[i-1]).normalized();e2=(P[(i+1)%n]-P[i]).normalized();n1=Vector((-e1.y,e1.x));n2=Vector((-e2.y,e2.x));k=n1+n2;ins.append(P[i]+k*(b/max(.3,1+n1.dot(n2))))
  rows=[(ins,-depth/2),(P,-depth/2+b),(P,depth/2-b),(ins,depth/2)] if b else [(P,-depth/2),(P,depth/2)];q=Part();q.loft([[(p.x,p.y,z) for p in r] for r,z in rows],c);s.join(q,m)
def fillet(pts,r,seg=4,closed=False):
 """Rounds the corners of a line of points."""
 p=[Vector(q) for q in pts];n=len(p);out=[]
 for i in range(n):
  if not closed and i in (0,n-1):out.append(p[i]);continue
  a,b,c=p[i-1],p[i],p[(i+1)%n];u,w=(a-b).normalized(),(c-b).normalized();half=u.angle(w)/2
  if half>pi/2-.01:out.append(b);continue
  t=min(r/math.tan(half),(a-b).length*.49,(c-b).length*.49);A,C=b+u*t,b+w*t
  for k in range(seg+1):e=k/seg;out.append(A*(1-e)**2+b*(2*e*(1-e))+C*e*e)
 return out
def oval(cx,cy,cz,rx,rz,n=20,p=2.6,axis='y'):
 """A soft rounded-square cross-section."""
 f=lambda v:math.copysign(abs(v)**(2/p),v);o=[]
 for i in range(n):
  a=2*pi*i/n;u,w=f(cos(a))*rx,f(sin(a))*rz;o.append((cx+u,cy,cz+w) if axis=='y' else (cx+u,cy+w,cz))
 return o

# ---------- the 8 x 4 ft lattice deck, its legs and castors ----------
L,W,DH=2.44,1.22,.17
LEGS={'FL':(1,1),'FR':(-1,1),'BL':(1,-1),'BR':(-1,-1)}
LX,LZ=L/2-.068,W/2-.068
def deck(y=0):
 p=Part();p.box(0,y+.160,0,L,.020,W,'edge',.004,top='deck');p.box(0,y+.149,0,L-.09,.004,W-.09,'ply')
 for s in (-1,1):
  p.box(0,y+.126,s*(W/2-.022),L-.008,.048,.036,'alu',.004);p.box(0,y+.014,s*(W/2-.022),L-.008,.028,.030,'alu',.004)
  p.box(s*(L/2-.022),y+.126,0,.036,.048,W-.085,'alu',.004);p.box(s*(L/2-.022),y+.014,0,.030,.028,W-.085,'alu',.004)
  for n,span,at in ((14,L-.10,lambda u,h:(u,y+h,s*(W/2-.022))),(7,W-.12,lambda u,h:(s*(L/2-.022),y+h,u))):
   for i in range(n):
    a,b=-span/2+span*i/n,-span/2+span*(i+1)/n;p.tube(at(a,.026 if i%2 else .104),at(b,.104 if i%2 else .026),.0068,'alu',5,caps=False)
  # Bolt holes and the long slot down each rail, where decks are bolted together.
  for i in range(8):p.disc((-1.05+i*.30,y+.128,s*(W/2-.0032)),(0,0,s),.0075,'hole',7)
  p.box(.15,y+.128,s*(W/2-.0036),.07,.012,.002,'hole')
  for i in range(3):p.disc((s*(L/2-.0032),y+.128,-.36+i*.36),(s,0,0),.0075,'hole',7)
 for x in (-.72,-.24,.24,.72):p.box(x,y+.132,0,.04,.034,W-.08,'aludark')
 for a,b in LEGS.values():
  p.box(a*(LX-.032),y+.085,b*LZ,.012,.130,.062,'aludark');p.box(a*LX,y+.085,b*(LZ-.032),.062,.130,.012,'aludark')
  p.tube((a*(LX-.028),y+.060,b*LZ),(a*(LX-.075),y+.060,b*LZ),.007,'steel',6);p.lathe((a*(LX-.075),y+.060,b*LZ),(-a,0,0),[(0,.001),(0,.016),(.012,.018),(.016,.001)],'iron',8)
 return p
def leg_tube(top):
 """Tube, black drive-on sleeve and the spring button. Drawn standing on x=z=0."""
 p=Part();p.lathe((0,0,0),(0,1,0),[(.300,.0245),(top,.0245),(top,.0205),(top-.02,.0205)],'alu',14)
 p.lathe((0,0,0),(0,1,0),[(.196,.028),(.205,.0315),(.322,.0315),(.330,.029),(.330,.0245)],'iron',14)
 p.tube((-.030,.285,0),(-.052,.285,0),.0045,'steel',6);p.tube((-.050,.287,0),(-.056,.250,0),.0045,'steel',6)
 p.lathe((0,.232,.030),(0,0,1),[(0,.0095),(.006,.0095),(.008,.007),(.008,0)],'steel',6);return p
def fork():
 """Swivel crown and fork: turns about y."""
 p=Part();p.lathe((0,0,0),(0,1,0),[(.158,0),(.158,.034),(.166,.049),(.176,.052),(.186,.049),(.190,.041),(.196,.036),(.203,.030)],'steel',18)
 for s in (-1,1):
  p.prism([(-.026,.158),(.020,.158),(.046,.088),(.042,.062),(.026,.052),(.008,.062)],.006,'steel',.0015,Matrix(((0,0,1,s*.030),(0,1,0,0),(1,0,0,0),(0,0,0,1))))
 p.box(0,.157,-.004,.066,.006,.046,'steel');p.lathe((-.033,.075,.024),(-1,0,0),[(0,.012),(.007,.012),(.009,.009),(.009,0)],'steel',6)
 p.tube((-.034,.075,.024),(.040,.075,.024),.007,'steel',6);return p
def wheel():
 """Pale nylon wheel on a hub: turns about x."""
 p=Part();p.lathe((0,.075,.024),(1,0,0),[(-.021,.017),(-.021,.030),(-.012,.034),(-.012,.053),(-.020,.058),(-.021,.068),(-.014,.075),(.014,.075),(.021,.068),(.020,.058),(.012,.053),(.012,.034),(.021,.030),(.021,.017)],['steel','steel','nylon','nylon']+['nylon']*5+['nylon','nylon','steel','steel'],24);return p
def brake():
 """Bent screw handle at the axle: turns about x. Rest is let off, handle up."""
 p=Part();p.lathe((.033,.075,.024),(1,0,0),[(0,.013),(.010,.013),(.012,.010),(.012,0)],'iron',8)
 p.sweep(fillet([(.040,.075,.024),(.070,.075,.024),(.070,.122,.030)],.012,3),.0055,'steel',7);p.lathe((.070,.118,.0295),(0,.99,.12),[(0,.0055),(.002,.0078),(.016,.0078),(.019,.004),(.019,0)],'red',8);return p
def undercarriage(k,root,top,legname='Leg',spots=None):
 shared=None
 for key,(x,z) in (spots or {n:(a*LX,b*LZ) for n,(a,b) in LEGS.items()}).items():
  at=(x,0,z);add=lambda q,o:(q[0]+o[0],q[1]+o[1],q[2]+o[2])
  if not shared:
   shared=[]
   for q,name,o in ((leg_tube(top),legname,(0,0,0)),(fork(),'Castor',(0,.18,0)),(wheel(),'Wheel',(0,.075,.024)),(brake(),'Brake',(.033,.075,.024))):ob=k.obj(q,name,None,o);shared.append((ob.data,name,o));bpy.data.objects.remove(ob)
  par=root
  for me,name,o in shared:
   ob=k.place(f'{name}_{key}',me,par if name!='Brake' else castor,add(at,o));me.name=name
   if name in (legname,'Castor'):par=ob
   if name=='Castor':castor=ob
def riser():
 k=Kit('stage-rolling-riser',('deck',));r=k.place('RollingRiser');k.obj(deck(.73),'Deck',r,(0,.73,0));undercarriage(k,r,.862);k.export()

def steps():
 """Three treads up to a 0.9 m riser. The top edge sits against the deck at z=0."""
 k=Kit('stage-riser-steps');r=k.place('RiserSteps');p=Part();G,R=.28,.225
 for s in (-1,1):
  x=s*.455;p.bar((x,.845,.01),(x,.105,.930),.034,.075,'alu',.004);p.bar((x+s*.032,.690,.035),(x+s*.032,.040,.845),.030,.055,'paint',.004)
  p.bar((x+s*.032,.0,.035),(x+s*.032,.870,.035),.040,.040,'paint',.004,up=(0,0,1));p.bar((x,.02,.055),(x,.02,.95),.034,.030,'paint',.003)
  p.bar((x,.03,.930),(x,.16,.930),.034,.034,'alu',.003,up=(0,0,1))
  for z in (.055,.945):p.box(x,.006,z,.055,.012,.055,'rubber',.003)
  for i in range(3):
   z=.14+(2-i)*G;y=R*(i+1);p.prism([(z-.115,y-.034),(z+.115,y-.034),(z+.115,y-.052),(z-.020,y-.150),(z-.115,y-.150)],.006,'alu',.0015,Matrix(((0,0,1,s*.436),(0,1,0,0),(1,0,0,0),(0,0,0,1))))
   for q in (-.08,.0):p.lathe((x+s*.017,y-.075-.03*(q<0),z+q),(s,0,0),[(0,.010),(.005,.010),(.007,.007),(.007,0)],'steel',6)
 for i in range(3):
  z=.14+(2-i)*G;y=R*(i+1);p.box(0,y-.014,z,.866,.028,G-.006,'tread',.004);p.box(0,y-.020,z+G/2,.872,.040,.022,'aludark',.003);p.box(0,y+.0012,z+G/2-.030,.862,.0024,.046,'green')
 p.box(0,.800,.018,.876,.070,.032,'alu',.004);p.box(0,.30,.035,.92,.04,.03,'paint',.003);p.box(0,.022,.930,.88,.030,.030,'alu',.003)
 for x in (-.30,.30):p.lathe((x,.800,.034),(0,0,1),[(0,.008),(.012,.008),(.012,.020),(.018,.024),(.030,.024),(.034,.018),(.034,0)],'iron',10)
 k.obj(p,'Steps',r)
 for name,s in (('Handrail_Left',1),('Handrail_Right',-1)):
  p=Part();x=s*.487+s*.034;lo,hi=(x,.10,.80),(x,1.13,.80);p.bar(lo,hi,.036,.036,'paint',.004,up=(0,0,1));p.bar((x,.55,.035),(x,1.80,.035),.036,.036,'paint',.004,up=(0,0,1))
  m=(1.80-1.13)/.765;p.bar((x,1.13-m*.05+.012,.85),(x,1.80+m*.03+.012,.005),.042,.034,'paint',.006);p.bar((x,.63,.80),(x,1.30,.035),.026,.026,'paint',.003)
  for y,z in ((.16,.80),(.62,.035),(.80,.035)):p.lathe((x+s*.018,y,z),(s,0,0),[(0,.011),(.006,.011),(.008,.008),(.008,0)],'steel',6)
  k.obj(p,name,r,(x,.10,.42))
 k.export()

def trolley(load):
 """The same deck on short castor legs, with a black end frame each side of the stack."""
 k=Kit('stage-deck-trolley-'+('loaded' if load else 'empty'),('deck',));r=k.place('DeckTrolley');Y=.40;bed=k.obj(deck(0),'Bed',r).data;bed.name='Deck8x4';bpy.data.objects['Bed'].location=(0,0,Y);k.world['Bed']=(0,Y,0)
 undercarriage(k,r,Y+.132)
 for name,s in (('EndFrame_Left',1),('EndFrame_Right',-1)):
  p=Part();x=s*(L/2+.030)
  for z in (-.47,.47):
   p.box(x-s*.004,Y+.085,z,.050,.165,.062,'aludark',.004);p.bar((x,Y+.010,z),(x,1.72,z),.040,.040,'paint',.004,up=(0,0,1));p.box(x,1.725,z,.044,.012,.044,'rubber',.004)
   p.lathe((x+s*.021,Y+.085,z),(s,0,0),[(0,.007),(.014,.007),(.014,.018),(.020,.021),(.030,.021),(.033,.016),(.033,0)],'red',10)
  for y in (.72,1.36,1.66):p.box(x,y,0,.034,.034,.90,'paint',.003)
  p.bar((x,.735,-.45),(x,1.345,.45),.010,.034,'paint',.002);p.sweep(fillet([(x+s*.010,1.02,-.45),(x+s*.085,1.02,-.45),(x+s*.085,1.02,.45),(x+s*.010,1.02,.45)],.045,4),.0145,'steel',9);p.tube((x+s*.085,1.02,-.36),(x+s*.085,1.02,.36),.0185,'rubber',10)
  k.obj(p,name,r,(x,Y,0))
 if load:
  for i,(dx,dz) in enumerate(((.002,.004),(-.003,-.012),(.004,.016),(0,-.006),(-.004,.021),(.003,-.018),(-.002,.030))):k.place(f'Deck_{i+1}',bed,r,(dx,Y+DH*(i+1)+.0005*(i+1),dz))
 k.export()

def fan():
 k=Kit('stage-fan');r=k.place('StageFan');p=Part();CW,CH,CD=.62,.50,.50;y0=.018
 p.box(0,y0+CH/2,0,CW-.012,CH-.012,CD-.012,'case')
 for a in (-1,1):
  for b in (-1,1):
   p.box(0,y0+CH/2+a*(CH/2-.012),b*(CD/2-.012),CW-.05,.026,.026,'alu',.004);p.box(a*(CW/2-.012),y0+CH/2,b*(CD/2-.012),.026,CH-.05,.026,'alu',.004);p.box(a*(CW/2-.012),y0+CH/2+b*(CH/2-.012),0,.026,.026,CD-.05,'alu',.004)
   for c in (-1,1):p.box(a*(CW/2-.018),y0+CH/2+c*(CH/2-.018),b*(CD/2-.018),.046,.046,.046,'galv',.013)
   p.box(a*.24,.010,b*.18,.05,.020,.05,'rubber',.006)
 p.box(0,y0+.355,CD/2-.003,CW-.05,.030,.014,'alu',.003);p.box(0,y0+.355,-CD/2+.003,CW-.05,.030,.014,'alu',.003)
 for x in (-.17,.17):
  for s in (-1,1):p.box(x,y0+.355,s*(CD/2+.001),.105,.105,.006,'galv',.002);p.box(x,y0+.355,s*(CD/2+.006),.058,.026,.010,'steel',.003);p.lathe((x,y0+.355,s*(CD/2+.004)),(0,0,s),[(0,.020),(.007,.018),(.007,0)],'aludark',10)
 for s in (-1,1):
  p.box(s*(CW/2-.002),y0+.21,0,.010,.12,.19,'galv',.003);p.box(s*(CW/2+.004),y0+.21,0,.002,.088,.155,'hole');p.sweep(fillet([(s*(CW/2+.004),y0+.235,-.06),(s*(CW/2+.022),y0+.235,-.06),(s*(CW/2+.022),y0+.235,.06),(s*(CW/2+.004),y0+.235,.06)],.012,2),.0075,'rubber',7)
 k.obj(p,'Case',r);TOP=y0+CH;C=(0,TOP+.315,0)
 p=Part();X=.292
 p.box(0,TOP+.009,0,.36,.018,.26,'black',.005);p.sweep(fillet([(-X,C[1]+.03,0),(-X,TOP+.034,0),(X,TOP+.034,0),(X,C[1]+.03,0)],.07,5),.0155,'black',9)
 for s in (-1,1):p.box(s*.11,TOP+.026,0,.045,.026,.05,'iron',.004);p.lathe((s*X,C[1],0),(s,0,0),[(-.017,.030),(.017,.030),(.017,0)],'black',14);p.lathe((s*(X+.017),C[1],0),(s,0,0),[(0,.010),(.008,.010),(.008,.024),(.014,.029),(.032,.029),(.037,.022),(.037,0)],'rubber',9)
 yoke=k.obj(p,'Yoke',r,(0,TOP,0));p=Part();cx,cy,cz=C;N=32
 # White drum, open both ends, and an eight-sided black front frame round a circular mouth.
 p.lathe(C,(0,0,1),[(.085,.232),(.060,.244),(-.110,.244),(-.150,.232),(-.165,.205),(-.160,.200),(-.140,.214),(.085,.214)],['shell','shell','shell','shell','black','black','black'],N)
 def octagon(R,z):
  o=[]
  for i in range(N):a=2*pi*(i+.5)/N;q=(a+pi/8)%(pi/4)-pi/8;o.append((cx+R*cos(a)/cos(q),cy+R*sin(a)/cos(q),cz+z))
  return o
 circle=lambda R,z:[(cx+R*cos(2*pi*(i+.5)/N),cy+R*sin(2*pi*(i+.5)/N),cz+z) for i in range(N)]
 rows=[circle(.214,.080),octagon(.250,.080),octagon(.256,.088),octagon(.256,.128),octagon(.246,.140),circle(.216,.140),circle(.205,.128),circle(.205,.080)];rows.append(rows[0]);p.loft(rows,'black',caps=False)
 for z,R in ((.126,(.045,.098,.150,.204)),(-.158,(.045,.125,.202))):
  for q in R:p.ring((cx,cy,cz+z),(0,0,1),q,.0022,'steel',28,4)
  p.lathe((cx,cy,cz+z),(0,0,1 if z>0 else -1),[(-.004,.046),(.004,.046),(.010,.036),(.012,0)],'black',18)
  for i in range(20 if z>0 else 12):
   a=2*pi*i/(20 if z>0 else 12);e=.35 if z>0 else 0;m=.120;pts=[(cx+.045*cos(a),cy+.045*sin(a),cz+z)]+([(cx+m*cos(a+e*.45),cy+m*sin(a+e*.45),cz+z+.004)] if e else [])+[(cx+.206*cos(a+e),cy+.206*sin(a+e),cz+z)];p.sweep(pts,.0019,'steel',4,caps=False)
 p.lathe((cx,cy,cz-.150),(0,0,1),[(0,0),(0,.058),(.070,.062),(.090,.050),(.090,0)],'iron',18)
 for a in (pi/2,pi*7/6,pi*11/6):p.bar((cx+.05*cos(a),cy+.05*sin(a),cz-.12),(cx+.218*cos(a),cy+.218*sin(a),cz-.12),.020,.006,'iron',up=(0,0,1))
 for s in (-1,1):p.lathe((cx+s*.236,cy,cz),(s,0,0),[(0,.034),(.024,.030),(.040,.018),(.040,0)],'black',12)
 p.box(cx,cy-.262,cz-.050,.130,.052,.090,'black',.008);p.lathe((cx-.030,cy-.262,cz-.096),(0,0,-1),[(0,.016),(.014,.014),(.014,0)],'grey',10);p.box(cx+.030,cy-.258,cz-.097,.022,.016,.006,'red',.002)
 p.sweep(fillet([(cx+.045,cy-.275,cz-.095),(cx+.06,cy-.285,cz-.17),(cx+.10,TOP+.012,cz-.20),(cx+.22,TOP+.008,cz-.215)],.05,5),.0055,'rubber',6)
 p.sweep(fillet([(cx-.075,cy+.238,cz-.04),(cx-.075,cy+.285,cz-.04),(cx+.075,cy+.285,cz-.04),(cx+.075,cy+.238,cz-.04)],.022,3),.0085,'black',8)
 head=k.obj(p,'Head',yoke,C);p=Part();p.lathe((cx,cy,cz-.040),(0,0,1),[(0,0),(0,.048),(.062,.048),(.082,.038),(.090,.018),(.092,0)],'graphite',18)
 for b in range(7):
  rows=[[],[]]
  for i in range(6):
   t=i/5;R=.040+(.196-.040)*t;tw=1.02-.55*t;ch=.050+.034*sin(pi*(.15+.75*t));lead=.16*t
   for side in (0,1):
    row=[]
    for j in range(4):u=j/3-.5;a=2*pi*b/7+lead+u*ch*cos(tw)/max(.05,R)*1.25;z=-.006+u*ch*sin(tw)*1.3-.010*(1-4*u*u)+side*.0035;row.append((cx+R*cos(a),cy+R*sin(a),cz+z))
    rows[side].append(row)
  v=[q for side in rows for row in side for q in row];f=[]
  for i in range(5):
   for j in range(3):a=i*4+j;f+=[(a,a+1,a+5,a+4),(a+24,a+28,a+29,a+25)]
  rim=[j for j in range(4)]+[i*4+3 for i in range(1,6)]+[20+j for j in (2,1,0)]+[i*4 for i in (4,3,2,1)];f+=[(rim[i],rim[i]+24,rim[(i+1)%len(rim)]+24,rim[(i+1)%len(rim)]) for i in range(len(rim))];p.closed(v,f,'grey')
 k.obj(p,'Blades',head,C,smooth=40);k.export()

def driver():
 k=Kit('stage-impact-driver');r=k.place('ImpactDriver');p=Part();H=.202
 # Slide-on battery, foot, grip and motor body are one soft-edged skin each.
 p.loft([oval(0,.000,-.004,.033,.052,20,5),oval(0,.004,-.004,.0365,.0565,20,5),oval(0,.040,-.004,.0365,.0565,20,5),oval(0,.045,-.004,.034,.054,20,5)],'graphite')
 p.box(0,.0225,-.004,.0755,.006,.100,'cream',.002)
 for i in range(4):p.lathe((-.012+i*.008,.034,.0515),(0,0,1),[(0,.0022),(.0016,.0018),(.0016,0)],'green',6)
 for s in (-1,1):p.box(s*.0365,.036,.020,.004,.012,.022,'red',.0015)
 p.loft([oval(0,.046,-.004,.0335,.050,20,4),oval(0,.052,-.004,.034,.050,20,4),oval(0,.060,-.006,.027,.038,20,3),oval(0,.072,-.011,.0190,.0255,20,2.6),oval(0,.100,-.014,.0170,.0225,20,2.4),oval(0,.130,-.016,.0165,.0220,20,2.4),oval(0,.158,-.017,.0180,.0255,20,2.4),oval(0,.180,-.016,.0215,.0330,20,2.4)],lambda i,j:'graphite' if i<2 else 'cream' if i==2 else 'grip' if (3<=j%10<=7 or i>5) else 'graphite')
 ax=(0,0,1);at=(0,H,0)
 p.lathe(at,ax,[(-.074,0),(-.074,.018),(-.071,.025),(-.064,.0295),(-.046,.0315),(-.044,.0305),(-.040,.0305),(-.038,.0320),(.012,.0320),(.016,.0305),(.018,.0305)],['grip','grip','grip','grip','edge','edge','edge','cream','graphite','graphite'],24)
 p.lathe(at,ax,[(.016,.0300),(.030,.0290),(.052,.0240),(.062,.0215),(.066,.0190),(.066,.0125)],['iron']*5,24);p.lathe(at,ax,[(.064,.0125),(.082,.0125),(.084,.0110),(.084,.0060),(.070,.0060)],'steel',16);p.ring((0,H,.071),ax,.0128,.0011,'edge',16,4)
 p.box(0,H+.0305,-.012,.020,.006,.050,'graphite',.0025)
 for s in (-1,1):
  for i in range(5):p.box(s*.0308,H+.004,-.034+i*.0085,.003,.022,.0038,'hole')
 for a in (.7,pi-.7,-pi/2):p.lathe((.0225*cos(a),H+.0225*sin(a),.0525),ax,[(0,.0030),(.0045,.0026),(.0045,0)],'white',7)
 p.box(0,.170,.013,.046,.009,.012,'red',.003);p.bar((.034,.052,-.030),(.034,.052,.018),.004,.016,'steel',.001);p.sweep(fillet([(.034,.048,-.03),(.044,.046,-.03),(.045,.010,-.028),(.041,.006,-.028)],.006,3),.0022,'steel',5)
 k.obj(p,'Body',r,(0,0,0),smooth=44);p=Part();p.loft([oval(0,.126,.0095,.0085,.0060,12,2.4),oval(0,.138,.0145,.0090,.0080,12,2.4),oval(0,.152,.0165,.0090,.0085,12,2.4),oval(0,.162,.0130,.0085,.0075,12,2.4)],'red');k.obj(p,'Trigger',r,(0,.145,.006))
 p=Part();p.lathe((0,H,.076),ax,[(0,0),(0,.0036),(.022,.0036)],'steel',6);p.lathe((0,H,.092),ax,[(0,.0030),(.002,.0072),(.012,.0072),(.014,.0095),(.046,.0095),(.048,.0088),(.048,.0068),(.036,.0068),(.036,0)],['iron']*6+['hole','hole'],16);k.obj(p,'Bit',r,(0,H,.076))
 k.place('Anchor_Hand',None,r,(0,.115,-.014));k.place('Anchor_BitTip',None,r,(0,H,.140));k.export()

def strip(p,n,w,y,h,turn,at,c):
 """A flat piece of torn tape on the floor."""
 tear=[(0,-.5),(.0035,-.32),(-.002,-.14),(.004,.05),(-.001,.24),(.003,.5)];out=[(-n/2+a,b*w) for a,b in tear]+[(n/2+a*.9-.001,-b*w) for a,b in tear]
 k=len(out);f=lambda u,v:(at[0]+u*cos(turn)-v*sin(turn),at[1]+u*sin(turn)+v*cos(turn));q=[f(*o) for o in out]
 p.closed([(x,y,z) for x,z in q]+[(x,y+h,z) for x,z in q],[tuple(reversed(range(k))),tuple(range(k,2*k))]+[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)],c)
def marking():
 k=Kit('stage-marking-tape',extra=lambda:{'tape':solid('MarkingTape','4be63f',0,.58)});r=k.place('MarkingTape');p=Part();n=36
 p.lathe((0,0,0),(0,1,0),[(.0005,.0395),(.0005,.0515),(.0015,.0525),(.0465,.0525),(.0475,.0515),(.0475,.0395)],'tape',n);p.lathe((0,0,0),(0,1,0),[(0,.0365),(0,.0400),(.048,.0400),(.048,.0365),(0,.0365)],'card',n)
 rows=[[],[]]
 for i in range(8):
  t=i/7;a=-.10+t*.95;R=.0528+.016*t*t;rows[0].append((R*cos(a),R*sin(a)))
 v=[(x*q,y,z*q) for q in (1,.988) for y in (.0008,.0472) for x,z in rows[0]];f=[(i,i+1,i+9,i+8) for i in range(7)]+[(i+24,i+25,i+17,i+16) for i in range(7)]+[(i+16,i+17,i+1,i) for i in range(7)]+[(i+8,i+9,i+25,i+24) for i in range(7)]+[(0,8,24,16),(7,23,31,15)];p.closed(v,f,'tape')
 k.obj(p,'Roll',r,weighted=False);p=Part();a,w=.150,.048;c=(.20,0);strip(p,a,w,.0004,.0009,0,(c[0]+a/2-w/2,c[1]),'tape');strip(p,a,w,.0004,.0014,pi/2,(c[0],c[1]+a/2-w/2),'tape');k.obj(p,'Mark_Corner',r,(.20,0,0),weighted=False)
 p=Part();strip(p,.19,w,.0004,.0009,pi/4,(.46,.05),'tape');strip(p,.19,w,.0004,.0014,-pi/4,(.46,.05),'tape');k.obj(p,'Mark_Cross',r,(.46,0,.05),weighted=False);k.export()

TAPE_W,TAPE_L=.072,2.0
def lettered(text,file,wide,tall,px):
 """Draws a line of plain lettering to a picture, once, with Blender's own font."""
 bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=16;sc.cycles.use_denoising=False;sc.render.resolution_x,sc.render.resolution_y=px,round(px*tall/wide);sc.view_settings.view_transform='Standard'
 def flat(c):
  m=bpy.data.materials.new('f');m.use_nodes=True;t=m.node_tree;t.nodes.clear();e=t.nodes.new('ShaderNodeEmission');o=t.nodes.new('ShaderNodeOutputMaterial');t.links.new(e.outputs[0],o.inputs[0]);e.inputs[0].default_value=(*[(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4) for v in hexrgb(c)],1);return m
 bpy.ops.mesh.primitive_plane_add(size=4);bpy.context.object.data.materials.append(flat('f7cf12'))
 for x,line in text:
  bpy.ops.object.text_add(location=(x,-.001,.01));o=bpy.context.object;o.data.body=line;o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.size=.052;o.data.offset=.0011;o.data.space_character=1.08;o.data.materials.append(flat('131313'))
 cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);cam.location=(0,0,1);cam.data.type='ORTHO';cam.data.ortho_scale=wide;sc.camera=cam;sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=86;sc.render.filepath=str(file);bpy.ops.render.render(write_still=True)
def warning():
 art=TMP/'warning-tape.jpg';lettered([(-.265,'CAUTION'),(.215,'KEEP CLEAR')],art,1.0,TAPE_W,1024)
 def extra():im=bpy.data.images.load(str(art));im.pack();return {'print':solid('WarningTape','ffffff',0,.45,image=im)}
 k=Kit('stage-warning-tape',extra=extra);r=k.place('WarningTape');p=Part()
 p.lathe((0,0,0),(0,1,0),[(0,0),(0,.178),(.010,.190),(.030,.188),(.046,.150),(.062,.060),(.066,.030),(.120,.027),(.124,.020)],['rubber']*6+['iron','iron'],24)
 p.lathe((0,0,0),(0,1,0),[(.110,.0175),(.42,.0175),(.42,.0177),(.56,.0177),(.56,.0175),(1.035,.0175)],['yellow','yellow','black','yellow','yellow'],14)
 p.lathe((0,0,0),(0,1,0),[(1.030,.0175),(1.032,.0215),(1.060,.0215),(1.070,.015),(1.072,0)],'black',14)
 # Where the tape is wound on: a few turns, and a steel loop above it.
 p.lathe((0,1.0-TAPE_W/2-.002,0),(0,1,0),[(0,.0175),(0,.0205),(.020,.0215),(.045,.0208),(TAPE_W+.004,.0205),(TAPE_W+.004,.0175)],'yellow',14);p.ring((0,1.052,.030),(1,0,0),.010,.0025,'steel',12,5)
 post=k.obj(p,'Post_A',r,(0,0,0)).data;post.name='Post';k.place('Post_B',post,r,(TAPE_L,0,0));n=24;v=[];f=[];uv=[]
 for side in (1,-1):
  b=len(v)
  for i in range(n+1):x=TAPE_L*i/n;v+=[(x,1-TAPE_W/2,.0202+.0003*side),(x,1+TAPE_W/2,.0202+.0003*side)]
  for i in range(n):
   q=[b+2*i,b+2*i+2,b+2*i+3,b+2*i+1];t=[(i*TAPE_L/n,0),((i+1)*TAPE_L/n,0),((i+1)*TAPE_L/n,1),(i*TAPE_L/n,1)]
   if side<0:q=q[::-1];t=[(TAPE_L-u,w) for u,w in t][::-1]
   f.append(tuple(q));uv.append(t)
 p=Part();p.add(v,f,'print',uv);o=k.obj(p,'Tape',r,(0,1,0),weighted=False);o.shape_key_add(name='Basis');s=o.shape_key_add(name='Sag')
 for q in s.data:u=q.co.x/TAPE_L;q.co.z-=.25*4*u*(1-u)
 k.export(morph=True)

def ballast():
 k=Kit('stage-ballast-block',('cast',));r=k.place('BallastBlock');BW,BH,BD=1.50,1.20,.75;p=Part();e=lambda x:[(x-.10,0),(x-.10,.09),(x+.10,.09),(x+.10,0)]
 body=Part();body.prism([(-BW/2,0)]+e(-.36)+e(.36)+[(BW/2,0),(BW/2,BH),(-BW/2,BH)],BD,'cast',.040)
 for i,q in enumerate(body.f):
  a,b,c=(Vector(body.v[j]) for j in q[:3]);m=(b-a).cross(c-a)
  if len(q)>4:m=Vector((0,0,1))
  g=lambda P:((P[0]/BW+.5,P[1]/BH) if abs(m.z)>=max(abs(m.x),abs(m.y)) else (P[2]/BW+.5+.13,P[1]/BH) if abs(m.x)>=abs(m.y) else (P[0]/BW+.5,P[2]/BH+.5));body.u[i]=[tuple(min(1,max(0,t)) for t in g(body.v[j])) for j in q]
 p.join(body)
 for s in (-1,1):
  p.lathe((s*.42,BH-.001,0),(0,1,0),[(0,.115),(.004,.112),(.004,.098),(.0015,.090),(.0015,0)],['concrete','concrete','concrete','iron'],20)
  p.sweep([(s*.42-.055*cos(t*pi/8),BH-.01+.085*sin(t*pi/8)**.8,0) for t in range(9)],.010,'galv',8,caps=False)
 k.obj(p,'Block',r);k.export()

def barrier():
 """Same length and height as the crew's plain pedestrian barrier, filled with welded mesh."""
 k=Kit('crowd-barrier-mesh');r=k.place('MeshBarrier');X,B,T=1.10,.165,1.085;p=Part();R=.0185
 p.sweep(fillet([(-X,B,0),(X,B,0),(X,T,0),(-X,T,0)],.10,5,True),R,'galv',9,closed=True)
 def inset(x):
  d=X-abs(x);c=.10;return 0 if d>=c else c-math.sqrt(max(0,c*c-(c-d)**2))
 n=43
 for i in range(1,n):x=-X+2*X*i/n;p.tube((x,B+inset(x),.004),(x,T-inset(x),.004),.0021,'galv',4,caps=False)
 for i in range(1,18):y=B+(T-B)*i/18;p.tube((-X,y,0),(X,y,0),.0021,'galv',4,caps=False)
 for y in (.335,.860):
  p.sweep(fillet([(X+.010,y+.030,0),(X+.055,y+.030,0),(X+.055,y-.045,0)],.018,4),.0065,'galv',8);p.ring((-X-.055,y,0),(0,1,0),.0135,.0048,'galv',14,6);p.tube((-X-.012,y,0),(-X-.043,y,0),.0062,'galv',7)
  for s in (-1,1):p.box(s*(X+.017),y+(.030 if s>0 else 0),0,.012,.030,.026,'galv',.002)
 for s in (-1,1):p.box(s*.985,B-.026,0,.115,.022,.040,'steel',.004);p.lathe((s*1.02,B-.055,0),(0,1,0),[(0,0),(0,.013),(.020,.013),(.020,.017),(.032,.017)],'steel',8)
 k.obj(p,'Panel',r)
 for name,s in (('Foot_Left',1),('Foot_Right',-1)):
  p=Part();ax=s*1.02;p.sweep(fillet([(ax-s*.20,.0165,.315),(ax-s*.055,.095,.075),(ax+s*.030,.108,0),(ax-s*.055,.095,-.075),(ax-s*.20,.0165,-.315)],.055,5),.0155,'galv',9)
  for z in (-1,1):p.box(ax-s*.198,.006,z*.312,.040,.012,.040,'steel',.003)
  p.box(ax-s*.004,.116,0,.060,.010,.048,'steel',.003);k.obj(p,name,r,(ax,.112,0))
 k.place('Anchor_HookEnd',None,r,(X+.055,0,0));k.place('Anchor_EyeEnd',None,r,(-X-.055,0,0));k.export()

def orderboard():
 k=Kit('stage-running-order-board',extra=lambda:{'face':solid('BoardFace','f6f4ec',0,.85)});r=k.place('RunningOrderBoard');BW,BH=.330,.480;p=Part();c=.022
 p.prism([(-BW/2+c,0),(BW/2-c,0),(BW/2-.006,.006),(BW/2,c),(BW/2,BH-c),(BW/2-.006,BH-.006),(BW/2-c,BH),(-BW/2+c,BH),(-BW/2+.006,BH-.006),(-BW/2,BH-c),(-BW/2,c),(-BW/2+.006,.006)],.006,'board',.0012)
 y=BH-.028;p.box(0,y,.007,.150,.040,.008,'steel',.003);p.box(0,y-.030,.0100,.150,.022,.0022,'steel',.0008);p.tube((-.066,y-.004,.0145),(.066,y-.004,.0145),.0058,'aludark',9)
 for x in (-.045,.045):p.lathe((x,y+.012,.010),(0,0,1),[(0,.0055),(.002,.0050),(.003,0)],'aludark',10)
 p.sweep(fillet([(-.050,y+.004,.017),(-.050,y+.045,.024),(.050,y+.045,.024),(.050,y+.004,.017)],.014,4),.0032,'steel',7);p.lathe((0,BH-.0045,.0032),(0,0,1),[(0,.0045),(.0003,0)],'hole',10)
 # Marker held by a clip on the edge, on a bit of cord.
 mx=BW/2+.011;p.lathe((mx,.115,.002),(0,1,0),[(0,0),(0,.0062),(.004,.0080),(.090,.0080),(.090,.0090),(.134,.0090),(.138,.0070),(.138,0)],['black','black','white','black','black','black','black'],12);p.box(BW/2+.003,.185,.002,.014,.020,.018,'steel',.002)
 p.sweep([(mx,.253,.002),(mx+.006,.272,.004),(mx+.004,.31,.006),(mx-.002,.36,.005),(BW/2-.012,.43,.004),(BW/2-.020,.452,.0035)],.0013,'red',5);k.obj(p,'Board',r)
 FW,FH=.297,.408;p=Part();fy=.012;z=.0042
 p.add([(-FW/2,fy,z),(FW/2,fy,z),(FW/2,fy+FH,z),(-FW/2,fy+FH,z)],[(0,1,2,3)],'face',[[(0,0),(1,0),(1,1),(0,1)]]);k.obj(p,'Face',r,(0,fy+FH/2,z),weighted=False)
 p=Part();p.prism([(-.030,.36),(.030,.36),(.052,.030),(.046,.024),(-.046,.024),(-.052,.030)],.004,'board',.001,Matrix.Translation((0,0,-.0062)));p.box(0,.362,-.0062,.064,.018,.007,'steel',.002);k.obj(p,'Prop',r,(0,.368,-.006));k.export()

MOTORS={'FL':(1,1),'FR':(-1,1),'BL':(1,-1),'BR':(-1,-1)};MX,MZ=.145,.130
def drone(near):
 """Rear is where the battery plugs in. Red pair turns one way, grey pair the other."""
 k=Kit('show-drone-close' if near else 'show-drone',extra=lambda:{'lamp':solid('DroneLamp','dfe9fb',0,.42,glow='9db9ea',strength=.35)});r=k.place('ShowDrone');p=Part();PY=.1215
 def plan(hx,hz,cut,y,round_=0):
  o=[Vector((a,0,b)) for a,b in ((hx,-hz+cut),(hx,hz-cut),(hx-cut,hz),(-hx+cut,hz),(-hx,hz-cut),(-hx,-hz+cut),(-hx+cut,-hz),(hx-cut,-hz))]
  if round_:o=fillet(o,round_,3,True)
  return [(q.x,y,q.z) for q in o]
 lamp=Part();q=.016 if near else 0;rows=[(.044,.066,.036,.030),(.056,.080,.043,.036),(.060,.086,.046,.050),(.060,.086,.046,.080),(.055,.080,.043,.098),(.044,.068,.036,.107)]
 if near:rows=[(.040,.062,.034,.029)]+rows+[(.040,.064,.034,.1085)]
 lamp.loft([plan(a,b,c,y,q) for a,b,c,y in rows],'lamp');k.obj(lamp,'Lamp',r,(0,.068,0),smooth=48 if near else 40)
 def frame(n):
  p.box(0,.0315,-.010,.052,.014,.100,'black',.003 if near else 0)
  for key,(a,b) in MOTORS.items():
   A=Vector((a*.040,.0785,b*.046));M=Vector((a*MX,.0785,b*MZ));d=(M-A).normalized();side=Vector((-d.z,0,d.x))
   p.bar(A,M+d*.006,.020,.006,'carbon',.0012 if near else 0)
   m=(M.x,0,M.z);p.lathe(m,(0,1,0),[(.070,0),(.070,.0135),(.088,.0155),(.0885,.0125),(.094,.0125),(.094,.0145),(.110,.0145),(.113,.0110),(.113,0)] if near else [(.072,.015),(.090,.0155),(.110,.0145),(.113,0)],['black','black','black','steel','steel','iron','iron','iron'] if near else ['black','iron','iron'],n)
   # Leg: a curved black blade that flares towards the ground.
   def section(y,wide,thick,out):
    c=Vector((M.x,y,M.z))+d*out;m=9 if near else 3;arc=[]
    for f,sg in ((1,1),(-1,-1)):
     for i in range(m):
      u=(i/(m-1)-.5)*2*sg;arc.append(tuple(c+side*(u*wide)+d*(f*thick/2-(u*u)*wide*.55)))
    return arc
   p.loft([section(.001,.017,.005,.010),section(.006,.0185,.006,.010),section(.045,.0175,.007,.008),section(.078,.0155,.012,.004)] if near else [section(0,.018,.006,.010),section(.078,.0155,.012,.004)],'black')
   if near:
    p.box(*(M+d*-.006+Vector((0,-.012,0))),.012,.020,.012,'black',.002)
    for i in range(9):
     t=2*pi*i/9;p.box(M.x+.0140*cos(t),.102,M.z+.0140*sin(t),.0025,.010,.0025,'copper')
    for u in (.018,.046):q=A.lerp(M,.35)+d*u;p.lathe((q.x,.0815,q.z),(0,1,0),[(0,.0030),(.0012,.0030),(.0018,.002),(.0018,0)],'steel',7)
  # Battery tail, orange plug and red lead at the rear.
  p.box(0,.062,-.094,.040,.030,.024,'black',.003 if near else 0);p.box(.026,.064,-.108,.016,.011,.022,'orange',.002 if near else 0)
  if near:
   for s,c in ((-1,'red'),(1,'black')):p.sweep(fillet([(.026+s*.0035,.064,-.118),(.026+s*.0035,.066,-.140),(-.020,.058+s*.003,-.142),(-.026,.060,-.108)],.014,5),.0024,c,6)
   for x in (-.029,.029):
    for z in (-.055,.055):p.lathe((x,.1068,z),(0,1,0),[(0,.0034),(.0016,.0034),(.0024,.0024),(.0024,0)],'steel',8)
   p.box(0,.1092,-.004,.046,.0012,.034,'white',.0004);p.lathe((0,.1084,.034),(0,1,0),[(0,.0065),(.0012,.0065),(.0018,.005),(.0018,0)],'white',14);p.box(0,.0735,.0865,.022,.010,.004,'hole',.001);p.tube((-.034,.090,-.086),(-.040,.150,-.098),.0014,'black',5)
 frame(16 if near else 7);k.obj(p,'Frame',r,smooth=40)
 def prop(turn,c):
  p=Part();p.lathe((0,0,0),(0,1,0),[(-.006,.0065),(.004,.0065),(.007,.0040),(.007,0)] if near else [(-.006,.006),(.006,.005),(.006,0)],['steel']*3 if near else ['steel']*2,10 if near else 5)
  for s in (0,pi):
   k1=9 if near else 5;m=5 if near else 3;up=[];dn=[]
   for i in range(k1):
    t=i/(k1-1);R=.004+.092*t;ch=(.0065+.0125*sin(pi*min(1,(t+.06)*1.02)**.72))*(1 if t<.98 else .55);tw=turn*(.42-.30*t);lead=turn*.004*sin(pi*t)
    for row,h in ((up,.0011),(dn,-.0011)):row.append([(R*cos(s)-(u*ch+lead)*sin(s),h*(1-.6*t)+u*ch*sin(tw)+.0015*(1-4*u*u*.25),R*sin(s)+(u*ch+lead)*cos(s)) for u in [2*j/(m-1)-1 for j in range(m)]])
   if near:p.loft([a+b[::-1] for a,b in zip(up,dn)],c)
   else:
    # Crowd version: one skin each side, no edge walls.
    v=[q for row in up for q in row];f=[(i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j) for i in range(k1-1) for j in range(m-1)];a,b1,c1=(Vector(v[i]) for i in f[0][:3])
    if (b1-a).cross(c1-a).y<0:f=[q[::-1] for q in f]
    p.add(v,f,c);p.add([(x,y-.0008,z) for x,y,z in v],[q[::-1] for q in f],c)
  return p
 shared={}
 for key,(a,b) in MOTORS.items():
  c='red' if a*b<0 else 'grey';at=(a*MX,PY,b*MZ)
  if c not in shared:o=k.obj(prop(1 if c=='red' else -1,c),'tmp',None,smooth=60,weighted=near);shared[c]=o.data;o.data.name='Propeller_'+c.title();bpy.data.objects.remove(o)
  k.place(f'Prop_{key}_{c.title()}',shared[c],r,at,yaw={'FL':.5,'FR':2.2,'BL':1.1,'BR':-.35}[key])
 k.export()

def panel(tall):
 """See-through LED mesh: same width, height and front plane as the solid cabinets, centred the same way."""
 H=.996 if tall else .496;PW=.496;n=40 if tall else 20;F=.051;k=Kit('led-mesh-panel-'+('1000' if tall else '500'),extra=lambda:{'screen':solid('Screen','14171b',0,.45)});r=k.place('LedMeshPanel');p=Part();pitch=(H-.040)/n
 for s in (-1,1):p.box(s*(PW/2-.010),0,.020,.020,H,.050,'aludark',.003);p.box(0,s*(H/2-.010),.020,PW-.040,.020,.050,'aludark',.003)
 for i in range(1,4):p.box(-PW/2+PW*i/4,0,.021,.013,H-.040,.026,'alu',skip='du')
 q=Part()
 for i in range(n):
  y=-H/2+.020+pitch*(i+.5);p.box(0,y,.042,PW-.040,.0105,.014,'black',skip='lr'+'f');x=PW/2-.020;h=.00525;v0,v1=(y-h)/H+.5,(y+h)/H+.5;u0=x/PW
  q.add([(-x,y-h,F-.002),(x,y-h,F-.002),(x,y+h,F-.002),(-x,y+h,F-.002)],[(0,1,2,3)],'screen',[[(.5-u0,v0),(.5+u0,v0),(.5+u0,v1),(.5-u0,v1)]])
 for y in ((-.25,.25) if tall else (0,)):
  # Slim power and data box across the middle ribs, its two locking plugs and a carry grip.
  p.box(0,y+.045,-.012,.270,.062,.040,'case',.004);p.box(0,y+.045,-.0335,.200,.030,.003,'graphite',.001);p.box(.080,y+.045,-.0355,.008,.008,.003,'green')
  for x,c in ((-.110,'graphite'),(-.074,'grey')):p.lathe((x,y+.045,-.032),(0,0,-1),[(0,.013),(.010,.013),(.012,.010),(.012,0)],c,10)
  p.sweep(fillet([(-.055,y+.076,-.018),(-.055,y+.110,-.018),(.055,y+.110,-.018),(.055,y+.076,-.018)],.014,3),.0055,'black',7)
 for a in (-1,1):
  for b in (-1,1):
   p.box(a*(PW/2-.017),b*(H/2-.085),-.012,.030,.070,.018,'iron',.003);p.bar((a*(PW/2-.017),b*(H/2-.085),-.026),(a*(PW/2-.017),b*(H/2-.130),-.030),.012,.007,'red',.002,up=(0,0,1))
   p.box(a*(PW/2-.085),b*(H/2-.017),-.010,.060,.030,.014,'iron',.003)
 k.obj(p,'Frame',r);k.obj(q,'Screen',r,weighted=False);k.export()

def skirt(rolled):
 """Heavy black cloth for the long edge of a 0.9 m riser: hung in soft folds, or rolled up and tied."""
 k=Kit('stage-riser-skirt-'+('rolled' if rolled else 'hung'));r=k.place('RiserSkirt');p=Part();T,D=2.44,.885
 if rolled:
  R=.074;n=30;turns=1.0;rows=[]
  for i in range(9):
   u=i/8-.5;x=u*D;f=1+.035*sin(u*17)+.03*sin(u*41);end=1-.10*(abs(u)*2)**8
   tie=1-.16*math.exp(-((abs(u)-.27)/.035)**2);row=[]
   for j in range(n):a=2*pi*j/n;q=R*f*end*tie*(1+.05*sin(3*a+u*9)+(.055 if j==0 else 0));row.append((x,max(.001,R*.92+q*sin(a)*.93),q*cos(a)*1.08))
   rows.append(row)
  p.loft(rows,'cloth',caps=False)
  for s in (-1,1):
   # The rolled end shows its turns as raised rings, and each tie is a tape with a small knot.
   for q in (.018,.033,.047,.0605):p.ring((s*(D/2-.004),R*.92,0),(1,0,0),q,.0065,'cloth',18,4)
   p.disc((s*(D/2-.006),R*.92,0),(s,0,0),R*.97,'cloth',18);x=s*.27*D;p.lathe((x-.012,R*.92,0),(1,0,0),[(0,.0615),(.001,.0665),(.023,.0665),(.024,.0615)],'grip',20);p.box(x,R*.92+.066,.006,.030,.014,.022,'grip',.004)
  p.box(.012,.0035,.080,D*.95,.005,.150,'cloth',.002)
 else:
  N=88;rows=[]
  for i,h in enumerate((0,.05,.16,.36,.62,.86,1)):
   row=[];amp=.004+.022*min(1,h/.36)
   for j in range(N+1):u=j/N;x=(u-.5)*T;w=sin(u*2*pi*11+.9*sin(u*9))+.35*sin(u*2*pi*23+2);row.append((x+.004*w*h,.900-D*h+(.004*sin(j*1.7) if h==1 else 0),.012+.050*h+amp*(1+w)*.75))
   rows.append(row)
  v=[q for row in rows for q in row];m=N+1;f=[(i*m+j,(i+1)*m+j,(i+1)*m+j+1,i*m+j+1) for i in range(len(rows)-1) for j in range(N)];p.add(v,f,'cloth');p.add([(x,y,z-.003) for x,y,z in v],[q[::-1] for q in f],'cloth')
  p.box(0,.882,.004,T,.036,.006,'grip',.002);p.box(0,.882,.0205,T-.004,.040,.004,'cloth',.0015)
 k.obj(p,'Skirt',r,(0,0,0) if rolled else (0,.900,0),smooth=70,weighted=False);k.export()

def cart():
 """Low truss on castors with a waist-high double rail. Existing moving lights stand on its sockets."""
 k=Kit('stage-lighting-cart');r=k.place('LightingCart');p=Part();LL,Z,Y0,Y1,RY=4.0,.37,.27,.61,1.20;C=.0245;n=10
 for s in (-1,1):
  for y in (Y0,Y1):p.tube((-LL/2,y,s*Z),(LL/2,y,s*Z),C,'aludark',10)
  for i in range(n):a=-LL/2+.06+(LL-.12)*i/n;b=-LL/2+.06+(LL-.12)*(i+1)/n;p.tube((a,Y0 if i%2 else Y1,s*Z),(b,Y1 if i%2 else Y0,s*Z),.0125,'aludark',5,caps=False)
  for x in (-LL/2+.03,LL/2-.03):p.tube((x,Y0,s*Z),(x,Y1,s*Z),.0165,'aludark',6,caps=False)
 for i in range(n//2+1):
  x=-LL/2+.03+(LL-.06)*i/(n//2);p.tube((x,Y0,-Z),(x,Y0,Z),.0165,'aludark',6,caps=False);p.tube((x,Y1,-Z),(x,Y1,Z),.0165,'aludark',6,caps=False)
 for i in range(n//2):a=-LL/2+.03+(LL-.06)*i/(n//2);b=a+(LL-.06)/(n//2);p.tube((a,Y0,Z if i%2 else -Z),(b,Y0,-Z if i%2 else Z),.0115,'aludark',5,caps=False)
 for x in (-1.85,-1.10,0,1.10,1.85):
  for s in (-1,1):
   z=s*.105;p.tube((x,Y0,z),(x,RY,z),.0242,'paint',9,caps=False);p.lathe((x,RY-.030,z),(0,1,0),[(0,.0245),(0,.031),(.060,.031),(.060,.0245)],'iron',8)
   for y in (Y0,Y1):p.box(x,y,z,.062,.056,.062,'iron',.006)
  p.box(x,Y1-.040,0,.040,.040,.150,'iron',.003);p.box(x,Y0,0,.036,.030,2*Z,'iron',.003);p.box(x,Y1,0,.036,.030,2*Z,'iron',.003)
 for s in (-1,1):
  p.sweep([(-LL/2-.16,RY,s*.105),(LL/2+.16,RY,s*.105)],.0242,'paint',12)
  for e in (-1,1):p.lathe((e*(LL/2+.035),RY,s*.105),(e,0,0),[(0,.0245),(0,.0280),(.120,.0280),(.127,.024),(.127,0)],'rubber',10)
 top=(-1.48,-.55,.55,1.48);base=(-1.48,-.55,.55,1.48)
 for x in top:
  p.box(x,RY+.031,0,.340,.014,.290,'iron',.004)
  for a in (-1,1):p.box(x+a*.12,RY,-.105,.034,.066,.062,'steel',.005);p.box(x+a*.12,RY,.105,.034,.066,.062,'steel',.005)
 for x in base:p.box(x,Y1+.031,-.235,.300,.012,.300,'iron',.004)
 # Mains and data loom clipped along the rail, with a drop to every light, and a small power box.
 loom=[(-LL/2+.10+(LL-.2)*i/30,RY-.040-.010*abs(sin(i*.93)),.118+.010*sin(i*1.9)) for i in range(31)];p.sweep(loom,.0095,'rubber',5)
 for x in top:p.sweep(fillet([(x+.20,RY-.045,.12),(x+.21,RY+.06,.15),(x+.15,RY+.052,.10)],.03,3),.0060,'rubber',6)
 for x in base:p.sweep(fillet([(x+.20,RY-.05,.10),(x+.23,Y1+.22,.0),(x+.17,Y1+.05,-.14)],.10,4),.0060,'rubber',6)
 p.box(0,Y0+.115,.20,.42,.16,.22,'case',.010)
 for i in range(4):p.lathe((-.15+i*.10,Y0+.115,.311),(0,0,1),[(0,.026),(.014,.026),(.018,.022),(.018,0)],'graphite' if i else 'red',10)
 k.obj(p,'Frame',r)
 undercarriage(k,r,Y1,spots={'FL':(1.72,Z-.06),'FR':(-1.72,Z-.06),'ML':(.30,Z-.06),'MR':(-.30,-Z+.06),'BL':(1.72,-Z+.06),'BR':(-1.72,-Z+.06)})
 for name,s in (('EndCloth_Left',1),('EndCloth_Right',-1)):
  p=Part();N=28;path=[]
  for j in range(N+1):
   t=-1+2*j/N;w=.007*sin(j*1.9);path.append((s*(LL/2+.034+w-(.0 if abs(t)<.72 else (abs(t)-.72)*1.45)),math.copysign(min(Z+.036,abs(t)/.72*(Z+.036)),t)+(w if abs(t)>.72 else 0)))
  v=[(x+(.012*sin(j*.9)*h)*s,(Y1+.030)*(1-h)+.090*h,z*(1+.015*h)) for h in (0,.5,1) for j,(x,z) in enumerate(path)];m=N+1;f=[(i*m+j,(i+1)*m+j,(i+1)*m+j+1,i*m+j+1) for i in range(2) for j in range(N)];p.add(v,f,'cloth');p.add([(x-.002*s,y,z*.996) for x,y,z in v],[q[::-1] for q in f],'cloth')
  k.obj(p,name,r,(s*LL/2,Y1,0),smooth=70,weighted=False)
 # A light sits upside down on these: same yoke, plate face at the socket.
 for i,x in enumerate(top):e=k.place(f'Socket_Top_{i+1}',None,r,(x,RY+.038,0));e.rotation_euler[0]=pi
 for i,x in enumerate(base):e=k.place(f'Socket_Base_{i+1}',None,r,(x,Y1+.037,-.235));e.rotation_euler[0]=pi
 k.export()

def cloth():
 """Green netting tied to the face of the crew's 3.0 x 1.99 m Heras panel. Same origin as that panel."""
 k=Kit('heras-green-cloth',extra=lambda:{'net':solid('HerasCloth','0b3a29',0,.9,alpha=.9)});r=k.place('HerasGreenCloth');X,Y0,Y1,F=1.485,.085,1.985,.040;p=Part();nx,ny=22,9
 def at(u,h):
  x=(u-.5)*2*X;pull=.5+.5*cos(2*pi*u*7);edge=min(1,min(h,1-h)*5);z=F+.004+.024*edge*(sin(u*13+h*3)+.6*sin(u*29-h*5)+1.2)*.5+.006*(1-edge);sag=.014*(1-pull)*(1 if h>.99 else 0)-.012*(1-pull)*(1 if h<.01 else 0);return (x,Y0+(Y1-Y0)*h-sag,z)
 v=[at(i/nx,j/ny) for j in range(ny+1) for i in range(nx+1)];m=nx+1;p.add(v,[(j*m+i,j*m+i+1,(j+1)*m+i+1,(j+1)*m+i) for j in range(ny) for i in range(nx)],'net');k.obj(p,'Cloth',r,smooth=80,weighted=False)
 p=Part()
 for h0,h1 in ((0,.022),(.978,1)):
  v=[];f=[]
  for i in range(nx+1):a,b=at(i/nx,h0),at(i/nx,h1);v+=[(a[0],a[1],a[2]+.002),(b[0],b[1],b[2]+.002),(a[0],a[1],a[2]-.002),(b[0],b[1],b[2]-.002)]
  for i in range(nx):b=4*i;f+=[(b,b+4,b+5,b+1),(b+2,b+3,b+7,b+6)]
  p.add(v,f,'hem')
 for i in range(8):
  for y,d in ((1.961,1),(.135,-1)):
   x=-X+.05+(2*X-.10)*i/7;p.lathe((x,y,F+.006),(0,0,1),[(0,.0065),(0,.013),(.003,.012),(.003,.0065)],'steel',9);p.ring((x,y+d*.004,0),(1,0,0),.042,.0022,'black',10,3);p.tube((x,y+d*.02,F+.008),(x+.012,y-d*.035,F+.016),.0018,'black',4)
 for s in (-1,1):
  for y in (.55,1.0,1.5):p.ring((s*1.462,y,0),(0,1,0),.042,.0022,'black',10,3)
 k.obj(p,'Ties',r,weighted=False);k.export()

def phone_faces(file):
 """Two invented screens side by side: a call list, and a made-up site plan."""
 S=4;H,Wd=256,256;img=np.zeros((H*S,Wd*S,3));yy,xx=np.mgrid[0:H*S,0:Wd*S];yy=yy/S;xx=xx/S
 def rect(x0,y0,x1,y1,c,r=0):
  dx=np.maximum(np.maximum(x0+r-xx,xx-(x1-r)),0);dy=np.maximum(np.maximum(y0+r-yy,yy-(y1-r)),0);img[(dx*dx+dy*dy<=r*r+1e-6)]=hexrgb(c)
 disc=lambda x,y,r,c:rect(x-r,y-r,x+r,y+r,c,r)
 def line(p,w,c):
  for (x0,y0),(x1,y1) in zip(p,p[1:]):L=math.hypot(x1-x0,y1-y0);t=np.clip(((xx-x0)*(x1-x0)+(yy-y0)*(y1-y0))/L**2,0,1);img[np.hypot(xx-x0-t*(x1-x0),yy-y0-t*(y1-y0))<=w/2]=hexrgb(c)
 rect(0,0,128,256,'14202b');rect(10,8,30,12,'8fa3b3',2);rect(104,8,118,13,'6fdc8c',2);disc(64,54,25,'f0a63c');disc(64,47,9,'fff3dc');rect(48,58,80,72,'fff3dc',8);rect(34,88,94,97,'f4f7f9',4);rect(46,103,82,108,'7f94a5',2)
 for i,c in enumerate(('46b3e6','e67a5c','9a82e0')):y=122+i*28;rect(8,y,120,y+23,'1f3040',6);disc(21,y+11.5,7,c);rect(34,y+5,34+(52,40,60)[i],y+10,'dfe8ee',2);rect(34,y+14,34+(70,58,46)[i],y+17,'6e8596',1.5)
 disc(36,229,14,'e2483d');rect(28,226,44,232,'ffffff',3);disc(92,229,14,'35c065');rect(84,226,100,232,'ffffff',3)
 call=img[:,:128*S].copy();rect(128,0,256,256,'cfe3bf');rect(128,0,256,26,'24495e');rect(138,9,196,17,'f3f7f9',3);disc(244,13,5,'f0a63c')
 line([(128,214),(170,200),(210,206),(256,190)],13,'e9e2cf');line([(196,204),(190,150),(206,96)],9,'e9e2cf');disc(238,232,16,'8fbf7c');disc(146,240,11,'8fbf7c');disc(246,44,10,'8fbf7c')
 rect(150,42,196,64,'3f5f8a',3);rect(158,64,188,70,'86a4c9',1)
 for i in range(5):rect(214,62+i*14,226,72+i*14,'e07f4f',2);rect(230,62+i*14,242,72+i*14,'e07f4f',2)
 for i in range(6):rect(140+i*11,166,148+i*11,175,'3a9d9a',1.5)
 rect(140,96,176,130,'f2d36b',4);line([(136,36),(250,36),(250,150),(136,184),(136,36)],1.8,'b5423a');disc(200,120,7,'d9342b');disc(200,120,3,'ffffff')
 img[:,:128*S]=call;out=img.reshape(H,S,Wd,S,3).mean((1,3))[::-1];im=bpy.data.images.new('faces',Wd,H,alpha=False);im.pixels=np.concatenate([out,np.ones((H,Wd,1))],-1).astype('f').ravel();im.filepath_raw=str(file);im.file_format='JPEG';im.save(quality=88);bpy.data.images.remove(im)
def phone():
 art=TMP/'phone-faces.jpg';phone_faces(art)
 def extra():im=bpy.data.images.load(str(art));im.pack();return {'screen':solid('PhoneScreen','000000',0,.12,glowmap=im,strength=1)}
 k=Kit('crew-phone',extra=extra);r=k.place('CrewPhone');PW,PH,PT=.0725,.150,.0086;cy=.016;p=Part()
 outline=lambda w,h,q,seg:[(v.x,v.y+cy) for v in fillet([Vector((a*w/2,b*h/2,0)) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))],q,seg,True)]
 p.prism(outline(PW,PH,.0135,4),PT,'phone',.0019,Matrix.Translation((0,0,PT/2)));face=outline(PW-.0036,PH-.0036,.0118,4);p.add([(x,y,PT+.0001) for x,y in face],[tuple(range(len(face)))],'lens')
 # Upright pill on the back with two lenses and a lamp, side keys, and the charging slot.
 p.prism([(v.x+.017,v.y+cy+.047) for v in fillet([Vector((a*.0095,b*.0205,0)) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))],.0094,3,True)],.0020,'graphite',.0006,Matrix.Translation((0,0,-.0010)))
 for y in (.0565,.0415):p.lathe((.017,cy+y,-.0018),(0,0,-1),[(0,.0062),(.0009,.0060),(.0009,.0046),(.0005,0)],['steel','steel','lens'],12)
 p.disc((.017,cy+.049-.0148,-.0021),(0,0,-1),.0016,'white',6);p.box(PW/2+.0002,cy+.030,PT/2,.0012,.012,.0030,'steel');p.box(PW/2+.0002,cy+.010,PT/2,.0012,.022,.0030,'steel');p.box(0,cy-PH/2,PT/2,.009,.0006,.0026,'hole')
 k.obj(p,'Body',r);p=Part();w,h=PW-.0060,PH-.0100;q=[(v.x,v.y) for v in fillet([Vector((a*w/2,b*h/2,0)) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))],.0095,4,True)]
 p.add([(x,y+cy,PT+.0003) for x,y in q],[tuple(range(len(q)))],'screen',[[((x/w+.5)*.5,y/h+.5) for x,y in q]]);k.obj(p,'Screen',r,weighted=False);k.export()

# Event matting. A mat is two 1.118 m plates, the lower one slid 102 mm towards -x and -z: that
# gives two neighbouring under-lips, 1.22 m overall, and mats that drop flush on a 1.118 m grid.
PITCH,LIP,THICK=1.118,.102,.038
def mat_colour(n,dots,seed):
 """One mat seen from above, n pixels square: blue-grey plastic, light scuffs, dark joint line."""
 q=np.random.default_rng(seed);v=.545+.045*(noise(n,n,3)-.5)+.03*(noise(n,n,14)-.5);yy,xx=np.mgrid[0:n,0:n]/n
 for _ in range(34):
  x,y,a,L,w=q.random(),q.random(),q.random()*pi,.03+.16*q.random(),.0012+.0016*q.random();dx,dy=xx-x,yy-y;t=dx*cos(a)+dy*sin(a);d=-dx*sin(a)+dy*cos(a)+(q.random()-.5)*2.5*t*t
  v+=(.055 if q.random()<.72 else -.06)*np.exp(-(d/w)**2)*np.clip(1-np.abs(t)/L,0,1)
 for _ in range(3):
  x,y,a=q.random(),q.random(),q.random()*pi;d=-(xx-x)*sin(a)+(yy-y)*cos(a);v-=.022*np.exp(-(d/.055)**4)*(.5+noise(n,n,24))
 e=np.minimum(np.minimum(xx,1-xx),np.minimum(yy,1-yy));v+=.025*np.exp(-((e-.010)/.004)**2);c=np.stack([v*.955,v*1.0,v*1.045],-1)
 c*=(1-.72*np.clip(1-e/.0042,0,1))[...,None]
 if dots:
  k=1-.051/PITCH;h=.28/PITCH
  for x,y in ((k,.5-h),(k,.5+h),(.5-h,1-k),(.5+h,1-k)):
   d=np.hypot(xx-x,yy-y)*PITCH;c[d<.034]=.30;c[d<.030]=.115;s0=(np.abs((xx-x)+(yy-y))*PITCH/2**.5<.0042)&(d<.021);c[s0]=.035
 return np.clip(c,0,1)
def tread_normal(n=128):
 """Four raised bars, two each way: the pattern is 56 mm across and repeats 20 times on a mat."""
 yy,xx=(np.mgrid[0:n,0:n]+.5)/n;h=np.zeros((n,n))
 for x,y,a in ((.25,.25,1),(.75,.75,1),(.75,.25,-1),(.25,.75,-1)):
  for ox in (-1,0,1):
   for oy in (-1,0,1):
    dx,dy=xx-x-ox,yy-y-oy;t=(dx+a*dy)/2**.5;d=(-a*dx+dy)/2**.5;g=np.hypot(np.maximum(np.abs(t)-.150,0),d);h=np.maximum(h,np.clip((.062-g)/.030,0,1))
 h=h*h*(3-2*h);gx=(np.roll(h,-1,1)-np.roll(h,1,1))*n/2;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*n/2;f=.045;v=np.stack([-gx*f,-gy*f,np.ones((n,n))],-1);return v/np.linalg.norm(v,axis=-1,keepdims=True)*.5+.5
def mat_material(k,n,tiles,dots):
 """EventMat: colour (one or two different mats side by side) with the tread as a small repeating normal map."""
 m=bpy.data.materials.new('EventMat');m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF'];p.inputs['Roughness'].default_value=.62;p.inputs['Metallic'].default_value=0
 a=k.image('mat',np.concatenate([mat_colour(n,dots,60+i) for i in range(tiles)],1),'sRGB','jpg',t);t.links.new(a.outputs[0],p.inputs['Base Color'])
 b=k.image('tread',tread_normal(),'Non-Color','png',t);uv=t.nodes.new('ShaderNodeUVMap');uv.uv_map='UVMap';mp=t.nodes.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(20*tiles,20,1);t.links.new(uv.outputs[0],mp.inputs[0]);t.links.new(mp.outputs[0],b.inputs[0])
 q=t.nodes.new('ShaderNodeNormalMap');t.links.new(b.outputs[0],q.inputs['Color']);t.links.new(q.outputs[0],p.inputs['Normal']);k.extra['mat']=m
def tint(ob,shade):
 """Vertex shade, one value for each corner of each face, in face order."""
 a=ob.data.color_attributes.new('Shade','FLOAT_COLOR','CORNER');i=0
 for poly,c in zip(ob.data.polygons,shade):
  for li in poly.loop_indices:a.data[li].color=(c,c,c,1)
 ob.data.color_attributes.active_color=a
FLAT=(.5,.5)
def topuv(x,z,cx=0,cz=0):return ((x-cx)/PITCH+.5,.5-(z-cz)/PITCH)
def slab(p,x0,x1,y0,y1,z0,z1,c,sides='xXyYzZ'):
 """Plain square-edged block, with only the faces that can be seen."""
 v=[(x,y,z) for x in (x0,x1) for y in (y0,y1) for z in (z0,z1)];F={'x':(0,1,3,2),'X':(4,6,7,5),'y':(0,4,5,1),'Y':(2,3,7,6),'z':(0,2,6,4),'Z':(1,5,7,3)};p.add(v,[F[f] for f in sides],c)
def event_mat():
 k=Kit('event-mat');mat_material(k,512,1,False);r=k.place('EventMat');H,M=PITCH/2,THICK/2;p=Part();v=[(-H,THICK,-H),(-H,THICK,H),(H,THICK,H),(H,THICK,-H)];p.add(v,[(0,1,2,3)],'mat',[[topuv(a,c) for a,_,c in v]])
 def sheet(q,f,c='mat'):p.add(q,[f],c,[[FLAT]*4] if c=='mat' else None)
 for x0,x1,y0,y1 in ((-H,H,M,THICK),(-H-LIP,H-LIP,0,M)):
  a=[(x,y,z) for x in (x0,x1) for y in (y0,y1) for z in (x0,x1)]
  for f in ((0,1,3,2),(4,6,7,5),(0,2,6,4),(1,5,7,3)):sheet(a,f)
 a,b=-H-LIP,H-LIP
 # Top of the two under-lips, underside of the two over-lips.
 sheet([(a,M,a),(a,M,b),(-H,M,b),(-H,M,a)],(0,1,2,3));sheet([(-H,M,a),(-H,M,-H),(b,M,-H),(b,M,a)],(0,1,2,3))
 sheet([(b,M,-H),(H,M,-H),(H,M,H),(b,M,H)],(0,1,2,3),'matlight');sheet([(-H,M,b),(b,M,b),(b,M,H),(-H,M,H)],(0,1,2,3),'matlight')
 # Ribbed core, open downwards: roof, rim and a grid of ribs.
 w=.012;sheet([(a+w,M-.002,a+w),(b-w,M-.002,a+w),(b-w,M-.002,b-w),(a+w,M-.002,b-w)],(0,1,2,3),'matrib')
 for q in ((a,a+w,a,b,'yX'),(b-w,b,a,b,'yx'),(a+w,b-w,a,a+w,'yZ'),(a+w,b-w,b-w,b,'yz')):slab(p,q[0],q[1],0,M,q[2],q[3],'matlight',q[4])
 N=9
 for i in range(1,N):x=a+(b-a)*i/N;slab(p,x-.003,x+.003,.0008,M,a+w,b-w,'matlight','xXy');slab(p,a+w,b-w,.0012,M,x-.003,x+.003,'matlight','zZy')
 ob=k.obj(p,'Mat',r,smooth=30,weighted=False);tint(ob,[1 if c!='mat' or i==0 else .80 if i<5 else .66 if i<9 else .72 for i,c in enumerate(p.c)])
 c=H-LIP/2;q=Part();o=(c,THICK,.28);q.lathe((c,THICK-.001,.28),(0,1,0),[(0,.034),(.0016,.033),(.0016,.030),(.0026,.029),(.0026,0)],['graphite','hole','rubber','rubber'],16);d=.021/2**.5;e=.0042/2**.5;y=THICK+.0019
 q.add([(c-d-e,y,.28-d+e),(c+d-e,y,.28+d+e),(c+d+e,y,.28+d-e),(c-d+e,y,.28-d-e)],[(0,1,2,3)],'hole');first=k.obj(q,'Fastener_1',r,o,weighted=False)
 for i,(x,z) in enumerate(((c,-.28),(.28,c),(-.28,c))):k.place(f'Fastener_{i+2}',first.data,r,(x,THICK,z))
 k.export()
def event_mat_pallet():
 """Sixty mats: two stacks of thirty on a 2.44 m timber pallet, forks in from the long side."""
 k=Kit('event-mat-pallet');mat_material(k,256,1,True);r=k.place('EventMatPallet');base=.140;p=Part();W=.022
 for x in (-1.172,-.42,.42,1.172):slab(p,x-.045,x+.045,W,base-W,-.61,.61,'timberdark','xXzZ')
 for i in range(7):z=-.545+1.09*i/6;slab(p,-1.22,1.22,base-W,base,z-.065,z+.065,('timber','ply','timber','timberdark')[i%4])
 for z in (-.545,0,.545):slab(p,-1.22,1.22,0,W,z-.065,z+.065,'timber')
 k.obj(p,'Pallet',r,weighted=False,smooth=30)
 p=Part();shade=[];q=np.random.default_rng(7);H,M=PITCH/2,THICK/2;n=30
 for i in range(n):
  y=base+i*THICK+.0006;ox,oz=.051+(q.random()-.5)*.005,.051+(q.random()-.5)*.007;g=.88+.12*q.random();o=(ox-.6125,oz)
  for x0,x1,y0,y1,c in ((-H-LIP,H-LIP,0,M,.58),(-H,H,M,THICK-.0012,.80)):
   v=[(o[0]+x,y+h,o[1]+z) for x in (x0,x1) for h in (y0,y1) for z in (x0,x1)];p.add(v,[(0,1,3,2),(4,6,7,5),(0,2,6,4),(1,5,7,3)],'mat',[[FLAT]*4]*4);shade+=[c*g]*4
  a,b=-H-LIP,H-LIP
  for v in ([(a,M,a),(a,M,b),(-H,M,b),(-H,M,a)],[(-H,M,a),(-H,M,-H),(b,M,-H),(b,M,a)]):p.add([(o[0]+x,y+h,o[1]+z) for x,h,z in v],[(0,1,2,3)],'mat',[[FLAT]*4]);shade.append(.62*g)
  v=[(-H,-H),(-H,H),(H,H),(H,-H)];p.add([(o[0]+x,y+THICK-.0012,o[1]+z) for x,z in v],[(0,1,2,3)],'mat',[[topuv(x,z) for x,z in v]]);shade.append(g)
 one=k.obj(p,'Stack_A',r,(-.6125,base,0),weighted=False,smooth=30);tint(one,shade);two=k.place('Stack_B',one.data,r,(.6125,base,0));p=Part();top=base+n*THICK
 for x in (-.93,-.33,.29,.89):
  slab(p,x-.016,x+.016,top,top+.0022,-.614,.614,'black','xXY');slab(p,x-.016,x+.016,base-W,top+.0022,.612,.6145,'black','xXZ');slab(p,x-.016,x+.016,base-W,top+.0022,-.6145,-.612,'black','xXz');slab(p,x-.026,x+.026,top-.20,top-.14,.6145,.624,'steel','xXyYZ')
 k.obj(p,'Straps',r,weighted=False,smooth=30);k.export()
def event_mat_field():
 """Laid floor, 4 by 4 mats in one draw. Repeat it (instanced) every 4.472 m for any size of yard."""
 k=Kit('event-mat-field');mat_material(k,512,2,True);n=4;S=n*PITCH/2;q=np.random.default_rng(11);p=Part();shade=[];H=PITCH/2
 for i in range(n):
  for j in range(n):
   cx,cz=(i-(n-1)/2)*PITCH,(j-(n-1)/2)*PITCH;v=[(cx-H,cz-H),(cx-H,cz+H),(cx+H,cz+H),(cx+H,cz-H)];side=int(q.integers(2));flip=q.random()<.5;uv=[]
   for x,z in v:
    a,b=topuv(x,z,cx,cz)
    if flip:a,b=1-b,1-a
    uv.append(((a+side)/2,b))
   p.add([(x,THICK,z) for x,z in v],[(0,1,2,3)],'mat',[uv]);shade.append(.86+.14*q.random())
 v=[(x,y,z) for x in (-S,S) for y in (0,THICK) for z in (-S,S)];p.add(v,[(0,1,3,2),(4,6,7,5),(0,2,6,4),(1,5,7,3)],'mat',[[(.25,.5)]*4]*4);shade+=[.62]*4
 tint(k.obj(p,'EventMatField',None,weighted=False,smooth=30),shade);k.export()

# Pallet bander. Sizes from public listings: hand tensioner 385 x 62 x 207 mm, dispenser trolley about 1 m
# high for a 406 mm core. The strap is 32 mm wide to match the straps already on event-mat-pallet.
def profile(p,outline,width,c,b=0,x=0):
 """A (z,y) side view given a width along x."""
 p.prism(outline,width,c,b,Matrix.Translation((x,0,0))@Matrix.Rotation(-pi/2,4,'Y'))
def sleeve(p,a,b,r,c,n=12):
 d=Vector(b)-Vector(a);L=d.length;p.lathe(a,d,[(0,0),(0,r*.86),(L*.04,r),(L*.30,r*1.05),(L*.62,r*.98),(L*.92,r*1.08),(L*.98,r),(L,r*.6),(L,0)],c,n)
def strapping_tool():
 k=Kit('strapping-tool');r=k.place('StrappingTool');p=Part()
 # Foot plate, side cheek and housing: the strap slides in from the open left side.
 profile(p,[(-.120,.002),(.128,.002),(.145,.008),(.145,.010),(-.125,.010),(-.125,.005)],.064,'steel',.001);p.box(0,.001,.01,.050,.002,.200,'iron')
 p.box(-.0315,.036,.010,.007,.060,.230,'iron',.002)
 profile(p,[(-.112,.017),(.030,.017),(.036,.026),(.036,.060),(.016,.082),(-.058,.092),(-.106,.082),(-.118,.052)],.054,'graphite',.005)
 profile(p,[(-.088,.034),(.014,.034),(.014,.056),(-.004,.070),(-.056,.076),(-.088,.066)],.0565,'amber',.002)
 profile(p,[(.044,.017),(.108,.017),(.114,.026),(.114,.052),(.098,.070),(.056,.070),(.044,.058)],.050,'steel',.004)
 p.box(0,.036,.040,.030,.030,.012,'iron');p.box(0,.0155,.079,.040,.005,.040,'iron',.001)
 for z,y in ((-.095,.030),(.026,.030),(.056,.028),(.102,.028)):
  for s in (-1,1):p.lathe((s*.0245,y,z),(s,0,0),[(0,.0055),(.0045,.0055),(.0055,.0045),(.0055,0)],'galv',6)
 p.lathe((0,.0265,-.045),(1,0,0),[(-.017,0),(-.017,.0125),(.017,.0125),(.017,0)],'galv',14)
 p.sweep(fillet([(0,.074,-.080),(0,.108,-.112),(0,.112,-.236)],.022,4),.0105,'iron',8);sleeve(p,(0,.1085,-.134),(0,.1125,-.240),.0165,'rubber')
 k.obj(p,'Body',r);k.place('Grip',None,r,(0,.111,-.187));k.place('StrapPath',None,r,(0,.0105,0))
 # Ratchet lever on the left cheek: back and forth winds the strap tight.
 p=Part();P=(.040,.056,-.045);d=Vector((0,.883,-.469));at=lambda t,x=.044:(x,P[1]+d.y*t,P[2]+d.z*t)
 teeth=[(P[2]+(.0265 if i%2 else .0225)*cos(2*pi*i/24),P[1]+(.0265 if i%2 else .0225)*sin(2*pi*i/24)) for i in range(24)];profile(p,teeth,.009,'galv',0,.0345)
 p.lathe((.029,P[1],P[2]),(1,0,0),[(0,.012),(.021,.012),(.023,.009),(.023,0)],'steel',12);p.bar(at(-.012),at(.090),.007,.022,'steel',.002,(0,0,1));p.box(.044,P[1]+.030,P[2]+.006,.010,.012,.016,'iron',.002);sleeve(p,at(.074),at(.172),.0135,'red')
 lever=k.obj(p,'TensionLever',r,P);k.place('TensionLever_Hold',None,lever,at(.128))
 # Seal lever: forked round the sealing head, pushed forward and down to crimp.
 p=Part();P=(0,.058,.079);d=Vector((0,.937,.350));at=lambda t,x=0:(x,P[1]+d.y*t,P[2]+d.z*t)
 for s in (-1,1):p.bar(at(-.010,s*.0305),at(.066,s*.0305),.007,.020,'steel',.002,(0,0,1));p.lathe((s*.025,P[1],P[2]),(s,0,0),[(0,.011),(.013,.011),(.015,.008),(.015,0)],'galv',10)
 p.bar(at(.062,-.034),at(.062,.034),.020,.012,'steel',.002,tuple(d));p.tube(at(.060),at(.100),.0080,'iron',8);sleeve(p,at(.074),at(.158),.0135,'rubber')
 lever=k.obj(p,'SealLever',r,P);k.place('SealLever_Hold',None,lever,at(.118));k.export()
def strapping_trolley():
 k=Kit('strapping-trolley');r=k.place('StrappingTrolley');p=Part();X=.205;HY=.355;R=.0135
 for s in (-1,1):
  x=s*X;p.sweep(fillet([(x,.014,.250),(x,.014,.10),(x,.105,-.190),(x,.955,-.285),(x,1.000,-.350)],.06,4),R,'paint',9);p.tube((x,.018,.200),(x,HY,0),.0115,'paint',8,caps=False);p.tube((x,HY,-.2175),(x,HY,.012),.0115,'paint',8,caps=False)
  p.lathe((x-s*.016,HY,0),(s,0,0),[(0,.030),(.030,.030),(.033,.026),(.033,0)],'iron',14);p.box(x,.008,.246,.034,.016,.034,'rubber',.004)
  sleeve(p,(x,.963,-.297),(x,1.003,-.356),.0185,'rubber',10)
 p.tube((-X,.014,.232),(X,.014,.232),.0115,'paint',8,caps=False);p.tube((-X,.945,-.284),(X,.945,-.284),.0115,'paint',8,caps=False);p.tube((-.262,.105,-.190),(.262,.105,-.190),.010,'steel',8)
 p.tube((-X,HY,0),(X,HY,0),.010,'steel',8,caps=False);p.lathe((X+.017,HY,0),(1,0,0),[(0,.016),(.012,.016),(.014,.010),(.014,0)],'steel',6)
 # Open tool tray on two brackets, big enough to lay the hand tool in.
 y=.700;z0,z1=-.250,-.020;W=.212;slab(p,-W,W,y,y+.003,z0,z1,'graphite')
 for a in ((-W,-W+.003,y,y+.062,z0,z1),(W-.003,W,y,y+.062,z0,z1),(-W,W,y,y+.062,z0,z0+.003),(-W,W,y,y+.045,z1-.003,z1)):slab(p,*a,'graphite')
 for a,b in (((-W,y+.062,z0),(W,y+.062,z0)),((-W,y+.045,z1),(W,y+.045,z1))):p.tube(a,b,.0045,'graphite',6)
 for s in (-1,1):p.tube((s*X,y+.062,z0),(s*X,y+.053,z1),.0045,'graphite',6);p.bar((s*.190,y-.006,-.258),(s*.190,y-.006,-.040),.014,.012,'iron');p.bar((s*.190,.590,-.244),(s*.190,y-.010,-.080),.010,.012,'iron')
 # A few loose buckles in the tray.
 for x,z,a in ((.150,-.060,.3),(.135,-.105,1.2),(.172,-.130,2.1)):p.ring((x,y+.0055,z),(0,1,0),.013,.0022,'galv',8,4)
 k.obj(p,'Frame',r);k.place('ToolTray',None,r,(0,y+.003,-.135));k.place('Handle',None,r,(0,.983,-.326))
 # Reel: two spoked cheeks, card core and the wound strap.
 p=Part();c=(0,HY,0);w=.086;CO=.203;OD=.262
 p.lathe((0,HY,0),(1,0,0),[(-w,CO-.006),(-w,CO),(w,CO),(w,CO-.006),(-w,CO-.006)],'card',28)
 q=[];n=5
 for i in range(n):
  a=-w+.006+(2*w-.012)*i/n;b=a+(2*w-.012)/n;R0=OD-.004*(i%2);q+=[(a+.0008,CO if i==0 else R0-.004),(a+.0014,R0),(b-.0014,R0),(b-.0008,R0-.004)]
 q+=[(w-.006,CO)];p.lathe((0,HY,0),(1,0,0),q,'strap',32)
 for s in (-1,1):
  x=s*(w+.004);p.ring((x,HY,0),(1,0,0),.285,.0058,'steel',32,5);p.ring((x,HY,0),(1,0,0),CO-.010,.0050,'steel',24,4);p.lathe((x-s*.006,HY,0),(s,0,0),[(0,.0105),(0,.032),(.020,.032),(.022,.026),(.022,.0105)],'steel',14)
  for i in range(5):a=2*pi*i/5+.3;p.bar((x,HY+.028*sin(a),.028*cos(a)),(x,HY+.284*sin(a),.284*cos(a)),.004,.016,'steel',0,(-0.0,cos(a),-sin(a)))
 k.obj(p,'Reel',r,c)
 for n_,s in (('Wheel_L',1),('Wheel_R',-1)):
  p=Part();p.lathe((s*.238,.105,-.190),(1,0,0),[(-.018,.011),(-.018,.030),(-.010,.034),(-.010,.070),(-.019,.078),(-.019,.098),(-.013,.105),(.013,.105),(.019,.098),(.019,.078),(.010,.070),(.010,.034),(.018,.030),(.018,.011)],['steel','steel','red','red']+['rubber']*5+['red','red','steel','steel'],24);p.lathe((s*.257,.105,-.190),(s,0,0),[(0,.0125),(.008,.0125),(.010,.008),(.010,0)],'galv',8);k.obj(p,n_,r,(s*.238,.105,-.190))
 # Free end of the strap, off the top of the coil and down to the floor in front.
 p=Part();ribbon(p,[(HY+OD,.0),(HY+OD-.004,.060),(.590,.150),(.500,.255),(.360,.312),(.200,.330),(.080,.345),(.018,.385),(.0045,.440),(.0035,.520)],0,.016,'strap');k.obj(p,'StrapTail',r,(0,HY+OD,0),smooth=70,weighted=False);k.export()
def ribbon(p,path,x,half,c,t=.0011,cut=(0,0)):
 """Flat strap following a (y,z) path; `cut` slants each end."""
 pts=[Vector((0,y,z)) for y,z in path];n=len(pts);v=[]
 for i,q in enumerate(pts):
  d=(pts[min(n-1,i+1)]-pts[max(0,i-1)]).normalized();m=Vector((0,d.z,-d.y));s=cut[0] if i==0 else cut[1] if i==n-1 else 0
  for h,o in ((-half,t),(half,t),(half,-t),(-half,-t)):b=q+m*o+d*(s*h/half);v.append((x+h,b.y,b.z))
 f=[(3,2,1,0),tuple(4*(n-1)+j for j in range(4))]
 for i in range(n-1):
  for j in range(4):a,b=4*i+j,4*i+(j+1)%4;f.append((a,b,b+4,a+4))
 p.closed(v,f,c)
LOOP=dict(top=1.2811,under=.1169,side=.61335)
def strap_loop():
 """One tight band round the matting pallet, over the mats and under the top boards. Shape key: Slack."""
 k=Kit('pallet-strap-loop');r=k.place('PalletStrapLoop');T,U,Z=LOOP['top'],LOOP['under'],LOOP['side'];q=.010;path=[];loose=[]
 def run(a,b,bow,m):
  for i in range(m):
   u=i/m;s=sin(pi*u);y,z=a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u;path.append((y,z));loose.append((y+bow[0]*s,z+bow[1]*s))
 run((U,-Z+q),(U,Z-q),(-.018,0),6);run((U,Z-q),(U+q,Z),(0,0),1);run((U+q,Z),(T-q,Z),(0,.070),8);run((T-q,Z),(T,Z-q),(0,0),1);run((T,Z-q),(T,-Z+q),(.075,0),8);run((T,-Z+q),(T-q,-Z),(0,0),1);run((T-q,-Z),(U+q,-Z),(0,-.060),8);run((U+q,-Z),(U,-Z+q),(0,0),1)
 n=len(path);h=.016;t=.0011
 def skin(P):
  v=[]
  for i in range(n):
   a,b=Vector((0,*path[i-1])),Vector((0,*path[(i+1)%n]));d=(b-a).normalized();m=Vector((0,-d.z,d.y));c=Vector((0,*P[i]))
   for x,o in ((-h,-t),(h,-t),(h,t),(-h,t)):e=c+m*o;v.append((x,e.y,e.z))
  return v
 v=skin(path);p=Part();p.closed(v,[(4*i+j,4*i+(j+1)%4,4*((i+1)%n)+(j+1)%4,4*((i+1)%n)+j) for i in range(n) for j in range(4)],'strap')
 o=k.obj(p,'Strap',r,smooth=30,weighted=False);o.shape_key_add(name='Basis');s=o.shape_key_add(name='Slack');s.value=0
 for i,(a,b,c) in enumerate(skin(loose)):s.data[i].co=(a,-c,b)
 # Buckle where the pallet's own straps have theirs, with the tail of the strap tucked down behind.
 p=Part();y0,y1=T-.2011,T-.1411;z=Z+.0012
 for x in (-.0235,.0235):p.box(x,(y0+y1)/2,z+.0045,.005,y1-y0,.007,'steel',.0012)
 for y in (y0+.004,(y0+y1)/2,y1-.004):p.box(0,y,z+(.0065 if y==(y0+y1)/2 else .0045),.044,.007,.006,'steel',.0012)
 ribbon(p,[(y1-.010,z+.0030),(y0+.034,z+.0100),(y0+.004,z+.0095),(y0-.045,z+.0045),(y0-.115,z+.0075)],0,.016,'strap',.0009,(0,.006));o=k.obj(p,'Buckle',r,(0,(y0+y1)/2,Z))
 # The buckle follows the strap out when it is slack.
 o.shape_key_add(name='Basis');s=o.shape_key_add(name='Slack');s.value=0
 for d in s.data:u=(d.co.z+(y0+y1)/2-U-q)/(T-U-2*q);d.co.y-=.070*sin(pi*min(1,max(0,u)))
 k.export(morph=True)
def strap_offcut():
 k=Kit('strap-offcut');r=k.place('StrapOffcut');p=Part();n=14
 path=[(.0012+.016*max(0,sin(pi*i/n*1.0))**2*(1 if i<9 else .55)+(.030*((i-11)/3)**2 if i>11 else 0),-.21+.42*i/n) for i in range(n+1)];ribbon(p,path,0,.016,'strap',.0011,(.007,-.010));k.obj(p,'Strap',r,smooth=70,weighted=False);k.export()

# Slip-on fork extensions for the F25. Its tine is 1.135 m heel to tip, 84 x 65 mm once spread. Clearances and
# 5 mm plate follow a published size table (65 mm fork: 70 mm inside height). Local origin of a sleeve is the
# heel: x middle of the tine, y the TOP of the tine, z the front face of the shank.
SLEEVE=dict(length=1.775,inner=.046,deep=.070,wall=.005,ear=.112,pinz=-.096,piny=-.038)
def fork_extensions(stored):
 k=Kit('fork-extensions'+('-stored' if stored else ''),('sleeve',));r=k.place('ForkExtensions');q=SLEEVE;I,D,W,L=q['inner'],q['deep'],q['wall'],q['length'];p=Part()
 def ringat(z,half,top,bot,c):return [(0,bot,z),(half-c,bot,z),(half,bot+c,z),(half,top-c,z),(half-c,top,z),(0,top,z),(-half+c,top,z),(-half,top-c,z),(-half,bot+c,z),(-half+c,bot,z)]
 H=I+W;secs=[(0,H,W,-D-W,.004),(.5,H,W,-D-W,.004),(1.0,H,W,-D-W,.004),(L-.330,H,W,-D-W,.004),(L-.120,H-.004,W,-.046,.004),(L-.022,.040,.003,-.020,.004),(L,.032,-.001,-.014,.003)]
 rows=[ringat(*s) for s in secs];per=[0]
 for a,b in zip(rows[0],rows[0][1:]+rows[0][:1]):per.append(per[-1]+math.dist(a,b))
 per=[t/per[-1] for t in per]
 for a,b,s,t in zip(rows,rows[1:],secs,secs[1:]):
  for j in range(10):
   e=(j+1)%10;p.add([a[j],a[e],b[e],b[j]],[(0,1,2,3)],'sleeve',[[(s[0]/L,per[j]),(s[0]/L,per[j+1]),(t[0]/L,per[j+1]),(t[0]/L,per[j])]])
 p.add(rows[-1],[tuple(range(10))],'steel')
 # Open heel: rim, then the tunnel the tine slides into, closed off past the tip.
 inner=ringat(0,I,0,-D,.0015);deep=ringat(1.150,I,0,-D,.0015)
 for j in range(10):
  e=(j+1)%10;p.add([rows[0][j],inner[j],inner[e],rows[0][e]],[(0,1,2,3)],'steel');p.add([inner[j],deep[j],deep[e],inner[e]],[(0,1,2,3)],'iron')
 p.add(deep,[tuple(range(9,-1,-1))],'hole')
 # Cheeks that straddle the shank, with the pin holes behind it.
 for s in (-1,1):
  p.box(s*(I+W/2),-.038,-q['ear']/2+.001,W,.056,q['ear'],'sleevepaint',.0012)
  for x in (s*(H+.0003),s*(I-.0003)):p.disc((x,q['piny'],q['pinz']),(1 if x>s*(I+W/2) else -1,0,0),.0088,'hole',12)
  p.lathe((s*H,q['piny'],q['pinz']),(s,0,0),[(0,.0145),(.004,.0140),(.004,.0088)],'steel',12)
 p.box(H+.0008,-.034,.200,.0016,.034,.070,'alu',.0005)
 for z in (.171,.229):p.disc((H+.0017,-.034,z),(1,0,0),.0022,'iron',6)
 ob=k.obj(p,'Sleeve',None,smooth=30,weighted=False);sleeve_=ob.data;bpy.data.objects.remove(ob)
 p=Part();o=(0,q['piny'],q['pinz']);e=H+.004
 p.lathe((-e-.016,*o[1:]),(1,0,0),[(0,0),(0,.0045),(.004,.0070),(2*e+.020,.0070),(2*e+.020,.0125),(2*e+.027,.0125),(2*e+.027,0)],'galv',12)
 p.ring((e+.024,o[1]-.0125,o[2]),(1,0,0),.017,.0021,'galv',14,5);p.box(-e-.0105,o[1]-.006,o[2],.0045,.030,.0085,'red',.0015)
 ob=k.obj(p,'Pin',None,o,weighted=False);pin=ob.data;bpy.data.objects.remove(ob)
 if stored:
  p=Part()
  for i,z in enumerate((-.52,.52)):p.box(0,.0375,z+.02*i,.52,.075,.075,'timber',.003);p.box(0,.0372,z+.02*i,.5205,.066,.066,'timberdark')
  k.obj(p,'Bearers',r,weighted=False)
 y=(.075 if stored else 0)+D+W
 for n,x,z in (('L',.115 if stored else .38,-.86 if stored else 0),('R',-.115 if stored else -.38,-.83 if stored else 0)):
  a=k.place('Sleeve_'+n,sleeve_,r,(x,y,z));k.place('Pin_'+n,pin,a,(x,y+o[1],z+o[2]))
 k.export()

JOBS={'riser':riser,'steps':steps,'trolley-empty':lambda:trolley(False),'trolley-loaded':lambda:trolley(True),'fan':fan,'driver':driver,'marking':marking,'warning':warning,'ballast':ballast,'barrier':barrier,'board':orderboard,
 'drone':lambda:drone(False),'drone-close':lambda:drone(True),'panel-500':lambda:panel(False),'panel-1000':lambda:panel(True),
 'skirt-hung':lambda:skirt(False),'skirt-rolled':lambda:skirt(True),'cart':cart,'cloth':cloth,'phone':phone,'mat':event_mat,'mat-pallet':event_mat_pallet,'mat-field':event_mat_field,'bander':strapping_tool,'bander-trolley':strapping_trolley,'strap-loop':strap_loop,'offcut':strap_offcut,'fork-ext':lambda:fork_extensions(False),'fork-ext-stored':lambda:fork_extensions(True)}
if __name__=='__main__':
 only=[a for a in ARGS if a in JOBS] or list(JOBS)
 failed=[]
 for key in only:
  try:JOBS[key]()
  except Exception:traceback.print_exc();failed.append(key)
 if PICTURES:
  import importlib.util
  s=importlib.util.spec_from_file_location('pictures',PICTURES/'pictures.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m);m.run(OUT,PICTURES,[k for k in only if k not in failed])
 if failed:sys.exit('FAILED '+' '.join(failed))
