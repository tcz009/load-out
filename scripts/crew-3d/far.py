"""The lighter figure for people in the distance, from the finished skin of build.py: same bones, same pictures, no face shapes.
blender -b --factory-startup -P far.py -- person.json BUILD_DIR"""
import bpy, sys, json, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
cfg, src = sys.argv[sys.argv.index('--') + 1:][:2]; want = json.load(open(cfg))['triangles'].get('far', 4800)
S = np.load(f'{src}/skin.npz'); nv = int(S['nv']); P, tri, uvl, mat = S['P'][:nv].astype(float), S['tri'], S['uvl'], S['mat']
me = bpy.data.meshes.new('far'); me.from_pydata(P.tolist(), [], tri.tolist()); me.uv_layers.new(name='uv'); assert len(me.polygons) == len(tri)
me.uv_layers[0].data.foreach_set('uv', uvl.reshape(-1).astype(np.float32)); me.materials.append(bpy.data.materials.new('body')); me.materials.append(bpy.data.materials.new('head')); me.polygons.foreach_set('material_index', mat.astype(np.int32))
ob = bpy.data.objects.new('far', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
# A touch more is kept in the head than the plain rule would: about a third of the whole. This number is very steep: .97 gives it half.
g = ob.vertex_groups.new(name='give'); head = np.zeros(nv, bool); head[tri[mat == 1].reshape(-1)] = True
for i in range(nv): g.add([i], .995 if head[i] else 1., 'REPLACE')
m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = want / len(tri); m.vertex_group = 'give'; m.vertex_group_factor = 1.0; m.use_collapse_triangulate = True
low = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); low.calc_loop_triangles()
FP = np.array([v.co[:] for v in low.vertices]); FT = np.array([t.vertices[:] for t in low.loop_triangles]); FL = np.array([t.loops[:] for t in low.loop_triangles]); FM = np.array([t.material_index for t in low.loop_triangles])
uv = np.empty(len(low.loops) * 2); low.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)[FL]
# Weights and roundness come from the nearest place on the full skin, so both figures bend and catch the light alike.
fn = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); N = np.zeros_like(P)
for k in range(3): np.add.at(N, tri[:, k], fn)
N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
tree = BVHTree.FromPolygons([Vector(p) for p in P], tri.tolist()); FW = np.zeros((len(FP), S['W'].shape[1])); FN = np.zeros_like(FP); off = 0
for i, p in enumerate(FP):
    at, _, f, d = tree.find_nearest(Vector(p)); a, b, c = P[tri[f]]; off = max(off, d); at = np.array(at)
    v0, v1, v2 = b - a, c - a, at - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; q = d00 * d11 - d01 * d01 or 1e-12; v = (d11 * d20 - d01 * d21) / q; w = (d00 * d21 - d01 * d20) / q; k = np.clip([1 - v - w, v, w], 0, 1); k /= k.sum()
    FW[i] = k @ S['W'][tri[f]]; FN[i] = k @ N[tri[f]]
FN /= np.maximum(np.linalg.norm(FN, axis=1, keepdims=True), 1e-12)
np.savez(f'{src}/far.npz', P=FP, tri=FT, uvl=uv, mat=FM, W=FW, N=FN); print('far figure', len(FT), 'triangles, head', int((FM == 1).sum()), 'furthest off the skin', round(off * 1000, 1), 'mm')
