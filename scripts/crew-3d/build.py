"""One raw, unrigged 3D person to a moving game character. See README.md.
blender -b --factory-startup -P build.py -- RAW.glb person.json JIM.glb OUTDIR
Raw model space: Blender axes, he faces -Y, his left is +X, feet flat. Everything in person.json is in that space."""
import bpy, bmesh, sys, os, json, math, struct, heapq, time
sys.dont_write_bytecode = True; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
raw, cfg, jim, out = sys.argv[sys.argv.index('--') + 1:][:4]
C = json.load(open(cfg)); J = {k: Vector(v) for k, v in C['joints'].items()}; NAME = C['name']; os.makedirs(out, exist_ok=True)
T0 = time.time(); log = lambda *a: print(f'[{time.time() - T0:6.1f}]', *a, flush=True)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
JR_ = {**J, **{k: Vector(v) for k, v in C.get('jointsRight', {}).items()}} # his right side where it differs, still written with +X outwards
ARMS_OUT = abs(J['hand'].z - J['upper_arm'].z) < .15 # arms held straight out, not hanging
FACE = {'x': .088, 'z': [.588, .803], 'top': .80, 'front': -.02, 'ear': [.60, .76, .105, .03], 'bun': None, **C.get('face', {})}; CHIN = C['chin']
mz = lambda x: float(np.interp(x, *zip(*C['mouth']['z'])))

# ---- the raw person, one closed skin
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=raw)
hi = next(o for o in bpy.data.objects if o.type == 'MESH'); hi.data.transform(hi.matrix_world); hi.parent = None; hi.matrix_world = Matrix.Identity(4)
if C.get('middle'): hi.data.transform(Matrix.Translation((-C['middle'], 0, 0))) # a raw figure can stand a little to one side; everything in person.json is measured after this
for o in list(bpy.data.objects):
    if o is not hi: bpy.data.objects.remove(o)
def reshape(move): q = np.empty(len(hi.data.vertices) * 3); hi.data.vertices.foreach_get('co', q); hi.data.vertices.foreach_set('co', move(q.reshape(-1, 3)).ravel()); hi.data.update()
if 'drop' in C: # loose scraps of floor the model maker left lying about ("drop": boxes from, to)
    bm = bmesh.new(); bm.from_mesh(hi.data); vs = [v for v in bm.verts if any(all(a <= q <= b for a, q, b in zip(d['from'], v.co, d['to'])) for d in C['drop'])]; bmesh.ops.delete(bm, geom=vs, context='VERTS'); bm.to_mesh(hi.data); bm.free(); hi.data.update(); log('scraps dropped', len(vs))
if 'wrists' in C: # forearms as thick as the thigh leave no wrist for a hand to join: drawn in towards the wrist ("thin": how much of the width is left there, "from": where along the forearm it starts, "floor": nothing below this height, so wide boots stay out of it)
    def draw_in(q):
        a, b = np.array(J['forearm']), np.array(J['hand']); L = np.linalg.norm(b - a); d = (b - a) / L; m = np.where(q[:, :1] < 0, -1., 1.) * np.array([[1, 0, 0]]) + np.array([[0, 1, 1]]); p = q * m; al = (p - a) @ d; axis = a + al[:, None] * d
        k = 1 - (1 - C['wrists']['thin']) * ss(C['wrists'].get('from', .3), 1, al / L) * (p[:, 0] > C['wrists'].get('x', .38)) * (np.linalg.norm(p - axis, axis=1) < .2) * (p[:, 2] > C['wrists'].get('floor', -9)); return (axis + (p - axis) * k[:, None]) * m
    reshape(draw_in)
if 'eyeGrow' in C: # eyes opened up on the raw figure itself, so lids, creases and paint all follow: how much wider, and taller above and below. "eyes" in person.json is the size after this, "was" the middle before
    def open_eyes(q):
        gx, up, down = C['eyeGrow']; shift = np.zeros_like(q)
        for e in C['eyes']:
            (cx, cz), hx = e.get('was', e['at']), e['half'][0] / gx; hz = e['half'][1] * 2 / (up + down); d = np.hypot((q[:, 0] - cx) / hx, (q[:, 2] - cz) / hz); w = (1 - ss(1.15, 3.2, d)) * (q[:, 1] < -.03); shift[:, 0] += (q[:, 0] - cx) * (gx - 1) * w; shift[:, 2] += (q[:, 2] - cz) * (np.where(q[:, 2] > cz, up, down) - 1) * w
        return q + shift
    reshape(open_eyes)
if 'nudge' in C: # places on the face moved a little, so a mild raw face takes the drawing's look: each "at" [x, height], "size" how wide and tall, "by" [out, back, up]; both sides alike
    def nudge(q):
        shift = np.zeros_like(q)
        for g in C['nudge']:
            for m in (1, -1): shift += np.array(g['by']) * [m, 1, 1] * (np.exp(-((q[:, 0] - m * g['at'][0]) / g['size'][0]) ** 2 - ((q[:, 2] - g['at'][1]) / g['size'][1]) ** 2) * (q[:, 1] < -.02))[:, None]
        return q + shift
    reshape(nudge)
if 'headFrom3d' in C: # another one's face, reshaped to this one's drawing and sewn in
    from head import graft as face_from
    face_from(hi, C, raw, log)
if 'tidy' in C: # lumps ironed out of the raw face and its broken eye rims made new
    from tidy import tidy
    tidy(hi, C, mz, log)
if 'remodel' in C: # a copy of one person made over into somebody else: other clothes, other hair
    import remodel
    remodel.shape(hi, C, log)
if 'hat' in C: # hair goes in under the hat
    from kit import under_hat
    reshape(lambda q: under_hat(q, C['hat']))
if 'helmet' in C:
    from kit import under_hat
    reshape(lambda q: under_hat(q, {k: C['helmet'][k] for k in ('at', 'half', 'tall', 'tip') if k in C['helmet']}))
if 'handsFrom' in C: # a raw figure with a finger short is given another one's hands, resized, sewn on at the wrist
    from hands import graft
    graft(hi, C['handsFrom'], J, JR_, raw, log)
shaders = [next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED') for m in hi.data.materials]
def picture(sock, bsdf=shaders[0]):
    while True:
        n = bsdf.inputs[sock].links[0].from_node if isinstance(sock, str) else sock
        if n.type == 'TEX_IMAGE': return n.image
        sock = next(i for i in n.inputs if i.links).links[0].from_node
me = hi.data; n = len(me.vertices)
P = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
vc = np.zeros((n, 3), np.float32); lm_ = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', lm_); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', lt); lm_ = np.repeat(lm_, lt)
for k, b in enumerate(shaders):
    im = picture('Base Color', b); W_, H_ = im.size; px = np.empty(W_ * H_ * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(H_, W_, 4)[..., :3]; on = lm_ == k; q = uv[on]
    vc[li[on]] = px[np.clip((q[:, 1] * H_).astype(int), 0, H_ - 1), np.clip((q[:, 0] * W_).astype(int), 0, W_ - 1)]; del px
SOLE = P[:, 2].min(); SCALE = C['height'] / (P[:, 2].max() - SOLE)
wears = lambda c: False
if 'beardOver' in C: # a big beard over a high collar: between "from" and "to" no level line parts head from clothes, so the raw paint does. Hair is grey and neither black nor bright, skin is skin, the rest is cloth
    from mathutils.kdtree import KDTree
    q_ = C['beardOver']; win = np.nonzero((P[:, 2] > q_['from'] - .03) & (P[:, 2] < q_['to'] + .03) & (np.abs(P[:, 0]) < .4))[0]; c_ = vc[win]; top_, low_c = c_.max(1), c_.min(1); hair_ = (top_ - low_c < q_.get('grey', .13)) & (top_ > .24) & (top_ < .64); flesh_ = (c_[:, 0] > .5) & (c_[:, 0] > c_[:, 2] * 1.15) & (c_[:, 2] > c_[:, 0] * .46) & (c_[:, 2] > .3)
    hair_ |= (P[win, 2] > q_.get('face', [.5, -.03])[0]) & (P[win, 1] < q_.get('face', [.5, -.03])[1]) & (np.abs(P[win, 0]) < (q_.get('face', [])[2:] or [9])[0]) # red lips are no shirt
    if 'tee' in q_: hair_ |= (low_c > .55) & (P[win, 2] > q_['tee'][0]) & (np.abs(P[win, 0]) < q_['tee'][1]) & (P[win, 1] < .06) # the neck of a white shirt goes on the head's picture with the skin, so the two pictures meet on plain white
    cl = (~(hair_ | flesh_) | (np.abs(P[win, 0]) > q_.get('wide', .19)) | ((P[win, 1] > .12) & (P[win, 2] < q_.get('nape', .55)))).astype(float); to_ = np.full(n, -1); to_[win] = np.arange(len(win)); e_ = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', e_); e_ = to_[e_.reshape(-1, 2)]; e_ = e_[(e_ >= 0).all(1)]; deg_ = np.bincount(e_.ravel(), minlength=len(win)) + 1
    for _ in range(q_.get('even', 24)): cl = (cl + np.bincount(e_[:, 0], cl[e_[:, 1]], len(win)) + np.bincount(e_[:, 1], cl[e_[:, 0]], len(win))) / deg_
    kc = KDTree(len(win)); [kc.insert(P[i], k) for k, i in enumerate(win)]; kc.balance(); wears = lambda c: bool(q_['from'] < c[2] < q_['to'] and cl[kc.find(c)[1]] > .5); log('cloth among', len(win), 'points', int((cl > .5).sum()))

low = hi.copy(); low.data = hi.data.copy(); scene.collection.objects.link(low); low.name = NAME
bm = bmesh.new(); bm.from_mesh(low.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
def crumbs():
    seen = set(); out = []
    for v in bm.verts:
        if v in seen: continue
        st, pile = [v], [v]; seen.add(v)
        while st:
            for e in st.pop().link_edges:
                for b in e.verts:
                    if b not in seen: seen.add(b); st.append(b); pile.append(b)
        if len(pile) < 200: out += pile
    bmesh.ops.delete(bm, geom=out, context='VERTS')
crumbs()
bm.verts.ensure_lookup_table(); bm.normal_update()
tree = BVHTree.FromBMesh(bm)
front = lambda x, z: tree.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]
# pitted skin is ironed flat before anything is cut
for h in C.get('heal', []):
    c = front(*h['at']); vs = [v for v in bm.verts if (v.co - c).length < h['r']]
    for _ in range(12): bmesh.ops.smooth_vert(bm, verts=vs, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
# a stray strand is cut off at its root and the hole closed, so the skin stays one sound piece
if C.get('trim'):
    odd_before = (sum(e.is_boundary for e in bm.edges), sum(len(e.link_faces) > 2 for e in bm.edges))
    vs = [v for v in bm.verts if any(all(a <= q <= b for a, q, b in zip(t['from'], v.co, t['to'])) for t in C['trim'])]; bmesh.ops.delete(bm, geom=vs, context='VERTS')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    # points where two rims touch are taken out too, so every hole left has one plain rim; each is closed with a fan to its middle
    for _ in range(20):
        knots = [v for v in bm.verts if sum(e.is_boundary for e in v.link_edges) > 2 or (any(e.is_boundary for e in v.link_edges) and any(len(e.link_faces) > 2 for e in v.link_edges))]
        if not knots: break
        bmesh.ops.delete(bm, geom=knots, context='VERTS'); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    crumbs()
    rim = {e for e in bm.edges if e.is_boundary}; holes = []
    while rim:
        e = rim.pop(); loop_, v = [e.verts[0]], e.verts[1]
        while v is not loop_[0]:
            loop_.append(v); e = next(x for x in v.link_edges if x in rim); rim.discard(e); v = e.other_vert(v)
        holes.append(loop_)
    for h_ in holes:
        m_ = bm.verts.new(sum((v.co for v in h_), Vector()) / len(h_)) if len(h_) > 3 else None
        for i, v in enumerate(h_):
            w = h_[(i + 1) % len(h_)]
            if m_: bm.faces.new((v, w, m_))
        if not m_: bm.faces.new(h_)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table(); bm.verts.index_update(); bm.faces.index_update(); bm.normal_update(); tree = BVHTree.FromBMesh(bm)
    rim = [e for e in bm.edges if e.is_boundary]; log('trimmed', len(vs), 'points, holes', [len(h) for h in holes], 'open', len(rim), 'other odd edges', sum(not e.is_manifold for e in bm.edges) - len(rim), 'before', odd_before)
    if rim: raise SystemExit('the trimmed strand left the skin open')
log('welded', len(bm.verts), 'verts')

# ---- open the mouth along its own crease
xs = np.linspace(C['mouth']['from'], C['mouth']['to'], 48); crease = []
for x in xs:
    zs = np.linspace(mz(x) - .006, mz(x) + .006, 25); ys = np.array([front(x, z).y for z in zs]); base = np.interp(zs, zs[[0, -1]], ys[[0, -1]])
    crease.append(zs[int((ys - base).argmax())])
crease = np.convolve(np.pad(crease, 4, 'edge'), np.hanning(11)[1:-1] / np.hanning(11).sum(), 'valid')
curve = [front(x, z) for x, z in zip(xs, crease)]; MX, MZ = xs, crease
line = lambda x: np.interp(x, MX, MZ)
near = lambda c: min((v for v in bm.verts if (v.co - c).length < .008), key=lambda v: (v.co - c).length)
def off(p): return min((p - c).length for c in curve)
def path(a, b):
    done = {}; heap = [(0, a.index, None)]
    while heap:
        d, i, frm = heapq.heappop(heap)
        if i in done: continue
        done[i] = frm
        if i == b.index: break
        for e in bm.verts[i].link_edges:
            o = e.other_vert(bm.verts[i])
            if o.index not in done and abs(o.co.z - line(o.co.x)) < .012 and o.co.y < 0: heapq.heappush(heap, (d + e.calc_length() * (1 + 400 * off(o.co)), o.index, i))
    r = [b.index]
    while done[r[-1]] is not None: r.append(done[r[-1]])
    return [bm.verts[i] for i in reversed(r)]
way = path(near(curve[0]), near(curve[-1]))
for v in way[1:-1]:
    t = min(curve, key=lambda c: (v.co - c).length); v.co = v.co.lerp(Vector((v.co.x, front(v.co.x, float(line(v.co.x))).y, float(line(v.co.x)))), .9)
edges = [e for a, b in zip(way, way[1:]) for e in a.link_edges if e.other_vert(a) is b]
bmesh.ops.split_edges(bm, edges=edges)
log('mouth cut', len(way), 'steps')

# ---- fewer triangles: most kept where people look
bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
bun = lambda c: FACE['bun'] is not None and abs(c.x) < .3 and c.y > FACE['bun'][0] and c.z > FACE['bun'][1] # hair tied low at the back belongs to the head though it hangs below the chin
def region(c):
    if abs(c.x) > J['hand'].x - .012 and c.z > C.get('handsFloor', -9) and (ARMS_OUT or c.z < J['hand'].z + .03): return 'hands'
    if c.z < C['headFrom'] - .02 and not bun(c): return 'body'
    if wears(c): return 'body'
    if 'capped' in C['triangles'] and c.z > C['hat' if 'hat' in C else 'helmet']['at'][2] + .012: return 'capped' # under the hat nobody sees it
    if 'mouth' in C['triangles'] and abs(c.x) < C['mouth']['to'] + .02 and abs(c.z - mz(c.x)) < .022 and c.y < -.06: return 'mouth' # lips that lie flat would lose the detail they open with
    if 'jaw' in C['triangles'] and c.z < .675 and -.12 < c.y < .05 and abs(c.x) < .135: return 'jaw'
    e = FACE['ear']; return 'face' if (c.y < FACE['front'] and c.z < FACE['top']) or (e[0] < c.z < e[1] and abs(c.x) > e[2] and c.y < e[3]) else 'hair'
if C.get('remodel', {}).get('hair', {}).get('seam'): remodel.clean_seam(bm, C['remodel']['hair']['middle'], C['remodel']['hair']['seam'], log)
bm.to_mesh(low.data); bm.free(); low.data.update()
scene.view_layers[0].objects.active = low; bpy.ops.object.select_all(action='DESELECT'); low.select_set(True)
for part in ('body', 'hands', 'hair', 'face') + tuple(k for k in ('capped', 'jaw', 'mouth') if k in C['triangles']):
    bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(low.data); have = 0
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    for f in bm.faces: f.select = region(f.calc_center_median()) == part; have += f.select
    bm.select_flush_mode(); bmesh.update_edit_mesh(low.data)
    bpy.ops.mesh.decimate(ratio=min(1, C['triangles'][part] / have))
    bpy.ops.object.mode_set(mode='OBJECT'); log(part, have, '->', len(low.data.polygons))
bm = bmesh.new(); bm.from_mesh(low.data); log('shortest edge', min(e.calc_length() for e in bm.edges), 'thin faces', sum(f.calc_area() < 1e-8 for f in bm.faces)); bmesh.ops.dissolve_degenerate(bm, dist=C.get('sliver', 1e-5), edges=bm.edges); bmesh.ops.triangulate(bm, faces=bm.faces)
if 'remodel' in C: remodel.comb_light(bm, C['remodel']['hair'], log)
bm.to_mesh(low.data); bm.free()
low.data.materials.clear(); mats = {}
for k in ('Body', 'Head'):
    m = bpy.data.materials.new(f'{NAME}_{k}'); m.use_nodes = True; low.data.materials.append(m); mats[k] = m
for f in low.data.polygons: f.material_index = int((f.center.z > C['headFrom'] and not wears(f.center) and ('remodel' not in C or abs(f.center.x) < .3)) or bun(f.center)); f.use_smooth = True # fingertips held up can be higher than the neck: a remodel's stay off the head's picture, where the hair is painted
if 'collar' in C: # bare neck goes on the head's picture right down to the collar, so the two pictures meet at the edge of the cloth and never across skin
    from mathutils.kdtree import KDTree
    q = C['collar']; hp_ = np.empty(len(hi.data.vertices) * 3, np.float32); hi.data.vertices.foreach_get('co', hp_); hp_ = hp_.reshape(-1, 3); near = np.nonzero((np.abs(hp_[:, 0]) < q['x'] + .02) & (hp_[:, 2] > q['z'] - .02) & (hp_[:, 2] < C['headFrom'] + .02))[0]; kn = KDTree(len(near)); [kn.insert(hp_[i], int(i)) for i in near]; kn.balance()
    bare = lambda c: (lambda a: a[0] > .5 and a[0] > a[2] * 1.3 and a[2] > a[0] * .5 and a[2] > .3)(np.mean([vc[k[1]] for k in kn.find_n(c, 5)], 0)); moved = 0
    for f in low.data.polygons:
        if f.material_index == 0 and f.center.z > q['z'] and abs(f.center.x) < q['x'] and f.center.y < (.064 if f.center.z > .485 and abs(f.center.x) < .08 else .045 if abs(f.center.x) < .06 else .01 if abs(f.center.x) < .067 or f.center.z > .485 else -9) and (bare(f.center) or (f.center.z > .475 and abs(f.center.x) < .085 and f.center.y < .05)): f.material_index = 1; moved += 1
    log('neck down to the collar', moved, 'faces')
    if 'cloth' in q: # and cloth above the line goes on the body's picture: small black patches lying among skin-coloured ones on the head's picture show a skin-coloured line along their edges
        near = np.nonzero((hp_[:, 2] > C['headFrom'] - .02) & (hp_[:, 2] < q['cloth'] + .02))[0]; kn = KDTree(len(near)); [kn.insert(hp_[i], int(i)) for i in near]; kn.balance(); moved = 0
        for f in low.data.polygons:
            if f.material_index == 1 and f.center.z < q['cloth'] and np.mean([vc[k[1]] for k in kn.find_n(f.center, 5)], 0)[0] < .5: f.material_index = 0; moved += 1
        log('cloth to the body', moved, 'faces')

# ---- lay the skin out flat and bake the full detail onto it
while low.data.uv_layers: low.data.uv_layers.remove(low.data.uv_layers[0])
low.data.uv_layers.new(name='UVMap'); STRIP = .06
def charts(ids, count, first, face=None):
    """Group faces into broad patches: near each other and facing much the same way once creases are ignored."""
    idset = {f: k for k, f in enumerate(ids)}; bm.faces.ensure_lookup_table(); F = [bm.faces[i] for i in ids]
    cen = np.array([f.calc_center_median()[:] for f in F]); nrm = np.array([f.normal[:] for f in F]); area = np.array([f.calc_area() for f in F])
    nb = [[idset[g.index] for e in f.edges if not e.is_boundary for g in e.link_faces if g is not f and g.index in idset] for f in F]
    for _ in range(14): nrm = np.array([nrm[i] * .5 + sum((nrm[j] for j in q), np.zeros(3)) for i, q in enumerate(nb)]); nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    size = math.sqrt(area.sum() / count); own0 = np.full(len(F), -1); start = [int(np.argmax([first(c) for c in cen]))]; d = np.linalg.norm(cen - cen[start[0]], axis=1)
    while len(start) < count: i = int((d + .6 * size * (1 - (nrm @ nrm[start].T).max(1))).argmax()); start.append(i); d = np.minimum(d, np.linalg.norm(cen - cen[i], axis=1))
    if face: # the face stays in one piece, so no join runs across it
        st = [start[0]]; own0[start[0]] = 0
        while st:
            for j in nb[st.pop()]:
                if own0[j] < 0 and face(cen[j]): own0[j] = 0; st.append(j)
        start = [start[0]] + [i for i in start[1:] if own0[i] < 0]
    axis = nrm[start].copy()
    for it in range(9):
        own = own0.copy(); heap = [(0., s_, k) for k, s_ in enumerate(start) if own[s_] < 0]; heapq.heapify(heap)
        while heap:
            c, i, k = heapq.heappop(heap)
            if own[i] >= 0: continue
            own[i] = k
            for j in nb[i]:
                if own[j] < 0: turn = 1 - float(nrm[j] @ axis[k]); heapq.heappush(heap, (c + np.linalg.norm(cen[j] - cen[i]) * 1 + size * (.12 * turn + (.8 * (turn - .75) if turn > .75 else 0)), j, k))
        for k in range(len(start)):
            m = np.nonzero(own == k)[0]
            if not len(m): continue
            ax = (nrm[m] * area[m, None]).sum(0); axis[k] = ax / max(np.linalg.norm(ax), 1e-9); mid_ = (cen[m] * area[m, None]).sum(0) / area[m].sum(); start[k] = int(m[np.linalg.norm(cen[m] - mid_, axis=1).argmin()]) if k else start[0]
    # pieces nothing could reach (a loose tuft of hair) are patches of their own
    for i in range(len(F)):
        if own[i] < 0:
            k = own.max() + 1; st = [i]; own[i] = k
            while st:
                for j in nb[st.pop()]:
                    if own[j] < 0: own[j] = k; st.append(j)
    return own
bpy.ops.object.mode_set(mode='EDIT'); bm = bmesh.from_edit_mesh(low.data); bm.faces.ensure_lookup_table(); mark = {}
for k, count in ((0, C.get('patches', {}).get('body', 60)), (1, C.get('patches', {}).get('head', 44))):
    ids = [f.index for f in bm.faces if f.material_index == k]; own = charts(ids, count, (lambda c: -c[1] - 9 * abs(c[2] - FACE.get('mid', .70)) - 9 * abs(c[0])) if k else (lambda c: c[2]), (lambda c: c[1] < -.035 and abs(c[0]) < FACE['x'] and FACE['z'][0] < c[2] < FACE['z'][1]) if k else None); mark.update({f: (k, int(o)) for f, o in zip(ids, own)}); log('patches', k, int(own.max()) + 1)
for e in bm.edges: e.seam = len({mark[f.index] for f in e.link_faces}) > 1
for k in (0, 1):
    bpy.ops.mesh.reveal(); bm = bmesh.from_edit_mesh(low.data) # the other sheet is hidden, or it would be laid out again on top
    for f in bm.faces: f.select_set(f.material_index == k)
    bmesh.update_edit_mesh(low.data); bpy.ops.mesh.hide(unselected=True)
    bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.002); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale()
    if 'sliver' in C: # a patch of next to no size on the body is blown up to fill the picture by that: brought back to what its size asks for
        bm = bmesh.from_edit_mesh(low.data); ul = bm.loops.layers.uv.active; sets = {}
        seen = set(); at_uv = lambda f: {tuple(round(c, 6) for c in l[ul].uv) for l in f.loops}
        for f in bm.faces: # pieces as they really lie on the picture, not as they were asked for
            if f.material_index != k or f in seen: continue
            seen.add(f); st, pile = [f], [f]
            while st:
                h = st.pop(); mine = at_uv(h)
                for e in h.edges:
                    for g in e.link_faces:
                        if g not in seen and g.material_index == k and len(mine & at_uv(g)) > 1: seen.add(g); st.append(g); pile.append(g)
            sets[f.index] = pile
        big = {o: (sum(f.calc_area() for f in fs), sum(abs((f.loops[1][ul].uv - f.loops[0][ul].uv).cross(f.loops[2][ul].uv - f.loops[0][ul].uv)) / 2 for f in fs)) for o, fs in sets.items()}; usual = float(np.median([b / max(a, 1e-12) for a, b in big.values()]))
        for o, fs in sets.items():
            a, b = big[o]
            if b > usual * a * 3:
                mid_uv = sum((l[ul].uv for f in fs for l in f.loops), fs[0].loops[0][ul].uv * 0) / (3 * len(fs)); q = math.sqrt(max(usual * a, 1e-12) / b); log('patch', o, 'of', len(fs), 'faces brought down to', round(q, 5))
                for f in fs:
                    for l in f.loops: l[ul].uv = mid_uv + (l[ul].uv - mid_uv) * q
        bmesh.update_edit_mesh(low.data)
    if k: # the face gets more of the picture than its size asks for
        bm = bmesh.from_edit_mesh(low.data); ul = bm.loops.layers.uv.active
        for f in bm.faces:
            if f.material_index == 1 and mark[f.index][1] == 0:
                for l in f.loops: l[ul].uv *= 1.6
        bmesh.update_edit_mesh(low.data)
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='ADD', margin=.004, shape_method='CONCAVE')
bpy.ops.mesh.reveal()
bm = bmesh.from_edit_mesh(low.data); ul = bm.loops.layers.uv.active; flat = [0, 0]
for f in bm.faces:
    q = [l[ul].uv for l in f.loops]; flat[f.material_index] += abs((q[1] - q[0]).cross(q[2] - q[0])) / 2
    if f.material_index == 1:
        for l in f.loops: l[ul].uv.y = STRIP + l[ul].uv.y * (1 - STRIP)
bmesh.update_edit_mesh(low.data); bpy.ops.object.mode_set(mode='OBJECT'); log('laid out, share of each picture used', [round(x, 2) for x in flat])
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 1
trees = [m.node_tree for m in hi.data.materials]; emits = [nt.nodes.new('ShaderNodeEmission') for nt in trees]; surfs = [next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'] for nt in trees]
def tex(kind):
    out = []
    for nt, b in zip(trees, shaders): im = picture(kind, b); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; out.append(t.outputs[0])
    return out
SIZE = 1024; maps = {}
def bake(kind, source=None, samples=1):
    imgs = {}
    for k, m in mats.items():
        im = bpy.data.images.new(f'{k}_{kind}', SIZE, SIZE, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; imgs[k] = im
    scene.cycles.samples = samples
    for i, nt in enumerate(trees):
        for l in list(surfs[i].links): nt.links.remove(l)
        if source is not None: nt.links.new(source[i], emits[i].inputs[0]); nt.links.new(emits[i].outputs[0], surfs[i])
        else: nt.links.new(shaders[i].outputs[0], surfs[i])
    bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active = low
    kw = dict(use_selected_to_active=True, cage_extrusion=.008, max_ray_distance=.03, margin=10)
    bpy.ops.object.bake(type='EMIT' if source is not None else kind, **kw)
    for k, im in imgs.items():
        a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); maps[k, kind] = a.reshape(SIZE, SIZE, 4)[..., :3].copy()
    log('baked', kind)
bake('colour', tex('Base Color')); bake('rough', tex('Roughness')); bake('place', [nt.nodes.new('ShaderNodeNewGeometry').outputs['Position'] for nt in trees]); bake('NORMAL')
if 'tidy' in C: # the raw model's own bump picture still shows its old eyes and wrinkles: the head's skin takes its bumps from the ironed shape alone
    for b in shaders:
        for l in list(b.inputs['Normal'].links): l.id_data.links.remove(l)
    keep_ = {k: maps[k, 'NORMAL'] for k in mats}; bake('NORMAL'); plain = maps['Head', 'NORMAL']; plain_ = {k: maps[k, 'NORMAL'] for k in mats}; maps.update({(k, 'NORMAL'): v for k, v in keep_.items()})
bake('AO', samples=24)
if 'remodel' in C:
    def told(nt): t = nt.nodes.new('ShaderNodeAttribute'); t.attribute_name = 'remodel'; return t.outputs['Color']
    bake('told', [told(nt) for nt in trees])

# ---- whole areas brought to the approved picture's colour, keeping their own light and dark: skin, hair and so on (person.json "recolour")
# each: `like` a colour of the raw model, `to` the wanted one (both as seen in a picture, 0 to 255), `near` how far around `like` still counts: colour, how much darker, how much brighter, `keep` how much of the light and dark stays,
# and `where` one or more boxes [low corner, high corner] in model space so one colour can mean two things
lin = lambda c: (lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4))(np.asarray(c, float) / 255)
def hue_like(a, like, near): # near in colour but whatever its brightness; dark or grey things have no colour to go by, so they also need the brightness
    la, ll = a @ np.array([.2126, .7152, .0722]), lin(like) @ np.array([.2126, .7152, .0722]); ca, cl = a / np.maximum(a.sum(-1, keepdims=True), 1e-4), lin(like) / lin(like).sum()
    return (1 - ss(near[0] * .7, near[0], np.linalg.norm(ca - cl, axis=-1))) * (lambda d: (1 - ss(near[1] * .7, near[1], -d)) * (1 - ss(near[-1] * .7, near[-1], d)))(np.log(np.maximum(la, 1e-4) / ll))
as_was = {k: np.clip(maps[k, 'colour'], 1e-5, 1) for k in mats} # every rule goes by the raw colours, so one rule never picks up what another has just painted; a later rule wins
for r in C.get('recolour', []):
    share = {}
    for k in mats:
        q = maps[k, 'place']; w = hue_like(as_was[k], r['like'], r['near']) if 'near' in r else (np.abs(q).sum(-1) > 1e-6) * 1. # no "near": everything in the boxes, smoothed over
        if 'near' not in r: b_ = np.array(r['where'][0]); maps[k, 'NORMAL'][np.all((q > b_[0]) & (q < b_[1]), axis=-1)] = [.5, .5, 1]
        inside_ = np.any([np.all((q >= np.array(b_[0])) & (q <= np.array(b_[1])), axis=-1) for b_ in r['where']], axis=0) if 'where' in r else 1.
        if 'where' in r: w = w * inside_
        for _ in range(2): w = np.maximum(w, (np.roll(w, 1, 0) + np.roll(w, -1, 0) + np.roll(w, 1, 1) + np.roll(w, -1, 1)) / 4)
        if C.get('recolourTight'): w = w * inside_ # or it runs over onto whatever lies next to it in the picture, which can be the other end of the body: skin-coloured hairlines on dark cloth
        share[k] = w
    all_ = np.concatenate([as_was[k][share[k] > .8] for k in mats])
    if len(all_) < 50: raise SystemExit(f"recolour {r['like']}: nothing on the model looks like that")
    mid_c = np.median(all_, axis=0); want = lin(r['to']); luma = np.array([.2126, .7152, .0722])
    for k in mats:
        a = as_was[k]; tint = (a / mid_c) ** r.get('keep', .8); dim = ((a @ luma) / (mid_c @ luma))[..., None] ** r.get('keep', .8); w = share[k][..., None]
        maps[k, 'colour'][:] = maps[k, 'colour'] * (1 - w) + np.clip(want * (dim * .75 + tint * .25), 0, 1) * w
    log('recoloured', len(all_), 'from', (255 * np.where(mid_c <= .0031308, mid_c * 12.92, 1.055 * mid_c ** (1 / 2.4) - .055)).round().tolist(), 'to', r['to'])

if 'noShine' in C: # shine the raw picture has painted on the skin (a pale temple, pale streaks by the beard), some of it too bright for "recolour" to know as skin: only what is brighter than `above` times the skin's own colour comes down to it, the rest is untouched
    q = C['noShine']; a = maps['Head', 'colour']; luma = np.array([.2126, .7152, .0722]); skin = lin(q['skin']); hue = skin / (skin @ luma); top = q['above'] * (skin @ luma); l = np.maximum(a @ luma, 1e-6); m = hue_like(as_was['Head'], q['like'], q['near']) * ss(*q['from'], maps['Head', 'place'][..., 2])
    if 'wisps' in q: x_, y_, z_ = np.moveaxis(maps['Head', 'place'], -1, 0); loose = (x_ > q['wisps'][0]) * (y_ < .02) * ss(*q['wisps'][1:], z_); m = np.maximum(m, loose); top = top * (1 - .3 * loose) # loose pale hairs over the top of the sideburn go too, whatever their colour
    over_ = np.maximum(l / top, 1); calm = l / over_ ** (1 - q.get('keep', .12)); t = ss(1, 1.6, over_)[..., None]; m = m[..., None]; a[:] = a * (1 - m) + m * (a * (calm / l)[..., None] * (1 - t) + hue * calm[..., None] * t); log('painted shine taken off the skin,', int(((over_ > 1.1) & (m[..., 0] > .5)).sum()), 'dots') # never darker further in than at the edge, or a pale rim shows
if 'remodel' in C: # cloth painted by place, and the raw picture of the head told plainly what is hair and what is skin
    for k in mats: maps[k, 'raw'] = as_was[k]
    remodel.dress(C['remodel'], maps, plain_['Body'], maps['Body', 'told'], 'Body'); as_was['Head'] = np.where(maps['Head', 'told'][..., :1] > .5, .004, np.array([.5, .28, .17]))
if 'deepen' in C: # bright dyed hair comes back washed out: told from skin by how little red it has, then made deeper and richer
    q = C['deepen']; a = as_was['Head']; w = ((1 - ss(q['red'] * .9, q['red'], a[..., 0] / a[..., 2])) * (maps['Head', 'place'][..., 2] > q['above']))[..., None]; c = maps['Head', 'colour'] ** q['gamma']; l_ = (c @ np.array([.2126, .7152, .0722]))[..., None]; maps['Head', 'colour'][:] = maps['Head', 'colour'] * (1 - w) + np.clip(l_ + (c - l_) * q['colour'], 0, 1) * w
if 'fringe' in C: # along the thin edge of a fringe the bake sometimes catches the skin behind it: that edge takes the colour of the hair just beside it, height by height
    from tidy import fringe
    a, q, c = as_was['Head'], maps['Head', 'place'], maps['Head', 'colour']; x_, y_, z_ = q[..., 0], q[..., 1], q[..., 2]; z0, z1 = C['fringe'].get('edge', [.655, .8]); beyond = (x_ > 0) & (y_ < -.03) & fringe(C, x_ - .001, z_, 'paint') & (z_ > z0) & (z_ < z1); blue = a[..., 0] < a[..., 2]
    for h in np.arange(z0, z1, .003):
        on = beyond & (z_ >= h) & (z_ < h + .003) & ~blue; near = beyond & blue & (np.abs(z_ - h) < .012) & ~fringe(C, x_ - .035, z_)
        if on.any() and near.any(): c[on] = np.median(c[near], axis=0)
if 'neckEven' in C: # the neck's patches meet badly, in colour and in bumps: its bare skin takes one even colour, by rule, and lies flat
    b_ = np.array(C['neckEven']['box']); want = lin(C['neckEven']['to'])
    for k in mats:
        q = maps[k, 'place']; on = np.all((q > b_[0]) & (q < b_[1]), axis=-1) & (as_was[k] @ np.array([.2126, .7152, .0722]) > .12); on = on & (as_was[k][..., 0] > as_was[k][..., 2] * 1.15)
        for _ in range(3): on = on | (np.roll(on, 1, 0) | np.roll(on, -1, 0) | np.roll(on, 1, 1) | np.roll(on, -1, 1)) & np.all((q > b_[0]) & (q < b_[1]), axis=-1) & (maps[k, 'colour'].max(-1) > .12)
        maps[k, 'colour'][on] = want; maps[k, 'NORMAL'][on] = [.5, .5, 1]; maps[k, 'AO'][on] = .95; maps[k, 'rough'][on] = .55; log('neck evened', k, int(on.sum()))
for b_ in C.get('bare', []): # skin whose painted spots came back as dents: its bumps come from the ironed shape, not from the raw bump picture
    for k in mats: q = maps[k, 'place']; on = np.all((q > np.array(b_[0])) & (q < np.array(b_[1])), axis=-1) & (as_was[k][..., 0] > as_was[k][..., 2] * 1.3) & (as_was[k][..., 2] > as_was[k][..., 0] * .2); maps[k, 'NORMAL'][on] = plain_[k][on]; maps[k, 'AO'][on] = np.maximum(maps[k, 'AO'][on], .9)
# ---- paint, by where each point of the skin is: colours here are linear
if os.environ.get('GREY'): # shape only: everything one grey, eyes and brows still there to judge a face by
    for k in mats: maps[k, 'colour'][:] = .3; maps[k, 'NORMAL'][:] = [.5, .5, 1]; maps[k, 'rough'][:] = .6
    for k in ('heal', 'clean', 'freckles', 'lips', 'skin'): C.pop(k, None)
col = maps['Head', 'colour']; at = maps['Head', 'place']; nor = maps['Head', 'NORMAL']; rgh = maps['Head', 'rough']; X, Y, Z = at[..., 0], at[..., 1], at[..., 2]; facing = (Y < -.03) & (np.abs(at).sum(-1) > 1e-6)
if 'fringe' in C: from tidy import fringe; facing = facing & ~(fringe(C, X, Z, 'paint') & (as_was['Head'][..., 0] < as_was['Head'][..., 2] * 1.2)) # no face paint on hair that hangs in front
if 'hairOver' in C: # a strand hanging down beside their right eye: outside "edge" [height, x], in front of "y" and proud of the other, open side of the face. No face paint on it, and one hair colour ("to")
    q = C['hairOver']; ez, ex = zip(*q['edge']); near_ = (X < np.interp(Z, ez, ex)) & (X > -.14) & (Z > ez[0]) & (Z < ez[-1]) & (Y < q['y']); gx_, gz_ = np.arange(-.14, 0, .002), np.arange(ez[0], ez[-1] + .002, .002); open_y = np.array([[(front(-a, b) or Vector((0, 9, 0))).y for a in gx_] for b in gz_]); strand = np.zeros(X.shape, bool)
    strand[near_] = Y[near_] < open_y[np.clip(((Z[near_] - ez[0]) / .002).round().astype(int), 0, len(gz_) - 1), np.clip(((X[near_] + .14) / .002).round().astype(int), 0, len(gx_) - 1)] - .003; facing = facing & ~strand
rng = np.random.default_rng(7); skin = lambda x, z, r: np.median(col[facing & (np.hypot(X - x, Z - z) < r)], axis=0)
if 'faceEdge' in C: # her open face as one outline [x, height] seen from the front: inside it is skin whatever the raw paint says, outside it no face paint lands. Hair keeps its raw light and dark in one colour; a headband is repainted clean with round spots
    q = C['faceEdge']; p_ = np.array(q['line']); in_ = np.zeros(X.shape, bool); far_ = np.full(X.shape, 9.); raw_ = as_was['Head']; tall = raw_.max(-1); real = np.abs(at).sum(-1) > 1e-6; luma = np.array([.2126, .7152, .0722])
    for (ax, az), (bx, bz) in zip(p_, np.roll(p_, -1, 0)):
        t_ = np.clip(((X - ax) * (bx - ax) + (Z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1); far_ = np.minimum(far_, np.hypot(X - ax - t_ * (bx - ax), Z - az - t_ * (bz - az))); in_ ^= ((az > Z) != (bz > Z)) & (X < (bx - ax) * (Z - az) / (bz - az + 1e-12) + ax)
    open_ = ss(-.0006, .0006, np.where(in_, far_, -far_)) * facing; ear = np.any([np.all((np.stack([np.abs(X), Y, Z], -1) >= np.array(b_[0])) & (np.stack([np.abs(X), Y, Z], -1) <= np.array(b_[1])), axis=-1) for b_ in q['skin']], axis=0)
    out_ = ((1 - open_) * real * (Z > q['above']) * ~ear * np.where(Z < q['brow'], ((tall < lin(q['dark'])) & ~((Y < q['burn']) & (Z < .65))) | (raw_[..., 0] > raw_[..., 1] * 3) & (Z > .65) | (Y > q['behind']) | (Y > .037) & (np.abs(X) > .13) & (Z < .6), 1))[..., None]; stray = real & (np.abs(X) > .1) & (Y < q['burn']) & (Z < .65) & (Z > q['above']) & (tall < lin(q['dark'])); col[stray] = lin(q['flesh']); hairs = (raw_ @ luma)[..., None]; col[:] = col * (1 - out_) + np.clip(lin(q['hair']) * np.clip(hairs / np.median(hairs[(tall < .06) & (out_[..., 0] > .5)]), *q.get('range', (.45, 3))) ** q.get('keep', .8), 0, 1) * out_; rgh[:] = rgh * (1 - out_) + q.get('gloss', .42) * out_
    if 'band' in q:
        b = q['band']; red = (tall > lin(b['bright'])) & (Z > b['above']) & (out_[..., 0] > .02) & ((far_ > .014) | (Y > -.03)) & ((raw_[..., 0] > raw_[..., 1] * 3) | (raw_.min(-1) > tall * .55)) # red or white, never skin
        for f_ in (np.logical_or, np.logical_and):
            for _ in range(b.get('close', 5)): red = f_(f_(f_(red, np.roll(red, 1, 0)), np.roll(red, -1, 0)), f_(np.roll(red, 1, 1), np.roll(red, -1, 1)))
        for f_ in (np.logical_and, np.logical_or): # no lone specks
            for _ in range(3): red = f_(f_(f_(red, np.roll(red, 1, 0)), np.roll(red, -1, 0)), f_(np.roll(red, 1, 1), np.roll(red, -1, 1)))
        red &= (Z > b['above']) & real; soft = red * 1.
        for _ in range(2): soft = (soft * 2 + np.roll(soft, 1, 0) + np.roll(soft, -1, 0) + np.roll(soft, 1, 1) + np.roll(soft, -1, 1)) / 6
        pts = at[red]; pts = pts[(pts[:, 2] < b['bow'][1]) | (np.abs(pts[:, 0]) < b['bow'][0])]; deep = lambda p: p * np.where(p[..., 2:3] > b['bow'][1], [1, 2.2, 1], 1) # the bow is thin: front and back each get their own; none on its tips
        pts = pts[np.random.default_rng(b.get('seed', 3)).permutation(len(pts))[:20000]]; spots = []
        for p in pts: # spots spread evenly over the cloth, never nearer than "apart"
            if not spots or np.min(np.linalg.norm(deep(np.array(spots)) - deep(p), axis=1)) > b['apart']: spots.append(p)
        near_ = np.full(X.shape, 9.)
        for p in spots: near_ = np.minimum(near_, np.linalg.norm(at - p, axis=-1))
        dot = (1 - ss(b['r'] - .0008, b['r'] + .0008, near_))[..., None]; cloth = lin(b['to']) * (1 - dot) + lin(b['spot']) * dot; soft = (soft * (1 - open_) * real)[..., None]
        col[:] = col * (1 - soft) + cloth * soft; nor[:] = nor * (1 - soft) + plain * soft; rgh[:] = rgh * (1 - soft) + .75 * soft; log('headband', int(red.sum()), 'spots', len(spots))
    facing = facing & (open_ > .5)
for h in [h for h in C.get('heal', []) if h.get('paint', True)]:
    c = np.array(front(*h['at'])); d = np.linalg.norm(at - c, axis=-1); ring = col[(d > h['r'] * .95) & (d < h['r'] * 1.35)]; w = (1 - ss(h['r'] * .6, h['r'], d))[..., None]; bright = ring.sum(1); good = np.median(ring[bright > np.median(bright)], axis=0)
    col[:] = col * (1 - w) + good * w; nor[:] = nor * (1 - w) + np.array([.5, .5, 1]) * w; rgh[:] = rgh * (1 - w) + .55 * w
if 'greyHair' in C: # grey brows and moustache are told from skin by how little red the raw paint has there, then brought to one grey: "to", "where" boxes, "red" how much redder than blue is still hair
    q = C['greyHair']; raw_ = as_was['Head']; g_ = 1 - ss(q['red'] * .85, q['red'] * 1.1, raw_[..., 0] / raw_[..., 2]); g_ = g_ * np.any([np.all((at >= np.array(b_[0])) & (at <= np.array(b_[1])), axis=-1) for b_ in q['where']], axis=0)
    for e in C['eyes']: g_ = g_ * (np.hypot((X - e['at'][0]) / (e['half'][0] * 1.25), (Z - e['at'][1]) / (e['half'][1] * 1.3)) > 1)
    for f_ in (np.maximum, np.maximum, np.minimum, np.minimum): g_ = f_(f_(g_, f_(np.roll(g_, 2, 0), np.roll(g_, -2, 0))), f_(np.roll(g_, 2, 1), np.roll(g_, -2, 1))) # small gaps closed
    for p_ in q.get('shapes', []): # an outline [x, height] measured on the shape itself: hair fills it to a clean edge, and none is left just outside
        p_ = np.array(p_); near_ = facing & (X > p_[:, 0].min() - .008) & (X < p_[:, 0].max() + .008) & (Z > p_[:, 1].min() - .008) & (Z < p_[:, 1].max() + .008); x_, z_ = X[near_], Z[near_]; far_ = np.full(len(x_), 9.); in_ = np.zeros(len(x_), bool)
        for (ax, az), (bx, bz) in zip(p_, np.roll(p_, -1, 0)):
            t_ = np.clip(((x_ - ax) * (bx - ax) + (z_ - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1); far_ = np.minimum(far_, np.hypot(x_ - ax - t_ * (bx - ax), z_ - az - t_ * (bz - az))); in_ ^= ((az > z_) != (bz > z_)) & (x_ < (bx - ax) * (z_ - az) / (bz - az + 1e-12) + ax)
        g_[near_] = ss(-.0005, .0005, np.where(in_, far_, -far_))
    lm = raw_ @ np.array([.2126, .7152, .0722]); k_ = np.clip(lm / np.median(lm[g_ > .8]), *q.get('range', (.35, 1.7)))[..., None] ** q.get('keep', .9); col[:] = col * (1 - g_[..., None]) + lin(q['to']) * k_ * g_[..., None]; log('grey hair', int((g_ > .5).sum()))
if 'beard' in C: # one head of grey-brown hair in the drawing's colours: "cap" [y, height] is the edge of the hat, above it nothing is hair; "brow" boxes get "brow" colour; "streak" is the grey that runs through the beard, most in the middle of the chin; brushed strands run down and out
    q = C['beard']; raw_ = as_was['Head']; luma = np.array([.2126, .7152, .0722]); real = np.abs(at).sum(-1) > 1e-6; ratio = raw_[..., 0] / np.maximum(raw_[..., 2], 1e-4); g_ = (1 - ss(q['red'][0], q['red'][1], ratio)) * real
    for e in C['eyes']: g_ = g_ * ((np.hypot((X - e['at'][0]) / (e['half'][0] * 1.3), (Z - e['at'][1]) / (e['half'][1] * 1.4)) > 1) | (Y > -.03))
    for f_ in (np.maximum, np.maximum, np.minimum, np.minimum): g_ = f_(f_(g_, f_(np.roll(g_, 2, 0), np.roll(g_, -2, 0))), f_(np.roll(g_, 2, 1), np.roll(g_, -2, 1)))
    for _ in range(3): # ragged edges run smooth
        for _ in range(4): g_ = (g_ * 2 + np.roll(g_, 1, 0) + np.roll(g_, -1, 0) + np.roll(g_, 1, 1) + np.roll(g_, -1, 1)) / 6
        g_ = ss(.25, .75, g_)
    g_ = g_ * real; brow_ = np.any([(np.abs(X) > b_[0][0]) & (np.abs(X) < b_[1][0]) & (Z > b_[0][1]) & (Z < b_[1][1]) & (Y < q['browFront']) for b_ in q['brow']], axis=0); under = (Z < np.interp(Y, *zip(*q['cap']))) | brow_; hat_ = g_ * ~under; g_ = g_ * under; dark_l = (raw_ @ luma)[..., None]; mid_l = np.median(dark_l[(g_ > .8) & ~brow_]); light_ = np.clip(dark_l / mid_l, .5, 1.5) ** q.get('keep', .7)
    turn = np.arctan2(X, -(Y - .06)) * 60 + (Z - .6) * np.sign(X) * 14; fold = lambda f, w, k: np.sin(turn * f + 2.6 * np.sin(Z * w + turn * .37) + k); strand_ = .34 * fold(1.3, 29, 0) + .3 * fold(2.9, 47, 2) + .2 * fold(6.1, 71, 4) + .16 * fold(11.3, 53, 1); grey_ = np.exp(-(X / q['wide']) ** 2) * ss(q['from'], q['from'] - q.get('fade', .09), Z) * (Y < 0); grey_ = np.clip(q['much'] * grey_ * (.6 + .55 * strand_), 0, 1)[..., None]
    paint_ = (lin(q['to']) * (1 - grey_) + lin(q['streak']) * grey_) * (1 + q['strands'] * strand_[..., None]) * light_; bl = np.clip(dark_l / np.median(dark_l[(g_ > .8) & brow_]), .7, 1.3) ** .5; paint_ = np.where(brow_[..., None], lin(q['browTo']) * bl * (1 + .06 * strand_[..., None]), paint_)
    col[:] = col * (1 - g_[..., None]) + np.clip(paint_, 0, 1) * g_[..., None]; rgh[:] = rgh * (1 - g_[..., None]) + .62 * g_[..., None]; nor[:] = nor * (1 - g_[..., None]) + plain * g_[..., None]; hl_ = np.clip(dark_l / np.median(dark_l[hat_ > .8]), .5, 1.6); w = (hat_ * (Z > q['hatFrom']))[..., None]; col[:] = col * (1 - w) + lin(q['hat']) * hl_ * w; rgh[:] = rgh * (1 - w) + .9 * w; C['greyHair'] = {}; g_ = np.maximum(g_, hat_); log('beard, brows and hair', int((g_ > .5).sum()), 'hat', int((hat_ > .5).sum()))
was_AO = maps['Head', 'AO'][..., 0].copy()
if 'clean' in C: # the face's skin smoothed over: each spot takes the average of clean skin round it, seen from the front, and the bumps that read as dirt go flat. Eyes and lips are painted on afterwards, brows are pieces of their own (browPiece)
    q = C['clean']; cell = .002; gw, gh = 180, 200; ix = np.clip(((X + .18) / cell).astype(int), 0, gw - 1); iz = np.clip(((Z - .5) / cell).astype(int), 0, gh - 1); lum = col @ np.array([.2126, .7152, .0722]); zone = facing & (Z > q.get('from', .5)) & (Z < .9) & (np.abs(X) < .18); usual = np.median(lum[zone & (Z < .75) & (np.abs(X) < .09)])
    notskin = np.zeros(X.shape, bool)
    for e in C['eyes']: notskin |= np.hypot((X - e['at'][0]) / (e['half'][0] * 1.5), (Z - e['at'][1]) / (e['half'][1] * 1.7)) < 1
    for c in C['brows']: notskin |= (np.abs(X - c[0]) < .072) & (np.abs(Z - c[1]) < .03)
    if 'greyHair' in C: notskin |= g_ > .25
    notskin |= (np.abs(X) < .062) & (np.abs(Z - q.get('lips', .6)) < .03) & (Y < -.05); good = zone & ~notskin & (lum > usual * .7) & (lum < usual * 1.35)
    acc = np.zeros((gh, gw, 4)); np.add.at(acc, (iz[good], ix[good]), np.concatenate([col[good], np.ones((int(good.sum()), 1))], 1)); n = int(q['wide'] / cell * 3); kern = np.exp(-(np.arange(-n, n + 1) * cell / q['wide']) ** 2 / 2)
    for ax in (0, 1): acc = np.apply_along_axis(lambda v: np.convolve(v, kern, 'same'), ax, acc)
    acc = acc + np.append(np.median(col[good], axis=0), 1) * acc[..., 3].max() * .06; smooth = acc[..., :3] / np.maximum(acc[..., 3:], 1e-6); fx, fz = np.clip((X + .18) / cell - .5, 0, gw - 1.01), np.clip((Z - .5) / cell - .5, 0, gh - 1.01); a, b_ = fx.astype(int), fz.astype(int); u, v = (fx - a)[..., None], (fz - b_)[..., None]
    smooth = (smooth[b_, a] * (1 - u) + smooth[b_, a + 1] * u) * (1 - v) + (smooth[b_ + 1, a] * (1 - u) + smooth[b_ + 1, a + 1] * u) * v
    nostril = (np.hypot(X / .034, (Z - q['nose']) / .013) < 1) & (lum < usual * .6); hair = (lum < usual * .4) & ~notskin; hair |= (Z > .8) & (lum < usual * .6) & ~notskin
    if 'greyHair' in C: hair |= g_ > .25
    if 'faceEdge' in C: hair = g_ > .25 # everything else inside the outline is skin
    elif 'hairRed' in q: hair |= as_was['Head'][..., 0] < as_was['Head'][..., 2] * q['hairRed'] # coloured hair is as bright as skin: told by how little red it has
    w = (zone * ~nostril * ~hair * ss(-.03, -.055, Y) * q['by'])[..., None]; col[:] = col * (1 - w) + smooth * w; fl_ = w * q.get('flat', .9); nor[:] = nor * (1 - fl_) + np.array([.5, .5, 1]) * fl_; nor[:] = nor * (1 - w) + plain * w if 'tidy' in C else nor; rgh[:] = rgh * (1 - w) + .55 * w; maps['Head', 'AO'][:] = maps['Head', 'AO'] * (1 - w) + w; log('cleaned', int((w > .5).sum()))
if 'skin' in C:
    from skin import paint; from head import inside as in_face
    H_ = C.get('headFrom3d'); face_ = np.zeros(X.shape, bool) if H_ is None else (in_face(at.reshape(-1, 3), H_['centre'], H_['rim']).reshape(X.shape) < 1.05) & (Y < .02) & (np.abs(at).sum(-1) > 1e-6)
    log('fresh skin on', round(paint(C['skin'], C, lin, line, as_was['Head'], col, at, nor, rgh, maps['Head', 'AO'], face_, front, plain if 'tidy' in C else None), 2), 'of the head picture')
if 'remodel' in C: hair_ = remodel.comb(C['remodel']['hair'], C['remodel']['paint'], col, at, nor, rgh, maps['Head', 'AO'], plain, maps['Head', 'told']); facing = facing & (hair_ < .5)
if 'remodel' in C and C['remodel']['hair'].get('softJaw'): # the jaw's light is evened out below, so the picture must not still make up for the old unevenness
    j = remodel.jaw_(X, Y, (Z * (1 + C['headBigger']['by']) - C['headBigger']['from'] * C['headBigger']['by']))[..., None] * (1 - hair_[..., None]); nor[:] = nor * (1 - j) + np.array([.5, .5, 1]) * j
if 'hairOver' in C: col[strand] = lin(C['hairOver']['to']); log('hair over the face', int(strand.sum()))
for lo_, up_ in C.get('hairOver', {}).get('behind', []): # skin just under the strand: the bake reached out to the strand instead, so only the light model's own faces, by their place, say where it is
    low.data.calc_loop_triangles(); uv_ = low.data.uv_layers[0].data; n_ = 0
    for t in low.data.loop_triangles:
        m_ = np.mean([low.data.vertices[i].co for i in t.vertices], 0)
        if t.material_index != 1 or not (np.all(m_ > lo_) and np.all(m_ < up_)): continue
        q = np.array([uv_[i].uv[:] for i in t.loops]) * SIZE - .5; c0, r0 = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); c1, r1 = np.minimum(np.ceil(q.max(0)).astype(int) + 2, SIZE); gx_, gy_ = np.meshgrid(np.arange(c0, c1), np.arange(r0, r1)); e1, e2 = q[1] - q[0], q[2] - q[0]; dt = e1[0] * e2[1] - e1[1] * e2[0]
        if abs(dt) < 1e-6: continue
        dx, dy = gx_ - q[0][0], gy_ - q[0][1]; u = (dx * e2[1] - dy * e2[0]) / dt; v = (dy * e1[0] - dx * e1[1]) / dt; on = (u > -.08) & (v > -.08) & (u + v < 1.08); n_ += int(on.sum())
        for a_, k_ in ((col, lin(C['skin']['base'])), (nor, [.5, .5, 1]), (rgh, .56), (maps['Head', 'AO'], 1)): a_[r0:r1, c0:c1][on] = k_
    log('skin under the strand', n_)
for f in C.get('armFreckles', []): # on bare arms: `out` how far from the middle they lie, `n` each side
    b_col, b_at, b_raw = maps['Body', 'colour'], maps['Body', 'place'], as_was['Body']; bare_ = (np.abs(b_at[..., 0]) > f['out'][0]) & (np.abs(b_at[..., 0]) < f['out'][1]) & (b_raw[..., 0] > b_raw[..., 2] * 1.25) & (b_raw[..., 0] > .3); ids = np.argwhere(bare_)
    for i in rng.choice(len(ids), f['n'] * 2, False): p = b_at[tuple(ids[i])]; size = rng.uniform(*f['r']); w = (rng.uniform(*f['much']) * (1 - ss(size * .4, size * 1.35, np.linalg.norm(b_at - p, axis=-1))))[..., None]; b_col[:] = b_col * (1 - w) + lin(f['to']) * w
for q in C.get('warm', []): # soft colour where blood shows: cheeks, nose, ears. "at" [x, height] both sides alike, "r" how wide, "to" towards which colour, "much", "side" for places seen from the side
    for m in (1, -1) if q['at'][0] else (1,):
        w = np.exp(-(((X - m * q['at'][0]) / q['r'][0]) ** 2 + ((Z - q['at'][1]) / q['r'][1]) ** 2)) * q['much'] * (np.abs(at).sum(-1) > 1e-6) * (1 if q.get('side') else facing) * ss(1.15, 1.45, as_was['Head'][..., 0] / np.maximum(as_was['Head'][..., 2], 1e-4))
        if 'greyHair' in C: w = w * (1 - g_)
        if 'faceEdge' in C: w = w * (1 - out_[..., 0]) # no blush on hair or cloth
        col[:] = col * (1 - w[..., None]) + lin(q['to']) * w[..., None]
for f in C.get('freckles', []):
    c = np.array(front(*f['at'])); d = np.linalg.norm(at - c, axis=-1); blush = (.35 * np.exp(-(d / (f['r'] * .8)) ** 2))[..., None]; col[:] = col * (1 - blush + blush * np.array([1.0, .72, .68]))
    for _ in range(f['n']):
        a, q = rng.uniform(0, 6.28), f['r'] * math.sqrt(rng.uniform()); p = front(f['at'][0] + math.cos(a) * q, f['at'][1] + math.sin(a) * q * .7)
        w = (rng.uniform(.35, .7) * (1 - ss(.0004, rng.uniform(.0012, .002) * C.get('freckleSize', 1), np.linalg.norm(at - np.array(p), axis=-1))))[..., None]; col[:] = col * (1 - w + w * np.array([.72, .45, .32]))
if 'lips' in C: # lips by shape, from the line they meet on, so their edge is clean
    q = C['lips']; hl = (C['mouth']['to'] - C['mouth']['from']) / 2; ml = (C['mouth']['to'] + C['mouth']['from']) / 2; u = np.clip(np.abs(X - ml) / (hl * q.get('wide', .92)), 0, 1); gap = Z - line(X)
    up = q['up'] * (1 - u ** 2.2) ** .8 * (1 - .16 * np.exp(-(u / .16) ** 2)); dn = q['down'] * (1 - u ** 2) ** .75; soft = .0016
    w = ((1 - ss(up - soft, up + soft, gap)) * (1 - ss(dn - soft, dn + soft, -gap)) * (u < 1) * facing)[..., None]; lum = (col @ np.array([.2126, .7152, .0722])); on = w[..., 0] > .8; c = lin(q['to']) * (np.clip(lum / np.median(lum[on]), .5, 1.5) ** .5)[..., None]; col[:] = col * (1 - w * .9) + c * w * .9
lidskin = (lambda x, z, r: lin(C['lidTone'])) if 'lidTone' in C else skin # a fringe over the eye would lend it its own colour
I = C['iris']; LID = {'from': .026, 'wide': 1.04, 'lift': .35, **C.get('lid', {})}
for e in C['eyes']:
    d = np.hypot((X - e['at'][0]) / (e['half'][0] * .97), (Z - e['at'][1]) / (np.where(Z > e['at'][1], e['half'][1], e.get('under', e['half'][1])) * .95)); rimw = ('socket' in C) * (ss(.96, 1.03, d) * (1 - ss(1.5, 1.8, d)) * facing * ss(.42, .6, col.min(-1) / np.maximum(col.max(-1), 1e-4)) * (col.max(-1) > .12))[..., None]; col[:] = col * (1 - rimw) + lidskin(e['at'][0], e['at'][1] + .026, .005) * rimw; 
    if 'socket' in C: # clean skin round the eye with a soft shade under the brow, and a dark line of lashes along the top
        q = C['socket']; near_ = (ss(.97, 1.04, d) * (1 - ss(1.45, 1.85, d)) * facing)[..., None]; high = Z > e['at'][1]; col[:] = col * (1 - near_) + lidskin(e['at'][0], e['at'][1] + LID['from'], .005) * (1 - np.where(high, q['shade'], q['shade'] * .45) * np.exp(-((d - 1) / .32) ** 2))[..., None] * near_; nor[:] = nor * (1 - near_) + (plain if 'tidy' in C else np.array([.5, .5, 1])) * near_
        lash = (ss(.96, 1.01, d) * (1 - ss(1.13, 1.21, d)) * ss(-.1, .3, (Z - e['at'][1]) / e['half'][1]) * facing * q['lash'])[..., None]; dark_ = lash * np.array([.016, .009, .007])
    ball = ((1 - ss(.78, 1, d)) * facing)[..., None]; top = np.clip((Z - e['at'][1]) / e['half'][1], 0, 1)[..., None]
    white = np.array([.80, .78, .74]) * (1 - .38 * top ** 2) * (1 - .25 * np.clip(d, 0, 1)[..., None] ** 3); col[:] = col * (1 - .85 * ball) + white * .85 * ball
    r = np.hypot(X - e['iris'][0], Z - e['iris'][1]); a = np.arctan2(Z - e['iris'][1], X - e['iris'][0]); u = r / I['radius']
    if C.get('live'): rgh[:] = rgh * (1 - ball) + .03 * ball; nor[:] = nor * (1 - ball) + plain * ball; col[:] = col * (1 - .6 * ball) + np.array([.82, .80, .77]) * .6 * ball; col[:] = col * (1 - ('socket' in C) * lash) + ('socket' in C) * dark_; continue # only the white is paint: iris, pupil, sparkle and the lid's shade are drawn live by jim-skin.ts
    c = np.array(I['colour'])[None, None] * (.7 + .5 * ss(.45, .8, u) + .12 * np.sin(a * 23) + .08 * np.sin(a * 41))[..., None] * (1.15 - .5 * top); c = c * (1 - .85 * ss(.78, .98, u))[..., None]
    k = ss(I['pupil'] - .0006, I['pupil'] + .0008, r)[..., None]; c = c * k + .004 * (1 - k); w = ((1 - ss(.94, 1.06, u)) * facing)[..., None]; col[:] = col * (1 - w) + c * w
    gl = I.get('glint', 1); g = ((1 - ss(.0016 * gl, .0027 * gl, np.hypot(X - e['iris'][0] + .0042 * gl, Z - e['iris'][1] - .0046 * gl))) * facing)[..., None]; col[:] = col * (1 - g) + .95 * g
    if 'socket' in C: col[:] = col * (1 - lash) + dark_
    if 'socket' in C and q.get('line'): low_ = (ss(.94, 1.0, d) * (1 - ss(1.05, 1.12, d)) * facing * q['line'])[..., None]; col[:] = col * (1 - low_ * (1 - lash)) + np.array([.05, .022, .014]) * low_ * (1 - lash)
    rgh[:] = rgh * (1 - ball) + .16 * ball; nor[:] = nor * (1 - ball) + (plain if 'tidy' in C else np.array([.5, .5, 1])) * ball
if C.get('live'): # what "clean" wiped off comes back soft: how closed in each part of the face is, smoothed so no speck or line of it can show, a little in the light and a little, warm, in the paint
    q = C['live']; open_air = maps['Head', 'AO'][..., 0] if 'was_AO' not in globals() else was_AO; cell = .002; gx, gz = np.clip(((X + .2) / cell).astype(int), 0, 199), np.clip(((Z - .42) / cell).astype(int), 0, 249); eyes_ = np.zeros(X.shape, bool)
    for e in C['eyes']: eyes_ |= np.hypot((X - e['at'][0]) / (e['half'][0] * 1.15), (Z - e['at'][1]) / (e['half'][1] * 1.2)) < 1
    use = facing & ~eyes_; acc = np.zeros((250, 200, 2)); np.add.at(acc, (gz[use], gx[use]), np.stack([open_air[use], np.ones(int(use.sum()))], 1)); n = int(q['soft'] / cell * 3); kern = np.exp(-(np.arange(-n, n + 1) * cell / q['soft']) ** 2 / 2)
    for ax in (0, 1): acc = np.apply_along_axis(lambda v: np.convolve(v, kern, 'same'), ax, acc)
    sm = acc[..., 0] / np.maximum(acc[..., 1], 1e-6); sm = np.where(acc[..., 1] > .05, sm, np.nan); usual_ = np.nanpercentile(sm, 85); fx, fz = np.clip((X + .2) / cell - .5, 0, 198.99), np.clip((Z - .42) / cell - .5, 0, 248.99); a, b_ = fx.astype(int), fz.astype(int); u, v = fx - a, fz - b_; sm = np.nan_to_num(sm, nan=usual_)
    sm = (sm[b_, a] * (1 - u) + sm[b_, a + 1] * u) * (1 - v) + (sm[b_ + 1, a] * (1 - u) + sm[b_ + 1, a + 1] * u) * v; dim = np.clip(1 - sm / usual_, 0, q['most']) * (facing * ~eyes_) * (ss(*q['fade'], Y) if 'fade' in q else 1); maps['Head', 'AO'][:] = np.where(facing[..., None], (1 - dim * q['air'])[..., None], maps['Head', 'AO']); col[:] = col * (1 - dim[..., None] * q['paint'] * np.array([.55, .85, 1.])); log('soft shade, most', round(float(dim.max()), 3))
tone = C.get('tone', {}); grey = lambda a: (a @ np.array([.2126, .7152, .0722]))[..., None]
for k in mats: a = np.clip(maps[k, 'colour'], 0, 1) ** tone.get('gamma', 1); g_ = grey(a); maps[k, 'colour'][:] = np.clip(g_ + (a - g_) * tone.get('colour', 1), 0, 1)
lid = lidskin(C['eyes'][0]['at'][0], C['eyes'][0]['at'][1] + LID['from'], .004) * np.array([.94, .86, .84]); lip = skin(0, float(line(0)) - .007, .003)
SW = [lid, lid * .6, np.array([.020, .012, .010]), lip * np.array([.95, .7, .68]), np.array([.16, .035, .032]), np.array([.045, .010, .010]), np.array([.74, .70, .60])] # lid, lid edge, lash; lip, mouth, throat; teeth. A face may only blend two that are side by side
if 'browTone' in C: SW.append(lin(C['browTone'])) # brows as pieces of their own (browPiece) in their own colour, not the lashes'
rows = int(STRIP * SIZE) - 6; step = SIZE // len(SW)
for i, c in enumerate(SW):
    col[:rows, i * step:(i + 1) * step] = c; nor[:rows, i * step:(i + 1) * step] = [.5, .5, 1]; rgh[:rows, i * step:(i + 1) * step] = .5; maps['Head', 'AO'][:rows, i * step:(i + 1) * step] = 1
if 'lashes' in C: rgh[:rows, 2 * step:3 * step] = .95; rgh[:rows, 4 * step:6 * step] = .95 # or the sky shows in the lashes and the open mouth
if 'browRough' in C: rgh[:rows, 7 * step:8 * step] = C['browRough'] # matt brows, only for those who ask
# the teeth cell gets a fine line between teeth and a shade at the gum
gx, gz = np.meshgrid((np.arange(step) + .5) / step, (np.arange(rows) + .5) / rows); tooth = np.abs((gx * 9) % 1 - .5) * 2; col[:rows, 6 * step:7 * step] *= ((1 - .22 * ss(.86, 1, tooth)) * (1 - .35 * ss(.55, 1, gz)))[..., None]
swatch = lambda i: ((i + .5) * step / SIZE, rows * .5 / SIZE)
if 'hairFill' in C: # scraps of skin and black in the hair just outside the hairline: "edge" is the hairline as [height, x], "behind" the box under the hair where anything deeper than y is hair, "to" the hair colour there (last of all, or the skin is evened over it again)
    q = C['hairFill']; ez, ex = np.array(q['edge']).T; b_ = q['behind']; under = ss(b_['y'], b_['y'] + .002, Y) * (X > b_['x'][0]) * (X < b_['x'][1]) * (Z > b_['z'][0]) * (Z < b_['z'][1]); w = (np.maximum(under, ss(0, .003, np.interp(Z, ez, ex) - X) * (Z > ez[0]) * (Z < ez[-1])) * (Y < q['front']) * (1 - ss(4, 7, (col[..., 2] + .01) / (col[..., 0] + .01)) * ss(.1, .2, col[..., 2])))
    off = np.abs(at).sum(-1) < 1e-6 # and the bleed around it, which shows along the seams
    for _ in range(6): w = np.where(off, np.max([w] + [np.roll(w, r_, a_) for r_ in (1, -1) for a_ in (0, 1)], axis=0), w)
    w = w[..., None]; col[:] = col * (1 - w) + np.array(q['to']) / 255 * w
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055)
def save(name, a, size, q):
    k = SIZE // size; a = a.reshape(size, k, size, k, 3).mean((1, 3)) if k > 1 else a
    im = bpy.data.images.new(name, size, size); im.pixels.foreach_set(np.dstack([np.clip(a, 0, 1), np.ones(a.shape[:2])]).astype(np.float32).ravel()); im.file_format = 'JPEG'; im.filepath_raw = f'{out}/{name}.jpg'; im.save(quality=q)
# what is between the patches takes the colour of the nearest patch, or it shows as dark lines where two of them meet
def fill(a, have):
    if a.shape[0] == 1 or have.all(): return a
    h = a.shape[0] // 2; w = have.reshape(h, 2, h, 2).sum((1, 3)); half = (a * have[..., None]).reshape(h, 2, h, 2, -1).sum((1, 3)) / np.maximum(w, 1)[..., None]
    return np.where(have[..., None], a, fill(half, w > 0).repeat(2, 0).repeat(2, 1))
for k in mats:
    have = np.abs(maps[k, 'place']).sum(-1) > 1e-6
    if k == 'Head': have[:rows] = True
    for kind in ('colour', 'NORMAL', 'AO', 'rough'): maps[k, kind] = fill(maps[k, kind], have)
def skin_mark(k): # for the live skin light: half where there is skin, most where it is thin (ears), nothing on hair, cloth and eyes. Told by hue
    if not C.get('live'): return np.zeros((SIZE, SIZE))
    c = maps[k, 'colour']; q = maps[k, 'place']; w = ss(1.25, 1.45, c[..., 0] / np.maximum(c[..., 1], 1e-4)) * (1 - ss(3.4, 4.2, c[..., 0] / np.maximum(c[..., 1], 1e-4))) * ss(1.0, 1.15, c[..., 1] / np.maximum(c[..., 2], 1e-4)) * ss(.06, .12, c[..., 0]); thin = np.zeros(w.shape)
    if k == 'Head' and 'faceEdge' in C: thin = np.any([np.all((np.stack([np.abs(q[..., 0]), q[..., 1], q[..., 2]], -1) >= np.array(b_[0])) & (np.stack([np.abs(q[..., 0]), q[..., 1], q[..., 2]], -1) <= np.array(b_[1])), axis=-1) for b_ in C['faceEdge']['skin']], axis=0) * 1.
    return w * (.5 + .4 * thin) * (maps[k, 'rough'][..., 0] > .1)
for k in mats:
    save(f'{k}_colour', srgb(maps[k, 'colour']), 1024, 86); nn = maps[k, 'NORMAL']; save(f'{k}_normal', nn, 512, 88)
    save(f'{k}_orm', np.dstack([maps[k, 'AO'][..., 0], np.clip(maps[k, 'rough'][..., 0], .02 if C.get('live') else .12, 1), skin_mark(k)]), 512, 80)
log('painted')

# ---- a skeleton with Jim's joints, names and joint axes, so his movement fits
b = open(jim, 'rb').read(); g = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]]); N = g['nodes']; up = {c: i for i, nd in enumerate(N) for c in nd.get('children', [])}
Z2 = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))) # glTF to Blender axes
def world(i):
    q = N[i].get('rotation', [0, 0, 0, 1]); r = Quaternion((q[3], *q[:3])).to_matrix(); return world(up[i]) @ r if i in up else r
JR = {nd['name']: (Z2 @ world(i)) for i, nd in enumerate(N) if 'name' in nd}
turn_to = lambda R, d: (R.col[1].normalized().rotation_difference(d.normalized())).to_matrix() @ R
S = lambda v, m: Vector((v.x * m, v.y, v.z))
arm = bpy.data.objects.new(f'{NAME}_Rig', bpy.data.armatures.new(f'{NAME}_Rig')); scene.collection.objects.link(arm); bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
FING = ('index', 'middle', 'ring', 'pinky')
# each finger joint goes to the middle of its own finger
def centre(p, m=1):
    if ARMS_OUT: # palm to the back or the floor: straight through the finger from the front
        a = tree.ray_cast(Vector((p.x * m, -1, p.z)), Vector((0, 1, 0)))[0]; c = a and tree.ray_cast(a + Vector((0, 1e-4, 0)), Vector((0, 1, 0)))[0]
        return Vector((p.x, (a.y + c.y) / 2, p.z)) if c and c.y - a.y < .045 else p
    a = tree.ray_cast(Vector((1, p.y, p.z)), Vector((-1, 0, 0)))[0]
    if a is None: return p
    c = tree.ray_cast(a - Vector((1e-4, 0, 0)), Vector((-1, 0, 0)))[0]; return Vector(((a.x + c.x) / 2, p.y, p.z)) if c and a.x - c.x < .035 else p
for f in FING:
    for j in ('2', '3', '_end'):
        own = f + j in C.get('jointsRight', {}); J[f + j] = centre(J[f + j]); JR_[f + j] = centre(JR_[f + j], -1) if own else J[f + j]
bpy.ops.object.mode_set(mode='EDIT'); EB = arm.data.edit_bones
def bone(name, head, R, length, parent, deform=True):
    e = EB.new(name); e.head = head; e.tail = head + R.col[1].normalized() * length; e.align_roll(R.col[2]); e.use_deform = deform
    if parent: e.parent = EB[parent]
    return e
bone('root', Vector((0, 0, SOLE)), JR['root'], .1, None, False)
for a, p, nx in (('hips', 'root', 'spine'), ('spine', 'hips', 'chest'), ('chest', 'spine', 'neck'), ('neck', 'chest', 'head'), ('head', 'neck', None)): bone(a, J[a], JR[a], (J[nx] - J[a]).length if nx else .2, p)
for s, m in (('L', 1), ('R', -1)):
    j = {k: S(v, m) for k, v in (J if m > 0 else JR_).items()}; n_ = lambda k: f'{k}.{s}'
    tdir = j['index1'] - j['pinky1']; fdir = (j['middle1'] + j['ring1']) / 2 - j['hand']; y = fdir.normalized(); t = (tdir - y * tdir.dot(y)).normalized()
    # in the hand's own joint: fingers along Y, thumb (0.648, 0, -0.762), as jim-arm.ts expects
    lt = Vector((.648 * m, 0, -.762)); lx = lt.cross(Vector((0, 1, 0))); wx = t.cross(y); R_ = Matrix((wx, y, t)).transposed() @ Matrix((lx, Vector((0, 1, 0)), lt))
    # Arms made with the thumbs down are wound up: that turn is shared between the shoulder, elbow and wrist, so none of them wrings when the arm hangs
    wind = lambda R, d, share: Matrix.Rotation(math.radians(C.get('wind', 0)) * share * m, 3, d.normalized()) @ turn_to(R, d); d_ = j['hand'] - j['forearm']
    fore, twist, upper = wind(R_, d_, .67), wind(R_, d_, .33), wind(turn_to(R_, d_), j['forearm'] - j['upper_arm'], 1)
    bone(n_('clavicle'), j['clavicle'], turn_to(JR[n_('clavicle')], j['upper_arm'] - j['clavicle']), (j['upper_arm'] - j['clavicle']).length, 'chest')
    bone(n_('upper_arm'), j['upper_arm'], upper, (j['forearm'] - j['upper_arm']).length, n_('clavicle')); L_ = (j['hand'] - j['forearm']).length
    bone(n_('forearm'), j['forearm'], fore, L_ / 2, n_('upper_arm')); bone(n_('forearm_twist'), (j['forearm'] + j['hand']) / 2, twist, L_ / 2, n_('forearm')); bone(n_('hand'), j['hand'], R_, .08, n_('forearm_twist'))
    for f in (*FING, 'thumb'):
        pn, R0 = n_('hand'), R_
        for i in (1, 2, 3):
            a, c = j[f'{f}{i}'], j[f'{f}{i + 1}' if i < 3 else f'{f}_end']; R0 = turn_to(R0, c - a); bone(n_(f'{f}{i}'), a, R0, (c - a).length, pn); pn = n_(f'{f}{i}')
    bone(n_('thigh'), j['thigh'], turn_to(JR[n_('thigh')], j['shin'] - j['thigh']), (j['shin'] - j['thigh']).length, 'hips'); bone(n_('shin'), j['shin'], turn_to(JR[n_('shin')], j['foot'] - j['shin']), (j['foot'] - j['shin']).length, n_('thigh'))
    # boots: Jim's joint turned to where this person's toes point, so flat for Jim is flat for him
    yaw = lambda v: math.atan2(v.x, -v.y); jt = JR[n_('foot')].col[1]; want = yaw(j['toe_end'] - j['foot']); Rz = Matrix.Rotation(want - yaw(jt), 3, 'Z')
    bone(n_('foot'), j['foot'], Rz @ JR[n_('foot')], .1, n_('shin')); bone(n_('toe'), j['toe'], Rz @ JR[n_('toe')], .07, n_('foot'))
bpy.ops.object.mode_set(mode='OBJECT'); log('rig', len(arm.data.bones))
skin_ = low
if 'heatOn' in C: # cloth that lies on itself lets no heat through: heat a closed stand-in of blocks this size, and read the weights off that
    skin_ = low.copy(); skin_.data = low.data.copy(); scene.collection.objects.link(skin_); skin_.data.shape_keys and skin_.shape_key_clear(); block = skin_.modifiers.new('r', 'REMESH'); block.mode = 'VOXEL'; block.voxel_size = C['heatOn']; bpy.context.view_layer.objects.active = skin_; bpy.ops.object.modifier_apply(modifier='r'); log('stand-in', len(skin_.data.vertices))
bpy.ops.object.select_all(action='DESELECT'); skin_.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm; bpy.ops.object.parent_set(type='ARMATURE_AUTO')

# ---- weights: heat first, then what cloth, pads and boots do
me = low.data; nv = len(me.vertices); G = [v.name for v in low.vertex_groups]; gi = {k: i for i, k in enumerate(G)}; W = np.zeros((nv, len(G)))
for v in me.vertices:
    for q in v.groups: W[v.index, q.group] = q.weight
if skin_ is not low: import remodel; W, G = remodel.read_heat(skin_, low, log); gi = {k: i for i, k in enumerate(G)}; bpy.data.objects.remove(skin_)
P = np.empty(nv * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); x, y, z = P.T; empty = W.sum(1) < 1e-6; log('no heat on', int(empty.sum()))
from mathutils.kdtree import KDTree
kd = KDTree(nv)
for i in np.nonzero(~empty)[0]: kd.insert(P[i], int(i))
kd.balance()
if empty.mean() > .05: raise SystemExit('bone heat found no way through the skin')
for i in np.nonzero(empty)[0]: W[i] = W[kd.find(P[i])[1]]
kr = KDTree(len(hi.data.vertices)); hp = np.empty(len(hi.data.vertices) * 3, np.float32); hi.data.vertices.foreach_get('co', hp); hp = hp.reshape(-1, 3)
for i in range(0, len(hp), 3): kr.insert(hp[i], i)
kr.balance(); near_ = np.array([kr.find(p)[1] for p in P]); vcol = vc[near_] # sRGB
r_, g_, b_ = vcol.T; skin_ = (r_ > .5) & (r_ > b_ * 1.15) & (b_ > r_ * .5) & (b_ > .3); dz = CHIN - .585 # Terry's chin: neck rules are measured from the chin
if C.get('darkSkin'): skin_ = ((r_ > .28) & (r_ > b_ * 1.2)) | ((z > CHIN - .02) & (y < .03)) # dark skin is still skin, and so is what a beard covers
neckish = skin_ if C.get('bareNeck') else ~(b_ > r_ * 1.08)
if 'headFrom3d' in C: # the sewn-in face brings its owner's stubble, which is skin whatever its colour
    from head import inside as in_face
    neckish = neckish | ((in_face(P, C['headFrom3d']['centre'], C['headFrom3d']['rim']) < 1.4) & (y < .02)) | ((z > .475) & (np.abs(x) < .085) & (y < .05))
def give(mask, what): # what: {bone: share}; mask 0..1
    m = np.asarray(mask, float)[:, None]; t = np.zeros((nv, len(G)))
    for k, s in what.items(): t[:, gi[k]] = s
    t /= np.maximum(t.sum(1, keepdims=True), 1e-9); W[:] = W * (1 - m) + t * m
W /= W.sum(1, keepdims=True)
E_ = np.array([e.vertices[:] for e in me.edges])
def soften(mask, times, k=.5):
    for _ in range(times):
        s = np.zeros_like(W); np.add.at(s, E_[:, 0], W[E_[:, 1]]); np.add.at(s, E_[:, 1], W[E_[:, 0]]); s /= np.maximum(s.sum(1, keepdims=True), 1e-9); m = (np.asarray(mask, float) * k)[:, None]; W[:] = W * (1 - m) + s * m
central = np.abs(x) < .14
# head and neck: a long neck bends over its length, the skull never does
n0 = C.get('neckFrom', .45); nk = (z > n0 - .01) & central & neckish; t = ss(.545 + dz, .62 + dz, z + (.035 * ss(0, -.07, y) if 'headFrom3d' in C else np.where(y < -.03, .035, 0))); give(nk * 1., {'chest': (1 - ss(n0, n0 + .05, z)), 'neck': ss(n0, n0 + .05, z) * (1 - t), 'head': t}); give(((z > .60 + dz) & (np.abs(x) < .3)) * 1., {'head': 1})
if FACE['bun']: give(((np.abs(x) < .3) & (y > FACE['bun'][0]) & (z > FACE['bun'][1])) * 1., {'head': 1})
if 'hairHangs' in C: give(((b_ > r_ * 1.08) & (z > C['hairHangs']) & (np.abs(x) < .3)) * 1., {'head': 1}) # hair below the chin still goes with the head
worn = np.array([wears(p) for p in P]) if 'beardOver' in C else np.zeros(nv, bool)
if 'beardOver' in C: # the beard goes with the head all the way down, and the collar under it stays with the chest
    q_ = C['beardOver']; give((~worn & (z > q_['beard']) & (np.abs(x) < .24)) * 1., {'head': 1}); up_ = worn & (np.abs(x) < q_.get('wide', .19)); hd_ = [gi['head'], gi['neck']]; W[up_, gi['chest']] += W[np.ix_(up_, hd_)].sum(1); W[np.ix_(up_, hd_)] = 0
if 'stiff' in C.get('beardOver', {}): q_ = C['beardOver']; give(worn * (np.abs(x) < q_.get('wide', .19)) * ss(*q_['stiff'], z), {'chest': 1}) # a stand-up collar goes with the chest over its whole height, or its top edge tears
if C.get('hood'): give(((b_ > r_ * 1.08) & (z > .40) & (z < .60) & (np.abs(x) < .13)) * 1., {'chest': 1}) # the hood lies on his back
# vest and hoodie hem hang from the waist, not from a leg
body = (z > C['hem']) & (np.abs(x) < C.get('bodyWide', .2)) & (z < .45); legs = [gi[f'{a}.{s}'] for a in ('thigh', 'shin') for s in 'LR']; W[np.ix_(body, [gi['hips']])] += W[np.ix_(body, legs)].sum(1, keepdims=True); W[np.ix_(body, legs)] = 0
if 'hemFollow' in C: # a loose hem is pushed up by the thighs when he squats, or they would come through it
    k = C['hemFollow'] * body * (1 - ss(C['hem'], C['hem'] + C.get('hemUp', .17), z)) * ss(.11, .03, y); a = ss(-.05, .05, x); W *= (1 - k)[:, None]; W[:, gi['thigh.L']] += k * a; W[:, gi['thigh.R']] += k * (1 - a)
if 'armLine' in C: # a padded jacket: inside this line [height, how far out] nothing swings with the arms, or the panel by the armpit is pushed out in front as the arm comes down
    lz, lx = np.array(C['armLine'], float).T; arm_ = [i for i, k in enumerate(G) if k.startswith(('upper_arm', 'forearm', 'hand'))]; m = (1 - ss(-.018, .006, np.abs(x) - np.interp(z, lz, lx))) * (z > lz[0]) * (1 - ss(lz[-1] - .03, lz[-1], z)); had = W[:, arm_].sum(1) * m; W[:, arm_] *= (1 - m)[:, None]; W[:, gi['chest']] += had; log('held to the body', int((had > .05).sum()), 'points')
if 'armsFrom' in C: # below "top", clothes that hang beside bare arms never take a share of them, nor the arms of the clothes: skin and cloth are told apart by the raw paint
    li = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', li); uv_ = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv_); uv_ = np.clip((uv_.reshape(-1, 2) * SIZE).astype(int), 0, SIZE - 1); px = as_was['Body'][uv_[:, 1], uv_[:, 0]]
    flesh = (px[:, 0] > .05) & (px[:, 0] > px[:, 1] * 1.35) & (px[:, 0] < px[:, 1] * 4.2) & (px[:, 1] > px[:, 2]); vote = np.bincount(li, flesh, nv) / np.maximum(np.bincount(li, minlength=nv), 1); low_ = (z < C['armsFrom']['top']) & (z > -.5); far_x = np.abs(x) > C['armsFrom']['side']; bare = low_ & far_x & ((vote > .5) | (np.abs(x) > .318))
    ed = np.empty(len(me.edges) * 2, int); me.edges.foreach_get('vertices', ed); ed = ed.reshape(-1, 2); deg = np.maximum(np.bincount(ed.ravel(), minlength=nv), 1)
    for _ in range(3): m_ = (np.bincount(ed[:, 0], bare[ed[:, 1]], nv) + np.bincount(ed[:, 1], bare[ed[:, 0]], nv)) / deg; bare = low_ & far_x & (((m_ > .35) & bare) | (m_ > .65) | (np.abs(x) > .318)) # a lone point goes with the points round it
    arm_ = bare & (np.abs(x) > .318) # and only skin joined to the arm is arm
    while True:
        more = arm_.copy(); more[ed[arm_[ed[:, 1]], 0]] = True; more[ed[arm_[ed[:, 0]], 1]] = True; more &= bare
        if (more == arm_).all(): break
        arm_ = more
    bare = arm_; cloth_ = low_ & ~bare
    arms_ = [i for i, n in enumerate(G) if n.startswith(('upper_arm', 'forearm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'clavicle'))]; rest_ = [i for i in range(len(G)) if i not in arms_]
    W[np.ix_(cloth_, [gi['hips']])] += W[np.ix_(cloth_, arms_)].sum(1, keepdims=True); W[np.ix_(cloth_, arms_)] = 0; W[np.ix_(bare, rest_)] = 0
    for m, s_ in ((1, 'L'), (-1, 'R')): lost = bare & (W.sum(1) < .05) & (x * m > 0); W[lost, gi[f'forearm.{s_}']] = 1
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9); log('arms', int(bare.sum()), 'cloth', int(cloth_.sum()))
if 'apron' in C: # a waist apron hangs in front of both legs: each half goes with its own thigh, blended over the whole width, more so towards the bottom
    q = C['apron']; k = .92 * ((z > q['z'][0]) & (z < q['z'][1]) & (np.abs(x) < .3)) * ss(q['z'][1], q['z'][1] - .2, z) * ss(q['y'][0], q['y'][1], y); a = ss(-q['half'], q['half'], x); W *= (1 - k)[:, None]; W[:, gi['thigh.L']] += k * a; W[:, gi['thigh.R']] += k * (1 - a)
for s, m in (('L', 1), ('R', -1)):
    side = x * m > 0
    if 'kneePads' in C: kp = C['kneePads']; pad = side & (z > kp['z'][0]) & (z < kp['z'][1]) & (y < kp['front']) ; give(pad * ss(kp['front'], kp['front'] - .025, y), {f'shin.{s}': .7, f'thigh.{s}': .3})
    bt = C['bootTop']; ankle = side & (z < bt + .25); give(ankle * (1 - ss(bt + .15, bt + .22, z)), {f'shin.{s}': 1}); fw = np.array(S(J['toe'] - J['foot'], m)); fw[2] = 0; ln = np.linalg.norm(fw); al = ((P - np.array(S(J['foot'], m))) @ (fw / ln)) / ln
    boot = side * (1 - ss(*C.get('bootBlend', (bt - .008, bt + .004)), z)); tt = ss(.78, 1.22, al); give(boot, {f'foot.{s}': 1 - tt, f'toe.{s}': tt})
if 'belt' in C:
    q = C['belt']; on = (x > q['x'][0]) & (x < q['x'][1]) & (y < q['y']) & (z > q['z'][0]) & (z < q['z'][1]); give(on * .9, {'hips': .45, 'thigh.L': .55}); soften(((x > .04) & (x < .24) & (z < .02) & (z > -.26) & (y < 0)) * 1., 3)
soften(((z > -.62) & (z < -.26)) * 1., 2); soften(((z > .30) & (z < .52) & (np.abs(x) < .3)) * 1., 2)
order = np.argsort(-W, 1); keep = np.zeros_like(W, bool); np.put_along_axis(keep, order[:, :4], True, 1); W[~keep] = 0; W[W < .01] = 0; W /= W.sum(1, keepdims=True)

# ---- the parts a closed face does not have, and its shapes
mouthV = [i for i in range(nv) if y[i] < -.03 and abs(z[i] - line(x[i])) < .008 and C['mouth']['from'] - .004 < x[i] < C['mouth']['to'] + .004]
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); rim = [e for e in bm.edges if e.is_boundary and all(abs(v.co.z - line(v.co.x)) < .009 and v.co.y < 0 for v in e.verts)]
loop = []; e = rim[0]; v = e.verts[0]; left = set(rim)
while left:
    e = next((q for q in v.link_edges if q in left), None)
    if e is None: break
    left.discard(e); loop.append(v.index); v = e.other_vert(v)
log('mouth rim', len(rim), 'loop', len(loop)); 
# which lip each rim point is on: the side its own faces are on
lower = {i: np.mean([f.calc_center_median().z for f in bm.verts[i].link_faces]) < bm.verts[i].co.z for i in loop}; bm.free()
# one stray point must not hang from the wrong lip like a tooth: from corner to corner a lip is all upper or all lower
at_ = [P[i][0] for i in loop]; a_, b_ = sorted((int(np.argmin(at_)), int(np.argmax(at_)))); arcs = [list(range(a_ + 1, b_)), [k % len(loop) for k in range(b_ + 1, len(loop) + a_)]]
for arc in arcs: side = np.mean([lower[loop[k]] for k in arc]) > .5; lower.update({loop[k]: side for k in arc})
if C.get('lipSides'): # skin close to the cut belongs to the lip it is joined to, not to the one its height suggests
    link = {}
    for a, b in E_: link.setdefault(int(a), []).append(int(b)); link.setdefault(int(b), []).append(int(a))
    heap = [(0., i, bool(lower[i])) for i in loop]; heapq.heapify(heap); done_ = {}
    while heap:
        d, i, s = heapq.heappop(heap)
        if i in done_ or d > .012: continue
        done_[i] = s
        for j in link[i]: j in done_ or heapq.heappush(heap, (d + float(np.linalg.norm(P[i] - P[j])), j, s))
    lower.update({i: s for i, s in done_.items() if i not in lower and C['mouth']['from'] + .008 < P[i][0] < C['mouth']['to'] - .008})
half = (C['mouth']['to'] - C['mouth']['from']) / 2; mid = (C['mouth']['to'] + C['mouth']['from']) / 2; hy, hz = C['jawHinge']
def jawshare(p, lowside):
    gap = line(p[0]) - p[2]; lipw = max(0, 1 - ((p[0] - mid) / half) ** 2) ** .75
    if not lowside or p[1] > hy: return 0.
    t = float(ss(0, .028, gap)); side = float(1 - ss(.045, .105, abs(p[0] - mid))); back = float(ss(-.005, -.075, p[1])); return (lipw * (1 - t) + side * t) * back
def jaw(p, w):
    a = w * math.radians(15); dy, dz = p[1] - hy, p[2] - hz; return np.array([0, hy + dy * math.cos(a) - dz * math.sin(a) - p[1], hz + dy * math.sin(a) + dz * math.cos(a) - p[2]]) + np.array([0, .004 * w, 0])
CHEEK = C.get('cheek', (.072, .705, 0)); gau = lambda p, c, s: math.exp(-sum(((a - b) / k) ** 2 for a, b, k in zip(p, c, s)))
lo_ = [gi.get('head')]
KEYS = ('blink', 'blinkArc', 'smile', 'jawOpen', 'mouthNarrow', 'browUp', 'browDown', 'eyeWide'); D = {k: np.zeros((nv, 3)) for k in KEYS}; rimset = set(loop); ends = [np.array(front(C['mouth']['from'], mz(C['mouth']['from']))), np.array(front(C['mouth']['to'], mz(C['mouth']['to'])))]
grin = lambda p: sum(np.array([s * .009, .004, .010]) * gau(p, c, (.028, .05, .02)) + np.array([s * .001, -.0035, .0055]) * gau(p, (CHEEK[2] + s * CHEEK[0], c[1] + .005, CHEEK[1]), (.024, .05, .02)) for c, s in zip(ends, (-1, 1)))
purse = lambda p: sum(np.array([-s * .018, -.007, 0]) * gau(p, c, (.028, .05, .02)) for c, s in zip(ends, (-1, 1))) + np.array([0, -.009, 0]) * gau(p, (mid, ends[0][1] - .02, line(mid)), (.03, .05, .016))
for i in np.nonzero((z > CHIN - .035) & (y < .02) & (W[:, gi['head']] > .02) & ~worn)[0]:
    p = P[i]; low_ = lower[i] if i in lower else p[2] < line(p[0]); h = 1.
    D['jawOpen'][i] = jaw(p, jawshare(p, low_)) * h
    if not low_: D['jawOpen'][i] += np.array([0, 0, .002]) * gau(p, (mid, ends[0][1] - .02, line(mid)), (.03, .05, .01))
    if p[2] > FACE['top'] and (vcol[i][0] > vcol[i][2] * 2.2 or C.get('darkHair')): continue
    D['smile'][i], D['mouthNarrow'][i] = grin(p), purse(p)
    for e in C['eyes']: # startled: the top lid jumps, the lower one gives a little
        (ex_, ez_), (hx_, hh_) = e['at'], e['half']; D['eyeWide'][i] += np.array([0, 0, .0042]) * gau(p, (ex_, p[1], ez_ + hh_ * 1.15), (hx_ * .95, 1, .0085)) - np.array([0, 0, .0016]) * gau(p, (ex_, p[1], ez_ - hh_ * 1.1), (hx_ * .9, 1, .007))
    for c in C['brows']:
        k = gau(p, (c[0], p[1], c[1]), (.036, 1, C.get('browTall', .011))); D['browUp'][i] += np.array([0, 0, .015]) * gau(p, (c[0], p[1], c[1] + .002), (.036, 1, C.get('browTall', .011) + .002)); D['browDown'][i] += np.array([-math.copysign(.002, c[0]), 0, -.006]) * k
add = dict(p=[], uv=[], k={k: [] for k in KEYS}, f=[])
def new(p, sw, **k):
    add['p'].append(np.array(p, float)); add['uv'].append(sw if isinstance(sw, tuple) else swatch(sw))
    for q in KEYS: add['k'][q].append(np.array(k.get(q, (0, 0, 0)), float))
    return nv + len(add['p']) - 1
# lids: rows that lie folded under the brow edge and roll down over the ball
if 'fringe' in C: # lids and lashes lie on the skin, not on the hair that hangs in front of it
    from tidy import fringe
    open_ = front; off_ = sum(e['at'][0] for e in C['eyes'])
    def front(x, z):
        h = open_(x, z)
        if x > 0 and bool(fringe(C, x + .003, z)):
            m = open_(max(off_ - x, -C['fringe']['right'][0][1] + .004), z)
            if m and h.y < m.y - .004: h = Vector((x, m.y, z))
        return h
HALF_SHUT = C.get('restLid', 0); ROWS, COLS = 7, 19 if 'lashes' in C else 17 if HALF_SHUT else 13; PROUD = LID.get('proud', .0022)
for e in C['eyes']:
    (cx, cz), (hx, hz_) = e['at'], e['half']; hx *= LID['wide']; hz_ *= 1.06; ids = []
    for r in range(ROWS):
        for c in range(COLS):
            u = c / (COLS - 1) * 2 - 1; ex = cx + u * hx; dome = math.sqrt(max(0, 1 - u * u)); top = cz + hz_ * dome; bot = cz - e.get('under', hz_ / 1.06) * 1.06 * dome * .96
            q = front(ex, top); hid = np.array([ex, q.y + .0035, top + .0015]); T = r / (ROWS - 1); s = front(ex, top + (bot - top) * T); shut = np.array([ex, s.y - PROUD * (LID['lift'] + (1 - LID['lift']) * dome), s.z])
            over = lambda f: (lambda h: np.array([ex, h.y - (.0024 if HALF_SHUT else PROUD) * (LID['lift'] + (1 - LID['lift']) * dome), h.z]))(front(ex, top + (bot - top) * T * f))
            now = over(HALF_SHUT) if HALF_SHUT and r else hid; mid_l = over((1 + HALF_SHUT) / 2); ids.append(new(now, 2 if r == ROWS - 1 else 1 if r == ROWS - 2 else 0, blink=shut - now, blinkArc=mid_l - (now + shut) / 2)) # part way down at rest (restLid); a blink starts from there
    for r in range(ROWS - 1):
        for c in range(COLS - 1): a = ids[r * COLS + c]; add['f'] += [(a, a + COLS, a + COLS + 1), (a, a + COLS + 1, a + 1)]
if 'lashes' in C: # a dark solid line along each top lid, thicker outwards, ending in a flick; it goes down with the lid
    q = C['lashes']; A, F, B = 20, 5, 5
    for e in C['eyes']:
        (cx, cz), (hx, hz_) = e['at'], e['half']; s = 1 if cx > 0 else -1; n0_ = len(add['p']) + nv; arc_ = e.get('arc', q['arc']); ths = np.radians(np.linspace(arc_[0], arc_[1], A)); cols = []
        for a, th in enumerate(ths): t = a / (A - 1); cols.append((np.array([cx + s * math.cos(th) * hx, cz + math.sin(th) * hz_]), np.array([s * math.cos(th) / hx, math.sin(th) / hz_]), q['thick'][0] + (q['thick'][1] - q['thick'][0]) * float(ss(0, .5, t)) + (q['thick'][2] - q['thick'][1]) * float(ss(.45, 1, t)), th))
        c_, d_, w_, th_ = cols[-1]; d_ = d_ / np.linalg.norm(d_); fl = e.get('flick', q['flick']); tip_ = np.array([cx + s * (hx + fl[0]), cz + fl[1]])
        for a in range(A + F):
            if a < A: c, d, w, th = cols[a]; d = d / np.linalg.norm(d); t0_ = a / (A - 1); lo, hi_ = c - d * (q['inward'] * min(1, .25 + 4 * t0_ * (1 - t0_)) if 'inward' in q else .0012), c + d * w; full = min(1, .3 + a / 3)
            else: t = (a - A + 1) / F; lo = (c_ - d_ * .0012) * (1 - t) + tip_ * t; hi_ = (c_ + d_ * w_) * (1 - t) + tip_ * t; full = 1 - .6 * t
            ux = min(1, abs((c if a < A else c_)[0] - cx) / hx); dome = math.sqrt(max(0, 1 - ux * ux)); X_ = (c if a < A else c_)[0]; top = cz + hz_ * dome; bot = cz - e.get('under', hz_) * dome; y0 = front(X_, top).y
            at_z = lambda f: np.array([0, front(X_, top + (bot - top) * f).y - y0, (bot - top) * f]); down, half_ = at_z(.97) - [0, .0026, 0], at_z(.5) - [0, .0024, 0]
            for b in range(B): u = b / (B - 1); p = lo * (1 - u) + hi_ * u; new([p[0], front(p[0], p[1]).y - .0006 - q['proud'] * math.sin(math.pi * u) * full, p[1]], 2, blink=down, blinkArc=half_ - down / 2, eyeWide=(0, 0, .0035 * dome))
        for a in range(A + F - 1):
            for b in range(B - 1): i = n0_ + a * B + b; k_ = (i, i + B, i + B + 1, i + 1); k_ = k_ if s > 0 else k_[::-1]; add['f'] += [(k_[0], k_[1], k_[2]), (k_[0], k_[2], k_[3])]
# inside of the mouth: a bag from the rim, and a row of upper teeth
prev = list(loop); cen = np.mean([P[i] for i in loop], 0)
for depth, sq, sw in ((.004, .97, 3), (.014, .9, 4), (.040, .55, 5)):
    ring = []
    for i in loop:
        p = np.array([mid + (P[i][0] - mid) * sq, P[i][1] + depth, line(P[i][0]) + (-.001 if lower[i] else .001)]); ring.append(new(p, sw, jawOpen=D['jawOpen'][i] * (1 if depth < .01 else .95) - (np.array([0, 0, .001]) if lower[i] else 0), smile=D['smile'][i], mouthNarrow=D['mouthNarrow'][i]))
    m = len(loop)
    for a in range(m): b_i = (a + 1) % m; add['f'] += [(prev[a], prev[b_i], ring[b_i]), (prev[a], ring[b_i], ring[a])]
    prev = ring
mid_ = new([mid, cen[1] + .046, line(mid)], 5, jawOpen=(0, 0, -.012))
for a in range(len(prev)): add['f'].append((prev[a], prev[(a + 1) % len(prev)], mid_))
tid = []; TUCK = .009 # the teeth wait behind the top lip and only come into view as the jaw drops, so shut lips are shut
for c in range(11):
    u = (c / 10 * 2 - 1); tx = mid + u * half * .7; fy = front(tx, float(line(tx)) + .004).y
    for r, dz in enumerate((.007, -.0068 * (1 - .8 * u ** 4))):
        p = np.array([tx, fy + .0105 + .007 * u * u, float(line(tx)) + dz + TUCK]); like = np.array([tx, fy, float(line(tx)) + .002])
        tid.append(new(p, ((6 + .04 + .92 * (u + 1) / 2) * step / SIZE, rows * (.9 - .8 * r) / SIZE), jawOpen=(0, 0, -TUCK), smile=grin(like) + np.array([0, .002, 0]), mouthNarrow=purse(like)))
for c in range(10): a = c * 2; add['f'] += [(tid[a], tid[a + 1], tid[a + 3]), (tid[a], tid[a + 3], tid[a + 2])]
log('added', len(add['p']), 'verts for lids, mouth and teeth')

rest_ = C.get('rest', {}) # how the face sits when nothing is happening: built in, so every other shape starts from it. browUpL is the left brow only
for k, a in rest_.items():
    side = 0 if k in KEYS else 1 if k[-1] == 'L' else -1; key = k if k in KEYS else k[:-1]; share = lambda q: (ss(-.01, .02, (q[:, 0] - mid) * side) if side else np.ones(len(q)))[:, None] * a
    P += D[key] * share(P)
    for i, q in enumerate(add['p']): add['p'][i] = q + add['k'][key][i] * float(share(q[None])[0, 0])
# a bigger or smaller head, growing out of the base of the neck
HB = C.get('headBigger', {'by': 0, 'from': .46, 'to': .54}); pivot = np.array([0, J['neck'].y, HB['from']])
def grow(q): q = np.asarray(q, float); k = HB['by'] * ss(HB['from'], HB['to'], q[..., 2:3]); return q + (q - pivot) * k
if HB['by']:
    k = 1 + HB['by'] * ss(HB['from'], HB['to'], P[:, 2:3])
    for q in KEYS: D[q] = D[q] * k; add['k'][q] = [a * (1 + HB['by']) for a in add['k'][q]]
    P = grow(P); add['p'] = [grow(q) for q in add['p']]
# the face made rounder or shorter, last of all, so paint and face shapes go with it. Heights are those after headBigger. lift: [height, how far up]; wide: [height, how much wider]
if 'faceShape' in C:
    import face
    warp = face.outline(C['faceShape']); was = P.copy(); P = warp(was)
    for k in KEYS: D[k] = warp(was + D[k]) - P
    old = np.array(add['p']); new_ = warp(old)
    for k in KEYS: add['k'][k] = list(warp(old + np.array(add['k'][k])) - new_)
    add['p'] = list(new_)
me.calc_loop_triangles(); tri = np.array([t.vertices[:] for t in me.loop_triangles]); shading = {}
if 'forehead' in C:
    import face
    k = 1 + HB['by']; hi_z = lambda v: v + (v - HB['from']) * HB['by']; SN, sm = face.light(P, tri, E_, [(e['at'][0] * k, hi_z(e['at'][1]), e['half'][0] * k, e['half'][1] * k) for e in C['eyes']], hi_z(C['forehead'])); shading = dict(SN=np.stack([SN[:, 0], SN[:, 2], -SN[:, 1]], -1), SM=sm)
if 'remodel' in C and 'softLight' in C['remodel']['hair']: # combed hair is lit as one smooth cap, whatever the small triangles under it do
    SN, sm = remodel.hair_light(P, tri, E_, hi, near_, C['remodel']['hair']['softLight'], C['remodel']['hair'].get('softJaw', 0), C['remodel']['hair'].get('chinLight', 0)); shading = dict(SN=np.stack([SN[:, 0], SN[:, 2], -SN[:, 1]], -1), SM=sm)
if 'browPiece' in C:
    import face
    bp, bf, bm_ = face.brows(C['browPiece'], P, tri, D, KEYS); first = nv + len(add['p'])
    for i, q in enumerate(bp): new(q, 7 if 'browTone' in C else 2, **{k: bm_[k][i] for k in KEYS})
    add['f'] += [tuple(a + first for a in f) for f in bf]; log('brows', len(bf), 'triangles')
if any(k in C for k in ('hat', 'headset', 'radio', 'curls', 'helmet', 'harness', 'plait', 'towel', 'phone', 'headphones', 'vest', 'chain', 'uniform')):
    from kit import make_kit
    make_kit(C, P, me, W, G, grow, lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1), SCALE, SOLE, f'{out}/kit.npz', log, D['jawOpen'])

# ---- plain numbers for pack.py, in metres and game axes (Y up, he faces +Z)
to = lambda a: np.stack([a[..., 0], a[..., 2], -a[..., 1]], -1) * SCALE; base = np.array([0, 0, SOLE])
me.calc_loop_triangles(); tri = np.array([t.vertices[:] for t in me.loop_triangles]); tl = np.array([t.loops[:] for t in me.loop_triangles]); tm = np.array([t.material_index for t in me.loop_triangles]); uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
allP = np.concatenate([P, np.array(add['p'])]); ex = np.array(add['f']); allW = np.concatenate([W, np.zeros((len(add['p']), len(G)))]); allW[nv:, gi['head']] = 1
bones = {}
for b in arm.data.bones:
    M = Z2.to_4x4().inverted() @ b.matrix_local; t = to((grow(b.head_local[:]) if b.name in ('neck', 'head') else np.array(b.head_local)) - base); bones[b.name] = dict(parent=b.parent.name if b.parent else None, at=t.tolist(), turn=[*(lambda q: (q.x, q.y, q.z, q.w))(M.to_quaternion())])
# the body has no face shapes, so where the head joins it nothing may move, or the neck opens up under the jaw
edge = np.intersect1d(tri[tm == 0], tri[tm == 1]); far = np.min(np.linalg.norm(P[:, None] - P[edge][None], axis=2), axis=1); ease = np.asarray(ss(.0, .014, far)).reshape(-1, 1)
print('jaw held at the neck join', len(edge), 'points, most it moved', round(float(np.abs(np.stack([D[k][edge] for k in KEYS])).max()) * 1000, 2), 'mm')
for k in KEYS: D[k] = D[k] * ease
np.savez(f'{out}/skin.npz', P=to(allP - base), tri=tri, uvl=uv[tl], mat=tm, extra=ex, extrauv=np.array(add['uv']), lipuv=np.array(swatch(3)), W=allW, groups=np.array(G), nv=nv, **shading, **{'K_' + k: to(np.concatenate([D[k], np.array(add['k'][k])])) for k in KEYS})
up_ = lambda p: grow([p[0], 0, p[1]])[[0, 2]] if 'headBigger' in C else p # a head made bigger takes its eyes with it
BIG = SCALE * (1 + C['headBigger']['by']) if 'headBigger' in C else SCALE
LIVE = None if not C.get('live') else dict(eyes=[[round(float(v), 5) for v in (up_(e['iris'])[0] * SCALE, (up_(e['iris'])[1] - SOLE) * SCALE, up_(e['at'])[0] * SCALE, (up_(e['at'])[1] - SOLE) * SCALE, e['half'][0] * BIG, e['half'][1] * BIG)] for e in C['eyes']], iris=[round(float(C['iris']['radius'] * BIG), 5), round(float(C['iris']['pupil'] / C['iris']['radius']), 3)], colour=C['iris']['colour'])
json.dump(dict(name=NAME, keys=KEYS, bones=bones, kneesOut=C.get('kneesOut'), live=LIVE, **({'armsIn': C['armsIn']} if 'armsIn' in C else {})), open(f'{out}/rig.json', 'w')); log('done', 'tris', len(tri) + len(ex), 'scale', SCALE)
