"""The quick route, second half: a clean head for a raw model. The medic's finished head (a smooth skin with its own lids, mouth and face shapes; SHAPE only, their file is never
touched) is stretched onto this person's face, then painted from the two big head drawings. See README.md, "The quick route".
<blender python> quick_head.py RAW.glb person.json OUTDIR FACE_TOOL      (OUTDIR already holds body.npz and bones.json from quick_body.py)
Metres, x to their left, y up, z to the front. Leaves skin.npz, rig.json and the six pictures for far.py and pack.py, and check.jpg to look at."""
import sys, json, glob, subprocess; sys.dont_write_bytecode = True
from quick_look import *
raw, cfg, out, tool = sys.argv[1:5]; C = json.load(open(cfg)); H = C['height']; here = os.path.dirname(os.path.abspath(__file__)); F = C['face']
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)); lum = lambda a: a @ np.array([.3, .59, .11]); T0 = __import__('time').time(); log = lambda *a: print(f'[{__import__("time").time() - T0:5.1f}]', *a, flush=True)
def blur(a, r): # box three times over
    a = a.astype(np.float32); two = a.ndim == 2; a = a[..., None] if two else a
    for ax in (0, 1):
        for _ in range(3): p = np.concatenate([np.repeat(a.take([0], ax), r + 1, ax), a, np.repeat(a.take([-1], ax), r, ax)], ax).cumsum(ax, dtype=np.float64); n = a.shape[ax]; a = ((p.take(range(2 * r + 1, 2 * r + 1 + n), ax) - p.take(range(0, n), ax)) / (2 * r + 1)).astype(np.float32)
    return a[..., 0] if two else a
RP, RT, RUV, RTEX = load(raw, H); RN = normals(RP, RT); key_ = F.get('pictures', os.path.basename(cfg)[:-5]); F = {v: f'{os.environ.get("PICTURES", ".")}/{key_}-head-{v}/picture.png' for v in ('front', 'side')} | F; front, side = image(F['front']), image(F['side']); face_mid = F.get('mid', H - .24)

# ---- where each drawing lies on the raw model: the place and size at which the two pictures agree best
def lay(pic, yaw):
    S = 110; tall = .5; ref = draw(RP, RT, RUV, RTEX, face_mid, tall, yaw, S * 4, flat=True).reshape(S, 4, S, 4, 3).mean((1, 3)); h, w = pic.shape[:2]; small = blur(pic, max(1, w // 260)); Y, X = np.mgrid[:S, :S]; X = (X + .5 - S / 2) * tall / S; Y = -(Y + .5 - S / 2) * tall / S; pad = np.array(small[4:20, 4:20].mean((0, 1)))
    low = Y < F.get('from', -.2)
    def score(m, dx, dy): # m: metres across the drawing
        u = (X - dx) / m + .5; v = -(Y - dy) / m * w / h + .5; c = pick(small, u, v); c[(u < 0) | (u > 1) | (v < 0) | (v > 1)] = pad; a = c - .5; b = ref - .5; a = a[~low]; b = b[~low]; return float((a * b).sum() / np.sqrt((a * a).sum() * (b * b).sum() + 1e-9))
    best = max((score(m, dx, dy), m, dx, dy) for m in np.linspace(.3, .66, 13) for dx in np.linspace(-.12, .12, 9) for dy in np.linspace(-.12, .12, 9)); step = [.03, .03, .03]
    for _ in range(9): _, m, dx, dy = best; best = max([best] + [(score(m + a * step[0], dx + b * step[1], dy + c * step[2]), m + a * step[0], dx + b * step[1], dy + c * step[2]) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1)]); step = [q * .62 for q in step]
    s, m, dx, dy = best; log('drawing', 'front' if yaw == 0 else 'side', 'agrees', round(s, 3), 'across', round(m, 4), 'at', round(dx, 4), round(dy, 4)); return m, dx, dy + face_mid
key = f'{out}/lay.json'; LAY = json.load(open(key)) if os.path.exists(key) else [lay(front, 0), lay(side, -90)]; json.dump([list(map(float, q)) for q in LAY], open(key, 'w'))
class Laid: # a drawing on the figure: metres to picture and back
    def __init__(s, pic, at): s.pic, (s.m, s.x, s.y) = pic, at; s.h, s.w = pic.shape[:2]
    def metres(s, p): p = np.asarray(p, float); return np.stack([(p[..., 0] / s.w - .5) * s.m + s.x, -(p[..., 1] - s.h / 2) / s.w * s.m + s.y], -1)
    def share(s, a, y): return (a - s.x) / s.m + .5, -(y - s.y) / s.m * s.w / s.h + .5
FR, SI = Laid(front, LAY[0]), Laid(side, LAY[1])
if 'faceScale' in F: # the big head drawing can have a longer face than the figure: [scale, height of the eyes, front of the face], laid on again about the eyes
    k_, ye_, ze_ = F['faceScale']
    for L, c_ in ((FR, 0.), (SI, ze_)): L.m *= k_; L.x = c_ + (L.x - c_) * k_; L.y = ye_ + (L.y - ye_) * k_

# ---- the face's marks on the front drawing: outline points from the Mac's face finder, the eyes read off their own whites
key = f'{out}/marks.json'
for go in range(6): # the Mac's face finder sometimes hangs; what it found is kept
    if os.path.exists(key): break
    if len(F.get('marks', {})) > 8: json.dump(F['marks'], open(key, 'w')); break # it finds nothing under a big moustache: marked by hand
    try: found = subprocess.run([tool, F['front']], capture_output=True, text=True, timeout=20).stdout.splitlines()[-1]; json.loads(found); open(key, 'w').write(found)
    except subprocess.TimeoutExpired: log('face finder hung, again')
marks = json.load(open(key)); marks.update(F.get('marks', {})); g_ = lum(front); sat = front.max(2) - front.min(2)
def eye(which): # their left eye is on the right of the picture
    c = np.array(marks['rp' if which > 0 else 'lp'][0]); e = np.array(marks['rightEye' if which > 0 else 'leftEye']); wide = np.ptp(e[:, 0]) * 1.0; c = np.array(F.get('irisAt', {}).get('L' if which > 0 else 'R', c), float); x0, x1, y0, y1 = (int(q) for q in (c[0] - wide, c[0] + wide, c[1] - wide * .72, c[1] + wide * .72)); g, s = g_[y0:y1, x0:x1], sat[y0:y1, x0:x1]
    cy, cx = c[1] - y0, c[0] - x0; yy, xx = np.mgrid[:g.shape[0], :g.shape[1]]
    for looser in (0, 1, 2): # whites drawn a warm cream need a little more room; skin has about twice as much colour as that
        pale = (g > F.get('pale', .40)) & (s < F.get('paleSat', .17) + .055 * looser) & (s / np.maximum(g, .01) < .27 + .055 * looser); r3 = front[y0:y1, x0:x1].astype(float)
        if looser: pale &= (s < .17) | (r3[..., 0] - r3[..., 1] >= .8 * (r3[..., 1] - r3[..., 2])) # more room for warm cream only, never for yellow
        edge = [] # takes in the white under the shade of the lid
        for dy in range(int(wide * -.02), int(wide * .3)): # the iris between its two whites, below the glint
            k = int(cy) + dy; r_ = pale[k] if k < len(pale) else pale[0] * False; a = np.nonzero(r_[:int(cx)])[0]; b = np.nonzero(r_[int(cx):])[0]
            if len(a) and len(b) and b.min() + int(cx) - a.max() > wide * .1: edge += [(a.max(), k), (b.min() + int(cx), k)]
        if len(edge) >= 24: break
    if len(edge) < 12: sys.exit(f'STOPPED: no iris between two whites in the drawing, eye {which}. Set irisAt or paleSat in the settings.')
    q = np.array(edge, float)
    for _ in range(6): # the circle through those edges, without the odd ones
        ce = np.linalg.lstsq(np.column_stack([q * 2, np.ones(len(q))]), (q ** 2).sum(1), rcond=None)[0]; R = float(np.sqrt(ce[2] + ce[0] ** 2 + ce[1] ** 2)); off = np.abs(np.hypot(*(q - ce[:2]).T) - R); q = q[off <= max(np.percentile(off, 90), .8)]
    cx, cy = float(ce[0]), float(ce[1]); c = np.array([cx + x0, cy + y0]); glint = np.hypot(xx - cx, yy - cy) < R * .92; w = pale & ~glint
    seen = np.zeros_like(w); stack = [tuple(p) for p in np.argwhere(w & (np.abs(np.hypot(xx - cx, yy - cy) - R * 1.25) < R * .2))] # only white that touches the iris
    while stack:
        a, b = stack.pop()
        if 0 <= a < w.shape[0] and 0 <= b < w.shape[1] and w[a, b] and not seen[a, b]: seen[a, b] = True; stack += [(a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)]
    cols = np.nonzero(seen.sum(0) > 1)[0]; tops = np.array([np.nonzero(seen[:, k])[0].min() for k in cols], float); bots = np.array([np.nonzero(seen[:, k])[0].max() for k in cols], float); use = np.abs(cols - cx) > R * 1.02; ends = (cols.min(), cols.max()); t = lambda k: (np.asarray(k, float) - ends[0]) / (ends[1] - ends[0]) * 2 - 1
    up, dn = (np.polyfit(t(cols[u]), q[u], 3) for q, u in ((tops, use), (bots, bots > 0))); return dict(c=(cx + x0, cy + y0), r=R, ends=(ends[0] + x0, ends[1] + x0), up=lambda k: np.polyval(up, t(np.asarray(k) - x0)) + y0, dn=lambda k: np.polyval(dn, t(np.asarray(k) - x0)) + y0, white=np.median(front[y0:y1, x0:x1][seen], 0))
EY = {m: eye(m) for m in (1, -1)}
for m, e in EY.items(): log('eye', m, 'iris', np.round(e['c'], 1), 'r', round(e['r'], 1), 'from', np.round(e['ends'], 1))

# ---- the clean head it starts from
M = Model(glob.glob(f'{here}/../../public/assets/models/crew/medic-*.glb')[0]); f = np.arange(len(M.P))
while 1:
    g = f.copy(); q = f[M.tri].min(1); [np.minimum.at(g, M.tri[:, k], q) for k in range(3)]; g = g[g]
    if (g == f).all(): break
    f = g
kind = np.full(len(M.P), -1); size = np.bincount(f[M.tri[:, 0]], minlength=len(f)) # 0 skin, 1 ears, 2 lids, lashes and mouth; the medic's own hair is left behind
for i in np.nonzero(size)[0]:
    s = f == i; moves = max(np.abs(M.K[k][s]).max() for k in ('blink', 'jawOpen')); kind[s] = 0 if size[i] > 4000 else 2 if moves > .005 else 1 if size[i] == 440 else -1
on = (kind[M.tri] >= 0).all(1); used = np.unique(M.tri[on]); new = np.full(len(M.P), -1); used = used[np.argsort(kind[used] == 2, kind='stable')]; new[used] = np.arange(len(used)); P0 = M.P[used]; tri = new[M.tri[on]]; uv = M.uv[on]; K0 = {k: a[used] for k, a in M.K.items()}; kind = kind[used]
from collections import OrderedDict
px = lambda a, b: np.array([(700 - a) * .3 / 1400, 1.44 + (700 - b) * .3 / 1400]) # the medic's eye as measured on a picture of them
lid0 = dict(outer=px(318, 590), inner=px(556, 655), u1=px(378, 545), u2=px(437, 530), u3=px(497, 548), d1=px(378, 635), d2=px(437, 654), d3=px(497, 656), iris=np.array([.05256, 1.46287]))
skin0 = np.nonzero(kind == 0)[0]; on_face = lambda p: P0[skin0[np.argmin(np.linalg.norm(P0[skin0, :2] - p, axis=1) + 9 * (P0[skin0, 2] < .03))], 2]
def ray(x, y, back=False): # the raw figure's skin straight in front of (x, y)
    T = RP[RT][:, :, :2]; a, b, c = T[:, 0], T[:, 1], T[:, 2]; d = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); d = np.where(np.abs(d) < 1e-14, 1e-14, d); u = ((x - a[:, 0]) * (c[:, 1] - a[:, 1]) - (y - a[:, 1]) * (c[:, 0] - a[:, 0])) / d; v = ((b[:, 0] - a[:, 0]) * (y - a[:, 1]) - (b[:, 1] - a[:, 1]) * (x - a[:, 0])) / d; k = (u >= 0) & (v >= 0) & (u + v <= 1); zz = RP[RT[k]][:, :, 2]; h = zz[:, 0] * (1 - u[k] - v[k]) + zz[:, 1] * u[k] + zz[:, 2] * v[k]; return float(h.min() if back else h.max()) if len(h) else 0.
soft_ray = lambda x, y, r=.004: float(np.mean([ray(x + a * r, y + b * r) for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))]))
A, B = [], [] # from, to
def pin(p, q): A.append(np.array(p, float)); B.append(np.array(q, float))
mean2 = lambda k: np.array(marks[k]); lx = FR.metres
for m, e in EY.items():
    a, b = e['ends']; a, b = (a, b) if m < 0 else (b, a); t = lambda k: a + (b - a) * k; pts = dict(outer=(a, (e['up'](a) + e['dn'](a)) / 2), inner=(b, (e['up'](b) + e['dn'](b)) / 2), iris=e['c'], **{f'u{i}': (t(k), e['up'](t(k))) for i, k in ((1, .25), (2, .5), (3, .75))}, **{f'd{i}': (t(k), e['dn'](t(k))) for i, k in ((1, .25), (2, .5), (3, .75))}); e['pts'] = {k: lx(v) for k, v in pts.items()}
    deep = np.mean([soft_ray(*e['pts'][k], .006) for k in ('u1', 'u3', 'd1', 'd2', 'd3', 'iris')])
    for k, v in ((k, lid0[k]) for k in ('outer', 'inner', 'iris')): q = e['pts'][k]; pin((v[0] * m, v[1], on_face(v)), (*q, .5 * soft_ray(*q) + .5 * deep))
ins, outr, nose, crest = lx(mean2('inner')), lx(mean2('outer')), lx(mean2('nose')), lx(mean2('crest'))
corner = [outr[outr[:, 0].argmin()], outr[outr[:, 0].argmax()]]; mid = float((corner[0][0] + corner[1][0]) / 2); seam = float(ins[np.abs(ins[:, 0] - mid).argmin(), 1]) if 'seam' not in F else F['seam']; lipx = np.abs(outr[:, 0] - mid) < .012; top, low = outr[lipx, 1].max(), outr[lipx, 1].min(); half = (corner[1][0] - corner[0][0]) / 2
for m, c in ((-1, corner[0]), (1, corner[1])): pin((.0432 * m, 1.3832, .1222), (*c, soft_ray(*c))); q = (mid + m * half * .5, seam + (c[1] - seam) * .25); pin((.0218 * m, 1.3756, .1243), (*q, soft_ray(*q)))
for y0, z0, y in ((1.3738, .1251, seam), (1.3808, .1309, top), (1.3620, .129, low)): pin((0, y0, z0), (mid, y, soft_ray(mid, y)))
base = nose[nose[:, 1].argmin()]; nose = nose[nose[:, 1] < base[1] + .4 * np.ptp(nose[:, 1])]; wing = [nose[nose[:, 0].argmin()], nose[nose[:, 0].argmax()]]; ys = np.linspace(base[1] - .004, base[1] + .05, 60); tip = max(ys, key=lambda y: ray(mid, y)); pin((0, 1.406, .1432), (mid, tip, ray(mid, tip))); pin((0, 1.3905, .1300), (mid, base[1] - .001, soft_ray(mid, base[1] - .001)))
for m, w in ((-1, wing[0]), (1, wing[1])): pin((.0257 * m, 1.4035, on_face(np.array([.0257, 1.4035]))), (*w, soft_ray(*w)))
eyey = np.mean([e['pts']['iris'][1] for e in EY.values()]); pin((0, 1.4632, .1258), (mid, eyey, ray(mid, eyey))); chin = C['chin']; pin((0, 1.3167, .1109), (mid, chin + .012, ray(mid, chin + .012))); pin((0, 1.3012, .0811), (mid, chin, ray(mid, chin + .004) - .03))
for m, k in ((1, 'rightBrow'), (-1, 'leftBrow')): b = lx(mean2(k)).mean(0); pin((.058 * m, 1.483, on_face(np.array([.058, 1.483]))), (*b, soft_ray(*b)))
# how wide and how deep: the side of the face in front of the ear, the back of the head and the neck
ex, ey, ez = F['ear']['x'], F['ear']['y'], F['ear']['z']
def wide(P, tri, y, z): T = P[tri]; c = T.mean(1); k = (np.abs(c[:, 1] - y) < .012) & (np.abs(c[:, 2] - z) < .012); return float(np.percentile(np.abs(c[k, 0]), 85)) if k.sum() > 2 else None
skt = tri[(kind[tri] == 0).all(1)]; zs = ez[1] + .012
for y0, y in ((1.465, eyey), (1.40, tip), (1.375, seam), (1.345, (seam + chin) / 2)):
    a, b = wide(P0, skt, y0, .028), wide(RP, RT, y, zs)
    if a and b:
        for m in (1, -1): pin((a * m, y0, .028), (b * m, y, zs))
crown = F['crown']; pin((0, 1.585, -.02), (0, crown, (ez[0] + ez[1]) / 2 + .01)); pin((0, 1.50, -.1235), (0, eyey + .04, F['back'])); pin((0, 1.58, .08), (0, crown, ray(mid, eyey + .05) - .01))
for m in (1, -1): pin((.0905 * m, 1.576, -.01), (F['wide'] * m, crown, (ez[0] + ez[1]) / 2))
nk = C['cut']; WHOLE = nk.get('whole'); cutat = lambda z: np.interp(z, [nk['back'][1], (nk['back'][1] + nk['front'][1]) / 2, nk['front'][1]], [nk['back'][0], nk['side'], nk['front'][0]])
if WHOLE: line_ = np.array(WHOLE['line'], float); cutat = lambda z: np.interp(z, line_[:, 0], line_[:, 1]) # the whole raw neck goes: this line [how far forward, height] runs under all its skin, along the edge of the clothes. The clean neck reaches down behind them
for m in (1, -1): pin((.0535 * m, 1.25, -.005), (nk['wide'] * m, nk['side'] + .02, (nk['back'][1] + nk['front'][1]) / 2))
pin((0, 1.222, .054), (0, nk['front'][0], nk['front'][1])); pin((0, 1.222, -.066), (0, nk['back'][0], nk['back'][1])); pin((0, 1.186, .054), (0, nk['front'][0] - .036, nk['front'][1] + .004)); pin((0, 1.186, -.067), (0, nk['back'][0] - .036, nk['back'][1] - .004))
nb_ = wide(P0, tri[(kind[tri] == 0).all(1)], 1.19, -.005) or .06
for m in (1, -1): pin((nb_ * m, 1.186, -.005), (nk['wide'] * 1.08 * m, nk['side'] - .034, (nk['back'][1] + nk['front'][1]) / 2))
A, B = np.array(A), np.array(B); n = len(A); R_ = lambda a, b: np.sqrt(((a[:, None] - b[None]) ** 2).sum(2) + .01 ** 2); L = np.block([[R_(A, A) + np.eye(n) * 1e-5, np.ones((n, 1)), A], [np.vstack([np.ones(n), A.T]), np.zeros((4, 4))]]); X = np.linalg.solve(L, np.vstack([B, np.zeros((4, 3))]))
bend = lambda p: R_(p, A) @ X[:n] + X[n] + p @ X[n + 1:]
P1 = bend(P0); log('pinned', n, 'places')

# ---- then onto the raw face itself, softly: its own cheeks, jaw and beard, none of its lumps
sk = kind == 0; E = np.unique(np.sort(np.concatenate([skt[:, [0, 1]], skt[:, [1, 2]], skt[:, [2, 0]]]), 1), axis=0); seam_pairs = None; deg = np.bincount(E.ravel(), minlength=len(P1)); deg = np.maximum(deg, 1)[:, None]
def spread(d): s = np.zeros_like(d); np.add.at(s, E[:, 0], d[E[:, 1]]); np.add.at(s, E[:, 1], d[E[:, 0]]); return s / deg
cent = RP[RT].mean(1); ear_ = (np.abs(cent[:, 0]) > ex[0] - .004) & (cent[:, 1] > ey[0] - .008) & (cent[:, 1] < ey[1] + .008) & (cent[:, 2] > ez[0] - .02) & (cent[:, 2] < ez[1] + .004); hat_ = cent[:, 1] > F['hatUnder'][0] + (F['hatUnder'][1] - F['hatUnder'][0]) * ss(-.08, .1, cent[:, 2]) if 'hatUnder' in F else np.zeros(len(cent), bool)
rc = pick(RTEX, *RUV.mean(1).T); handy = (np.abs(cent[:, 0]) > .55 * np.abs(RP[:, 0]).max()) & (cent[:, 1] < .62 * H); rf = np.median(rc[handy], 0) if 'rawFlesh' not in C else np.array(C['rawFlesh']) / 255; fleshy = np.linalg.norm(rc / np.maximum(lum(rc), .02)[:, None] - rf / lum(rf), axis=1) < .3; good = ((cent[:, 1] > cutat(cent[:, 2]) - .002) | (fleshy & (cent[:, 1] > cutat(cent[:, 2]) - .04))) & ~ear_ & ~hat_ & (np.abs(cent[:, 0]) < .2)
if WHOLE: good &= (cent[:, 1] > C['chin'] - .004) | (fleshy & (np.abs(cent[:, 0]) < WHOLE['wide'] + .009) & (cent[:, 2] > .03)) # below the chin only the neck's own skin is a guide, no cloth, hair or jewellery
hairy = np.zeros(len(RT), bool)
def in_hat(p): # places as the hat sees them: along x, along its front, up from its rim, and how far out (1 is the shell)
    h_ = C['hat']; q = np.asarray(p, float) - [h_['at'][0], h_['at'][2], -h_['at'][1]]; ti = np.radians(-h_['tip']); up_h = q[..., 1] * np.cos(ti) - q[..., 2] * np.sin(ti); fw = q[..., 2] * np.cos(ti) + q[..., 1] * np.sin(ti); return q[..., 0], fw, up_h, np.hypot(q[..., 0] / h_['half'][0], fw / h_['half'][1])
def from_hat(x_, fw, up_h): h_ = C['hat']; ti = np.radians(-h_['tip']); return np.stack([np.asarray(x_) + h_['at'][0], up_h * np.cos(ti) + fw * np.sin(ti) + h_['at'][2], fw * np.cos(ti) - up_h * np.sin(ti) - h_['at'][1]], -1)
if 'hair' in C: # hair that stands off the head is kept from the raw model: told by its colour, and only in these places
    h = C['hair']; dist = np.min([np.linalg.norm(rc - np.array(c) / 255, axis=1) for c in h['like']], 0); hairy = (dist < h.get('near', .2)) & (cent[:, 1] > h['above']) & ~hat_
    if 'hat' in C: _, _, u_, f_ = in_hat(cent); hairy = (dist < h.get('near', .2)) & (cent[:, 1] > h['above']) & (u_ < np.where(f_ > .98, -.012, -.004))
    for b in h.get('not', []): q = cent * np.stack([np.sign(cent[:, 0]) if b.get('both') else np.ones(len(cent)), np.ones(len(cent)), np.ones(len(cent))], 1); hairy &= ~np.all((q > b['from']) & (q < b['to']), axis=1)
    pale_ = lum(rc) > h.get('lightest', 9); hairy &= ~pale_
    weld = np.unique(np.round(RP, 5), axis=0, return_inverse=True)[1].ravel()[RT]; n_ = np.maximum(np.bincount(weld.ravel()), 1); room_ = ~pale_ & (cent[:, 1] > h['above']) & ((u_ < np.where(f_ > .98, -.012, -.004)) if 'hat' in C else True)
    for _ in range(4): share_ = (np.bincount(weld.ravel(), np.repeat(hairy, 3)) / n_)[weld].mean(1); hairy = np.where(share_ > .62, room_, np.where(share_ < .3, False, hairy)) # no odd holes, no odd specks
if 'hair' in C: hairy &= ~(fleshy & (lum(rc) > .5 * lum(rf)) & (dist > h.get('near', .2)))
if 'scalp' in C: # a bald head: the raw model's own skull is kept above a line that falls from the forehead [height, front to back] to the back of the head
    sc_ = C['scalp']; scalp_at = lambda z: np.interp(z, [sc_['back'][1], sc_['front'][1]], [sc_['back'][0], sc_['front'][0]]); hairy |= (cent[:, 1] > scalp_at(cent[:, 2])) & (np.abs(cent[:, 0]) < .2)
ok = np.nonzero(good & ~hairy)[0]; T = RP[RT[ok]]; ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); rng = np.random.default_rng(1); i = rng.choice(len(ok), 24000, p=ar / ar.sum()); u = np.sqrt(rng.random((24000, 1))); v = rng.random((24000, 1)); dust = T[i, 0] * (1 - u) + T[i, 1] * u * (1 - v) + T[i, 2] * u * v; dn = RN[RT[ok[i]]].mean(1)
if WHOLE: # where hair or cloth hides the raw neck, a plain oval column stands in for it
    mz_, rz_ = (WHOLE['front'] + WHOLE['back']) / 2, (WHOLE['front'] - WHOLE['back']) / 2; a_ = rng.random(6000) * 2 * np.pi; q = np.stack([np.sin(a_) * WHOLE['wide'], rng.uniform(*WHOLE['tall'], 6000), mz_ + np.cos(a_) * rz_], 1); qn = np.stack([q[:, 0] / WHOLE['wide'] ** 2, np.zeros(6000), (q[:, 2] - mz_) / rz_ ** 2], 1); qn /= np.linalg.norm(qn, axis=1, keepdims=True)
    real_ = dust[dust[:, 1] < WHOLE['tall'][1] + .01]; far_ = np.array([np.linalg.norm(real_ - s, axis=1).min() for s in q]) > .01; far_ &= ~((q[:, 2] > mz_) & (np.abs(q[:, 0]) < .6 * WHOLE['wide'])); dust, dn = np.concatenate([dust, q[far_]]), np.concatenate([dn, qn[far_]]); log('whole clean neck: real points', len(real_), 'stand-in points', int(far_.sum()))
elif nk.get('round'): # big hair hides the sides and back of the neck, so the raw model has no skin there to fit: without this the clean neck is crushed onto whatever is nearest. An oval through the cut stands in, and strays (jewellery, hair) go
    fz_, bz_ = nk['front'][1], nk['back'][1]; mz_, rz_ = (fz_ + bz_) / 2, (fz_ - bz_) / 2; oval = lambda q: np.hypot(q[:, 0] / nk['wide'], (q[:, 2] - mz_) / rz_)
    by_ = (np.abs(dust[:, 1] - cutat(dust[:, 2])) < .04) & (np.abs(dust[:, 0]) < .13) & (dust[:, 1] < C['chin'] + .005); odd_ = by_ & (np.abs(oval(dust) - 1) * nk['wide'] > .014); dust, dn = dust[~odd_], dn[~odd_]
    a_ = rng.random(6000) * 2 * np.pi; q = np.stack([np.sin(a_) * nk['wide'], np.zeros(6000), mz_ + np.cos(a_) * rz_], 1); q[:, 1] = cutat(q[:, 2]) + rng.uniform(-.04, .03, 6000); qn = q * [1 / nk['wide'] ** 2, 0, 0]; qn[:, 2] = (q[:, 2] - mz_) / rz_ ** 2; qn /= np.linalg.norm(qn, axis=1, keepdims=True)
    real_ = dust[np.abs(dust[:, 1] - cutat(dust[:, 2])) < .05]; far_ = np.array([np.linalg.norm(real_ - s, axis=1).min() if len(real_) else 9 for s in q]) > .01; dust, dn = np.concatenate([dust, q[far_]]), np.concatenate([dn, qn[far_]]); log('neck stands in for hidden skin: strays', int(odd_.sum()), 'oval points', int(far_.sum()))
eyes_near = np.min([np.hypot((P1[:, 0] - (e['pts']['outer'][0] + e['pts']['inner'][0]) / 2) / abs(e['pts']['outer'][0] - e['pts']['inner'][0]) * 2, (P1[:, 1] - e['pts']['iris'][1]) / abs(e['pts']['u2'][1] - e['pts']['d2'][1]) * 2) for e in EY.values()], 0); lips_near = np.hypot((P1[:, 0] - mid) / half, (P1[:, 1] - seam) / max(top - low, .012)); front_ = P1[:, 2] > ez[1] + .03
gum = np.zeros(len(P0), bool); gum[tri[(uv[..., 1].mean(1) > .9535)].ravel()] = True; gum[tri[(uv[..., 1].mean(1) <= .9535)].ravel()] = False; gum &= sk; log('inside of the mouth', int(gum.sum())) # it goes where the lips go
held = np.minimum(ss(1.0, 1.7, eyes_near), ss(1.0, 1.6, lips_near)); held = np.where(front_, held, 1.); D = np.zeros_like(P1); idx = np.nonzero(sk)[0]
for stiff, times in ((30, 160), (12, 120), (5, 80), (2, 50), (.9, 30)):
    p = P1 + D; N = normals(p, skt); want = np.zeros_like(P1); w = np.zeros(len(P1))
    for a in range(0, len(idx), 400):
        k = idx[a:a + 400]; d2 = ((p[k][:, None] - dust[None]) ** 2).sum(2) + .0016 * (1 - N[k] @ dn.T); near = np.argpartition(d2, 6, axis=1)[:, :6]; hit = dust[near].mean(1); far_ = np.linalg.norm(hit - p[k], axis=1); want[k] = hit - P1[k]; w[k] = (far_ < .035) * ((dn[near].mean(1) * N[k]).sum(1) > .5)
    w *= (.25 + .75 * held) * ~gum * (p[:, 1] > cutat(p[:, 2]) - .02); keep_xy = (1 - held)[:, None] * [1, 1, 0]; want = want * (1 - keep_xy) + D * keep_xy; w = w[:, None]
    for _ in range(times): D = (w * want + stiff * spread(D)) / (w + stiff); D[~sk] = 0
P2s = P1 + D
nv_ = idx[P2s[idx, 1] < cutat(P2s[idx, 2]) + .025]; rim_ = np.abs(dust[:, 1] - cutat(dust[:, 2])) < .035 # round the cut it lies on the raw neck exactly
for _ in range(2):
    q = P2s[nv_]; d2 = np.linalg.norm(q[:, None] - dust[rim_][None], axis=2); n_ = np.argpartition(d2, 4, axis=1)[:, :4]; to_ = dust[rim_][n_].mean(1); k = (1 - ss(.008, .025, q[:, 1] - cutat(q[:, 2])))[:, None]; step_ = to_ - q; step_[:, 1] *= q[:, 1] > cutat(q[:, 2]) - .006; P2s[nv_] = q + step_ * k * .8
if 'scalp' in C: over_ = ss(-.004, .012, P2s[:, 1] - scalp_at(P2s[:, 2])) * sk * (P2s[:, 2] < ez[1] + .2); P2s = P2s - normals(P2s, skt) * (over_ * .004)[:, None] # the clean face slips in under it
if F.get('lipShut'): # the approved heads keep both lips on the very same points while the mouth is shut; the fit above moved them one by one, so each pair is put together again, on the line drawn between the lips
    in_m = (kind[tri] == 0).all(1) & (uv[..., 1].mean(1) > .9535); on_m = (kind[tri] == 0).all(1) & ~in_m; seen__ = {tuple(q) for q in np.round(P0[np.unique(tri[on_m])], 5)}; rim_l = np.array([i for i in np.unique(tri[in_m]) if tuple(np.round(P0[i], 5)) in seen__])
    c0, c1 = sorted(m[0] for m in (marks['outer'][int(np.argmin([q[0] for q in marks['outer']]))], marks['outer'][int(np.argmax([q[0] for q in marks['outer']]))])); xs_ = np.arange(int(c0) + 2, int(c1) - 1); y_in = np.mean([q[1] for q in marks['inner']]); y_co = np.mean([min(marks['outer'], key=lambda q: abs(q[0] - c))[1] for c in (c0, c1)]); g_l = lum(front); ys_ = []
    for x in xs_: k = abs(x - (c0 + c1) / 2) / ((c1 - c0) / 2); g_y = y_in + (y_co - y_in) * k ** 2; a_ = int(g_y - 9); ys_.append(a_ + int(np.argmin(g_l[a_:a_ + 19, x])))
    xy_ = lx(np.stack([xs_, ys_], 1).astype(float)); line_l = np.polyfit(xy_[:, 0], xy_[:, 1], 4); off_ = np.abs(np.polyval(line_l, xy_[:, 0]) - xy_[:, 1]); line_l = np.polyfit(xy_[off_ < .001, 0], xy_[off_ < .001, 1], 4)
    _, pair_ = np.unique(np.round(P0[rim_l], 5), axis=0, return_inverse=True); pair_ = pair_.ravel(); n_ = np.bincount(pair_); at_l = np.stack([np.bincount(pair_, P2s[rim_l, a]) / n_ for a in range(3)], 1); at_l[:, 2] = np.polyval(np.polyfit(at_l[:, 0], at_l[:, 2], 4), at_l[:, 0]); at_l[:, 1] = np.polyval(line_l, np.clip(at_l[:, 0], *xy_[[0, -1], 0])); go_l = at_l[pair_] - P2s[rim_l]
    r0 = P0[rim_l]; o_ = np.argsort(r0[:, 0]); below = P0[:, 1] < np.interp(P0[:, 0], r0[o_, 0], r0[o_, 1]); insides = np.zeros(len(P0), bool); insides[np.unique(tri[in_m])] = True; jaw_ = K0['jawOpen'][:, 1]; below = np.where(insides, jaw_ < -.003, below); rb = jaw_[rim_l] < -.003; corner_x = np.abs(r0[:, 0]).max()
    d_l = np.linalg.norm(P0[idx][:, None] - r0[None], axis=2); w_l = 1 / (d_l + 1e-5) ** 3; sideways = .5 + .5 * ss(0, .005, corner_x - np.abs(P0[idx, 0])); same_ = np.where(below[idx][:, None] == rb[None], sideways[:, None], 1 - sideways[:, None]) + 1e-9; w_l *= same_; near_l = 1 - ss(0, F.get('lipEase', .014), d_l.min(1)); near_l = np.where(insides[idx], 1, near_l)
    P2s[idx] += (w_l[..., None] * go_l[None]).sum(1) / w_l.sum(1, keepdims=True) * near_l[:, None]; at_rim = {tuple(q): at_l[k] for q, k in zip(np.round(r0, 5), pair_)}; lip_all = np.array([i for i in idx if tuple(np.round(P0[i], 5)) in at_rim]); P2s[lip_all] = [at_rim[tuple(np.round(P0[i], 5))] for i in lip_all]; log('lips put together on the drawn line: pairs', len(n_), 'most moved, mm', round(float(np.linalg.norm(go_l, axis=1).max() * 1000), 1))
low_ = idx[P0[idx, 1] < 1.2]; P2s[low_, 1] = np.minimum(P2s[low_, 1], cutat(P2s[low_, 2]) - .016); D = P2s - P1; log('neck reaches', np.round([(cutat(P2s[k, 2]) - P2s[k, 1]) * 1000 for k in (idx[P0[idx, 1] < 1.21])], 0)[::6], 'mm below the cut'); under = ss(.001, .010, cutat(P2s[:, 2]) - P2s[:, 1]) * sk; NN = normals(P2s, skt); log('fitted; moved at most', round(float(np.abs(D).max()) * 1000, 1), 'mm')
def give(q, k=5): # what the skin round a place moved by
    r = np.zeros_like(q); s = P1[idx]
    for a in range(0, len(q), 500): d = np.linalg.norm(q[a:a + 500][:, None] - s[None], axis=2); n_ = np.argpartition(d, k, axis=1)[:, :k]; dd = np.take_along_axis(d, n_, 1); w = 1 / (dd + 1e-4) ** 2; r[a:a + 500] = (D[idx[n_]] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
    return r
whole = lambda p0: (lambda q: q + give(q))(bend(p0)); PF = P1 + D; ex2 = kind == 2; PF[ex2] = whole(P0[ex2]); K = {}
for k, d in K0.items():
    move = np.abs(d).max(1) > 1e-6; K[k] = np.zeros_like(P0); far_ = whole(P0[move] + d[move]); home = PF[move].copy(); s_ = sk[move]; home[s_] = whole(P0[move][s_]); K[k][move] = far_ - home
# lids and lashes are carried over eye to eye: along the eye by its corners, up and down by its two edges
def curves(pt): i, o = pt['inner'], pt['outer']; at = lambda q: (q[0] - i[0]) / (o[0] - i[0]); f_ = lambda ks: np.polyfit([at(pt[k]) for k in ks], [pt[k][1] for k in ks], 4); return i, o, f_(('inner', 'u1', 'u2', 'u3', 'outer')), f_(('inner', 'd1', 'd2', 'd3', 'outer'))
lash, wing = F.get('lash', .5), F.get('wing', .35)
def sky(P_, q): # how far forward the skin is at each place
    T_ = P_[skt[~gum[skt].any(1)]]; T_ = T_[(T_[:, :, 2].min(1) > .02) & (np.abs(T_[:, :, 1].mean(1) - q[:, 1].mean()) < .05)]; a, b, c = T_[:, 0], T_[:, 1], T_[:, 2]; d = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0]); d = np.where(np.abs(d) < 1e-14, 1e-14, d); X_, Y_ = q[:, :1], q[:, 1:2]
    u = ((X_ - a[:, 0]) * (c[:, 1] - a[:, 1]) - (Y_ - a[:, 1]) * (c[:, 0] - a[:, 0])) / d; v = ((b[:, 0] - a[:, 0]) * (Y_ - a[:, 1]) - (b[:, 1] - a[:, 1]) * (X_ - a[:, 0])) / d; return np.where((u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6), a[:, 2] * (1 - u - v) + b[:, 2] * u + c[:, 2] * v, -9).max(1)
def onto(q, m): # a place by the medic's eye to the same place by this one
    i0, o0, u0, d0 = curves({k: v * [m, 1] for k, v in lid0.items()}); i1, o1, u1, d1 = curves(EY[m]['pts']); sx = (q[:, 0] - i0[0]) / (o0[0] - i0[0]); sc = np.clip(sx, 0, 1); a, b = np.polyval(u0, sc), np.polyval(d0, sc); a = np.maximum(a, b + .0012); wide_ = abs((o1[0] - i1[0]) / (o0[0] - i0[0])); s2 = np.where(sx > 1, 1 + (sx - 1) * wing, np.where(sx < 0, sx * .5, sx)); A1, B1 = np.polyval(u1, sc), np.polyval(d1, sc); A1 = np.maximum(A1, B1 + .0008); y = q[:, 1]
    y2 = np.where(y > a, A1 + (y - a) * wide_ * lash, np.where(y < b, B1 + (y - b) * wide_, B1 + (y - b) / (a - b) * (A1 - B1))); x2 = i1[0] + s2 * (o1[0] - i1[0]); off = q[:, 2] - sky(P0, q); t = np.stack([x2, y2], 1); return np.concatenate([t, (sky(PF, t) + np.clip(off, .0006, .004))[:, None]], 1)
for m in (1, -1):
    s = (kind == 2) & (np.abs(K0['blink']).max(1) > 0) & (P0[:, 0] * m > 0); grp = np.unique(tri[s[tri].any(1)]); PF[grp] = onto(P0[grp], m)
    for k in K0: mv_ = grp[np.abs(K0[k][grp]).max(1) > 1e-6]; K[k][grp] = 0; K[k][mv_] = onto(P0[mv_] + K0[k][mv_], m) - PF[mv_] if len(mv_) else 0
# teeth, tongue and the inside of the mouth stay behind the lips while it is shut
off = sky(PF, PF[gum]); PF[np.nonzero(gum)[0], 2] -= np.where(off > -1, np.maximum(PF[gum][:, 2] - off + .003, 0), 0)
gm = np.arange(len(P0)); inner_ = (kind == 2) & (np.abs(K0['blink']).max(1) == 0)
while 1:
    g = gm.copy(); q = gm[tri].min(1); [np.minimum.at(g, tri[:, k], q) for k in range(3)]; g = g[g]
    if (g == gm).all(): break
    gm = g
for i in np.unique(gm[inner_]): s = gm == i; off = sky(PF, PF[s]); over_ = np.where(off > -1, PF[s][:, 2] - off + .0022, 0); push = over_.max().clip(0, .02); mv_ = -np.maximum(over_, 0) if s.sum() > 200 or push <= 0 else -push; PF[s, 2] += mv_; log('mouth piece', int(s.sum()), 'back', round(push * 1000, 1), 'mm') if push > 0 else None
# below the cut the neck slips just inside the raw neck, above it sits a hair's breadth over it
PF -= NN * (under * .0035 - .0004 * sk)[:, None]
if F.get('lipShut'): # that hair's breadth goes up on one lip and down on the other: both back to the middle
    _, q_ = np.unique(np.round(P0[lip_all], 5), axis=0, return_inverse=True); q_ = q_.ravel(); PF[lip_all] = np.stack([np.bincount(q_, PF[lip_all, a]) / np.bincount(q_) for a in range(3)], 1)[q_]
cloth_ = (np.linalg.norm(rc / np.maximum(lum(rc), .02)[:, None] - rf / lum(rf), axis=1) > .4) & (np.abs(cent[:, 0]) < .24) & (np.abs(cent[:, 1] - cutat(cent[:, 2])) < .09) & ~hairy; cs_, cn_ = cent[cloth_], RN[RT[cloth_]].mean(1) # the neck goes down inside the collar and the vest, not through them
nv_ = idx[(PF[idx, 1] < cutat(PF[idx, 2]) + .045)]
for _ in range(3 * nk.get('tuck', 1)):
    q = PF[nv_]; d2 = np.linalg.norm(q[:, None] - cs_[None], axis=2); j = np.argpartition(d2, 3, axis=1)[:, :3]; o_ = ((q[:, None] - cs_[j]) * cn_[j]).sum(2); near_ = np.take_along_axis(d2, j, 1); push = np.where((near_ < .03).all(1), np.maximum(np.median(o_, 1) + .005, 0), 0); n_ = cn_[j].mean(1); n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-6); PF[nv_] = q - n_ * np.minimum(push, .02)[:, None]
if 'hat' in C: # what is up inside the hat stays inside it
    h_ = C['hat']; ax = np.array([h_['at'][0], h_['at'][2], -h_['at'][1]]); ti = np.radians(-h_['tip']); q = PF - ax; up_h = q[:, 1] * np.cos(ti) - q[:, 2] * np.sin(ti); fw = q[:, 2] * np.cos(ti) + q[:, 1] * np.sin(ti); below_ = np.maximum(-up_h, 0); up_h = np.clip(up_h, 0, h_['tall'] * .97); room = np.sqrt(np.maximum(1 - (up_h / h_['tall']) ** 2, .02)) * .9 + below_ * 5; far_ = np.hypot(q[:, 0] / h_['half'][0], fw / h_['half'][1]); k = np.where((below_ < .05) & (far_ > room), room / np.maximum(far_, 1e-6), 1.); x_, fw = q[:, 0] * k, fw * k; high = np.nonzero((k < 1) & sk)[0]; yh = (q[:, 1] * np.cos(ti) - q[:, 2] * np.sin(ti)).clip(None, h_['tall'] * .97)
    PF[high] = ax + np.stack([x_, yh * np.cos(ti) + fw * np.sin(ti), fw * np.cos(ti) - yh * np.sin(ti)], 1)[high]
# at rest the upper lids already lie a little way down, or everybody looks surprised once their eyes shine: "lids" is that share of a blink
rest_ = F.get('lids', .08); arc_ = K.get('blinkArc', 0); PF += K['blink'] * rest_ + 4 * rest_ * (1 - rest_) * arc_; K['blink'] = K['blink'] * (1 - rest_) - 4 * rest_ * (1 - rest_) * arc_
# ears: the medic's, to the size and place of the drawn ones
for m in (1, -1):
    s = (kind == 1) & (P0[:, 0] * m > 0); q = P0[s] * [m, 1, 1]; lo, hi = q.min(0), q.max(0); t = (q - lo) / (hi - lo); rt_ = F['ear'].get('root', ex[0]); PF[s] = np.stack([rt_ + t[:, 0] * (ex[1] - rt_), ey[0] + t[:, 1] * (ey[1] - ey[0]), ez[0] + t[:, 2] * (ez[1] - ez[0])], 1) * [m, 1, 1]

# ---- paint: every dot of the head's sheet takes its colour from the drawing that sees it best
g3 = lambda x, y, r=6: np.median(front[int(y) - r:int(y) + r, int(x) - r:int(x) + r].reshape(-1, 3), 0); S = 1024; skin_tri = (kind[tri] <= 1).all(1); st, su = tri[skin_tri], uv[skin_tri]; N = normals(PF, st); who, sh = cover(su * S, st, S, S); hit = who >= 0; v3 = st[who[hit]]; s3 = sh[hit][..., None]; pos = (PF[v3] * s3).sum(1); nor = (N[v3] * s3).sum(1); nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9); is_ear = kind[v3[:, 0]] == 1
bgF, bgS = front[4:24, 4:24].mean((0, 1)), side[4:24, 4:24].mean((0, 1))
def seen(L, a, y, bg): # colour, and how far it can be trusted: not the grey behind, not the hat
    u, v = L.share(a, y); c = pick(L.pic, u, v); off = pick(L.off, u, v)[..., 0]; return c, off * ((u > .01) & (u < .99) & (v > .01) & (v < .99))
def outside(like): # what is not the grey behind: grey inside the figure, such as a brow, is not the background
    s_ = like[::4, ::4]; o_ = np.zeros_like(s_); o_[0] = s_[0]; o_[:, 0] = s_[:, 0]; o_[:, -1] = s_[:, -1]; n = -1
    while o_.sum() != n:
        n = o_.sum()
        for _ in range(20): q = o_.copy(); q[1:] |= o_[:-1]; q[:-1] |= o_[1:]; q[:, 1:] |= o_[:, :-1]; q[:, :-1] |= o_[:, 1:]; o_ = q & s_
    big = o_.repeat(4, 0).repeat(4, 1)[:like.shape[0], :like.shape[1]]; big = blur(big.astype(np.float32), 5) > .02; return ~(like & big)
for L, bg in ((FR, bgF), (SI, bgS)):
    p = L.pic; r = max(2, L.w // 250); lvl = lum(p); flat = p.max(2) - p.min(2); solid = outside(np.abs(p - bg).max(2) <= .05); Yy = np.mgrid[:L.h, :L.w][0]; Yy = L.metres(np.stack([Yy * 0, Yy], -1))[..., 1]; Xx = L.metres(np.stack([np.mgrid[:L.h, :L.w][1], np.zeros((L.h, L.w))], -1))[..., 0]; hat = (lvl > .5) & (flat < .09) & ((Yy > F.get('hatFrom', eyey + .035)) | ((L is SI) & (Yy > eyey - .03) & (Xx < ez[1] + .02))) if 'hatUnder' in F else np.zeros_like(solid)
    if hat.any(): hat = blur(hat.astype(np.float32), r) > .15; low_ = np.where(hat.any(0), L.h - 1 - hat[::-1].argmax(0), 0); hat |= np.mgrid[:L.h, :L.w][0] < low_[None] + r * 3 # everything above the hat's lower edge, and its shadow
    gold = np.zeros_like(solid)
    if 'hoops' in C: gd = np.array(C['hoops']['colour']) / 255; gold = (p[..., 1] - p[..., 2] > 1.15 * (p[..., 0] - p[..., 1])) & (flat > .16) & (Yy < F['ear']['y'][0] + .035); gold = blur(gold.astype(np.float32), 2 * r) > .03 # drawn jewellery is no paint for the neck behind it
    L.off = (blur((~solid | hat | gold).astype(np.float32), r) < .06).astype(np.float32)[..., None]
cf, wf = seen(FR, pos[:, 0], pos[:, 1], bgF); zc = pos[:, 2].copy(); yc = pos[:, 1].copy()
back_ = ~is_ear; lv = np.clip(((pos[:, 1] - pos[:, 1].min()) / .01).astype(int), 0, 60); zb = np.full(61, 9.); np.minimum.at(zb, lv[back_], pos[back_, 2]); wb = np.zeros(61); np.maximum.at(wb, lv[back_], np.abs(pos[back_, 0])); zc[back_] = np.maximum(zc[back_], zb[lv[back_]] + .014) + (.12 * np.maximum(wb[lv] - np.abs(pos[:, 0]), 0) * ss(-.35, -.85, nor[:, 2]))[back_] # round the back the side drawing is folded over, or its last few dots would be drawn out into streaks
zc[is_ear] = np.mean(ez) + (zc[is_ear] - np.mean(ez)) * .86; yc[is_ear] = np.mean(ey) + (yc[is_ear] - np.mean(ey)) * .88
cs, ws = seen(SI, zc, yc, bgS); flip = F.get('blend', [.42, .68]); a = ss(*flip, nor[:, 2] / np.maximum(np.hypot(nor[:, 0], nor[:, 2]), .2)); a = np.maximum(a, ss(.05, .03, np.abs(pos[:, 0] - mid)) * ss(ez[1] + .03, ez[1] + .05, pos[:, 2]) * ss(-.05, .1, nor[:, 2])); a = np.maximum(a, ss(ez[1] + .035, ez[1] + .05, pos[:, 2]) * ss(eyey - .025, eyey - .015, pos[:, 1]) * ss(.02, .15, nor[:, 2])); a = np.where(is_ear, 0, a); wf = wf * a; ws = ws * np.maximum(1 - a, .001) * np.where(is_ear, 1, ss(-.02, .25, np.abs(nor[:, 0]) + .15)); W_ = wf + ws; ex_ = M.picture(); er = pick(ex_, *(su[who[hit]] * s3).sum(1).T); eb = np.percentile(er[is_ear], 80, axis=0); fl = np.median([g3(*marks['crest'][i]) for i in (0, 1, 2)], 0) if 'flesh' not in F else np.array(F['flesh']) / 255; tone = fl * .95 * np.clip(er / eb, .35, 1.1) ** 1.25 # ears: this person's own skin with the shading that belongs to the ear's shape
col = (cf * wf[:, None] + cs * ws[:, None]) / np.maximum(W_, 1e-6)[:, None]; sheet = np.zeros((S, S, 3), np.float32); trust = np.zeros((S, S), np.float32); col[is_ear] = tone[is_ear]; W_[is_ear] = 1; sheet[hit] = col
for b in F.get('bare', []): W_[np.all((pos > b['from']) & (pos < b['to']), axis=1) & ~is_ear] = 0 # hair in the drawing where this figure has bare skin
if F.get('bareNeck'): # nothing but skin grows on this neck and jaw: hair hanging in front of it in the drawing is left out
    f0_ = np.median([g3(*marks['crest'][i]) for i in (0, 1, 2)], 0) if 'flesh' not in F else np.array(F['flesh']) / 255; low__ = ~is_ear & ((pos[:, 1] < C['chin'] + .012) | ((pos[:, 1] < ey[0] + .02) & (np.abs(pos[:, 0]) > .045) & (nor[:, 2] < .75)) | ((pos[:, 2] < ez[1] + .015) & (pos[:, 1] < ey[1]))); odd_ = (np.linalg.norm(col / np.maximum(lum(col), .02)[:, None] - f0_ / lum(f0_), axis=1) > .3) | (lum(col) < .5 * lum(f0_)); m_ = np.zeros((S, S), np.float32); m_[hit] = odd_ & low__; m_ = blur(m_, 3); W_[(m_[hit] > .05) & low__] = 0; log('hair and jewellery kept off the neck, dots', int((odd_ & low__).sum()))
trust[hit] = np.where(is_ear, 1, ss(.004, .016, pos[:, 1] - cutat(pos[:, 2]))) * np.clip(W_ * 3, 0, 1) * (W_ > .02)
fl_ = np.median([g3(*marks['crest'][i]) for i in (0, 1, 2)], 0) if 'flesh' not in F else np.array(F['flesh']) / 255; out_x = min(abs(e['pts']['outer'][0] - mid) for e in EY.values()); tip_ = np.zeros((S, S), np.float32); zone_ = np.zeros((S, S), bool); zone_[hit] = (pos[:, 1] > eyey - .034) & (pos[:, 1] < eyey + F.get('tipTop', .008)) & (np.abs(pos[:, 0]) > out_x + F.get('beside', .012)) & (pos[:, 2] > ez[1] + F.get('beforeEar', .035)) & ~is_ear; tip_[hit] = lum(col) < F.get('tipDark', .55) * lum(fl_); tip_ = (blur(tip_ * zone_, 4) > .04) & zone_ # the tip of a brow or lash as the side drawing has it: the front one has already put it in
trust[hit] = np.where(is_ear, 1, ss(.004, .016, pos[:, 1] - cutat(pos[:, 2]))) * np.clip(W_ * 3, 0, 1) * (W_ > .02)
def fill(c, w): # empty places take the colours round them
    if min(c.shape[:2]) <= 2: return np.where(w[..., None] > 0, c, (c * w[..., None]).sum((0, 1)) / max(w.sum(), 1e-6))
    h, q = c.shape[0] // 2, c.shape[1] // 2; cw = (c * w[..., None]).reshape(h, 2, q, 2, 3).sum((1, 3)); ww = w.reshape(h, 2, q, 2).sum((1, 3)); up = fill(cw / np.maximum(ww, 1e-6)[..., None], np.minimum(ww, 1)); up = blur(up, 1).repeat(2, 0).repeat(2, 1); return c * w[..., None] + up * (1 - w[..., None])
skin_ = fill(sheet, (trust * (lum(sheet) > .6 * lum(fl_)) * ~tip_).astype(np.float32)); sheet[tip_] = skin_[tip_]; trust[tip_] = 1
if 'hair' in C and 'hat' in C: # up under the hat all is hair, but for the forehead
    _, _, u_, _ = in_hat(pos); k = ss(*F.get('cap', [-.05, -.035]), u_) * np.maximum(ss(F.get('part', .06), F.get('part', .06) + .015, np.abs(pos[:, 0])), ss(.06, .045, pos[:, 2])) * ~is_ear; hc = np.array(C['hair']['like'][0]) / 255; was = sheet[hit]; sheet[hit] = was + (hc - was) * k[:, None]; trust[hit] = np.maximum(trust[hit], k)
for b in F.get('dab', []): # a little paint where the drawing has only shadow
    k = np.prod([ss(b['from'][i], b['from'][i] + b.get('soft', .006), pos[:, i]) * ss(b['to'][i], b['to'][i] - b.get('soft', .006), pos[:, i]) for i in range(3)], 0) * ~is_ear; was = sheet[hit]; sheet[hit] = was + (np.array(b['colour']) / 255 - was) * k[:, None]; trust[hit] = np.maximum(trust[hit], k)
k = (1 - ss(*nk.get('oneColour', [.004, .045]), pos[:, 1] - cutat(pos[:, 2]))) * ~is_ear * (1. if 'oneColour' in nk else .9); ring__ = (np.linalg.norm(rc / np.maximum(lum(rc), .02)[:, None] - rf / lum(rf), axis=1) < .16) & (lum(rc) > .75 * lum(rf)) & (np.abs(cent[:, 1] - cutat(cent[:, 2]) + .01) < .02) & (np.abs(cent[:, 0]) < nk.get('reach', .16)); nt_ = np.median(rc[ring__], 0) * np.clip(fl_ * C.get('fleshTone', .9) / np.maximum(rf, .02), .5, 1.7) ** C.get('fleshGain', 1.) if ring__.sum() > 8 else fl_ * .97; nt_ = fl_ * C['neckTone'] if 'neckTone' in C else nt_; log('collar skin', (nt_ * 255).round()); was = np.where((trust[hit] < .02)[:, None], nt_, sheet[hit]); nj_ = fl_ * C.get('neckJoin', 1) if 'neckJoin' in C else nt_; sheet[hit] = was + (nj_ - was) * k[:, None]; trust[hit] = np.maximum(trust[hit], k) # by the collar it has the colour the raw neck is given
full = fill(sheet, trust); full[trust > .999] = sheet[trust > .999]
# the whites: smooth and clean, the iris itself is drawn live by the game
pu, pv = FR.share(pos[:, 0], pos[:, 1]); ix, iy = pu * FR.w, pv * FR.h; open_ = np.zeros(len(pos)); lid = np.zeros(len(pos))
for m, e in EY.items():
    a, b = e['ends']; inside = (ix > a - 2) & (ix < b + 2) & (pos[:, 2] > 0); up, dn = e['up'](np.clip(ix, a, b)), e['dn'](np.clip(ix, a, b)); d = np.minimum(iy - up, dn - iy); d = np.minimum(d, np.minimum(ix - a, b - ix) * .8 + 1); k = np.where(inside & (pos[:, 0] * m > 0), ss(-.6, 1.2, d), 0); open_ = np.maximum(open_, k); lid = np.maximum(lid, k * (1 - ss(0, .3, (iy - up) / np.maximum(dn - up, 1))))
eyes = np.zeros((S, S), np.float32); eyes[hit] = open_; shade = np.zeros((S, S), np.float32); shade[hit] = lid; white = np.array([.93, .92, .91]) * (1 - .16 * shade[..., None]); full = full * (1 - eyes[..., None]) + white * eyes[..., None]
# colours of lids, lips and lashes, in the strip along the bottom
e = EY[1]; w_ = e['ends'][1] - e['ends'][0]; lidc = np.clip(.7 * g3(np.mean(e['ends']), e['up'](np.mean(e['ends'])) - w_ * .25, 4) + .3 * fl, .82 * fl, fl) if 'lid' not in F else np.array(F['lid']) / 255; o = mean2('outer'); lipc = g3(o[:, 0].mean(), o[np.abs(o[:, 0] - o[:, 0].mean()) < 9, 1].max() - 8, 4) if 'lip' not in F else np.array(F['lip']) / 255
strip = M.picture()[int(.955 * M.picture().shape[0]):]; top_ = int(.9535 * S); cells = 11
for i in range(cells):
    x0, x1 = round(i * S / cells), round((i + 1) * S / cells); was = strip[8:-4, int((i + .5) * strip.shape[1] / cells)].mean(0); now = {0: lidc, 1: lidc * .72, 3: lipc * .92, 7: lipc}.get(i, was); full[top_:, x0:x1] = now
teeth = strip[8:-4]; full[top_:, round(6 * S / cells):round(7 * S / cells)] = np.array([.9, .885, .86])
full = np.where((who >= 0)[..., None] | (np.mgrid[:S, :S][0] >= top_)[..., None], full, fill(full, np.where(who >= 0, 1., 0.).astype(np.float32)))
# what is skin, what is hair: by colour, for shine and for a little depth
flesh = np.median([g3(*marks['crest'][0]), g3(*marks['crest'][1]), g3(*marks['crest'][2])], 0) if 'flesh' not in F else np.array(F['flesh']) / 255; q = full / np.maximum(lum(full), .02)[..., None]; far_ = np.linalg.norm(q - flesh / lum(flesh), axis=2) * .5 + np.abs(np.log(np.maximum(lum(full), .02) / lum(flesh))) * .55; skin = 1 - ss(.35, .75, blur(far_.astype(np.float32), 2)); skin = np.where(np.mgrid[:S, :S][0] >= top_, 0, skin)
# "drawnSkin": the skin as it looks on the approved sheet. The game's sun and film curve lighten paint, deep skin most of all, so the paint starts as deep as it takes to come out as drawn; face, neck and arms take the same step
def in_sun(p): # a paint as the game shows it out in the day, half turned from the sun
    lin = np.where(p <= .04045, p / 12.92, ((p + .055) / 1.055) ** 2.4); v = lin * np.array([1.31, 1.24, 1.09]) * 1.3 / .6; v = np.array([[.59719, .35458, .04823], [.076, .90834, .01566], [.0284, .13383, .83777]]) @ v; v = (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081); v = np.clip(np.array([[1.60475, -.53108, -.07367], [-.10208, 1.10813, -.00605], [-.00327, -.07276, 1.07602]]) @ v, 0, 1); return np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)
def own_hue(pic, where): # skin that is bluer than the person's own takes their own hue, and keeps its light and shade
    r = pic[..., 2] / np.maximum(pic[..., 0], .02) / (paint[2] / paint[0]); k = (ss(1.02, 1.3, r) * where)[..., None]; return (pic * (1 - k) + paint * (lum(pic) / lum(paint))[..., None] * k).astype(np.float32)
deep = np.ones(3)
if 'drawnSkin' in C:
    want = np.array(C['drawnSkin']) / 255; paint = want.copy()
    for _ in range(200): paint = np.clip(paint * (want / np.maximum(in_sun(paint), .02)) ** .5, .02, 1)
    onface = np.zeros((S, S), bool); onface[hit] = (pos[:, 2] > ez[1] + .02) & ~is_ear; now = np.median(full[onface & (skin > .8)], 0); deep = np.clip(paint / now, .4, 1.4); step = lum(paint) / lum(now); deep = step * (deep / step) ** .5; log('face paint', (now * 255).round(), 'shows as', (in_sun(now) * 255).round(), 'drawn', C['drawnSkin'], 'so painted', (paint * 255).round())
    soft_m = np.where(np.mgrid[:S, :S][0] >= top_, 0, 1 - ss(.6, 1.1, blur(far_.astype(np.float32), 2))) * (1 - eyes); full = (full * (1 + (deep - 1) * soft_m[..., None])).astype(np.float32); full = own_hue(full, soft_m * ss(.13, .2, blur(lum(full).astype(np.float32), 2))) # the drawing's blue rim light is not skin
    cell_ = lambda i: slice(round(i * S / cells), round((i + 1) * S / cells))
    full[top_:, cell_(0)] *= deep; full[top_:, cell_(1)] *= deep # lids: the skin about them
    lip_ = full[top_ + 5, cell_(3)].mean(0) * deep; full[top_:, cell_(3)] = lip_ * np.array([1.08, .96, 1.]); full[top_:, cell_(7)] = F.get('tongue', [.56, .27, .26]) # the lips a little redder than the skin; a tongue is the same pink on everybody
fine = lum(full); fine = (fine - blur(fine, 5)) / np.maximum(blur(fine, 5), .06); fine = np.clip(blur(fine.astype(np.float32), 1), -.5, .5) * (1 - eyes); fine[top_ - 4:] = 0; depth = fine * (1.1 * (1 - skin) + .25 * skin); gy, gx = np.gradient(depth); nm = np.stack([-gx * 1.6, gy * 1.6, np.ones_like(gx)], -1); nm /= np.linalg.norm(nm, axis=2, keepdims=True)
rough = .57 * skin + .74 * (1 - skin); mark = .5 * skin; lipmask = np.zeros((S, S)); lipmask[hit] = (np.hypot((pos[:, 0] - mid) / half, (pos[:, 1] - seam) / max((top - low) * .7, .008)) < 1) & (pos[:, 2] > 0); rough -= .14 * blur(lipmask.astype(np.float32), 3); ears = np.zeros((S, S)); ears[hit] = is_ear; mark = np.maximum(mark, ears * .72 * (skin > .4)); rough = rough * (1 - eyes) + .035 * eyes; mark = mark * (1 - eyes)
o0 = M.picture('orm'); k = o0.shape[0]; orm = np.stack([np.ones((S, S)), rough, mark], -1); orm[top_:] = o0[(np.mgrid[top_:S, :S][0] * k // S), (np.mgrid[top_:S, :S][1] * k // S)]
half_ = lambda a: a.reshape(S // 2, 2, S // 2, 2, 3).mean((1, 3)); save(f'{out}/Head_colour.jpg', full, C.get('quality', [78, 72])[0]); save(f'{out}/Head_normal.jpg', half_(nm) * .5 + .5, 90); save(f'{out}/Head_orm.jpg', half_(orm)[::2, ::2], 84)

# ---- the raw figure below the cut, and its hair
LAYS = nk.get('lay'); rawcut = (lambda z: cutat(z) + LAYS) if LAYS else cutat # "lay": the raw neck goes on up this far behind the clean one, whose lowest 3 to 4 cm lie on it like a sleeve: no step, and nothing to look into
Bd = np.load(f'{out}/body.npz'); BP, BT, BU, BW, G = Bd['P'], Bd['tri'], Bd['uvl'], Bd['W'], [str(g) for g in Bd['groups']]; gi = {k: i for i, k in enumerate(G)}; bc = BP[BT].mean(1); bcol = pick(RTEX, BU[..., 0].mean(1), 1 - BU[..., 1].mean(1)); skinny = (np.linalg.norm(bcol / np.maximum(lum(bcol), .02)[:, None] - rf / lum(rf), axis=1) < .32) & (lum(bcol) > .4 * lum(rf)) | (bc[:, 1] > rawcut(bc[:, 2]) + nk.get('all', .03)); skinny |= (np.abs(bc[:, 0]) < nk.get('clip', 0)) & (bc[:, 2] > (nk['back'][1] + nk['front'][1]) / 2 + .02) & (bc[:, 1] > nk['front'][0] - .03); up_ = skinny & (BP[BT][..., 1].min(1) > 0) & (bc[:, 1] > rawcut(bc[:, 2])) & (np.abs(bc[:, 0]) < nk.get('reach', .16))
gold_ = np.zeros(len(bc), bool) # a box marked gold loses only left-over jewellery, by its colour: cloth and hair in it stay
for b in nk.get('drop', []): gold_ |= np.all((bc > b['from']) & (bc < b['to']), axis=1) & (bcol[:, 0] > .42) & (bcol[:, 1] > .45 * bcol[:, 0]) & bool(b.get('gold')); up_ |= np.all((bc > b['from']) & (bc < b['to']), axis=1) & (not b.get('gold'))
up_ |= gold_
if WHOLE: # all of the raw neck's skin goes. A triangle that is part cloth stays, but only down on the chest
    corner_ = np.stack([pick(RTEX, (BU[..., 0] * (np.eye(3)[a] * .8 + .2 / 3)).sum(1), 1 - (BU[..., 1] * (np.eye(3)[a] * .8 + .2 / 3)).sum(1)) for a in range(3)]); all_skin = (np.linalg.norm(corner_ / np.maximum(lum(corner_), .02)[..., None] - rf / lum(rf), axis=2) < .4).all(0); up_ &= all_skin | (bc[:, 1] > WHOLE.get('cloth', 9)) | gold_; log('raw neck taken away:', int(up_.sum()), 'triangles')
if 'hair' in C: # matched by place to the ones picked out above
    o1, o2 = (np.lexsort(np.round(c, 4).T) for c in (bc, cent)); same = np.zeros(len(bc), bool); d = np.array([np.abs(cent - p).sum(1).argmin() if u_ else -1 for p, u_ in zip(bc, up_ | (bc[:, 1] > C['hair']['above']))]); same = np.where(d >= 0, hairy[d], False) & ~gold_; up_ &= ~same
if 'hair' in C: # a clean edge: no odd teeth, and a smooth line
    weld_ = np.unique(np.round(BP, 5), axis=0, return_inverse=True)[1].ravel()
    def edge_(): e = np.sort(np.concatenate([weld_[BT[same]][:, [0, 1]], weld_[BT[same]][:, [1, 2]], weld_[BT[same]][:, [2, 0]]]), 1); q, inv, n = np.unique(e, axis=0, return_inverse=True, return_counts=True); return q[n == 1], (n[inv.ravel()] == 1).reshape(3, -1).sum(0)
    for _ in range(4): i_ = np.nonzero(same)[0]; teeth_ = i_[edge_()[1] >= 2]; same[teeth_] = False; up_[teeth_] |= bc[teeth_, 1] > rawcut(bc[teeth_, 2])
    g_c = np.arange(weld_.max() + 1); wt_ = weld_[BT[same]]
    while 1:
        g = g_c.copy(); q = g_c[wt_].min(1); [np.minimum.at(g, wt_[:, k], q) for k in range(3)]; g = g[g]
        if (g == g_c).all(): break
        g_c = g
    small_ = np.bincount(g_c[wt_[:, 0]], minlength=len(g_c))[g_c[weld_[BT[:, 0]]]] < 14; bits_ = same & small_; same[bits_] = False; up_ |= bits_ # crumbs
    ring_ = edge_()[0]; first = np.zeros(weld_.max() + 1, int); first[weld_] = np.arange(len(BP)); q = BP[first]; fixed = np.zeros(len(q), bool)
    if 'hat' in C: fixed = in_hat(q)[2] > -.03
    for _ in range(8): s_ = np.zeros_like(q); n_ = np.zeros(len(q)); [(np.add.at(s_, ring_[:, a], q[ring_[:, 1 - a]]), np.add.at(n_, ring_[:, a], 1)) for a in (0, 1)]; k = (n_ >= 2) & ~fixed; q[k] = q[k] * .5 + .5 * s_[k] / n_[k][:, None]
    BP = q[weld_]
if 'hair' in C and 'hat' in C: # no hair through the brim
    hv = np.unique(BT[same]); x_, fw, u_, f_ = in_hat(BP[hv]); top_y = np.where(f_ > .9, -.012, 9); hit_ = u_ > top_y; BP[hv[hit_]] = from_hat(x_, fw, np.minimum(u_, top_y))[hit_]; ht_ = BT[same]; ht_ = np.unique(ht_[in_hat(BP[ht_])[3].max(1) > .9]); x_, fw, u_, _ = in_hat(BP[ht_]); BP[ht_] = from_hat(x_, fw, np.minimum(u_, -.012))
warm = (bcol[:, 0] + bcol[:, 1]) / 2 - bcol[:, 2]; tee = (np.abs(bc[:, 0]) < nk.get('tee', 0)) & (bc[:, 2] > cent[:, 2].mean()) & (np.abs(bc[:, 1] - nk['front'][0] - .012) < .045) & (warm > .18) & (bcol[:, 1] > .72 * bcol[:, 0]); dark_ = np.nonzero((np.abs(bc[:, 0]) < .05) & (bc[:, 2] > 0) & (bc[:, 1] < nk['front'][0] - .03) & (bc[:, 1] > nk['front'][0] - .15) & (lum(bcol) < .12))[0]; BU = BU.copy(); BU[tee] = BU[dark_[lum(bcol)[dark_].argsort()[len(dark_) // 2]]].mean(0) if len(dark_) else BU[tee]; high_ = tee & (bc[:, 1] > cutat(bc[:, 2]) - .001); up_ |= high_; log('inside of the collar', int(tee.sum()), 'of them above the cut', int(high_.sum()))
weld_ = np.unique(np.round(BP, 5), axis=0, return_inverse=True)[1].ravel(); first = np.zeros(weld_.max() + 1, int); first[weld_] = np.arange(len(BP)); q = BP[first]; plain__ = np.linalg.norm(bcol / np.maximum(lum(bcol), .02)[:, None] - rf / lum(rf), axis=1) < .36; collar_ = plain__ & (np.abs(bc[:, 0]) < nk.get('reach', .16) + .02) & (bc[:, 1] > cutat(bc[:, 2]) - .07) & (bc[:, 1] < cutat(bc[:, 2]) + .03); wt = weld_[BT]; free = np.ones(len(q), bool); free[wt[~collar_].ravel()] = False; free[np.setdiff1d(np.arange(len(q)), wt[collar_])] = False; e_ = np.concatenate([wt[collar_][:, [0, 1]], wt[collar_][:, [1, 2]], wt[collar_][:, [2, 0]]])
for _ in range(C.get('ironNeck', 0)): # the raw neck's creases by the collar are ironed out
    s_ = np.zeros_like(q); n_ = np.zeros(len(q)); [(np.add.at(s_, e_[:, a], q[e_[:, 1 - a]]), np.add.at(n_, e_[:, a], 1)) for a in (0, 1)]; k = free & (n_ > 2); q[k] = q[k] * .4 + .6 * s_[k] / n_[k][:, None]
BP = q[weld_]; log('ironed', int(free.sum()))
bn = normals(BP, BT); over = BP[:, 1] - rawcut(BP[:, 2]); neck_ = np.abs(BP[BT][..., 0]).max(1) < nk.get('reach', .16) + .03; crossing = skinny & neck_ & (over[BT].max(1) > 1e-6) & (over[BT].min(1) < -1e-6) & ~gold_ & (not WHOLE) & ~(same if 'hair' in C else np.zeros(len(BT), bool)); keep_ = ~up_ & ~crossing; nt, nu, addP, addW, addN, made = [], [], [], [], [], {}
def cutpoint(i, j): # where an edge meets the cut
    q = (min(i, j), max(i, j))
    if q not in made: k = over[q[0]] / (over[q[0]] - over[q[1]]); made[q] = (len(BP) + len(addP), k); addP.append(BP[q[0]] * (1 - k) + BP[q[1]] * k); addW.append(BW[q[0]] * (1 - k) + BW[q[1]] * k); addN.append(bn[q[0]] * (1 - k) + bn[q[1]] * k)
    n_, k = made[q]; return n_, k if q[0] == i else 1 - k
for t_, u_ in zip(BT[crossing], BU[crossing]): # each triangle across the cut keeps its lower part
    poly = []
    for a in range(3):
        i, j = t_[a], t_[(a + 1) % 3]
        if over[i] <= 0: poly.append((i, u_[a]))
        if (over[i] <= 0) != (over[j] <= 0): n_, k = cutpoint(i, j); poly.append((n_, u_[a] * (1 - k) + u_[(a + 1) % 3] * k))
    for a in range(1, len(poly) - 1): nt.append([poly[0][0], poly[a][0], poly[a + 1][0]]); nu.append([poly[0][1], poly[a][1], poly[a + 1][1]])
if 'hair' in C and 'hat' in C: # hair that ends at the hat goes on up inside it
    hf = np.nonzero(same & keep_)[0]; ed = {}
    for f_ in hf:
        for a in range(3): i, j = BT[f_][a], BT[f_][(a + 1) % 3]; ed.setdefault((min(i, j), max(i, j)), []).append((i, j, BU[f_].mean(0)))
    lift = {}; plain_ = BU[hf[np.linalg.norm(bcol[hf] - np.array(C['hair']['like'][0]) / 255, axis=1).argmin()]].mean(0); under_by = lambda i: in_hat(BP[i])[2]
    def raised(i):
        if i not in lift: x_, fw, _, f_ = in_hat(BP[i]); k = min(1, .84 / max(f_, 1e-6)); lift[i] = len(BP) + len(addP); addP.append(from_hat(x_ * k, fw * k, .041 * float(ss(.97, .8, f_)) - .006)); addW.append(BW[i]); addN.append(bn[i])
        return lift[i]
    for (a, b), e_ in ed.items():
        if len(e_) == 1 and min(under_by(a), under_by(b)) > -.05: i, j, uk = e_[0]; ri, rj = raised(i), raised(j); nt += [[j, i, ri], [j, ri, rj]]; nu += [[plain_] * 3] * 2
if addP: BP, BW, bn = np.concatenate([BP, addP]), np.concatenate([BW, addW]), np.concatenate([bn, addN])
bt, bu = (np.concatenate([BT[keep_], nt]), np.concatenate([BU[keep_], nu])) if nt else (BT[keep_], BU[keep_]); pts = np.unique(bt); re = np.full(len(BP), -1); re[pts] = np.arange(len(pts)); bt = re[bt]; BP, BW, bn = BP[pts], BW[pts], bn[pts]; bn /= np.linalg.norm(bn, axis=1, keepdims=True); nb = len(BP)
chin = C['chin']; yy = PF[:, 1] ; by = -PF[:, 2]; bones = json.load(open(f'{out}/bones.json')); ny = -bones['neck']['at'][2]; t = ss(chin - .045, chin + .03, yy + .03 * ss(0, -.07, by - ny)); nn = ss(C['collar'] - .01, C['collar'] + .045, yy); HW = np.zeros((len(PF), len(G))); HW[:, gi['chest']] = 1 - nn; HW[:, gi['neck']] = nn * (1 - t); HW[:, gi['head']] = nn * t; HW[kind > 0] = 0; HW[kind > 0, gi['head']] = 1
# folds in the clean neck and jaw, where the fit turned a triangle back to front: a slit of daylight close up
skin0 = np.nonzero((kind[tri] == 0).all(1) & (PF[tri][:, :, 1].max(1) < (low - .003 if F.get('lipShut') else chin + .085)) & (PF[tri][:, :, 1].min(1) > PF[kind == 0][:, 1].min() - 1))[0]; ft_ = tri[skin0]; fe_ = np.concatenate([ft_[:, [0, 1]], ft_[:, [1, 2]], ft_[:, [2, 0]]]); fq_, fn_ = np.unique(np.sort(fe_, 1), axis=0, return_counts=True); edge0 = np.zeros(len(PF), bool); edge0[fq_[fn_ == 1]] = True; rims_ = fq_[fn_ == 1]
def folded():
    f = np.cross(PF[ft_[:, 1]] - PF[ft_[:, 0]], PF[ft_[:, 2]] - PF[ft_[:, 0]]); v = np.zeros_like(PF); [np.add.at(v, ft_[:, a], f) for a in range(3)]
    for _ in range(4): u = v.copy(); [np.add.at(u, fq_[:, a], v[fq_[:, 1 - a]]) for a in (0, 1)]; v = u / np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-12)
    return (f * v[ft_].mean(1)).sum(1) < .1 * np.linalg.norm(f, axis=1)
for turn in range(40):
    bad_ = folded()
    if turn == 0: folds0 = int(bad_.sum())
    if not bad_.any(): break
    m_ = np.zeros(len(PF), bool); m_[ft_[bad_].ravel()] = True; g_ = m_.copy(); [np.logical_or.at(g_, fq_[:, a], m_[fq_[:, 1 - a]]) for a in (0, 1)]; s_ = np.zeros_like(PF); c_ = np.zeros(len(PF)); [(np.add.at(s_, fq_[:, a], PF[fq_[:, 1 - a]]), np.add.at(c_, fq_[:, a], 1)) for a in (0, 1)]; g_ &= ~edge0 & (c_ > 2) & (kind == 0); PF[g_] = PF[g_] * .4 + .6 * s_[g_] / c_[g_][:, None]
log('folds in the neck and jaw', folds0, 'left', int(folded().sum()))
# the bare neck between beard and collar in one smooth sweep, and what is under the raw skin and the shirt drawn in out of sight
up_to = np.minimum(cutat(PF[:, 2]) + .05, np.where(PF[:, 2] > .02, chin - .012, 9)); soft_n = (kind == 0) & ~edge0 & (PF[:, 1] < up_to) & (np.abs(PF[:, 0]) < nk.get('reach', .16)); deg_ = np.zeros(len(PF)); [np.add.at(deg_, fq_[:, a], 1) for a in (0, 1)]; soft_n &= deg_ > 2; from_ = PF.copy()
for _ in range(C.get('neckSweep', 8)): s_ = np.zeros_like(PF); [np.add.at(s_, fq_[:, a], PF[fq_[:, 1 - a]]) for a in (0, 1)]; PF[soft_n] = PF[soft_n] * .5 + .5 * s_[soft_n] / deg_[soft_n][:, None]
if 'chinSweep' in F: # a short chin squeezes the clean head's own crease under the lip into folds: swept smooth
    cs__ = (kind == 0) & (deg_ > 2) & ~edge0 & (PF[:, 1] < low - .005) & (PF[:, 1] > chin - .012) & (PF[:, 2] > ez[1] + .02) & (np.abs(PF[:, 0] - mid) < half * 1.1)
    for _ in range(F['chinSweep']): s_ = np.zeros_like(PF); [np.add.at(s_, fq_[:, a], PF[fq_[:, 1 - a]]) for a in (0, 1)]; PF[cs__] = PF[cs__] * .5 + .5 * s_[cs__] / deg_[cs__][:, None]
under_ = cutat(PF[:, 2]) - PF[:, 1]; k = ss(.0005, .01, under_) * (kind == 0) * (np.abs(PF[:, 0]) < .17); away = PF * [1, 0, 1] - [0, 0, -.03]; away /= np.maximum(np.linalg.norm(away, axis=1, keepdims=True), 1e-9); PF = PF - away * (k * (0 if LAYS else C.get('tuckIn', .006)))[:, None]; log('neck swept: most moved, mm', round(float(np.linalg.norm((PF - from_)[soft_n], axis=1).max() * 1000), 1), 'folds left', int(folded().sum()))
if LAYS:
    tc_ = pick(RTEX, bu[..., 0].mean(1), 1 - bu[..., 1].mean(1)); b3 = BP[bt]; own__ = (np.linalg.norm(tc_ / np.maximum(lum(tc_), .02)[:, None] - rf / lum(rf), axis=1) < .36) & (np.abs(b3[:, :, 0]).max(1) < nk.get('reach', .16)) & (np.abs(b3[:, :, 1].mean(1) - cutat(b3[:, :, 2].mean(1))) < .06); b3 = b3[own__]; grid_ = np.array([(1 - u - v, u, v) for u in np.linspace(0, 1, 7) for v in np.linspace(0, 1 - u, 7)]); X_l = np.einsum('gk,tkc->tgc', grid_, b3); fn_l = np.cross(b3[:, 1] - b3[:, 0], b3[:, 2] - b3[:, 0]); fn_l /= np.maximum(np.linalg.norm(fn_l, axis=1, keepdims=True), 1e-12)
    line_j = lambda z: np.interp(z, [float(np.mean(ez)), float(PF[(kind == 0) & (np.abs(PF[:, 1] - chin) < .02)][:, 2].max())], [ey[0], chin]) + .002 # the jaw line of quick_freeze.py: nothing above it moves
    h_l = PF[:, 1] - cutat(PF[:, 2]); deep_l = nk.get('sleeve', .035); mv_l = np.nonzero((kind == 0) & (h_l < deep_l) & (h_l > -.02) & (PF[:, 1] < line_j(PF[:, 2])) & (np.abs(PF[:, 0]) < .17))[0]; share_l = (1 - ss(0, deep_l, h_l[mv_l])) * ss(0, .01, line_j(PF[mv_l, 2]) - PF[mv_l, 1]); was_l = PF[mv_l].copy()
    for i, k in zip(mv_l, share_l):
        p = PF[i].copy()
        for _ in range(4): D = np.linalg.norm(X_l - p, axis=2); t_, g_ = np.unravel_index(D.argmin(), D.shape); a_, n_l = b3[t_][0], fn_l[t_]; o = p - ((p - a_) @ n_l) * n_l; o = o if np.linalg.norm(o - X_l[t_, g_]) < .004 else X_l[t_, g_]; o = o + n_l * .0006; p[[0, 2]] = o[[0, 2]]
        PF[i] += (p - PF[i]) * k
    log('neck laid on the raw one: points', len(mv_l), 'most, mm', round(float(np.linalg.norm(PF[mv_l] - was_l, axis=1).max() * 1000), 1)); h_b = BP[:, 1] - cutat(BP[:, 2]); own_v = np.zeros(len(BP), bool); own_v[np.unique(bt[own__])] = True; in_b = np.array([0, 0, -.03]) - BP * [1, 0, 1]; in_b /= np.maximum(np.linalg.norm(in_b, axis=1, keepdims=True), 1e-9); BP = BP + in_b * (ss(.001, .014, h_b) * own_v * nk.get('behind', .005))[:, None]
# the raw skin's edge is laid down on the clean neck, and the skin below it follows over 3 cm: an edge standing off by a few millimetres shows daylight, a step and a spike in profile
wb_ = np.unique(np.round(BP, 5), axis=0, return_inverse=True)[1].ravel(); f1 = np.zeros(wb_.max() + 1, int); f1[wb_] = np.arange(len(BP)); e_ = np.sort(np.concatenate([wb_[bt][:, [0, 1]], wb_[bt][:, [1, 2]], wb_[bt][:, [2, 0]]]), 1); q, n_ = np.unique(e_, axis=0, return_counts=True); edge_i = f1[np.unique(q[n_ == 1])]; low_ = PF[kind == 0][:, 1].min(); edge_i = edge_i[(np.abs(BP[edge_i][:, 1] - cutat(BP[edge_i][:, 2])) < .03) & (np.abs(BP[edge_i][:, 0]) < nk.get('reach', .16)) & (BP[edge_i][:, 1] > low_)]; edge_i = edge_i[:0] if LAYS else edge_i
nt3 = PF[tri[(kind[tri] == 0).all(1)]]; nt3 = nt3[nt3[:, :, 1].max(1) < chin + .13]; grid_ = np.array([(1 - u - v, u, v) for u in np.linspace(0, 1, 9) for v in np.linspace(0, 1 - u, 9)])
def onto(p):
    X = np.einsum('gk,tkc->tgc', grid_, nt3); D = np.linalg.norm(X - p, axis=2); t_, g_ = np.unravel_index(D.argmin(), D.shape); a_, b_, c_ = nt3[t_]; n = np.cross(b_ - a_, c_ - a_); n /= max(np.linalg.norm(n), 1e-12); n *= np.sign(n @ (X[t_, g_] - [0, X[t_, g_][1], PF[kind == 0][:, 2].mean() * 0 - .03])) or 1; o = p - ((p - a_) @ n) * n; o = o if np.linalg.norm(o - X[t_, g_]) < .004 else X[t_, g_]; return o + n * .0003
if len(edge_i):
    go = np.array([onto(BP[i]) - BP[i] for i in edge_i]); near_e = np.linalg.norm(go, axis=1) < C.get('neckFar', 9); log('edge points that are not the neck\'s, left alone:', int((~near_e).sum())) if not near_e.all() else None; edge_i, go = edge_i[near_e], go[near_e]
    D = np.linalg.norm(BP[:, None] - BP[edge_i][None], axis=2); w = 1 / (D + 1e-5) ** 3; mv_ = (w[..., None] * go[None]).sum(1) / w.sum(1, keepdims=True) * (1 - ss(0, C.get('neckEase', .03), D.min(1)))[:, None]; BP = BP + mv_; log('neck edge laid down: points', len(edge_i), 'most, mm', round(float(np.linalg.norm(go, axis=1).max() * 1000), 1))
# from that edge a hidden lip goes 5 mm in, through the clean neck: whichever way the head turns, there is no gap to look into
wb_ = np.unique(np.round(BP, 5), axis=0, return_inverse=True)[1].ravel(); on_rim = np.zeros(wb_.max() + 1, bool); on_rim[wb_[edge_i]] = True; wt_ = wb_[bt]; count_ = {}
for t_ in range(len(bt)):
    if on_rim[wt_[t_]].sum() > 1:
        for a, b in ((0, 1), (1, 2), (2, 0)): count_.setdefault(tuple(sorted((wt_[t_, a], wt_[t_, b]))), []).append((t_, a, b))
lip_p, lip_of, lip_t, lip_u = [], {}, [], []
def lip(i):
    if i not in lip_of: in_ = np.array([0, 0, -.03]) - BP[i] * [1, 0, 1]; lip_of[i] = len(BP) + len(lip_p); lip_p.append((i, BP[i] + in_ / np.linalg.norm(in_) * C.get('neckLip', .005)))
    return lip_of[i]
for key_, l_ in count_.items():
    if len(l_) == 1 and on_rim[list(key_)].all(): t_, a, b = l_[0]; i, j = bt[t_, a], bt[t_, b]; lip_t += [[j, i, lip(i)], [j, lip(i), lip(j)]]; lip_u += [[bu[t_, b], bu[t_, a], bu[t_, a]], [bu[t_, b], bu[t_, a], bu[t_, b]]]
if lip_p: src_ = [i for i, _ in lip_p]; BP = np.concatenate([BP, [q_ for _, q_ in lip_p]]); BW = np.concatenate([BW, BW[src_]]); bn = np.concatenate([bn, bn[src_]]); bt = np.concatenate([bt, lip_t]); bu = np.concatenate([bu, lip_u]); nb = len(BP); log('neck lip', len(lip_t), 'triangles')
# a fold that smoothing cannot reach (it sits on a seam): one corner is drawn onto another, with every twin it has across the seam, whichever leaves the fewest folds and moves least
for _ in range(12):
    b_f = np.nonzero(folded())[0]
    if not len(b_f): break
    tries = []; now_ = PF.copy()
    for i_ in b_f:
        for a in range(3):
            for b in range(3):
                if a == b: continue
                i, j_ = ft_[i_, a], ft_[i_, b]; twins = np.linalg.norm(now_ - now_[i], axis=1) < 1e-6; PF[twins] = now_[j_]; tries.append((int(folded().sum()), float(np.linalg.norm(now_[i] - now_[j_])), i, j_)); PF[:] = now_
    left_, far__, i, j_ = min(tries)
    if left_ >= len(b_f): break
    twins = np.linalg.norm(now_ - now_[i], axis=1) < 1e-6; PF[twins] = now_[j_]; log('fold closed: corner moved, mm', round(far__ * 1000, 1))
    for k_ in K: K[k_][twins] = K[k_][j_]
# small tears in the clean head (it came with one beside each corner of the mouth): the open end is drawn together
def tears():
    w_ = np.unique(np.round(PF, 5), axis=0, return_inverse=True)[1].ravel(); t_ = w_[tri[(kind[tri] == 0).all(1)]]; e_ = np.sort(np.concatenate([t_[:, [0, 1]], t_[:, [1, 2]], t_[:, [2, 0]]]), 1); e_ = e_[e_[:, 0] != e_[:, 1]]; q_, n_ = np.unique(e_, axis=0, return_counts=True); near_ = {}
    for a, b in q_[n_ == 1]: near_.setdefault(a, []).append(b); near_.setdefault(b, []).append(a)
    seen_, out_ = set(), []
    for a in near_:
        stack, one_ = [a], []
        while stack:
            b = stack.pop()
            if b not in seen_: seen_.add(b); one_.append(b); stack += near_[b]
        if 0 < len(one_) < 12: out_.append(one_)
    return w_, out_
w_, torn = tears()
for one_ in torn:
    at_ = np.array([PF[w_ == a][0] for a in one_]); far__ = np.linalg.norm(at_[:, None] - at_[None], axis=2).sum(1).argmax(); shut_ = np.isin(w_, [a for i, a in enumerate(one_) if i != far__]); log('tear closed at', at_.mean(0).round(3).tolist(), 'long, mm', round(float(np.ptp(at_, axis=0).max() * 1000), 1)); PF[shut_] = PF[shut_].mean(0)
    for k_ in K: K[k_][shut_] = K[k_][shut_].mean(0)
log('tears left:', len(tears()[1]))
# more than 12 mm under the edge the clean neck is never seen, only pokes through when the head nods: it goes
deep_ = (kind[tri] == 0).all(1) & ((cutat(PF[:, 2]) - PF[:, 1])[tri].min(1) > (0 if LAYS else C.get('neckUnder', .012))) & (np.abs(PF[tri][:, :, 0]).max(1) < .17); tri, uv = tri[~deep_], uv[~deep_]; log('hidden neck taken away:', int(deep_.sum()), 'triangles')
b_f = np.nonzero(folded())[0]; log('still folded:', [(PF[ft_[i]].mean(0).round(3).tolist(), 'mm2', round(float(np.linalg.norm(np.cross(PF[ft_[i, 1]] - PF[ft_[i, 0]], PF[ft_[i, 2]] - PF[ft_[i, 0]])) * 5e5), 2)) for i in b_f])
if LAYS: # the sleeve ends in one even line: every triangle across it is cut there, and the new points take their shapes and bones from the edge they lie on
    h_c = PF[:, 1] - cutat(PF[:, 2]); cross_ = (kind[tri] == 0).all(1) & (h_c[tri].min(1) < -1e-7) & (h_c[tri].max(1) > 1e-7) & (np.abs(PF[tri][:, :, 0]).max(1) < .17) & (PF[tri][:, :, 1].max(1) < ey[1]); new_t, new_u, src_c, made_c = [], [], [], {}
    def at_line(i, j):
        q = (min(i, j), max(i, j))
        if q not in made_c: made_c[q] = (len(PF) + len(src_c), h_c[q[0]] / (h_c[q[0]] - h_c[q[1]])); src_c.append((*q, made_c[q][1]))
        n_, k = made_c[q]; return n_, k if q[0] == i else 1 - k
    for t_, u_ in zip(tri[cross_], uv[cross_]):
        poly = []
        for a in range(3):
            i, j = t_[a], t_[(a + 1) % 3]
            if h_c[i] >= 0: poly.append((i, u_[a]))
            if (h_c[i] >= 0) != (h_c[j] >= 0): n_, k = at_line(i, j); poly.append((n_, u_[a] * (1 - k) + u_[(a + 1) % 3] * k))
        for a in range(1, len(poly) - 1): new_t.append([poly[0][0], poly[a][0], poly[a + 1][0]]); new_u.append([poly[0][1], poly[a][1], poly[a + 1][1]])
    ia, ib, kc = np.array([q[0] for q in src_c]), np.array([q[1] for q in src_c]), np.array([q[2] for q in src_c])[:, None]; grow = lambda a: np.concatenate([a, a[ia] * (1 - kc) + a[ib] * kc]); PF, HW, K = grow(PF), grow(HW), {k: grow(a) for k, a in K.items()}; kind = np.concatenate([kind, np.zeros(len(ia), int)]); tri, uv = np.concatenate([tri[~cross_], new_t]), np.concatenate([uv[~cross_], new_u]); o_ = np.argsort(kind == 2, kind='stable'); to_ = np.empty(len(o_), int); to_[o_] = np.arange(len(o_)); PF, HW, K, kind, tri = PF[o_], HW[o_], {k: a[o_] for k, a in K.items()}, kind[o_], to_[tri]; log('sleeve cut even: points on its edge', len(ia))
# near the cut the clean neck takes its bend and its light from the raw one, so the join does not show
near = np.nonzero((kind == 0) & (PF[:, 1] < cutat(PF[:, 2]) + .03))[0]; dd = np.linalg.norm(PF[near][:, None] - BP[None], axis=2); j = np.argpartition(dd, 4, axis=1)[:, :4]; w = 1 / (np.take_along_axis(dd, j, 1) + 1e-4) ** 2; w /= w.sum(1, keepdims=True); k = 1 - ss(.0, .03, PF[near, 1] - cutat(PF[near, 2])); HW[near] = HW[near] * (1 - k[:, None]) + (BW[j] * w[..., None]).sum(1) * k[:, None]
if LAYS:
    hid = np.nonzero(own_v & (BP[:, 1] - cutat(BP[:, 2]) > 0))[0]; cl_ = np.nonzero((kind == 0) & (PF[:, 1] < cutat(PF[:, 2]) + LAYS + .03))[0]; d_h = np.linalg.norm(BP[hid][:, None] - PF[cl_][None], axis=2); j_h = np.argpartition(d_h, 4, axis=1)[:, :4]; w_h = 1 / (np.take_along_axis(d_h, j_h, 1) + 1e-4) ** 2; w_h /= w_h.sum(1, keepdims=True); BW[hid] = (HW[cl_[j_h]] * w_h[..., None]).sum(1); log('hidden raw neck bends with the clean one: points', len(hid))
if 'sleeves' in C: # what is inside the cuff of a given hand is drawn in, or it pokes out through the cloth
    v_ = 1 - bu[..., 1].mean(1); on_h = np.zeros(len(BP), bool); on_h[np.unique(bt[v_ >= C['sleeves'].get('hands', .92)])] = True
    for s_ in '.L', '.R':
        e_, h_ = (np.array(bones[q + s_]['at']) for q in ('forearm', 'hand')); ax_s = (h_ - e_) / np.linalg.norm(h_ - e_); a_s = (BP - h_) @ ax_s; by_s = (np.abs(a_s) < .09) & (np.linalg.norm(BP - h_ - a_s[:, None] * ax_s, axis=1) < .09); end_s = np.quantile(a_s[by_s & ~on_h], .97); in_s = ss(-.002, -.012, a_s - end_s) * (by_s & on_h); m_s = BP[by_s & on_h & (a_s < end_s + .01)].mean(0); r_s = BP - m_s; r_s -= (r_s @ ax_s)[:, None] * ax_s; BP = BP - r_s * (in_s * .38)[:, None]; log('wrist drawn in under the cuff', s_, 'points', int((in_s > 0).sum()))
order = np.argsort(kind == 2, kind='stable'); assert (np.diff((kind == 2).astype(int)) >= 0).all(); nh = int((kind < 2).sum()); AP = np.concatenate([BP, PF]); AW = np.concatenate([BW, HW]); isx = (kind[tri] == 2).any(1); ht, hu = tri[~isx] + nb, uv[~isx]; xt, xu = tri[isx] + nb, uv[isx]; up3 = lambda u: np.stack([u[..., 0], 1 - u[..., 1]], -1); nv = nb + nh; SN = np.zeros((nv, 3)); SM = np.zeros(nv); SN[:nb] = bn; SM[:nb] = 1; SN[nb + near] = (bn[j] * w[..., None]).sum(1); SN[nb + near] /= np.linalg.norm(SN[nb + near], axis=1, keepdims=True); SM[nb + near] = k * .9
exuv = np.zeros((len(AP) - nv, 2)); lipuv = np.zeros(2)
for tt, uu in zip(xt, up3(xu)):
    for a, b in zip(tt, uu):
        if a >= nv: exuv[a - nv] = b
        else: lipuv = b
iu, iw = np.unique(np.round(bu.reshape(-1, 2), 6), axis=0, return_inverse=True); iw = iw.ravel().reshape(-1, 3); e_ = np.sort(np.concatenate([iw[:, [0, 1]], iw[:, [1, 2]], iw[:, [2, 0]]]), 1); q, n_ = np.unique(e_, axis=0, return_counts=True); rim = np.zeros(len(iu), bool); rim[q[n_ == 1]] = True; mid_ = np.zeros_like(iu); m_ = np.zeros(len(iu)); [(np.add.at(mid_, iw[:, a], bu.mean(1)), np.add.at(m_, iw[:, a], 1)) for a in range(3)]; go_ = mid_ / m_[:, None] - iu; far__ = np.maximum(np.linalg.norm(go_, axis=1), 1e-9); bu_ = (iu + go_ * (np.minimum(1.3 / 1024, .35 * far__) / far__ * rim)[:, None])[iw]
np.savez(f'{out}/skin.npz', lip=np.arange(len(bt) - len(lip_t), len(bt)), P=AP, tri=np.concatenate([bt, ht]), uvl=np.concatenate([bu_, up3(hu)]), mat=np.concatenate([np.zeros(len(bt), int), np.ones(len(ht), int)]), extra=xt, extrauv=exuv, lipuv=lipuv, W=AW, groups=np.array(G), nv=nv, SN=SN, SM=SM, **{'K_' + k: np.concatenate([np.zeros((nb, 3)), a]) for k, a in K.items()})
lx_ = lambda e: [e['pts']['iris'][0], e['pts']['iris'][1], (e['pts']['outer'][0] + e['pts']['inner'][0]) / 2, (e['pts']['u2'][1] + e['pts']['d2'][1]) / 2, abs(e['pts']['outer'][0] - e['pts']['inner'][0]) / 2 * 1.04, abs(e['pts']['u2'][1] - e['pts']['d2'][1]) / 2 * 1.08]
lv_ = {m: lx_(EY[m]) for m in (1, -1)}; in_ = [m * (q[2] - q[0]) / q[4] for m, q in lv_.items()]; to_in = float(np.clip(np.mean(in_), .07, .12)) if 'irisIn' not in F else F['irisIn'] # straight eyes: both irises the same share of half the eye's width in towards the nose, near .10 (.05 to .15 at most)
for m, q in lv_.items(): q[0] = q[2] - m * to_in * q[4]
log('irises towards the nose', np.round(in_, 3), 'now', round(to_in, 3))
c = EY[1]['c']; r = EY[1]['r']; ring_ = [front[int(c[1] + r * .72 * np.sin(a)), int(c[0] + r * .72 * np.cos(a))] for a in np.radians([20, 45, 70, 110, 135, 160])]; iris = np.array(F['iris']) / 255 if 'iris' in F else np.median(ring_, 0); linear = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); LIVE = dict(eyes=[[round(float(v), 5) for v in lv_[m]] for m in (1, -1)], iris=[round(float(np.mean([e['r'] for e in EY.values()])) / FR.w * FR.m, 5), F.get('pupil', .5)], colour=[round(float(v), 4) for v in linear(iris)])
for s_, v_ in C.get('thumbRoot', {}).items(): bones['thumb1.' + s_]['at'] = (np.array(bones['thumb1.' + s_]['at']) + np.array(v_) / 1000).tolist() # millimetres, where the thumb turns: the skin and every other joint stay as they are
json.dump(dict(name=C['name'], keys=M.keys, bones=bones, kneesOut=C.get('kneesOut'), live=LIVE, **({'armsIn': C['armsIn']} if 'armsIn' in C else {})), open(f'{out}/rig.json', 'w'))

# ---- the body's own pictures, smaller; its skin brought to the drawing's colour
g = Glb(raw); mt = g.j['materials'][0]; pics = dict(orm=mt['pbrMetallicRoughness'].get('metallicRoughnessTexture'), normal=mt.get('normalTexture'))
def rawpic(t): im = g.j['images'][g.j['textures'][t['index']]['source']]; p = tempfile.mktemp(suffix='.png'); open(p, 'wb').write(bytes(g.views[im['bufferView']])); a = image(p); os.remove(p); return a
def down(a, n): k = a.shape[0] // n; return a[:n * k, :n * k].reshape(n, k, n, k, 3).mean((1, 3)) if k > 1 else a
base_ = RTEX.copy(); blue_ = np.clip(base_[..., 2] - base_[..., 0] - .01, 0, 1) * ('hat' in C); base_ = base_ + blue_[..., None] * np.array([.45, .1, -.45], np.float32); soft_ = blur(base_, 5); odd_ = (lum(soft_) < .16) & (lum(base_) > lum(soft_) + .12); odd_ = blur(odd_.astype(np.float32), 1) > .05; base_ = np.where(odd_[..., None], np.minimum(base_, soft_ * .8), base_).astype(np.float32); L0 = lum(base_); rq = base_ / np.maximum(L0, .02)[..., None]; near_ = np.linalg.norm(rq - rf / lum(rf), axis=2); bs = (1 - ss(C.get('fleshNear', [.22, .4])[0], C.get('fleshNear', [.22, .4])[1], near_)) * ss(lum(rf) * .3, lum(rf) * .55, L0); bs = blur(bs.astype(np.float32), 1); log('raw skin', (rf * 255).round(), 'drawn skin', (flesh * 255).round()); gain = np.clip(flesh * C.get('fleshTone', .9) / np.maximum(rf, .02), .5, 1.7) ** C.get('fleshGain', 1.) # the three points of skin on the brow are the brightest of the face: arms and neck a tenth under them match it
hiv_ = ss(.32, .45, base_[..., 0]) * ss(.76, .86, base_[..., 1] / np.maximum(base_[..., 0], .02)) * (1 - ss(.42, .58, base_[..., 2] / np.maximum(base_[..., 0], .02))) * (base_[..., 1] < 1.12 * base_[..., 0]); hiv_ = blur(hiv_.astype(np.float32), 1)[..., None]; base_ = base_ * (1 - hiv_) + base_ * np.array(C.get('hiVis', [.9, .84, .1]), np.float32) * hiv_ # yellow vests: the game's light washes them pale, so they start deeper
base_ = base_ * (1 + (gain * deep - 1) * bs[..., None]) * (1 + (C.get('clothGain', 1.) - 1) * (1 - bs[..., None]))
if 'drawnSkin' in C: # arms: the same hue, and the raw model's pale patches brought nearer to the rest
    base_ = own_hue(base_.astype(np.float32), bs); L_ = np.maximum(lum(base_), .02); base_ = base_ * (1 + (np.minimum(1, (lum(paint) * 1.05 / L_) ** .6) - 1) * bs)[..., None]
if 'upperArm' in C: # the front of a thick upper arm lies flat to the sun and comes out paler than the forearm, though the paint is the same: this much deeper there, easing out over 12 cm across the elbow so there is no step; "arm" is the same for all of the arm and hand
    own_, all_ = np.zeros(nb), np.zeros(nb)
    for s_ in '.L', '.R':
        e_, h_ = (np.array(bones[q + s_]['at']) for q in ('forearm', 'hand')); along_ = (BP - e_) @ (h_ - e_) / np.linalg.norm(h_ - e_); mine_ = BW[:, [gi[k] for k in gi if k.endswith(s_) and k.startswith(('upper_arm', 'forearm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]].sum(1); all_ = np.maximum(all_, ss(.3, .8, mine_)); own_ = np.maximum(own_, ss(.3, .8, mine_) * ss(.08, -.04, along_))
    sz_ = base_.shape[0]; w_, sh_ = cover((np.stack([bu[..., 0], 1 - bu[..., 1]], -1) * sz_).reshape(-1, 2), np.arange(len(bu) * 3).reshape(-1, 3), sz_, sz_)[:2]; on_ = w_ >= 0; flat_ = lambda v: (lambda m: (m.__setitem__(on_, (v[bt[w_[on_]]] * sh_[on_]).sum(1)), blur(m, 3) * bs)[1])(np.zeros((sz_, sz_), np.float32))[..., None]
    base_ = (base_ * (1 + flat_(own_) * (np.array(C['upperArm']) - 1)) * (1 + flat_(all_) * (np.array(C.get('arm', [1, 1, 1])) - 1))).astype(np.float32)
if C.get('palms', 1): # palms and the insides of the fingers a touch lighter and rosier than the back of the hand, no more than the drawings show
    own_ = np.zeros(nb)
    for s_ in '.L', '.R':
        at = lambda q: np.array(bones[q + s_]['at']); y_ = (at('middle1') + at('ring1')) / 2 - at('hand'); y_ /= np.linalg.norm(y_); a_ = at('index1') - at('pinky1'); a_ -= a_ @ y_ * y_; a_ /= np.linalg.norm(a_); n_p = np.cross(y_, a_); n_p *= np.sign((at('thumb2') - at('hand')) @ n_p)
        held_ = BW[:, [gi[k] for k in gi if k.endswith(s_) and k.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky'))]].sum(1); own_ = np.maximum(own_, ss(.6, .95, held_) * ss(.15, .75, bn @ n_p))
    sz_ = base_.shape[0]; w_, sh_ = cover((np.stack([bu[..., 0], 1 - bu[..., 1]], -1) * sz_).reshape(-1, 2), np.arange(len(bu) * 3).reshape(-1, 3), sz_, sz_)[:2]; on_ = w_ >= 0; m_p = np.zeros((sz_, sz_), np.float32); m_p[on_] = (own_[bt[w_[on_]]] * sh_[on_]).sum(1); m_p = blur(m_p, 3) * bs; base_ = (base_ * (1 + m_p[..., None] * (np.array(C.get('palmTone', [1.06, 1.07, 1.09])) - 1))).astype(np.float32); log('palms: share of the sheet', round(float((m_p > .3).mean() * 100), 2), 'per cent')
if 'sleeves' in C: # plain dark sleeves: pale smears and left-over skin of the raw model's own hands go. The given hands are painted on a strip of their own, under "hands", and keep their paint
    sl = C['sleeves']; own_s = np.zeros(nb); mid_t = 1 - bu[..., 1].mean(1) < sl.get('hands', .92)
    for s_ in '.L', '.R': e_, h_ = (np.array(bones[q + s_]['at']) for q in ('forearm', 'hand')); ax_s = (h_ - e_) / np.linalg.norm(h_ - e_); a_s = (BP - h_) @ ax_s; own_s = np.maximum(own_s, (a_s > -sl.get('up', .2)) & (a_s < .06) & (np.linalg.norm(BP - h_ - a_s[:, None] * ax_s, axis=1) < .09))
    sz_ = base_.shape[0]; ts_ = np.nonzero(mid_t & (own_s[bt] > 0).all(1))[0]; hit_s = cover((np.stack([bu[ts_][..., 0], 1 - bu[ts_][..., 1]], -1) * sz_).reshape(-1, 2), np.arange(len(ts_) * 3).reshape(-1, 3), sz_, sz_)[0] >= 0; cloth_c = np.median(base_[hit_s], 0); odd_s = hit_s & ((lum(base_) > lum(cloth_c) + sl.get('pale', .05)) | (base_[..., 0] - base_[..., 2] > .06)); rest_s = np.ones(len(bt), bool); rest_s[ts_] = False; rest_s = np.nonzero(rest_s)[0]; free_s = cover((np.stack([bu[rest_s][..., 0], 1 - bu[rest_s][..., 1]], -1) * sz_).reshape(-1, 2), np.arange(len(rest_s) * 3).reshape(-1, 3), sz_, sz_)[0] < 0; odd_s = free_s * np.clip(blur(odd_s.astype(np.float32), 5) * 6, 0, 1) * (blur(hit_s.astype(np.float32), 1) > 0) * (np.mgrid[:sz_, :sz_][0] < sl.get('hands', .92) * sz_ - 2); base_ = (base_ + (cloth_c - base_) * odd_s[..., None]).astype(np.float32); log('sleeves cleaned: share of their paint', round(float(odd_s[hit_s].mean() * 100), 1), 'per cent, colour', (cloth_c * 255).round())
if LAYS:
    at_e = np.zeros((S, S), bool); at_e[hit] = (np.abs(pos[:, 1] - cutat(pos[:, 2])) < .006) & ~is_ear; neck_c = np.median(full[at_e], 0); h_n = BP[:, 1] - cutat(BP[:, 2]); own_n = np.zeros(nb); own_n[:len(own_v)] = own_v[:nb]; own_n *= ss(-nk.get('oneColourDown', .045), -.004, h_n)
    sz_ = base_.shape[0]; w_, sh_ = cover((np.stack([bu[..., 0], 1 - bu[..., 1]], -1) * sz_).reshape(-1, 2), np.arange(len(bu) * 3).reshape(-1, 3), sz_, sz_)[:2]; on_ = w_ >= 0; m_n = np.zeros((sz_, sz_), np.float32); m_n[on_] = (own_n[bt[w_[on_]]] * sh_[on_]).sum(1); m_n = (blur(m_n, 2) * bs)[..., None]; base_ = (base_ + (neck_c - base_) * m_n).astype(np.float32); log('neck in one colour', (neck_c * 255).round())
# the raw sheet packs its pieces a few dots apart: made smaller, each would take a rim of its neighbour's colour. Only dots a piece really uses are counted, and every piece is drawn in by a hair
cov = (cover((np.stack([bu[..., 0], 1 - bu[..., 1]], -1) * 2048).reshape(-1, 2), np.arange(len(bu) * 3).reshape(-1, 3), 2048, 2048)[0] >= 0).astype(np.float32)
def down(a, n):
    k = a.shape[0] // n
    if k <= 1: return a
    q = a[:n * k, :n * k].reshape(n, k, n, k, -1); w = cov[::2048 // a.shape[0], ::2048 // a.shape[0]].reshape(n, k, n, k, 1); t = w.sum((1, 3)); return fill(((q * w).sum((1, 3)) / np.maximum(t, 1e-6)).astype(np.float32), (t[..., 0] > 0).astype(np.float32))
save(f'{out}/Body_colour.jpg', down(np.clip(base_, 0, 1), C.get('bodySheet', 1024)), C.get('quality', [78, 72])[1]); save(f'{out}/Body_normal.jpg', down(rawpic(pics['normal']), 512), 88); ro = down(rawpic(pics['orm']), 512); bs2 = down(bs[..., None].repeat(3, 2), 512)[..., 0]; ro = np.stack([np.ones_like(bs2), np.clip(ro[..., 1], .45, .95) * (1 - bs2) + .58 * bs2, bs2 * .5], -1); save(f'{out}/Body_orm.jpg', ro[::2, ::2], 84)

# ---- look at it
allt = np.concatenate([bt, ht, xt]); body_ = np.clip(base_, 0, 1); tex2 = np.zeros((2048, 4096, 3), np.float32); tex2[:, :2048] = body_ if body_.shape[0] == 2048 else body_.repeat(2048 // body_.shape[0], 0).repeat(2048 // body_.shape[0], 1); tex2[:, 2048:] = full.repeat(2, 0).repeat(2, 1); u1 = np.stack([bu[..., 0] / 2, 1 - bu[..., 1]], -1); u2 = np.concatenate([hu, xu]).copy(); u2[..., 0] = .5 + u2[..., 0] / 2; allu = np.concatenate([u1, u2]); tl, z_ = .42, H - .235
if os.path.exists(f'{out}/kit.npz') and '-nohat' not in sys.argv: kt = np.load(f'{out}/kit.npz'); n0 = len(AP); AP2 = np.concatenate([AP, kt['P']]); allt = np.concatenate([allt, kt['T'] + n0]); tex2[-8:, 2040:2048] = .93; allu = np.concatenate([allu, np.full((len(kt['T']), 3, 2), [2044 / 4096, 2044 / 2048])])
else: AP2 = AP
sz = 760; shot = lambda yaw, **k: draw(AP2 + k.pop('move', 0), allt, allu, tex2, z_, tl, yaw, sz, live=LIVE if yaw < 60 and yaw > -60 else None, **k); mv = lambda **q: np.concatenate([sum(np.concatenate([np.zeros((nb, 3)), K[k]]) * v for k, v in q.items()), np.zeros((len(AP2) - len(AP), 3))])
def crop(L): Y, X = np.mgrid[:sz, :sz]; X = (X + .5 - sz / 2) * tl / sz; Y = z_ - (Y + .5 - sz / 2) * tl / sz; return pick(L.pic, *L.share(X, Y))
rows = [np.concatenate([crop(FR), shot(0), shot(0, clay=True)], 1), np.concatenate([crop(SI), shot(-90), shot(40)], 1), np.concatenate([shot(0, move=mv(blink=1)), shot(0, move=mv(jawOpen=1)), shot(180)], 1)]; save(f'{out}/check.jpg', np.concatenate(rows, 0)); log('triangles: body', len(bt), 'head', len(ht), 'lids, lashes and mouth', len(xt))
