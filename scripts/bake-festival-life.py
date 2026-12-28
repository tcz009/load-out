"""Festival life kit: a luxury saloon, a stretch limousine, a blacked-out minibus and the litter a crowd leaves.
Run: blender -b -t 3 -P scripts/bake-festival-life.py [-- saloon limo minibus litter] [--pictures DIR]
Original designs for the game: no real make, model, badge or logo is copied.

Every vehicle is one smooth lofted shell. Cross-sections along the car give the
sides, the glasshouse, the roof and both decks, then lamps, grille and shut
lines are laid onto that same shell, so nothing floats or looks boxy. The
limousine is the saloon with a longer middle, on the same wheels.

glTF space: x to the car's left (the kerb side in the UK), y up, z forward.
Origin on the ground at the centre of the car. All parts share one material
with a tiny colour strip, so a whole car body is a single draw.
Nodes: Body, a passenger door on its own hinge or slide, and four wheel pivots
Wheel_FL, Wheel_FR, Wheel_BL, Wheel_BR: turn x to roll, y to steer.
"""
import bpy, json, math, sys
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'public/assets/festival-kit/models'
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
PICTURES=Path(ARGS[ARGS.index('--pictures')+1]) if '--pictures' in ARGS else None
ONLY=[a for a in ARGS if a in('saloon','limo','minibus','litter')] or ['saloon','limo','minibus','litter']
pi,sin,cos,sqrt=math.pi,math.sin,math.cos,math.sqrt

# ---------- one small colour strip for everything ----------
# name: colour, metal, roughness, glow
SWATCH={
 'paint':('3b434e',.55,.22,None),'glass':('0a0e14',.35,.07,None),'gloss':('0c0e12',.10,.16,None),'trim':('191c20',.05,.62,None),
 'chrome':('d9dee4',.95,.14,None),'alloy':('b4bbc3',.80,.28,None),'dark':('2a2e33',.45,.45,None),'tyre':('121315',0,.88,None),
 'head':('f4f8ff',.05,.18,'eef4ff'),'tail':('b01420',.05,.24,'e01522'),'amber':('d98324',.05,.3,'5a2f06'),'plate':('ece9df',0,.5,None),
 'leather':('d8c8ac',0,.62,None),'liner':('23201e',0,.85,None),'cabin':('ffdca6',0,.5,'e8a95c'),'black':('050607',0,.9,None),
}
LITTER={
 'cup':('eef1ee',0,.42,None),'cupband':('d8432f',0,.5,None),'plate':('f1eee4',0,.8,None),'rim':('dcd7c8',0,.8,None),'sauce':('b03a1c',0,.45,None),
 'mustard':('d9a520',0,.45,None),'kraft':('b98d57',0,.85,None),'kraftin':('d9b783',0,.85,None),'chip':('e8b94c',0,.7,None),'pet':('9fc6cf',.05,.2,None),
 'cap':('2a69b4',0,.45,None),'label':('f0f3f4',0,.55,None),'can':('c9ced2',.75,.3,None),'canred':('2f7d5b',.35,.35,None),'paper':('f7f5ef',0,.9,None),'wood':('cfa56c',0,.8,None),
}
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
 def add(s,v,f,c):
  n=len(s.v);s.v+=[tuple(p) for p in v];s.f+=[tuple(n+i for i in q) for q in f];s.c+=[c]*len(f) if isinstance(c,str) else c
 def grid(s,rows,c,flip=False):
  """rows[i][j] points; c a name or f(i,j)."""
  m=len(rows[0]);v=[p for r in rows for p in r];f=[];cs=[]
  for i in range(len(rows)-1):
   for j in range(m-1):
    q=(i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j);f.append(q[::-1] if flip else q);cs.append(c if isinstance(c,str) else c(i,j))
  s.add(v,f,cs)
 def box(s,x,y,z,w,h,d,c,r=.0):
  """Box with rounded edges: r is the corner radius in all three directions."""
  r=min(r,w/2-1e-4,h/2-1e-4,d/2-1e-4)
  if r<=0:
   v=[(x+a*w/2,y+b*h/2,z+e*d/2) for a in(-1,1) for b in(-1,1) for e in(-1,1)]
   return s.add(v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],c)
  # Rounded: a sphere pulled apart.
  A,B=12,6;v=[];f=[]
  for i in range(B+1):
   e=-pi/2+pi*i/B
   for k in range(A):
    a=2*pi*(k+.5)/A;ox,oy,oz=cos(e)*cos(a),sin(e),cos(e)*sin(a)
    v.append((x+math.copysign(w/2-r,ox)+ox*r,y+(math.copysign(h/2-r,oy) if abs(oy)>1e-6 else 0)*(1 if i!=B/2 else 0)+oy*r,z+math.copysign(d/2-r,oz)+oz*r))
  # The middle ring is replaced by two, so the sides stay straight.
  mid=B//2;ring=v[mid*A:(mid+1)*A];lo=[(p[0],y-h/2+r,p[2]) for p in ring];hi=[(p[0],y+h/2-r,p[2]) for p in ring]
  v=v[:mid*A]+lo+hi+v[(mid+1)*A:];R=B+2
  for i in range(R-1):
   for k in range(A):f.append((i*A+k,(i+1)*A+k,(i+1)*A+(k+1)%A,i*A+(k+1)%A))
  f.append(tuple(range(A)));f.append(tuple(reversed(range((R-1)*A,R*A))));s.add(v,f,c)
 def tube(s,a,b,r,c,n=10,r2=None):
  a,b=Vector(a),Vector(b);d=(b-a).normalized();u=d.cross(Vector((0,1,0)));u=(d.cross(Vector((1,0,0))) if u.length<.1 else u).normalized();w=d.cross(u);r2=r if r2 is None else r2
  v=[p+(u*cos(2*pi*i/n)+w*sin(2*pi*i/n))*q for p,q in((a,r),(b,r2)) for i in range(n)]
  s.add(v,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))],c)
 def lathe(s,profile,c,n=28):
  """profile [(x,r)...] turned about the x axis; c per band."""
  k=len(profile);v=[(x,r*cos(2*pi*i/n),r*sin(2*pi*i/n)) for x,r in profile for i in range(n)];f=[];cs=[]
  for j in range(k-1):
   for i in range(n):f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i));cs.append(c if isinstance(c,str) else c[j])
  s.add(v,f,cs)
 def shell(s):return BVHTree.FromPolygons([Vector(p) for p in s.v],s.f)

def obj(part,name,mat,uv,parent=None,at=(0,0,0),smooth=38,turn=0):
 me=bpy.data.meshes.new(name);o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
 me.from_pydata([(p[0]-at[0],-(p[2]-at[2]),p[1]-at[1]) for p in part.v],[],part.f)
 layer=me.uv_layers.new(name='UVMap')
 for poly,c in zip(me.polygons,part.c):
  for li in poly.loop_indices:layer.data[li].uv=uv[c]
 me.materials.append(mat);me.validate();me.shade_smooth();me.set_sharp_from_angle(angle=math.radians(smooth));me.update()
 if parent:o.parent=parent
 o.location=(at[0],-at[2],at[1]);o.rotation_euler[2]=turn;return o
def empty(name,parent=None,at=(0,0,0)):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=(at[0],-at[2],at[1]);return o

# ---------- curves ----------
def curve(points):
 """Smooth monotone curve through (z,value) points."""
 p=sorted(points);xs=[a for a,_ in p];ys=[b for _,b in p];n=len(p)
 d=[(ys[i+1]-ys[i])/(xs[i+1]-xs[i]) for i in range(n-1)];m=[d[0]]+[0 if d[i-1]*d[i]<=0 else 2*d[i-1]*d[i]/(d[i-1]+d[i]) for i in range(1,n-1)]+[d[-1]]
 def f(x):
  if x<=xs[0]:return ys[0]
  if x>=xs[-1]:return ys[-1]
  i=max(k for k in range(n-1) if xs[k]<=x);h=xs[i+1]-xs[i];t=(x-xs[i])/h
  return ys[i]*(2*t**3-3*t*t+1)+h*m[i]*(t**3-2*t*t+t)+ys[i+1]*(3*t*t-2*t**3)+h*m[i+1]*(t**3-t*t)
 return f
def smoothstep(a,b,x):t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)

class Shell:
 """The lofted body. Rows run from the sill up the side, over the roof edge, to the centre line."""
 SIDE=[0,.07,.20,.38,.56,.70,.78,.88,.96,1.0]
 TOP=[.985,.93,.72,.45,.18,0]
 def __init__(s,c):
  s.c=c;s.belt=curve(c['belt']);s.top=curve(c['top']);s.width=curve(c['width']);s.sill=curve(c['sill']);s.part=Part();s.door=Part()
 def side_x(s,z,y):
  """Half width of the lower body at a height: tucked sill, soft waist crease, turned-in shoulder."""
  W=s.width(z);t=max(0,min(1,(y-s.sill(z))/(s.belt(z)-s.sill(z))));f=s.c.get('flank',1)
  bow=1-.055*f*(1-t)**2.2-.030*f*max(0,(t-.72)/.28)**2-.010*f*math.exp(-((t-.62)/.10)**2);return W*bow
 def rail(s,z):
  """Roof edge: where the side glass meets the roof."""
  y0=s.belt(z);yc=s.top(z);drop=s.c['crown'](z);yr=max(y0+.004,yc-drop);x0=s.side_x(z,y0)-.018;lean=s.c['lean'];return x0-lean*(yr-y0),yr,x0,y0
 def bottom(s,z,arch):
  for za,R,hub in s.c['axles']:
   if arch and abs(z-za)<=R+1e-6:return max(s.sill(z),hub+sqrt(max(0,R*R-(z-za)**2)))
  return s.sill(z)
 def section(s,z,arch):
  yb=s.bottom(z,arch);yt=s.belt(z);pts=[]
  for t in s.SIDE:y=yb+(yt-yb)*t;pts.append((s.side_x(z,y),y))
  xr,yr,x0,y0=s.rail(z);h=yr-y0;yc=s.top(z)
  curveout=s.c.get('barrel',.02)*min(1,h/.35)
  g=lambda t:(x0+(xr-x0)*t+curveout*sin(pi*t),y0+h*t)
  for t in (.035,.10,.5,.90,.97):pts.append(g(t))
  for u in s.TOP:
   x=xr*u;pts.append((x,yr+(yc-yr)*(1-u**2.3)))
  return pts
 def warp(s,x,y,z):
  """Round the nose and tail in plan."""
  for sign,end,run,bulge in s.c['ends']:
   w=smoothstep(end-sign*run,end,z) if sign>0 else smoothstep(end+run,end,z) if False else 1-smoothstep(end,end+run,z) if sign<0 else 0
   if w>0:z+=sign*bulge*w*(1-min(1,abs(x)/s.c['half'])**2.2)
  return (x,y,z)
 def build(s,paintrow):
  """paintrow(i,z)->swatch for a side or top face, or None to leave a hole; door=(z0,z1,i0,i1) lifts faces out."""
  c=s.c;st=[]
  for z in c['stations']:
   st.append((z,None))
  for za,R,hub in c['axles']:
   st=[q for q in st if not(za-R-.02<q[0]<za+R+.02)];st+=[(za-R,False),(za-R,True)]+[(za-R*cos(pi*k/12),True) for k in range(1,12)]+[(za+R,True),(za+R,False)]
  st.sort(key=lambda q:(q[0],0));
  # Keep each arch edge pair in the right order: plain outside, cut inside.
  out=[]
  for z,a in st:out.append((z,a))
  for za,R,hub in c['axles']:
   i=next(k for k,q in enumerate(out) if abs(q[0]-(za-R))<1e-9);out[i]=(za-R,False);out[i+1]=(za-R,True)
   i=next(k for k,q in enumerate(out) if abs(q[0]-(za+R))<1e-9);out[i]=(za+R,True);out[i+1]=(za+R,False)
  s.st=out;n=len(s.SIDE)+5+len(s.TOP);door=c.get('door')
  secs=[s.section(z,bool(a)) for z,a in out]
  for side in (1,-1):
   index={};P=s.part
   def vert(part,k,i):
    key=(id(part),k,i)
    if key not in index:
     x,y=secs[k][i];index[key]=len(part.v);part.v.append(s.warp(x*side,y,out[k][0]))
    return index[key]
   for k in range(len(out)-1):
    z0,z1=out[k][0],out[k+1][0]
    if z1-z0<1e-6:continue
    zm=(z0+z1)/2
    for i in range(n-1):
     col=paintrow(i,zm,side)
     lifted=door and side==1 and door[0]<zm<door[1] and door[2]<=i<door[3];part=s.door if lifted else P
     q=(vert(part,k,i),vert(part,k,i+1),vert(part,k+1,i+1),vert(part,k+1,i));part.f.append(q[::-1] if side==1 else q);part.c.append(col)
   # Nose and tail: the side rows carried across to the centre line.
   for sign,k in ((1,len(out)-1),(-1,0)):
    z=out[k][0];sec=secs[k];r=len(s.SIDE)+5;rows=[]
    prof=c['nose'] if sign>0 else c['tail'];topx=sec[r-1][0]
    cols=[1]+[sec[j][0]/topx for j in range(r,n)]
    ytop=[sec[r-1][1]]+[sec[j][1] for j in range(r,n)]
    y0,y1=sec[0][1],sec[r-1][1]
    for i in range(r):
     x,y=sec[i];t=(y-y0)/(y1-y0);row=[]
     for u,yy in zip(cols,ytop):
      px,py,pz=s.warp(x*u*side,y+(yy-ytop[0])*t**3,z);row.append((px,py,pz+sign*prof(t)*(1-u**4)))
     rows.append(row)
    P.grid(rows,lambda i,j:'paint',flip=(side*sign)<0)
  # Wheel wells: a dark return behind each arch, closed at the back.
  for za,R,hub in c['axles']:
   for side in(1,-1):
    line=[(za-R,s.sill(za-R))]+[(za-R*cos(pi*k/14),hub+R*sin(pi*k/14)) for k in range(15)]+[(za+R,s.sill(za+R))];rows=[]
    for z,y in line:
     x=s.side_x(z,y);rows.append([(side*x,y,z),(side*(x-.012),y-.004,z),(side*(s.c['half']-.36),y,z)])
    s.part.grid(rows,'trim',flip=side>0)
    v=[(side*(s.c['half']-.36),y,z) for z,y in line];s.part.add(v,[tuple(range(len(v))) if side<0 else tuple(reversed(range(len(v))))],'black')
  # Floor pan.
  w=c['half']-.34;z0,z1=out[0][0]+.05,out[-1][0]-.05;y=min(s.sill(0),s.sill(z0))+.012
  s.part.add([(-w,y,z0),(w,y,z0),(w,y,z1),(-w,y,z1)],[(0,1,2,3)],'trim')
  for za in [z for z in(z0,z1)]:pass
  s.skin=s.part.shell() if not door else BVHTree.FromPolygons([Vector(p) for p in s.part.v]+[Vector(p) for p in s.door.v],s.part.f+[tuple(i+len(s.part.v) for i in q) for q in s.door.f])
  return s
 def lay(s,part,colour,centre,look,outline,off=.006,nx=6,ny=3,up=(0,1,0)):
  """Lay a thin panel on the shell. outline(u,v)->(a,b), u,v in 0..1, seen along `look`."""
  nx=10 if getattr(outline,'round',False) else nx;d=Vector(look).normalized();right=Vector(up).cross(d).normalized();top=d.cross(right);c=Vector(centre)-d*1.6;rows=[]
  for i in range(ny+1):
   row=[]
   for j in range(nx+1):
    a,b=outline(j/nx,i/ny);o=c+right*a+top*b;hit,normal,_,_=s.skin.ray_cast(o,d,4)
    if hit is None:hit=o+d*1.6;normal=-d
    if normal.dot(d)>0:normal=-normal
    row.append(tuple(hit+normal*off))
   rows.append(row)
  part.grid(rows,colour,flip=True)
def rect(w,h,round=.0,skew=0,taper=0):
 """Panel outline: true rounded corners, slanted, or narrower on one side.
 With corners, lay it with ten columns: three make each corner."""
 def f(u,v):
  q=2*v-1;a=(u-.5)*w;hh=h*(1-taper*u)
  if round>0:
   rr=min(round,h/2-.001,w/2-.001);e=min(u,1-u)
   if e<.3:t=e/.3*pi/2;a=(-1 if u<.5 else 1)*(w/2-rr+rr*cos(t));hh=h-2*rr+2*rr*sin(t)
   else:a=((u-.3)/.4*2-1)*(w/2-rr)
  return a+skew*q*hh/2,q*hh/2
 f.round=round>0;return f

def wheel(r,w,mat,uv,name,spokes=10,plain=False):
 """Tyre, rim, spokes and disc, centred on its own hub, outer face to +x."""
 p=Part();h=w/2;ri=r*.735
 p.lathe([(-h+.01,ri),(-h,ri+.02),(-h,r-.045),(-h+.035,r-.006),(-h*.3,r),(h*.3,r),(h-.035,r-.006),(h,r-.045),(h+.004,ri+.045),(h-.004,ri+.006),(h-.016,ri-.002)],'tyre',30)
 p.lathe([(h-.016,ri-.002),(h-.006,ri-.006),(h-.010,ri-.026),(h-.05,ri-.034),(-h+.02,ri-.045)],['alloy','alloy','dark','dark'],30)
 p.lathe([(h-.085,ri*.86),(h-.085,.0001)],'dark',24)
 hub=.068 if not plain else .10
 for i in range(spokes):
  a=2*pi*i/spokes+(.115*(1 if i%2 else -1) if not plain else 0);t=(0,cos(a),sin(a));n=(0,-sin(a),cos(a));v=[]
  for rad,wd,x in((hub*.7,.030,h-.020),(ri*.55,.019,h-.030),(ri-.018,.024 if not plain else .040,h-.012)):
   wd*=1.5 if plain else 1
   for q,dx in((-1,-.040),(-1,-.006),(-.45,0),(.45,0),(1,-.006),(1,-.040)):v.append((x+dx,t[1]*rad+n[1]*wd*q,t[2]*rad+n[2]*wd*q))
  f=[(k*6+j,k*6+j+1,(k+1)*6+j+1,(k+1)*6+j) for k in range(2) for j in range(5)];p.add(v,f,'alloy')
 p.lathe([(h-.06,hub),(h-.020,hub),(h-.008,hub*.82),(h-.004,hub*.45),(h-.004,.0001)],['alloy','alloy','chrome','dark'],16)
 return p

def car(cfg,name,mat,uv):
 s=Shell(cfg).build(cfg['paint']);root=empty(name);extra=Part();doorx=Part();cfg['details'](s,extra,doorx)
 s.part.add(extra.v,extra.f,extra.c)
 d=cfg['door'];hz=d[1] if cfg['hinge'] else (d[0]+d[1])/2;hx=s.side_x(hz,.7)
 # Inside the door opening: a lined cabin with a lit step and real seats.
 inner=[];v=s.door.v;keep=len(v);cx=.055
 for i,(q,c) in enumerate(list(zip(s.door.f,s.door.c))):inner.append(q)
 s.door.add([(x-cx,y,z) for x,y,z in v],[tuple(reversed(q)) for q in inner],['liner' if c!='glass' else 'gloss' for c in s.door.c[:len(inner)]])
 edge={}
 for q in inner:
  for a,b in zip(q,q[1:]+q[:1]):edge[(a,b)]=1
 rim=[(a,b) for a,b in edge if(b,a) not in edge];s.door.add([],[(b,a,a+keep,b+keep) for a,b in rim] if False else [],'liner')
 s.door.f+=[(b,a,a+keep,b+keep) for a,b in rim];s.door.c+=['trim']*len(rim)
 s.door.add(doorx.v,doorx.f,doorx.c)
 obj(s.part,'Body',mat,uv,root)
 obj(s.door,cfg['doorname'],mat,uv,root,(hx,0,hz))
 w=wheel(cfg['tyre'],cfg['tread'],mat,uv,'Wheel',plain=cfg.get('plain',False),spokes=cfg.get('spokes',10));me=None
 for tag,side,ax in(('FL',1,0),('FR',-1,0),('BL',1,1),('BR',-1,1)):
  za,_,hub=cfg['axles'][ax];pivot=empty('Wheel_'+tag,root,(side*cfg['track'],hub,za))
  if me is None:o=obj(w,'Wheel',mat,uv,pivot);me=o.data
  else:o=bpy.data.objects.new('Wheel',me);bpy.context.collection.objects.link(o);o.parent=pivot
  if side<0:o.rotation_euler[2]=pi
 empty('KerbPoint',root,(s.side_x(hz,.7)+.55,0,(d[0]+d[1])/2))
 return root,s

# ---------- the saloon and the limousine ----------
def saloon(extra=0.0):
 """extra: metres of middle added between the doors."""
 E=extra;up=lambda pts:[(z+(E/2 if z>0 else -E/2),v) for z,v in pts]
 nose,tail=2.50,-2.52;fa,ra=1.62,-1.50
 belt=up([(-2.52,.905),(-2.0,.955),(-1.2,.965),(-.3,.945),(.8,.925),(1.4,.875),(2.1,.785),(2.50,.690)])
 top=up([(-2.52,.965),(-2.15,1.045),(-1.78,1.085),(-1.42,1.225),(-.98,1.400),(-.55,1.468),(-.05,1.480),(.18,1.468),(.55,1.355),(.95,1.135),(1.22,.995),(1.55,.945),(2.05,.875),(2.38,.795),(2.50,.735)])
 if E:top+=[(0,1.492)]
 width=up([(-2.52,.63),(-2.50,.70),(-2.46,.765),(-2.38,.825),(-2.22,.885),(-1.7,.938),(-.5,.945),(.7,.945),(1.6,.935),(2.05,.895),(2.28,.835),(2.40,.77),(2.47,.69),(2.50,.60)])
 sill=up([(-2.52,.30),(-2.2,.235),(-1.6,.195),(1.6,.195),(2.2,.20),(2.50,.215)])
 e=E/2;zs=[-2.52,-2.512,-2.49,-2.45,-2.38,-2.25,-2.10,-1.94,-1.78,-1.62,-1.42,-1.25,-1.08,-.98,-.86,-.76,-.62,-.45,-.25,-.05,.12,.24,.36,.55,.74,.95,1.08,1.22,1.40,1.55,1.80,2.05,2.20,2.29,2.36,2.42,2.46,2.485,2.50]
 st=sorted({round(z+(e if z>0 else -e),4) for z in zs}|({round(-e+E*k/8,4) for k in range(9)} if E else set()))
 crown=lambda z:.050+.055*smoothstep(e+.05,e+.45,z)*(1-smoothstep(e+.95,e+1.25,z))+.045*smoothstep(-e-.75,-e-1.0,z)*(1-smoothstep(-e-1.65,-e-1.8,z)) if False else .050+.05*(smoothstep(e+.05,e+.4,z)-smoothstep(e+.95,e+1.2,z))+.04*(smoothstep(-e-1.75,-e-1.45,z)-smoothstep(-e-.95,-e-.7,z))
 S=len(Shell.SIDE);g0,g1=S+1,S+3   # rows of side glass
 dz0,dz1=(-1.02-e,-.05-e) if not E else (-1.02-e,-.05-e)
 def paint(i,z,side):
  if g0<=i<g1 and -1.45-e<z<.88+e:return 'glass'
  if i in(g0-1,g1) and -1.45-e<z<.88+e and s_open(z):return 'gloss'
  if i>=S+6 and ((.20+e<z<1.06+e) or(-1.50-e<z<-.92-e)):return 'glass'
  if i<1:return 'gloss'
  return 'paint'
 def s_open(z):return True
 def details(s,p,door):
  F=nose+e;R=tail-e
  for sd in(1,-1):
   # Headlamps: dark housing, a light blade and two square elements, wrapped round the corner.
   look=(-.55*sd,-.02,-1);c=(sd*.62,.655,F-.02)
   s.lay(p,'gloss',c,look,rect(.44,.125,skew=-.35*sd,taper=0),.004,10,3)
   s.lay(p,'head',(c[0],c[1]+.047,c[2]),look,rect(.42,.018,skew=-.3*sd),.009,10,1)
   for k in(-.085,.045):s.lay(p,'head',(c[0]+sd*k,c[1]-.008,c[2]-abs(k)*.3),look,rect(.075,.045,round=.012),.010,4,2)
   # Lower corner vents.
   s.lay(p,'gloss',(sd*.60,.36,F),(-.35*sd,0,-1),rect(.26,.115,skew=.3*sd),.004,6,2)
   s.lay(p,'chrome',(sd*.60,.292,F),(-.35*sd,0,-1),rect(.28,.012),.008,6,1)
   # Tail: lamp blade round the corner.
   s.lay(p,'gloss',(sd*.60,.80,R),(-.5*sd,0,1),rect(.42,.105,skew=.2*sd),.004,10,3)
   s.lay(p,'tail',(sd*.60,.812,R),(-.5*sd,0,1),rect(.41,.034,skew=.2*sd),.010,10,1)
   s.lay(p,'tail',(sd*.64,.772,R),(-.5*sd,0,1),rect(.22,.014),.010,6,1)
   s.lay(p,'amber',(sd*.52,.772,R),(-.4*sd,0,1),rect(.09,.014),.010,3,1)
   # Side: shut lines, sill blade, waist chrome, handles, side repeater.
   lines=[(.98+e,.30,.90),(-.02+e if E else -.05,.26,.93)]+([(-.02-e,.26,.93),] if E else [])
   for z,a,b in lines:s.lay(p,'black',(sd*.95,(a+b)/2,z),(-sd,0,0),rect(.008,b-a),.004,1,8)
   z=-1.03-e;s.lay(p,'black',(sd*.95,.80,z),(-sd,0,0),rect(.008,.30,skew=0),.004,1,4)
   s.lay(p,'black',(sd*.95,.262,(.98-1.02)/2),(-sd,0,0),rect(1.98+E,.007),.004,14,1)
   s.lay(p,'chrome',(sd*.95,.238,.05),(-sd,0,0),rect(2.05+E,.014),.007,16,1)
   for z0,z1,q in([(-1.43-e,-1.03-e,p),(-1.02-e,-.05-e,door if sd==1 else p),(-.04-e,.90+e,p)]):
    n=max(3,int((z1-z0)/.16));s.lay(q,'chrome',(sd*.9,s.belt((z0+z1)/2)+.012,(z0+z1)/2),(-sd,-.05,0),lambda u,v,z0=z0,z1=z1,sd=sd:(-sd*(u-.5)*(z1-z0),(v-.5)*.017+s.belt(z0+u*(z1-z0))-s.belt((z0+z1)/2)),.007,n,1)
   # Pillars between the side windows.
   for z in([-.045] if not E else [-.045-e,-.045+e]+[-e+E*k/4 for k in(1,2,3)]):s.lay(p,'gloss',(sd*.8,1.16,z),(-sd,-.15,0),rect(.062 if abs(z)>e-.1 else .035,.36,skew=0),.004,1,6)
   for z,q in((.16+e,p),(-.86-e,door if sd==1 else p)):
    s.lay(q,'black',(sd*.95,.80,z),(-sd,0,0),rect(.20,.034,round=.017),.003,6,2);s.lay(q,'chrome',(sd*.95,.803,z),(-sd,0,0),rect(.185,.018,round=.009),.014,6,2)
   s.lay(p,'amber',(sd*.95,.60,2.02+e),(-sd,0,0),rect(.07,.012),.006,2,1)
   # Mirrors.
   m=(sd*1.03,.985,.80+e);p.box(*m,.17,.115,.095,'paint',.042);p.box(m[0],m[1]-.045,m[2]+.005,.16,.018,.09,'gloss',.008)
   p.add([(m[0]-.066,m[1]-.040,m[2]-.049),(m[0]+.066,m[1]-.040,m[2]-.049),(m[0]+.066,m[1]+.040,m[2]-.049),(m[0]-.066,m[1]+.040,m[2]-.049)],[(3,2,1,0)],'chrome')
   p.tube((sd*.90,.945,.86+e),(sd*.97,.965,.82+e),.020,'gloss',8)
   # Slim exhaust outlets set into the lower rear panel.
   s.lay(p,'chrome',(sd*.40,.362,R-.1),(0,0,1),rect(.19,.050,round=.024),.009,10,2);s.lay(p,'black',(sd*.40,.362,R-.1),(0,0,1),rect(.165,.030,round=.014),.013,10,2)
  # Grille: a wide low mouth with fine upright bars in a bright frame. Not any real maker's.
  g=(0,.545,F+.1);s.lay(p,'chrome',g,(0,0,-1),rect(.80,.185,round=.05),.004,14,4);s.lay(p,'black',g,(0,0,-1),rect(.772,.160,round=.042),.008,14,4)
  for k in range(17):s.lay(p,'chrome',((k-8)*.043,g[1],g[2]),(0,0,-1),rect(.010,.150),.014,1,4)
  s.lay(p,'gloss',(0,.335,F+.1),(0,0,-1),rect(.72,.085,round=.03),.005,12,2);s.lay(p,'plate',(0,.415,F+.1),(0,0,-1),rect(.50,.075,round=.006),.014,6,1)
  # Bonnet: shut line, two soft lines, washer slot under the screen.
  for sd in(1,-1):s.lay(p,'black',(sd*.70,1.2,1.78+e),(0,-1,0),lambda u,v,sd=sd:(sd*(-.03*u)+(v-.5)*.007,(u-.5)*1.00),.004,1,12,up=(0,0,1)) if False else None
  s.lay(p,'black',(0,1.2,1.235+e),(0,-1,0),lambda u,v:((u-.5)*1.36,(v-.5)*.05-.10*(2*u-1)**2),.004,14,1,up=(0,0,1))
  for sd in(1,-1):
   a=[];z0=1.16+e
   for k in range(2):pass
   s.lay(p,'black',(sd*.32,1.4,1.10+e),(0,-1,0),lambda u,v:((u-.5)*.60,(v-.5)*.014+(u-.5)*.06),.008,8,1,up=(0,0,1))
  # Boot: shut line, light bar, plate, lower diffuser.
  s.lay(p,'tail',(0,.812,R-.1),(0,0,1),rect(.92,.016),.008,14,1);s.lay(p,'plate',(0,.62,R-.1),(0,0,1),rect(.50,.105,round=.006),.008,6,1)
  s.lay(p,'gloss',(0,.362,R-.1),(0,0,1),rect(1.12,.078,round=.03),.004,16,2);s.lay(p,'chrome',(0,.414,R-.1),(0,0,1),rect(1.06,.008),.008,16,1)
  s.lay(p,'black',(0,.52,R-.1),(0,0,1),rect(1.20,.006),.004,14,1)
  # Sunroof glass and a little aerial fin.
  s.lay(p,'glass',(0,2,-.12-e*.0),(0,-1,0),rect(.86,.62 if not E else .55,round=.05),.005,8,3,up=(0,0,1)) if not E else [s.lay(p,'glass',(0,2,z),(0,-1,0),rect(.80,.70,round=.05),.005,8,3,up=(0,0,1)) for z in(-1.05,1.05)]
  y=s.top(-.80-e)-.012;p.add([(-.022,y,-.89-e),(.022,y,-.89-e),(0,y+.012,-.70-e),(0,y+.062,-.885-e)],[(0,1,3),(1,2,3),(2,0,3)],'paint')
  cabin(p,s,dz0,dz1,.24)
  if E:
   # The stretch: a slim light line along the flank and a second waist line.
   for sd in(1,-1):s.lay(p,'cabin',(sd*.95,.232+.045,0),(-sd,0,0),rect(E-.1,.010),.007,14,1)
 return dict(belt=belt,top=top,width=width,sill=sill,stations=st,crown=crown,lean=.50,barrel=.016,half=.945,
  axles=[(fa+e,.392,.345),(ra-e,.392,.345)],ends=[(1,nose+e,.75,.13),(-1,tail-e,.60,.09)],nose=lambda t:.085*sin(pi*min(1,t*1.02))**.7*(1-.25*t),tail=lambda t:.07*sin(pi*t)**.7,
  door=(dz0,dz1,1,S+4),hinge=True,doorname='DoorPassenger',paint=paint,details=details,tyre=.345,tread=.245,track=.815)
def cabin(p,s,z0,z1,floor,seat=True):
 """What shows when the passenger door is open: a lining that follows the roof, a seat, a lit step."""
 a,b=z0-.40,z1+.10;rows=[]
 for k in range(7):
  z=a+(b-a)*k/6;xr,yr,x0,y0=s.rail(z);w=x0-.09;rows.append([(-w,floor,z),(-w,y0-.03,z),(-xr+.07,yr-.05,z),(0,s.top(z)-.055,z),(xr-.05,yr-.045,z)])
 p.grid(rows,'liner')
 for r,flip in((rows[0],False),(rows[-1],True)):
  z=r[0][2];w=s.rail(z)[2]-.03;v=r+[(w,s.belt(z)-.02,z),(w,floor,z)];f=tuple(range(len(v)));p.add(v,[f[::-1] if flip else f],'liner')
 w=s.c['half']-.05;p.add([(-w,floor,a),(w,floor,a),(w,floor,b),(-w,floor,b)],[(3,2,1,0)],'liner')
 if seat:
  p.box(0,floor+.24,z0+.24,1.34,.22,.56,'leather',.07);p.box(0,floor+.60,z0-.06,1.34,.60,.18,'leather',.07)
  for x in(-.38,.38):p.box(x,floor+.96,z0-.07,.26,.15,.09,'leather',.04)
 p.box(0,floor+.012,(a+b)/2+.2,w*1.6,.02,.5,'trim');p.box(w-.02,floor+.05,(z0+z1)/2,.012,.012,(z1-z0)*.7,'cabin');p.box(0,s.top((z0+z1)/2)-.065,(z0+z1)/2,.5,.012,.10,'cabin')

# ---------- the minibus ----------
def minibus():
 nose,tail=2.98,-2.98;fa,ra=2.02,-1.86
 belt=[(-2.98,1.30),(-1,1.30),(1.2,1.29),(2.0,1.255),(2.6,1.13),(2.98,.98)]
 top=[(-2.98,2.50),(-2.90,2.57),(-2.7,2.60),(0,2.63),(1.0,2.60),(1.35,2.53),(1.62,2.36),(2.0,1.93),(2.32,1.53),(2.50,1.345),(2.74,1.235),(2.92,1.115),(2.98,1.03)]
 width=[(-2.98,.88),(-2.965,.93),(-2.93,.97),(-2.85,.998),(-2.4,1.010),(1.6,1.010),(2.2,.985),(2.6,.93),(2.80,.86),(2.90,.79),(2.96,.70),(2.98,.62)]
 sill=[(-2.98,.36),(-2.4,.30),(2.4,.27),(2.98,.27)]
 zs=[-2.98,-2.972,-2.95,-2.90,-2.82,-2.70,-2.50,-2.3,-1.35,-1.0,-.65,-.3,.05,.30,.55,.80,1.05,1.32,1.48,1.62,1.75,1.88,2.0,2.10,2.20,2.32,2.42,2.50,2.60,2.70,2.78,2.85,2.90,2.94,2.968,2.98]
 S=len(Shell.SIDE);g0,g1=S+1,S+3;d0,d1=.30,1.32
 crown=lambda z:.085+.05*(smoothstep(1.3,1.7,z)-smoothstep(2.2,2.5,z))
 def paint(i,z,side):
  if g0-1<=i<=g1 and -2.70<z<2.12:return 'glass' if g0<=i<g1 else 'gloss'
  if i>=S+6 and 1.52<z<2.44:return 'glass'
  if i<1:return 'trim'
  return 'paint'
 def details(s,p,door):
  F,R=nose,tail
  for sd in(1,-1):
   look=(-.6*sd,-.10,-1);c=(sd*.70,.90,F-.05)
   s.lay(p,'gloss',c,look,rect(.42,.21,skew=-.45*sd),.004,10,4);s.lay(p,'head',(c[0],c[1]+.075,c[2]),look,rect(.40,.022,skew=-.3*sd),.010,10,1)
   for k in(-.08,.06):s.lay(p,'head',(c[0]+sd*k,c[1]-.015,c[2]-abs(k)*.4),look,rect(.085,.075,round=.02),.011,4,3)
   s.lay(p,'amber',(c[0]+sd*.02,c[1]-.082,c[2]),look,rect(.26,.014),.010,6,1)
   s.lay(p,'black',(sd*.66,.43,F),(-.35*sd,0,-1),rect(.24,.13,round=.03),.004,6,2);s.lay(p,'head',(sd*.66,.43,F),(-.35*sd,0,-1),rect(.09,.05,round=.02),.010,4,2)
   # Rear: tall lamps in the corners.
   s.lay(p,'gloss',(sd*.90,1.12,R),(-.45*sd,0,1),rect(.13,.62,round=.03),.004,4,8)
   for y,h,m in((1.29,.20,'tail'),(1.06,.14,'tail'),(.92,.07,'amber')):s.lay(p,m,(sd*.90,y,R),(-.45*sd,0,1),rect(.085,h,round=.02),.010,3,3)
   # Side: window divisions, shut lines, sliding rail, low trim, handles.
   for z in(-2.0,-1.22,-.44):s.lay(p,'black',(sd*.98,1.90,z),(-sd,-.05,0),rect(.026,.98),.004,1,8)
   for z in((d0-.012,d1+.012) if sd>0 else(d0,d1)):s.lay(p,'black',(sd*.98,1.88,z),(-sd,-.05,0),rect(.030,1.0),.0045,1,8)
   for z,a,b in((1.335,.36,1.30),(2.40,.62,1.12))+(((.288,.36,1.30),) if sd>0 else()):s.lay(p,'black',(sd,(a+b)/2,z),(-sd,0,0),rect(.009,b-a),.004,1,8)
   s.lay(p,'black',(sd,1.235,-1.05),(-sd,0,0),rect(2.55,.022),.005,16,1)
   s.lay(p,'chrome',(sd,.385,.06),(-sd,0,0),rect(2.86,.016),.008,16,1)
   for z0,z1,q in((-2.70,d0-.01,p),(d0,d1,door if sd==1 else p),(d1+.01,2.10,p)):s.lay(q,'chrome',(sd,1.312,(z0+z1)/2),(-sd,-.05,0),lambda u,v,z0=z0,z1=z1,sd=sd:(-sd*(u-.5)*(z1-z0),(v-.5)*.018+s.belt(z0+u*(z1-z0))-s.belt((z0+z1)/2)+.0),.007,max(4,int((z1-z0)/.2)),1)
   for z,q in((1.52,p),(1.16,door if sd==1 else p)):s.lay(q,'black',(sd,1.10,z),(-sd,0,0),rect(.20,.05,round=.02),.003,5,2);s.lay(q,'chrome',(sd,1.105,z),(-sd,0,0),rect(.17,.022,round=.01),.016,5,2)
   s.lay(p,'amber',(sd,.70,2.52),(-sd,0,0),rect(.07,.016),.006,2,1)
   # Tall mirrors on arms.
   m=(sd*1.19,1.50,1.98);p.box(*m,.17,.34,.13,'gloss',.05);p.add([(m[0]-.062,m[1]-.13,m[2]-.067),(m[0]+.062,m[1]-.13,m[2]-.067),(m[0]+.062,m[1]+.13,m[2]-.067),(m[0]-.062,m[1]+.13,m[2]-.067)],[(3,2,1,0)],'chrome')
   for y in(1.40,1.58):p.tube((sd*.96,y-.04,2.03),(sd*1.13,y,1.98),.017,'gloss',8)
   # Roof bars tidy the long roof.
   p.box(sd*.70,2.60,-.75,.035,.035,3.1,'gloss',.012)
   for z in(-2.2,-.75,.7):p.box(sd*.70,2.565,z,.03,.05,.09,'gloss',.008)
  g=(0,.80,F+.1);s.lay(p,'chrome',g,(0,0,-1),rect(.82,.17,round=.05),.004,14,3);s.lay(p,'black',g,(0,0,-1),rect(.79,.145,round=.045),.008,14,3)
  for k in range(4):s.lay(p,'chrome',(0,g[1]-.048+k*.032,g[2]),(0,0,-1),rect(.75,.008),.014,12,1)
  s.lay(p,'black',(0,.47,F+.1),(0,0,-1),rect(.86,.13,round=.04),.004,14,2);s.lay(p,'plate',(0,.585,F+.1),(0,0,-1),rect(.50,.085,round=.006),.012,6,1)
  # Two back doors with their own dark windows, plate, bumper and step.
  for x in(-.42,.42):s.lay(p,'glass',(x,1.93,R-.1),(0,0,1),rect(.70,.72,round=.05),.005,6,6)
  s.lay(p,'black',(0,1.45,R-.1),(0,0,1),rect(.010,1.95),.004,1,14);s.lay(p,'black',(0,.535,R-.1),(0,0,1),rect(1.72,.008),.004,14,1)
  s.lay(p,'plate',(.34,.80,R-.1),(0,0,1),rect(.50,.105,round=.006),.008,5,1);s.lay(p,'chrome',(-.10,1.10,R-.1),(0,0,1),rect(.06,.17,round=.02),.014,2,4)
  p.box(0,.43,R-.045,1.66,.13,.15,'trim',.05);p.box(0,.497,R-.06,1.0,.012,.12,'chrome',.004);s.lay(p,'tail',(0,2.47,R-.1),(0,0,1),rect(.36,.022),.010,6,1)
  for sd in(1,-1):s.lay(p,'black',(sd*.38,3,2.33),(0,-1,0),lambda u,v:((u-.5)*.66,(v-.5)*.020+(u-.5)*.16),.010,8,1,up=(0,0,1))
  s.lay(p,'black',(0,3,2.485),(0,-1,0),lambda u,v:((u-.5)*1.5,(v-.5)*.05-.12*(2*u-1)**2),.004,14,1,up=(0,0,1))
  # Low roof pod for the air conditioning.
  p.box(0,2.655,-.7,1.05,.10,1.5,'gloss',.045)
  for k in range(5):p.box(0,2.708,-1.2+k*.09,.8,.008,.04,'trim')
  cabin(p,s,d0,d1,.42,False)
  for z in(-.25,):
   for x in(-.55,.02):p.box(x,.79,z+.49,.48,.15,.48,'leather',.05);p.box(x,1.18,z+.25,.48,.74,.13,'leather',.05);p.box(x,1.62,z+.25,.27,.15,.09,'leather',.04);p.box(x,.57,z+.47,.36,.30,.38,'trim',.02)
  p.box(.86,.30,(d0+d1)/2,.20,.045,.80,'trim',.015);p.box(.965,.318,(d0+d1)/2,.012,.02,.74,'cabin')
 return dict(belt=belt,top=top,width=width,sill=sill,stations=zs,crown=crown,lean=.105,barrel=.012,flank=.55,half=1.01,
  axles=[(fa,.415,.365),(ra,.415,.365)],ends=[(1,nose,.8,.14),(-1,tail,.35,.035)],nose=lambda t:.09*sin(pi*min(1,t*1.02))**.7*(1-.3*t),tail=lambda t:.028*sin(pi*t)**.5,
  door=(d0,d1,1,S+4),hinge=False,doorname='DoorSlide',paint=paint,details=details,tyre=.365,tread=.235,track=.875,spokes=6,plain=True)

# ---------- litter ----------
def wobble(a,k):return sin(a*3+k)*.5+sin(a*5+k*2.3)*.3+sin(a*2-k)*.4
def cup(p,h=.128,r0=.031,r1=.046,crush=0,n=11):
 """A half-pint festival cup with a rolled lip, really hollow."""
 rows=[];lv=[(0,r0*.9),(0,r0),(.45,None),(.62,None),(1,r1),(1,r1+.003),(.985,r1+.003)]
 for t,r in lv:
  r=r if r is not None else r0+(r1-r0)*t;rows.append([(cos(2*pi*i/n)*r,t*h,sin(2*pi*i/n)*r) for i in range(n+1)])
 inside=[[(cos(2*pi*i/n)*(r0+(r1-r0)*t)*.96,t*h+.002,sin(2*pi*i/n)*(r0+(r1-r0)*t)*.96) for i in range(n+1)] for t in(.02,1)]
 def bend(q):
  if not crush:return q
  x,y,z=q;a=math.atan2(z,x);f=1-.55*crush*(y/h)*(.6+.4*sin(a*2+1));return(x*f*1.1,y*(1-.62*crush)+.010*wobble(a,1.2)*(y/h),z*(1+.30*crush*(y/h))+.012*sin(y*70))
 rows=[[bend(q) for q in r] for r in rows];inside=[[bend(q) for q in r] for r in inside]
 p.grid(rows,lambda i,j:'cupband' if i==2 else 'cup',flip=False);p.grid(inside,'cup',flip=True)
 p.add([bend((cos(2*pi*i/n)*r0*.9,.0,sin(2*pi*i/n)*r0*.9)) for i in range(n)],[tuple(range(n))],'cup');p.add([bend((cos(2*pi*i/n)*r0*.95,.004,sin(2*pi*i/n)*r0*.95)) for i in range(n)],[tuple(reversed(range(n)))],'cup')
def ground(p,q=0):
 """Drop the finished shape onto y=0 and centre it."""
 lo=min(v[1] for v in p.v);xs=[v[0] for v in p.v];zs=[v[2] for v in p.v];cx=(min(xs)+max(xs))/2;cz=(min(zs)+max(zs))/2;p.v=[(x-cx,y-lo+.001,z-cz) for x,y,z in p.v];return p
def lie(p,tilt):p.v=[(x*cos(tilt)+y*sin(tilt),-x*sin(tilt)+y*cos(tilt),z) for x,y,z in p.v];return p
def litter():
 out={}
 a=Part();cup(a);out['litter-cup']=ground(a)
 a=Part();cup(a);lie(a,pi/2+.115);out['litter-cup-tipped']=ground(a)
 a=Part();cup(a,crush=1);lie(a,.55);out['litter-cup-crushed']=ground(a)
 a=Part();n=16
 def ringv(r,y,w=0):return [(cos(2*pi*i/n)*r,y+(w if i%2 else 0),sin(2*pi*i/n)*r) for i in range(n+1)]
 a.grid([ringv(.072,.004),ringv(.082,.007),ringv(.112,.020,.003)],lambda i,j:'plate' if i<1 else 'rim',flip=True);a.add(ringv(.072,.004)[:n],[tuple(reversed(range(n)))],'plate');a.grid([ringv(.072,.0),ringv(.112,.017,.003)],'rim')
 a.add([(cos(2*pi*i/9)*(.030+.010*sin(i*2.2))+.014,.0055,sin(2*pi*i/9)*(.022+.008*cos(i*1.7))-.01) for i in range(9)],[tuple(reversed(range(9)))],'sauce');a.box(-.030,.011,.018,.028,.012,.020,'kraftin',.004)
 a.box(.01,.013,.030,.012,.003,.145,'wood');a.box(.01,.0135,-.052,.022,.003,.040,'wood');out['litter-plate']=ground(a)
 a=Part();w,d,h,fl=.060,.090,.038,.020
 base=[(-w,0,-d),(w,0,-d),(w,0,d),(-w,0,d)];lip=[(-w-fl,h,-d-fl),(w+fl,h,-d-fl),(w+fl,h*.85,d+fl),(-w-fl,h,d+fl)]
 a.add(base+lip,[(3,2,1,0)],'kraftin');a.add(base,[(0,1,2,3)],'kraft')
 for i in range(4):j=(i+1)%4;a.add([base[i],base[j],lip[j],lip[i]],[(0,1,2,3)],'kraftin');a.add([tuple(c*1.0 for c in base[i]),base[j],(lip[j][0]*1.03,lip[j][1]-.001,lip[j][2]*1.02),(lip[i][0]*1.03,lip[i][1]-.001,lip[i][2]*1.02)],[(3,2,1,0)],'kraft')
 for x,z,t,m in((-.02,-.03,.3,'chip'),(.02,.00,-.5,'chip'),(-.005,.045,1.0,'chip'),(.03,-.055,.1,'chip')):
  q=Part();q.box(0,.008,0,.012,.012,.062,m);a.add([(x+u*cos(t)+w2*sin(t),y+.002,z-u*sin(t)+w2*cos(t)) for u,y,w2 in q.v],q.f,q.c)
 a.add([(cos(2*pi*i/8)*.022-.022,.0025,sin(2*pi*i/8)*.030+.03) for i in range(8)],[tuple(reversed(range(8)))],'mustard');out['litter-tray']=ground(a)
 a=Part();a.lathe([(-.105,.0001),(-.105,.026),(-.098,.031),(-.045,.031),(.018,.031),(.050,.030),(.078,.014),(.090,.0125),(.090,.0155),(.106,.0155),(.106,.0001)],['pet','pet','pet','label','pet','pet','pet','cap','cap','cap'],10);out['litter-bottle']=ground(a)
 a=Part();a.lathe([(-.060,.0001),(-.057,.020),(-.060,.025),(-.052,.0325),(.048,.0325),(.057,.027),(.060,.026),(.056,.024),(.055,.0001)],['can','can','can','canred','can','can','can','can'],12)
 a.v=[(x+.010*math.exp(-(x/.02)**2)*(1 if z>0 else -.3),y*(1-.22*math.exp(-((x-.004)/.018)**2)*(1 if y>0 else .4)),z*(1-.10*math.exp(-(x/.02)**2))) for x,y,z in a.v];out['litter-can']=ground(a)
 a=Part();m=7;rows=[]
 for i in range(m):
  row=[]
  for j in range(m):
   u,v=i/(m-1)-.5,j/(m-1)-.5;c=abs(u)+abs(v);row.append((u*.125*(1-.22*sin(j*2.1)),.012+.016*sin(i*2.4+j*1.3)*(1-.4*c)+.013*sin(j*2.7-i),v*.120*(1-.20*cos(i*1.9))))
  rows.append(row)
 a.grid(rows,'paper');a.grid([[(x,y-.0015,z) for x,y,z in r] for r in rows],'paper',flip=True);out['litter-napkin']=ground(a)
 return out

# ---------- export, count, picture ----------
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
if PICTURES:PICTURES.mkdir(parents=True,exist_ok=True)
JOBS={'saloon':('festival-vip-saloon',lambda:saloon(),{}),'limo':('festival-vip-limo',lambda:saloon(3.6),{'paint':('e9ebec',.12,.20,None)}),'minibus':('festival-vip-minibus',minibus,{'paint':('0d0f13',.40,.20,None)})}
for key,(name,make,tint) in JOBS.items():
 if key not in ONLY:continue
 fresh();mat,uv=swatches('Coachwork',SWATCH|tint);root,s=car(make(),name,mat,uv);export(name)
 if PICTURES:
  L=s.st[-1][0];H=1.0 if key!='minibus' else 1.4;k=1.0 if key=='saloon' else 1.5 if key=='limo' else 1.35
  picture(name,[('front',(4.6*k,1.9,L+3.6*k),(0,H*.62,L*.10),42),('rear',(-4.8*k,2.3,-L-3.4*k),(0,H*.62,-L*.10),42),('side',(9*k,1.25,0),(0,H*.70,0),46),('nose',(1.6,1.15,L+2.6),(.1,H*.62,L-.4),40)])
  d=next(o for o in bpy.data.objects if o.name.startswith('Door'))
  if key=='minibus':d.location.x+=.08;d.location.y+=1.02
  else:d.rotation_euler[2]=-1.12
  z=d.location;picture(name,[('door',(4.4,1.7,-z.y+2.2),(.5,.85 if key!='minibus' else 1.2,-z.y-.4),44)])
if 'litter' in ONLY:
 fresh();mat,uv=swatches('Litter',LITTER);root=empty('festival-litter')
 for i,(n,p) in enumerate(litter().items()):o=obj(p,n,mat,uv,root,smooth=42);print('LITTER',n,sum(len(f)-2 for f in p.f))
 export('festival-litter')
 if PICTURES:
  for i,o in enumerate(o for o in bpy.data.objects if o.type=='MESH'):o.location=(((i%4)-1.5)*.30,(.17 if i<4 else -.17),0)
  picture('litter',[('all',(.25,.75,1.0),(0,.03,0),50),('low',(.1,.22,.85),(0,.05,0),50)])
