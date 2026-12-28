# cut.py: cuts hat, hair with strap, moustache and ear out of the guide, one half of each. Works in the folder JIM_GUIDE. Order: prep, gmap, cut, bake, then sculpt.py.
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));os.chdir(os.environ["JIM_GUIDE"])
import sys,numpy as np
sys.path.insert(0,HERE+'/..')
from glb import *
g=Glb('guide.glb');A=g.j['meshes'][0]['primitives'][0];P=g.get(A['attributes']['POSITION']).astype(float);U=g.get(A['attributes']['TEXCOORD_0']);T=g.get(A['indices']).reshape(-1,3).astype(int)
import subprocess,os,struct
subprocess.run(['sips','-s','format','bmp','t1.png','--out','t1.bmp'],stdout=subprocess.DEVNULL,check=True);b=open('t1.bmp','rb').read();os.remove('t1.bmp');o,w,h,bp=struct.unpack('<I',b[10:14])[0],*struct.unpack('<ii',b[18:26]),struct.unpack('<H',b[28:30])[0]//8;top=h<0;h=abs(h);r=(w*bp+3)//4*4;a=np.frombuffer(b,np.uint8,r*h,o).reshape(h,r)[:,:w*bp].reshape(h,w,bp)[:,:,2::-1];col=(a if top else a[::-1]).astype(float)/255
C=col[np.clip((U[:,1]*h).astype(int),0,h-1),np.clip((U[:,0]*w).astype(int),0,w-1)]
wd=weld(P);n=wd.max()+1;cnt=np.bincount(wd,minlength=n);V=np.stack([np.bincount(wd,P[:,k],n)/cnt for k in range(3)],1)*.30+[0,1.5234,.0103];Cw=np.stack([np.bincount(wd,C[:,k],n)/cnt for k in range(3)],1);F=wd[T];F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0])]
E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]])
def relax(f,k):
  for _ in range(k):s=np.bincount(E[:,0],f[E[:,1]],n)+np.bincount(E[:,1],f[E[:,0]],n);d=np.bincount(E.ravel(),minlength=n);f=.4*f+.6*s/np.maximum(d,1)
  return f
lum=Cw.mean(1);br=Cw[:,2]/np.maximum(Cw[:,0],.05);x,y,z=V.T
z_=np.load('skinmap.npz')['S'];ag=np.degrees(np.arctan2(np.abs(x),z));sr=z_[np.clip(((y-1.19)/.001+.5).astype(int),0,470),np.clip((ag/.5+.5).astype(int),0,360)];off=np.hypot(x,z)-sr
hat=np.minimum((br-.80)*4,(lum-.42)*4);hat=np.where(y>1.655,1,hat);hat=np.where(y<1.525,-1,np.clip(hat,-1,1));hat=np.where((np.hypot(x,z)<.150)&(y<1.60)&(z>0),-1,hat);ag_=np.degrees(np.arctan2(np.abs(x),z));rim=(y>1.535)&(lum>.33)&(off>.020)&(np.hypot(x,z)>.150);hat=np.where(rim&~((z>.12)&(y<1.60)&(np.abs(x)<.12)),1,hat);hat=relax(hat,4)
fr=(z>.09)&(y<1.49);dark=np.clip((np.where(fr,.43,.36)-lum)*6,-1,1);dark=np.where(y<1.33,-1,dark);dark=np.where(fr,relax(dark,2),relax(dark,5));dark=np.minimum(dark,-hat*2+.2)
ear=np.where((np.abs(x)>.13)&(y>1.40)&(y<1.531)&(z<.045)&(z>-.13),np.clip((off-.0035)*200,-1,1),-1);ear=np.minimum(relax(ear,4),-dark)
def keep(V,F,f): # cut triangles along f=0 and keep f>0
  s=f>0;k=s[F].sum(1);out=[F[k==3]];ed={};nv=[];N=len(V)
  def mid(a,b):
    q=(a,b) if a<b else (b,a)
    if q not in ed:t=np.clip(f[a]/(f[a]-f[b]),.02,.98);ed[q]=N+len(nv);nv.append(V[a]+(V[b]-V[a])*t)
    return ed[q]
  ad=[]
  for t in F[k==1]:
    i=int(np.where(s[t])[0][0]);a,b,c=t[i],t[(i+1)%3],t[(i+2)%3];ad.append([a,mid(a,b),mid(a,c)])
  for t in F[k==2]:
    i=int(np.where(~s[t])[0][0]);a,b,c=t[i],t[(i+1)%3],t[(i+2)%3];m1,m2=mid(b,a),mid(c,a);ad+=[[m1,b,c],[m1,c,m2]]
  if ad:out.append(np.array(ad))
  V=np.concatenate([V,np.array(nv).reshape(-1,3)]);F=np.concatenate(out);u,i=np.unique(F,return_inverse=True);return V[u],i.reshape(-1,3),u,np.concatenate([np.arange(N),-np.ones(len(nv),int)])[u]
def comps(F,n):
  l=np.arange(n)
  while True:
    m=l[F].min(1);q=l.copy();np.minimum.at(q,F.ravel(),np.repeat(m,3));q=q[q]
    if (q==l).all():return l
    l=q
def border(F):
  e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);k=np.sort(e,1);_,i,c=np.unique(k,axis=0,return_index=True,return_counts=True);return e[i[c==1]]
def smooth_edge(V,F,k=16):
  b=border(F);n=len(V)
  for _ in range(k):
    s=np.zeros_like(V);d=np.zeros(n);np.add.at(s,b[:,0],V[b[:,1]]);np.add.at(s,b[:,1],V[b[:,0]]);np.add.at(d,b.ravel(),1);m=(d==2)&(np.abs(V[:,0])>1e-6);V[m]=.5*V[m]+.5*s[m]/2
  return V
out={}
def part(name,f,pick,minf=400,split=True):
  v,t,_,_=keep(V,F,f);l=comps(t,len(v));lt=l[t[:,0]];ids,c=np.unique(lt,return_counts=True);sel=[]
  for i,k in sorted(zip(ids,c),key=lambda q:-q[1])[:14]:
    q=v[np.unique(t[lt==i])];ok=k>=minf and pick(q);print(name,k,q.min(0).round(3),q.max(0).round(3),'KEEP' if ok else '')
    if ok:sel.append(i)
  t=t[np.isin(lt,sel)];u,i=np.unique(t,return_inverse=True);v,t=v[u],i.reshape(-1,3);v=smooth_edge(v,t)
  if split:v,t,_,_=keep(v,t,v[:,0]+1e-9);v[np.abs(v[:,0])<2e-5,0]=0
  out[name+'_v'],out[name+'_t']=v,t;print(name,'half tris',len(t),'border',len(border(t)))
part('hat',hat,lambda q:q[:,1].max()>1.7)
hv=out['hat_v'];k=(hv[:,2]>.05)&(hv[:,1]>1.655)&(hv[:,1]<1.765)&(hv[:,0]<.0625);inn=k&(hv[:,1]>1.672)&(hv[:,1]<1.748)&(hv[:,0]<.056);rg=k&~inn # take the guide's raised mark off the hat
fq=lambda q:np.c_[np.ones(len(q)),q[:,0]**2,q[:,1]-1.71,(q[:,1]-1.71)**2,(q[:,1]-1.71)**3,q[:,0]**2*(q[:,1]-1.71),q[:,0]**4*1e2]
cf=np.linalg.lstsq(fq(hv[rg]),hv[rg,2],rcond=None)[0];print('mark taken off',inn.sum(),'fit',np.abs(fq(hv[rg])@cf-hv[rg,2]).max().round(4));hv[inn,2]=fq(hv[inn])@cf
part('hair',dark,lambda q:q[:,2].min()<-.02 and q[:,1].min()>1.345,60)
part('tash',dark,lambda q:q[:,1].max()<1.50 and q[:,2].min()>.03 and q[:,1].min()>1.36)
part('ear',ear,lambda q:np.abs(q[:,0]).max()>.17 and q[:,0].mean()>0 and q[:,1].min()<1.45,1500)
np.savez('parts.npz',**out)
