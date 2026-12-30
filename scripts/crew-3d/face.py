"""The last touches to a face, after paint and face shapes: its outline, brows as pieces of their own, and how the light sees its creases. For build.py; grey.py shows the same thing in plain grey in a few seconds, so a bad shape never costs a build.
Heights here are the raw figure's after headBigger."""
import math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))

def outline(F):
    """faceShape: lift [[height, how far up]], wide [[height, how much wider]], nose {at, by, r, up}, cant [[eye x, height], reach, angle]."""
    hs = np.linspace(.4, 1, 601); k = np.exp(-(np.arange(-40, 41) / 9) ** 2 / 2); k /= k.sum(); table = lambda t: np.convolve(np.pad(np.interp(hs, *zip(*t)), 40, 'edge'), k, 'valid'); up, wide = table(F['lift']), table(F['wide']); n = F['nose']; c = n['at']
    def warp(q):
        q = np.array(q, float); one = q.ndim == 1; q = q[None] if one else q; x, y, z = q.T.copy()
        near = np.exp(-((x - c[0]) / n['r'][0]) ** 2 - ((z - c[2]) / n['r'][1]) ** 2) * ss(-.1, -.14, y); k = n['by'] * near; g = ss(.05, -.03, y) * (np.abs(x) < .2)
        q[:, 0] += (c[0] - x) * k; q[:, 1] += np.maximum(0, c[1] - y) * k * .6; q[:, 2] += (c[2] - z) * k
        q[:, 0] *= 1 + np.interp(z, hs, wide) * g; q[:, 2] += (np.interp(z, hs, up) * (1 - near) + n['up'] * near) * g; return q[0] if one else q
    def canted(q): # cant [[eye x, height], how far round it, angle]: each eye turned a little about its own middle, outer corner up
        q = warp(q); one = q.ndim == 1; q = q[None] if one else q; (ex, ez), r, a = F['cant']; dx, dz = np.abs(q[:, 0]) - ex, q[:, 2] - ez; w = a * np.exp(-((dx ** 2 + (dz * 1.3) ** 2) / r ** 2) ** 2) * ss(.0, -.04, q[:, 1]); q[:, 2] += dx * w; return q[0] if one else q
    return canted if 'cant' in F else warp

def light(P, tri, E, eyes, fore):
    """Normals for the face that leave out its creases: the points stay where they are. Gives the normals and how much of each to use."""
    calm = (P[:, 1] < -.03) & (P[:, 2] > .56) & (P[:, 2] < .92) & (np.abs(P[:, 0]) < .15); m = calm * ss(.0, .03, np.hypot(P[:, 0] / 1.9, P[:, 2] - .635) - .025) * ss(-.03, -.06, P[:, 1])
    for ex, ez, hx, hz in eyes: m = m * ss(1.0, 1.3, np.hypot((P[:, 0] - ex) / hx, (P[:, 2] - ez) / hz))
    m = m * (1 - np.exp(-(P[:, 0] / .034) ** 4 - ((P[:, 2] - .665) / .034) ** 4)); fn = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, tri[:, k], fn)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    top = ss(fore, fore + .02, P[:, 2]) * (P[:, 1] < -.03); N[:, 2] = N[:, 2] * (1 - top) + np.clip(N[:, 2], -.1, .12) * top; m = np.maximum(m, top) # squeezed in under the hat the forehead tips to the sky and shines
    for _ in range(26):
        s = N.copy(); np.add.at(s, E[:, 0], N[E[:, 1]]); np.add.at(s, E[:, 1], N[E[:, 0]]); s /= np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-12); N = N * (1 - m[:, None]) + s * m[:, None]
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); return N, m

def brows(spec, P, tri, D, keys):
    """Each brow a smooth solid piece lying on the finished skin: along [[x, height] four times], nose end first. It moves with the skin under it. Gives points, faces and moves."""
    tree = BVHTree.FromPolygons([Vector(p) for p in P], tri.tolist()); pts, faces, mv = [], [], {k: [] for k in keys}; A, B = 30, 7
    for along in spec['along']:
        x, z = np.array(along, float).T; t0 = (x - x[0]) / (x[-1] - x[0]); fz = np.polyfit(t0, z, 3); n = len(pts); s = 1 if x[-1] > x[0] else -1
        for a in range(A):
            t = a / (A - 1); cx, cz = x[0] + (x[-1] - x[0]) * t, np.polyval(fz, t); d = np.array([x[-1] - x[0], np.polyval(np.polyder(fz), t)]); d /= np.linalg.norm(d); up = np.array([-d[1], d[0]]) * s
            h = spec['half'] * (1 - spec.get('taper', .86) * float(ss(.42, 1, t))) * ((.8 + .2 * math.sqrt(min(1, a / 1.5))) if 'inner' not in spec else math.sqrt(max(.02, 1 - (1 - min(1, t / spec['inner'])) ** 2)))
            for b in range(B):
                u = b / (B - 1) * 2 - 1; q = np.array([cx, cz]) + up * u * h; hit, _, f, _ = tree.ray_cast(Vector((q[0], -1, q[1])), Vector((0, 1, 0))); p = np.array(hit); end = min(1, a / 1.5, (A - 1 - a) / 1.5)
                pts.append(p + np.array([0, -.0012 - spec.get('thick', .003) * math.sqrt(max(0, 1 - u * u)) * (.35 + .65 * end), 0])); i = tri[f]; e1, e2, v = P[i[1]] - P[i[0]], P[i[2]] - P[i[0]], p - P[i[0]]; m = np.array([[e1 @ e1, e1 @ e2], [e1 @ e2, e2 @ e2]]); w1, w2 = np.linalg.solve(m, [v @ e1, v @ e2]); w = np.array([1 - w1 - w2, w1, w2])
                for k in keys: mv[k].append(w @ D[k][i])
        for k in keys: # each slice of the brow moves as one, and the slices follow a smooth line, or a lifted brow goes wavy
            m = np.array(mv[k][n:]).reshape(A, B, 3).mean(1); tt = np.linspace(0, 1, A); m = np.stack([np.polyval(np.polyfit(tt, m[:, j], 2), tt) for j in range(3)], 1); mv[k][n:] = list(np.repeat(m, B, 0))
        gone = next((q[1:] for q in spec.get('slit', []) if q[0] == s), None) # a slit shaved through one brow: [side, from slice, to slice], 1 is the left brow
        for a in range(A - 1):
            if gone and gone[0] <= a < gone[1]: continue
            for b in range(B - 1):
                i = n + a * B + b; q = (i, i + B, i + B + 1, i + 1); q = q if s > 0 else q[::-1]; faces += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
    return pts, faces, mv
