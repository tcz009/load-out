"""New faces for background people. blender -b --factory-startup -P heads.py -- WORKDIR
One clean head is laid over the finished crew's heads, so every place on one is the same place on all. A new face is then a mix: nose from here, jaw from there,
both sides evened out. Nobody's face is copied and no crew file is touched."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
OUT = sys.argv[sys.argv.index('--') + 1]
FROM = ['jake', 'rigger', 'terry', 'lee', 'sam', 'maya', 'rosa']; HAIR = ['dj'] # only for the shape of her hair
def solid(o):
    """One outer skin: welded, with nothing folded away inside the mouth or behind the lids."""
    first, inv = weld(o['P']); P, T = o['P'][first], inv[o['T']]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; return P, T, first
def biggest(T, n):
    lab = np.arange(n)
    while True:
        m = lab[T].min(1); l2 = lab.copy(); np.minimum.at(l2, T.ravel(), np.repeat(m, 3)); l2 = l2[l2]
        if (l2 == lab).all(): break
        lab = l2
    c = np.bincount(lab[T[:, 0]], minlength=n); return lab[T[:, 0]] == c.argmax()
def compact(P, T): use = np.unique(T); to = np.full(len(P), -1); to[use] = np.arange(len(use)); return P[use], to[T], use
def marks(c, P, T, tree):
    """Places everybody has, on the surface."""
    front = lambda x, y: (lambda h: np.array(h) if h else None)(tree.ray_cast(Vector((x, y, 1)), Vector((0, 0, -1)))[0]); A = {}; C = c.cfg
    eyes = sorted(C['eyes'], key=lambda e: -e['at'][0]); mid = []
    for n, e in enumerate(eyes):
        x, y = c.raw(*e['at']); hx, hy = np.array(e['half']) * c.k * (1.09 if 'headBigger' in C else 1); mid.append((x, y)); A['e', n, 0] = front(x, y)
        for i, a in enumerate(np.arange(12) * np.pi / 6): A['e', n, 1 + i] = front(x + (1 if n == 0 else -1) * np.cos(a) * hx * 1.02, y + np.sin(a) * hy * 1.02)
        for i, a in enumerate(np.arange(8) * np.pi / 4): A['e', n, 20 + i] = front(x + (1 if n == 0 else -1) * np.cos(a) * hx * 1.4, y + np.sin(a) * hy * 1.5)
    ey = (mid[0][1] + mid[1][1]) / 2; q = np.array(C['mouth']['z']); xs = np.linspace(q[0, 0], q[-1, 0], 7)[::-1]
    for i, x in enumerate(xs): A['m', i] = front(*c.raw(x, np.interp(x, q[:, 0], q[:, 1])))
    my = A['m', 3][1]; zs = np.linspace(my + .012, ey - .008, 60); prof = np.array([front(0, z) for z in zs]); tip = prof[prof[:, 2].argmax()]; A['n', 0] = tip
    for i, t in enumerate((.3, .6, .9)): A['n', 1 + i] = front(0, tip[1] + (ey - tip[1]) * t)
    under = prof[prof[:, 1] < tip[1]]; k = under[(under[:, 2] - np.interp(under[:, 1], [my, tip[1]], [A['m', 3][2], tip[2]])).argmin()] if len(under) > 2 else front(0, tip[1] - .014); A['n', 5] = k
    for s, n in ((1, 6), (-1, 7)): # wings: where the nose falls away to the cheek
        line = np.array([front(s * x, tip[1] - .006) for x in np.linspace(.004, .045, 42)]); d = np.gradient(line[:, 2]); w = line[max(4, int(np.argmin(d[4:32]) + 4))]; A['n', n] = w
    ch = c.raw(0, C['chin'])[1]
    for i, t in enumerate((.35, .7, .97)): A['c', i] = front(0, my + (ch - my) * t)
    for s, n in ((1, 0), (-1, 1)):
        near = (P[:, 0] * s > .07) & (P[:, 1] < ey + .012) & (P[:, 1] > ey - .035) & (P[:, 2] < A['e', 0, 0][2] - .05); v = P[near]; A['ear', n] = v[(v[:, 0] * s).argmax()]
    return A, ey, ch
def lay(P, E, T, tree, w, rounds=((.6, 10), (.8, 10), (.9, 6), (1, 3), (1, 1))):
    q = P.copy()
    for by, times in rounds:
        n = normals(q, T); near = np.zeros_like(q); ok = np.zeros(len(q))
        for i, p in enumerate(q):
            if w[i] < .01: continue
            h, hn, _, d = tree.find_nearest(Vector(p))
            if h is not None and d < .03: near[i] = h; ok[i] = ss(-.1, .4, float(np.dot(hn, n[i])))
        k = (w * ok * by)[:, None]; q = q + (near - q) * k; q = even(q, E, .8, times, .35 if by < 1 else .2)
    return q
crew = {w: Crew(w) for w in FROM + HAIR}; raw = {}
for w, c in crew.items():
    P, T, _ = solid(c.mesh['Head']); on = biggest(T, len(P)) if w not in ('terry', 'dj') else np.ones(len(T), bool); P, T, _ = compact(P, T[on]); tree = tree_of(P, T); A, ey, ch = marks(c, P, T, tree); raw[w] = (P, T, tree, A, ey, ch)
# ---- everybody to one size and place: middle of the eyes at the same point, the same height from eyes to chin
EYE, TALL = np.array([0, 1.55, .09]), .125
norm = {}
for w, (P, T, tree, A, ey, ch) in raw.items():
    k = TALL / (ey - ch); m = np.array([(A['e', 0, 0][0] + A['e', 1, 0][0]) / 2, ey, (A['e', 0, 0][2] + A['e', 1, 0][2]) / 2]); f = lambda p, k=k, m=m: (np.asarray(p) - m) * k + EYE; P2 = f(P); norm[w] = dict(P=P2, T=T, tree=tree_of(P2, T), A={n: f(v) for n, v in A.items()}, k=k, m=m)
# ---- the clean head: Jake's, without what is folded inside it, and the short hair ironed down to a skull
B = norm['jake']; P, T = B['P'], B['T']; cen = P[T].mean(1); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); hid = np.zeros(len(T), bool); lipy = B['A']['m', 3][1]
for i in np.nonzero((cen[:, 2] > .03) & (np.abs(cen[:, 0]) < .1) & ((np.abs(cen[:, 1] - lipy) < .02) | ((cen[:, 1] > 1.51) & (cen[:, 1] < 1.59))))[0]:
    h = B['tree'].ray_cast(Vector(cen[i] + [0, 0, .0006]), Vector((0, 0, 1)), .08)[0]; hid[i] = h is not None and (cen[i][1] < 1.5 or fn[i][2] <= 0)
T = T[~hid]; T = T[biggest(T, len(P))]; T = T[P[T].mean(1)[:, 1] > 1.358]; T = T[biggest(T, len(P))]; P, T, _ = compact(P, T)
def rims(T):
    d = {}; [d.__setitem__((a, b), 1) for f in T for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0]))]; nxt = {b: a for a, b in d if (b, a) not in d}; out = []
    while nxt:
        a, b = nxt.popitem(); loop = [a]
        while b in nxt: loop.append(b); b = nxt.pop(b)
        out.append(loop)
    return out
for loop in rims(T): # the slit between the lips and any other small hole
    if len(loop) > 2 and P[loop][:, 1].mean() > 1.40: P = np.vstack([P, P[loop].mean(0)]); n = len(P) - 1; T = np.vstack([T, [(loop[i], loop[(i + 1) % len(loop)], n) for i in range(len(loop))]])
print('open edges left', [(len(l), P[l][:, 1].mean().round(3)) for l in rims(T)])
E = edges(T); hairy = ss(1.585, 1.605, P[:, 1] + .35 * np.clip(.03 - P[:, 2], 0, .13)) * (1 - ss(1.0, .8, np.min([np.linalg.norm((P - B['A']['ear', s]) / [.05, .045, .05], axis=1) for s in (0, 1)], axis=0)))
for _ in range(120): P = even(P, E, hairy, 1, .5); P = even(P, E, hairy, 1, -.52) # smooth without shrinking
P = P - normals(P, T) * (hairy * .007)[:, None]; P = even(P, E, hairy, 6); P0 = P.copy()
def skull(q, high=.092, y0=1.588):
    """A round crown on whatever the brow and the sides of the head ask for."""
    d = P0 - [0, y0, -.02]; th = np.arctan2(d[:, 0], d[:, 2]); ph = np.arctan2(d[:, 1], np.hypot(d[:, 0], d[:, 2])); band = (np.abs(P0[:, 1] - 1.575) < .014) & (ph < .3); side = band & (np.abs(d[:, 2]) < .05); wx = np.percentile(np.abs(q[side & (np.abs(P0[:, 0]) < .098)][:, 0]), 90); f, b = np.percentile(q[band & (np.abs(d[:, 0]) < .05) & (d[:, 2] > 0)][:, 2], 60), np.percentile(q[band & (np.abs(d[:, 0]) < .05) & (d[:, 2] < 0)][:, 2], 8); zc, rz = (f + b) / 2, (f - b) / 2
    mid, size, k = np.array([0, y0, zc]), np.array([wx, high, rz]), ss(.02, .38, ph)[:, None]
    def round_(v): u = v - mid; r = ((np.abs(u) / size) ** 2.25).sum(1, keepdims=True) ** (-1 / 2.25); return mid + u * np.where(u[:, 1:2] > -.02, r, 1)
    full = np.minimum(1, k[:, 0] * 2)
    for _ in range(80): q = even(q, E, full, 1, .6); q = q + (round_(q) - q) * k
    return even(q, E, full * (1 - k[:, 0]), 6, .5)
P = skull(P); print('template', len(P), len(T), 'top', P[:, 1].max().round(3))
up = np.where(P[:, 1] > EYE[1])[0]
def mirrored(P, T):
    tr = tree_of(P, T); idx, bar = np.zeros((len(P), 3), int), np.zeros((len(P), 3))
    for i, p in enumerate(P * [-1, 1, 1]):
        h, _, f, _ = tr.find_nearest(Vector(p)); a, b, c = P[T[f]]; v0, v1, v2 = b - a, c - a, np.array(h) - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; q = d00 * d11 - d01 * d01 or 1e-12; v, w = (d11 * d20 - d01 * d21) / q, (d00 * d21 - d01 * d20) / q; idx[i] = T[f]; bar[i] = np.clip([1 - v - w, v, w], 0, 1); bar[i] /= bar[i].sum()
    return idx, bar
MI, MB = mirrored(P, T); both = lambda q: (q + (q[MI] * MB[..., None]).sum(1) * [-1, 1, 1]) / 2
P = both(P); tt = tree_of(P, T); fake = type('C', (), {})()
base = {k: v.copy() for k, v in B['A'].items()}
for k in list(base): base[k] = np.array(tt.find_nearest(Vector(base[k]))[0])
# skin that may be laid on the other head: the face. Skull, ears, neck and the back follow smoothly
ears = np.zeros(len(P)); 
for s in (0, 1): ears = np.maximum(ears, 1 - ss(.022, .05, np.linalg.norm((P - base['ear', s]) * [1, .8, .7], axis=1)))
face = ss(-.035, .0, P[:, 2]) * (1 - ears) * (1 - ss(1.595, 1.625, P[:, 1])) * ss(1.405, 1.43, P[:, 1] + .3 * (P[:, 2] - .05))
S = {}
for w in FROM + HAIR:
    A = norm[w]['A']; keys = [k for k in base if k in A and A[k] is not None and base[k] is not None and not (w in HAIR and k[0] == 'ear')]; keep = [np.array([x, y, z]) for x in (-.04, .04) for y, z in ((1.36, -.05), (1.36, .0))] + [np.array(q) for q in ((0, 1.70, 0), (0, 1.62, -.10), (.07, 1.6, -.05), (-.07, 1.6, -.05))]
    wide = (A['ear', 0][0] - A['ear', 1][0]) / (base['ear', 0][0] - base['ear', 1][0]) if w not in HAIR else 1; move = bend([base[k] for k in keys] + keep, [A[k] for k in keys] + [q * [wide if q[1] > 1.5 else 1, 1, 1] for q in keep]); q = move(P)
    q = lay(q, E, T, norm[w]['tree'], face) if w != 'jake' else q; S[w] = skull(q); print(w, 'laid')
np.savez(OUT + '/fits.npz', P=P, T=T, face=face, ears=ears, MI=MI, MB=MB, **{'S_' + w: v for w, v in S.items()}, **{'km_' + w: np.array([v['k'], *v['m']]) for w, v in norm.items()}, **{'base_' + '_'.join(map(str, k)): v for k, v in base.items()})

# ---- new faces: each part of the face from a different mix, measured from the middle of them all
mean = skull(sum(both(S[w]) for w in FROM) / len(FROM)); D = {w: both(S[w]) - mean for w in FROM}; hold = 1 - ss(1.385, 1.44, P[:, 1] - .35 * np.maximum(0, P[:, 2] - .02)); Lm = lambda k: np.array(tt.find_nearest(Vector(base[k]))[0])
g = lambda at, r: np.exp(-(((np.abs(P[:, :1]) * [1, 0, 0] + P * [0, 1, 1]) - np.abs(at) * [1, 0, 0] - np.array(at) * [0, 1, 1]) ** 2 / np.array(r) ** 2).sum(1))
nose = np.clip(g(Lm(('n', 0)) + [0, .004, 0], [.03, .032, .05]) * 1.5, 0, 1); lips = np.clip(g(Lm(('m', 3)) + [0, -.006, 0], [.055, .026, .06]) * 1.5, 0, 1) * (1 - nose); eye = np.clip(g(Lm(('e', 0, 0)) + [0, .006, 0], [.045, .034, .06]) * 1.6, 0, 1) * (1 - nose); rest = 1 - np.clip(nose + lips + eye, 0, 1); M = np.stack([rest, eye, nose, lips], 1); M /= M.sum(1, keepdims=True); M = np.clip(even(M, E, 1., 10), 0, 1); M /= M.sum(1, keepdims=True)
FACES = json.load(open(HERE + '/faces.json'))
def lay_points(q, tr, x, y, off=0.): h, n, _, _ = tr.ray_cast(Vector((x, y, 1)), Vector((0, 0, -1))); return (np.array(h) + np.array(n) * off if h else None)
def new_face(F):
    q = mean.copy()
    for i, part in enumerate(('head', 'eyes', 'nose', 'mouth')):
        for w, k in F[part].items(): q = q + D[w] * (M[:, i] * k * 1.3)[:, None]
    for at, r, by in F.get('nudge', []): q = q + g(np.array(at), r)[:, None] * np.array(by) * np.stack([np.sign(P[:, 0]) * np.minimum(1, np.abs(P[:, 0]) / .01) if at[0] else np.ones(len(P)) * 0, np.ones(len(P)), np.ones(len(P))], 1)
    q = both(q); q = q * (1 - hold[:, None]) + (P * F.get('neck', 1.) * [1, 0, 0] + P * [0, 1, 1]) * hold[:, None]; return even(skull(q), E, .35 * (1 - np.clip(eye * 1.3, 0, 1)), 2)
def place(A, q, tr0, at): # where a place on the clean head has gone on this face
    h, _, f, _ = tr0.find_nearest(Vector(at)); a, b, c = P[T[f]]; v0, v1, v2 = b - a, c - a, np.array(h) - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; k = d00 * d11 - d01 * d01 or 1e-12; v, w = (d11 * d20 - d01 * d21) / k, (d00 * d21 - d01 * d20) / k; return np.array([1 - v - w, v, w]) @ q[T[f]]
faces = {f['name']: new_face(f) for f in FACES}
np.savez(OUT + '/faces.npz', P=P, T=T, mean=mean, hairy=hairy, **{'F_' + n: q for n, q in faces.items()}, **{'base_' + '_'.join(map(str, k)): v for k, v in base.items()}, sizes=np.array([1 / norm[w]['k'] for w in FROM])); print('size', {w: (1 / norm[w]['k']).round(3) for w in FROM})
skin = np.array([.82, .66, .56]); every = [P] + [both(S[w]) for w in FROM]; save(np.concatenate([np.concatenate([draw(q, T, skin, y, (0, 1.54), .42, 300) for q in every], 1) for y in (0, 55)], 0), OUT + '/fits.jpg')
save(np.concatenate([np.concatenate([draw(q, T, skin, y, (0, 1.54), .42, 260) for q in faces.values()], 1) for y in (0, 55)], 0), OUT + '/faces.jpg')
