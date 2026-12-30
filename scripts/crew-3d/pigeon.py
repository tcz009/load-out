# The pigeon, from the approved drawing: every part painted into one small picture, so feathers cost no triangles.
# Bird faces -Y here (glTF +Z), metres.  blender -b --factory-startup -P pigeon.py -- OUTDIR [views]
import bpy,bmesh,sys,math
import numpy as np
from mathutils import Vector
A=sys.argv[sys.argv.index('--')+1:];O=A[0];VIEWS=len(A)<2 or A[1]!='none'
bpy.ops.wm.read_factory_settings(use_empty=True)
hx=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])
BODY,LIGHT,PALE,BAR,DARK,TAIL=map(hx,('#8b919b','#b9bdc5','#c9ccd2','#453e44','#655c5b','#3b3f47'))
HEAD,GREEN,DEEP,PURPLE,VIOLET=map(hx,('#747a85','#38b070','#14684a','#84508f','#56567f'))
R=np.random.default_rng(12)
def ss(a,b,x):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mx(a,b,t):t=np.asarray(t)[...,None];return a*(1-t)+b*t
LAT=R.random((8,64,64))
def noise(u,v,a,b,s=0):
    """soft noise, a cells along and b round; it meets itself at the join"""
    x,y=u*a,(v%1)*b;i,j=np.floor(x).astype(int),np.floor(y).astype(int);f,g=x-i,y-j;f,g=f*f*(3-2*f),g*g*(3-2*g);L=LAT[s];q=lambda p,r:L[p%64,(r%b)%64]
    return (q(i,j)*(1-f)+q(i+1,j)*f)*(1-g)+(q(i,j+1)*(1-f)+q(i+1,j+1)*f)*g
def scales(u,v,rows,cols,round_=.55):
    """overlapping feathers lying back along u: which one, how far across it (-1..1), how far to its edge, and the shade under the one before"""
    y=u*rows;k=np.floor(y);off=(k%2)*.5;x=v*cols+off;fx=2*(x-np.floor(x))-1;tip=k+1-round_*fx*fx;up=y<tip
    k2=k+1;x2=v*cols+(k2%2)*.5;fx2=2*(x2-np.floor(x2))-1;tip2=k2+1-round_*fx2*fx2
    row=np.where(up,k,k2);X=np.where(up,x,x2);F=np.where(up,fx,fx2);edge=np.where(up,tip-y,tip2-y);under=np.where(up,1.,np.clip((y-tip)/.35,0,1));ident=LAT[3][(row.astype(int)*7)%64,(np.floor(X).astype(int)%max(1,int(cols)))%64]
    return row,F,edge,under,ident
def dress(c,u,v,rows,cols,depth=.16,rim=.10,round_=.55):
    row,F,edge,under,ident=scales(u,v,rows,cols,round_);k=(1-depth*(1-ss(0,1,under)))*(1+rim*(1-ss(.0,.16,edge)))*(1+.07*(ident-.5))*(1-.05*np.exp(-(F/.07)**2))
    return c*k[...,None],(row,F,edge,under,ident)
# ---- one picture for everything
MINT,BLUE,PLUM=map(hx,('#86e6a2','#3f5a86','#5e4068'))
SZ=1024;ATLAS=np.full((SZ,SZ,3),.5);TILES={};shelf=[0,0,0]
def tile(key,w,h,paint):
    if key in TILES:return TILES[key]
    if shelf[0]+w>SZ:shelf[0]=0;shelf[1]+=shelf[2];shelf[2]=0
    x,y=shelf[0],shelf[1];assert y+h<=SZ,('picture full',key);shelf[0]+=w;shelf[2]=max(shelf[2],h);p=2
    u,v=np.meshgrid(np.clip((np.arange(h)-p+.5)/(h-2*p),0,1),np.clip((np.arange(w)-p+.5)/(w-2*p),0,1),indexing='ij');ATLAS[y:y+h,x:x+w]=np.clip(paint(u,v),0,1)
    TILES[key]=((x+p)/SZ,(y+p)/SZ,(w-2*p)/SZ,(h-2*p)/SZ);return TILES[key]
def sample(P,closed):
    P=np.array([[tuple(p) for p in r] for r in P]);P=np.concatenate([P,P[:,:1]],1) if closed else P;n,k=P.shape[:2]
    def at(u,v):
        x,y=u*(n-1),v*(k-1);i,j=np.minimum(x.astype(int),n-2),np.minimum(y.astype(int),k-2);f,g=(x-i)[...,None],(y-j)[...,None];return (P[i,j]*(1-f)+P[i+1,j]*f)*(1-g)+(P[i,j+1]*(1-f)+P[i+1,j+1]*f)*g
    return at
def material(name,rough):
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=IMG;m.node_tree.links.new(t.outputs[0],b.inputs['Base Color']);m.use_backface_culling=False;return m
IMG=bpy.data.images.new('pigeon',SZ,SZ);MATS=[material('Feathers',.72),material('Sheen',.55),material('Eye',.10)]
class Mesh:
    def __init__(s):s.v=[];s.f=[];s.uv=[];s.m=[]
    def grid(s,P,key,size,paint,closed=True,caps=(True,True),m=0):
        """paint(p,u,v): colours for places p, u along and v across"""
        n,k=len(P),len(P[0]);o=len(s.v);at=sample(P,closed);x,y,w,h=tile(key,*size,lambda u,v:paint(at(u,v),u,v));K=k if closed else k-1;U=lambda i,j:(x+w*j/K,y+h*i/(n-1))
        for r in P:s.v+=[tuple(p) for p in r]
        for i in range(n-1):
            for j in range(K):q=(j+1)%k;s.f.append((o+i*k+j,o+i*k+q,o+(i+1)*k+q,o+(i+1)*k+j));s.uv.append((U(i,j),U(i,j+1),U(i+1,j+1),U(i+1,j)));s.m.append(m)
        for on,i in((caps[0],0),(caps[1],n-1)):
            if on and closed:
                s.v.append(tuple(sum((Vector(p) for p in P[i]),Vector())/k));z=len(s.v)-1
                for j in range(k):s.f.append((z,o+i*k+(j+1)%k,o+i*k+j));s.uv.append((U(i,j+.5),U(i,j+1),U(i,j)));s.m.append(m)
    def obj(s,name,pivot=(0,0,0),outward=True):
        me=bpy.data.meshes.new(name);p=Vector(pivot);me.from_pydata([Vector(v)-p for v in s.v],[],s.f)
        for q in MATS:me.materials.append(q)
        L=me.uv_layers.new(name='UVMap');i=0
        for f in s.uv:
            for c in f:L.data[i].uv=c;i+=1
        for q,m in zip(me.polygons,s.m):q.material_index=m;q.use_smooth=True
        if outward:bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
        used=sorted({q.material_index for q in me.polygons});move={a:b for b,a in enumerate(used)};idx=[move[q.material_index] for q in me.polygons]
        for i in reversed(range(3)):
            if i not in used:me.materials.pop(index=i)
        for q,i in zip(me.polygons,idx):q.material_index=i
        o=bpy.data.objects.new(name,me);o.location=p;bpy.context.collection.objects.link(o);return o
def curve(K,t):
    K=np.array(K,float);x=t*(len(K)-1);i=min(int(x),len(K)-2);u=x-i;a,b,c,d=(K[max(0,min(len(K)-1,i+q))] for q in(-1,0,1,2));return .5*((2*b)+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3)
ring=lambda k:np.linspace(0,2*math.pi,k,endpoint=False)
# ---- body. Each key: y, middle z, half width, half height
BK=[(-.1130,.160,.006,.010),(-.1075,.157,.031,.031),(-.0870,.150,.054,.049),(-.048,.141,.0705,.060),(-.012,.131,.0775,.0635),(.028,.123,.072,.057),(.064,.115,.057,.044),(.096,.108,.040,.029),(.122,.103,.026,.017),(.142,.100,.012,.007)]
BY=np.array([k[0] for k in BK]);bodyat=lambda y:[float(np.interp(y,BY,[k[i] for k in BK])) for i in(1,2,3)]
BT=np.linspace(0,1,400);BS=np.array([curve(BK,t) for t in BT]);bodyat=lambda y:[float(np.interp(y,BS[:,0],BS[:,i])) for i in(1,2,3)]
def strokes(u,v,a,b,s=0):
    """fine hair-like marks lying along the bird"""
    return noise(u+.02*noise(u,v,5,9,s),v,a,b,s)*.6+noise(u,v,a*2.3,64,(s+1)%8)*.4
def bird(p,u,v,rows,cols):
    """neck and breast are painted by place, not by part, so the join between them does not show"""
    x,y,z=p[...,0],p[...,1],p[...,2];ang=np.arctan2(x,-(y+.052));side=ss(.35,1.0,np.abs(ang));gx,gy=u,v;u=(.300-z+np.maximum(0,y+.02))/.165;v=ang/(2*math.pi)%1.0;rows,cols=26,34;back=1-ss(-.022,.004,y)
    wob=noise(u,v,7,9,2)-.5;w2=noise(u,v,15,21,6)-.5;su=u+(wob*.9+w2*.5)/rows;sv=v+(noise(u,v,9,7,5)-.5)*.9/cols;row,F,edge,under,ident=scales(su,sv,rows,cols,.75);st=strokes(np.clip(u,0,1),v,9,60,0)-.5;crown=1-ss(.280,.294,z)
    h=z-.10*np.clip(y+.05,0,.1)+(ident-.5)*.016+wob*.012+st*.010
    c=mx(BODY,LIGHT,.90*ss(.13,.17,z)*ss(-.03,.05,y));c=mx(c,BODY*.80,ss(.125,.075,z)*.75)
    plum=mx(mx(PLUM,PURPLE,np.clip(.45+.9*(ident-.25)+.5*ss(0,.4,edge)-.3,0,1)),VIOLET,.65*ss(.8,2.2,np.abs(ang)));pur=ss(.128,.172,h)*.90*back;c=mx(c,plum,pur*(1-ss(2.0,2.7,np.abs(ang))*(1-ss(.160,.180,z))))
    c=mx(c,BLUE,.55*ss(.184,.196,h)*(1-ss(.200,.212,h))*side)
    lo=.206-.020*side;hi=.224+.026*side;g=mx(DEEP,GREEN,np.clip(.15+.95*ident*ss(0,.45,edge)+.25*(1-F*F)-.1,0,1));g=mx(g,MINT,.45*np.exp(-((h-.222)/.014)**2)*ss(.70,.86,ident)*ss(.05,.35,edge)*(1-ss(.45,.95,np.abs(F))));green=ss(lo-.004,lo+.007,h)*(1-ss(hi-.006,hi+.006,h))*(.12+.88*side)*back;dark=mx(VIOLET*.80,HEAD*.86,ss(.205,.236,h));c=mx(c,dark,ss(.196,.212,h));c=mx(c,g,green)
    feath=ss(.118,.165,h)*(1-ss(.232,.250,h))*(1-.55*ss(.200,.180,h));k=(1-.24*(1-under)*feath)*(1+.12*(1-ss(0,.13,edge))*feath)*(1-.07*np.exp(-(F/.09)**2)*feath);c=c*k[...,None]
    c=mx(c,HEAD,ss(.236,.252,h));c=mx(c,HEAD*1.12,.6*ss(.262,.292,z));return c*(1+st*(.09+.03*(1-feath))*crown)[...,None]
def body(p,u,v):return bird(p,u,v,30,34)
M=Mesh();P=[]
for t in np.linspace(0,1,17):
    y,zc,w,h=curve(BK,t);P.append([(math.cos(a)*w*(1-.10*math.sin(a)),y,zc+math.sin(a)*h) for a in ring(22)])
M.grid(P,'body',(384,384),body)
for x in(-1,1):M.grid([[(x*.033+r*math.cos(a),y+r*1.25*math.sin(a),z) for a in ring(12)] for z,r,y in((.108,.031,.010),(.086,.0280,.009),(.066,.0205,.006),(.049,.0125,.003),(.043,.0072,.002))],'thigh',(96,64),lambda p,u,v:mx(BODY*.86,BODY*.60,ss(.55,1,u+(noise(u,v,3,24,1)-.5)*.35))*(1+(strokes(u,v,5,34,2)-.5)*.34)[...,None])
M.obj('Body')
# ---- neck and head as level slices. Each key: z, middle y, half width, half depth
HK=[(.134,-.040,.045,.044),(.152,-.0495,.0600,.0570),(.172,-.0555,.0565,.0555),(.194,-.0605,.0450,.0445),(.214,-.0650,.0370,.0370),(.231,-.0700,.0358,.0362),(.247,-.0745,.0372,.0392),(.263,-.0775,.0374,.0400),(.278,-.0775,.0322,.0348),(.290,-.0755,.0228,.0255),(.2970,-.074,.0115,.0135),(.2988,-.0735,.004,.005)]
HS=np.array([curve(HK,t) for t in np.linspace(0,1,400)]);headat=lambda z:[float(np.interp(z,HS[:,0],HS[:,i])) for i in(1,2,3)]
def neck(p,u,v):
    c=bird(p,u,v,26,34);x,y,z=p[...,0],p[...,1],p[...,2]
    # The soft hollow the eye sits in, and the mouth running back into the cheek.
    d=np.hypot((y-EYE[0])/1.05,z-EYE[1]);c=c*(1-.26*ss(.0165,.0095,d))[...,None]
    line=np.abs(z-(.2492+.30*(y+.112)+9*(y+.106)**2*(y>-.106)));c=c*(1-.30*np.exp(-(line/.0007)**2)*ss(-.104,-.108,y))[...,None];return c
EYE=(-.0885,.2645)
M=Mesh();M.grid([[(math.cos(a)*w,y+math.sin(a)*d,z) for a in ring(24)] for z,y,w,d in(curve(HK,t) for t in np.linspace(0,1,21)**.97)],'neck',(540,448),neck,m=1)
DK,CERE=hx('#56525a'),hx('#ecdcd8')
def beak(keys,key,c0,c1):
    P=[[(math.cos(a)*w,y,z+math.sin(a)*(h if math.sin(a)>0 else low)) for a in ring(10)] for y,z,w,h,low in(curve(keys,t) for t in np.linspace(0,1,8))];M.grid(P,key,(48,48),lambda p,u,v:mx(c0,c1,ss(.1,.9,u))*(1+(noise(u,v,6,5,1)-.5)*.10)[...,None])
beak([(-.106,.2545,.0125,.0125,.0040),(-.116,.2535,.0100,.0098,.0036),(-.126,.2515,.0076,.0076,.0032),(-.1345,.2485,.0054,.0058,.0030),(-.1405,.2445,.0032,.0040,.0030),(-.1425,.2400,.0012,.0018,.0020)],'beak',hx('#7d7880'),hx('#3b383e'))
beak([(-.104,.2505,.0116,.001,.0072),(-.116,.2496,.0090,.001,.0060),(-.127,.2478,.0064,.001,.0044),(-.1355,.2452,.0036,.001,.0026),(-.1385,.2440,.0012,.0006,.0010)],'jaw',hx('#7f7a83'),DK*.95)
for x in(-1,1):
    M.grid([[(x*.0036+math.cos(a)*.0070*math.sin(t),-.1172-math.cos(t)*.0095,.2602-.0016*math.cos(t)+math.sin(a)*.0050*math.sin(t)) for a in ring(10)] for t in np.linspace(.15,math.pi-.15,7)],'cere',(48,32),lambda p,u,v:mx(CERE,hx('#d9bfbc'),ss(.02,-.0,p[...,2]-.262)*.5)*(1+(noise(u,v,9,9,2)-.5)*.08)[...,None])
    z=EYE[1];yc,w,d=headat(z);a=math.asin((EYE[0]-yc)/d);c=Vector((x*w*math.cos(a),yc+d*math.sin(a),z));nrm=Vector((x*math.cos(a)/w,math.sin(a)/d,-(headat(z+.002)[1]-headat(z-.002)[1])/.004/w)).normalized();side=nrm.cross(Vector((0,0,1))).normalized();top=side.cross(nrm)
    def eye(p,u,v,x=x):
        r=1-u;return np.where((r>.80)[...,None],mx(hx('#c3a9a8'),hx('#8d8086'),ss(.84,1,r)),np.where((r>.75)[...,None],hx('#3a2a28'),np.where((r>.42)[...,None],mx(hx('#ffa01c'),hx('#d95d08'),ss(.44,.75,r))*(1+(noise(u,v,2,40,3)-.5)*.16)[...,None],hx('#0a090b'))))
    
    def seat(t,r,R=.0118):
        # The rim lies on the skull wherever the skull goes; the ball swells out of it.
        q=c+(side*math.cos(t)+top*math.sin(t))*R*r;Yc,W,D=headat(q.z);X=W*math.sqrt(max(.02,1-((q.y-Yc)/D)**2));lid=.0011*math.exp(-((r-.86)/.09)**2);return Vector((x*(X+.0002+lid+.0030*max(0,1-(r/.8)**2)),q.y,q.z))
    P=[[seat(t,r) for t in ring(20)] for r in(1.02,.93,.86,.78,.6,.38,.12)];M.grid(P,'eye',(96,64),eye,caps=(False,True),m=2)
    M.grid([[seat(2.05 if x>0 else math.pi-2.05,.30)+nrm*(.00035+.0002*(1-r))+(side*math.cos(t)+top*math.sin(t))*.0021*r for t in ring(10)] for r in(1,.4)],'glint',(8,8),lambda p,u,v:np.ones(u.shape+(3,)),caps=(False,True),m=2)
M.obj('Head',(0,-.045,.160))
# ---- feathers as thin blades
def blade(M,root,tip,w,key,paint,up=(0,0,1),round_=.72,sag=.0,ridge=.0016,n=8,flat=.0):
    root,tip,up=Vector(root),Vector(tip),Vector(up);d=(tip-root).normalized();s=d.cross(up).normalized();up=s.cross(d);L=[]
    for t in np.sin(np.linspace(0,math.pi/2,n)):
        c=root.lerp(tip,t)-up*sag*t*t;h=w*(.62+.38*min(1,t*2.5))*(math.sqrt(max(0,1-max(0,(t-round_)/(1-round_))**2))*.94+.06);L.append([c-s*h-up*ridge,c-s*h*.5,c+up*ridge*.5,c+s*h*.5,c+s*h-up*ridge])
    M.grid(L,key,(48,128),paint,closed=False)
def quill(c0,c1,where=.6,soft=.10,rim=.10):
    def f(p,u,v):
        u=np.sin(u*math.pi/2)
        q=2*v-1;barb=np.sin((u*9+np.abs(q)*1.6)*math.pi*2*3)*.018;c=mx(c0,c1,ss(where-soft,where+soft,u+(np.abs(q)-.5)*.05));return c*((1+barb+rim*ss(.80,1,np.abs(q))-.10*ss(.35,.0,1-np.abs(q))*.0)*(1-.16*np.exp(-(q/.05)**2))*(1-.14*ss(-1,.2,-q)))[...,None]
    return f
# ---- folded wing, laid over the body it belongs to
def folded(x):
    M=Mesh();n,k=20,15;P=[]
    lo=[(0,30),(.04,2),(.09,-14),(.18,-25),(.34,-30),(.55,-26),(.75,-14),(.9,-2),(1,8)];hi=[(0,50),(.04,66),(.09,80),(.18,90),(.34,93),(.55,93),(.75,92),(.9,90),(1,87)]
    ip=lambda K,u:float(np.interp(u,[q[0] for q in K],[q[1] for q in K]))
    lo=[(u,np.mean([ip(lo,min(1,max(0,u+d))) for d in(-.03,0,.03)])) for u in np.linspace(0,1,41)];hi=[(u,np.mean([ip(hi,min(1,max(0,u+d))) for d in(-.03,0,.03)])) for u in np.linspace(0,1,41)]
    for i in range(n):
        u=(i/(n-1))**1.15;row=[]
        for j in range(k):
            v=j/(k-1);a=math.radians(ip(hi,u)+(ip(lo,u)-ip(hi,u))*v);y=-.066+u*.178+.010*math.sin(v*math.pi)*(u-.3);zc,w,h=bodyat(y);w=max(w,.020);h=max(h,.013);rim=min(1,.62+2.6*v)*min(1,4.5*u)*min(1,5*(1-u)+.4)*min(1,14*(1-v)+.35);t=.0006+.0112*max(0,rim)**.8;row.append((x*(math.cos(a)*(w*(1-.10*math.sin(a))+t)),y,zc+math.sin(a)*(h+t)))
        P.append(row)
    def inward(q):
        # The lining sits towards the middle of the bird, never up through the back.
        dx,dz=q[0],q[2]-bodyat(q[1])[0];l=max(1e-6,math.hypot(dx,dz));return (q[0]-dx/l*.005,q[1],q[2]-dz/l*.005)
    def wing(p,u,v):
        # Small feathers at the shoulder, long ones at the back; whole feathers make the bars.
        s=u+.10*(v-.45);g=np.clip(s,0,1.05);g=1.35*g-.35*g*g;N=17;w=v+(noise(u,v,8,6,5)-.5)*.03;c=mx(LIGHT*.93,PALE,ss(.05,.5,u));c,(row,F,edge,under,ident)=dress(c,g+(noise(u,v,9,9,1)-.5)*.012,w,N,9.0,.20,.06,.5);here=(row+.5)/N
        b1=(here>.65)&(here<.72)&(v>.02);b2=(here>.835)&(here<.885);ink=(BAR*(1+.16*(ident-.5))[...,None])*(1-.22*(1-ss(0,.8,under)))[...,None]*(1+.10*ss(.0,.25,edge))[...,None]
        c=np.where(b1[...,None],mx(c,ink,.25+.75*ss(.02,.10,v)),c);c=np.where(b2[...,None],mx(c,ink,(.8+.2*ss(.05,.40,v))*(.25+.75*ss(.02,.10,v))),c);c=np.where((here>.95)[...,None],DARK*(1+.2*(ident-.5))[...,None]*(1-.25*(1-ss(0,.8,under)))[...,None]*(1+.30*(1-ss(0,.14,edge)))[...,None],c)
        c=mx(c,mx(BODY,LIGHT,.45),(1-ss(.0,.10,u))*.75);return c*(1+(strokes(u,v,30,60,4)-.5)*.10)[...,None]
    M.grid(P,'fold',(320,416),wing,closed=False)
    M.grid([[inward(q) for q in r] for r in P[::3]+[P[-1]]],'under',(16,16),lambda p,u,v:np.broadcast_to(BODY*.8,u.shape+(3,)),closed=False)
    # The long flight feathers, stacked, lying over the root of the tail.
    for r in range(6):
        t=r/5;blade(M,(x*(.030+.018*t),.050+.012*t,.142-.028*t),(x*(.009+.014*t),.200-.062*t,.1120-.011*t),.0112,'flight',quill(DARK,hx('#484143'),.70,.25,.55),(x*(.75+.2*t),0,.62-.25*t),.72,-.002,.0014)
    M.obj('WingFold_'+('L' if x>0 else 'R'),(x*.05,-.04,.16),False)
for x in(1,-1):folded(x)
# ---- open wing: an arm and a hand, each turning at its own joint
def coverts(bars):
    def f(p,u,v):
        # u across the wing from front to back, v out along it
        c=mx(LIGHT*.90,PALE,ss(.0,.6,u));c,(row,F,edge,under,ident)=dress(c,u,v,7,8 if bars else 6,.20,.06,.45);h=(row+.5)/7
        if bars:c=np.where((((h>.55)&(h<.68))|(h>.9))[...,None],mx(c,BAR*(1+.12*(ident-.5))[...,None]*(1-.2*(1-ss(0,1,under)))[...,None],1-ss(.80,.95,v+(ident-.5)*.15)),c)
        return c
    return f
def sheet(M,span,key,bars,scallop,thick):
    P=[];k=len(span)
    for i in range(9):
        q=i/8;row=[]
        for j,(X,front,back,z) in enumerate(span):
            f=(j*8/(k-1))%1 if scallop else .5;Y=front+(back-front)*q-(scallop*abs(2*f-1)**2*(back-front) if i==8 else 0);row.append((X,Y,z+thick*math.sqrt(max(0,1-(2*min(.5,q*1.1)-1)**2))*(1-q)-.006*q*q+.001*(i<8)))
        P.append(row)
    M.grid(P,key,(192,128),coverts(bars),closed=False);M.grid([[(a,b,c-.0045*(1-abs(2*(i/8)-1))-.0004) for a,b,c in r] for i,r in enumerate(P)][::2],key+'u',(64,64),lambda p,u,v:dress(np.broadcast_to(PALE*1.02,u.shape+(3,))*1.,u,v,4,6,.12,.05)[0],closed=False)
def openwing(x):
    side='L' if x>0 else 'R';J=(x*.050,-.035,.166);W=(x*.172,-.058,.172);M=Mesh()
    for r in range(8):t=r/7;blade(M,(x*(.050+.122*t),.010-.012*t,.1625+.005*t),(x*(.052+.142*t),.112-.012*t,.158+.006*t),.0125,'second',quill(LIGHT*.92,BAR,.70,.05,.05),(0,0,1),.80,.004)
    sheet(M,[(x*(.030+.146*t),-.052-.030*math.sin(t*math.pi*.62),.066-.012*t,.166+.006*t) for t in np.linspace(0,1,17)],'arm',True,.05,.010);M.obj('WingArm_'+side,J,False);M=Mesh()
    for r in range(9):
        t=r/8;an=math.radians(84-80*t);l=.120+.034*math.sin(min(1,t*1.15)*math.pi*.62);o=Vector((x*(.168+.066*t),-.030-.026*t,.1715+.0010*r));blade(M,o,o+Vector((x*math.cos(an)*l,math.sin(an)*l,0)),.0165-.0030*t,'prime',quill(LIGHT*.86,hx('#4b4548'),.45,.25,.16),(0,0,1),.80,.006)
    sheet(M,[(x*(.150+.108*t),-.0790+.030*t*t,(.050-.078*t),.172+.004*t) for t in np.linspace(0,1,9)],'hand',False,0,.007);M.obj('WingHand_'+side,W,False)
for x in(1,-1):openwing(x)
# ---- tail and legs
M=Mesh()
for r in(3,2,4,1,5,0,6):a=(r-3)*.075;blade(M,((r-3)*.0045,.100,.108-.0012*abs(r-3)),(math.sin(a)*.105+(r-3)*.003,.106+math.cos(a)*.098,.0860-.0010*abs(r-3)),.0135,'tail',quill(BODY*.86,TAIL,.50,.12,.22),(0,.2,1),.88,.002)
M.obj('Tail',(0,.12,.103),False)
PINK,CLAW=hx('#cc6d74'),hx('#35313a')
def limb(M,pts,key,size,paint,k=9):
    P=[];V=[Vector(p[:3]) for p in pts]
    for i,p in enumerate(pts):
        d=(V[min(i+1,len(V)-1)]-V[max(i-1,0)]).normalized();s=d.cross(Vector((1,0,0)) if abs(d.x)<.8 else Vector((0,0,1))).normalized();t=d.cross(s);P.append([V[i]+(s*math.cos(a)+t*math.sin(a))*p[3] for a in ring(k)])
    M.grid(P,key,size,paint)
ringed=lambda rows:lambda p,u,v:PINK*(1-.10*(np.abs(np.sin(u*rows*math.pi))<.22)-.12*ss(.4,.6,np.abs(v-.5)*2)*.4+(noise(u,v,rows,7,2)-.5)*.10)[...,None]
for x in(1,-1):
    M=Mesh();X=x*.033;limb(M,[(X,.004,.066,.0062),(X,.002,.050,.0056),(X,-.001,.030,.0052),(X,-.002,.014,.0058),(X,-.002,.0065,.0064)],'shank',(48,96),ringed(13))
    for an,l in((-36,.034),(-2,.041),(32,.036),(178,.024)):
        d=Vector((math.sin(math.radians(an))*x,-math.cos(math.radians(an)),0));o=Vector((X,-.002,.0066));q=lambda f,z,r:(*(o+d*l*f+Vector((0,0,z-.0066))),r)
        limb(M,[q(0,.0068,.0052),q(.22,.0072,.0054),q(.45,.0062,.0047),q(.68,.0060,.0049),q(.90,.0050,.0044),q(1.0,.0045,.0030)],'toe',(48,64),ringed(9),8);limb(M,[q(.92,.0056,.0030),q(1.10,.0060,.0024),q(1.25,.0040,.0014),q(1.34,.0014,.0004)],'claw',(16,16),lambda p,u,v:mx(CLAW*1.3,CLAW*.8,u),6)
    M.obj('Leg_'+('L' if x>0 else 'R'),(X,.006,.066))
# ---- picture, file
px=np.ones((SZ,SZ,4),np.float32);px[...,:3]=ATLAS;IMG.pixels.foreach_set(px.ravel());IMG.filepath_raw=O+'/pigeon.png';IMG.file_format='PNG';IMG.save();IMG.pack()
birds=[o for o in bpy.data.objects];T={o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in birds};print('TRIS',sum(T.values()),T,'picture used to',(shelf[1]+shelf[2])/SZ)
bpy.ops.export_scene.gltf(filepath=O+'/pigeon.glb',export_format='GLB',export_yup=True,export_apply=True,export_image_format='JPEG',export_jpeg_quality=88)
if not VIEWS:sys.exit()
sc=bpy.context.scene
for e in('BLENDER_EEVEE','BLENDER_EEVEE_NEXT'):
    try:sc.render.engine=e;break
    except Exception:pass
sc.render.resolution_x=sc.render.resolution_y=640;w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.64,.72,1);w.node_tree.nodes['Background'].inputs[1].default_value=.8;sc.view_settings.view_transform='Standard'
bpy.ops.mesh.primitive_plane_add(size=30);g=bpy.context.object;m=bpy.data.materials.new('g');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.42,.42,.47,1);g.data.materials.append(m)
l=bpy.data.lights.new('s','SUN');l.energy=2.4;l.angle=.1;o=bpy.data.objects.new('s',l);o.rotation_euler=(.75,-.35,.5);bpy.context.collection.objects.link(o)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));bpy.context.collection.objects.link(cam);sc.camera=cam
def shot(name,frm,at,openw,lens=85):
    for q in birds:q.hide_render=openw if q.name.startswith('WingFold') else (not openw if q.name.startswith(('WingArm','WingHand')) else False)
    cam.data.lens=lens;cam.location=frm;cam.rotation_euler=(Vector(at)-Vector(frm)).to_track_quat('-Z','Y').to_euler();sc.render.filepath=O+'/'+name+'.png';bpy.ops.render.render(write_still=True)
M0=(0,.03,.145);shot('a',(-.62,-.85,.34),M0,False);shot('b',(-1.05,.03,.24),M0,False);shot('c',(0,-1.05,.26),(0,0,.155),False);shot('d',(.62,.80,.50),M0,False);shot('e',(-.40,-.50,.32),(0,-.07,.235),False,170);shot('f',(-.75,-1.1,.85),(0,.03,.15),True,62);shot('g',(0,.25,1.35),(0,.03,.15),True,62);shot('h',(-.5,.55,-.0+.95),(0,.04,.14),False)

shot('i',(.60,-.95,.17),M0,False)
sc.render.resolution_x=sc.render.resolution_y=150;shot('small',(.5,-1.3,.9),M0,False)
