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
def tip(x): # the guide's curls end ragged: take the last few millimetres off, a clean point goes on instead
  p,n,u,t=x;T0,L=np.array([.1120,1.4672]),np.array([.1215,1.4760]);a=(L-T0)/np.linalg.norm(L-T0);d=p[:,:2]-T0;al=d@a;pr=np.linalg.norm(d-al[:,None]*a,axis=1);sd_=d@np.array([-a[1],a[0]]);k=(al>-.014)&(al<.0072)&(sd_<.018)&(sd_>-.0085)&(p[:,2]>.09);t=t[~k[t].any(1)];b=(np.abs(al-.0088)<.0024)&(pr<.0095)&(p[:,2]>.10);b=b&np.isin(np.arange(len(p)),t);print('curl cut',k.sum(),'section',b.sum(),p[b].mean(0).round(4),(p[b].max(0)-p[b].min(0)).round(4));return (p,n,u,t),b
def fuller(x): # rounder curls and a little more body, as on the approved front
  p,n,u,t=x;c0=np.array([.1170,1.4640,.128]);w_=np.exp(-(np.linalg.norm((p-c0)*[1,1,.6],axis=1)/.026)**4)[:,None];q=p+n*.0030+[0,-.0030,0]+np.c_[-.0040*np.exp(-(p[:,0]/.030)**2),np.zeros((len(p),2))]+(p-c0)*[.32,.32,.12]*w_+[0,.0035,0]*w_;q[:,0]=np.where(np.abs(p[:,0])<1e-5,0,np.maximum(q[:,0],.0002));return q,n,u,t
tb,kb=tip(fitted('tash',inward(.012)));tq=fuller(tb);half(tq,'tash');k=kb
E0=np.r_[(tq[0][k,:2].min(0)+tq[0][k,:2].max(0))/2,(tq[0][k,2].min()+tq[0][k,2].max())/2];E0[2]=max(E0[2],tq[0][k,2].max()-.0075);di=unit(np.array([-.72,-.68,.04]));cu=unit(np.array([.75,-.62,.0]))
cp=spline([E0-di*.0040,E0+di*.0010,E0+di*.0070+cu*.0006,E0+di*.0125+cu*.0040,E0+di*.0150+cu*.0100,E0+di*.0128+cu*.0150],12);cr_=np.array([.0066,.0069,.0067,.0062,.0055,.0047,.0039,.0031,.0024,.0017,.0009,.0002]);cn=loft(cp,cr_,cr_*.9,[0,0,1],8,(0,0,1,1));print('curl end at',E0.round(4),k.sum());putin((cn[0],cn[1],np.repeat(tq[2][np.where(k)[0][:1]]*UVS,len(cn[0]),0),cn[3]),'tash');cm=mirror(cn);putin((cm[0],cm[1],np.repeat(tq[2][np.where(k)[0][:1]]*UVS,len(cm[0]),0),cm[3]),'tash')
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
