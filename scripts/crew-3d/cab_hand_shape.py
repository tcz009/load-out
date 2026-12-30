"""The driver's hand as a shape: bones, flesh, knuckles, tendons and nails, posed round whatever it holds.

Left hand, metres, wrist at nought: +X to the thumb, +Y to the fingers, +Z out of the back of the hand.
Everything is a distance (minus inside, plus outside), so that one skin can be laid exactly on any pose
and what is held is cut out of the flesh: nothing can ever go through it."""
import numpy as np
V=lambda *a:np.array(a,float)
unit=lambda v:v/np.linalg.norm(v)
def turn(axis,a):
    x,y,z=unit(np.asarray(axis,float));K=np.array([[0,-z,y],[z,0,-x],[-y,x,0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
R=np.radians
# ---- distances
def cone(p,a,b,r1,r2):
    """A bone with flesh: a ball at each end and the straight side between them."""
    ba=b-a;l2=ba@ba;rr=r1-r2;a2=l2-rr*rr;il=1/l2;pa=p-a;y=pa@ba;z=y-l2;q=pa*l2-y[:,None]*ba;x2=np.einsum('ij,ij->i',q,q);y2=y*y*l2;z2=z*z*l2
    k=np.sign(rr)*rr*rr*x2;d=(np.sqrt(x2*a2*il)+y*rr)*il-r1
    c1=np.sign(z)*a2*z2>k;c2=np.sign(y)*a2*y2<k
    return np.where(c1,np.sqrt(x2+z2)*il-r2,np.where(c2,np.sqrt(x2+y2)*il-r1,d))
def egg(p,c,r,M=None):
    q=p-c
    if M is not None:q=q@M
    r=np.asarray(r,float);k0=np.linalg.norm(q/r,axis=1);k1=np.linalg.norm(q/(r*r),axis=1);return k0*(k0-1)/np.maximum(k1,1e-9)
def join(a,b,k):
    h=np.maximum(k-np.abs(a-b),0)/k;return np.minimum(a,b)-h*h*h*k/6
def cut(a,b,k):return -join(-a,-b,k)
# ---- the hand
FINGERS=['index','middle','ring','little']
KNUCKLE=[V(.0300,.0900,.0020),V(.0085,.0945,.0055),V(-.0125,.0900,.0035),V(-.0315,.0795,-.0020)]
LONG=[(.0415,.0255,.0190),(.0455,.0290,.0195),(.0420,.0270,.0195),(.0335,.0205,.0175)]
THICK=[(.0122,.0110,.0102,.0088),(.0125,.0113,.0104,.0090),(.0119,.0108,.0100,.0086),(.0108,.0097,.0091,.0078)]
THUMB_ROOT=V(.0215,.0200,-.0100);THUMB_LONG=(.0440,.0340,.0255);THUMB_THICK=(.0155,.0136,.0128,.0106)
class Pose:
    """Where every joint is. `flex` is three bends for each finger, `spread` its lean to the side, `thumb` its four joints."""
    def __init__(s,flex,spread,thumb,nail_up,held=None,twist=(0,0,0,0)):
        s.held=held;s.j=[];s.f=[]
        for i in range(4):
            at=KNUCKLE[i].copy();js=[at.copy()];fr=[];M=turn((0,0,1),spread[i])@turn((0,1,0),twist[i]);a=0
            for k in range(3):
                a+=flex[i][k];F=M@turn((1,0,0),-a);fr.append(F);at=at+F[:,1]*LONG[i][k];js.append(at.copy())
            s.j.append(np.array(js));s.f.append(fr)
        t=np.array(thumb);s.j.append(t);fr=[]
        for k in range(3):
            y=unit(t[k+1]-t[k]);z=unit(nail_up-y*(nail_up@y));fr.append(np.stack([np.cross(y,z),y,z],1))
        s.f.append(fr)
def finger(p,P,i):
    J=P.j[i];F=P.f[i];r=THUMB_THICK if i==4 else THICK[i];d=None
    if i<4:
        for k in range(3):
            c=cone(p,J[k],J[k+1],r[k],r[k+1]);d=c if d is None else join(d,c,.0035)
            # soft pad under each bone, fuller at the tip
            mid=J[k]*.45+J[k+1]*.55 if k<2 else J[k]*.30+J[k+1]*.70;w=r[k+1]
            d=join(d,egg(p,mid-F[k][:,2]*w*(.30 if k<2 else .22),(w*.98,(J[k+1]-J[k])@F[k][:,1]*(.52 if k<2 else .66),w*.93),F[k]),.0060)
        # knuckles: broad and a little square across the back
        for k,(wide,high) in enumerate([(1.00,.24),(.93,.16)]):
            b=unit(F[k][:,2]+F[k+1][:,2]);y=unit(F[k][:,1]+F[k+1][:,1]);M=np.stack([np.cross(y,b),y,b],1);w=r[k+1];d=join(d,egg(p,J[k+1]+b*w*high,(w*wide,w*.86,w*.84),M),.0060)
    else:
        d=cone(p,J[0],J[1],r[0],r[1]);d=join(d,cone(p,J[1],J[2],r[1],r[2]*.93),.006);d=join(d,cone(p,J[2],J[3],r[2]*.95,r[3]),.004)
        d=join(d,egg(p,J[2]*.38+J[3]*.62-F[2][:,2]*.0020,(.0120,.0185,.0100),F[2]),.005)
        for k,(w,h) in enumerate([(.0125,.0030),(.0108,.0026)]):
            b=unit(F[k][:,2]+F[k+1][:,2]);y=unit(F[k][:,1]+F[k+1][:,1]);M=np.stack([np.cross(y,b),y,b],1);d=join(d,egg(p,J[k+1]+b*h,(w,.0105,.0092),M),.005)
    return d
WRIST=[(V(0,.004,0),V(0,-.03,-.001))]
def palm(p,P):
    d=None
    for i in range(4):
        k=KNUCKLE[i];root=V([.0165,.0060,-.0045,-.0135][i],.012,[.0000,.0025,.0015,-.0020][i]);c=cone(p,root,k-V(0,.004,.0035),.0135,[.0128,.0128,.0122,.0112][i]);d=c if d is None else join(d,c,.010)
    # flesh between the bones, heel of the hand, and the pad at the foot of the fingers
    d=join(d,egg(p,V(-.001,.052,-.0040),(.036,.044,.0135)),.012)
    d=join(d,egg(p,V(-.0240,.036,-.0120),(.0150,.034,.0125),turn((0,0,1),R(8))),.012)
    d=join(d,cone(p,V(.028,.078,-.0085),V(-.030,.068,-.0100),.0085,.0085),.010)
    T=P.j[4];ax=unit(T[1]-T[0]);z=unit(V(0,0,1)-ax*ax[2]);M=np.stack([np.cross(ax,z),ax,z],1);d=join(d,egg(p,T[0]*.52+T[1]*.48-z*.0040,(.0165,.0300,.0145),M),.012)
    # skin from thumb to first finger
    d=join(d,cone(p,T[0]*.45+T[1]*.55,KNUCKLE[0]*.72+V(.018,.020,-.006)*.28,.0085,.0095),.020)
    # knuckle heads, and the sinew that runs back from each
    for i in range(4):
        b=unit(P.f[i][0][:,2]*.55+V(0,0,1));d=join(d,egg(p,KNUCKLE[i]+b*[.0040,.0046,.0040,.0034][i],[(.0088,.0102,.0092),(.0092,.0106,.0096),(.0086,.0100,.0090),(.0078,.0090,.0082)][i]),.0050)
    for i in range(4):
        a=KNUCKLE[i]+V(0,-.008,[.0098,.0100,.0094,.0084][i]);b=V([.0090,.0035,-.0025,-.0090][i],.012,[.0128,.0140,.0132,.0105][i]);d=join(d,cone(p,a-V(0,0,.0009),b-V(0,0,.0012),.0026,.0020),.0075)
    T0=T[0]+V(-.004,-.014,.010);d=join(d,cone(p,T[1]+P.f[4][0][:,2]*.0088,T0,.0022,.0018),.0050)
    return d
# ---- forearm, elbow and upper arm; the elbow is part bent as it stands
FORE=.215;UPPER=.29;BEND=R(62)
ELBOW=V(0,-FORE,0)
UP=unit(turn((1,0,0),-BEND)@V(0,-1,0));SHOULDER=ELBOW+UP*UPPER
def tube(p,a,b,rows,M):
    """Oval that changes along its length: rows of (share, half width, half height, sideways, up)."""
    q=(p-a)@M;L=np.linalg.norm(b-a);s=np.clip(q[:,1]/L,0,1);rows=np.array(rows);x=rows[:,0]
    def at(c):
        i=np.clip(np.searchsorted(x,s)-1,0,len(x)-2);h=x[i+1]-x[i];t=(s-x[i])/h;m=np.gradient(rows[:,c],x);return (2*t**3-3*t**2+1)*rows[i,c]+(t**3-2*t**2+t)*h*m[i]+(-2*t**3+3*t**2)*rows[i+1,c]+(t**3-t**2)*h*m[i+1]
    w,h=at(1),at(2);X=q[:,0]-at(3);Z=q[:,2]-at(4);over=np.maximum(np.maximum(-q[:,1],q[:,1]-L),0)
    k0=np.sqrt((X/w)**2+(Z/h)**2);k1=np.sqrt((X/w**2)**2+(Z/h**2)**2);side=np.where(k0<.05,-np.minimum(w,h),k0*(k0-1)/np.maximum(k1,1e-6))
    return np.where(over>0,np.sqrt(np.maximum(side,0)**2+over**2)+np.minimum(side,0)*0,side)
def arm(p):
    M=np.eye(3);d=tube(p,ELBOW,V(0,.034,0),[(0,.0360,.0345,-.002,-.002),(.11,.0385,.0355,-.002,-.002),(.26,.0390,.0345,-.001,-.002),(.44,.0345,.0300,0,-.001),(.63,.0302,.0247,0,0),(.78,.0285,.0212,0,.0003),(.87,.0262,.0180,0,.0003),(.94,.0200,.0120,0,0),(1,.0080,.0050,0,0)],M)
    # long muscle on the thumb side, bone at the little-finger side of the wrist
    d=join(d,cone(p,V(.022,-.185,.006),V(.014,-.085,.006),.0170,.0115),.022);d=join(d,cone(p,V(-.013,-.180,-.010),V(-.009,-.085,-.007),.0180,.0115),.022)
    d=join(d,egg(p,V(-.0205,-.0135,.0100),(.0082,.0100,.0076)),.0075);d=join(d,cone(p,V(.0235,-.010,-.002),V(.0225,-.028,-.001),.0070,.0070),.010)
    for x in (.0035,-.0045):d=join(d,cone(p,V(x,.004,-.0162),V(x*1.2,-.055,-.0215),.0024,.0022),.0055)
    U=np.stack([V(1,0,0),UP,np.cross(V(1,0,0),UP)],1)
    d2=tube(p,ELBOW,SHOULDER,[(0,.0350,.0350,0,0),(.15,.0375,.0390,0,0),(.4,.0430,.0465,0,0),(.7,.0480,.0510,0,0),(1,.0470,.0480,0,0)],U)
    d=join(d,d2,.030);back=unit(V(0,-1,0)+unit(np.cross(V(1,0,0),UP))*.2);return join(d,egg(p,ELBOW+V(0,-.028,.018),(.0190,.0170,.0170)),.018)
def held(d,p,P,gap=.0003):
    # only the hand: the far side of the wheel runs back under the forearm, which stays whole
    return d if P.held is None else np.where(p[:,1]>-.004,cut(d,gap-P.held(p),.0012),d)
def fields(p,P):
    """One distance for each finger, thumb last: palm, arm and that finger alone."""
    base=join(palm(p,P),arm(p),.024);return np.stack([held(join(base,finger(p,P,i),.0075 if i<4 else .012),p,P) for i in range(5)],1)
def slope(f,p,e=.0004):
    g=np.stack([f(p+np.eye(3)[k]*e)-f(p-np.eye(3)[k]*e) for k in range(3)],1);return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
# ---- what is held
def bar(c,d,r):
    d=unit(d);return lambda p:np.linalg.norm((p-c)-((p-c)@d)[:,None]*d,axis=1)-r
def ring(c,mid,up,r):
    """Wheel rim: c on its line, mid its middle, up its axle."""
    R0=np.linalg.norm(c-mid);up=unit(up)
    def f(p):
        q=p-mid;h=q@up;return np.hypot(np.sqrt(np.maximum(np.einsum('ij,ij->i',q,q)-h*h,0))-R0,h)-r
    return f
def knob(c,up,r,top,low):
    """Upright round knob; c is the point the game holds, `top` and `low` how far it goes above and below that."""
    def f(p):
        q=p-c;h=q@up;x=np.sqrt(np.maximum(np.einsum('ij,ij->i',q,q)-h*h,0))-r;z=np.maximum(h-top,-low-h);return np.minimum(np.maximum(x,z),0)+np.hypot(np.maximum(x,0),np.maximum(z,0))
    return f
def close(P0,held_,spread,most,squash,twist,start=(0,0,0),whole=False):
    """Fingers bend one joint after another until each bone rests on what is held; `whole` minds the bones beyond it too."""
    out=[]
    for i in range(4):
        fl=list(start);
        for k in range(3):
            for a in np.arange(fl[k],most[k][i] if hasattr(most[k],'__len__') else most[k],R(1)):
                t=list(fl);t[k]=a;P=Pose([t]*4,spread,P0,V(0,0,1),twist=twist);J=P.j[i];gap=9
                for b in range(k,3 if whole else k+1):s=np.linspace(.25 if b==0 else .1,1,24)[:,None];pts=J[b]*(1-s)+J[b+1]*s;rr=THICK[i][b]*(1-s[:,0])+THICK[i][b+1]*s[:,0];gap=min(gap,(held_(pts)-rr+squash).min())
                if gap<0 and a>fl[k]:break
                fl[k]=a
        out.append(fl)
    return out
def reach_thumb(tip,ip,mcp):
    """Thumb joints at their right lengths, as near as they go to the places asked for."""
    J=[THUMB_ROOT.copy(),mcp.copy(),ip.copy(),tip.copy()]
    for _ in range(200):
        for k in range(2,-1,-1):J[k]=J[k+1]+unit(J[k]-J[k+1])*THUMB_LONG[k]
        J[0]=THUMB_ROOT.copy()
        for k in range(3):J[k+1]=J[k]+unit(J[k+1]-J[k])*THUMB_LONG[k]
    return J
PHI=R(54);RIM=.0145;WHEEL=.1655;ROLL=R(14)
BAR=V(np.sin(PHI),np.cos(PHI),0);BAR_AT=V(0,.0640,-.0325)
KNOB=.0245;KNOB_AT=V(-.002,.0600,-.0470);TIP=R(18);KNOB_UP=V(0,-np.sin(TIP),np.cos(TIP))
def poses():
    easy=[THUMB_ROOT,THUMB_ROOT+V(.030,.030,-.010),THUMB_ROOT+V(.045,.060,-.016),THUMB_ROOT+V(.052,.085,-.022)];easy=reach_thumb(easy[3],easy[2],easy[1])
    flat=Pose([[R(32),R(42),R(24)]]*4,[R(-9),R(-2),R(5),R(13)],easy,V(.6,-.45,.65))
    side=unit(V(np.cos(PHI),-np.sin(PHI),0));tip=turn(BAR,-ROLL);mid=BAR_AT+tip@side*WHEEL;up=tip@V(0,0,1);rim=ring(BAR_AT,mid,up,RIM)
    def out(s,a,r):
        o=turn(up,-s/WHEEL)@(BAR_AT-mid);return mid+o+unit(-unit(o)*np.cos(a)+up*np.sin(a))*(RIM+r-.0010)
    T=reach_thumb(out(.091,R(26),.0108),out(.067,R(16),.0128),V(.046,.047,-.020))
    sp=[R(-1),R(0),R(1),R(3)];tw=[R(-8),R(-3),R(3),R(8)];w=close(T,rim,sp,[R(88),R(104),R(62)],.0012,tw)
    wheel=Pose(w,sp,T,V(.35,-.75,.62),rim,tw)
    k=knob(KNOB_AT,KNOB_UP,KNOB,.0240,.0440);k2=knob(KNOB_AT,KNOB_UP,KNOB,.0240,.2)
    T=reach_thumb(V(.030,.088,-.057),V(.042,.066,-.044),V(.046,.040,-.028));sp=[R(-6),R(-1),R(4),R(10)];w=close(T,k2,sp,[R(66),R(70),R(40)],.0010,(0,0,0,0),(R(8),R(6),R(4)),True)
    lever=Pose(w,sp,T,V(.85,-.1,.5),k)
    return flat,wheel,lever
