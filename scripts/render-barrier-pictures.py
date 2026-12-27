"""Inventory pictures for the barrier kit, in the prolight kit's studio.
Run: blender -b -t 3 -P scripts/render-barrier-pictures.py [-- heras_fence]
The Met, PED and Chapter 8 pictures are taken of the models the jobs use; the
models are only read. The Heras panel has no model file, so it is drawn here.
"""
import importlib.util, math, sys, tempfile
from pathlib import Path
spec=importlib.util.spec_from_file_location('prolight',Path(__file__).with_name('bake-prolight-kit.py'))
k=importlib.util.module_from_spec(spec);spec.loader.exec_module(k)
KIT=Path(__file__).resolve().parents[1]/'public/assets/blueprint-kit';k.OUT=KIT
bpy=k.bpy
def studio(size):
 plain(size);c=bpy.context.scene.cycles;c.samples=160;c.use_denoising=True
 r=bpy.context.scene.render;r.image_settings.color_depth='8';r.image_settings.compression=100;r.resolution_x,r.resolution_y=SIZE
plain,k.lighting=k.lighting,studio

def heras():
 galv=k.mat('Galvanised tube','aab4ba',.7,.36);wire=k.mat('Galvanised wire','98a4ab',.65,.42);rubber=k.mat('Recycled rubber','23272b',0,.9);k.M.update(galv=galv,wire=wire,rubber=rubber)
 W,H,y0=3.5,2.0,.10;r=.021;c=.10
 # One bent tube all round, then the mesh, folded twice for stiffness.
 pts=[(-W/2,y0+.02),(-W/2,y0+H-c)]+[(-W/2+c-c*math.cos(a),y0+H-c+c*math.sin(a)) for a in (.39,.79,1.18)]+[(-W/2+c,y0+H),(W/2-c,y0+H)]+[(W/2-c+c*math.sin(a),y0+H-c+c*math.cos(a)) for a in (.39,.79,1.18)]+[(W/2,y0+H-c),(W/2,y0+.02)]
 for a,b in zip(pts,pts[1:]):k.rod('Frame',(*a,0),(*b,0),r,'galv',14)
 k.rod('Bottom tube',(-W/2,y0+.16,0),(W/2,y0+.16,0),r*.85,'galv',14)
 lo,hi=y0+.16,y0+H;folds=(lo+.38,hi-.38);bulge=lambda y:max(0,1-min(abs(y-f) for f in folds)/.07)*.045
 for i in range(1,70):
  x=-W/2+i*W/70;line=[lo]+[v for f in folds for v in (f-.07,f,f+.07)]+[hi]
  for a,b in zip(line,line[1:]):k.rod('Upright wire',(x,a,bulge(a)),(x,b,bulge(b)),.0042,'wire',5)
 for y in [lo+.19,*folds,lo+.66,lo+.92,lo+1.18,hi-.17]:k.rod('Cross wire',(-W/2,y,bulge(y)),(W/2,y,bulge(y)),.0045,'wire',5)
 for x in (-W/2,W/2):
  k.box('Rubber foot',x,.062,0,.24,.124,.70,'rubber',.028)
  for z in (-.22,.22):k.box('Foot step',x,.128,z,.17,.012,.16,'rubber',.004)
  k.ring('Foot socket',x,.128,0,.036,.024,.012,'rubber',(0,1,0),20)

def glb(name):
 def make():
  bpy.ops.import_scene.gltf(filepath=str(KIT/'models'/f'{name}.glb'))
 return make
# The game's picture budget: menu cards 360 x 280, everything else square.
SIZE=(320,320)
SHOTS={'heras_fence':heras,**{n:glb(n) for n in ['review-ped-barrier','review-chapter-8','review-met-barrier','review-ped-stack','review-met-stillage','heras-solid-panel','heras-clip-bag','steelshield-panel-high','steelshield-panel-low','steelshield-pedestrian-gate','steelshield-vehicle-gate','steelshield-transport-stillage']}}
for name,make in SHOTS.items():
 if '--' in sys.argv and sys.argv[-1] not in (name,'all'):continue
 SIZE=(360,280) if name.startswith('steelshield') else (320,320)
 k.reset();make();objs=[o for o in bpy.context.scene.objects if o.type=='MESH'];mins,maxs=k.bounds(objs)
 print('PICTURE',name,[round(b-a,2) for a,b in zip(mins,maxs)],flush=True);k.render(name,objs,mins,maxs)
