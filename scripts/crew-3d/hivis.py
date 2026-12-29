"""A hi-vis vest hung half on, over one shoulder, and a chain round the neck. For kit.py, in the raw figure's own space.
The vest is one sheet laid over the jacket from the front hem, over the shoulder, to the back hem. It bridges the seams of the jacket instead of sinking into them, and takes its weights from the cloth under it."""
import math, numpy as np
from mathutils import Vector
ORANGE, EDGE, TAPE, BACK = [236, 100, 16], [206, 66, 16], [150, 154, 164], [196, 84, 18]

def vest(c, Piece, tree, share):
    """in, out: [[how far along, x]] for the two edges, 0 at the front hem, 1 at the back hem. top: height of the line it turns over, y: how deep that line lies."""
    c = {'edgeOut': 0, **c}; p = Piece(); y0, z0 = c['y'], c['top']; low = c['hem']; gap = c.get('gap', .007); rows = c.get('rows', 46); r0 = .14
    long = [z0 - low[0], math.pi * r0, z0 - low[1]]; total = sum(long); S = np.linspace(0, 1, rows)
    def ray(s): # where along the sheet: the point on the turning line's height, and the way out
        d = s * total
        if d < long[0]: return low[0] + d, np.array([0, -1., 0])
        if d < long[0] + long[1]: a = (d - long[0]) / r0; return z0, np.array([0, -math.cos(a), math.sin(a)])
        return z0 - (d - long[0] - long[1]), np.array([0, 1., 0])
    xi, xo = (np.interp(S, *np.array(c[k], float).T) for k in ('in', 'out')); soft = lambda v: np.convolve(np.pad(v, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid'); xi, xo = soft(xi), soft(xo)
    v0, v1 = c['tape']; U = np.array([0, .045, .2, .36, v0, (v0 + v1) / 2, v1, .95, 1.]); R = np.zeros((rows, len(U))); X = xi[:, None] + (xo - xi)[:, None] * U
    for i, s in enumerate(S):
        z, d = ray(s)
        for j in range(len(U)):
            far = [] # the highest cloth anywhere in this square, or a puffed-up panel pokes through between two points
            for e in (-.5, -.25, 0, .25, .5):
                z, d = ray(min(1, max(0, s + e / (rows - 1)))); d = Vector(d)
                for k in (-.5, -.25, 0, .25, .5):
                    near = min(len(U) - 1, max(0, j + (1 if k > 0 else -1))); o = Vector((X[i, j] + (X[i, near] - X[i, j]) * abs(k), y0, z)); hit = tree.ray_cast(o + d * .3, -d)[0]
                    if hit: far.append((hit - o).dot(d))
            R[i, j] = (max(far) if c['edgeOut'] == 0 or j < len(U) - 2 else float(np.median(far))) if far else np.nan
    for i in range(rows): # past the side of the body it hangs from the last point it can lie on
        for j in range(1, len(U)):
            if np.isnan(R[i, j]) or R[i, j] < R[i, j - 1] - .05: R[i, j] = R[i, j - 1] - .012
    raw = R.copy(); q = np.pad(R, 2, 'edge'); R = np.max([q[a:a + rows, 2:-2] for a in range(5)], 0)
    for _ in range(3): q = np.pad(R, 1, 'edge'); R = q[1:-1, 1:-1] * .4 + (q[:-2, 1:-1] + q[2:, 1:-1]) * .2 + (q[1:-1, :-2] + q[1:-1, 2:]) * .1
    R = np.maximum(R, raw) + gap + c['edgeOut'] * np.array([0, 0, 0, 0, .1, .3, .7, 1, 1]); Q = np.zeros((rows, len(U), 3)); D = np.zeros((rows, 3))
    for i, s in enumerate(S): z, d = ray(s); D[i] = d; Q[i] = np.stack([X[i], np.full(len(U), y0), np.full(len(U), z)], 1) + R[i][:, None] * d
    for a in (0, -1): # the bottom corners are round
        for j, k in ((0, .024), (1, .009), (-1, .012), (-2, .004)): Q[a, j, 2] += k
    at = [ray(s) for s in S]; tapes = lambda i: any(lo <= Q[i:i + 2, :, 2].mean() <= hi for lo, hi in c['bands']) and abs(D[i][2]) < .3
    for i in range(rows - 1):
        band = tapes(i); high = Q[i:i + 2, :, 2].mean() > c['bands'][0][0]
        for j in range(len(U) - 1):
            edge = j in (0, len(U) - 2) or i in (0, rows - 2); tape = not edge and (band or (high and 4 <= j < 6)); p.add([Q[i, j], Q[i, j + 1], Q[i + 1, j + 1], Q[i + 1, j]], [(0, 1, 2, 3)], TAPE if tape else EDGE if edge else ORANGE)
    B = Q - D[:, None] * (gap * .8) # the underside, and the rolled edge that joins the two
    for i in range(rows - 1):
        for j in range(len(U) - 1): p.add([B[i, j], B[i + 1, j], B[i + 1, j + 1], B[i, j + 1]], [(0, 1, 2, 3)], BACK) if i in (0, rows - 2) or j in (0, len(U) - 2) else None
    ring = [(i, 0) for i in range(rows)] + [(rows - 1, j) for j in range(1, len(U))] + [(i, len(U) - 1) for i in range(rows - 2, -1, -1)] + [(0, j) for j in range(len(U) - 2, 0, -1)]
    for a, b in zip(ring, ring[1:] + ring[:1]): p.add([Q[a], Q[b], B[b], B[a]], [(0, 1, 2, 3)], EDGE)
    seen = {}
    def weigh(V): return np.array([seen[k] if (k := tuple(np.round(v, 5))) in seen else seen.setdefault(k, share(tree.find_nearest(Vector(v))[0], 40)) for v in V])
    return p, weigh

def chain(c, Piece, tree):
    """A round silver chain lying on the shirt: down from each side of the neck to the middle. path: [x, height] from the lowest point up one side; behind: the rest of the way round."""
    p = Piece(); K = np.array(c['path'], float); K = np.concatenate([K[:0:-1] * [-1, 1], K]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]; n = c.get('links', 44); t = np.linspace(0, s[-1], n); x, z = (np.interp(t, s, K[:, k]) for k in (0, 1))
    for _ in range(4): x[1:-1], z[1:-1] = (x[:-2] + 2 * x[1:-1] + x[2:]) / 4, (z[:-2] + 2 * z[1:-1] + z[2:]) / 4
    r = c.get('r', .0036); y = [tree.ray_cast(Vector((a, -1, b)), Vector((0, 1, 0)))[0].y for a, b in zip(x, z)]; Q = np.stack([x, y, z], 1)
    if 'behind' in c: B = np.array(c['behind'], float); Q = np.concatenate([B[::-1] * [-1, 1, 1], Q, B]) # on round the back of the neck, inside the collar, so it never just ends: [x, depth, height] outwards from the last point
    for _ in range(2): Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
    for i, q in enumerate(Q): at, way, _, _ = tree.find_nearest(Vector(q)); side = (Vector(q) - at).dot(way); Q[i] = q + np.array(way) * max(0, r * .8 - side)
    p.tube(Q, lambda u: r * (1.15 if round(u * (len(Q) - 1)) % 2 else .8), c.get('colour', [176, 180, 188]), 5); return p
