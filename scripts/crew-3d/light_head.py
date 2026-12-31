"""A new head for the lighter figure inside a finished file. The full head is the master: nothing else in the file changes, and that is proved.
blender -b --factory-startup -P light_head.py -- IN.glb OUT.glb [most triangles, 2500]
Surface nobody can see (teeth, inside of the mouth, under the hat) goes first. Then the head is thinned, what is seen of the face is compared with the full head,
and places that look different (lips, brows, lash lines) get more triangles in the next round."""
import bpy, sys, os, json, struct, tempfile, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
src, out, *more = sys.argv[sys.argv.index('--') + 1:]; MOST = int(more[0]) if more else 2500
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
raw = open(src, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; G = json.loads(raw[20:20 + n]); BIN = raw[28 + n:]
view = lambda i: BIN[G['bufferViews'][i].get('byteOffset', 0):][:G['bufferViews'][i]['byteLength']]
def get(i, whole=False):
    a = G['accessors'][i]; t = np.dtype(CT[a['componentType']]); c = NC[a['type']]; b = view(a['bufferView'])[a.get('byteOffset', 0):]; step = G['bufferViews'][a['bufferView']].get('byteStride') or c * t.itemsize
    x = np.frombuffer(b, np.uint8, count=step * (a['count'] - 1) + c * t.itemsize)[np.arange(a['count'])[:, None] * step + np.arange(c * t.itemsize)].copy().view(t).reshape(a['count'], c)
    return x if whole or not a.get('normalized') else x / float(np.iinfo(t).max)
part = lambda end: next(m for m in G['meshes'] if m['name'].endswith(end))
def read(p): return [get(p['attributes'][k]).astype(float) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')] + [get(p['attributes']['JOINTS_0'], True), get(p['attributes']['WEIGHTS_0'])] + [get(p['indices']).reshape(-1, 3).astype(int)]
P, N, UV, J, W, T = read(part('_Head')['primitives'][0]); bones = len(G['skins'][0]['joints']); D = np.zeros((len(P), bones)); np.add.at(D, (np.arange(len(P))[:, None], J), W); names = [G['nodes'][j]['name'] for j in G['skins'][0]['joints']]
kit = next((m for m in G['meshes'] if m['name'].endswith('_Kit')), None); KP, KT = np.zeros((0, 3)), np.zeros((0, 3), int)
if kit: # only what is worn on the head hides the head whatever they do
    p = kit['primitives'][0]; KP = get(p['attributes']['POSITION']).astype(float); KT = get(p['indices']).reshape(-1, 3).astype(int); k = get(p['attributes']['JOINTS_0'], True); w = get(p['attributes']['WEIGHTS_0']); on = (w * (k == names.index('head'))).sum(1) > .9; KT = KT[on[KT].all(1)]
# ---- what can be seen, from all round and a little above and below; three rings more are kept for safety
every = BVHTree.FromPolygons([Vector(v) for v in np.concatenate([P, KP])], np.concatenate([T, KT + len(P)]).tolist()); seen = np.zeros(len(T), bool); mid = P[T].mean(1)
ways = [Vector((np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e))) for e in np.radians((-35, -10, 15, 40, 65)) for a in np.arange(0, 2 * np.pi, np.pi / 8)]
for d in ways:
    for i in np.flatnonzero(~seen):
        if every.ray_cast(Vector(mid[i]) + d * .0006, d)[0] is None: seen[i] = True
at, weld = np.unique(P.round(6), axis=0, return_inverse=True); weld = weld.ravel(); keep = seen.copy()
def wider(k): ring = np.zeros(len(at), bool); ring[weld[T[k]]] = True; return k | ring[weld[T]].any(1)
once = wider(keep); keep = wider(wider(once))
hb = np.array([0., at[:, 1].min(), 0.]); shapes = part('_Head')['extras']['targetNames']; moved = np.zeros(len(P)); mouth = np.zeros(len(P))
def dense(i): # a face shape is stored as only the points that move
    a = G['accessors'][i]; d = np.zeros((a['count'], 3)); s = a['sparse']; t = np.dtype(CT[s['indices']['componentType']]); k = np.frombuffer(view(s['indices']['bufferView'])[s['indices'].get('byteOffset', 0):], t, s['count']); d[k] = np.frombuffer(view(s['values']['bufferView'])[s['values'].get('byteOffset', 0):], np.dtype(CT[a['componentType']]), s['count'] * 3).reshape(-1, 3); return d
for name, tg in zip(shapes, part('_Head')['primitives'][0]['targets']):
    if name in ('blink', 'eyeWide', 'mouthNarrow', 'browUp', 'smile'): d = np.linalg.norm(dense(tg['POSITION']) if 'sparse' in G['accessors'][tg['POSITION']] else get(tg['POSITION']), axis=1); moved = np.maximum(moved, d / max(d.max(), 1e-9)); mouth = d / max(d.max(), 1e-9) if name == 'mouthNarrow' else mouth
face = np.zeros(len(at)); np.maximum.at(face, weld, moved); lips = np.zeros(len(at)); np.maximum.at(lips, weld, mouth) # the face is what the face shapes move
# The lips are two folds that meet, and thinning tears them. The light figure never opens its mouth: what is seen of the lips, and one ring more, stays exactly as it is, and the folds behind go.
at_lips = lambda h: lips[weld[T]].max(1) > h
LIPS = next(h for h in np.arange(.3, 1, .05) if (once & at_lips(h)).sum() <= 0.36 * MOST); keep &= once | ~at_lips(LIPS); still = np.zeros(len(at), bool); still[weld[T[once & at_lips(LIPS)]]] = True; print(f'the lips stay as they are: {(once & at_lips(LIPS)).sum()} triangles, from {LIPS:.2f}')
exact = np.zeros((len(at), 3)); near_ = np.unique(T[seen & at_lips(LIPS)]); np.add.at(exact, weld[near_], N[near_]); exact /= np.maximum(np.linalg.norm(exact, axis=1, keepdims=True), 1e-12)
T2 = weld[T]; good = keep & (T2[:, 0] != T2[:, 1]) & (T2[:, 1] != T2[:, 2]) & (T2[:, 0] != T2[:, 2]); T, T2 = T[good], T2[good]; print('light head: of', len(good), 'triangles', int(seen.sum()), 'can be seen,', len(T), 'kept to thin')
full = BVHTree.FromPolygons([Vector(v) for v in P], T.tolist())
def on_full(q): # the place on the full head nearest to a point: triangle and shares of its corners
    p, _, f, d = full.find_nearest(Vector(q)); a, b, c = P[T[f]]; v0, v1, v2 = b - a, c - a, np.array(p) - a; e00, e01, e11, e20, e21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; q_ = e00 * e11 - e01 * e01 or 1e-18; v = (e11 * e20 - e01 * e21) / q_; w = (e00 * e21 - e01 * e20) / q_; k = np.clip([1 - v - w, v, w], 0, 1); return f, k / k.sum(), d
# ---- the head's own colours
m = G['materials'][part('_Head')['primitives'][0]['material']]; im = G['images'][G['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; tmp = tempfile.NamedTemporaryFile(suffix='.jpg', delete=False); tmp.write(view(im['bufferView'])); tmp.close(); I = bpy.data.images.load(tmp.name); X = np.empty(len(I.pixels), np.float32); I.pixels.foreach_get(X); X = X.reshape(I.size[1], I.size[0], 4)[::-1, :, :3]; os.unlink(tmp.name)
paint = lambda uv: X[np.clip((uv[:, 1] * X.shape[0]).astype(int), 0, X.shape[0] - 1), np.clip((uv[:, 0] * X.shape[1]).astype(int), 0, X.shape[1] - 1)]
me = bpy.data.meshes.new('head'); me.from_pydata(at.tolist(), [], T2.tolist()); me.uv_layers.new(name='uv'); assert len(me.polygons) == len(T2); me.uv_layers[0].data.foreach_set('uv', UV[T].reshape(-1).astype(np.float32))
ob = bpy.data.objects.new('head', me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; g = ob.vertex_groups.new(name='give'); mod = ob.modifiers.new('d', 'DECIMATE'); mod.vertex_group = 'give'; mod.vertex_group_factor = 1.; mod.use_collapse_triangulate = True
e = np.sort(np.concatenate([T2[:, [0, 1]], T2[:, [1, 2]], T2[:, [2, 0]]]), 1); u_, c_ = np.unique(e, axis=0, return_counts=True); rim = np.zeros(len(at), bool); rim[u_[c_ == 1].ravel()] = True; neck = rim & (at[:, 1] < np.quantile(at[:, 1], .06))
neck_top = np.quantile(at[:, 1], .06) + .004; MOST -= 24 + 2 * int((neck[u_[c_ == 1]].all(1)).sum()) # the piece inside the collar comes out of the same allowance
hold = 1e-6 + 2e-5 * np.clip(face * 3, 0, 1); hold[neck] = .02; hold[still] = .5
def thin():
    for i, h in enumerate(hold): g.add([i], float(1 - min(h, .5)), 'REPLACE')
    lo, hi, best = .01, 1., None
    for _ in range(9):
        mod.ratio = (lo + hi) / 2; e_ = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); low = e_.to_mesh(); low.calc_loop_triangles(); k = len(low.loop_triangles)
        if k <= MOST:
            lo = mod.ratio; uv = np.empty(len(low.loops) * 2, np.float32); low.uv_layers[0].data.foreach_get('uv', uv); best = (np.array([v.co[:] for v in low.vertices]), np.array([t.vertices[:] for t in low.loop_triangles]), uv.reshape(-1, 2)[np.array([t.loops[:] for t in low.loop_triangles])].astype(float))
        else: hi = mod.ratio
        e_.to_mesh_clear()
    return best
# What is seen of the face, full head against light: rays 2 mm apart from the front, both sides and a little above. A brow sunk under the skin counts, not only paint that slid.
mid_ = at[face > .12]; mid_ = (mid_.min(0) + mid_.max(0)) / 2; span = np.arange(-.13, .1301, .002); looks = []
for yaw, up in ((0, 0), (40, 0), (-40, 0), (0, 25), (75, 0), (-75, 0)):
    y, u = np.radians((yaw, up)); d = np.array([np.sin(y) * np.cos(u), np.sin(u), np.cos(y) * np.cos(u)]); right = np.array([np.cos(y), 0, -np.sin(y)]); top = np.cross(d, right)
    for i in span:
        for j in span: looks.append((mid_ + d * .4 + right * i + top * j, -d))
def shares(q, a, b, c): v0, v1, v2 = b - a, c - a, q - a; e00, e01, e11, e20, e21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; n_ = e00 * e11 - e01 * e01 or 1e-18; v = (e11 * e20 - e01 * e21) / n_; w = (e00 * e21 - e01 * e20) / n_; return np.array([1 - v - w, v, w])
kd = KDTree(len(at)); [kd.insert(v, i) for i, v in enumerate(at)]; kd.balance()
def round_(V, F): # which way the light skin faces: as the full head there, unless the nearest place is the back of a lip or a lid
    flat = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); own = np.zeros_like(V)
    for k in range(3): np.add.at(own, F[:, k], flat)
    own /= np.maximum(np.linalg.norm(own, axis=1, keepdims=True), 1e-12); got = np.zeros_like(V)
    for i, q in enumerate(V): f, k, _ = on_full(q); got[i] = k @ N[T[f]]
    got /= np.maximum(np.linalg.norm(got, axis=1, keepdims=True), 1e-12); got = np.where((got * own).sum(1, keepdims=True) < .6, own, got)
    d = np.array([kd.find(q)[1:] for q in V]); i = d[:, 0].astype(int); same = (d[:, 1] < 1e-6) & still[i] & (np.linalg.norm(exact[i], axis=1) > .5); return np.where(same[:, None], exact[i], got)
def seen_by(tree, V, F, U, R):
    f = np.full(len(looks), -1); k = np.zeros((len(looks), 3)); far_ = np.zeros(len(looks))
    for i, (o_, d) in enumerate(looks):
        q, _, g_, l = tree.ray_cast(Vector(o_), Vector(d))
        if q is not None: f[i] = g_; far_[i] = l; k[i] = shares(np.array(q), *V[F[g_]])
    r = np.einsum('sk,skx->sx', k, R[F[f]]); return f, far_, paint(np.einsum('sk,skx->sx', k, U[f])), r / np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-9)
f0, l0, c0, n0 = seen_by(full, P, T, UV[T], N); mine = (f0 >= 0) & (face[T2[f0]].max(1) > .12); worth = 1 + 5. * (lips[T2[f0]].max(1) > .4); wrong_, best = None, None
for turn in range(12):
    FP, FT, FU = thin(); f1, l1, c1, n1 = seen_by(BVHTree.FromPolygons([Vector(v) for v in FP], FT.tolist()), FP, FT, FU, round_(FP, FT))
    miss = mine & ((np.abs(c0 - c1).max(1) > .12) | (np.abs(l0 - l1) > .004) | ((n0 * n1).sum(1) < .8) | (f1 < 0)); slid = (miss * worth).sum() / (mine * worth).sum(); print(f'round {turn}: {len(FT)} triangles, {100 * slid:.1f}% of the face looks different, lips {100 * (miss & (worth > 1)).sum() / (worth[mine] > 1).sum():.1f}%')
    if best is None or slid < best[0]: best = (slid, FP, FT, FU)
    grow = np.zeros(len(at), bool); grow[T2[f0[miss]].ravel()] = True
    for i in np.flatnonzero(miss & (f1 >= 0)): grow[T2[on_full(looks[i][0] + looks[i][1] * l1[i])[0]]] = True
    r = np.zeros(len(at), bool); r[T2[grow[T2].any(1)]] = True; hold[r & ~still] = np.minimum(hold[r & ~still] * 3, .02)
slid, FP, FT, FU = best; FW = np.zeros((len(FP), bones)); FN = round_(FP, FT)
for i, q in enumerate(FP): f, k, _ = on_full(q); FW[i] = k @ D[T[f]]
# A little skin goes on down inside the collar from the neck's edge: the light body has its own edge, and without this you see daylight between the two.
e = np.concatenate([np.stack([FT[:, a], FT[:, b], np.arange(len(FT)) * 3 + a, np.arange(len(FT)) * 3 + b], 1) for a, b in ((0, 1), (1, 2), (2, 0))]); _, back, count = np.unique(np.sort(e[:, :2], 1), axis=0, return_inverse=True, return_counts=True); e = e[count[back.ravel()] == 1]; e = e[(FP[e[:, :2], 1] < neck_top).all(1)]
low_ = np.unique(e[:, :2]); axis = FP[low_].mean(0); more_ = np.full(len(FP), -1); more_[low_] = np.arange(len(low_)) + len(FP); inside = (axis - FP[low_]) * [1, 0, 1]; inside /= np.maximum(np.linalg.norm(inside, axis=1, keepdims=True), 1e-9); down = FP[low_] + inside * .004 - [0, .014, 0]; loose = FU.reshape(-1, 2)
FP = np.concatenate([FP, down]); FW = np.concatenate([FW, FW[low_]]); FN = np.concatenate([FN, FN[low_]]); FT = np.concatenate([FT, np.stack([e[:, 1], e[:, 0], more_[e[:, 0]]], 1), np.stack([e[:, 1], more_[e[:, 0]], more_[e[:, 1]]], 1)]); FU = np.concatenate([FU, np.stack([loose[e[:, 3]], loose[e[:, 2]], loose[e[:, 2]]], 1), np.stack([loose[e[:, 3]], loose[e[:, 2]], loose[e[:, 3]]], 1)]); print('inside the collar', 2 * len(e), 'triangles')
FN /= np.maximum(np.linalg.norm(FN, axis=1, keepdims=True), 1e-12); o = np.argsort(-FW, 1)[:, :4]; w = np.take_along_axis(FW, o, 1); b = np.floor(w / w.sum(1, keepdims=True) * 255); b[:, 0] += 255 - b.sum(1); o = np.where(b > 0, o, 0)
uq, inv = np.unique(np.concatenate([FT.reshape(-1, 1), np.round(FU.reshape(-1, 2) * 65535)], 1), axis=0, return_inverse=True); vi = uq[:, 0].astype(int)
# ---- into the file: six blocks of the light head and nothing else
far = part('_Far')['primitives'][1]; assert 'Head' in G['materials'][far['material']]['name']; pad = lambda x: np.concatenate([x, np.zeros((len(x), 1), x.dtype)], 1); new = {}
for k, x in dict(POSITION=FP[vi].astype(np.float32), NORMAL=np.round(FN[vi] * 127).astype(np.int8), TEXCOORD_0=uq[:, 1:].clip(0, 65535).astype(np.uint16), JOINTS_0=o[vi].astype(np.uint8), WEIGHTS_0=b[vi].astype(np.uint8), indices=inv.reshape(-1, 1).astype(np.uint16)).items():
    i = far['indices'] if k == 'indices' else far['attributes'][k]; a = G['accessors'][i]; assert CT[a['componentType']] == x.dtype and not a.get('byteOffset') and sum(q.get('bufferView') == a['bufferView'] for q in G['accessors']) == 1, k
    a['count'] = len(x); new[a['bufferView']] = (pad(x) if G['bufferViews'][a['bufferView']].get('byteStride') and x.shape[1] == 3 and x.dtype == np.int8 else x).tobytes()
    if 'min' in a: a['min'], a['max'] = x.min(0).tolist(), x.max(0).tolist()
blob = b''; old = [view(i) for i in range(len(G['bufferViews']))]
for i, v in enumerate(G['bufferViews']): d = new.get(i, old[i]); v['byteOffset'] = len(blob); v['byteLength'] = len(d); blob += d + b'\0' * (-len(d) % 4)
G['buffers'][0]['byteLength'] = len(blob); js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); open(out, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
print(f'light head done: {len(FT)} triangles, {100 * slid:.1f}% of the face looks different, {os.path.getsize(out)} bytes (was {len(raw)})')
