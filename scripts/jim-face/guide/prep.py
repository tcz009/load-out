# prep.py: samples the 3D guide (guide.glb) into points with place, slope and colour. Works in the folder JIM_GUIDE. Order: prep, gmap, cut, bake, then sculpt.py.
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));os.chdir(os.environ["JIM_GUIDE"])
import sys,os,subprocess,numpy as np
sys.path.insert(0,HERE+'/..')
from glb import *
g=Glb('guide.glb');A=g.j['meshes'][0]['primitives'][0];P=g.get(A['attributes']['POSITION']).astype(np.float32);N=g.get(A['attributes']['NORMAL']).astype(np.float32);U=g.get(A['attributes']['TEXCOORD_0']);T=g.get(A['indices']).reshape(-1,3).astype(int)
def img(k):
  open(f't{k}.png','wb').write(bytes(g.views[g.j['images'][k]['bufferView']]));subprocess.run(['sips','-s','format','bmp',f't{k}.png','--out',f't{k}.bmp'],stdout=subprocess.DEVNULL,check=True)
  b=open(f't{k}.bmp','rb').read();os.remove(f't{k}.bmp');o,w,h,bp=struct.unpack('<I',b[10:14])[0],*struct.unpack('<ii',b[18:26]),struct.unpack('<H',b[28:30])[0]//8;top=h<0;h=abs(h);r=(w*bp+3)//4*4;a=np.frombuffer(b,np.uint8,r*h,o).reshape(h,r)[:,:w*bp].reshape(h,w,bp)[:,:,2::-1];return (a if top else a[::-1])
nm,col=img(0),img(1);print(nm.shape,col.shape)
# four samples a triangle
rng=np.random.default_rng(1);out=[]
e1=P[T[:,1]]-P[T[:,0]];e2=P[T[:,2]]-P[T[:,0]];ar=np.linalg.norm(np.cross(e1,e2),axis=1)/2;print('area',ar.sum())
n=np.clip(np.ceil(ar/ar.sum()*3.2e6),1,60).astype(int);i=np.repeat(np.arange(len(T)),n);r=rng.random((len(i),2),dtype=np.float32);f=r.sum(1)>1;r[f]=1-r[f];w=np.c_[1-r.sum(1),r][...,None].astype(np.float32);t=T[i]
p=(P[t]*w).sum(1);nn=(N[t]*w).sum(1);uv=(U[t]*w).sum(1);nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
S=col.shape[0];px=lambda a:a[np.clip((uv[:,1]*a.shape[0]).astype(int),0,a.shape[0]-1),np.clip((uv[:,0]*a.shape[1]).astype(int),0,a.shape[1]-1)]
c=px(col)
# tangent frame from the uv of each triangle
du1=U[T[:,1]]-U[T[:,0]];du2=U[T[:,2]]-U[T[:,0]];det=du1[:,0]*du2[:,1]-du2[:,0]*du1[:,1];det=np.where(np.abs(det)<1e-14,1e-14,det);tg=(e1*du2[:,1:]-e2*du1[:,1:])/det[:,None];bt=(e2*du1[:,:1]-e1*du2[:,:1])/det[:,None]
tt=tg[i];bb=bt[i];u=lambda v:v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-9);tt=u(tt-nn*(tt*nn).sum(1,keepdims=True));bb=u(bb-nn*(bb*nn).sum(1,keepdims=True))
m=px(nm).astype(np.float32)/255*2-1;d=u(tt*m[:,:1]-bb*m[:,1:2]+nn*m[:,2:3]) # v runs down the sheet, green up
np.savez('pts.npz',p=p,n=nn,d=d,c=c);print(len(p),p.min(0),p.max(0))
