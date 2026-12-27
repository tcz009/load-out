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
# ================================================================ the skull: old head as a radius for every bearing and height
GA,GY=360,240;YL,YH=1.18,1.66
def oldhead():
  R=np.zeros((GY,GA));p=P0;a=np.arctan2(p[:,0],p[:,2])/np.pi;u=(a+1)/2*GA;v=(p[:,1]-YL)/(YH-YL)*GY;r=np.hypot(p[:,0],p[:,2])
  for t in T[TL==FACE]:
    x,y,rr=u[t].copy(),v[t],r[t]
    if x.max()-x.min()>GA/2:x[x<GA/2]+=GA
    ar=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0])
    if abs(ar)<1e-9 or y.min()>GY-1 or y.max()<0:continue
    yy,xx=np.mgrid[max(0,int(y.min())):min(GY-1,int(y.max())+1)+1,int(x.min()):int(x.max())+2];s=((x[1]-xx)*(y[2]-yy)-(x[2]-xx)*(y[1]-yy))/ar;w=((x[2]-xx)*(y[0]-yy)-(x[0]-xx)*(y[2]-yy))/ar;k=(s>=-.02)&(w>=-.02)&(1-s-w>=-.02);z=s*rr[0]+w*rr[1]+(1-s-w)*rr[2];np.maximum.at(R,(yy[k],xx[k]%GA),z[k])
  a=(np.arange(GA)/GA*2-1)*np.pi;y=YL+(np.arange(GY))/GY*(YH-YL);A_,Y_=np.meshgrid(a,y);X=.17*np.abs(A_)
  hole=(R<.03)|((X<.066)&(Y_>1.425)&(Y_<1.55))|((X<.085)&(Y_>1.355)&(Y_<1.445))|(np.hypot((X-.066)/.052,(Y_-1.526)/.043)<1)|((X>.20)&(X<.345)&(Y_>1.385)&(Y_<1.56))|((X<.13)&(Y_>1.555))
  # smooth fill of everything the new face replaces, then a light blur of the rest
  V=R.copy();V[hole]=.15
  for n in range(2600):
    m=(np.roll(V,1,1)+np.roll(V,-1,1)+np.vstack([V[:1],V[:-1]])+np.vstack([V[1:],V[-1:]]))/4;V[hole]=m[hole]
    if n>2585:V=m
  return V
R0=oldhead()
def radius(a,y): # smooth lookup
  u=(a/np.pi+1)/2*GA;v=np.clip((y-YL)/(YH-YL)*GY,0,GY-1.001);i=np.floor(u).astype(int);j=np.floor(v).astype(int);f=u-i;h=v-j;w=lambda t:(((1-t)**3)/6,(3*t**3-6*t**2+4)/6,(-3*t**3+3*t**2+3*t+1)/6,t**3/6);r=0
  for m,wa in enumerate(w(f)):
    for n,wb in enumerate(w(h)):r=r+wa*wb*R0[np.clip(j+n-1,0,GY-1),(i+m-1)%GA]
  return r
EC=np.array([.0564,1.5264,.1175]);MY=1.4005 # eye centre (the eye bone), mouth height
def g2(X,Y,x,y,rx,ry):return np.exp(-((X-x)/rx)**2-((Y-y)/ry)**2)
def seg(X,Y,pts,w): # soft groove along a line
  d=1e9;m=len(pts)-1
  for i in range(m):
    a,b=np.array(pts[i]),np.array(pts[i+1]);v=b-a;t=np.clip(((X-a[0])*v[0]+(Y-a[1])*v[1])/(v@v),0,1);d=np.minimum(d,np.hypot(X-a[0]-t*v[0],Y-a[1]-t*v[1])+.0*t)
  return np.exp(-(d/w)**2)
SMILE=[(.054,1.480),(.068,1.464),(.079,1.444),(.085,1.421),(.084,1.400)]
# widths measured off the approved front view (the eye bones give its scale, and its low camera is allowed for)
_y=np.linspace(YL,YH,GY);_a=(np.arange(GA)/GA*2-1)*np.pi;_old=(radius(np.tile(_a,GY),np.repeat(_y,GA)).reshape(GY,GA)*np.abs(np.sin(_a))).max(1)
_new=np.interp(_y,[1.18,1.29,1.315,1.335,1.355,1.378,1.402,1.43,1.47,1.52,1.56,1.60,1.66],[.106,.094,.086,.090,.104,.123,.1365,.1415,.1380,.1310,.128,.126,.124])
for _ in range(8):_new[1:-1]=(_new[2:]+_new[:-2]+2*_new[1:-1])/4
slim=lambda y:np.interp(y,_y,_new/_old)
def shell(p):
  p=np.c_[p[:,0]/slim(p[:,1]),p[:,1:]];a=np.arctan2(p[:,0],p[:,2]);y=p[:,1];X=.17*np.abs(a);r=radius(a,y)
  r=r+.0150*g2(X,y,.104,1.462,.040,.032)                                  # apple cheeks
  r=r-.0075*seg(X,y,SMILE,.0085)*ss(1.380,1.40,y)+.004*g2(X,y,.066,1.425,.02,.03)     # smile lines, and the muzzle inside them
  r=r+.0095*g2(X,y,.082,1.402,.044,.038)+.0060*g2(X,y,.0,1.312,.07,.016)   # full lower cheeks and a soft double chin
  r=r+.0100*g2(X,y,.0,1.424,.060,.028)                                    # muzzle under the moustache
  r=r-.0065*g2(X,y,0,1.3690,.045,.0085)+.0150*g2(X,y,0,1.337,.040,.023)     # dent under the lip, chin
  r=r-.0062*np.exp(-(X/.0048)**2)*g2(X*0,y,0,1.335,1,.017)                  # cleft
  r=r+.0040*g2(X,y,.125,1.372,.050,.034)-.0050*seg(X,y,[(.03,1.292),(.09,1.300),(.15,1.325)],.007)  # jowls over the neck
  d=np.hypot((X-.0715)/np.where(X>.0715,.0440,.0455),(y-1.5265)/.0385);r=r-.0215*(1-ss(.62,1.08,d))      # sockets: the lids stand in these
  r=r+.0085*g2(X,y,.070,1.5760,.050,.0110)-.0030*np.exp(-(X/.010)**2)*g2(X*0,y,0,1.572,1,.012) # brow ridge and the frown pinch
  r=r+.0030*g2(X,y,.072,1.4865,.030,.0062)-.0016*seg(X,y,[(.040,1.4855),(.060,1.4765),(.090,1.4790),(.108,1.4900)],.0042) # bags
  for i,(yy,c) in enumerate(((1.5945,.004),(1.6050,.003),(1.6150,.002))):r=r-.0026*np.exp(-((y-yy-c*np.cos(X*36))/.0026)**2)*ss(.105,.07,X)
  for yy,sl in((1.545,.42),(1.5305,.04),(1.516,-.36)):r=r-.0017*np.exp(-((y-yy-sl*(X-.118))/.0021)**2)*ss(.112,.120,X)*ss(.152,.136,X)
  return np.hypot(p[:,0],p[:,2])-r
def smin(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def ball(p,c,r):r=np.array(r)*np.ones(3);d=p-np.array(c);k=np.linalg.norm(d/r,axis=1);return (k-1)*r.min()*np.maximum(k,.3)/np.maximum(np.linalg.norm(d/r**2,axis=1)*r.min(),1e-6)*1.0 if 0 else (k-1)*r.mean()
def capsule(p,a,b,ra,rb):a,b=np.array(a),np.array(b);v=b-a;t=np.clip(((p-a)@v)/(v@v),0,1);return np.linalg.norm(p-a-t[:,None]*v,axis=1)-(ra+(rb-ra)*t)
NOSE=np.array([0,1.4720,.2120]);NR=np.array([.0415,.0400,.0430])
def surface(p):
  f=shell(p);s=p*[1,1,1];s[:,0]=np.abs(s[:,0])
  n=capsule(p,(0,1.560,.146),(0,1.506,.190),.0150,.0245);f=smin(f,n,.024)
  f=smin(f,ball(s,(.0385,1.4640,.1840),(.0200,.0185,.0240)),.0210)
  f=smin(f,ball(p,NOSE,NR*.975),.0190) # the root the ball of the nose sits on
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
K,NR_=112,46;th=np.arange(K+1)/K*2*np.pi;c,s=np.cos(th),np.sin(th);LX=.0560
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
  hinge=np.array([0,1.462,.012]);k=w*ss(-.03,.075,p[:,2])*ss(1.265,1.325,p[:,1]);an=.265*k;d=p-hinge;y=d[:,1]*np.cos(an)-d[:,2]*np.sin(an);z=d[:,1]*np.sin(an)+d[:,2]*np.cos(an);return np.c_[-p[:,0]*.05*k,y-d[:,1],z-d[:,2]]
def cheekup(p,k,only=0):
  d=np.zeros_like(p)
  for a in(-1,1):
    if only and a!=only:continue
    d+=k*np.array([a*.0045,.0125,.0085])*gau(p,(a*.095,1.470,.150),(.036,.030,.06))[:,None]
  return d
def corners(p,dx,dy,dz,r=(.034,.030,.06)):
  d=np.zeros_like(p)
  for a in(-1,1):d+=np.array([a*dx,dy,dz])*gau(p,(a*.0580,MY+.010,.150),r)[:,None]
  return d
def browmove(p,dy,side=0,inner=0):
  d=np.zeros_like(p)
  for a in(-1,1):
    if side and a!=side:continue
    w=gau(p,(a*.062,1.584,.14),(.052,.021,.08))*ss(-.02,.02,a*p[:,0]);d+=np.array([0,1,0])*dy*w[:,None]+np.array([-a*inner,-abs(inner)*.8,.001])*(gau(p,(a*.024,1.580,.15),(.022,.02,.08)))[:,None]
  return d
def lips_open(p,w,x): # the grin: lower lip down and round, top lip up off the teeth
  b=np.clip(1-(np.abs(x)/.066)**2.2,0,1);near=np.exp(-((p[:,1]-MY)/.040)**2)*ss(.10,.135,p[:,2]);lo=w*b*near;hi=(1-w)*b*np.exp(-((p[:,1]-MY)/.016)**2)*ss(.10,.135,p[:,2])
  return np.c_[p[:,0]*.10*lo,-.0285*lo+.0090*hi,-.004*lo-.001*hi]
def skinmoves(p,w):
  x=RT*np.arctan2(p[:,0],p[:,2]);z=np.zeros_like(p)
  return {'jawOpen':jaw(p,w),'smile':corners(p,.0085,.0110,-.004)+cheekup(p,.55),'mouthNarrow':corners(p,-.0170,-.001,.010,(.030,.030,.06))+np.array([0,0,.0065])*gau(p,(0,MY,.17),(.035,.020,.05))[:,None],
   'browUp':browmove(p,.0140),'browDown':browmove(p,-.0110,0,.005),
   'grin':corners(p,.0230,.0220,-.0085)+cheekup(p,1.15)+lips_open(p,w,x)+jaw(p,w)*.13,
   'wink':browmove(p,.0150,1)+browmove(p,-.0250,-1,.010)+cheekup(p,1.05,-1)}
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
mp=spline([(-.0030,1.4285,.2030,.0004),(.0020,1.4280,.2050,.0135),(.0160,1.4270,.2085,.0185),(.0340,1.4275,.2060,.0220),(.0560,1.4300,.1990,.0256),(.0800,1.4265,.1905,.0232),(.1020,1.4240,.1820,.0172),(.1190,1.4305,.1740,.0130),(.1290,1.4450,.1680,.0098),(.1300,1.4610,.1650,.0078),(.1235,1.4735,.1650,.0064),(.1115,1.4785,.1680,.0052),(.1015,1.4730,.1710,.0040),(.0990,1.4645,.1735,.0028),(.1045,1.4605,.1745,.0010)],40)
mp[:,1]+=.0040
rid=lambda a,t:1+.020*np.cos(9*(a+2.4*t))+.014*np.cos(4*(a-1.6*t)+1)
tash=[loft(mp[:,:3],mp[:,3],mp[:,3]*.90,[0,0,1],18,R_TASH,rid)]
for i0,i1,off,r in((9,21,(0,.0150,.006),.0036),(14,26,(.001,.0095,.006),.0030),(8,20,(0,.003,.0180),.0036),(12,25,(0,-.007,.0145),.0032)):
  cc=mp[i0:i1,:3]+np.array(off)*np.linspace(1,1.12,i1-i0)[:,None];e=np.linspace(0,1,len(cc));rr=r*np.sin(np.pi*np.clip(e*.92+.06,0,1))**.7;tash.append(loft(cc[::2],rr[::2],rr[::2],[0,0,1],5,R_TASH))
def tashmoves(p):
  mid=np.exp(-(p[:,0]/.060)**2)[:,None];out=ss(.05,.12,np.abs(p[:,0]))[:,None];sg=np.sign(p[:,0])[:,None]
  return {'jawOpen':np.array([0,.0030,.0010])*mid+np.array([0,-.0035,0])*out,'smile':np.array([0,.0030,0])*mid+np.c_[sg*.0050,np.full(len(p),.0070),np.zeros(len(p))]*out,'mouthNarrow':np.c_[-p[:,0]*.09,np.full(len(p),.001),.005*mid],'grin':np.array([0,.0090,.0025])*mid+np.c_[sg*.0090,np.full(len(p),.0140),np.full(len(p),.002)]*out,'wink':np.array([0,.0050,0])*ss(.05,.12,-p[:,0])[:,None]}
for x in tash:
  for y in(x,mirror(x)):new.append([*y,'tash',tashmoves(y[0])])
# ---- brows: thick, S-shaped and tapered, built of overlapping hairs
bp=spline([(.0150,1.5865,0,.0015),(.0166,1.5872,0,.0118),(.0290,1.5900,0,.0123),(.0480,1.5925,0,.0118),(.0680,1.5895,0,.0108),(.0860,1.5790,0,.0086),(.0990,1.5640,0,.0054),(.1055,1.5510,0,.0012)],15)
zz=onface(np.arctan2(bp[:,0],.15)*RT,bp[:,1]);ob=lambda x,y:np.array([(lambda a:outer(np.array([a]),np.array([yy]))[0])(np.arctan2(xx,.145)) for xx,yy in zip(x,y)])
C_=ob(bp[:,0],bp[:,1]);bn=unit(grad(C_));C_=C_+bn*.0022
pad=loft(C_,bp[:,3],bp[:,3]*.62+.0008,bn,14,R_TASH,lambda a,t:1+.022*np.cos(7*a+5*t));br=[pad]
for t0,ln,up in((.34,.42,.28),(.42,.42,-.10),(.52,.46,-.30)):
  n=6;w_=np.clip(np.linspace(t0,t0+ln,n),0,1)*14;ii=np.minimum(w_.astype(int),13);u=(w_-ii)[:,None];cc=C_[ii]*(1-u)+C_[ii+1]*u;rad=bp[ii,3];e=np.linspace(0,1,n);cc=cc+np.c_[np.zeros(n),rad*(up+(.32 if up>.2 else -.12 if up<-.2 else .1)*e),np.zeros(n)]+bn[ii]*(rad*.34+.0010)[:,None];w=.0050*np.sin(np.pi*np.clip(.18+.82*e,0,1))**.8+.0003;br.append(loft(cc,w,w*.6,bn[ii],5,R_TASH))
def browmoves(p,a):
  t=np.clip((np.abs(p[:,0])-.017)/.096,0,1);up=np.array([0,1,0]);arch=np.exp(-((t-.55)/.32)**2)[:,None]
  if a>0:wk=up*(.0085+.0110*arch-.004*(1-ss(0,.3,t))[:,None])
  else:wk=np.c_[np.full(len(p),.0060)*(1-ss(0,.6,t)),-.0350*(1-.40*t)-.0080*(1-ss(0,.35,t)),np.full(len(p),.002)]
  return {'browUp':up*(.0130+.004*arch),'browDown':np.c_[-np.sign(p[:,0])*.004,-.0125+.004*t,np.zeros(len(p))],'wink':wk}
for x in br:
  y=(x[0]+np.array([0,.0022,0]),*x[1:]);new.append([*y,'tash',browmoves(y[0],1)]);m=mirror(x);new.append([*m,'tash',browmoves(m[0],-1)])
# ---- lids
def lid(E,upper,R=.0394,drop=0):
  az=np.radians(np.linspace(-84,84,21));e0=np.radians(-3+drop);sh=np.maximum(np.cos(np.clip(az*90/53,-np.pi/2,np.pi/2)),0)**(.50 if upper else .60);ed=e0+(np.radians(E)-e0)*sh;far=np.radians(84 if upper else -80);rows=[];uv=[]
  for r,(k,rad) in enumerate(((0,.0352),(0,R-.0010),(.03,R+.0006),(.10,R+.0010),(.38,R+.0002),(.7,R-.0002),(1,R-.0010))):
    e=ed+(far-ed)*k;rows.append(EC+rad*np.c_[np.sin(az)*np.cos(e),np.sin(e),np.cos(az)*np.cos(e)]);v=(0,.10,.2,.32,.55,.8,1)[r];uv.append(np.c_[np.linspace(R_LID[0],R_LID[2],21),np.full(21,R_LID[1]+(R_LID[3]-R_LID[1])*(.5*v+(0 if upper else .5)))])
  pp=np.concatenate(rows);t_=[]
  for i in range(6):
    for k in range(20):a=i*21+k;b=a+21;t_+=[[a,b,a+1],[a+1,b,b+1]]
  t_=np.array(t_);nn=smooth_normals(pp,t_,np.arange(len(pp)))
  if ((pp-EC)*nn).sum()<0:t_=t_[:,::-1];nn=-nn
  return pp,nn,np.concatenate(uv),t_
for a in(1,-1):
  for up in(True,False):
    E=(34 if a>0 else 31.5) if up else -34;x=lid(E,up);d=lambda e,R=.0394:lid(e,up,R)[0]-x[0];mm={'blink':d(-21 if up else -22.5,.0408),'browUp':d(E+(6 if up else 0)),'browDown':d(E-(7 if up else 0)),'smile':d(E+(0 if up else 5)),'grin':d(E-3 if up else -21.5,.0400),'wink':(d(E+10 if up else -36) if a>0 else d(9 if up else -12,.0403))}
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
    f=np.radians(80)*(i/n)**.9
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
          x=xs[i]+(xs[i+1]-xs[i])*(q_*.96+.02);round_=(1-(2*q_-1)**4);a=x/.052;z=.1655-.026*a**2+b*round_-.0020*(1-round_);y=(-1 if up else 1)*h*v*(1-.10*i/4*1.2)*(1-(.10 if v==1 else 0)*(1-round_));pp.append([sg*x,y,z]);uu.append([R_TEETH[0]+(R_TEETH[2]-R_TEETH[0])*(.5+sg*x/.125),R_TEETH[1]+(R_TEETH[3]-R_TEETH[1])*((v*.48) if up else (1-v*.48))])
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
  for k in range(9):f=i/5;a=np.pi*k/8;tg.append([.030*np.cos(a)*(1-.35*f**3),1.3770+.0105*np.sin(a)*(1-.6*f**2),.095+.058*f]);tu_.append([R_GUM[0]+(R_GUM[2]-R_GUM[0])*(.90+.09*k/8),R_GUM[1]+(R_GUM[3]-R_GUM[1])*(.1+.8*f)])
tg=np.array(tg);t_=np.array([x for i in range(5) for k in range(8) for a in[i*9+k] for x in([a,a+9,a+1],[a+1,a+9,a+10])]);nn=smooth_normals(tg,t_,np.arange(len(tg)))
if nn[:,1].sum()<0:t_=t_[:,::-1];nn=-nn
new.append([tg,nn,np.array(tu_),t_,'tongue',{'jawOpen':jaw(tg,np.ones(len(tg)))*.92}])
# ---- ears: helix, fold, bowl and lobe
def ear():
  nrm=unit(np.array([.78,.03,.62]));up=unit(np.array([-.02,1,-.14]));up=unit(up-nrm*(up@nrm));sd=np.cross(up,nrm);sd=sd if sd[2]<0 else -sd # sd: out and back
  c0=np.array([.1590,1.4985,-.0060])+sd*.0190;ka,kr=30,12;pp=[];uu=[]
  prof=lambda r,a:0
  def h(x,y): # relief of the front face, x back(+), y up, unit ear
    r=np.hypot(x,y);a=np.arctan2(y,x);edge=.86;z=.0
    hel=np.exp(-((r-.84)/.115)**2)*ss(-2.55,-2.0,-np.abs(a-.45)) # rolled rim, open at the front low corner
    anti=np.exp(-((np.hypot(x+.10,y+.02)-.50)/.105)**2)*ss(-.05,.40,x+.12*y+.25*np.maximum(0,y-.35))
    bowl=np.exp(-(((x+.14)/.40)**2+((y+.08)/.40)**2)**1.8);tri=np.exp(-(((x+.02)/.24)**2+((y-.56)/.14)**2));tragus=np.exp(-(((x+.62)/.13)**2+((y+.12)/.17)**2));lobe=np.exp(-(((x+.10)/.34)**2+((y+.80)/.22)**2))
    return .0135*hel+.0095*anti-.0205*bowl-.0060*tri+.0105*tragus+.0060*lobe
  rad=lambda a:np.c_[.0385*np.cos(a)*(1+.10*np.sin(a)),.0590*np.sin(a)*(1-.05*np.cos(a))]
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
# ---- hair: uneven locks from under the hat, dark at the root, greyer to the tip and the temple, flicking out at the neck
rng0=np.random.default_rng(11)
def hair():
  out=[]
  for layer in range(3):
    for a0 in np.arange(66,181,(8.0,9.4,12.0)[layer]):
      j=rng0.uniform(-1,1);a=a0+2.4*j+layer*2.8;fl=rng0.uniform()
      if a>182:continue
      temple=a<86;over=86<=a<116
      if temple:y0,ye,sweep,flick,w,puff,wave=1.606,1.500+.012*j+.013*layer,7,.007,.0098,.006,3.6
      elif over:y0,ye,sweep,flick,w,puff,wave=1.612,1.558+.008*j-.004*layer,15,.017,.0112,.016,4.4
      else:y0,ye,sweep,flick,w,puff,wave=1.612,1.418+.016*j+.024*layer,5*(a<165)+3*j,.021+.012*fl,.0118,.012,4.2
      n=10;t=np.linspace(0,1,n);y=y0+(ye-y0)*t;an=np.radians(a+sweep*t**1.4+wave*np.sin(t*6.4+j*3)*t);b=np.linalg.norm(outer(an,y)[:,[0,2]],axis=1);r=b+.0040+.0045*layer+puff*np.sin(np.pi*np.minimum(1,t*1.1))+.0022*np.sin(t*9+j*5)*t+flick*t**3;yy=y+(.62*flick+.004)*t**4;C=np.c_[np.sin(an)*r,yy,np.cos(an)*r];f=np.c_[np.sin(an),np.zeros(n),np.cos(an)]
      ww=w*(1+.28*j)*np.sin(np.pi*np.clip(.30+.70*t,0,1))**.70+.0004;q_=rng0.uniform();grey=(2 if q_<.16 else 1 if q_<.60 else 0) if a<100 else (1 if q_<.14 else 0);cw=(R_HAIR[2]-R_HAIR[0])/3;u0=R_HAIR[0]+cw*grey;out.append(loft(C,ww,ww*.58,f,6,(u0+.002,R_HAIR[1],u0+cw-.002,R_HAIR[3]),lambda q_,s_:1+.07*np.cos(4*q_+j*3)))
  return out
for x in hair():
  for y in(x,mirror(x)):new.append([*y,'hair',{}])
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
keep=np.where(np.isin(lab,[HAT,BRIM,CAP,*LUGS]))[0];re_=-np.ones(len(P0),int);re_[keep]=np.arange(len(keep));HT=re_[T[np.isin(TL,[HAT,BRIM,CAP,*LUGS])]];HP,HN,HU=P0[keep].copy(),N0[keep],UV[keep];HL=lab[keep]
sc=HL==CAP;HP[sc]=np.c_[HP[sc][:,0]*slim(HP[sc][:,1])*.985,HP[sc][:,1],HP[sc][:,2]*.985];ce=1.53+.055*ss(-.06,.0,HP[sc,2]);HP[sc,1]=np.where(HP[sc,1]<ce,ce-(ce-HP[sc,1])*.25,HP[sc,1]);hr=HL!=CAP;hy=HP[hr,1];HP[hr,1]=np.where(hy>1.615,1.615+(hy-1.615)*1.13,hy)+.012*ss(.06,.26,HP[hr,2])*ss(1.72,1.62,hy)-.012*(HP[hr,0]/.2)**2*ss(1.70,1.60,HP[hr,1])
print('tris: new',{k:int((K1[T1[:,0]]==k).sum()) for k in np.unique(K1)},'hat',len(HT),'was',len(T),'verts',len(P1)+len(HP),'was',len(P0))
exec(open(os.path.join(HERE,'paint.py')).read())
# ---- collar: up round the neck and closer in, as in the front view
bq0=g.j['meshes'][0]['primitives'][0];ai=bq0['attributes']['POSITION'];BP=g.get(ai).astype(float);_,bl0=parts(BP,g.get(bq0['indices']).ravel());cl_=np.isin(bl0,[2980,4033]);t_=ss(1.265,1.335,BP[cl_,1]);BP[cl_]=np.c_[BP[cl_,0]*(1-.10*t_),BP[cl_,1]+.016*t_,BP[cl_,2]*(1-.04*t_)];sx_=np.abs(BP[cl_,0]);BP[cl_,0]=np.sign(BP[cl_,0])*np.where(sx_>.150,.150+(sx_-.150)*.45,sx_);g.put(ai,BP)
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
me['primitives']=[prim(HP,HN,HU,HT,J[keep],W[keep],zero,1),prim(P1,N1,U1,T1,J1,W1,X1,SKIN_MAT)];me['extras']['targetNames']=names2
if 'weights' in me:me['weights']=[0]*len(names2)
for an in g.j['animations']:
  for ch in an['channels']:
    if ch['target']['path']=='weights':
      s=an['samplers'][ch['sampler']];v=g.get(s['output']).reshape(-1,len(names));s['output']=g.add(np.c_[v,np.zeros((len(v),2))].reshape(-1,1),'SCALAR',5126)
g.compact();g.save(OUT);print(OUT,os.path.getsize(OUT),'was',os.path.getsize(SRC))
