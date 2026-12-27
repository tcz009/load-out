# ---- the hard hat: dome with a raised middle, side arches, rim, three blocks a side, the mark, and the strap at the back
HB=1.604;HZ=-.028;HH,HW,HL_=.198,.178,.191;TILT=np.radians(7.8);NP=2.2 # sits nose up, lower at the back
def hatdome(x,f,lift=0):
  S_=np.maximum(1-(np.abs(x)/HW)**2.3,0)**(1/2.3);ax_=np.abs(x);o=.0045*ss(.1215,.1135,ax_)+.0030*np.exp(-((ax_-.110)/.0050)**2)+.0090*ss(.0735,.0640,ax_)+lift;o=o*ss(0,.12,S_)
  return np.c_[x,.008+(HH*S_+o)*np.abs(np.sin(f))**(2/NP),HZ+(HL_*S_+o)*np.sign(np.cos(f))*np.abs(np.cos(f))**(2/NP)]
def seat(p):c_,s_=np.cos(TILT),np.sin(TILT);return np.c_[p[:,0],HB+p[:,1]*c_+p[:,2]*s_,p[:,2]*c_-p[:,1]*s_]
def gridt(n,m,o=0):return np.array([x for i in range(n-1) for k in range(m-1) for a in[o+i*m+k] for x in([a,a+m,a+1],[a+1,a+m,a+m+1])])
hp=[];hu=[];ht=[];hn_=[];hk=[];hc_=0
def putin(p,u,t,kind,centre=None,place=True,nl=None):
  global hc_
  p=seat(p) if place else p;c0=np.array([0,1.64,-.02]) if centre is None else centre;n=smooth_normals(p,t,weld(p))
  if ((p-c0)*n).sum()<0:t=t[:,::-1];n=-n
  if nl is not None:n=nl(n)
  hp.append(p);hn_.append(n);hu.append(np.broadcast_to(u,(len(p),2)).copy());ht.append(t+hc_);hk.extend([kind]*len(p));hc_+=len(p)
rx_=np.array([0,.022,.044,.0635,.0690,.0740,.089,.104,.1105,.1150,.1220,.134,.147,.159,.169,.1755,.1779]);rx_=np.r_[-rx_[:0:-1],rx_];nf=23;ff=np.linspace(0,np.pi,nf)
X2=np.repeat(rx_,nf);F2=np.tile(ff,len(rx_));
def domen(n): # the grid closes to a point at each side, so take the true slope of the dome there
  q=hatdome(X2,F2)-[0,.008,HZ];e=lambda v,k:np.sign(v)*np.abs(v)**k;m=unit(np.c_[e(X2/HW,1.3)/HW,e(np.maximum(q[:,1],0)/HH,1.2)/HH,e(q[:,2]/HL_,1.2)/HL_]);c_,s_=np.cos(TILT),np.sin(TILT);m=np.c_[m[:,0],m[:,1]*c_+m[:,2]*s_,m[:,2]*c_-m[:,1]*s_];w=ss(.128,.150,np.abs(X2))[:,None];return unit(n*(1-w)+m*w)
putin(hatdome(X2,F2),np.c_[.02+.96*F2/np.pi,.02+.70*(X2/HW+1)/2],gridt(len(rx_),nf),'shell',nl=domen)
# rim
nb_=48;t2=np.linspace(0,2*np.pi,nb_+1);sp=lambda v,k:np.sign(v)*np.abs(v)**k
ino=np.c_[HW*sp(np.sin(t2),.95),np.zeros(nb_+1),HZ+HL_*sp(np.cos(t2),.92)];zz_=np.cos(t2);outr=np.c_[.206*sp(np.sin(t2),.95),np.zeros(nb_+1),np.where(zz_>0,.232,.233)*sp(zz_,.93)]
RR=[(-.04,.010),(.10,.0085),(.55,.0050),(.90,.0030),(1.0,-.0035),(.980,-.0115),(.85,-.0120),(.10,-.0060),(-.35,.0030)]
rows=[ino+(outr-ino)*k+[0,y_-.010*max(0,k)*0,0] for k,y_ in RR];R_=np.stack(rows);vv_=np.repeat(np.linspace(0,1,len(RR)),nb_+1)
R_=R_.reshape(-1,3);tb=gridt(len(RR),nb_+1);nq=smooth_normals(R_,tb,weld(R_))
if nq[nb_+1:2*(nb_+1),1].sum()<0:tb=tb[:,::-1];nq=-nq
p_=seat(R_);hp.append(p_);hn_.append(smooth_normals(p_,tb,weld(p_)));hu.append(np.c_[np.tile(.02+.96*t2/2/np.pi,len(RR)),.75+.12*vv_]);ht.append(tb+hc_);hk.extend(['shell']*len(p_));hc_+=len(p_)
# dark lining between rim and hair
li=np.concatenate([ino*[.99,1,1]+[0,.0015,0],(ino-[0,0,HZ])*[.80,1,.88]+[0,.006,HZ+.010],(ino-[0,0,HZ])*[.50,1,.60]+[0,.045,HZ+.010]]);putin(li,[.50,.94],gridt(3,nb_+1),'strap',np.array([0,1.85,-.03]))
def block(c0,out,w_,h_,d_,shear=0,rot=0,up0=None):
  out=unit(np.array(out,float));up=np.array([0,1.,0]) if up0 is None else unit(np.array(up0,float));sd=np.cross(up,out);a=np.linspace(0,2*np.pi,13);cx,cy=np.sign(np.cos(a))*np.abs(np.cos(a))**.42,np.sign(np.sin(a))*np.abs(np.sin(a))**.42;pp=[]
  for k,dd in((1.0,-.010),(.97,d_*.74),(.90,d_),(.84,d_+.0004),(.001,d_+.0005)):
    v=cy*h_*k;pp.append(np.array(c0)+sd*(cx*w_*k*(1-.10*(v/h_)))[:,None]+up*v[:,None]+out*(dd-shear*(v+h_))[:,None])
  return np.concatenate(pp),gridt(5,13)
for sg_ in(1,-1):
  for bx,bz in((.1230,.0900),(.1715,-.0290),(.1160,-.1640)):
    q_=np.array([bx,0,bz-HZ])/np.array([HW,1,HL_]);q_/=(np.abs(q_)**2.3).sum()**(1/2.3);b0=np.array([q_[0]*HW,.030,HZ+q_[2]*HL_])*[1,1,1];o_=np.array([abs(q_[0])**1.3/HW,0,np.sign(q_[2])*abs(q_[2])**1.3/HL_]);o_/=np.linalg.norm(o_);p_,t_=block(b0+o_*.0010,o_,.0300,.0240,.0145,.10);p_=p_*[sg_,1,1];putin(p_,[.08,.94],t_,'shell',seat((b0-o_*.03)[None]*[sg_,1,1])[0])
# the mark
def onpanel(x,y):
  f=np.full(len(x),.6)
  for _ in range(30):
    d=hatdome(x,f)[:,1]-y;e=(hatdome(x,f+1e-3)[:,1]-hatdome(x,f-1e-3)[:,1])/2e-3;f=np.clip(f-d/np.maximum(e,.02),.02,1.5)
  return hatdome(x,f,.0011)
for x0 in(-.0640,-.0165):
  for half_ in(1,-1):
    u_,v_=np.meshgrid(np.linspace(0,1,5),np.linspace(0,1,7));u_,v_=u_.ravel(),v_.ravel();putin(onpanel(x0+.0265*u_+.0265*(1-v_),.0790+half_*.0350*v_),[.90,.94],gridt(7,5),'mark')
# the strap: a black band round the back of the hair, with its buckle
bd=spline([(-.140,1.600,-.050),(-.158,1.588,-.095),(-.138,1.568,-.150),(-.078,1.549,-.196),(0,1.543,-.213),(.078,1.549,-.196),(.138,1.568,-.150),(.158,1.588,-.095),(.140,1.600,-.050)],17);on=unit(bd*[1,0,1]-[0,0,-.03]);tn_=unit(np.gradient(bd,axis=0));up_s=unit(np.cross(tn_,on));up_s*=np.sign(up_s[:,1:2])
bp_=np.concatenate([bd+up_s*a+on*b for a,b in((-.0195,-.004),(-.0195,.0022),(-.0160,.0040),(.0160,.0040),(.0195,.0022),(.0195,-.004))]);putin(bp_,[.50,.94],gridt(6,17),'strap',np.array([0,1.56,-.05]),False)
for bx,w_,h_,d_ in((0,.0370,.0270,.0125),(0,.0230,.0170,.0155),(.0560,.0220,.0200,.0085),(-.0560,.0220,.0200,.0085)):
  o_=np.array([bx*4.2,0,-1.]);p_,t_=block([bx,1.5440 if bx==0 else 1.5460,-.211+(abs(bx)/.056)*.0085],o_,w_,h_,d_);putin(p_,[.50,.94],t_,'strap',np.array([bx,1.544,-.15]),False)
HP,HN,HU,HT,HK=np.concatenate(hp),np.concatenate(hn_),np.concatenate(hu),np.concatenate(ht),np.array(hk)
