"""Builds Jim's face to match him on the app icon, on the first approved model. All our own work: no outside art.

  <Blender>/python/bin/python3.13 scripts/jim-face/sculpt.py <original.glb> <out.glb>      (macOS: uses sips for JPEG)

The original is in git history: public/assets/models/gaffer/jim-v3-mobile-cbe752d8.glb. Skeleton, body mesh, hat and
animation clips are carried over. The face is a new skin of clean rings round the mouth, laid on the old skull, with
its own teeth, lids, ears, brows, moustache and hair. A changed model needs a new file name and JIM_V3_SHA256.
"""
import os,subprocess,sys,tempfile
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
from glb import *
SRC,OUT=sys.argv[1:3];TMP=tempfile.mkdtemp()
g=Glb(SRC);me=g.j['meshes'][1];q=me['primitives'][0];A=q['attributes'];names=me['extras']['targetNames']
P0=g.get(A['POSITION']).astype(float);N0=g.get(A['NORMAL']).astype(float);UV=g.get(A['TEXCOORD_0']).astype(float);J=g.get(A['JOINTS_0']);W=g.get(A['WEIGHTS_0']);I=g.get(q['indices']).ravel().astype(int)
weldid,lab=parts(P0,I);T=I.reshape(-1,3);TL=lab[T[:,0]]
FACE,HAT,BRIM,CAP=6,16,0,358;LUGS=[113,455,2978,4079,6829,8180]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
gau=lambda P,c,r:np.exp(-((((P-np.array(c))/np.array(r))**2).sum(1)))
unit=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def smooth_normals(P,T,w):
  n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);a=np.zeros((w.max()+1,3))
  for k in range(3):np.add.at(a,w[T[:,k]],n)
  return unit(a)[w]
def turn(N,a,b):
  v=np.cross(a,b);c=(a*b).sum(1,keepdims=True);return unit(N*c+np.cross(v,N)+v*(v*N).sum(1,keepdims=True)/np.maximum(1+c,.05))
EC=np.array([.0564,1.5264,.1175]);MY=1.4005 # eye centre (the eye bone), mouth height
def g2(X,Y,x,y,rx,ry):return np.exp(-((X-x)/rx)**2-((Y-y)/ry)**2)
def seg(X,Y,pts,w): # soft groove along a line
  d=1e9;m=len(pts)-1
  for i in range(m):
    a,b=np.array(pts[i]),np.array(pts[i+1]);v=b-a;t=np.clip(((X-a[0])*v[0]+(Y-a[1])*v[1])/(v@v),0,1);d=np.minimum(d,np.hypot(X-a[0]-t*v[0],Y-a[1]-t*v[1])+.0*t)
  return np.exp(-(d/w)**2)
SMILE=[(.054,1.480),(.068,1.464),(.079,1.444),(.085,1.421),(.084,1.400)]
# the head as cross-sections, measured off the approved views: half width (front), front and back edge (sides)
prof=lambda pts:(lambda Y,V:(lambda y:np.interp(y,Y,V)))(*(lambda a:(np.linspace(1.17,1.68,300),np.convolve(np.pad(np.interp(np.linspace(1.17,1.68,300),a[:,0],a[:,1]),6,'edge'),np.hanning(15)[1:-1]/np.hanning(15).sum(),'valid')))(np.array(pts)))
WD=prof([(1.18,.116),(1.25,.108),(1.285,.107),(1.302,.108),(1.318,.112),(1.336,.120),(1.360,.132),(1.392,.144),(1.43,.150),(1.47,.147),(1.52,.137),(1.56,.130),(1.60,.128),(1.66,.124)])
ZF=prof([(1.18,.122),(1.25,.112),(1.272,.116),(1.286,.146),(1.300,.177),(1.318,.193),(1.338,.1990),(1.370,.1945),(1.400,.1975),(1.44,.190),(1.48,.173),(1.53,.158),(1.56,.155),(1.60,.158),(1.637,.151),(1.66,.146)])
ZB=prof([(1.18,.138),(1.30,.119),(1.353,.1165),(1.40,.130),(1.46,.150),(1.50,.160),(1.56,.165),(1.62,.160)])
slim=lambda y:1.0
def radius(a,y):s,c=np.abs(np.sin(a)),np.cos(a);return np.where(c>0,((s/WD(y))**2.35+(np.maximum(c,0)/ZF(y))**2.35)**(-1/2.35),((s/WD(y))**2.15+(np.maximum(-c,0)/ZB(y))**2.15)**(-1/2.15))
def shell(p):
  a=np.arctan2(p[:,0],p[:,2]);y=p[:,1];X=.17*np.abs(a);r=radius(a,y)
  r=r+.0095*g2(X,y,.104,1.464,.042,.034)+.0060*g2(X,y,.072,1.4760,.040,.0180)                                  # apple cheeks
  r=r-.0036*seg(X,y,SMILE,.0100)*ss(1.380,1.40,y)+.004*g2(X,y,.066,1.425,.02,.03)     # smile lines, and the muzzle inside them
  r=r+.0040*g2(X,y,.080,1.396,.046,.036)                                  # full lower cheeks
  r=r-.0050*g2(X,y,0,1.3740,.040,.0075)+.0050*g2(X,y,0,1.3440,.036,.0170)     # dent under the lip, chin
  r=r-.0045*np.exp(-(X/.0046)**2)*g2(X*0,y,0,1.342,1,.012)                  # cleft
  d=np.hypot((X-.0715)/np.where(X>.0715,.0440,.0455),(y-1.5265)/np.where(y>1.5265,.0385,.0350));r=r-np.where(y>1.5265,.0170,.0150)*(1-ss(.62,1.12,d))      # sockets: the lids stand in these
  r=r+.0085*g2(X,y,.070,1.5760,.050,.0110)-.0010*np.exp(-(X/.010)**2)*g2(X*0,y,0,1.572,1,.012) # brow ridge and the frown pinch
  for i,(yy,c) in enumerate(((1.5945,.004),(1.6050,.003),(1.6150,.002))):r=r-.0005*np.exp(-((y-yy-c*np.cos(X*36))/.0032)**2)*ss(.105,.07,X)
  for yy,sl in((1.545,.42),(1.5305,.04),(1.516,-.36)):r=r-.0005*np.exp(-((y-yy-sl*(X-.118))/.0021)**2)*ss(.112,.120,X)*ss(.152,.136,X)
  return np.hypot(p[:,0],p[:,2])-r
def smin(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def ball(p,c,r):r=np.array(r)*np.ones(3);d=p-np.array(c);k=np.linalg.norm(d/r,axis=1);return (k-1)*r.min()*np.maximum(k,.3)/np.maximum(np.linalg.norm(d/r**2,axis=1)*r.min(),1e-6)*1.0 if 0 else (k-1)*r.mean()
def capsule(p,a,b,ra,rb):a,b=np.array(a),np.array(b);v=b-a;t=np.clip(((p-a)@v)/(v@v),0,1);return np.linalg.norm(p-a-t[:,None]*v,axis=1)-(ra+(rb-ra)*t)
NOSE=np.array([0,1.4740,.2110]);NR=np.array([.0420,.0395,.0430])
def surface(p):
  f=shell(p);s=p*[1,1,1];s[:,0]=np.abs(s[:,0])
  n=capsule(p,(0,1.560,.143),(0,1.500,.168),.0150,.0230);f=smin(f,n,.022)
  f=smin(f,ball(s,(.0385,1.4640,.1840),(.0200,.0185,.0240)),.0210)
  f=smin(f,ball(p,NOSE,NR*.990),.0175) # the root the ball of the nose sits on
  return -smin(-f,ball(s,(.0190,1.4335,.2080),(.0095,.0075,.0110)),.006)
def grad(p,e=.0006):
  o=np.zeros_like(p)
  for k in range(3):d=np.zeros(3);d[k]=e;o[:,k]=(surface(p+d)-surface(p-d))/2/e
  return o
def outer(a,y): # outermost skin on a level line from the axis
  d=np.c_[np.sin(a),np.zeros_like(a),np.cos(a)];b=np.c_[np.zeros_like(a),y,np.zeros_like(a)];hi=np.full(len(a),.29);lo=np.full(len(a),.02);done=np.zeros(len(a),bool)
  for r in np.linspace(.29,.03,150):
    f=surface(b+d*r)<0;n=f&~done;lo[n]=r;done|=f;hi[~done]=r
  for _ in range(18):m=(lo+hi)/2;f=surface(b+d*m[:,None])<0;lo=np.where(f,m,lo);hi=np.where(f,hi,m)
  return b+d*lo[:,None]
# ================================================================ the skin: rings out from the lips
K,NR_=112,46;th=np.arange(K+1)/K*2*np.pi;c,s=np.cos(th),np.sin(th);LX=.0460
corner=lambda x:.0085*np.minimum(1.4,(np.abs(x)/LX))**2.0
def lipline(sx,up,lo): # one loop: width scale, and heights above and below the slit
  x=LX*sx*np.sign(c)*np.abs(c)**.86;y=np.where(s>0,up,lo)*np.sign(s)*np.abs(s)**.80;return x,y
rings=[];uvd=[];RT=.17
def onface(x,y):return outer(x/RT,y)
base=lambda x,y:onface(x,y)
LIP=[(.55,.0060,.0060,-.075),(.90,.0060,.0060,-.040),(.97,.0020,.0020,-.0100),(.985,-.0006,-.0006,-.0005),(1.0,.0024,.0040,.0050),(1.03,.0058,.0092,.0042),(1.09,.0104,.0158,.0002)]
for i,(sx,up,lo,dz) in enumerate(LIP):
  x,y=lipline(sx,up,lo);yy=MY+corner(x)+y;p=onface(x,yy);edge=np.abs(c)**6 # corners tuck in
  n=np.c_[np.sin(x/RT),np.zeros(K+1),np.cos(x/RT)];p=p+n*(dz*(1-.75*edge*(dz>0))-.0035*edge*(i in(3,4,5)))[:,None];rings.append(p)
  k=(.10,.30,.45,.58,.75,.90,1.09)[i];uvd.append(np.c_[LX*k*np.sign(c)*np.abs(c)**.86,MY+corner(LX*k*c)+np.where(s>0,.0112,.0168)*k*np.sign(s)*np.abs(s)**.8])
AX=np.pi*RT;TOP,BOT=1.640,1.195;ox,oy=uvd[-1].T
bx=np.minimum(AX/np.maximum(np.abs(c),1e-9),np.where(s>0,(TOP-MY),(MY-BOT))/np.maximum(np.abs(s),1e-9));Bx,By=bx*c,MY+bx*s;dom=[]
for i in range(1,NR_+1):
  t=i/NR_;t=.55*t+.45*t**2.2;x=ox+(Bx-ox)*t;y=oy+(By-oy)*t;dom.append((x,y));rings.append(onface(x,y));uvd.append(np.c_[x,y])
nl=len(LIP);SK=np.concatenate(rings);DM=np.concatenate(uvd);NRG=len(rings);ring=np.repeat(np.arange(NRG),K+1);ang=np.tile(th,NRG)
g3=SK.reshape(NRG,K+1,3)
for it in range(70): # even the net out, sliding on the skin only
  o=g3.copy();cl=np.roll(g3[:,:-1],1,1);cl=np.concatenate([cl,cl[:,:1]],1);cr=np.roll(g3[:,:-1],-1,1);cr=np.concatenate([cr,cr[:,:1]],1);m=g3.copy();m[1:-1]=(g3[2:]+g3[:-2]+cl[1:-1]+cr[1:-1])/4;b=np.zeros((NRG,1,1));b[nl+1:-1]=.45;b[nl+1]=.12;m=g3+(m-g3)*b;p=m[nl:-1].reshape(-1,3)
  for _ in range(2):G_=grad(p);p=p-surface(p)[:,None]*G_/np.maximum((G_*G_).sum(1,keepdims=True),.2)
  back=np.abs(np.abs(DM.reshape(NRG,K+1,2)[nl:-1,:,0].reshape(-1))/RT)>2.9;p[back]=g3[nl:-1].reshape(-1,3)[back];g3[nl:-1]=p.reshape(NRG-nl-1,K+1,3)
SK=g3.reshape(-1,3);tt=[]
for i in range(NRG-1):
  for k in range(K):a=i*(K+1)+k;b=a+K+1;tt+=[[a,b,a+1],[a+1,b,b+1]] if np.cos((k+.5)/K*2*np.pi)<0 else [[a,b,b+1],[a,b+1,a+1]]
ST=np.array(tt);sn=smooth_normals(SK,ST,weld(SK))
if (sn[ring>nl+2]*(SK[ring>nl+2]*[1,0,1])).sum()<0:ST=ST[:,::-1];sn=-sn
gn=unit(grad(SK));SN=np.where((ring>nl)[:,None],gn,sn)
def wrapu(x):x=x/RT/np.pi;return .5+.5*np.sign(x)*(.80*np.minimum(np.abs(x)/.5,1)+.20*np.maximum(0,(np.abs(x)-.5)/.5))
SV=856/1024
SU=np.c_[np.clip(wrapu(DM[:,0]),.002,.998),(TOP-DM[:,1])/(TOP-BOT)*(SV-.004)+.002]
low=np.where(ring<=nl,ss(.12,-.12,np.sin(ang)),0);low=np.where(ring>nl,ss(.10,-.16,np.sin(ang))*1.0,low) # which lip a point follows
XX=RT*np.arctan2(SK[:,0],SK[:,2])
# ================================================================ expressions, as movements of points in space
def jaw(p,w):
  # hinge below the ears; the chin goes down and a little back
  hinge=np.array([0,1.462,.012]);k=w*ss(-.03,.075,p[:,2])*ss(1.265,1.325,p[:,1]);an=.250*k;d=p-hinge;y=d[:,1]*np.cos(an)-d[:,2]*np.sin(an);z=d[:,1]*np.sin(an)+d[:,2]*np.cos(an);return np.c_[-p[:,0]*.05*k,y-d[:,1],z-d[:,2]]
def cheekup(p,k,only=0):
  d=np.zeros_like(p)
  for a in(-1,1):
    if only and a!=only:continue
    d+=k*np.array([a*.0045,.0125,.0085])*gau(p,(a*.095,1.470,.150),(.036,.030,.06))[:,None]
  return d
def corners(p,dx,dy,dz,r=(.034,.030,.06)):
  d=np.zeros_like(p)
  for a in(-1,1):d+=np.array([a*dx,dy,dz])*gau(p,(a*.0520,MY+.010,.170),r)[:,None]
  return d
def browmove(p,dy,side=0,inner=0):
  d=np.zeros_like(p)
  for a in(-1,1):
    if side and a!=side:continue
    w=gau(p,(a*.062,1.584,.14),(.060,.034,.08))*ss(-.03,.03,a*p[:,0]);d+=np.array([0,1,0])*dy*w[:,None]+np.array([-a*inner,-abs(inner)*.8,.001])*(gau(p,(a*.024,1.580,.15),(.030,.030,.08)))[:,None]
  return d
def lips_open(p,w,x): # the grin: lower lip down and round, top lip up off the teeth
  b=np.clip(1-(np.abs(x)/.056)**2.2,0,1);near=np.exp(-((p[:,1]-MY)/.040)**2)*ss(.10,.135,p[:,2]);lo=w*b*near;hi=(1-w)*b*np.exp(-((p[:,1]-MY)/.016)**2)*ss(.10,.135,p[:,2])
  return np.c_[p[:,0]*.10*lo,-.0285*lo+.0090*hi,-.004*lo-.001*hi]
def skinmoves(p,w):
  x=RT*np.arctan2(p[:,0],p[:,2]);z=np.zeros_like(p)
  return {'jawOpen':jaw(p,w),'smile':corners(p,.0085,.0110,-.004)+cheekup(p,.55),'mouthNarrow':corners(p,-.0170,-.001,.010,(.030,.030,.06))+np.array([0,0,.0065])*gau(p,(0,MY,.195),(.035,.020,.05))[:,None],
   'browUp':browmove(p,.0140),'browDown':browmove(p,-.0110,0,.005),
   'grin':corners(p,.0230,.0220,-.0085)+cheekup(p,1.15)+lips_open(p,w,x)+jaw(p,w)*.13,
   'wink':browmove(p,.0130,1)+browmove(p,-.0170,-1,.006)+cheekup(p,1.05,-1)}
new=[]
new.append([SK,SN,SU,ST,'skin',skinmoves(SK,low)])
def spline(pts,n):
  pts=np.array(pts,float);m=len(pts);t=np.linspace(0,m-1,n);i=np.minimum(t.astype(int),m-2);u=(t-i)[:,None];p=lambda k:pts[np.clip(k,0,m-1)];a,b,c_,d=p(i-1),p(i),p(i+1),p(i+2);return .5*(2*b+(c_-a)*u+(2*a-5*b+4*c_-d)*u**2+(3*b-a-3*c_+d)*u**3)
def loft(C,ra,rb,front,KK,uvr,ridge=None,twist=0):
  n=len(C);t=unit(np.gradient(C,axis=0));f=np.broadcast_to(np.array(front,float),(n,3)).copy();f-=t*(f*t).sum(1,keepdims=True);f=unit(f);sd=np.cross(t,f);a=np.linspace(0,2*np.pi,KK+1);pp=[];uu=[]
  for i in range(n):
    r=1 if ridge is None else ridge(a,i/(n-1));pp.append(C[i]+sd[i]*(np.cos(a)*ra[i]*r)[:,None]+f[i]*(np.sin(a)*rb[i]*r)[:,None]);uu.append(np.c_[uvr[0]+(uvr[2]-uvr[0])*a/2/np.pi,np.full(KK+1,uvr[1]+(uvr[3]-uvr[1])*i/(n-1))])
  pp=np.concatenate(pp);uu=np.concatenate(uu);t_=[]
  for i in range(n-1):
    for k in range(KK):x=i*(KK+1)+k;y=x+KK+1;t_+=[[x,y,x+1],[x+1,y,y+1]]
  t_=np.array(t_);nn=smooth_normals(pp,t_,weld(pp));mid=np.repeat(C,KK+1,0)
  if ((pp-mid)*nn).sum()<0:t_=t_[:,::-1];nn=-nn
  return pp,nn,uu,t_
MX=np.array([-1,1,1])
def mirror(x):p,n,u,t=x;return p*MX,n*MX,u,t[:,::-1]
px=lambda x0,y0,x1,y1:(x0/1024,y0/1024,x1/1024,y1/1024)
R_EYE,R_TASH,R_HAIR,R_EAR,R_LID,R_TEETH,R_GUM=px(4,868,156,1020),px(166,868,310,1020),px(320,868,536,1020),px(546,868,676,1020),px(686,868,796,1020),px(806,868,1018,940),px(806,950,1018,1020)
# ---- moustache: a thick combed body that sits up under the nose, off the lip
mp=spline([(-.0030,1.4285,.2050,.0004),(.0020,1.4280,.2070,.0135),(.0160,1.4270,.2090,.0190),(.0340,1.4280,.2065,.0240),(.0560,1.4295,.1990,.0264),(.0800,1.4265,.1850,.0236),(.1030,1.4240,.1650,.0176),(.1220,1.4310,.1440,.0156),(.1340,1.4470,.1290,.0132),(.1365,1.4640,.1220,.0116),(.1290,1.4780,.1210,.0102),(.1160,1.4815,.1260,.0086),(.1060,1.4750,.1330,.0068),(.1050,1.4665,.1370,.0050),(.1095,1.4630,.1370,.0016)],36)
mp[:,1]+=.0040;mp[:,0]*=1-.050*ss(.05,.13,mp[:,0]);fz=[(lambda zz:zz[surface(np.c_[np.full(80,x_),np.full(80,y_),zz])<0].max(initial=0))(np.linspace(.0,.24,80)) for x_,y_ in mp[:,:2]];mp[:,2]=np.where(mp[:,0]>.03,np.maximum(mp[:,2],np.array(fz)+.55*mp[:,3]),mp[:,2]);mp[4:-1,2]=(mp[3:-2,2]+2*mp[4:-1,2]+mp[5:,2])/4
rid=lambda a,t:1+.030*np.cos(3*(a-1.2*t)+1)-.200*(1-t*.6)*np.abs(np.cos(3.5*(a+1.5*t)))**6
tash=[loft(mp[:,:3],mp[:,3],mp[:,3]*.90,[0,0,1],30,R_TASH,rid)]
pass
def tashmoves(p):
  mid=np.exp(-(p[:,0]/.060)**2)[:,None];out=ss(.05,.12,np.abs(p[:,0]))[:,None];sg=np.sign(p[:,0])[:,None]
  return {'jawOpen':np.array([0,.0030,.0010])*mid+np.array([0,-.0035,0])*out,'smile':np.array([0,.0030,0])*mid+np.c_[sg*.0050,np.full(len(p),.0070),np.zeros(len(p))]*out,'mouthNarrow':np.c_[-p[:,0]*.09,np.full(len(p),.001),.005*mid],'grin':np.array([0,.0090,.0025])*mid+np.c_[sg*.0090,np.full(len(p),.0140),np.full(len(p),.002)]*out,'wink':np.array([0,.0050,0])*ss(.05,.12,-p[:,0])[:,None]}
for x in tash:
  for y in(x,mirror(x)):new.append([*y,'tash',tashmoves(y[0])])
# ---- brows: thick, S-shaped and tapered, built of overlapping hairs
bp=spline([(.0170,1.5945,0,.0080),(.0178,1.5945,0,.0132),(.0300,1.5955,0,.0146),(.0470,1.5960,0,.0148),(.0650,1.5935,0,.0142),(.0820,1.5860,0,.0124),(.0960,1.5740,0,.0088),(.1055,1.5600,0,.0044),(.1100,1.5500,0,.0008)],23)
zz=onface(np.arctan2(bp[:,0],.15)*RT,bp[:,1]);ob=lambda x,y:np.array([(lambda a:outer(np.array([a]),np.array([yy]))[0])(np.arctan2(xx,.145)) for xx,yy in zip(x,y)])
C_=ob(bp[:,0],bp[:,1]);bn=unit(grad(C_));C_=C_+bn*.0022
pad=loft(C_,bp[:,3],bp[:,3]*.50+.0006,bn,14,R_TASH);br=[pad]
pass
def browmoves(p,a):
  t=np.clip((np.abs(p[:,0])-.017)/.096,0,1);up=np.array([0,1,0]);arch=np.exp(-((t-.55)/.32)**2)[:,None]
  if a>0:wk=up*(.0070+.0085*arch-.004*(1-ss(0,.3,t))[:,None])
  else:wk=np.c_[np.full(len(p),.0060)*(1-ss(0,.6,t)),-.0400*(1-.58*t)-.0080*(1-ss(0,.35,t))-.0050*arch[:,0],np.full(len(p),.002)]
  return {'browUp':up*(.0130+.004*arch),'browDown':np.c_[-np.sign(p[:,0])*.004,-.0125+.004*t,np.zeros(len(p))],'wink':wk}
for x in br:
  y=(x[0]+np.array([0,.0022,0]),*x[1:]);new.append([*y,'tash',browmoves(y[0],1)]);m=mirror(x);new.append([*m,'tash',browmoves(m[0],-1)])
# ---- lids
def lid(E,upper,R=.0380,drop=0):
  az=np.radians(np.linspace(-80,80,21));e0=np.radians(-3+drop);sh=np.maximum(np.cos(np.clip(np.where(az>0,az*90/74,az*90/53),-np.pi/2,np.pi/2)),0)**(.50 if upper else .60);ed=e0+(np.radians(E)-e0)*sh;far=np.radians(84 if upper else -80);rows=[];uv=[]
  tuck=1-.040*ss(62,79,np.degrees(az))
  for r,(k,rad) in enumerate(((0,.0351),(0,R-(.0010 if upper else .0020)),(.03,R+(.0004 if upper else -.0010)),(.10,R+(.0006 if upper else -.0008)),(.38,R-(.0002 if upper else .0014)),(.7,R-(.0010 if upper else .0022)),(1,R-.0030))):
    e=ed+(far-ed)*k;rows.append(EC+(rad*tuck)[:,None]*np.c_[np.sin(az)*np.cos(e),np.sin(e),np.cos(az)*np.cos(e)]);v=(0,.10,.2,.32,.55,.8,1)[r];uv.append(np.c_[np.linspace(R_LID[0],R_LID[2],21),np.full(21,R_LID[1]+(R_LID[3]-R_LID[1])*(.5*v+(0 if upper else .5)))])
  pp=np.concatenate(rows);t_=[]
  for i in range(6):
    for k in range(20):a=i*21+k;b=a+21;t_+=[[a,b,a+1],[a+1,b,b+1]]
  t_=np.array(t_);nn=smooth_normals(pp,t_,np.arange(len(pp)))
  if ((pp-EC)*nn).sum()<0:t_=t_[:,::-1];nn=-nn
  return pp,nn,np.concatenate(uv),t_
for a in(1,-1):
  for up in(True,False):
    E=(40 if a>0 else 38) if up else -37;x=lid(E,up);d=lambda e,R=.0380:lid(e,up,R)[0]-x[0];mm={'blink':d(-21 if up else -22.5,.0396),'browUp':d(E+(6 if up else 0)),'browDown':d(E-(7 if up else 0)),'smile':d(E+(0 if up else 5)),'grin':d(E-3 if up else -21.5,.0390),'wink':(d(E+10 if up else -36) if a>0 else d(9 if up else -12,.0392))}
    if a<0:x=mirror(x);mm={k:v*MX for k,v in mm.items()}
    mm['blinkL' if a>0 else 'blinkR']=mm['blink'];new.append([*x,'lid',mm])
# ---- the ball of the nose: its own clean shape, seated in the face
def nose():
  n,kk=13,28;pp=[];uu=[]
  for i in range(n+1):
    f=np.radians(128)*i/n
    for k in range(kk+1):
      a=2*np.pi*k/kk;d=np.array([np.sin(f)*np.cos(a),np.sin(f)*np.sin(a),np.cos(f)]);pp.append(NOSE+NR*d*(1+.035*max(0,-d[1])*(1-d[2]**2)));q=.5*i/n;uu.append([R_GUM[0]+(R_GUM[2]-R_GUM[0])*.86*(.5+q*np.cos(a)),R_GUM[1]+(R_GUM[3]-R_GUM[1])*(.5-q*np.sin(a))])
  pp=np.array(pp);t_=np.array([x for i in range(n) for k in range(kk) for a in[i*(kk+1)+k] for x in([a,a+kk+1,a+1],[a+1,a+kk+1,a+kk+2])]);nn=smooth_normals(pp,t_,weld(pp))
  if ((pp-NOSE)*nn).sum()<0:t_=t_[:,::-1];nn=-nn
  return pp,nn,np.array(uu),t_
new.append([*nose(),'nose',{'grin':np.array([[0,.0025,.001]]).repeat(14*29,0)}])
# ---- eyeballs: their own bones turn them
def eyeball():
  R=.0350;pp=[];uu=[];n,kk=9,22
  for i in range(n+1):
    f=np.radians(75)*(i/n)**.9
    for k in range(kk+1):
      a=2*np.pi*k/kk;bul=.0011*np.exp(-(f/.42)**4);pp.append(EC+(R+bul)*np.array([np.sin(f)*np.cos(a),np.sin(f)*np.sin(a),np.cos(f)]));r=.5*min(1,f/np.radians(100))**.7;uu.append([R_EYE[0]+(R_EYE[2]-R_EYE[0])*(.5+r*np.cos(a)),R_EYE[1]+(R_EYE[3]-R_EYE[1])*(.5-r*np.sin(a))])
  pp=np.array(pp);t_=[]
  for i in range(n):
    for k in range(kk):a=i*(kk+1)+k;b=a+kk+1;t_+=[[a,b,a+1],[a+1,b,b+1]]
  t_=np.array(t_);nn=smooth_normals(pp,t_,weld(pp))
  if ((pp-EC)*nn).sum()<0:t_=t_[:,::-1];nn=-nn
  return pp,nn,np.array(uu),t_
eb=eyeball();new.append([*eb,'eyeL',{}]);m=mirror(eb);m=(m[0],m[1],np.c_[R_EYE[0]+R_EYE[2]-m[2][:,0],m[2][:,1]],m[3]);new.append([*m,'eyeR',{}])
# ---- teeth: two real rows, a gum behind them, and a tongue
def teeth(up):
  n=10;W_=[.0160,.0138,.0126,.0114,.0104];xs=np.r_[0,np.cumsum(W_)];pp=[];uu=[];t_=[];h=.0205 if up else .0160
  for sg in(1,-1):
    for i in range(5):
      cols=np.linspace(0,1,6)
      for r,(v,b) in enumerate(((0,-.0015),(.25,.0010),(.6,.0018),(.88,.0010),(1,-.0022))):
        for q_ in cols:
          x=xs[i]+(xs[i+1]-xs[i])*(q_*.96+.02);round_=(1-(2*q_-1)**4);a=x/.052;z=.1755-.024*a**2+b*round_-.0020*(1-round_);y=(-1 if up else 1)*h*v*(1-.10*i/4*1.2)*(1-(.10 if v==1 else 0)*(1-round_));pp.append([sg*x,y,z]);uu.append([R_TEETH[0]+(R_TEETH[2]-R_TEETH[0])*(.5+sg*x/.125),R_TEETH[1]+(R_TEETH[3]-R_TEETH[1])*((v*.48) if up else (1-v*.48))])
      o=len(pp)-30
      for r in range(4):
        for k in range(5):a=o+r*6+k;b=a+6;t_+=[[a,b,a+1],[a+1,b,b+1]]
  pp=np.array(pp);t_=np.array(t_);nn=np.cross(pp[t_[:,1]]-pp[t_[:,0]],pp[t_[:,2]]-pp[t_[:,0]]);fl=nn[:,2]<0;t_[fl]=t_[fl][:,::-1];return pp,smooth_normals(pp,t_,np.arange(len(pp))),np.array(uu),t_
bend=lambda p:.0060*(np.abs(p[:,0])/.052)**2
tu=teeth(True);tl=teeth(False);tu=(tu[0]+np.c_[np.zeros(len(tu[0])),1.4105+bend(tu[0]),np.zeros(len(tu[0]))],*tu[1:]);tl=(tl[0]*[.94,1,.985]+np.c_[np.zeros(len(tl[0])),1.3710+bend(tl[0]),np.zeros(len(tl[0]))],*tl[1:])
rise=lambda p,k:np.c_[p[:,0]*.20,k*(np.abs(p[:,0])/.052)**2,np.zeros(len(p))]
new.append([*tu,'teeth',{'grin':rise(tu[0],.0110)+[0,-.0022,.0030]}])
new.append([*tl,'teeth',{'jawOpen':jaw(tl[0],np.ones(len(tl[0]))),'grin':rise(tl[0],.0110)+[0,.0024,.0015]}])
tg=[];tu_=[]
for i in range(6):
  for k in range(9):f=i/5;a=np.pi*k/8;tg.append([.030*np.cos(a)*(1-.35*f**3),1.3770+.0105*np.sin(a)*(1-.6*f**2),.105+.058*f]);tu_.append([R_GUM[0]+(R_GUM[2]-R_GUM[0])*(.90+.09*k/8),R_GUM[1]+(R_GUM[3]-R_GUM[1])*(.1+.8*f)])
tg=np.array(tg);t_=np.array([x for i in range(5) for k in range(8) for a in[i*9+k] for x in([a,a+9,a+1],[a+1,a+9,a+10])]);nn=smooth_normals(tg,t_,np.arange(len(tg)))
if nn[:,1].sum()<0:t_=t_[:,::-1];nn=-nn
new.append([tg,nn,np.array(tu_),t_,'tongue',{'jawOpen':jaw(tg,np.ones(len(tg)))*.92}])
# ---- ears: helix, fold, bowl and lobe
def ear():
  nrm=unit(np.array([.78,.03,.62]));up=unit(np.array([-.02,1,-.14]));up=unit(up-nrm*(up@nrm));sd=np.cross(up,nrm);sd=sd if sd[2]<0 else -sd # sd: out and back
  c0=np.array([.1560,1.4735,-.0330])+sd*.0190;ka,kr=30,12;pp=[];uu=[]
  prof=lambda r,a:0
  def h(x,y): # relief of the front face, x back(+), y up, unit ear
    r=np.hypot(x,y);a=np.arctan2(y,x);edge=.86;z=.0
    hel=np.exp(-((r-.84)/.115)**2)*ss(-2.55,-2.0,-np.abs(a-.45)) # rolled rim, open at the front low corner
    anti=np.exp(-((np.hypot(x+.10,y+.02)-.50)/.105)**2)*ss(-.05,.40,x+.12*y+.25*np.maximum(0,y-.35))
    bowl=np.exp(-(((x+.14)/.40)**2+((y+.08)/.40)**2)**1.8);tri=np.exp(-(((x+.02)/.24)**2+((y-.56)/.14)**2));tragus=np.exp(-(((x+.62)/.13)**2+((y+.12)/.17)**2));lobe=np.exp(-(((x+.10)/.34)**2+((y+.80)/.22)**2))
    return .0135*hel+.0095*anti-.0205*bowl-.0060*tri+.0105*tragus+.0060*lobe
  rad=lambda a:1.08*np.c_[.0385*np.cos(a)*(1+.10*np.sin(a)),.0590*np.sin(a)*(1-.05*np.cos(a))]
  aa=np.linspace(0,2*np.pi,ka+1);rows=[]
  for j,r in enumerate(np.linspace(.0,1,kr)):
    e=rad(aa)*r;x,y=np.cos(aa)*r,np.sin(aa)*r;rows.append(c0+sd*e[:,:1]+up*e[:,1:]+nrm*(h(x,y)-.010*r**6)[:,None]);uu.append(np.c_[R_EAR[0]+(R_EAR[2]-R_EAR[0])*(.5-.48*np.cos(aa)*r),R_EAR[1]+(R_EAR[3]-R_EAR[1])*(.5-.48*np.sin(aa)*r)])
  for r,z in((.98,-.0145),(.82,-.0230),(.62,-.0420)):e=rad(aa)*r;rows.append(c0+sd*e[:,:1]+up*e[:,1:]+nrm*z);uu.append(np.c_[R_EAR[0]+(R_EAR[2]-R_EAR[0])*(.5-.495*np.cos(aa)),R_EAR[1]+(R_EAR[3]-R_EAR[1])*(.5-.495*np.sin(aa))])
  pp=np.concatenate(rows);uu=np.concatenate(uu);t_=[]
  for i in range(len(rows)-1):
    for k in range(ka):a=i*(ka+1)+k;b=a+ka+1;t_+=[[a,b,a+1],[a+1,b,b+1]]
  t_=np.array(t_);nn=smooth_normals(pp,t_,weld(pp))
  if nn[:len(aa)*6]@nrm @ np.ones(len(aa)*6)<0:t_=t_[:,::-1];nn=-nn
  return pp,nn,uu,t_
er=ear();new.append([*er,'ear',{}]);new.append([*mirror(er),'ear',{}])
# ---- hair: one full wavy mass from the sideburn, over and behind the ear, down to the collar, with curls on its edge
YBOT=lambda a:np.interp(a,[70,74,82,90,95,100,122,130,142,160,172,180],[1.470,1.461,1.460,1.470,1.500,1.530,1.530,1.440,1.392,1.368,1.360,1.352])
THK=lambda a:np.interp(a,[70,76,92,110,128,150,180],[.0070,.0110,.0170,.0220,.0300,.0350,.0360])
def flow(a,y): # which strand a point lies on, and how far along it: back over the ear, then down in waves to the nape
  dx=(a-103)*.00285;dy=y-1.478;up=np.maximum(dy,0);dn=np.maximum(-dy,0);side=np.where(dx>0,1,-1);ps=np.hypot(dx,up*1.20)-np.where(dx>0,.38,.10)*dn;al=np.where(dx>0,dx-dy,dx*.6-dy*.8)
  return ps+.0070*np.sin(al/.0165+ps*16)*ss(-.02,.05,np.hypot(dx,dy)-.02)*np.where(dx>0,1,.45),al
def lockshape(ps,al):w_=ps/.0205+.35*np.sin(al*31+1.3)+.2*np.sin(ps*90);f=w_-np.floor(w_);return np.abs(np.sin(np.pi*f))**.62,np.floor(w_)
def hairpoint(a,t,bump=0):
  a=np.clip(a,70,180.0);yb=YBOT(a);y=1.622+(yb-1.622)*t;T_=THK(a);end=np.sqrt(np.maximum(0,1-(np.maximum(t-.84,0)/.16)**2));fr_=ss(70,75,a);r_=np.linalg.norm(outer(np.radians(a),y)[:,[0,2]],axis=1)+T_*(.62+.42*np.sin(np.pi*np.minimum(1,.10+t)))*(.05+.95*end)*(.10+.90*fr_)-.0035*(1-end*fr_);r_=r_+bump*np.minimum(1,T_/.022)*(.3+.7*end)*(.3+.7*fr_);an=np.radians(a);return np.c_[np.sin(an)*r_,y,np.cos(an)*r_]
rng0=np.random.default_rng(11)
def hair():
  out=[];m,nr=43,29;a0=70+110*np.linspace(0,1,m)**1.0;tt=np.linspace(0,1,nr);tt=.5*tt+.5*np.sin(tt*np.pi/2);A0,T0=np.meshgrid(a0,tt);A0,T0=A0.ravel(),T0.ravel();y0=1.622+(YBOT(A0)-1.622)*T0;ps,al=flow(A0,y0);lk,_=lockshape(ps,al)
  p=hairpoint(A0,T0,.0135*(lk-.62)+.0035*np.sin(al/.0165+ps*16+.8)*ss(103,125,A0));t_=gridt_(nr,m);nn=smooth_normals(p,t_,weld(p))
  if (nn*(p*[1,0,1])).sum()<0:t_=t_[:,::-1];nn=-nn
  out.append((p,nn,np.c_[R_HAIR[0]+.002+(R_HAIR[2]-R_HAIR[0]-.004)*(A0-70)/110,R_HAIR[1]+.002+(R_HAIR[3]-R_HAIR[1]-.004)*T0],t_,'hair'))
  for a1,t0,t1,cu,w_ in [(a,.62,1.02,1.0,.0170) for a in(128,139,150,161,172)]+[(a,.45,.90,1.0,.0165) for a in(126,134,143)]+[(76,.60,.99,.2,.0070),(85,.62,.99,.2,.0075)]:
    j=rng0.uniform(-1,1);n=9;t=np.linspace(0,1,n);tm=t0+(t1-t0)*t;C=hairpoint(np.full(n,a1+1.5*j)+(9*cu*np.sin(t*4.4+j)-3)*t,np.minimum(tm,1.0),.001);rd=unit(C*[1,0,1]);big=ss(100,125,a1);C=C+rd*((-.0085+.0070*np.sin(np.pi*t)*cu)+big*(.022 if t1<1 else .009)*cu*t**3)[:,None]+np.c_[np.zeros(n),big*.012*cu*t**5-.010*np.maximum(tm-1,0)/.03*t,np.zeros(n)]
    ww=w_*(1+.15*j)*np.sin(np.pi*np.clip(.30+.70*t,0,1))**.60+.0005;out.append((*loft(C,ww,ww*.60,rd[0],6,R_TASH),'curl'))
  return out
gridt_=lambda n,m:np.array([x for i in range(n-1) for k in range(m-1) for a in[i*m+k] for x in([a,a+m,a+1],[a+1,a+m,a+m+1])])
for x in hair():
  for y in(x[:4],mirror(x[:4])):new.append([*y,x[4],{}])
# ================================================================ put together: hat and scalp stay on the old sheet, all the rest on the new one
nm=[g.j['nodes'][k]['name'] for k in g.j['skins'][0]['joints']];hj=nm.index('head');names2=[n for n in names]+['wink','grin'];full=1 if W.dtype==np.float32 else np.iinfo(W.dtype).max
aP,aN,aU,aT,aK,aJ,aW=[],[],[],[],[],[],[];ex={k:[] for k in names2};n=0;of=np.where(lab==FACE)[0]
for p,nn,u,t,kd,mo in new:
  jj=np.zeros((len(p),4),J.dtype);ww=np.zeros((len(p),4),W.dtype);jj[:,0]=nm.index('eye.L') if kd=='eyeL' else nm.index('eye.R') if kd=='eyeR' else hj;ww[:,0]=full
  if kd=='skin': # neck follows the old skin's weights
    for i in np.where(p[:,1]<1.36)[0]:s_=of[((P0[of]-p[i])**2).sum(1).argmin()];jj[i]=J[s_];ww[i]=W[s_]
  aP.append(p);aN.append(nn);aU.append(u);aT.append(t+n);aK.append(np.array([kd]*len(p),dtype=object));aJ.append(jj);aW.append(ww);n+=len(p)
  for k in ex:ex[k].append(mo.get(k,np.zeros_like(p)))
P1,N1,U1,T1,K1=map(np.concatenate,(aP,aN,aU,aT,aK));J1,W1=np.concatenate(aJ),np.concatenate(aW);X1={k:np.concatenate(v) for k,v in ex.items()}
exec(open(os.path.join(HERE,'hat.py')).read())
print('tris: new',{k:int((K1[T1[:,0]]==k).sum()) for k in np.unique(K1)},'hat',len(HT),'was',len(T),'verts',len(P1)+len(HP),'was',len(P0))
exec(open(os.path.join(HERE,'paint.py')).read())
# ---- collar: a new clean one, stand, fold and two leaves, sitting right up under the jowls as in the front view
ORANGE=[26/1024,250/1024]
def collar():
  bq=g.j['meshes'][0]['primitives'][0];at=bq['attributes'];V={k:g.get(v) for k,v in at.items()};P=V['POSITION'].astype(float);I_=g.get(bq['indices']).ravel().astype(int);_,l=parts(P,I_);old=np.isin(l,[2980,4033]);Tb=I_.reshape(-1,3);Tb=Tb[~old[Tb[:,0]]]
  w0=weld(P);E_=np.sort(np.concatenate([w0[Tb[:,[0,1]]],w0[Tb[:,[1,2]]],w0[Tb[:,[2,0]]]]),1);eu,ec=np.unique(E_,axis=0,return_counts=True);eb_=eu[ec==1];first=np.zeros(w0.max()+1,int);first[w0]=np.arange(len(P));WP=P[first].copy();lw=l[first];eb_=eb_[(WP[eb_[:,0],1]>1.17)&np.isin(lw[eb_[:,0]],[934,1337])]
  for _ in range(14):
    a_=np.zeros_like(WP);c_n=np.zeros(len(WP));np.add.at(a_,eb_[:,0],WP[eb_[:,1]]);np.add.at(a_,eb_[:,1],WP[eb_[:,0]]);np.add.at(c_n,eb_.ravel(),1);k_=c_n==2;WP[k_]=.4*WP[k_]+.6*a_[k_]/2
  V['POSITION'][:]=WP[w0];P=V['POSITION'].astype(float);print('edge points evened',int((c_n==2).sum()))
  bod=Tb[np.isin(l[Tb[:,0]],[934,1337])];Q=[];M=[] # shirt and vest as a cloud of points, to rest the leaves on
  fn=unit(np.cross(P[bod[:,1]]-P[bod[:,0]],P[bod[:,2]]-P[bod[:,0]]));vn=V['NORMAL'].astype(float)
  for a,b in((1/3,1/3),(1,0),(0,1),(0,0),(.5,.5),(.5,0),(0,.5)):Q.append(P[bod[:,0]]*a+P[bod[:,1]]*b+P[bod[:,2]]*(1-a-b));M.append(unit(vn[bod[:,0]]*a+vn[bod[:,1]]*b+vn[bod[:,2]]*(1-a-b)))
  Q=np.concatenate(Q);M=np.concatenate(M);kq=(Q[:,1]>1.10)&(Q[:,1]<1.33);Q,M=Q[kq],M[kq]
  shirt=np.repeat(np.tile(l[bod[:,0]]==934,7)[kq][None],1,0)[0]
  def clear(p,gap,Q=Q,M=M):
    p=p.copy();gaps=np.broadcast_to(gap,len(p))
    for _ in range(4):
      for i in range(len(p)):
        d=Q-p[i];e=(d*d).sum(1);k=e.argsort()[:5];h=((p[i]-Q[k])*M[k]).sum(1).min()
        if h<gaps[i] and e[k[0]]<.05**2:p[i]+=unit(M[k].mean(0))*(gaps[i]-h)*.8
    return p
  NA=44;u=np.linspace(0,1,NA+1);th_=np.radians(1+358*u);fr=np.minimum(th_,2*np.pi-th_);sg=np.where(th_<np.pi,1,-1);dg=np.degrees(fr)
  fy=1.2140+.118*np.sin(np.minimum(fr,np.pi/2)*.98)**.85+.018*ss(80,170,dg);F=np.c_[sg*.1240*np.sin(fr)**.88,fy,np.where(np.cos(fr)>0,.154,.142)*np.cos(fr)]
  fe=np.radians(np.interp(dg,[4,20,45,90,176],[41,45,58,92,176]));out=np.c_[sg*np.sin(fe),np.zeros(NA+1),np.cos(fe)]
  E=np.c_[sg*np.interp(np.degrees(fe),[41,60,92,140,176],[.196,.180,.168,.166,.168])*np.sin(fe),np.interp(np.degrees(fe),[41,50,70,92,176],[1.2230,1.2310,1.2580,1.2800,1.2820]),np.interp(np.degrees(fe),[41,60,92,140,176],[.196,.180,.168,.164,.168])*np.cos(fe)]
  C=(F+E)/2+out*.010+[0,.012,0];leaf=lambda s_:(1-s_)**2*F+2*s_*(1-s_)*C+s_**2*E
  inn=np.c_[sg*np.sin(fr),np.zeros(NA+1),np.cos(fr)];rows=[F-inn*.016-[0,.058,0],F-inn*.0095-[0,.024,0],F-inn*.0065-[0,.004,0],F-inn*.0010+[0,.0022,0]]
  for s_ in(.10,.32,.58,.82,.96):rows.append(clear(leaf(s_),.0085))
  e_=clear(leaf(1.0),.0055);rows+=[e_,clear(leaf(.93),.0030)]
  R=np.stack(rows);n=len(R) # rows x around
  gx,gy=np.meshgrid(np.linspace(-1,1,17),np.linspace(0,1,8));gx,gy=gx.ravel(),gy.ravel();px_=gx*.098;top=1.2190+np.maximum(0,np.abs(px_)-.010)*.60;yy_=top+(1.150-top)*gy;fr0=np.c_[px_,yy_,.150-3.2*px_**2+.02*gy];ed_=np.minimum(ss(1,.82,np.abs(gx)),ss(1,.45,gy));fr1=clear(fr0,.0035*ed_-.0045*(1-ed_),Q[shirt],M[shirt]);fd=((fr1[:,None]-Q[shirt][None])**2).sum(2).argmin(1);sk_=(1-ed_)>.5;fr1[sk_]-=M[shirt][fd[sk_]]*np.maximum(0,((fr1[sk_]-Q[shirt][fd[sk_]])*M[shirt][fd[sk_]]).sum(1)+.003)[:,None];far=np.array([np.sort(((Q-p_)**2).sum(1))[0]**.5 for p_ in fr1]);print('shirt front gap',far.max().round(4))
  for c_ in(0,NA): # close the two front ends
    R[:4,c_]=R[4,c_];R[-1,c_]=R[-2,c_]
  for _ in range(2):R[4:,1:-1]=.5*R[4:,1:-1]+.25*(R[4:,2:]+R[4:,:-2])
  p=R.reshape(-1,3);nR=len(p);t_=np.array([x for i in range(n-1) for k in range(NA) for a in[i*(NA+1)+k] for x in([a,a+NA+1,a+1],[a+1,a+NA+1,a+NA+2])]);nn=smooth_normals(p,t_,weld(p));o=np.arange(4,9)[:,None]*(NA+1)+np.arange(NA+1)
  if (nn[o]*(p[o]*[1,0,1])).sum()<0:t_=t_[:,::-1];nn=-nn
  ga,gb=np.meshgrid(np.linspace(0,1,NA+1),np.linspace(0,1,n));uv=np.c_[(641+17*ga.ravel())/1024,(381+17*gb.ravel())/1024] # a plain piece of his own shirt cloth
  tf=gridt_(8,17);nf_=smooth_normals(fr1,tf,weld(fr1))
  if nf_[:,2].sum()<0:tf=tf[:,::-1];nf_=-nf_
  p=np.concatenate([p,fr1]);nn=np.concatenate([nn,nf_]);t_=np.concatenate([t_,tf+nR]);uv=np.concatenate([uv,np.c_[(641+8*(gx+1))/1024,(381+17*gy)/1024]])
  bi=np.where(l==5039)[0][0];ab=np.linspace(0,2*np.pi,15);near_=((fr1-[.004,1.186,.15])**2).sum(1).argmin();bc0=fr1[near_];bn_=nf_[near_];bsd=unit(np.cross([0,1.,0],bn_));bup=np.cross(bn_,bsd)
  bt=np.concatenate([bc0+(bsd*np.cos(ab)[:,None]+bup*np.sin(ab)[:,None])*q_+bn_*w_ for q_,w_ in((.0088,-.001),(.0086,.0022),(.0072,.0032),(.0062,.0020),(.0001,.0020))]);tb_=gridt_(5,15);nb2=smooth_normals(bt,tb_,weld(bt))
  if (nb2@bn_).sum()<0:tb_=tb_[:,::-1];nb2=-nb2
  t_=np.concatenate([t_,tb_+len(p)]);p=np.concatenate([p,bt]);nn=np.concatenate([nn,nb2]);uv=np.concatenate([uv,np.repeat(V['TEXCOORD_0'][bi:bi+1],len(bt),0)])
  ve=l==1337;va=np.degrees(np.arctan2(P[:,0],P[:,2]))%360;cc=[]
  for d_ in range(114,247,6):
    k=np.where(ve&(np.abs(va-d_)<9)&(np.hypot(P[:,0],P[:,2])<.262))[0];k=k[P[k,1]>P[k,1].max()-.012];cc.append(P[k].mean(0))
  cc=np.array(cc)
  for _ in range(5):cc[1:-1]=.5*cc[1:-1]+.25*(cc[2:]+cc[:-2])
  print('vest neck',cc[::6].round(3).tolist());cc+=unit(cc*[1,0,1])*.002;tr=.0085*np.sin(np.pi*np.clip(np.linspace(0,1,len(cc)),.004,.996))**.35;oc=np.where(ve&(P[:,2]<-.1))[0];oc=oc[0];pt,nt,_,tt_=loft(cc,tr,tr*.8,[0,1,0],8,(0,0,1,1))
  t_=np.concatenate([t_,tt_+len(p)]);p=np.concatenate([p,pt]);nn=np.concatenate([nn,nt]);uv=np.concatenate([uv,np.repeat([ORANGE],len(pt),0)])
  jj=np.zeros((len(p),4),V['JOINTS_0'].dtype);ww=np.zeros((len(p),4));oi=np.where(old)[0];wf=V['WEIGHTS_0'].astype(float)
  for i in range(len(p)):
    near=oi[((P[oi]-p[i])**2).sum(1).argsort()[:8]];a={}
    for k in near:
      for q_,w_ in zip(V['JOINTS_0'][k],wf[k]):a[q_]=a.get(q_,0)+w_
    b=sorted(a.items(),key=lambda z:-z[1])[:4];tw=sum(x[1] for x in b)
    for m,(q_,w_) in enumerate(b):jj[i,m]=q_;ww[i,m]=w_/tw
  if V['WEIGHTS_0'].dtype!=np.float32:f=np.iinfo(V['WEIGHTS_0'].dtype).max;ww=np.floor(ww*f);ww[:,0]+=f-ww.sum(1)
  kp=np.unique(Tb);re=-np.ones(len(P),int);re[kp]=np.arange(len(kp));new_={'POSITION':p,'NORMAL':nn,'TEXCOORD_0':uv,'JOINTS_0':jj,'WEIGHTS_0':ww}
  for k,v in at.items():
    a0=g.j['accessors'][v];at[k]=g.add(np.concatenate([V[k][kp],new_[k].astype(V[k].dtype)]),a0['type'],a0['componentType'],34962,k=='POSITION')
    if a0.get('normalized'):g.j['accessors'][at[k]]['normalized']=True
  Tn=np.concatenate([re[Tb],t_+len(kp)]);bq['indices']=g.add(Tn.ravel(),'SCALAR',5123,34963);print('body tris',len(Tn),'was',len(I_)//3)
collar()
# ================================================================ write
def sparse(d):
  i=np.where(np.abs(d).max(1)>2e-5)[0];a={'componentType':5126,'count':len(d),'type':'VEC3','min':np.minimum(d.min(0),0).tolist(),'max':np.maximum(d.max(0),0).tolist()}
  if len(i):
    s=len(g.views);g.views+=[bytearray(i.astype(np.uint16).tobytes()),bytearray(d[i].astype(np.float32).tobytes())];g.j['bufferViews']+=[{'buffer':0,'byteLength':0},{'buffer':0,'byteLength':0}];a['sparse']={'count':len(i),'indices':{'bufferView':s,'componentType':5123},'values':{'bufferView':s+1}}
  g.j['accessors'].append(a);return len(g.j['accessors'])-1
def prim(P,N,U,T,J_,W_,X,mat):
  f8=W_/full*255.;W8=np.floor(f8);k8=f8.argmax(1);W8[np.arange(len(W8)),k8]+=255-W8.sum(1) # bone weights as bytes: a quarter of the size
  w1=weld(P);nb=smooth_normals(P,T,w1);jt=g.j['accessors'][A['JOINTS_0']]['componentType']
  def dn(d):
    mv=np.linalg.norm(d,axis=1)>2e-5;o=np.zeros_like(d)
    if mv.any():o[mv]=turn(N[mv],nb[mv],smooth_normals(P+d,T,w1)[mv])-N[mv]
    return o
  r={'attributes':{'POSITION':g.add(P,'VEC3',5126,34962,True),'NORMAL':g.add(N,'VEC3',5126,34962),'TEXCOORD_0':g.add(U,'VEC2',5126,34962),'JOINTS_0':g.add(J_,'VEC4',jt,34962),'WEIGHTS_0':g.add(W8,'VEC4',5121,34962)},'material':mat,'targets':[{'POSITION':sparse(X[n]),'NORMAL':sparse(dn(X[n]))} for n in names2]}
  g.j['accessors'][r['attributes']['WEIGHTS_0']]['normalized']=True
  r['indices']=g.add(T.ravel(),'SCALAR',5123,34963);return r
zero={k:np.zeros_like(HP) for k in names2}
me['primitives']=[prim(HP,HN,HU,HT,np.tile([hj,0,0,0],(len(HP),1)).astype(J.dtype),np.tile([full,0,0,0],(len(HP),1)).astype(W.dtype),zero,1),prim(P1,N1,U1,T1,J1,W1,X1,SKIN_MAT)];me['extras']['targetNames']=names2
if 'weights' in me:me['weights']=[0]*len(names2)
for an in g.j['animations']:
  for ch in an['channels']:
    if ch['target']['path']=='weights':
      s=an['samplers'][ch['sampler']];v=g.get(s['output']).reshape(-1,len(names));s['output']=g.add(np.c_[v,np.zeros((len(v),2))].reshape(-1,1),'SCALAR',5126)
g.compact();g.save(OUT);print(OUT,os.path.getsize(OUT),'was',os.path.getsize(SRC))
