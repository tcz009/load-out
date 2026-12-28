# paints his new face sheet by where each texel sits on him, and tidies the old sheet (hat, scalp) and his arms to match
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
S=1024;im=lambda k:bytes(g.views[g.j['images'][k]['bufferView']])
mix=lambda a,b,t:a+(b-a)*np.clip(t,0,1)[:,None]
# ---- how much open sky each point sees: dense points splatted into depth maps from all round
def sky_seen(P,N,occ,n=90,M=300,ext=.42):
  mid=np.array([0,1.47,.03]);k=np.arange(n)+.5;ph=np.arccos(1-2*k/n);t_=np.pi*(1+5**.5)*k;D=np.c_[np.cos(t_)*np.sin(ph),np.cos(ph),np.sin(t_)*np.sin(ph)];see=np.zeros(len(P));tot=np.zeros(len(P))
  for d in D:
    if d[1]<-.75:continue
    r=unit(np.cross(d,[.3,1,.2]));u_=np.cross(d,r);f=lambda p:(np.clip(((p-mid)@r/ext+.5)*M,0,M-1).astype(int),np.clip(((p-mid)@u_/ext+.5)*M,0,M-1).astype(int),(p-mid)@d)
    a_,b_,z_=f(occ);Z=np.full((M,M),-9.);np.maximum.at(Z,(b_,a_),z_);a_,b_,z_=f(P+N*.0030);w_=np.clip(N@d,0,1)*(1.0 if d[1]>-.1 else .55);see+=w_*(z_>Z[b_,a_]-.0035);tot+=w_
  return see/np.maximum(tot,1e-6)
def scatter(P,T,per=2.2e6):
  A_=np.linalg.norm(np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]),axis=1)/2;n=np.minimum(np.ceil(A_*per).astype(int),400);i=np.repeat(np.arange(len(T)),n);r=np.random.default_rng(3).random((len(i),2));f=r.sum(1)>1;r[f]=1-r[f];w=np.c_[r,1-r.sum(1)];return (P[T[i]]*w[...,None]).sum(1)
AO=sky_seen(P1,N1,np.concatenate([scatter(P1,T1),scatter(HP,HT)]))
# ---- the new sheet
h,tri,w,pos=uvmap(P1,U1,T1,S);tv=T1[tri[h]];k1=K1[tv[:,0]];p=pos[h].astype(float);ao=(AO[tv]*w).sum(1);ta_=np.degrees(np.abs(np.arctan2(p[:,0],p[:,2])));ao=np.where((k1=='skin')|(k1=='lid'),np.maximum(ao,.92*np.clip(1.6*np.exp(-(((ta_-76)/20)**4+((p[:,1]-1.515)/.075)**4)),0,1)),ao);uv_=np.argwhere(h)[:,::-1].astype(float)/S+.5/S
c=np.zeros((len(p),3));o=np.zeros((len(p),3));o[:,0]=1;H=np.zeros(len(p));x,y,z=p.T;ax=np.abs(x);X_=RT*np.abs(np.arctan2(x/slim(y),z));rough=np.full(len(p),.6)
loc=lambda R:((uv_[:,0]-R[0])/(R[2]-R[0]),(uv_[:,1]-R[1])/(R[3]-R[1]))
gq=lambda cx,cy,rx,ry:np.exp(-((X_-cx)/rx)**2-((y-cy)/ry)**2)
# skin and ears
s=(k1=='skin')|(k1=='lid');e_=k1=='ear';l_=k1=='lid';n_k=k1=='nose';sl=s|e_|l_|n_k;SKIN=hexl('#d98752')
sk=np.repeat(SKIN[None],len(p),0)*(1+.05*(noise(p*70)-.5)+.05*(noise(p*230+5)-.5))[:,None]
sk=mix(sk,hexl('#d5935c'),.50*gq(.02,1.590,.085,.034)+.30*gq(.125,1.545,.030,.030))        # yellower forehead and temples
sk=mix(sk,hexl('#c58055'),.45*ss(1.420,1.375,y)*ss(-.02,.05,z)*ss(1.285,1.31,y))                          # cooler round the jaw
nd=np.linalg.norm((p-NOSE)/(NR*1.03),axis=1);nose=np.where(n_k,1-.55*ss(.30,.85,(y-NOSE[1])/NR[1])*ss(.9,.2,(z-NOSE[2])/NR[2]),ss(1.30,.92,nd)*ss(.17,.195,z)*(1-.55*ss(.30,.85,(y-NOSE[1])/NR[1])))
wing=np.exp(-((((np.c_[ax,y,z])-[.0385,1.4640,.1840])/[.024,.022,.030])**2).sum(1));cheek=np.exp(-(((np.c_[ax,y,z]-[.088,1.474,.150])/[.036,.026,.06])**2).sum(1))
sk=mix(sk,hexl('#cf5a38'),.60*nose);sk=mix(sk,hexl('#cf6845'),.45*wing*(1-nose));sk=mix(sk,hexl('#cf5a3c'),.62*cheek)
ew_=e_*ss(.024,-.010,p[:,2]);sk=mix(sk,hexl('#c4502f'),.60*ew_);
under=np.exp(-(((ax-.058)/.030)**2+((y-1.4875)/.0070)**2))*(z>.1);sk=mix(sk,hexl('#dc7f5a'),under*.35)
# stubble
jaw=ss(1.440,1.392,y-.10*np.maximum(0,X_-.10))*ss(1.300,1.330,y)*ss(-.02,.05,z);lipz=np.exp(-((ax/.062)**2+((y-MY)/.017)**2)**2)*(z>.12);jaw=jaw*(1-lipz)
jaw=jaw*(.62+.38*np.exp(-((X_/.060)**2+((y-1.345)/.035)**2)))
def flecks(cx,cy,seed,wd): # one short hair to a cell, jittered and turned a little
  u_,v_=X_*np.sign(x)/cx,y/cy;iu,iv=np.floor(u_).astype(int),np.floor(v_).astype(int);best=np.zeros(len(p))
  hs=lambda a,b,k:(np.sin(a*127.1+b*311.7+seed*74.7+k*19.19)*43758.5453)%1
  for du_ in(-1,0,1):
    for dv_ in(-1,0,1):
      a,b_=iu+du_,iv+dv_;qx,qy=(u_-a-hs(a,b_,1))*cx,(v_-b_-hs(a,b_,2))*cy;an_=(hs(a,b_,3)-.5)*1.3;t_=np.clip(qx*np.sin(an_)-qy*np.cos(an_),-.0007,.0007);d_=np.hypot(qx-t_*np.sin(an_),qy+t_*np.cos(an_));best=np.maximum(best,ss(wd,wd*.35,d_)*(.45+.55*hs(a,b_,4))*(hs(a,b_,5)<jaw*.72))
  return best
fl=np.maximum(flecks(.0021,.0030,1,.00062),flecks(.0025,.0034,2,.00062));st=fl*jaw;sk=mix(sk,hexl('#a9714f'),jaw*.22);sk=mix(sk,hexl('#3a2620'),np.minimum(1,fl*.44)*ss(.05,.4,jaw))
# fine creases sit on the sculpted folds
ln=lambda cy,k,wd:np.exp(-((y-cy)/k)**2)*wd
fore=sum(ln(yy+cc*np.cos(X_*36)+.0010*noise(p*40),.0016,ss(.100,.055,X_)) for yy,cc in((1.5945,.004),(1.6050,.003),(1.6150,.002)))
crow=sum(ln(yy+sl_*(X_-.110)+6*np.sign(sl_)*(X_-.110)**2,.0013,ss(.106,.112,X_)*ss(e0_,e0_-.014,X_)) for yy,sl_,e0_ in((1.5335,.34,.136),(1.5265,.05,.142),(1.5195,-.26,.137)))
smile=seg(X_,y,SMILE,.0034)*ss(1.390,1.410,y);bag=seg(X_,y,[(.040,1.4855),(.060,1.4765),(.090,1.4790),(.108,1.4900)],.0020)*.35+seg(X_,y,[(.046,1.4925),(.070,1.4860),(.100,1.4915)],.0014)*.25
glab=np.exp(-((X_-.0095-.08*np.maximum(0,y-1.565))/.0016)**2)*ss(1.552,1.561,y)*ss(1.598,1.588,y);cleft=np.exp(-(X_/.0026)**2)*np.exp(-((y-1.340)/np.where(y>1.340,.015,.010))**2)
lines=np.clip(fore*.10+crow*.42+smile*.14+cleft*.20,0,1.2)*(z>.02)*s
sk=mix(sk,sk*np.array([.66,.42,.36]),lines*.62)
H+=np.where(k1=='lid',.35,1)*s*(-lines*.0009-.00030*ss(.60,.86,noise(p*760))+.00024*(noise(p*240)-.5)+fl*.00016)+n_k*(.00018*(noise(p*520)-.5)+.00020*(noise(p*200)-.5))+e_*.0002*(noise(p*240)-.5)
sk=mix(sk,hexl('#120d0c'),s*np.maximum(ss(1.520,1.530,y)*ss(.206,.216,X_),ss(1.440,1.450,y)*ss(.345,.365,X_))) # the scalp under hat and hair is dark
# lips and the inside of the mouth
RING=np.full(len(P1),99.);RING[:NRG*(K+1)]=np.repeat(np.arange(NRG),K+1);rg=(RING[tv]*w).sum(1);lipc=np.where(rg<=3.4,1,ss(6.3,4.7,rg))*s
sk=mix(sk,hexl('#b4493a')*(1+.18*(noise(np.c_[np.arctan2(x,z)*170,y*30,z*0])-.5))[:,None],lipc*.62);sk=mix(sk,hexl('#6b1f1a'),s*ss(4.1,3.3,rg)*.85);sk=mix(sk,hexl('#4a0f10'),s*(rg<3.0)*ss(3.0,1.6,rg))
# painted-in depth: the soft warm shadow the icon has round every form
at_=np.degrees(np.abs(np.arctan2(p[:,0],p[:,2])));ao=np.maximum(ao,.80*(s*ss(100,112,at_)*ss(1.414,1.402,p[:,1]))) # no shadow from the hair that ends inside the neck
XQ=p[:,0];shade=np.clip(ao/(.80+.15*ew_),0,1)**(1+.6*ew_);shade=np.where(e_,np.maximum(shade,.92*(1-ew_)),shade);low_=np.array([.58,.33,.26]);sk=sk*(low_+(1-low_)*(np.where(s,np.maximum(np.maximum(shade,.87*np.exp(-((np.hypot((np.abs(XQ)-.0536)/.050,(p[:,1]-1.5265)/.044))**6))),.95*np.exp(-((np.abs(XQ)-.058)/.066)**6-((p[:,1]-1.587)/.030)**6)*(p[:,2]>0)),shade))[:,None]**1.15)
jl_=.040*ss(.045,.118,np.abs(p[:,0]));sk=sk*(1-np.array([.60,.70,.72])*(s*ss(1.319,1.297,p[:,1]-jl_)*ss(-.02,.03,p[:,2]))[:,None]);sk=sk*(1+np.array([.07,.06,.05])*(s*np.exp(-((p[:,1]-jl_-1.330)/.009)**2)*ss(.0,.05,p[:,2]))[:,None]);sk=mix(sk,hexl('#0d0b0c'),s*ss(68,73,ta_)*ss(1.532,1.538,p[:,1]));c[sl]=sk[sl];rough[sl]=(.62+.08*(noise(p*240)-.5)-.24*nose-.05*cheek+.06*jaw-.16*lipc)[sl]
# lids: lash line, warm fold
lu,lv=loc(R_LID);lh=100/152;up_=lv<lh*.5;v=np.abs(lv/lh*2-1);cu=np.clip((lu-.02)/.96,0,1)*2-1 # v runs from the wet edge out to just past the fold; cu from the inner corner to the outer
wd_=np.where(up_,.225-.06*ss(.2,-1,cu)-.07*ss(.6,1,cu),.155*ss(.15,1,cu));lash=ss(wd_+.09,wd_-.06,v)*np.where(up_,ss(-1.05,-.70,cu)*.94,.94*ss(.20,.95,cu))
lc=mix(sk,hexl('#c98a6a'),(~up_)*ss(.30,.05,v)*.35);lc=mix(lc,hexl('#7a3a22'),(~up_)*ss(.16,.02,v)*.55);lc=mix(lc,hexl('#2a130c'),lash);fo=np.where(up_,.58*ss(.80,.35,np.abs(cu)),.18*ss(.70,.30,np.abs(cu)))*np.exp(-((v-.86)/.050)**2);lc=lc*(1-np.array([.24,.36,.38])*fo[:,None]);lk_=l_&(uv_[:,1]>R_LID[1]-.003)&(uv_[:,0]>R_LID[0]-.003)&(uv_[:,0]<R_LID[2]+.003);c[lk_]=lc[lk_];rough[l_]=np.maximum(rough[l_],.60)
# brows, moustache: fine strands, near black
b=k1=='tash';uu,vv=loc(R_TASH);sw=uu-.45*(1-np.exp(-vv/.18));s1=noise(np.c_[sw*30,vv*1.8,uu*0]);s2=noise(np.c_[sw*74,vv*2.6,uu*0+9]);sn=.4*s1+.6*s2;hc=mix(np.repeat(hexl('#110c0a')[None],len(p),0),hexl('#3b2f28'),ss(.46,.80,sn))*(.6+.4*np.clip(ao/.75,0,1))[:,None]
bare=np.clip(1.0*ss(.075,.0,vv)+.75*ss(.09,.0,np.minimum(uu,1-uu)),0,1);hc=mix(hc,SKIN*np.array([.50,.40,.36]),bare*ss(.42,.60,s2)*.8);c[b]=hc[b];H[b]=(sn*.0010)[b];rough[b]=.88 # brows: fine matt hairs combed up and out, thinning at the ends
# eyes
b=(k1=='eyeL')|(k1=='eyeR');uu,vv=loc(R_EYE);dx,dy=(uu-.5)*2,(.5-vv)*2;an=np.arctan2(dy,dx);q_=(np.hypot(dx,dy)*1.03)**.7;dq=q_*np.sin(an);fib=noise(np.c_[np.cos(an)*7,np.sin(an)*7,q_*1.5]);WH=hexl('#fbf8f3')
ir=mix(np.repeat(hexl('#4a2310')[None],len(p),0),hexl('#ad5c1a'),ss(.05,.95,-dq)*ss(.45,.66,q_)*ss(1.0,.80,q_)*.95);ir=ir*(.93+.14*fib)[:,None];ir=mix(ir,hexl('#1a0b05'),ss(.76,1.0,q_)*.92);ir=mix(ir,hexl('#050303'),ss(.68,.56,q_))
e=mix(np.repeat(WH[None],len(p),0),ir,ss(1.05,.95,q_));e=e*(1-.55*ss(.30,1.0,dq)*ss(1.1,.95,q_))[:,None];c[b]=e[b];rough[b]=.05
b=k1=='white';wv=np.clip((lv-(lh+.05))/(1-lh-.05)/.97,0,1);wu=np.clip((lu-.04)/.92,0,1)*2-1;ew=mix(np.repeat(WH[None],len(p),0),hexl('#eccfc2'),ss(.80,1.0,np.abs(wu))*.55) # the white, with the lid's soft shadow along its top and a lighter one round the rest
ew=ew*(1-np.array([.50,.57,.58])*np.clip(.95*ss(.32,.02,wv)+.55*ss(.13,.0,1-wv)+.45*ss(.86,1.,np.abs(wu)),0,1)[:,None]);c[b]=ew[b];rough[b]=.05
# teeth, tongue
b=k1=='teeth';xe=np.cumsum([.0160,.0138,.0126,.0114,.0104]);xe=np.r_[0,xe];gp_=np.min([np.abs(np.abs(p[:,0])/np.where(p[:,1]<1.3925,.94,1)-e) for e in xe],0);tc=hexl('#f4eee2')*(.72+.28*np.clip(ao/.5,0,1))[:,None]*(1-np.array([.20,.28,.36])*np.exp(-(gp_/.0007)**2)[:,None]);c[b]=tc[b];rough[b]=.30
b=k1=='tongue';c[b]=(hexl('#a8433f')*(.8+.4*noise(p*300))[:,None])[b];rough[b]=.4
o[:,0]=np.clip(.25+.75*ao/.85,0,1);o[(k1=='eyeL')|(k1=='eyeR')|(k1=='white')|(k1=='teeth'),0]=1;o[:,1]=np.clip(rough,.04,1);o[:,2]=np.where(e_,.85,np.where(sl,.5,0))
# height to normal
Hm=np.zeros((S,S));Hm[h]=H;Hm=spread(Hm,h,2);du=np.linalg.norm(np.roll(pos,-1,1)-np.roll(pos,1,1),axis=2)/2;dv=np.linalg.norm(np.roll(pos,-1,0)-np.roll(pos,1,0),axis=2)/2;in_=h&np.roll(h,1,0)&np.roll(h,-1,0)&np.roll(h,1,1)&np.roll(h,-1,1)&(du>1e-5)&(dv>1e-5)&(du<.006)&(dv<.006)
gx=np.where(in_,(np.roll(Hm,-1,1)-np.roll(Hm,1,1))/2/np.maximum(du,1e-5),0);gy_=np.where(in_,(np.roll(Hm,-1,0)-np.roll(Hm,1,0))/2/np.maximum(dv,1e-5),0)
nm_=np.zeros((len(p),3));nm_[:,2]=1;nm_[:,0]=-np.clip(gx[h],-1.1,1.1);nm_[:,1]=np.clip(gy_[h],-1.1,1.1);nm_/=np.linalg.norm(nm_,axis=1,keepdims=True)
wk=(x<0)*(z>0);fan=sum(ln(yy+sl_*(X_-.0996)+9*np.sign(sl_)*(X_-.0996)**2,.0040,ss(.097,.114,X_)*ss(e0_-.004,e0_-.026,X_)*a_*.6) for yy,sl_,e0_,a_ in((1.5400,.50,.142,.6),(1.5265,.10,.152,.75),(1.5130,-.36,.146,.65)))+.45*seg(X_,y,[(.036,1.4960),(.058,1.4885),(.086,1.4950),(.100,1.5060)],.0030)
arcs=lambda c0,k:sum(np.exp(-((y-yy-.010*np.cos((X_-c0)*30)+.0012*(noise(np.c_[x*60,y*9,z*0+i])-.5))/.0030)**2)*ss(.112,.080,X_)*a_*.8 for i,(yy,a_) in enumerate(((1.6000,1),(1.6095,1),(1.6185,.8))))
frown=np.exp(-((np.abs(x)-.0085-.10*np.maximum(0,y-1.565))/.0019)**2)*ss(1.550,1.560,y)*ss(1.602,1.588,y)
under_=np.exp(-((y-1.3700+13*x**2)/.0024)**2)*ss(.042,.022,X_)*(z>.1);folds=seg(X_,y,[(.050,1.476),(.066,1.462),(.079,1.442),(.085,1.420),(.083,1.402)],.0030)*(z>.05)
cr=np.c_[np.clip(wk*(.8*fan+.35*arcs(.055,1))+.6*frown*(z>0),0,1),np.clip(under_+.8*folds,0,1),np.clip(arcs(.0,1)*(z>0),0,1)]*s[:,None]
def sheet(v,fill):a=np.zeros((S,S,3))+fill;a[h]=v;return spread(a,h,8)
def addtex(data):
  g.views.append(bytearray(data));g.j['bufferViews'].append({'buffer':0,'byteLength':len(data)});g.j['images'].append({'bufferView':len(g.views)-1,'mimeType':'image/jpeg'});t=dict(g.j['textures'][0]);t['source']=len(g.j['images'])-1;g.j['textures'].append(t);return len(g.j['textures'])-1
tk_=addtex(jpg(srgb(sheet(cr,0))[::2,::2],'fk',80));tc_,tn_,to_=addtex(jpg(srgb(sheet(c,SKIN)),'fc',88)),addtex(jpg(sheet(nm_*.5+.5,[.5,.5,1]),'fn',66)),addtex(jpg(sheet(o,[1,.6,0]),'fo',80))
m=json.loads(json.dumps(g.j['materials'][1]));m['name']='Jim_Face';m['doubleSided']=True;r=m['pbrMetallicRoughness'];r['baseColorTexture']['index']=tc_;r['metallicRoughnessTexture']['index']=to_;m['normalTexture']['index']=tn_;m['occlusionTexture']['index']=to_;m['emissiveTexture']={'index':tk_};m['emissiveFactor']=[0,0,0];g.j['materials'].append(m);SKIN_MAT=len(g.j['materials'])-1
# ---- the sheet of hat, hair and moustache: the guide's own relief and strands, in his colours
S2=int(os.environ.get('JIM_HEAD','1024'));bk=lambda k:np.load(os.path.join(GD,f'bake_head_{k}.npy')).astype(float);bn,bc2=bk('n'),bk('c');S3=len(bn)
HA=sky_seen(HP,HN,np.concatenate([scatter(P1,T1),scatter(HP,HT)]));h2,t2,w2,ps2=uvmap(HP,HU,HT,S2);tv2=HT[t2[h2]];k2=HK[tv2[:,0]];q=ps2[h2].astype(float);ha=np.clip((HA[tv2]*w2).sum(1)/.85,0,1)
ha=np.where((k2=='shell')&(q[:,2]>.05)&(np.abs(q[:,0])<.0645)&(q[:,1]>1.660),np.maximum(ha,.97),ha);yx=np.argwhere(h2);yy_,xx_=np.minimum(((yx+.5)/S2/UVS*S3).astype(int),S3-1).T;gc,gn_=bc2[yy_,xx_,:3],bn[yy_,xx_,:3]*2-1;ok=(bc2[yy_,xx_,3]>.5)&(gn_[:,2]>.25);ok&=~((k2=='shell')&(q[:,2]>.05)&(np.abs(q[:,0])<.0645)&(q[:,1]>1.655)&(q[:,1]<1.768));gn_[~ok]=[0,0,1];gl=np.clip(gc,0,None).mean(1)
hr,ta,sh_=k2=='hair',k2=='tash',k2=='shell';strap=hr&(q[:,1]>1.520)&(q[:,2]<-.1)&(np.abs(gc.max(1)-gc.min(1))<.006)&(gl<.05)&(np.hypot(q[:,0],q[:,2])>9)
hny=(HN[tv2,1]*w2).sum(1)
lit=ss(.010,.085,gl) # how light the guide paints each strand
C=np.zeros((len(q),3));HATC=hexl('#c6bfc0');C[sh_]=(HATC*(np.array([.60,.52,.50])+(1-np.array([.60,.52,.50]))*(ha*(1-.62*ss(.25,.7,-hny)))[:,None]))[sh_]
silver=np.exp(-(((np.abs(np.degrees(np.arctan2(np.abs(q[:,0]),q[:,2])))-84)/20)**2+((q[:,1]-1.515)/.045)**2)**1.5)*hr # greying at the temples, as on the icon
sn=noise(np.c_[q[:,2]*210,q[:,1]*210,q[:,0]*120]);dk_=mix(np.repeat(hexl('#070606')[None],len(q),0),hexl('#37333a'),lit**1.5);sv=mix(dk_,hexl('#a9a2a0'),silver*ss(.38,1.0,lit)*(.40+.45*ss(.42,.72,sn)));C[hr]=(sv*(.40+.60*ha[:,None]))[hr];C[ta]=(mix(np.repeat(hexl('#060505')[None],len(q),0),hexl('#332f36'),lit**1.5)*(.45+.55*ha[:,None]))[ta];C[k2=='mark']=hexl('#0f2fc4');C[k2=='lining']=hexl('#0d0c0d')
def sheet2(v,fill):a=np.zeros((S2,S2,3))+fill;a[h2]=v;return spread(a,h2,5)
def patch(a,v,cx=.9):y0,x0=int(.985*S2),int(cx*S2);a[y0-9:y0+9,x0-20:x0+20]=v;return a
C2=patch(sheet2(C,hexl('#4a4749')),hexl('#0f2fc4'));O2=patch(sheet2(np.c_[.3+.7*ha,np.where(sh_,.46,np.where(ta,.50,.60)),np.zeros(len(q))],[1,.5,0]),[1,.75,0]);ns=np.where(sh_,.9,1.15)[:,None];gn_=unit(gn_*np.c_[ns,ns,np.ones(len(q))]);N2=patch(sheet2(gn_*.5+.5,[.5,.5,1]),[.5,.5,1])
C2=patch(C2,hexl('#0d0c0d'),.6);g.image(4,jpg(srgb(C2),'c2',78));g.image(5,jpg(O2[::2,::2],'o2',78));g.image(3,jpg(N2,'n2',67))
# --- arms and hands to the same skin
bq=g.j['meshes'][0]['primitives'][0];bP=g.get(bq['attributes']['POSITION']).astype(float);bU=g.get(bq['attributes']['TEXCOORD_0']);bT=g.get(bq['indices']).ravel().reshape(-1,3).astype(int);_,bl=parts(bP,bT.ravel());arm=np.isin(bl[bT[:,0]],[0,8302]);bc_=lin(bmp(im(1),'bc'));bh,_,_,bp_=uvmap(bP,bU,bT[arm],S);a=bc_[bh];rf=np.median(a,0);sh=np.clip((a/rf).mean(1),.3,1.4)[:,None];q3=bp_[bh].astype(float);na=SKIN*.97*(1+(sh-1)*np.array([.75,.95,1.]))*(1+.10*(noise(q3*90)-.5)+.06*(noise(q3*300)-.5))[:,None];tj=np.array([-.5742,.7801,.0576]);tx=unit(np.array([-.0188,-.0280,.0216]));tq=(q3-tj)@tx;tr_=np.linalg.norm(q3-tj-tq[:,None]*tx,axis=1);na=na*(1-np.array([.16,.24,.26])*((np.exp(-((tq-.0330)/.0010)**2)+.7*np.exp(-((tq-.0365)/.0009)**2))*(tr_<.030))[:,None]);nail=(a[:,2]/a[:,0]>rf[2]/rf[0]*2.0);na[nail]=(na*np.array([1.12,1.12,1.15]))[nail];bc_[bh]=na;NV=lin(np.median(srgb(bc_[381:398,641:658]).reshape(-1,3),0));gy2,gx2=np.mgrid[216:312,248:344];wv=np.where((gx2//3+gy2//3)%2,1.12,.66)*(1+.10*((gx2%2)-.5));tile=NV*wv[...,None];stc=lin(np.median(srgb(bc_[240:260,16:36]).reshape(-1,3),0));bc_[216:312,248:344]=tile;cy_,cx_=np.mgrid[656:772,748:864];cv=(cy_+.5-660)/108.;cu=(cx_+.5-752)/108.;wv2=np.where((cx_//3+cy_//3)%2,1.07,.86);sh2=np.interp(cv,[0,.20,.26,.32,.37,.42,.60,.80,.90,.935,.96,1],[.42,.55,1.5,3.0,2.5,1.15,.95,.78,.84,1.7,.60,.40])
sh2*=np.where(cv>.33,1+.45*np.exp(-((cu-.012)/.018)**2),1);row_=np.exp(-((cv-.865)/.010)**2)*(((cx_-748)%9)<6);col_=np.exp(-((cu-.085)/.012)**2)*(((cy_-656)%9)<6)*(cv>.40)*(cv<.875);grv=np.exp(-((cv-.842)/.010)**2)+np.exp(-((cu-.112)/.012)**2)*(cv>.40)*(cv<.85);st_=np.clip(row_+col_,0,1)[...,None];cl_=NV*(wv2*sh2*(1-.45*np.clip(grv,0,1)))[...,None];bc_[656:772,748:864]=cl_*(1-st_)+NV*5.5*st_;oy,ox=np.mgrid[104:168,320:384];orr=np.repeat(np.repeat(stc[None,None],64,0),64,1);on_=((ox-325)%18)<11;orr[(np.abs(oy-136)<2)&on_]=lin(np.array([.98,.78,.55]));orr[(np.abs(oy-136)==2)&on_]*=.75;bc_[104:168,320:384]=orr;g.image(1,jpg(srgb(bc_),'b2',81));bnm=bmp(im(0),'bn');bnm[214:314,246:346]=[.5,.5,1];bnm[104:168,320:384]=[.5,.5,1];bnm[654:774,746:866]=[.5,.5,1];g.image(0,jpg(bnm,'bn2',82));orm_=bmp(im(2),'bo');orm_[214:314,246:346]=[1,.86,0];orm_[104:168,320:384]=[1,.8,0];orm_[654:774,746:866]=[1,.84,0];g.image(2,jpg(orm_,'bo2',80))
