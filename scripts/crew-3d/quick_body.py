"""The quick route, first half: bones and weights for a raw model whose own skin and pictures are good enough to keep. See README.md, "The quick route".
blender -b --factory-startup -P quick_body.py -- RAW.glb person.json JOINTS.json JIM.glb OUTDIR
Works in metres: Blender axes, the person faces -Y, their left is +X, soles at 0. person.json heights are metres too."""
import bpy, bmesh, sys, os, json, math, struct, time
sys.dont_write_bytecode = True; here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
raw, cfg, joints, jim, out = sys.argv[sys.argv.index('--') + 1:][:5]; C = json.load(open(cfg)); NAME = C['name']; H = C['height']; os.makedirs(out, exist_ok=True)
T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:6.1f}]', *a, flush=True); ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; bpy.ops.import_scene.gltf(filepath=raw)
hi = next(o for o in bpy.data.objects if o.type == 'MESH'); hi.data.transform(hi.matrix_world); hi.parent = None; hi.matrix_world = Matrix.Identity(4)
for o in list(bpy.data.objects):
    if o is not hi: bpy.data.objects.remove(o)
bm = bmesh.new(); bm.from_mesh(hi.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-6); bmesh.ops.triangulate(bm, faces=bm.faces); lo = min(v.co.z for v in bm.verts); hi_ = max(v.co.z for v in bm.verts)
for v in bm.verts: v.co = (v.co - Vector((0, 0, lo))) * (H / (hi_ - lo))
bm.to_mesh(hi.data); bm.free(); full = len(hi.data.polygons); wrist = json.load(open(joints))['left']['hand']
if C.get('thin', .52) < 1: # fewer triangles in the clothes and arms; hands, head and hair keep theirs
    bpy.context.view_layer.objects.active = hi; hi.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT'); cz = C['cut']['front'][0] - .02
    d_ = hi.data; uv_ = np.empty(len(d_.loops) * 2); d_.uv_layers[0].data.foreach_get('uv', uv_); uv_ = uv_.reshape(-1, 2); vi_ = np.empty(len(d_.loops), int); d_.loops.foreach_get('vertex_index', vi_)
    lo_, hi2 = np.full((len(d_.vertices), 2), 9.), np.full((len(d_.vertices), 2), -9.); np.minimum.at(lo_, vi_, uv_); np.maximum.at(hi2, vi_, uv_); seam_ = (hi2 - lo_).max(1) > 1e-4; log('points on a seam of the picture, left alone:', int(seam_.sum()), 'of', len(seam_)) # joined across a seam, a triangle shows some other part of the picture
    from quick_look import load, pick
    RX_ = load(raw, H)[3]; T_ = uv_.reshape(-1, 3, 2) * [1, -1] + [0, 1]; mix = np.array([[.96, .02, .02], [.02, .96, .02], [.02, .02, .96], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.34, .33, .33]]); q_ = np.einsum('kc,ncd->nkd', mix, T_); c_ = pick(RX_, q_[..., 0].ravel(), q_[..., 1].ravel()).reshape(len(T_), len(mix), 3); sharp = np.zeros(len(d_.vertices), bool); sharp[vi_.reshape(-1, 3)[np.ptp(c_, axis=1).max(1) > C.get('sharp', .22)]] = True; log('points where the paint changes sharply, left alone:', int((sharp & ~seam_).sum())) # the edge of a stripe goes crooked if its triangles are joined
    for v in d_.vertices: v.select = v.co.z < cz and abs(v.co.x) < wrist[0] - .02 and not seam_[v.index] and not sharp[v.index]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='VERT'); bpy.ops.mesh.decimate(ratio=C.get('thin', .52)); bpy.ops.object.mode_set(mode='OBJECT'); bm = bmesh.new(); bm.from_mesh(hi.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(hi.data); bm.free(); log('thinned from', full, 'to', len(hi.data.polygons))
if C.get('knuckles', 1): # one more ring of points round every finger joint, so a closed hand bends round and not in corners
    M_ = json.load(open(joints)); bm = bmesh.new(); bm.from_mesh(hi.data); was_ = len(bm.faces)
    for side, m in (('left', 1), ('right', -1)):
        L_ = {f: [Vector((abs(M_[side][f + k][0]) * m, -M_[side][f + k][2], M_[side][f + k][1])) for k in ('1', '2', '3', '_end')] for f in ('index', 'middle', 'ring', 'pinky', 'thumb')}
        def far_to(q, c): return min((c - (a + (b - a) * max(0, min(1, (c - a).dot(b - a) / max((b - a).length_squared, 1e-9))))).length for a, b in zip(q, q[1:]))
        for f, q in L_.items():
            for i in (1, 2):
                n = (q[i + 1] - q[i - 1]).normalized(); r = (q[i] - q[i - 1]).length * .6; fs = [b for b in bm.faces if abs((b.calc_center_median() - q[i]).dot(n)) < r and (b.calc_center_median() - q[i]).length < 1.5 * r and min(L_, key=lambda o: far_to(L_[o], b.calc_center_median())) == f]
                bmesh.ops.bisect_plane(bm, geom=fs + list({e for b in fs for e in b.edges}) + list({v for b in fs for v in b.verts}), dist=.0012, plane_co=q[i], plane_no=n)
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(hi.data); bm.free(); log('knuckles:', len(hi.data.polygons) - was_, 'triangles more')
me = hi.data; nv = len(me.vertices); P = np.empty(nv * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); x, y, z = P.T; tree = BVHTree.FromObject(hi, bpy.context.evaluated_depsgraph_get()); log('skin', nv, 'points', len(me.polygons), 'triangles')

# ---- joints: arms, hands and legs from quick_joints.py, the rest worked out from them and from the skin
M = json.load(open(joints)); [M['left' if side == 'right' else 'right'].__setitem__(k, v) for side, names in C.get('mirror', {}).items() for k, v in M[side].items() if any(k.startswith(n) for n in names)]; blend = lambda p: Vector((p[0], -p[2], p[1])); J = {k: blend(v) for k, v in M['left'].items()}; JR_ = {**J, **{k: blend(v) for k, v in M['right'].items()}}
for k, v in C.get('joints', {}).items(): J[k] = JR_[k] = blend(v)
def through(h, wide=.05): q = P[(np.abs(z - h) < .02) & (np.abs(x) < wide)]; return q[:, 1].min(), q[:, 1].max()
hipz, shz = J['thigh'].z, J['upper_arm'].z; mid = lambda h, back=.45: (lambda a, b: b - (b - a) * back)(*through(h)); L = shz - hipz
for k, t in (('hips', .065), ('spine', .32), ('chest', .62)): J[k] = Vector((0, mid(hipz + L * t), hipz + L * t))
chin = C['chin']; neck0 = shz + .16 * L if 'neck' not in C else C['neck']; J['neck'] = Vector((0, mid(neck0, .42), neck0)); J['head'] = Vector((0, mid(chin + .035, .36), chin + .035)); J['clavicle'] = Vector((.2 * J['upper_arm'].x, J['upper_arm'].y - .02, shz + .05 * L))
for j, m in ((J, 1), (JR_, -1)):
    b = P[(x * m > 0) & (z < .045 * H)] * [m, 1, 1]; tip = b[:, 1].min(); front = b[b[:, 1] < tip + .05]; f = j['foot']; q = front.mean(0); j['toe_end'] = Vector((q[0], tip + .01, .018)); j['toe'] = f.lerp(j['toe_end'], .62); j['toe'].z = .032
    for k in J: j.setdefault(k, J[k])
ARMS_OUT = False; SOLE = 0.; src = open(f'{here}/build.py').read(); exec(compile(src[src.index('# ---- a skeleton'):src.index('skin_ = low')], 'build.py: skeleton', 'exec')) # the hero crew's own skeleton, word for word
x, y, z = P.T
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm; bpy.ops.object.parent_set(type='ARMATURE_AUTO')

# ---- weights: heat, then what cloth, boots and hair do
G = [v.name for v in hi.vertex_groups]; gi = {k: i for i, k in enumerate(G)}; W = np.zeros((nv, len(G)))
for v in me.vertices:
    for q in v.groups: W[v.index, q.group] = q.weight
empty = W.sum(1) < 1e-6; log('no heat on', int(empty.sum()))
if empty.mean() > .05: raise SystemExit('bone heat found no way through the skin')
from mathutils.kdtree import KDTree
kd = KDTree(nv); [kd.insert(P[i], int(i)) for i in np.nonzero(~empty)[0]]; kd.balance()
for i in np.nonzero(empty)[0]: W[i] = W[kd.find(P[i])[1]]
W /= W.sum(1, keepdims=True); E = np.array([e.vertices[:] for e in me.edges])
def give(mask, what):
    m = np.asarray(mask, float)[:, None]; t = np.zeros((nv, len(G)))
    for k, s in what.items(): t[:, gi[k]] = s
    W[:] = W * (1 - m) + t / np.maximum(t.sum(1, keepdims=True), 1e-9) * m
def soften(mask, times, k=.5):
    for _ in range(times): s = np.zeros_like(W); np.add.at(s, E[:, 0], W[E[:, 1]]); np.add.at(s, E[:, 1], W[E[:, 0]]); s /= np.maximum(s.sum(1, keepdims=True), 1e-9); m = (np.asarray(mask, float) * k)[:, None]; W[:] = W * (1 - m) + s * m
legs = [i for i, k in enumerate(G) if k.startswith(('thigh', 'shin'))]; arms = [i for i, k in enumerate(G) if k[:-2].rstrip('123') in ('upper_arm', 'forearm', 'forearm_twist', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')]
out_ = np.interp(z, [J['hand'].z, J['forearm'].z, shz], [J['hand'].x, J['forearm'].x, J['upper_arm'].x]); trunk = np.abs(x) < np.minimum(out_ - .06, C.get('trunk', 9))
hem = C['hem']; body = (z > hem) & (z < shz) & trunk; h0 = hem - .03 * ss(0, .05, y); hang = ss(h0 - .035, h0, z) * (z < shz) * trunk * (1 - C.get('hemFollow', .75) * ss(.03, -.05, y) * (z < hem + .01)); W[:, gi['hips']] += W[:, legs].sum(1) * hang; W[:, legs] *= (1 - hang)[:, None] # a vest or jacket hangs from the waist, not from a leg
k = C.get('hemFollow', .75) * body * (1 - ss(hem, hem + .17, z)) * ss(.03, -.05, y); a = ss(-.05, .05, x); W *= (1 - k)[:, None]; W[:, gi['thigh.L']] += k * a; W[:, gi['thigh.R']] += k * (1 - a) # and its front is pushed up by the thighs in a squat
soften((np.abs(z - hem) < .035) * trunk * 1., 3) # vest and trousers are one skin here: a jump at the hem would draw its edge out into a ragged patch
lower = trunk & (z < J['chest'].z); W[:, gi['chest']] += W[:, arms].sum(1) * lower; W[np.ix_(lower, arms)] = 0 # nothing below the chest swings with the arms
near = np.abs(x) < C.get('neckWide', .13); c0 = C['collar']; t = ss(chin - .045, chin + .03, z + .03 * ss(0, -.07, y - J['neck'].y)); n = ss(c0 - .01, c0 + .045, z); give(near & (z > c0 - .02), {'chest': 1 - n, 'neck': n * (1 - t), 'head': n * t}); give((z > chin + .04) & (np.abs(x) < .35), {'head': 1})
like_ = lambda b: np.all((np.stack([x * (np.sign(x) if b.get('both') else 1), z, -y], 1) > b['from']) & (np.stack([x * (np.sign(x) if b.get('both') else 1), z, -y], 1) < b['to']), axis=1)
for b in C.get('rigid', []): give(like_(b), {b['bone']: 1}) # places that go with one bone, such as a plait on the chest
if 'locks' in C: # long hair, told by its colour, follows the head at the top and lies on the back and chest below; it never goes with an arm
    from quick_look import load, pick
    h = C['locks']; RP, RT, RU, RX = load(raw, H); c = RP[RT].mean(1); rc = pick(RX, *RU.mean(1).T); is_hair = np.min([np.linalg.norm(rc - np.array(q) / 255, axis=1) for q in h['like']], 0) < h.get('near', .13); hk = KDTree(len(c)); [hk.insert((q[0], -q[2], q[1]), i) for i, q in enumerate(c)]; hk.balance()
    top, low = h['to']; hm = np.array([z[i] > h['above'] and np.mean([is_hair[q[1]] for q in hk.find_n(P[i], 3)]) > .5 for i in range(nv)]); t = ss(low, top, z)
    s_ = {}; [s_.__setitem__(k, W[:, gi[k]].copy()) for k in ('head', 'chest')]; W[hm] = 0; W[hm, gi['head']] = t[hm]; W[hm, gi['chest']] = 1 - t[hm]; log('locks', int(hm.sum()))
for s, m in (('L', 1), ('R', -1)):
    side = x * m > 0; j = J if m > 0 else JR_
    if 'kneePads' in C: p0, p1, front = C['kneePads']; give((side & (z > p0) & (z < p1)) * ss(-front + .02, -front - .005, y), {f'shin.{s}': .7, f'thigh.{s}': .3})
    bt = C['bootTop']; ankle = side & (z < bt + .25); give(ankle * (1 - ss(bt + .15, bt + .22, z)), {f'shin.{s}': 1}); fw = np.array(S(j['toe'] - j['foot'], m)); fw[2] = 0; ln = np.linalg.norm(fw); al = ((P - np.array(S(j['foot'], m))) @ (fw / ln)) / ln; tt = ss(.78, 1.22, al); give(side * (1 - ss(bt - .008, bt + .006, z)), {f'foot.{s}': 1 - tt, f'toe.{s}': tt})
knee = J['shin'].z; soften((np.abs(z - knee) < .2) * 1., 2); soften(((z > shz - .12) & (z < c0) & (np.abs(x) < .32)) * 1., 2)
order = np.argsort(-W, 1); keep = np.zeros_like(W, bool); np.put_along_axis(keep, order[:, :4], True, 1); W[~keep] = 0; W[W < .01] = 0; W /= W.sum(1, keepdims=True)

to = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1); me.calc_loop_triangles(); tri = np.array([t.vertices[:] for t in me.loop_triangles]); tl = np.array([t.loops[:] for t in me.loop_triangles]); uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); bones = {}
for b in arm.data.bones: q = (Z2.to_4x4().inverted() @ b.matrix_local).to_quaternion(); bones[b.name] = dict(parent=b.parent.name if b.parent else None, at=to(np.array(b.head_local)).tolist(), turn=[q.x, q.y, q.z, q.w])
P = to(P); FAN = C.get('fan', {'index': 3, 'middle': 0, 'ring': -3, 'pinky': -6}) # degrees each finger points away from the line of the hand, as the hero crew's do: some raw hands lean all four fingers to one side, and then a fist closes crooked
if FAN:
    for s in '.L', '.R':
        at = lambda q: np.array(bones[q + s]['at']); k1 = {f: at(f + '1') for f in FAN}; y = np.mean([k1['middle'], k1['ring']], 0) - at('hand'); y /= np.linalg.norm(y); a = k1['index'] - k1['pinky']; a -= a @ y * y; a /= np.linalg.norm(a); n = np.cross(y, a); move = np.zeros_like(P); said = []
        for f, want in FAN.items():
            d = at(f + '2') - k1[f]; lean = np.degrees(np.arctan2(d @ a, d @ y)); t = np.radians(np.clip(want - lean, -25, 25)); said.append(round(float(lean))); q = Quaternion(Vector(n), t); R = np.array(q.to_matrix()); w = W[:, [gi[f'{f}{i}{s}'] for i in (1, 2, 3)]].sum(1); move += w[:, None] * ((P - k1[f]) @ R.T + k1[f] - P)
            for i in (1, 2, 3): b = bones[f'{f}{i}{s}']; b['at'] = (R @ (np.array(b['at']) - k1[f]) + k1[f]).tolist(); o = q @ Quaternion((b['turn'][3], *b['turn'][:3])); b['turn'] = [o.x, o.y, o.z, o.w]
        P = P + move; log('fingers leaned', said, 'degrees at', s[1], 'now', list(FAN.values()))
for key, (where, much) in C.get('pads', {}).items(): # "pads": {"middle.R": [0.37, 5]}: flesh on the palm side of a finger's first part taken down so many mm, this far along it, where quick_reach.mts finds it inside a mug
    f, s = key.split('.'); s = '.' + s; at = lambda q: np.array(bones[q + s]['at']); y = (at('middle1') + at('ring1')) / 2 - at('hand'); y /= np.linalg.norm(y); a = at('index1') - at('pinky1'); a -= a @ y * y; a /= np.linalg.norm(a); n = np.cross(y, a); n *= np.sign((at('thumb2') - at('hand')) @ n)
    d = at(f + '2') - at(f + '1'); long = np.linalg.norm(d); d /= long; up = n - n @ d * d; up /= np.linalg.norm(up); q = P - at(f + '1'); t = q @ d / long; h = q @ up; own = W[:, [gi[f'{f}{i}{s}'] for i in (1, 2, 3)]].sum(1); k = np.clip((own - .5) / .3, 0, 1) * np.exp(-((t - where) / .16) ** 2) * np.clip((h - .008) / .009, 0, 1); P = P - (k * much / 1000)[:, None] * up; log('finger pad', key, 'taken down', round(float(k.max() * much), 1), 'mm,', int((k > .05).sum()), 'points')
np.savez(f'{out}/body.npz', P=P, tri=tri, uvl=uv[tl], W=W, groups=np.array(G)); json.dump(bones, open(f'{out}/bones.json', 'w'))
if any(k in C for k in ('hat', 'hoops', 'glasses')): # the crew's clean hard hat, earrings, glasses; person.json gives its place in metres
    from kit import make_kit
    make_kit(C, P, me, W, G, lambda a: a, to, 1., 0., f'{out}/kit.npz', log)
log('done')
