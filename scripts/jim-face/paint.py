# repaints the atlas by where each texel sits on him
def bmp(raw,tag):
  f=f'{TMP}/{tag}';open(f+'.jpg','wb').write(raw);subprocess.run(['sips','-s','format','bmp',f+'.jpg','--out',f+'.bmp'],stdout=subprocess.DEVNULL,check=True);b=open(f+'.bmp','rb').read();o,w,h,bp=struct.unpack('<I',b[10:14])[0],*struct.unpack('<ii',b[18:26]),struct.unpack('<H',b[28:30])[0]//8;top=h<0;h=abs(h);r=(w*bp+3)//4*4;a=np.frombuffer(b,np.uint8,r*h,o).reshape(h,r)[:,:w*bp].reshape(h,w,bp)[:,:,2::-1];return (a if top else a[::-1]).astype(float)/255
def jpg(a,tag,qual):
  a=(np.clip(a,0,1)*255+.5).astype(np.uint8)[::-1,:,::-1];h,w,_=a.shape;r=(w*3+3)//4*4;b=np.zeros((h,r),np.uint8);b[:,:w*3]=a.reshape(h,-1);f=f'{TMP}/{tag}';open(f+'.bmp','wb').write(b'BM'+struct.pack('<IHHI',54+r*h,0,0,54)+struct.pack('<IiiHHIIiiII',40,w,h,1,24,0,r*h,2835,2835,0,0)+b.tobytes());subprocess.run(['sips','-s','format','jpeg','-s','formatOptions',str(qual),f+'.bmp','--out',f+'.jpg'],stdout=subprocess.DEVNULL,check=True);return open(f+'.jpg','rb').read()
lin=lambda c:np.where(c<=.04045,c/12.92,((np.maximum(c,0)+.055)/1.055)**2.4);srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
hexl=lambda h:lin(np.array([int(h[i:i+2],16)/255 for i in(1,3,5)]))
def uvmap(P,U,T,S,K=None,pad=3):
  pos=np.zeros((S,S,3),np.float32);tri=-np.ones((S,S),int);bc=np.zeros((S,S,2),np.float32)
  for n,t in enumerate(T):
    x,y=(U[t]*S-.5).T;xa,xb,ya,yb=int(np.floor(x.min()))-1,int(np.ceil(x.max()))+1,int(np.floor(y.min()))-1,int(np.ceil(y.max()))+1;xa,ya=max(xa,0),max(ya,0);xb,yb=min(xb,S-1),min(yb,S-1)
    ar=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0])
    if abs(ar)<1e-9 or xb<xa or yb<ya:continue
    yy,xx=np.mgrid[ya:yb+1,xa:xb+1];u=((x[1]-xx)*(y[2]-yy)-(x[2]-xx)*(y[1]-yy))/ar;v=((x[2]-xx)*(y[0]-yy)-(x[0]-xx)*(y[2]-yy))/ar;e=.6/max(1,np.sqrt(abs(ar)));k=(u>=-e)&(v>=-e)&(1-u-v>=-e)
    S0=tri[ya:yb+1,xa:xb+1];S0[k]=n;q_=bc[ya:yb+1,xa:xb+1];q_[k]=np.stack([u,v],-1)[k]
  h=tri>=0;t=T[tri[h]];u=bc[h];w=np.c_[u,1-u.sum(1)];pos[h]=(P[t]*w[...,None]).sum(1)
  return h,tri,w,pos
def spread(img,h,n=6):
  h=h.copy();img=img.copy()
  for _ in range(n):
    for ax,s in((0,1),(0,-1),(1,1),(1,-1)):
      r=np.roll(h,s,ax)&~h;img[r]=np.roll(img,s,ax)[r];h|=r
  return img
rng=np.random.default_rng(7);LAT=rng.random((32,32,32))
def noise(p):
  i=np.floor(p).astype(int);f_=p-i;f_=f_*f_*(3-2*f_);r=0
  for a in(0,1):
    for b in(0,1):
      for c in(0,1):r=r+LAT[(i[:,0]+a)%32,(i[:,1]+b)%32,(i[:,2]+c)%32]*np.where(a,f_[:,0],1-f_[:,0])*np.where(b,f_[:,1],1-f_[:,1])*np.where(c,f_[:,2],1-f_[:,2])
  return r
S=1024;im=lambda k:bytes(g.views[g.j['images'][k]['bufferView']]);nrm,col,orm=bmp(im(3),'hn'),lin(bmp(im(4),'hc')),bmp(im(5),'ho')
h,tri,w,pos=uvmap(P1,U1,T1,S);k1=K1[T1[tri[h],0]];p=pos[h].astype(float);c=col[h];o=orm[h];nm_=nrm[h]*2-1;H=np.zeros(len(p));ax=np.abs(p[:,0]);sx=np.sign(p[:,0]);x,y,z=p.T
mix=lambda a,b,t:a+(b-a)*np.clip(t,0,1)[:,None]
base=c.copy()
# --- skin
s=(k1=='skin')|(k1=='lid');lum=c@[.3,.6,.1];sat=(c.max(1)-c.min(1))/np.maximum(c.max(1),1e-6)
inside=(k1=='skin')&((lum<.06)|((c[:,1]<.09)&(c[:,0]<.35))) # mouth lining, nostrils, lash line stay as they are
SK=hexl('#cc6d3f');ref=np.median(c[(k1=='skin')&(y>1.33)&(y<1.5)&(z>.1)],0);shade=np.clip((c/ref).mean(1),.35,1.25);sk=SK*(1+(shade[:,None]-1)*np.array([.75,.95,1.0]))
sk=sk*(1+.10*(noise(p*90)-.5)+.07*(noise(p*300)-.5))[:,None]
red=np.zeros(len(p));red+=1.0*np.exp(-(((p-[0,1.466,.236])/[.040,.034,.040])**2).sum(1))
for a in(-1,1):red+=.62*np.exp(-(((p-[a*.098,1.474,.155])/[.030,.024,.05])**2).sum(1))+.55*ss(.168,.19,a*x)*ss(1.40,1.43,y)
sk=mix(sk,sk*np.array([1.08,.60,.52]),red)
nd=np.sqrt((((p-[0,1.464,.205])/[.0455,.040,.055])**2).sum(1));ring=np.exp(-((nd-1.06)/.13)**2)*ss(1.50,1.475,y)*(z>.14);sk=mix(sk,sk*np.array([.70,.46,.40]),ring*.75);under=np.exp(-(((ax-.056)/.030)**2+((y-1.4835)/.009)**2))*(z>.12);sk=mix(sk,sk*np.array([.80,.66,.64]),under*.7)
jaw=ss(1.452,1.405,y+.10*np.maximum(0,ax-.10)-.02*ss(.06,.12,ax))*ss(1.285,1.315,y)*ss(-.01,.04,z);lipx=np.exp(-((ax/.055)**2+((y-1.392)/.012)**2)**2)*(z>.13);jaw*=1-lipx
dots=.5*noise(p*830)+.5*noise(p*1300+3);st=jaw*(.35+.9*ss(.50,.68,dots));sk=mix(sk,hexl('#6b5149'),st*.40)
LINES=[]
fold=0
for a in(-1,1):
  t=np.clip((1.475-y)/.085,0,1);cx=.050+.045*np.sin(t*1.9);d=(a*x-cx);fold=fold+np.exp(-(d/.0042)**2)*ss(1.485,1.465,y)*ss(1.385,1.405,y)*(z>.10)*(a*x>0)
crow=0
for i,(yy_,sl) in enumerate(((1.541,.25),(1.527,.0),(1.513,-.28))):crow=crow+np.exp(-((y-(yy_+sl*(ax-.10)))/.0020)**2)*ss(.094,.101,ax)*ss(.128,.112,ax)*(z>.02)
fore=0
for yy_ in(1.6035,1.6125,1.622):fore=fore+np.exp(-((y-(yy_+.004*np.cos(x*30)))/.0021)**2)*ss(.095,.05,ax)*(z>.08)
glab=sum(np.exp(-((x-a*(.009+.10*np.maximum(0,y-1.565)))/.0019)**2) for a in(-1,1))*ss(1.553,1.562,y)*ss(1.60,1.588,y)*(z>.1)
bagl=np.exp(-((y-(1.4775+.10*(ax-.056)**2/.03))/.0018)**2)*ss(.024,.034,ax)*ss(.094,.082,ax)*(z>.12)
lines=fold*.9+crow*.8+fore*.8+glab*.7+bagl*.7;sk=mix(sk,sk*np.array([.72,.52,.46]),lines*.55)
H-=lines*.0011*s;H-=ring*.0016*s;H+=s*(.00013*(noise(p*700)-.5)+.00022*(noise(p*260)-.5));H+=s*st*.00012*ss(.55,.8,dots)
lip=(k1=='skin')&(c[:,0]/np.maximum(c[:,1],1e-4)>ref[0]/ref[1]*1.22)&(y<1.42)&(y>1.36)&(z>.12)&(ax<.06)
c[s]=sk[s];c[inside]=base[inside];c[lip]=(sk*np.array([.92,.62,.60]))[lip]
rough=o[:,1].copy();rough[s]=(.56+.10*(noise(p*240)-.5)-.20*np.clip(red,0,1)*ss(.19,.22,z)+.14*jaw)[s];o[s,2]=0
# --- lids: lash edge, skin fold
li=k1=='lid';uv_=np.argwhere(h)[:,::-1]/S;v=(uv_[:,1]-LR[1])/(LR[3]-LR[1]);v=np.where(v<.5,v*2,v*2-1);c[li]=(SK*np.array([.80,.66,.62])*(1+.25*ss(.25,.7,v))[:,None])[li];c[li&(v<.15)]=hexl('#1d1210');rough[li]=.5;o[li,0]=1;nm_[li]=[0,0,1]
# --- moustache and brows: combed strands with a sheen
b=k1=='hair';uu=(uv_[:,0]-RECT[0])/(RECT[2]-RECT[0]);vv=(uv_[:,1]-RECT[1])/(RECT[3]-RECT[1]);sp=np.c_[uu*46+2*vv,vv*3.0,np.zeros(len(uu))];sn=noise(sp)*.6+noise(sp*[2.1,1.5,1]+9)*.4;c[b]=(hexl('#120d0c')+(hexl('#372a25')-hexl('#120d0c'))*(ss(.45,.85,sn)[:,None]))[b];H[b]=(sn*.0011)[b];rough[b]=(.44-.10*sn)[b];o[b,0]=1;o[b,2]=0;nm_[b]=[0,0,1]
# --- hair on his head: charcoal, flecked grey, greyest at the temples
b=k1=='head hair';an=np.arctan2(x,z);wv=an+.035*np.sin(y*55+an*6);sp=np.c_[wv*105,y*7,np.full(len(y),3.)];sn=noise(sp)*.5+noise(sp*[2.3,1.6,1]+5)*.5;gy=ss(-.12,.02,z)*.62+.04;fl=ss(.56-.26*gy,.76-.20*gy,(.5*noise(np.c_[wv*85,y*4,np.full(len(y),7.)])+.5*noise(np.c_[wv*190,y*5,np.full(len(y),2.)])));hc=hexl('#1b1614')+(hexl('#4a413c')-hexl('#1b1614'))*ss(.35,.85,sn)[:,None];hc=mix(hc,hexl('#a39c95')*(.6+.5*sn)[:,None],fl*(.12+1.05*gy));fl=fl*ss(1.588,1.566,y);dpt=np.clip(lum/np.maximum(np.median(lum[b]),1e-4),.55,1.2)
c[b]=(hc*np.minimum(1,dpt)[:,None])[b];H[b]=(sn*.0012)[b];rough[b]=.55;o[b,2]=0
# --- eyes: near-black brown, a soft ring, shaded under the lid
b=k1=='eye';ec=EC*np.c_[np.sign(x),np.ones(len(x)),np.ones(len(x))];d=p-ec;r_=np.hypot(d[:,0],d[:,1]);fr_=d[:,2]>0;iris=b&fr_&(c[:,2]<c[:,0]*.62)&(r_<.03);R_=np.percentile(r_[iris],97) if iris.any() else .015;print('iris r',R_)
b=b&fr_;R_=.0168;wh=hexl('#f4efe9')*np.array([1,1,1]);e=np.repeat(wh[None],len(x),0);e=mix(e,hexl('#dba79a'),ss(.024,.034,r_)*.55);ir=mix(np.repeat(hexl('#4a2a14')[None],len(x),0),hexl('#2a1409'),ss(.72,1.0,r_/R_)+.35*noise(np.c_[np.arctan2(d[:,1],d[:,0])*9,r_*60,r_*0]));ir=mix(ir,ir*2.0,ss(.2,.8,-d[:,1]/R_)*.5);ir=mix(ir,hexl('#070404'),ss(.60,.53,r_/R_));e=mix(e,ir,ss(1.05,.97,r_/R_));e=e*(1-.42*ss(.006,.022,d[:,1]))[:,None];c[b]=e[b];rough[b]=.12;o[b,0]=1;nm_[b]=[0,0,1]
# --- hat: warm white gloss
b=k1=='hat';wt=b&(sat<.25)&(lum>.25);c[wt]=c[wt]*np.array([1.05,1.02,.96])*(1+.05*(noise(p[wt]*40)-.5))[:,None];rough[b]=np.clip(rough[b]*.62,.22,.5)
o[:,1]=np.clip(rough,.04,1)
# height -> normal, per texel size on the body
Hm=np.zeros((S,S));Hm[h]=H;Hm=spread(Hm,h,2);du=np.linalg.norm(np.roll(pos,-1,1)-np.roll(pos,1,1),axis=2)/2;dv=np.linalg.norm(np.roll(pos,-1,0)-np.roll(pos,1,0),axis=2)/2;in_=h&np.roll(h,1,0)&np.roll(h,-1,0)&np.roll(h,1,1)&np.roll(h,-1,1)&(du>1e-5)&(dv>1e-5)&(du<.004)&(dv<.004)
gx=np.where(in_,(np.roll(Hm,-1,1)-np.roll(Hm,1,1))/2/np.maximum(du,1e-5),0);gy_=np.where(in_,(np.roll(Hm,-1,0)-np.roll(Hm,1,0))/2/np.maximum(dv,1e-5),0);nm_[:,0]+=-np.clip(gx[h],-1.2,1.2);nm_[:,1]+=np.clip(gy_[h],-1.2,1.2);nm_/=np.linalg.norm(nm_,axis=1,keepdims=True)
col[h]=c;orm[h]=o;nn_=nrm.copy();nn_[h]=nm_*.5+.5
g.image(4,jpg(srgb(spread(col,h)),'c2',86));g.image(5,jpg(spread(orm,h),'o2',80));g.image(3,jpg(spread(nn_,h),'n2',84))
# --- arms and hands to the same skin
bq=g.j['meshes'][0]['primitives'][0];bP=g.get(bq['attributes']['POSITION']).astype(float);bU=g.get(bq['attributes']['TEXCOORD_0']);bT=g.get(bq['indices']).ravel().reshape(-1,3).astype(int);_,bl=parts(bP,bT.ravel());arm=np.isin(bl[bT[:,0]],[0,8302]);bc_=lin(bmp(im(1),'bc'));bh,_,_,bp_=uvmap(bP,bU,bT[arm],S);a=bc_[bh];rf=np.median(a,0);sh=np.clip((a/rf).mean(1),.3,1.4)[:,None];q3=bp_[bh].astype(float);na=SK*.97*(1+(sh-1)*np.array([.75,.95,1.]))*(1+.10*(noise(q3*90)-.5)+.06*(noise(q3*300)-.5))[:,None];nail=(a[:,2]/a[:,0]>rf[2]/rf[0]*2.0);na[nail]=(na*np.array([1.12,1.12,1.15]))[nail];bc_[bh]=na;bc_=np.where(bh[...,None],bc_,bc_);g.image(1,jpg(srgb(bc_),'b2',86))
