"""Hard hat, goggles, glasses, lanyard, headset, radio and loose curls, made here from plain shapes in the raw figure's own space. For build.py; pack.py puts them in the game file as one small mesh."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
lin = lambda c: tuple(np.where((a := np.asarray(c, float) / 255) <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4))
HAT = dict(at=[0, .02, .8], half=[.17, .19], tall=.2, brim=.02, peak=.05, tip=0, tilt=0, colour=[236, 236, 232])

def hat_space(h):
    """From the hat's own space (origin in the middle of the rim) to the figure's; tip nods it forward, tilt drops it to his left."""
    a, b = math.radians(h['tip']), math.radians(h['tilt']); X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]]); return Y @ X, np.array(h['at'], float)
def under_hat(p, h):
    h = {**HAT, **h}; R, at = hat_space(h); rx, ry = h['half']; rz = h['tall']; q = (p - at) @ R; top = np.maximum(q[:, 2], 0)
    d = np.sqrt((q[:, 0] / rx) ** 2 + (q[:, 1] / ry) ** 2 + (top / rz) ** 2.4); room = 1 - .022 / min(rx, ry); k = ss(-.05, .004, q[:, 2]) * (d > room) * (np.abs(p[:, 0]) < .4) * (q[:, 2] > -.05); f = 1 + (room / np.maximum(d, 1e-6) - 1) * k
    q[:, :2] *= f[:, None]; q[:, 2] = np.where(q[:, 2] > 0, q[:, 2] * f, q[:, 2]); return q @ R.T + at

class Piece:
    def __init__(self): self.v, self.f, self.c = [], [], []
    def add(self, pts, faces, colour):
        n = len(self.v); self.v += [tuple(p) for p in pts]; self.f += [tuple(i + n for i in f) for f in faces]; self.c += [lin(colour)] * len(faces)
    def grid(self, rows, colour, loop=False, flip=False):
        """Rows of points of equal length, joined up."""
        n = len(rows[0]); F = []
        for a in range(len(rows) - 1):
            for b in range(n if loop else n - 1): q = (a * n + b, a * n + (b + 1) % n, (a + 1) * n + (b + 1) % n, (a + 1) * n + b); F.append(q[::-1] if flip else q)
        self.add([p for r in rows for p in r], F, colour)
    def tube(self, path, r, colour, sides=6, ends=True):
        path = [Vector(p) for p in path]; rows = []; up = Vector((.31, .2, .93))
        for i, p in enumerate(path):
            d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); a = d.cross(up).normalized(); up = a.cross(d); q = r(i / (len(path) - 1)) if callable(r) else r
            rows.append([p + (a * math.cos(t) + up * math.sin(t)) * q for t in np.linspace(0, 2 * math.pi, sides, False)])
        self.grid(rows, colour, True)
        if ends: n = len(self.v); self.f += [tuple(range(n - sides, n)), tuple(range(n - sides * len(path), n - sides * len(path) + sides))[::-1]]; self.c += [lin(colour)] * 2
    def box(self, at, half, axes, colour, bevel=.2):
        """A block with its corners taken off."""
        h = np.array(half); b = min(h) * bevel; rows = []
        ring = lambda e, z: [np.array([sx * (h[0] - e - (b if k else 0)), sy * (h[1] - e - (0 if k else b)), z]) for sx, sy, k in ((1, 1, 0), (1, 1, 1), (-1, 1, 1), (-1, 1, 0), (-1, -1, 0), (-1, -1, 1), (1, -1, 1), (1, -1, 0))]
        rows = [ring(b, -h[2]), ring(0, -h[2] + b), ring(0, h[2] - b), ring(b, h[2])]; to = lambda p: np.array(at) + p @ np.array(axes)
        self.grid([[to(p) for p in r] for r in rows], colour, True); n = len(self.v); self.f += [tuple(range(n - 8, n)), tuple(range(n - 32, n - 24))[::-1]]; self.c += [lin(colour)] * 2

def hat(h):
    h = {**HAT, **h}; rx, ry = h['half']; rz = h['tall']; N = 64; A = np.linspace(0, 2 * math.pi, N, False); p = Piece(); white = h['colour']; dark = [70, 70, 72]
    def shell(a, u, out=0): # u 0 at the rim, 1 at the crown
        c = math.cos(u * math.pi / 2) ** .84; z = rz * math.sin(u * math.pi / 2) ** .92; return np.array([(rx + out) * math.cos(a) * c, (ry + out) * math.sin(a) * c, z + out * math.sin(u * math.pi / 2)])
    us = np.linspace(0, .97, 14); p.grid([[shell(a, u) for a in A] for u in us], white, True); top = len(p.v); p.add([shell(a, .97) for a in A] + [np.array([0, 0, rz])], [(i, (i + 1) % N, N) for i in range(N)], white)
    # a broad ridge from front to back and a thin one either side
    for off, half, lift in ((0, .021, .0085), (.062, .0075, .005), (-.062, .0075, .005)):
        rows = []
        for t in np.linspace(.06, .94, 19): # over the crown, front to back
            ang = math.pi * t; y, z = -math.cos(ang) * ry, math.sin(ang) ** .92 * rz; k = math.sqrt(max(0, 1 - (off / rx) ** 2)); fade = min(1, (1 - abs(2 * t - 1)) * 6); row = []
            for x, l in ((off - half * 1.5, -.004), (off - half, lift * fade), (off + half, lift * fade), (off + half * 1.5, -.004)): kk = max(.05, 1 - (abs(x) / rx) ** 2.38) ** .42; n = np.array([0, y / ry, z / rz]); n = n / np.linalg.norm(n); row.append(np.array([x, y * kk, z * kk]) + n * l)
            rows.append(row)
        p.grid(rows, white)
    # rim all round, drawn out into a peak over the eyes, with a rolled edge
    reach = lambda a: h['brim'] + h['peak'] * max(0, -math.sin(a)) ** 3; ring = lambda f, z: [np.array([(rx + reach(a) * f) * math.cos(a), (ry + reach(a) * f) * math.sin(a), z - .012 * f * max(0, -math.sin(a)) ** 2]) for a in A]
    p.grid([ring(0, .006), ring(.5, .003), ring(.94, -.001), ring(1, -.005), ring(.94, -.009), ring(0, -.006)], white, True, True)
    p.grid([ring(0, -.006), [shell(a, 0, -.008) for a in A]], dark, True, True); p.grid([[shell(a, u, -.008) for a in A] for u in (0, .4, .8)], dark, True, True) # dark inside
    # the side slots
    for s in (1, -1): p.box([s * (rx + .001), .01, .02], [.007, .022, .012], np.eye(3), white, .35)
    if 'goggles' in h: # pushed up on the front of the hat, strap round the back
        g = {**dict(wide=.95, at=.4, tall=.24, gap=.019, colour=[186, 196, 224]), **h['goggles']}; e = lambda v: math.copysign(abs(v) ** .62, v)
        def rim(t): c, q = math.cos(t), math.sin(t); da = g['wide'] * e(c); return shell(-math.pi / 2 + da, g['at'] + g['tall'] * e(q) + (.13 * math.exp(-(da / .2) ** 2) if q < 0 else 0), g['gap'])
        T = np.linspace(0, 2 * math.pi, 41); p.tube([rim(t) for t in T], .0068, g['colour'], 6, False); p.grid([[shell(-math.pi / 2 + (q := g['wide'] * e(math.cos(t))) * k, g['at'] + g['tall'] * e(math.sin(t)) * k + (.13 * math.exp(-(q / .2) ** 2) if math.sin(t) < 0 else 0), g['gap'] * j) for t in T] for k, j in ((1.0, .9), (1.07, .3))], g['colour'], False)
        B = np.linspace(-math.pi / 2 + g['wide'], 1.5 * math.pi - g['wide'], 30); p.grid([[shell(a, g['at'] + d, o) for a in B] for d, o in ((-.1, .002), (-.09, .0075), (.09, .0075), (.1, .002))], [44, 46, 52], False, True)
    if 'chevrons' in h: # two arrow marks on the front, facing his left
        q = {**dict(at=.42, half=.028, thick=.019, step=.034, colour=[32, 84, 204]), **h['chevrons']}; m = lambda x, v: shell(-math.pi / 2 + x / rx, q['at'] + v / (rz * 1.35), .0115)
        for i in (0, 1):
            x0 = -.0445 + i * q['step']
            for s in (1, -1): p.grid([[m(x0 + .026 * t + w, s * q['half'] * (1 - t)) for t in np.linspace(0, 1, 5)] for w in (0, q['thick'])], q['colour'], False, s < 0)
    R, at = hat_space(h); p.v = [tuple(R @ np.array(q) + at) for q in p.v]; return p

def glasses(c, outside):
    """Round wire frames: a ring round each eye, a bridge over the nose and an arm back to each ear."""
    p = Piece(); wire = c.get('colour', [74, 70, 68]); y, r, t = c['y'], c['r'], c.get('wire', .0026); T = np.linspace(0, 2 * math.pi, 31); ends = []
    for x, z in c['eyes']:
        s = 1 if x > 0 else -1; turn = c.get('turn', .16) * s; p.tube([np.array([x + r * math.cos(a) * math.cos(turn), y + r * math.cos(a) * math.sin(turn), z + r * math.sin(a)]) for a in T], t, wire, 6, False); ends.append((x, z, s))
        side = np.array([x + s * r * math.cos(turn), y + r * abs(math.sin(turn)), z + .006]); ear = np.array([s * c['ear'][0], c['ear'][1], c['ear'][2]])
        p.tube([side] + [outside(side * (1 - k) + ear * k, .004) for k in np.linspace(.12, 1, 9)], t * .95, wire, 6)
    (xa, za, _), (xb, zb, _) = sorted(ends); a, b = np.array([xa + r * .97, y, za + .008]), np.array([xb - r * .97, y, zb + .008]); p.tube([a * (1 - k) + b * k + np.array([0, -.008, .009]) * math.sin(math.pi * k) for k in np.linspace(0, 1, 9)], t * 1.1, wire, 8); return p

def lanyard(c, front):
    """Flat cord from under the lapels to a clip, and a blank card in a clear holder."""
    p = Piece(); x, top = c['from']; join = c['join']; cx, cz = c['card']; hw, hh = c['half']; cord = c.get('colour', [44, 70, 150]); lay = lambda x, z, g: np.array([x, front(x, z) - g, z])
    for s in (1, -1): p.tube([lay(s * x * (1 - k) + cx * k, top * (1 - k) + join * k, .0045) for k in np.linspace(0, 1, 11)], .0036, cord, 6)
    y = min(front(cx + a, cz + b) for a in (-hw, 0, hw) for b in (-hh, 0, hh)) - .007; p.box([cx, min(y, front(cx, join) - .005), (join + cz + hh) / 2], [.0055, .004, (join - cz - hh) / 2 + .004], np.eye(3), [150, 152, 158]); p.box([cx, y, cz], [hw, .0035, hh], np.eye(3), [206, 212, 218], .4); p.box([cx, y - .0025, cz - .004], [hw * .88, .0025, hh * .78], np.eye(3), [246, 246, 244], .3); return p

def pens(c, front):
    """Pens in a chest pocket: barrel, cap button and a clip over the pocket edge."""
    p = Piece(); r = c.get('r', .0062)
    for x, low, top, col in c['each']:
        y = min(front(x + d, z) for d in (-r, 0, r) for z in np.linspace(low, top, 7)) - r * .9; p.tube([(x, y, z) for z in (low, top - .012, top - .008, top)], lambda t: r * (1, 1, .72, .6)[round(t * 3)], col, 10)
        p.box([x, y - r - .0012, (low + top) / 2 + .006], [.0016, .0012, (top - low) * .36], np.eye(3), [176, 178, 184])
    return p

def headset(c, outside):
    p = Piece(); black, grey = [38, 38, 41], [92, 94, 100]; X, Y, Zc = c['cup']; r = c.get('size', .033)
    path = []
    for t in np.linspace(0, 1, 17): a = math.pi * t; path.append(outside(np.array([math.cos(a) * (X + .006), Y + math.sin(a) * c['back'], Zc + .018 + .02 * math.sin(a)]), .009))
    p.tube(path, .0065, black, 8)
    for s in (1, -1):
        ax = np.array([s * .55, -.80, .22]); ax = ax / np.linalg.norm(ax); u = np.cross(ax, [0, 0, 1]); u /= np.linalg.norm(u); w = np.cross(u, ax); at = outside(np.array([s * X, Y, Zc]), .016); T = np.linspace(0, 2 * math.pi, 18, False)
        ring = lambda k, d: [at + ax * d + (u * math.cos(t) * .82 + w * math.sin(t) * 1.12) * r * k for t in T]
        p.grid([ring(.86, -.014), ring(1.02, -.009), ring(1.02, -.001), ring(.9, .003)], black, True); p.grid([ring(.9, .003), ring(.94, .006), ring(.88, .015), ring(.62, .018)], grey, True); n = len(p.v); p.f.append(tuple(range(n - 18, n))); p.c.append(lin(black))
        if s == 1: arm = at + ax * .012
    tip = np.array(c['mic']); pts = [arm * (1 - t) + tip * t + np.array([0, -.02, -.012]) * math.sin(math.pi * t) for t in np.linspace(0, 1, 9)]; pts = [outside(q, .011) for q in pts]
    p.tube(pts, .0028, grey, 6); d = Vector(pts[-1] - pts[-2]).normalized(); p.tube([Vector(pts[-1]) + d * k for k in (-.004, .002, .012, .02, .024)], lambda t: (.004, .0085, .0095, .008, .003)[round(t * 4)], black, 8); return p
def headphones(c, outside):
    """Big headphones hung round the neck: a padded band behind, a round cup on each side of the collar."""
    p = Piece(); black, soft, grey = [40, 40, 44], [27, 27, 30], [96, 98, 106]; X, Y, Zc = c['cup']; r = c.get('r', .046); path = []
    for t in np.linspace(0, 1, 19): a = math.pi * t; path.append(outside(np.array([math.cos(a) * (X + .032), Y + .03 + math.sin(a) ** .8 * (c['back'] - Y - .03), Zc + .03 + .035 * math.sin(a)]), .012))
    pad = np.pad(np.array(path), ((4, 4), (0, 0)), 'edge'); path = [pad[i:i + 9].mean(0) for i in range(len(path))]; p.tube(path, lambda t: .0065 + .0045 * math.sin(math.pi * t), black, 8)
    for s in (1, -1):
        ax = np.array([s * .62, -.76, .12]); ax /= np.linalg.norm(ax); u = np.cross(ax, [0, 0, 1]); u /= np.linalg.norm(u); w = np.cross(u, ax); at = outside(np.array([s * X, Y, Zc]), .026); T = np.linspace(0, 2 * math.pi, 20, False)
        ring = lambda k, d: [at + ax * d + (u * math.cos(t) * .84 + w * math.sin(t) * 1.06) * r * k for t in T]
        p.grid([ring(.5, -.022), ring(.84, -.024), ring(.98, -.018), ring(1.0, -.009), ring(.93, -.003)], soft, True); p.grid([ring(.93, -.003), ring(.97, .0), ring(.96, .012), ring(.88, .018)], black, True); p.grid([ring(.88, .018), ring(.84, .0195), ring(.8, .018)], grey, True); p.grid([ring(.8, .018), ring(.74, .0225), ring(.4, .024)], black, True); n = len(p.v); p.f.append(tuple(range(n - 20, n))); p.c.append(lin(black))
        p.tube([np.array(path[0 if s == 1 else -1]), at + w * r * 1.02 + ax * .006, at + w * r * .6 + ax * .014], .0062, grey, 6)
    return p
def bands(c, J, cast):
    """Cloth festival bands on both wrists, each with a knot and two short tails."""
    p = Piece(); T = np.linspace(0, 2 * math.pi, 18, False)
    for s in (1, -1):
        a, b = (np.array(J[k]) * [s, 1, 1] for k in ('forearm', 'hand')); d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(d, u)
        for i, (t, wide, col) in enumerate(c['each']):
            col = np.array(col, float); rows = []
            for h, g in ((-.5, .0008), (-.42, .0048), (.42, .0048), (.5, .0008)): m = a + (b - a) * t + d * wide * h; rows.append([m + (u * math.cos(q) + w * math.sin(q)) * (cast(m, u * math.cos(q) + w * math.sin(q)) + g) for q in T])
            p.grid(rows[:2], (col * .8).tolist(), True); p.grid(rows[1:3], col.tolist(), True); p.grid(rows[2:], (col * .8).tolist(), True)
            m = a + (b - a) * t; o = (u * -.2 * s - w * .98) if (np.cross(d, u) @ [0, 1, 0]) > 0 else (u * -.2 * s + w * .98); o /= np.linalg.norm(o); k = m + o * (cast(m, o) + .007); side = np.cross(o, d); p.box(k, [.006, .005, .007], [side, o, d], (col * .9).tolist(), .4)
            for e in (-1, 1): q = side * e * .45 + d * (.8 + .15 * i) + o * .3; q /= np.linalg.norm(q); p.box(k + q * .017, [.0045, .0012, .015], [np.cross(o, q) / np.linalg.norm(np.cross(o, q)), o, q], (col * (.95 if e > 0 else .75)).tolist(), .2)
    return p
def hoops(c):
    p = Piece(); r = c['r']; colour = c.get('colour', [226, 164, 52]); wire = c.get('wire', .0032)
    for x, y, z in c['at']:
        if c.get('shape') == 'diamond': # two frames, one in the other, hung from a stud; r: half the height
            for k in (1, .5):
                T = np.array([(0, 1), (.62, 0), (0, -1), (-.62, 0), (0, 1)]) * r * k; path = [T[i] * (1 - q) + T[i + 1] * q for i in range(4) for q in (0, .06, .5, .94)] + [T[4]]; p.tube([(x + (a + 0) * .8, y - a * .6 * (1 if x > 0 else -1), z - r + b - (0 if k == 1 else r * .12)) for a, b in path], wire, colour, 5, False)
            if c.get('ball'): b = c['ball']; p.tube([(x, y, z + .006 + b * (1 - k / 3)) for k in range(7)], lambda t: max(b * math.sqrt(max(0, 1 - (2 * t - 1) ** 2)), b * .08), colour, 9); continue # a round stud
            p.tube([(x, y, z + .012), (x, y, z - .001)], wire * 1.3, colour, 6); continue
        T = np.linspace(0, 2 * math.pi, 23); turn = math.radians(c.get('turn', 0)) * (1 if x > 0 else -1); w_ = [r * math.sin(t) * .92 for t in T] # "turn": degrees round the lobe, so that it is seen as a ring from the front too
        p.tube([(x + (.004 if x > 0 else -.004) * (1 - math.cos(t)) / 2 + a * math.sin(turn), y + a * math.cos(turn), z - r + r * math.cos(t)) for t, a in zip(T, w_)], wire, colour, 6, False)
    return p

def radio(c, front):
    p = Piece(); black, grey = [34, 34, 37], [66, 67, 72]; x, z = c['at']; y = front(x, z + c.get('above', .03)) - c.get('gap', .008); tall = c.get('tall', .055)
    p.box([x, y, z], [.026, .0145, tall], np.eye(3), black, .3)
    for k in range(4): p.box([x, y - .0146, z + tall * (.62 - .16 * k)], [.016, .0012, .0022], np.eye(3), grey, .3)
    p.tube([(x + .012, y, z + tall - .002), (x + .012, y, z + tall + .012)], .006, grey, 8); p.tube([(x - .014, y, z + tall - .004), (x - .014, y, z + tall + .02), (x - .014, y, z + tall + .075)], lambda t: .0062 - .002 * t, black, 8); return p
def earpiece(c, top, outside):
    """A clear tube over the ear and a coiled lead down to the radio, as door staff wear."""
    p = Piece(); black, clear = [34, 34, 37], [176, 178, 184]; a, b = np.array(c['ear']), np.array(top); T = np.linspace(0, 1, 40)
    line = np.array([outside(a * (1 - t) + b * t + np.array(c.get('bow', [0, 0, 0])) * math.sin(math.pi * t), .0125) for t in T]); pad = np.pad(line, ((4, 4), (0, 0)), 'edge'); line = np.mean([pad[k:k + len(T)] for k in range(9)], axis=0); line[0], line[-1] = a, b
    p.tube([a + np.array(q) for q in ((-.016, .006, .0), (-.004, .0, .0), (.006, -.002, -.002))], .0085, black, 8)
    turns = c.get('turns', 13); n = turns * 8; pts = []
    for i in range(n + 1):
        t = i / n; k = t * (len(T) - 1); j = min(int(k), len(T) - 2); m = line[j] + (line[j + 1] - line[j]) * (k - j); d = line[min(j + 2, len(T) - 1)] - line[max(j - 1, 0)]; d /= np.linalg.norm(d); u = np.cross(d, [0, 1, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); r = .0068 * min(1, max(0, (t - .2) * 12), max(0, (1 - t) * 14)); g = 2 * math.pi * turns * t; pts.append(m + (u * math.cos(g) + w * math.sin(g)) * r)
    p.tube(pts, .0021, clear, 4); return p
def curls(c, outside, grow):
    p = Piece()
    for s in (1, -1):
        for x, y, top, end, r, turns, ph, thick, *only in c['each']: # how thick at the root; a last number of 1 or -1 is one side only
            if only and only[0] != s: continue
            T = np.linspace(0, 1, 14 + round((6 if thick > .003 else 11) * turns)); mid = np.array([outside(grow([s * x, y, top + (end - top) * t]), r + .005) for t in T]); pad = np.pad(mid, ((5, 5), (0, 0)), 'edge'); mid = np.mean([pad[k:k + len(T)] for k in range(11)], axis=0) # a soft line down beside the face, and the ringlet goes round it
            path = [m + np.array([s * math.cos(a), math.sin(a) * .7, 0]) * r * min(1, .35 + t * 1.6) * (1 - .35 * t ** 3) for t, m in zip(T, mid) for a in [ph + (t + .035 * math.sin(t * 9 + ph)) * turns * 2 * math.pi]]
            p.tube(path, lambda t: thick * (1 - .82 * t ** 1.5) * min(1, .6 + t * 4), c['colour'], 6 if thick > .004 else 4)
    return p

def plait(c, outside):
    """A thick three-strand plait from behind the ear, over the shoulder and down the chest, a cloth tie near the end and a loose tail. Strands swap sides and depth as real ones do."""
    p = Piece(); K = np.array(c['path'], float); far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]; far /= far[-1]
    n = c.get('rows', 34); T = np.linspace(0, 1, n); mid = np.stack([np.interp(T, far, K[:, i]) for i in range(3)], 1); pad = np.pad(mid, ((3, 3), (0, 0)), 'edge'); mid = np.mean([pad[i:i + n] for i in range(7)], axis=0); mid[0], mid[-1] = K[0], K[-1]
    wide = np.interp(T, *np.array(c['wide']).T); tie = c['tie']; mid = np.array([outside(q, w * .52) if q[2] < c['rests'] else q for q, w in zip(mid, wide)]); D = np.gradient(mid, axis=0); D /= np.linalg.norm(D, axis=1, keepdims=True)
    N = np.array(c['faces'], float) - (D @ np.array(c['faces'], float))[:, None] * D; N /= np.linalg.norm(N, axis=1, keepdims=True); U = np.cross(D, N); base = np.array(c['colour'], float); sides = 10; ang = np.linspace(0, 2 * math.pi, sides, False); on = T <= tie
    def rope(path, r, flat, shade): # one lock: ridged, and streaked lighter and darker so it reads as combed hair
        d = np.gradient(path, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); rows = []
        for q, e, rr, nn in zip(path, d, r, N[:len(path)] if len(path) == on.sum() else N[-len(path):]):
            m = nn - (nn @ e) * e; m /= np.linalg.norm(m); u = np.cross(e, m); rows.append([q + (u * math.cos(t) + m * math.sin(t) * flat) * rr * (1 + (.045 if j % 2 else -.045)) for j, t in enumerate(ang)])
        for j in range(sides): k = (j + 1) % sides; p.grid([[row[j], row[k]] for row in rows], (base * shade * (1.35, .8, 1.1, .7, 1.25)[j % 5]).clip(0, 255).tolist())
    for s in range(3):
        ph = 2 * math.pi * (s / 3 + c['turns'] * T[on] / tie); w = wide[on][:, None]; rope(mid[on] + U[on] * w * .27 * np.sin(ph)[:, None] + N[on] * w * .13 * np.sin(2 * ph)[:, None], wide[on] * .27, .82, (1, .92, 1.08)[s])
    off = T >= T[on][-1] - 1e-6; t = (T[off] - T[off][0]) / (1 - T[off][0]); W_ = c['tail']
    for s, x in enumerate((-.34, 0, .34)): rope(mid[off] + U[off] * (W_ * x * np.sin(math.pi * np.clip(t * .8 + .18, 0, 1)))[:, None] + N[off] * (.004 * (s == 1)), W_ * .3 * np.interp(t, [0, .25, .6, 1], [.8, 1, .75, .06]), .8, (1, 1.1, .92)[s])
    i = int(on.sum()) - 1; R = wide[i] * .36
    for z in (-.006, .006): ring = [mid[i] + D[i] * z + (U[i] * math.cos(t) * 1.15 + N[i] * math.sin(t) * .95) * R for t in np.linspace(0, 2 * math.pi, 15)]; p.tube(ring, .0085, c['tieColour'], 6, False)
    return p
def towel(c, front):
    """A white tea towel folded over the apron band: two layers, the front one longer, with soft folds."""
    p = Piece(); x0, x1 = c['x']; hit = front
    def front(x, z): # past the edge of the waist the cloth hangs from the last point it can lie on
        for step in range(12):
            try: return hit(x - .006 * step, z) + .012 * step
            except AttributeError: pass
        return 0.
    for top, low, gap, col, dx in ((c['z'][0], c['z'][1] + .06, .006, [214, 212, 206], -.012), (c['z'][0] + .004, c['z'][1], .017, [240, 239, 234], .008)):
        rows = []
        for t in np.linspace(0, 1, 9):
            z = top + (low - top) * t; X = np.linspace(x0 + dx * t * 2, x1 + dx * t * 2, 9); y = np.array([min(front(x, z + d) for d in (-.02, 0, .02)) for x in X]); y = np.minimum(y, np.convolve(np.pad(y, 1, 'edge'), [1 / 3] * 3, 'valid')) - gap - .0045 * t ** .5 * np.sin(np.linspace(0, 1, 9) * 11 + (gap > .01) * 1.4)
            rows.append([np.array([a, b, z]) for a, b in zip(X, y)] + [np.array([a, b + .008, z]) for a, b in zip(X[::-1], y[::-1])])
        rows[0] = [q + np.array([0, .006, 0]) for q in rows[0]]; p.grid(rows, col, True, True); n = len(p.v); m = len(rows[0]); p.f += [tuple(range(n - m, n)), tuple(range(n - m * len(rows), n - m * (len(rows) - 1)))[::-1]]; p.c += [lin(col)] * 2
        if gap > .01: # the woven stripes by the hem
            for z in c.get('stripes', []): X = np.linspace(x0 + dx * 2 + .003, x1 + dx * 2 - .003, 13); p.grid([[np.array([x, min(front(x, z + e + d) for d in (-.02, 0, .02)) - gap - .0072, z + e]) for x in X] for e in (.003, -.003)], c.get('stripe', [170, 40, 52]), False)
    return p
def phone(c, front):
    p = Piece(); x, z = c['at']; y = min(front(x + a, z + b) for a in (-.03, 0, .03) for b in (0, c['tall'] * .5, c['tall'] * .95)) - .004; p.box([x, y, z], [.031, .0058, c['tall']], np.eye(3), [52, 54, 60], .3); p.box([x, y - .0052, z], [.0275, .0012, c['tall'] - .005], np.eye(3), [22, 24, 30], .2); return p

def make_kit(C, P, me, W, G, grow, to, SCALE, SOLE, out, log, jaw=None):
    """P: the finished skin. Each piece is tied to one joint, or to the cloth it sits in, and keeps its shape."""
    tri = [t.vertices[:] for t in me.loop_triangles] if len(me.loop_triangles) else (me.calc_loop_triangles(), [t.vertices[:] for t in me.loop_triangles])[1]; tree = BVHTree.FromPolygons([Vector(p) for p in P], tri); kd = KDTree(len(P)); [kd.insert(p, i) for i, p in enumerate(P)]; kd.balance()
    def outside(q, gap): # never in the skin or the cloth
        for _ in range(3):
            at, n, _, d = tree.find_nearest(Vector(q)); side = (Vector(q) - at).dot(n)
            if side >= gap: break
            q = np.array(at + n * gap)
        return np.array(q)
    front = lambda x, z: tree.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0].y
    one = lambda bone: np.eye(len(G))[G.index(bone)]; like = lambda q: W[kd.find(q)[1]]; made = []
    if 'hat' in C: p = hat(C['hat']); p.v = [tuple(grow(q)) for q in p.v]; made.append(('hat', p, one('head')))
    if 'glasses' in C: made.append(('glasses', glasses(C['glasses'], outside), one('head')))
    if 'lanyard' in C: x, z = C['lanyard']['card']; made.append(('lanyard', lanyard(C['lanyard'], front), lambda V: W[[kd.find((v[0] * .3, front(v[0] * .3, v[2]), v[2]))[1] for v in V]]))
    if 'pens' in C: x, low = C['pens']['each'][1][:2]; made.append(('pens', pens(C['pens'], front), like((x, front(x, low), low))))
    if 'curls' in C: made.append(('curls', curls(C['curls'], outside, grow), one('head')))
    if 'headset' in C: made.append(('headset', headset(C['headset'], outside), one('chest')))
    if 'headphones' in C: made.append(('headphones', headphones(C['headphones'], outside), one('chest')))
    if 'bands' in C:
        def cast(m, d): h = tree.ray_cast(Vector(m + d * .1), Vector(-d))[0]; return (np.array(h) - m) @ d
        arm_ = W[:, [i for i, n in enumerate(G) if n.startswith(('forearm', 'hand'))]].sum(1) > .9; ka = KDTree(int(arm_.sum())); [ka.insert(P[i], int(i)) for i in np.nonzero(arm_)[0]]; ka.balance() # only ever the arm's own skin, not the shirt it hangs beside
        made.append(('bands', bands(C['bands'], C['joints'], cast), lambda V: W[[ka.find(v)[1] for v in V]]))
    if 'hoops' in C: made.append(('hoops', hoops(C['hoops']), one('head')))
    if 'radio' in C: x, z = C['radio']['at']; z += .01; made.append(('radio', radio(C['radio'], front), like((x, front(x, z), z))))
    if 'plait' in C: lo, hi = C['plait']['bends']; made.append(('plait', plait(C['plait'], outside), lambda V: (lambda t: one('head') * t + one('chest') * (1 - t))(ss(lo, hi, V[:, 2])[:, None])))
    if 'towel' in C: made.append(('towel', towel(C['towel'], front), lambda V: W[[kd.find(v)[1] for v in V]]))
    if 'phone' in C: x, z = C['phone']['at']; made.append(('phone', phone(C['phone'], front), like((x, front(x, z), z))))
    if 'vest' in C or 'chain' in C:
        from hivis import vest, chain
        def cloth(q, k): near = kd.find_n(q, k); d = np.array([x[2] for x in near]); f = np.exp(-(d / max(d.mean(), .004)) ** 2); w = (W[[x[1] for x in near]] * f[:, None]).sum(0); return w / w.sum()
        if 'vest' in C: p, w = vest(C['vest'], Piece, tree, cloth); made.append(('vest', p, w))
        if 'chain' in C: made.append(('chain', chain(C['chain'], Piece, tree), lambda V: np.array([cloth(v, 12) for v in V])))
    if 'uniform' in C:
        from remodel import uniform
        def cloth_(q, k=14): near = kd.find_n(q, k); d = np.array([x[2] for x in near]); f = np.exp(-(d / max(d.mean(), .004)) ** 2); w = (W[[x[1] for x in near]] * f[:, None]).sum(0); return w / w.sum()
        for name, p, on in uniform(C['uniform'], Piece, tree, outside, front, grow): made.append((name, p, one('head') if on == 'head' else (lambda V: np.array([cloth_(v) for v in V])) if on == 'cloth' else cloth_(on[1])))
    if 'helmet' in C or 'harness' in C: # these take a weight for every point, and the chin strap goes down with the chin
        from rigging import Worn, helmet, harness
        def share(q, k=16): near = kd.find_n(q, k); d = np.array([x[2] for x in near]); f = np.exp(-(d / max(d.mean(), .004)) ** 2); w = (W[[x[1] for x in near]] * f[:, None]).sum(0); return w / w.sum()
        def drop(q, k=10): near = kd.find_n(q, k); return np.mean([jaw[x[1]] for x in near], 0) if jaw is not None else np.zeros(3)
        if 'helmet' in C: X = Worn(Piece, tree, lambda q: one('head'), drop); p = helmet(C['helmet'], Piece, X); made += [('helmet', p, one('head')), ('strap', X.p, np.array(X.w), np.array(X.j))]
        if 'harness' in C: X = Worn(Piece, tree, share); harness(C['harness'], X); made.append(('harness', X.p, np.array(X.w))); ring = to(X.clip_on - np.array([0, 0, SOLE])) * SCALE
    if 'earpiece' in C: # tied to the head at the ear and to the vest at the radio, and gives in between
        c, r = C['earpiece'], C['radio']; x, z = r['at']; top = (x - .014, front(x, z + .01 + r.get('above', .03)) - r.get('gap', .008) - .004, z + .01 + r.get('tall', .055) + .004); low_ = like((x, front(x, z), z)); hi_z = c['ear'][2]
        made.append(('earpiece', earpiece(c, top, outside), lambda V: (lambda t: one('head') * t + low_ * (1 - t))(ss(top[2], hi_z - .02, V[:, 2])[:, None])))
    arr = dict(P=[], N=[], C=[], W=[], T=[]); n0 = 0; moves = []
    for name, p, w, *drops in made:
        m = bpy.data.meshes.new(name); m.from_pydata(p.v, [], p.f); col = np.array(p.c); b = bmesh.new(); b.from_mesh(m); own = b.verts.layers.int.new('v') if not callable(w) and w.ndim > 1 else None; own and [v.__setitem__(own, i) for i, v in enumerate(b.verts)]; lay = b.faces.layers.int.new('c')
        for i, f in enumerate(b.faces): f[lay] = i
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.triangulate(b, faces=b.faces); b.to_mesh(m); which = [f[lay] for f in b.faces]; from_ = np.array([v[own] for v in b.verts]) if own else None; b.free()
        m.polygons.foreach_set('use_smooth', [True] * len(m.polygons)); name == 'curls' or m.set_sharp_from_angle(angle=math.radians(42)); N = np.array([q.vector[:] for q in m.corner_normals]); L = np.array([l.vertex_index for l in m.loops]); V = np.array([v.co[:] for v in m.vertices]);
        if name == 'curls': soft = C['curls'].get('soft', 0); q = V[L]; away = np.stack([np.sign(q[:, 0]), np.full(len(q), -.55), np.full(len(q), .15)], 1); N = N * (1 - soft) + away / np.linalg.norm(away, axis=1, keepdims=True) * soft; N /= np.linalg.norm(N, axis=1, keepdims=True) # lit as one soft lock of hair, not as separate shiny ropes
        cc = np.repeat(col[which], 3, 0)
        key = np.concatenate([L[:, None], (N * 50).round(), (cc * 999).round()], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        arr['P'].append(to(V[L[first]] - np.array([0, 0, SOLE])) * SCALE); arr['N'].append(to(N[first])); arr['C'].append(cc[first]); arr['W'].append(w(V[L[first]]) if callable(w) else np.tile(w, (len(first), 1)) if from_ is None else w[from_[L[first]]]); moves.append(to(drops[0][from_[L[first]]]) * SCALE if drops else np.zeros((len(first), 3))); arr['T'].append(inv.reshape(-1, 3) + n0); n0 += len(first); log('kit', name, len(m.polygons), 'triangles')
    if any(np.abs(q).max() > 1e-5 for q in moves): arr['J'] = moves
    np.savez(out, rough=C.get('kitRough', .48), **({'ring': ring} if 'harness' in C else {}), **{k: np.concatenate(v) for k, v in arr.items()})
