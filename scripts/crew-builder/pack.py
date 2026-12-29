"""Puts every part for background people into one file. blender -b --factory-startup -P pack.py -- WORKDIR (after heads.py, hair.py and bodies.py)
people.bin: a length, a JSON list of what is inside, then the numbers and pictures. src/render/crowd-people.ts reads it."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
from mathutils.kdtree import KDTree
import math, hashlib
OUT = sys.argv[sys.argv.index('--') + 1]; Z = np.load(OUT + '/fits.npz'); F = np.load(OUT + '/faces.npz'); HZ = np.load(OUT + '/hair.npz'); T0, mean, P0 = F['T'], F['mean'], F['P']; FACES = json.load(open(HERE + '/faces.json')); GAR = json.load(open(HERE + '/garments.json')); STY = json.load(open(HERE + '/hair.json')); C0 = Crew('terry')
E0 = edges(T0); k0, m0 = Z['km_terry'][0], Z['km_terry'][1:]; EYE = np.array([0, 1.55, .09]); M = lambda p: (np.asarray(p) - EYE) / k0 * .985 + m0 # the clean head's own space to metres on the plain frame
data, head = [], {'arrays': {}, 'images': {}}
def put(name, a, kind):
    a = np.ascontiguousarray(np.asarray(a).astype(kind)); pad = -sum(map(len, data)) % 4; data.append(b'\0' * pad); head['arrays'][name] = [kind, sum(map(len, data)), list(a.shape)]; data.append(a.tobytes())
SC = 15000; pos = lambda n, a: put(n, np.clip(np.round(np.asarray(a) * SC), -32767, 32767), 'int16'); nrm = lambda n, a: put(n, np.round(np.asarray(a) * 127), 'int8'); unit = lambda n, a: put(n, np.round(np.clip(a, 0, 1) * 255), 'uint8')
tp = tree_of(P0, T0)
def bary(tr, P, T, p):
    h, _, f, _ = tr.find_nearest(Vector(p)); a, b, c = P[T[f]]; v0, v1, v2 = b - a, c - a, np.array(h) - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; k = d00 * d11 - d01 * d01 or 1e-12; v, w = (d11 * d20 - d01 * d21) / k, (d00 * d21 - d01 * d20) / k; q = np.clip([1 - v - w, v, w], 0, 1); return T[f], q / q.sum()
mark = {k[5:]: bary(tp, P0, T0, F[k]) for k in F.files if k.startswith('base_')}; at = lambda q, n: mark[n][1] @ q[mark[n][0]]
people = {f['name']: F['F_' + f['name']] for f in FACES}
# ---- light and dark, warm places, lips and beard, on the clean head
n0 = normals(mean, T0); tm = tree_of(mean, T0); rng = np.random.default_rng(3); rays = rng.normal(size=(64, 3)); rays /= np.linalg.norm(rays, axis=1, keepdims=True); ao = np.zeros(len(mean))
for i in range(len(mean)):
    d = rays * np.sign(rays @ n0[i])[:, None]; w = d @ n0[i]; o = Vector(mean[i] + n0[i] * .0008); ao[i] = sum(w[j] * (1 if (h := tm.ray_cast(o, Vector(d[j]), .06))[0] is None else min(1, h[3] / .06) * .8) for j in range(64)) / w.sum()
ao = even(ao[:, None], E0, 1., 1)[:, 0]; near = lambda n, r: np.exp(-(((mean - at(mean, n)) / r) ** 2).sum(1)); lipsy = [at(mean, f'm_{i}') for i in range(7)]; ex = at(mean, 'e_0_0')
warm = np.clip(.75 * (near('n_0', .017) + near('n_6', .012) + near('n_7', .012)) + sum(.75 * np.exp(-(((mean - [s * .046, 1.507, .075]) / [.024, .017, .03]) ** 2).sum(1)) for s in (1, -1)) + .8 * F['hairy'] * 0 + sum(.7 * near(f'ear_{s}', .024) for s in (0, 1)), 0, 1)
my = np.interp(np.abs(mean[:, 0]), [abs(p[0]) for p in lipsy[3:]] if abs(lipsy[3][0]) < abs(lipsy[6][0]) else [abs(p[0]) for p in lipsy[3::-1]], [p[1] for p in lipsy[3:]]); wide = max(abs(p[0]) for p in lipsy); dy = mean[:, 1] - my; t = np.clip(np.abs(mean[:, 0]) / wide, 0, 1); hi, lo = .0068 * np.sqrt(np.maximum(0, 1 - t ** 1.7)) + .0004, .0088 * np.sqrt(np.maximum(0, 1 - t ** 2.2)) + .0004
lip = (mean[:, 2] > .05) * (np.abs(mean[:, 0]) < wide * 1.05) * np.where(dy > 0, 1 - ss(.8, 1.25, dy / hi), 1 - ss(.8, 1.2, -dy / lo))
chin, tip = at(mean, 'c_2')[1], at(mean, 'n_5')[1]; ax = np.abs(mean[:, 0]); earz = at(mean, 'ear_0')[2]; edge = np.interp(ax, [0, .02, .035, .055, .075, .095], [tip - .001, tip - .003, 1.487, 1.482, 1.50, 1.54]); beard = (1 - ss(-.004, .004, mean[:, 1] - edge)) * ss(chin - .03, chin - .012, mean[:, 1]) * ss(earz + .006, earz + .022, mean[:, 2]) * (1 - np.clip(lip * 1.5, 0, 1)); beard = even(beard[:, None], E0, 1., 1)[:, 0]
# ---- two sizes of head; the face keeps its detail, the back of the skull gives it up
me = bpy.data.meshes.new('head'); me.from_pydata(mean.tolist(), [], T0.tolist()); ob = bpy.data.objects.new('head', me); bpy.context.scene.collection.objects.link(ob); keep = np.clip(.15 + .85 * ss(.0, .05, mean[:, 2]) * ss(chin - .01, chin + .01, mean[:, 1]) * (1 - ss(1.585, 1.61, mean[:, 1])), 0, 1); vg = ob.vertex_groups.new(name='k'); [vg.add([i], float(1 - .97 * keep[i]), 'REPLACE') for i in range(len(mean))]
bones = C0.names; ix = bones.index; NK, HD = C0.at('neck'), C0.at('head'); heads = {}
def weights(p):
    """Which of chest, neck and head carries a place, by how high it is."""
    y = np.asarray(p)[:, 1]; h = ss(HD[1] - .055, HD[1] + .012, y); c = 1 - ss(NK[1] - .035, NK[1] + .03, y); return np.stack([c, (1 - c) * (1 - h), (1 - c) * h], 1)
for lod, tris, power in (('near', 4600, .9), ('far', 500, .55)):
    md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = tris / len(T0); md.vertex_group = 'k' if lod == 'near' else ''; md.vertex_group_factor = power; md.use_collapse_triangulate = True; lw = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); lw.calc_loop_triangles(); LP = np.array([v.co[:] for v in lw.vertices]); LT = np.array([q.vertices[:] for q in lw.loop_triangles]); ob.modifiers.clear(); B = [bary(tm, mean, T0, p) for p in LP]; I, W = np.array([b[0] for b in B]), np.array([b[1] for b in B]); on = lambda a: (a[I] * (W[..., None] if a.ndim > 1 else W)).sum(1); off = LP - on(mean)
    # the neck goes on down inside the collar and spreads into the chest
    full_tree, LT0 = tree_of(LP, LT), LT; LT = LT[LP[LT].mean(1)[:, 1] > 1.386]; L = 24 if lod == 'near' else 9; n = len(LP); rings = ((.0, 1., 1.), (-.018, 1.012, 1.01), (-.036, 1.06, 1.04), (-.063, 1.27, 1.14), (-.103, 1.5, 1.28)) if lod == 'near' else ((.0, 1., 1.), (-.069, 1.25, 1.14)); extra = [q for r in range(len(rings) - 1) for i in range(L) for q in ((n + r * L + (i + 1) % L, n + r * L + i, n + (r + 1) * L + i), (n + r * L + (i + 1) % L, n + (r + 1) * L + i, n + (r + 1) * L + (i + 1) % L))]
    TT = np.vstack([LT, extra]); allP = {}; mid0 = np.array([0, 1.394, mean[(np.abs(mean[:, 1] - 1.394) < .012)][:, 2].mean()]); dirs = [np.array([np.sin(a), 0, np.cos(a)]) for a in np.linspace(0, 2 * np.pi, L, False)]; ringB = [bary(full_tree, LP, LT0, np.array(full_tree.ray_cast(Vector(mid0 + d * .2), Vector(-d))[0])) for d in dirs]
    def full(q):
        base = on(q) + off; ring = np.array([w @ base[i] for i, w in ringB]); mid = ring.mean(0); out = [base]
        for y, sx, sz in rings: out.append((ring - mid) * [sx * (.985 if y == 0 else 1), 0, sz * (.985 if y == 0 else 1)] + mid + [0, y, .006 * -y / .045])
        return M(np.vstack(out))
    g = full(mean)
    en = normals(g, np.array(extra)); f_ = [en[i] @ (g[i] - g[n:n + L].mean(0)) for i in range(n, n + L)]; TT = np.vstack([LT, [t_[::-1] for t_ in extra]]) if np.mean(f_) < 0 else TT; ext = lambda a, v=None: np.concatenate([a, np.tile(np.array([w @ a[i] for i, w in ringB]) if v is None else np.full(L, v), len(rings))])
    extraT = TT[len(LT):]; print('head', lod, len(LT), 'neck ring', L, len(TT)); put(f'head_{lod}_T', TT, 'uint16'); unit(f'head_{lod}_paint', np.stack([ext(on(ao)), ext(on(warm)), ext(on(lip)), ext(on(beard), 0)], 1)); unit(f'head_{lod}_W', weights(g))
    heads[lod] = dict(P=LP, T=LT0, full=full)
    for f, q in people.items(): p = full(q); pos(f'head_{lod}_P_{f}', p); nrm(f'head_{lod}_N_{f}', np.vstack([(lambda a: a / np.linalg.norm(a, axis=1, keepdims=True))(on(normals(q, T0))), normals(p, extraT)[len(LP):]]))
    for s in STY: unit(f'cover_{lod}_{s}', ext(on(HZ[s + '_cover']), 0))
# ---- eyes, brows, lashes and the line of the mouth: clean shapes of their own, lying on each face
def features(q, f, lod):
    tr = tree_of(q, T0) if lod == 'near' else tree_of(farP(q), heads['far']['T']); lift = .0007 if lod == 'near' else .0016; fem = f.get('fem', 0); V, S, N, C, sh, TR = [], [], [], [], [], []
    def on_(x, y, up): h, n, _, _ = tr.ray_cast(Vector((x, y, 1)), Vector((0, 0, -1))); return (np.array(h) + np.array(n) * up, np.array(n)) if h else (np.array([x, y, .09]), np.array([0, 0, 1.]))
    def add(pts, cls, shade, faces, shut):
        n = len(V)
        for (p, nn), s, z in zip(pts, shade, shut): V.append(p); N.append(nn); C.append(cls); sh.append(s); S.append(z)
        TR.extend([tuple(i + n for i in t_) for t_ in faces])
    K = 24 if lod == 'near' else 8
    for e, s in ((0, 1), (1, -1)):
        c = at(q, f'e_{e}_0'); R = np.array([at(q, f'e_{e}_{1 + i}') for i in range(12)]); a = np.arange(12) * np.pi / 6; ang = np.linspace(0, 2 * np.pi, K, False); rx = np.interp(ang, np.append(a, 2 * np.pi), np.append(R[:, 0], R[0, 0]) - c[0]); 
        co = np.cos(np.outer(ang, np.arange(4))); si = np.sin(np.outer(ang, np.arange(4))); A = np.hstack([np.cos(np.outer(a, np.arange(4))), np.sin(np.outer(a, np.arange(1, 4)))]); fx, fy = np.linalg.lstsq(A, R[:, 0] - c[0], rcond=None)[0], np.linalg.lstsq(A, R[:, 1] - c[1], rcond=None)[0]; B = np.hstack([co, si[:, 1:]]); wide_ = f.get('eye', 1.); rx, ry = B @ fx * .97, B @ fy * .97 * wide_; low = ry.min() * .8
        sx = c[0]; shutp = lambda x, up: on_(x, c[1] + low + .0006, up)[0]; fan = lambda k0_, K_: [(k0_, 1 + i, 1 + (i + 1) % K_) for i in range(K_)]; flip = lambda fs: [t_[::-1] for t_ in fs] if s < 0 else fs
        def disc(cx, cy, rr, cls, up, tone, n_, inside=True):
            pts, sd = [on_(cx, cy, up)], [tone(0, 0)]; shut = [shutp(cx, 0)]; outer = []
            for t_ in np.linspace(0, 2 * np.pi, n_, False): # never past the lids
                dx, dy = np.cos(t_), np.sin(t_); r_ = rr
                if inside:
                    for g_ in np.linspace(rr, 0, 24):
                        X, Y = (cx + dx * g_ - c[0]) * s, cy + dy * g_ - c[1]; ph = np.arctan2(Y / max(1e-6, np.ptp(ry) / 2), X / max(1e-6, np.ptp(rx) / 2)); lim = np.hypot(np.interp(ph % (2 * np.pi), np.append(ang, 2 * np.pi), np.append(rx * s, rx[0] * s)), np.interp(ph % (2 * np.pi), np.append(ang, 2 * np.pi), np.append(ry, ry[0])))
                        if np.hypot(X, Y) <= lim * .985: r_ = g_; break
                outer.append((dx, dy, r_))
            for h_ in ((.5, 1.) if lod == 'near' else (1.,)):
                for dx, dy, r_ in outer: x, y = cx + dx * r_ * h_, cy + dy * r_ * h_; pts.append(on_(x, y, up)); sd.append(tone(dx * h_, dy * h_)); shut.append(shutp(x, 0))
            add(pts, cls, sd, [(0, 1 + i, 1 + (i + 1) % n_) for i in range(n_)] + ([q_ for i in range(n_) for q_ in ((1 + i, 1 + n_ + i, 1 + n_ + (i + 1) % n_), (1 + i, 1 + n_ + (i + 1) % n_, 1 + (i + 1) % n_))] if lod == 'near' else []), shut)
        # white, darker under the top lid
        ringN = (0, .55, 1.) if lod == 'near' else (0, 1.); pts, sd, shut, fs = [on_(c[0], c[1], lift)], [1.], [shutp(c[0], 0)], fan(0, K)
        for j, r_ in enumerate(ringN[1:]):
            for i in range(K): pts.append(on_(c[0] + rx[i] * r_, c[1] + ry[i] * r_, lift)); sd.append(1 - .42 * max(0, np.sin(ang[i])) * r_ ** 2 - .12 * abs(np.cos(ang[i])) * r_); shut.append(shutp(c[0] + rx[i] * r_, 0))
            if j: b0, b1 = 1 + (j - 1) * K, 1 + j * K; fs = fs + [q_ for i in range(K) for q_ in ((b0 + i, b1 + i, b1 + (i + 1) % K), (b0 + i, b1 + (i + 1) % K, b0 + (i + 1) % K))]
        add(pts, 4, sd, flip(fs), shut); hy = np.ptp(ry) / 2; ir = f.get('iris', .0128) * (1.04 if fem else 1); cx, cy = c[0] - s * .0014, c[1] + (ry.max() + ry.min()) / 2 + .0022
        disc(cx, cy, ir, 7, lift * 2.2, lambda x, y: .2, 20 if lod == 'near' else 8); disc(cx, cy, ir * .87, 5, lift * 3., lambda x, y: .95 - .5 * y, 20 if lod == 'near' else 8)
        disc(cx, cy, ir * .47, 6, lift * 3.8, lambda x, y: 1., 14 if lod == 'near' else 6)
        if lod == 'near': disc(cx - ir * .32, cy + ir * .38, ir * .22, 8, lift * 4.6, lambda x, y: 1., 8, False)
        # upper lid: a dark line, thicker with a flick for some
        nL = 13 if lod == 'near' else 5; th = np.linspace(-.12 if fem else 0.05, np.pi - .05, nL); X = np.interp(th % (2 * np.pi), np.append(ang, 2 * np.pi), np.append(rx, rx[0])); Y = np.interp(th % (2 * np.pi), np.append(ang, 2 * np.pi), np.append(ry, ry[0])); w = (.0032 if fem else .0021) * (.35 + .65 * np.sin(np.clip(th, 0, np.pi)) ** .6) * (1 + (.5 if fem else 0) * np.cos(th)); pts, shut = [], []
        for i in range(nL):
            for o in (-.0004, w[i]): dx, dy = np.cos(th[i]) * o * s, np.sin(max(th[i], .35)) * o; fl = (.0035 if fem and i == 0 else 0) * (o > 0); pts.append(on_(c[0] + X[i] + dx + fl * s, c[1] + Y[i] + dy + fl * .5, lift * 3.4)); shut.append(on_(c[0] + X[i] + dx, c[1] + low + dy * .8 - .0014 * np.sin(max(0, th[i])), lift * 3.4)[0])
        add(pts, 3, [1.] * len(pts), flip([q_ for i in range(nL - 1) for q_ in ((2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2))]), shut)
        # brow: full in the middle, tapered at the ends
        b = {**dict(thick=.0052 if fem else .0078, up=.0118, tilt=0., arch=.004 if fem else .002, long=1.0), **f.get('brow', {})}; nB = 9 if lod == 'near' else 4; u = np.linspace(0, 1, nB); hx = np.ptp(rx) / 2; top = c[1] + ry.max() + b['up']; pts = []
        for i in range(nB):
            x = c[0] + s * (-hx * .92 + u[i] * hx * 2.05 * b['long']); y = top + b['arch'] * np.sin(np.pi * min(1, u[i] * 1.15) ** 1.2) - .0052 * u[i] ** 2.4 + b['tilt'] * (u[i] - .5); wd = b['thick'] * (.62 + .38 * min(1, u[i] * 4)) * (1 - .72 * ss(.45, 1, u[i]))
            for v in ((-.5, 0, .5) if lod == 'near' else (-.5, .5)): pts.append(on_(x, y + v * wd, lift * (1. if abs(v) > .1 else 3.6)))
        r_ = 3 if lod == 'near' else 2; add(pts, 2, [1.] * len(pts), flip([q_ for i in range(nB - 1) for j in range(r_ - 1) for q_ in ((r_ * i + j, r_ * (i + 1) + j, r_ * (i + 1) + j + 1), (r_ * i + j, r_ * (i + 1) + j + 1, r_ * i + j + 1))]), [p[0] for p in pts])
    mo = np.array([at(q, f'm_{i}') for i in range(7)]); nM = 13 if lod == 'near' else 4; x = np.linspace(mo[0, 0], mo[-1, 0], nM) * 1.04; o_ = np.argsort(mo[:, 0]); y = np.interp(x, mo[o_, 0], mo[o_, 1]) + f.get('smile', .0014) * np.abs(x / mo[0, 0]) ** 2; pts = []
    for i in range(nM): wd = .0013 * (.4 + .6 * np.sin(np.pi * np.clip(i / (nM - 1), .06, .94)) ** .6) * (1 if lod == 'near' else 1.6); pts += [on_(x[i], y[i] + wd, lift * 1.4), on_(x[i], y[i] - wd, lift * 1.4)]
    fs = [q_ for i in range(nM - 1) for q_ in ((2 * i, 2 * i + 1, 2 * i + 3), (2 * i, 2 * i + 3, 2 * i + 2))]; add(pts, 9, [1.] * len(pts), fs if x[1] > x[0] else [t_[::-1] for t_ in fs], [p[0] for p in pts])
    V, N = np.array(V), np.array(N); TR = np.array(TR); fn = np.cross(V[TR[:, 1]] - V[TR[:, 0]], V[TR[:, 2]] - V[TR[:, 0]]); TR = np.where((fn[:, 2] < 0)[:, None], TR[:, ::-1], TR); return V, np.array(S), N, np.array(C), np.array(sh), TR
farB = [bary(tm, mean, T0, p) for p in heads['far']['P']]
def farP(q): return np.array([w @ (q[i] - mean[i]) for i, w in farB]) + heads['far']['P']
for lod in ('near', 'far'):
    for f in FACES:
        q = people[f['name']]; V, S, N, C, sh, TR = features(q, f, lod); pos(f'feat_{lod}_P_{f["name"]}', M(V)); nrm(f'feat_{lod}_N_{f["name"]}', N); put(f'feat_{lod}_T_{f["name"]}', TR, 'uint16')
        if lod == 'near': pos(f'feat_near_S_{f["name"]}', M(S))
        if f is FACES[0]: put(f'feat_{lod}_C', C, 'uint8'); unit(f'feat_{lod}_shade', sh); print('features', lod, len(TR))
# ---- hair, tied to the clean head so it moves out and in with each face
kd = KDTree(len(mean)); [kd.insert(Vector(p), i) for i, p in enumerate(mean)]; kd.balance()
def follow(H): # how far each lock is carried by each face
    B = [kd.find_n(Vector(p), 8) for p in H]; I = np.array([[x[1] for x in b] for b in B]); D = np.array([[x[2] for x in b] for b in B]); W = 1 / (D + .006) ** 2; W /= W.sum(1, keepdims=True); return lambda q: H + ((q - mean)[I] * W[..., None]).sum(1)
for s in STY:
    for lod in ('near', 'far'):
        H, T, N = (HZ[f'{s}_{lod}_{k}'] for k in 'PTN'); go = follow(H); put(f'hair_{lod}_T_{s}', T, 'uint16'); nrm(f'hair_{lod}_N_{s}', N)
        d = np.array([(p - np.array(h[0])) @ np.array(h[1]) for p in H for h in [tm.find_nearest(Vector(p))]]); y = H[:, 1]; unit(f'hair_{lod}_shade_{s}', np.clip(.62 + .38 * ss(-.002, .02, d) , 0, 1) * (.86 + .14 * ss(1.46, 1.62, y)))
        w = weights(M(H)); w = np.where((H[:, 1] > 1.44)[:, None], [0, 0, 1], w); unit(f'hair_{lod}_W_{s}', w)
        for f, q in people.items(): pos(f'hair_{lod}_P_{s}_{f}', M(go(q)))
# ---- hats and headset, fitted to each skull
def skull_of(q):
    b = np.abs(q[:, 1] - 1.605) < .012; wx = np.percentile(np.abs(q[b][:, 0]), 97); f, r = q[b][:, 2].max(), q[b][:, 2].min(); return np.array([0, 1.588, (f + r) / 2]), np.array([wx, q[:, 1].max() - 1.588, (f - r) / 2])
HATS = {'hardhat': dict(tip=-9, rim=.10, f=1.17), 'beanie': dict(tip=-13, rim=-.02, f=1.09), 'cap': dict(tip=-7, rim=.06, f=1.085)}
def frame(tip): a = np.radians(tip); return np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
class Kit:
    def __init__(s): s.v, s.t, s.c, s.s = [], [], [], []
    def rows(s, rows, cls, shade=None, loop=True):
        n0_, n = len(s.v), len(rows[0])
        for j, r in enumerate(rows): s.v += [np.asarray(p, float) for p in r]; s.c += [cls] * n; s.s += [1.] * n if shade is None else list(np.broadcast_to(shade[j], n))
        for a in range(len(rows) - 1):
            for b in range(n if loop else n - 1): i, j, k, l = n0_ + a * n + b, n0_ + a * n + (b + 1) % n, n0_ + (a + 1) * n + (b + 1) % n, n0_ + (a + 1) * n + b; s.t += [(i, j, k), (i, k, l)]
    def cap(s, p, cls): n = len(s.v); s.v.append(np.asarray(p, float)); s.c.append(cls); s.s.append(1.); return n
def round_kit(name, mid, size, lod):
    k = Kit(); h = HATS[name]; R = frame(h['tip']); near_ = lod == 'near'; N = 40 if near_ else 12; A = np.linspace(0, 2 * np.pi, N, False); e = lambda v: np.sign(v) * np.abs(v) ** (2 / 2.25)
    def shell(a, y, f): # y in heads: 0 at the band, 1 at the crown
        c = max(0., 1 - max(0, y) ** 2.25) ** (1 / 2.25); return mid + R @ (np.array([e(np.sin(a)) * c, y, e(np.cos(a)) * c]) * size * f)
    r = h['rim']; ups = lambda n, a=0.: [r + (1 - r) * np.sin(np.pi / 2 * (a + (1 - a) * i / n)) for i in range(n)] + [1.]
    if name == 'hardhat':
        ys = ups(9 if near_ else 3); ridge = lambda a, y: h['f'] + (.028 * (abs(np.sin(a)) * (1 - y ** 2.25) ** .44 * 1.0 < .16) * min(1, 4 * (1 - abs(y - .55))) if near_ else 0); k.rows([[shell(a, y, ridge(a, y)) for a in A] for y in ys], 0, [.93 + .07 * y for y in ys])
        rim = lambda out, dy: [mid + R @ (np.array([e(np.sin(a)) * h['f'] * (1 + out * (.10 + .30 * max(0, np.cos(a)) ** 3)), r * h['f'] + dy - .10 * out * max(0, np.cos(a)) ** 2, e(np.cos(a)) * h['f'] * (1 + out * (.10 + .42 * max(0, np.cos(a)) ** 3))]) * size) for a in A]
        k.rows([rim(0, .06), rim(.55, .035), rim(1, -.01), rim(1, -.07), rim(0, -.06)] if near_ else [rim(0, .05), rim(1, -.02), rim(0, -.07)], 0, [.95, 1, 1, .55, .3] if near_ else [1, .95, .4]); k.rows([rim(0, -.05), [shell(a, r - .02, .98) for a in A]], 1)
    elif name == 'beanie':
        ys = ups(9 if near_ else 3); rib = np.array([1 - .13 * (i % 2) for i in range(N)]) if near_ else 1.; k.rows([[shell(a, y, h['f'] + .05 * y * (1 - y) + (.012 * (i % 2) if near_ else 0) + .06 * max(0, y - .7)) for i, a in enumerate(A)] for y in ys], 0, [rib * (.94 + .06 * y) for y in ys]); cu = [(r - .10, .99), (r - .10, 1.13), (r + .06, 1.165), (r + .24, 1.15), (r + .27, 1.08)] if near_ else [(r - .1, 1.0), (r + .02, 1.16), (r + .27, 1.12)]
        k.rows([[shell(a, y, f + (.014 * (i % 2) if near_ else 0)) for i, a in enumerate(A)] for y, f in cu], 0, [rib * .5] + [rib * .9] * (len(cu) - 1))
    else:
        ys = ups(8 if near_ else 3); k.rows([[shell(a, y, h['f'] + .035 * y * (1 - y)) for a in A] for y in ys], 0, [.95 + .05 * y for y in ys]); k.rows([[shell(a, r, .98) for a in A], [shell(a, r - .07, 1.06) for a in A], [shell(a, r, h['f'] + .004) for a in A]], 0, [.4, .7, .9])
        B = np.linspace(-1.0, 1.0, 13 if near_ else 6); edge_ = lambda t, up: [mid + R @ (np.array([e(np.sin(a)) * h['f'], r + .02 - t * .26 - .16 * (abs(a) / 1.0) ** 2 * t + up, e(np.cos(a)) * h['f'] + t * .72 * (1 - (abs(a) / 1.0) ** 2.6)]) * size) for a in B]
        k.rows([edge_(0, .02), edge_(.5, .03), edge_(1, .02), edge_(1, -.03), edge_(0, -.03)] if near_ else [edge_(0, .02), edge_(1, .02), edge_(0, -.04)], 0, [.95, 1, 1, .5, .4] if near_ else [.95, 1, .5], False)
    return k
def headset(q, mid, size, lod, hat):
    k = Kit(); near_ = lod == 'near'; n = 16 if near_ else 6
    ears = [at(q, 'ear_0'), at(q, 'ear_1')]; ears = ears if ears[0][0] > 0 else ears[::-1]
    for s, ear in zip((1, -1), ears):
        c = ear * [1, 1, 1] + [s * -.004, -.004, .010]; T = np.linspace(0, 2 * np.pi, n, False); ring = lambda r, d: [c + [s * d, np.sin(t) * r * 1.2, np.cos(t) * r] for t in T]
        k.rows([ring(.022, -.012), ring(.0265, -.008), ring(.0265, .004)] if near_ else [ring(.026, -.012), ring(.026, .004)], 1); k.rows([ring(.0265, .004), ring(.024, .013), ring(.014, .017), ring(.0005, .0175)] if near_ else [ring(.026, .004), ring(.018, .016), ring(.0005, .017)], 2)
        if hat: # clipped to the side of the hat
            top = np.array([s * size[0] * 1.2, mid[1] + .012, c[2]]); k.rows([[c + [s * .006, .015, -.006], top + [0, 0, -.006]], [c + [s * .012, .015, 0], top + [s * .005, 0, 0]], [c + [s * .006, .015, .006], top + [0, 0, .006]]], 1, None, False)
    if not hat:
        nB = 17 if near_ else 6; t = np.linspace(0, np.pi, nB); f = 1.17; path = [np.array([np.cos(a) * max(size[0] * f, 0) if abs(np.cos(a)) < .97 else np.sign(np.cos(a)) * (ears[0][0] + .002), mid[1] - .045 + np.sin(a) ** .8 * (size[1] * f + .045), ears[0][2] + .012 + .012 * np.sin(a)]) for a in t]; path[0], path[-1] = ears[0] + [.004, .012, .01], ears[1] + [-.004, .012, .01]
        up = lambda i: (lambda v: v / np.linalg.norm(v))(path[i] - (mid - [0, .03, 0])); k.rows([[p + [0, 0, z] + up(i) * o for i, p in enumerate(path)] for z, o in ((-.008, 0), (-.007, .005), (.007, .005), (.008, 0), (-.008, 0))] if near_ else [[p + [0, 0, z] + up(i) * o for i, p in enumerate(path)] for z, o in ((-.008, 0), (0, .006), (.008, 0))], 1, None, False)
    a, b = ears[0] + [.006, -.018, .018], at(q, 'm_0' if at(q, 'm_0')[0] > 0 else 'm_6') + [.006, -.010, .016]; m = 7 if near_ else 3; pts = [a * (1 - t) + b * t + np.array([.012, -.012, 0]) * np.sin(np.pi * t) for t in np.linspace(0, 1, m)]; k.rows([[p + np.array([0, np.cos(g), np.sin(g)]) * .0021 for g in np.linspace(0, 2 * np.pi, 5 if near_ else 3, False)] for p in pts], 2)
    d = (pts[-1] - pts[-2]) / np.linalg.norm(pts[-1] - pts[-2]); u = np.cross(d, [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); T = np.linspace(0, 2 * np.pi, 8 if near_ else 4, False); k.rows([[pts[-1] + d * z + (u * np.cos(t) + w * np.sin(t)) * r for t in T] for z, r in (((-.002, .003), (.001, .0065), (.012, .007), (.017, .001)) if near_ else ((0, .006), (.016, .001)))], 1); return k
def ship(name, ks):
    """The same shape on every face: only the places differ."""
    for i, (f, k) in enumerate(ks.items()):
        V, T = np.array(k.v), np.array(k.t)
        if i == 0:
            mid_, _ = skull_of(people[f]); n = normals(V, T); fc = V[T].mean(1); fnn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); print(name, len(T), 'facing out', round(float(np.mean(((fc - mid_) * fnn).sum(1) > 0)), 2)); flip = name.split('_')[0] != 'headset' and np.mean(((fc - mid_) * fnn).sum(1) > 0) < .5; T1 = T[:, ::-1] if flip else T; put(name + '_T', T1, 'uint16'); put(name + '_C', k.c, 'uint8'); unit(name + '_shade', k.s)
        pos(f'{name}_P_{f}', M(V)); nrm(f'{name}_N_{f}', normals(V, T1))
sk = {f: skull_of(q) for f, q in people.items()}; head['hats'] = {k: {'tip': v['tip'], 'rim': v['rim'], 'room': v['f'] - .035} for k, v in HATS.items()}; head['skulls'] = {f: {'mid': M(m).round(5).tolist(), 'size': (s / k0 * .985).round(5).tolist()} for f, (m, s) in sk.items()}
for lod in ('near', 'far'):
    for h in HATS: ship(f'{h}_{lod}', {f: round_kit(h, *sk[f], lod) for f in people})
    for hat in (0, 1): ship(f'headset{"hat" if hat else ""}_{lod}', {f: headset(q, *sk[f], lod, hat) for f, q in people.items()})
# ---- clothes
def slim(W): o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w = w / w.sum(1, keepdims=True); q = np.floor(w * 255 + .5).astype(int); q[:, 0] += 255 - q.sum(1); return np.where(q > 0, o, 0), q
head['clothes'] = {}
for g, c in GAR.items():
    z = np.load(f'{OUT}/{g}.npz'); part = c['part']; head['clothes'][g] = {'part': part, 'vest': bool(c.get('vest')) or 'vest' in c['mine'], 'coat': bool(c.get('coat')), 'second': 'second' in c['mine'], 'skin': 'skin' in c['mine']}
    for lod in ('near', 'far'):
        P, T, UV, W, N = (z[f'{lod}_{k}'] for k in ('P', 'T', 'UV', 'W', 'N')); key = np.stack([T.ravel(), *(np.round(UV.reshape(-1, 2) * 16383).astype(int).T)], 1); u, inv = np.unique(key, axis=0, return_inverse=True); I = u[:, 0]; j, w = slim(W[I]); n = f'{g}_{lod}'; pos(n + '_P', P[I]); nrm(n + '_N', N[I]); put(n + '_UV', u[:, 1:], 'uint16'); put(n + '_T', inv.reshape(-1, 3), 'uint16'); put(n + '_J', j, 'uint8'); put(n + '_W', w, 'uint8')
    if part == 'top': # where a radio is clipped, on the front of the left shoulder or the chest
        tr = tree_of(z['near_P'], z['near_T']); h, n_, f_, _ = tr.ray_cast(Vector((.088, 1.235, 1)), Vector((0, 0, -1))); head['clothes'][g]['clip'] = [round(v, 4) for v in (*h, *n_)]
for g in GAR:
    for k, e in (('shade', 'jpg'), ('normal', 'jpg'), ('stuff', 'png')): b = open(f'{OUT}/{g}_{k}.{e}', 'rb').read(); head['images'][f'{g}_{k}'] = [sum(map(len, data)), len(b), e]; data.append(b)
# ---- the frame and how it stands and walks
J = C0.g.j; g_ = C0.g; skin = J['skins'][0]; names = {i: J['nodes'][i]['name'] for i in range(len(J['nodes']))}; head['bones'] = [{'name': n.replace('.', ''), 'parent': C0.parent[i], 'turn': [round(float(v), 6) for v in C0.local[i][0]], 'at': [round(float(v), 6) for v in C0.local[i][1]]} for i, n in enumerate(bones)]; head['clips'] = {}
def track(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; ty = {5126: np.float32, 5122: np.int16, 5120: np.int8, 5121: np.uint8, 5123: np.uint16}[a['componentType']]; n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; x = np.frombuffer(bytes(g_.views[a['bufferView']]), ty, offset=a.get('byteOffset', 0)); st = v.get('byteStride', 0) // np.dtype(ty).itemsize; x = np.stack([x[k * st:k * st + n] for k in range(a['count'])]) if st > n else x[:a['count'] * n].reshape(-1, n); return x / {np.int16: 32767., np.int8: 127.}.get(ty, 1.)
for an in J['animations']:
    if an['name'] not in ('Idle', 'Walk'): continue
    ts = []
    for c in an['channels']: s = an['samplers'][c['sampler']]; nm = f"clip_{an['name']}_{len(ts)}"; put(nm + '_t', track(s['input'])[:, 0], 'float32'); v = track(s['output']); path = c['target']['path']; put(nm + '_v', np.round(v * 32767) if path == 'rotation' else v, 'int16' if path == 'rotation' else 'float32'); ts.append([names[c['target']['node']].replace('.', ''), path])
    head['clips'][an['name']] = ts
head |= {'scale': SC, 'kinds': ['skin', 'cloth', 'second', 'vest', 'tape', 'trousers', 'patch', 'boots', 'sole'], 'faces': [{'name': f['name'], 'fem': f.get('fem', 0)} for f in FACES], 'hair': list(STY)}
b = b''.join(data); js = json.dumps(head, separators=(',', ':')).encode(); js += b' ' * (-(len(js) + 4) % 4); out = len(js).to_bytes(4, 'little') + js + b; open(OUT + '/people.bin', 'wb').write(out); print('file', len(out), hashlib.sha256(out).hexdigest()[:8])
sizes_ = {}; [sizes_.__setitem__(k.split('_')[0] + '_' + k.split('_')[1], sizes_.get(k.split('_')[0] + '_' + k.split('_')[1], 0) + int(np.prod(v[2])) * np.dtype(v[0]).itemsize) for k, v in head['arrays'].items()]; print(sorted(sizes_.items(), key=lambda x: -x[1])[:14], 'pictures', sum(v[1] for v in head['images'].values()))
