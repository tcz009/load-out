"""One person's raw model made over into somebody else: new clothes, new hair, and kit to go with them. For build.py ("remodel" in person.json); the medic, from a copy of Maya, was the first.
shape: the raw figure itself is moved (an open vest becomes a tucked-in shirt, curls become combed hair, a bun a ponytail). dress and comb: the paint, by where each point is, so nothing of the raw picture is left on cloth or hair.
uniform: collar, belt, pouch, gloves, patches and loose strands as kit pieces. Everything is in the raw figure's own space, arms straight out."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from head import even
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
lin = lambda c: (lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4))(np.asarray(c, float) / 255)
def table(t, z, soft=.012):
    """A smooth line through [[height, value], ...]."""
    t = np.array(t, float); hs = np.linspace(t[0, 0] - .1, t[-1, 0] + .1, 1500); k = np.exp(-(np.arange(-150, 151) * (hs[1] - hs[0]) / soft) ** 2 / 2); v = np.convolve(np.pad(np.interp(hs, *t.T), 150, 'edge'), k / k.sum(), 'valid'); return np.interp(z, hs, v)
def box(u, v, b, e=.003):
    """1 inside a box [u from, u to, v from, v to], with an edge e wide."""
    return ss(0, e, np.minimum(np.minimum(u - b[0], b[1] - u), np.minimum(v - b[2], b[3] - v)))

# ---- hair
def pole(H):
    """Combed hair runs from the front of the parting round to the tie, like lines on a globe with those two as its poles: which line a point is on, and how far it is from the poles.
    "fan" [across, back, up]: each side of the parting gets a pole of its own that far past it, so the lines leave the whole length of the parting side by side instead of all from one point."""
    def one(a, b):
        d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, [1, 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u)
        def at(q): w = q - a; along = w @ d; x, y = w @ u, w @ v; return np.arctan2(y, x), np.hypot(x, y), along / np.linalg.norm(b - a)
        return at
    a, b = np.array(H['part'], float), np.array(H['tie'], float)
    if 'fan' not in H: return one(a, b)
    f = np.array(H['fan'], float); right, left = one(a + f, b), one(a + f * [-1, 1, 1], b)
    def both(q):
        on = q[..., 0] < table(H['partLine'], q[..., 1], .01); (p, r, l), (p2, r2, l2) = right(q), left(q); return np.where(on, p, p2 + 20), np.where(on, r, r2), np.where(on, l, l2)
    return both
def groups(H, q):
    """"groups" (how many to a radian): the hair in separate combed strands. How far each point is from the gaps between them (0 in a gap, 1 mid strand), two steady odd numbers for each strand, and how far along it."""
    p, r, l = pole(H)(q); w = p + .04 * np.sin(l * 5 + p * 3)
    if 'tail' in H: t, th = tail_at(H, q); tail = (q[..., 1] > H['tail']['from']) & (q[..., 2] < H['tie'][2] + .02); w = np.where(tail, (th + .3 * t) * .45 + 50, w); l = np.where(tail, t * .8, l)
    k = w * H['groups'] + .3 * np.sin(w * 7 + 1) + .17 * np.sin(w * 15 + 2 + l * 2); i = np.floor(k); f = k - i; odd = lambda n: np.abs(np.sin(i * n) * 4375.85) % 1
    return np.sqrt(np.clip(4 * f * (1 - f), 0, 1)), odd(12.99), odd(78.23), l
def strands(H, q, fine=False):
    """-1 to 1: grooves between locks, deeper and shallower. fine: with single hairs, for paint only."""
    if 'tail' in H: t, th = tail_at(H, q); tail = (q[..., 1] > H['tail']['from']) & (q[..., 2] < H['tie'][2] + .02)
    p, r, l = pole(H)(q); w = p + .05 * np.sin(l * 5 + p * 3); s = .5 * np.sin(w * 17 + 1) + .32 * np.sin(w * 31 + 2.2 + l * 1.4) + .18 * np.sin(w * 53 + .5)
    if fine: s = .5 * s + .28 * np.sin(w * 118 + 3 * np.sin(l * 4)) + .22 * np.sin(w * 197 + 2)
    s = s * ss(.012, .06, r)
    if 'tail' in H:
        g = th + .35 * t + .06 * np.sin(t * 9); k = .55 * np.sin(g * 7) + .3 * np.sin(g * 12 + 2 + t) + .15 * np.sin(g * 19 + 1)
        if fine: k = .5 * k + .28 * np.sin(g * 41 + 2 * np.sin(t * 6)) + .22 * np.sin(g * 67)
        s = np.where(tail, k, s)
    return s
def tail_line(H, t):
    T = H['tail']; K = np.array(T['path'], float); far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]; far /= far[-1]; return np.stack([table(np.stack([far, K[:, k]], 1), t, .05) for k in range(3)], -1)
def tail_at(H, q):
    """How far down the ponytail, and round it."""
    g = np.linspace(0, 1, 160); C = tail_line(H, g); f = q.reshape(-1, 3); best = np.empty(len(f), int)
    for a in range(0, len(f), 40000): best[a:a + 40000] = ((f[a:a + 40000, None] - C[None]) ** 2).sum(2).argmin(1)
    D = np.gradient(C, axis=0); D /= np.linalg.norm(D, axis=1, keepdims=True); w = f - C[best]; v = np.cross(D[best], [1, 0, 0]); return g[best].reshape(q.shape[:-1]), np.arctan2((w * v).sum(1), w[:, 0]).reshape(q.shape[:-1])
hairline = lambda H, x: table(H['line'], x, H.get('lineSoft', .004))

def raw_paint(me):
    li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); uv = np.empty(len(li) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); part = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', part); tot = np.empty(len(part), np.int32); me.polygons.foreach_get('loop_total', tot); part = np.repeat(part, tot); c = np.zeros((len(me.vertices), 3)); own = np.zeros(len(me.vertices), int)
    for k, m in enumerate(me.materials):
        n = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color'].links[0].from_node
        while n.type != 'TEX_IMAGE': n = next(l.from_node for s in n.inputs for l in s.links)
        W, H = n.image.size; px = np.empty(W * H * 4, np.float32); n.image.pixels.foreach_get(px); px = px.reshape(H, W, 4); on = part == k; c[li[on]] = px[np.clip((uv[on, 1] * H).astype(int), 0, H - 1), np.clip((uv[on, 0] * W).astype(int), 0, W - 1), :3]; own[li[on]] = k; del px
    return c, own

def shape(hi, C, log):
    R = C['remodel']; me = hi.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    for g in R.get('fine', []):
        for _ in range(4):
            long_ = [e for e in bm.edges if e.calc_length() > g['edge'] and all(a <= c <= b for a, c, b in zip(g['from'], (e.verts[0].co + e.verts[1].co) / 2, g['to']))]
            if not long_: break
            bmesh.ops.subdivide_edges(bm, edges=long_, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    to, hem = R['sleeve']['to'], R['legs']['hem'] # cut clean round each cuff and hem, twice, so the step down to the arm or boot is one straight row
    for co, no, near in [((s * (to + g), 0, 0), (1, 0, 0), lambda v, s=s: v.x * s > to - .02 and v.x * s < to + .02 and v.z > .3) for s in (1, -1) for g in (0, .0006)] + [((0, 0, hem - g), (0, 0, 1), lambda v: abs(v.z - hem) < .02 and abs(v.x) < .34) for g in (0, .0006)]:
        fs = [f for f in bm.faces if near(f.calc_center_median())]; bmesh.ops.bisect_plane(bm, geom=fs + list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts}), dist=1e-6, plane_co=co, plane_no=no); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bm.to_mesh(me); bm.free(); me.update(); n = len(me.vertices); q = np.empty(n * 3); me.vertices.foreach_get('co', q); q = q.reshape(-1, 3); E = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); log('remodel, points', n)
    c, own = raw_paint(me); lum = c @ np.array([.2126, .7152, .0722]); tree_ = lambda: BVHTree.FromPolygons(q.tolist(), F); F = [p.vertices[:] for p in me.polygons]
    def grown(m, k):
        m = m.astype(float)
        for _ in range(abs(k)): b = m.copy(); f = np.maximum if k > 0 else np.minimum; f.at(b, E[:, 0], m[E[:, 1]]); f.at(b, E[:, 1], m[E[:, 0]]); m = b
        return m
    blur = lambda m, k: even(np.stack([m] * 3, 1).astype(float), E, np.ones(n), k, .6)[:, 0]
    q = hair(q, E, np.array(F), R['hair'], c, own, lum, grown, blur, log); mask = R['hair'].pop('mask'); q = clothes(q, E, np.array(F), R, c, grown, blur, log)
    me.vertices.foreach_set('co', q.ravel()); a = me.attributes.new('remodel', 'FLOAT_COLOR', 'POINT'); flesh = (c[:, 0] > .5) & (c[:, 0] > c[:, 2] * 1.15) & (c[:, 2] > c[:, 0] * .46) & (c[:, 2] > .3); a.data.foreach_set('color', np.stack([mask, blur(flesh, 3), np.zeros(n), np.ones(n)], 1).astype(np.float32).ravel()); me.update()

def hair(q, E, F, H, c, own, lum, grown, blur, log):
    x, y, z = q.T; n = len(q); raw = (own == 0) & (lum < .3) & (z > .49) & ((y > -.05) | (z > .8)) & (np.abs(x) < .25); raw = raw | (z > .87) | ((z > .78) & (y > .0)); ear = (np.abs(x) > H.get('ear', .128)) & (z > .62) & (z < .737) & (y > -.04) & (y < .036); raw = raw & ~ear; T = H['tail']
    # the bun drawn out into a ponytail: round its own middle from where it joins the head, every ring of it goes to a ring of the tail
    ce, ax = np.array(T['bun'], float), np.array(T['joins'], float) - T['bun']; ax /= np.linalg.norm(ax); w = q - ce; r = np.linalg.norm(w, axis=1); al = np.degrees(np.arccos(np.clip(w @ ax / np.maximum(r, 1e-9), -1, 1))); a0 = T['ring']; bun = raw & (al > a0) & (r < .165) & (y > .055) & (z < .675) & (z < .592 + (y - .07) * .68) & (np.abs(x) < .16)
    t = np.clip((al - a0) / (180 - a0), 0, 1); b2 = np.cross(ax, [1, 0, 0]); th = np.arctan2(w @ b2, w[:, 0]); C = tail_line(H, t); e = 1e-3; D = tail_line(H, np.minimum(t + e, 1)) - tail_line(H, np.maximum(t - e, 0)); D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), 1e-12); v = np.cross(-D, [1, 0, 0]); v /= np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12); wide = np.interp(t, *np.array(T['wide'], float).T)
    if (np.cross(-D[0], [1, 0, 0]) @ b2) < 0: v = -v
    new = C + wide[:, None] * (np.cos(th)[:, None] * np.array([1., 0, 0]) * T.get('across', 1) + np.sin(th)[:, None] * v); k = (ss(0, T.get('blend', .16), t) * bun)[:, None]; q = q * (1 - k) + new * k; log('ponytail', int(bun.sum()), 'points')
    tail = bun.astype(float); near = grown(bun, 14); q = even(q, E, near * np.where(bun, 1 - .75 * ss(.12, .3, t), 1), 160, .6); q = even(q, E, tail, 40, .5)
    # the curls ironed out to one smooth cap
    w = blur(grown(raw & ~bun, 7), 6) * (1 - grown(bun, 2)) * (1 - blur(grown(ear, 1), 2)); front = q[:, 1] < -.03; w = w * np.where(front & (z < H['ironAbove']), 0, 1) * (1 - grown(own == 1, 1) * (z < H['ironAbove'])); q0 = q; q = even(q, E, w, H.get('times', 420), .6); log('curls ironed, most it moved', round(float(np.linalg.norm(q - q0, axis=1).max() * 1000), 1), 'mm')
    q = unfold(q, E, F, np.where((own == 0) & ~bun & ~ear & (z > .74), w > .5, 0) * 1., lambda o: np.array([H['middle']], float), lambda q: q, grown, log, 'hair', False)
    # the hairline: combed over the forehead from the parting, a thick edge lying on the skin
    x, y, z = q.T; over = (y < H.get('frontOf', .0)) & (z > .66) & (own >= 0); line = hairline(H, x); e = .002; slope = (hairline(H, x + e) - hairline(H, x - e)) / (2 * e); d = np.where(over, (z - line) / np.sqrt(1 + slope ** 2), -9)
    if 'sideLine' in H: k = ss(*H['sideFrom'], y); d = np.where(over & (np.abs(x) > .08), d * (1 - k) + (z - table(H['sideLine'], y, .006)) * k, d) # above the ears the edge runs from front to back
    d = np.where(over & (z > .885), 9, d); edge = lambda d, w: np.sqrt(np.clip(1 - (1 - np.clip(d / w, 0, 1)) ** 2, 0, 1))
    soft = blur((raw & ~over) | (over & (d > 0)), 4); side = ss(.45, .95, soft) * ~over; mask = np.where(over, ss(-.0008, .0008, d), ss(.35, .65, soft)); mask = np.maximum(mask, bun * 1.)
    lift = np.maximum(edge(d, H.get('round', .014)) * H['lift'], side * (H.get('liftBack', .004) + (H['lift'] - H.get('liftBack', .004)) * ss(H.get('liftTo', .05), H.get('frontOf', 0), y))) * ~bun; q = even(q, E, ss(.735, .75, z) * (y < 0) * (np.abs(x) < .14) * (d < -.004), H.get('brow', 6), .6); mid = np.array(H['middle'], float); out = q - mid; out /= np.linalg.norm(out, axis=1, keepdims=True); q = q + out * lift[:, None]
    inner = np.where(over, ss(.006, .02, d), side) * ~bun; q = even(q, E, inner, H.get('after', 60), .6); q = even(q, E, np.where(over, (np.abs(d) < .012) * 1., (np.abs(soft - .5) < .45) * 1.) * ~bun * (own == 0) , H.get('edgeSoft', 6), .6)
    for g in H.get('full', []): # more hair here and there: a place, how big, how far out
        k = np.exp(-(((q - np.array(g['at'])) / np.array(g['r'])) ** 2).sum(1)) * np.maximum(inner, 0) * g['by']; q = q + out * k[:, None]
    # the parting, and the locks
    x, y, z = q.T; px = table(H['partLine'], y, .01); g = np.exp(-((x - px) / H.get('partWide', .006)) ** 2) * (y < H['partLine'][-1][0]) * (ss(*H['partFrom'], z) if 'partFrom' in H else z > .8) * ss(H['partLine'][-1][0], H['partLine'][-1][0] - .05, y) * mask; body = np.maximum(inner, bun * ss(.1, .25, t)); q = q + out * (-H.get('partDeep', .006) * g + H['groove'] * strands(H, q) * body - (H['clump'] * (1 - groups(H, q)[0]) * body * (1 - g) if 'clump' in H else 0))[:, None] * ~bun[:, None]
    C = tail_line(H, t); o = q - C; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9); q = q + o * (H['groove'] * 1.5 * strands(H, q) * bun * ss(.1, .25, t) * ss(1, .85, t))[:, None]; mask = np.maximum(mask, (y > H.get('behind', .032)) * (z > .635) * ((np.abs(x) < .146) | (y > .038) & (np.abs(x) < .2))); even_ = ss(.655, .635, z) * (y > .0); H['mask'] = (blur(mask, 5) * (1 - even_) + ss(.3, .7, blur(mask, 40)) * even_) * (1 - ss(.146, .152, np.abs(x)) * (z < .734) * (z > .6) * (y < .037)); return q

# ---- clothes
def ring(S, z):
    """Half width, front and back of the shirt and hips at each height, and its middle line from front to back."""
    w, f, b = (table(S[k], z) for k in ('wide', 'front', 'back')); m = (f + b) / 2; return w, b - m, m
def round_to(q, mid, half, n):
    """How far out a squarish oval lies the way each point faces, and how far out the point is."""
    d = q - mid; r = np.hypot(*d.T); c = d / np.maximum(r, 1e-9)[:, None]; return (np.abs(c[:, 0] / half[0]) ** n + np.abs(c[:, 1] / half[1]) ** n) ** (-1 / n), r, c
def unfold(q, E, F, w, middle, on, grown, log, what, flat=True):
    """Raw cloth has lips and linings; pressed on to a smooth shape they lie folded in three. Smooth round every face that looks inwards until none does."""
    first = None
    for turn in range(16):
        a, b, c = q[F[:, 0]], q[F[:, 1]], q[F[:, 2]]; nrm = np.cross(b - a, c - a); o = (a + b + c) / 3; o = o - middle(o); o[:, 2] *= not flat; bad = ((nrm * o).sum(1) < .1 * np.linalg.norm(nrm, axis=1) * np.linalg.norm(o, axis=1)) & (w[F].min(1) > .5); first = int(bad.sum()) if first is None else first
        if not bad.any(): break
        m = np.zeros(len(q)); m[F[bad].ravel()] = 1; q = on(even(q, E, w * grown(m, 10), 150, .7))
    log('unfolded', what, first, '->', int(bad.sum()), 'faces in', turn, 'goes'); return q
def clothes(q, E, F, R, c, grown, blur, log):
    S = R['shirt']; n = S.get('square', 2.5); x, y, z = q.T; torso = (np.abs(x) < .26) & (z < .5) & (z > -.3); keep = torso * ss(*S['low'], z) * (1 - ss(*S['high'], z)); arm = ss(.0, .04, np.abs(x) - np.interp(z, *np.array(S['armAt'], float).T)) * (z > .2); keep = keep * (1 - arm)
    def torso_on(q, k): w, d, m = ring(S, q[:, 2]); far, r, way = round_to(q[:, :2], np.stack([m * 0, m], 1), (w, d), n); p = q.copy(); p[:, :2] += way * ((far - r) * k)[:, None]; return p
    zone = torso * ss(*S['iron'][:2], z) * (1 - ss(*S['iron'][2:], z)); neck = np.hypot(x / .085, (y - .01) / .085); zone = zone * np.where(z > .4, ss(.95, 1.25, neck), 1)
    for times in (0, 60, 40, 20): q = even(q, E, np.maximum(keep, zone * .9), times, .6) if times else q; q = torso_on(q, keep)
    q = unfold(q, E, F, keep, lambda o: np.stack([0 * o[:, 0], ring(S, o[:, 2])[2], o[:, 2]], 1), lambda q: torso_on(q, keep), grown, log, 'shirt'); log('shirt', int((keep > .5).sum()), 'points')
    # legs from below the knee: straight down to a hem over the boot
    L = R['legs']; x, y, z = q.T; cx = cy = hx = hy = None
    for s in (1, -1):
        on = (x * s > 0) & (np.abs(x) < .34) & (q[:, 2] > L['hem'] - 1e-5) & (q[:, 2] < L['from'][1]); z = q[:, 2]; cx, cy, hx, hy = (table(L[k], z, .02) for k in ('x', 'y', 'wide', 'deep'))
        row = on & (z < L['hem'] + 1e-5); k = on * ss(L['from'][1], L['from'][0], z); mid = lambda v: np.stack([table(L['x'], v, .02) * s, table(L['y'], v, .02)], 1)
        def leg(q, much=0):
            far, r, way = round_to(q[:, :2], np.stack([cx * s, cy], 1), (hx, hy), 2.3); t = np.arctan2(way[:, 1], way[:, 0] * s); fold = much * np.sin(z * 70 + 2.6 * np.sin(t * 2 + 1)) * (.5 + .5 * np.sin(t * 3 + z * 20)) * ss(L['hem'] + .012, L['hem'] + .05, z) * (1 - box(z, z * 0, [L['tape'][0] - .004, L['tape'][1] + .004, -1, 1], .012)); p = q.copy(); p[:, :2] += way * ((far + fold - r) * k)[:, None]; p[row, 2] = L['hem']; return p
        for times in (0, 60, 30): q = leg(even(q, E, k, times, .5) if times else q); z = q[:, 2]; cx, cy, hx, hy = (table(L[n_], z, .02) for n_ in ('x', 'y', 'wide', 'deep'))
        def again(p): nonlocal z, cx, cy, hx, hy; z = p[:, 2]; cx, cy, hx, hy = (table(L[n_], z, .02) for n_ in ('x', 'y', 'wide', 'deep')); return leg(p)
        q = unfold(q, E, F, k, lambda o: np.concatenate([mid(o[:, 2]), o[:, 2:]], 1), again, grown, log, 'leg'); q = leg(q, L['folds'])
    # short sleeves, wide at the end
    A = R['sleeve']; x, y, z = q.T; ax = np.abs(x); on = (ax > A['from']) & (ax < A['to'] + 1e-5) & (z > .3); my, mz = np.interp(ax, *np.array(A['y']).T), np.interp(ax, *np.array(A['z']).T); far, r, way = round_to(q[:, 1:], np.stack([my, mz], 1), (table(A['deep'], ax), table(A['tall'], ax)), 2.1); k = on * ss(A['from'], A['from'] + .05, ax); q[:, 1:] += way * ((far - r) * k)[:, None]
    G = R['arms']; ax = np.abs(q[:, 0]); m = np.stack([np.interp(ax, *np.array(G['y']).T), np.interp(ax, *np.array(G['z']).T)], 1); k = (np.interp(ax, *np.array(G['more']).T) - 1) * (ax > A['to']) * (np.abs(q[:, 2] - .43) < .12); q[:, 1:] += (q[:, 1:] - m) * k[:, None]
    # what is sewn on: pockets with flaps, the placket, the seam round each sleeve
    x, y, z = q.T; up = np.zeros(len(q)); front = (y < 0) & (np.abs(x) < .2)
    for b, h in raised(R): up += h * front * box(np.abs(x) if b[0] >= 0 else x, z, b, .004)
    for b in R['pockets']: u, v = np.abs(x), z; up += .003 * front * flap(b, u, v)
    w, d, m = ring(S, z); way = np.stack([x, y - m, 0 * x], 1); way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-9); q = q + way * up[:, None]; return q
raised = lambda R: [(b['box'], .0028) for b in R['pockets']] + [([-R['placket']['half'], R['placket']['half'], *R['placket']['z']], .002)]
def flap(b, u, v):
    a, e, _, top = b['box']; m = (a + e) / 2; low = b['flap'] - .010 * (1 - np.abs(u - m) / ((e - a) / 2)); return ss(0, .004, np.minimum(np.minimum(u - a + .003, e + .003 - u), np.minimum(v - low, top + .003 - v)))
def seam(d, w): return np.exp(-(d / w) ** 2)

def dress(R, maps, plain, share, k):
    """Paint for the body's picture, or the bits of cloth on the head's."""
    col, at, nor, rgh, raw = maps[k, 'colour'], maps[k, 'place'], maps[k, 'NORMAL'], maps[k, 'rough'], maps[k, 'raw']; X, Y, Z = at[..., 0], at[..., 1], at[..., 2]; ax = np.abs(X); real = np.abs(at).sum(-1) > 1e-6; P = R['paint']; luma = np.array([.2126, .7152, .0722]); L, A, S = R['legs'], R['sleeve'], R['shirt']; hairy, flesh = share[..., 0], share[..., 1]
    boots = Z < L['hem'] + .0005; legs = ~boots & (Z < P['waist']); up = ~boots & ~legs & (ax < A['to'] + .0005); vz = np.interp(Z, *np.array(P['vee']).T); vee = up & ((Y < .02) | (ax < .078) & (Z > .475)) & (ax < np.where(Y < .02, vz, .078)) & (Z > P['vee'][0][0]); bare = up & (Z > neckline(P, Y)) & (ax < .11); tee = vee & ~bare; shirt = up & ~vee & ~bare & (hairy < .5)
    def put(m, c, rough, flat=1.): m = (m * real * 1.)[..., None]; col[:] = col * (1 - m) + c * m; rgh[:] = rgh * (1 - m) + rough * m; nor[:] = nor * (1 - m * flat) + plain * m * flat
    put(bare, lin(P['skin']), .56)
    light = raw @ luma; lt = np.clip(light / np.median(light[legs & (Z < -.25)]), .55, 2.2) if (legs & (Z < -.25)).any() else np.ones(X.shape); put(legs, lin(P['trousers']) * lt[..., None] ** .55, .82, 0.); high = legs & (Z > -.2); put(high, lin(P['trousers']), .82); put(legs & (Z < L['from'][0]), lin(P['trousers']), .82)
    put(shirt, lin(P['shirt']), .8); put(tee, lin(P['tee']), .85)
    def dark(m, much): col[:] = col * (1 - (m * much * real)[..., None])
    front = shirt & (Y < 0) & (ax < .2)
    for b in R['pockets']:
        a, e, lo, hi = b['box']; far = np.maximum(np.maximum(a - ax, ax - e), np.maximum(lo - Z, Z - hi)); dark(front * seam(far, .0018), .35); f = flap(b, ax, Z); dark(front * (f > .02) * (f < .75) * (Z < b['flap'] + .002), .42); st = front * seam(far + .007, .0009); col[:] = col * (1 - (st * .35)[..., None]) + lin(P['stitch']) * (st * .35)[..., None]
    pl = R['placket']; dark(front * (Z < pl['z'][1]) * seam(X - pl['half'], .0016), .4); dark(front * (Z < pl['z'][1]) * seam(X + pl['half'], .0016), .25)
    dark(legs * (Y < 0) * (Z > -.17) * seam(X, .0018), .35); dark(shirt * seam(ax - S['shoulder'] - .02 * (Z - .4), .0018) * (Z > .3), .35); dark(shirt * seam(ax - A['to'] + .013, .001), .25); dark(legs * seam(Z - L['hem'] - .014, .0011), .25)
    tape = lin(P['tape']); weave = 1 + .05 * np.sin(Z * 2400) * np.sin((X + Y) * 2400)
    t1 = shirt * box(ax, ax * 0, [*A['tape'], -1, 1], .0016); t2 = legs * box(Z, Z * 0, [*L['tape'], -1, 1], .0016)
    for m in (t1, t2): put(m, tape * weave[..., None], .38)
    for v, w, on in ((ax, A['tape'], shirt), (Z, L['tape'], legs)): [dark(on * seam(v - e, .0012), .3) for e in w]
    if 'bootTone' in P: put(boots, lin(P['bootTone']) * np.clip(light / np.median(light[boots]), .4, 3)[..., None] ** .8 if boots.any() else 0, .5, 0.)
    return shirt | tee | legs | boots

neckline = lambda P, y: P['neck'][0] + P['neck'][1] * (y + .09) # where the T-shirt stops and the neck begins
def comb(H, P, col, at, nor, rgh, ao, plain, share):
    """Black hair combed from the parting to the tie: single hairs in light and dark, and a soft band of shine."""
    real = np.abs(at).sum(-1) > 1e-6; h, t = share[..., 0] * real, real * 1.
    for _ in range(3): h, t = [sum(np.roll(v, k, a) for k in (-2, -1, 0, 1, 2)) / 5 for v in (h, t) for a in (0,)]; h, t = [sum(np.roll(v, k, 1) for k in (-2, -1, 0, 1, 2)) / 5 for v in (h, t)] # the edge drawn smooth, not from point to point
    m = (ss(.38, .62, h / np.maximum(t, 1e-6)) * real)[..., None]; s = np.zeros(at.shape[:2]); on = m[..., 0] > .01; s[on] = strands(H, at[on], True); up = at - np.array(H['middle']); up /= np.maximum(np.linalg.norm(up, axis=-1, keepdims=True), 1e-9)
    c = lin(P['hair']) * (1 + .75 * np.clip(s, -1, 1))[..., None]; shine = np.exp(-((up[..., 2] - .62) / .16) ** 2) * (.35 + .65 * np.clip(s + .4, 0, 1)); c = c + lin(P['shine']) * (shine * P.get('sheen', .5))[..., None]
    if 'groups' in H: # light and dark by the strand: near black in the gaps, each strand with its own stretch of shine
        g, o1, o2, l = (np.zeros(at.shape[:2]) for _ in range(4)); g[on], o1[on], o2[on], l[on] = groups(H, at[on]); band = lambda c_, w_: np.exp(-((l - c_ - .09 * (o1 - .5)) / w_) ** 2)
        c = lin(P['hair']) * ((.4 + .6 * g ** .8) * (1 + .6 * np.clip(s, -1, 1)))[..., None]; lit = (band(P.get('band', .27), .11) + .45 * band(.62, .13)) * g ** 1.4 * (.3 + .7 * o2) * (.35 + .65 * np.clip(s + .55, 0, 1)); c = c + lin(P['shine']) * (lit * P.get('sheen', .5))[..., None]
        px = table(H['partLine'], at[..., 1], .01); gap = np.exp(-((at[..., 0] - px) / .0024) ** 2) * (at[..., 2] > .8) * ss(H['partLine'][-1][0], H['partLine'][-1][0] - .04, at[..., 1]); c = c * (1 - .8 * gap)[..., None]
    col[:] = col * (1 - m) + c * m; rgh[:] = rgh * (1 - m) + (P.get('hairRough', .42) + .08 * (s < -.3))[..., None] * m; hair_ = (m[..., 0] > .5) * 1.
    def even_px(v, n): # the picture smoothed over the hair alone, n points each way
        roll = lambda a: sum(np.roll(a, k, 0) for k in range(-n, n + 1)); both = lambda a: roll(roll(a).swapaxes(0, 1)).swapaxes(0, 1); return both(v * hair_[..., None]) / np.maximum(both(hair_), 1e-6)[..., None]
    calm, still = even_px(plain, 5), even_px(ao, 5); nick = (np.abs(plain - calm).max(-1) > P.get('nick', .09)) | (ao[..., 0] < still[..., 0] - .06); nick = sum(np.roll(np.roll(nick * 1., a, 0), b, 1) for a in (-2, 0, 2) for b in (-2, 0, 2))[..., None] > 0
    inside = np.min([np.roll(np.roll(hair_, a, 0), b, 1) for a in (-6, 0, 6) for b in (-6, 0, 6)], 0)[..., None] * P.get('calm', 0); smooth = np.where(nick, calm, plain) * (1 - inside) + np.array([.5, .5, 1]) * inside; shade = np.where(nick, still, ao) * (1 - inside) + still * inside; nor[:] = nor * (1 - m) + smooth * m; ao[:] = ao * (1 - m) + (.35 + .65 * shade) * m
    shirt = (real & (at[..., 2] < neckline(P, at[..., 1])) & (at[..., 2] < .53) & (at[..., 1] < .1) & (m[..., 0] < .5))[..., None]; col[:] = col * (1 - shirt) + lin(P['tee']) * shirt; rgh[:] = rgh * (1 - shirt) + .85 * shirt; ao[:] = ao * (1 - shirt) + shirt; return m[..., 0]

def clean_seam(bm, middle, zlow, log):
    """Edges of three or more faces, left where the new head was sewn on under the hair, and folded faces beside them: pulled together until every edge has two faces, or Blender can thin nothing there."""
    mid = Vector(middle); T = []; rim = {e for e in bm.edges if e.is_boundary}
    for turn in range(40):
        bm.normal_update(); over = [e for e in bm.edges if len(e.link_faces) > 2 and (e.verts[0].co.z + e.verts[1].co.z) / 2 > zlow]
        fold = [min(f.edges, key=lambda e: e.calc_length()) for f in bm.faces if (c := f.calc_center_median()).z > zlow + .06 and c.y < .1 and f.normal.dot((c - mid).normalized()) < .1]
        T.append((len(over), len(fold)))
        if not over and not fold: break
        used = set(); to = {}
        for e in over + fold:
            a, b = e.verts
            if a in used or b in used: continue
            used |= {w for v in (a, b) for k in v.link_edges for w in k.verts}; b.co = (a.co + b.co) / 2; to[a] = b
        bmesh.ops.weld_verts(bm, targetmap=to); bmesh.ops.delete(bm, geom=[e for e in bm.edges if not e.link_faces], context='EDGES')
        near = {v for b in to.values() if b.is_valid for f in b.link_faces for v in f.verts}; near = [v for v in near if not v.is_boundary]
        if turn % 3 == 2: bmesh.ops.smooth_vert(bm, verts=near, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary and e not in rim], sides=8); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    log('seam under the hair cleaned', T)
def comb_light(bm, H, log):
    """The light mesh of the hair evened out, away from its edge: thin triangles show there as cracks in the shine."""
    mid = Vector(H['middle']); top = lambda c: c.z > .76 and c.z > hairline(H, c.x) + (.008 if c.y < 0 else -1) and c.y < H['tail']['from']; counts = []
    for _ in range(8): # folded triangles: their middle point goes and the gap is closed
        bm.normal_update(); bad = [f for f in bm.faces if top(f.calc_center_median()) and f.normal.dot((f.calc_center_median() - mid).normalized()) < .3]; counts.append(len(bad))
        if not bad: break
        gone = {min(f.verts, key=lambda v: sum(e.calc_length() for e in v.link_edges) / max(1, len(v.link_edges))) for f in bad}; bmesh.ops.dissolve_verts(bm, verts=list(gone)); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    log('folded triangles in the light hair', counts); vs = [v for v in bm.verts if v.co.z > .745 and v.co.z > hairline(H, v.co.x) + (.022 if v.co.y < 0 else -1) and v.co.y < H['tail']['from'] and (H.get('partSoft') or abs(v.co.x - np.interp(v.co.y, *np.array(H['partLine']).T)) > .012)]
    for _ in range(3): bmesh.ops.smooth_vert(bm, verts=vs, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.beautify_fill(bm, faces=list({f for v in vs for f in v.link_faces if all(w in set_ for w in f.verts)} if (set_ := set(vs)) else []), edges=list({e for v in vs for e in v.link_edges if e.verts[0] in set_ and e.verts[1] in set_}))
jaw_ = lambda x, y, z: (1 - ss(.63, .68, z)) * (1 - ss(.015, .05, y)) * ss(.49, .515, z) * ss(1., 1.4, np.hypot(x / .052, (z - .631) / np.where(z < .631, .019, .024))) # the jaw and lower cheeks, without the lips

def hair_light(P, tri, E, hi, near, times, jaw=0, dim=0):
    """Normals of the combed hair evened out among themselves, and how much of each to use: none at the hair's edge. "softJaw": the jaw and cheeks the same way, fading out at the lips, eyes and ears."""
    a = np.empty(len(hi.data.vertices) * 4, np.float32); hi.data.attributes['remodel'].data.foreach_get('color', a); m = a.reshape(-1, 4)[near, 0].astype(float); fn = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); N = np.zeros_like(P); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-12)
    for k in range(3): np.add.at(N, tri[:, k], fn)
    N = unit(N); m = (m > .9) * 1.; low = m.copy(); np.minimum.at(low, E[:, 0], m[E[:, 1]]); np.minimum.at(low, E[:, 1], m[E[:, 0]])
    for _ in range(times): s = N * m[:, None]; np.add.at(s, E[:, 0], N[E[:, 1]] * m[E[:, 1], None]); np.add.at(s, E[:, 1], N[E[:, 0]] * m[E[:, 0], None]); N = np.where(m[:, None] > 0, unit(s), N)
    if jaw: # an uneven jaw shows as orange blotches where the light turns away
        x, y, z = P.T; j = jaw_(x, y, z) * (1 - low); M = N.copy()
        for _ in range(jaw):
            s = M.copy(); np.add.at(s, E[:, 0], M[E[:, 1]]); np.add.at(s, E[:, 1], M[E[:, 0]]); M = unit(M * (1 - j[:, None]) + unit(s) * j[:, None])
        M[:, 2] = np.where(M[:, 2] < 0, M[:, 2] * (1 - dim * j * (y < -.03)), M[:, 2]); M = unit(M) # "chinLight": the chin tips less to the ground, whose light looks like dirt on it
        N = np.where(j[:, None] > 0, M, N); low = np.maximum(low, np.minimum(1, j * 2))
    return N, low
def read_heat(stand, low, log):
    """Bone weights for low, read off the closed stand-in the heat was run on."""
    from mathutils.kdtree import KDTree
    G = [g.name for g in stand.vertex_groups]; S = np.zeros((len(stand.data.vertices), len(G))); kd = KDTree(len(S)); [low.vertex_groups.new(name=k) for k in G]; W = np.zeros((len(low.data.vertices), len(G)))
    for v in stand.data.vertices:
        for g in v.groups: S[v.index, g.group] = g.weight
        kd.insert(v.co, v.index)
    kd.balance(); log('no heat on the stand-in', int((S.sum(1) < 1e-6).sum()))
    for v in low.data.vertices: near = kd.find_n(v.co, 6); f = np.array([1 / (d + 1e-4) for _, _, d in near]); W[v.index] = (S[[i for _, i, _ in near]] * f[:, None]).sum(0) / f.sum()
    return W, G

# ---- kit
def uniform(c, Piece, tree, outside, front, grow):
    """Gives [name, piece, what it hangs on]: 'cloth' for the cloth under each point, 'one' for the cloth at one place."""
    made = []; col = c['colours']; green, dk = np.array(col['shirt'], float), np.array(col['shirt'], float) * .72
    def lay(p, rows, colour, gap, thick=.004, loop=False, flip=False, ends=True):
        """A piece of cloth lying on what is under it, with a turned edge."""
        rows = np.array(rows, float); p.grid(rows, colour, loop, flip); under = []
        nrm = np.zeros_like(rows); a, b = np.gradient(rows, axis=0), np.gradient(rows, axis=1); nrm = np.cross(a, b); nrm /= np.maximum(np.linalg.norm(nrm, axis=2, keepdims=True), 1e-9); nrm = nrm if flip else -nrm; back = rows + nrm * thick * -1
        rim = [(i, 0) for i in range(len(rows))] + [(len(rows) - 1, j) for j in range(1, rows.shape[1])] + [(i, rows.shape[1] - 1) for i in range(len(rows) - 2, -1, -1)] + [(0, j) for j in range(rows.shape[1] - 2, 0, -1)]
        for u, v in zip(rim, rim[1:] + rim[:1]): q = [rows[u], rows[v], back[v], back[u]]; p.add(q if not flip else q[::-1], [(0, 1, 2, 3)], (np.array(colour, float) * .8).tolist())
    path = lambda K, n: (lambda K, s: np.stack([np.interp(np.linspace(0, s[-1], n), s, K[:, i]) for i in range(3)], 1))(np.array(K, float), np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.array(K, float), axis=0), axis=1))])
    def soft(a, k=2):
        a = a.copy()
        for _ in range(k): a[1:-1] = (a[:-2] + 2 * a[1:-1] + a[2:]) / 4
        return a
    if 'collar' in c:
        K = c['collar']; n, m = 15, 5; p = Piece()
        for s in (1, -1):
            S_ = np.array([s, 1, 1]); fold, edge = soft(path(K['fold'], n)), soft(path(K['edge'], n), 1); rows = []
            for j in range(m):
                v = j / (m - 1); r = fold * (1 - v) + edge * v; rows.append(r * S_)
            rows = np.array(rows)
            for t in range(4): # clear of the shoulders, then smoothed, till both hold
                rows = np.array([[outside(q, .006 + .006 * math.sin(math.pi * min(1, j / (m - 1) * 1.1)) if t < 3 else .0035) for q in r] for j, r in enumerate(rows)]); rows[:, 0, 0] = 0
                if t < 3: rows = np.array([soft(r, 2) for r in rows]); rows[:, 0, 0] = 0
            lay(p, rows, green.tolist(), 0, .004, False, s > 0)
            mid_ = np.array([0, -.012, 0]); stand = rows[0] * [.86, .86, 1] + mid_ * [0, .14, 0] - [0, 0, .034]; stand[0, 0] = 0; p.grid([stand, rows[0] * [.97, .97, 1] + mid_ * [0, .03, 0] - [0, 0, .008], rows[0]], dk.tolist(), False, s > 0) # the inside of the collar, standing round the neck
            a, b = path(K['vee'], 9), path(K['lapel'], 9); rows = []
            for j in range(4): v = j / 3; r = a * (1 - v) + b * v; rows.append([np.array([q[0] * s, min(front(q[0] * s + d, q[2] + e) for d in (-.006, 0, .006) for e in (-.006, 0, .006)) - .0045 - .004 * math.sin(math.pi * v), q[2]]) for q in r])
            lay(p, rows, (green * 1.05).tolist(), 0, .004, False, s > 0)
        made.append(('collar', p, 'cloth'))
    if 'crew' in c: # the T-shirt's round neck, a soft band where cloth meets skin
        B = c['crew']; p = Piece(); N = 17; T = np.linspace(-B['arc'], B['arc'], N); r = []
        for t in T: d = np.array([math.sin(t), -math.cos(t), 0]); far = [(np.array(h) - [0, B['middle'], 0]) @ d for y_ in (0,) for g in (-.005, 0, .005) for h in [tree.ray_cast(Vector((0, B['middle'], B['at'][0] + B['at'][1] * (B['middle'] - math.cos(t) * .075 + .09) + g)) , Vector(d))[0]] if h]; r.append(max(far) if far else .07)
        r = np.minimum(np.array(r), np.median(r[5:12]) * 1.12); r = np.convolve(np.pad(r, 3, 'edge'), np.array([1, 2, 3, 4, 3, 2, 1]) / 16, 'valid') + B.get('gap', .002); C_ = [np.array([math.sin(t) * k, B['middle'] - math.cos(t) * k, 0]) for t, k in zip(T, r)]
        for q in C_: q[2] = B['at'][0] + B['at'][1] * (q[1] + .09)
        rows = [[q + np.array([math.sin(t) * u, -math.cos(t) * u, v]) for t, q in zip(T, C_)] for u, v in ((-.006, .0075), (.0005, .0085), (.0035, .003), (.0035, -.004), (.001, -.009), (-.006, -.009))]; p.grid(rows[::-1], col['tee'], False, False); made.append(('crew', p, 'cloth'))
    if 'belt' in c:
        B = c['belt']; p = Piece(); N = 52; T = np.linspace(0, 2 * math.pi, N, False); z0, z1 = B['z']; my = B.get('middle', -.02)
        def skin(t, z): d = np.array([math.sin(t), -math.cos(t), 0]); o = np.array([0, my, z]); h = tree.ray_cast(Vector(o + d * .5), Vector(-d))[0]; return (np.array(h) - o) @ d
        r = np.array([max(skin(t, z) for z in (z0 - .004, (z0 + z1) / 2, z1 + .004)) for t in T]); r = np.maximum(r, np.convolve(np.pad(r, 2, 'wrap'), [.1, .2, .4, .2, .1], 'valid')); pt = lambda i, z, g: np.array([math.sin(T[i]) * (r[i] + g), my - math.cos(T[i]) * (r[i] + g), z])
        rows = [[pt(i, z, g) for i in range(N)] for z, g in ((z0, -.004), (z0, .0045), (z0 + .004, .006), (z1 - .004, .006), (z1, .0045), (z1, -.004))]; p.grid(rows, col['belt'], True, False)
        f = front(0, (z0 + z1) / 2); by = pt(0, 0, .0105)[1]; p.box([B.get('buckle', 0), by, (z0 + z1) / 2], [.026, .005, (z1 - z0) / 2 + .004], np.eye(3), col['buckle'], .35); p.box([B.get('buckle', 0), by - .0045, (z0 + z1) / 2], [.020, .0022, (z1 - z0) / 2 - .003], np.eye(3), (np.array(col['buckle'], float) * 1.25).clip(0, 255).tolist(), .4)
        for t in B['loops']: i = int(round((t % (2 * math.pi)) / (2 * math.pi) * N)) % N; o = np.array([math.sin(T[i]), -math.cos(T[i]), 0]); side = np.array([o[1], -o[0], 0]); p.box(pt(i, (z0 + z1) / 2, .008), [.0075, .003, (z1 - z0) / 2 + .008], [side, o, [0, 0, 1]], dk.tolist(), .3)
        made.append(('belt', p, 'cloth')); at_belt = lambda t: (r[int(round((t % (2 * math.pi)) / (2 * math.pi) * N)) % N], my)
    def cross(p, at, X_, Z_, O_, size, colour=(238, 240, 240)):
        a, b = size, size * .34
        for h in ((a, b), (b, a)): p.box(at, [h[0], .0012, h[1]], [X_, O_, Z_], colour, .1)
    if 'pouch' in c:
        U = c['pouch']; p = Piece(); t = U['turn']; o = np.array([math.sin(t), -math.cos(t), 0]); side = np.array([math.cos(t), math.sin(t), 0]); zv = np.array([0, 0, 1.]); hx, hy, hz = U['half']; z = U['z']; far = max((lambda h: (np.array(h) - [0, -.02, zz]) @ o if h else 0)(tree.ray_cast(Vector(np.array([0, -.02, zz]) + side * dx + o * .5), Vector(-o))[0]) for zz in np.linspace(z - hz, z + hz, 5) for dx in (-hx * .6, 0, hx * .6)); at = np.array([0, -.02, z]) + o * (far + hy * .9); g = np.array(col['pouch'], float); ax_ = [side, o, zv]
        def pad(at, h, colour, r, k=5): # a block with well rounded corners
            rows = []; A_ = np.linspace(0, 2 * math.pi, 24, False); sq = lambda v: math.copysign(abs(v) ** .42, v)
            for y_, s_ in ((-h[1], .0), (-h[1], .8), (-h[1] * .82, .95), (-h[1] * .3, 1), (h[1] * .5, 1), (h[1] * .86, .95), (h[1], .82), (h[1] * 1.02, 0)): e_ = r * (1 - s_) / .2 if s_ > .7 else 0; rows.append([at + side * (sq(math.cos(a)) * (h[0] * s_ if s_ < .7 else h[0] - e_)) + zv * (sq(math.sin(a)) * (h[2] * s_ if s_ < .7 else h[2] - e_)) + o * y_ for a in A_])
            p.grid(rows, colour, True, True)
        pad(at, (hx, hy, hz), g.tolist(), .006); pad(at + zv * hz * .52 + o * .0035, (hx * 1.03, hy * 1.02, hz * .52), (g * 1.12).tolist(), .006); f = at + o * (hy * 1.02 + .0042); p.box(f + zv * hz * .28, [.0065, .0022, .0065], ax_, col['buckle'], .6); cross(p, at + o * (hy * 1.02 + .0012) - zv * hz * .5, side, zv, o, U['cross']); made.append(('pouch', p, ('one', at - o * hy)))
    if 'gloves' in c:
        U = c['gloves']; p = Piece(); t = U['turn']; o = np.array([math.sin(t), -math.cos(t), 0]); side = np.array([math.cos(t), math.sin(t), 0]); z1 = U['z']; tone = np.array(col['gloves'], float)
        def on(u, z, g): b = np.array([0, -.02, z]) + side * u; h = tree.ray_cast(Vector(b + o * .5), Vector(-o))[0]; return (np.array(h) if h else b + o * .1) + o * g
        flat_ = [max((on(u, z, 0) - [0, -.02, z]) @ o for u in (-.03, 0, .03)) for z in np.linspace(z1, z1 - .2, 9)]; dep = lambda z: float(np.interp(z1 - z, np.linspace(0, .2, 9), np.maximum.accumulate(flat_)))
        def lobe(pts, wide, thick, colour): # a soft flat tube: [across, height, out]
            rows = []
            for i, (u, z, g) in enumerate(pts): k = wide[i]; rows.append([np.array([0, -.02, 0]) + side * (u + math.cos(a) * k) + np.array([0, 0, z]) + o * (dep(z) + g + thick * min(1, k / .008) * (1 + math.sin(a))) for a in np.linspace(0, 2 * math.pi, 10, False)])
            p.grid(rows, colour, True, True); m = len(p.v); p.f += [tuple(range(m - 10, m)), tuple(range(m - 10 * len(rows), m - 10 * (len(rows) - 1)))[::-1]]; p.c += [tuple(lin(colour))] * 2
        for back, shade, du in ((0, .8, .012), (1, 1., -.004)): # one glove behind the other
            g0 = .004 + .008 * back + U.get('out', 0); T_ = (tone * shade).tolist(); lobe([(du, z1 + .012, g0 + .006), (du, z1 + .004, g0 + .009), (du, z1 - .03, g0 + .006), (du, z1 - .055, g0 + .003), (du, z1 - .085, g0 + .002), (du, z1 - .098, g0 + .003)], [.024, .027, .025, .028, .031, .028], .006, T_)
            for u, lean, long, w in (*[(a, b, l * U.get('long', 1), w) for a, b, l, w in ((-.0235, -.10, .056, .0075), (-.008, -.03, .066, .0078), (.0078, .03, .063, .0076), (.0225, .10, .05, .0068))],): lobe([(du + u + lean * d, z1 - .088 - d, g0 + .003 + .003 * math.sin(d * 40)) for d in np.linspace(0, long, 5)], [w, w, w * .97, w * .88, w * .45], .0052, T_)
            lobe([(du - .024, z1 - .045, g0 + .006), (du - .036, z1 - .064, g0 + .008), (du - .043, z1 - .085, g0 + .009), (du - .045, z1 - .1, g0 + .009)], [.009, .0092, .008, .004], .0052, T_)
        made.append(('gloves', p, ('one', np.array([0, -.02, z1]) + o * dep(z1)))) if c['gloves'].get('stiff') else made.append(('gloves', p, 'cloth'))
    if 'patch' in c: # a green square with a white cross on the outside of each sleeve: on top of it while the arms are straight out
        U = c['patch']; p = Piece(); h = U['half']
        for s in (1, -1):
            top = lambda u, v: np.array(tree.ray_cast(Vector((s * u, v, 1)), Vector((0, 0, -1)))[0]); m = U['at']; pts = lambda k, g, n: [[top(m[0] + a, m[1] + b) + np.array([0, 0, g]) for b in np.linspace(-k[1], k[1], n)] for a in np.linspace(-k[0], k[0], n)]
            rows = [r for r in pts((h[0], h[1]), .0022, 6)]; lay(p, rows, col['patch'], 0, .003, False, s < 0)
            for k in ((h[0] * .62, h[0] * .2), (h[0] * .2, h[0] * .62)): p.grid(pts(k, .0032, 5), [240, 242, 242], False, s < 0)
        made.append(('patch', p, 'cloth'))
    if 'tie' in c: U = c['tie']; p = Piece(); at, d = np.array(U['at'], float), np.array(U['way'], float); d /= np.linalg.norm(d); u = np.array([1., 0, 0]); w = np.cross(d, u); [p.tube([at + d * k + (u * math.cos(a) + w * math.sin(a)) * U['r'] for a in np.linspace(0, 2 * math.pi, 17)], .011, col['tie'], 6, False) for k in (0,)]; p.v = [tuple(grow(q)) for q in p.v]; made.append(('tie', p, 'head'))
    if 'locks' in c: # loose strands: [[x, height, how far off the skin], ...] seen from the front, or [x, depth, height] with "free"
        p = Piece()
        for U in c['locks']:
            if U.get('lock'): # a flat tapered lock: wide where it leaves the hair, lying on what is under it
                n = 12; K = soft(path(U['path'], n), 2); T = np.linspace(0, 1, n); Q = np.array([grow([a, front(*[float(v) for v in grow([a, 0, d])[[0, 2]]]) if U.get('front') else b, d]) for a, b, d in K]); Q[:, 1] = [front(q[0], q[2]) for q in Q] if U.get('front') else Q[:, 1]
                hit = [tree.find_nearest(Vector(q)) for q in Q]; Q = soft(np.array([h[0][:] for h in hit]), 4); O = soft(np.array([h[1][:] for h in hit]), 6); O /= np.linalg.norm(O, axis=1, keepdims=True); D = np.gradient(Q, axis=0); D /= np.linalg.norm(D, axis=1, keepdims=True); S_ = np.cross(O, D); S_ /= np.linalg.norm(S_, axis=1, keepdims=True); w = U['wide'] * (1 - T ** U['taper']) ** .85 + .0005; h_ = np.minimum(U['thick'], w * .55) * np.minimum(1, .15 + T * 3); Q = Q + O * (U.get('off', 0) + U.get('free', 0) * T ** 2.5 - U.get('root', 0) * np.maximum(0, 1 - T * 3.5))[:, None]; tone = np.array(col['hair'], float)
                ring_ = np.linspace(0, 2 * math.pi, 8, False); p.grid([[Q[i] + S_[i] * w[i] * math.cos(a) + O[i] * h_[i] * (math.sin(a) + .25) for a in ring_] for i in range(n)], tone.tolist(), True, U.get('flip', False)); continue
            K = soft(path(U['path'], 13), 2); w = U['wide']; T = np.linspace(0, 1, 13); Q = np.array([grow([a, 0, b]) if False else grow([a, b, d]) for a, b, d in K]); on = lambda Q: np.array([[q[0], front(q[0], q[2]) - U.get('off', .003), q[2]] for q in Q]) if U.get('front') else np.array([np.array(h[0]) + np.array(h[1]) * U.get('off', .003) for h in (tree.find_nearest(Vector(q)) for q in Q)]); Q = on(Q); low_ = Q; Q = soft(Q, 8) if U.get('front') else Q; Q[:, 1] = np.minimum(Q[:, 1], low_[:, 1]) if U.get('front') else Q[:, 1]; Q = soft(Q, 3) + np.array([[math.copysign(U.get('free', 0) * (i / 12) ** 2.5 - U.get('root', 0) * max(0, 1 - i / 3), q[0]), 0, 0] for i, q in enumerate(Q)]); p.tube(Q, lambda t: w * (min(1, .15 + t * 3) * (1 - .9 * t ** U.get('taper', 1.6))), col['hair'], 6)
        made.append(('locks', p, 'head'))
    return made
