"""Rubbish round kit: a rear-loading dustbin lorry, the big four-wheeled bin that hooks on its lift,
and black refuse bags.
Run: blender -b -t 3 --python-exit-code 1 -P scripts/bake-refuse-kit.py [-- lorry bin bags] [--pictures DIR]
Original designs for the game: no real make, council, company, badge or serial number is copied.
Shares its mesh, colour strip, export and picture helpers with bake-festival-life.py.

glTF space: x to the item's left (the kerb side in the UK), y up, z forward. 1 unit = 1 metre, ground at y=0.
Everything on a model shares one material with a tiny colour strip, so a node is one draw.

LORRY  origin on the ground under the middle of the lorry; 2.5 m wide, about 3.4 m high.
 Chassis, cab and load body never move. Moving parts, all turning about x unless it says otherwise:
  Steer_* (y) > Wheel_*   front pair, drive pair, rear-steer pair
  Tailgate                hinge at the top of the body, + swings it up and open
   LiftArms               + tips the bin into the hopper
    LiftComb (slides y)   hooks under the bin's front lip
     BinSocket            a hooked bin's origin sits here, facing the same way as the lorry
   PackerCarriage (slides along PACK_DIR) > PackerBlade   + swings the blade out over the rubbish
   LiftLever              the lever a crew member works; LeverPoint is where they stand
   HopperLoad             bags lying in the hopper
  TailgateRam_L/R, Tailgate > TailgateRod_L/R   turn to keep pointing at each other
BIN    origin on the ground under the middle; hook lip on the front (+z), lid hinge at the back.
 Lid (- opens), Castor_* (y) > CastorWheel_* (x), Fill_1..3 (show one, or none)
BAGS   one file of separate pieces: bag-roll, bag-flat, bag-liner, bin-rubbish, bag-open, bag-full, bag-pile.
"""
import bmesh, bpy, json, math, random, sys, types
from pathlib import Path
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
HERE=Path(__file__).resolve();ROOT=HERE.parent.parent
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
ONLY=[a for a in ARGS if a in('lorry','bin','bags')] or ['lorry','bin','bags']
# The shared helpers: everything in the festival life script above the line where it starts baking.
_text=(HERE.parent/'bake-festival-life.py').read_text();_cut='if PICTURES:PICTURES.mkdir'
assert _text.count(_cut)==1,'bake-festival-life.py changed: find where its helpers end'
F=types.ModuleType('festival_life');F.__file__=str(HERE.parent/'bake-festival-life.py');exec(compile(_text.split(_cut)[0],F.__file__,'exec'),F.__dict__)
F.OUT=ROOT/'public/assets/cleaning-kit/models';PICTURES=F.PICTURES
if PICTURES:PICTURES.mkdir(parents=True,exist_ok=True)
Part,obj,empty,rect=F.Part,F.obj,F.empty,F.rect
pi,sin,cos,sqrt=math.pi,math.sin,math.cos,math.sqrt

# name: colour, metal, roughness, glow
SWATCH={
 'cream':('e9e5d8',.05,.34,None),'teal':('0f5c60',.15,.30,None),'orange':('ee8a1d',.05,.36,None),'glass':('0b1117',.35,.07,None),'gloss':('0d0f12',.10,.20,None),
 'trim':('1b1e22',.05,.62,None),'chassis':('24282d',.35,.55,None),'steel':('8b949a',.75,.38,None),'worn':('6a6d6b',.60,.58,None),'alloy':('aeb5bb',.75,.34,None),
 'tyre':('131416',0,.90,None),'rubber':('191a1c',0,.85,None),'chrome':('d6dbe0',.95,.14,None),'head':('f4f8ff',.05,.18,'eef4ff'),'tail':('b01420',.05,.24,'c01220'),
 'amber':('f09a22',.05,.28,'c46a08'),'white':('f3f3ee',0,.45,None),'red':('c4202a',0,.42,None),'yellow':('f6c818',0,.42,None),'hook':('f6c818',.10,.42,None),
 'green':('2c7a4c',0,.52,None),'lidgreen':('23663f',0,.48,None),'ribgreen':('256b43',0,.55,None),'galv':('a3abad',.75,.44,None),'black':('060708',0,.92,None),
 'inside':('1c5233',0,.66,None),'bag':('121317',0,.34,None),'bagfold':('1d1f24',0,.42,None),'bagin':('0a0b0d',0,.55,None),'card':('b08a5c',0,.88,None),'core':('cdb48c',0,.88,None),
 'cup':('eef1ee',0,.42,None),'cupband':('d8432f',0,.5,None),'kraft':('b98d57',0,.85,None),'paper':('f7f5ef',0,.9,None),'can':('3f9a72',.35,.35,None),'pet':('9fc6cf',.05,.2,None),'go':('2f9e4f',0,.4,None),
}

# ---------- solids ----------
def closed(part,v,f,c):
 """Add a closed shape, turning every face outwards."""
 bm=bmesh.new();vs=[bm.verts.new(p) for p in v];lay=bm.faces.layers.int.new('c');names=[c]*len(f) if isinstance(c,str) else c;keys=sorted(set(names))
 for q,n in zip(f,names):
  if len(set(q))<3:continue
  bf=bm.faces.new([vs[i] for i in q]);bf[lay]=keys.index(n)
 bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.verts.index_update()
 part.add([tuple(x.co) for x in bm.verts],[tuple(x.index for x in bf.verts) for bf in bm.faces],[keys[bf[lay]] for bf in bm.faces]);bm.free()
def rings(part,rows,c,caps=(True,True),capc=None):
 """Closed loops of points joined into a solid. c a name or f(row,column)."""
 m=len(rows[0]);v=[p for r in rows for p in r];f=[];cs=[]
 for i in range(len(rows)-1):
  for j in range(m):k=(j+1)%m;f.append((i*m+j,i*m+k,(i+1)*m+k,(i+1)*m+j));cs.append(c if isinstance(c,str) else c(i,j))
 base=c if isinstance(c,str) else c(0,0)
 one,two=capc if isinstance(capc,tuple) else (capc or base,)*2
 if caps[0]:f.append(tuple(range(m)));cs.append(one)
 if caps[1]:f.append(tuple(range((len(rows)-1)*m,len(rows)*m)));cs.append(two)
 closed(part,v,f,cs)
def inset(poly,d):
 """Move every edge of a 2D outline inwards by d."""
 n=len(poly);area=sum(poly[i][0]*poly[(i+1)%n][1]-poly[(i+1)%n][0]*poly[i][1] for i in range(n));s=1 if area>0 else -1;out=[]
 for i in range(n):
  a,b,c=Vector(poly[i-1]),Vector(poly[i]),Vector(poly[(i+1)%n]);e,g=(b-a).normalized(),(c-b).normalized();n1,n2=Vector((-e.y,e.x))*s,Vector((-g.y,g.x))*s
  m=n1+n2;out.append(tuple(b+m*(2*d/max(.7,m.dot(m)))))
 return out
def prism(part,poly,x0,x1,c,b=.0,cap=None):
 """A side outline [(z,y)...] given thickness from x0 to x1, with b of chamfer round both faces."""
 row=lambda p,x:[(x,y,z) for z,y in p]
 if b:q=inset(poly,b);rows=[row(q,x0),row(poly,x0+b),row(poly,x1-b),row(q,x1)]
 else:rows=[row(poly,x0),row(poly,x1)]
 rings(part,rows,c,capc=cap)
def rrect(w,d,r,y,n=4,z=0):
 """A rounded rectangle in plan, as one loop."""
 out=[]
 for sx,sz,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
  for k in range(n+1):a=math.radians(a0+90*k/n);out.append((sx*(w/2-r)+r*cos(a),y,z+sz*(d/2-r)+r*sin(a)))
 return out
def arc(cz,cy,r,a0,a1,n):return [(cz+r*cos(math.radians(a0+(a1-a0)*k/n)),cy+r*sin(math.radians(a0+(a1-a0)*k/n))) for k in range(n+1)]
def lathe(p,prof,c,n=28):
 q=Part();q.lathe(prof,c,n);p.add(q.v,q.f,q.c)
class Skin:
 """Something to lay thin panels on."""
 def __init__(s,*parts):
  v=[];f=[]
  for p in parts:n=len(v);v+=[Vector(q) for q in p.v];f+=[tuple(n+i for i in q) for q in p.f]
  s.skin=BVHTree.FromPolygons(v,f)
 def lay(s,*a,**k):F.Shell.lay(s,*a,**k)
def letters(part,text,size,place,c,align='CENTER'):
 """Flat lettering; place(u,v) turns text space into a point."""
 cu=bpy.data.curves.new('t','FONT');cu.body=text;cu.size=size;cu.align_x=align;cu.align_y='CENTER';cu.resolution_u=3;cu.offset=size*.012;o=bpy.data.objects.new('t',cu);bpy.context.collection.objects.link(o);bpy.context.view_layer.update()
 me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();bm=bmesh.new();bm.from_mesh(me);bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5);bmesh.ops.triangulate(bm,faces=bm.faces);bm.verts.index_update()
 v=[place(q.co.x,q.co.y) for q in bm.verts];f=[tuple(q.index for q in t.verts) for t in bm.faces];want=(Vector(place(1,0))-Vector(place(0,0))).cross(Vector(place(0,1))-Vector(place(0,0)));out=[]
 for t in f:a,b,d=(Vector(v[i]) for i in t);out.append(t if (b-a).cross(d-a).dot(want)>0 else t[::-1])
 part.add(v,out,c);bm.free();bpy.data.objects.remove(o)
def rod(p,a,b,r,c,n=8,r2=None):
 q=Part();q.tube(a,b,r,c,n,r2);closed(p,q.v,q.f,q.c)
def box(p,x,y,z,w,h,d,c,b=.0):
 """Chamfered box."""
 if b<=0:return closed(p,[(x+a*w/2,y+e*h/2,z+g*d/2) for a in(-1,1) for e in(-1,1) for g in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],c)
 b=min(b,w/2.1,h/2.1,d/2.1);o=lambda W,D,k,yy:[(x+sx*(W/2-(k if i else 0)),yy,z+sz*(D/2-(0 if i else k))) for sx,sz,i in((1,1,0),(1,1,1),(-1,1,1),(-1,1,0),(-1,-1,0),(-1,-1,1),(1,-1,1),(1,-1,0))]
 rings(p,[o(w-2*b,d-2*b,b*.5,y-h/2),o(w,d,b,y-h/2+b),o(w,d,b,y+h/2-b),o(w-2*b,d-2*b,b*.5,y+h/2)],c)

# ---------- black bags ----------
def bag(p,h=.60,r=.27,seed=1,n=14,lean=0,tied=True,at=(0,0,0),turn=0,squash=1,full=True):
 """A full refuse bag: a slumped, creased sack, gathered to a neck with a knot and two ears."""
 q=random.Random(seed);ph=[q.random()*6.3 for _ in range(6)];cy=lambda y:Vector((lean*(y/h)**1.4,y*squash,lean*.4*(y/h)))
 prof=[(0,.62),(.035,.90),(.16,1.04),(.34,1.03),(.52,.92),(.68,.71),(.80,.45),(.88,.25),(.94,.12)] if full else [(0,.80),(.03,.93),(.18,1.0),(.38,1.02),(.60,.98),(.78,.95),(.88,.93)]
 # Pleats: sharp little folds that run down from the neck and fade out over the belly.
 pleat=[q.random()*.7+.5 for _ in range(n)];rows=[]
 for k,(t,s) in enumerate(prof):
  row=[]
  for i in range(n):
   a=2*pi*i/n;lump=.050*sin(2*a+ph[0]+t*3)+.040*sin(3*a+ph[1]-t*5)+.040*sin(5*a+ph[2]+t*9)*(.4+t);crease=(1 if i%2 else -1)*pleat[i]*((.018+.16*max(0,t-.30)) if full else (.020+.030*t))
   rr=r*s*(1+lump+crease);c=cy(h*t);row.append((c.x+cos(a)*rr,c.y+(.012*sin(4*a+ph[3]) if 0<k<len(prof)-1 else 0),c.z+sin(a)*rr))
  rows.append(row)
 g=Part()
 if tied:
  # The knot is a tight collar, and above it the gathered top flares out in a floppy frill.
  m=10 if n<14 else 14;c=cy(h*.96);turned=lambda rr,y,w=0,dx=0:[(c.x+dx+cos(2*pi*i/m)*rr*(1+w*(1 if i%2 else -1)),c.y+y+w*.030*sin(i*2.5+ph[4]),c.z+sin(2*pi*i/m)*rr*(1+w*(1 if i%2 else -1))) for i in range(m)]
  rings(g,rows,'bag');rings(g,[turned(.020,-.012),turned(.034,0),turned(.036,.014),turned(.018,.026)],'bagfold')
  rings(g,[turned(.014,.020),turned(.032,.050,.14,.006),turned(.058,.092,.17,.020),turned(.054,.094,.17,.020),turned(.022,.055,.14,.006)],lambda i,j:'bagin' if i>2 else 'bagfold')
 else:
  # Neck still open: the plastic stands up in soft pleats and turns out at the lip.
  for t,s in((.955,.95),(1.0,1.03)):
   c=cy(h*t);rows.append([(c.x+cos(2*pi*i/n)*r*s*(1+.045*pleat[i]*(1 if i%2 else -1)),c.y+.014*sin(3*2*pi*i/n+ph[4]),c.z+sin(2*pi*i/n)*r*s*(1+.045*pleat[i]*(1 if i%2 else -1))) for i in range(n)])
  inner=[[(c[0]*.97,c[1]-.003,c[2]*.97) for c in rows[k]] for k in(-1,-2,-3)];rings(g,rows+inner,lambda i,j:'bagin' if i>=len(rows)-1 else 'bag')
 low=min(v[1] for v in g.v);ca,sa=cos(turn),sin(turn);p.add([(at[0]+x*ca+z*sa,at[1]+y-low,at[2]-x*sa+z*ca) for x,y,z in g.v],g.f,g.c)
def tumble(p,at,ax,seed,h=.56,r=.25,n=11,turn=0):
 """A tied bag lying over at an angle."""
 g=Part();bag(g,h,r,seed,n);m=Matrix.Rotation(turn,3,'Y')@Matrix.Rotation(ax,3,'X');v=[m@Vector((x,y-h*.45,z)) for x,y,z in g.v];p.add([tuple(q+Vector(at)) for q in v],g.f,g.c)
def scraps(p,cx,cz,r,y,seed,count,dome=.05):
 """Cups, cans, trays and paper sitting on top of a bin."""
 q=random.Random(seed);n=12;rowsr=[r*.99,r*.72,r*.38]
 # The heap underneath is dark and lumpy, so gaps between things read as more rubbish.
 pts=[[(cx+cos(2*pi*i/n)*rr,y+dome*(1-(rr/r)**2)+.014*sin(i*2.6+rr*40),cz+sin(2*pi*i/n)*rr) for i in range(n+1)] for rr in rowsr];g=Part();g.grid(pts,'bagin',flip=True)
 top=(cx,y+dome,cz);g.add(pts[-1][:n]+[top],[(i+1 if i+1<n else 0,i,n) for i in range(n)],'bagin');p.add(g.v,g.f,g.c)
 for k in range(count):
  a=k*2.4+q.random();rr=r*.80*sqrt((k+.5)/count);x,z=cx+cos(a)*rr,cz+sin(a)*rr;yy=y+dome*(1-(rr/r)**2)+.018;kind=('cup','can','kraft','paper','cup','pet')[k%6];d=Vector((q.random()-.5,q.random()*.7,q.random()-.5)).normalized();o=Vector((x,yy,z))
  if kind=='cup':
   g=Part();g.tube(o-d*.045,o+d*.0,.029,'cup',8,.036);g.tube(o,o+d*.045,.036,'cupband' if k%4 else 'cup',8,.043);p.add(g.v,g.f,g.c)
  elif kind=='can':g=Part();g.tube(o-d*.055,o+d*.055,.031,'can',8);p.add(g.v,g.f,g.c)
  elif kind=='pet':g=Part();g.tube(o-d*.08,o+d*.05,.030,'pet',8);g.tube(o+d*.05,o+d*.10,.030,'pet',8,.012);p.add(g.v,g.f,g.c)
  else:
   w,e=(.075,.055) if kind=='kraft' else (.060,.055);t=q.random()*3;u=Vector((cos(t),.35*(q.random()-.5),sin(t)));s=Vector((-sin(t),.4*(q.random()-.5),cos(t)))
   closed(p,[tuple(o+u*a*w+s*b*e+Vector((0,c*.010+.012*a*b,0))) for a in(-1,1) for b in(-1,1) for c in(0,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],kind)
def bags():
 out={}
 # A new roll: tight spiral end, a loose tail, card core.
 a=Part();n=18;L=.38;rr=.048
 prof=[(-L/2,.018),(-L/2,rr-.004),(-L/2+.006,rr),(L/2-.006,rr),(L/2,rr-.004),(L/2,.018)];g=Part();g.lathe(prof,['bagfold','bag','bag','bag','bagfold'],n);closed(a,g.v+[],g.f+[tuple(range(n)),tuple(range(5*n,6*n))],g.c+['core','core'])
 for s in(1,-1):
  for k in(.026,.036):a.grid([[(s*(L/2+.0008),cos(2*pi*i/14)*(k+w),sin(2*pi*i/14)*(k+w)) for i in range(15)] for w in(0,.0028)],'bagin',flip=s<0)
 a.v=[(x,y+rr,z) for x,y,z in a.v];tail=[[(x,.004+.0006*((i+j)%2)+0,z) for x in(-L/2,-L/6,L/6,L/2)] for i,(z,j) in enumerate(((.010,0),(.075,1),(.15,2)))];g=Part();g.grid(tail,'bag',flip=False);low=[(x,y-.003,z) for x,y,z in g.v];m=len(g.v);per=[0,1,2,3,7,11,10,9,8,4];closed(a,g.v+low,g.f+[tuple(i+m for i in f) for f in g.f]+[(per[i],per[(i+1)%10],per[(i+1)%10]+m,per[i]+m) for i in range(10)],'bag');out['bag-roll']=a
 # One new bag, torn off and laid flat: soft fold lines along it, a sealed seam, an open mouth.
 a=Part();W,H=.72,.95;c,r=9,8;row=lambda dy,s:[[(W*(j/(c-1)-.5)*(1+.012*sin(i*2.1)),dy+s*(.004+.009*abs(sin(j*pi/2))+.006*sin(i*1.7+j)*(1 if s>0 else 0)+(.016*(i/(r-1))**4*(1-(2*j/(c-1)-1)**2))),H*(i/(r-1)-.5)) for j in range(c)] for i in range(r)]
 top,bot=row(.004,1),[[(x,.001,z) for x,y,z in q] for q in row(0,0)];v=[p for q in top for p in q]+[p for q in bot for p in q];m=c*r;f=[(i*c+j,i*c+j+1,(i+1)*c+j+1,(i+1)*c+j) for i in range(r-1) for j in range(c-1)];edge=[(0,j) for j in range(c)]+[(i,c-1) for i in range(1,r)]+[(r-1,j) for j in range(c-2,-1,-1)]+[(i,0) for i in range(r-2,0,-1)];e=[i*c+j for i,j in edge]
 closed(a,v,f+[tuple(i+m for i in q) for q in f]+[(e[k],e[(k+1)%len(e)],e[(k+1)%len(e)]+m,e[k]+m) for k in range(len(e))],['bag']*(2*len(f))+['bagin' if k>=c+r-2 and k<2*c+r-3 else 'bag' for k in range(len(e))]);out['bag-flat']=a
 # A bag fitted in the site litter bin: down the well, over the front rim. Origin is the bin's own.
 a=Part();n=24;fr=lambda i:max(0,sin(2*pi*i/n))**.45;w=lambda i,k:.004*(1 if (i+k)%2 else -1);ring=lambda r,y,k:[(cos(2*pi*i/n)*(r(i)+w(i,k)),y(i)+.006*sin(i*1.9+k),sin(2*pi*i/n)*(r(i)+w(i,k))) for i in range(n)]
 rows=[ring(lambda i:.200,lambda i:.15,0),ring(lambda i:.212,lambda i:.55,1),ring(lambda i:.212,lambda i:.93,2),ring(lambda i:.216+.030*fr(i),lambda i:.985-.004*fr(i),3),ring(lambda i:.222+.082*fr(i),lambda i:.985-.014*fr(i),4),ring(lambda i:.226+.082*fr(i),lambda i:.985-.105*fr(i),5)]
 back=[ring(lambda i:.2235+.081*fr(i),lambda i:.979-.095*fr(i),5),ring(lambda i:.219+.081*fr(i),lambda i:.980-.012*fr(i),4),ring(lambda i:.2195+.024*fr(i),lambda i:.978-.004*fr(i),3)]
 g=Part();g.grid([q+q[:1] for q in rows],lambda i,j:'bagin' if i<2 else 'bag',flip=False);g.add(rows[0],[tuple(range(n))],'bagin');g.grid([q+q[:1] for q in rows[-1:]+back],'bag');a.add(g.v,g.f,g.c);out['bag-liner']=a
 a=Part();scraps(a,0,0,.205,0,5,17,.045);out['bin-rubbish']=a
 a=Part();bag(a,.80,.205,3,20,tied=False,full=False);scraps(a,0,0,.165,.655,9,7,.03);out['bag-open']=a
 a=Part();bag(a,.66,.285,11,20,lean=.02);out['bag-full']=a
 a=Part();bag(a,.62,.28,21,12,at=(-.30,0,.02));bag(a,.60,.27,22,12,at=(.27,0,-.12),turn=1);bag(a,.58,.27,23,12,at=(.04,0,.34),turn=2.2,lean=.03);tumble(a,(-.02,.66,.02),1.15,24,turn=.7);tumble(a,(.52,.235,.36),1.45,25,turn=1.9);out['bag-pile']=a
 return out

# ---------- the big four-wheeled bin ----------
BIN=dict(w=1.26,d=1.00,top=1.24,hinge=(1.262,-.600),lip=(1.212,.545),castor=(.44,.33),wheel=.10)
def bigbin():
 b,l=Part(),Part();W,D,T=BIN['w'],BIN['d'],BIN['top'];wall=lambda y:(1.10+(W-1.10)*((y-.22)/(T-.22)),.80+(D-.80)*((y-.22)/(T-.22)))
 # Body: an outside, a rolled rim, an inside and a floor, all one shell.
 lv=[(.205,-.10,.07),(.225,0,.09),(.50,0,.10),(.52,.012,.10),(.94,.012,.10),(.96,0,.10),(1.19,0,.10),(1.195,.045,.115),(1.235,.050,.115),(T+.008,.035,.11)]
 rows=[]
 for y,off,r in lv:w,d=wall(y);rows.append(rrect(w+2*off,d+2*off,r,y))
 inn=[]
 for y,off in((T+.008,-.030),(1.20,-.040),(.60,-.035),(.25,-.035)):w,d=wall(y);inn.append(rrect(w+2*off,d+2*off,.075,y))
 rings(b,rows+inn,lambda i,j:'inside' if i>=len(rows)+1 else 'green',capc=('green','inside'))
 # Stiffening ribs down each side, standing proud of the walls.
 for s in(1,-1):
  for x in(-.42,-.14,.14,.42):
   for y0,y1 in((.27,.49),(.53,.93),(.97,1.18)):
    z0,z1=wall(y0)[1]/2,wall(y1)[1]/2;k=.012 if y0==.53 else 0;rib(b,(x,y0,s*(z0+k)),(x,y1,s*(z1+k)),.045,.016,(0,0,s),'ribgreen')
  for z in(-.24,.0,.24):
   for y0,y1 in((.27,.49),(.53,.93),(.97,1.15)):
    x0,x1=wall(y0)[0]/2,wall(y1)[0]/2;k=.012 if y0==.53 else 0;rib(b,(s*(x0+k),y0,z),(s*(x1+k),y1,z),.045,.016,(s,0,0),'ribgreen')
 # The hook lip: a hollow rail along the front that the lorry's hooks come up inside.
 y,z=BIN['lip'];zi=.5*D+.010
 prism(b,[(zi+.045,y),(.612,y),(.620,y-.010),(.620,y-.058),(.606,y-.058),(.606,y-.016),(zi+.045,y-.016)],-.52,.52,'lidgreen')
 for x in(-.52,-.312,0,.312,.52):box(b,x,y-.030,.580,.014,.052,.050,'lidgreen')
 # Lifting pins at the sides, handles, drain plug, a reflective strip and a plain label.
 for s in(1,-1):
  rod(b,(s*.62,1.13,.18),(s*.665,1.13,.18),.045,'lidgreen',12);rod(b,(s*.66,1.13,.18),(s*.700,1.13,.18),.024,'galv',12)
  for z0 in(-.36,-.10):rod(b,(s*.635,1.10,z0),(s*.690,1.10,z0),.014,'galv',8)
  rod(b,(s*.690,1.10,-.375),(s*.690,1.10,-.085),.016,'galv',8)
  rod(b,(s*.44,1.08,-.47),(s*.44,1.08,-.575),.014,'galv',8)
 rod(b,(-.455,1.08,-.575),(.455,1.08,-.575),.017,'galv',10)
 rod(b,(-.30,.29,-.40),(-.30,.29,-.455),.042,'trim',12);rod(b,(-.30,.29,-.45),(-.30,.29,-.470),.026,'galv',6)
 f=lambda y:-(wall(y)[1]/2+.012);g=lambda y:wall(y)[1]/2+.012
 for s,q in((1,g),(-1,f)):
  for x0,x1 in((-.55,-.46),(.46,.55)):
   v=[(x0,.70,q(.70)+s*.003),(x1,.70,q(.70)+s*.003),(x1,.86,q(.86)+s*.003),(x0,.86,q(.86)+s*.003)];b.add(v,[(0,1,2,3) if s>0 else(3,2,1,0)],'white')
 # Under-frame plates for the castors.
 cx,cz=BIN['castor']
 for sx in(1,-1):
  for sz in(1,-1):box(b,sx*cx,.205,sz*cz,.15,.022,.15,'galv')
 # Lid: a shallow crowned shell with pressed ribs, handles at the front, two hinge lugs at the back.
 hy,hz=BIN['hinge'];dz=1.160;mid=-.005;R=lambda w,d,r,y:rrect(w,d,r,y,4,mid)
 out=[R(1.408,dz,.130,1.222),R(1.408,dz,.130,1.262),R(1.381,dz-.027,.125,1.284),R(1.02,dz-.33,.10,1.310),R(.46,.26,.08,1.320)];ins=[R(.46,.26,.08,1.300),R(1.02,dz-.33,.10,1.290),R(1.370,dz-.038,.112,1.264),R(1.388,dz-.020,.120,1.222)]
 n=len(out[0]);allr=out+ins;v=[p for r in allr for p in r];fs=[];cs=[]
 for i in list(range(4))+[5,6,7]:
  for j in range(n):k=(j+1)%n;fs.append((i*n+j,i*n+k,(i+1)*n+k,(i+1)*n+j));cs.append('lidgreen' if i<4 else 'ribgreen')
 for j in range(n):k=(j+1)%n;fs.append((8*n+j,8*n+k,k,j));cs.append('lidgreen')
 fs+=[tuple(range(4*n,5*n)),tuple(range(5*n,6*n))];cs+=['lidgreen','ribgreen'];closed(l,v,fs,cs)
 for x in(-.45,-.15,.15,.45):rib(l,(x,1.283,-.36),(x,1.283,.44),.05,.030,(0,1,0),'ribgreen')
 for s in(1,-1):
  rod(l,(s*.20,1.262,.590),(s*.38,1.262,.590),.013,'trim',8)
  for x in(.20,.38):rod(l,(s*x,1.262,.560),(s*x,1.262,.592),.012,'trim',6)
  box(l,s*.42,1.262,-.602,.11,.036,.056,'lidgreen',.008);rod(l,(s*.354,hy,hz-.020),(s*.486,hy,hz-.020),.012,'galv',8)
  
  for x in(.335,.505):box(b,s*x,1.192,-.600,.030,.030,.130,'green');box(b,s*x,1.236,-.633,.030,.062,.064,'green')
 # Fills: bags heaped at three levels, held inside the walls.
 fills=[]
 for lvl,(spots,base) in enumerate((([(-.27,.09,.2),(.03,-.13,1.4),(.28,.10,2.4)],.27),([(-.31,-.13,.3),(-.29,.17,1.8),(.02,.02,2.2),(.31,-.14,3.1),(.30,.16,.9)],.52),([(-.30,-.14,.5),(-.29,.15,2.0),(-.02,-.13,2.9),(.04,.15,1.2),(.31,-.11,.1),(.30,.15,2.6)],.72))):
  p=Part()
  if lvl:w,d=wall(base+.12);r=rrect(w-.10,d-.10,.07,base+.12);p.add(r,[tuple(reversed(range(len(r))))],'bagin')
  for k,(x,z,t) in enumerate(spots):bag(p,.47 if lvl<2 else .49,(.200,.205,.215)[lvl],31+lvl*7+k,10,at=(x,base,z),turn=t)
  fills.append(p)
 # Castors: a swivel fork and a wheel, two with a foot brake.
 rw=BIN['wheel'];c=Part();rod(c,(0,.196,0),(0,.176,0),.045,'galv',12)
 for s in(1,-1):prism(c,[(-.022,.182),(.030,.182),(-.028,.088),(-.052,.088)],s*.034-.004,s*.034+.004,'galv')
 box(c,0,.179,.004,.076,.008,.060,'galv');rod(c,(-.046,rw,-.040),(.046,rw,-.040),.010,'steel',8)
 cb=Part();cb.add(c.v,c.f,c.c);prism(cb,[(-.055,.186),(-.135,.160),(-.138,.168),(-.055,.198)],-.030,.030,'red')
 wh=Part();lathe(wh,[(-.026,.030),(-.026,rw-.014),(-.017,rw),(.017,rw),(.026,rw-.014),(.026,.030),(.028,.028),(.028,.0001)],['galv','tyre','tyre','tyre','galv','steel','steel'],18);lathe(wh,[(-.028,.0001),(-.028,.028),(-.026,.030)],'steel',18)
 return b,l,fills,c,cb,wh
def rib(p,a,b,w,t,n,c):
 """A raised strip from a to b: w wide, t proud along n, tapered at its edges."""
 a,b,n=Vector(a),Vector(b),Vector(n).normalized();d=(b-a).normalized();s=d.cross(n).normalized();n=s.cross(d).normalized();v=[]
 for e,k in((a,1),(b,-1)):
  for q,h,k2 in((-w/2,-.004,0),(w/2,-.004,0),(w/2-t*.7,t,t),(-w/2+t*.7,t,t)):v.append(tuple(e+s*q+n*h+d*k*k2))
 closed(p,v,[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],c)
def bake_bin(mat,uv,name='big-wheeled-bin',fill=0,root=None):
 b,l,fills,c,cb,wh=bigbin();root=root or empty(name);obj(b,'Body',mat,uv,root);hy,hz=BIN['hinge'];lid=obj(l,'Lid',mat,uv,root,(0,hy,hz-.020));cx,cz=BIN['castor'];me={}
 for i,p in enumerate(fills):o=obj(p,f'Fill_{i+1}',mat,uv,root,(0,.24,0),smooth=52);o.hide_render=fill!=i+1
 for tag,sx,sz in(('FL',1,1),('FR',-1,1),('BL',1,-1),('BR',-1,-1)):
  key='brake' if sz<0 else 'plain'
  if key not in me:o=obj(cb if sz<0 else c,'Castor_'+tag,mat,uv,root);me[key]=o.data
  else:o=bpy.data.objects.new('Castor_'+tag,me[key]);bpy.context.collection.objects.link(o);o.parent=root
  o.location=(sx*cx,-sz*cz,0)
  if 'wheel' not in me:w=obj(wh,'CastorWheel_'+tag,mat,uv,o,(0,0,0));me['wheel']=w.data
  else:w=bpy.data.objects.new('CastorWheel_'+tag,me['wheel']);bpy.context.collection.objects.link(w);w.parent=o
  w.location=(0,.040,BIN['wheel'])
 empty('HookPoint',root,(0,BIN['lip'][0]-.016,.580));empty('PushPoint',root,(0,0,-.95));empty('DropPoint',root,(0,1.30,.05));return root,lid

# ---------- the dustbin lorry ----------
AXLES=(3.05,-.85,-2.15);TYRE=.50;HINGE=(3.34,-2.76)         # (y,z) of the tailgate hinge
PIVOT=(1.50,-4.27);SOCKET=-5.044;SLIDE=(.09,.19);TIP=2.21    # lift: pivot, bin stand, comb touches then holds, tip angle
PACK=(2.10,-3.10);PACK_DIR=(-.869,-.495);PACK_RUN=.75;BLADE_OUT=1.95
RAM=((3.02,-1.50),(2.02,-3.18))                               # body pin, tailgate pin
SECTION=[(1.10,.98),(1.19,1.02),(1.225,1.10),(1.245,1.50),(1.25,2.00),(1.245,2.50),(1.225,2.95),(1.205,3.08),(1.16,3.20),(1.08,3.285),(.95,3.33),(.55,3.36)]
def side(y):
 p=SECTION[2:8]
 for (x0,y0),(x1,y1) in zip(p,p[1:]):
  if y<=y1:t=max(0,(y-y0)/(y1-y0));return x0+(x1-x0)*t
 return p[-1][0]
def loop(z,off=0):
 """The body's outline at z, moved out by off."""
 pts=SECTION+[(-x,y) for x,y in reversed(SECTION)];return [(x,y,z) for x,y in inset(pts,-off)]
def sweep(z):t=(2.1-z)/4.8;t=max(0,min(1,t));return 1.32+1.50*t*t*(3-2*t)
def ribbon(p,s,z0,z1,lo,hi,c,n=22,m=6,off=.006):
 """Paint a band along the side of the body."""
 rows=[]
 for i in range(m+1):
  row=[]
  for k in range(n+1):z=z0+(z1-z0)*k/n;y=lo(z)+(hi(z)-lo(z))*i/m;row.append((s*(side(y)+off),y,z))
  rows.append(row)
 p.grid(rows,c,flip=s>0)
def loadbody(p):
 zf,zb=2.15,-2.70;back=-2.25
 rows=[loop(zf,-.05),loop(zf-.03,0),loop(zb,0),loop(zb,-.07),loop(back,-.07)];rings(p,rows,lambda i,j:'cream' if i<2 else 'worn',capc=('cream','worn'))
 for z0,z1,off in((zf-.02,zf-.14,.030),(zb+.02,-2.755,.034),(.85,.77,.012),(-.95,-1.03,.012)):
  a,b=loop(z0,off),loop(z1,off);ia,ib=loop(z0,-.02 if z1<-2.7 else -.004),loop(z1,-.02 if z1<-2.7 else -.004);n=len(a);v=ia+a+b+ib;f=[];big=off>.02
  for i in range(4):
   for j in range(n):k=(j+1)%n;f.append((i*n+j,i*n+k,((i+1)%4)*n+k,((i+1)%4)*n+j))
  closed(p,v,f,'teal' if big else 'cream')
 # Livery: a teal sweep that climbs towards the back, with an orange edge, and what the lorry is for.
 for s in(1,-1):
  segs=((2.00,.85),(.77,-.95),(-1.03,-2.67))
  for z0,z1 in segs:
   n=max(6,int(abs(z1-z0)*5));ribbon(p,s,z1,z0,lambda z:1.10,sweep,'teal',n);ribbon(p,s,z1,z0,lambda z:sweep(z)+.045,lambda z:sweep(z)+.125,'orange',n,1);ribbon(p,s,z1,z0,lambda z:sweep(z)+.155,lambda z:sweep(z)+.175,'teal',n,1)
  for word,z,y,size in(('RUBBISH',1.30,2.86,.44),('ROUND',1.44,2.42,.44)):
   letters(p,word,size,lambda u,v,s=s,y=y:(s*(side(y+v)+.018),y+v,.95-s*u),'teal')
 # Roof rail, marker lamps and the ram pins.
 for s in(1,-1):
  box(p,s*1.02,3.355,-.30,.05,.03,4.4,'cream',.008)
  for z in(1.7,.2,-1.9):box(p,s*(side(1.04)+.030),1.045,z,.030,.045,.11,'amber',.008)
  rod(p,(s*1.20,RAM[0][0],RAM[0][1]),(s*1.335,RAM[0][0],RAM[0][1]),.035,'steel',10);box(p,s*1.23,RAM[0][0],RAM[0][1],.05,.18,.20,'teal',.012)
def chassis(p):
 for s in(1,-1):
  box(p,s*.42,.78,.78,.085,.24,6.9,'chassis',.012)
  # Side guards, tanks and boxes between the axles, and steps.
  for y in(.46,.64):box(p,s*1.19,y,1.03,.035,.085,2.55,'alloy',.010)
  for z in(-.10,.95,2.05):box(p,s*1.165,.68,z,.030,.52,.055,'chassis')
  box(p,s*1.10,.93,1.03,.22,.05,2.62,'trim',.012)
  # Mudguards over the rear wheels.
  for za,a0,a1 in((AXLES[1],12,172),(AXLES[2],24,168)):
   o,i=arc(za,TYRE,.585,a0,a1,10),arc(za,TYRE,.560,a0,a1,10);prism(p,o+i[::-1],s*1.24,s*.70,'trim')
  for za in AXLES[1:]:box(p,s*.30,TYRE,za,.70,.13,.13,'chassis',.02)
 box(p,.86,.60,1.25,.46,.46,1.15,'alloy',.09);rod(p,(.86,.80,1.45),(.86,.875,1.45),.055,'trim',12)
 box(p,-.86,.62,1.55,.46,.42,.62,'trim',.03);rod(p,(-.86,.60,.30),(-.86,.60,1.10),.15,'alloy',14)
 for z in(2.1,0,-1.5,-2.6):box(p,0,.78,z,.80,.12,.10,'chassis')
 box(p,0,.935,-.27,2.05,.07,4.85,'chassis')
 box(p,0,.50,AXLES[0],1.6,.12,.14,'chassis',.02);box(p,0,.62,3.05,.7,.40,.95,'trim',.05)
 # Between cab and body: air intake, hydraulic tank, hoses.
 box(p,-.98,1.95,2.30,.26,1.70,.20,'trim',.04)
 for k in range(6):box(p,-.98,2.45+k*.05,2.408,.20,.022,.012,'black')
 box(p,.70,1.45,2.30,.66,.62,.20,'alloy',.04)
 for x in(-.2,-.1,0):rod(p,(x,.95,2.20),(x,2.35,2.24),.020,'rubber',6)
def cabshell():
 """Upright low-entry cab: loops of points at rising heights, windows picked out by colour."""
 zs=[2.44,2.80,3.30,3.47,3.55,3.60,4.10]
 # y, half width, front, corner radius, back
 lv=[(1.10,1.230,4.545,.30),(1.128,1.232,4.548,.30),(1.176,1.235,4.553,.30),(1.20,1.236,4.555,.30),(1.235,1.238,4.556,.30),(1.50,1.236,4.550,.30),(1.535,1.236,4.548,.30),(1.85,1.224,4.520,.30),(2.20,1.208,4.480,.30),(2.46,1.196,4.445,.30),(2.50,1.194,4.440,.30),(2.545,1.192,4.432,.30),(2.72,1.182,4.395,.30),(2.82,1.160,4.340,.30),(2.89,1.105,4.250,.28),(2.93,1.010,4.110,.25),(2.95,.80,3.90,.20)]
 rows=[]
 for y,W,front,r in lv:
  lean=max(0,(y-2.72)/.23);half=[(W,z+(.28*lean**2 if k==0 else 0)) for k,z in enumerate(zs)]
  for k in range(1,7):a=math.radians(15*k);half.append((W-r+r*cos(a),front-.10-r+r*sin(a)))
  xe=W-r;half+= [(xe*t,front-.10+.10*(1-(t)**2)) for t in(.75,.5,.25,0)];half=[(x,z) for x,z in half]
  pts=[(x,y,z) for x,z in half]+[(-x,y,z) for x,z in reversed(half[:-1])];rows.append(pts)
 n=len(half)*2-1
 def paint(i,j):
  j=j if j<n//2 else n-2-j   # mirrored column
  if j>=n//2 or j<0:return 'teal'
  y=(lv[i][0]+lv[i+1][0])/2 if i<len(lv)-1 else 9
  screen=j>=8
  if 1.13<y<1.17:return 'orange'
  if screen:return 'glass' if 1.235<y<2.50 else 'gloss' if 1.20<y<2.545 else 'teal'
  if j==7:return 'gloss' if 1.20<y<2.545 else 'teal'
  if j==5:return 'glass' if 1.535<y<2.46 else 'gloss' if 1.50<y<2.50 else 'teal'
  if j==1:return 'glass' if 1.535<y<2.46 else 'gloss' if 1.50<y<2.50 else 'teal'
  if j in(0,2,3,4,6):return 'gloss' if 1.50<y<2.50 and j!=0 else 'teal'
  return 'teal'
 return rows,paint
def cab(p):
 q=Part();rows,paint=cabshell();rings(q,rows,paint,capc='teal');p.add(q.v,q.f,q.c)
 # Below the glass: arch panels behind the door, a deep bumper wrapping the front.
 za=AXLES[0]
 for s in(1,-1):
  a=[(2.44,1.11),(2.44,.86)]+[(z,y) for z,y in arc(za,TYRE,.63,149,0,14)]+[(za+.63,.42),(3.90,.42),(3.90,1.11)];prism(p,a,s*1.236,s*1.17,'teal',.008)
  o,i=arc(za,TYRE,.625,150,2,12),arc(za,TYRE,.605,150,2,12);prism(p,o+i[::-1],s*1.20,s*.70,'trim')
  prism(p,[(za+.60,.42),(za+.64,.42),(za+.64,1.08),(za+.60,1.08)],s*1.20,s*.60,'trim')
 def low(y,W,front,r):
  half=[(W,3.80),(W,4.10)]+[(W-r+r*cos(math.radians(15*k)),front-.10-r+r*sin(math.radians(15*k))) for k in range(1,7)]+[((W-r)*t,front-.10*t*t) for t in(.75,.5,.25,0)];return [(x,y,z) for x,z in half]+[(-x,y,z) for x,z in reversed(half[:-1])]
 b=Part();lv=[(.30,1.17,4.46,.30),(.33,1.215,4.53,.30),(.44,1.235,4.575,.30),(.62,1.238,4.585,.30),(.64,1.232,4.565,.30),(1.10,1.230,4.545,.30)];rings(b,[low(*r) for r in lv],lambda i,j:'trim' if i<3 else 'teal');p.add(b.v,b.f,b.c)
 skin=Skin(q,b);F0=(0,0,-1)
 for s in(1,-1):
  # Lamps: a dark slanted housing with a light blade, two round elements and an indicator.
  look=(-.45*s,0,-1);c=(s*.86,.84,4.5)
  skin.lay(p,'gloss',c,look,rect(.52,.24,round=.05),.011,10,6);skin.lay(p,'head',(c[0],.925,4.5),look,rect(.46,.022),.018,10,1)
  for k in(-.10,.07):skin.lay(p,'head',(c[0]+s*k,.835,4.5),look,rect(.105,.105,round=.05),.018,10,4)
  skin.lay(p,'amber',(c[0]+s*.03,.750,4.5),look,rect(.34,.020),.018,8,1)
  skin.lay(p,'black',(s*.80,.48,4.5),(-.3*s,0,-1),rect(.30,.13,round=.03),.005,10,2);skin.lay(p,'head',(s*.80,.48,4.5),(-.3*s,0,-1),rect(.10,.07,round=.03),.011,10,2)
  # Door: shut lines, handle, a step, and the rear crew door.
  L=(-s,0,0);X=s*1.24
  for z,y0,y1 in((4.135,.50,2.50),(3.525,1.12,2.50),(2.735,1.12,2.50)):skin.lay(p,'black',(X,(y0+y1)/2,z),L,rect(.012,y1-y0),.005,1,10)
  for z0,z1 in((3.525,4.135),(2.735,3.525)):skin.lay(p,'black',(X,2.52,(z0+z1)/2),L,rect(z1-z0,.010),.005,4,1)
  skin.lay(p,'black',(X,.50,3.98),L,rect(.31,.010),.005,2,1)
  for z in(3.66,3.42):skin.lay(p,'gloss',(X,1.32,z),L,rect(.22,.060,round=.028),.004,10,2);box(p,s*1.262,1.325,z,.022,.024,.17,'chrome',.006)
  skin.lay(p,'amber',(X,.98,3.80),L,rect(.10,.035),.007,2,1)
  rod(p,(s*1.262,1.50,2.60),(s*1.262,2.30,2.60),.016,'chrome',8)
  for y in(1.50,2.30):rod(p,(s*1.20,y,2.60),(s*1.262,y,2.60),.012,'chrome',6)
  # Mirrors on two arms: main glass, wide-angle glass below.
  m=(s*1.43,2.05,4.34)
  for y in(2.27,1.83):rod(p,(s*1.00,y+.02,4.26),(m[0],y,m[2]+.01),.020,'trim',8)
  box(p,*m,.20,.56,.12,'gloss',.035);k=m[2]-.062
  for y,h in((2.13,.32),(1.86,.14)):p.add([(m[0]-.080,y-h/2,k),(m[0]+.080,y-h/2,k),(m[0]+.080,y+h/2,k),(m[0]-.080,y+h/2,k)],[(3,2,1,0)],'chrome')
  # Roof beacons on a bar.
  rod(p,(s*.72,2.93,3.62),(s*.72,2.985,3.62),.075,'trim',14)
 box(p,0,2.955,3.62,1.30,.035,.09,'trim',.01)
 # Front: a grille of four slats in a dark mouth, blank plate, wipers, sun visor, marker lamps.
 g=(0,.86,4.7);skin.lay(p,'gloss',g,F0,rect(1.02,.30,round=.06),.005,14,4)
 for k in range(4):skin.lay(p,'chrome' if k==3 else 'teal',(0,.76+k*.066,4.7),F0,rect(.94,.030),.014,12,1)
 skin.lay(p,'black',(0,.50,4.7),F0,rect(.96,.15,round=.04),.005,14,2);skin.lay(p,'white',(0,.52,4.7),F0,rect(.52,.105,round=.01),.012,10,1)
 for s in(1,-1):
  # Wipers parked along the bottom of the screen.
  x0=-.80 if s>0 else .02;W=lambda x,y,k=.022:(x,y,4.556-(y-1.235)*.03-.10*(x/.936)**2+k);rod(p,W(x0,1.205,.010),W(x0+.40,1.33,.034),.013,'trim',6)
  for t in(0,.5):rod(p,W(x0+.06+.68*t,1.275+.11*t),W(x0+.06+.68*(t+.5),1.275+.11*(t+.5)),.011,'black',6)
 n=8;xs=[-.97+1.94*i/n for i in range(n+1)];z=lambda x,f:f-.105*(x/.936)**2
 rings(p,[[(x,2.555,z(x,4.40)),(x,2.455,z(x,4.62)),(x,2.480,z(x,4.625)),(x,2.580,z(x,4.40))] for x in xs],'gloss')
 for x in(-.55,-.18,.18,.55):box(p,x,2.865,4.27,.13,.028,.05,'amber' if abs(x)>.4 else 'head',.008)
def chevrons(p,quad,n,c0='red',c1='yellow',off=.006,flip=1):
 """Slanted warning stripes on a flat four-cornered panel: bottom left, bottom right, top right, top left."""
 a,b,c,d=(Vector(q) for q in quad);nn=(b-a).cross(d-a).normalized();P=lambda u,v:tuple((a*(1-u)+b*u)*(1-v)+(d*(1-u)+c*u)*v+nn*off);h=(d-a).length/(b-a).length
 k0=-int(h*n)-2
 for k in range(k0,n+2):
  u0,u1=k/n,(k+1)/n;poly=[(u0,0),(u1,0),(u1+h,1),(u0+h,1)]
  if flip<0:poly=[(1-u,v) for u,v in poly][::-1]
  for lim,sgn in((0,1),(1,-1)):
   out=[]
   for i in range(len(poly)):
    (x0,y0),(x1,y1)=poly[i-1],poly[i];i0,i1=(x0-lim)*sgn>=0,(x1-lim)*sgn>=0
    if i0!=i1:t=(lim-x0)/(x1-x0);out.append((lim,y0+(y1-y0)*t))
    if i1:out.append((x1,y1))
   poly=out
   if not poly:break
  if len(poly)>2:p.add([P(u,v) for u,v in poly],[tuple(range(len(poly)))],c0 if k%2 else c1)
CHEEK=[(-2.76,3.34),(-3.02,3.34),(-3.42,2.62),(-4.18,1.62),(-4.34,1.24),(-4.34,1.00),(-4.10,.72),(-3.55,.60),(-3.02,.66),(-2.80,.90),(-2.76,1.00)]
def tailgate(p):
 for s in(1,-1):
  prism(p,CHEEK,s*1.09,s*1.245,'teal',.018)
  prism(p,inset(CHEEK,.13)[1:-2],s*1.243,s*1.268,'cream',.010)
  # Back edge of each cheek: warning stripes and a tall lamp.
  x0,x1=(1.105,1.232) if s>0 else(-1.232,-1.105);e=lambda t:(-3.42-.76*t,2.62-1.0*t)
  (za,ya),(zb,yb)=e(.93),e(.50);chevrons(p,[(x1,ya,za),(x0,ya,za),(x0,yb,zb),(x1,yb,zb)],2,flip=s)
  (za,ya),(zb,yb)=e(.46),e(.05);dz,dy=.795*.035,.605*.035
  for t0,t1,c in((.45,.32,'tail'),(.31,.20,'amber'),(.19,.06,'tail')):
   (z0,y0),(z1,y1)=e(t0),e(t1);v=[(x,y+k*.605*.03,z-k*.795*.03) for k in(-.1,1) for x,y,z in((x0,y0,z0),(x1,y0,z0),(x1,y1,z1),(x0,y1,z1))];closed(p,v,[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],c)
  rod(p,(s*1.24,RAM[1][0],RAM[1][1]),(s*1.335,RAM[1][0],RAM[1][1]),.035,'steel',10)
  box(p,s*1.05,PIVOT[0],PIVOT[1]-.005,.10,.20,.16,'chassis',.02);prism(p,[(-4.10,1.42),(-4.10,1.60),(-4.33,1.58),(-4.33,1.42)],s*1.09,s*1.02,'chassis')
 # Canopy over the hopper, striped on its sloping back, with two work lamps.
 prism(p,[(-2.765,3.335),(-3.01,3.335),(-3.41,2.615),(-3.33,2.57),(-2.97,3.21),(-2.765,3.21)],-1.09,1.09,'cream')
 a,b=(-3.035,3.28),(-3.385,2.655);chevrons(p,[(.98,b[1],b[0]),(-.98,b[1],b[0]),(-.98,a[1],a[0]),(.98,a[1],a[0])],14)
 for s in(1,-1):
  box(p,s*.62,2.60,-3.415,.20,.07,.06,'trim',.012);box(p,s*.62,2.60,-3.447,.165,.048,.012,'head',.004)
  rod(p,(s*.86,3.33,-2.90),(s*.86,3.385,-2.90),.070,'trim',14)
 # Hopper: a rounded bowl with a thick worn lip.
 inn=[(-4.185,1.20)]+arc(-3.47,1.45,.76,199,323,14)+[(-2.80,1.00)];out=[(-4.33,1.20),(-4.33,1.00),(-4.10,.715),(-3.55,.595),(-3.02,.655),(-2.80,.90)]
 prism(p,inn+out[::-1],-1.092,1.092,'worn');prism(p,[(-4.17,1.19),(-4.345,1.19),(-4.352,1.245),(-4.30,1.262),(-4.19,1.250)],-1.092,1.092,'steel')
 prism(p,[(-2.77,3.21),(-2.77,2.60),(-2.72,2.60),(-2.72,3.21)],-1.09,1.09,'worn')
 # Slides for the packer inside each cheek.
 for s in(1,-1):
  y0,z0=PACK;q=[(z0-.40-.03,y0-.70),(z0-.40+.05,y0-.75),(z0+.36,y0+.48),(z0+.28,y0+.53)];prism(p,q,s*1.092,s*1.060,'steel')
 # Bumper under the hopper with a plate, reflectors and the stripes either side.
 box(p,0,.50,-3.86,2.36,.15,.12,'trim',.02)
 for s in(1,-1):
  box(p,s*.75,.62,-3.70,.10,.24,.14,'chassis')
  quad=[(s*.78+.36,.435,-3.92),(s*.78-.36,.435,-3.92),(s*.78-.36,.565,-3.92),(s*.78+.36,.565,-3.92)];chevrons(p,quad,8,flip=s,off=.004)
 box(p,0,.50,-3.925,.50,.105,.014,'yellow')
 # Lever box on the kerb side, with a big red stop button and a green one.
 x,y,z=LEVER;box(p,x+.005,y-.07,z,.12,.30,.24,'chassis',.02);box(p,x+.068,y-.07,z,.012,.25,.19,'yellow',.004)
 rod(p,(x+.07,y-.13,z-.045),(x+.10,y-.13,z-.045),.028,'red',12);rod(p,(x+.07,y-.13,z+.045),(x+.09,y-.13,z+.045),.020,'go',12)
LEVER=(1.315,1.36,-3.92)
def lorrywheel(dual):
 """Outer face to +x, centred on the hub."""
 p=Part();r=TYRE;ri=.292;tw=.295
 def tyre(x):
  h=tw/2;q=[(x-h+.012,ri)]+[(x-h,ri+.03),(x-h-.004,.40),(x-h+.012,r-.035),(x-h+.035,r)]
  if x>=0:q+=[(x-.012,r),(x-.008,r-.016),(x+.008,r-.016),(x+.012,r)]
  q+=[(x+h-.035,r),(x+h-.012,r-.035),(x+h+.004,.40),(x+h,ri+.03),(x+h-.012,ri)];lathe(p,q,'tyre',26);return x+h
 if dual:
  tyre(-.165);h=tyre(.165);lathe(p,[(h-.012,ri),(h-.004,ri-.006),(h-.010,ri-.022),(h-.14,ri-.045),(h-.165,.21),(h-.165,.115),(h-.045,.105),(h-.030,.085),(h-.030,.0001)],['alloy','alloy','alloy','chassis','alloy','alloy','alloy','chassis'],20);xb,rb=h-.163,.165
  lathe(p,[(-.165-.14,.0001),(-.165-.14,ri)],'black',20)
 else:
  h=tyre(0);lathe(p,[(h-.012,ri),(h-.004,ri-.006),(h-.012,ri-.024),(h-.060,ri-.040),(h-.028,.215),(h-.012,.17),(h-.012,.118),(h+.028,.110),(h+.040,.085),(h+.040,.0001)],['alloy','alloy','chassis','alloy','alloy','alloy','alloy','alloy','chassis'],20);xb,rb=h-.014,.145
  lathe(p,[(-h+.02,.0001),(-h+.02,ri)],'black',20)
 for i in range(10):a=2*pi*i/10;rod(p,(xb-.004,rb*cos(a),rb*sin(a)),(xb+.026,rb*cos(a),rb*sin(a)),.015,'steel',5)
 return p
def liftparts():
 a,c=Part(),Part();y,z=PIVOT
 for s in(1,-1):
  rod(a,(s*1.00,y,z-.05),(s*.90,y,z-.05),.075,'hook',14);prism(a,[(z-.115,y+.06),(z-.115,1.10),(z-.165,.98),(z-.235,.98),(z-.235,1.12),(z-.175,y-.02),(z-.13,y+.075),(z+.01,y+.075),(z+.01,y+.02)],s*.93,s*.87,'hook',.008)
  prism(a,[(-4.408,.62),(-4.408,1.06),(-4.440,1.06),(-4.440,.62)],s*.86,s*.80,'chassis')
 box(a,0,1.005,-4.424,1.74,.06,.034,'chassis',.006);box(a,0,.64,-4.424,1.74,.05,.034,'chassis',.006)
 # The comb that slides up inside the arms: hooks above, rubber pads for the bin to lean on below.
 box(c,0,.985,-4.462,1.50,.13,.040,'hook',.008);box(c,0,.70,-4.458,1.16,.07,.034,'hook',.006)
 for s in(1,-1):
  box(c,s*.42,.84,-4.458,.07,.30,.030,'hook');box(c,s*.42,.70,-4.514,.20,.13,.085,'rubber',.014)
 for k in range(6):
  x=-.39+k*.156;prism(c,[(-4.446,1.02),(-4.446,1.094),(-4.456,1.104),(-4.474,1.104),(-4.482,1.094),(-4.482,1.02)],x-.032,x+.032,'steel')
 return a,c
def packer():
 y0,z0=PACK;u=Vector((-PACK_DIR[1],-PACK_DIR[0]));n=Vector((-u.y,u.x));P=lambda a,b:tuple(Vector((z0,y0))+u*a+n*b);car=Part();prism(car,[P(-.03,-.05),P(.66,-.05),P(.66,.03),P(-.03,.03)],-1.05,1.05,'steel',.008)
 for x in(-.75,-.25,.25,.75):prism(car,[P(.02,.028),P(.60,.028),P(.60,.075),P(.02,.075)],x-.035,x+.035,'steel')
 rod(car,(-1.05,y0,z0),(1.05,y0,z0),.055,'chassis',12)
 b=Part();d=Vector((.312,-.950));m=Vector((-d.y,d.x))*-1;Q=lambda a,k:tuple(Vector((z0,y0))+d*a+m*k)
 prism(b,[Q(0,.045),Q(.60,.045),Q(.670,.015),Q(.690,-.02),Q(.60,-.035),Q(0,-.045)],-1.0,1.0,'steel',.006)
 for x in(-.9,-.45,0,.45,.9):prism(b,[Q(.03,.04),Q(.62,.04),Q(.50,.115),Q(.10,.115)],x-.02,x+.02,'steel')
 return car,b
def aim(a,b):return math.atan2(b[0]-a[0],b[1]-a[1])      # angle of a (y,z) line, for the rams
def ram(p,a,b,r,c,x,n=12):
 """From a towards b, both (y,z)."""
 rod(p,(x,a[0],a[1]),(x,b[0],b[1]),r,c,n)
def bake_lorry(mat,uv,lamp):
 root=empty('dustbin-lorry');b=Part();chassis(b);loadbody(b);obj(b,'Body',mat,uv,root);c=Part();cab(c);obj(c,'Cab',mat,uv,root)
 def beacon(tag,parent,x,y,z):
  l=Part();q=[(0,.062),(.075,.060),(.105,.045),(.115,.0001)];rings(l,[[(cos(2*pi*i/14)*r,y,sin(2*pi*i/14)*r) for i in range(14)] for y,r in q[:3]],'amber');obj(l,tag,lamp,uv,parent).location=(x,-z,y)
 beacon('Beacon_CabL',root,.72,2.985,3.62);beacon('Beacon_CabR',root,-.72,2.985,3.62)
 f,d=obj(lorrywheel(False),'f',mat,uv),obj(lorrywheel(True),'d',mat,uv);fm,dm=f.data,d.data;bpy.data.objects.remove(f);bpy.data.objects.remove(d)
 for name,za,me,x in(('Front',AXLES[0],fm,1.045),('Drive',AXLES[1],dm,.905),('Rear',AXLES[2],dm,.905)):
  for tag,s in(('L',1),('R',-1)):
   st=empty(f'Steer_{name}{tag}',root,(s*x,TYRE,za));w=bpy.data.objects.new(f'Wheel_{name}{tag}',me);bpy.context.collection.objects.link(w);w.parent=st
   if s<0:
    # A mirrored copy would turn backwards, so the right-hand wheel is the same wheel facing the other way.
    st2=empty(f'Face_{name}{tag}',st);st2.rotation_euler[2]=pi;w.parent=st2
 t=Part();tailgate(t);hy,hz=HINGE;tg=obj(t,'Tailgate',mat,uv,root,(0,hy,hz));
 for tag,x in(('L',.86),('R',-.86)):beacon('Beacon_Rear'+tag,tg,x,3.385-hy,-2.90-hz)
 def child(part,name,parent,at,frm,smooth=38):o=obj(part,name,mat,uv,parent,(0,*at),smooth);o.location=(0,-(at[1]-frm[1]),at[0]-frm[0]);return o
 a,k=liftparts();arms=child(a,'LiftArms',tg,PIVOT,HINGE);comb=child(k,'LiftComb',arms,PIVOT,PIVOT);empty('BinSocket',comb,(0,-PIVOT[0],SOCKET-PIVOT[1]))
 car,bl=packer();carriage=child(car,'PackerCarriage',tg,PACK,HINGE);blade=child(bl,'PackerBlade',carriage,PACK,PACK)
 x,y,z=LEVER;lv=Part();rod(lv,(x,y+.06,z),(x,y+.27,z),.013,'steel',8);g=Part();g.box(x,y+.30,z,.050,.075,.050,'gloss',.022);closed(lv,g.v,g.f,g.c);rod(lv,(x-.03,y+.08,z),(x+.03,y+.08,z),.026,'chassis',10);lever=child(lv,'LiftLever',tg,(y+.08,z),HINGE)
 h=Part()
 for bx,bz,by,k,n in((-.70,-3.62,.74,0,9),(.02,-3.68,.73,2,9),(.66,-3.60,.76,3,9),(-.36,-3.40,.98,4,9)):
  if k>2:tumble(h,(bx,by+.24,bz),1.3,50+k,n=n,turn=k*1.3)
  else:bag(h,.50,.27,50+k,n,at=(bx,by,bz),turn=k)
 load=child(h,'HopperLoad',tg,(.72,-3.55),HINGE,52)
 # Tailgate rams: a barrel pinned to the body, a rod pinned to the tailgate, overlapping in line.
 A,B=RAM;v=Vector(B)-Vector(A);L=v.length;v/=L
 for tag,s in(('L',1),('R',-1)):
  p=Part();ram(p,A,Vector(A)+v*1.55,.046,'chassis',s*1.305);ram(p,Vector(A)+v*1.53,Vector(A)+v*1.60,.054,'steel',s*1.305);obj(p,'TailgateRam_'+tag,mat,uv,root,(0,*A))
  p=Part();ram(p,B,Vector(B)-v*1.60,.026,'chrome',s*1.305,10);ram(p,Vector(B)+v*.05,Vector(B)-v*.05,.046,'steel',s*1.305);child(p,'TailgateRod_'+tag,tg,B,HINGE)
 empty('LeverPoint',root,(1.85,0,LEVER[2]-.05));empty('CabPoint',root,(1.85,0,3.8));empty('BinStand',root,(0,0,SOCKET))
 return root
def pose(tip=0,slide=0,gate=0,pack=0,blade=0,load=True,lever=0):
 g=lambda n:bpy.data.objects[n];g('LiftArms').rotation_euler[0]=tip;g('LiftComb').location[2]=slide;g('Tailgate').rotation_euler[0]=gate
 c=g('PackerCarriage');c.location=(0,-(PACK[1]+PACK_DIR[1]*pack-HINGE[1]),PACK[0]+PACK_DIR[0]*pack-HINGE[0]);g('PackerBlade').rotation_euler[0]=blade;g('HopperLoad').hide_render=not load;g('LiftLever').rotation_euler[0]=lever
 A,B=RAM;y,z=B[0]-HINGE[0],B[1]-HINGE[1];b=(HINGE[0]+y*cos(gate)-z*sin(gate),HINGE[1]+y*sin(gate)+z*cos(gate));turn=aim(A,B)-aim(A,b)
 for t in 'LR':g('TailgateRam_'+t).rotation_euler[0]=turn;g('TailgateRod_'+t).rotation_euler[0]=turn-gate
 bpy.context.view_layer.update()

# ---------- bake, check, picture ----------
def start(name):
 F.fresh();mat,uv=F.swatches(name,SWATCH);mat.use_backface_culling=True;return mat,uv
def world_tree(objs):
 v=[];f=[]
 for o in objs:n=len(v);v+=[o.matrix_world@q.co for q in o.data.vertices];f+=[tuple(n+i for i in q.vertices) for q in o.data.polygons]
 return BVHTree.FromPolygons(v,f)
def person(at,turn=0):
 """The game's own Gaffer, only for scale in the pictures."""
 old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(ROOT/'public/assets/security-kit/models/security-crew.glb'));new=[o for o in bpy.data.objects if o not in old];r=empty('person');bpy.context.view_layer.update()
 for o in new:
  if o.type!='MESH':continue
  bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.delete(bm,geom=[v for v in bm.verts if (o.matrix_world@v.co).x<0],context='VERTS');bm.to_mesh(o.data);bm.free()
 for o in new:
  if o.parent is None:o.parent=r
 r.location=(at[0],-at[1],0);r.rotation_euler[2]=turn;bpy.context.view_layer.update();h=max((o.matrix_world@Vector(c)).z for o in new if o.type=='MESH' for c in o.bound_box);print('PERSON height',round(h,2));return r
if __name__=='__main__':
 S=(760,560)
 if 'bags' in ONLY:
  mat,uv=start('Refuse bags');root=empty('refuse-bags');pieces={n:obj(p,n,mat,uv,root,smooth=52) for n,p in bags().items()}
  for n,o in pieces.items():o.data.calc_loop_triangles();print('PIECE',n,len(o.data.loop_triangles),[round(d,2) for d in o.dimensions])
  F.export('refuse-bags')
  if PICTURES:
   for n,x,z in(('bag-roll',-1.5,.35),('bag-flat',-.75,.25),('bag-open',.05,.2),('bag-full',.75,.2),('bag-pile',2.0,-.1)):pieces[n].location=(x,-z,0)
   pieces['bag-liner'].hide_render=pieces['bin-rubbish'].hide_render=True;person((-2.1,-.3))
   F.picture('bags',[('all',(.3,1.7,4.6),(.05,.45,0),42),('back',(-.6,1.5,-4.0),(.3,.4,0),42),('near',(1.0,.95,1.75),(.45,.38,.1),42),('small',(-1.0,.75,1.5),(-1.05,.02,.25),46)],S)
   for n,o in pieces.items():o.hide_render=n not in('bag-liner','bin-rubbish')
   bpy.data.objects['person'].location.x=-.95;pieces['bag-liner'].location=pieces['bin-rubbish'].location=(0,0,0);pieces['bin-rubbish'].location.z=.88
   bpy.ops.import_scene.gltf(filepath=str(F.OUT/'cleaning-litter-bin.glb'));bpy.data.worlds.remove(bpy.data.worlds[0])
   F.picture('litterbin',[('front',(.55,1.65,1.55),(0,.80,0),46),('side',(1.7,1.35,.2),(0,.75,0),46)],S,floor=False)
 if 'bin' in ONLY:
  mat,uv=start('Big bin');root,lid=bake_bin(mat,uv);F.export('big-wheeled-bin')
  for o in root.children_recursive:
   if o.type=='MESH':o.data.calc_loop_triangles();print('PIECE',o.name,len(o.data.loop_triangles),[round(d,2) for d in o.dimensions])
  lid.rotation_euler[0]=-1.85;bpy.context.view_layer.update();inside=[(i,n) for i in(1,2,3) for n in[len(world_tree([bpy.data.objects[f'Fill_{i}']]).overlap(world_tree([bpy.data.objects['Body']])))] if n];lid.rotation_euler[0]=0
  own=[];fixed=world_tree([bpy.data.objects['Body']])
  for i in range(21):
   lid.rotation_euler[0]=-1.85*i/20;bpy.context.view_layer.update();n=len(fixed.overlap(world_tree([lid])))
   if n:own.append((round(1.85*i/20,2),n))
  lid.rotation_euler[0]=0;print('LID',own or 'opens without touching its own bin')
  print('CLEARANCE fills',inside or 'bags stay inside the walls')
  if PICTURES:
   person((1.75,-.35),.4);F.picture('bin',[('front',(2.0,1.7,3.9),(.55,.80,0),42),('back',(-2.2,1.8,-2.9),(.1,.70,0),42),('under',(1.3,.10,2.2),(0,.45,0),36)],S)
   for i in(1,2,3):
    lid.rotation_euler[0]=-1.85
    for k in(1,2,3):bpy.data.objects[f'Fill_{k}'].hide_render=k!=i
    bpy.data.worlds.remove(bpy.data.worlds[0]);F.picture('bin',[(f'fill{i}',(.9,2.75,1.6),(.0,.75,0),42)],S,floor=False)
 if 'lorry' in ONLY:
  mat,uv=start('Dustbin lorry');lamp=mat.copy();lamp.name='Beacon';root=bake_lorry(mat,uv,lamp);F.export('dustbin-lorry')
  for o in root.children_recursive:
   if o.type=='MESH':o.data.calc_loop_triangles();print('PIECE',o.name,len(o.data.loop_triangles),[round(d,2) for d in o.dimensions])
  # Hook a bin on and prove nothing passes through anything on the way up.
  bm,buv=F.swatches('Big bin',SWATCH);bm.use_backface_culling=True;sock=bpy.data.objects['BinSocket'];hold=empty('Hooked',sock);broot,lid=bake_bin(bm,buv,'hooked-bin',root=hold)
  tidy=[bpy.data.objects[n] for n in('Body','Cab','Tailgate','PackerCarriage','PackerBlade')];binbody=[o for o in hold.children_recursive if o.type=='MESH' and not o.name.startswith(('Fill','Lid'))];lift=[bpy.data.objects['LiftComb']]
  def cycle(t):
   """t 0..1: the comb rises, then the bin tips; the lid falls open by its own weight."""
   up=min(1,t/.15)*SLIDE[1];ang=TIP*max(0,(t-.15)/.85);pose(ang,up)
   hold.location.z=-SLIDE[0] if up>=SLIDE[0] else -up;lid.rotation_euler[0]=-max(0,ang-pi/2);bpy.context.view_layer.update()
  worst=[]
  for i in range(41):
   cycle(i/40);still=world_tree(tidy);hit=[n for n,os in(('bin',binbody),('lid',[lid]),('comb',lift)) if still.overlap(world_tree(os))]
   clash=world_tree([lid]).overlap(world_tree([o for o in lift]))
   if hit or clash:worst.append((round(i/40,3),hit,len(clash)))
  # The lift turns in its own bearings on the tailgate, so only the comb is held to clearing the lorry.
  print('CLEARANCE',worst or 'nothing touches in 41 steps')
  packs=[]
  for i in range(61):
   t=i/60*4;pose(pack=min(1,max(0,t-1))*PACK_RUN if t<3 else (4-t)*PACK_RUN,blade=min(1,t)*BLADE_OUT if t<2 else max(0,3-t)*BLADE_OUT)
   n=len(world_tree([bpy.data.objects['Tailgate'],bpy.data.objects['Body']]).overlap(world_tree([bpy.data.objects['PackerBlade']])))
   if n:packs.append((round(t,2),n))
  print('PACKER',packs or 'blade clears the hopper all the way round')
  if PICTURES:
   cycle(0);person((2.1,-3.95),-1.7)
   first=True
   def shots(views,size=(960,600)):
    global first
    if not first:bpy.data.worlds.remove(bpy.data.worlds[0])
    F.picture('lorry',views,size,floor=first);first=False
   hold.hide_render=True;show=lambda on:[setattr(o,'hide_render',not on or o.name.startswith('Fill')) for o in hold.children_recursive]
   show(False);shots([('front',(7.4,2.6,9.4),(0,1.45,.2),46),('side',(15.5,1.9,-.1),(0,1.62,-.1),50),('off',(-7.6,3.0,-8.6),(0,1.5,-.2),46),('rear',(1.2,1.9,-10.6),(.2,1.55,-3),48),('nose',(-2.6,1.7,8.2),(-.1,1.45,4),44),('top',(5.2,9.5,-7.0),(0,1.4,-.2),44),('under',(5.5,.35,1.5),(0,.75,-.2),40),('cabside',(-5.6,1.7,5.2),(-.6,1.6,3.0),50)])
   show(True)
   for i,t in enumerate((0,.15,.5,.75,1)):
    cycle(t);bpy.data.objects['HopperLoad'].hide_render=False;shots([(f'lift{i}',(4.6,2.3,-9.0),(-.1,1.65,-4.1),44)])
   cycle(1);shots([('tipside',(8.5,1.9,-4.3),(0,1.8,-4.3),48)])
   show(False);pose(blade=BLADE_OUT*.6,pack=PACK_RUN*.5,load=False);shots([('hopper',(.9,2.9,-7.0),(0,1.5,-3.4),44)]);pose(gate=1.35,load=False);shots([('gate',(5.4,2.4,-9.2),(0,2.2,-2.9),40)])
