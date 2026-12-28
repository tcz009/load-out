"""The chair stack mover: a two-wheel frame that carries one stack of chairs.
Run: blender -b -t 3 -P scripts/bake-chair-stack-mover.py [-- --pictures DIR]
Original design for the game: no real make, model, badge or logo is copied.

Two arms go in under the seat of the bottom chair. Tip it back and the whole
stack leans on the frame and rides on the two wheels. The script stops if the
mover would cut through a stack standing on it. Keep DOCK and AXLE in step with
MOVER in src/chairs/chair-job.ts.

glTF space: x to the pusher's left, y up, z the way it is pushed. Origin on the
floor under the frame. The two wheels are their own parts, centred on the axle,
so the game can turn them by the ground they cover.
"""
from pathlib import Path
# The chair's own script holds the tools and the chair. Everything above its last part is shared.
TOOLS=(Path(__file__).resolve().parent/'bake-stacking-chair.py').read_text().split("fresh();p=chair()")[0]
exec(TOOLS)
SWATCH={'frame':('c9382b',.25,.42,None),'steel':('c4cad0',.95,.25,None),'grip':('111214',0,.8,None),'tyre':('17181a',0,.9,None),'hub':('e3e6e9',.3,.5,None)}
DOCK=.43;AXLE=(.11,-.10)
# The frame leans forward as much as a stack of these chairs does, so every back touches it.
RAKE=STEP[2]/STEP[1];front=lambda y:DOCK-.31+(y-.82)*RAKE-.017
def wheel(s):
 p=Part();x0,x1=s*.196,s*.238;ring=lambda x,r:[(x,AXLE[0]+r*cos(2*pi*k/28),AXLE[1]+r*s*sin(2*pi*k/28)) for k in range(28)]
 p.rings([ring(x0,.062),ring(x0,.098),ring(x0+s*.007,.110),ring(x1-s*.007,.110),ring(x1,.098),ring(x1,.062)],'tyre');p.rings([ring(x0,.062),ring(x0+s*.006,.055)],'hub',('hub',None));p.rings([ring(x1-s*.006,.055),ring(x1,.062)],'hub',(None,'hub'))
 # Five dark slots in the hub, so it is plain to see when it turns.
 for x in (x0-s*.001,x1+s*.001):
  for k in range(5):
   a=2*pi*k/5;p.pipe([(x,AXLE[0]+r*cos(a),AXLE[1]+r*sin(a)) for r in (.022,.050)],.006,'grip',6)
 return p
def mover():
 p=Part();R=.016
 for s in (1,-1):
  foot,top,turn,bar=(s*.165,.012,front(.012)),(s*.165,1.10,front(1.10)),(s*.165,1.27,-.055),(s*.0,1.27,-.055)
  p.pipe([foot,*bend(foot,top,turn,.09,5),*bend(top,turn,bar,.045,4),bar],R,'frame',9)
  p.pipe([(s*.045,1.27,-.055),(s*.135,1.27,-.055)],.0215,'grip',10)
  p.pipe([(s*.165,.004,front(.012)),(s*.165,.05,front(.05))],.021,'grip',8)
  # The arm that goes in under the seat, turned up at the end so nothing slides off.
  a,b,c=(s*.165,.372,front(.372)),(s*.172,.372,DOCK+.150),(s*.172,.383,DOCK+.176);p.pipe([a,b,c],.0115,'steel',8);p.pipe([(s*.172,.372,DOCK-.02),(s*.172,.372,DOCK+.145)],.0135,'grip',8)
  p.pipe([(s*.165,.13,front(.13)),(s*.172,.360,DOCK-.10)],.009,'steel',6)
  p.pipe([(s*.165,.30,front(.30)),(s*.165,AXLE[0],AXLE[1])],.012,'frame',7)
  p.pipe([(s*.165,.07,front(.07)),(s*.165,AXLE[0],AXLE[1])],.012,'frame',7)
 for y in (.20,.58,.98):p.pipe([(-.165,y,front(y)-.006),(.165,y,front(y)-.006)],.012,'frame',7)
 p.pipe([(-.245,*AXLE),(.245,*AXLE)],.010,'steel',7);return p
fresh();p=mover();c=chair();b=BVHTree.FromPolygons([Vector(v) for v in p.v],p.f);worst=0
for n in range(10):
 hit=b.overlap(BVHTree.FromPolygons([Vector(v)+Vector((0,STEP[1]*n+.004,STEP[2]*n+DOCK)) for v in c.v],c.f))
 if hit:
  for i,j in hit[:10]:print('CROSSES chair',n,p.c[i],[round(sum(p.v[k][a] for k in p.f[i])/len(p.f[i]),3) for a in range(3)],c.c[j])
  sys.exit('The mover cuts through the stack')
 g=min(b.find_nearest(Vector(v)+Vector((0,STEP[1]*n+.004,STEP[2]*n+DOCK)))[3] for v in c.v);worst=max(worst,g)
print('MOVER clear of ten chairs, furthest chair',round(worst*1000,1),'mm off the frame')
mat,uv=swatches('ChairStackMover',SWATCH);body=obj(p,'chair-stack-mover',mat,uv)
for n,s in (('wheel-left',1),('wheel-right',-1)):obj(wheel(s),n,mat,uv,None,(s*.217,*AXLE))
export('seating-chair-stack-mover')
if PICTURES:
 PICTURES.mkdir(parents=True,exist_ok=True);SWATCH.clear();m=bpy.data.objects['chair-stack-mover'];cm=bpy.data.materials.new('c');cm.use_nodes=True;cm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.1,.2,.5,1)
 me=obj(c,'seat',cm,{k:(.5,.5) for k in set(c.c)});pivot=bpy.data.objects.new('pivot',None);bpy.context.collection.objects.link(pivot);pivot.location=(1.3,-AXLE[1],AXLE[0])
 for n in range(8):
  o=me if n==0 else me.copy()
  if n:bpy.context.collection.objects.link(o)
  o.parent=pivot;o.location=(0,-(STEP[2]*n+DOCK-AXLE[1]),STEP[1]*n+.004-AXLE[0])
 for part in (m,bpy.data.objects['wheel-left'],bpy.data.objects['wheel-right']):
  o=part.copy();bpy.context.collection.objects.link(o);o.parent=pivot;o.location=part.location+Vector((0,AXLE[1],-AXLE[0]))
 pivot.rotation_euler[0]=-.46
 picture('stack-mover',[('front',(-1.6,1.3,2.6),(.6,.7,0),44),('side',(4.6,1.0,.1),(1.0,.8,0),40)],(760,760))
