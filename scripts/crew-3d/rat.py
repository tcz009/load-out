"""The site rat, from the approved drawing. Shapes are sums (no raw model, no paid service); the fur is painted lock by lock on the
real surface, and small cards of cut-out hair stand up all over it, coloured by the very fur they grow from, so it is soft in outline as well as in paint.
Metres, ground at 0, y up, nose along +Z, x its left. Every bone rests with no turn on it, so src/render/rat-figure.ts works in plain angles.
blender -b --factory-startup --python-exit-code 1 -P rat.py -- OUTDIR   (writes rat.glb and rat.webp)"""
import bpy, sys, json, math, struct, time, numpy as np, openvdb
print = __import__('functools').partial(print, flush=True); O = sys.argv[sys.argv.index('--') + 1:][0]; T0 = time.time(); R = np.random.default_rng(7); SZ = 1024
V = lambda *a: np.array(a, float); norm = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mx(a, b, t): t = np.asarray(t)[..., None]; return a * (1 - t) + b * t
hx = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])

# ---- bones: name -> (joint, parent). The left ones; the right is mirrored.
EYE, EYER, EYEDIR = V(.0150, .1446, .0780), .0100, norm(V(.52, .10, .85))
B = {'hips': (V(0, .064, -.062), None), 'spine': (V(0, .070, -.020), 'hips'), 'chest': (V(0, .074, .022), 'spine'), 'belly': (V(0, .046, -.034), 'spine'), 'neck': (V(0, .092, .044), 'chest'), 'head': (V(0, .112, .056), 'neck'), 'jaw': (V(0, .1160, .072), 'head'), 'teeth': (V(0, .1175, .0990), 'head'),
     'earL': (V(.0225, .1500, .0440), 'head'), 'lidL': (EYE, 'head'), 'eyeL': (EYE, 'head'),
     'armL': (V(.030, .062, .036), 'chest'), 'foreL': (V(.0350, .0375, .0240), 'armL'), 'handL': (V(.0265, .0120, .0380), 'foreL'), 'fingersL': (V(.0265, .0050, .0480), 'handL'),
     'thighL': (V(.034, .050, -.056), 'hips'), 'shinL': (V(.0360, .0330, -.0290), 'thighL'), 'footL': (V(.0420, .0125, -.0850), 'shinL'), 'toesL': (V(.0435, .0045, -.0560), 'footL')}
TAIL = [V(0, .0440 - .0022 * i, -.1060 - .0265 * i) for i in range(8)]
for i in range(7): B[f'tail{i + 1}'] = (TAIL[i], f'tail{i}' if i else 'hips')
for n in [k for k in B if k.endswith('L')]: p, q = B[n]; B[n[:-1] + 'R'] = (p * V(-1, 1, 1), q[:-1] + 'R' if q.endswith('L') else q)
# The head is drawn at its first size and made bigger as the last step, so every place on the face below stays true.
HS, HEADS = 1.17, ('head', 'jaw', 'teeth', 'earL', 'earR', 'lidL', 'lidR', 'eyeL', 'eyeR')
NAMES = list(B); IX = {n: i for i, n in enumerate(NAMES)}; J = lambda n: B[n][0]

# ---- shapes
def ell(P, c, r): q = (P - c); r = np.asarray(r); k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def cone(P, a, b, ra, rb): a = np.asarray(a); d = np.asarray(b) - a; h = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - a - h[..., None] * d, axis=-1) - (ra + (rb - ra) * h)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def mir(P): Q = P.copy(); Q[..., 0] = np.abs(Q[..., 0]); return Q
def body(P):
    Q = mir(P); d = ell(Q, (0, .0665, -.053), (.0575, .0560, .0600)); d = smin(d, ell(Q, (0, .0680, -.006), (.0490, .0505, .0560)), .020); d = smin(d, ell(Q, (0, .0745, .034), (.0365, .0430, .0400)), .016)
    d = smin(d, ell(Q, (.0335, .045, -.057), (.0245, .0350, .0380)), .012); d = smin(d, ell(Q, (.0265, .0600, .034), (.0150, .0250, .0190)), .010)
    d = smin(d, cone(Q, (0, .090, .042), (0, .116, .056), .0310, .0270), .016); return smin(d, cone(Q, (0, .0445, -.098), (0, .0435, -.114), .0150, .0080), .010)
def head(P):
    Q = mir(P); d = ell(Q, (0, .1335, .0590), (.0288, .0288, .0315)); d = smin(d, ell(Q, (.0190, .1192, .0665), (.0222, .0192, .0228)), .012)
    d = smin(d, cone(Q, (0, .1290, .0780), (0, .1262, .1120), .0195, .0092), .012); d = smin(d, ell(Q, (.0062, .1205, .1010), (.0092, .0080, .0125)), .005)
    return d
def whole(P): return smin(body(P), head(P), .014)
# The jaw stands a little way up inside the muzzle, so the lips are shut wherever the two skins meet. Only what is hidden then is painted dark.
def jaw(P): d = smin(ell(P, (0, .1138, .0815), (.0142, .0056, .0165)), cone(P, (0, .1110, .066), (0, .1134, .0940), .0090, .0056), .004); return np.maximum(d, P[..., 1] - .1158)
def arm(P): d = smin(cone(P, J('armL') + V(-.004, .004, 0), J('foreL'), .0140, .0100), cone(P, J('foreL'), J('handL'), .0098, .0054), .006); return d
def leg(P): d = smin(cone(P, J('thighL') + V(-.004, 0, 0), J('shinL'), .0135, .0088), cone(P, J('shinL'), J('footL'), .0092, .0058), .008); return d
def toes(P, base, roll): # each: start, middle knuckle, tip, radius
    d = None
    for a, m, t, r in roll: a, m, t = (base + V(*q) for q in (a, m, t)); e = smin(cone(P, a, m, r * 1.05, r), cone(P, m, t, r * 1.12, r * .80), .0010); d = e if d is None else smin(d, e, .0009)
    return d
def hand(P): w = J('handL'); f = J('fingersL'); d = smin(cone(P, w + V(.001, .004, -.003), w + V(0, -.0030, .004), .0053, .0050), ell(P, f + V(0, .0002, -.0015), (.0066, .0040, .0068)), .005); return smin(d, toes(P, f, [((-.0040, -.0002, .002), (-.0080, .0010, .0075), (-.0105, -.0022, .0120), .0021), ((-.0014, 0, .003), (-.0024, .0016, .0100), (-.0032, -.0022, .0158), .0022), ((.0016, 0, .003), (.0030, .0016, .0100), (.0045, -.0022, .0155), .0022), ((.0042, -.0002, .002), (.0080, .0010, .0070), (.0112, -.0022, .0112), .0021)]), .0022)
def foot(P): w = J('footL'); d = smin(cone(P, w + V(0, .004, .001), w + V(0, -.0058, -.0010), .0062, .0062), cone(P, w + V(0, -.0066, 0), w + V(.0015, -.0078, .0270), .0056, .0050), .005); d = smin(d, ell(P, w + V(.0015, -.0074, .0260), (.0088, .0046, .0085)), .005); return smin(d, toes(P, w + V(.0015, -.0080, .0290), [((-.0052, 0, 0), (-.0088, .0012, .0060), (-.0108, -.0020, .0105), .0024), ((-.0024, 0, .002), (-.0040, .0018, .0100), (-.0050, -.0020, .0158), .0025), ((.0008, 0, .002), (.0014, .0018, .0112), (.0020, -.0020, .0172), .0025), ((.0038, 0, .002), (.0064, .0018, .0092), (.0082, -.0020, .0145), .0025), ((.0062, 0, -.001), (.0106, .0010, .0040), (.0134, -.0020, .0080), .0023)]), .0024)
def grad(f, P, e=2e-4): return norm(np.stack([f(P + V(*(e if i == k else 0 for i in range(3)))) - f(P - V(*(e if i == k else 0 for i in range(3)))) for k in range(3)], -1))

def surface(f, lo, hi, h, tris, sym=False):
    """The skin of a shape as an even light mesh, laid exactly back on the shape after thinning."""
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / h).astype(int) + 1; G = np.stack(np.meshgrid(*(lo[k] + h * np.arange(n[k]) for k in range(3)), indexing='ij'), -1)
    D = np.clip(np.stack([f(s) for s in G]), -3 * h, 3 * h).astype(np.float32); g = openvdb.FloatGrid(3 * h); g.copyFromArray(D); g.transform = openvdb.createLinearTransform(h); p, q = g.convertToQuads(0.); p = p + lo
    me = bpy.data.meshes.new('s'); me.from_pydata(p.tolist(), [], q[:, ::-1].tolist()); o = bpy.data.objects.new('s', me); bpy.context.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / (2 * len(q)))
    if sym: m.use_symmetry = True; m.symmetry_axis = 'X'
    m.use_collapse_triangulate = True; bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); P = np.array([v.co[:] for v in e.vertices]); F = np.array([list(t.vertices) for t in e.polygons if len(t.vertices) == 3]); bpy.data.objects.remove(o)
    for _ in range(3): N = grad(f, P); P = P - N * np.clip(f(P), -h, h)[:, None]
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); out = (fn * N[F].mean(1)).sum(1).mean()
    return P, (F if out > 0 else F[:, ::-1]), grad(f, P)
PARTS = [] # name, points, triangles, normals, weights
def add(name, P, F, N, W, mat=0, scale=1.): PARTS.append(dict(name=name, P=np.asarray(P, float), F=np.asarray(F, int), N=norm(np.asarray(N, float)), W=W, mat=mat, scale=scale))
def one(n, k): W = np.zeros((n, len(NAMES))); W[:, IX[k]] = 1; return W
def chain(P, nodes, keys, soft=1.):
    """Weights along a line of joints, shared evenly half way between."""
    best = np.full(len(P), 9.); t = np.zeros(len(P))
    for i in range(len(nodes) - 1): a, d = nodes[i], nodes[i + 1] - nodes[i]; h = np.clip(((P - a) @ d) / (d @ d), 0, 1); q = np.linalg.norm(P - a - h[:, None] * d, axis=1); w = q < best; best = np.where(w, q, best); t = np.where(w, i + h, t)
    i = np.minimum(t.astype(int), len(nodes) - 2); f = ss(.5 - .5 * soft, .5 + .5 * soft, t - i); W = np.zeros((len(P), len(NAMES))); k = np.array([IX[n] for n in keys]); np.add.at(W, (np.arange(len(P)), k[i]), 1 - f); np.add.at(W, (np.arange(len(P)), k[i + 1]), f); return W
def both(name, P, F, N, W, mat=0, scale=1.):
    add(name + 'L', P, F, N, W, mat, scale); flip = [IX[n[:-1] + ('R' if n[-1] == 'L' else 'L')] if n[-1] in 'LR' else IX[n] for n in NAMES]; add(name + 'R', P * V(-1, 1, 1), np.asarray(F)[:, ::-1], N * V(-1, 1, 1), W[:, flip], mat, scale)
def grid(P, closed=True):
    """Triangles and normals of rows of points."""
    P = np.asarray(P, float); n, k = P.shape[:2]; F = []
    for i in range(n - 1):
        for j in range(k if closed else k - 1): q = (j + 1) % k; F += [(i * k + j, i * k + q, (i + 1) * k + q), (i * k + j, (i + 1) * k + q, (i + 1) * k + j)]
    P = P.reshape(-1, 3); F = np.array(F); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); F = F[np.linalg.norm(fn, axis=1) > 1e-12]; N = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for c in range(3): np.add.at(N, F[:, c], fn)
    return P, F, norm(N)
def outward(P, F, N, c): return (P, F, N) if (N * (P - c)).sum() > 0 else (P, F[:, ::-1], -N)

# ---- body and head in one skin
P, F, N = surface(whole, (-.072, 0, -.132), (.072, .172, .132), .0016, 1960, True)
W = chain(P, [V(0, .066, -.066), V(0, .070, -.014), V(0, .078, .028), V(0, .096, .047), V(0, .122, .062)], ['hips', 'spine', 'chest', 'neck', 'head'])
hd = ss(.004, -.004, head(P) - body(P)); W *= (1 - hd)[:, None]; W[:, IX['head']] += hd
for s, x in (('L', 1), ('R', -1)):
    for bone, c, r, most in (('thigh', V(.036, .044, -.056), .036, .20), ('arm', V(.031, .058, .035), .023, .45)): k = most * ss(1.15, .45, np.linalg.norm(P - c * V(x, 1, 1), axis=1) / r); W *= (1 - k)[:, None]; W[:, IX[bone + s]] += k
E = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
k = .75 * ss(.036, -.004, np.linalg.norm((P - V(0, .022, -.036)) * V(.78, 1, .72), axis=1) - .012); W *= (1 - k)[:, None]; W[:, IX['belly']] += k
k = ss(-.100, -.111, P[:, 2]) * ss(.066, .056, P[:, 1]); W *= (1 - k)[:, None]; W[:, IX['tail1']] += k
for _ in range(7):
    A = W.copy(); c = np.ones(len(P)); np.add.at(A, E[:, 0], W[E[:, 1]]); np.add.at(A, E[:, 1], W[E[:, 0]]); np.add.at(c, E[:, 0], 1); np.add.at(c, E[:, 1], 1); W = A / c[:, None]
add('fur', P, F, N, W, 0, 1.); print('body', len(F), round(time.time() - T0, 1))
P, F, N = surface(jaw, (-.021, .096, .058), (.021, .118, .110), .0009, 170, True); add('jaw', P, F, N, one(len(P), 'jaw'), 0, 1.1)
P, F, N = surface(arm, (.005, 0, .002), (.056, .085, .056), .0011, 120); W = chain(P, [J('armL'), (J('armL') + J('foreL')) / 2, J('foreL') * .55 + J('handL') * .45, J('handL')], ['armL', 'armL', 'foreL', 'foreL']); both('arm', P, F, N, W, 0, 1.)
P, F, N = surface(leg, (.006, 0, -.100), (.068, .076, .000), .0012, 130); W = chain(P, [J('thighL'), (J('thighL') + J('shinL')) / 2, J('shinL') * .6 + J('footL') * .4, J('footL')], ['thighL', 'thighL', 'shinL', 'shinL']); both('leg', P, F, N, W, 0, 1.)
P, F, N = surface(hand, (.008, -.002, .028), (.046, .024, .070), .00045, 195); k = ss(-.002, .004, P[:, 2] - J('fingersL')[2]); W = one(len(P), 'handL') * (1 - k)[:, None] + one(len(P), 'fingersL') * k[:, None]; both('hand', P, F, N, W, 0, 1.0)
P, F, N = surface(foot, (.026, -.002, -.100), (.064, .026, -.030), .00050, 195); k = ss(-.003, .003, P[:, 2] - J('toesL')[2]); W = one(len(P), 'footL') * (1 - k)[:, None] + one(len(P), 'toesL') * k[:, None]; both('foot', P, F, N, W, 0, 1.0); print('limbs', round(time.time() - T0, 1))
RG = lambda k: np.linspace(0, 2 * math.pi, k, endpoint=False)
# ---- tail
TT = np.linspace(0, 1, 15); path = np.array([[np.interp(t * 7, range(8), [q[k] for q in TAIL]) for k in range(3)] for t in TT]); rad = .0070 * (1 - TT) ** .85 + .0011
P, F, N = outward(*grid([[path[i] + V(math.cos(a), math.sin(a), 0) * rad[i] for a in RG(7)] for i in range(15)]), V(0, .036, -.19)); N = norm(np.repeat(np.zeros((1, 3)), len(P), 0) + (P - np.repeat(path, 7, 0))); mids = [(TAIL[i] + TAIL[i + 1]) / 2 for i in range(7)]; add('tail', P, F, N, chain(P, mids, [f'tail{i + 1}' for i in range(7)]), 0, 1.1)
# ---- ears: a cup with a thickness, and the nick at the top of the left one
def ear(nick):
    c, out, up = J('earL') + V(.0125, .0150, -.0015), norm(V(.50, .10, .86)), V(.30, .954, 0.); up = norm(up - out * (up @ out)); side = np.cross(up, out); an = np.radians([-90, -68, -46, -26, -7, 11, 28, 45, 57, 65, 73, 82, 98, 116, 135, 153, 172, 191, 211, 230, 250]); rows = []
    for face, rs in ((0, (0, .55, .86, 1.0)), (1, (1.0, .66, 0))):
        for r in rs:
            row = []
            for a in an:
                cut = .66 if nick and abs(math.degrees(a) - 65) < 3 else 1; x, y = math.cos(a) * r * cut, math.sin(a) * r * cut; low = ss(-.55, -1., np.float64(y)); wide = .0212 * (1 - .22 * low); p = c + side * x * wide + up * y * .0215 + out * ((x * x * .0062 + y * y * .0030) * (1 + low) - .0030 - (.0022 * (1 - r * r * .8) if face else 0)); row.append(p)
            rows.append(row)
    rim = rows[3]; rows[4] = [np.asarray(q) - out * .0009 + (np.asarray(q) - c) * .012 for q in rim]; return grid(rows)
for s, nick in (('L', True), ('R', False)):
    P, F, N = ear(nick); c = J('earL') + V(.0125, .0150, -.0015); out = norm(V(.50, .10, .86)); half = len(P) // 7 * 4
    if (N[:half] @ out).mean() < 0: F, N = F[:, ::-1], -N
    if s == 'R': P, F, N = P * V(-1, 1, 1), F[:, ::-1], N * V(-1, 1, 1)
    add('ear' + s, P, F, N, one(len(P), 'ear' + s), 3, .8)
# ---- eyes, lids, nose, teeth, tongue, whiskers
rt = norm(np.cross(V(0, 1, 0), EYEDIR)); upv = np.cross(EYEDIR, rt); SLANT = math.radians(-3); lx = rt * math.cos(SLANT) - upv * math.sin(SLANT); lu = np.cross(EYEDIR, lx) # lids slope down to the outside
rows = [[EYE + EYER * (EYEDIR * math.cos(t) + (rt * math.cos(a) + upv * math.sin(a)) * math.sin(t)) for a in RG(16)] for t in np.radians([0, 25, 48, 75, 105])]; P, F, N = outward(*grid(rows), EYE); both('eye', P, F, norm(P - EYE), one(len(P), 'eyeL'), 1, 2.)
hood = lambda a0, a1, na, r, nb=8: [[EYE + EYER * r * (lx * math.sin(b) + math.cos(b) * (EYEDIR * math.cos(a) + lu * math.sin(a))) for b in np.radians(np.linspace(-88, 88, nb))] for a in np.radians(np.linspace(a0, a1, na))]
P, F, N = outward(*grid([hood(72, 72, 1, 1.0)[0]] + hood(70, 165, 5, 1.05), False), EYE); both('lid', P, F, norm(P - EYE), one(len(P), 'lidL'), 0, 1.1)
P, F, N = outward(*grid([hood(-50, -50, 1, 1.0)[0]] + hood(-48, -110, 2, 1.07), False), EYE); both('under', P, F, norm(P - EYE), one(len(P), 'head'), 0, 1.)
NOSE = V(0, .1288, .1186); P, F, N = surface(lambda P: smin(ell(P, NOSE, (.0076, .0066, .0066)), ell(P, NOSE + V(0, -.0048, .0010), (.0040, .0040, .0050)), .003), (-.012, .118, .108), (.012, .140, .130), .0008, 130, True); add('nose', P, F, N, one(len(P), 'head'), 1, 1.5)
def tooth(x, y0, y1, z, w, lean): rows = [[V(x + math.cos(a) * w * k, y0 + (y1 - y0) * t, z + lean * t + math.sin(a) * .0013 * k) for a in RG(6)] for t, k in ((0, .95), (.8, 1.), (1, .80), (1, 0))]; P, F, N = grid(rows); return outward(P, F, N, V(x, (y0 + y1) / 2, z + lean / 2))
for k, (x, y0, y1, z, w, lean, b) in enumerate([(.0030, .1185, .1052, .0985, .0029, .0014, 'teeth'), (-.0030, .1185, .1052, .0985, .0029, .0014, 'teeth'), (.0015, .1110, .1165, .0885, .0014, .0004, 'jaw'), (-.0015, .1110, .1165, .0885, .0014, .0004, 'jaw')]): P, F, N = tooth(x, y0, y1, z, w, lean); add(f'tooth{k}', P, F, N, one(len(P), b), 1, 1.2)
P, F, N = outward(*grid([[V(math.cos(a) * w, .1160 + math.sin(a) * .0014 * (w > 0), z) for a in RG(6)] for z, w in ((.072, .006), (.081, .0066), (.0885, .0054), (.0910, 0))]), V(0, .111, .085)); add('tongue', P, F, N, one(len(P), 'jaw'), 0, .6)
P, F, N = [], [], []
for s in (1, -1):
    for k in range(7):
        a = V(s * .0118, .1185 + .0042 * (k % 3) * .8, .1080 - .0036 * (k // 2)); d = norm(V(s * (1.0 - .05 * k), -.42 + .16 * k + .05 * (k % 2), .22 - .17 * k)); l = .030 + .012 * ((k * 5) % 7) / 7; w = np.cross(d, V(0, 0, 1)); w = norm(w) * .00033; m = a + d * l * .55 + V(0, .0012, 0); e = a + d * l - V(0, .0035, .003); o = len(P)
        P += [a - w, a + w, m - w * .8, m + w * .8, e]; F += [(o, o + 1, o + 3), (o, o + 3, o + 2), (o + 2, o + 3, o + 4)]; N += [V(s * .3, .9, .3)] * 5
add('whisk', P, F, N, one(len(P), 'head'), 2, .3)
CHIP = grid([[V(math.cos(a + math.pi / 4) * w * 1.35, math.sin(a + math.pi / 4) * w * 1.35, z) for a in RG(8)] for z, w in ((-.0200, 0), (-.0200, .0036), (-.0180, .0050), (0, .0053), (.0180, .0050), (.0200, .0036), (.0200, 0))]); CHIP = outward(*CHIP, V(0, 0, 0)); print('parts', round(time.time() - T0, 1))

# ---- one flat picture for all of it
def flat():
    """Cut into flat pieces by Blender, laid out here: the biggest first, in rows, as large as will fit with two dots round each."""
    P, F, o, sc = [], [], 0, []
    for q in [q for q in PARTS if q['name'] != 'whisk'] + [dict(P=CHIP[0], F=CHIP[1], scale=1.)]: P.append(q['P']); F.append(q['F'] + o); o += len(q['P']); sc += [q['scale']] * len(q['F'])
    P, F, sc = np.concatenate(P), np.concatenate(F), np.array(sc); me = bpy.data.meshes.new('all'); me.from_pydata((P * 10).tolist(), [], F.tolist()); ob = bpy.data.objects.new('all', me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    assert len(me.polygons) == len(sc); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(88), island_margin=0., margin_method='ADD'); bpy.ops.object.mode_set(mode='OBJECT')
    U = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', U); U = U.reshape(-1, 3, 2); up = list(range(len(F)))
    def top(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    seen = {}
    for f in range(len(F)):
        for k in range(3):
            e = sorted([(F[f][k], *np.round(U[f][k], 6)), (F[f][(k + 1) % 3], *np.round(U[f][(k + 1) % 3], 6))]); e = tuple(map(tuple, e))
            if e in seen: up[top(f)] = top(seen[e])
            else: seen[e] = f
    group = np.array([top(f) for f in range(len(F))]); boxes = []
    for g in np.unique(group):
        k = np.nonzero(group == g)[0]; q = U[k].reshape(-1, 2); a3 = np.linalg.norm(np.cross(P[F[k, 1]] - P[F[k, 0]], P[F[k, 2]] - P[F[k, 0]]), axis=1).sum(); d1, d2 = U[k, 1] - U[k, 0], U[k, 2] - U[k, 0]; a2 = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum(); q = q * math.sqrt(a3 / max(a2, 1e-12)) * sc[k[0]]; best = None
        for an in np.radians(np.arange(0, 90, 5)):
            r = q @ np.array([[math.cos(an), -math.sin(an)], [math.sin(an), math.cos(an)]]); w = np.ptp(r, 0)
            if best is None or w.prod() < best[0]: best = (w.prod(), r - r.min(0), w)
        r, w = best[1:]; r, w = (r[:, ::-1], w[::-1]) if w[1] > w[0] else (r, w); boxes.append((k, r, w))
    boxes.sort(key=lambda b: -b[2][1]); M = 5 / SZ
    def lay(z):
        # rows, and small pieces stood in the room left over a lower neighbour
        sky = np.zeros(SZ // 4); out = []; n = len(sky)
        for _, _, w in boxes:
            c = int(math.ceil((w[0] * z + M) * n)); h = w[1] * z + M
            if c > n: return None
            win = np.lib.stride_tricks.sliding_window_view(sky, c).max(1); i = int(np.argmin(win)); y = win[i]
            if y + h > 1: return None
            sky[i:i + c] = y + h; out.append((i / n + M / 2, y + M / 2))
        return out
    lo, hi = .1, 40.
    for _ in range(22):
        z = (lo + hi) / 2; lo, hi = (z, hi) if lay(z) else (lo, z)
    for (k, r, _), at in zip(boxes, lay(lo)): U[k] = (r * lo + at).reshape(-1, 3, 2)
    print('pieces', len(boxes), 'dots to a millimetre', round(lo * SZ / 1000, 2)); return U
UV = flat(); at = 0
for q in PARTS:
    if q['name'] != 'whisk': q['uv'] = UV[at:at + len(q['F'])]; at += len(q['F'])
    else: q['uv'] = np.zeros((len(q['F']), 3, 2))
chipuv = UV[at:]; print('flat', round(time.time() - T0, 1))
# ---- which bit of which part each dot of the picture is
own = np.full((SZ, SZ), -1); PX, NX = np.zeros((SZ, SZ, 3)), np.zeros((SZ, SZ, 3))
def raster(uv, P, N, pid, loose=False):
    for t in range(len(uv)):
        a, b, c = uv[t] * SZ - .5; lo = np.maximum(np.floor(np.min([a, b, c], 0)).astype(int) - 2 * loose, 0); hi = np.minimum(np.ceil(np.max([a, b, c], 0)).astype(int) + 2 * loose, SZ - 1); x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        v = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d; w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d; u = 1 - v - w; e = -1.6 * max(np.linalg.norm(b - a), np.linalg.norm(c - a), np.linalg.norm(c - b)) / abs(d) if loose else -.02; k = (u > e) & (v > e) & (w > e); yy, xx = y[k], x[k]; own[yy, xx] = pid; q = np.stack([u[k], v[k], w[k]], 1); PX[yy, xx] = q @ P[t]; NX[yy, xx] = q @ N[t]
for loose in (True, False):
  for i, q in enumerate(PARTS):
    if q['name'] != 'whisk': raster(q['uv'], q['P'][q['F']], q['N'][q['F']], i, loose)
raster(chipuv, CHIP[0][CHIP[1]], CHIP[2][CHIP[1]], len(PARTS)); print('dots', (own >= 0).mean().round(3), round(time.time() - T0, 1))

free = np.lib.stride_tricks.sliding_window_view(own < 0, (10, 10)).all((2, 3)); fy, fx = np.argwhere(free)[0]; own[fy:fy + 10, fx:fx + 10] = [q['name'] for q in PARTS].index('whisk'); next(q for q in PARTS if q['name'] == 'whisk')['uv'][:] = V(fx + 5, fy + 5) / SZ
# ---- colours
BACK, SIDE, BELLY, FACE, PINK, DEEP = map(hx, ('#786a69', '#948380', '#ffe0c8', '#c0a599', '#f0a094', '#dc8076'))
LAT = R.random((32, 32, 32))
def noise(P, s):
    q = P * s; i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + LAT[(i[..., 0] + a) % 32, (i[..., 1] + b) % 32, (i[..., 2] + c) % 32] * (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
    return r
def flow(P, N):
    """Which way the hair lies: back from the nose, down the chest, swept back over the haunches, up on the crown."""
    x, y, z = P[..., 0], P[..., 1], P[..., 2]; hd = ss(.004, -.004, head(P) - body(P)); f = np.stack([.25 * np.sign(x) * ss(.0, .03, np.abs(x)), -.32 - .3 * ss(.07, .03, y), -np.ones_like(x)], -1)
    front = ss(.045, .068, z) * ss(.118, .100, y) * (1 - hd); f = mx(f, V(0, -1, -.15), front); h = np.stack([.45 * np.sign(x) * ss(.004, .02, np.abs(x)), .25 * ss(.13, .155, y) - .35 * ss(.125, .105, y), -np.ones_like(x)], -1); f = mx(f, h, hd); f = f + np.stack([noise(P, 95) - .5, noise(P + 3, 95) - .5, noise(P + 7, 95) - .5], -1) * .55
    return norm(f - N * (f * N).sum(-1, keepdims=True))
def coat(P, N):
    """The colour of the hair by place, before any lock is painted."""
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; w = (noise(P, 130) - .5) * .14; hd = ss(.004, -.004, head(P) - body(P)); c = mx(SIDE, BACK, ss(.045, .100, y + w * .04 + .010 * hd)); under = ss(-.42, .78, -N[..., 1] + .75 * np.clip(N[..., 2], 0, 1) * ss(.02, .05, z) + w) * (1 - hd) * ss(.066 - .022 * ss(.02, .05, z), .022 - .016 * ss(.02, .05, z), x - .012 * ss(0, -.06, z)) * ss(-.108, -.082, z); Q = mir(P); under *= ss(.012, .036, np.linalg.norm((Q - V(.033, .057, .040)) * V(1, .8, 1), axis=-1)) * ss(.016, .046, np.linalg.norm(Q - V(.040, .044, -.050), axis=-1)); c = mx(c, BELLY, under * .95)
    c = mx(c, FACE, hd * ss(.076, .100, z + .5 * np.maximum(0, .126 - y)) * .85); c = mx(c, BELLY, hd * ss(.119, .104, y) * ss(.030, .010, x) * .8); return c
def onto(K, n=9):
    K = np.array(K, float); t = np.linspace(0, len(K) - 1, n); K = np.stack([np.interp(t, range(len(K)), K[:, k]) for k in range(3)], 1)
    for _ in range(6): K = K - grad(whole, K) * whole(K)[:, None]
    return K
SM = onto([(.0075, .1130, .1010), (.0125, .1132, .0945), (.0195, .1150, .0870), (.0255, .1195, .0805), (.0275, .1240, .0780)]); BR = onto([(.0070, .1590, .0800), (.0150, .1590, .0790), (.0225, .1530, .0750)], 7)
def line(P, K): d = np.full(P.shape[:-1], 9.); Q = mir(P); return np.minimum.reduce([d] + [cone(Q, K[i], K[i + 1], 0, 0) for i in range(len(K) - 1)])
IMG = np.zeros((SZ, SZ, 3)); idp = {q['name']: i for i, q in enumerate(PARTS)}; mask = lambda *n: np.isin(own, [i for k, i in idp.items() if k.rstrip('LR0123456789') in n or k in n])
fur = mask('fur', 'jaw', 'arm', 'leg', 'lid', 'under'); P, N = PX[fur], norm(NX[fur]); sleeve = lambda P, N: 1.05 * mx(SIDE, BACK, .25 + .4 * (noise(P, 130) - .5)); base = np.where(mask('arm', 'leg')[fur][:, None], sleeve(P, N), coat(P, N))
# short fur underneath: thin strokes along the hair
f = flow(P, N); acc = sum(noise(P + f * s * .0011, 900) for s in range(-4, 5)) / 9; base = base * (1 + (acc - .5) * .34)[:, None]
# ---- the locks. Those further forward lie over those behind.
furparts = [q for q in PARTS if q['name'] in ('fur', 'jaw') or q['name'][:3] in ('arm', 'leg')]; tp = np.concatenate([q['P'][q['F']] for q in furparts]); tn = np.concatenate([q['N'][q['F']] for q in furparts]); tu = np.concatenate([q['uv'] for q in furparts]); src = np.concatenate([[i] * len(q['F']) for i, q in enumerate(furparts)]); tid = np.concatenate([np.arange(len(q['F'])) for q in furparts])
area = np.linalg.norm(np.cross(tp[:, 1] - tp[:, 0], tp[:, 2] - tp[:, 0]), axis=1) / 2
def scatter(n, dens): w = area * dens(tp.mean(1)); t = R.choice(len(tp), n, p=w / w.sum()); r = R.random((n, 2)); r = np.where(r.sum(1, keepdims=True) > 1, 1 - r, r); b = np.stack([1 - r.sum(1), r[:, 0], r[:, 1]], 1); return t, b, (tp[t] * b[..., None]).sum(1), norm((tn[t] * b[..., None]).sum(1))
def bare(P): # places with no locks: pink ends of limbs, round the eyes and mouth, the muzzle end
    Q = mir(P); return (np.linalg.norm(Q - EYE, axis=-1) < .0118) | ((Q[..., 2] > .099) & (Q[..., 1] > .1)) | (np.linalg.norm(Q - J('footL'), axis=-1) < .021) | (np.linalg.norm(Q - J('handL'), axis=-1) < .014) | ((Q[..., 1] < .112) & (Q[..., 2] > .080) & (Q[..., 1] > .100))
facey = lambda P: ss(.004, -.004, head(P) - body(P)); size = lambda P: (1 - .50 * facey(P) - .20 * ss(.050, .030, P[..., 1])) * (1 - .55 * facey(P) * ss(.078, .106, P[..., 2]))
LT, LB, LP, LN = scatter(9500, lambda P: 1 + 1.4 * facey(P)); keep = ~bare(LP); LT, LB, LP, LN = LT[keep], LB[keep], LP[keep], LN[keep]; LF = flow(LP, LN); order = np.argsort(LP[:, 2] - .25 * LP[:, 1], kind='stable'); LL = .0240 * size(LP) * R.uniform(.7, 1.3, len(LP)); LW = .0019 * (.55 + .45 * size(LP)) * R.uniform(.9, 1.35, len(LP)); tone = R.uniform(.92, 1.08, len(LP)); warm = R.uniform(-.02, .04, len(LP)); LC = np.where(np.isin(src[LT], [i for i, q in enumerate(furparts) if q['name'][:3] in ('arm', 'leg')])[:, None], sleeve(LP, LN), coat(LP, LN))
limb = lambda name: name if name[:3] in ('arm', 'leg') else 'fur'; kind = {k: i for i, k in enumerate(('fur', 'armL', 'armR', 'legL', 'legR'))}; PK = np.array([kind[limb(q['name'])] for q in PARTS] + [0])[own[fur]]; LK = np.array([kind[limb(q['name'])] for q in furparts])[src[LT]]; pale = np.clip((LC.mean(1) - SIDE.mean()) / (BELLY.mean() - SIDE.mean()), 0, 1); cell = .004; key = lambda q: (q[..., 0] + 100) * 40000 + (q[..., 1] + 100) * 200 + q[..., 2] + 100; ck = key(np.floor(P / cell).astype(int)); so = np.argsort(ck, kind='stable'); cs = ck[so]
for i in order:
    p, d, n, l, w = LP[i], LF[i], LN[i], LL[i], LW[i]; s = np.cross(n, d); c0 = np.unique(np.floor((p + d * np.linspace(0, l, 5)[:, None])[:, None] / cell + np.array([(a, b_, c) for a in (-.5, .5) for b_ in (-.5, .5) for c in (-.5, .5)])).astype(int).reshape(-1, 3), axis=0)
    k = key(c0); a, e = np.searchsorted(cs, k), np.searchsorted(cs, k, 'right'); g = np.concatenate([so[x:y] for x, y in zip(a, e)]) if len(k) else []
    if not len(g): continue
    q = P[g] - p; u = q @ d / l; v = (q @ s - .0016 * math.sin(i) * u * u) / w; hit = (u > 0) & (u < 1) & (np.abs(q @ n) < .006) & ((N[g] @ n) > .2) & (PK[g] == LK[i]); g, u, v = g[hit], u[hit], v[hit]
    if not len(g): continue
    # three hairs' points at the end of each lock
    tip = 1 - .34 * np.abs(np.sin(v * 3.6 + i)); body_w = np.clip((tip - u) / .55, 0, 1) ** .8 * np.minimum(1, .35 + u * 5); inside = (np.abs(v) < body_w) & (u < tip); edge = ss(0, .30, (body_w - np.abs(v)))[inside]; g, u, v = g[inside], u[inside], v[inside]
    if not len(g): continue
    soft = 1 - .62 * pale[i]; shade = (1 + soft * (.40 * u - .24)) * (1 - .22 * soft * ss(.45, 1.05, np.abs(v) / np.maximum(body_w[inside], .05))) * (1 + .09 * soft * np.sin(v * 11 + i * 1.7)); al = ss(0, .18, u) * edge; base[g] = mx(base[g], LC[i] * V(1 + warm[i], 1, 1 - warm[i]) * tone[i] * shade[:, None], al)
print('locks', len(order), round(time.time() - T0, 1))
# pink ends of the limbs, soft edge of fur over them
pw = noise(P, 700) - .5; Q = mir(P); arm_ = np.isin(own[fur], [idp['armL'], idp['armR']]); leg_ = np.isin(own[fur], [idp['legL'], idp['legR']]); skin = lambda P, N: PINK * (1 - .10 * (noise(P, 420) - .3) - .16 * ss(.1, .9, -N[..., 1]))[..., None]
d = np.where(arm_, np.linalg.norm(Q - J('handL'), axis=1) - .0125, np.where(leg_, np.linalg.norm(Q - J('footL'), axis=1) - .0190, 9)); base = mx(base, skin(P, N), ss(.0035, -.0015, d + pw * .006))
sm = line(P, SM); inhead = facey(P); base = base * (1 - .55 * np.exp(-(sm / .00080) ** 2) * inhead * (P[:, 2] > .07))[:, None]; base = base * (1 - .34 * np.exp(-(line(P, BR) / .0021) ** 2) * inhead)[:, None]; isfur, isjaw = own[fur] == idp['fur'], own[fur] == idp['jaw']; mouth = (isfur & (jaw(P) < -.0008) & (P[:, 2] > .077)) | (isjaw & (whole(P) < -.0008) & (N[:, 1] > .5)); base = base * (1 - .34 * (isfur * np.exp(-(np.maximum(jaw(P), 0) / .0007) ** 2) + isjaw * np.exp(-(np.maximum(whole(P), 0) / .0007) ** 2)) * (P[:, 2] > .080))[:, None]; base = np.where(mouth[:, None], hx('#5a2428'), base)
base = mx(base, mx(FACE, PINK, .55), ss(.1095, .1145, P[:, 2]) * (own[fur] == idp['fur']) * .8) # the end of the muzzle goes pink
for r in range(3): dots = np.linalg.norm(Q - V(.0125 - .0012 * r, .1185 + .0030 * r, .1050 - .0035 * r), axis=1); base = base * (1 - .45 * ss(.0011, .0006, dots))[:, None]
ed = np.linalg.norm(Q - EYE, axis=1); lid = np.isin(own[fur], [idp[k] for k in ('lidL', 'lidR', 'underL', 'underR')]); base = np.where(lid[:, None], mx(BACK * 1.12, BACK * .70, ss(1.06, 1.0, ed / EYER)) * (1 + (acc - .5) * .3)[:, None], base * (1 - .38 * ss(.0112, .0098, ed) * ~lid)[:, None]); chin = isjaw & ~mouth; base[chin] = (mx(FACE, BELLY, .45) * (1 + (acc - .5) * .22)[:, None])[chin]; IMG[fur] = base
sk = mask('hand', 'foot', 'tongue'); P, N = PX[sk], norm(NX[sk]); c = skin(P, N); Q = mir(P); nail = np.zeros(len(P))
for w, roll in ((J('fingersL'), [(-.0105, -.0022, .0120), (-.0032, -.0022, .0158), (.0045, -.0022, .0155), (.0112, -.0022, .0112)]), (J('footL') + V(.0015, -.0080, .0290), [(-.0108, -.0020, .0105), (-.0050, -.0020, .0158), (.0020, -.0020, .0172), (.0082, -.0020, .0145), (.0134, -.0020, .0080)])):
    for q in roll: k = np.linalg.norm(Q - (w + V(*q) + V(0, .0010, .0013)), axis=1); nail = np.maximum(nail, ss(.0020, .0015, k))
IMG[sk] = mx(c * (1 - .10 * (np.sin(P[:, 2] * 2600) > .75))[:, None], hx('#f0cbb8'), nail * .8); m = mask('tongue'); IMG[m] = hx('#d0646a') * (1 + (noise(PX[m], 800) - .5) * .15)[:, None]
m = mask('tail'); P = PX[m]; N = norm(NX[m]); t = (-.1060 - P[:, 2]) / .1855; ph = (np.clip(t, 0, 1) ** 1.12 * 34) % 1; IMG[m] = mx(PINK * .96, hx('#dd8d86'), t) * (1 - .20 * np.exp(-((ph - .5) / .12) ** 2) - .12 * ss(0, 1, -N[:, 1]) + .08 * ss(.55, .9, ph) + (noise(P, 500) - .5) * .12)[:, None]
m = mask('ear'); P = mir(PX[m]); N = norm(NX[m]); Nm = N * np.stack([np.sign(PX[m][:, 0]), np.ones(len(N)), np.ones(len(N))], 1); c = J('earL') + V(.0125, .0150, -.0015); r = np.linalg.norm(P - c, axis=1) / .0212; front = ss(-.1, .15, Nm @ norm(V(.50, .10, .86))); ang = np.arctan2(P[:, 1] - J('earL')[1], P[:, 0] - J('earL')[0]); vein = np.abs(np.sin(ang * 9 + noise(P, 160) * 5)); inn = mx(mx(DEEP, PINK, ss(.15, .85, r)), hx('#f2aa9b'), ss(.86, 1., r) * .7) * (1 - .10 * ss(.25, .0, vein) * ss(1, .5, r))[:, None]; IMG[m] = mx(mx(PINK * .97, SIDE, .30 * ss(.75, .20, r)), inn, front) * (1 + (noise(P, 600) - .5) * .10)[:, None]
m = mask('eye'); P = mir(PX[m]); d = norm(P - EYE); a = np.degrees(np.arccos(np.clip(d @ norm(EYEDIR + V(-.12, .16, 0)), -1, 1))); sp = np.arctan2(d @ upv, d @ rt); c = mx(hx('#f7f3ee'), hx('#d9c4ba'), ss(55, 95, a)); iris = mx(hx('#8a5330'), hx('#4a2715'), ss(30, 46, a)) * (1 + .16 * np.sin(sp * 23) * .5 + .25 * ss(.2, -.8, np.sin(sp)))[:, None]; c = mx(c, iris, ss(47, 45, a)); c = mx(c, hx('#1a0f0a'), np.exp(-((a - 46) / 1.8) ** 2) * .8); c = mx(c, hx('#0a0807'), ss(31, 29, a))
sx = np.sign(PX[m][:, 0]); g = norm(EYEDIR + V(-.12, .16, 0) + upv * .34 + (V(.20, 0, 0) * sx[:, None])); c = mx(c, V(1, 1, 1), ss(10.5, 8, np.degrees(np.arccos(np.clip((d * g).sum(1), -1, 1))))); IMG[m] = c
m = mask('nose'); P = PX[m]; Q = mir(P); IMG[m] = mx(hx('#ee9c94'), hx('#8d3f41'), ss(.0023, .0012, np.linalg.norm((Q - V(.0040, .1272, .1246)) * V(1, 1.25, .6), axis=1))) * (1 - .22 * np.exp(-(P[:, 0] / .0006) ** 2) * (P[:, 1] < .1275) - .10 * ss(.128, .122, P[:, 1]))[:, None]
m = mask('tooth'); IMG[m] = mx(hx('#fbf4e2'), hx('#e4c88e'), ss(.1085, .1150, PX[m][:, 1]) * .7); m = mask('whisk'); IMG[m] = hx('#4c4543')
m = own == len(PARTS); P = PX[m]; IMG[m] = mx(hx('#f0b83c'), hx('#c97f1c'), ss(.45, .85, noise(P, 330)) * .7 + .3 * ss(.0165, .020, np.abs(P[:, 2]))) * (1 + (noise(P, 1100) - .5) * .22)[:, None]
# ---- shade where parts come close: under the belly, behind the ears, between the toes
on = (own >= 0) & (own < len(PARTS)) & ~mask('eye', 'whisk'); P, N = PX[on], norm(NX[on]); ao = np.ones(len(P))
trunk = mask('fur', 'jaw', 'ear', 'lid', 'under', 'nose', 'tooth', 'tongue')[on] # limbs move, so they leave no shadow painted on the body
for h, k in ((.004, .20), (.010, .17), (.020, .12)):
    for w, f in ((trunk, lambda P: np.minimum(whole(P), jaw(P))), (~trunk, lambda P: (lambda Q: np.minimum.reduce([arm(Q), leg(Q), hand(Q), foot(Q)]))(mir(P)))): ao[w] -= k * np.clip(1 - np.clip(f(P[w] + N[w] * h), 0, h) / h, 0, 1)
ao[mask('jaw')[on]] = .96 # it is tucked in when the mouth is shut, and must not come out black
IMG[on] *= np.clip(.72 + .28 * ao, .42, 1)[:, None] * mx(V(1.02, 1., .97), V(1, 1, 1), ao); print('painted', round(time.time() - T0, 1))
full = own >= 0; img = np.clip(IMG, 0, 1); have = full.copy()
for _ in range(10):
    s, c = np.zeros_like(img), np.zeros((SZ, SZ))
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): h = np.roll(have, (dy, dx), (0, 1)); s += np.roll(img, (dy, dx), (0, 1)) * h[..., None]; c += h
    new = ~have & (c > 0); img[new] = s[new] / c[new][:, None]; have |= new
img[~have] = BACK

# ---- some of the painted locks stand up as solid spikes
def spikes(count, small, big=1., seed=3):
    """Roots, tips and pictures of the locks that stand up; each is coloured by the very lock it stands on."""
    rr = np.random.default_rng(seed); P, F, N, U, W = [], [], [], [], []; un, vn = 0, 0; used = []; want = count + small; grown = np.zeros((0, 3))
    # The outline is nearly smooth: short tips that lie along the body, and real tufts only on the crown, the back of the neck and the elbows.
    Q = mir(LP); crownd = np.linalg.norm((LP - V(0, .1585, .050)) * V(1, 1, .8), axis=1); tuft = (crownd < .013) | ((np.abs(LP[:, 0]) < .017) & (np.abs(LP[:, 2] - .016) < .016) & (LP[:, 1] > .100)) | ((LK > 0) & (np.linalg.norm(Q - J('foreL') - V(0, 0, -.007), axis=1) < .011))
    cand = np.argsort(-rr.random(len(LP)) - 2. * tuft); room = lambda i: tuft[i] if vn < count else not tuft[i]
    for i in cand:
        if vn + un >= want: break
        if not tuft[i] and not .25 < facey(LP[i][None])[0] < 2 and LP[i][1] < .036: continue
        gap = .0042 if tuft[i] else .0088
        if len(grown) and np.min(np.linalg.norm(grown - LP[i], axis=1)) < gap: continue
        T = LT[i]; q = furparts[src[T]]; A = np.stack([tp[T][1] - tp[T][0], tp[T][2] - tp[T][0], LN[i]], 1); crown = crownd[i] < .013
        l = (LL[i] * (1.1 if crown else .95) if tuft[i] else min(LL[i], .021) * .72) * big; w = LW[i] * (1.5 if tuft[i] else 1.9) * big; d, n = LF[i], LN[i]; d = norm(d + (V(rr.uniform(-.40, .40), .55, -.35) if crown else 0)); s = norm(np.cross(n, d)); lift = (rr.uniform(.16, .30) + (.13 if crown else 0)) if tuft[i] else rr.uniform(.02, .09); r0 = LP[i] - n * .0011; longone = bool(tuft[i]) and vn < count
        pts = [r0 - s * w, r0 + s * w] + ([r0 + d * l * .55 + n * l * lift * .62 - s * w * .72, r0 + d * l * .55 + n * l * lift * .62 + s * w * .72] if longone else []) + [r0 + d * l + n * l * lift * (.80 if longone else 1) + s * w * .6 * rr.uniform(-1, 1)]; base_ = LP[i] - n * .0011
        fl = np.array([p - ((p - LP[i]) @ n) * n for p in pts]); fl = LP[i] + (fl - LP[i]) * np.array([1] * (len(pts) - 1) + [.86])[:, None]; g = np.linalg.solve(A, (fl - tp[T][0]).T).T; uvs = tu[T][0] + g[:, :1] * (tu[T][1] - tu[T][0]) + g[:, 1:2] * (tu[T][2] - tu[T][0]); xy = np.clip((uvs * SZ).astype(int), 0, SZ - 1)
        if (np.linalg.norm(PX[xy[:, 1], xy[:, 0]] - fl, axis=1) > .0035).any() or not full[xy[:, 1], xy[:, 0]].all(): continue
        o = sum(map(len, P)); fc = [(0, 1, 3), (0, 3, 2), (2, 3, 4)] if longone else [(0, 1, 2)]; c = np.cross(pts[1] - pts[0], pts[-1] - pts[0]); fc = fc if c @ n > 0 else [f[::-1] for f in fc]
        P.append(np.array(pts)); F += [[a + o for a in f] for f in fc]; N.append(np.array([norm(n + d * k) for k in ([0, 0, .12, .12, .3] if longone else [0, 0, .3])])); U.append(uvs); W.append(np.repeat((q['W'][q['F'][tid[T]]] * LB[i][:, None]).sum(0)[None], len(pts), 0)); grown = np.concatenate([grown, LP[i][None]]); vn += longone; un += not longone
    return np.concatenate(P), np.array(F), np.concatenate(N), np.concatenate(U), np.concatenate(W), (vn, un)

# ---- soft fur that stands off the body: cards of cut-out hair, laid like slates
def tile(w=64, h=96, n=4, seed=5):
    """Four little bunches of hair side by side: how bright, and where there is hair at all. The roots are at the bottom."""
    rr = np.random.default_rng(seed); A, L = np.zeros((h, w * n)), np.full((h, w * n), .97); y = (np.arange(h) + .5) / h; x = np.arange(w * n) + .5
    for k in range(n):
        for j in np.argsort(rr.random(26)):
            c = (j + .5) / 26; top = (.52 + .46 * math.sin(math.pi * c) ** .9) * rr.uniform(.50, 1.); x0 = w * (k + .13 + .74 * c); lean = w * ((c - .5) * .26 + rr.uniform(-.07, .07)); r = 2.3 * rr.uniform(.8, 1.25); tone = rr.uniform(.90, 1.)
            u = np.clip(y / top, 0, 1); mid = x0 + lean * u * u; foot0 = .10 * rr.random(); half = r * (1 - u ** 1.7) * np.clip((y - foot0) / .16, 0, 1) * (y < top); d = half[:, None] - np.abs(x[None] - mid[:, None]); a = np.clip(d + .5, 0, 1) * (y < top)[:, None]; L = L * (1 - a) + a * tone * (.95 + .05 * u)[:, None]; A = np.maximum(A, a)
        A[:, w * k:w * k + 2] = A[:, w * (k + 1) - 2:w * (k + 1)] = 0
    return L, A
def fluff(want, seed=3):
    """Where each card grows, its way, its length and its colour, taken from the picture under its root."""
    rr = np.random.default_rng(seed); Q = mir(LP); f = facey(LP); lb = LK > 0; crown = np.linalg.norm((LP - V(0, .1585, .050)) * V(1, 1, .8), axis=1) < .014; nape = (np.abs(LP[:, 0]) < .028) & (np.abs(LP[:, 2] - .020) < .022) & (LP[:, 1] > .098); cheek = (f > .5) & (Q[:, 0] > .018) & (LP[:, 1] < .134); rump = LP[:, 2] < -.080; gap = np.where(lb, .72, np.where(crown | cheek, .62, np.where(f > .5, .80, 1.))) * np.where(nape | rump, .85, 1.)
    long = np.where(crown, .0125, np.where(cheek, .0110, np.where(f > .5, .0075, np.where(lb, .0085, np.where(rump, .0125, np.where(nape, .0115, .0135)))))); lift = np.where(crown, .75, np.where(cheek, .34, np.where(f > .5, .18, np.where(rump, .36, np.where(nape, .28, .25)))))
    ok = ~((f > .5) & (Q[:, 2] > .088)) & ~((LP[:, 2] < -.098) & (LP[:, 1] < .060)) & ~(lb & ((whole(LP) < -.0020) | ((LK > 2) & (LP[:, 1] > .027)))); order = rr.permutation(np.nonzero(ok)[0]); g = .0088
    def pick(g):
        out = []; C = np.zeros((0, 3))
        for i in order:
            if len(C) and (((C - LP[i]) ** 2).sum(1) < (g * gap[i]) ** 2).any(): continue
            out.append(i); C = np.concatenate([C, LP[i][None]])
        return out
    lo, hi = .004, .02
    for _ in range(9): g = (lo + hi) / 2; k = pick(g); lo, hi = (g, hi) if len(k) > want else (lo, g)
    P, F, N, U, W, C = [], [], [], [], [], []; soft = img.copy()
    for _ in range(4): soft = (soft + np.roll(soft, 2, 0) + np.roll(soft, -2, 0) + np.roll(soft, 2, 1) + np.roll(soft, -2, 1)) / 5
    for i in pick(hi):
        n = LN[i]; d = LF[i] + (V(rr.uniform(-.5, .5), .7, -.2) if crown[i] else V(np.sign(LP[i][0]) * .35, -.10, 0) if cheek[i] else 0); d = norm(d - n * (d @ n)); s = norm(np.cross(n, d)); l = long[i] * rr.uniform(.70, 1.35); w = hi * gap[i] * (1.15 if not crown[i] else .95); q = furparts[src[LT[i]]]; r0 = LP[i] - n * .0014 - d * .003; tip = r0 + norm(d + n * (lift[i] + .08 * pale[i]) * rr.uniform(.7, 1.3)) * l
        if min(np.linalg.norm(mir(tip * a + r0 * (1 - a)) - EYE) for a in (0, .5, 1)) < .0132: continue
        xy = np.clip((np.einsum('i,ij->j', LB[i], tu[LT[i]]) * SZ).astype(int), 0, SZ - 1); c = soft[xy[1], xy[0]] * (1.0 + .06 * pale[i]) * rr.uniform(.97, 1.04); c = c / max(1, c.max()); k = rr.integers(4); o = 4 * len(P); flip = rr.random() < .5; u0, u1 = ((k + 1) / 4, k / 4) if flip else (k / 4, (k + 1) / 4)
        P.append(np.array([r0 - s * w, r0 + s * w, tip + s * w, tip - s * w])); F += [(o, o + 1, o + 2), (o, o + 2, o + 3)]; N.append(np.array([n, n, norm(n + d * .08), norm(n + d * .08)])); U.append(np.array([(u0, .01), (u1, .01), (u1, .99), (u0, .99)])); W.append(np.repeat((q['W'][q['F'][tid[LT[i]]]] * LB[i][:, None]).sum(0)[None], 4, 0)); C.append(np.stack([c * .98, c * .98, c * V(1.04, 1.02, 1), c * V(1.04, 1.02, 1)]))
    print('cards', len(P), 'apart', round(hi * 1000, 1)); return (np.concatenate(P), np.array(F), *map(np.concatenate, (N, U, W, C))) if P else None

# ---- the file
G = dict(asset=dict(version='2.0', generator='LOAD OUT scripts/crew-3d/rat.py'), scene=0, scenes=[dict(nodes=[0])], nodes=[], meshes=[], accessors=[], bufferViews=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], images=[], textures=[dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=k))) for k in (0, 1)], extensionsUsed=['KHR_mesh_quantization', 'EXT_texture_webp'], extensionsRequired=['KHR_mesh_quantization', 'EXT_texture_webp'])
tex = dict(index=0); mat = lambda n, r, **k: dict(name=n, pbrMetallicRoughness=dict(baseColorTexture=tex, metallicFactor=0, roughnessFactor=r), **k); G['materials'] = [mat('Coat', .86, doubleSided=True), mat('Wet', .16), mat('Ear', .75, emissiveTexture=tex, emissiveFactor=[.20, .15, .15]), dict(name='Fluff', pbrMetallicRoughness=dict(baseColorTexture=dict(index=1), metallicFactor=0, roughnessFactor=.9), alphaMode='MASK', alphaCutoff=.4, doubleSided=True)]; blob = bytearray()
def view(b, **k): blob.extend(b'\0' * (-len(blob) % 4)); G['bufferViews'].append(dict(buffer=0, byteOffset=len(blob), byteLength=len(b), **k)); blob.extend(b); return len(G['bufferViews']) - 1
def put(a, ty, ct, normd=False, target=None, mm=False, pad=0):
    raw = np.concatenate([a, np.zeros((len(a), pad), a.dtype)], 1) if pad else a; k = {}
    if target: k['target'] = target
    if pad: k['byteStride'] = raw.shape[1] * raw.itemsize
    d = dict(bufferView=view(raw.tobytes(), **k), componentType=ct, count=len(a), type=ty)
    if normd: d['normalized'] = True
    if mm: d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
    G['accessors'].append(d); return len(G['accessors']) - 1
SC = .5 # places are kept as whole numbers, .5 m to 32767
def prim(P, F, N, uv, W, material, C=None):
    """uv is per corner."""
    k = np.concatenate([F.reshape(-1, 1), np.round(np.clip(uv.reshape(-1, 2), 0, 1) * 65535).astype(int)], 1); u, inv = np.unique(k, axis=0, return_inverse=True); vi = u[:, 0]; at = dict(POSITION=put(np.round(P[vi] / SC * 32767).astype(np.int16), 'VEC3', 5122, True, 34962, True, 1), NORMAL=put(np.round(N[vi] * 127).astype(np.int8), 'VEC3', 5120, True, 34962, pad=1), TEXCOORD_0=put(np.stack([u[:, 1], 65535 - u[:, 2]], 1).astype(np.uint16), 'VEC2', 5123, True, 34962))
    if C is not None: c = np.clip(C[vi], 0, 1); at['COLOR_0'] = put(np.round(np.concatenate([np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4), np.ones((len(c), 1))], 1) * 255).astype(np.uint8), 'VEC4', 5121, True, 34962)
    if W is not None:
        w = W[vi]; o = np.argsort(-w, 1)[:, :4]; w = np.take_along_axis(w, o, 1); q = np.floor(w / w.sum(1, keepdims=True) * 255); q[:, 0] += 255 - q.sum(1); at['JOINTS_0'] = put(np.where(q > 0, o, 0).astype(np.uint8), 'VEC4', 5121, target=34962); at['WEIGHTS_0'] = put(q.astype(np.uint8), 'VEC4', 5121, True, 34962)
    G['meshes_v'] = G.get('meshes_v', 0) + len(vi); return dict(attributes=at, indices=put(inv.reshape(-1).astype(np.uint16), 'SCALAR', 5123, target=34963), material=material)
def join(parts):
    P, F, N, U, W, o = [], [], [], [], [], 0
    for q in parts: P.append(q['P']); F.append(q['F'] + o); N.append(q['N']); U.append(q['uv']); W.append(q['W']); o += len(q['P'])
    return tuple(map(np.concatenate, (P, F, N, U, W)))
def thin(q, ratio):
    """The same part with fewer triangles, its picture and bones carried over."""
    if ratio >= 1: return q
    me = bpy.data.meshes.new('t'); me.from_pydata(q['P'].tolist(), [], q['F'].tolist()); L = me.uv_layers.new(name='u'); L.data.foreach_set('uv', q['uv'].reshape(-1)); o = bpy.data.objects.new('t', me); bpy.context.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    P = np.array([v.co[:] for v in e.vertices]); F = np.array([list(t.vertices) for t in e.polygons]); u = np.zeros(len(e.loops) * 2); e.uv_layers[0].data.foreach_get('uv', u); bpy.data.objects.remove(o); gn = np.zeros_like(P); fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for c in range(3): np.add.at(gn, F[:, c], fn)
    gn = norm(gn); near = np.array([np.argmin(((q['P'] - p) ** 2).sum(1) + 4e-5 * (1 - q['N'] @ n)) for p, n in zip(P, gn)]); return dict(q, P=P, F=F, N=q['N'][near], W=q['W'][near], uv=u.reshape(-1, 3, 2))
HI = [IX[n] for n in HEADS]; grow = lambda P, W: P + (HS - 1) * W[:, HI].sum(1, keepdims=True) * (P - J('head'))
def rat(parts, sp, fl=None):
    more = [] if fl is None else [prim(grow(fl[0], fl[4]), fl[1], fl[2], fl[3][fl[1]], fl[4], 3, fl[5])]; extra = 0 if fl is None else len(fl[1])
    P, F, N, U, W = join([q for q in parts if q['mat'] not in (1, 3)]); P = grow(P, W); s = sp and (grow(sp[0], sp[4]), *sp[1:]); o = len(P); a = prim(P, F, N, U, W, 0) if not s else prim(np.concatenate([P, s[0]]), np.concatenate([F, s[1] + o]), np.concatenate([N, s[2]]), np.concatenate([U, s[3][s[1]]]), np.concatenate([W, s[4]]), 0); more += [prim(grow(q[0], q[4]), *q[1:], m) for q, m in ((join([q for q in parts if q['mat'] == k]), m) for k, m in ((1, 1), (3, 2)))]; return [a, *more], extra + (len(s[1]) if s else 0) + sum(len(q['F']) for q in parts)
near = rat(PARTS, None, fluff(620)); SMALL = dict(fur=.24, jaw=.4, arm=.42, leg=.42, hand=.28, foot=.28, tail=.5, ear=.40, eye=1, lid=.6, under=1, nose=.5, tooth=.6, tongue=.5)
far = rat([thin(q, SMALL[q['name'].rstrip('LR0123456789')]) for q in PARTS if q['name'] != 'whisk'], spikes(0, 110, 1.35, 9)); kids = {n: [] for n in NAMES}
for n in NAMES:
    if B[n][1]: kids[B[n][1]].append(n)
for n in HEADS[1:]: B[n] = (J('head') + HS * (B[n][0] - J('head')), B[n][1])
FIRST = 5; bone = {n: FIRST + i for i, n in enumerate(NAMES)}; sc = [SC] * 3
G['meshes'] = [dict(name='Rat', primitives=near[0]), dict(name='RatFar', primitives=far[0]), dict(name='Chip', primitives=[prim(CHIP[0], CHIP[1], CHIP[2], chipuv, None, 0)])]
G['nodes'] = [dict(name='SiteRat', children=[1, 2, 3, 4]), dict(name='Rat', mesh=0, skin=0), dict(name='RatFar', mesh=1, skin=0), dict(name='Chip', mesh=2, scale=sc), dict(name='bones', children=[bone['hips']])] + [dict(name=n, translation=(B[n][0] - (B[B[n][1]][0] if B[n][1] else 0)).round(6).tolist(), **(dict(children=[bone[k] for k in kids[n]]) if kids[n] else {})) for n in NAMES]
inv = np.stack([np.array([[SC, 0, 0, 0], [0, SC, 0, 0], [0, 0, SC, 0], [*(-B[n][0]), 1]], np.float32) for n in NAMES]).reshape(-1, 16); G['skins'] = [dict(name='rat', joints=[bone[n] for n in NAMES], skeleton=bone['hips'], inverseBindMatrices=put(inv, 'MAT4', 5126))]
im = bpy.data.images.new('rat', SZ, SZ); im.pixels.foreach_set(np.concatenate([img, np.ones((SZ, SZ, 1))], 2).astype(np.float32).ravel()); s = bpy.context.scene; s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.quality = 60; s.render.image_settings.color_mode = 'RGB'; s.view_settings.view_transform = 'Standard'; im.save_render(O + '/rat.webp', scene=s)
(np.clip(img, 0, 1)[::-1] * 255).astype(np.uint8).tofile(O + '/rat.rgb'); pic = open(O + '/rat.webp', 'rb').read(); L, A = tile(); im = bpy.data.images.new('hair', L.shape[1], L.shape[0], alpha=True); im.alpha_mode = 'CHANNEL_PACKED'; im.pixels.foreach_set(np.concatenate([np.repeat(L[..., None], 3, 2), A[..., None]], 2).astype(np.float32).ravel()); s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.quality = 60; im.save_render(O + '/hair.webp', scene=s); hair = open(O + '/hair.webp', 'rb').read(); G['images'] = [dict(name='rat', mimeType='image/webp', bufferView=view(pic)), dict(name='hair', mimeType='image/webp', bufferView=view(hair))]; (np.concatenate([np.repeat(L[..., None], 3, 2), A[..., None]], 2)[::-1] * 255).astype(np.uint8).tofile(O + '/hair.rgba'); print('hair', len(hair)); verts = G.pop('meshes_v'); blob.extend(b'\0' * (-len(blob) % 4)); G['buffers'] = [dict(byteLength=len(blob))]; js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(O + '/rat.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob))
print('RAT near', near[1], 'far', far[1], 'chip', len(CHIP[1]), 'points', verts, 'bones', len(NAMES), 'picture', len(pic), 'file', 28 + len(js) + len(blob), 'seconds', round(time.time() - T0, 1)); print({q['name']: len(q['F']) for q in PARTS})
