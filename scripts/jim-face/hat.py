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
TIP=np.array([.1149,1.4679]) # where the guide's curl stops, a little blunt
def tuck(p): # its hidden back edge goes in to the head, but straight back at the curl, where it would show
  w=ss(.034,.018,np.linalg.norm(p[:,:2]-TIP,axis=1))[:,None];return inward(.012)(p)*(1-w)+np.array([0,0,-.011])*w
def fuller(x): # rounder curls and a little more body, as on the approved front
  p,n,u,t=x;c0=np.array([.1170,1.4640,.128]);w_=np.exp(-(np.linalg.norm((p-c0)*[1,1,.6],axis=1)/.026)**4)[:,None];q=p+n*(.0030*(1-.75*np.exp(-(np.linalg.norm(p[:,:2]-TIP,axis=1)/.013)**2)))[:,None]+[0,-.0030,0]+np.c_[-.0040*np.exp(-(p[:,0]/.030)**2),np.zeros((len(p),2))]+(p-c0)*[.32,.32,.12]*w_+[0,.0035,0]*w_;q[:,0]=np.where(np.abs(p[:,0])<1e-5,0,np.maximum(q[:,0],.0002));return q,n,u,t
tq=fuller(fitted('tash',tuck));half(tq,'tash')
tb=fitted('tash',tuck);en=(np.linalg.norm(tb[0][:,:2]-TIP,axis=1)<.0045)&(tb[0][:,2]>.13);zt=tb[0][en,2];uv0=np.median(tb[2][en],0) # and a fine drawn-out point on its end
cp=spline([(.1168,1.4722,0),(.1151,1.4695,0),(.1146,1.4668,0),(.1153,1.4640,0),(.1172,1.4620,0),(.1196,1.4612,0)],12);cp[:,2]=np.linspace(np.median(zt),np.median(zt)-.001,12)
cp=fuller((cp,np.zeros((12,3)),None,None))[0];zc=cp[:,2]-.0022*np.linspace(1,0,12)**2;cp[:,2]=zc.mean();cr_=np.array([.0034,.0038,.0039,.0038,.0036,.0033,.0029,.0025,.0020,.0014,.0008,.0002]);cz_=cr_*1.15
cn=loft(cp,cr_,cz_,[0,0,1],8,(0,0,1,1));cn[0][:,2]+=np.repeat(zc-zc.mean(),9);print('curl end',en.sum(),zt.min().round(4),zt.max().round(4))
for c_ in(cn,mirror(cn)):putin((c_[0],c_[1],np.repeat(uv0[None]*UVS,len(c_[0]),0),c_[3]),'tash')
ra_=np.linspace(0,2*np.pi,25)[:-1];ln_=np.r_[[[0,1.632,-.010]],np.c_[.160*np.sin(ra_),1.632+.137*(.178*np.cos(ra_)),-.010+.178*np.cos(ra_)]];lt_=np.array([[0,1+(k+1)%24,1+k] for k in range(24)]) # dark lining, so no daylight shows between brim and hair
if np.cross(ln_[lt_[0,1]]-ln_[0],ln_[lt_[0,2]]-ln_[0])[1]>0:lt_=lt_[:,::-1]
putin((ln_,np.tile([0,-1.,0],(25,1)),np.tile([.60,.985],(25,1)),lt_),'lining')
hv,hf,hnn=hp[0],ht[0],hn_[0]
def onhat(x,y): # front of the shell at a point of the front view
  q=np.c_[np.abs(x),y];o=np.zeros((len(q),3));m=np.zeros((len(q),3));o[:,2]=-9;A_,B_,C_=(hv[hf[:,k]] for k in range(3));d=(B_[:,0]-A_[:,0])*(C_[:,1]-A_[:,1])-(C_[:,0]-A_[:,0])*(B_[:,1]-A_[:,1]);d=np.where(np.abs(d)<1e-12,1e-12,d)
  for i,(a,b) in enumerate(q):
    v=((a-A_[:,0])*(C_[:,1]-A_[:,1])-(C_[:,0]-A_[:,0])*(b-A_[:,1]))/d;w=((B_[:,0]-A_[:,0])*(b-A_[:,1])-(a-A_[:,0])*(B_[:,1]-A_[:,1]))/d;k=np.where((v>=-1e-3)&(w>=-1e-3)&(v+w<=1.001))[0]
    z=A_[k,2]+v[k]*(B_[k,2]-A_[k,2])+w[k]*(C_[k,2]-A_[k,2]);j=k[z.argmax()];o[i]=[x[i],b,z.max()];m[i]=unit(hnn[hf[j]].mean(0))*[np.sign(x[i]) or 1,1,1]
  return o+m*.0013,m
for x0 in(-.0590,-.0135):
  for h_ in(1,-1):
    u_,v_=np.meshgrid(np.linspace(0,1,4),np.linspace(0,1,6));u_,v_=u_.ravel(),v_.ravel();p,m=onhat(x0+.0260*u_+.0250*(1-v_),1.7095+h_*.0330*v_);t_=gridt_(6,4);f_=np.cross(p[t_[:,1]]-p[t_[:,0]],p[t_[:,2]]-p[t_[:,0]])
    if f_[:,2].sum()<0:t_=t_[:,::-1]
    putin((p,m,np.tile([.90,.985],(len(p),1)),t_),'mark')
HP,HN,HU,HT,HK=np.concatenate(hp),np.concatenate(hn_),np.concatenate(hu),np.concatenate(ht),np.array(hk)
