"""Another person's face, reshaped to this one's drawing and sewn into this one's head. For build.py.
The head being replaced is first moved to the drawing (its hair, ears and neck stay in use, and it is the guide for depth);
then the other face is laid on it, landmark to landmark, and sewn in along one rim that runs under the brow, before the ear and under the jaw."""
import bpy, bmesh, os, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
co = lambda B: np.array([v.co[:] for v in B.verts])
def put(B, q):
    for v, p in zip(B.verts, q): v.co = p
def edges(B): B.verts.index_update(); return np.array([[v.index for v in e.verts] for e in B.edges])
def even(q, E, w, times, by=.5):
    """Smooth, more where w is higher."""
    on = w > 1e-4; touch = on[E].any(1); E = E[touch]; ids = np.unique(E); if_ = np.full(len(q), -1); if_[ids] = np.arange(len(ids)); whole, q, w, E = q, q[ids], w[ids], if_[E]
    n = np.zeros(len(q)); np.add.at(n, E[:, 0], 1); np.add.at(n, E[:, 1], 1); n = np.maximum(n, 1)[:, None]; w = (w * by)[:, None]
    I, O = np.concatenate([E[:, 0], E[:, 1]]), np.concatenate([E[:, 1], E[:, 0]])
    for _ in range(times): q = q + (np.stack([np.bincount(I, q[O, k], len(q)) for k in range(3)], 1) / n - q) * w
    whole = whole.copy(); whole[ids] = q; return whole
def bend(a, b):
    """The smooth move that takes every point of a to the same point of b."""
    a, b = np.array(a, float), np.array(b, float); n = len(a); K = np.linalg.norm(a[:, None] - a[None], axis=2); H = np.hstack([np.ones((n, 1)), a]); M = np.block([[K + np.eye(n) * 1e-5, H], [H.T, np.zeros((4, 4))]]); w = np.linalg.solve(M, np.vstack([b - a, np.zeros((4, 3))]))
    return lambda q: np.concatenate([c + np.linalg.norm(c[:, None] - a[None], axis=2) @ w[:n] + np.hstack([np.ones((len(c), 1)), c]) @ w[n:] for c in np.array_split(q, max(1, len(q) // 8000))])
def front(tree, x, z): h = tree.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]; return np.array(h)
def rays(tree, c, az, el):
    out = []
    for a, e in zip(az, el): d = Vector((np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e))); out.append(np.array(tree.ray_cast(Vector(c) + d * .6, -d)[0]))
    return out
def rim_at(R, t):
    """Angles round the face at t (0 to 1), a squarish oval: half width, down, up in degrees."""
    c, s = np.cos(2 * np.pi * t), np.sin(2 * np.pi * t); p = 2 / R.get('square', 3.2); f = lambda v: np.sign(v) * np.abs(v) ** p; w, dn, up = np.radians(R['angles']); return f(c) * w, np.where(s < 0, f(s) * dn, f(s) * up)
def inside(q, c, R):
    d = q - np.array(c); a = np.arctan2(d[:, 0], -d[:, 1]); e = np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])); w, dn, up = np.radians(R['angles']); n = R.get('square', 3.2); return (np.abs(a) / w) ** n + (np.abs(e) / np.where(e < 0, dn, up)) ** n
def ring(at, half, n=12, k=1.): t = np.arange(n) * 2 * np.pi / n; return np.stack([at[0] + np.cos(t) * half[0] * k, at[1] + np.sin(t) * half[1] * k], 1)
def flat(F):
    """Every landmark of a face as x, z seen from the front, always in the same order."""
    p = []
    for e in F['eyes']: p += [e['at']] + ring(e['at'], e['half']).tolist() + ring(e['at'], e['half'], 8, 1.35).tolist()
    return np.array(p + F['nose'] + F['mouth'] + F['below'])
def to_drawing(B, H, log=print):
    """This one's own head moved to the drawing: H has 'now' and 'want' landmarks, 'wide' by height, 'iron' boxes, 'cheek'."""
    q = co(B); E = edges(B)
    for box in H['iron']:
        lo, hi, e = np.array(box['from']), np.array(box['to']), box.get('edge', .012); w = np.prod(ss(0, e, np.minimum(q - lo, hi - q)), axis=1) * ss(1.15, 1.7, np.min([np.hypot((q[:, 0] - v['at'][0]) / v['half'][0], (q[:, 2] - v['at'][1]) / v['half'][1]) for v in H['now']['eyes']], axis=0)); q = even(q, E, w, box.get('times', 200))
    put(B, q); tree = BVHTree.FromBMesh(B); a, b = flat(H['now']), flat(H['want']); A, T = [], []
    for (x, z), (X, Z) in zip(a, b): h = front(tree, x, z); A.append(h); T.append([X, h[1], Z])
    for k, y in H.get('deeper', {}).items(): T[int(k)][1] += y
    hold = rays(tree, H['centre'], *rim_at({'angles': [74, 62, 52], 'square': 2.6}, np.arange(28) / 28)); A += hold; T += hold; move = bend(A, T)
    near = 1 - ss(.9, 1.25, inside(q, H['centre'], {'angles': [74, 62, 52], 'square': 2.6})); q = q + (move(q) - q) * near[:, None]
    zs, k = np.array(H['wide']).T; hs = np.linspace(.4, 1, 601); g_ = np.exp(-(np.arange(-40, 41) / 14) ** 2 / 2); f = np.interp(q[:, 2], hs, np.convolve(np.pad(np.interp(hs, zs, k), 40, 'edge'), g_ / g_.sum(), 'valid')); q[:, 0] *= 1 + f * (1 - ss(.02, .09, q[:, 1])) * (1 - (1 - ss(.545, .575, q[:, 2])) * ss(-.1, -.05, q[:, 1])) # the jaw, not the neck behind it
    for g in H['puff']:
        for m in ((1, -1) if g['at'][0] else (1,)): d = (q - np.array(g['at']) * [m, 1, 1]) / np.array(g['r']); q = q + np.array(g['by']) * [m, 1, 1] * np.exp(-(d ** 2).sum(1))[:, None]
    if 'ball' in H: q = ball(q, E, BVHTree.FromPolygons([Vector(p) for p in q], [[v.index for v in f.verts] for f in B.faces]), H['ball'])
    put(B, q); B.normal_update()
def ball(q, E, tree, n):
    """The nose end made again: evened right out, then blown up from inside by a few round shapes, and two nostrils pressed in from below. Depths are from the tip as it was."""
    tip = front(tree, 0, n['tip'])[1]; w = ss(n['x'], n['x'] * .72, np.abs(q[:, 0])) * ss(n['z'][0], n['z'][0] + .006, q[:, 2]) * ss(n['z'][1], n['z'][1] - .02, q[:, 2]) * ss(tip + .06, tip + .045, q[:, 1]); q = even(q, E, w, n.get('times', 80))
    for _ in range(3):
        for g in n['round']:
            for m in ((1, -1) if g['at'][0] else (1,)):
                c = np.array([g['at'][0] * m, tip + g['at'][1], g['at'][2]]); r = np.array(g['r']); d = (q - c) / r; l = np.linalg.norm(d, axis=1); q = np.where(((l < 1) & (l > 1e-6) & (w > .01))[:, None], c + d / np.maximum(l, 1e-6)[:, None] * r, q)
        q = even(q, E, w, n.get('soft', 5))
    for m in (1, -1): c = np.array([n['nostril'][0] * m, tip + n['nostril'][1], n['nostril'][2]]); q = q + np.array([0, .001, n['deep']]) * np.exp(-(((q - c) / n['hole']) ** 2).sum(1))[:, None]
    return q
def reface(B, T, H, uv=True, stuff=None, log=print):
    """B: this head, already at the drawing. T: the other one, whole. Both bmesh, welded."""
    tb, tt = BVHTree.FromBMesh(B), BVHTree.FromBMesh(T); t = np.arange(40) / 40; R = H['rim']; a, b = flat(H['from']), flat(H['want'])
    A = [front(tt, *p) for p in a] + rays(tt, H['fromCentre'], *rim_at(R, t)); D = [front(tb, *p) for p in b] + rays(tb, H['centre'], *rim_at(R, t)); move = bend(A, D)
    q = co(T); keep = inside(q, H['fromCentre'], R) < 1; keep &= q[:, 1] < .02
    bmesh.ops.delete(T, geom=[v for v, k in zip(T.verts, keep) if not k], context='VERTS'); one_piece(T); put(T, move(co(T))); bmesh.ops.subdivide_edges(T, edges=T.edges[:], cuts=1, use_grid_fill=True); bmesh.ops.triangulate(T, faces=[f for f in T.faces if len(f.verts) > 3]); E = edges(T); q = co(T)
    # laid on the guide: near it at once, then evened out and laid on again so nothing is left bunched up
    for by, times in ((.7, 8), (.9, 8), (1, 6), (1, 2), (1, 0)):
        near = np.array([tb.find_nearest(Vector(p))[0][:] for p in q]); q = q + (near - q) * by; lid = np.min([np.hypot((q[:, 0] - v['at'][0]) / v['half'][0], (q[:, 2] - v['at'][1]) / v['half'][1]) for v in H['want']['eyes']], axis=0); q = even(q, E, .1 + .9 * ss(1.1, 1.35, lid), times, .4)
    for s in H.get('last', []): # creases left past the corners of the mouth, and the tuck into the cheek
        for m in (1, -1): d = np.hypot(q[:, 0] - s['at'][0] * m, q[:, 2] - s['at'][1]) / s['r']; w = (1 - ss(.55, 1, d)) * ss(s['from'], s['from'] + .003, q[:, 0] * m); q = even(q, E, w, s['times']); q[:, 1] += s.get('in', 0) * np.exp(-(d / .45) ** 2)
    put(T, q); T.normal_update()
    # this one's own face goes, up to just outside the other's edge
    edge = {v.index for e in T.edges if e.is_boundary for v in e.verts}; g = q[sorted(edge)]; c = np.array(H['centre']); ang = lambda p: (lambda d: np.arctan2(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])), np.arctan2(d[:, 0], -d[:, 1])))(p - c)
    size = lambda p: (lambda d: np.hypot(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])), np.arctan2(d[:, 0], -d[:, 1])))(p - c)
    o = np.argsort(ang(g)); at, r = ang(g)[o], size(g)[o]; r = np.convolve(np.pad(r, 6, 'wrap'), np.ones(13) / 13, 'valid'); qb = co(B); lim = np.interp(ang(qb), at, r, period=2 * np.pi) + np.radians(R.get('gap', .8)); gone = (size(qb) < lim) & (qb[:, 1] < .02)
    bmesh.ops.delete(B, geom=[v for v, k in zip(B.verts, gone) if k], context='VERTS'); one_piece(B); one = longest(B, c); two = longest(T, c); log('new face', len(T.verts), 'points, rims', len(one), len(two))
    return one, two
def one_piece(B):
    seen, best = set(), []
    for v in B.verts:
        if v in seen: continue
        st, pile = [v], [v]; seen.add(v)
        while st:
            for e in st.pop().link_edges:
                for w in e.verts:
                    if w not in seen: seen.add(w); st.append(w); pile.append(w)
        if len(pile) > len(best): best = pile
    best = set(best); bmesh.ops.delete(B, geom=[v for v in B.verts if v not in best], context='VERTS')
    for _ in range(12): # spikes and pinched points on the cut edge
        bad = [v for v in B.verts if (n := sum(e.is_boundary for e in v.link_edges)) > 2 or (n and len(v.link_faces) < 2)]
        if not bad: break
        bmesh.ops.delete(B, geom=bad, context='VERTS'); bmesh.ops.delete(B, geom=[v for v in B.verts if not v.link_faces], context='VERTS')
def longest(B, c):
    """The open edge loop round the face: the longest one near it."""
    left = {e for e in B.edges if e.is_boundary and np.linalg.norm(np.array(e.verts[0].co) - c) < .26 and e.verts[0].co.y < .06 and e.verts[0].co.z > .47}; best = []
    while left:
        e = left.pop(); loop = [e]; v = e.verts[1]
        while (e := next((x for x in v.link_edges if x in left), None)): left.discard(e); loop.append(e); v = e.other_vert(v)
        if len(loop) > len(best): best = loop
    return best
def sew(B, T, one, two, H, uv=None, uvT=None, material=0, log=print):
    ra = [e.index for e in two]; T.verts.index_update(); pts = co(T); faces = [([v.index for v in f.verts], [l[uvT].uv[:] for l in f.loops] if uvT else None) for f in T.faces]; rimT = {tuple(sorted(v.index for v in e.verts)) for e in two}
    vs = [B.verts.new(p) for p in pts]
    for idx, u in faces:
        f = B.faces.new([vs[i] for i in idx]); f.material_index = material; f.smooth = True
        if u and uv:
            for l, x in zip(f.loops, u): l[uv].uv = x
    two = [e for i, j in rimT for e in vs[i].link_edges if e.other_vert(vs[i]) is vs[j]]; got = bmesh.ops.bridge_loops(B, edges=one + two)
    for f in got['faces']:
        f.smooth = True
        if uv:
            f.material_index = material; u = next(l[uv].uv.copy() for v in f.verts for l in v.link_loops if l.face.material_index == material and l.face is not f)
            for l in f.loops: l[uv].uv = u
    bmesh.ops.triangulate(B, faces=[f for f in B.faces if len(f.verts) > 3]); bmesh.ops.recalc_face_normals(B, faces=B.faces)
    # the seam itself is evened out over a finger's width
    q = co(B); E = edges(B); at = {v.index for f in got['faces'] if f.is_valid for v in f.verts}; w = np.zeros(len(q)); w[list(at)] = 1
    for _ in range(7): s = w.copy(); np.maximum.at(s, E[:, 0], w[E[:, 1]] - .14); np.maximum.at(s, E[:, 1], w[E[:, 0]] - .14); w = s
    put(B, even(q, E, np.clip(w, 0, 1), 25)); B.normal_update(); log('sewn, joined by', len(got['faces']), 'open edges', sum(e.is_boundary for e in B.edges))
def graft(hi, C, raw, log):
    H = C['headFrom3d']; before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(os.path.dirname(raw), H['raw'])); new = [o for o in bpy.data.objects if o not in before]
    ob = next(o for o in new if o.type == 'MESH'); T = bmesh.new(); T.from_mesh(ob.data); T.transform(ob.matrix_world); hi.data.materials.append(ob.data.materials[0])
    for o in new: bpy.data.objects.remove(o)
    B = bmesh.new(); B.from_mesh(hi.data)
    for M in (B, T): bmesh.ops.remove_doubles(M, verts=M.verts, dist=1e-6)
    to_drawing(B, H, log); one, two = reface(B, T, H, log=log); sew(B, T, one, two, H, B.loops.layers.uv.active, T.loops.layers.uv.active, len(hi.data.materials) - 1, log); T.free(); B.to_mesh(hi.data); B.free(); hi.data.update()
