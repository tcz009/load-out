"""Rigging hand kit: the pickle (a small motor control on a lead), a rope with its pulley, a rope
and kit bag, a tag line with a snap hook, and a padded sleeve for the edges of a roof beam.
Run: Blender -b -t 3 -P scripts/bake-rigging-kit.py [-- pickle pulley bag line pad] [--pictures DIR] [--check: faces the wrong way round show as holes]
Original designs for the game: no real make, model, badge, rating or number is copied or written on anything.

glTF space: x to the item's left, y up, z to its front. 1 unit = 1 metre, ground at y=0. Plain
materials with no pictures, so a job can fuse a whole item into one draw (src/plant/fuse.ts).
Nodes the game uses: `pickle` (origin in the middle of the grip, buttons towards its own +Z, lead out of
the bottom) with `button-up` and `button-down`; `lead`; `wheel` in the pulley, which turns about its own Y;
`rope` in the bag; `gate` on the snap hook. The sleeve goes round a beam .2 wide and .2 high.
"""
import random
import bmesh
from pathlib import Path
# The stacking chair's script holds the tools. Everything above its own first shape is shared.
exec((Path(__file__).resolve().parent/'bake-stacking-chair.py').read_text().split("fresh();p=chair()")[0])
OUT=ROOT/'public/assets/blueprint-kit/models';THUMBS=ROOT/'public/assets/blueprint-kit/images'
# name: colour, metal, roughness
PAINT={'yellow':('e8ab17',0,.48),'black':('17191c',0,.72),'rubber':('25282c',0,.86),'white':('eef0ee',0,.5),'green':('2f9b52',0,.42),'red':('c8322b',0,.42),
 'steel':('b9c0c7',.9,.3),'dark-steel':('565d65',.85,.42),'blue':('2b5fa8',.15,.45),'rope':('e9e4d6',0,.88),'tracer':('2b62b5',0,.85),
 'line':('ee6a1f',0,.85),'line-tracer':('1c1e21',0,.85),'canvas':('46543f',0,.94),'canvas-dark':('2f392b',0,.95),'webbing':('d98a2b',0,.82),'inside':('20261d',0,.96),
 'sack':('b48d56',0,.96),'sack-dark':('8d6b3d',0,.96),'tie':('d9541e',0,.8),'brass':('c99a3c',.9,.32)}
def paint(name):
 m=bpy.data.materials.get(name)
 if m:return m
 c,metal,rough=PAINT[name];m=bpy.data.materials.new(name);m.use_nodes=True;m.use_backface_culling='--check' in sys.argv;b=m.node_tree.nodes['Principled BSDF']
 b.inputs['Base Color'].default_value=(*[lin(int(c[i:i+2],16)/255) for i in (0,2,4)],1);b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough;return m
def thing(part,name,parent=None,at=(0,0,0),smooth=62,turn=False):
 """A mesh node from a part; `at` is its origin, in the same space as its points. `turn`: have every face look outwards."""
 me=bpy.data.meshes.new(name);o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
 me.from_pydata([(p[0]-at[0],-(p[2]-at[2]),p[1]-at[1]) for p in part.v],[],part.f);names=list(dict.fromkeys(part.c))
 for n in names:me.materials.append(paint(n))
 for poly,c in zip(me.polygons,part.c):poly.material_index=names.index(c)
 me.validate()
 if turn:bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
 me.shade_smooth();me.set_sharp_from_angle(angle=math.radians(smooth));me.update();o.parent=parent;o.location=(at[0],-at[2],at[1]);return o
def smoothed(points,step=.02,closed=False):
 """An even walk along a soft curve through the points."""
 p=[Vector(q) for q in points];out=[];n=len(p)
 for i in range(n-1):
  a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(n-1,i+2)];k=max(2,round((c-b).length/step*1.6))
  for j in range(k):
   t=j/k;out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
 out.append(p[-1]);even=[out[0]];gone=0
 for a,b in zip(out,out[1:]):
  gone+=(b-a).length
  if gone>=step:even.append(b);gone=0
 if (even[-1]-out[-1]).length<step*.4 and len(even)>1:even.pop()
 even.append(out[-1]);return even
def rope(p,path,r,c,tracer=None,n=6,twist=22,whip=None):
 """Rope or cable: a tube whose coloured strand winds round it. `whip` colours a few centimetres at each end."""
 q=[Vector(v) for v in path];side=None;rings=[]
 for i,v in enumerate(q):
  d=(q[min(len(q)-1,i+1)]-q[max(0,i-1)]).normalized();side=(d.cross(Vector((0,1,0))) if abs(d.y)<.8 else d.cross(Vector((1,0,0)))) if side is None else side-d*side.dot(d)
  side.normalize();up=d.cross(side);t=math.radians(twist)*i;rings.append([v+(side*cos(2*pi*k/n+t)+up*sin(2*pi*k/n+t))*r for k in range(n)])
 k=len(p.v);p.v+=[tuple(v) for g in rings for v in g];m=len(rings)
 for i in range(m-1):
  end=whip and (i<2 or i>=m-3)
  for j in range(n):p.f.append((k+i*n+j,k+i*n+(j+1)%n,k+(i+1)*n+(j+1)%n,k+(i+1)*n+j));p.c.append(whip if end else tracer if tracer and j==0 else c)
 for r0,flip in ((k,True),(k+(m-1)*n,False)):
  f=tuple(range(r0,r0+n));p.f.append(f[::-1] if flip else f);p.c.append(whip or c)
def coil(cx,cz,R,r,slots,y=0,start=0,wobble=.004,steps=26,squash=1):
 """Rope laid down turn on turn. Each slot is how far out and how high, in ropes; it moves over to the next one near the end of a turn."""
 out=[];g=2.06*r
 for k,s in enumerate(slots):
  nxt=slots[min(len(slots)-1,k+1)]
  for j in range(steps):
   u=j/steps;e=max(0,(u-.72)/.28);e=e*e*(3-2*e);a=start+2*pi*u;rho=R+g*(s[0]+(nxt[0]-s[0])*e)+wobble*sin(3*a+.6);h=y+r+g*.9*(s[1]+(nxt[1]-s[1])*e)
   out.append((cx+rho*cos(a),h,cz+rho*sin(a)*squash))
 return out
def ground():
 """Down on the floor, whatever the shapes came to."""
 bpy.context.view_layer.update();low=min((o.matrix_world@v.co).z for o in bpy.data.objects if o.type=='MESH' for v in o.data.vertices)
 for o in bpy.data.objects:
  if not o.parent:o.location.z-=low
def leave(turns,way):
 """Off the end of a coil in the direction it was going, a little outwards: (how far on, how high)."""
 a,b=Vector(turns[-2]),Vector(turns[-1]);d=b-a;d.y=0;d.normalize();o=Vector((-d.z,0,d.x));c=sum((Vector(t) for t in turns),Vector())/len(turns);o=o if (b-c).dot(o)>0 else -o
 return [tuple(Vector((b.x,h,b.z))+d*l+o*l*.22) for l,h in way]
def lathe(p,profile,c,axis='y',at=(0,0,0),n=28,cap=(None,None)):
 """A turned part: (radius, along) pairs."""
 def put(r,l,a):
  u,v=r*cos(a),r*sin(a);q={'y':(v,l,u),'z':(u,v,l),'x':(l,u,v)}[axis];return tuple(q[i]+at[i] for i in range(3))
 p.rings([[put(r,l,2*pi*k/n) for k in range(n)] for r,l in profile],c,cap)
def slab(p,outline,y0,y1,c,edge=.0008):
 """A flat plate with its edges just taken off. `outline` goes round in x and z."""
 n=len(outline);mx=sum(q[0] for q in outline)/n;mz=sum(q[1] for q in outline)/n
 def ring(y,e):return [(mx+(x-mx)*(1-e/max(.001,math.hypot(x-mx,z-mz))),y,mz+(z-mz)*(1-e/max(.001,math.hypot(x-mx,z-mz)))) for x,z in outline]
 a=sum(outline[i][0]*outline[(i+1)%n][1]-outline[(i+1)%n][0]*outline[i][1] for i in range(n));o=outline
 if a>0:outline=o[::-1]
 p.rings([ring(y0,edge),ring(y0+edge,0),ring(y1-edge,0),ring(y1,edge)],c,(c if isinstance(c,str) else c[0],c if isinstance(c,str) else c[-1]))
def band(p,path,outs,w,t,c):
 """Webbing: a flat band along a path. `outs` is which way its face looks at each point."""
 q=[Vector(v) for v in path];n=len(q);k=len(p.v)
 for i,v in enumerate(q):
  d=(q[min(n-1,i+1)]-q[max(0,i-1)]).normalized();o=Vector(outs[i] if isinstance(outs,list) else outs);o=(o-d*o.dot(d)).normalized();s=d.cross(o)
  for a,b in ((-1,1),(1,1),(1,-1),(-1,-1)):p.v.append(tuple(v+s*a*w/2+o*b*t/2))
 for i in range(n-1):
  for j in range(4):a,b=k+4*i+j,k+4*i+(j+1)%4;p.f.append((a,a+4,b+4,b));p.c.append(c)
 p.f+=[(k,k+1,k+2,k+3),tuple(k+4*(n-1)+j for j in (3,2,1,0))];p.c+=[c,c]

# ---- The pickle ----------------------------------------------------------------
BUTTON={'up':.047,'down':.017};FACE=.0195;HEEL=-.083
def pickle():
 p=Part();S=lambda w,d,y,n=24:[(x,y,z) for x,z in oval(w,d,n,3.2)]
 # From the heel up: a rubber boot, the waisted yellow grip, and a rubber cap over the top.
 p.rings([S(.030,.026,HEEL),S(.038,.033,HEEL+.003),S(.041,.0365,HEEL+.010),S(.0405,.036,HEEL+.022)],'rubber',('rubber',None))
 p.rings([S(.0405,.036,HEEL+.022),S(.0388,.0345,HEEL+.023),S(.0375,.0335,-.036),S(.0385,.0355,-.012),S(.0430,.0385,.006),S(.0440,.0390,.020),S(.0440,.0390,.062),S(.0432,.0382,.066)],'yellow')
 p.rings([S(.0432,.0382,.066),S(.0452,.0402,.067),S(.0452,.0402,.076),S(.042,.037,.082),S(.033,.028,.0855)],'rubber',(None,'rubber'))
 # Grip ribs at the back, a raised collar round each button and two screws.
 for i in range(6):y=-.044+i*.0085;p.pipe([(-.011,y,-.0168-.0012*(i/5)),(0,y,-.0176-.0012*(i/5)),(.011,y,-.0168-.0012*(i/5))],.0016,'rubber',6)
 for y in BUTTON.values():lathe(p,[(.0148,-.002),(.0148,.0022),(.0138,.0032),(.0118,.0032),(.0114,.0018),(.0114,-.001)],'black','z',(0,y,FACE),28)
 for y in (-.050,.0605):lathe(p,[(.0026,-.003),(.0026,.0006),(.0018,.0011)],'dark-steel','z',(0,y,.0166 if y<0 else FACE-.0002),12,(None,'dark-steel'))
 # Where the lead goes in: a ribbed boot that gets thinner.
 lathe(p,[(.0082,HEEL+.004),(.0082,HEEL-.004),*[(r,HEEL-.004-.0032*i-o) for i in range(6) for r,o in ((.0076-.0005*i,0),(.0076-.0005*i,.0016),(.0060-.0004*i,.0019),(.0060-.0004*i,.0030))],(.0036,HEEL-.026)],'black','y',(0,0,0),18,(None,'black'))
 return p
def button(which):
 y=BUTTON[which];p=Part();c='green' if which=='up' else 'red';s=1 if which=='up' else -1
 lathe(p,[(.0108,-.002),(.0108,.0036),(.0098,.0048),(.006,.0053)],c,'z',(0,y,FACE),26,(None,c))
 # The arrow stands just proud of the button.
 tri=[(0,.0060),(-.0058,-.0032),(.0058,-.0032)];k=len(p.v);p.v+=[(x*s,y+v*s,FACE+z) for z in (.0044,.0059) for x,v in tri];p.f+=[(k+3,k+4,k+5),*[(k+i,k+(i+1)%3,k+3+(i+1)%3,k+3+i) for i in range(3)]];p.c+=['white']*4;return p
def make_pickle():
 body=thing(pickle(),'pickle',turn=True)
 for w in BUTTON:thing(button(w),'button-'+w,body,(0,BUTTON[w],FACE))
 # In the box it lies on its back, buttons up, with its lead coiled beside it.
 low=.0215;body.rotation_euler[0]=-pi/2;body.location=(-.10,-.02,low);r=.0036
 # The lead comes in on the outside of its coil, goes inwards on the floor and back out on top.
 lead=Part();turns=coil(.055,.02,.070,r,[(3,0),(2,0),(1,0),(0,0),(.5,1),(1.5,1),(2.5,1)],0,pi*.60,.0022,34)[:-15];z=.02-HEEL
 path=smoothed([(-.10,low,z+.020),(-.10,low*.86,z+.034),(-.0975,low*.5,z+.050),(-.090,r*1.2,z+.064),(-.074,r,z+.071),(-.056,r,z+.066),(-.040,r,z+.052),(-.022,r,z+.036)],.009)[:-1]+[Vector(v) for v in turns[2:]]
 path+=smoothed([path[-1],*leave(turns,[(.024,.0110),(.052,.0118),(.086,.0125)])],.012)[1:]
 rope(lead,path,r,'black',twist=0);a=Vector(path[-1]);d=(a-Vector(path[-2])).normalized();d.y=0;d.normalize()
 # The plug that goes into the controller: a round shell with a locking ring.
 u=Vector((0,1,0));s=d.cross(u);n=20
 def ring(l,q):return [tuple(Vector((a.x,.0125,a.z))+d*l+(s*cos(2*pi*k/n)+u*sin(2*pi*k/n))*q) for k in range(n)]
 lead.rings([ring(-.012,.0045),ring(-.002,.0075),ring(.004,.0095),ring(.024,.0095)],'rubber',('rubber',None));lead.rings([ring(.024,.0095),ring(.0245,.0120),ring(.040,.0120),ring(.0405,.0105)],'dark-steel');lead.rings([ring(.0405,.0105),ring(.054,.0105),ring(.054,.0088),ring(.046,.0085)],'steel',(None,'black'))
 thing(lead,'lead',turn=True)

# ---- Rope and pulley -------------------------------------------------------------
def make_pulley():
 y=.026;R=.036;p=Part()
 def cheek():
  pts=[]
  for i in range(27):a=math.radians(-28+i*236/26);pts.append((.052*cos(a),.052*sin(a)))
  return pts+[(-.020,-.066),(-.016,-.078),(.016,-.078),(.020,-.066)]
 for s in (-1,1):
  a,b=sorted((y+s*.0125,y+s*.0160));slab(p,cheek(),a,b,'blue')
  lathe(p,[(.016,0),(.016,s*.0018),(.0145,s*.0026)],'steel','y',(0,y+s*.016,0),24,(None,'steel')) if s>0 else lathe(p,[(.0145,s*.0026),(.016,s*.0018),(.016,0)],'steel','y',(0,y+s*.016,0),24,('steel',None))
  hexa=[(.0095*cos(pi/3*k),.0095*sin(pi/3*k)) for k in range(6)];a,b=sorted((y+s*.0180,y+s*.0255));slab(p,hexa,a,b,'dark-steel',.0007)
 # The head: a block between the cheeks, a swivel, and a hook with its spring latch.
 slab(p,[(-.0165,-.086),(-.0165,-.058),(.0165,-.058),(.0165,-.086)],y-.0125,y+.0125,'dark-steel')
 for x in (-.0095,.0095):
  for s in (1,-1):lathe(p,[(.0042,y+s*.015),(.0042,y+s*.0178),(.003,y+s*.0187)][::s],'steel','y',(x,0,-.070),12,(None,'steel') if s>0 else ('steel',None))
 lathe(p,[(.0085,-.112),(.0110,-.110),(.0110,-.098),(.0085,-.096),(.0085,-.084)],'steel','z',(0,y,0),20,('steel',None))
 # The hook drops to the floor from its swivel.
 drop=lambda z:y-max(0,-.110-z)*.27;hook=[(x,drop(z),z) for x,z in [(0,-.108),(.004,-.114),(.0135,-.1245)]+[(.0235*cos(a),-.146+.0235*sin(a)) for a in [math.radians(28-i*17) for i in range(14)]]]
 q=[Vector(v) for v in hook];rings=[]
 for i,v in enumerate(q):
  d=(q[min(len(q)-1,i+1)]-q[max(0,i-1)]).normalized();s=d.cross(Vector((0,1,0)));u=i/(len(q)-1);r=.0062+.0022*sin(pi*min(1,u*1.25))-.0038*max(0,(u-.8)/.2);rings.append([v+(s*cos(2*pi*k/12)+Vector((0,1,0))*sin(2*pi*k/12)*.85)*r for k in range(12)])
 p.rings([[tuple(v) for v in g] for g in rings],'steel',('steel','steel'));tip=q[-1]
 p.pipe([(.010,drop(-.121),-.121),(tip.x*.4+.003,drop((tip.z-.121)/2),(tip.z-.121)/2),(tip.x+.004,drop(tip.z),tip.z+.004)],.0024,'brass',8)
 thing(p,'pulley',turn=True);w=Part();lathe(w,[(.010,y-.0095),(.0405,y-.0095),(.0420,y-.0080),(.0330,y-.0022),(.0322,y),(.0330,y+.0022),(.0420,y+.0080),(.0405,y+.0095),(.010,y+.0095)],'black','y',(0,0,0),32)
 for s in (1,-1):
  for k in range(5):a=2*pi*k/5;w.pipe([(r*cos(a),y+s*.0088,r*sin(a)) for r in (.018,.034)],.0016,'steel',6)
 thing(w,'wheel',None,(0,y,0))
 # Up one side, round the wheel and down the other. One end is loose; the rest is coiled.
 r=.006;g=.0322+r;half=[(g*cos(a),y,-g*sin(a)) for a in [pi*i/12 for i in range(13)]];turns=coil(.035,.33,.105,r,[(3,0),(2,0),(1,0),(0,0),(.5,1),(1.5,1),(2.5,1)],0,-pi*.36,.004,26)
 way=[(-.135,r,.205),(-.125,r,.165),(-.085,r*1.05,.125),(-.050,r*1.7,.085),(-g,y*.93,.035)]
 lead=[(g,y*.93,.035),(g+.008,r*1.8,.085),(g+.030,r*1.02,.130)]
 path=smoothed(way,.016)[:-1]+[Vector(v) for v in reversed(half)]+smoothed(lead+[(.0835,r,.170),(turns[1][0]+.002,r,turns[1][2]-.012)],.016)[:-1]+[Vector(v) for v in turns[2:]]
 path+=smoothed([path[-1],*leave(turns,[(.035,r*3.0),(.080,r*2.4),(.125,r*1.1),(.165,r)])],.016)[1:]
 line=Part();rope(line,path,r,'rope','tracer',whip='black');thing(line,'rope')

# ---- Rope and kit bag ------------------------------------------------------------
def make_bag():
 rnd=random.Random(5);n=48;H=.37;R=.165;ph=[rnd.random()*6.28 for _ in range(6)];A=math.radians(28);WEB=[s*pi/2+d*A for s in (1,-1) for d in (1,-1)]
 # Heavy cloth: it sags a little between the bands, which hold it flat, and creases above the floor.
 def wall(a,y,r,soft=1):
  u=y/H;near=min(abs((a-w+pi)%(2*pi)-pi) for w in WEB);b=max(0,min(1,(near-.13)/.3));b=b*b*(3-2*b)
  return r+soft*b*(.0055*sin(3*a+ph[0]+u*2)+.0040*sin(7*a+ph[1]-u*5)+.0022*sin(11*a+ph[2]+u*9)+.0035*sin(u*17+2*sin(2*a+ph[3])))
 def ring(y,r,soft=1):return [(wall(a,y,r,soft)*cos(a),y+soft*.004*sin(2*a+ph[4])*(y/H),wall(a,y,r,soft)*sin(a)) for a in [-2*pi*k/n for k in range(n)]]
 p=Part();lathe(p,[(.150,0),(.160,.002),(.1655,.008),(.1665,.055),(.1650,.0575)],'black','y',(0,0,0),n,('black',None))
 ys=[.056,.085,.12,.155,.19,.225,.26,.295,.33,.352];p.rings([ring(.054,.1630,.0)]+[ring(y,R+.006*sin(pi*(y/H)**.8),min(1,(y-.05)/.05)) for y in ys],'canvas')
 top=lambda y,r:ring(y,r,.55);p.rings([top(.352,.1655),top(.3535,.1700),top(.366,.1715),top(.374,.1680),top(.374,.1605),top(.366,.1570),top(.352,.1565)],'canvas-dark')
 p.rings([top(.352,.1565),ring(.31,.155,.6),ring(.27,.153,.3),ring(.235,.150,0)],'inside',(None,'inside'))
 # Two long loops of webbing: up the side, over in a handle and down again.
 for s in (1,-1):
  up=[];face=[];rr=lambda y:.1688 if y<.056 else .1688+.006*sin(pi*(y/H)**.8) if y<.33 else .1748
  leg=lambda q,y:(rr(y)*sin(q),y,s*rr(y)*cos(q));o=lambda q:(sin(q),0,s*cos(q))
  for y in (.010,.055,.064,.085,.11,.165,.22,.275,.33,.372):up.append(leg(-A,y));face.append(o(-A))
  over=smoothed([(-.084,.395,s*.166),(-.080,.420,s*.170),(-.066,.452,s*.180),(-.038,.476,s*.190),(0,.484,s*.194),(.038,.476,s*.190),(.066,.452,s*.180),(.080,.420,s*.170),(.084,.395,s*.166)],.017);up+=over
  for v in over:t=max(0,min(1,(v.y-.395)/.09));face.append((v.x*(4-2*t),.5*t,s*.9))
  for y in (.372,.33,.275,.22,.165,.11,.085,.064,.055,.010):up.append(leg(A,y));face.append(o(A))
  band(p,up,face,.036,.0032,'webbing')
  # A padded sleeve to carry it by, and the stitched patches where the webbing is sewn on.
  p.pipe([v for v in over if v.y>.455],.0195,'black',12)
  for q in (-A,A):
   for y in (.085,.315):
    c=Vector(leg(q,y));t=Vector(o(q));x=t.cross(Vector((0,1,0)));z=t*(.0022 if y<.2 else .0042)
    for a,b in (((-1,-1),(1,1)),((-1,1),(1,-1))):p.pipe([tuple(c+z+x*a[0]*.012+Vector((0,a[1]*.014,0))),tuple(c+z+x*b[0]*.012+Vector((0,b[1]*.014,0)))],.0011,'black',4)
 # A band round the middle and brass eyelets in the rim.
 for a in [math.radians(v) for v in (20,41,90,139,160,200,221,270,319,340)]:
  q=wall(a,.360,.1712,.55);c=(q*cos(a),.360,q*sin(a));d=Vector((cos(a),0,sin(a)));x=Vector((-sin(a),0,cos(a)));u=Vector((0,1,0))
  p.rings([[tuple(Vector(c)+d*h+(x*cos(2*pi*j/12)-u*sin(2*pi*j/12))*q) for j in range(12)] for q,h in ((.0072,-.001),(.0068,.0020),(.0044,.0022),(.0040,.0004))],'brass',(None,'inside'))
 thing(p,'bag',smooth=60)
 r=.006;q=Part();turns=coil(.0,.0,.085,r,[(4,0),(3,0),(2,0),(1,0),(0,0),(.5,1),(1.5,1),(2.5,1),(3.5,1)],.2375,-.55,.005,22)
 w=wall(0,.37,.17,.55);o=lambda y:wall(0,y,R+.006)+r+.003
 way=[(.128,.285,-.020),(.1375,.320,-.010),(.1475,.352,-.004),(.156,.374,-.001),(w-.006,.384,0),(w+.006,.380,.001),(max(w,o(.35))+.007,.362,.002),(max(w,o(.33))+.006,.335,.003),(o(.30)+.003,.300,.005),(o(.26),.260,.008),(o(.22),.220,.012)]
 rope(q,[Vector(v) for v in turns[:-2]]+smoothed([turns[-3]]+way,.015)[1:],r,'rope','tracer',whip='black');thing(q,'rope')

# ---- Tag line --------------------------------------------------------------------
def make_line():
 r=.006;g=2.08*r;h=g*.866;rows=[3,4,3,2];slots=[]
 for i,k in enumerate(rows):slots+=[((j-(k-1)/2)*g,i*h) for j in range(k)]
 base=.0165;slots=sorted(slots,key=lambda s:s[0]);n=len(slots)//2;left,right=slots[:n],slots[n:];left=sorted(left,key=lambda s:s[1]);right=sorted(right,key=lambda s:s[1])
 pts=[]
 for k in range(n):
  a,b=left[k],right[k];B=.052+.0065*(k%3);L=.150+.0085*((k*2)%5);y=r+g*.95*(k//2.01)*.8;ya,yb=base+a[1],base+b[1]
  pts+=[(-.040,ya,a[0]),(0,ya,a[0]),(.040,ya,a[0]),(.080,(ya+y)/2,-B*.62),(.112,y,-B*.98),(L*.90,y,-B*.86),(L*.985,y,-B*.46),(L,y,0),(L*.985,y,B*.46),(L*.90,y,B*.86),(.112,y,B*.98),(.080,(yb+y)/2,B*.62),(.040,yb,b[0]),(0,yb,b[0]),(-.040,yb,b[0]),(-.080,(yb+y)/2,B*.62),(-.112,y,B*.98),(-L*.90,y,B*.86),(-L*.985,y,B*.46),(-L,y,0),(-L*.985,y,-B*.46),(-L*.90,y,-B*.86),(-.112,y,-B*.98),(-.080,(ya+y)/2,-B*.62)]
 pts=pts[1:-9]
 p=Part();rope(p,smoothed(pts,.0145),r,'line','line-tracer',whip='black')
 # The end wound round the middle, and the tail with its hook.
 cy=base+h*1.45;Rw=.0305;m=5;wind=[(-.030+.060*i/(m*14),cy+Rw*cos(2*pi*i/14),Rw*1.02*sin(2*pi*i/14)) for i in range(m*14+4)]
 tail=[(.0335,.022,.0385),(.0375,.010,.052),(.0395,r,.072),(.0360,r,.092),(.0240,r,.110),(.004,r,.121),(-.030,r,.1262),(-.080,.0078,.1262)]
 rope(p,[Vector(v) for v in wind[:-1]]+smoothed([wind[-1]]+tail,.0165),r,'line','line-tracer')
 # Round the hook's eye and back into a black sleeve.
 p.pipe([(-.066,.0078,.1262),(-.074,.0082,.1262),(-.098,.0082,.1262),(-.106,.0078,.1262)],.0112,'black',14)
 e=(-.127,.0082,.1262);rope(p,[(-.104,.0082,.1322),*[(e[0]+.0125*cos(a),.0082,e[2]+.0095*sin(a)) for a in [math.radians(40+i*28) for i in range(11)]],(-.104,.0082,.1202)],.0046,'line',n=8,twist=0)
 thing(p,'line')
 y=.0082;k=Part();x0=-.1385
 # A snap hook: an eye in the rope's loop, a long body and a gate.
 eye=[(x0-.0105+.0105*cos(a),y,.1262+.0105*sin(a)) for a in [2*pi*i/16 for i in range(17)]];k.pipe(eye,.0032,'steel',9,False)
 lathe(k,[(.0070,x0-.0390),(.0085,x0-.0375),(.0085,x0-.0265),(.0060,x0-.0240)],'steel','x',(0,y,.1262),18,('steel','steel'))
 X=x0-.0385;body=[(X,y,.1262),(X-.008,y,.1262),(X-.016,y,.1180),(X-.030,y,.1140),(X-.052,y,.1135),(X-.070,y,.1175),(X-.080,y,.1275),(X-.077,y,.1385),(X-.066,y,.1430),(X-.058,y,.1405)]
 k.pipe(smoothed(body,.006),.0044,'steel',10);thing(k,'hook');G=Part();G.pipe([(X-.014,y,.1235),(X-.020,y,.1300),(X-.040,y,.1365),(X-.0555,y,.1395)],.0030,'brass',9);lathe(G,[(.0034,y-.0062),(.0040,y-.0055),(.0040,y+.0055),(.0034,y+.0062)],'dark-steel','y',(X-.013,0,.1228),12,('dark-steel','dark-steel'));thing(G,'gate',None,(X-.013,y,.1228))

# ---- Padding for the edges of a beam ----------------------------------------------
# The beam in src/hoists/truss-plan.ts: .1 either side of its middle, .2 high. Keep PAD in src/hoists/truss-rig-art.ts in step.
PAD={'half':.1,'high':.2,'gap':.0006,'thick':.0060,'wide':.22,'low':.0082}
def make_pad():
 g,t,H,W=PAD['gap'],PAD['thick'],PAD['high'],PAD['half'];low=PAD['low'];p=Part();lip=.052;r=.010
 # Round the beam from one lip underneath, up, over the top and down to the other lip.
 line=[]
 def straight(a,b,nrm,step=.0072):
  L=math.dist(a,b);n=max(1,round(L/step))
  for i in range(n+1):line.append(((a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n),nrm))
 straight((-W+lip,0),(-W,0),(0,-1));straight((-W,0),(-W,H),(-1,0));straight((-W,H),(W,H),(0,1));straight((W,H),(W,0),(1,0));straight((W,0),(W-lip,0),(0,-1))
 inner=[];outer=[];m=len(line);far=0
 for i,(q,nn) in enumerate(line):
  a=line[i-1] if i else line[i];b=line[i+1] if i<m-1 else line[i]
  # At a corner two normals meet: one point, on the slant.
  turn=[v for v in (a,b) if v[0]==q and v[1]!=nn]
  if turn and a in turn:continue
  if turn:
   o=turn[0][1];d=(nn[0]+o[0],nn[1]+o[1]);inner.append((q[0]+d[0]*g,q[1]+d[1]*g));outer.append([(q[0]+nn[0]*(g+t)+o[0]*g*1.5,q[1]+nn[1]*(g+t)+o[1]*g*1.5),(q[0]+d[0]*(g+t*.72),q[1]+d[1]*(g+t*.72)),(q[0]+o[0]*(g+t)+nn[0]*g*1.5,q[1]+o[1]*(g+t)+nn[1]*g*1.5)])
  else:
   far+=1;quilt=t*(1 if far%3 else .66);end=min(i,m-1-i);quilt*=.55 if end==0 else .9 if end==1 else 1
   inner.append((q[0]+nn[0]*g,q[1]+nn[1]*g));outer.append([(q[0]+nn[0]*(g+quilt),q[1]+nn[1]*(g+quilt))])
 loop=[]
 for o in outer:loop+=o
 loop+=inner[::-1];Z=PAD['wide']/2;no=sum(len(o) for o in outer);n=len(loop)
 # The two long edges are bound, so they are thinner and darker.
 def sec(z,e):
  out=[]
  for i,(x,y) in enumerate(loop):
   if i<no and e:
    k=min(range(len(inner)),key=lambda j:(inner[j][0]-x)**2+(inner[j][1]-y)**2);x,y=x+(inner[k][0]-x)*e,y+(inner[k][1]-y)*e
   out.append((x,y+low,z))
  return out
 zs=[(-Z,.62),(-Z+.002,.30),(-Z+.012,.24),(-Z+.0125,.06),(-Z+.03,0),(Z-.03,0),(Z-.0125,.06),(Z-.012,.24),(Z-.002,.30),(Z,.62)];p.rings([sec(*q) for q in zs],['sack-dark']*3+['sack']*3+['sack-dark']*3)
 # The two ends of that long ring are closed by quads between its outside and its inside.
 k=len(p.v)-n*len(zs);io=[];c=0
 for j,o in enumerate(outer):io.append([c+x for x in range(len(o))]);c+=len(o)
 inn=lambda j:no+len(inner)-1-j
 for ring,flip in ((k,True),(k+(len(zs)-1)*n,False)):
  for j in range(len(outer)):
   a=io[j]
   if len(a)==3:
    for x in (0,1):f=(ring+a[x],ring+a[x+1],ring+inn(j));p.f.append(f if flip else f[::-1]);p.c.append('sack-dark')
   if j<len(outer)-1:f=(ring+a[-1],ring+io[j+1][0],ring+inn(j+1),ring+inn(j));p.f.append(f if flip else f[::-1]);p.c.append('sack-dark')
 thing(p,'pad',smooth=60,turn=True);b=Part();o=g+t+.0012;q=.0075
 # Two ties go all the way round and hold it on.
 path=[];face=[]
 def turn(cx,cy,a0,a1):
  for i in range(6):a=math.radians(a0+(a1-a0)*i/5);path.append((cx+q*cos(a),cy+q*sin(a)));face.append((cos(a),sin(a),0))
 e=o-q
 path.append((-.03,-o));face.append((0,-1,0));turn(-W-e,-e,270,180);turn(-W-e,H+e,180,90);turn(W+e,H+e,90,0);turn(W+e,-e,0,-90);path.append((-.055,-o-.0016));face.append((0,-1,0))
 for z in (-Z+.030,Z-.030):
  band(b,[(x,y+low,z) for x,y in path],face,.018,.0014,'tie')
  slab(b,[(-.012,z-.013),(-.012,z+.013),(.012,z+.013),(.012,z-.013)],low-o-.0030,low-o+.0002,'dark-steel',.0005)
 thing(b,'ties',turn=True)

MAKE={'pickle':('rig-pickle-control',make_pickle),'pulley':('rig-rope-pulley',make_pulley),'bag':('rig-kit-bag',make_bag),'line':('rig-tag-line',make_line),'pad':('rig-beam-padding',make_pad)}
def shots(name):
 """Four sides, from above and close up; then the stock picture on a clear ground."""
 bpy.context.view_layer.update();pts=[o.matrix_world@v.co for o in bpy.data.objects if o.type=='MESH' for v in o.data.vertices];lo=Vector([min(p[i] for p in pts) for i in range(3)]);hi=Vector([max(p[i] for p in pts) for i in range(3)]);c=(lo+hi)/2;s=(hi-lo).length;at=(c.x,c.z,-c.y)
 if PICTURES:
  PICTURES.mkdir(parents=True,exist_ok=True);v=lambda x,y,z,k=1.75:(at[0]+x*s*k,at[1]+y*s*k,at[2]+z*s*k);views=[('front',v(.35,.55,.9),at,50),('back',v(-.6,.45,-.85),at,50),('left',v(1.05,.35,.1),at,50),('above',v(.02,1.15,.12),at,50),('close',v(.25,.42,.5,1.15),at,62)];picture(name,views,(760,620))
  for o in [o for o in bpy.data.objects if o.type in('LIGHT','CAMERA') or o.name.startswith('Plane')]:bpy.data.objects.remove(o)
 sc=bpy.context.scene;sc.render.engine='BLENDER_EEVEE';sc.render.film_transparent=True;sc.render.resolution_x=sc.render.resolution_y=320;sc.render.image_settings.color_mode='RGBA';sc.view_settings.view_transform='AgX'
 w=bpy.data.worlds.new('Stock');sc.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=(.72,.80,.92,1);b.inputs[1].default_value=.75
 l=bpy.data.lights.new('sun','SUN');l.energy=3.2;l.angle=.2;sun=bpy.data.objects.new('sun',l);sc.collection.objects.link(sun);sun.rotation_euler=(.7,.2,.6)
 cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=s*1.06;cam.location=c+Vector((.55,-.95,.80)).normalized()*3;cam.rotation_euler=(c-cam.location).to_track_quat('-Z','Y').to_euler();sc.render.filepath=str(THUMBS/(name+'.png'));bpy.ops.render.render(write_still=True)
wanted=[a for a in ARGS if a in MAKE] or list(MAKE)
for w in wanted:
 fresh();name,f=MAKE[w];f();ground();export(name);shots(name)
