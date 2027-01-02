"""Turns the made-up surface pictures into small, seamless game textures.
Run: Blender -b -P scripts/make-light-textures.py -- PICTURE_FOLDER [--check DIR]
Pictures are our own (asked for by name, no real maker, place or person in them). Every surface gives two files:
its colour, and one that holds the bumps in red and green and the roughness in blue. Vite adds the fingerprint.
"""
import bpy,sys,numpy as np
from pathlib import Path
A=sys.argv[sys.argv.index('--')+1:];IN=Path(A[0]);CHECK=Path(A[A.index('--check')+1]) if '--check' in A else None
OUT=Path(__file__).resolve().parent.parent/'src/render/day-look'
def read(n):
 i=bpy.data.images.load(str(IN/n/'picture.png'));i.colorspace_settings.name='Non-Color';w,h=i.size;a=np.zeros(w*h*4,np.float32);i.pixels.foreach_get(a);return a.reshape(h,w,4).astype(np.float64)
def write(n,a,q=82,where=None):
 h,w=a.shape[:2];alpha=a.shape[2]==4;i=bpy.data.images.new(n,w,h,alpha=alpha);i.colorspace_settings.name='Non-Color'
 if not alpha:a=np.dstack([a,np.ones((h,w))])
 if alpha:i.alpha_mode='CHANNEL_PACKED'
 i.pixels.foreach_set(np.clip(a,0,1).astype(np.float32).ravel());s=bpy.context.scene;s.view_settings.view_transform='Raw';s.render.image_settings.file_format='WEBP';s.render.image_settings.quality=q;s.render.image_settings.color_mode='RGBA' if alpha else 'RGB';f=(where or OUT)/(n+'.webp');i.save(filepath=str(f),quality=q) if False else i.save_render(str(f),scene=s);print('MADE',n,w,h,f.stat().st_size,flush=True)
def blur(a,r):
 """Round the edges, as a repeating surface."""
 F=np.fft.fft2(a,axes=(0,1));y=np.fft.fftfreq(a.shape[0])[:,None];x=np.fft.fftfreq(a.shape[1])[None];g=np.exp(-2*(np.pi*r)**2*(x*x+y*y));return np.real(np.fft.ifft2(F*(g[...,None] if a.ndim==3 else g),axes=(0,1)))
def seamless(a,b=190):
 """The last strip is laid over the first, softly, and cut off: left meets right and top meets bottom."""
 for ax in (0,1):
  a=np.moveaxis(a,ax,0);n=a.shape[0]-b;t=np.linspace(0,1,b);t=(t*t*(3-2*t))[:,None,None];m=a.mean((0,1));k=np.sqrt(t*t+(1-t)**2);o=a[:n].copy();o[:b]=m+((a[:b]-m)*t+(a[n:]-m)*(1-t))/k;a=np.moveaxis(o,0,ax)
 return a
def small(a,n):
 """Down to n by n, averaged, still seamless."""
 F=np.fft.fftshift(np.fft.fft2(a,axes=(0,1)),axes=(0,1));c=a.shape[0]//2;h=n//2;F=F[c-h:c+h,c-h:c+h];w=np.hanning(n*2+1);return np.real(np.fft.ifft2(np.fft.ifftshift(F,axes=(0,1)),axes=(0,1)))*(n/a.shape[0])**2
def seam(a):
 """How big the step over the join is, against an ordinary step inside."""
 return max(np.abs(a[0]-a[-1]).mean()/np.abs(a[1:]-a[:-1]).mean(),np.abs(a[:,0]-a[:,-1]).mean()/np.abs(a[:,1:]-a[:,:-1]).mean())
def bumps(h,k):
 """Slopes of a height, as a normal map laid flat: red along the picture, green up it."""
 dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;n=np.sqrt(dx*dx+dy*dy+1);return -dx/n*.5+.5,-dy/n*.5+.5
def surface(name,src,mean,vivid,k,rough,size=512,q=80,flat=190):
 a=seamless(read(src)[...,:3]);a=a-blur(a,flat)+a.mean((0,1));a=small(a,size);l=a@np.array([.3,.59,.11]);m=a.mean((0,1));a=np.array(mean)+((a-m)*vivid);print('SEAM',name,round(seam(a),2))
 h=l-blur(l,24);h/=h.std();x,y=bumps(blur(h,.6),k);r=np.clip(rough[0]+rough[1]*h,0.05,1);write('light-'+name,a,q);write('light-'+name+'-bumps',np.dstack([x,y,r]),q+4)
 if CHECK:write('check-'+name,np.tile(a,(2,2,1)),85,CHECK)
surface('field','tex-field',(.40,.47,.26),.72,.22,(.88,-.04),flat=34)
surface('tarmac','tex-tarmac',(.475,.475,.465),1.25,.16,(.86,-.05),flat=60)
# Kit: the grain of a painted case panel in red and green, brushed metal in blue.
c=small(seamless(read('tex-case')[...,:3]),512)@np.array([.3,.59,.11]);c=c-blur(c,16);c/=c.std();x,y=bumps(np.clip(c,-2.5,2.5),.16)
m=small(seamless(read('tex-truss')[...,:3]),512)@np.array([.3,.59,.11]);m=m-blur(m,60);m/=m.std();write('light-kit',np.dstack([x,y,.5+.16*np.clip(m,-3,3)]),80)
# Decals: twelve marks, each in its own square. A little colour is drawn out past each edge so that none has a pale rim.
d=read('decals')[::-1];s=d.shape[0]/6;cell=192;sheet=np.zeros((3*cell,4*cell,4))
for i,(r,col) in enumerate([(0,0),(0,1),(0,2),(3,0),(2,0),(2,1),(2,2),(2,3),(2,4),(2,5),(1,4),(1,5)]):
 p=d[int(r*s)+4:int((r+1)*s)-4,int(col*s)+4:int((col+1)*s)-4];n=p.shape[0];g=((np.arange(cell)+.5)*n/cell).astype(int);w=p[...,3:];pre=np.dstack([p[...,:3]*w,w]);pad=blur(pre,6);pre=blur(pre,.45*n/cell);t=pre[g][:,g];u=pad[g][:,g];al=np.clip(t[...,3:],0,1);col3=np.where(al>.02,t[...,:3]/np.maximum(al,.02),u[...,:3]/np.maximum(u[...,3:],1e-4));al[:3]=al[-3:]=0;al[:,:3]=al[:,-3:]=0
 a,b=divmod(i,4);sheet[a*cell:(a+1)*cell,b*cell:(b+1)*cell]=np.dstack([np.clip(col3,0,1),al])
write('light-marks',sheet[::-1],84)
if CHECK:v=sheet[::-1];write('check-marks',v[...,:3]*v[...,3:]+.55*(1-v[...,3:]),85,CHECK)
