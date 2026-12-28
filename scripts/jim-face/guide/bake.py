# bake.py: run in Blender: thins the cut parts, lays them out and bakes the relief and colour. Works in the folder JIM_GUIDE. Order: prep, gmap, cut, bake, then sculpt.py.
import os,sys;HERE=os.path.dirname(os.path.abspath(__file__));os.chdir(os.environ["JIM_GUIDE"])
import bpy,bmesh,numpy as np,math
D=os.environ['JIM_GUIDE']+'/'
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
z=np.load(D+'parts.npz');want={'hat':1750,'hair':3000,'tash':1500,'ear':620};obs=[]
def mesh(name,v,t):
  m=bpy.data.meshes.new(name);m.from_pydata(v.tolist(),[],t.tolist());m.update();o=bpy.data.objects.new(name,m);sc.collection.objects.link(o);return o
def only(*o):
  bpy.ops.object.select_all(action='DESELECT')
  for q in o:q.select_set(True)
  bpy.context.view_layer.objects.active=o[0]
for k,n in want.items():
  v,t=z[k+'_v'],z[k+'_t'];o=mesh(k,v,t);only(o);md=o.modifiers.new('d','DECIMATE');md.ratio=n/len(t);md.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
  for q in o.data.vertices:
    if k!='ear' and abs(q.co.x)<4e-4:q.co.x=0
  for f in o.data.polygons:f.use_smooth=True
  print(k,len(t),'->',len(o.data.polygons));obs.append(o)
for o in obs:
  only(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(74 if o.name!='hat' else 66),island_margin=0.0,area_weight=.3,correct_aspect=True,scale_to_bounds=False);bpy.ops.uv.average_islands_scale();bpy.ops.object.mode_set(mode='OBJECT')
# one sheet for hat, hair and moustache: the moustache gets the most room for its size, the plain hat the least
def dens(o):
  uv=np.zeros(len(o.data.loops)*2);o.data.uv_layers.active.data.foreach_get('uv',uv);uv=uv.reshape(-1,2);t=np.array([list(p.loop_indices) for p in o.data.polygons]);a=uv[t];ua=np.abs(np.cross(np.c_[a[:,1]-a[:,0],np.zeros(len(a))],np.c_[a[:,2]-a[:,0],np.zeros(len(a))])[:,2]).sum()/2;return uv,math.sqrt(ua/sum(p.area for p in o.data.polygons))
for o,s in zip(obs[:3],(.62,1.0,1.55)):
  uv,d=dens(o);uv*=s/d;o.data.uv_layers.active.data.foreach_set('uv',uv.ravel())
for grp in(obs[:3],obs[3:]):
  only(*grp);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='FRACTION',margin=.003,shape_method='CONCAVE');bpy.ops.object.mode_set(mode='OBJECT')
for o in obs:uv,d=dens(o);print(o.name,'texels per mm',round(d*1024/1000,2))
bpy.ops.import_scene.gltf(filepath=D+'guide.glb');src=[o for o in sc.objects if o not in obs and o.type=='MESH'][0]
# importer turns glTF y-up to z-up; bring the raw glTF axes back, then our scale and place
from mathutils import Matrix
src.parent=None;src.matrix_world=Matrix.Translation((0,1.5234,.0103))@Matrix.Scale(.30,4)@Matrix(((1,0,0,0),(0,0,1,0),(0,-1,0,0),(0,0,0,1)));bpy.context.view_layer.update()
bb=[src.matrix_world@v.co for v in list(src.data.vertices)[::500]];print('guide y',min(b.y for b in bb),max(b.y for b in bb),'z',min(b.z for b in bb),max(b.z for b in bb))
sm=src.data.materials[0];sm.node_tree.nodes;nt=sm.node_tree;bs=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0];ct=bs.inputs['Base Color'].links[0].from_node
sc.render.engine='CYCLES';sc.cycles.samples=4;sc.cycles.device='CPU';sc.render.bake.use_selected_to_active=True;sc.render.bake.cage_extrusion=.0035;sc.render.bake.max_ray_distance=.012;sc.render.bake.margin=12
for tag,grp,S in(('head',obs[:3],1024),('ear',obs[3:],256)):
  img={k:bpy.data.images.new(tag+k,S,S,float_buffer=True) for k in('n','c')}
  for o in grp:
    m=bpy.data.materials.new(o.name);m.use_nodes=True;o.data.materials.clear();o.data.materials.append(m);tn=m.node_tree.nodes.new('ShaderNodeTexImage');m.node_tree.nodes.active=tn;o['t']=1
  for kind in('n','c'):
    if kind=='c':
      em=nt.nodes.new('ShaderNodeEmission');nt.links.new(ct.outputs['Color'],em.inputs['Color']);outn=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'][0];old=outn.inputs['Surface'].links[0].from_socket;nt.links.new(em.outputs[0],outn.inputs['Surface'])
    img[kind].colorspace_settings.name='Non-Color' if kind=='n' else 'Linear Rec.709'
    for i,o in enumerate(grp):
      o.data.materials[0].node_tree.nodes.active.image=img[kind];only(src,o);bpy.context.view_layer.objects.active=o
      bpy.ops.object.bake(type='NORMAL' if kind=='n' else 'EMIT',use_clear=(i==0),normal_space='TANGENT',use_selected_to_active=True,cage_extrusion=.0035,max_ray_distance=.012,margin=0)
    a=np.zeros(S*S*4,np.float32);img[kind].pixels.foreach_get(a);np.save(D+f'bake_{tag}_{kind}.npy',a.reshape(S,S,4)[::-1].astype(np.float16))
    if kind=='c':nt.links.new(old,outn.inputs['Surface'])
out={}
for o in obs:
  me=o.data;t=np.array([list(p.vertices) for p in me.polygons]);l=np.array([list(p.loop_indices) for p in me.polygons]);uv=np.zeros(len(me.loops)*2);me.uv_layers.active.data.foreach_get('uv',uv);uv=uv.reshape(-1,2);uv[:,1]=1-uv[:,1];co=np.array([v.co[:] for v in me.vertices]);no=np.array([v.normal[:] for v in me.vertices])
  k=np.c_[t.ravel(),np.round(uv[l.ravel()]*65536)];u,i,j=np.unique(k,axis=0,return_index=True,return_inverse=True);vi=t.ravel()[i];out[o.name+'_p']=co[vi];out[o.name+'_n']=no[vi];out[o.name+'_u']=uv[l.ravel()][i];out[o.name+'_t']=j.reshape(-1,3);print(o.name,'tris',len(t),'verts',len(vi))
np.savez(D+'fit.npz',**out);print('bake done')
