"""Rebuilds Jim's face towards the app icon from the first approved model. All our own work: no outside art.

  <Blender>/python/bin/python3.13 scripts/jim-face/sculpt.py <original.glb> <out.glb>      (macOS: uses sips for JPEG)

The original is in git history: public/assets/models/gaffer/jim-v3-mobile-cbe752d8.glb. Skeleton, weights, body mesh and
animation clips are copied through untouched. A changed model needs a new file name (its hash) and JIM_V3_SHA256.
"""
import os,subprocess,sys,tempfile
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
from glb import *
SRC,OUT=sys.argv[1:3];TMP=tempfile.mkdtemp()
g=Glb(SRC);me=g.j['meshes'][1];q=me['primitives'][0];A=q['attributes'];names=me['extras']['targetNames']
P0=g.get(A['POSITION']).astype(float);N0=g.get(A['NORMAL']).astype(float);UV=g.get(A['TEXCOORD_0']).astype(float);J=g.get(A['JOINTS_0']);W=g.get(A['WEIGHTS_0']);I=g.get(q['indices']).ravel().astype(int)
M={n:g.get(t['POSITION']).astype(float) for n,t in zip(names,q['targets'])}
weldid,lab=parts(P0,I);T=I.reshape(-1,3);TL=lab[T[:,0]]
FACE,HAT,BRIM,MR,ML,BR,BL,ER,EL,CAP=6,16,0,572,4180,1441,4579,1948,4635,358
LIDS=[2111,2114,4888,4896];LUGS=[113,455,2978,4079,6829,8180];TEETH=[3344,3473,3637]
box=lambda k:(P0[lab==k].min(0),P0[lab==k].max(0))
HAIR=[k for k in np.unique(lab) if k not in [FACE,HAT,BRIM,MR,ML,BR,BL,ER,EL,CAP,2013,*LIDS,*LUGS,*TEETH] and (lab==k).sum()==58]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
gau=lambda P,c,r:np.exp(-((((P-np.array(c))/np.array(r))**2).sum(1)))
def smooth_normals(P,T,w):
  n=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);a=np.zeros((w.max()+1,3));
  for k in range(3):np.add.at(a,w[T[:,k]],n)
  a/=np.maximum(np.linalg.norm(a,axis=1,keepdims=True),1e-12);return a[w]
def turn(N,a,b): # rotate N by the turn that takes a to b
  v=np.cross(a,b);c=(a*b).sum(1,keepdims=True);r=N*c+np.cross(v,N)+v*(v*N).sum(1,keepdims=True)/np.maximum(1+c,.05);return r/np.maximum(np.linalg.norm(r,axis=1,keepdims=True),1e-9)
# ---------------------------------------------------------------- face forms
P=P0.copy();f=lab==FACE
def push(fn):
  P[f]+=fn(P[f])
nc=np.array([0,1.466,.200])
push(lambda p:(p-nc)*np.array([.62,.58,.42])*(np.exp(-(((p-nc)/[.037,.037,.062])**2).sum(1)**1.5)*ss(.168,.200,p[:,2]))[:,None])
push(lambda p:np.c_[-p[:,0]*.16*np.exp(-((p[:,1]-1.512)/.016)**2)*np.exp(-(p[:,0]/.034)**2)*ss(.16,.185,p[:,2]),np.zeros((len(p),2))])
push(lambda p:-np.c_[np.sign(p[:,0])*.0,np.zeros(len(p)),np.ones(len(p))]*(.0045*np.exp(-((np.abs(p[:,0])-.050)/.010)**2)*np.exp(-((p[:,1]-1.462)/.022)**2)*ss(.14,.155,p[:,2]))[:,None])
push(lambda p:np.array([0,.002,.004])*gau(p,(0,1.472,.23),(.03,.03,.03))[:,None])
for s in(-1,1):
  push(lambda p:np.array([s*.0065,.003,.0085])*gau(p,(s*.098,1.468,.155),(.036,.030,.05))[:,None])           # cheeks
  push(lambda p:np.array([0,0,.0042])*gau(p,(s*.056,1.4885,.153),(.030,.0075,.04))[:,None])                    # bags
  push(lambda p:np.array([0,0,-.0030])*gau(p,(s*.058,1.4765,.158),(.030,.0045,.04))[:,None])                   # crease under
  push(lambda p:np.array([0,0,.0050])*gau(p,(s*.060,1.5680,.15),(.040,.0085,.05))[:,None])                     # heavy brow fold
  push(lambda p:np.array([s*.0035,-.001,.0025])*gau(p,(s*.115,1.36,.11),(.04,.035,.06))[:,None])               # jowl
  ec=np.array([s*.172,1.475,-.01]);push(lambda p:(p-ec)*.13*(ss(.145,.165,s*p[:,0])*ss(1.38,1.41,p[:,1]))[:,None])
push(lambda p:np.array([0,-.001,.0045])*gau(p,(0,1.345,.17),(.032,.020,.04))[:,None])                         # chin
# hair: each lock waves and flicks out at its end
for n,k in enumerate(HAIR):
  s=lab==k;p=P[s];y0,y1=p[:,1].min(),p[:,1].max();t=(y1-p[:,1])/(y1-y0);c=p.mean(0);o=np.array([c[0],0,c[2]-.0]);o/=np.linalg.norm(o);side=np.cross([0,1,0],o);ph=n*2.4
  P[s]=p+o*(.010*t[:,None]**2.4+.0022*np.sin(t*7+ph)[:,None]*t[:,None])+side*(.0055*np.sin(t*5.2+ph)*t)[:,None]+np.array([0,1,0])*(.004*t**3*np.sin(ph))[:,None]
a,b=smooth_normals(P0,T,weldid),smooth_normals(P,T,weldid);N=N0.copy();mv=np.linalg.norm(P-P0,axis=1)>1e-6;N[mv]=turn(N0[mv],a[mv],b[mv])
# front depth map of the new face, to lay hair on it
G=.001;X0,Y0=-.2,1.25;D=np.full((420,420),-9.)
for t in T[TL==FACE]:
  p=P[t];x=(p[:,0]-X0)/G;y=(p[:,1]-Y0)/G;xa,xb=int(max(0,np.floor(x.min()))),int(min(419,np.ceil(x.max())));ya,yb=int(max(0,np.floor(y.min()))),int(min(419,np.ceil(y.max())))
  ar=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0])
  if ar<=1e-9 or xb<xa or yb<ya:continue
  yy,xx=np.mgrid[ya:yb+1,xa:xb+1];u=((x[1]-xx)*(y[2]-yy)-(x[2]-xx)*(y[1]-yy))/ar;v=((x[2]-xx)*(y[0]-yy)-(x[0]-xx)*(y[2]-yy))/ar;r=1-u-v;k=(u>=-.01)&(v>=-.01)&(r>=-.01);z=u*p[0,2]+v*p[1,2]+r*p[2,2];S=D[ya:yb+1,xa:xb+1];S[k]=np.maximum(S[k],z[k])
fz=lambda x,y:D[np.clip(((y-Y0)/G).round().astype(int),0,419),np.clip(((x-X0)/G).round().astype(int),0,419)]
# ---------------------------------------------------------------- new parts
new=[] # (P,N,UV,T,kind,{morph:delta},joint)
def spline(pts,n):
  pts=np.array(pts,float);m=len(pts);t=np.linspace(0,m-1,n);i=np.minimum(t.astype(int),m-2);u=(t-i)[:,None];p=lambda k:pts[np.clip(k,0,m-1)];a,b,c,d=p(i-1),p(i),p(i+1),p(i+2);return .5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u**2+(3*b-a-3*c+d)*u**3)
def loft(C,ra,rb,front,K,uvr,ridge=None,flip=False):
  n=len(C);t=np.gradient(C,axis=0);t/=np.linalg.norm(t,axis=1,keepdims=True);f=np.broadcast_to(np.array(front,float),(n,3)).copy();f-=t*(f*t).sum(1,keepdims=True);f/=np.linalg.norm(f,axis=1,keepdims=True);s=np.cross(t,f)
  th=np.linspace(0,2*np.pi,K+1);pp=[];uu=[]
  for i in range(n):
    r=1 if ridge is None else ridge(th,i/(n-1));pp.append(C[i]+s[i]*(np.cos(th)*ra[i]*r)[:,None]+f[i]*(np.sin(th)*rb[i]*r)[:,None]);uu.append(np.c_[uvr[0]+(uvr[2]-uvr[0])*th/2/np.pi,np.full(K+1,uvr[1]+(uvr[3]-uvr[1])*i/(n-1))])
  pp=np.concatenate(pp);uu=np.concatenate(uu);tt=[]
  for i in range(n-1):
    for k in range(K):a=i*(K+1)+k;b=a+K+1;tt+=[[a,b,a+1],[a+1,b,b+1]]
  tt=np.array(tt);nn=smooth_normals(pp,tt,weld(pp))
  mid=np.repeat(C,K+1,0)
  if ((pp-mid)*nn).sum()<0:tt=tt[:,::-1];nn=-nn
  return pp,nn,uu,tt
def mirror(x):p,n,u,t=x;return p*[-1,1,1],n*[-1,1,1],u,t[:,::-1]
def carry(p,src): # borrow the old part's movement for a new one laid in the same place
  s=np.where(lab==src)[0];d=((p[:,None]-P0[s][None])**2).sum(2);i=np.argsort(d,1)[:,:6];w=1/(np.take_along_axis(d,i,1)+1e-6);w/=w.sum(1,keepdims=True);return {n:(M[n][s][i]*w[...,None]).sum(1) for n in names}
RECT=(.5655,.492,.639,.690)
# moustache: one combed mass, lifting off the lip into thin curls
mp=spline([(a_,b_,c_,r_*(1.36 if a_<.1 and b_<1.45 else 1.5)) for a_,b_,c_,r_ in [(.0005,1.438,.200,.0125),(.018,1.4375,.2015,.0192),(.042,1.4295,.1950,.0212),(.068,1.4235,.1865,.0186),(.094,1.4285,.1815,.0136),(.1165,1.4430,.1765,.0098),(.1320,1.4640,.1690,.0073),(.1370,1.4860,.1630,.0056),(.1290,1.5045,.1610,.0046),(.1130,1.5095,.1640,.0039),(.1025,1.4995,.1685,.0033),(.1060,1.4885,.1705,.0026),(.1135,1.4905,.1715,.0012)]],34)
rid=lambda th,t:1+(.075*(1-t*.5))*np.cos(9*(th+2.2*t))+.03*np.cos(4*(th-1.5*t)+1)
m=loft(mp[:,:3],mp[:,3],mp[:,3]*.92,[0,0,1],18,RECT,rid)
need=np.maximum(0,fz(m[0][:,0],m[0][:,1])-.004-m[0][:,2]);print('moustache under skin mm',(need.max()*1000).round(1))
for x,src in((m,ML),(mirror(m),MR)):new.append((*x,'hair',carry(x[0],src),None))
# stray locks so the outline is hair and not a tube
for (i0,i1,off,r) in((3,13,(0,-.0165,.004),.0042),(5,16,(0,-.0125,.008),.0038),(2,11,(0,.0155,.004),.0040),(8,19,(.001,.0085,.006),.0032),(9,20,(.002,-.0085,.003),.0030)):
  c=mp[i0:i1,:3]+np.array(off)*np.linspace(1,1.15,i1-i0)[:,None];e=np.linspace(0,1,len(c));rr=r*np.sin(np.pi*np.clip(e*.92+.06,0,1))**.7;x=loft(c[::2],rr[::2],rr[::2],[0,0,1],5,RECT)
  for y,src in((x,ML),(mirror(x),MR)):new.append((*y,'hair',carry(y[0],src),None))
# brows: a tapered pad under overlapping locks
bp=spline([(.0195,1.5815,0,.0085),(.034,1.5885,0,.0122),(.052,1.5945,0,.0125),(.071,1.5955,0,.0108),(.090,1.5875,0,.0078),(.1045,1.5745,0,.0045),(.1125,1.5650,0,.0012)],15)
zb=np.array([fz(np.array([x]),np.array([y]))[0] for x,y in bp[:,:2]]);zb=np.maximum(zb,.10);zb=np.convolve(np.pad(zb,2,'edge'),np.ones(5)/5,'valid');C=np.c_[bp[:,:2],zb+.0025]
fr=np.c_[np.linspace(.15,.75,15),np.zeros(15),np.ones(15)]
pad=loft(C,bp[:,3],bp[:,3]*.42+.0008,fr,8,RECT,lambda th,t:1+.07*np.cos(5*th+6*t));br=[pad]
for j,(t0,ln,up) in enumerate(((0,.38,.55),(.08,.42,.30),(.18,.42,.05),(.02,.40,-.45),(.30,.42,.40),(.38,.42,-.10),(.26,.42,-.55),(.52,.44,.30),(.58,.42,-.35))):
  n=6;tt=np.clip(np.linspace(t0,t0+ln,n),0,1)*14;ii=np.minimum(tt.astype(int),13);u=(tt-ii)[:,None];c=C[ii]*(1-u)+C[ii+1]*u;rad=bp[ii,3];e=np.linspace(0,1,n)
  c=c+np.c_[np.zeros(n),rad*(up+(.55 if up>.2 else -.12 if up<-.2 else .1)*e),rad*.36+.0012];w=.0052*np.sin(np.pi*np.clip(.18+.82*e,0,1))**.8+.0003;br.append(loft(c,w,w*.62,fr[ii],5,RECT))
for y in br:
  for x,src in((y,BL),(mirror(y),BR)):new.append((*x,'hair',carry(x[0],src),None))
# lids: shells that turn over the eye, with a lash edge
EC=np.array([.0564,1.5264,.1175]);LR=(.150,.146,.191,.234)
def lid(E,upper,R=.0392):
  az=np.radians(np.linspace(-66,66,17));e0=np.radians(-4);sh=np.cos(az*90/66)**.62;ed=e0+(np.radians(E)-e0)*sh;far=np.radians(80 if upper else -72);rows=[];uv=[]
  for r,(k,rad) in enumerate(((0,.0350),(0,R-.0006),(.06,R+.0004),(.35,R),(.7,R),(1,R))):
    e=ed+(far-ed)*k;rows.append(EC+rad*np.c_[np.sin(az)*np.cos(e),np.sin(e),np.cos(az)*np.cos(e)]);v=(0,.10,.2,.5,.8,1)[r];uv.append(np.c_[np.linspace(LR[0],LR[2],17),np.full(17,LR[1]+(LR[3]-LR[1])*(.5*v+(0 if upper else .5)))])
  pp=np.concatenate(rows);tt=[]
  for i in range(5):
    for k in range(16):a=i*17+k;b=a+17;tt+=[[a,b,a+1],[a+1,b,b+1]]
  tt=np.array(tt);nn=smooth_normals(pp,tt,np.arange(len(pp)))
  if ((pp-EC)*nn).sum()<0:tt=tt[:,::-1];nn=-nn
  return pp,nn,np.concatenate(uv),tt
REST=(30,-33);SHUT=(-20,-21.5);SLY=(11,-19)
for u in(0,1):
  up=u==0;x=lid(REST[u],up);shut=lid(SHUT[u],up,.0405)[0]-x[0];sly=lid(SLY[u],up,.0397)[0]-x[0];wide=lid(REST[u]+(9 if up else -2),up)[0]-x[0]
  sq=lid(22 if up else -22,up,.0396)[0]-x[0];z=np.zeros_like(shut);mx=np.array([-1,1,1])
  new.append((*x,'lid',{'blink':shut,'blinkL':shut,'cock':wide,'browUp':wide*.7,'grin':sq},None));new.append((*mirror(x),'lid',{'blink':shut*mx,'blinkR':shut*mx,'cock':sly*mx,'browUp':wide*.7*mx,'grin':sq*mx},None))
# ---------------------------------------------------------------- put together
drop=np.isin(lab,[MR,ML,BR,BL,2013,*LIDS]);keep=np.where(~drop)[0];re=-np.ones(len(P),int);re[keep]=np.arange(len(keep));KT=re[T[~drop[T[:,0]]]]
kind=np.array(['']*len(P),dtype=object);kind[lab==FACE]='skin';kind[np.isin(lab,[HAT,BRIM,*LUGS])]='hat';kind[np.isin(lab,[CAP,*HAIR])]='head hair';kind[np.isin(lab,[ER,EL])]='eye';kind[np.isin(lab,TEETH)]='teeth'
names2=names+['cock','grin'];M2={n:M[n][keep] for n in names}
x=P0[:,0];lf=ss(-.012,.03,x)[:,None];rt=1-lf
M2['cock']=(M['browUp']*lf*.80+M['browDown']*rt*.55+M['smile']*rt*.35)[keep]
def cheeks(p):
  d=np.zeros_like(p)
  for a in(-1,1):d+=np.array([a*.004,.0075,.0065])*gau(p,(a*.092,1.462,.155),(.034,.028,.05))[:,None]
  return d
def mouthwide(p):
  k=np.exp(-(((p[:,1]-1.392)/.026)**2+(p[:,0]/.075)**4))*ss(.10,.14,p[:,2]);return np.c_[p[:,0]*.34*k,(np.abs(p[:,0])/.05)**1.6*.0085*k,-.006*(np.abs(p[:,0])/.05)*k]
teeth=lab==3344;tm=np.zeros_like(P);tc=P[teeth].mean(0);tm[teeth]=(P[teeth]-tc)*[.30,.35,0]+[0,-.0035,.0035]
M2['grin']=(M['jawOpen']*.36*(~teeth)[:,None]+M['smile']*.8+((lab==FACE)[:,None]*(mouthwide(P)+cheeks(P)))+tm)[keep]
aP,aN,aU,aT,aK=[P[keep]],[N[keep]],[UV[keep]],[KT],[kind[keep]];aJ,aW=[J[keep]],[W[keep]];n=len(keep);hj=[k for k,s in enumerate(g.j['skins'][0]['joints']) if g.j['nodes'][s]['name']=='head'][0];ex={k:[v] for k,v in M2.items()}
for p,nn,u,t,k,mo,_ in new:
  if k=='hair':
    l,r=ss(-.012,.03,p[:,0])[:,None],None;r=1-l;br_=p[:,1]>1.555
    c=mo['browUp']*l*.80+mo['browDown']*r*.55+mo['smile']*r*.35
    if br_.all():c=c+np.array([0,1,0])*(.0055*np.exp(-((p[:,0]-.074)/.022)**2))[:,None]
    mo=dict(mo,cock=c,grin=mo['smile']*.8+(0 if br_.all() else 1)*np.array([0,.0045,.003])*ss(1.47,1.43,p[:,1])[:,None])
  aP.append(p);aN.append(nn);aU.append(u);aT.append(t+n);aK.append(np.array([k]*len(p),dtype=object));jj=np.zeros((len(p),4),J.dtype);jj[:,0]=hj;ww=np.zeros((len(p),4),W.dtype);ww[:,0]=1 if W.dtype==np.float32 else np.iinfo(W.dtype).max;aJ.append(jj);aW.append(ww);n+=len(p)
  for k2 in ex:ex[k2].append(mo.get(k2,np.zeros_like(p)))
P1,N1,U1,T1,K1=map(np.concatenate,(aP,aN,aU,aT,aK));J1,W1=np.concatenate(aJ),np.concatenate(aW);X1={k:np.concatenate(v) for k,v in ex.items()};print('head verts',len(P1),'tris',len(T1),'was',len(P),len(T))
exec(open(os.path.join(HERE,'paint.py')).read())
# ---------------------------------------------------------------- write
def sparse(d,ref=None):
  i=np.where(np.abs(d).max(1)>1e-5)[0]
  a={'componentType':5126,'count':len(d),'type':'VEC3','min':np.minimum(d.min(0),0).tolist(),'max':np.maximum(d.max(0),0).tolist()}
  if len(i):
    s=len(g.views);g.views+= [bytearray(i.astype(np.uint16).tobytes()),bytearray(d[i].astype(np.float32).tobytes())];g.j['bufferViews']+=[{'buffer':0,'byteLength':0},{'buffer':0,'byteLength':0}];a['sparse']={'count':len(i),'indices':{'bufferView':s,'componentType':5123},'values':{'bufferView':s+1}}
  g.j['accessors'].append(a);return len(g.j['accessors'])-1
w1=weld(P1);nb=smooth_normals(P1,T1,w1)
def dn(d):
  mv=np.linalg.norm(d,axis=1)>1e-6;o=np.zeros_like(d);o[mv]=turn(N1[mv],nb[mv],smooth_normals(P1+d,T1,w1)[mv])-N1[mv];return o
old=[A[k] for k in A]+[q['indices']]+[v for t in q['targets'] for v in t.values()]
q['attributes']={'POSITION':g.add(P1,'VEC3',5126,34962,True),'NORMAL':g.add(N1,'VEC3',5126,34962),'TEXCOORD_0':g.add(U1,'VEC2',5126,34962),'JOINTS_0':g.add(J1,'VEC4',g.j['accessors'][A['JOINTS_0']]['componentType'],34962),'WEIGHTS_0':g.add(W1,'VEC4',g.j['accessors'][A['WEIGHTS_0']]['componentType'],34962)}
if g.j['accessors'][A['WEIGHTS_0']].get('normalized'):g.j['accessors'][q['attributes']['WEIGHTS_0']]['normalized']=True
q['indices']=g.add(T1.ravel(),'SCALAR',5123,34963);q['targets']=[{'POSITION':sparse(X1[n]),'NORMAL':sparse(dn(X1[n]))} for n in names2]
gl=me['primitives'][1];cnt=g.j['accessors'][gl['attributes']['POSITION']]['count'];gl['targets']+=[{'POSITION':sparse(np.zeros((cnt,3))),'NORMAL':sparse(np.zeros((cnt,3)))} for _ in range(2)]
me['extras']['targetNames']=names2
if 'weights' in me:me['weights']=me['weights']+[0,0]
# face clips carry one weight per morph: give the new one a still track
for an in g.j['animations']:
  for ch in an['channels']:
    if ch['target']['path']=='weights':
      s=an['samplers'][ch['sampler']];v=g.get(s['output']).reshape(-1,len(names));s['output']=g.add(np.c_[v,np.zeros((len(v),2))].reshape(-1,1),'SCALAR',5126)
g.compact();g.save(OUT);print(OUT,os.path.getsize(OUT),'was',os.path.getsize(SRC))
