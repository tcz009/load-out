"""The light that goes in a pod: a big moving light on a black box, with a strobe bar in front, on a low
wheeled platform. Built with the tools in bake-changeover-kit.py.
Run: blender -b -t 3 -P scripts/bake-wheel-light.py [-- --picture FILE]
glTF space: x to the item's left, y up, z to its front (the strobe end). 1 unit = 1 metre, ground at y=0.
Nodes: Body; Yoke (pans, stands part-way round as it is left for the road) > Head (tilts); Castor_* > Wheel_*, Brake_*;
Frame, black, and Silver, the same frame in bare metal with a zigzag: the game shows one or the other. Straps, and Slack: the same straps lying in a heap once they are off. The game shows one or the other.
wheel-pod-light-far is the same thing, plainer, in one piece, for the ones across the platform.
Materials of their own: Lens, StrobeFace, StrobeWarm, so the game can light them.
Original design for the game. No maker, name or serial number is copied or written on anything.
"""
import bpy, math, sys, importlib.util
from pathlib import Path
from mathutils import Matrix, Vector
HERE=Path(__file__).resolve().parent
s=importlib.util.spec_from_file_location('kit',HERE/'bake-changeover-kit.py');kit=importlib.util.module_from_spec(s);s.loader.exec_module(kit)
Kit,fillet,solid=kit.Kit,kit.fillet,kit.solid
FAR=False
class Part(kit.Part):
 """Seen from across the platform, edges are sharp and round things have fewer sides."""
 def box(s,x,y,z,w,h,d,c,b=0,**k):
  if FAR and (min(w,h,d)<.0035 and max(w,h,d)<.10 or c=='worn'):return
  super().box(x,y,z,w,h,d,c,0 if FAR else b,**k)
 def prism(s,o,depth,c,b=0,m=None):super().prism(o,depth,c,0 if FAR else b,m)
 def lathe(s,at,axis,profile,c,n=20,turn=0):super().lathe(at,axis,profile,c,max(6,n*2//5) if FAR else n,turn)
 def sweep(s,pts,r,c,n=8,**k):super().sweep(pts[::3]+([pts[-1]] if (len(pts)-1)%3 else []) if FAR and len(pts)>12 else pts,r,c,3 if FAR else n,**k)
pi,sin,cos=math.pi,math.sin,math.cos
kit.SWATCH.update({'tyre':('5f86a3',0,.6),'plyblack':('1b1d20',.05,.72),'worn':('3b3d40',.05,.8),'housing':('16181c',.25,.42),'seam':('07080a',.1,.6),
 'webbing':('8d9196',0,.78),'webdark':('6d7176',0,.82),'cable':('0e0f11',0,.5),'plugblue':('1f6fc4',.05,.42),'stickgreen':('2aa84a',0,.55),'stickyellow':('f2e23c',0,.5),'label':('f1f1ec',0,.6),'ring':('b9c4cc',.9,.16),'glint':('cfe2f2',.1,.12),'deep':('040506',0,.35),'fin':('7d8389',.6,.45)})
W,L=.70,1.20           # platform, across and along. GUESS: judged by eye; src/nye/wheelie-plan.ts UNIT must say the same
DECK=.345              # top of the platform
Z=-.20                 # the light stands behind the middle
SZ=L/2-.27             # and the strobe in front, with clear board before it
PAN=-.30               # and is left turned to one side
PIVOT=(0,1.085,Z)      # the middle of the head
def castor_parts(k,root):
 """Swivel castors with a blue tyre and a brake on the wheel."""
 r=.058;axle=(0,r,-.026)
 f=Part();f.box(0,.158,0,.088,.008,.088,'galv',.002);f.lathe((0,0,0),(0,1,0),[(.128,0),(.128,.026),(.136,.037),(.147,.037),(.154,.028)],'galv',12)
 for x in (-1,1):f.prism([(.026,.132),(-.024,.132),(-.042,.062),(-.036,.046),(-.018,.046),(.006,.078)],.005,'galv',.001,Matrix(((0,0,1,x*.024),(0,1,0,0),(1,0,0,0),(0,0,0,1))))
 f.lathe((-.030,r,-.026),(1,0,0),[(0,0),(0,.009),(.060,.009),(.060,0)],'steel',6)
 w=Part();w.lathe(axle,(1,0,0),[(-.017,.012),(-.017,.036),(-.010,.040),(-.016,.044),(-.016,.052),(-.010,r),(.010,r),(.016,.052),(.016,.044),(.010,.040),(.017,.036),(.017,.012)],['grey','grey','grey','tyre','tyre','tyre','tyre','tyre','grey','grey','grey'],18)
 b=Part();b.prism([(-.082,.096),(-.030,.118),(-.026,.108),(-.076,.084)],.030,'steel',.002,Matrix(((0,0,1,0),(0,1,0,0),(1,0,0,0),(0,0,0,1))));b.box(0,.093,-.083,.044,.007,.020,'red',.002)
 shared=[]
 for q,name,o in ((f,'Castor',(0,.158,0)),(w,'Wheel',axle),(b,'Brake',(0,.112,-.028))):ob=k.obj(q,name,None,o);shared.append((ob.data,name,o));bpy.data.objects.remove(ob)
 for key,x,z,yaw in (('FL',1,1,.0),('FR',-1,1,.22),('BL',1,-1,-.12),('BR',-1,-1,.05)):
  at=(x*(W/2-.075),0,z*(L/2-.085));add=lambda o:(at[0]+o[0],at[1]+o[1],at[2]+o[2]);c=k.place('Castor_'+key,shared[0][0],root,add(shared[0][2]))
  k.place('Wheel_'+key,shared[1][0],c,add(shared[1][2]));k.place('Brake_'+key,shared[2][0],c,add(shared[2][2]));c.rotation_euler[2]=yaw
def frame(p,c='paint'):
 """A welded frame: a rail low down, short uprights, a rail under the board. Black steel, or silver with a zigzag between the rails."""
 for y,h in ((.180,.034),(.306,.030)):
  for x in (-1,1):p.box(x*(W/2-.020),y,0,.034,h,L-.012,c,.003)
  for z in (-1,1):p.box(0,y,z*(L/2-.022),W-.074,h,.034,c,.003)
 for x in (-1,1):
  for z in (-1,0,1):p.box(x*(W/2-.021),.243,z*(L/2-.024),.034,.094,.038,c,.003)
  if c!='paint':
   n=8;e=[-L/2+.05+(L-.10)*i/n for i in range(n+1)]
   for i in range(n):
    if not FAR or i%2==0:p.tube((x*(W/2-.020),.196 if i%2 else .292,e[i]),(x*(W/2-.020),.292 if i%2 else .196,e[i+1]),.0095,c,4 if FAR else 6)
 if c!='paint':
  for z in (-1,1):
   for i in range(4):
    a,b=(-W/2+.05+(W-.10)*j/4 for j in (i,i+1));p.tube((a,.196 if i%2 else .292,z*(L/2-.022)),(b,.292 if i%2 else .196,z*(L/2-.022)),.0095,c,4 if FAR else 6)
def platform(p):
 """Black board, and the plates the castors are bolted to."""
 for x in (-1,1):
  p.box(x*(W/2-.075),.168,L/2-.085,.105,.010,.105,'steel',.002);p.box(x*(W/2-.075),.168,-L/2+.085,.105,.010,.105,'steel',.002)
 p.box(0,.306,0,W-.074,.024,.034,'paint',.002)
 p.box(0,DECK-.012,0,W,.024,L,'plyblack',.004)
 # Knocked corners and edges, where it has met a few ramps.
 for x,z,w,d in ((-W/2+.028,L/2-.004,.05,.010),(W/2-.05,L/2-.004,.07,.008),(W/2-.004,.21,.009,.09),(-W/2+.004,-.30,.009,.12),(W/2-.004,-.42,.009,.06)):p.box(x,DECK-.004,z,w,.0092,d,'worn',.001)
def light_base(p):
 base=p
 """The black box it is screwed to, and the foot of the light with its cooling ribs."""
 B=DECK+.205;p.box(0,DECK+.1025,Z,.40,.205,.42,'plyblack',.004)
 for x in (-1,1):p.box(x*.2008,DECK+.12,Z,.0016,.030,.105,'seam')
 rows=[]
 for y,i in ((B,.006),(B+.006,0),(B+.088,0),(B+.112,.018),(B+.120,.050)):rows.append(kit.oval(0,y,Z,.185-i,.165-i,28,5))
 p.loft(rows,'housing')
 for i in range(13):
  for x in (-1,1):p.box(x*.1845,B+.047,Z-.108+i*.018,.007,.058,.007,'seam')
 p.box(0,B+.050,Z+.1655,.150,.046,.003,'seam',.001);p.box(-.030,B+.052,Z+.1672,.060,.026,.002,'graphite');
 for i in range(4):p.disc((.022+i*.014,B+.052,Z+.1678),(0,0,1),.0042,'grey',8)
 # Neck, and the big U it tilts in.
 p=Part()
 p.lathe((0,B+.118,Z),(0,1,0),[(0,.115),(.012,.115),(.018,.100),(.030,.100)],'seam',22)
 y0=B+.146;top=PIVOT[1]+.055;out,inn=.262,.206;o=[(-out,top)];n=8
 for i in range(n+1):a=pi+pi/2*i/n;o.append((-out+.105+.105*cos(a),y0+.105+.105*sin(a)))
 for i in range(n+1):a=1.5*pi+pi/2*i/n;o.append((out-.105+.105*cos(a),y0+.105+.105*sin(a)))
 o+=[(out,top),(out-.012,top+.026),(inn+.008,top+.026),(inn,top)]
 R=.150
 for i in range(n+1):a=2*pi-pi/2*i/n;o.append((inn-R+R*cos(a),y0+.052+R+R*sin(a)))
 for i in range(n+1):a=1.5*pi-pi/2*i/n;o.append((-inn+R+R*cos(a),y0+.052+R+R*sin(a)))
 o+=[(-inn,top),(-inn-.008,top+.026),(-out+.012,top+.026)]
 # The U in slices, so every face stays a simple one.
 half=n+1;outer=o[:1]+o[1:1+2*half]+[(out,top)];inner=[(inn,top)]+[q for q in o[2*half+5:2*half+5+2*half]]+[(-inn,top)];inner=inner[::-1]
 m=len(outer);d=.070;q=Part()
 for i in range(m-1):
  a,b,c2,e=outer[i],outer[i+1],inner[i+1],inner[i]
  q.closed([(a[0],a[1],Z-d),(b[0],b[1],Z-d),(c2[0],c2[1],Z-d),(e[0],e[1],Z-d),(a[0],a[1],Z+d),(b[0],b[1],Z+d),(c2[0],c2[1],Z+d),(e[0],e[1],Z+d)],[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],'housing')
 # No walls between the slices.
 keep=[(f,c) for k_,(f,c) in enumerate(zip(q.f,q.c)) if k_%6 not in (3,5)];q.f=[f for f,_ in keep];q.c=[c for _,c in keep];q.u=[None]*len(keep);weld(q);p.join(q)
 for x in (-1,1):
  p.box(x*(out+inn)/2,top+.004,Z,out-inn+.010,.058,.156,'housing',.012)
  p.lathe((x*(out-.004),PIVOT[1],Z),(x,0,0),[(0,.054),(.012,.054),(.016,.046),(.016,0)],['seam','housing','housing'],18)
  p.box(x*(out+.0008),y0+.125,Z,.0025,.10,.080,'seam');p.box(x*(out+.0015),y0+.215,Z,.004,.006,.110,'seam')
  # Fold-down grab handle on the outside of each arm.
  p.sweep(fillet([(x*out,PIVOT[1]-.082,Z-.050),(x*(out+.030),PIVOT[1]-.088,Z-.050),(x*(out+.030),PIVOT[1]-.088,Z+.050),(x*out,PIVOT[1]-.082,Z+.050)],.012,3),.0062,'steel',7)
 yoke,p=p,base
 sticker(p,(.115,B+.045,Z+.167),(1,0,0),(0,1,0),.050,.042);sticker(p,(.1882,B+.045,Z+.135),(0,0,-1),(0,1,0),.040,.042)
 return B,yoke
def weld(q):
 """Corners in the same place become one, so a curve made in slices shades as a curve."""
 at={};v=[];to=[]
 for c in q.v:
  key=tuple(round(n,5) for n in c)
  if key not in at:at[key]=len(v);v.append(c)
  to.append(at[key])
 q.v=v;q.f=[tuple(to[i] for i in f) for f in q.f]
def sticker(p,at,u,v,w,h):
 """Green and yellow number tag, blank."""
 a,u,v=Vector(at),Vector(u),Vector(v);n=u.cross(v)*.0009;P=lambda x,y,k=1:a+u*x*w+v*y*h+n*k
 p.add([P(-.5,-.5),P(.5,-.5),P(.5,.5),P(-.5,.5)],[(0,1,2,3)],'stickgreen')
 for x in (-.42,.18):p.add([P(x-.08,-.5,1.8),P(x+.16,-.5,1.8),P(min(.5,x+.46),.5 if x<0 else .33,1.8),P(x+.22,.5,1.8)],[(0,1,2,3)],'stickyellow')
def head():
 """A long barrel with a deep hood in front of the lens, ribbed and rounded at the back. It points along +z."""
 p=Part();x,y,z=PIVOT
 p.lathe((x,y,z),(0,0,1),[(-.312,0),(-.312,.104),(-.302,.134),(-.274,.152),(-.225,.159),(-.150,.166),(-.040,.172),(.110,.172),(.126,.166),(.130,.166),(.136,.176),(.225,.182),(.288,.182),(.294,.176),(.288,.168)],['housing']*9+['seam']+['housing']*4,30)
 for i in range(9):
  zz=z-.262+i*.020;r=.1555+.015*min(1,(i*.020)/.12)
  for a0,a1 in ((.30,pi-.30),(pi+.45,2*pi-.45)):
   m=7;pts=[(x+cos(a0+(a1-a0)*t/m)*r,y+sin(a0+(a1-a0)*t/m)*r,zz) for t in range(m+1)];p.sweep(pts,.0048,'seam',3)
 for s in (-1,1):p.box(x+s*.186,y,z,.032,.110,.120,'housing',.010)
 p.box(x,y+.171,z+.02,.090,.010,.150,'seam',.004)
 # Down the barrel: black walls, a bright ring well inside, the dark spider that holds its middle, and right at
 # the bottom the glass that lights up. Two hard reflections lie where the front glass is.
 p.lathe((x,y,z),(0,0,1),[(.288,.168),(.215,.156),(.130,.150),(.050,.146)],'deep',30)
 p.lathe((x,y,z),(0,0,1),[(.088,.147),(.104,.128),(.090,.106),(.074,.100)],'ring',30)
 p.lathe((x,y,z),(0,0,1),[(.080,.046),(.120,.040),(.128,.026),(.128,0)],'deep',14)
 for i in range(3):
  a=pi/2+2*pi*i/3;d=Vector((cos(a),sin(a),0));p.tube(Vector((x,y,z+.100))+d*.036,Vector((x,y,z+.092))+d*.140,.0085,'deep',5)
 for a0,a1,r0,r1 in ((.55,1.35,.128,.143),(3.75,4.25,.112,.121)):
  m=4 if FAR else 9;P=[];F=[]
  for i in range(m+1):
   a=a0+(a1-a0)*i/m;k=sin(pi*i/m);mid=(r0+r1)/2;h=(r1-r0)/2*k;P+=[(x+cos(a)*(mid-h),y+sin(a)*(mid-h),z+.205),(x+cos(a)*(mid+h),y+sin(a)*(mid+h),z+.205)]
  F=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(m)];p.add(P,F,'glint')
 g=Part();g.lathe((x,y,z),(0,0,1),[(.052,.147),(.060,.090),(.064,0)],'lens',30);return p,g
def strobe(p):
 """A wide strobe on its own foot at the front edge, leaning back a touch."""
 zc=SZ;y0=DECK;half=.225;t=.20;R=Matrix.Rotation(-t,4,'X');at=Vector((0,y0+.170,zc));M=Matrix.Translation(at)@R
 p.box(0,y0+.034,zc-.018,.400,.068,.150,'housing',.012)
 for s in (-1,1):
  p.prism([(-.045,0),(.045,0),(.045,.130),(.030,.165),(-.030,.165),(-.045,.130)],.026,'housing',.004,Matrix(((0,0,1,s*(half+.018)),(0,1,0,y0+.030),(1,0,0,zc-.018),(0,0,0,1))))
  p.lathe((s*(half+.030),y0+.155,zc-.018),(s,0,0),[(0,.030),(.008,.030),(.011,.022),(.011,0)],'seam',14)
 q=Part();q.box(0,0,0,half*2,.250,.070,'housing',.010)
 for s in (-1,1):q.box(s*(half-.009),0,.038,.018,.250,.014,'housing',.003);q.box(0,s*.117,.038,half*2-.030,.016,.014,'housing',.003)
 for i in range(17):q.box(-.192+i*.024,0,-.047,.006,.210,.028,'fin')
 p.join(q,M);sticker(p,(half+.0322,y0+.060,zc-.018),(0,0,-1),(0,1,0),.046,.042)
 f=Part();w=Part();b=Part()
 for s in (-1,1):f.box(0,s*.0625,.0375,half*2-.040,.091,.003,'strobeface')
 for yy in (-.0075,.0075):w.box(0,yy,.039,half*2-.040,.0095,.004,'strobewarm')
 p2=Part();p2.box(0,0,.0362,half*2-.040,.034,.002,'seam');p.join(p2,M)
 out=Part();out.join(f,M);out.join(w,M);return out
def web(p,pts,x_dir,c='webbing',w=.036,t=.0022):
 """A flat strap along a line of points, `x_dir` across it."""
 u=Vector(x_dir).normalized()*w/2;P=[Vector(q) for q in pts];rows=[]
 for i,q in enumerate(P):
  d=(P[min(len(P)-1,i+1)]-P[max(0,i-1)]).normalized();n=d.cross(u).normalized()*t/2;rows.append([q-u-n,q+u-n,q+u+n,q-u+n])
 p.loft(rows,c)
def straps(p,B):
 # Over the foot of the light, down both sides of the box, and under the board.
 for z in (Z-.118,):
  e=.0025;y=B+.090;web(p,[(-W/2-e,DECK-.050,z),(-W/2-e,DECK+.001,z),(-W/2+.012,DECK+.010,z),(-.206,B-.012,z),(-.200,B+.002,z),(-.189,B+.010,z),(-.189,y,z),(-.168,B+.118,z),(0,B+.1225,z),(.168,B+.118,z),(.189,y,z),(.189,B+.010,z),(.200,B+.002,z),(.206,B-.012,z),(W/2-.012,DECK+.010,z),(W/2+e,DECK+.001,z),(W/2+e,DECK-.050,z)],(0,0,1))
 # Its ratchet, lying on the strap.
 a=Vector((.262,DECK+.118,Z-.118));d=Vector((W/2-.012-.206,DECK+.010-B+.012,0)).normalized();n=Vector((-d.y,d.x,0));n=n if n.y>0 else -n;m=Matrix((d,n,Vector((0,0,1)))).transposed().to_4x4();m.translation=a+n*.012
 q=Part()
 for s in (-1,1):q.box(0,0,s*.026,.098,.022,.0035,'galv',.001);q.box(.030,.018,s*.023,.080,.014,.003,'galv',.001)
 for xx in (-.040,-.012,.018):q.tube((xx,0,-.028),(xx,0,.028),.0058,'steel',7)
 q.tube((.066,.020,-.028),(.066,.020,.028),.0072,'iron',7);p.join(q,m)
 # A loose tail thrown over the box, and one from each side of the strobe to the edge of the platform.
 web(p,[(.204,B-.02,Z-.02),(.212,B+.004,Z+.02),(.196,B+.009,Z+.075),(.205,B-.010,Z+.120),(.222,B-.075,Z+.150),(.236,DECK+.050,Z+.190),(.250,DECK+.006,Z+.245),(.255,DECK+.004,Z+.300)],(1,0,.25),'webdark')
 for q in (-1,1):
  z=SZ-.018;web(p,[(q*.262,DECK+.120,z),(q*.272,DECK+.112,z-.004),(q*.330,DECK+.012,z-.045),(q*(W/2-.006),DECK+.004,z-.055),(q*(W/2+.0025),DECK+.001,z-.057),(q*(W/2+.0025),DECK-.045,z-.057)],(0,0,1))
def slack(p):
 """The same straps once they are off: folded over and over in a heap on the clear board, the ratchet on top."""
 for n,(x,z,w,turn,c) in enumerate(((-.085,.120,.150,.35,'webbing'),(.105,.135,.130,-.5,'webdark'))):
  pts=[];y=DECK+.006
  for i in range(7):
   a=turn+.16*sin(i*2.1+n);q=1 if i%2 else -1;d=(cos(a),sin(a));o=(.012*sin(i*1.7+n),.014*cos(i*2.3+n));h=w*(.5+.10*sin(i*1.3))
   pts+=[(x+o[0]-q*d[0]*h,y,z+o[1]-q*d[1]*h),(x+o[0],y+.004,z+o[1]),(x+o[0]+q*d[0]*h,y+.002,z+o[1]+q*d[1]*h),(x+o[0]+q*d[0]*(h+.010),y+.007,z+o[1]+q*d[1]*(h+.010))];y+=.0085
  web(p,pts,(-sin(turn),0,cos(turn)),c)
 m=Matrix.Translation((-.080,DECK+.078,.120))@Matrix.Rotation(.9,4,'Y')@Matrix.Rotation(.10,4,'Z');q=Part()
 for t in (-1,1):q.box(0,0,t*.026,.098,.022,.0035,'galv',.001);q.box(.030,.018,t*.023,.080,.014,.003,'galv',.001)
 for xx in (-.040,-.012,.018):q.tube((xx,0,-.028),(xx,0,.028),.0058,'steel',7)
 q.tube((.066,.020,-.028),(.066,.020,.028),.0072,'iron',7);p.join(q,m)
def cables(p):
 """Loose coils both sides of the box and behind it, a blue plug, ends hanging over the edges, and the lead up to the light."""
 import random
 r=random.Random(7)
 def coil(x,z,rx,rz,turns,n,lift,lead=()):
  pts=list(lead)
  for i in range(turns*n+1):
   a=2*pi*i/n;k=i/(turns*n);wob=1+.13*sin(3.1*i/n+x*9)+.06*r.random();pts.append((x+cos(a)*rx*wob,DECK+.010+lift*k+.012*sin(a*1.5+x*7)+.005*r.random(),z+sin(a)*rz*wob))
  p.sweep(pts,.0074,'cable',4)
 coil(-.274,Z+.045,.050,.150,6,12,.070,[(-.300,DECK+.012,.150),(-.245,DECK+.010,.120)]);coil(.274,Z+.050,.050,.145,5,12,.058)
 coil(-.240,-L/2+.095,.075,.060,3,10,.034);coil(.235,-L/2+.095,.078,.062,4,10,.044)
 p.lathe((-.300,DECK+.026,.140),(-.45,0,.9),[(0,0),(0,.014),(.030,.020),(.036,.025),(.074,.025),(.076,.020),(.070,0)],['cable','cable','plugblue','plugblue','plugblue','seam'],12)
 # Ends that have slid off the edge, each with its black plug.
 for q,z,drop,back in ((1,-.47,.150,.05),(-1,-.44,.105,.06),(1,.055,.120,-.07),(-1,.065,.165,-.05)):
  e=q*(W/2+.010);p.sweep(fillet([(q*.262,DECK+.020,z+back),(q*.318,DECK+.016,z+back*.4),(e,DECK+.008,z),(e+q*.003,DECK-drop,z-.012)],.022,3),.0068,'cable',4)
  p.lathe((e+q*.003,DECK-drop+.004,z-.012),(0,-1,0),[(0,.006),(.004,.012),(.052,.012),(.054,0)],'housing',7)
 p.sweep(fillet([(.255,DECK+.060,Z-.105),(.235,DECK+.16,Z-.175),(.215,DECK+.262,Z-.190),(.120,DECK+.255,Z-.180)],.05,4),.0072,'cable',5)
def label(p):
 """White cards: on the front edge, and behind the box under the eyes of whoever pushes. The game writes the pod on them."""
 p.box(-.02,DECK+.0012,L/2-.052,.190,.0018,.062,'label');p.box(0,DECK+.0012,-L/2+.075,.236,.0018,.080,'label')
def unit(far=False):
 global FAR
 FAR=far;kit.OUT=HERE.parent/'public/assets/festival-kit/models'
 k=Kit('wheel-pod-light'+('-far' if far else ''),(),lambda:{'lens':solid('Lens','0a1018',.2,.08),'strobeface':solid('StrobeFace','e9eceb',0,.42),'strobewarm':solid('StrobeWarm','e8b85a',0,.45)})
 r=k.place('WheelPodLight');p=Part();platform(p);black=Part();frame(black);silver=Part();frame(silver,'galv');B,yoke=light_base(p);face=strobe(p);on=p if far else Part();straps(on,B);cables(p);label(p);h,g=head();neck=(0,B+.118,Z)
 if far:
  # All one piece, bar the glass and the strobe's face.
  M=Matrix.Translation((0,0,Z))@Matrix.Rotation(PAN,4,'Y')@Matrix.Translation((0,0,-Z));p.join(yoke,M);p.join(h,M);face.join(g,M)
  for x in (-1,1):
   for z in (-1,1):
    X,F=x*(W/2-.075),z*(L/2-.085);p.lathe((X-.016,.058,F-.026),(1,0,0),[(0,0),(0,.058),(.032,.058),(.032,0)],['grey','tyre','grey'],24);p.box(X,.115,F-.012,.054,.09,.05,'galv')
  k.obj(p,'Body',r,smooth=38,weighted=False);k.obj(black,'Frame',r,weighted=False);k.obj(silver,'Silver',r,weighted=False);k.obj(face,'Lit',r,weighted=False);k.export();return
 k.obj(p,'Body',r,smooth=38);k.obj(face,'Strobe',r,weighted=False);off=Part();slack(off);k.obj(black,'Frame',r,smooth=38);k.obj(silver,'Silver',r,smooth=38);k.obj(on,'Straps',r,smooth=38);k.obj(off,'Slack',r,smooth=38)
 y=k.obj(yoke,'Yoke',r,neck,smooth=38);o=k.obj(h,'Head',y,PIVOT,smooth=40);k.obj(g,'Glass',o,PIVOT,weighted=False);y.rotation_euler[2]=PAN;castor_parts(k,r);k.export()
def picture(file):
 """A quick look at it, lit like a street at night, from the front corner."""
 from math import radians
 sc=bpy.context.scene;sc.render.engine='BLENDER_EEVEE' if 'BLENDER_EEVEE' in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items else 'BLENDER_EEVEE_NEXT'
 w=bpy.data.worlds.new('w');w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.20,.24,.34,1);w.node_tree.nodes['Background'].inputs[1].default_value=.9;sc.world=w
 me=bpy.data.meshes.new('g');me.from_pydata([(-6,-6,0),(6,-6,0),(6,6,0),(-6,6,0)],[],[(0,1,2,3)]);me.materials.append(solid('ground','77706a',0,.8));bpy.context.collection.objects.link(bpy.data.objects.new('g',me))
 for loc,e,size,c in (((2.2,2.6,3.6),190,.7,(1,.93,.80)),((-2.4,-3.0,2.4),150,1.2,(.95,.97,1)),((3.2,-2.0,1.4),60,1.0,(.75,.85,1))):
  d=bpy.data.lights.new('l','AREA');d.energy=e;d.size=size;d.color=c;o=bpy.data.objects.new('l',d);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((0,0,.6))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
 sc.render.resolution_x,sc.render.resolution_y=900,1000;sc.view_settings.view_transform='AgX';sc.render.image_settings.file_format='JPEG'
 for i,(loc,look,lens) in enumerate((((-1.45,-2.50,1.62),(0,.0,.60),44),((1.9,1.9,1.5),(0,.05,.62),46),((-.35,-1.75,1.30),(-.03,.10,1.02),62),((.25,1.35,1.75),(0,.35,.62),46))):
  c=bpy.data.cameras.new('c');c.lens=lens;o=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler();sc.camera=o;sc.render.filepath=file.replace('.jpg',f'-{i}.jpg');bpy.ops.render.render(write_still=True)
if __name__=='__main__':
 unit(True)
 if '--far' in sys.argv:sys.exit()
 unit()
 if '--slack' in sys.argv:bpy.data.objects['Straps'].hide_render=True
 elif '--picture' in sys.argv:bpy.data.objects['Slack'].hide_render=True
 if '--silver' in sys.argv:bpy.data.objects['Frame'].hide_render=True
 elif '--picture' in sys.argv:bpy.data.objects['Silver'].hide_render=True
 a=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
 if '--picture' in a:picture(a[a.index('--picture')+1])
