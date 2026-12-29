"""The guard dog, raw model to game file: light mesh, baked pictures, bones, eyelids.
blender -b --factory-startup -P dog.py -- RAW.glb WORKDIR OUT.glb
Blender space, metres before SCALE, ground at 0, nose along -Y. Every bone is saved standing straight up, so in the game all rests are
no turn at all and src/render/guard-dog.ts can work in plain angles."""
import bpy, sys, os, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
raw, work, out = sys.argv[sys.argv.index('--') + 1:][:3]; os.makedirs(work, exist_ok=True)
SCALE, TRIS, SIZE = .7, 13000, 1024
L = lambda x, y, z: (x, y, z)
BONES = {  # name: (joint, end, parent). Left side only (+x is the dog's left); the right is mirrored.
  'hips': (L(0, .20, .66), L(0, .02, .67), None), 'belly': (L(0, .02, .67), L(0, -.25, .66), 'hips'), 'chest': (L(0, -.25, .66), L(0, -.50, .70), 'belly'),
  'neck': (L(0, -.50, .72), L(0, -.60, .93), 'chest'), 'head': (L(0, -.60, .95), L(0, -.90, .95), 'neck'),
  'tail1': (L(0, .35, .70), L(0, .45, .53), 'hips'), 'tail2': (L(0, .45, .53), L(0, .54, .36), 'tail1'), 'tail3': (L(0, .54, .36), L(0, .70, .24), 'tail2'), 'tail4': (L(0, .70, .24), L(0, .93, .26), 'tail3'),
  'ear.L': (L(.145, -.60, 1.12), L(.16, -.645, 1.30), 'head'),
  'fore.L': (L(.13, -.49, .56), L(.145, -.43, .37), 'chest'), 'arm.L': (L(.145, -.43, .37), L(.15, -.49, .12), 'fore.L'), 'hand.L': (L(.15, -.49, .12), L(.155, -.62, .04), 'arm.L'),
  'thigh.L': (L(.12, .16, .60), L(.14, .07, .37), 'hips'), 'shin.L': (L(.14, .07, .37), L(.145, .31, .215), 'thigh.L'), 'hock.L': (L(.145, .31, .215), L(.15, .265, .075), 'shin.L'), 'foot.L': (L(.15, .265, .075), L(.155, .15, .04), 'hock.L') }
for n in [k for k in BONES if k.endswith('.L')]:
    a, b, p = BONES[n]; BONES[n[:-1] + 'R'] = ((-a[0], *a[1:]), (-b[0], *b[1:]), p[:-1] + 'R' if p.endswith('.L') else p)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=raw); sc = bpy.context.scene
def only(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for x in o: x.select_set(True)
    bpy.context.view_layer.objects.active = o[-1]
hi = next(o for o in sc.objects if o.type == 'MESH'); only(hi); bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply()
hi.data.transform(__import__('mathutils').Matrix.Translation((0, 0, -min(v.co.z for v in hi.data.vertices)))); hi.name = 'raw'
# ---- light mesh
only(hi); bpy.ops.object.duplicate(); lo = bpy.context.object; lo.name = 'dog'
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
g = lo.vertex_groups.new(name='keep')  # the face keeps more of its points than the back does
for v in lo.data.vertices: g.add([v.index], 1. if v.co.y > -.6 or v.co.z < .8 else .35, 'REPLACE')
m = lo.modifiers.new('d', 'DECIMATE'); m.ratio = TRIS / len(lo.data.polygons); m.vertex_group = 'keep'; m.use_symmetry = False; bpy.ops.object.modifier_apply(modifier='d')
lo.vertex_groups.clear(); print('light triangles', len(lo.data.polygons))
bpy.ops.object.shade_smooth(); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
# ---- pictures
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4; sc.render.bake.use_selected_to_active = True; sc.render.bake.cage_extrusion = .02; sc.render.bake.max_ray_distance = .05; sc.render.bake.margin = 6
rm = hi.data.materials[0]; rn = rm.node_tree; bsdf = next(n for n in rn.nodes if n.type == 'BSDF_PRINCIPLED'); tex = next(n for n in rn.nodes if n.type == 'TEX_IMAGE' and 'diffuse' in n.image.name)
lo.data.materials.clear(); lm = bpy.data.materials.new('dog'); lm.use_nodes = True; lo.data.materials.append(lm); nt = lm.node_tree; node = nt.nodes.new('ShaderNodeTexImage'); nt.nodes.active = node
def bake(kind, img):
    node.image = img; only(hi, lo)
    if kind == 'EMIT':
        em = rn.nodes.new('ShaderNodeEmission'); o = next(n for n in rn.nodes if n.type == 'OUTPUT_MATERIAL'); rn.links.new(tex.outputs[0], em.inputs[0]); rn.links.new(em.outputs[0], o.inputs[0]); bpy.ops.object.bake(type='EMIT'); rn.links.new(bsdf.outputs[0], o.inputs[0])
    else: bpy.ops.object.bake(type=kind)
colour = bpy.data.images.new('dog_colour', SIZE, SIZE); normal = bpy.data.images.new('dog_normal', SIZE, SIZE); normal.colorspace_settings.name = 'Non-Color'
bake('EMIT', colour); bake('NORMAL', normal)
# ---- the drawing's colours: warm tan coat, true black, hi-vis yellow
p = np.array(colour.pixels[:], np.float32).reshape(-1, 4); c = p[:, :3]; mx, mn = c.max(1), c.min(1); sat = (mx - mn) / np.maximum(mx, 1e-4); r, gr, b = c.T
smooth = lambda x, a, z: np.clip((x - a) / (z - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (z - a), 0, 1))
hiv = smooth(gr - np.maximum(r * .98, b * 1.6), 0, .06) * smooth(mx, .2, .35); tan = smooth(r - gr, .04, .12) * smooth(sat, .2, .38) * (1 - hiv)
pale = smooth(mx, .16, .5)
want = np.stack([np.clip(r * 1.2 + .03, 0, 1), gr * 1.08, b * .72], 1); c[:] = c + (want - c) * (tan * pale)[:, None]
lum = mx[:, None]; c[:] = c + (np.stack([np.clip(mx * 1.14, 0, 1), np.clip(mx * 1.18, 0, 1), mx * .06], 1) - c) * (hiv * .85)[:, None]
dark = (1 - smooth(mx, .1, .34)) * (1 - hiv); grey = np.repeat(c.mean(1)[:, None], 3, 1) * np.array([1.04, .99, .95]) * .8; c[:] = c + (grey - c) * (dark * .7)[:, None]
colour.pixels[:] = p.reshape(-1); colour.update()
# ---- bones and weights: worked out on a closed copy, where every part is one skin, then passed over
def armature(name, straight):
    a = bpy.data.objects.new(name, bpy.data.armatures.new(name)); sc.collection.objects.link(a); only(a); bpy.ops.object.mode_set(mode='EDIT')
    for n, (j, e, q) in BONES.items():
        x = a.data.edit_bones.new(n); x.head = j; x.tail = Vector(j) + Vector((0, 0, .05)) if straight else e; x.roll = 0
        if q: x.parent = a.data.edit_bones[q]
    bpy.ops.object.mode_set(mode='OBJECT'); return a
only(lo); bpy.ops.object.duplicate(); px = bpy.context.object; px.name = 'proxy'; px.data.materials.clear(); m = px.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .014; bpy.ops.object.modifier_apply(modifier='r')
arm = armature('try', False); only(px, arm); bpy.ops.object.parent_set(type='ARMATURE_AUTO')
names = list(BONES); from mathutils.kdtree import KDTree
kd = KDTree(len(px.data.vertices)); W = np.zeros((len(px.data.vertices), len(names)), np.float32)
for v in px.data.vertices:
    kd.insert(v.co, v.index)
    for q in v.groups: W[v.index, names.index(px.vertex_groups[q.group].name)] = q.weight
kd.balance(); print('weights missing', int((W.sum(1) < .01).sum()), 'of', len(W))
idx = {n: i for i, n in enumerate(names)}; V = np.array([v.co[:] for v in lo.data.vertices]); LW = np.zeros((len(V), len(names)), np.float32)
for i, v in enumerate(V):
    near = kd.find_n(v, 6); t = 0
    for _, j, d in near: k = 1 / (d + .004) ** 2; LW[i] += W[j] * k; t += k
    LW[i] /= t
def give(mask, f, t):  # part of one bone's hold handed to another
    k = LW[:, idx[f]] * mask; LW[:, idx[f]] -= k; LW[:, idx[t]] += k
x, y, z = V.T; S = lambda v, a, b: smooth(v, a, b)
for s, sg in (('L', 1), ('R', -1)):
    give(S(z, .47, .60), f'fore.{s}', 'chest')                      # the harness stays on the chest, not the leg
    for n in ('fore', 'arm', 'hand', 'thigh', 'shin', 'hock', 'foot'): give((x * sg < -.01).astype(np.float32), f'{n}.{s}', 'chest' if n in ('fore', 'arm', 'hand') else 'hips')
    give(S(-(z), -1.10, -1.06), f'ear.{s}', 'head')
strap = (y > -.34) & (y < -.21)
for n in ('hips', 'belly', 'fore.L', 'fore.R', 'arm.L', 'arm.R', 'thigh.L', 'thigh.R'): give(strap.astype(np.float32) * .9, n, 'chest')
face = S(-y, .60, .70) * S(z, .80, .86); give(face, 'neck', 'head')
LW[:, idx['head']] += (LW.sum(1) < 1e-4); LW /= LW.sum(1, keepdims=True); order = np.argsort(-LW, 1)[:, 4:]; np.put_along_axis(LW, order, 0, 1); LW /= LW.sum(1, keepdims=True)
bpy.data.objects.remove(px); bpy.data.objects.remove(arm)
# ---- eyelids: folded away under the brow, drawn down over the eye by the shape key "blink"
bvh = BVHTree.FromObject(hi, bpy.context.evaluated_depsgraph_get()); EYE = dict(x=.0815, z=1.036, w=.036, up=.027, down=.026, tilt=.12); A, B2 = 9, 5; pts, shut, faces = [], [], []
for sg in (1, -1):
    base = len(pts); grid = []
    for j in range(B2):
        for i in range(A):
            u = i / (A - 1) * 2 - 1; arc = math.sqrt(max(0, 1 - u * u)); top, bot = EYE['up'] * arc, -EYE['down'] * arc; h = top + (bot - top) * j / (B2 - 1)
            def on(h, lift):
                X = EYE['x'] + u * EYE['w']; Z = EYE['z'] + h + u * EYE['w'] * EYE['tilt']; hit = bvh.ray_cast(Vector((X * sg, -2, Z)), Vector((0, 1, 0)))[0]; return Vector((X * sg, hit.y - lift, Z))
            pts.append(on(top + .001 * j / B2, -.004)); shut.append(on(h, .0035 + .004 * arc * math.sin(math.pi * j / (B2 - 1))))
    for j in range(B2 - 1):
        for i in range(A - 1):
            a = base + j * A + i; q = (a, a + A, a + A + 1, a + 1); faces.append(q if sg > 0 else q[::-1])
n0 = len(lo.data.vertices); lid = bpy.data.meshes.new('lids'); lid.from_pydata(pts, [], faces); lido = bpy.data.objects.new('lids', lid); sc.collection.objects.link(lido); lid.uv_layers.new(name=lo.data.uv_layers[0].name)
# the lids are painted with one spot of the coat, taken from just over the eye
co = np.array([v.co[:] for v in lo.data.vertices]); spot = int(np.argmin(np.linalg.norm(co - np.array([.085, -.77, 1.078]), axis=1))); uv = next(lo.data.uv_layers[0].data[l.index].uv[:] for l in lo.data.loops if l.vertex_index == spot)
for d in lid.uv_layers[0].data: d.uv = uv
lid.materials.append(lm); only(lido, lo); bpy.ops.object.join(); bpy.ops.object.shade_smooth()
lo.shape_key_add(name='Basis'); k = lo.shape_key_add(name='blink')
for i, q in enumerate(shut): k.data[n0 + i].co = q
rig = armature('dog_rig', True); lo.vertex_groups.clear()
for i, n in enumerate(names):
    gp = lo.vertex_groups.new(name=n)
    for v in np.nonzero(LW[:, i] > .002)[0]: gp.add([int(v)], float(LW[v, i]), 'REPLACE')
    if n == 'head': gp.add(list(range(n0, n0 + len(pts))), 1, 'REPLACE')
lo.parent = rig; m = lo.modifiers.new('rig', 'ARMATURE'); m.object = rig
# ---- material and file
nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); s = nt.nodes.new('ShaderNodeBsdfPrincipled'); s.inputs['Roughness'].default_value = .74; nt.links.new(s.outputs[0], o.inputs[0])
ct = nt.nodes.new('ShaderNodeTexImage'); ct.image = colour; nt.links.new(ct.outputs[0], s.inputs['Base Color']); nn = nt.nodes.new('ShaderNodeTexImage'); nn.image = normal; nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = .8; nt.links.new(nn.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], s.inputs['Normal'])
for im in (colour, normal): im.filepath_raw = f'{work}/{im.name}.png'; im.file_format = 'PNG'; im.save(); im.pack()
rig.scale = (SCALE,) * 3; only(rig); 
for ob in (rig, lo): ob.select_set(True)
bpy.context.view_layer.objects.active = rig; bpy.data.objects.remove(hi)
bpy.ops.object.select_all(action='SELECT'); rig.data.transform(__import__('mathutils').Matrix.Scale(SCALE, 4)); lo.data.transform(__import__('mathutils').Matrix.Scale(SCALE, 4), shape_keys=True); rig.scale = (1, 1, 1)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_image_format='JPEG', export_jpeg_quality=86, export_animations=False, export_morph=True, export_morph_normal=False, export_skins=True, export_yup=True, export_def_bones=False)
print('file', os.path.getsize(out), 'verts', len(lo.data.vertices))
