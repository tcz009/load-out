"""Makes the driver's arm for the cab: blender -b --factory-startup -P cab_hand.py -- OUT.ts [CHECK.npz]
One skin is laid over the shape in cab_hand_shape.py with the hand half open, made light, then carried on to
the grip on the wheel and the palm on the lever knob, so both share every point and the game can go from one to the other."""
import sys,os,base64,struct,time
import numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import cab_hand_shape as H
from cab_hand_shape import V,unit,R
args=sys.argv[sys.argv.index('--')+1:];T0=time.time();log=lambda *a:print('[hand]',round(time.time()-T0,1),*a,flush=True)
flat,wheel,lever=H.poses();CELL=.0016;HEM=.45
step=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def batch(f,p,n=60000):return np.concatenate([f(p[i:i+n]) for i in range(0,len(p),n)])
# ---- skin over the half open hand
def skin():
    lo=V(-.064,-.40,-.10);hi=V(.092,.185,.20);n=(np.ceil((hi-lo)/CELL/8).astype(int)*8+1);full=lambda p:H.fields(p,flat).min(1)
    b=(n-1)//8;C=np.stack(np.meshgrid(*[np.arange(k) for k in b],indexing='ij'),-1).reshape(-1,3);mid=lo+(C*8+4)*CELL;d=batch(full,mid);g=np.zeros(n,np.float32)
    o=np.stack(np.meshgrid(*[np.arange(9)]*3,indexing='ij'),-1).reshape(-1,3);far=np.abs(d)>CELL*8*1.35
    for c,v in zip(C[far],d[far]):x,y,z=c*8;g[x:x+9,y:y+9,z:z+9]=v
    near=C[~far];I=(near[:,None]*8+o).reshape(-1,3);U=np.unique(I[:,0]*n[1]*n[2]+I[:,1]*n[2]+I[:,2]);I=np.stack([U//(n[1]*n[2]),U//n[2]%n[1],U%n[2]],1);g[tuple(I.T)]=batch(full,lo+I*CELL);log('grid',n,len(I))
    # one point in every cell the surface goes through, one square across every edge it cuts
    s=g<0;cnt=sum(s[i:n[0]-1+i,j:n[1]-1+j,k:n[2]-1+k].astype(int) for i in (0,1) for j in (0,1) for k in (0,1));cell=np.argwhere((cnt>0)&(cnt<8));num=-np.ones(n,int);num[tuple(cell.T)]=np.arange(len(cell));P=np.zeros((len(cell),3));W=np.zeros(len(cell))
    for ax in range(3):
        u,w=[a for a in range(3) if a!=ax]
        for i in (0,1):
            for j in (0,1):
                a=cell.copy();a[:,u]+=i;a[:,w]+=j;c=a.copy();c[:,ax]+=1;ga=g[tuple(a.T)];gc=g[tuple(c.T)];m=(ga<0)!=(gc<0);t=np.where(m,ga/np.where(m,ga-gc,1),0);q=a.astype(float);q[:,ax]+=t;P+=q*m[:,None];W+=m
    P=lo+P/W[:,None]*CELL;Q=[]
    for ax in range(3):
        u,w=[(1,2),(2,0),(0,1)][ax];sl=[slice(1,k-1) for k in n];a=np.argwhere(s[tuple(sl)]!=np.roll(s,-1,ax)[tuple(sl)])+1
        def cid(du,dw):q=a.copy();q[:,u]-=du;q[:,w]-=dw;return num[tuple(q.T)]
        f=np.stack([cid(1,1),cid(0,1),cid(0,0),cid(1,0)],1);inside=s[tuple(a.T)];f[~inside]=f[~inside][:,::-1];Q.append(f)
    return P,np.concatenate(Q)
P,Q=skin();log('skin',len(P),len(Q))
for _ in range(3):
    d=batch(lambda p:H.fields(p,flat).min(1),P);P=P-batch(lambda p:H.slope(lambda q:H.fields(q,flat).min(1),p),P)*d[:,None]*.9
import bpy
def light(P,Q,want):
    """Fewer triangles, kept where the hand is and where it curves."""
    along=(P-H.ELBOW)@H.UP/H.UPPER;keep=(along<HEM+.12)|(P[:,1]>H.ELBOW[1]+.03);live=keep[Q].all(1);Q=Q[live];used=np.unique(Q);num=-np.ones(len(P),int);num[used]=np.arange(len(used));P=P[used];Q=num[Q]
    F=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]])
    def thin(P,F,give,left):
        """Down to `left` triangles, taken where `give` is high and none where it is nought."""
        me=bpy.data.meshes.new('skin');me.from_pydata(P.tolist(),[],F.tolist());ob=bpy.data.objects.new('skin',me);bpy.context.collection.objects.link(ob);g=ob.vertex_groups.new(name='give');q=np.round(give(P)*20).astype(int)
        for k in range(1,21):
            i=np.where(q==k)[0]
            if len(i):g.add(i.tolist(),k/20,'REPLACE')
        m=ob.modifiers.new('d','DECIMATE');m.ratio=left/len(F);m.vertex_group='give';m.vertex_group_factor=1;m.use_collapse_triangulate=True
        ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();ev.calc_loop_triangles();return np.array([v.co[:] for v in ev.vertices]),np.array([t.vertices[:] for t in ev.loop_triangles])
    inhand=lambda F,P:int((P[F].mean(1)[:,1]>-.012).sum())
    P,F=thin(P,F,lambda p:1-step(p[:,1],-.020,-.004),inhand(F,P)+ARM);log('arm thinned',len(F))
    return thin(P,F,lambda p:step(p[:,1],-.012,.0)*(1-.55*np.maximum(step(p[:,1],.070,.090),step(p[:,0],.040,.055))),want)
ARM=700
P,F=light(P,Q,int(os.environ.get('SKIN',4050)));log('light',len(P),len(F),'tris; in the hand',int((P[F].mean(1)[:,1]>-.01).sum()))
# ---- carried from the half open hand to the two grips
def owner(p):return H.fields(p,flat).argmin(1)
def carry(p,own,A,B):
    """Each point goes with its own bones, softly from one to the next."""
    out=p.copy();base=H.palm(p,A)
    for i in range(5):
        at=np.where(own==i)[0]
        if not len(at):continue
        q=p[at];J=A.j[i];FA=A.f[i];FB=B.f[i];JB=B.j[i];go=np.zeros((len(q),4,3));go[:,0]=q
        for k in range(3):go[:,k+1]=(q-J[k])@FA[k]@FB[k].T+JB[k]
        w=np.zeros((len(q),4));s=[(q-J[k])@unit(FA[k][:,1]+(FA[k-1][:,1] if k else (V(0,1,0) if i<4 else FA[0][:,1]))) for k in range(3)];wide=[.012,.0075,.006]
        t=[step(s[k],-wide[k],wide[k]) for k in range(3)]
        if i==4:t[0]=step(H.palm(q,A)*0+(q-J[0])@unit(V(.9,.35,-.25)),-.004,.024)
        w[:,0]=1-t[0];w[:,1]=t[0]*(1-t[1]);w[:,2]=t[0]*t[1]*(1-t[2]);w[:,3]=t[0]*t[1]*t[2];out[at]=np.einsum('ij,ijk->ik',w,go)
    return out
def lay(q,own,B,F,p0):
    """On to the true surface of that grip, with the points kept as evenly spread as they were."""
    f=lambda x,o:H.fields(x,B)[np.arange(len(x)),o];n=len(q);E=np.unique(np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0);L0=np.linalg.norm(p0[E[:,0]]-p0[E[:,1]],axis=1);hand=p0[:,1]>-.005;deg=np.bincount(E.ravel(),minlength=n)[:,None]
    for it in range(24):
        if it<18:
            v=q[E[:,1]]-q[E[:,0]];L=np.linalg.norm(v,axis=1);m=v*((L-L0)/np.maximum(L,1e-6)*.5)[:,None];mv=np.zeros_like(q);np.add.at(mv,E[:,0],m);np.add.at(mv,E[:,1],-m);q=q+mv/deg*.9*hand[:,None]
        d=f(q,own);g=H.slope(lambda x:f(x,own),q);q=q-g*np.clip(d,-.004,.004)[:,None]*.95
    return q,H.slope(lambda x:f(x,own),q),np.abs(f(q,own))
own=owner(P);out={}
for name,B in (('wheel',wheel),('lever',lever)):
    q,n,miss=lay(carry(P,own,flat,B),own,B,F,P);fn=np.cross(q[F[:,1]]-q[F[:,0]],q[F[:,2]]-q[F[:,0]]);good=np.einsum('ij,ij->i',fn,n[F].mean(1))>0;out[name]=(q,n);i=miss.argmax();j=B.held(q).argmin();log('  at',P[i].round(3),own[i],q[i].round(3),'| deepest',P[j].round(3),own[j],q[j].round(3));log(name,'off the surface, worst mm',round(miss.max()*1e3,2),'turned triangles',int((~good).sum()),'of',len(F),'nearest to what is held, mm',round(B.held(q).min()*1e3,2))
# ---- colour, in the colours a screen shows
SKIN_C=V(221,150,103);WARM=V(206,100,68);PALE=V(236,176,134)
def colour(p):
    """Warm skin: redder at knuckles, tips and folds, paler over the bones, darker where light cannot reach."""
    c=np.tile(SKIN_C,(len(p),1));mix=lambda c,to,w:c+(to-c)*np.clip(w,0,1)[:,None];near=lambda at,r:np.exp(-((p-at)**2).sum(1)/(r*r))
    for i in range(5):
        J=flat.j[i];Fr=flat.f[i];th=H.THUMB_THICK if i==4 else H.THICK[i]
        for k in range(3):
            up=Fr[k][:,2];at=J[k]+up*th[k]*.9
            if i==4 and k==0:continue
            c=mix(c,WARM,near(at,.0095 if k else .0125)*(.42 if k else .36));c=mix(c,PALE,near(at+up*.002,.0045)*.30)
        c=mix(c,WARM,near(J[3]-Fr[2][:,2]*.003,.0125)*.42)
    c=mix(c,PALE,step(-p[:,2],.012,.022)*step(p[:,1],.0,.02)*.25);c=mix(c,WARM,near(V(-.024,-.0135,.017),.009)*.22)
    c=c*(1-.05*step(p[:,2],-.01,.03)*step(-p[:,1],.01,.07))[:,None];return c
def shade(p,n,B,own):
    fn=lambda x:H.fields(x,B).min(1);o=np.ones(len(p))
    for s,w in ((.0025,.34),(.006,.42),(.012,.40),(.022,.26)):o-=np.clip(s-fn(p+n*s),0,s)/s*w
    return np.clip(o,.25,1)
col=colour(P);sh=.5*shade(*out['wheel'],wheel,own)+.5*shade(*out['lever'],lever,own);sh=1-(1-sh)*(.5+.5*step(P[:,1],-.12,-.03));col=255*(col/255)**(1+(1-sh)[:,None]*V(.75,1.55,1.95))*(1-.30*(1-sh))[:,None]
hem=(P-H.ELBOW)@H.UP/H.UPPER;col*=(1-.45*step(hem,HEM-.05,HEM+.03)*(P[:,1]<-.2))[:,None]
# ---- how each point follows the arm: upper arm, forearm, its turning half, hand
def follow(p):
    w=np.zeros((len(p),4));half=unit(unit(V(0,1,0))-H.UP);u=1-step((p-H.ELBOW)@half,-.034,.034);h=step(p[:,1],-.024,.006);t=step(p[:,1],-.175,-.055);w[:,0]=u;w[:,3]=(1-u)*h;w[:,2]=(1-u)*(1-h)*t;w[:,1]=(1-u)*(1-h)*(1-t);return w
parts=[];ROUGH=dict(skin=.60,nail=.46,cloth=.94,strap=.70,steel=.26,dial=.30)
def part(kind,A,NA,C,W,F,B=None,NB=None):parts.append(dict(kind=kind,A=A,NA=NA,B=A if B is None else B,NB=NA if NB is None else NB,C=C,W=W,F=F))
part('skin',*out['wheel'],col,follow(P),F,*out['lever'])
# ---- nails: a thin curved plate let into the skin, free at the end
def grid(nu,nv,o=0):
    a=np.arange(nu*nv).reshape(nv,nu)+o;q=np.stack([a[:-1,:-1],a[:-1,1:],a[1:,1:],a[1:,:-1]],-1).reshape(-1,4);return np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]])
def soft(p,F):
    n=np.zeros_like(p);fn=np.cross(p[F[:,1]]-p[F[:,0]],p[F[:,2]]-p[F[:,0]])
    for k in range(3):np.add.at(n,F[:,k],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
for i in range(5):
    J=flat.j[i];M=flat.f[i][2];r=(H.THUMB_THICK if i==4 else H.THICK[i])[3];long=.0145 if i==4 else .0112+.0006*(i<3);w=r*(.92 if i==4 else .84);U=np.linspace(-1,1,7);S=np.array([0,.14,.4,.68,.9,1.0,1.03]);nu,nv=len(U),len(S)
    y0=-.0062 if i<4 else -.0078;top=[]
    for v in S:
        y=y0+long*min(v,1);o=J[3]+M[:,1]*y+M[:,2]*.03;t=0
        for _ in range(60):t+=H.finger((o-M[:,2]*t)[None],flat,i)[0]*.9
        top.append(.03-t)
    top=np.array(top);k=int(np.argmax(top[:4]));rise=np.maximum(top,np.interp(S,[S[0],.6,1.03],[top[0],max(top[:4]),max(top[:4])-.0012]));pts=[];cols=[]
    for a,v in enumerate(S):
        narrow=1-.30*(1-min(v/.28,1))**2-.16*max(0,(v-.8)/.23)**2
        for u in U:
            z=rise[a]+.0005-(w*u*narrow)**2/(r*1.75)-(.0011 if a==0 else 0)-(.0009 if a==nv-1 else 0);end=(1-u*u)*.0016*(v>.8)-(u*u)*.0008*(v<.3)*-1;pts.append(J[3]+M@V(w*u*narrow,y0+long*min(v,1)+end,z))
            base=V(230,160,124);moon=V(238,184,154);tip=V(242,206,176);q=base+(moon-base)*(.8*np.exp(-((v-.10)/.14)**2-(u/.6)**2));q=q+(tip-q)*(.75*step(v,.80,.9));edge=max(abs(u)**6,(1-v)**10);cols.append(q*(1-.30*edge*V(.6,1,1.1)))
    pts=np.array(pts);f=grid(nu,nv);g=[]
    for B in (wheel,lever):BM=B.f[i][2];g.append((pts-J[3])@M@BM.T+B.j[i][3])
    nn=[soft(x,f) for x in g]
    if (nn[0]@wheel.f[i][2][:,2]).mean()<0:f=f[:,::-1];nn=[-x for x in nn]
    part('nail',g[0],nn[0],np.array(cols),np.tile([0,0,0,1.],(len(pts),1)),f,g[1],nn[1])
# ---- short sleeve with a turned hem; its colour is left to the game
def ringed(rows,nu,point,close=True):
    v=np.array([[point(a,2*np.pi*k/nu) for k in range(nu)] for a in rows]).reshape(-1,3);n=len(rows);f=[]
    for a in range(n-1):
        for k in range(nu):b=(k+1)%nu;f+=[[a*nu+k,a*nu+b,(a+1)*nu+b],[a*nu+k,(a+1)*nu+b,(a+1)*nu+k]]
    return v,np.array(f)
NU=26;UPf=np.stack([V(1,0,0),H.UP,np.cross(V(1,0,0),H.UP)],1)
def sleeve(a,th):
    s,inset=a;h=np.clip((1-s)/(1-HEM),0,1);cap=np.sqrt(max(0,1-max(0,(s-1.0)/.17)**2));rx=(.0585+.0055*h**2)*cap;rz=(.0600+.0050*h**2)*cap
    fold=.0030*h**1.4*np.sin(3*th+1.1+3.5*s)+.0021*h*np.sin(5*th-.7-9*s)+.0024*np.exp(-((s-.66)/.10)**2)*np.sin(2*th+16*s)+.0012*np.sin(7*th+22*s)*h
    k=fold*cap-inset;c,z=np.cos(th),np.sin(th);return H.ELBOW+UPf@V((rx+k)*c-.001,s*H.UPPER+.006*h*np.sin(th+.4)+.004*h*np.sin(3*th),(rz+k)*z)
rows=[(HEM+.13,.0062),(HEM+.05,.0036),(HEM+.004,.0030),(HEM-.004,.0017),(HEM-.004,.0004),(HEM+.004,-.0004),(HEM+.040,-.0003),(HEM+.049,.0009),(HEM+.060,.0001)]+[(s,0) for s in (.56,.61,.66,.71,.77,.83,.89,.95,1.0,1.05,1.10,1.14,1.1699)]
v,f=ringed(rows,NU,sleeve);n=soft(v,f);mid=v.reshape(len(rows),NU,3).mean(1).repeat(NU,0)
if np.einsum('ij,ij->i',n[-300:],v[-300:]-mid[-300:]).mean()<0:f=f[:,::-1];n=-n
# only how bright: the cloth takes the driver's own colour; folds and the stitch line a little darker
bright=np.ones(len(v));bright[:2*NU]=.45;bright[2*NU:3*NU]=.7;bright[7*NU:8*NU]=.70;th=np.tile(np.arange(NU)*2*np.pi/NU,len(rows));lap=np.array([np.linalg.norm(x-m) for x,m in zip(v,mid)]);loc=(lap.reshape(len(rows),NU)-(np.roll(lap.reshape(len(rows),NU),2,1)+np.roll(lap.reshape(len(rows),NU),-2,1))/2).ravel();bright*=np.clip(1+loc*55,.72,1.12)
part('cloth',v,n,np.clip(np.stack([bright*225]*3,1),1,255),np.tile([1.,0,0,0],(len(v),1)),f)
# ---- watch: strap, case, bezel, dial and two hands
WY=-.0360
def on(th,out):
    d=V(np.cos(th),0,np.sin(th));lo,hi=.005,.06
    for _ in range(26):
        m=(lo+hi)/2;x=d*m+V(0,WY,0)
        if H.arm(x[None])[0]<0:lo=m
        else:hi=m
    return d*(lo+out)+V(0,WY,0)
prof=[(-.0098,-.0010),(-.0098,.0017),(-.0082,.0029),(.0082,.0029),(.0098,.0017),(.0098,-.0010)];v,f=ringed(prof,22,lambda a,th:on(th,a[1])+V(0,a[0]*(1-.12*max(0,-np.sin(th))),0));n=soft(v,f);m=V(0,WY,0)
if np.einsum('ij,ij->i',n,(v-m)*V(1,0,1)).mean()<0:f=f[:,::-1];n=-n
strap=np.tile(V(38,40,44),(len(v),1));tw=follow(np.array([[0,WY,.02]]))
part('strap',v,n,strap,np.repeat(tw,len(v),0),f)
topz=on(np.pi/2,0)[2];nu=20;face=[(.0168,-.0030),(.0176,.0030),(.0176,.0056),(.0163,.0074),(.0146,.0076),(.0143,.0064),(.0143,.0064),(.0001,.0064)];cc=[V(58,61,66)]*3+[V(120,124,130)]*3+[V(233,231,220)]*2
for a,b,kind in ((0,6,'steel'),(6,8,'dial')):
    v,f=ringed(face[a:b],nu,lambda q,th:V(q[0]*np.cos(th),WY+q[0]*np.sin(th),topz+q[1]));n=soft(v,f)
    if n[:,2].mean()<0:f=f[:,::-1];n=-n
    part(kind,v,n,np.repeat(np.array(cc[a:b]),nu,0),np.repeat(tw,len(v),0),f)
for ang,L,wd in ((R(-52),.0086,.0011),(R(62),.0118,.0008)):
    d=V(np.cos(ang),np.sin(ang),0);s=V(-d[1],d[0],0);o=V(0,WY,topz+.0069);v=np.array([o-d*.002-s*wd,o-d*.002+s*wd,o+d*L+s*wd*.5,o+d*L-s*wd*.5]);f=np.array([[0,2,1],[0,3,2]]);n=np.tile(V(0,0,1),(4,1));part('dial',v,n,np.tile(V(30,32,36),(4,1)),np.repeat(tw,4,0),f)
# ---- one string: skin and nails, then the sleeve, then the watch
order=['skin','nail','cloth','strap','steel','dial'];parts.sort(key=lambda p:order.index(p['kind']));n=0;ends={}
for p in parts:p['F']=p['F']+n;n+=len(p['A']);p['K']=np.full(len(p['A']),ROUGH[p['kind']])
cat=lambda k:np.concatenate([p[k] for p in parts]);A,NA,B,NB,C,W,Fx,K=[cat(k) for k in ('A','NA','B','NB','C','W','F','K')]
tris={k:sum(len(p['F']) for p in parts if p['kind']==k) for k in order};hands=np.where(W[:,3]>.001)[0]
if A[Fx].shape[0]:
    # points of the hand first, so that only they carry a second place
    od=np.concatenate([hands,np.setdiff1d(np.arange(n),hands)]);num=np.empty(n,int);num[od]=np.arange(n);A,NA,B,NB,C,W,K=[x[od] for x in (A,NA,B,NB,C,W,K)];Fx=num[Fx]
STEP=60000;i16=lambda x:np.round(x*STEP).astype('<i2').tobytes();i8=lambda x:np.clip(np.round(x*127),-127,127).astype('i1').tobytes();h=len(hands);w8=np.round(W*255).astype(int);w8[np.arange(n),w8.argmax(1)]+=255-w8.sum(1)
data=i16(A)+i16(B[:h])+Fx.astype('<u2').tobytes()+i8(NA)+i8(NB[:h])+np.clip(np.round(np.concatenate([C,K[:,None]*255],1)),0,255).astype('u1').tobytes()+w8.astype('u1').tobytes()
f4=lambda a:'['+','.join(('%.5f'%x).rstrip('0').rstrip('.') for x in a)+']';skin_n=(tris['skin']+tris['nail'])*3;sl=skin_n+tris['cloth']*3
ts=f"""/** The driver's left arm, gripping the wheel, with the palm on a lever knob beside it: made by scripts/crew-3d/cab_hand.py, never edited by hand. */
export const DRIVER_ARM={{vertices:{n},/** Points of the hand come first; only they have a second place. */hand:{h},indices:{len(Fx)*3},/** Triangles run skin and nails, sleeve, watch. */skin:{skin_n},cloth:{sl},step:{STEP},shoulder:{f4(H.SHOULDER)},elbow:{f4(H.ELBOW)},/** What each grip closes round, from the wrist, and which way the rim runs through the hand. */rim:{f4(H.BAR_AT)},along:{f4(H.BAR)},roll:{H.ROLL:.4f},knob:{f4(H.KNOB_AT)},knobUp:{f4(H.KNOB_UP)},
 bytes:'{base64.b64encode(data).decode()}'}} as const;
"""
open(args[0],'w').write(ts);log('triangles',tris,'in all',len(Fx),'points',n,'file KB',round(len(ts)/1024,1))
if len(args)>1:np.savez(args[1],A=A,B=B,F=Fx,NA=NA,C=C)
