# Render the actual game GLB. No new geometry or generated art.
import bpy, math, sys
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
variant=sys.argv[sys.argv.index('--')+1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'public/assets/festival-kit/models'/ (variant+'.glb')))
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=40;s.cycles.use_denoising=True;s.render.threads_mode='FIXED';s.render.threads=2
s.world=bpy.data.worlds.new('Studio');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.70,.78,.91,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.55
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
for label,pos,power,color in [('Key',(-4,-6,9),900,(1,.9,.8)),('Fill',(6,-3,7),600,(.78,.87,1)),('Rim',(0,6,8),800,(.9,1,1))]:
 d=bpy.data.lights.new(label,'AREA');d.energy=power;d.shape='DISK';d.size=6;d.color=color;o=bpy.data.objects.new(label,d);bpy.context.collection.objects.link(o);o.location=pos;aim(o,(0,0,.35))
d=bpy.data.lights.new('Sun','SUN');d.energy=1.5;d.angle=math.radians(15);o=bpy.data.objects.new('Sun',d);bpy.context.collection.objects.link(o);o.location=(-6,-8,14);aim(o,(0,0,.35))
cam=bpy.data.cameras.new('Inventory');co=bpy.data.objects.new('Inventory',cam);bpy.context.collection.objects.link(co);co.location=(3.4,-4.4,2.25);aim(co,(0,0,.075));cam.type='ORTHO';cam.ortho_scale=1.75;s.camera=co
s.render.resolution_x=512;s.render.resolution_y=512;s.render.resolution_percentage=100;s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.view_settings.view_transform='AgX'
s.render.filepath=str(root/'public/assets/festival-kit/images'/ (variant+'.png'));bpy.ops.render.render(write_still=True)
