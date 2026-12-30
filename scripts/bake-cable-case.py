"""The cable flight case: black panels, silver edging, ball corners, sprung handles and twist latches let into
the panels, a hinged lid, four castors and, for the kit shelf, a pile of black cable inside.
Run: Blender -b -t 3 -P scripts/bake-cable-case.py [-- --pictures DIR] [--check: faces the wrong way round show as holes]
Original design for the game: no maker, badge, label or number is copied or written on it.

glTF space: long side along Z, up Y, ground at y=0, 1 unit = 1 metre. The sizes are TRUNK in src/cable/cable-plan.ts.
Nodes: `box`; `lid`, whose origin is the hinge on the -X side at the top of the box (turn it about Z: 0 is shut, and it
is supplied standing open so that the cable shows); `castor-1`..`castor-4`, which swivel about Y, each with a `wheel`
that rolls about X; `cable`, which a job with a cable of its own leaves out.
The tall slot at the top of each end is on the real ones. What it is for is not known, so nothing goes through it.
"""
from pathlib import Path
# The rigging kit's script holds the tools and the way the pictures are taken.
_src=(Path(__file__).resolve().parent/'bake-rigging-kit.py').read_text();_shots=_src[_src.index('def shots(name)'):_src.index('wanted=[')]
exec(_src.split('# ---- The pickle')[0]);exec(_shots.replace("v(.25,.42,.5,1.15),at,62)","(1.0,.92,1.35),(.20,.56,.55),62)"))
PAINT.update({'panel':('2b2e33',0,.52),'lining':('474c53',0,.97),'edging':('c9cfd5',.3,.38),'zinc':('a3aab1',.3,.4),'dish':('4a5158',.25,.5),'grip':('1a1c1f',0,.8),'cable':('1f2329',0,.6),'tyre':('24272c',0,.8)})
HX,HZ,BASE,TOP=.33,.62,.16,.74;OPEN=1.68;T_=.026;LID=.052
SLOT=(.038,.155) # half its width, and how far down it goes
END=dict(x=.19,y=.50);SIDE=dict(z=.46,y=.33);LATCH=dict(z=.40,y=.672)
def cbox(p,x,y,z,c,b=.002):
 """A block with every edge taken off: (from, to) on each axis."""
 lo=[min(a) for a in (x,y,z)];hi=[max(a) for a in (x,y,z)];b=min(b,*[(h-l)/2.001 for l,h in zip(lo,hi)]);k=len(p.v);idx={}
 for sx in (0,1):
  for sy in (0,1):
   for sz in (0,1):
    s=(sx,sy,sz)
    for ax in range(3):
     v=[(hi[i] if s[i] else lo[i])-(0 if i==ax else (b if s[i] else -b)) for i in range(3)];idx[s,ax]=len(p.v);p.v.append(tuple(v))
 def face(f):
  a,q,r=[Vector(p.v[i]) for i in f[:3]];m=sum((Vector(p.v[i]) for i in f),Vector())/len(f);mid=Vector([(l+h)/2 for l,h in zip(lo,hi)])
  if (q-a).cross(r-a).dot(m-mid)<0:f=f[::-1]
  p.f.append(tuple(f));p.c.append(c)
 for ax in range(3):
  u,v=[i for i in range(3) if i!=ax]
  for s in (0,1):
   def at(a,d):
    t=[0,0,0];t[ax]=s;t[u]=a;t[v]=d;return tuple(t)
   face([idx[at(a,d),ax] for a,d in ((0,0),(1,0),(1,1),(0,1))])
  for a in (0,1):
   for d in (0,1):
    t0=[0,0,0];t0[u]=a;t0[v]=d;t1=list(t0);t1[ax]=1;t0,t1=tuple(t0),tuple(t1);face([idx[t0,u],idx[t1,u],idx[t1,v],idx[t0,v]])
 for s in [(i,j,k_) for i in (0,1) for j in (0,1) for k_ in (0,1)]:face([idx[s,0],idx[s,1],idx[s,2]])
def sheet(p,put,u,y,holes,c):
 """A flat panel with square holes in it. `put(u,y)` is where a point of it goes; it looks the way `put` turns anticlockwise."""
 us=sorted({*u,*[v for h in holes for v in h[0]]});ys=sorted({*y,*[v for h in holes for v in h[1]]})
 for i in range(len(us)-1):
  for j in range(len(ys)-1):
   a,b=(us[i]+us[i+1])/2,(ys[j]+ys[j+1])/2
   if any(h[0][0]<a<h[0][1] and h[1][0]<b<h[1][1] for h in holes):continue
   k=len(p.v);p.v+=[put(*q) for q in ((us[i],ys[j]),(us[i+1],ys[j]),(us[i+1],ys[j+1]),(us[i],ys[j+1]))];p.f.append((k,k+1,k+2,k+3));p.c.append(c)
def poly(p,pts,c):k=len(p.v);p.v+=[tuple(v) for v in pts];p.f.append(tuple(range(k,k+len(pts))));p.c.append(c)
def rounded(w,h,r,n=2):return [(sx*(w-r)+r*cos(a),sy*(h-r)+r*sin(a)) for sx,sy,q in ((1,1,0),(-1,1,1),(-1,-1,2),(1,-1,3)) for a in [pi/2*(q+i/n) for i in range(n+1)]]
def dish(p,put,cu,cy,w,h,deep,frame=.016,c='zinc'):
 """A plate let into a panel: a frame standing just proud, with a tray behind it. `put(u,y,out)`."""
 ring=lambda a,b,r,o:[put(cu+x,cy+y,o) for x,y in rounded(a,b,r)]
 p.rings([ring(w,h,.010,-.0005),ring(w,h,.010,.0016),ring(w-.0012,h-.0012,.009,.0026),ring(w-frame+.001,h-frame+.001,.007,.0026),ring(w-frame,h-frame,.006,.0012),ring(w-frame-.003,h-frame-.003,.005,-deep)],[c,c,c,c,'dish'],(None,'dish'))
 for sx in (-1,1):
  for sy in (-1,1):rivet(p,put,cu+sx*(w-frame*.5),cy+sy*(h-frame*.5))
def rivet(p,put,u,y,r=.0032,o=.0026):
 p.rings([[put(u+q*cos(a),y+q*sin(a),o+l) for a in [2*pi*i/6 for i in range(6)]] for q,l in ((r,0),(r*.7,.0013))],'edging',(None,'edging'))
def handle(p,put,cu,cy):
 """A sprung handle, folded down in its tray: a wire bail with a rubber grip."""
 dish(p,put,cu,cy,.074,.052,.021);o=-.006;q=[(-.046,.026),(-.046,-.008),(-.040,-.016),(-.030,-.018)];q+=[(-a,b) for a,b in q[::-1]]
 p.pipe([put(cu+x,cy+y,o-.004*(y<0)) for x,y in q],.0038,'zinc',6);p.pipe([put(cu-.032,cy-.018,o-.002),put(cu+.032,cy-.018,o-.002)],.0085,'grip',9)
 for s in (-1,1):p.pipe([put(cu+s*.053,cy+.026,o),put(cu+s*.038,cy+.026,o)],.0056,'zinc',7)
def latch(p,put,cu,cy):
 """The bottom half of a twist latch: a tray with the butterfly in it. Its keeper is on the lid."""
 dish(p,put,cu,cy,.042,.052,.013,.011);d=lambda r,o,n=14:[put(cu+r*cos(2*pi*i/n),cy-.004+r*sin(2*pi*i/n),o) for i in range(n)]
 p.rings([d(.0165,-.012),d(.0165,-.007),d(.0145,-.006)],'zinc',(None,'zinc'))
 for s in (-1,1):p.rings([[put(cu+s*(.0125+x*s),cy-.004+y,o) for x,y in rounded(.0115,.010,.005,2)] for o in (-.007,-.0036,-.0026)],'edging',(None,'edging'))
 k=[(-.009,.010),(.009,.010),(.007,.052),(-.007,.052)];p.rings([[put(cu+x,cy+y,o) for x,y in k] for o in (-.006,-.001,.0004)],'zinc',('zinc','zinc'))
def corner(p,x,y,z,up,reach=.050):
 """A ball corner: a ball with a plate down each edge that meets there."""
 sx,sz=(1 if x>0 else -1),(1 if z>0 else -1);r=.027;prof=[(max(.0001,r*cos(a)),r*sin(a)) for a in [-pi/2+pi*i/6 for i in range(7)]];lathe(p,prof,'zinc','y',(x-sx*.017,y-up*.017,z-sz*.017),12)
 e=.0028;ey=(y+up*e,y-up*.003);w=.034
 cbox(p,(x+sx*e,x-sx*.004),(y,y-up*reach),(z,z-sz*w),'zinc',.0012);cbox(p,(x,x-sx*w),(y,y-up*reach),(z+sz*e,z-sz*.004),'zinc',.0012)
def frames():
 """How a spot on each of the four sides is found: along it, up it and out of it. Each turns anticlockwise seen from outside."""
 return {('z',1):lambda u,y,o=0:(u,y,HZ+o),('z',-1):lambda u,y,o=0:(-u,y,-HZ-o),('x',1):lambda u,y,o=0:(HX+o,y,-u),('x',-1):lambda u,y,o=0:(-HX-o,y,u)}
def make_box():
 p=Part();E=.030;rail=.036;w,d=SLOT;r=w
 for (ax,s),put in frames().items():
  end=ax=='z';half=HX if end else HZ
  holes=[((sx*END['x']-.060,sx*END['x']+.060),(END['y']-.038,END['y']+.038)) for sx in (-1,1)]+[((-w,w),(TOP-d,TOP))] if end else [((sz*SIDE['z']-.060,sz*SIDE['z']+.060),(SIDE['y']-.038,SIDE['y']+.038)) for sz in (-1,1)]+[((sz*LATCH['z']-.033,sz*LATCH['z']+.033),(LATCH['y']-.043,LATCH['y']+.043)) for sz in (-1,1)]
  sheet(p,lambda u,y:put(u,y,-.0015),(-half,half),(BASE,TOP),holes,'panel')
  inn=lambda u,y,o=0:put(-u,y,-T_-o)
  sheet(p,inn,(-half+T_,half-T_),(BASE+T_,TOP-.004),[h for h in holes if end and h[1][1]==TOP],'lining')
  for sx in (-1,1):
   if end:handle(p,put,sx*END['x'],END['y'])
   else:handle(p,put,sx*SIDE['z'],SIDE['y']);latch(p,put,sx*LATCH['z'],LATCH['y'])
  # Edging: along the bottom, and along the top either side of the slot.
  def run(a,b,y0,y1):
   q0,q1=put(a,y0,-.020),put(b,y1,.0035);cbox(p,(q0[0],q1[0]),(y0,y1),(q0[2],q1[2]),'edging',.0016)
  run(-half,half,BASE-.002,BASE+E)
  for a,b in (((-half,-w+.0015),(w-.0015,half)) if end else ((-half,half),)):run(a,b,TOP-rail,TOP);cbox(p,*[(min(q),max(q)) for q in zip(put(a,TOP-.012,-T_-.001),put(b,TOP+.0008,-.015))],'edging',.001)
  if end:
   # The slot: straight sides, round at the bottom, right through into the dark.
   arc=[(-w*cos(pi*i/12),TOP-d+r-r*sin(pi*i/12)) for i in range(13)];line=[(-w,TOP)]+arc+[(w,TOP)]
   for a,b in zip(line,line[1:]):poly(p,[put(*a,-.0015),put(*b,-.0015),put(*b,-T_),put(*a,-T_)][::-1],'panel')
   for side in (0,1):
    c0=(-w,TOP-d) if side==0 else (w,TOP-d);half_arc=arc[:7] if side==0 else arc[6:]
    for a,b in zip(half_arc,half_arc[1:]):
     poly(p,[put(*c0,-.0015),put(*b,-.0015),put(*a,-.0015)],'panel');poly(p,[put(*c0,-T_),put(*a,-T_),put(*b,-T_)],'lining')
  for i in range(3 if end else 6):
   u=(i+.5)/(3 if end else 6)*2*half-half
   rivet(p,put,u,BASE+.015,o=.0035)
   if not(end and abs(u)<w+.01) and not(not end and abs(abs(u)-LATCH['z'])<.055):rivet(p,put,u,TOP-.018,o=.0035)
 for sx in (-1,1):
  for sz in (-1,1):
   x,z=sx*HX,sz*HZ;cbox(p,(x+sx*.0045,x-sx*E),(BASE,TOP),(z+sz*.0045,z-sz*.012),'edging',.003);cbox(p,(x+sx*.0045,x-sx*.012),(BASE,TOP),(z+sz*.0045,z-sz*E),'edging',.003)
   corner(p,x+sx*.0045,BASE-.002,z+sz*.0045,-1)
 cbox(p,(-HX,HX),(BASE,BASE+T_),(-HZ,HZ),'lining',.001)
 thing(p,'box',smooth=50)
def make_lid():
 """Built where it lies when shut, in the case's own space; its origin is the hinge."""
 p=Part();y0,y1=TOP,TOP+LID
 cbox(p,(-HX+.001,HX-.001),(y0+.002,y1-.004),(-HZ+.001,HZ-.001),'panel',.001);cbox(p,(-HX+.032,HX-.032),(y0+.0005,y0+.004),(-HZ+.032,HZ-.032),'lining',.0008)
 for a,b,o in ((y0+.0012,y0+.0165,.0035),(y0+.025,y1+.0015,.0045)):
  for s in (-1,1):
   cbox(p,(s*(HX+o),s*(HX-.030)),(a,b),(-HZ-o,HZ+o),'edging',.0022);cbox(p,(-HX-o,HX+o),(a,b),(s*(HZ+o),s*(HZ-.030)),'edging',.0022)
 for sx in (-1,1):
  for sz in (-1,1):corner(p,sx*(HX+.0045),y1+.0015,sz*(HZ+.0045),1,.040)
 # Keepers for the latches, on both long sides, and the hinge knuckles on one.
 for (ax,s),put in frames().items():
  if ax!='x':continue
  for e in (-1,1):
   u=e*LATCH['z'];p.rings([[put(u+x,y0+.026+y,o) for x,y in rounded(.030,.022,.006,3)] for o in (.0030,.0060,.0068)],'zinc',(None,'zinc'));p.rings([[put(u+x,y0+.010+y,o) for x,y in rounded(.012,.005,.002,2)] for o in (.006,.0098,.0106)],'edging',(None,'edging'))
   for k in (-1,1):rivet(p,put,u+k*.021,y0+.036,o=.0068)
 thing(p,'lid',None,(-HX,TOP,0),smooth=50)
 bpy.data.objects['lid'].rotation_euler[1]=-OPEN
def make_castors():
 i=0
 for sx in (-1,1):
  for sz in (-1,1):
   i+=1;x,z=sx*(HX-.08),sz*(HZ-.09);p=Part();cbox(p,(x-.040,x+.040),(BASE-.0065,BASE-.001),(z-.040,z+.040),'zinc',.001);lathe(p,[(.0001,BASE-.024),(.026,BASE-.024),(.029,BASE-.020),(.029,BASE-.0065),(.0001,BASE-.0065)],'zinc','y',(x,0,z),16)
   for s in (-1,1):
    a=x+s*.0265;b=x+s*.0225;o=[(z-.022,BASE-.020),(z+.024,BASE-.020),(z+.044,.062),(z+.040,.050),(z+.024,.047),(z+.014,.056)];ring=lambda q:[(q,h,u) for u,h in (o if s>0 else o[::-1])]
    p.rings([ring(b),ring(a)],'zinc',('zinc','zinc'))
   lathe(p,[(.0001,-.031),(.0075,-.031),(.0075,.031),(.0001,.031)],'edging','x',(x,.058,z+.030),8)
   c=thing(p,'castor-%d'%i,None,(x,0,z),turn=True);w=Part();lathe(w,[(.012,-.017),(.040,-.017),(.050,-.0175),(.056,-.014),(.058,-.008),(.058,.008),(.056,.014),(.050,.0175),(.040,.017),(.012,.017)],'tyre','x',(0,.058,.030),22);lathe(w,[(.0001,-.0178),(.034,-.0178),(.036,-.0168)],'zinc','x',(0,.058,.030),16);lathe(w,[(.036,.0168),(.034,.0178),(.0001,.0178)],'zinc','x',(0,.058,.030),16)
   thing(w,'wheel-%d'%i,c,(0,.058,.030),turn=True)
def make_cable():
 """A figure of eight, turn on turn, as the job lays it."""
 p=Part();n=40;path=[]
 for k in range(9):
  w=sin(k*2.4)*.055;sx,sz=1-.05*(k%3),1-.035*((k*2)%3)
  for j in range(n):
   u=2*pi*j/n;x,z=.225*sin(2*u)*sx,.5*sin(u)*sz;y=BASE+.050+k*.036+.036*j/n+.018*cos(u);path.append((x*cos(w)+z*sin(w)+sin(k*5.1)*.022,y,z*cos(w)-x*sin(w)+cos(k*3.7)*.03))
 # The end is let down inside the top turn.
 x,y,z=path[-1];path+=[(x+.03,y-.02,z+.07),(x+.035,y-.075,z+.13)];rope(p,smoothed(path,.055),.021,'cable',n=6,twist=0);thing(p,'cable')
def make_case():make_box();make_lid();make_castors();make_cable()
fresh();make_case();ground();export('cable-flight-case');shots('cable-flight-case')
