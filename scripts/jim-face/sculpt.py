"""Builds Jim's head on the first approved model, fitted to the 3D guide made from Tommy's own five views.

  JIM_GUIDE=<folder> <Blender>/python/bin/python3.13 scripts/jim-face/sculpt.py <original.glb> <out.glb>      (macOS: uses sips for JPEG)

The original is in git history: public/assets/models/gaffer/jim-v3-mobile-cbe752d8.glb. Skeleton, body and animation clips
are carried over. The skin is clean rings round the mouth laid on the guide's surface, with its own eyes, lids, teeth,
nose and brows (each eye is one sheet of skin sewn into the face, shaped by the outline in EP and the poses in ekeys); hat, hair, moustache and ears are cut from the guide by the scripts in guide/ (the guide itself, 27.8 MB,
is not in the repo). The approved front picture and the app icon win where the guide differs. A changed model needs a new
file name and JIM_V3_SHA256.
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
EC=np.array([.0505,1.5264,.1175]);RE=.0365;MY=1.4005 # eye centre (the eye bone) and radius, mouth height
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
GD=os.environ['JIM_GUIDE'];SM=np.load(os.path.join(GD,'skinmap.npz'))['S'] # the guide's bare skin: distance from the axis by height (1 mm) and direction (half a degree)
def skinmap(a,y):
  u=np.clip(np.degrees(np.abs(a))/.5,0,359.999);v=np.clip((y-1.19)/.001,0,469.999);i,k=v.astype(int),u.astype(int);f,h=v-i,u-k
  return (SM[i,k]*(1-h)+SM[i,k+1]*h)*(1-f)+(SM[i+1,k]*(1-h)+SM[i+1,k+1]*h)*f
JW=prof([(1.17,.060),(1.284,.070),(1.292,.092),(1.300,.091),(1.312,.104),(1.330,.117),(1.350,.126),(1.370,.131),(1.390,.134),(1.43,.128),(1.46,.090),(1.68,.060)]) # the jowls, off the approved front and three-quarter views
JF=prof([(1.17,.070),(1.284,.090),(1.292,.120),(1.300,.144),(1.312,.165),(1.330,.180),(1.350,.184),(1.370,.180),(1.390,.172),(1.43,.150),(1.46,.090),(1.68,.060)])
NK=prof([(1.17,.142),(1.215,.138),(1.235,.129),(1.255,.118),(1.275,.106),(1.295,.094),(1.32,.080),(1.68,.060)]) # throat, forward to the open shirt
LEAN=[False] # the thinner face he had before, kept to know how far the moustache has to move out
def shell(p):
  a=np.arctan2(p[:,0],p[:,2]);y=p[:,1];X=.17*np.abs(a);r=skinmap(a,y+.0110*ss(1.392,1.325,y)*ss(1.24,1.285,y)*ss(2.0,1.2,np.abs(a)))
  s_,c_=np.abs(np.sin(a)),np.maximum(np.cos(a),0);jn=2.15 if LEAN[0] else 3.1;jr=((s_/JW(y))**jn+(c_/JF(y))**jn)**(-1/jn);jr=np.where(np.cos(a)>-.25,jr,0);k_=.014;h_=np.clip(.5+.5*(jr-r)/k_,0,1);r=r+(jr-r)*h_+k_*h_*(1-h_)*(jr>r-.02)
  if not LEAN[0]:r=r+.0060*np.exp(-((np.degrees(np.abs(a))-50)/20)**2-((y-1.452)/np.where(y>1.452,.022,.032))**2) # the apple of the cheek
  r=np.maximum(r,NK(y)*ss(1.75,.95,np.abs(a)))
  d=np.hypot((X-.0662)/np.where(X>.0662,.0440,.0480),(y-1.5265)/np.where(y>1.5265,.0385,.0350));r=r-np.where(y>1.5265,.0150,.0130)*(1-ss(.60,1.02,d))-.0060*np.exp(-((X-.0400)/.0130)**2-((y-1.5110)/.0150)**2)*ss(.012,.028,X)      # sockets: the lids stand in these
  r=r+.0036*g2(X,y,.0150,1.3430,.0115,.0150)-.0078*np.exp(-(X/.0066)**2)*np.exp(-((y-1.3400)/np.where(y>1.3400,.0170,.0130))**2)   # the dimple in his chin, a pad either side
  r=r-.0026*np.exp(-((y-1.3760-9*X**2)/.0060)**2)*ss(.050,.020,X)+.0014*g2(X,y,0,1.3620,.030,.0080)                                 # hollow under the lower lip
  return np.hypot(p[:,0],p[:,2])-r
def smin(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def ball(p,c,r):r=np.array(r)*np.ones(3);d=p-np.array(c);k=np.linalg.norm(d/r,axis=1);return (k-1)*r.min()*np.maximum(k,.3)/np.maximum(np.linalg.norm(d/r**2,axis=1)*r.min(),1e-6)*1.0 if 0 else (k-1)*r.mean()
def capsule(p,a,b,ra,rb):a,b=np.array(a),np.array(b);v=b-a;t=np.clip(((p-a)@v)/(v@v),0,1);return np.linalg.norm(p-a-t[:,None]*v,axis=1)-(ra+(rb-ra)*t)
NOSE=np.array([0,1.4750,.2030]);NR=np.array([.0415,.0395,.0410])
def surface(p):
  f=shell(p);s=p*[1,1,1];s[:,0]=np.abs(s[:,0])
  f=smin(f,ball(s,(.0405,1.4650,.1850),(.0185,.0175,.0220)),.0150)
  f=smin(f,ball(p,NOSE,NR*.990),.0150) # the root the ball of the nose sits on
  return -smin(-f,ball(s,(.0190,1.4335,.2080),(.0095,.0075,.0110)),.006)
def grad(p,e=.0014):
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
for k in range(1,K//2):tt+=[[k,k+1,K-k],[k+1,K-k-1,K-k]] if k<K//2-1 else [[k,k+1,K-k]] # close the back of the mouth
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
def puff(p,k,deg,y0,rd,up,dn,side=0): # flesh pushed straight out from the middle of the head
  a=np.degrees(np.arctan2(p[:,0],p[:,2]));y=p[:,1];r=np.hypot(p[:,0],p[:,2]);w=k*np.exp(-((np.abs(a)-deg)/rd)**2-((y-y0)/np.where(y>y0,up,dn))**2)*ss(.100,.125,r)
  if side:w=w*ss(-4,4,a*side)
  return p*np.array([1,0,1])/np.maximum(r,1e-6)[:,None]*w[:,None]
def fullgrin(p):return puff(p,.0140,50,1.456,20,.022,.036)+puff(p,.0120,50,1.376,28,.034,.038)
def fullwink(p):return puff(p,.0085,46,1.462,20,.013,.032,-1)
def undchin(p): # the soft roll under the chin
  a=np.degrees(np.abs(np.arctan2(p[:,0],p[:,2])));r=np.hypot(p[:,0],p[:,2]);k=(.0125*np.exp(-((p[:,1]-1.301)/.0095)**2)-.0030*np.exp(-((p[:,1]-1.321)/.0060)**2))*ss(78,35,a)*ss(.07,.10,r);return p*np.array([1,0,1])/np.maximum(r,1e-6)[:,None]*k[:,None]
def lips_open(p,w,x): # the grin: lower lip down and round, top lip up off the teeth
  b=np.clip(1-(np.abs(x)/.056)**2.2,0,1);near=np.exp(-((p[:,1]-MY)/.040)**2)*ss(.10,.135,p[:,2]);lo=w*b*near;hi=(1-w)*b*np.exp(-((p[:,1]-MY)/.016)**2)*ss(.10,.135,p[:,2])
  return np.c_[p[:,0]*.10*lo,-.0285*lo+.0090*hi,-.004*lo-.001*hi]
def skinmoves(p,w):
  x=RT*np.arctan2(p[:,0],p[:,2]);z=np.zeros_like(p)
  return {'jawOpen':jaw(p,w),'smile':corners(p,.0085,.0110,-.004)+cheekup(p,.55),'mouthNarrow':corners(p,-.0170,-.001,.010,(.030,.030,.06))+np.array([0,0,.0065])*gau(p,(0,MY,.195),(.035,.020,.05))[:,None],
   'browUp':browmove(p,.0140),'browDown':browmove(p,-.0110,0,.005),
   'grin':fullgrin(p)+undchin(p)+corners(p,.0275,.0230,-.0060)+cheekup(p,1.15)+lips_open(p,w,x)+jaw(p,w)*.13,
   'wink':fullwink(p)+np.array([.0060,.0110,-.0020])*gau(p,(.0560,MY+.012,.170),(.034,.030,.06))[:,None]+browmove(p,.0170,1)+browmove(p,-.0180,-1,.006)+cheekup(p,1.05,-1)+np.array([0,.0055,.0080])*gau(p,(-.070,1.4850,.140),(.034,.0150,.06))[:,None]}
_sm=skinmoves
def skinmoves(p,w):
  m=_sm(p,w);m['blinkL']=browmove(p,-.0035,1)+cheekup(p,.22,1);m['blinkR']=browmove(p,-.0035,-1)+cheekup(p,.22,-1);m['blink']=m['blinkL']+m['blinkR'];return m
new=[]
ha_=np.degrees(np.abs(np.arctan2(SK[:,0],SK[:,2])));hid=((ha_>112)&(SK[:,1]>1.425)&(SK[:,1]<1.500))|((ha_>78)&(SK[:,1]>1.600))|(SK[:,1]>1.634)|(SK[:,1]<1.215);hid[ring<nl+2]=False;ST=ST[~hid[ST].all(1)] # never seen under hair, hat and collar
km=skinmoves(SK,low);new.append([SK,SN,SU,ST,'skin',km])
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
def tashmoves(p):
  L_=ss(.080,.110,np.abs(p[:,0]));q0,q1=np.abs(p[:,0])-.118,p[:,1]-1.446;R_=np.maximum(np.hypot(p[:,0],p[:,2]),1e-6);o_=ss(.05,.12,np.abs(p[:,0]));s_=np.sign(p[:,0]);far=ss(-.02,.02,p[:,0])
  loop=np.c_[s_*.30*q0,.32*q1+.0030,q0*0]*L_[:,None]+np.c_[-s_*p[:,2],p[:,1]*0,s_*p[:,0]]*(.085*o_)[:,None]+p*np.array([1,0,1])*((.0050+.0030*far)*L_/R_)[:,None] # a rounder curl, drawn forward round the cheek and clear of it
  up_=p+np.array([0,.014,0]);side_=np.array([1,0,1]) # the swelling cheek carries it, out but not up
  tip=np.exp(-((np.abs(p[:,0])-.1149)**2+(p[:,1]-1.466)**2)/.022**2);off=lambda k:p*side_*(k*tip/R_)[:,None]
  mid=np.exp(-(p[:,0]/.060)**2)[:,None];out=ss(.05,.12,np.abs(p[:,0]))[:,None];sg=np.sign(p[:,0])[:,None]
  return {'jawOpen':np.array([0,.0030,.0010])*mid+np.array([0,-.0035,0])*out,'smile':np.array([0,.0030,0])*mid+np.c_[sg*.0050,np.full(len(p),.0070),np.zeros(len(p))]*out,'mouthNarrow':np.c_[-p[:,0]*.09,np.full(len(p),.001),.005*mid]+off(.0070),'grin':np.array([0,.0080,.0025])*mid+np.c_[sg*.0,np.full(len(p),.0125),np.full(len(p),.002)]*out+loop+fullgrin(up_)+cheekup(up_,1.15)*side_*out,'wink':np.array([0,.0050,0])*ss(.05,.12,-p[:,0])[:,None]+np.array([.0015,.0045,0])*ss(.04,.11,p[:,0])[:,None]+fullwink(up_)+cheekup(up_,1.05,-1)*side_*out+off(.0125*(1-far))+np.c_[p[:,2],p[:,1]*0,-p[:,0]]*(.085*o_*(1-far))[:,None]}
# ---- brows: slim, flat to the face and combed, a soft ragged inner end and a fine outer point; no back, as it is under the skin
bp=spline([(.0185,1.5884,0,.0066),(.0215,1.5894,0,.0089),(.0262,1.5906,0,.0101),(.0335,1.5920,0,.0106),(.0490,1.5925,0,.0106),(.0660,1.5900,0,.0099),(.0810,1.5838,0,.0085),(.0925,1.5752,0,.0062),(.1005,1.5672,0,.0035),(.1052,1.5608,0,.0004)],27)
BS=np.array([-1,-.93,-.8,-.6,-.36,-.12,.12,.36,.6,.8,.93,1.]);NB_=len(BS);bt=np.linspace(0,1,27)
def browskin(x,y,z): # the skin under a point seen from the front
  for _ in range(4):q_=outer(np.arctan2(x,z),y);z=np.maximum(z+(q_[:,2]-z)*1.,.02)
  return q_
def browmoves(p,a):
  t=np.clip((np.abs(p[:,0])-.0165)/.092,0,1);up=np.array([0,1,0]);arch=np.exp(-((t-.55)/.32)**2)[:,None]
  if a>0:wk=up*(.0080+.0100*arch-.004*(1-ss(0,.3,t))[:,None])
  else: # the wink off the icon: a slim S, dipping before the inner end and lifting at its very tip
    ki=np.linspace(-.2,1.2,281);ky=np.interp(ki,[0,.13,.33,.50,.68,.82,1],[-.0205,-.0300,-.0290,-.0170,-.0025,.0020,.0015]);g_=np.exp(-(np.arange(-24,25)*.005/.060)**2);ky=np.convolve(np.pad(ky,24,'edge'),g_/g_.sum(),'valid')
    wk=np.c_[np.full(len(p),.0060)*(1-ss(0,.6,t)),np.interp(t,ki,ky),np.zeros(len(p))]
  return {'browUp':up*(.0100+.0025*arch),'browDown':np.c_[-np.sign(p[:,0])*.003,-.0100+.003*t,np.zeros(len(p))],'wink':wk}
def brow():
  c2=bp[:,:2];tg=unit(np.gradient(c2,axis=0));sd=np.c_[-tg[:,1],tg[:,0]];xy=[];hi=[]
  rag=np.array([.0016,.0002,.0004,-.0009,.0001,-.0012,-.0004,-.0014,-.0002,-.0010,.0004,.0014]) # hair ends of uneven length
  for i in range(27):
    xy.append(c2[i]+sd[i]*(BS*bp[i,3])[:,None]+tg[i]*(.6*rag*[1,.45,.15,0][min(i,3)])[:,None]);hi.append((.0009+.0040*ss(0,.16,bt[i])*ss(1.02,.62,bt[i]))*np.maximum(1-np.abs(BS)**2.6,0)**.62-.0011*np.abs(BS)**8-.0009*(i==0)-.0006*(i==26))
  xy=np.concatenate(xy);hi=np.concatenate(hi);b0=browskin(xy[:,0],xy[:,1],np.full(len(xy),.145));n0=unit(grad(b0));p=b0+n0*hi[:,None];t_=[]
  for i in range(26):
    for k in range(NB_-1):x=i*NB_+k;y=x+NB_;t_+=[[x,y,x+1],[x+1,y,y+1]]
  t_=np.array(t_);nn=smooth_normals(p,t_,np.arange(len(p)))
  if (nn*n0).sum()<0:t_=t_[:,::-1];nn=-nn
  uv=np.c_[np.tile(R_TASH[0]+(R_TASH[2]-R_TASH[0])*(BS*.48+.5),27),np.repeat(R_TASH[1]+(R_TASH[3]-R_TASH[1])*(.01+.98*bt),NB_)]
  return (p,nn,uv,t_),b0,hi
def browride(b0,hi,a): # wherever the skin goes the brow lies on it, never through it or off it
  b=b0*[a,1,1];n0=unit(grad(b));p=b+n0*hi[:,None];o={}
  for k,d in browmoves(b,a).items():
    q=b+d;r=b.copy()
    for _ in range(7):m=skinmoves(r,np.zeros(len(r)))[k];r=browskin(q[:,0]-m[:,0],q[:,1]-m[:,1],np.maximum(r[:,2],.03))
    m=skinmoves(r,np.zeros(len(r)))[k];z=r[:,2]+m[:,2];o[k]=np.c_[q[:,:2],z]+unit(grad(r))*hi[:,None]-p
  return o
bx,b0,bh=brow();new.append([*bx,'tash',browride(b0,bh,1)]);new.append([*mirror(bx),'tash',browride(b0,bh,-1)])
# ================================================================ eyes: one round opening on the ball, and one sheet of skin from its rim out into the face
# The outline is drawn as seen from 15 degrees outward, where it is the same round shape in the front and three-quarter pictures. Every
# pose (open, half, blink, wink, glances) is the same build with another outline, so nothing is ever a separate shell standing on the face.
NE=40;et=2*np.pi*np.arange(NE)/NE;ec_,es_=np.cos(et),np.sin(et);EA=np.radians(15);EUP=ss(-.10,.35,es_);LOW=ss(.05,-.45,es_);UPR=ss(.10,.70,es_)
EP=dict(xo=.865,xi=.835,yo=-.070,yi=-.020,arch=.045,up=.640,lo=.590,pt=0.,ku=.7,kl=.7,lash=1.,plump=0.,shut=0.) # corners across and up, bow of the middle line, height above and below it
def edir(X,Y):Z=np.sqrt(np.maximum(1-X*X-Y*Y,1e-4));return unit(np.c_[X*np.cos(EA)+Z*np.sin(EA),Y,-X*np.sin(EA)+Z*np.cos(EA)])
def erim(q):
  n=2.12;cx=np.sign(ec_)*np.abs(ec_)**(2/n);s1=np.abs(es_)**(2/n);X=np.where(cx>0,q['xo'],q['xi'])*cx;sh=s1*(1-q['pt'])+q['pt']*np.minimum(es_**2,s1);k=(cx+1)/2
  return edir(X,q['yi']+(q['yo']-q['yi'])*k+q['arch']*(1-cx**2)+np.where(es_>0,q['up'],-q['lo'])*sh)
CUU=1-np.minimum(et,2*np.pi-et)/np.pi
def eturn(r,F,an):om=np.arccos(np.clip((r*F).sum(1),-1,1));o=unit(F-r*(r*F).sum(1,keepdims=True));return r*np.cos(an)[:,None]+o*np.sin(an)[:,None],o,om
_r0=erim(EP);_t=unit(np.roll(_r0,-1,0)-np.roll(_r0,1,0));_o=np.cross(_r0,_t);_o*=np.sign((_o*np.c_[ec_,es_,0*ec_]).sum());EFW=np.radians(8.5+3.5*ss(.0,.9,es_)-1.6*ss(0,-.8,es_));EF0=unit(_r0*np.cos(EFW)[:,None]+_o*np.sin(EFW)[:,None])
def periodic(v):a=np.degrees(et)/45;i=np.floor(a).astype(int);u=a-i;p=lambda k:np.array(v,float)[(i+k)%8];return .5*(2*p(0)+(p(1)-p(-1))*u+(2*p(-1)-5*p(0)+4*p(1)-p(2))*u**2+(3*p(0)-p(-1)-3*p(1)+p(2))*u**3)
QA=np.radians(periodic([45.5,37,23.5,12,6.0,9.6,20.5,33]));QY=periodic([1.5240,1.5555,1.5685,1.5595,1.5330,1.5075,1.4835,1.4925]) # where the sheet runs out on the bare skin
EQ=outer(QA,QY);EQN=unit(grad(EQ));HS=(.18,.40,.68,1.);HL=0.
def esheet(q,field):
  r=erim(q);d=r-_r0;F=unit(EF0+d*np.where(es_>0,q['ku'],q['kl'])[:,None]-(.16*q['shut']+.10*q['plump'])*(np.abs(ec_)**3)[:,None]*_o);_,o,om=eturn(r,F,0*et);g_=np.radians;L=q['lash'];up=EUP;rows=[]
  a2=g_(1.7)*(1+(L-1)*up);a3=g_(3.7)*(1+(L-1)*up);om=np.maximum(om,a3+g_(3.0));pl=q['plump']*ss(.15,-.6,es_)*ss(1.,.75,np.abs(ec_));gr=.0013*ss(.10,.75,es_)*(1-.5*q['plump']);gr=gr*(1-q['shut']);sk_=1-.30*q['shut']*np.maximum(ss(.2,.9,np.abs(ec_)),.4)
  for an,h in((g_(-1.),-.0020),(0*et,.0016-.0008*LOW),(a2,.0030-.0007*LOW),(a3,.0036-.0004*LOW),(a3+(om-g_(1.6)-a3)*.36,.0039-.0001*LOW),(a3+(om-g_(1.6)-a3)*.70,.0040),(om-g_(1.6),.0039+.0001*UPR),(om,.0038-gr),(om+g_(2.2),.0037+.0005*UPR)):
    an=np.broadcast_to(an,et.shape);k=len(rows);h=h*(sk_ if k>3 else 1)+(pl*.0020*(k in(4,5))+pl*.0014*(k in(3,6))) ;rows.append(EC+(RE+h)[:,None]*eturn(r,F,an)[0] if np.ndim(h) else EC+(RE+h)*eturn(r,F,an)[0])
  E1=rows[-1];rows.append(E1);mv=field(EQ);Q=EQ+mv+EQN*HL;L_=np.linalg.norm(Q-E1,axis=1,keepdims=True);an=om+g_(2.2);tE=unit(-r*np.sin(an)[:,None]+o*np.cos(an)[:,None]);tE=unit(tE+((1.5-1.0*LOW)+(2.0+LOW)*(q['shut']+q['plump']))[:,None]*unit(Q-E1));e_=1e-3
  tq=Q-E1;tq=unit(tq-EQN*(tq*EQN).sum(1,keepdims=True));tq=unit((EQ+tq*e_+field(EQ+tq*e_))-(EQ+mv))
  for s in HS:rows.append((2*s**3-3*s**2+1)*E1+(s**3-2*s**2+s)*L_*1.0*tE+(3*s**2-2*s**3)*Q+(s**3-s**2)*L_*1.0*tq)
  # the white: a sheet that follows the rim, so the soft shadow under the lid goes wherever the lid goes
  wr=eturn(r,F,g_(1.8)+0*et)[0];J_=np.arange(NE//2+1);t0,b0=wr[J_],wr[(-J_)%NE];w=[]
  for f in WF:v=(EC+(RE-.0002)*unit(t0+(b0-t0)*f));w.append(v)
  return np.concatenate(rows),np.concatenate(w)
WF=(0,.10,.24,.44,.66,.88,1.);RV=(0,.07,.22,.36,.50,.64,.76,.86,.97);NRW=14;NWC=NE//2+1
def ekeys(a): # the outline of each expression for one eye
  c=lambda b,**k:{**b,**k};add=lambda b,**k:{**b,**{x:b[x]+v for x,v in k.items()}}
  W=dict(xo=.870,xi=.850,yo=.105,yi=.120,arch=.165,up=.115,lo=.045,shut=0.,pt=.9,ku=.80,kl=.72,lash=2.9,plump=1.)
  b=EP if a>0 else {k:(v-.1*W[k])/.9 if k not in('ku','kl','pt') else v for k,v in EP.items()}
  g={k:add(b,**v) for k,v in dict(smile=dict(lo=-.07),grin=dict(up=-.03,lo=-.15),browUp=dict(up=.075,lo=.02),browDown=dict(up=-.10),lookDown=dict(up=-.17,lo=-.055),lookUp=dict(up=.15,lo=.05)).items()}
  g['blink']=c(b,yo=-.13,yi=-.10,arch=-.150,up=-.012,lo=-.004,ku=.26,kl=.90,lash=2.1,pt=.3,shut=1.);g['half']={k:(b[k]+g['blink'][k])/2 for k in b};return b,g,W
def eyelids(a):
  b,g,W=ekeys(a);zero=lambda p:p*0;fld=lambda *ks:(lambda p:(lambda m:sum(m[k] for k in ks))(skinmoves(p*[a,1,1],np.zeros(len(p))))*[a,1,1]);P0=esheet(b,zero);o={}
  for k in('jawOpen','smile','grin','browUp','browDown','lookDown'):q=esheet(g.get(k,b),fld(k) if k!='lookDown' else zero);o[k]=[x-y for x,y in zip(q,P0)]
  o['lookDown']=[(x-y)/2 for x,y in zip(esheet(g['lookDown'],zero),esheet(g['lookUp'],zero))]
  if a>0:q=esheet({**b,'up':b['up']+.03},fld('wink'));o['wink']=[x-y for x,y in zip(q,P0)]
  else:q,q2=esheet(W,fld('wink','grin')),esheet(g['grin'],fld('grin'));o['wink']=[x-y for x,y in zip(q,q2)]
  B=esheet(g['blink'],fld('blink'));h_=esheet(g['half'],lambda p:.5*fld('blink')(p));o['blink']=[x-y for x,y in zip(B,P0)];o['blinkArc']=[h-(x+y)/2 for h,x,y in zip(h_,B,P0)];o['blinkL' if a>0 else 'blinkR']=o['blink']
  return P0,o
def egrid(n,m,wrap):t=[];[t.extend([[a,b,c1],[c1,b,d]]) for i in range(n-1) for k in range(m if wrap else m-1) for a,c1 in[(i*m+k,i*m+(k+1)%m)] for b,d in[(a+m,c1+m)]];return np.array(t)
def lay(uvw): # the sheet's place on the skin's own picture, read off the net underneath it
  A=np.arctan2(SK[:,0],SK[:,2]);f=np.c_[A,SK[:,1]*5];t=ST[(SK[ST][:,:,2]>.05).all(1)&(ring[ST]>nl).all(1)];p0,p1,p2=f[t[:,0]],f[t[:,1]],f[t[:,2]];q=np.c_[np.arctan2(uvw[:,0],uvw[:,2]),uvw[:,1]*5];out_=np.zeros((len(q),2));ar=(p1[:,0]-p0[:,0])*(p2[:,1]-p0[:,1])-(p2[:,0]-p0[:,0])*(p1[:,1]-p0[:,1])
  for i,x in enumerate(q):
    u=((p1[:,0]-x[0])*(p2[:,1]-x[1])-(p2[:,0]-x[0])*(p1[:,1]-x[1]))/ar;v=((p2[:,0]-x[0])*(p0[:,1]-x[1])-(p0[:,0]-x[0])*(p2[:,1]-x[1]))/ar;j=np.minimum(np.minimum(u,v),1-u-v).argmax();out_[i]=SU[t[j,0]]*u[j]+SU[t[j,1]]*v[j]+SU[t[j,2]]*(1-u[j]-v[j])
  return out_
def hole(a):
  global ST
  c0=EQ[:,:2].mean(0);an=np.arctan2(SK[:,1]-c0[1],SK[:,0]*a-c0[0]);qa=np.arctan2(EQ[:,1]-c0[1],EQ[:,0]-c0[0]);qr=np.linalg.norm(EQ[:,:2]-c0,axis=1);i_=np.argsort(qa);R_=np.interp(an,qa[i_],qr[i_],period=2*np.pi);ins=(np.hypot(SK[:,0]*a-c0[0],SK[:,1]-c0[1])<R_+.0022)&(SK[:,2]>.05);rm=ins[ST].any(1);E_={}
  for t in ST[rm]:
    for x,y in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):E_[x]=E_.get(x,[])+[y]
  dir_={(x,y) for x,v in E_.items() for y in v};nx={x:y for x,y in dir_ if (y,x) not in dir_};st=next(iter(nx));o=[st]
  while nx[o[-1]]!=st:o.append(nx[o[-1]])
  assert len(o)==len(nx),(len(o),len(nx));ST=ST[~rm];return np.array(o)
def sew(p,A_,B_,nn): # a strip of triangles between two rings
  c=p[A_].mean(0);g=lambda I_:np.arctan2(p[I_,1]-c[1],p[I_,0]-c[0]);
  if np.sum(np.diff(np.unwrap(g(B_))))<0:B_=B_[::-1]
  s0=np.argmin(np.linalg.norm(p[B_]-p[A_[0]],axis=1));B_=np.roll(B_,-s0);i=j=0;t=[];nA,nB=len(A_),len(B_);d=lambda x,y:np.linalg.norm(p[x]-p[y])
  while i<nA or j<nB:
    a0,b0=A_[i%nA],B_[j%nB];a1,b1=A_[(i+1)%nA],B_[(j+1)%nB]
    if j>=nB or(i<nA and d(a1,b0)<d(a0,b1)):t.append([a0,b0,a1]);i+=1
    else:t.append([a0,b0,b1]);j+=1
  t=np.array(t);f=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]);fl=(f*nn[t].sum(1)).sum(1)<0;t[fl]=t[fl][:,::-1];return t
LIDH=100/152 # share of the lid's patch of picture that is lid; the white has the rest
def eyeskin(a):
  global ST
  (p,w),o=eyelids(a);n=NRW;M=np.array([a,1,1]);h2_=NE//2;CO=np.r_[np.arange(h2_+1),np.arange(h2_,NE),0];NC=len(CO);upc=np.arange(NC)<=h2_;pick=(np.arange(n)[:,None]*NE+CO).ravel();wh={k:v[1] for k,v in o.items()};o={k:v[0][pick] for k,v in o.items()};p=p[pick]
  t_=egrid(n,NC,False);c_=t_%NC;r_=t_//NC;t_=t_[~((c_.min(1)==h2_)&(c_.max(1)==h2_+1))&~((r_.min(1)==8)&(r_.max(1)==9))];nn=smooth_normals(p,t_,weld(p))
  if ((p-EC)*nn).sum()<0:t_=t_[:,::-1];nn=-nn
  s_=np.repeat(np.array([0]*10+list(HS)),NC);k=ss(.45,.95,s_)[:,None];sk_=s_>0;im_=unit(grad(p[sk_]));nn[sk_]=unit(nn[sk_]*(1-k[sk_])+im_*k[sk_])
  uv=np.zeros((len(p),2));rw=np.repeat(np.arange(n),NC);on=rw<9;ut=np.tile(upc,n)[on]
  uv[on,0]=R_LID[0]+(R_LID[2]-R_LID[0])*(.02+.96*np.tile(CUU[CO],n)[on]);uv[on,1]=R_LID[1]+(R_LID[3]-R_LID[1])*LIDH*np.where(ut,.5-.5*np.array(RV)[rw[on]],.5+.5*np.array(RV)[rw[on]])
  uv[~on]=lay(p[~on]*M);lp=hole(a);rg_=(n-1)*NC+np.r_[np.arange(h2_+1),np.arange(h2_+2,NC-1)];np_=len(p);p=np.concatenate([p,SK[lp]*M]);nn=np.concatenate([nn,SN[lp]*M]);uv=np.concatenate([uv,SU[lp]]);t_=np.concatenate([t_,sew(p,rg_,np.arange(np_,len(p)),nn)])
  tk=t_ if a>0 else t_[:,::-1];new.append([p*M,nn*M,uv,tk,'lid',{k:np.concatenate([v,(km[k][lp]*M if k in km else np.zeros((len(lp),3)))])*M for k,v in o.items()}])
  tw=egrid(len(WF),NWC,False);nw=unit(w-EC);fn=np.cross(w[tw[:,1]]-w[tw[:,0]],w[tw[:,2]]-w[tw[:,0]]);tw=tw if (fn*nw[tw[:,0]]).sum()>0 else tw[:,::-1];tw=tw if a>0 else tw[:,::-1]
  y0=R_LID[1]+(R_LID[3]-R_LID[1])*(LIDH+.05);uw=np.c_[R_LID[0]+(R_LID[2]-R_LID[0])*(.04+.92*np.tile(CUU[:NWC],len(WF))),y0+(R_LID[3]-y0)*np.repeat(WF,NWC)*.97];new.append([w*M,nw*M,uw,tw,'white',{k:v*M for k,v in wh.items()}])
ST=new[0][3]
for a in(1,-1):eyeskin(a)
new[0][3]=ST
# ---- the ball of the nose: its own clean shape, seated in the face
def nose():
  n,kk=13,28;pp=[];uu=[]
  for i in range(n+1):
    f=np.radians(128)*i/n
    for k in range(kk+1):
      a=2*np.pi*k/kk;d=np.array([np.sin(f)*np.cos(a),np.sin(f)*np.sin(a),np.cos(f)]);pp.append(NOSE+NR*d*[1,1.08 if d[1]>0 else 1,1]*(1+.035*max(0,-d[1])*(1-d[2]**2)));q=.5*i/n;uu.append([R_GUM[0]+(R_GUM[2]-R_GUM[0])*.86*(.5+q*np.cos(a)),R_GUM[1]+(R_GUM[3]-R_GUM[1])*(.5-q*np.sin(a))])
  pp=np.array(pp);t_=np.array([x for i in range(n) for k in range(kk) for a in[i*(kk+1)+k] for x in([a,a+kk+1,a+1],[a+1,a+kk+1,a+kk+2])]);nn=smooth_normals(pp,t_,weld(pp))
  if ((pp-NOSE)*nn).sum()<0:t_=t_[:,::-1];nn=-nn
  return pp,nn,np.array(uu),t_
new.append([*nose(),'nose',{'grin':np.array([[0,.0025,.001]]).repeat(14*29,0)}])
# ---- irises: a shallow cap on each ball, turned by the eye bones
IRA=np.radians(30.5)*.0350/RE*1.03
def iris():
  pp=[];uu=[];n,kk=5,32
  for i in range(n+1):
    f=IRA*(i/n)**.9
    for k in range(kk+1):
      a=2*np.pi*k/kk;bul=.0004+.0008*np.exp(-(f/.42)**4);pp.append(EC+(RE+bul)*np.array([np.sin(f)*np.cos(a),np.sin(f)*np.sin(a),np.cos(f)]));r=.5*f/IRA;uu.append([R_EYE[0]+(R_EYE[2]-R_EYE[0])*(.5+r*np.cos(a)),R_EYE[1]+(R_EYE[3]-R_EYE[1])*(.5-r*np.sin(a))])
  pp=np.array(pp);t_=[]
  for i in range(n):
    for k in range(kk):a=i*(kk+1)+k;b=a+kk+1;t_+=[[a,b,a+1],[a+1,b,b+1]]
  t_=np.array(t_);nn=smooth_normals(pp,t_,weld(pp))
  if ((pp-EC)*nn).sum()<0:t_=t_[:,::-1]
  return pp,unit(pp-EC),np.array(uu),t_ # the ball's own slope, so the one highlight stays round
eb=iris();tn=np.radians(-6.0);tn=np.array([[np.cos(tn),0,np.sin(tn)],[0,1,0],[-np.sin(tn),0,np.cos(tn)]]);eb=((eb[0]-EC)@tn.T+EC,eb[1]@tn.T,*eb[2:]);new.append([*eb,'eyeL',{}]);m=mirror(eb);m=(m[0],m[1],np.c_[R_EYE[0]+R_EYE[2]-m[2][:,0],m[2][:,1]],m[3]);new.append([*m,'eyeR',{}])
# ---- teeth: two real rows, a gum behind them, and a tongue
def teeth(up):
  n=10;W_=[.0160,.0138,.0126,.0114,.0104];xs=np.r_[0,np.cumsum(W_)];pp=[];uu=[];t_=[];h=.0205 if up else .0160
  for sg in(1,-1):
    for i in range(5):
      cols=np.linspace(0,1,6)
      for r,(v,b) in enumerate(((0,-.0015),(.25,.0010),(.6,.0018),(.88,.0010),(1,-.0022))):
        for q_ in cols:
          x=xs[i]+(xs[i+1]-xs[i])*(q_*1.0);round_=(1-(2*q_-1)**4);a=x/.052;z=.1755-.024*a**2+b*round_-.0011*(1-round_);y=(-1 if up else 1)*h*v*(1-.10*i/4*1.2)*(1-(.10 if v==1 else 0)*(1-round_));pp.append([sg*x,y,z]);uu.append([R_TEETH[0]+(R_TEETH[2]-R_TEETH[0])*(.5+sg*x/.125),R_TEETH[1]+(R_TEETH[3]-R_TEETH[1])*((v*.48) if up else (1-v*.48))])
      o=len(pp)-30
      for r in range(4):
        for k in range(5):a=o+r*6+k;b=a+6;t_+=[[a,b,a+1],[a+1,b,b+1]]
  pp=np.array(pp);t_=np.array(t_);nn=np.cross(pp[t_[:,1]]-pp[t_[:,0]],pp[t_[:,2]]-pp[t_[:,0]]);fl=nn[:,2]<0;t_[fl]=t_[fl][:,::-1];return pp,smooth_normals(pp,t_,np.arange(len(pp))),np.array(uu),t_
bend=lambda p:.0060*(np.abs(p[:,0])/.052)**2
tu=teeth(True);tl=teeth(False);tu=(tu[0]+np.c_[np.zeros(len(tu[0])),1.4105+bend(tu[0]),np.zeros(len(tu[0]))],*tu[1:]);tl=(tl[0]*[.94,1,.985]+np.c_[np.zeros(len(tl[0])),1.3710+bend(tl[0]),np.zeros(len(tl[0]))],*tl[1:])
rise=lambda p,k:np.c_[p[:,0]*.20,k*(np.abs(p[:,0])/.052)**2,np.zeros(len(p))]
new.append([*tu,'teeth',{'grin':rise(tu[0],.0110)+[0,-.0022,.0030]}])
new.append([*tl,'teeth',{'jawOpen':jaw(tl[0],np.ones(len(tl[0]))),'grin':rise(tl[0],.0110)+[0,.0032,.0015]}])
tg=[];tu_=[]
for i in range(6):
  for k in range(9):f=i/5;a=np.pi*k/8;tg.append([.030*np.cos(a)*(1-.35*f**3),1.3770+.0105*np.sin(a)*(1-.6*f**2),.105+.058*f]);tu_.append([R_GUM[0]+(R_GUM[2]-R_GUM[0])*(.90+.09*k/8),R_GUM[1]+(R_GUM[3]-R_GUM[1])*(.1+.8*f)])
tg=np.array(tg);t_=np.array([x for i in range(5) for k in range(8) for a in[i*9+k] for x in([a,a+9,a+1],[a+1,a+9,a+10])]);nn=smooth_normals(tg,t_,np.arange(len(tg)))
if nn[:,1].sum()<0:t_=t_[:,::-1];nn=-nn
new.append([tg,nn,np.array(tu_),t_,'tongue',{'jawOpen':jaw(tg,np.ones(len(tg)))*.92}])
# ---- ears, hat, hair, strap and moustache: cut from the guide, thinned and laid out by bake.py
FT=np.load(os.path.join(GD,'fit.npz'));gridt_=lambda n,m:np.array([x for i in range(n-1) for k in range(m-1) for a in[i*m+k] for x in([a,a+m,a+1],[a+1,a+m,a+m+1])])
def fitted(k,pull):
  p,n,u,t=(FT[k+'_'+q].astype(float) if q!='t' else FT[k+'_t'].astype(int) for q in 'pnut');w_=weld(p);e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);_,i,c_=np.unique(np.sort(w_[e],1),axis=0,return_index=True,return_counts=True);b=e[i[c_==1]];b=b[~(np.abs(p[b,0])<1e-5).all(1)] # open edge: tuck it into the head
  v=np.unique(b);re={a:len(p)+m for m,a in enumerate(v)};t=np.concatenate([t,np.array([x for a,c1 in b for x in([a,re[a],c1],[c1,re[a],re[c1]])])]);p=np.concatenate([p,p[v]+pull(p[v])]);n=np.concatenate([n,n[v]]);u=np.concatenate([u,u[v]]);return p,n,u,t
er=fitted('ear',lambda p:np.c_[np.full(len(p),-.012),np.zeros(len(p)),np.zeros(len(p))]);er=(er[0],er[1],np.c_[R_EAR[0]+(R_EAR[2]-R_EAR[0])*er[2][:,0],R_EAR[1]+(R_EAR[3]-R_EAR[1])*er[2][:,1]],er[3]);new.append([*er,'ear',{}]);new.append([*mirror(er),'ear',{}])
# ================================================================ put together: hat and scalp stay on the old sheet, all the rest on the new one
nm=[g.j['nodes'][k]['name'] for k in g.j['skins'][0]['joints']];hj=nm.index('head');names2=[n for n in names]+['wink','grin','lookDown','blinkArc'];full=1 if W.dtype==np.float32 else np.iinfo(W.dtype).max
aP,aN,aU,aT,aK,aJ,aW=[],[],[],[],[],[],[];ex={k:[] for k in names2};n=0;of=np.where(lab==FACE)[0]
full=1 if W.dtype==np.float32 else np.iinfo(W.dtype).max
def evened(p,t,jj,ww,hj_=None): # the grip of head, neck and chest runs into one another, with no step for the skin to tear at; the whole jaw belongs to the head
  nb=int(max(jj.max(),J.max()))+1;D_=np.zeros((len(p),nb));tot_=ww.sum(1,keepdims=True).astype(float);np.add.at(D_,(np.arange(len(p))[:,None],jj.astype(int)),ww/tot_);w_=weld(p);n_=w_.max()+1;G=np.zeros((n_,nb));c_=np.zeros(n_);np.add.at(G,w_,D_);np.add.at(c_,w_,1);G/=c_[:,None];X=np.zeros((n_,3));X[w_]=p
  a_=np.degrees(np.abs(np.arctan2(X[:,0],X[:,2])));hb=int(np.bincount(jj[p[:,1]>1.45].ravel().astype(int),weights=ww[p[:,1]>1.45].ravel()).argmax());jaw_=X[:,1]>np.interp(a_,[0,60,100,140,180],[1.292,1.300,1.345,1.385,1.385]);one=np.zeros(nb);one[hb]=1;G[jaw_]=one
  E=w_[np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]])];E=np.unique(np.sort(E,1),axis=0);E=E[E[:,0]!=E[:,1]];dg_=np.zeros(n_);np.add.at(dg_,E.ravel(),1)
  for _ in range(14):
    S_=np.zeros_like(G);np.add.at(S_,E[:,0],G[E[:,1]]);np.add.at(S_,E[:,1],G[E[:,0]]);S_/=np.maximum(dg_,1)[:,None];G=np.where((jaw_|(dg_==0)|(X[:,1]<1.222))[:,None],G,.4*G+.6*S_)
  o_=np.argsort(-G,1)[:,:4];v=np.take_along_axis(G,o_,1);v/=v.sum(1,keepdims=True);v*=full
  if W.dtype!=np.float32:v=np.floor(v);v[:,0]+=full-v.sum(1)
  return o_[w_].astype(jj.dtype),v[w_].astype(ww.dtype)
for p,nn,u,t,kd,mo in new:
  jj=np.zeros((len(p),4),J.dtype);ww=np.zeros((len(p),4),W.dtype);jj[:,0]=nm.index('eye.L') if kd=='eyeL' else nm.index('eye.R') if kd=='eyeR' else hj;ww[:,0]=full
  if kd=='skin': # neck follows the old skin's weights
    for i in np.where(p[:,1]<1.36)[0]:s_=of[((P0[of]-p[i])**2).sum(1).argmin()];jj[i]=J[s_];ww[i]=W[s_]
    jj,ww=evened(p,t,jj,ww)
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
  NA=52;u=np.linspace(-1,1,NA+1);u=.5+.5*np.sign(u)*(1-(1-np.abs(u))**1.0);u=u-.055*np.sin(2*np.pi*u);th_=np.radians(1+358*u);fr=np.minimum(th_,2*np.pi-th_);sg=np.where(th_<np.pi,1,-1);dg=np.degrees(fr)
  fy=1.2140+.114*np.sin(np.minimum(fr,np.pi/2)*.98)**.85+.018*ss(80,170,dg)+.019*np.exp(-((dg-72)/42)**2);LF=.13+.87*ss(17,31,dg);F=np.c_[sg*.1205*np.sin(fr)**.88,fy,np.where(np.cos(fr)>0,.151,.140)*np.cos(fr)]
  fe=np.radians(np.interp(dg,[4,24,34,60,90,176],[35,35,41,64,92,176]));out=np.c_[sg*np.sin(fe),np.zeros(NA+1),np.cos(fe)]
  E=np.c_[sg*np.interp(np.degrees(fe),[35,60,92,140,176],[.174,.164,.154,.153,.157])*np.sin(fe),np.interp(np.degrees(fe),[35,46,66,92,176],[1.1980,1.2130,1.2400,1.2700,1.2800]),np.interp(np.degrees(fe),[35,60,92,140,176],[.176,.166,.154,.153,.157])*np.cos(fe)]
  C=(F+E)/2+out*.007+[0,.013,0];leaf=lambda s_:(lambda s_:(1-s_)**2*F+2*s_*(1-s_)*C+s_**2*E)((s_*LF)[:,None])+out*(.0045*np.sin(np.pi*min(s_,1))*(1-LF))[:,None]
  inn=np.c_[sg*np.sin(fr),np.zeros(NA+1),np.cos(fr)];rows=[F-inn*.016-[0,.058,0],F-inn*.0095-[0,.024,0],F-inn*.0065-[0,.004,0],F-inn*.0010+[0,.0022,0]]
  for s_,gp in((.07,.0100),(.20,.0110),(.42,.0110),(.66,.0110),(.86,.0125),(.96,.0125)):rows.append(clear(leaf(s_),gp))
  rows+=[clear(leaf(1.0),.0095),clear(leaf(.985),.0055),clear(leaf(.90),.0020)] # a rounded edge, as thick as doubled cloth
  R=np.stack(rows);n=len(R) # rows x around
  gx,gy=np.meshgrid(np.linspace(-1,1,17),np.linspace(0,1,8));gx,gy=gx.ravel(),gy.ravel();px_=gx*.098;top=1.2190+np.maximum(0,np.abs(px_)-.010)*.60;yy_=top+(1.150-top)*gy;fr0=np.c_[px_,yy_,.150-3.2*px_**2+.02*gy];ed_=np.minimum(ss(1,.82,np.abs(gx)),ss(1,.45,gy));fr1=clear(fr0,.0035*ed_-.0045*(1-ed_),Q[shirt],M[shirt]);fd=((fr1[:,None]-Q[shirt][None])**2).sum(2).argmin(1);sk_=(1-ed_)>.5;fr1[sk_]-=M[shirt][fd[sk_]]*np.maximum(0,((fr1[sk_]-Q[shirt][fd[sk_]])*M[shirt][fd[sk_]]).sum(1)+.003)[:,None];far=np.array([np.sort(((Q-p_)**2).sum(1))[0]**.5 for p_ in fr1]);print('shirt front gap',far.max().round(4))
  for c_ in(0,NA): # close the two front ends
    R[:4,c_]=R[4,c_];R[-1,c_]=R[-2,c_]
  for _ in range(4):R[4:,1:-1]=.5*R[4:,1:-1]+.25*(R[4:,2:]+R[4:,:-2])
  p=R.reshape(-1,3);nR=len(p);t_=np.array([x for i in range(n-1) for k in range(NA) for a in[i*(NA+1)+k] for x in([a,a+NA+1,a+1],[a+1,a+NA+1,a+NA+2])]);nn=smooth_normals(p,t_,weld(p));o=np.arange(4,10)[:,None]*(NA+1)+np.arange(NA+1)
  if (nn[o]*(p[o]*[1,0,1])).sum()<0:t_=t_[:,::-1];nn=-nn
  ga,gb=np.meshgrid(np.linspace(0,1,NA+1),np.linspace(0,1,n));ci,ri=np.meshgrid(np.arange(NA+1),np.arange(n));ed2=np.minimum(ci.ravel(),NA-ci.ravel());uu=np.where(ed2<=9,ed2/9.,.30+.70*np.abs(((ed2-9)/6.+1)%2-1));vv=np.interp(np.arange(n),np.arange(13),[0,.10,.20,.26,.32,.40,.54,.70,.83,.90,.935,.97,1.]);uv=np.c_[(752+108*uu)/1024,(660+108*vv[ri.ravel()])/1024] # its own strip of cloth: up the stand, over the roll, down the leaf to a stitched edge
  tf=gridt_(8,17);nf_=smooth_normals(fr1,tf,weld(fr1))
  if nf_[:,2].sum()<0:tf=tf[:,::-1];nf_=-nf_
  p=np.concatenate([p,fr1]);nn=np.concatenate([nn,nf_]);t_=np.concatenate([t_,tf+nR]);uv=np.concatenate([uv,np.c_[(273+46*(np.round((gx+1)*8)%2))/1024,(241+46*(np.round(gy*7)%2))/1024]])
  bi=np.where(l==5039)[0][0];ab=np.linspace(0,2*np.pi,15);near_=((fr1-[.004,1.196,.15])**2).sum(1).argmin();bc0=fr1[near_];bn_=nf_[near_];bsd=unit(np.cross([0,1.,0],bn_));bup=np.cross(bn_,bsd)
  bt=np.concatenate([bc0+(bsd*np.cos(ab)[:,None]+bup*np.sin(ab)[:,None])*q_+bn_*w_ for q_,w_ in((.0088,-.001),(.0086,.0022),(.0072,.0032),(.0062,.0020),(.0001,.0020))]);tb_=gridt_(5,15);nb2=smooth_normals(bt,tb_,weld(bt))
  if (nb2@bn_).sum()<0:tb_=tb_[:,::-1];nb2=-nb2
  t_=np.concatenate([t_,tb_+len(p)]);p=np.concatenate([p,bt]);nn=np.concatenate([nn,nb2]);uv=np.concatenate([uv,np.repeat(V['TEXCOORD_0'][bi:bi+1],len(bt),0)])
  ve=l==1337;va=np.degrees(np.arctan2(P[:,0],P[:,2]))%360;cc=[]
  for d_ in range(114,247,6):
    k=np.where(ve&(np.abs(va-d_)<9)&(np.hypot(P[:,0],P[:,2])<.262))[0];k=k[P[k,1]>P[k,1].max()-.012];cc.append(P[k].mean(0))
  cc=np.array(cc)
  for _ in range(5):cc[1:-1]=.5*cc[1:-1]+.25*(cc[2:]+cc[:-2])
  print('vest neck',cc[::6].round(3).tolist());cc+=unit(cc*[1,0,1])*.002;tr=.0085*np.sin(np.pi*np.clip(np.linspace(0,1,len(cc)),.004,.996))**.35;oc=np.where(ve&(P[:,2]<-.1))[0];oc=oc[0];pt,nt,_,tt_=loft(cc,tr,tr*.8,[0,1,0],8,(0,0,1,1))
  t_=np.concatenate([t_,tt_+len(p)]);p=np.concatenate([p,pt]);nn=np.concatenate([nn,nt]);si=np.repeat(np.arange(len(cc)),9);sk2=np.tile(np.arange(9),len(cc));uv=np.concatenate([uv,np.c_[(325+54*(si%2))/1024,(125+22*sk2/8)/1024]])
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
def hand(): # smooth fingers, and a proper thumb on the hand he holds up: shorter, rounder, bent back a little
  bq=g.j['meshes'][0]['primitives'][0];at=bq['attributes'];V={k:g.get(v) for k,v in at.items()};T=g.get(bq['indices']).ravel().reshape(-1,3).astype(int);sk=g.j['skins'][0];nm=[g.j['nodes'][k]['name'] for k in sk['joints']];ib=g.get(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float);bp=np.linalg.inv(ib)[:,:3,3]
  P=V['POSITION'].astype(float);J_=V['JOINTS_0'].astype(int);wd=V['WEIGHTS_0'].dtype;full_=1. if wd==np.float32 else float(np.iinfo(wd).max);W_=V['WEIGHTS_0'].astype(float)/full_;U=V['TEXCOORD_0'].astype(float);dom=J_[np.arange(len(P)),W_.argmax(1)]
  isin=lambda *k:np.isin(dom,[nm.index(x) for x in k]);th=isin('hand.R',*[f'{x}{i}.R' for x in('thumb','index','middle','ring','pinky') for i in(1,2,3) if f'{x}{i}.R' in nm]);sel=np.where(th[T].all(1))[0];keep=np.delete(T,sel,0);w0=weld(P)
  ek=np.sort(np.concatenate([w0[T[:,[0,1]]],w0[T[:,[1,2]]],w0[T[:,[2,0]]]]),1);inn=np.sort(np.concatenate([w0[T[sel][:,[0,1]]],w0[T[sel][:,[1,2]]],w0[T[sel][:,[2,0]]]]),1);tot={};own={}
  for a,b in ek.tolist():tot[a,b]=tot.get((a,b),0)+1
  for a,b in inn.tolist():own[a,b]=own.get((a,b),0)+1
  N0=smooth_normals(P,T,w0);mid={};nP,nU,nJ,nW,fix=[],[],[],[],[]
  def m_(a,b):
    k=(min(a,b),max(a,b))
    if k not in mid:
      c=(P[a]+P[b])/2;e=(min(w0[a],w0[b]),max(w0[a],w0[b]));edge=own[e]<tot[e]
      if not edge:qa=c-N0[a]*((c-P[a])@N0[a]);qb=c-N0[b]*((c-P[b])@N0[b]);c=c*.35+.65*(qa+qb)/2
      acc={}
      for v in(a,b):
        for j_,w_ in zip(J_[v],W_[v]):acc[j_]=acc.get(j_,0)+w_/2
      z=sorted(acc.items(),key=lambda x:-x[1])[:4]+[(0,0.)]*4;z=z[:4];t_=sum(x[1] for x in z);mid[k]=len(P)+len(nP);nP.append(c);nU.append((U[a]+U[b])/2);nJ.append([x[0] for x in z]);nW.append([x[1]/t_ for x in z]);fix.append((a,b) if edge else None)
    return mid[k]
  new=[]
  for a,b,c in T[sel].tolist():d,e,f=m_(a,b),m_(b,c),m_(c,a);new+=[[a,d,f],[d,b,e],[f,e,c],[d,e,f]]
  n0=len(P);P=np.concatenate([P,nP]);U=np.concatenate([U,nU]);J_=np.concatenate([J_,nJ]);W_=np.concatenate([W_,nW]);T=np.concatenate([keep,new]);dom=J_[np.arange(len(P)),W_.argmax(1)]
  J2,J3=bp[nm.index('thumb2.R')],bp[nm.index('thumb3.R')];ax=unit(J3-J2);f=bp[nm.index('index2.R')]-J3;f=unit(f-ax*(f@ax));s=np.cross(ax,f);th=np.isin(dom,[nm.index('thumb2.R'),nm.index('thumb3.R')]);t=(P-J2)@ax;on=th&(t>.010)
  # even the lumps out along the thumb, then shape it
  w1=weld(P);E=np.concatenate([w1[T[:,[0,1]]],w1[T[:,[1,2]]],w1[T[:,[2,0]]]]);E=np.unique(np.sort(E,1),axis=0);nw=w1.max()+1;first=np.zeros(nw,int);first[w1]=np.arange(len(P));X=P[first].copy();mv=on[first]
  for k in range(10):
    s_=np.zeros_like(X);c_=np.zeros(nw);np.add.at(s_,E[:,0],X[E[:,1]]);np.add.at(s_,E[:,1],X[E[:,0]]);np.add.at(c_,E.ravel(),1);d=s_/np.maximum(c_,1)[:,None]-X;X[mv]+=d[mv]*(.55 if k%2==0 else -.57)
  t=(X-J2)@ax;u=np.clip((t-.010)/.076,0,1.05);xf=(X-J2)@f;xs=(X-J2)@s;L=mv
  g_=np.interp(u,[0,.25,.42,.68,.86,.95,1.05],[1,1.09,1.12,1.32,1.33,1.24,1.02]);cf=np.interp(u,[0,.5,1],[.0025,.0025,.0030]);xf2=cf+(xf-cf)*g_-.0150*u**2;xs2=xs*g_;t2=.010+(t-.010)*.80;Y=J2+ax*t2[:,None]+f*xf2[:,None]+s*xs2[:,None];X[L]=Y[L]
  for i_,e_ in enumerate(fix):
    if e_:X[w1[n0+i_]]=(X[w1[e_[0]]]+X[w1[e_[1]]])/2
  P=X[w1]
  Nf=smooth_normals(P,T,w1);Nf*=np.sign((Nf[:n0]*V['NORMAL'].astype(float)[:,:3]).sum());rb=[i for i,x in enumerate(nm) if x.endswith('.R') and any(k in x for k in('thumb','index','middle','ring','pinky'))];fs=(np.isin(J_,rb)*W_).sum(1);hs=(np.isin(J_,[nm.index('hand.R')])*W_).sum(1);plump=np.zeros(nw);np.maximum.at(plump,w1,.0030*np.clip(fs+.7*hs,0,1));P=P+Nf*plump[w1][:,None] # rounder fingers on the hand he holds up
  for i_,e_ in enumerate(fix):
    if e_:P[w1==w1[n0+i_]]=(P[e_[0]]+P[e_[1]])/2
  fing=np.isin(dom,[i for i,x in enumerate(nm) if any(k in x for k in('hand','thumb','index','middle','ring','pinky'))]);Ns=smooth_normals(P,T,w1);N=np.concatenate([V['NORMAL'].astype(float)[:,:3],np.zeros((len(P)-n0,3))]);flip=np.sign((Ns[:n0][fing[:n0]]*unit(N[:n0][fing[:n0]])).sum());N[fing]=Ns[fing]*flip
  NW=np.zeros((nw,3));np.add.at(NW,w1,unit(N));NW=unit(NW) # one slope per point, and on the seam the slope its neighbour's edge has
  for i_,e_ in enumerate(fix):
    if e_:N[n0+i_]=unit(NW[w1[e_[0]]]+NW[w1[e_[1]]])
  if full_!=1.:w_=np.floor(W_*full_);w_[:,0]+=full_-w_.sum(1);W_=w_
  for k,x in(('POSITION',P),('NORMAL',N),('TEXCOORD_0',U),('JOINTS_0',J_),('WEIGHTS_0',W_)):
    a0=g.j['accessors'][at[k]];at[k]=g.add(x.astype(V[k].dtype),a0['type'],a0['componentType'],34962,k=='POSITION')
    if a0.get('normalized'):g.j['accessors'][at[k]]['normalized']=True
  bq['indices']=g.add(T.ravel(),'SCALAR',5123,34963);print('hand: thumb tris',len(sel),'->',len(new),'verts +',len(P)-n0)
hand()
# the eyes turn about their own new middles
for sd,x_ in(('eye.L',EC[0]),('eye.R',-EC[0])):
  nd=next(n_ for n_ in g.j['nodes'] if n_.get('name')==sd);nd['translation'][0]=float(x_);ia=g.j['skins'][0]['inverseBindMatrices'];M_=g.get(ia).copy().reshape(-1,4,4);k_=[g.j['nodes'][k]['name'] for k in g.j['skins'][0]['joints']].index(sd);b_=np.linalg.inv(M_[k_].T.astype(float));b_[0,3]=x_;M_[k_]=np.linalg.inv(b_).T;g.j['skins'][0]['inverseBindMatrices']=g.add(M_.reshape(-1,16),'MAT4',5126)
# ================================================================ write
def pack(q): # slopes, sheet positions, joints and weights in small whole numbers: the same picture for far fewer bytes (KHR_mesh_quantization)
  at=q['attributes']
  def put(k,x,ty,ct,stride,norm=True):
    at[k]=g.add(x,ty,ct,34962);a=g.j['accessors'][at[k]];a['count']=len(x)
    if norm:a['normalized']=True
    if stride:g.j['bufferViews'][a['bufferView']]['byteStride']=stride
  n_=g.get(at['NORMAL']).astype(float);put('NORMAL',np.c_[np.round(np.clip(unit(n_),-1,1)*32767),np.zeros(len(n_))],'VEC3',5122,8)
  u_=g.get(at['TEXCOORD_0']).astype(float);assert u_.min()>=0 and u_.max()<=1;put('TEXCOORD_0',np.round(u_*65535),'VEC2',5123,0)
  put('JOINTS_0',g.get(at['JOINTS_0']),'VEC4',5121,0,False)
  w_=g.get(at['WEIGHTS_0']).astype(float);w_=w_/w_.sum(1,keepdims=True)*255;b_=np.floor(w_);b_[np.arange(len(b_)),w_.argmax(1)]+=255-b_.sum(1);put('WEIGHTS_0',b_,'VEC4',5121,0)
def sparse(d,slope=False):
  i=np.where(np.abs(d).max(1)>(.016 if slope else 6e-5))[0];d=np.clip(d,-1,1) if slope else d;a={'componentType':5120 if slope else 5122,'count':len(d),'type':'VEC3','normalized':True} # face moves in steps of .03 mm
  if slope:pass
  else:
    e=d*0;e[i]=np.round(d[i]*32767);a.update(min=np.minimum(e.min(0),0).tolist(),max=np.maximum(e.max(0),0).tolist())
  if len(i):
    s=len(g.views);v=np.round(d[i]*127).astype(np.int8).tobytes() if slope else np.round(d[i]*32767).astype(np.int16).tobytes();g.views+=[bytearray(i.astype(np.uint16).tobytes()),bytearray(v)];g.j['bufferViews']+=[{'buffer':0,'byteLength':0},{'buffer':0,'byteLength':0}];a['sparse']={'count':len(i),'indices':{'bufferView':s,'componentType':5123},'values':{'bufferView':s+1}}
  g.j['accessors'].append(a);return len(g.j['accessors'])-1
def prim(P,N,U,T,J_,W_,X,mat):
  uq,iv_=np.unique(T,return_inverse=True);P,N,U,J_,W_=P[uq],N[uq],U[uq],J_[uq],W_[uq];X={k:v[uq] for k,v in X.items()};T=iv_.reshape(-1,3)
  f8=W_/full*255.;W8=np.floor(f8);k8=f8.argmax(1);W8[np.arange(len(W8)),k8]+=255-W8.sum(1) # bone weights as bytes: a quarter of the size
  w1=weld(P);nb=smooth_normals(P,T,w1);jt=g.j['accessors'][A['JOINTS_0']]['componentType']
  def dn(d):
    mv=np.linalg.norm(d,axis=1)>2e-5;o=np.zeros_like(d)
    if mv.any():o[mv]=turn(N[mv],nb[mv],smooth_normals(P+d,T,w1)[mv])-N[mv]
    return o
  r={'attributes':{'POSITION':g.add(P,'VEC3',5126,34962,True),'NORMAL':g.add(N,'VEC3',5126,34962),'TEXCOORD_0':g.add(U,'VEC2',5126,34962),'JOINTS_0':g.add(J_,'VEC4',jt,34962),'WEIGHTS_0':g.add(W8,'VEC4',5121,34962)},'material':mat,'targets':[{'POSITION':sparse(X[n]),'NORMAL':sparse(np.zeros_like(X[n]) if n in('blinkL','blinkR','blinkArc') else dn(X[n]),True)} for n in names2]}
  g.j['accessors'][r['attributes']['WEIGHTS_0']]['normalized']=True
  r['indices']=g.add(T.ravel(),'SCALAR',5123,34963);return r
hq=np.abs(np.degrees(np.arctan2(HP[:,0],HP[:,2])));hl=(HK!='tash')&(hq>118)&(hq<143)&(HP[:,1]<1.405);HP[hl]*=np.c_[1-.13*ss(1.405,1.392,HP[hl][:,1]),np.ones(hl.sum()),1-.13*ss(1.405,1.392,HP[hl][:,1])] # a lock whose tip came back out through the neck
zero={k:np.zeros_like(HP) for k in names2}
tm=HK=='tash';aa=np.arctan2(HP[tm][:,0],HP[tm][:,2]);yy_=HP[tm][:,1];rr=lambda:np.linalg.norm(outer(aa,yy_)[:,[0,2]],axis=1);r1=rr();LEAN[0]=True;r0_=rr();LEAN[0]=False;HP=HP.copy();HP[tm]*=np.c_[1+(r1-r0_)/np.hypot(HP[tm][:,0],HP[tm][:,2]),np.ones(tm.sum()),1+(r1-r0_)/np.hypot(HP[tm][:,0],HP[tm][:,2])];print('moustache out by up to',(r1-r0_).max().round(4)) # carried out on the fuller cheeks
mv_=tashmoves(HP)
for k in mv_:zero[k][tm]=mv_[k][tm]
me['primitives']=[prim(HP,HN,HU,HT,np.tile([hj,0,0,0],(len(HP),1)).astype(J.dtype),np.tile([full,0,0,0],(len(HP),1)).astype(W.dtype),zero,1),prim(P1,N1,U1,T1,J1,W1,X1,SKIN_MAT)];me['extras']['targetNames']=names2
if 'weights' in me:me['weights']=[0]*len(names2)
for an in g.j['animations']:
  for ch in an['channels']:
    if ch['target']['path']=='weights':
      s=an['samplers'][ch['sampler']];v=g.get(s['output']).reshape(-1,len(names));s['output']=g.add(np.c_[v,np.zeros((len(v),len(names2)-len(names)))].reshape(-1,1),'SCALAR',5126)
for m_ in g.j['meshes']:
  for q_ in m_['primitives']:pack(q_)
for k in('extensionsUsed','extensionsRequired'):g.j[k]=sorted(set(g.j.get(k,[]))|{'KHR_mesh_quantization'})
g.compact();g.save(OUT);print(OUT,os.path.getsize(OUT),'was',os.path.getsize(SRC))
