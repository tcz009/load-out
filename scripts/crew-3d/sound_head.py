"""The sound man: head, hair, beard and clothes sculpted new from their drawing. Of the body it starts from (a copy of Colin's)
only the skeleton, the forearms and the hands are left.
blender -b --factory-startup -P sound_head.py -- BUILD_DIR OUT_DIR   (after build.py, before far.py and pack.py)

The way of working is the medic's (medic_head.py): a head written as one smooth formula, landmarks read from the drawing in its own
dots and turned back on to it through its camera, light from the formula, paint by place. New here: the beard is a thickness laid on
the same solid, the moustache and brows are pieces of their own so their edges stay crisp, the hair is combed up from the hairline to
a bun, and T-shirt, shorts, calves and shoes are formulas too, meshed and then thinned.

Units of the head: one dot of the drawing (S metres). x to their left, h up from the eye line, z to the front. Clothes are in metres."""
import bpy, sys, os, json, math, shutil, numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
sys.dont_write_bytecode = True
src, out = sys.argv[sys.argv.index('--') + 1:][:2]; os.makedirs(out, exist_ok=True)
S, Y0, Z0 = .000818, 1.534, -.035 # metres to a dot, height of the eye line, middle of the head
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
CH = -276. # the bottom of the beard, before its hair is laid on
WIDE = [[-272, 34], [-262, 58], [-246, 84], [-228, 106], [-205, 125], [-175, 140], [-142, 147], [-100, 148.5], [-50, 151], [0, 151], [50, 149], [100, 145], [143, 134], [175, 112], [205, 70], [222, 0]]
FRONT = [[-272, 92], [-252, 116], [-228, 131], [-205, 141], [-175, 148], [-142, 150], [-100, 151], [-50, 151], [0, 148], [50, 149], [100, 142], [143, 122], [175, 92], [205, 45], [222, -20]]
BACK = [[-272, 62], [-252, 48], [-228, 32], [-205, 14], [-175, -14], [-142, -50], [-100, -98], [-50, -136], [0, -154], [50, -158], [100, -152], [143, -134], [175, -106], [205, -62], [222, -20]]
w2 = soft([[CH, 0]] + [[h, w * w] for h, w in WIDE], 4); HS = np.arange(-272, 222, 2.); FB = [np.interp(HS, *np.array(t, float).T) for t in (FRONT, BACK)]; mz = soft([[CH, 78]] + list(zip(HS, (FB[0] + FB[1]) / 2)), 5); d2 = soft([[CH, 0]] + list(zip(HS, ((FB[0] - FB[1]) / 2) ** 2)), 5); full = soft([[-272, 2.0], [-200, 2.15], [-120, 2.3], [-60, 2.35], [0, 2.3], [80, 2.2], [160, 2.0]], 20)
def egg(x, h, z):
    w = np.sqrt(np.maximum(w2(h), 1)); m = mz(h); d = np.sqrt(np.maximum(d2(h), 1)); n = full(h); k = ((np.abs(x) / w) ** n + (np.abs(z - m) / d) ** n) ** (1 / n); return (k - 1) * np.minimum(w, d) + np.maximum(0, CH - h) + np.maximum(0, h - 222)
def neck(x, h, z): t = ss(-190, -330, h); return (np.hypot(x / (122 + 18 * t), (z + 30 + 18 * t) / (108 + 16 * t)) - 1) * (100 + 10 * t)
def blob(x, h, z, c, r): q = [np.abs(x) - c[0] if c[0] else x, h - c[1], z - c[2]]; k0 = np.sqrt(sum((a / b) ** 2 for a, b in zip(q, r))); k1 = np.sqrt(sum((a / b ** 2) ** 2 for a, b in zip(q, r))); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
LINE = LIPS = EYE = None # filled in from the drawing below
FUR = None # how far inside the hair of the beard a place is, by its flat place on the head
nose = lambda ax, h: (9.5 + 18 * ss(10, -58, h)) * G(ax, 0, 13.5 + 5.5 * ss(0, -60, h)) * ss(-88, -62, h) * ss(52, 8, h) # the bridge; ball and wings are parts of their own in solid()
ZC, HC = -20., -70.
def flatxy(x, h, z): return 160 * np.arctan2(x, z - ZC), 160 * np.arcsinh((h - HC) / np.maximum(np.hypot(x, z - ZC), 1))
def swell(x, h, z):
    """What the skin gives over the plain egg."""
    ax = np.abs(x); d = 6 * G(ax, 84, 36) * G(h, -62, 30) - 3.5 * G(ax, 108, 30) * G(h, 30, 26) + 2.2 * G(ax, 62, 50) * G(h, 54, 22) + nose(ax, h)
    if EYE is not None:
        r2 = ((ax - EYE[0]) / 41) ** 2 + ((h - EYE[1] - 2) / 35.5) ** 2; d = d - 5.5 * np.exp(-(r2 / 1.75) ** 2) + 12.0 * ((np.sqrt((1 - r2) ** 2 + .012) + 1 - r2) / 2) ** .85 # the ball under its lids, in a shallow hollow
        d = d + 2.6 * np.exp(-((ax - EYE[0]) / 40) ** 4) * ss(-.6, 1.6, h - LIDLINE(ax)) * ss(1.02, .9, np.sqrt(r2)) # the heavy upper lid stands over the white
    if LINE is not None:
        half, up, dn = LIPS; u = ax / half; env = np.clip(1 - u ** 2, 0, 1); g = h - LINE(ax); b = np.maximum(-g, 0)
        d = d + env * np.where(g > 0, 4.6 * np.exp(-((g - 7) / 8.5) ** 2), 8.0 * np.exp(-((b - 9) / 10) ** 2)) * ss(-.5, 5, np.abs(g)) - 1.5 * np.exp(-(g / 3) ** 2) * ss(1.15, .7, u) - 1.6 * np.exp(-((ax - half - 4) / 7) ** 2 - ((h - LINE(half) - 1) / 8) ** 2)
    return d * ss(0, 60, z)
def fur(x, h, z):
    if FUR is None: return 0.
    X, V = flatxy(x, h, z); fx, fy = np.clip((X - FUR[0]) / FUR[2], 0, FUR[3].shape[1] - 1.001), np.clip((V - FUR[1]) / FUR[2], 0, FUR[3].shape[0] - 1.001); i, j = fx.astype(int), fy.astype(int); u, v = fx - i, fy - j; T = FUR[3]; return (T[j, i] * (1 - u) + T[j, i + 1] * u) * (1 - v) + (T[j + 1, i] * (1 - u) + T[j + 1, i + 1] * u) * v
def nosed(x, h, z): return smin(blob(x, h, z, (0, -57, 177), (27, 27, 31)), blob(x, h, z, (28.5, -63, 161), (14.2, 16.5, 22)), 7)
def solid(p, nose_=True):
    x, h, z = np.moveaxis(np.asarray(p, float), -1, 0); db = fur(x, h, z); d = egg(x, h, z) - swell(x, h, z) - 9.5 * ss(-1, 15, db) * ss(-60, -25, z)
    if nose_: d = smin(d, nosed(x, h, z), 4.5)
    return smin(d, np.maximum(neck(x, h, z), h + 60), 14)
def grad(f, p, e=.6): return unit(np.stack([f(p + np.eye(3)[k] * e) - f(p - np.eye(3)[k] * e) for k in range(3)], -1))
def root(f, o, d, far=330, n=140):
    """Where a line from inside leaves the solid."""
    t = np.linspace(0, far, n); v = np.stack([f(o + d * a) for a in t]); last = n - 1 - np.argmax(v[::-1] < 0, 0); lo = t[last]; hi = t[np.minimum(last + 1, n - 1)]
    for _ in range(26): m = (lo + hi) / 2; i = f(o + d * m[..., None]) < 0; lo = np.where(i, m, lo); hi = np.where(i, hi, m)
    return o + d * ((lo + hi) / 2)[..., None]
def face(x, h, f=None): x, h = np.broadcast_arrays(np.asarray(x, float), np.asarray(h, float)); return root(f or solid, np.stack([x, h, x * 0 - 30], -1), np.array([0, 0, 1.]), 280)

# ---- the drawing: landmarks in its dots, and the camera it was seen with ------------------------------------------------------------
eg = lambda *a: np.array(a, float) / 5 + [780, 330]; mg = lambda *a: np.array(a, float) / 4 + [740, 430]; dg = lambda *a: np.array(a, float)
D = dict(white=[eg([222, 497], [262, 474], [310, 459], [360, 450], [420, 445], [480, 447], [530, 453], [570, 462], [588, 474], [590, 494], [570, 528], [530, 555], [480, 573], [420, 580], [360, 578], [310, 563], [265, 537]),
                eg([1212, 495], [1176, 475], [1140, 461], [1090, 451], [1040, 444], [980, 444], [930, 451], [892, 462], [874, 476], [872, 498], [890, 533], [925, 560], [970, 577], [1020, 583], [1075, 580], [1120, 567], [1165, 543])],
         iris=eg([437, 476], [997, 476]),
         brow=[eg([640, 150], [530, 153], [430, 163], [330, 175], [245, 210], [185, 258], [137, 350]), eg([852, 150], [920, 153], [1010, 163], [1110, 175], [1195, 210], [1250, 260], [1293, 348])],
         mouth=mg([505, 438], [560, 450], [640, 463], [720, 470], [780, 471], [860, 464], [940, 449], [1000, 437]),
         mid=mg([765, 345], [763, 390], [756, 560], [752, 1110]), top=mg([600, 440], [660, 432], [700, 425], [735, 422], [768, 425], [800, 422], [840, 428], [900, 438]), low=mg([560, 492], [600, 512], [650, 530], [700, 541], [770, 547], [850, 540], [900, 522], [945, 495]))
FACE = [np.vstack([dg([926, 289], [913, 285], [886, 282], [843, 283], [823, 292], [807, 303], [797, 317], [794, 345], [787, 383], [779, 417], [775, 467], [775, 500]), dg([779, 514], [789, 524], [805, 536], [822, 546], [833, 549], [841, 535], [852, 521], [870, 511], [890, 507], [915, 512], [932, 517])]), # bare skin of the face: forehead, down the sideburn, along the beard, over the moustache
        np.vstack([dg([926, 289], [940, 284], [966, 281], [993, 281], [1010, 287], [1025, 302], [1033, 320], [1039, 347], [1044, 383], [1050, 417], [1056, 453], [1057, 493]), dg([1054, 508], [1045, 521], [1030, 535], [1018, 545], [1012, 541], [1008, 530], [1001, 520], [988, 512], [972, 508], [950, 510], [932, 517])])]
CHIN = [dg([932, 532], [924, 535], [900, 538], [875, 538], [865, 542], [860, 550], [860, 560], [865, 572], [875, 585], [890, 594], [899, 590], [903, 580], [903, 571], [929, 570]), dg([932, 532], [940, 535], [960, 538], [981, 538], [990, 542], [992, 550], [991, 560], [987, 572], [980, 584], [971, 594], [962, 590], [957, 580], [955, 571], [929, 570])] # bare skin round the mouth
MOU = [mg([766, 390], [700, 380], [600, 372], [520, 383], [445, 455], [425, 535], [440, 615], [480, 690]), mg([772, 390], [840, 378], [930, 371], [1010, 384], [1066, 460], [1076, 540], [1060, 620], [1020, 690])] # the moustache's middle line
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
    for a, b, w in ((D['white'][0], D['white'][1], .6), ([D['iris'][0]], [D['iris'][1]], .6), (D['brow'][0], D['brow'][1], .5), (D['mouth'][:1], D['mouth'][-1:], .7)):
        A, B = c.back(a), c.back(b); r += [w * (A[:, 0] + B[:, 0]), w * (A[:, 1] - B[:, 1])]
    r.append(c.back(np.array(D['mid']))[:, 0]); r.append([4 * (np.mean([c.back(D['white'][k])[:, 1].mean() for k in (0, 1)]))]); return np.concatenate(r)
q = np.array([math.radians(-6), 0., 905., 424.])
for _ in range(8): # which way the head is turned is found as well
    r = off(q); e = np.array([1e-3, 1e-3, .1, .1]); Jm = np.stack([(off(q + np.eye(4)[k] * e[k]) - r) / e[k] for k in range(4)], 1); q -= np.linalg.lstsq(Jm, r, rcond=None)[0]; q[0] = np.clip(q[0], -.21, .21)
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
IRIS = both([D['iris'][0]], [D['iris'][1]])[0]; BROW = curve(both(*D['brow']), 40); IRIS_R = 18.0
LASH = curve(np.vstack([white[:1] + [3.6, -.4], UP[4:33:4] + np.stack([np.zeros(8), np.linspace(3.2, 2.4, 8)], 1), white[9:10] + [-.4, 3.2]]), 48); LID_ = UP[np.argsort(UP[:, 0])]; LIDLINE = lambda ax: np.interp(ax, LID_[:, 0], LID_[:, 1])
m_ = cam.back(D['mouth']); l_, r_ = m_[m_[:, 0] < 0], m_[m_[:, 0] >= 0]; HALF = (m_[-1, 0] - m_[0, 0]) / 2; ax_ = np.abs(m_[:, 0]) * HALF / np.where(m_[:, 0] < 0, -m_[0, 0], m_[-1, 0]); A_ = np.stack([ax_ ** 0, (ax_ / HALF) ** 2, (ax_ / HALF) ** 4], 1); cf = np.linalg.lstsq(A_, m_[:, 1], rcond=None)[0]
line_ = lambda x: (lambda u: cf[0] + cf[1] * u ** 2 + cf[2] * u ** 4)(np.minimum(np.abs(x) / HALF, 1.25))
def lip(pts, sgn): p = cam.back(pts); x, g = np.abs(p[:, 0]), sgn * (p[:, 1] - line_(p[:, 0])); o = np.argsort(x); return x[o], g[o]
def lipfit(pts, sgn, pw): x, g = lip(pts, sgn); u = np.clip(x / (HALF * .93), 0, 1); b = (1 - u ** pw); k = (b @ g) / (b @ b); return k
UPK, DNK = lipfit(D['top'], 1, 2.0), lipfit(D['low'], -1, 2.6)
up_ = lambda x: np.maximum(UPK * (1 - np.clip(np.abs(x) / (HALF * .93), 0, 1) ** 2.0) - 2.6 * G(x, 0, 6), 0); dn_ = lambda x: np.maximum(DNK * (1 - np.clip(np.abs(x) / (HALF * .93), 0, 1) ** 2.6), 0)
eye_mid = (white.max(0) + white.min(0)) / 2; eye_half = (white.max(0) - white.min(0)) / 2
LINE, LIPS, EYE = line_, (HALF, lambda x: np.maximum(up_(x), 4), lambda x: np.maximum(dn_(x), 5)), eye_mid
print('eye', eye_mid.round(1), 'half', eye_half.round(1), 'iris', IRIS.round(1), 'mouth half', round(HALF, 1), 'line', cf.round(1), 'lips', round(UPK, 1), round(DNK, 1))
# the hair's edge, flat on the head
def flat(p): return np.stack(flatxy(*np.moveaxis(np.asarray(p, float), -1, 0)), -1)
def flatline(a, b, n=70): p = both(curve(a, n), curve(b, n)); p[[0, -1], 0] = 0; return flat(face(p[:, 0], p[:, 1]))
def rimmed(x, h, c):
    """Distance to a closed line, less than 0 inside."""
    x, h = np.asarray(x, float), np.asarray(h, float); d = np.full(x.shape, 1e9); ins = np.zeros(x.shape, bool)
    for (ax, ay), (bx, by) in zip(c, np.roll(c, -1, 0)): t = np.clip(((x - ax) * (bx - ax) + (h - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 + 1e-9), 0, 1); d = np.minimum(d, np.hypot(x - ax - t * (bx - ax), h - ay - t * (by - ay))); ins ^= ((ay > h) != (by > h)) & (x < (bx - ax) * (h - ay) / (by - ay + 1e-12) + ax)
    return np.where(ins, -d, d)
FACEF, CHINF = flatline(*FACE), flatline(*CHIN); loop = lambda p: np.vstack([p, p[-2:0:-1] * [-1, 1]])
gX, gV = np.meshgrid(np.arange(-520, 521, 2.), np.arange(-420, 260, 2.)); DF, DC = rimmed(np.abs(gX), gV, loop(FACEF)), rimmed(np.abs(gX), gV, loop(CHINF)); kf = np.cosh(gV / 160); DF, DC = DF / kf, DC / kf
BACKX = 246.; bare = np.minimum(np.minimum(DF, DC), (BACKX - np.abs(gX)) / kf); FURF = (-520., -420., 2., bare) # in dots; more than 0 is beard, sideburn or hair
FUR = FURF; print('hair laid on the head')

# ---- skin: a fresh mesh on the solid -----------------------------------------------------------------------------------------------
PHI0 = math.radians(-60); V0 = 160 * math.asinh(math.tan(PHI0)) # below the chin the lines start further and further down the neck
def rays(X, V):
    X, V = np.asarray(X, float), np.asarray(V, float); phi = np.where(V > V0, np.arctan(np.sinh(V / 160)), PHI0); a = X / 160; low = np.maximum(0, V0 - V); lay = PHI0 + math.radians(45) * ss(60, 125, low) * ss(2.1, 1.1, np.abs(a)); phi = np.where(low > 0, lay, phi); o = np.stack([X * 0, HC - low + 98 * (np.tan(PHI0) - np.tan(lay)), X * 0 + ZC], -1); return o, np.stack([np.sin(a) * np.cos(phi), np.sin(phi), np.cos(a) * np.cos(phi)], -1)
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
for h_, n_ in ((-34, 6), (-41, 8), (-48, 9), (-54, 10), (-60, 10), (-66, 10), (-72, 10), (-78, 10), (-84, 9), (-90, 7)): a = np.linspace(0, 52, n_); fixed.append(param(a, a * 0 + h_)) # the nose
for c_, o_ in ((FACEF, (-3., 4., 12.)), (CHINF, (3., ))): # along the edge of the beard
    for k in o_:
        d = unit(np.gradient(c_, axis=0)); nn = np.stack([d[:, 1], -d[:, 0]], 1); s_ = np.sign(rimmed(c_[35:36, 0] + nn[35, 0] * 2, c_[35:36, 1] + nn[35, 1] * 2, loop(c_)))[0]; r = c_ + nn * s_ * k; m = np.r_[0, np.cumsum(np.hypot(*np.diff(r, axis=0).T))]; n_ = int(m[-1] / 9); r = np.stack([np.interp(np.linspace(0, m[-1], n_), m, r[:, j]) for j in (0, 1)], 1); fixed.append(r[(r[:, 0] >= 0) & (r[:, 1] < 60)])
for k in (.55, .85, 1.05, 1.3): t = np.linspace(0, 2 * np.pi, 18, False); q = np.stack([32 + 14 * np.cos(t), -63 + 17 * np.sin(t)], 1); q = (q - [32, -63]) * k + [32, -63]; fixed.append(param(q[:, 0], q[:, 1])) # and the wings of the nose
mid = np.array([eye_mid[0], eye_mid[1] + 2])
for k in (.50, .64, .79, .92, 1.03, 1.14): t = np.linspace(0, 2 * np.pi, 34, False); q = mid + np.stack([41 * np.cos(t), 35.5 * np.sin(t)], 1) * k; fixed.append(param(q[:, 0], q[:, 1])) # round the ball of the eye
fixed = np.vstack(fixed); fixed[np.abs(fixed[:, 0]) < .8, 0] = 0; keep = []
for p in fixed:
    if p[0] >= 0 and (not keep or np.min(np.hypot(*(np.array(keep) - p).T)) > 2.6) and np.min(np.hypot(*(lipline - p).T)) > 1.6: keep.append(p)
def spacing(X, V): d = np.min(np.hypot(X[:, None] - np.array(keep)[None, ::4, 0], V[:, None] - np.array(keep)[None, ::4, 1]), axis=1); vn = 160 * math.asinh((-64 - HC) / (185 - ZC)); near = ss(1.35, .75, np.hypot(X / 50, (V - vn) / 38)); return np.clip(8 + d * .14, 8.8, 14.5) * (1 - .36 * near) + 11 * ss(190, 250, X) + 18 * ss(280, 340, X) + 20 * ss(110, 150, V) + 5 * ss(V0 - 110, V0 - 160, V)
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
    d = half_[:, None] - np.vstack([half_, half_ * [-1, 1]])[None]; r = np.hypot(d[..., 0], d[..., 1]) + 1e-6; s = np.clip(spacing(*half_.T), 4.2, 40)[:, None] * 1.15; f = np.where((r < s) & (r > 1e-3), (s - r) / r * .12, 0)[..., None]; step = (d * f).sum(1); fix = ~moving | (half_[:, 1] <= VB + 1) | (half_[:, 1] >= VTOP - 1) | (half_[:, 0] >= XB - 1); step[fix] = 0; step[half_[:, 0] == 0, 0] = 0; half_ = half_ + step; half_[:, 0] = np.maximum(half_[:, 0], 0)
on0 = half_[:, 0] < 1e-6; Q = np.vstack([half_, half_[~on0] * [-1, 1]]); nl = len(lipline); li = np.arange(len(keep), len(keep) + nl); mir = np.full(n, -1); mir[~on0] = n + np.arange((~on0).sum()); chain = [int(mir[i]) for i in li[:0:-1]] + [int(i) for i in li]
co, _, fc, ov, _, _ = delaunay_2d_cdt([Vector(p) for p in Q], [(a, b) for a, b in zip(chain, chain[1:])], [], 0, 1e-4)
Q = np.array([c[:] for c in co]); order = {j: i for i, k in enumerate(ov) for j in k}; chain = [order[i] for i in chain]; F = np.array(fc)
a, b, c = Q[F[:, 0]], Q[F[:, 1]], Q[F[:, 2]]; area = np.cross(b - a, c - a); F = F[np.abs(area) > 1e-3]; area = area[np.abs(area) > 1e-3]; F[area < 0] = F[area < 0][:, ::-1]
lx, lv = Q[chain].T; mid = Q[F].mean(1); under = (np.abs(mid[:, 0]) < lx[-1]) & (mid[:, 1] < np.interp(mid[:, 0], lx, lv)); dup = {i: len(Q) + k for k, i in enumerate(chain[1:-1])}; F = np.array([[dup.get(int(i), i) if u else i for i in f] for f, u in zip(F, under)]); Q = np.vstack([Q, Q[chain[1:-1]]]); lowlip = np.zeros(len(Q), bool); lowlip[-len(dup):] = True
SK = root(solid, *rays(*Q.T)); below = lowlip | ((np.abs(Q[:, 0]) < lx[-1] + 400) & (Q[:, 1] < np.interp(Q[:, 0], lx, lv)) & ~np.isin(np.arange(len(Q)), chain)); SN = grad(solid, SK)
g = SK[:, 1] - LINE(SK[:, 0]); i = np.nonzero((np.abs(g) < 5) & (np.abs(SK[:, 0]) < HALF) & (SK[:, 2] > 0))[0]; up_i = ~below[i]; t = ss(HALF, HALF * .85, np.abs(SK[i, 0]))[:, None]; q = face(SK[i, 0], LINE(SK[i, 0]) + np.where(up_i, 1, -1) * np.maximum(np.abs(g[i]), 5)); SN[i] = unit(SN[i] * (1 - t) + grad(solid, q) * t) # near the line each lip is lit as its own roundness, not as the crease between
t = .5 * ss(20, 70, SK[:, 2]) * (np.abs(fur(*SK.T)) > -1); SN[:, 1] = np.where(SN[:, 1] < 0, SN[:, 1] * (1 - t), SN[:, 1]); SN = unit(SN) # what faces the ground is lit as if it tipped less
print('skin', len(Q), 'points', len(F), 'triangles')
rimloop = chain + [dup[i] for i in chain[-2:0:-1]] # along the top lip to their left, back along the bottom one

# ---- everything is gathered here: points, light, picture place, head share
mesh = dict(P=[], N=[], F=[], UV=[], n=0); extra = dict(P=[], UV=[], F=[], K=[]); KEYS = ('blink', 'blinkArc', 'smile', 'jawOpen', 'mouthNarrow', 'browUp', 'browDown', 'eyeWide')
def add(P, N, F, UV): a = mesh['n']; mesh['P'].append(np.asarray(P, float)); mesh['N'].append(np.asarray(N, float)); mesh['F'].append(np.asarray(F, int) + a); mesh['UV'].append(np.asarray(UV, float)[np.asarray(F, int)] if np.ndim(UV) == 2 else UV); mesh['n'] += len(P); return a
SIZE = 1024; ROWS = 44; CELLS = ['lid', 'lidedge', 'lash', 'lip', 'mouth', 'throat', 'teeth', 'tongue', 'black', 'tee', 'white']; STEP = SIZE // len(CELLS); cell = lambda k: ((CELLS.index(k) + .5) * STEP / SIZE, ROWS * .5 / SIZE)
sq = lambda X: np.sign(X) * (np.minimum(np.abs(X), 150) + np.maximum(np.abs(X) - 150, 0) * .3); SU = 836 / (2 * sq(np.array(XB))); UF = lambda X, V: np.stack([(8 + (sq(X) + sq(np.array(XB))) * SU) / SIZE, (ROWS + 10 + (V - VB) * min(SU, 950 / (VTOP - VB))) / SIZE], -1)
_a = SK[F]; F = F[~(((_a[..., 1] > 172) & (_a[..., 2] < 50)).all(1) | ((_a[..., 1] > -60) & (_a[..., 2] < -80)).all(1))] # nothing where the hair lies over it
SKIN0 = add(SK, SN, F, UF(*Q.T)); nskin = len(SK)

# ---- ears: a rounded shell with a rolled rim and a hollow. Their left one is under the headphones, so only the right one is made
def ear(s):
    R, T = 9, 22; th = np.linspace(0, 2 * np.pi, T, False); outw, back = unit(np.array([.80, .02, -.60])), None; upv = unit(np.array([-.10, 1, -.10])); nrm = unit(np.cross(outw, upv)); nrm = nrm if nrm[2] > 0 else -nrm; outw = unit(np.cross(upv, nrm)); outw = outw if outw[0] > 0 else -outw; c = np.array([152., -52, -14]) + outw * 26; rows, uv = [], []
    def edge(t): k = np.sin(t); return (35 + 5 * k) * np.cos(t) * (1 - .38 * float(ss(0, .8, -k)) * float(ss(0, .6, -np.cos(t)))), (54 + 1 * k) * np.sin(t)
    for j in range(R):
        rho = [0, .22, .42, .58, .70, .80, .90, .975, 1.0][j]; r = []
        for t in th:
            a, b = edge(t); inn = 1 - .5 * (np.cos(t) < 0) * abs(np.cos(t)); q = c + outw * a * rho + upv * b * rho; low_ = b < -30
            hol = -11 * (1 - .85 * float(ss(.25, .8, -np.cos(t) * rho))) * np.exp(-((rho * np.cos(t) * 35 + 3) / 15) ** 2 - ((rho * np.sin(t) * 54 + 4) / 24) ** 2); rim = 7.5 * math.exp(-((rho - .82) / .13) ** 2) * (.45 + .55 * float(ss(-1.0, -.45, np.sin(t)))) - 4.5 * math.exp(-((rho - .60) / .11) ** 2) * float(ss(-.7, .2, np.sin(t))); r.append(q + nrm * (4 + rim + hol - (9 * max(0, rho - .9) / .1 if rho > .9 else 0)))
        rows.append([p - nrm * 19 * rho ** 1.6 * float(ss(-.35, 1, -np.cos(t))) for p, t in zip(r, th)])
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
EAR = [ear(-1)]; EAR0 = [add(*e[:4]) for e in EAR]

# ---- hair: combed from the hairline up and back to the bun
hw2 = soft([[h, w * w] for h, w in ([-150, 90], [-120, 116], [-90, 138], [-50, 158], [0, 167], [30, 169], [60, 168], [100, 163], [138, 150], [175, 126], [202, 96], [218, 66], [232, 0])], 4); hw = lambda h: np.sqrt(np.maximum(hw2(h), 1)); HF = [[-150, 20], [-60, 150], [0, 156], [60, 158], [100, 154], [138, 139], [175, 108], [202, 66], [218, 25], [232, -45]]; HB = [[-150, -108], [-120, -132], [-90, -150], [-50, -166], [0, -178], [60, -182], [100, -175], [138, -160], [175, -132], [202, -104], [218, -82], [232, -45]]; hs = np.arange(-150, 233, 1.); fb = [np.interp(hs, *np.array(t, float).T) for t in (HF, HB)]; hm = soft(list(zip(hs, (fb[0] + fb[1]) / 2)), 6); hd2 = soft(list(zip(hs, ((fb[0] - fb[1]) / 2) ** 2)), 4)
def cap(p): x, h, z = np.moveaxis(np.asarray(p, float), -1, 0); w = np.maximum(hw(h), 1) + 36 * G(h, 40, 75) * ss(20, -80, x) * ss(225, 180, h); m = hm(h); d = np.sqrt(np.maximum(hd2(h), 1)); k = ((np.abs(x) / w) ** 2.1 + (np.abs(z - m) / d) ** 2.1) ** (1 / 2.1); return (k - 1) * np.minimum(w, d) + np.maximum(0, h - 232)
HO = np.array([0, 30., -30]); TD = unit(np.array([-13., 193., -42.])) # the tie, seen from inside the head
HAIRUV = (858, ROWS + 236, 158, 330); FURUV = (858, ROWS + 580, 158, 190); lockwave = lambda a, k: .55 * np.sin(a * 41 + k) + .3 * np.sin(a * 67 + 2.1 * k + 1) + .25 * np.sin(a * 23 + 3 * k)
top_ = FACEF[:np.argmax(FACEF[:, 1] < flat(np.array([[141., 8, 40]]))[0, 1])]; inv = lambda q: root(solid, *rays(*np.asarray(q, float).T)) # from the peak down the temple
edge3 = np.vstack([inv(top_[::3] * [1, 1]), [[157, -2, 14], [161, 8, -6], [160, 2, -30], [155, -28, -48], [146, -66, -68], [126, -104, -92], [88, -124, -122], [44, -132, -140], [0, -134, -146]]])
EDGE = curve(edge3, 35); EDGE[0, 0] = EDGE[-1, 0] = 0; full_ = np.vstack([EDGE, EDGE[-2:0:-1] * [-1, 1, 1]]); NA = len(full_); BT = np.r_[0, .035, .09, np.linspace(.18, 1, 11)]; NB = len(BT)
d0 = unit(full_ - HO); om = np.arccos(np.clip(d0 @ TD, -1, 1)); stop = om - math.radians(9); rows = []
for b in BT: # each strand is the shortest way over the head from its own place on the hairline to the tie
    a = stop * b; d = unit(d0 * np.sin(om - a)[:, None] + TD * np.sin(a)[:, None]); rc = np.linalg.norm(root(cap, np.broadcast_to(HO, d.shape).copy(), d, 330) - HO, axis=1); rs = np.linalg.norm(root(solid, np.broadcast_to(HO, d.shape).copy(), d, 330) - HO, axis=1); k = ss(0, 1, b / (.42 + .40 * G(full_[:, 1], 5, 45) * ss(-90, -30, full_[:, 2]))); aa = np.r_[np.linspace(0, 1, len(EDGE)), np.linspace(1, 0, len(EDGE))[1:-1]]
    r = np.maximum(rs + 1.2 + 2.3 * k, (rs + 2.2) * (1 - k) + rc * k) if b > 0 else rs - 12; r = r + (1.9 * lockwave(aa * 1.6, 1.) * ss(.03, .25, b) * ss(1, .85, b) if b > 0 else 0) - 9 * ss(.93, 1, b); rows.append(HO + d * r[:, None])
P = np.array(rows).transpose(1, 0, 2); Pw = np.concatenate([P[-2:], P, P[:2]]); N = unit(np.cross(np.gradient(Pw, axis=0), np.gradient(Pw, axis=1)))[2:-2]; flip = (N[:, 4:] * unit(P[:, 4:] - HO)).sum() < 0; N = -N if flip else N; N[:, 0] = N[:, 1] = N[:, 2] = unit(N[:, 2] * .3 + N[:, 3]); f = []
def tri4(*q): q = q[::-1] if flip else q; return [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
def hairuv(a, b, box=HAIRUV): ux, uy, uw, uh = box; return np.stack(np.broadcast_arrays((ux + 5 + (uw - 10) * a) / SIZE, (uy + 5 + (uh - 10) * b) / SIZE), -1)
aa = np.r_[np.linspace(0, 1, len(EDGE)), np.linspace(1, 0, len(EDGE))[1:-1]]; fold_ = lambda a: 1 - np.abs(1 - 2 * a) # the comb's picture is used four times round the head, turned over each time
for i in range(NA):
    for j in range(NB - 1): a, b = i, (i + 1) % NA; f += tri4(a * NB + j, b * NB + j, b * NB + j + 1, a * NB + j + 1)
add(P.reshape(-1, 3), N.reshape(-1, 3), f, hairuv(fold_(aa)[:, None], BT[None] * .80).reshape(-1, 2)); CAPP = P
# the bun: strands fan up from the tie and turn in on top
BC, BU_ = np.array([-20., 268, -80]), unit(np.array([-.10, 1., -.12])); BX = np.array([1., 0, 0]); BZ = np.cross(BX, BU_); NL, NM = 28, 10; P, N, U = [], [], []
def bun(th, ph): # th from the tie (0) to the top (pi)
    k = np.sin(th) ** .86; w = 1 + .035 * lockwave(1 - np.abs(1 - ph / np.pi) * 1. + .2, 2.) * np.sin(th); return BC + (BX * np.cos(ph) * 92 + BZ * np.sin(ph) * 80) * k * w - BU_ * 68 * np.cos(th) * (1 + .10 * np.cos(ph - .6) * k)
for i in range(NL):
    ph = i / NL * 2 * np.pi
    for j in range(NM): th = .32 + (np.pi - .36) * j / (NM - 1); e = 1e-3; p = bun(th, ph); n = np.cross(bun(th + e, ph) - bun(th - e, ph), bun(th, ph + e) - bun(th, ph - e)); n = unit(n); n = n if n @ (p - BC) > 0 else -n; P.append(p); N.append(n); U.append(hairuv(float(fold_(np.array((ph / np.pi) % 1.))), .09 + .79 * j / (NM - 1)))
P, N = np.array(P), np.array(N); f = []; flip = False
for i in range(NL):
    for j in range(NM - 1): a, b = i, (i + 1) % NL; f += [(a * NM + j, b * NM + j, b * NM + j + 1), (a * NM + j, b * NM + j + 1, a * NM + j + 1)]
def outward(P, N, f): f = np.array(f); nn = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); return f[:, ::-1] if (nn * N[f[:, 0]]).sum(1).mean() < 0 else f
uv_ = np.array(U).reshape(-1, 2); add(P, N, outward(P, N, f), uv_)
def torus(c, axis, R, r, n, m, flat_=1.):
    """A round band: middle, the way it faces, size, thickness."""
    axis = unit(np.array(axis, float)); u = unit(np.cross(axis, [0.1, .2, 1.])); v = np.cross(axis, u); P, N, f = [], [], []
    for i in range(n):
        a = i / n * 2 * np.pi; o = u * math.cos(a) + v * math.sin(a)
        for j in range(m): b = j / m * 2 * np.pi; P.append(np.array(c) + o * (R + r * math.cos(b)) + axis * r * flat_ * math.sin(b)); N.append(o * math.cos(b) + axis * math.sin(b) / flat_); q = lambda i, j: (i % n) * m + j % m; f += [(q(i, j), q(i + 1, j), q(i + 1, j + 1)), (q(i, j), q(i + 1, j + 1), q(i, j + 1))]
    P, N = np.array(P), unit(np.array(N)); return P, N, outward(P, N, f)
P, N, f = torus([-13, 228, -71], [-.08, 1, -.16], 43, 8.5, 20, 6, .9); add(P, N, f, np.tile(cell('black'), (len(P), 1)))
def tube(path, rad, frame, sides, uv, wide=None, ends=True):
    """A lock: path, half width and thickness along it, `frame` the way its flat side faces."""
    n = len(path); D_ = unit(np.gradient(path, axis=0)); O = unit(frame - (frame * D_).sum(1, keepdims=True) * D_); X_ = np.cross(D_, O); th = np.linspace(0, 2 * np.pi, sides, False); w, t = rad; P = path[:, None] + X_[:, None] * (np.cos(th)[None, :, None] * w[:, None, None]) + O[:, None] * (np.sin(th)[None, :, None] * t[:, None, None]); N = unit(X_[:, None] * (np.cos(th)[None, :, None] / np.maximum(w, .3)[:, None, None]) + O[:, None] * (np.sin(th)[None, :, None] / np.maximum(t, .3)[:, None, None])); f = []
    for i in range(n - 1):
        for j in range(sides): a, b, c, d = i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j; f += [(a, b, c), (a, c, d)]
    f = np.array(f); q = P.reshape(-1, 3)[f]; nn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
    if (nn * N.reshape(-1, 3)[f[:, 0]]).sum(1).mean() < 0: f = f[:, ::-1]
    u0, u1, v0, v1 = uv; ux, uy, uw, uh = HAIRUV; s_ = np.abs(np.linspace(-1, 1, sides + 1)[:-1]); UV = np.stack(np.broadcast_arrays((ux + 5 + (uw - 10) * (u0 + (u1 - u0) * s_[None])) / SIZE, (uy + 5 + (uh - 10) * np.linspace(v0, v1, n)[:, None]) / SIZE), -1); return P.reshape(-1, 3), N.reshape(-1, 3), f, UV.reshape(-1, 2)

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
def piece(rings, uv, s, key=True):
    """A thick strip of hair standing on the face: brows and moustache. rings: slices along it, each from one edge over the top to the other."""
    R_ = np.array(rings); n, m = R_.shape[:2]; mv = shapes(R_.reshape(-1, 3), np.zeros(n * m)); ids = [ex(p, uv[i], **{k: v[i] for k, v in mv.items() if key or k != 'jawOpen'}) for i, p in enumerate(R_.reshape(-1, 3))]
    for i in range(n - 1):
        for j in range(m - 1): a = i * m + j; quad(ids[a], ids[a + m], ids[a + m + 1], ids[a + 1], s > 0)
base_ = lambda p: solid(p, False) # the face without its nose: the moustache goes in under it
def strip(line, half_w, thick, s, box, sink=2.2, M=7, flat0=0, tuft=0., along=None):
    """Along `line` (x outwards, h) on the face."""
    d = unit(np.gradient(line, axis=0)); d = unit(d * (1 - flat0) + np.array([1., 0]) * flat0) if np.ndim(flat0) else d; nn = np.stack([-d[:, 1], d[:, 0]], 1); n = len(line); rings, uv = [], []; v = np.linspace(-1, 1, M)
    for i in range(n):
        q = line[i] + nn[i] * (v * half_w[i])[:, None]; p = face(q[:, 0] * s, q[:, 1], base_); g = grad(base_, p); up = thick[i] * np.clip(1 - np.abs(v) ** 2.2, 0, 1) ** .75 * (1 + tuft * np.sin(v * 8.5 + 1.1 * math.sin(i * .9) + s)) - sink * np.abs(v) ** 6; rings.append(p + g * up[:, None]); uv += [hairuv((v_ + 1) / 2, i / (n - 1) if along is None else along[i], box) for v_ in v]
    piece(rings, uv, s)
BT = np.array([0, .018, .05, .10, .165, .24, .32, .40, .48, .56, .64, .72, .80, .87, .94, 1]); BL = curve(BROW, 1001)[np.round(BT * 1000).astype(int)] # close together at the inner end, so it is round
BW = np.interp(BT, [0, .018, .05, .10, .165, .28, .5, .75, .9, 1], [3.0, 6.2, 8.8, 10.5, 11.4, 12.2, 11.6, 9.2, 5.6, .8]); BH = np.interp(BT, [0, .018, .05, .10, .165, .24, .6, .9, 1], [-1., 1.0, 2.5, 3.6, 4.2, 4.4, 4.4, 2.4, -.4])
for s in (1, -1): strip(BL, BW, BH, s, (FURUV[0], FURUV[1], 74, FURUV[3]), tuft=.10, along=BT)
_g = unit(np.gradient(BL, axis=0)); _g = np.stack([-_g[:, 1], _g[:, 0]], 1); BROWRIM = np.vstack([BL + _g * BW[:, None], (BL - _g * BW[:, None])[::-1]]) # its outline on the face
MOUL = curve(both(*MOU), 18); MOUL[0, 0] = 0; t = np.linspace(0, 1, 18); MW, MT = np.interp(t, [0, .06, .2, .42, .58, .75, .9, 1], [13.5, 14.5, 16.0, 16.0, 14.5, 11.5, 7.0, 2.0]), np.interp(t, [0, .08, .28, .46, .62, .76, .88, 1], [7.6, 8.6, 9.8, 7.0, 3.3, .8, -1.4, -4.0]) # the two halves meet flat in the middle; the ends sink into the beard
for s in (1, -1): strip(MOUL, MW, MT, s, (FURUV[0] + 80, FURUV[1], 78, FURUV[3]), 3.0, 8, ss(.16, .02, t)[:, None], .08)
for th0, off_ in ((1.1, 3), (2.6, 4), (4.2, 3)): # loose hairs round the bun
    th = np.linspace(.5, 2.7, 12); p = np.array([bun(a, th0) for a in th]); thread(p + unit(p - BC) * (off_ * np.sin(np.linspace(.1, np.pi, 12)) ** .8)[:, None], .35)

# ---- the body: only the forearms and hands of the first person are kept, cut clean under the rolled cuff -------------------------------
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import openvdb
B = np.load(f'{src}/skin.npz'); nv = int(B['nv']); BP, BF, BU, BM, W0 = B['P'][:nv].astype(float), B['tri'], B['uvl'].astype(float), B['mat'], B['W'][:nv].astype(float); groups = list(B['groups']); gi = groups.index
metres = lambda p: np.asarray(p) * S + [0, Y0, Z0]
R = json.load(open(f'{src}/rig.json')); J = {k: np.array(v['at'], float) for k, v in R['bones'].items()}
body = dict(P=[], N=[], F=[], UV=[], W=[], K=[], D=[], n=0) # K: what it is made of; D: how deep inside an opening
def put(P, N, F, UV, W, kind, dark=0.): a = body['n']; body['P'].append(P); body['N'].append(N); body['F'].append(np.asarray(F, int) + a); body['UV'].append(np.asarray(UV, float)); body['W'].append(W); body['K'].append(np.full(len(P), kind)); body['D'].append(np.broadcast_to(np.asarray(dark, float), (len(P),))); body['n'] += len(P)
ARM, SHIRT, SHORTS, CALF, SHOE, SBAND, LBAND = range(7)
def pointlight(P, F): n = np.zeros_like(P); f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); [np.add.at(n, F[:, k], f) for k in range(3)]; return unit(n)
def onegroup(n, **k): w = np.zeros((n, len(groups))); [w.__setitem__((slice(None), gi(a.replace('_L', '.L').replace('_R', '.R'))), v) for a, v in k.items()]; return w
CUT = .078
for s, side in ((1, 'L'), (-1, 'R')):
    A, H_ = J[f'forearm.{side}'], J[f'hand.{side}']; d = unit(H_ - A); up_l = unit(J[f'upper_arm.{side}'] - A); dist = (BP - A) @ d - CUT; mine = (BP[BF].mean(1)[:, 0] * s > .33) & (BM == 0); P, Wn, F_, U_2, made = list(BP), list(W0), [], [], {}
    for f, uv in zip(BF[mine], BU[mine]): # cut straight across
        q = dist[f]
        if (q <= 0).all(): continue
        poly = []
        for k in range(3):
            i, j = f[k], f[(k + 1) % 3]
            if q[k] > 0: poly.append((i, uv[k]))
            if (q[k] > 0) != (q[(k + 1) % 3] > 0):
                t = q[k] / (q[k] - q[(k + 1) % 3]); key = (min(i, j), max(i, j))
                if key not in made: made[key] = len(P); P.append(BP[i] * (1 - t) + BP[j] * t); Wn.append(W0[i] * (1 - t) + W0[j] * t)
                poly.append((made[key], uv[k] * (1 - t) + uv[(k + 1) % 3] * t))
        for k in range(1, len(poly) - 1): F_.append([poly[0][0], poly[k][0], poly[k + 1][0]]); U_2.append([poly[0][1], poly[k][1], poly[k + 1][1]])
    P, Wn, F_, U_2 = np.array(P), np.array(Wn), np.array(F_), np.array(U_2); tt = (P - A) @ d; P = P - (P - A - tt[:, None] * d) * (.15 * ss(.21, CUT, tt))[:, None]; lab = np.arange(len(P))
    while True: # the largest whole piece only
        m = lab[F_].min(1); new_ = lab.copy(); [np.minimum.at(new_, F_[:, k], m) for k in range(3)]
        if (new_ == lab).all(): break
        lab = new_
    v, c = np.unique(lab[F_[:, 0]], return_counts=True); keep_ = lab[F_[:, 0]] == v[np.argmax(c)]; F_, U_2 = F_[keep_], U_2[keep_]; used, inv_ = np.unique(F_, return_inverse=True); P, Wn, F_ = P[used], Wn[used], inv_.reshape(-1, 3)
    nxt = {}; seen = {(a, b) for f in F_ for a, b in zip(f, np.roll(f, -1))}
    for a, b in seen:
        if (b, a) not in seen and abs((P[a] - A) @ d - CUT) < 1e-5 and abs((P[b] - A) @ d - CUT) < 1e-5: nxt[a] = b
    loops = []
    while nxt:
        a = next(iter(nxt)); l = [a]
        while l[-1] in nxt: l.append(nxt.pop(l[-1]))
        loops.append(l[:-1] if l[0] == l[-1] else l)
    lp = max(loops, key=len); c0 = P[lp].mean(0); o0 = P[lp] - c0; n0 = len(P); r0 = np.linalg.norm(o0, axis=1); print('arm', side, len(F_), 'triangles, edge', len(lp), 'points, thick', r0.mean().round(3), 'loops', [len(l) for l in loops])
    p2 = A + up_l * .15; ctl = A + d * .012; path = []; rows = [P[lp]]; ws = [Wn[lp]]; up_w = onegroup(len(lp), **{f'upper_arm_{side}': 1.}); fo_w = onegroup(len(lp), **{f'forearm_{side}': 1.})
    for q in (.13, .28, .43, .58, .73, .87, 1.): path.append((c0 * (1 - q) ** 2 + ctl * 2 * q * (1 - q) + p2 * q * q, q, float(ss(.02, .85, q)), unit((ctl - c0) * (1 - q) + (p2 - ctl) * q)))
    for k, (c, r, a, ax_) in enumerate(path):
        for _ in range(3): r0 = (np.roll(r0, 1) + 2 * r0 + np.roll(r0, -1)) / 4
        o = o0 - (o0 @ ax_)[:, None] * ax_; o = unit(o) * (r0[:, None] * (1 - r) + (.067 * r)); rows.append(c + o); ws.append(fo_w * (1 - a) + up_w * a)
    ext = np.vstack(rows[1:]); idx = lambda k, i: lp[i % len(lp)] if k == 0 else n0 + (k - 1) * len(lp) + i % len(lp); f = []
    for k in range(len(path)):
        for i in range(len(lp)): f += [(idx(k, i + 1), idx(k, i), idx(k + 1, i)), (idx(k, i + 1), idx(k + 1, i), idx(k + 1, i + 1))]
    P = np.vstack([P, ext]); Wn = np.vstack([Wn] + ws[1:]); plain = np.array([.985, .985]) * 1.; F_ = np.vstack([F_, f]); UVa = np.concatenate([U_2 * .5, np.tile(np.array([1000., 1000.]) / 1024, (len(f), 3, 1))]); put(P, pointlight(P, F_), F_, UVa, Wn, ARM)

# clothes: formulas in metres, meshed, thinned, and laid back on the formula
tab = lambda t: (lambda a: lambda y: [np.interp(y, a[:, 0], a[:, k]) for k in range(1, a.shape[1])])(np.array(sorted(t), float))
def smooth_tab(t, sm=.022): f = tab(t); g = np.linspace(0, 1.6, 801); v = np.stack(f(g)); k = np.exp(-(np.arange(-40, 41) * .002 / sm) ** 2 / 2); k /= k.sum(); v = np.stack([np.convolve(np.pad(r, 40, 'edge'), k, 'valid') for r in v]); return lambda y: [np.interp(y, g, r) for r in v]
TOR = smooth_tab([[.70, .258, .186, -.258], [.76, .270, .204, -.262], [.85, .273, .213, -.252], [.95, .266, .206, -.243], [1.05, .254, .186, -.243], [1.15, .246, .156, -.248], [1.22, .226, .124, -.238], [1.28, .186, .092, -.212], [1.33, .150, .070, -.186], [1.40, .128, .055, -.168]])
PEL = smooth_tab([[.50, .240, .135, -.225], [.56, .254, .148, -.246], [.64, .262, .162, -.262], [.70, .261, .172, -.262], [.78, .252, .180, -.252]])
NKY = np.polyfit([.078, -.040, -.158], [1.281, 1.345, 1.368], 2); neckline = lambda z: np.polyval(NKY, np.clip(z, -.2, .1)); smax = lambda a, b, k: -smin(-a, -b, k)
def section(x, y, z, T, n=2.5): w, a, b = T(y); m, d = (a + b) / 2, (a - b) / 2; return ((np.abs(x / w) ** n + np.abs((z - m) / d) ** n) ** (1 / n) - 1) * np.minimum(w, d)
SA, SU_, SV = np.array([.200, 1.226, -.088]), unit(np.array([.560, -.828, -.008])), unit(np.array([.828, .560, 0.])); SEND, HEM = .247, .742
def sleeve_at(x, y, z): q = np.stack([np.abs(x), y, z], -1) - SA; t = q @ SU_; return t, q @ SV, (q - (q @ SU_)[..., None] * SU_ - (q @ SV)[..., None] * SV)[..., 2]
def shirt(p, cups=True):
    x, y, z = np.moveaxis(np.asarray(p, float), -1, 0); ang = np.arctan2(x, z + .02); body_ = section(x, y, z, TOR) + .0028 * np.sin(ang * 6 + 28 * y + 1) * G(y, .79, .05) + .0018 * np.sin(ang * 11 - 40 * y) * G(y, .765, .03); yn = neckline(z)
    t, a, b = sleeve_at(x, y, z); e = np.minimum(t, 0); grow = 1 + .07 * ss(.1, SEND, t); sl = (np.sqrt((a / (.096 * grow)) ** 2 + (b / (.094 * grow)) ** 2 + (e / .096) ** 2) - 1) * .095 + .0022 * np.sin(t * 75 + a * 25) * G(t, .13, .05); sl = smax(sl, t - SEND - .0025, .003)
    d = smax(smin(smax(body_, (y - yn + .005 + .060 * ss(-.003, -.024, (np.hypot(x / .112, (z + .040) / .118) - 1) * .115)) * .86, .005), sl, .045), HEM - .0005 - y, .004)
    return d
LEGY = .371
def leg_at(x, y): t = np.clip((y - .373) / .23, 0, 1.3); return np.abs(x) - (.1485 - .014 * t), -.034 - .012 * t, .1215 + .002 * t, .140 + .014 * t
def shorts(p, cups=True):
    x, y, z = np.moveaxis(np.asarray(p, float), -1, 0); lx, lz, rx, rz = leg_at(x, y); leg = ((np.abs(lx / rx) ** 2.3 + np.abs((z - lz) / rz) ** 2.3) ** (1 / 2.3) - 1) * rx; crease = .0022 * np.sin(y * 60 + 9 * z + 30 * lx) * G(y, .56, .05) * ss(.05, .15, z); leg = smax(leg + crease, y - .66, .02); d = smin(smax(section(x, y, z, PEL), .552 - y, .03), leg, .030)
    q = np.stack([np.abs(x) - .262, y - .505, z + .030], -1); bx = np.abs(q) - np.array([.012, .082, .056]) + .010; box_ = np.linalg.norm(np.maximum(bx, 0), axis=-1) + np.minimum(bx.max(-1), 0) - .010; fl = np.abs(q - [0.004, .062, 0]) - np.array([.014, .024, .060]) + .008; flap = np.linalg.norm(np.maximum(fl, 0), axis=-1) + np.minimum(fl.max(-1), 0) - .008; d = smin(d, np.minimum(box_, flap), .006); d = smax(smax(d, LEGY - .0005 - y, .004), y - .766, .01)
    return d
FO, FV, FU = np.array([.173, 0, -.059]), unit(np.array([.171, 0, .985])), unit(np.array([.985, 0, -.171]))
def foot_at(p): q = np.asarray(p, float) - FO; return q @ FU, q[..., 1], q @ FV
def plan(u, v): return smin(smin(np.hypot(u, v + .022) - .077, np.hypot(u - .002, v - .080) - .080, .05), np.hypot((u - .003) / 1.0, (v - .196) / 1.02) - .102, .06)
SHT = smooth_tab([[-.1 + .5, .206], [0 + .5, .202], [.05 + .5, .194], [.10 + .5, .152], [.16 + .5, .112], [.22 + .5, .098], [.30 + .5, .085]], .02)
def shoe(p):
    u, y, v = foot_at(p); d2 = plan(u, v); r = .012; a, b = d2 + r, np.abs(y - .0225) - .0225 + r; sole = np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r; upper = smax(smax(d2 + .009 + (.07 + .22 * ss(.07, .13, v)) * np.maximum(y - .045, 0), y - SHT(v + .5)[0], .035), .02 - y, .01)
    e = (np.hypot(u / .058, (v - .004) / .066) - 1) * .062; coll = np.hypot(e, (y - .166 + .1 * v)) - .0125; tong = blob(u, y, v, (0, .150, .062), (.034, .046, .030)); return smin(smin(smin(sole, upper, .006), coll, .012), tong, .010)
def meshed(f, lo, hi, vox, want, name):
    lo, hi = np.array(lo, float), np.array(hi, float); n = np.ceil((hi - lo) / vox).astype(int) + 1; g = np.stack(np.meshgrid(*[lo[k] + np.arange(n[k]) * vox for k in range(3)], indexing='ij'), -1); v = np.stack([f(s) for s in g]).astype(np.float32); G_ = openvdb.FloatGrid(1.); G_.copyFromArray(v); P, Q4 = G_.convertToQuads(0.); P = lo + np.array(P, float) * vox; Q4 = np.array(Q4, int); T = np.vstack([Q4[:, [0, 1, 2]], Q4[:, [0, 2, 3]]])
    me = bpy.data.meshes.new(name); me.from_pydata(P.tolist(), [], T.tolist()); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = want / len(T); m.use_collapse_triangulate = True; low = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); low.calc_loop_triangles(); P = np.array([q.co[:] for q in low.vertices]); T = np.array([t.vertices[:] for t in low.loop_triangles]); bpy.data.objects.remove(ob)
    gr = lambda p, e: unit(np.stack([f(p + np.eye(3)[k] * e) - f(p - np.eye(3)[k] * e) for k in range(3)], -1))
    for _ in range(4): P = P - gr(P, .0015) * np.clip(f(P), -.004, .004)[:, None] * .8
    N = gr(P, .003); fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T[:, ::-1] if (fn * N[T[:, 0]]).sum(1).mean() < 0 else T; print(name, len(T), 'triangles'); return P, unit(N * .8 + pointlight(P, T) * .2), T
def smoothed(W, T, n):
    E = np.unique(np.sort(np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0); c = np.bincount(E.ravel(), minlength=len(W))[:, None] + 1.
    for _ in range(n): q = W.copy(); np.add.at(q, E[:, 0], W[E[:, 1]]); np.add.at(q, E[:, 1], W[E[:, 0]]); W = q / c
    return W
handy = sum(W0[:, i] for i, g in enumerate(groups) if any(k in g for k in ('hand', 'index', 'middle', 'ring', 'pinky', 'thumb', 'forearm_twist'))); bodyv = np.zeros(nv, bool); bodyv[np.unique(BF[BM == 0])] = True
def like(P, ok, n=10):
    """The bones the first person's clothes followed at the same place."""
    i = np.nonzero(ok)[0]; kd = KDTree(len(i)); [kd.insert(BP[a], k) for k, a in enumerate(i)]; kd.balance(); r = np.zeros((len(P), len(groups)))
    for k, p in enumerate(P): near = kd.find_n(p, n); f = np.array([1 / (d + .01) for _, _, d in near]); r[k] = (W0[i[[a for _, a, _ in near]]] * f[:, None]).sum(0) / f.sum()
    return r
def move(W, a, b, much): W = W.copy(); m = W[:, gi(a)] * much; W[:, gi(a)] -= m; W[:, gi(b)] += m; return W
def planar(P, N, T, x0f, x0b, y0, sc, ax0, ay0, fr=None): # front and back seen straight on
    f = (np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])[:, 2] >= 0) if fr is None else fr; return np.stack([np.where(f[:, None], x0f, x0b) + (P[T][..., 0] - ax0) * sc, y0 + (P[T][..., 1] - ay0) * sc], -1) / 1024
def capped(P, T, UV, on): UV = UV.copy(); UV[on(P[T].mean(1), unit(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])))] = np.array([920., 1000.]) / 1024; return UV # the inside of an opening is plain dark
def shirt_in(c, n): t = sleeve_at(*c.T)[0]; ax_ = n @ SU_ * 0 + n[:, 0] * np.sign(c[:, 0]) * SU_[0] + n[:, 1] * SU_[1]; return ((n[:, 1] < -.8) & (c[:, 1] < HEM + .012)) | ((ax_ > .8) & (t > SEND - .012) & (np.abs(c[:, 0]) > .2)) | ((np.hypot(c[:, 0] / .112, (c[:, 2] + .040) / .118) < 1.0) & (c[:, 1] > neckline(c[:, 2]) - .10))
P, N, T = meshed(shirt, [-.46, .72, -.29], [.46, 1.42, .25], .009, 2200, 'shirt'); w = smoothed(like(P, bodyv & (handy < .1) & (BP[:, 1] > .7)), T, 10); w[:, gi('neck')] *= .3; w[:, gi('head')] = 0; w[:, gi('chest')] += 1 - w.sum(1)
c_ = ss(-.05, -.005, P[:, 1] - neckline(P[:, 2])) * ss(.17, .13, np.abs(P[:, 0])); w = w * (1 - c_[:, None]) + onegroup(len(P), chest=1.) * c_[:, None]
for s, sd in ((1, 'L'), (-1, 'R')): k = (ss(.07, .19, sleeve_at(*P.T)[0]) * (P[:, 0] * s > .2) * (np.hypot(*sleeve_at(*P.T)[1:]) < .125) * .85)[:, None]; w = w * (1 - k) + onegroup(len(P), **{f'upper_arm_{sd}': 1.}) * k # a sleeve's end goes with the arm in it
put(P, N, T, capped(P, T, planar(P, N, T, 4, 516, 516, 560, -.45, .72), shirt_in), w, SHIRT); SP, SW_ = P, w
P, N, T = meshed(shorts, [-.31, .35, -.29], [.31, .79, .21], .008, 1750, 'shorts'); w = smoothed(like(P, bodyv & (handy < .1) & (BP[:, 1] < .86) & (BP[:, 1] > .25)), T, 8)
for sd in 'LR': w = move(w, f'shin.{sd}', f'thigh.{sd}', .55); w[P[:, 0] * (1 if sd == 'L' else -1) < -.01, gi(f'thigh.{sd}')] *= .5
w = w / w.sum(1, keepdims=True); U = planar(P, N, T, 516, 768, 4, 380, -.31, .35); fn = unit(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])); c = P[T].mean(1)
for s, x0 in ((1, 745), (-1, 880)): m = (np.abs(fn[:, 0]) > .72) & (c[:, 0] * s > .2); U[m] = np.stack([x0 + (P[T[m]][..., 2] + .20) * 380, 190 + (P[T[m]][..., 1] - .35) * 380], -1) / 1024 # the sides seen from the side
put(P, N, T, capped(P, T, U, lambda c, n: (n[:, 1] < -.8) & (c[:, 1] < LEGY + .012)), w, SHORTS); LP, LW_ = P, w
def near_w(P, Q, WQ, n=6): # moves with the cloth it is sewn to
    kd = KDTree(len(Q)); [kd.insert(q, i) for i, q in enumerate(Q)]; kd.balance(); r = np.zeros((len(P), len(groups)))
    for k, p in enumerate(P): m = kd.find_n(p, n); f = np.array([1 / (e + .006) for _, _, e in m]); r[k] = (WQ[[i for _, i, _ in m]] * f[:, None]).sum(0) / f.sum()
    return r
def sewn(C, O, A, half, thick, kind, Q, WQ, v0, fixed_=None):
    """A sewn edge: middle line C going round, O outwards, A across the band."""
    n = len(C); O, A = np.broadcast_to(O, C.shape), np.broadcast_to(A, C.shape); pr = [(-.8, .95), (.55, .96), (1.05, .45), (1.05, -.45), (.55, -.96), (-.8, -.95)]; m = len(pr); q = np.array(pr); e = np.gradient(q, axis=0) * [thick, half]; nn = unit(np.stack([-e[:, 1], e[:, 0]], 1)); nn = nn if nn[2, 0] > 0 else -nn
    i = np.r_[np.arange(n), 0]; P = C[i][:, None] + O[i][:, None] * (q[:, 0] * thick)[None, :, None] + A[i][:, None] * (q[:, 1] * half)[None, :, None]; N = unit(O[i][:, None] * nn[None, :, :1] + A[i][:, None] * nn[None, :, 1:]); f = []
    for a in range(n):
        for b in range(m - 1): k = a * m + b; f += [(k, k + m, k + m + 1), (k, k + m + 1, k + 1)]
    P, N = P.reshape(-1, 3), N.reshape(-1, 3); f = outward(P, N, f); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C[i], axis=0), axis=1))]; k = min(1., 480 / (L[-1] * 560)); U = np.stack([np.repeat(10 + L * 560 * k, m), np.tile(v0 + 1 + 15 * (1 - np.arange(m) / (m - 1)), n + 1)], 1); w = near_w(P, Q, WQ) if fixed_ is None else onegroup(len(P), **fixed_); put(P, N, f, U[f] / 1024, w, kind)
def around(y, gap, n, f, o=(0, -.04)): # places round the body, standing `gap` off
    a = np.linspace(0, 2 * np.pi, n, False); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); o = np.array([o[0], y, o[1]]) + d * 0; lo, hi = np.zeros(n), np.full(n, .4)
    for _ in range(30): m = (lo + hi) / 2; ins = f(o + d * m[:, None]) < gap; lo = np.where(ins, m, lo); hi = np.where(ins, hi, m)
    return o + d * lo[:, None], d
def acrossof(C, O): return unit(np.cross(O, np.roll(C, -1, 0) - np.roll(C, 1, 0)))
a = np.linspace(0, 2 * np.pi, 40, False); z_ = -.040 + .1180 * np.cos(a); C = np.stack([.1120 * np.sin(a), neckline(z_) + .001, z_], 1); O = unit(np.stack([np.sin(a), 0 * a + 1.0, np.cos(a)], 1)); A_ = acrossof(C, O); A_ = A_ * np.sign((A_ * np.stack([-np.sin(a), 0 * a + .8, -np.cos(a)], 1)).sum(1, keepdims=True)); sewn(C, O, A_, .0108, .0040, SBAND, SP, SW_, 920, dict(chest=1.))
C, O = around(HEM + .012, -.001, 40, lambda p: section(*np.moveaxis(p, -1, 0), TOR) + .0028 * np.sin(np.arctan2(p[:, 0], p[:, 2] + .02) * 6 + 28 * p[:, 1] + 1) * G(p[:, 1], .79, .05)); sewn(C, O, np.array([0, 1., 0]), .0135, .0048, SBAND, SP, SW_, 920)
for s in (1, -1):
    a = np.linspace(0, 2 * np.pi, 26, False); g_ = 1 + .07 * ss(.1, SEND, SEND); O = (SV * np.cos(a)[:, None] + np.array([0, 0, 1.]) * np.sin(a)[:, None]); C = SA + SU_ * (SEND - .010) + SV * (.0955 * g_ * np.cos(a))[:, None] + np.array([0, 0, 1.]) * (.0935 * g_ * np.sin(a))[:, None]; m_ = np.array([s, 1, 1]); sewn(C * m_, O * m_, -SU_ * m_, .0135, .0048, SBAND, SP, SW_, 920)
    legf = lambda p, s=s: (lambda lx, lz, rx, rz: ((np.abs(lx / rx) ** 2.3 + np.abs((p[:, 2] - lz) / rz) ** 2.3) ** (1 / 2.3) - 1) * rx)(*(lambda q: (p[:, 0] * s - np.abs(p[:, 0]) + q[0],) + tuple(q[1:]))(leg_at(p[:, 0], p[:, 1]))); C, O = around(LEGY + .014, -.001, 28, legf, (s * .1485, -.034)); sewn(C, O, np.array([0, 1., 0]), .0155, .0048, LBAND, LP, LW_, 960)
CR = smooth_tab([[.09, .044, .044, -.062], [.15, .046, .048, -.062], [.19, .058, .062, -.060], [.25, .078, .083, -.058], [.31, .087, .093, -.052], [.36, .089, .092, -.042], [.42, .090, .092, -.037], [.46, .09, .092, -.037]], .02); ys = np.array([.12, .17, .205, .24, .275, .31, .345, .38, .42, .45])
for s, sd in ((1, 'L'), (-1, 'R')):
    m = 18; ph = np.arange(m) / m * 2 * np.pi; rx, rz, cz = [np.array(a) for a in CR(ys)]; cx = np.interp(ys, [.084, .37], [J['foot.L'][0] - .003, J['shin.L'][0]]); P = np.stack([s * (cx[:, None] + rx[:, None] * np.sin(ph)), np.repeat(ys[:, None], m, 1), cz[:, None] + rz[:, None] * np.cos(ph)], -1); N = unit(np.cross(np.roll(P, -1, 1) - np.roll(P, 1, 1), np.gradient(P, axis=0))); N = N if (N * (P - P.mean(1, keepdims=True))).sum() > 0 else -N; f = []
    for i in range(len(ys) - 1):
        for j in range(m): a, b = i * m + j, i * m + (j + 1) % m; f += [(a, b, b + m), (a, b + m, a + m)]
    P, N = P.reshape(-1, 3), N.reshape(-1, 3); f = outward(P, N, f); y = P[:, 1]; k = ss(.33, .43, y); kf = ss(.25, .17, y); w = onegroup(len(P), **{f'thigh_{sd}': k, f'shin_{sd}': (1 - k) * (1 - kf), f'foot_{sd}': kf}); jv = np.arange(len(P)) % m; uu = jv[f] / m; uu = np.where((uu.max(1, keepdims=True) - uu > .5), uu + 1, uu); put(P, N, f, np.stack([520 + uu * 200, 190 + (P[f][..., 1] - .1) * 380], -1) / 1024, w, CALF)
P0, N0, T0 = meshed(shoe, [.03, -.012, -.18], [.36, .235, .29], .0075, 860, 'shoe')
for s, sd in ((1, 'L'), (-1, 'R')):
    P, N, T = P0 * [s, 1, 1], N0 * [s, 1, 1], T0 if s > 0 else T0[:, ::-1]; u, y, v = foot_at(P0); k = ss(.09, .20, v); w = onegroup(len(P), **{f'toe_{sd}': k, f'foot_{sd}': 1 - k}); un = (N0 @ FU)[T].mean(1) >= 0; put(P, N, T, np.stack([np.where(un[:, None], 520, 700) + (v[T] + .1) * 400, 360 + (y[T] + .012) * 400], -1) / 1024, w, SHOE)
bP, bN, bF, bU, bW, bK, bD = (np.concatenate(body[k]) for k in ('P', 'N', 'F', 'UV', 'W', 'K', 'D'))

# ---- kit: headphones, belt, torch, two rolls of tape, laces. Plain colours, one piece
kit = dict(P=[], N=[], C=[], W=[], T=[], n=0)
def gear(P, N, F, colour, w):
    if isinstance(w, str) and w == 'head': add((np.asarray(P, float) - [0, Y0, Z0]) / S, np.asarray(N, float), np.asarray(F, int), np.tile(cell({DARK: 'black', STEEL: 'white'}.get(tuple(colour), 'tee')), (len(P), 1))); return # the headphones are part of the head, so the lighter figure far off wears them too
    P = np.asarray(P, float); a = kit['n']; kit['P'].append(P); kit['N'].append(np.asarray(N, float)); kit['C'].append(np.broadcast_to(lin(np.array(colour, float)), (len(P), 3)).copy()); kit['W'].append(w if np.ndim(w) == 2 else onegroup(len(P), **{w: 1.})); kit['T'].append(np.asarray(F, int) + a); kit['n'] += len(P)
def lathe(c, axis, prof, n, oval=1., turn=None):
    """Turned round an axis; prof: [radius, along]."""
    axis = unit(np.array(axis, float)); u = unit(np.cross(axis, turn if turn is not None else [0, 1, .01])); v = np.cross(u, axis); q = np.array(prof, float); d = np.gradient(q, axis=0); nr, na = d[:, 1], -d[:, 0]; P, N, f = [], [], []; m = len(q)
    for i in range(n): a = i / n * 2 * np.pi; o = u * math.cos(a) * oval + v * math.sin(a); on = u * math.cos(a) / oval + v * math.sin(a); P += [np.array(c) + o * r + axis * l for r, l in q]; N += [on * a_ + axis * b_ for a_, b_ in zip(nr, na)]
    for i in range(n):
        for j in range(m - 1): a, b = i * m + j, ((i + 1) % n) * m + j; f += [(a, b, b + 1), (a, b + 1, a + 1)]
    P, N = np.array(P), unit(np.array(N)); cen = np.array(c) + axis * q[:, 1].mean(); N = -N if (N * (P - cen)).sum() < 0 else N; f = np.array(f); f = f[np.linalg.norm(np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]), axis=1) > 1e-9]; return P, N, outward(P, N, f)
def bar(path, wide, thick, face_dir, sides=8, n=None):
    path = curve(path, n) if n else np.array(path, float); k = len(path); P, N, f, _ = tube(path, (np.broadcast_to(np.asarray(wide, float), (k,)).copy(), np.broadcast_to(np.asarray(thick, float), (k,)).copy()), np.broadcast_to(np.array(face_dir, float), (k, 3)), sides, (0, 1, 0, 1)); return P, N, outward(P, N, f)
hd = lambda q: (metres(q[0]), q[1], q[2])
DARK, CUP, BAND, STEEL = (26, 26, 29), (47, 47, 51), (58, 58, 62), (150, 152, 158)
def cup(c, axis, k=1.):
    c, axis = np.array(c, float), unit(np.array(axis, float)); gear(*hd(lathe(c, axis, [[48, -6 * k], [62, -6 * k], [76, 0], [81, 9 * k], [80, 19 * k], [74, 26 * k]], 16, .84)), DARK, 'head'); gear(*hd(lathe(c, axis, [[70, 25 * k], [81, 27 * k], [84, 31 * k], [84, 40 * k], [80, 44 * k], [71, 46 * k]], 16, .84)), CUP, 'head'); gear(*hd(lathe(c + axis * 0, axis, [[70, 44 * k], [69, 58 * k], [64, 65 * k], [54, 68 * k], [30, 69 * k], [0.1, 69 * k]], 16, .84)), (40, 40, 43), 'head')
cup([158, -37, -10], [1, 0, .04]); cup([-116, -34, -150], [-.62, 0, -.78], .8)
gear(*hd(bar([[229, -84, -7], [231, -60, -7], [231, -10, -8], [229, 30, -9], [222, 62, -11], [215, 84, -13]], [9, 13, 13, 12.5, 10.5, 9.5], [4, 6, 6, 6, 6, 6], [1, .1, 0], 8)), BAND, 'head')
for dz in (-5, 5): gear(*hd(bar([[215, 80, -13 + dz], [206, 116, -18 + dz]], 2.0, 2.0, [1, 0, 0], 5)), STEEL, 'head')
BANDP = [[209, 106, -17], [193, 144, -32], [163, 184, -62], [116, 214, -100], [62, 228, -142], [0, 226, -168], [-62, 204, -178], [-112, 160, -176], [-140, 104, -170], [-148, 60, -166]]
bp = curve(BANDP, 22); out_ = unit(bp - [0, 20, -60]); bd_ = lambda w, t, off_: bar(bp + out_ * off_, np.interp(np.linspace(0, 1, 22), [0, .06, .5, .94, 1], [w * .8, w, w, w, w * .8]), t, [0, 0, 0], 8)
def ribbon(path, frame, w, t): k = len(path); P, N, f, _ = tube(path, (np.full(k, w), np.full(k, t)), frame, 8, (0, 1, 0, 1)); return P, N, outward(P, N, f)
gear(*hd(ribbon(bp, out_, 15., 7.)), BAND, 'head'); gear(*hd(ribbon(bp[2:-2] - out_[2:-2] * 5, out_[2:-2], 13., 5.)), DARK, 'head'); gear(*hd(bar([[-148, 64, -166], [-150, 20, -172], [-152, -30, -178]], 9, 5, [-.62, 0, -.78], 6)), BAND, 'head')
# the belt goes round the shorts
n = 34; ringsb = [around(y, g, n, shorts)[0] for y, g in ((.703, .001), (.703, .0065), (.728, .0075), (.753, .0065), (.753, .001))]; P = np.array(ringsb).transpose(1, 0, 2); N = unit(np.cross(np.roll(P, -1, 0) - np.roll(P, 1, 0), np.gradient(P, axis=1))); N = N if (N * (P - [0, .728, -.04])).sum() > 0 else -N; f = []
for i in range(n):
    for j in range(4): a, b = i * 5 + j, ((i + 1) % n) * 5 + j; f += [(a, b, b + 1), (a, b + 1, a + 1)]
P, N = P.reshape(-1, 3), N.reshape(-1, 3); BW = smoothed(like(P, bodyv & (handy < .1) & (BP[:, 1] < .86) & (BP[:, 1] > .55), 14), outward(P, N, f), 6); gear(P, N, outward(P, N, f), (78, 48, 34), BW)
def front(x, y, gap, f=shorts): # the place on the front of the shorts
    lo, hi = 0., .35
    for _ in range(30): m = (lo + hi) / 2; lo, hi = (m, hi) if f(np.array([[x, y, m]]))[0] < gap else (lo, m)
    return np.array([x, y, lo])
b0 = front(.014, .728, .012); fr4 = [b0 + [a, b, -.004 * abs(a) / .04] for a, b in ((-.040, -.029), (.040, -.029), (.040, .029), (-.040, .029))]
for p, q in zip(fr4, fr4[1:] + fr4[:1]): e = unit(q - p) * .004; gear(*bar([p - e, q + e], .0050, .0042, [0, 0, 1], 6), (138, 138, 142), 'hips')
gear(*bar([b0 + [-.040, 0, .003], b0 + [.020, 0, .005]], .0035, .003, [0, 0, 1], 6), (138, 138, 142), 'hips')
for x in (-.118, .128, -.235, .236): p = front(x, .728, .009) if abs(x) < .2 else None; p is not None and gear(*bar([p + [0, -.034, -.004], p + [0, -.028, .002], p + [0, 0, .003], p + [0, .028, .002], p + [0, .032, -.004]], .0085, .0025, [x * 2, 0, 1], 6), (54, 53, 55), 'hips')
half_w = lambda sd: onegroup(1, hips=.62, **{f'thigh_{sd}': .38})
def hung(q, sd): gear(q[0], q[1], q[2], q[3], np.repeat(half_w(sd), len(q[0]), 0))
tp = front(-.150, .66, .030); hung((*lathe(tp + [0, .040, 0], [0, -1, .0], [[.0005, 0], [.0165, .000], [.0185, .004], [.0185, .018], [.0155, .022], [.0175, .026], [.0175, .078], [.0155, .083], [.0165, .092], [.0245, .118], [.0270, .126], [.0270, .160], [.0245, .164], [.0005, .160]], 11), (156, 156, 160)), 'R')
P, N, f = torus(tp + [0, .052, 0], [0, 0, 1], .0125, .0025, 12, 5); hung((P, N, f, (150, 150, 155)), 'R'); hung((*bar([tp + [0, .062, 0], [tp[0], .752, front(-.150, .745, .010)[2]]], .003, .003, [0, 0, 1], 5), (150, 150, 155)), 'R')
def roll(c, axis, R_, r_, w, colour): # a roll of tape: outside, two faces, the cardboard inside
    pr = [[r_, -w], [R_ - .002, -w], [R_, -w + .002], [R_, w - .002], [R_ - .002, w], [r_, w]]; hung((*lathe(c, axis, pr, 16), colour), 'L'); q = lathe(c, axis, [[r_, w], [r_, -w]], 16); hung((q[0], -q[1], q[2][:, ::-1], (196, 172, 138)), 'L')
c1, c2 = front(.082, .646, .017), front(.124, .664, .021); ang_ = lambda x: [math.sin(x), .05, math.cos(x)]; roll(c1 + [-.004, 0, 0], ang_(.16), .045, .022, .0105, (28, 88, 184)); c2 = np.array([.124, .664, c1[2] + .004]); roll(c2, ang_(.34), .045, .022, .0105, (240, 190, 24))
for c, x in ((c1, .088), (c2, .124)): top_p = around(.735, .010, 90, shorts)[0]; q = top_p[np.argmin(np.abs(top_p[:, 0] - x) + 9 * (top_p[:, 2] < 0))]; hung((*bar([q + [0, .016, -.002], q + [0, 0, .003], (q + c) / 2 + [0, .010, .006], c + [0, .030, .004], c + [0, .018, 0]], .011, .0022, [math.sin(.4), 0, math.cos(.4)], 6, 8), (112, 58, 36)), 'L')
for s, sd in ((1, 'L'), (-1, 'R')): # laces
    for i, v in enumerate((.052, .078, .103, .127)):
        w_ = .040 - .003 * i; pts = []
        for a in np.linspace(-1, 1, 5):
            u = a * w_; v_ = v + a * .010 * (1 if i % 2 else -1); base_ = FO + FU * u + FV * v_; lo, hi = .03, .25
            for _ in range(24): m = (lo + hi) / 2; lo, hi = (m, hi) if shoe(np.array([base_ + [0, m, 0]]))[0] < .0035 else (lo, m)
            pts.append((base_ + [0, lo, 0]) * [s, 1, 1])
        k = ss(.09, .20, v); P, N, f = bar(pts, .0055, .0032, [0, 1, .3], 4); gear(P, N, f, (30, 30, 33), onegroup(len(P), **{f'toe_{sd}': k, f'foot_{sd}': 1 - k}))
np.savez(f'{out}/kit.npz', P=np.vstack(kit['P']), N=np.vstack(kit['N']), C=np.vstack(kit['C']), W=np.vstack(kit['W']), T=np.vstack(kit['T']), rough=np.array(.5))

# ---- put together ------------------------------------------------------------------------------------------------------------------
hP, hN, hF, hU = np.vstack(mesh['P']), np.vstack(mesh['N']), np.vstack(mesh['F']), np.concatenate(mesh['UV']); nb, nh = len(bP), len(hP)
cr = np.abs(egg(*SK.T) - neck(*SK.T)); cr = ss(48, 14, cr) * ss(-130, -170, SK[:, 1]); E_ = np.unique(np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0); M_ = SN.copy() # under the jaw, where head turns into neck, the light is evened from point to point
for _ in range(20): q = M_.copy(); np.add.at(q, E_[:, 0], M_[E_[:, 1]]); np.add.at(q, E_[:, 1], M_[E_[:, 0]]); M_ = unit(M_ * (1 - cr[:, None]) + unit(q) * cr[:, None])
hN[:nskin] = M_
W = np.zeros((nb + nh, len(groups))); W[:nb] = bW; W[nb:, gi('head')] = 1; y = metres(SK)[:, 1]; ownhead = ss(10, -10, egg(*SK.T) - neck(*SK.T)); t = np.maximum(ss(1.350, 1.420, y), ownhead); a = ss(1.27, 1.34, y); w = np.zeros((nskin, len(groups))); w[:, gi('chest')] = (1 - a) * (1 - t); w[:, gi('neck')] = a * (1 - t); w[:, gi('head')] = t; W[nb:nb + nskin] = w
eP = metres(np.array(extra['P'])); n0 = nb + nh; fix = lambda i: n0 + (-i - 1) if i < 0 else nb + i; eF = np.array([[fix(i) for i in f] for f in extra['F']]); KA = {}
for k in KEYS: a = np.zeros((nb + nh + len(eP), 3)); a[nb:nb + nskin] = KS.get(k, np.zeros((nskin, 3))) * S; a[n0:] = np.array([q.get(k, np.zeros(3)) for q in extra['K']]) * S; KA['K_' + k] = a
eW = np.zeros((len(eP), len(groups))); eW[:, gi('head')] = 1
r5 = lambda *v: [round(float(q), 5) for q in v]; R['name'] = 'Sound'; R['live'] = dict(eyes=[r5(s * IRIS[0] * S, Y0 + IRIS[1] * S, s * eye_mid[0] * S, Y0 + eye_mid[1] * S, eye_half[0] * S, eye_half[1] * S) for s in (1, -1)], iris=[round(IRIS_R * S, 5), .54], colour=[.085, .030, .010]); json.dump(R, open(f'{out}/rig.json', 'w'))
np.savez(f'{out}/skin.npz', P=np.vstack([bP, metres(hP), eP]), tri=np.vstack([bF, hF + nb]), uvl=np.concatenate([bU, hU]), mat=np.r_[np.zeros(len(bF), int), np.ones(len(hF), int)], extra=eF, extrauv=np.array(extra['UV']), lipuv=np.array(cell('lip')), W=np.vstack([W, eW]), groups=np.array(groups), nv=nb + nh, SN=np.vstack([bN, hN]), SM=np.ones(nb + nh), **KA)

print('body', len(bF), 'head', len(hF), 'and', len(eF), 'kit', kit['n'], sum(len(t) for t in kit['T']), 'whole near figure', len(bF) + len(hF) + len(eF) + sum(len(t) for t in kit['T']))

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
SKINC = (203, 113, 77); col = np.ones((SIZE, SIZE, 3)) * lin(SKINC); nor = np.ones((SIZE, SIZE, 3)) * [.5, .5, 1]; rgh = np.full((SIZE, SIZE), .56); ao = np.ones((SIZE, SIZE)); mark = np.full((SIZE, SIZE), .5)
def over(m, to, much=1.): global col; m = np.clip(m * much, 0, 1)[..., None]; col = col * (1 - m) + lin(to) * m
def mult(m, by): global col; m = np.clip(m, 0, 1)[..., None]; col = col * (1 - m * (1 - np.array(by)))
def far(c, X_, H_): # distance to a line of points
    d = np.full(X_.shape, 1e9)
    for (p0, p1), (q0, q1) in zip(c[:-1], c[1:]): t = np.clip(((X_ - p0) * (q0 - p0) + (H_ - p1) * (q1 - p1)) / ((q0 - p0) ** 2 + (q1 - p1) ** 2 + 1e-9), 0, 1); d = np.minimum(d, np.hypot(X_ - p0 - t * (q0 - p0), H_ - p1 - t * (q1 - p1)))
    return d
RED = (200, 82, 58)
over(np.exp(-np.hypot((ax - 100) / 46, (h + 66) / 36) ** 2) * fr_, (190, 84, 60), .36); over(np.exp(-np.hypot(ax / 48, (h + 66) / 28) ** 2) * fr_, RED, .46)
over(fr_ * np.exp(-((ax - 17) / 7.5) ** 2 - ((h + 86.5 + .30 * (ax - 17)) / 2.8) ** 2), (92, 38, 30), .72) # nostrils
r_ = np.hypot((ax - eye_mid[0]) / 41, (h - eye_mid[1] - 2) / 35.5); over(fr_ * np.exp(-((r_ - 1.0) / .035) ** 2) * ss(-4, 14, np.abs(h - eye_mid[1])), (150, 74, 48), .14); over(fr_ * ss(1, .9, r_), (188, 97, 63), .24) # the lids' edge and their own slightly deeper tone
for x_, h_, k in ((-104, -53, 1.), (-111, -76, .7), (112, -56, .55), (119, -57, .5)): over(fr_ * np.exp(-(np.hypot(x - x_, h - h_) / 1.7) ** 2), (96, 48, 34), k) # moles
over(fr_ * np.exp(-((h - 104 - 2.0 * np.cos(x / 22)) / 1.5) ** 2) * ss(62, 36, ax), (178, 104, 72), .40) # the line on the forehead
white_d = rimmed(np.where(sheet, ax, 999), h, np.vstack([UP, LOW[::-1][1:-1]])); near_eye = fr_ * (white_d < 40)
# lips
u = np.clip(ax / (HALF * .955), 0, 1); g = h - LINE(ax); a, b = up_(ax * .985), dn_(ax * .985); on = fr_ * (ax < HALF * .955); e = 1.25; top = on * (g >= 0) * ss(a + e, a - e, g); low = on * (g < 0) * ss(b + e, b - e, -g)
over(top, (178, 80, 62), .95); over(low, (202, 102, 80), .95); over(low * np.exp(-((g + b * .48) / 5.0) ** 2) * G(x, 0, 30), (224, 134, 108), .42); mult(low * np.exp(-((g + b) / 4) ** 2) * .35, (.8, .66, .62))
lip_m = np.maximum(top, low); lf = ss(HALF + 2.5, HALF - 4, ax); over(fr_ * np.exp(-(g / 1.0) ** 2) * lf, (140, 54, 47), .42); over(fr_ * np.exp(-(g / 3.0) ** 2) * lf, (150, 62, 54), .15); rgh = rgh * (1 - lip_m) + .40 * lip_m
upside = h > np.interp(ax, LOW[::-1, 0], LOW[::-1, 1]) + 3; wide_ = (ax - eye_mid[0]) / eye_half[0]; wide_ = 2.2 * np.clip(1 - np.abs(wide_) ** np.where(wide_ < 0, 1.6, 4), 0, 1); ball = fr_ * np.where(upside, ss(1.2, 0, white_d - wide_), ss(1.0, -1.0, white_d)); up_shade = np.clip((h - eye_mid[1]) / eye_half[1], 0, 1); over(ball, (238, 233, 229), 1.); mult(ball * (up_shade ** 2) * .4, (.72, .68, .68)); rgh = rgh * (1 - ball) + .03 * ball
over(near_eye * np.exp(-(far(LOW[2:], ax, h) / 1.0) ** 2), (92, 48, 36), .6)
# hair and beard on the skin: single strands along the way they grow, thin at the edge
fx, fy = np.clip((X + 520) / 2, 0, 519.9), np.clip((V + 420) / 2, 0, 338.9); i, j = fx.astype(int), fy.astype(int); u_, v_ = fx - i, fy - j; T_ = FURF[3]; db = (T_[j, i] * (1 - u_) + T_[j, i + 1] * u_) * (1 - v_) + (T_[j + 1, i] * (1 - u_) + T_[j + 1, i + 1] * u_) * v_
r2 = np.random.default_rng(12)
def noise(q, n=4096): k = r2.uniform(-1, 1, n); i = np.floor(q).astype(int); t = q - i; t = t * t * (3 - 2 * t); return k[i % n] * (1 - t) + k[(i + 1) % n] * t
lean = X * (1 + .03 * np.sin(V / 60)) + 2.2 * np.sin(V / 34 + X / 41) + .16 * np.sign(X) * (V + 60) * ss(20, 120, np.abs(X)); st_b = .75 * noise(lean / 1.9) + .40 * noise(lean / 4.5 + 40) + .28 * noise(lean / 17 + 80); tips = noise(lean / 2.0 + 200)
def hairs(p, d, L, wide, much, bend=0., n=26):
    """Single hairs drawn on the flat map: root, way it grows, length and thickness in dots, how dark; each thins out to its tip. Drawn twice as fine and then halved."""
    a = np.ones((SIZE * 2, SIZE * 2)); u = np.linspace(0, 1, n); sv = min(SU, 950 / (VTOP - VB)); side_ = np.stack([-d[:, 1], d[:, 0]], 1); bend = np.broadcast_to(bend, (len(p),))
    for k in u:
        q = p + d * (L * k)[:, None] + side_ * (bend * L * k * k)[:, None]; px, py = (8 + (sq(q[:, 0]) + sq(np.array(XB))) * SU) * 2 - .5, (ROWS + 10 + (q[:, 1] - VB) * sv) * 2 - .5; w = np.maximum(wide * SU * (1 - k) ** .6, .45); m = much * min(1, (1 - k) * 3)
        for oy in range(-2, 4):
            for ox in range(-2, 4): ix_, iy_ = np.floor(px).astype(int) + ox, np.floor(py).astype(int) + oy; c = np.clip(w + .5 - np.hypot(ix_ - px, iy_ - py), 0, 1) * m; ok = (ix_ >= 0) & (iy_ >= 0) & (ix_ < SIZE * 2) & (iy_ < SIZE * 2); np.minimum.at(a, (iy_[ok], ix_[ok]), 1 - c[ok])
    return 1 - a.reshape(SIZE, 2, SIZE, 2).mean((1, 3)) ** 2.4 # as dark to the eye as they are wide
gdb = np.stack(np.gradient(FURF[3])[::-1], -1); at_db = lambda q: (np.clip(((q[:, 1] + 420) / 2).astype(int), 0, 339), np.clip(((q[:, 0] + 520) / 2).astype(int), 0, 520))
q = np.stack([r2.uniform(-235, 235, 400000), r2.uniform(-260, 222, 400000)], 1); e_ = FURF[3][at_db(q)]; low_h = ss(-10, -45, q[:, 1]); on_ = (e_ > -1.5) & (e_ < 2.5) & (r2.random(len(q)) < .50 + .25 * low_h) & ~((np.abs(q[:, 0]) < 68) & (q[:, 1] > -42) & (q[:, 1] < 40)); q, e_, low_h = q[on_], e_[on_], low_h[on_]
d = -unit(gdb[at_db(q)]) ; d = unit(d * .8 + np.stack([np.sign(q[:, 0]) * .30, .15 + 0 * q[:, 0]], 1) + r2.normal(0, .26, d.shape)); L = (4.6 + (-.4 + 6.4 * ss(62, 80, np.abs(q[:, 0]))) * low_h) * r2.uniform(.4, 1.6, len(q)) * r2.choice([.6, 1., 1.25], len(q)) + np.clip(e_, 0, 7) # out over the skin, all lengths, so the edge fades
edge_h = hairs(q, d, L, .62, r2.uniform(.75, 1., len(q)), r2.normal(0, .18, len(q))); print('hairs along the beard', len(q))
wide_e = 2.5 + 3.0 * ss(-10, -45, V); solid_b = ss(-.75, .1, (db + tips * .3) / wide_e) # under them the beard thickens slowly
beard = sheet * np.maximum(solid_b, edge_h * ss(-22, -6, db)) * ss(-4, 4, neck(x, h, z) - egg(x, h, z)); hairc = lin([26, 24, 28])[None, None] * (1 + .38 * st_b)[..., None] + lin([112, 112, 122])[None, None] * (.13 * np.clip(st_b - .10, 0, 1) * np.exp(-((h + 185) / 62) ** 2) * ss(-20, 60, z) + .07 * np.clip(st_b, 0, 1))[..., None]
over(fr_ * ss(4, 9, nosed(x, h, z)) * ss(-15, 1, db) * ss(-20, -50, h) * (1 - beard) * 1., (84, 50, 38), .46) # the skin darkens a little into the beard
grey = noise(lean / 2.6 + 500); hairc = hairc + lin([190, 188, 190])[None, None] * (.035 * ss(.90, .99, grey) * ss(-150, -190, h) * ss(20, 60, z))[..., None]
lip_keep = (1 - np.clip(lip_m, 0, 1)) * np.where(z > 60, ss(3, 7., nosed(x, h, z)), 1); beard = beard * lip_keep; col = col * (1 - beard[..., None]) + np.clip(hairc, 0, 1) * beard[..., None]; rgh = rgh * (1 - beard) + .84 * beard; hg = np.gradient(st_b, axis=1) * 1.1 * beard; nx = np.clip(-hg, -.5, .5); nor = np.where(sheet[..., None], unit(np.stack([nx, nx * 0, np.ones_like(nx)], -1)) * .5 + .5, nor)
under_ = fr_ * ss(1.1, -.9, rimmed(ax, h, BROWRIM) - .2) # under brows and moustache the skin is dark as well: far off they are only this
under_ = np.maximum(under_, fr_ * ss(1, -1, far(MOUL[1:-7], ax, h) - 9) * (1 - np.clip(lip_m, 0, 1)) * ss(.5, 3., nosed(x, h, z))); 
def fringe(line, half, a, b, n, lean_, L0, seed):
    r_ = np.random.default_rng(seed); t = np.r_[r_.uniform(a, b, n - 130), r_.uniform(0, .07, 130)] if a == 0 else r_.uniform(a, b, n); k = np.linspace(0, 1, len(line)); c = np.stack([np.interp(t, k, line[:, m]) for m in (0, 1)], 1); g_ = unit(np.gradient(line, axis=0)); g_ = unit(np.stack([np.interp(t, k, g_[:, m]) for m in (0, 1)], 1)); nn = np.stack([-g_[:, 1], g_[:, 0]], 1); sd = r_.choice([-1, 1], n); hw_ = np.interp(t, k, half); st = ss(.09, 0, t)[:, None]; p = c + nn * (sd * hw_ * np.where(t < .07, r_.uniform(0, .98, n), r_.uniform(.55, .98, n)))[:, None]; e = p + (nn * sd[:, None] * (1 - .6 * st) + g_ * (lean_ * (1 - st) - 1.5 * st) + r_.normal(0, .2, p.shape)) * (L0 * r_.uniform(.5, 1.3, n))[:, None]; o = np.zeros((SIZE, SIZE))
    for s in (1, -1): P_, E_ = [flat(face(q_[:, 0] * s, q_[:, 1], lambda *v: solid(*v))) for q_ in (p, e)]; d_ = E_ - P_; l_ = np.linalg.norm(d_, axis=1); o = np.maximum(o, hairs(P_, unit(d_), l_, .66, r_.uniform(.85, 1., n), r_.normal(0, .12, n), 18))
    return o
fr_h = fringe(MOUL, MW, .03, .8, 520, .9, 4.5, 8) * (1 - .9 * np.clip(lip_m, 0, 1)) * ss(3., 6., nosed(x, h, z))
under_ = np.maximum(under_, fr_h * fr_ * .9); over(under_, (25, 23, 27)); mark = np.where(under_ > .5, 0, mark); beard = np.maximum(beard, under_)
back_ = sheet * ss(BACKX - 26, BACKX - 12, np.abs(X)) * ss(-116, -108, h); over(back_, (26, 24, 28)); topc = sheet * (h > 150); over(topc, (24, 23, 28)); beard = np.maximum(beard, np.maximum(back_, topc)); rgh = np.where(beard > .5, .84, rgh)
mult(sheet * ss(-140, -175, h) * ss(6, -4, neck(x, h, z) - egg(x, h, z)) * ss(-20, 60, z) * .14, (.80, .66, .58)) # the neck in the beard's shade
def blur(a, *n):
    for q in (0, 1): n_ = n[q]; k = np.exp(-(np.arange(-3 * n_, 3 * n_ + 1) / n_) ** 2 / 2); k /= k.sum(); a = np.apply_along_axis(lambda r: np.convolve(np.pad(r, 3 * n_, 'edge'), k, 'valid'), q, a)
    return a
mark = np.where((beard > .3) | (ball > .5), 0, mark); mark = np.where(sheet, mark, 0)
# ears
for (P, N, f, UV, (du, dv, dn, isb)) in EAR:
    front_ = ~isb[f].any(1); have, (q,) = raster(f[front_], UV[f[front_]], np.stack([du, dv, dn], 1)); du_, dv_, dn_ = np.moveaxis(q, -1, 0); box_ = (gx > 852) & (gy < ROWS + 230) & (gy > ROWS + 2); c0 = lin([199, 104, 70]); col[box_] = c0; rgh[box_] = .56; mark[box_] = .9; ao[box_] = 1.
    m = have * 1.; over(m * ss(6, 34, du_), (192, 74, 52), .45); hollow = np.exp(-((du_ + 3) / 17) ** 2 - ((dv_ + 2) / 27) ** 2) * m; mult(hollow * .7, (.76, .56, .48)); groove = np.exp(-((dn_ - 2) / 3.5) ** 2) * m * ss(8, 20, np.hypot(du_, dv_ * .7)) * ss(-30, -5, dv_) * ss(33, 24, np.hypot(du_, dv_ * .65)); mult(groove * .35, (.76, .55, .47)); ao = ao * (1 - .35 * hollow)
# hair: streaks along the comb, a broad soft shine, dark in the gaps
def strands(box, n1, shine, rough_=.86, fine=0.):
    global col, rgh, mark, nor, ao
    ux, uy, uw_, uh = box; box_ = (gx >= ux - 5) & (gx <= ux + uw_ + 4) & (gy >= uy - 4) & (gy <= uy + uh + 4); aa = np.clip((gx - ux - 5) / (uw_ - 10), -.03, 1.03); bb = np.clip((gy - uy - 5) / (uh - 10), 0, 1); w = aa + .012 * np.sin(bb * 6 + aa * 9)
    st = .7 * noise(w * n1 * 1.3) + .45 * noise(w * n1 * .5 + 60) + .3 * noise(w * n1 * .2 + 90) + fine * noise(w * n1 * 2.4 + 9 * bb + 30); c = lin([22, 21, 26])[None, None] * (1 + .45 * st)[..., None]
    for at_, wide, much in shine: c = c + lin([120, 122, 136])[None, None] * (much * G(bb, at_ + .04 * np.sin(aa * 8) + .03 * st, wide) * np.clip(.45 + .9 * st, 0, 1.5))[..., None]
    col[box_] = np.clip(c, 0, 1)[box_]; rgh[box_] = np.clip(rough_ - .05 * st, .7, .98)[box_]; mark[box_] = 0; ao[box_] = 1; nx = np.clip(-np.gradient(st, axis=1) * 1.0, -.45, .45); nor[box_] = (unit(np.stack([nx, nx * 0, np.ones_like(nx)], -1)) * .5 + .5)[box_]
m = (gx > 852) & (gy > ROWS + 214); col[m] = lin([22, 21, 26]); mark[m] = 0; rgh[m] = .85 # so no skin colour runs into the hair when seen small
strands(HAIRUV, 46, ((.26, .15, .24), (.62, .16, .10)), .80); strands((FURUV[0], FURUV[1], 74, FURUV[3]), 30, ((.40, .40, .07),), .95, .5); strands((FURUV[0] + 80, FURUV[1], 78, FURUV[3]), 32, ((.30, .35, .08),), .95, .5)
# the plain cells
SW = dict(lid=[200, 110, 75], lidedge=[136, 68, 46], lash=[30, 20, 19], lip=[176, 80, 64], mouth=[92, 32, 30], throat=[44, 15, 16], teeth=[232, 226, 214], tongue=[200, 92, 86], black=[24, 23, 27], tee=[50, 50, 54], white=[150, 152, 158]); row = gy < ROWS - 2; col[gy < ROWS + 4] = 0
for i, k in enumerate(CELLS): m = (gy < ROWS + 3) & (gx >= i * STEP) & (gx < (i + 1) * STEP if i < len(CELLS) - 1 else True); col[m] = lin(SW[k]); nor[m] = [.5, .5, 1]; ao[m] = 1; mark[m] = .5 if k in ('lid', 'lidedge', 'lip') else 0; rgh[m] = dict(lash=.9, mouth=.95, throat=.95, teeth=.35, black=.75, tee=.85, tongue=.5).get(k, .56)
i = CELLS.index('teeth'); m = (gy < ROWS + 3) & (gx >= i * STEP) & (gx < (i + 1) * STEP); tooth = np.abs(((gx - i * STEP) / STEP * 9) % 1 - .5) * 2; col[m] *= ((1 - .12 * ss(.84, 1, tooth)) * (1 - .4 * ss(.45, 1, gy / ROWS)))[m][:, None]
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - .055)
def save(name, a, size, q):
    k = SIZE // size; a = a.reshape(size, k, size, k, 3).mean((1, 3)) if k > 1 else a; im = bpy.data.images.new(name, size, size); im.pixels.foreach_set(np.dstack([np.clip(a, 0, 1), np.ones(a.shape[:2])]).astype(np.float32).ravel()); im.file_format = 'JPEG'; im.filepath_raw = os.path.abspath(f'{out}/{name}.jpg'); im.save(quality=q)
save('Head_colour', srgb(np.clip(col, 0, 1)), 1024, 91); save('Head_normal', nor, 1024, 86); save('Head_orm', np.dstack([ao, np.clip(rgh, .02, 1), mark]), 1024, 88)

# ---- the body's picture
attr = np.hstack([bP, bN, bD[:, None], np.eye(7)[bK]]); have, (q,) = raster(bF, bU, attr); 
for _ in range(5): # a few dots over every edge, so no seam shows
    n = np.zeros_like(q); c = np.zeros(have.shape)
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): m = np.roll(have, (dy, dx), (0, 1)); n += np.roll(q, (dy, dx), (0, 1)) * m[..., None]; c += m
    new_ = ~have & (c > 0); q[new_] = n[new_] / c[new_][:, None]; have = have | new_
x, y, z = np.moveaxis(q[..., :3], -1, 0); kind = np.argmax(q[..., 7:], -1); ax = np.abs(x); is_ = lambda k: have & (kind == k); t_ = sleeve_at(x, y, z)[0]; dark = np.maximum(is_(SHIRT) * np.maximum.reduce([ss(HEM + .017, HEM + .012, y), ss(SEND - .019, SEND - .014, t_) * (np.hypot(sleeve_at(x, y, z)[1], sleeve_at(x, y, z)[2]) < .112) * (t_ < SEND + .03)]), is_(SHORTS) * ss(LEGY + .018, LEGY + .013, y))
def field(p, sc, seed): # soft blotches
    r = np.random.default_rng(seed); v = np.zeros(p[0].shape)
    for _ in range(14): d = unit(r.normal(size=3)); v += np.sin((p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) * sc * r.uniform(.6, 1.6) + r.uniform(0, 7))
    return v / 3.7
pt = (x, y, z); big, mid_, fine_ = field(pt, 16, 1), field(pt, 46, 2), np.random.default_rng(3).normal(size=x.shape); skin_ = is_(ARM) | is_(CALF) | (gx > 960) & (gy > 960)
col = np.ones((SIZE, SIZE, 3)) * lin([58, 57, 60]); rgh = np.full((SIZE, SIZE), .92); mark = np.zeros((SIZE, SIZE)); ao = np.ones((SIZE, SIZE))
def line(d, w=.0016): return np.exp(-(d / w) ** 2)
def stitch(d, along, w=.0011): return np.exp(-(d / w) ** 2) * ss(-.2, .5, np.sin(along * 2 * np.pi / .011))
sh = is_(SHIRT); t_, a_, b_ = sleeve_at(x, y, z); yn = neckline(z); ang = np.arctan2(x, z + .051)
col = np.where(sh[..., None], lin([56, 55, 58]) * (1 + .10 * big + .06 * mid_ + .05 * fine_)[..., None] + lin([110, 108, 112]) * (.09 * ss(.25, 1.3, field(pt, 24, 7)) * ss(1.24, 1.05, y))[..., None], col)
band = is_(SBAND) | is_(LBAND); row_ = np.where(is_(SBAND), gy - 921, gy - 961); col = np.where(band[..., None], np.where(is_(SBAND)[..., None], lin([54, 53, 56]), lin([67, 64, 66])) * (1 + .05 * fine_)[..., None], col); sw_ = (np.exp(-((row_ - 11.5) / .8) ** 2)) * ss(-.3, .4, np.sin(gx * 2 * np.pi / 6.)) * band; col = col * (1 - sw_[..., None] * .5) + np.where(is_(LBAND)[..., None], lin([128, 104, 72]), lin([100, 98, 102])) * (.5 * sw_)[..., None]
so = is_(SHORTS); lx, lz, rx_, rz_ = leg_at(x, y); col = np.where(so[..., None], lin([70, 67, 69]) * (1 + .10 * big + .07 * mid_ + .05 * fine_)[..., None], col)
pk = (ax > .225) & (np.abs(z + .03) < .062) & (np.abs(y - .505) < .09); tan = np.maximum.reduce([stitch(np.abs(z + .03) - .049, y) * pk * (y < .52), stitch(y - .547, z) * pk, stitch(y - .580, z) * pk, stitch(np.hypot(x - .006, np.minimum(y - .60, 0) * 1.0) - .030, y) * (z > .05) * (y > .568) * (x > 0) * (y < .70)]); ln = np.maximum.reduce([line(x, .0016) * (z > .05) * (y > .55) * (y < .70), line(np.hypot(ax - .262, y - .762) - .100, .0018) * (z > .02) * (y < .70), line(ax - .245, .0014) * 0]); col = np.where(so[..., None], col * (1 - .5 * ln)[..., None] + lin([128, 104, 72]) * (.42 * tan)[..., None], col); col = np.where((so & (y > .703))[..., None], lin([78, 48, 34]), col) # the belt, for far off
fo = is_(SHOE); col = np.where(fo[..., None], np.where((y < .043)[..., None], lin([50, 50, 53]), lin([40, 40, 43])) * (1 - .55 * line(y - .0455, .0026))[..., None], col); rgh = np.where(fo, .62, rgh)
sk = lin(np.array(SKINC)); tone = np.ones((SIZE, SIZE, 1)) * sk; k = (is_(CALF) * ss(.40, .34, y) * 0 + .10 * mid_ * .4); tone = tone * (1 + k)[..., None]; hairs = is_(CALF) * ss(.97, 1.0, .5 + .5 * np.sin(np.arctan2(ax - .155, z + .05) * 46 + 14 * np.sin(y * 70))) * ss(.2, .8, np.sin(y * 210 + 5 * np.sin(np.arctan2(ax - .155, z + .05) * 9))) * ss(.18, .22, y) * ss(.35, .30, y); tone = tone * (1 - .35 * hairs)[..., None]; col = np.where(skin_[..., None], tone, col); rgh = np.where(skin_, .56, rgh); mark = np.where(skin_, .5, 0)
red = is_(ARM) * np.clip(ss(.70, .62, y) * .35, 0, 1); col = col * (1 - red[..., None]) + lin([200, 96, 66]) * red[..., None]
shade = is_(CALF) * ss(.335, .375, y) * .45 + is_(ARM) * ss(.985, 1.03, y) * .45; col = col * (1 - .5 * shade)[..., None]; col = col * (1 - .75 * np.clip(dark, 0, 1))[..., None]; ao = 1 - .6 * np.clip(dark, 0, 1) - .3 * shade
well = (np.abs(gx - 920) < 14) & (np.abs(gy - 1000) < 14); col[well] = lin([13, 13, 14]); mark[well] = 0; rgh[well] = 1; save('Body_colour', srgb(np.clip(col, 0, 1)), 1024, 90); w_ = np.where(sh | so, 1., 0) * .05; gy_, gx_ = np.gradient(blur(fine_ * 1., 1, 1)); save('Body_normal', unit(np.dstack([gx_ * w_ * 3, gy_ * w_ * 3, np.ones_like(gx_)])) * .5 + .5, 1024, 84); save('Body_orm', np.dstack([ao, rgh, mark]), 1024, 86)
json.dump(dict(yaw=math.degrees(cam.yaw), roll=math.degrees(cam.roll), u=cam.u, v=cam.v, dist=DIST, S=S, Y0=Y0), open(f'{out}/camera.json', 'w')); print('painted')
