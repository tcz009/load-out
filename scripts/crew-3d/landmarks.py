"""Measuring pictures of a raw person, to fill in person.json. blender -b --factory-startup -P landmarks.py -- RAW.glb OUTDIR [HAND_X HAND_Z]   (the middle of the left hand, from the first front picture)
Each picture is square on, with a known centre and height, so a pixel turns straight into model numbers (printed under each name)."""
import bpy, math, sys
from mathutils import Vector
raw, out, *more = sys.argv[sys.argv.index('--') + 1:]; hx, hz = map(float, more[:2]) if len(more) > 1 else (.48, -.13)
def studio(res=(700,900), engine='BLENDER_EEVEE', bg=(.55,.56,.6)):
    s=bpy.context.scene
    try: s.render.engine=engine
    except Exception: s.render.engine='BLENDER_EEVEE_NEXT'
    s.view_settings.view_transform='Standard'
    s.world=s.world or bpy.data.worlds.new('w'); w=s.world; w.use_nodes=True
    b=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); b.inputs[0].default_value=(*bg,1); b.inputs[1].default_value=.9
    for n,(e,rot) in {'key':(2.2,(50,0,35)),'fill':(.8,(60,0,-50)),'rim':(1.2,(60,0,200))}.items():
        l=bpy.data.lights.new(n,'SUN'); l.energy=e; o=bpy.data.objects.new(n,l); o.rotation_euler=[math.radians(a) for a in rot]; s.collection.objects.link(o)
    c=bpy.data.cameras.new('cam'); c.type='ORTHO'; o=bpy.data.objects.new('cam',c); s.collection.objects.link(o); s.camera=o
    s.render.image_settings.file_format='JPEG'; s.render.image_settings.quality=88
    s.render.resolution_x,s.render.resolution_y=res; s.render.resolution_percentage=100
def shot(path,target,yaw,height,pitch=0,res=None,dist=4):
    """yaw 0 = looking at the front (character faces -Y in Blender)."""
    s=bpy.context.scene; c=s.camera; 
    if res: s.render.resolution_x,s.render.resolution_y=res
    y=math.radians(yaw); p=math.radians(pitch); t=Vector(target)
    d=Vector((math.sin(y)*math.cos(p),-math.cos(y)*math.cos(p),math.sin(p)))
    c.location=t+d*dist; c.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    c.data.ortho_scale=height*max(1,s.render.resolution_x/s.render.resolution_y) if s.render.resolution_x>=s.render.resolution_y else height
    s.render.filepath=path; bpy.ops.render.render(write_still=True)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=raw); studio()
for name, at, yaw, tall in (('front', (0, 0, 0), 0, 2.05), ('side', (0, 0, 0), 90, 2.05), ('face', (0, 0, .72), 0, .5), ('face-side', (0, 0, .72), 90, .5), ('hand', (hx, 0, hz), 0, .42), ('hand-side', (hx, 0, hz), 90, .42), ('hand-back', (hx, 0, hz), 180, .42), ('back', (0, 0, 0), 180, 2.05), ('boots', (0, 0, -.85), 0, .4)):
    shot(f'{out}/{name}.jpg', at, yaw, tall, res=(1000, 1000)); k = tall / 1000
    print(name, f'across = {"y" if yaw == 90 else "x"}: ({"500 - px" if yaw == 180 else "px - 500"}) * {k:.5f} + {at[1] if yaw == 90 else at[0]}', f'up = z: (500 - py) * {k:.5f} + {at[2]}')
# from straight above, where arms held out show their bend
for name, at, tall in (('top', (0, 0, 0), 2.05), ('hand-top', (hx, 0, hz), .42)):
    shot(f'{out}/{name}.jpg', at, 0, tall, pitch=89.9, res=(1000, 1000)); k = tall / 1000
    print(name, f'across = x: (px - 500) * {k:.5f} + {at[0]}', f'up = y: (500 - py) * {k:.5f}')
