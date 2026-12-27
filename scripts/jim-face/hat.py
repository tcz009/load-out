# ---- hat, hair with its strap, and moustache from the guide; the mark is its own clean shape
hp=[];hn_=[];hu=[];ht=[];hk=[];hc_=0;UVS=.965 # the bottom strip of the sheet is kept for the mark
def putin(x,kind):
  global hc_
  p,n,u,t=x;hp.append(p);hn_.append(n);hu.append(u);ht.append(t+hc_);hk.extend([kind]*len(p));hc_+=len(p)
def half(x,kind):
  p,n,u,t=x;u=u*UVS;putin((p,n,u,t),kind);putin((p*MX,n*MX,u,t[:,::-1]),kind)
inward=lambda k,dy=0:(lambda p:-unit(p*[1,0,1])*k+[0,dy,0])
half(fitted('hat',lambda p:np.tile([0,.012,0],(len(p),1))),'shell')
half(fitted('hair',inward(.010)),'hair')
def fuller(x): # rounder curls and a little more body, as on the approved front
  p,n,u,t=x;c0=np.array([.1170,1.4640,.128]);w_=np.exp(-(np.linalg.norm((p-c0)*[1,1,.6],axis=1)/.026)**4)[:,None];q=p+n*.0012+(p-c0)*[.16,.16,.10]*w_+[0,.0020,0]*w_;q[np.abs(p[:,0])<1e-5,0]=0;return q,n,u,t
half(fuller(fitted('tash',inward(.012))),'tash')
hv,hf,hnn=hp[0],ht[0],hn_[0]
def onhat(x,y): # front of the shell at a point of the front view
  q=np.c_[np.abs(x),y];o=np.zeros((len(q),3));m=np.zeros((len(q),3));o[:,2]=-9;A_,B_,C_=(hv[hf[:,k]] for k in range(3));d=(B_[:,0]-A_[:,0])*(C_[:,1]-A_[:,1])-(C_[:,0]-A_[:,0])*(B_[:,1]-A_[:,1]);d=np.where(np.abs(d)<1e-12,1e-12,d)
  for i,(a,b) in enumerate(q):
    v=((a-A_[:,0])*(C_[:,1]-A_[:,1])-(C_[:,0]-A_[:,0])*(b-A_[:,1]))/d;w=((B_[:,0]-A_[:,0])*(b-A_[:,1])-(a-A_[:,0])*(B_[:,1]-A_[:,1]))/d;k=np.where((v>=-1e-3)&(w>=-1e-3)&(v+w<=1.001))[0]
    z=A_[k,2]+v[k]*(B_[k,2]-A_[k,2])+w[k]*(C_[k,2]-A_[k,2]);j=k[z.argmax()];o[i]=[x[i],b,z.max()];m[i]=unit(hnn[hf[j]].mean(0))*[np.sign(x[i]) or 1,1,1]
  return o+m*.0013,m
for x0 in(-.0600,-.0145):
  for h_ in(1,-1):
    u_,v_=np.meshgrid(np.linspace(0,1,4),np.linspace(0,1,6));u_,v_=u_.ravel(),v_.ravel();p,m=onhat(x0+.0260*u_+.0250*(1-v_),1.7095+h_*.0330*v_);t_=gridt_(6,4);f_=np.cross(p[t_[:,1]]-p[t_[:,0]],p[t_[:,2]]-p[t_[:,0]])
    if f_[:,2].sum()<0:t_=t_[:,::-1]
    putin((p,m,np.tile([.90,.985],(len(p),1)),t_),'mark')
HP,HN,HU,HT,HK=np.concatenate(hp),np.concatenate(hn_),np.concatenate(hu),np.concatenate(ht),np.array(hk)
