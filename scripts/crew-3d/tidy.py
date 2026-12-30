"""A raw face made clean before anything is cut or baked, on the full detail. For build.py ("tidy" in person.json).
iron: lumps and dents smoothed out of the skin; hair, eyes, nostrils and the line of the mouth are left alone.
eyes: the raw model's stepped, broken eye rims are replaced by one smooth surface with a clean lid edge, drawn from "eyes"."""
import bmesh, bpy, numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from head import even
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
def solve(E, q, fixed):
    """Every free point in the middle of its neighbours: with the rim held still nothing can lie folded over."""
    n = len(q); I, O = np.concatenate([E[:, 0], E[:, 1]]), np.concatenate([E[:, 1], E[:, 0]]); deg = np.maximum(np.bincount(I, minlength=n), 1); free = ~fixed; out = q.copy()
    lap = lambda v: (deg * v - np.bincount(I, v[O], n)) * free
    for k in range(q.shape[1]):
        x = q[:, k].copy(); r = -lap(x); p = r.copy(); rr = r @ r
        for _ in range(3000):
            if rr < 1e-16: break
            Ap = lap(p); a = rr / (p @ Ap); x += a * p; r -= a * Ap; new = r @ r; p = r + new / rr * p; rr = new
        out[:, k] = x
    return out
def fringe(C, x, z, line='left'):
    """Hair hanging in front of the face: beyond these lines ([height, x] going up, each side) anything hair-coloured is hair, not eye liner."""
    f = C.get('fringe')
    if not f: return np.zeros(np.shape(x), bool)
    return np.where(np.asarray(x) > 0, np.asarray(x) > np.interp(z, *zip(*f.get(line, f['left']))), -np.asarray(x) > np.interp(z, *zip(*f['right'])))
def tidy(hi, C, mz, log):
    T = C['tidy']; me = hi.data
    if 'fringe' in T: C = {**C, 'fringe': T['fringe']}
    if T.get('mirror'): # hair hanging over their right eye: the whole job is done on the mirror image, where it is the left ("fringe" is written that way round too)
        turn = lambda: hi.data.transform(Matrix.Scale(-1, 4, (1, 0, 0))); T = {**T, 'mirror': False}; flip = lambda e: {**e, 'at': [-e['at'][0], e['at'][1]]}
        T['iron'] = [{**g, 'from': [-g['to'][0], *g['from'][1:]], 'to': [-g['from'][0], *g['to'][1:]]} for g in T.get('iron', [])]; turn(); tidy(hi, {**C, 'tidy': T, 'eyes': [flip(e) for e in C['eyes']], 'mouth': {**C['mouth'], 'from': -C['mouth']['to'], 'to': -C['mouth']['from']}}, lambda x: mz(-x), log); turn(); return
    for g in T.get('fine', []): # "from", "to", "edge": a raw model keeps few points where it is flat, and lips cannot open or a lid lie clean with so few: split until no edge is longer
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free(); me.update() # joined up first, or the two sides of a seam split apart
        for _ in range(8):
            bm = bmesh.new(); bm.from_mesh(me); long_ = [e for e in bm.edges if e.calc_length() > g['edge'] and all(a <= c <= b for a, c, b in zip(g['from'], (e.verts[0].co + e.verts[1].co) / 2, g['to']))]
            if not long_: bm.free(); break
            bmesh.ops.subdivide_edges(bm, edges=long_, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3], quad_method='SHORT_EDGE', ngon_method='BEAUTY'); bm.to_mesh(me); bm.free(); me.update()
        log('fine', len(me.vertices), 'points')
    if T.get('eyes', True): # the raw points are too far apart for a crisp lid edge
        near = lambda c: c.y < -.03 and min(((c.x - e['at'][0]) / e['half'][0]) ** 2 + ((c.z - e['at'][1]) / e['half'][1]) ** 2 for e in C['eyes']) < 1.8 ** 2
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if near((e.verts[0].co + e.verts[1].co) / 2)], cuts=2, use_grid_fill=True); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3]); bm.to_mesh(me); bm.free(); me.update()
    P = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
    _, first, back = np.unique(np.round(P / 1e-5).astype(np.int64), axis=0, return_index=True, return_inverse=True); back = back.ravel(); q = P[first].copy()
    E = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', E); E = np.unique(np.sort(back[E.reshape(-1, 2)], axis=1), axis=0); E = E[E[:, 0] != E[:, 1]]
    # which points are hair: by the raw paint
    li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); uv = np.empty(len(li) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); part = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', part); tot = np.empty(len(part), np.int32); me.polygons.foreach_get('loop_total', tot); part = np.repeat(part, tot); red = np.full(len(P), 9.); light = np.full(len(P), 9.)
    for k, m in enumerate(me.materials):
        n = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color'].links[0].from_node
        while n.type != 'TEX_IMAGE': n = next(l.from_node for s in n.inputs for l in s.links)
        W, H = n.image.size; px = np.empty(W * H * 4, np.float32); n.image.pixels.foreach_get(px); px = px.reshape(H, W, 4); on = part == k; c = px[np.clip((uv[on, 1] * H).astype(int), 0, H - 1), np.clip((uv[on, 0] * W).astype(int), 0, W - 1)]; red[li[on]] = c[:, 0] / np.maximum(c[:, 2], 1e-3); light[li[on]] = c[:, 0]; del px
    hair = np.zeros(len(q)); np.maximum.at(hair, back, ((red < T.get('hair', 1.28)) if 'hairDark' not in T else light < T['hairDark']) * 1.) # "hairDark": fair hair is as red as skin, only darker
    D = np.min([np.hypot((q[:, 0] - e['at'][0]) / e['half'][0], (q[:, 2] - e['at'][1]) / e['half'][1]) for e in C['eyes']], axis=0)
    hang = fringe(C, q[:, 0], q[:, 2]) & (q[:, 1] < -.03) # its skin-coloured underside too
    if 'liner' in T: hair = np.where((D < T['liner']) & ~hang, 0, hair) # painted lashes are not hair: they are ironed with the skin and drawn new
    for g in T.get('iron', []): # "from", "to": a box; "times": how hard; the brow and moustache keep their edges
        lo, up = np.array(g['from']), np.array(g['to']); w = np.prod(ss(0, g.get('edge', .012), np.minimum(q - lo, up - q)), axis=1); near = hair.copy() * (not g.get('all')) # "all": hair as well, to take the ragged edge off moulded brows
        for _ in range(g.get('off', 5)): b = near.copy(); np.maximum.at(b, E[:, 0], near[E[:, 1]]); np.maximum.at(b, E[:, 1], near[E[:, 0]]); near = b
        keep = 1 - near; keep = even(np.stack([keep] * 3, 1), E, np.ones(len(q)), 6)[:, 0]; line = np.array([mz(x) for x in q[:, 0]]); half = (C['mouth']['to'] - C['mouth']['from']) / 2
        w = w * np.clip(keep, 0, 1) * (1 - (1 - ss(.003, .011, np.abs(q[:, 2] - line))) * (np.abs(q[:, 0]) < half + .012) * (not g.get('lips'))); nx, nz, nr = T.get('nostril', [0, .665, .03]); w = w * ss(.5, 1.1, np.hypot(q[:, 0] / nr, (q[:, 2] - nz) / (nr * .45)))
        q0 = q; q = even(q, E, w, g['times'], .6); log('ironed', int((w > .3).sum()), 'points, most it moved', round(float(np.linalg.norm(q - q0, axis=1).max() * 1000), 1), 'mm')
    if 'groove' in T: # a lip line that came back as a torn ledge is ironed flat ("lips" in its iron box) and pressed in again: how deep, how wide
        line = np.array([mz(x) for x in q[:, 0]]); half = (C['mouth']['to'] - C['mouth']['from']) / 2; q[:, 1] += T['groove'][0] * np.exp(-((q[:, 2] - line) / T['groove'][1]) ** 2) * (1 - ss(half * .8, half * 1.08, np.abs(q[:, 0] - (C['mouth']['to'] + C['mouth']['from']) / 2))) * (q[:, 1] < -.05)
    f = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', f); st = np.concatenate([[0], np.cumsum(tot)]); F = [back[f[a:b]].tolist() for a, b in zip(st[:-1], st[1:])]
    tree = BVHTree.FromPolygons(q.tolist(), F); R = T.get('rim', 1.5)
    for e in C['eyes'] if T.get('eyes', True) else []:
        (cx, cz), (hx, hz) = e['at'], e['half']; s = .002; n = int(max(hx, hz) * 1.9 / s); gx, gz = np.meshgrid(cx + np.arange(-n, n + 1) * s, cz + np.arange(-n, n + 1) * s); d = np.hypot((gx - cx) / hx, (gz - cz) / hz)
        hit = [tree.ray_cast(Vector((a, -1, b)), Vector((0, 1, 0)))[0] for a, b in zip(gx.ravel(), gz.ravel())]; y = np.array([h.y if h else 0 for h in hit]).reshape(gx.shape); hole = (d < R) & (d > T.get('ownBall', -1)) # "ownBall": a raw eyeball that is already round is kept; only the ring round it is made new
        if 'fringe' in C: # hair hanging in front is what stands proud of the skin on the other, open side of the face; there the skin's depth is taken from that side
            off = sum(e_['at'][0] for e_ in C['eyes']); side = -C['fringe']['right'][0][1] + .004; other = np.array([(tree.ray_cast(Vector((np.clip(off - a, side, -side), -1, b)), Vector((0, 1, 0)))[0] or Vector((0, 0, 0))).y for a, b in zip(gx.ravel(), gz.ravel())]).reshape(gx.shape)
            if cx > 0: y = np.where(fringe(C, gx + .003, gz) & (y < other - .004), other, y)
        m = y.size; ii = np.arange(m).reshape(y.shape); A = np.eye(m) # the skin's depth and slope carried on across the hole from all round, so no edge shows
        for ax, by in ((0, 1), (0, -1), (1, 1), (1, -1)): A[ii.ravel(), np.roll(ii, by, ax).ravel()] -= .25
        h_ = hole.ravel(); A = A[h_] @ A; y.reshape(-1)[h_] = np.linalg.solve(A[:, h_], -A[:, ~h_] @ y.ravel()[~h_]); del A
        q_ = T.get('lid', {})
        def shape(d, y): face = y - q_.get('proud', .0018) * ss(1.0, 1.07, d) * (1 - ss(1.07, R, d)); ball = y + q_.get('deep', .0026) - q_.get('dome', .006) * np.clip(1 - d ** 2, 0, 1); return np.where(d < 1.0, ball + (face - ball) * ss(.955, 1.0, d), face)
        dq = np.hypot((q[:, 0] - cx) / hx, (q[:, 2] - cz) / hz); u, v = (q[:, 0] - gx[0, 0]) / s, (q[:, 2] - gz[0, 0]) / s; inb = dq < R; pick = lambda A, x, z: (lambda u, v: (lambda a, b, r, t: (A[b, a] * (1 - r) + A[b, a + 1] * r) * (1 - t) + (A[b + 1, a] * (1 - r) + A[b + 1, a + 1] * r) * t)(u.astype(int), v.astype(int), u - u.astype(int), v - v.astype(int)))(np.clip((x - gx[0, 0]) / s, 0, 2 * n - .01), np.clip((z - gz[0, 0]) / s, 0, 2 * n - .01))
        if 'fringe' in C and cx > 0: box_ = (np.abs(q[:, 0] - cx) < n * s) & (np.abs(q[:, 2] - cz) < n * s) & (q[:, 1] < -.03); hang = np.where(box_, fringe(C, q[:, 0], q[:, 2]) & (q[:, 1] < pick(other, q[:, 0], q[:, 2]) - .002), hang)
        inb &= ~hang; inb &= q[:, 1] < pick(y, q[:, 0], q[:, 2]) + .03; Ei = E[inb[E].all(1)]; mark = np.zeros(len(q), bool); mark[np.argmin(np.where(inb, q[:, 1] + dq, 9))] = True # only the skin that is joined up; loose bits behind stay
        while True:
            b = mark.copy(); b[Ei[mark[Ei[:, 1]], 0]] = True; b[Ei[mark[Ei[:, 0]], 1]] = True
            if b.sum() == mark.sum(): break
            mark = b
        edge = np.zeros(len(q), bool); out = E[mark[E].sum(1) == 1]; edge[out.ravel()] = True; ids = np.nonzero(mark)[0]; to = np.full(len(q), -1); to[ids] = np.arange(len(ids)); xz = solve(to[E[mark[E].all(1)]], q[ids][:, [0, 2]], edge[ids])
        gone = q[ids].copy(); q[ids, 0], q[ids, 2] = xz[:, 0], xz[:, 1]; free = ~edge[ids]; q[ids[free], 1] = shape(np.hypot((xz[free, 0] - cx) / hx, (xz[free, 1] - cz) / hz), pick(y, xz[free, 0], xz[free, 1])); log('eye', round(cx, 3), 'smoothed', len(ids), 'points, rim', int(edge[ids].sum()), 'most it moved', round(float(np.linalg.norm(q[ids] - gone, axis=1).max() * 1000), 1), 'mm')
    if T.get('eyes', True): # where the new surface meets the old skin, once more over the join
        d = np.min([np.hypot((q[:, 0] - e['at'][0]) / e['half'][0], (q[:, 2] - e['at'][1]) / e['half'][1]) for e in C['eyes']], axis=0); q = even(q, E, ss(1.12, 1.3, d) * (1 - ss(1.7, 2.3, d)) * (q[:, 1] < -.03) * (1 - hair) * ~hang, T.get('join', 60), .6)
    me.vertices.foreach_set('co', q[back].ravel()); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bm.to_mesh(me); bm.free(); hi.data.update() # the maker's stored shading belongs to the old shape: joined up and shaded afresh
    for f_ in me.polygons: f_.use_smooth = True
    bpy.context.view_layer.objects.active = hi
    if me.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
