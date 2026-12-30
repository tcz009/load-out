"""The medic's head, sculpted new from their drawing. Nothing of the raw model is left above the collar.
blender -b --factory-startup -P medic_head.py -- BUILD_DIR OUT_DIR   (after build.py, before far.py and pack.py)

How it works: the head is one smooth solid written as a formula (head egg, neck, nose, lips, cheeks), measured off the drawing.
Landmarks are read from the drawing in its own dots, turned back through the drawing's camera on to the solid, and the two sides are
averaged. The skin is a fresh mesh laid on the solid, finest at mouth, nose and eyes and cut along the lips; its light comes from the
formula, not from the triangles, so it cannot be lumpy. Hair is combed strand by strand from the parting to the tie, and the paint
follows the strands. Lids, lashes, mouth and every face shape are made for this face.

Units in here: one dot of the drawing (S metres). x to their left, h up from the eye line, z to the front."""
import bpy, sys, os, json, math, shutil, numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
sys.dont_write_bytecode = True
src, out = sys.argv[sys.argv.index('--') + 1:][:2]; os.makedirs(out, exist_ok=True)
S, Y0, Z0 = .0008, 1.462, 0.0 # metres to a dot, height of the eye line, middle of the head
K = 1.1 * .8745 # face shapes below are in the raw figure's metres, as in build.py
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
lin = lambda c: (lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4))(np.asarray(c, float) / 255)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
G = lambda x, c, s: np.exp(-((x - c) / s) ** 2)
def soft(t, sm=7, lo=-420, hi=420):
    """A smooth line through [[h, value], ...]."""
    t = np.array(sorted([float(a) for a in q] for q in t)); g = np.arange(lo, hi + 1.); v = np.interp(g, *t.T); k = np.exp(-(np.arange(-40, 41) / sm) ** 2 / 2); v = np.convolve(np.pad(v, 40, 'edge'), k / k.sum(), 'valid'); return lambda x: np.interp(x, g, v)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)

# ---- the solid -------------------------------------------------------------------------------------------------------------------
CH = -199. # the bottom of the chin
WIDE = [[-196, 32], [-191, 52], [-177, 80], [-160, 99], [-143, 114], [-120, 131], [-93, 144.5], [-60, 152], [-20, 153], [10, 151], [40, 148], [80, 142], [120, 128], [160, 103], [200, 60], [222, 0]]
FRONT = [[-190, 128], [-180, 139], [-165, 147], [-140, 153], [-110, 158], [-75, 160], [-40, 158], [0, 155], [40, 154], [80, 146], [120, 127], [160, 95], [200, 40], [222, -20]]
BACK = [[-190, 45], [-180, 28], [-165, 8], [-140, -20], [-110, -60], [-75, -110], [-40, -135], [0, -150], [40, -155], [80, -150], [120, -135], [160, -110], [200, -65], [222, -20]]
w2 = soft([[CH, 0]] + [[h, w * w] for h, w in WIDE], 4); HS = np.arange(-190, 222, 2.); FB = [np.interp(HS, *np.array(t, float).T) for t in (FRONT, BACK)]; mz = soft([[CH, 88]] + list(zip(HS, (FB[0] + FB[1]) / 2)), 5); d2 = soft([[CH, 0]] + list(zip(HS, ((FB[0] - FB[1]) / 2) ** 2)), 5); full = soft([[-200, 2.0], [-120, 2.12], [-60, 2.25], [0, 2.25], [80, 2.15], [160, 2.0]], 20)
def egg(x, h, z):
    w = np.sqrt(np.maximum(w2(h), 1)); m = mz(h); d = np.sqrt(np.maximum(d2(h), 1)); n = full(h); k = ((np.abs(x) / w) ** n + (np.abs(z - m) / d) ** n) ** (1 / n); return (k - 1) * np.minimum(w, d) + np.maximum(0, CH - h) + np.maximum(0, h - 222)
def neck(x, h, z): t = ss(-300, -190, h); return (np.hypot(x / (78 - 10 * t), (z + 8 + 34 * t) / (76 - 10 * t)) - 1) * (70 - 6 * t)
def blob(x, h, z, c, r): q = [np.abs(x) - c[0] if c[0] else x, h - c[1], z - c[2]]; k0 = np.sqrt(sum((a / b) ** 2 for a, b in zip(q, r))); k1 = np.sqrt(sum((a / b ** 2) ** 2 for a, b in zip(q, r))); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
LINE = LIPS = EYE = None # filled in from the drawing below
nose = lambda ax, h: 5 * G(ax, 0, 17) * ss(-72, -34, h) * ss(28, -20, h) # the bridge; the tip is a part of its own in solid()
def swell(x, h):
    """What the skin gives over the plain egg, seen from the front."""
    ax = np.abs(x); d = 7 * G(ax, 80, 40) * G(h, -72, 34) - 5 * G(ax, 62, 34) * G(h, 24, 20) - 1.6 * G(x, 0, 40) * G(h, -160, 13) + 2 * G(x, 0, 34) * G(h, -184, 18) + nose(ax, h)
    if LINE is not None:
        half, up, dn = LIPS; u = ax / half; env = np.clip(1 - u ** 2, 0, 1); g = h - LINE(ax); a, b = np.clip(g / np.maximum(up(ax), 1), 0, 1.6), np.clip(-g / np.maximum(dn(ax), 1), 0, 1.5)
        a, b = np.maximum(g, 0), np.maximum(-g, 0); d = d + env * np.where(g > 0, 5.2 * np.exp(-((g - 7) / 8.5) ** 2), 7.5 * np.exp(-((b - 8.5) / 10) ** 2)) * ss(-.5, 5, np.abs(g)) - 1.5 * np.exp(-(g / 3) ** 2) * ss(1.15, .7, u) - 2.0 * np.exp(-((ax - half - 5) / 8) ** 2 - ((h - LINE(half) - 1) / 9) ** 2) + 1.6 * np.exp(-((ax - half - 18) / 11) ** 2 - ((h - LINE(half) - 4) / 15) ** 2)
    if EYE is not None: d = d + 5.0 * np.clip(1 - np.hypot((ax - EYE[0]) / 44, (h - EYE[1]) / 30) ** 2, 0, 1) ** 1.2
    return d
def solid(p):
    x, h, z = np.moveaxis(np.asarray(p, float), -1, 0); d = egg(x, h, z) - swell(x, h) * ss(0, 60, z)
    tip = smin(blob(x, h, z, (0, -67.5, 164), (18.5, 16.5, 19)), blob(x, h, z, (21, -74.5, 160), (11, 10, 13)), 10); d = smin(d, tip, 14)
    return smin(d, neck(x, h, z), 17)
def grad(f, p, e=.6): return unit(np.stack([f(p + np.eye(3)[k] * e) - f(p - np.eye(3)[k] * e) for k in range(3)], -1))
def root(f, o, d, far=330, n=140):
    """Where a line from inside leaves the solid."""
    t = np.linspace(0, far, n); v = np.stack([f(o + d * a) for a in t]); last = n - 1 - np.argmax(v[::-1] < 0, 0); lo = t[last]; hi = t[np.minimum(last + 1, n - 1)]
    for _ in range(26): m = (lo + hi) / 2; i = f(o + d * m[..., None]) < 0; lo = np.where(i, m, lo); hi = np.where(i, hi, m)
    return o + d * ((lo + hi) / 2)[..., None]
def face(x, h, f=None): x, h = np.broadcast_arrays(np.asarray(x, float), np.asarray(h, float)); return root(f or solid, np.stack([x, h, x * 0 - 30], -1), np.array([0, 0, 1.]), 280)

# ---- the drawing: landmarks in its dots, and the camera it was seen with ------------------------------------------------------------
eg = lambda *a: np.array(a, float) / 3 + [80, 200]; mg = lambda *a: np.array(a, float) / 3 + [80, 300]
D = dict(white=[eg([262, 230], [283, 203], [313, 181], [345, 171], [380, 170], [412, 177], [442, 194], [464, 220], [478, 253], [485, 293], [440, 293], [400, 292], [360, 291], [330, 285], [300, 270], [278, 250]),
                eg([920, 240], [908, 218], [884, 199], [852, 187], [816, 185], [780, 195], [752, 214], [733, 240], [722, 270], [718, 302], [770, 304], [800, 305], [830, 303], [860, 297], [890, 282], [910, 262])],
         lash=[eg([213, 205], [250, 192], [285, 168], [322, 155], [365, 153], [408, 161], [440, 177], [466, 206], [481, 246], [487, 293]), eg([957, 222], [932, 203], [905, 184], [878, 171], [848, 168], [812, 174], [778, 188], [750, 208], [730, 238], [717, 300])],
         iris=eg([376, 232], [788, 246]),
         brow=[eg([530, 70], [470, 57], [420, 49], [370, 46], [320, 52], [270, 72], [215, 109]), eg([718, 74], [765, 66], [810, 62], [850, 60], [890, 66], [925, 88], [958, 132])],
         mouth=mg([410, 262], [450, 281], [490, 294], [540, 303], [590, 309], [625, 311], [665, 309], [700, 303], [735, 291], [765, 275]),
         mid=mg([636, 203], [611, 270], [612, 536]), top=mg([460, 274], [500, 270], [545, 264], [588, 261], [611, 269], [645, 264], [690, 275], [725, 288]), low=mg([460, 292], [500, 325], [540, 348], [590, 367], [630, 372], [670, 362], [700, 340], [725, 306]),
         line=np.array([[333, 121], [318, 130], [300, 139], [280, 149], [250, 165], [225, 181], [200, 196], [175, 210], [150, 226], [130, 240], [113, 251]], float), line2=np.array([[333, 121], [347, 128], [361, 140], [374, 155]], float))
DIST = 1600.
class Cam:
    def __init__(s, q): s.yaw, s.roll, s.u, s.v = q; c, n = math.cos(s.yaw), math.sin(s.yaw); s.R = np.array([[c, 0, -n], [0, 1, 0], [n, 0, c]]) # right, up, towards the camera
    def to(s, p): q = np.asarray(p, float) @ s.R.T; f = DIST / (DIST - q[..., 2]); a, b = q[..., 0] * f, q[..., 1] * f; c, n = math.cos(s.roll), math.sin(s.roll); return np.stack([s.u + a * c + b * n, s.v - (b * c - a * n)], -1)
    def back(s, uv, f=solid):
        """A dot of the drawing on to the solid."""
        uv = np.asarray(uv, float); A, B = uv[..., 0] - s.u, s.v - uv[..., 1]; c, n = math.cos(s.roll), math.sin(s.roll); a, b = A * c - B * n, A * n + B * c
        z = np.full(a.shape, 150.)
        t = np.linspace(230, -20, 126); pts = [np.stack([a * (1 - k / DIST), b * (1 - k / DIST), np.full(a.shape, k)], -1) @ s.R for k in t]; v = np.stack([f(p) for p in pts]); i = np.argmax(v < 0, 0); hi = t[np.maximum(i - 1, 0)]; lo = t[i]
        for _ in range(22): k = (hi + lo) / 2; q = np.stack([a * (1 - k / DIST), b * (1 - k / DIST), k], -1) @ s.R; ins = f(q) < 0; lo = np.where(ins, k, lo); hi = np.where(ins, hi, k)
        k = (hi + lo) / 2; return np.stack([a * (1 - k / DIST), b * (1 - k / DIST), k], -1) @ s.R
def off(q):
    c = Cam(q); r = []
    for a, b, w in ((D['white'][0], D['white'][1], .6), ([D['iris'][0]], [D['iris'][1]], .4), (D['brow'][0], D['brow'][1], .5), (D['mouth'][:1], D['mouth'][-1:], 1.)):
        A, B = c.back(a), c.back(b); r += [w * (A[:, 0] + B[:, 0]), w * (A[:, 1] - B[:, 1])]
    r.append(c.back(np.array(D['mid']))[:, 0]); r.append([4 * (np.mean([c.back(D['white'][k])[:, 1].mean() for k in (0, 1)]))]); return np.concatenate(r)
q = np.array([math.radians(-10), math.radians(1.3), 259., 280.])
for _ in range(8):
    r = off(q); e = np.array([1e-3, 1e-3, .1, .1]); Jm = np.stack([(off(q + np.eye(4)[k] * e[k]) - r) / e[k] for k in range(4)], 1); q[1:] -= np.linalg.lstsq(Jm[:, 1:], r, rcond=None)[0]
cam = Cam(q); print('drawing seen from', round(math.degrees(q[0]), 1), 'degrees, head tipped', round(math.degrees(q[1]), 1), 'middle', q[2:].round(1), 'the two sides differ by', round(float(np.sqrt((off(q) ** 2).mean())), 2), 'dots')
def both(a, b): A, B = cam.back(a), cam.back(b); return np.stack([(B[:, 0] - A[:, 0]) / 2, (A[:, 1] + B[:, 1]) / 2], 1) # x outwards, h
def curve(p, n, closed=False):
    """Evenly spread points on a smooth line through p."""
    p = np.array(p, float); p = np.vstack([p[-3:], p, p[:3]]) if closed else np.vstack([2 * p[:1] - p[1:2], p, 2 * p[-1:] - p[-2:-1]]); a = 3 if closed else 1; m = len(p) - 2 * a if closed else len(p) - 3; r = []
    for i in range(a, a + m):
        for t in np.linspace(0, 1, 16, False): p0, p1, p2, p3 = p[i - 1:i + 3]; r.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    if not closed: r.append(p[-2])
    r = np.array(r); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([r, r[:1]]) if closed else r, axis=0), axis=1))]; r = np.vstack([r, r[:1]]) if closed else r; g = np.linspace(0, s[-1], n + closed)[:n]; return np.stack([np.interp(g, s, r[:, k]) for k in range(r.shape[1])], 1)
white = both(*D['white']); UP, LOW = curve(white[:10], 40), curve(np.vstack([white[:1], white[:9:-1], white[9:10]]), 40) # both from the outer corner to the inner one
LASH = curve(both(*D['lash']), 48); IRIS = both([D['iris'][0]], [D['iris'][1]])[0] + [2.5, 0]; BROW = curve(both(*D['brow']), 40); IRIS_R = 20.6
m_ = cam.back(D['mouth']); l_, r_ = m_[m_[:, 0] < 0], m_[m_[:, 0] >= 0]; HALF = (m_[-1, 0] - m_[0, 0]) / 2; ax_ = np.abs(m_[:, 0]) * HALF / np.where(m_[:, 0] < 0, -m_[0, 0], m_[-1, 0]); A_ = np.stack([ax_ ** 0, (ax_ / HALF) ** 2, (ax_ / HALF) ** 4], 1); cf = np.linalg.lstsq(A_, m_[:, 1], rcond=None)[0]
line_ = lambda x: (lambda u: cf[0] + cf[1] * u ** 2 + cf[2] * u ** 4)(np.minimum(np.abs(x) / HALF, 1.25))
def lip(pts, sgn): p = cam.back(pts); x, g = np.abs(p[:, 0]), sgn * (p[:, 1] - line_(p[:, 0])); o = np.argsort(x); return x[o], g[o]
def lipfit(pts, sgn, pw): x, g = lip(pts, sgn); u = np.clip(x / (HALF * .93), 0, 1); b = (1 - u ** pw); k = (b @ g) / (b @ b); return k
UPK, DNK = lipfit(D['top'], 1, 2.0), lipfit(D['low'], -1, 2.6)
up_ = lambda x: np.maximum(UPK * (1 - np.clip(np.abs(x) / (HALF * .93), 0, 1) ** 2.0) - 2.6 * G(x, 0, 6), 0); dn_ = lambda x: np.maximum(DNK * (1 - np.clip(np.abs(x) / (HALF * .93), 0, 1) ** 2.6), 0)
eye_mid = (white.max(0) + white.min(0)) / 2; eye_half = (white.max(0) - white.min(0)) / 2
LINE, LIPS, EYE = line_, (HALF, lambda x: np.maximum(up_(x), 4), lambda x: np.maximum(dn_(x), 5)), eye_mid
print('eye', eye_mid.round(1), 'half', eye_half.round(1), 'iris', IRIS.round(1), 'mouth half', round(HALF, 1), 'line', cf.round(1), 'lips', round(UPK, 1), round(DNK, 1))

# ---- skin: a fresh mesh on the solid -----------------------------------------------------------------------------------------------
ZC, HC = -20., -45.; PHI0 = math.radians(-60); V0 = 160 * math.asinh(math.tan(PHI0)) # below the chin the lines start further and further down the neck
def rays(X, V):
    X, V = np.asarray(X, float), np.asarray(V, float); phi = np.where(V > V0, np.arctan(np.sinh(V / 160)), PHI0); a = X / 160; low = np.maximum(0, V0 - V); lay = PHI0 + math.radians(45) * ss(60, 125, low) * ss(2.1, 1.1, np.abs(a)); phi = np.where(low > 0, lay, phi); o = np.stack([X * 0, HC - low + 50 * (np.tan(PHI0) - np.tan(lay)), X * 0 + ZC], -1); return o, np.stack([np.sin(a) * np.cos(phi), np.sin(phi), np.cos(a) * np.cos(phi)], -1)
def param(x, h, f=None): p = face(x, h, f); return np.stack([160 * np.arctan2(p[..., 0], p[..., 2] - ZC), 160 * np.arcsinh((p[..., 1] - HC) / np.hypot(p[..., 0], p[..., 2] - ZC))], -1)
VB = V0 - 178; VTOP = 205.; XB = 160 * math.pi
fixed = []; U_ = np.sin(np.linspace(0, 1, 13) * math.pi / 2) # points across half the mouth, closer at the corner
lipline = param(U_ * HALF, LINE(U_ * HALF)); lipline[0, 0] = 0
for g in (2.2, 5.5, 9.5, 14, 19, 25): # round the lips, following them
    for sgn, k in ((1, .85), (-1, 1.)):
        u = np.linspace(0, 1, 12); a = u * (HALF + g * .55); fixed.append(param(a, LINE(a) + sgn * g * k * (1 - .55 * u ** 6)))
fixed.append(param(np.array([HALF + 3, HALF + 8, HALF + 14]), LINE(HALF) + np.array([1, 2, 3.])))
for k in (0., 4., -4.): # round the eye
    c = np.vstack([UP, LOW[::-1][1:-1]]); mid = c.mean(0); d = unit(c - mid); r = c + d * k; r = curve(r, int(30 + k), True); fixed.append(param(r[:, 0], r[:, 1]))
for h_, n_ in ((-48, 6), (-54, 7), (-60, 8), (-65, 9), (-70, 9), (-75, 9), (-80, 9), (-85, 9), (-90, 8), (-95, 7)): a = np.linspace(0, 40, n_); fixed.append(param(a, a * 0 + h_)) # the nose
fixed = np.vstack(fixed); fixed[np.abs(fixed[:, 0]) < .8, 0] = 0; keep = []
for p in fixed:
    if p[0] >= 0 and (not keep or np.min(np.hypot(*(np.array(keep) - p).T)) > 2.6) and np.min(np.hypot(*(lipline - p).T)) > 1.6: keep.append(p)
def spacing(X, V): d = np.min(np.hypot(X[:, None] - np.array(keep)[None, ::4, 0], V[:, None] - np.array(keep)[None, ::4, 1]), axis=1); return np.clip(6.5 + d * .13, 7, 11.5) + 9 * ss(190, 250, X) + 14 * ss(280, 340, X) + 14 * ss(140, 185, V) + 5 * ss(V0 - 110, V0 - 160, V) - 3.5 * ss(V0 - 5, V0 - 25, V) * ss(V0 - 105, V0 - 85, V) * ss(260, 200, X)
rng = np.random.default_rng(4); pts = [np.array(p) for p in keep]; edge = [[x, v] for v in (VB, VTOP) for x in np.arange(0, XB + 1, XB / 22)] + [[x, v] for x in (0, XB) for v in np.arange(VB, VTOP, 24)][1:]
g = np.stack(np.meshgrid(np.arange(0, XB, 3.1), np.arange(VB + 9, VTOP - 9, 3.1)), -1).reshape(-1, 2) + rng.uniform(-1, 1, (int(np.ceil(XB / 3.1) * np.ceil((VTOP - VB - 18) / 3.1)), 2)); sp = spacing(*g.T); o = np.argsort(sp + rng.uniform(0, 2, len(sp))); P_ = np.empty((9000, 2)); n = 0
for p in list(keep) + list(lipline): P_[n] = p; n += 1
free0 = n
for e in edge:
    e = np.array(e, float)
    if e[0] == 0 and np.min(np.abs(P_[:n][np.abs(P_[:n, 0]) < 3][:, 1] - e[1]), initial=99) < 7: continue
    P_[n] = e; n += 1
for i in o:
    p, s = g[i].copy(), sp[i]
    if p[0] < s * .45: p[0] = 0
    if XB - p[0] < s * .6: continue
    if ((P_[:n] - p) ** 2).sum(1).min() > s * s: P_[n] = p; n += 1
half_ = P_[:n].copy(); moving = np.arange(n) >= free0
for _ in range(12): # evened out: every loose point goes a little away from its near ones
    d = half_[:, None] - np.vstack([half_, half_ * [-1, 1]])[None]; r = np.hypot(d[..., 0], d[..., 1]) + 1e-6; s = np.clip(spacing(*half_.T), 6, 40)[:, None] * 1.15; f = np.where((r < s) & (r > 1e-3), (s - r) / r * .12, 0)[..., None]; step = (d * f).sum(1); fix = ~moving | (half_[:, 1] <= VB + 1) | (half_[:, 1] >= VTOP - 1) | (half_[:, 0] >= XB - 1); step[fix] = 0; step[half_[:, 0] == 0, 0] = 0; half_ = half_ + step; half_[:, 0] = np.maximum(half_[:, 0], 0)
on0 = half_[:, 0] < 1e-6; Q = np.vstack([half_, half_[~on0] * [-1, 1]]); nl = len(lipline); li = np.arange(len(keep), len(keep) + nl); mir = np.full(n, -1); mir[~on0] = n + np.arange((~on0).sum()); chain = [int(mir[i]) for i in li[:0:-1]] + [int(i) for i in li]
co, _, fc, ov, _, _ = delaunay_2d_cdt([Vector(p) for p in Q], [(a, b) for a, b in zip(chain, chain[1:])], [], 0, 1e-4)
Q = np.array([c[:] for c in co]); order = {j: i for i, k in enumerate(ov) for j in k}; chain = [order[i] for i in chain]; F = np.array(fc)
a, b, c = Q[F[:, 0]], Q[F[:, 1]], Q[F[:, 2]]; area = np.cross(b - a, c - a); F = F[np.abs(area) > 1e-3]; area = area[np.abs(area) > 1e-3]; F[area < 0] = F[area < 0][:, ::-1]
lx, lv = Q[chain].T; mid = Q[F].mean(1); under = (np.abs(mid[:, 0]) < lx[-1]) & (mid[:, 1] < np.interp(mid[:, 0], lx, lv)); dup = {i: len(Q) + k for k, i in enumerate(chain[1:-1])}; F = np.array([[dup.get(int(i), i) if u else i for i in f] for f, u in zip(F, under)]); Q = np.vstack([Q, Q[chain[1:-1]]]); lowlip = np.zeros(len(Q), bool); lowlip[-len(dup):] = True
SK = root(solid, *rays(*Q.T)); below = lowlip | ((np.abs(Q[:, 0]) < lx[-1] + 400) & (Q[:, 1] < np.interp(Q[:, 0], lx, lv)) & ~np.isin(np.arange(len(Q)), chain)); SN = grad(solid, SK)
g = SK[:, 1] - LINE(SK[:, 0]); i = np.nonzero((np.abs(g) < 5) & (np.abs(SK[:, 0]) < HALF) & (SK[:, 2] > 0))[0]; up_i = ~below[i]; t = ss(HALF, HALF * .85, np.abs(SK[i, 0]))[:, None]; q = face(SK[i, 0], LINE(SK[i, 0]) + np.where(up_i, 1, -1) * np.maximum(np.abs(g[i]), 5)); SN[i] = unit(SN[i] * (1 - t) + grad(solid, q) * t) # near the line each lip is lit as its own roundness, not as the crease between
print('skin', len(Q), 'points', len(F), 'triangles')
rimloop = chain + [dup[i] for i in chain[-2:0:-1]] # along the top lip to their left, back along the bottom one

# ---- everything is gathered here: points, light, picture place, head share
mesh = dict(P=[], N=[], F=[], UV=[], n=0); extra = dict(P=[], UV=[], F=[], K=[]); KEYS = ('blink', 'blinkArc', 'smile', 'jawOpen', 'mouthNarrow', 'browUp', 'browDown', 'eyeWide')
def add(P, N, F, UV): a = mesh['n']; mesh['P'].append(np.asarray(P, float)); mesh['N'].append(np.asarray(N, float)); mesh['F'].append(np.asarray(F, int) + a); mesh['UV'].append(np.asarray(UV, float)[np.asarray(F, int)] if np.ndim(UV) == 2 else UV); mesh['n'] += len(P); return a
SIZE = 1024; ROWS = 44; CELLS = ['lid', 'lidedge', 'lash', 'lip', 'mouth', 'throat', 'teeth', 'tongue', 'black', 'tee', 'white']; STEP = SIZE // len(CELLS); cell = lambda k: ((CELLS.index(k) + .5) * STEP / SIZE, ROWS * .5 / SIZE)
sq = lambda X: np.sign(X) * (np.minimum(np.abs(X), 150) + np.maximum(np.abs(X) - 150, 0) * .3); SU = 836 / (2 * sq(np.array(XB))); UF = lambda X, V: np.stack([(8 + (sq(X) + sq(np.array(XB))) * SU) / SIZE, (ROWS + 10 + (V - VB) * min(SU, 950 / (VTOP - VB))) / SIZE], -1)
SKIN0 = add(SK, SN, F, UF(*Q.T)); nskin = len(SK)

# ---- ears: a rounded shell with a rolled rim and a hollow
def ear(s):
    R, T = 9, 18; th = np.linspace(0, 2 * np.pi, T, False); outw, back = unit(np.array([.80, .02, -.60])), None; upv = unit(np.array([-.10, 1, -.10])); nrm = unit(np.cross(outw, upv)); nrm = nrm if nrm[2] > 0 else -nrm; outw = unit(np.cross(upv, nrm)); outw = outw if outw[0] > 0 else -outw; c = np.array([154., -36, -14]) + outw * 17; rows, uv = [], []
    def edge(t): k = np.sin(t); return (35 + 5 * k) * np.cos(t) * (1 if True else 0), (54 + 1 * k) * np.sin(t)
    for j in range(R):
        rho = [0, .22, .42, .58, .70, .80, .90, .975, 1.0][j]; r = []
        for t in th:
            a, b = edge(t); inn = 1 - .5 * (np.cos(t) < 0) * abs(np.cos(t)); q = c + outw * a * rho + upv * b * rho; low_ = b < -30
            hol = -11 * np.exp(-((rho * np.cos(t) * 35 + 3) / 15) ** 2 - ((rho * np.sin(t) * 54 + 4) / 24) ** 2); rim = 7.5 * math.exp(-((rho - .82) / .13) ** 2) * (.45 + .55 * float(ss(-1.0, -.45, np.sin(t)))) - 4.5 * math.exp(-((rho - .60) / .11) ** 2) * float(ss(-.7, .2, np.sin(t))); r.append(q + nrm * (4 + rim + hol - (9 * max(0, rho - .9) / .1 if rho > .9 else 0)))
        rows.append([p - nrm * 13 * rho ** 2 * float(ss(-.1, 1, -np.cos(t))) for p, t in zip(r, th)])
    for rho, d in ((.93, -10), (.6, -12), (.0, -10)): rows.append([c + outw * edge(t)[0] * rho + upv * edge(t)[1] * rho + nrm * d for t in th])
    P = np.array(rows).reshape(-1, 3); n = len(rows); f = []
    for j in range(n - 1):
        for k in range(T): a, b, d, e = j * T + k, j * T + (k + 1) % T, (j + 1) * T + (k + 1) % T, (j + 1) * T + k; f += [(a, e, d), (a, d, b)]
    f = np.array(f); P = P * [s, 1, 1]
    A = P[f]; nn = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]); f = f[np.linalg.norm(nn, axis=1) > 1e-6]; NN = np.zeros_like(P); A = P[f]; nn = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0])
    if (nn[:20] @ (nrm * [s, 1, 1])).mean() < 0: f = f[:, ::-1]; nn = -nn
    for k in range(3): np.add.at(NN, f[:, k], nn)
    key = np.round(P, 3); _, inv = np.unique(key, axis=0, return_inverse=True); m = np.zeros((inv.max() + 1, 3)); np.add.at(m, inv.ravel(), NN); NN = unit(m[inv.ravel()]); loc = (P * [s, 1, 1] - c); du, dv, dn = loc @ outw, loc @ upv, loc @ nrm; isb = np.arange(len(P)) >= (R - 1) * T; isb = np.repeat(np.arange(n), T) >= R
    U = np.stack([(860 + 76 + du * 1.75) / SIZE, (ROWS + 12 + 104 + dv * 1.75) / SIZE], 1); U[isb] = [(860 + 76 + du[isb] * 0 + 60 * 0) / SIZE, 0] if False else U[isb]
    return P, NN, f, U, (du, dv, dn, isb)
EAR = [ear(1), ear(-1)]; EAR0 = [add(*e[:4]) for e in EAR]

# ---- hair: combed from the parting to the tie
hw2 = soft([[h, w * w] for h, w in ([-150, 62], [-125, 84], [-100, 112], [-60, 148], [-20, 172], [17, 184], [47, 191], [73, 194], [107, 192], [127, 187], [153, 176], [173, 163], [187, 151], [205, 132], [220, 111], [235, 85], [246, 60], [257, 0])], 4); hw = lambda h: np.sqrt(np.maximum(hw2(h), 1)); HF = [[-150, 20], [-60, 120], [0, 160], [47, 168], [80, 166], [120, 154], [150, 137], [180, 113], [205, 85], [230, 45], [246, 10], [257, -48]]; HB = [[-150, -84], [-125, -118], [-100, -152], [-60, -186], [0, -206], [60, -211], [100, -207], [150, -188], [180, -167], [205, -143], [230, -112], [246, -84], [257, -48]]; hs = np.arange(-150, 258, 1.); fb = [np.interp(hs, *np.array(t, float).T) for t in (HF, HB)]; hm = soft(list(zip(hs, (fb[0] + fb[1]) / 2)), 6); hd2 = soft(list(zip(hs, ((fb[0] - fb[1]) / 2) ** 2)), 4)
def cap(p): x, h, z = np.moveaxis(np.asarray(p, float), -1, 0); w = np.maximum(hw(h), 1); m = hm(h); d = np.sqrt(np.maximum(hd2(h), 1)); k = ((np.abs(x) / w) ** 2.1 + (np.abs(z - m) / d) ** 2.1) ** (1 / 2.1); return (k - 1) * np.minimum(w, d) + np.maximum(0, h - 257)
HO = np.array([0, 55., -40]); hairpt = lambda p: root(cap, np.broadcast_to(HO, np.shape(p)).copy(), unit(np.asarray(p, float) - HO), 330)
TIE = np.array([-4., -88, -166]); right, left = cam.back(D['line']), cam.back(D['line2'])
R0 = np.vstack([right[:-1], [[-160, 27, 34], [-170, 17, 8], [-176, 6, -22], [-172, -16, -50], [-150, -56, -76], [-112, -96, -96], [-62, -116, -118], [-24, -106, -144], TIE]])
L0 = np.vstack([left, [[122, 94, 78], [131, 72, 68], [138, 52, 57], [145, 36, 44], [156, 24, 24], [174, 12, 0], [176, 0, -28], [170, -22, -54], [148, -60, -78], [108, -98, -98], [54, -116, -120], [16, -106, -144], TIE]])
part = lambda t: np.interp(t, [0, .25, .5, .75, 1], [51, 49, 46, 42, 38]); C1 = [[38, 238, -95], [20, 225, -115], [6, 195, -145], [0, 150, -175], [-2, 95, -198], [-3, 30, -205], [-4, -30, -200], [-4, -65, -192], TIE]
RC = [R0, [[50, 213, 48], [4, 205, 72], [-62, 178, 84], [-122, 138, 68], [-168, 88, 34], [-187, 44, -14], [-176, -4, -72], [-128, -52, -134], [-56, -84, -176], TIE], [[46, 243, 0], [-30, 246, 6], [-105, 215, 2], [-162, 158, -20], [-190, 90, -48], [-176, 20, -104], [-118, -42, -160], [-44, -80, -186], TIE], [[42, 247, -50], [-20, 244, -58], [-85, 218, -78], [-133, 165, -108], [-152, 88, -140], [-126, 10, -174], [-72, -45, -190], [-28, -75, -192], TIE], C1]
LC = [L0, [[50, 213, 48], [84, 205, 58], [124, 172, 54], [162, 118, 32], [184, 64, -4], [182, 14, -62], [140, -44, -124], [60, -84, -174], TIE], [[46, 243, 0], [92, 228, -2], [142, 185, -14], [180, 122, -36], [190, 58, -66], [166, 2, -118], [110, -50, -164], [40, -82, -186], TIE], [[42, 247, -50], [84, 230, -64], [126, 188, -90], [150, 124, -126], [146, 54, -158], [112, -10, -182], [60, -56, -192], [22, -78, -192], TIE], C1]
def across(rows, a): # one family of lines out of five
    x = a * (len(rows) - 1); i = min(int(x), len(rows) - 2); t = x - i; g = lambda k: rows[min(max(k, 0), len(rows) - 1)]; p0, p1, p2, p3 = (2 * g(0) - g(1)) if i == 0 else g(i - 1), g(i), g(i + 1), (2 * g(-1) - g(-2)) if i == len(rows) - 2 else g(i + 2); return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
NB = 31; BT = np.linspace(0, 1, NB) ** 1.12
def spread(c, t): c = curve(c, 200); return np.stack([np.interp(t, np.linspace(0, 1, 200), c[:, k]) for k in range(3)], 1)
lockwave = lambda a, k: .55 * np.sin(a * 41 + k) + .3 * np.sin(a * 67 + 2.1 * k + 1) + .25 * np.sin(a * 23 + 3 * k) # where the strands part, over the comb's width
HAIRUV = (858, ROWS + 236, 158, 470) # x, y, wide, tall in the picture
def comb(ctrl, side, AA):
    fam = [spread(c, BT) for c in ctrl]; g = []
    for a in AA: p = across(fam, a); g.append(p)
    g = np.array(g); P = hairpt(g); n = unit(P - HO); b = BT[None, :, None]; a = np.array(AA)[:, None, None]; d0 = np.linalg.norm(P - P[:, :1], axis=2)[..., None]
    r_c, r_k = np.linalg.norm(P - HO, axis=2), np.linalg.norm(root(solid, np.broadcast_to(HO, P.shape).copy(), n, 330) - HO, axis=2); de = np.linalg.norm(P - P[:1], axis=2); lift = 1 - (1 - np.clip(de / 52, 0, 1)) ** 2.4; P = HO + n * (np.where(r_k + 4 < r_c, (r_k + 4) * (1 - lift) + r_c * lift, r_c))[..., None]
    rel = (4.5 if side < 2 else 0) * lift[..., None] * ss(1, .7, b) * ss(0, .16, b) - 7 * np.exp(-(d0 / 11) ** 1.3) + 2.4 * lockwave(a, side) * ss(.03, .22, b) * ss(1, .8, b) - 5.0 * np.exp(-(a / .035) ** 2) * ss(0, .08, b); P = P + n * rel; w_ = ss(.8, .97, b); ax_t = unit(np.array([-.12, .12, -1.])); q_ = P - TIE; along = (q_ @ ax_t)[..., None]; r_ = q_ - along * ax_t; rn = np.linalg.norm(r_, axis=2, keepdims=True); ang = r_ / np.maximum(rn, 1e-6); prev_ = ang[:, -5:-4]; ang = unit(ang * (1 - ss(.9, .97, b)) + prev_ * ss(.9, .97, b)); P = P * (1 - w_) + (TIE + ax_t * np.maximum(along, -30 + 45 * ss(.8, 1, b)) + ang * (np.maximum(rn, 15.0) * (1 - ss(.86, .97, b)) + 15.0 * ss(.86, .97, b))) * w_; P[:, 0] += (P[:, 0] - P[:, 1]) * .8 - n[:, 0] * 5; P[-1] += ((P[-1] - P[-2]) * .7 - n[-1] * 5) * ss(.9, .75, BT)[:, None]; e = P[0]; o = unit(e - HO); sk = root(solid, np.broadcast_to(HO, e.shape).copy(), o, 330); r_h, r_s = np.linalg.norm(e - HO, axis=1), np.linalg.norm(sk - HO, axis=1)
    tuck = np.where(BT < .5, np.minimum(r_h - 3, r_s - 4), r_h - 5)[:, None]; dirn = unit(P[0] - P[2]); r1 = HO + o * (r_h[:, None] * .45 + tuck * .55) + dirn * 1.6; r2 = HO + o * tuck; k_ = ss(.72, .88, BT)[:, None]; r1 = r1 * (1 - k_) + P[0] * k_; r2 = r2 * (1 - k_) + P[0] * k_; P = np.concatenate([r2[None], r1[None], P]); return P
AA = np.r_[0, .014, .036, .064, np.linspace(.097, 1, 26)]
for ctrl, side in ((RC, 1.), (LC, 2.7)):
    P = comb(ctrl, side, AA); na, nb = P.shape[:2]; du, dv = np.gradient(P, axis=0), np.gradient(P, axis=1); N = unit(np.cross(du, dv)); flip = (N[5:, 3:-3] * unit(P[5:, 3:-3] - HO)).sum(-1).mean() < 0; N = -N if flip else N; aa = np.r_[-.03, -.012, AA]; f = []
    for i in range(na - 1):
        for j in range(nb - 1): k = i * nb + j; quad = (k, k + nb, k + nb + 1, k + 1); quad = quad[::-1] if flip else quad; f += [(quad[0], quad[1], quad[2]), (quad[0], quad[2], quad[3])]
    ux, uy, uw, uh = HAIRUV; UV = np.stack(np.broadcast_arrays((ux + 5 + (uw - 10) * (aa[:, None] + .03) / 1.03) / SIZE, (uy + 5 + (uh - 10) * BT[None]) / SIZE), -1)
    if side > 2: UV[..., 0] = (2 * ux + uw) / SIZE - UV[..., 0]; pass
    add(P.reshape(-1, 3), N.reshape(-1, 3), f, UV.reshape(-1, 2)); (mesh.setdefault('hair', [])).append(P)
def tube(path, rad, frame, sides, uv, wide=None, ends=True):
    """A lock: path, half width and thickness along it, `frame` the way its flat side faces."""
    n = len(path); D_ = unit(np.gradient(path, axis=0)); O = unit(frame - (frame * D_).sum(1, keepdims=True) * D_); X_ = np.cross(D_, O); th = np.linspace(0, 2 * np.pi, sides, False); w, t = rad; P = path[:, None] + X_[:, None] * (np.cos(th)[None, :, None] * w[:, None, None]) + O[:, None] * (np.sin(th)[None, :, None] * t[:, None, None]); N = unit(X_[:, None] * (np.cos(th)[None, :, None] / np.maximum(w, .3)[:, None, None]) + O[:, None] * (np.sin(th)[None, :, None] / np.maximum(t, .3)[:, None, None])); f = []
    for i in range(n - 1):
        for j in range(sides): a, b, c, d = i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j; f += [(a, b, c), (a, c, d)]
    f = np.array(f); q = P.reshape(-1, 3)[f]; nn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
    if (nn * N.reshape(-1, 3)[f[:, 0]]).sum(1).mean() < 0: f = f[:, ::-1]
    u0, u1, v0, v1 = uv; ux, uy, uw, uh = HAIRUV; s_ = np.abs(np.linspace(-1, 1, sides + 1)[:-1]); UV = np.stack(np.broadcast_arrays((ux + 5 + (uw - 10) * (u0 + (u1 - u0) * s_[None])) / SIZE, (uy + 5 + (uh - 10) * np.linspace(v0, v1, n)[:, None]) / SIZE), -1); return P.reshape(-1, 3), N.reshape(-1, 3), f, UV.reshape(-1, 2)
# the ponytail, over their right shoulder
TP = curve([[-4, -89, -160], [-8, -88, -182], [-30, -96, -212], [-74, -138, -234], [-104, -205, -228], [-106, -270, -210], [-94, -328, -196], [-78, -372, -190]], 19); t = np.linspace(0, 1, 19); tw = np.interp(t, [0, .07, .13, .25, .42, .6, .78, .9, 1], [13, 15, 22, 42, 52, 49, 36, 20, 2]); k = np.exp(-(np.arange(-2, 3) / 1.) ** 2 / 2); tw = np.convolve(np.pad(tw, 2, 'edge'), k / k.sum(), 'valid')
P, N, f, UV = tube(TP, (tw, tw * .84), np.tile([0, .3, -1.], (19, 1)), 16, (0, 1, .16, .92)); th = np.linspace(0, 2 * np.pi, 16, False); wave = (1.9 * np.sin(th * 5 + 1) + 1.2 * np.sin(th * 8))[None, :] * ss(.12, .3, t)[:, None] * ss(1, .8, t)[:, None]; P = P + N * wave.reshape(-1, 1); add(P, N, f, UV); TAIL = P.reshape(19, 16, 3)
# the tie: a soft closed band with the tail running through it
c_, d_ = TIE + np.array([-1, 0, -13.]), unit(np.array([-.18, .06, -1.])); u_ = unit(np.cross(d_, [0, 1, 0])); v_ = np.cross(d_, u_); P, N, f = [], [], []
for i in range(18):
    a = i / 18 * 2 * np.pi; r_ = u_ * math.cos(a) + v_ * math.sin(a)
    for j in range(8): b = j / 8 * 2 * np.pi; P.append(c_ + r_ * (17.5 + 6.5 * math.cos(b) + .8 * math.sin(a * 6) * max(0, math.cos(b))) + d_ * 9 * math.sin(b)); N.append(r_ * math.cos(b) + d_ * .66 * math.sin(b)); q = lambda i, j: (i % 18) * 8 + j % 8; f += [(q(i, j), q(i + 1, j), q(i + 1, j + 1)), (q(i, j), q(i + 1, j + 1), q(i, j + 1))]
P, N, f = np.array(P), unit(np.array(N)), np.array(f); nn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); f = f[:, ::-1] if (nn * N[f[:, 0]]).sum(1).mean() < 0 else f; add(P, N, f, np.tile(cell('black'), (len(P), 1)))
# loose locks: one across the forehead, one before each ear
def lie(p, offs): p = np.asarray(p, float); o = np.array([0, 20., -20]); r = root(solid, np.broadcast_to(np.array([0, 0, -20.]) * 1., p.shape).copy() + p * [0, 1, 0] * .85, unit((p - [0, 0, -20]) * [1, .15, 1]), 330); n = grad(solid, r); return r + n * np.asarray(offs)[:, None], n
def lock(pts, wide, thick, offs, uv, taper=1.5, n=14, free=0):
    p = curve(pts, n); t = np.linspace(0, 1, n); q, nn = lie(p, offs(t)); q = q + nn * (free * t ** 3)[:, None]; w = wide * np.minimum(1, .75 + 1.2 * t) * (1 - t ** taper) ** .9 + .35; add(*tube(q, (w, np.minimum(thick, w * .5)), nn, 6, uv))
fr = cam.back(np.array([[334, 116], [327, 132], [313, 152], [290, 173], [262, 189], [234, 199], [204, 206]], float)); lock(fr, 7.4, 2.6, lambda t: 9 * (1 - ss(0, .25, t)) + 2.6, (.1, .3, .08, .8), 1.7, 16)
lock([[-150, 66, 26], [-158, 14, 26], [-156, -26, 32], [-152, -62, 42], [-146, -92, 50]], 10, 2.4, lambda t: 1.6 + 0 * t, (.35, .6, .1, .9), 1.6)
lock([[149, 68, 30], [157, 10, 30], [155, -34, 38], [151, -78, 48], [141, -116, 58], [128, -146, 70]], 9, 2.4, lambda t: 1.6 + 0 * t, (.5, .75, .1, .9), 1.9, 16, 7)

lock([[-151, 64, 22], [-158, 14, 18], [-157, -20, 20], [-154, -48, 25], [-150, -66, 34]], 4.5, 1.8, lambda t: 1.6 + 0 * t, (.4, .6, .1, .9), 1.5, 10); lock([[150, 64, 26], [158, 12, 21], [156, -30, 26], [153, -66, 32], [149, -92, 42]], 4, 1.8, lambda t: 1.6 + 0 * t, (.5, .7, .1, .9), 1.5, 10)

# ---- lids, lashes and mouth: near figure only, all with the head
def ex(p, uv, **k): extra['P'].append(np.asarray(p, float)); extra['UV'].append(uv); extra['K'].append(k); return -len(extra['P'])
quad = lambda a, b, c, d, f: extra['F'].extend([(a, b, c), (a, c, d)] if f else [(c, b, a), (d, c, a)])
def eyeskin(xh, out_): xh = np.asarray(xh, float); p = face(xh[:, 0], xh[:, 1]); n = grad(solid, p); return p + n * np.asarray(out_)[:, None] if np.ndim(out_) else p + n * out_
LR, LC_ = 6, 17
def lids(s):
    up, lo = curve(UP, LC_), curve(LOW, LC_); thin = np.sin(np.linspace(0, 1, LC_) * np.pi) ** .5; up = up + unit(up - eye_mid) * (1.7 + 2.2 * thin)[:, None]; lo = lo + unit(lo - eye_mid) * 1.0; m = np.array([s, 1.]); ids = []
    for r in range(LR):
        T = r / (LR - 1); rest = eyeskin((up + (lo - up) * .05 * T) * m, .5 + .9 * thin * T); shut_ = eyeskin((up + (lo - up) * T) * m, .6 + 2.2 * thin * math.sin(math.pi * min(1, .12 + T * .6))); half_l = eyeskin((up + (lo - up) * T * .525) * m, .6 + 2.4 * thin)
        for c in range(LC_): ids.append(ex(rest[c], cell('lash' if r == LR - 1 else 'lid'), blink=shut_[c] - rest[c], blinkArc=half_l[c] - (rest[c] + shut_[c]) / 2))
    for r in range(LR - 1):
        for c in range(LC_ - 1): a = r * LC_ + c; quad(ids[a], ids[a + LC_], ids[a + LC_ + 1], ids[a + 1], s < 0)
def lashes(s):
    A, B = 30, 5; o = curve(LASH, A); inn = curve(np.vstack([LASH[:1] + [-1.2, -1.2], white[0] + [2.2, -4.0], UP[6:]]), 400); m = np.array([s, 1.]); ids = []
    k = np.linspace(0, 1, A); near = np.array([inn[np.argmin(np.hypot(*(inn - p).T) + 1e9 * (np.abs(np.linspace(0, 1, 400) - t) > .10))] for p, t in zip(o, k)]); near[0] = o[0] + [-.4, -.4]; 
    for _ in range(6): near[1:-1] = (near[:-2] + near[1:-1] * 2 + near[2:]) / 4
    inw = unit(near - o + 1e-6); near = near + inw * 2.6 * ss(.12, .25, k)[:, None]
    f_ = np.clip((k - .16) / .84, 0, 1); drop = curve(LOW, 400)[(f_ * 399).astype(int)]; u0 = curve(UP, 400)[(f_ * 399).astype(int)]; wing = ss(.0, .2, k)
    for b in range(B):
        v = b / (B - 1); p2 = near * (1 - v) + o * v; h_ = .5 + 3.0 * math.sin(math.pi * (.12 + .76 * v)) * np.minimum(1, .25 + k * 5) * np.minimum(1, .3 + (1 - k) * 6); rest = eyeskin(p2 * m, h_); kw = np.clip(k / .16, 0, 1)[:, None]; mid_ = np.where(kw < 1, (LASH[0] + [1, -3.5]) * (1 - kw) + (white[0] + [0, -1.5]) * kw, drop); mid_[1:-1] = (mid_[:-2] + mid_[1:-1] * 2 + mid_[2:]) / 4; tn = unit(np.gradient(mid_, axis=0)); nn_ = np.stack([tn[:, 1], -tn[:, 0]], 1); nn_ = nn_ * np.where(nn_[:, 1:] < 0, -1, 1); sh = mid_ + nn_ * (v - .35) * (5.4 * np.sin(np.pi * np.clip(.04 + k * .96, 0, 1) ** .8) + .4)[:, None]; shut_ = eyeskin(sh * m, h_ + 1.6); hf_ = eyeskin((p2 + (sh - p2) * .5) * m, h_ + 2.2)
        for a in range(A): ids.append(ex(rest[a], cell('lash'), blink=shut_[a] - rest[a], blinkArc=hf_[a] - (rest[a] + shut_[a]) / 2, eyeWide=np.array([0, 3.6 * math.sin(math.pi * min(1, max(0, f_[a]))), 0])))
    for b in range(B - 1):
        for a in range(A - 1): i = b * A + a; quad(ids[i], ids[i + 1], ids[i + A + 1], ids[i + A], s < 0)
for s in (1, -1): lids(s); lashes(s)

# ---- face shapes, by place, as build.py makes them
m2 = K / S # raw metres to dots
HINGE = np.array([-95., 6.]); CORNER = [face(s * HALF, LINE(HALF)) for s in (-1, 1)]; FR = CORNER[0][2]
gau = lambda p, c, r: np.exp(-(((p - np.array(c)) / np.array(r)) ** 2).sum(-1)); R3 = np.array([.028, .02, .05]) * m2
def jaw(p, low_):
    x, h, z = p.T; gap = LINE(x) - h; u = np.clip(np.abs(x) / HALF, 0, 1); lipw = np.sqrt(np.clip(1 - u ** 2.4, 0, 1)) ** 1.1; t = ss(0, 34, gap); side = 1 - ss(50, 128, np.abs(x)); w = (lipw * (1 - t) + side * t) * ss(-5, 95, z) * low_ * ss(-245, -205, h); a = w * math.radians(15.5); dh, dz = h - HINGE[0], z - HINGE[1]
    return np.stack([-.10 * x * w * (1 - t), dh * np.cos(a) - dz * np.sin(a) - dh, dh * np.sin(a) + dz * np.cos(a) - dz - 5 * w], 1)
def shapes(p, low_, skin=True):
    x, h, z = p.T; k = {}; k['jawOpen'] = jaw(p, low_) + np.outer((~low_.astype(bool)) * gau(p, (0, LINE(0) + 6, FR + 14), R3 * [1.0, .5, 1]), [0, 2.2, 0])
    k['smile'] = sum(gau(p, c, R3)[:, None] * np.array([s * .0085, .0095, -.004]) * m2 + gau(p, (s * 92, -62, 118), (30, 26, 60))[:, None] * np.array([s * .8, 6.0, 4.0]) for c, s in zip(CORNER, (-1, 1)))
    k['mouthNarrow'] = sum(gau(p, c, R3)[:, None] * np.array([-s * .017, 0, .006]) * m2 for c, s in zip(CORNER, (-1, 1))) + gau(p, (0, LINE(0), FR + 16), np.array([.03, .016, .05]) * m2)[:, None] * np.array([0, 0, .009]) * m2
    bh = np.interp(np.abs(x), BROW[:, 0], BROW[:, 1]); b = np.exp(-((np.abs(x) - 62) / 48) ** 2) * (z > 40); k['browUp'] = np.outer(b * np.where(h > bh, G(h, bh, 26), G(h, bh, 15)), [0, 15.5, 0]); k['browDown'] = np.stack([-np.sign(x) * 2.2, x * 0 - 7, x * 0], 1) * (b * np.where(h > bh, G(h, bh, 24), G(h, bh, 13)))[:, None]
    ax = np.abs(x); k['eyeWide'] = np.stack([x * 0, (z > 40) * (4.6 * G(ax, eye_mid[0], 34) * G(h, eye_mid[1] + eye_half[1] + 5, 10) - 1.8 * G(ax, eye_mid[0], 30) * G(h, eye_mid[1] - eye_half[1] - 3, 8)), x * 0], 1); return k
low_ = below * 1.; KS = shapes(SK, low_); ease = ss(-262, -225, SK[:, 1])[:, None]; KS = {k: v * ease for k, v in KS.items()}
# no brow or lid may be dragged off the painted eye: inside the eye only the lids move
c = np.vstack([UP, LOW[::-1][1:-1]])
def rimmed(x, h, c):
    """Distance to a closed line, less than 0 inside."""
    x, h = np.asarray(x, float), np.asarray(h, float); d = np.full(x.shape, 1e9); ins = np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(c, np.roll(c, -1, 0)): t = np.clip(((x - ax) * (bx - ax) + (h - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 + 1e-9), 0, 1); d = np.minimum(d, np.hypot(x - ax - t * (bx - ax), h - ay - t * (by - ay))); ins ^= ((ay > h) != (by > h)) & (x < (bx - ax) * (h - ay) / (by - ay + 1e-12) + ax)
    return np.where(ins, -d, d)
inside = ss(9, 1, np.minimum(rimmed(np.abs(SK[:, 0]), SK[:, 1], c), 50)) * (SK[:, 2] > 40)
for k in ('browUp', 'browDown', 'smile'): KS[k] = KS[k] * (1 - inside)[:, None]
KS['eyeWide'] = KS['eyeWide'] * (1 - .75 * inside)[:, None]
# the mouth's inside: a bag from the lips, teeth and a tongue
L = [SKIN0 + i for i in rimloop]; prev = L; M = len(L); rp = SK[rimloop]; up_side = np.arange(M) < len(chain); fj = shapes(rp, (~up_side) * 1.)
for depth, sq_, kind in ((5, .965, 'lip'), (17, .9, 'mouth'), (52, .55, 'throat')):
    ring = []
    for i in range(M): p = np.array([rp[i, 0] * sq_, LINE(rp[i, 0]) + (1.2 if up_side[i] else -1.2) * (depth > 5), rp[i, 2] - depth]); jo = fj['jawOpen'][i] * (1 if depth < 10 else .97 if depth < 20 else .9); ring.append(ex(p, cell(kind), jawOpen=jo, smile=fj['smile'][i] * (1 if depth < 20 else .6), mouthNarrow=fj['mouthNarrow'][i] * (1 if depth < 20 else .6)))
    for i in range(M): j = (i + 1) % M; quad(prev[i], prev[j], ring[j], ring[i], False)
    prev = ring
e = ex([0, LINE(0), FR - 48], cell('throat'), jawOpen=np.array([0, -18, 0.])); [extra['F'].append((prev[(i + 1) % M], prev[i], e)) for i in range(M)]
tid = []; TK = 11.; N_ = 15
for r, v in enumerate((9., -1., -9.5)):
    for c_ in range(N_):
        u = c_ / (N_ - 1) * 2 - 1; x = u * HALF * .74; q = face(x, LINE(x) + 5) if r == 0 else None; z = float(face(x, LINE(x) + 5)[2]) - 13 - 9 * u * u; like = np.array([[x, LINE(x) + 2, z + 13]]); sh = shapes(like, np.zeros(1)); dy = v if v > -5 else v * (1 - .55 * u ** 4)
        tid.append(ex([x, LINE(x) + dy + TK, z - (1.5 if r == 0 else 0)], ((CELLS.index('teeth') + .04 + .92 * (u + 1) / 2) * STEP / SIZE, ROWS * (.9 - .4 * r) / SIZE), jawOpen=np.array([0, -TK, 0.]), smile=sh['smile'][0] * .8, mouthNarrow=sh['mouthNarrow'][0] * .8))
for r in range(2):
    for c_ in range(N_ - 1): i = r * N_ + c_; quad(tid[i], tid[i + N_], tid[i + N_ + 1], tid[i + 1], True)
tg = []; jt = shapes(np.array([[0, LINE(0) - 3, FR + 14]]), np.ones(1))['jawOpen'][0]
for r in range(6):
    for c_ in range(9): u, v = c_ / 4 - 1, r / 5; w = HALF * .52 * math.sqrt(max(.05, 1 - (max(0, .42 - v) / .42) ** 2)); dome = math.sqrt(max(0, 1 - u * u)) * min(1, v * 2.6); tg.append(ex([u * w, LINE(0) - .8, FR - 8 - 34 * v], cell('tongue'), jawOpen=jt * [1, .80 - .28 * v, .5] + np.array([0, 8.0 * dome - 3, 0])))
for r in range(5):
    for c_ in range(8): i = r * 9 + c_; quad(tg[i], tg[i + 1], tg[i + 10], tg[i + 9], True)
# single loose hairs, standing just off the hair
def thread(p, r=.5):
    n = len(p); D_ = unit(np.gradient(p, axis=0)); a = unit(np.cross(D_, [.3, .5, .8])); b = np.cross(D_, a); t = np.linspace(0, 1, n); ids = []
    for i in range(n):
        for j in range(3): th = j * 2.0944; ids.append(ex(p[i] + (a[i] * math.cos(th) + b[i] * math.sin(th)) * r * min(1, .3 + 5 * t[i], .15 + 4 * (1 - t[i])), cell('black')))
    for i in range(n - 1):
        for j in range(3): k = i * 3 + j; q = i * 3 + (j + 1) % 3; quad(ids[k], ids[q], ids[q + 3], ids[k + 3], True)
for ctrl, a, b0, b1, off_ in ((RC, .30, .12, .55, 2.6), (RC, .50, .10, .5, 3), (LC, .38, .12, .55, 2.6)):
    fam = [spread(c, np.linspace(0, 1, 60)) for c in ctrl]; p = hairpt(across(fam, a)); t = np.linspace(0, 1, 60); s = np.clip((t - b0) / (b1 - b0), 0, 1); p = p + unit(p - HO) * (off_ * np.sin(np.pi * s) ** .7 + 1)[:, None]; k = (t >= b0) & (t <= b1); thread(curve(p[k], 15))
for a0, off_ in ((8, 3),): p = TAIL[2:17, a0]; c_ = TP[2:17]; thread(p + unit(p - c_) * (off_ * np.sin(np.linspace(.1, np.pi, 15)) ** .8)[:, None])

# ---- put together with the body ---------------------------------------------------------------------------------------------------
B = np.load(f'{src}/skin.npz'); nv = int(B['nv']); BP, BF, BU, BM, W0 = B['P'][:nv], B['tri'], B['uvl'], B['mat'], B['W'][:nv]; groups = list(B['groups']); gi = groups.index
import tempfile
im = bpy.data.images.load(os.path.abspath(f'{src}/Head_colour.jpg')); im.colorspace_settings.name = 'Non-Color'; px = np.empty(1024 * 1024 * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(1024, 1024, 4)[..., :3]; mu = BU.mean(1); cc = px[np.clip((mu[:, 1] * 1024).astype(int), 0, 1023), np.clip((mu[:, 0] * 1024).astype(int), 0, 1023)]
tee = (BM == 1) & (cc.min(1) > .55) & (cc.max(1) - cc.min(1) < .16) & (BP[BF].mean(1)[:, 1] < 1.30); im = bpy.data.images.load(os.path.abspath(f'{src}/Body_colour.jpg')); im.colorspace_settings.name = 'Non-Color'; bs = im.size[0]; px = np.empty(bs * bs * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(bs, bs, 4); bc = px[np.clip((mu[:, 1] * bs).astype(int), 0, bs - 1), np.clip((mu[:, 0] * bs).astype(int), 0, bs - 1)]; ctr = BP[BF].mean(1); old = (BM == 0) & (bc[:, 0] - bc[:, 2] > .2) & (bc[:, 0] > bc[:, 1]) & (ctr[:, 1] > 1.12) & (np.abs(ctr[:, 0]) < .12); print('old neck skin dropped', int(old.sum())); body = (BM == 0) & ~old; keepf = body | tee; used = np.unique(BF[keepf]); new = np.full(nv, -1); new[used] = np.arange(len(used)); print('kept', int(body.sum()), 'of the body and', int(tee.sum()), 'of the T-shirt')
metres = lambda p: np.asarray(p) * S + [0, Y0, Z0]
hP, hN, hF, hU = np.vstack(mesh['P']), np.vstack(mesh['N']), np.vstack(mesh['F']), np.concatenate(mesh['UV']); nb, nh = len(used), len(hP)
bn = B['SN'][used] if 'SN' in B.files else None; fn = np.cross(BP[BF[:, 1]] - BP[BF[:, 0]], BP[BF[:, 2]] - BP[BF[:, 0]]); NN = np.zeros_like(BP); [np.add.at(NN, BF[:, k], fn) for k in range(3)]; bn = unit(NN)[used]
W = np.zeros((nb + nh, len(groups))); W[:nb] = W0[used]; W[nb:, gi('head')] = 1; y = metres(SK)[:, 1]; t = ss(1.270, 1.330, y); ownhead = ss(10, -10, egg(*SK.T) - neck(*SK.T)); t = np.maximum(t, ownhead); a = ss(1.225, 1.262, y); w = np.zeros((nskin, len(groups))); w[:, gi('chest')] = (1 - a) * (1 - t); w[:, gi('neck')] = a * (1 - t); w[:, gi('head')] = t; W[nb:nb + nskin] = w
tuv = np.where(tee[keepf][:, None, None], np.array(cell('tee')), BU[keepf]); eP = metres(np.array(extra['P'])); n0 = nb + nh; fix = lambda i: n0 + (-i - 1) if i < 0 else nb + i; eF = np.array([[fix(i) for i in f] for f in extra['F']]); allP = np.vstack([BP[used], metres(hP), eP]); KA = {}
for k in KEYS: a = np.zeros((len(allP), 3)); a[nb:nb + nskin] = KS.get(k, np.zeros((nskin, 3))) * S; a[n0:] = np.array([q.get(k, np.zeros(3)) for q in extra['K']]) * S; KA['K_' + k] = a
eW = np.zeros((len(eP), len(groups))); eW[:, gi('head')] = 1
np.savez(f'{out}/skin.npz', P=allP, tri=np.vstack([new[BF[keepf]], hF + nb]), uvl=np.concatenate([tuv, hU]), mat=np.r_[BM[keepf], np.ones(len(hF), int)], extra=eF, extrauv=np.array(extra['UV']), lipuv=np.array(cell('lip')), W=np.vstack([W, eW]), groups=np.array(groups), nv=nb + nh, SN=np.vstack([bn, hN]), SM=np.ones(nb + nh), **KA)
R = json.load(open(f'{src}/rig.json')); r5 = lambda *v: [round(float(q), 5) for q in v]; R['live'] = dict(eyes=[r5(s * IRIS[0] * S, Y0 + IRIS[1] * S, s * eye_mid[0] * S, Y0 + eye_mid[1] * S, eye_half[0] * S, eye_half[1] * S) for s in (1, -1)], iris=[round(IRIS_R * S, 5), .58], colour=[.022, .015, .012]); json.dump(R, open(f'{out}/rig.json', 'w'))
for f in ('kit.npz', 'Body_colour.jpg', 'Body_normal.jpg', 'Body_orm.jpg'): os.path.abspath(src) != os.path.abspath(out) and shutil.copy(f'{src}/{f}', out)
print('head', len(hF), 'and', len(eF), 'more; whole near figure', int(keepf.sum()) + len(hF) + len(eF))

# ---- paint: by place on the solid ---------------------------------------------------------------------------------------------------
def raster(F, UV, *vals):
    r = [np.zeros((SIZE, SIZE, v.shape[1])) for v in vals]; have = np.zeros((SIZE, SIZE), bool)
    for f, uv in zip(F, UV):
        q = uv * SIZE - .5; lo = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); up = np.minimum(np.ceil(q.max(0)).astype(int) + 2, SIZE); gx, gy = np.meshgrid(np.arange(lo[0], up[0]), np.arange(lo[1], up[1])); a, b = q[1] - q[0], q[2] - q[0]; dt = a[0] * b[1] - a[1] * b[0]
        if abs(dt) < 1e-6: continue
        dx, dy = gx - q[0, 0], gy - q[0, 1]; u = (dx * b[1] - dy * b[0]) / dt; v = (dy * a[0] - dx * a[1]) / dt; e = .9 / max(1, math.sqrt(abs(dt))); on = (u > -e) & (v > -e) & (u + v < 1 + e); on &= ~have[lo[1]:up[1], lo[0]:up[0]] | ((u >= 0) & (v >= 0) & (u + v <= 1)); have[lo[1]:up[1], lo[0]:up[0]] |= on
        for o, val in zip(r, vals): o[lo[1]:up[1], lo[0]:up[0]][on] = (val[f[0]] * (1 - u - v)[..., None] + val[f[1]] * u[..., None] + val[f[2]] * v[..., None])[on]
    return have, r
# the skin's sheet is painted straight from its own flat map, so no triangle shows in it
gx, gy = np.meshgrid(np.arange(SIZE) + .5, np.arange(SIZE) + .5); s_ = (gx - 8) / SU - sq(np.array(XB)); X = np.sign(s_) * (np.minimum(np.abs(s_), 150) + np.maximum(np.abs(s_) - 150, 0) / .3); V = VB + (gy - ROWS - 10) / min(SU, 950 / (VTOP - VB)); sheet = (gx < 852) & (gy > ROWS + 2)
xs, vs = np.linspace(-XB, XB, 340), np.linspace(VB - 6, VTOP + 6, 330); gX, gV = np.meshgrid(xs, vs); GP = root(solid, *rays(gX.ravel(), gV.ravel())).reshape(330, 340, 3)
fx = np.clip((X + XB) / (2 * XB) * 339, 0, 338.999); fy = np.clip((V - vs[0]) / (vs[-1] - vs[0]) * 329, 0, 328.999); ix, iy = fx.astype(int), fy.astype(int); u, v = (fx - ix)[..., None], (fy - iy)[..., None]; at = (GP[iy, ix] * (1 - u) + GP[iy, ix + 1] * u) * (1 - v) + (GP[iy + 1, ix] * (1 - u) + GP[iy + 1, ix + 1] * u) * v
x, h, z = np.moveaxis(at, -1, 0); ax = np.abs(x); fr_ = ss(20, 60, z) * sheet
col = np.ones((SIZE, SIZE, 3)) * lin([232, 156, 119]); nor = np.ones((SIZE, SIZE, 3)) * [.5, .5, 1]; rgh = np.full((SIZE, SIZE), .56); ao = np.ones((SIZE, SIZE)); mark = np.full((SIZE, SIZE), .5)
def over(m, to, much=1.): global col; m = np.clip(m * much, 0, 1)[..., None]; col = col * (1 - m) + lin(to) * m
def mult(m, by): global col; m = np.clip(m, 0, 1)[..., None]; col = col * (1 - m * (1 - np.array(by)))
def far(c, X_, H_): # distance to a line of points
    d = np.full(X_.shape, 1e9)
    for (p0, p1), (q0, q1) in zip(c[:-1], c[1:]): t = np.clip(((X_ - p0) * (q0 - p0) + (H_ - p1) * (q1 - p1)) / ((q0 - p0) ** 2 + (q1 - p1) ** 2 + 1e-9), 0, 1); d = np.minimum(d, np.hypot(X_ - p0 - t * (q0 - p0), H_ - p1 - t * (q1 - p1)))
    return d
RED = (226, 116, 92)
over(G(ax, 92, 46) * G(h, -66, 34) * fr_, RED, .66); over(G(x, 0, 24) * G(h, -72, 17) * fr_, RED, .28); over(G(x, 0, 40) * G(h, -178, 16) * fr_, RED, .10)
mult(fr_ * G(ax, eye_mid[0] - 4, 38) * G(h, eye_mid[1] + 27, 10) * .5, (.80, .66, .60)); mult(fr_ * G(ax, 30, 12) * G(h, 12, 24) * .22, (.80, .66, .58)) # shade over the lid and beside the bridge
mult(fr_ * G(x, 0, 24) * G(h, -98, 6) * .3, (.76, .60, .54)) # beside and under the nose
over(fr_ * G(x, -1, 6) * G(h, -64, 6), (252, 206, 178), .5)
over(fr_ * np.exp(-((ax - 13) / 6.2) ** 2 - ((h + 88.5 + .16 * (ax - 13)) / 2.9) ** 2), (118, 50, 38), .8)
white_d = rimmed(np.where(sheet, ax, 999), h, np.vstack([UP, LOW[::-1][1:-1]])); near_eye = fr_ * (white_d < 40)
bag = np.stack([LOW[:, 0], LOW[:, 1] - 7.5 * np.sin(np.linspace(0, 1, 40) * np.pi) ** .6], 1); d = np.where(near_eye > 0, far(bag[6:-3], ax, h), 99); mult(near_eye * np.exp(-(d / 1.7) ** 2) * .28, (.74, .56, .50)); mult(near_eye * np.exp(-(d / 5.5) ** 2) * .14, (.82, .66, .60)) # the soft fold under the eye
crn = np.hypot((ax - HALF - 4) / 6.5, (h - LINE(HALF) - .5) / 8.5); mult(fr_ * np.exp(-crn ** 2) * .55, (.76, .58, .50)); mult(fr_ * G(x, 0, 27) * G(h, LINE(0) - DNK - 5, 5) * .42, (.78, .62, .55)) # at the corners and under the lower lip
# lips
u = np.clip(ax / (HALF * .955), 0, 1); g = h - LINE(ax); a, b = up_(ax * .985), dn_(ax * .985); on = fr_ * (ax < HALF * .955); e = 1.25; top = on * (g >= 0) * ss(a + e, a - e, g); low = on * (g < 0) * ss(b + e, b - e, -g)
over(top, (208, 100, 92), .97); over(low, (216, 106, 97), .97); over(low * np.exp(-((g + b * .48) / 5.0) ** 2) * G(x, 0, 30), (240, 150, 138), .42); over(top * np.exp(-((g - a * .75) / 3) ** 2) * G(ax, 11, 9), (212, 116, 106), .3); mult(low * np.exp(-((g + b) / 4) ** 2) * .4, (.8, .66, .62))
lip_m = np.maximum(top, low); lf = ss(HALF + 2.5, HALF - 4, ax); over(fr_ * np.exp(-(g / 1.0) ** 2) * lf, (140, 54, 47), .42); over(fr_ * np.exp(-(g / 3.0) ** 2) * lf, (150, 62, 54), .15); rgh = rgh * (1 - lip_m) + .40 * lip_m
# brows: a soft shape filled with single hairs that lean outwards
tb = np.linspace(0, 1, 40); bx, bh = BROW.T; wid = np.interp(tb, [0, .04, .12, .35, .6, .8, 1], [5.6, 6.6, 7.2, 7.2, 5.6, 3.3, .4]); i = np.argmin(np.stack([(ax - a) ** 2 + (h - b) ** 2 for a, b in zip(bx, bh)]), 0); tg_ = unit(np.gradient(BROW, axis=0)); dx, dh = ax - bx[i], h - bh[i]; al = dx * tg_[i, 0] + dh * tg_[i, 1]; ac = -dx * tg_[i, 1] + dh * tg_[i, 0]; sB = np.r_[0, np.cumsum(np.hypot(*np.diff(BROW, axis=0).T))]; pos = sB[i] + al; tt = pos / sB[-1]; W_ = np.interp(tt, tb, wid)
lean = pos - (ac + W_) * np.interp(tt, [0, .12, .5, 1], [.15, .55, 1.6, 2.4]); hair_ = .5 + .5 * np.sin(lean * 1.25 + 1.3 * np.sin(pos * .21) + ac * .1); hair2 = .5 + .5 * np.sin(lean * .73 + 2 + 1.1 * np.sin(pos * .13 + 1)); ends_ = ss(-3 + 2 * hair2, 3, pos) * ss(sB[-1] + 1.5, sB[-1] - 6, pos); fur = .9 * (hair_ - .5) + .8 * (hair2 - .5)
br = fr_ * ss(1.9, -1.6, np.abs(ac) - W_ + fur) * ends_; over(br * (.86 + .14 * ss(0, 26, pos)), (26, 19, 20), .98); over(br * ss(.7, 1, .5 * hair_ + .5 * hair2) * .5, (78, 62, 62), .5); browm = br
# eyes: only the white; the iris is drawn live
upside = h > np.interp(ax, LOW[::-1, 0], LOW[::-1, 1]) + 3; wide_ = (ax - eye_mid[0]) / eye_half[0]; wide_ = 2.2 * np.clip(1 - np.abs(wide_) ** np.where(wide_ < 0, 1.6, 4), 0, 1); ball = fr_ * np.where(upside, ss(1.2, 0, white_d - wide_), ss(1.0, -1.0, white_d)); up_shade = np.clip((h - eye_mid[1]) / eye_half[1], 0, 1); over(ball, (238, 233, 229), 1.); mult(ball * (up_shade ** 2) * .4, (.72, .68, .68)); rgh = rgh * (1 - ball) + .03 * ball
lw = np.where(near_eye > 0, far(LOW[2:], ax, h), 99); lt = np.interp(ax, [eye_mid[0] - eye_half[0], eye_mid[0], eye_mid[0] + eye_half[0]], [.55, .45, .95]); over(near_eye * np.exp(-(lw / 1.15) ** 2) * lt, (70, 34, 28), .85) # the lower rim, darker outwards

# hair's shade on the skin, and hair colour under the hair so no gap can show
def flat(p): dx, dh, dz = p[:, 0], p[:, 1] - HC, p[:, 2] - ZC; return np.stack([160 * np.arctan2(dx, dz), 160 * np.arcsinh(dh / np.hypot(dx, dz))], 1)
e1, e2 = flat(mesh['hair'][0][2]), flat(mesh['hair'][1][2]); e1, e2 = e1[e1[:, 0] < e1[0, 0] + 1], e2[e2[:, 0] > e2[0, 0] - 1]; cut = lambda e, s: e[:int(np.argmax(np.abs(e[:, 0]) > 440)) or len(e)]; e1, e2 = cut(e1, -1), cut(e2, 1); lineof = np.vstack([e1[::-1], [(e1[0] + e2[0]) / 2], e2]); lineof = np.vstack([[-XB - 40, lineof[0, 1]], lineof, [XB + 40, lineof[-1, 1]]])
poly = np.vstack([lineof, [XB + 40, VB - 60], [-XB - 40, VB - 60]]); dl = -rimmed(X, V, poly) / np.cosh(V / 160) # more than 0 on the skin, in dots
mult(sheet * ss(20, 0, dl) * ss(-160, -60, z) * .5, (.76, .58, .50)); scalp = sheet * np.where(z > 62, ss(-1, -5, dl), ss(9, -5, dl + 2.5 * np.sin(X * .33) + 1.8 * np.sin(X * .71 + 1) + 6 * ss(20, 62, z))); over(scalp, (20, 19, 24)); rgh = np.where(scalp > .5, .8, rgh)
# shut in under the jaw and behind the ears
under = np.clip(-grad(solid, GP.reshape(-1, 3)).reshape(330, 340, 3)[iy, ix, 1], 0, 1) * ss(-120, -200, h) * sheet; nk = ss(-150, -215, h) * ss(-290, -215, h) * ss(-60, 30, z) * sheet; shade = np.clip(.18 * under + .22 * nk, 0, .4); ao = ao * (1 - shade); mult(shade, (.80, .70, .66)); be = ss(128, 150, ax) * ss(20, -20, z) * ss(-110, -80, h) * sheet; ao = ao * (1 - .3 * be)
mark = np.where((scalp > .3) | (ball > .5) | (browm > .5), 0, mark); mark = np.where(sheet, mark - .4 * shade * (mark > 0), 0)
# ears
for (P, N, f, UV, (du, dv, dn, isb)) in EAR[:1]:
    front_ = ~isb[f].any(1); have, (q,) = raster(f[front_], UV[f[front_]], np.stack([du, dv, dn], 1)); du_, dv_, dn_ = np.moveaxis(q, -1, 0); box_ = (gx > 852) & (gy < ROWS + 230) & (gy > ROWS + 2); c0 = lin([232, 150, 114]); col[box_] = c0; rgh[box_] = .56; mark[box_] = .9; ao[box_] = 1.
    m = have * 1.; over(m * ss(6, 34, du_), (226, 112, 88), .40); hollow = np.exp(-((du_ + 3) / 17) ** 2 - ((dv_ + 2) / 27) ** 2) * m; mult(hollow * .85, (.72, .50, .42)); groove = np.exp(-((dn_ - 2) / 3.5) ** 2) * m * ss(8, 20, np.hypot(du_, dv_ * .7)) * ss(-30, -5, dv_) * ss(33, 24, np.hypot(du_, dv_ * .65)); mult(groove * .35, (.76, .55, .47)); ao = ao * (1 - .35 * hollow)
# hair: streaks along the comb, a broad soft shine, dark in the gaps
ux, uy, uw_, uh = HAIRUV; box_ = (gx >= ux - 6) & (gy >= uy - 4) & (gy <= uy + uh + 8) & (gx > 852); aa = np.clip((gx - ux - 5) / (uw_ - 10) * 1.03 - .03, -.03, 1); bb = np.clip((gy - uy - 5) / (uh - 10), 0, 1); r2 = np.random.default_rng(12)
def fine(n, amp, wob): k = r2.uniform(0, 1, n + 8); q = (aa + .04 + wob * np.sin(bb * 5 + aa * 9)) / 1.06 * n; i = np.clip(q.astype(int), 0, n + 6); t = q - i; t = t * t * (3 - 2 * t); return amp * ((k[i] * (1 - t) + k[i + 1] * t) * 2 - 1)
st = fine(74, .5, .006) + fine(38, .4, .01) + fine(15, .4, .012); st = st / 1.05; gap = lockwave(aa, 1.); body_ = .5 + .5 * np.clip(gap, -1, 1)
base = lin([19, 18, 24]); c = base * (1 + .55 * st + .30 * (body_ - .5))[..., None]; c = c * (1 - .55 * ss(.25, .02, body_) * ss(.05, .2, bb))[..., None]
sh1 = G(bb, .25 + .05 * np.sin(aa * 7) + .03 * st, .115) * (.45 + .55 * body_) * np.clip(.62 + .75 * st, 0, 1.5); sh2 = G(bb, .62 + .04 * np.sin(aa * 9 + 1), .10) * (.4 + .6 * body_) * np.clip(.5 + .8 * st, 0, 1.4)
c = c + lin([112, 116, 134])[None, None] * ((.38 * sh1 + .17 * sh2) * (1 - .92 * ss(.28, .6, aa)))[..., None]; c = c * (1 - .5 * np.exp(-(bb / .02) ** 2) * (aa > .0))[..., None]; c = c * (1 - .35 * ss(.02, -.03, aa))[..., None]
col[box_] = c[box_]; rgh[box_] = np.clip(.70 - .06 * st, .6, .85)[box_]; mark[box_] = 0; hgt = np.gradient(st, axis=1) * 1.0; nx = np.clip(-hgt * 1.1, -.45, .45); nn = unit(np.stack([nx, nx * 0, np.ones_like(nx)], -1)); nor[box_] = (nn * .5 + .5)[box_]; ao[box_] = 1.
# the plain cells
SW = dict(lid=[230, 151, 115], lidedge=[178, 104, 78], lash=[24, 17, 17], lip=[186, 78, 72], mouth=[96, 34, 34], throat=[46, 16, 18], teeth=[232, 226, 214], tongue=[206, 96, 92], black=[21, 20, 26], tee=[222, 220, 216], white=[240, 240, 240]); row = gy < ROWS - 2; col[gy < ROWS + 4] = 0
for i, k in enumerate(CELLS): m = (gy < ROWS + 3) & (gx >= i * STEP) & (gx < (i + 1) * STEP if i < len(CELLS) - 1 else True); col[m] = lin(SW[k]); nor[m] = [.5, .5, 1]; ao[m] = 1; mark[m] = .5 if k in ('lid', 'lidedge', 'lip') else 0; rgh[m] = dict(lash=.9, mouth=.95, throat=.95, teeth=.35, black=.75, tee=.85, tongue=.5).get(k, .56)
i = CELLS.index('teeth'); m = (gy < ROWS + 3) & (gx >= i * STEP) & (gx < (i + 1) * STEP); tooth = np.abs(((gx - i * STEP) / STEP * 9) % 1 - .5) * 2; col[m] *= ((1 - .12 * ss(.84, 1, tooth)) * (1 - .4 * ss(.45, 1, gy / ROWS)))[m][:, None]
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055)
def save(name, a, size, q):
    k = SIZE // size; a = a.reshape(size, k, size, k, 3).mean((1, 3)) if k > 1 else a; im = bpy.data.images.new(name, size, size); im.pixels.foreach_set(np.dstack([np.clip(a, 0, 1), np.ones(a.shape[:2])]).astype(np.float32).ravel()); im.file_format = 'JPEG'; im.filepath_raw = os.path.abspath(f'{out}/{name}.jpg'); im.save(quality=q)
save('Head_colour', srgb(np.clip(col, 0, 1)), 1024, 91); save('Head_normal', nor, 1024, 86); save('Head_orm', np.dstack([ao, np.clip(rgh, .02, 1), mark]), 1024, 88)
json.dump(dict(yaw=math.degrees(cam.yaw), roll=math.degrees(cam.roll), u=cam.u, v=cam.v, dist=DIST, S=S, Y0=Y0), open(f'{out}/camera.json', 'w')); print('painted')
