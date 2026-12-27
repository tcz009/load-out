# the guide's bare skin as distance from the head's axis, by direction and height, both halves folded together; hair, hat, moustache, eyes, ears and the hard mouth creases are filled in smoothly
import numpy as np
z=np.load('pts.npz');p=z['p'].astype(float)*.30+[0,1.5234,.0103];c=z['c'].astype(float)/255;n=z['n'].astype(float)
mx,mn=c.max(1),c.min(1);sat=(mx-mn)/np.maximum(mx,1e-3);lum=c.mean(1);x,y,zz=np.abs(p[:,0]),p[:,1],p[:,2]
skin=(c[:,0]>c[:,2]*1.22)&(c[:,0]<c[:,2]*2.6)&(lum>.36)&(c[:,2]>.22)
a=np.degrees(np.arctan2(x,zz));r=np.hypot(x,zz)
NOSE=np.array([0,1.4755,.2000])
k=skin&(y>1.19)&(y<1.622)
k&=~((zz>.198)&(y>1.436)&(x<.052))                      # ball of the nose
k&=~((a>66)&(a<135)&(y>1.40)&(y<1.60)&((r>.1535)|(a>84)))  # ears
e=((x-.0625)/.041)**2+((y-1.5255)/.032)**2;k&=~((e<1)&(zz>.08)) # eyes and lids
k&=n[:,2]*np.cos(np.radians(a))+n[:,0]*np.sign(p[:,0])*np.sin(np.radians(a))>-.05
A,Y=361,471;ia=np.clip((a/.5+.5).astype(int),0,A-1);iy=((y-1.19)/.001+.5).astype(int);iy=np.clip(iy,0,Y-1)
R=np.zeros((Y,A));np.maximum.at(R,(iy[k],ia[k]),r[k]);cn=np.zeros((Y,A));np.add.at(cn,(iy[k],ia[k]),1)
# outermost only where well covered; drop stray cells
has=(cn>=2);
def blur(m,s=1):
  for _ in range(s):
    q=np.pad(m,1,'edge');m=(q[:-2,1:-1]+q[2:,1:-1]+q[1:-1,:-2]+q[1:-1,2:]+4*q[1:-1,1:-1])/8
  return m
_q=np.pad(R,2,'edge');_st=np.sort(np.stack([_q[i:i+Y,j:j+A] for i in range(5) for j in range(5)]),0);R=np.where(has&(np.abs(R-_st[14])>.0012),_st[14],np.where(has,R,_st[18]));has=has|(blur(has.astype(float),3)>.5)
dens=blur(has.astype(float),6);has&=dens>.55
yy=1.19+np.arange(Y)*.001;aa=np.arange(A)*.5;AA,YY=np.meshgrid(aa,yy);X=.17*np.radians(AA)
has&=~((np.abs(X-(.079+.010*np.cos((YY-1.36)/.03)))<.022)&(YY>1.325)&(YY<1.415))        # the two hard creases below the mouth corners
has&=~((X<.052)&(np.abs(YY-1.4035)<.013)&(YY>1.385))                       # lips: his own go here
src=open('../face/dev/sculpt.py').read().split('\n');ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
exec('\n'.join(l for l in src if l.startswith(('prof=','WD=','ZF=','ZB=','def radius'))))
base=radius(np.radians(AA).ravel(),YY.ravel()).reshape(AA.shape)
has&=(np.abs(R-base)<.032)|((X<.06)&(YY<1.34)&(YY>1.24));has&=~((YY>1.600-.0*AA)&(AA>50));has&=~((YY<1.300)&(AA>100)&(YY<1.20+.0011*(AA-100)+.02))
has&=~((np.hypot(X-.110,(YY-1.4680))<.026)&(X>.085))
has=blur(has.astype(float),4)>.80
D=np.where(has,R-base,0)
anchor=(YY>1.632)|(YY<1.200)
known=has|anchor
def step(m):q=np.pad(m,1,'reflect');return (q[:-2,1:-1]+q[2:,1:-1]+q[1:-1,:-2]+q[1:-1,2:])/4
M=D.copy()
for it in range(9000):M=np.where(known,D,step(M))
# hair surface, to keep the skull under it
dk=(lum<.34)&(y>1.33)&(y<1.60)&(a>66);H=np.full((Y,A),9.);rh=np.zeros((Y,A));np.maximum.at(rh,(iy[dk],ia[dk]),r[dk]);H[rh>0]=rh[rh>0]
for _ in range(6):q=np.pad(H,1,'edge');H=np.minimum.reduce([q[1:-1,1:-1],q[:-2,1:-1],q[2:,1:-1],q[1:-1,:-2],q[1:-1,2:]])
S=base+M;S=np.where(has,S,np.minimum(S,H-.007));S=np.where(blur(has.astype(float),6)>.99,blur(S,4),blur(S,22));np.savez('skinmap.npz',S=S,has=has)
import sys;sys.argv=['x'];from view import save
def shade(S):
  gy,ga=np.gradient(S,.001,np.radians(.5)*.17);nx=-ga;ny=-gy;l=1/np.sqrt(1+nx**2+ny**2);return np.clip((.55*nx*-1+.5*ny+.7)*l,0,1)
im=lambda m:np.repeat(m[::-1,:,None],3,2)
save('m.bmp',np.concatenate([im((S-.08)/.18),im(shade(S)),im(np.where(has,shade(S),0))],1))
print(S.min(),S.max(),has.mean());from meas2 import prof;prof(S,yy,aa)
