"""What a rigger wears: climbing helmet with its chin strap, and a full harness with rope, pouch and spanners. For kit.py, in the raw figure's own space.
Straps lie on the cloth and take their weights from it, one set for each slice, so they bend with the body and keep their width. Rings, buckles and what hangs from the belt are stiff and go with the one place they are fixed to."""
import math, numpy as np
from mathutils import Vector
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
WEB, PAD, RED, STEEL, HEMP, AMBER, DARK = [36, 36, 40], [46, 46, 51], [196, 34, 40], [176, 182, 190], [186, 152, 108], [226, 112, 34], [40, 40, 44]
unit = lambda v: np.asarray(v, float) / max(1e-9, np.linalg.norm(v))

def spline(pts, n):
    """Evenly spaced points on a soft curve through pts."""
    p = np.array(pts, float); q = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]); out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]
        for t in np.linspace(0, 1, 16, False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out = np.array(out + [p[-1]]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(out, axis=0), axis=1))]); return np.stack([np.interp(np.linspace(0, s[-1], n), s, out[:, k]) for k in range(3)], 1)

class Worn:
    """Pieces with a weight for every point."""
    def __init__(self, Piece, tree, weigh, jaw=None): self.p = Piece(); self.tree, self.weigh, self.jaw = tree, weigh, jaw; self.w, self.j = [], []; self.fix = None
    def done(self, w=None, j=None): # everything added since the last call takes these
        n = len(self.p.v) - len(self.w); w = self.fix if w is None else w
        self.w += list(np.tile(w, (n, 1)) if np.ndim(w) == 1 else w); self.j += list(np.zeros((n, 3)) if j is None else j)
    def skin(self, q): at, n, _, _ = self.tree.find_nearest(Vector(q)); return np.array(at), np.array(n)
    def lie(self, pts, closed=False, soft=3):
        """The path laid on the cloth: middles, ways out of the cloth."""
        a = [self.skin(q) for q in pts]; at, n = np.array([x[0] for x in a]), np.array([x[1] for x in a])
        for _ in range(soft):
            pad = lambda v: np.concatenate([v[-1:], v, v[:1]]) if closed else np.concatenate([v[:1], v, v[-1:]])
            m, k = pad(at), pad(n); at = at * .5 + (m[:-2] + m[2:]) * .25; n = n * .4 + (k[:-2] + k[2:]) * .3
        n /= np.linalg.norm(n, axis=1, keepdims=True); return at, n
    def ribbon(self, pts, half, gap, thick, colour, closed=False, jaw=False, hug=1., taper=0):
        """A strap lying on the cloth. half: half its width, one number or one for each point."""
        at, n = self.lie(pts, closed); N = len(at); half = np.broadcast_to(half, (N,)).astype(float); rows, W, J = [], [], []
        for i in range(N):
            d = unit(at[(i + 1) % N if closed else min(i + 1, N - 1)] - at[(i - 1) % N if closed else max(i - 1, 0)]); s = unit(np.cross(d, n[i])); h = half[i] * (1 - taper * (1 if i in (0, N - 1) and not closed else 0)); row = []
            for x, up in ((-1, 0), (-.93, 1), (0, 1.06), (.93, 1), (1, 0)):
                q = at[i] + s * h * x; b, m = self.skin(q); side = (q - b) @ m; low = q + m * (gap * .35 - side) if side < gap * .35 or hug == 1 else q # the edges follow the cloth too
                row.append(low * 1. + n[i] * (gap * .65 if up else -.002) + n[i] * thick * up)
            top = at[i] + n[i] * gap; row = [q if (q - top) @ n[i] > -half[i] * .9 else q for q in row]; rows.append(row); w = self.weigh(at[i]); W += [w] * 5; J += [self.jaw(at[i]) if jaw and self.jaw else np.zeros(3)] * 5
        n0 = len(self.p.v); self.p.grid(rows + ([rows[0]] if closed else []), colour)
        if closed: W += W[:5]; J += J[:5]
        else: k = len(self.p.v); self.p.f += [tuple(range(n0, n0 + 5))[::-1], tuple(range(k - 5, k))]; from kit import lin; self.p.c += [lin(colour)] * 2
        self.done(W, J); return at, n
    def tube(self, pts, r, colour, sides=6, closed=False, stripe=None):
        """A bent bar or a rope; stripe is a second colour wound round it."""
        from kit import lin
        pts = np.array(pts, float); N = len(pts); rows = []; up = np.array([.31, .2, .93])
        for i in range(N):
            d = unit(pts[(i + 1) % N if closed else min(i + 1, N - 1)] - pts[(i - 1) % N if closed else max(i - 1, 0)]); a = unit(np.cross(d, up)); up = np.cross(a, d); rows.append([pts[i] + (a * math.cos(t) + up * math.sin(t)) * r for t in np.linspace(0, 2 * math.pi, sides, False)])
        first = len(self.p.c)
        if closed: # joined with whatever turn the frame picked up on the way round
            k = int(np.argmin([np.linalg.norm(np.array(rows[-1][0]) + (pts[0] - pts[-1]) - rows[0][s]) for s in range(sides)])); rows.append([rows[0][(s + k) % sides] for s in range(sides)])
        self.p.grid(rows, colour, True)
        if stripe:
            for i in range(first, len(self.p.c)): row, c = divmod(i - first, sides); self.p.c[i] = lin(stripe if (row + c) % 3 == 0 else colour)
        if not closed: n = len(self.p.v); self.p.f += [tuple(range(n - sides, n)), tuple(range(n - sides * N, n - sides * N + sides))[::-1]]; self.p.c += [lin(colour)] * 2
    def plate(self, outline, at, u, v, n, thick, colour):
        """A flat shape cut out of metal: outline in u, v."""
        from kit import lin
        o = np.array(outline, float); k = len(o); mid = lambda h: [at + u * a + v * b + n * h for a, b in o]; n0 = len(self.p.v); self.p.v += [tuple(q) for q in mid(-thick) + mid(thick)]
        self.p.f += [tuple(range(n0, n0 + k))[::-1], tuple(range(n0 + k, n0 + 2 * k))] + [(n0 + a, n0 + (a + 1) % k, n0 + k + (a + 1) % k, n0 + k + a) for a in range(k)]; self.p.c += [lin(colour)] * (k + 2)
rounded = lambda w, h, r, n=4: [(sx * (w - r) + r * math.cos(a), sy * (h - r) + r * math.sin(a)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in np.radians(np.linspace(a0, a0 + 90, n))]

def helmet(h, Piece, X):
    """X: a Worn with the jaw in it, for the strap. Rim level at `at`, higher in front, low behind the ears."""
    from kit import lin
    rx, ry = h['half']; rz = h['tall']; at = np.array(h['at'], float); p = Piece(); N = 48; A = np.linspace(0, 2 * math.pi, N, False); white = h.get('colour', [240, 240, 238]); tip = math.radians(h.get('tip', 0)); R = np.array([[1, 0, 0], [0, math.cos(tip), -math.sin(tip)], [0, math.sin(tip), math.cos(tip)]])
    back = lambda a: float(ss(-.35, .75, math.sin(a))) # 0 in front, 1 behind
    low = lambda a: -h.get('back', .06) * back(a) + h.get('arch', .012) * math.exp(-((math.sin(a) + .02) / .3) ** 2)
    def shell(a, u, out=0): # u 0 at the rim line, 1 at the crown, below 0 down to the edge
        if u < 0: k = -u; z = low(a) * k; f = 1 - .035 * back(a) * k ** 2; return np.array([(rx + out) * math.cos(a) * f, (ry + out) * math.sin(a) * f, z])
        c = math.cos(u * math.pi / 2) ** .80; z = rz * math.sin(u * math.pi / 2) ** .95; x = rx * math.cos(a) * c; y = ry * math.sin(a) * c; ridge = .0036 * (1 - float(ss(.03, .075, abs(x)))) * float(ss(.15, .6, u)); m = unit([x / rx ** 2, y / ry ** 2, z / rz ** 2 + 1e-6]); return np.array([x, y, z]) + m * (out + ridge)
    us = [-1, -.66, -.33, 0] + list(np.linspace(.07, .97, 13)); p.grid([[shell(a, u) for a in A] for u in us], white, True); p.add([shell(a, .97) for a in A] + [np.array([0, 0, rz + .0036])], [(i, (i + 1) % N, N) for i in range(N)], white)
    lip = lambda o, z: [shell(a, -1, o) + [0, 0, z] for a in A]
    p.grid([lip(0, .012), lip(.006, .006), lip(.008, 0), lip(.005, -.004), lip(-.004, -.004)], white, True, True); p.grid([lip(-.004, -.004), lip(-.007, -.010), lip(-.016, -.010), lip(-.018, .02)], DARK, True, True); p.grid([[shell(a, u, -.014) for a in A] for u in (-.6, 0, .4, .8)], DARK, True, True)
    def frame(a, u): o = shell(a, u, .0008); e, f = unit(shell(a + .02, u) - shell(a - .02, u)), unit(shell(a, min(.96, u + .03)) - shell(a, u - .03)); return o, e, f, unit(np.cross(e, f))
    def patch(corners, colour, out=.0014, n=5): # a flat shape that lies on the shell: corners in (angle, up)
        c = np.array(corners, float); p.grid([[shell(*((c[0] * (1 - s) + c[1] * s) * (1 - t) + (c[3] * (1 - s) + c[2] * s) * t), out) for s in np.linspace(0, 1, n)] for t in np.linspace(0, 1, n)], colour)
    a0 = -math.pi / 2 + h.get('badge', 0); w, d, k = .15, .10, .13 # two chevrons, points to their left
    for s in (-.10, .13): patch([(a0 + s - w, .17), (a0 + s, .17), (a0 + s + d + .02, .17 + k), (a0 + s + d + .02 - w, .17 + k)], [28, 84, 214]); patch([(a0 + s + d + .02 - w, .17 + k), (a0 + s + d + .02, .17 + k), (a0 + s, .17 + 2 * k), (a0 + s - w, .17 + 2 * k)], [28, 84, 214])
    for s in (1, -1):
        side = lambda a: a if s > 0 else math.pi - a
        for i in range(3): # vents
            o, e, f, m = frame(side(-.34 + .22 * i), .47 + .03 * (i == 1)); v = unit(f - e * s * .35); u = np.cross(v, m); T = np.linspace(0, 2 * math.pi, 14, False); p.grid([[o + (u * math.cos(t) * .0075 + v * (math.sin(t) * .0075 + math.copysign(.011, math.sin(t)))) * q + m * z for t in T] for q, z in ((1.12, -.001), (1.05, .0022), (.8, .0012), (.02, .0010))], DARK, True)
        c = [(-.62, .13), (-.32, .11), (-.40, .40), (-.50, .40)]; patch([(side(a), u) for a, u in (c if s > 0 else c)], DARK, .005, 6); patch([(side(a), u) for a, u in ((-.66, .11), (-.29, .09), (-.38, .43), (-.52, .43))], [206, 207, 208], .002, 6)
        o, e, f, m = frame(side(.02), .06); T = np.linspace(0, 2 * math.pi, 10, False); p.grid([[o + (e * math.cos(t) + f * math.sin(t)) * .0045 * q + m * z for t in T] for q, z in ((1, 0), (.9, .002), (.1, .0024))], [88, 92, 100], True)
    p.v = [tuple(R @ np.array(q) + at) for q in p.v]
    q = h['strap']; j = np.array(q['join']); c = np.array(q['chin'])
    for s in (1, -1):
        m = np.array([s, 1, 1])
        for start in (q['front'], q['behind']): X.ribbon(spline([np.array(v) * m for v in start] + [j * m, (j * .72 + np.array(q['way'][0]) * .28) * m], 14), .0062, .0035, .0022, WEB, jaw=True)
        at_, n_ = X.skin(j * m); d = unit(np.array(q['way'][0]) - j); u = unit(np.cross(d * m, n_)); X.plate(rounded(.010, .015, .004), at_ + n_ * .008, u, unit(d * m), n_, .004, [58, 58, 63]); X.done(X.weigh(at_), [X.jaw(at_)] * (len(X.p.v) - len(X.j)))
    X.ribbon(spline([j * [-1, 1, 1]] + [np.array(v) * [-1, 1, 1] for v in q['way']] + [c] + [np.array(v) for v in q['way'][::-1]] + [j], 34), .0062, .0035, .0024, WEB, jaw=True)
    return p

def harness(h, X):
    """Full body: shoulder straps to a chest ring, a waist belt with hip pads, leg loops, and what hangs from the belt."""
    tree = X.tree; Y0, belt = h['middle'], h['belt']
    def round_at(z, a, r=.26, cx=0, cy=Y0): # the cloth at this height, seen from outside; a 0 in front, plus to their left
        d = np.array([math.sin(a), -math.cos(a), 0]); hit = tree.ray_cast(Vector(np.array([cx, cy, z]) + d * r), Vector(-d))[0]; return np.array(hit) if hit else np.array([cx, cy, z]) + d * .1
    tilt = lambda a: belt + h.get('dip', .012) * (1 - math.cos(a)) / 2 # a little higher behind
    # belt: pads at the hips edged in red, the webbing over them
    for s in (1, -1):
        B = np.linspace(.62, 2.5, 18) * s; H = np.array([.030 + .016 * float(ss(0, .3, t)) * float(ss(1, .8, t)) for t in np.linspace(0, 1, 18)]); path = [round_at(tilt(a), a) for a in B]; X.ribbon(path, H + .0055, .005, .005, RED); X.ribbon(path, H, .009, .004, PAD)
    N = 40; X.ribbon([round_at(tilt(a), a) for a in np.linspace(0, 2 * math.pi, N, False)], .0215, .0145, .0032, WEB, closed=True)
    def keeper(a, colour, half=.0075, wide=.026): X.ribbon([round_at(tilt(a + d), a + d) for d in np.linspace(-half / .15, half / .15, 4)], wide, .0165, .0036, colour)
    for s in (1, -1): keeper(.74 * s, RED)
    def spot(q, up=(0, 0, 1)): a, n = X.skin(q); n = unit(n); v = unit(np.array(up, float) - n * (np.array(up, float) @ n)); return a, n, unit(np.cross(v, n)) * 1., v # place, out, to their left, up
    def buckle(q, w, hgt, r=.0032, gap=.021, bar=True, up=(0, 0, 1)):
        a, n, u, v = spot(q, up); a = a + n * gap; X.tube([a + u * x + v * y for x, y in rounded(w, hgt, min(w, hgt) * .45)], r, STEEL, 6, True)
        if bar: X.tube([a - u * w * .62 , a + u * w * .62], r * .8, STEEL, 6)
        X.done(X.weigh(X.skin(q)[0])); return a, n, u, v
    front = round_at(tilt(0), 0); buckle(front, .028, .027, .0042)
    for s in (1, -1):
        buckle(round_at(tilt(1.12 * s), 1.12 * s), .013, .025); q = round_at(tilt(1.5 * s), 1.5 * s); a, n, u, v = spot(q); X.tube([a + n * (.016 + .034 * math.sin(t)) + v * (.026 * math.cos(t)) for t in np.linspace(0, math.pi, 12)], .0036, STEEL, 6); X.done(X.weigh(a)) # side rings
    # shoulders to the ring
    ring = np.array(h['ring']); S = h['shoulder'] # points over the shoulder from the back down to the chest, their left
    for s in (1, -1):
        m = np.array([s, 1, 1]); over = [np.array(v) * m for v in S]; whole = spline(over + [ring + [s * .012, 0, .012]], 40); pad = whole[4:25]; X.ribbon(pad, .0275, .004, .005, RED, taper=.35); X.ribbon(whole[5:24], .0225, .0075, .004, PAD, taper=.35); X.ribbon(whole, .0165, .0115, .003, WEB)
        for i in h.get('bands', (15, 24)): X.ribbon(whole[i:i + 3], .0215, .0135, .0036, RED)
        if s > 0: i = 20; a, n, u, v = spot(whole[i], whole[i - 1] - whole[i + 1]); X.tube([a + n * .021 + u * x + v * y for x, y in rounded(.023, .015, .006)], .0030, STEEL, 6, True); X.done(X.weigh(a))
        back = spline([over[0], np.array(h['back'][0]) * m, np.array(h['back'][1]) * m, np.array(h['back'][2]) * m], 22); X.ribbon(back, .0165, .006, .003, WEB)
    # chest ring, short strap with its stitches, carabiner down to the belt
    a, n, u, v = spot(ring); a = a + n * .019; X.tube([a + u * (.026 * math.sin(t)) + v * (.006 + .030 * math.cos(t) if math.cos(t) > 0 else .006 + .018 * math.cos(t) * 1.) for t in np.linspace(-2.1, 2.1, 20)], .0042, STEEL, 7); X.tube([a - u * .030 - v * .004, a + u * .030 - v * .004], .0042, STEEL, 7); X.done(X.weigh(ring)); X.clip_on = a + v * .030 # what a rope is made fast to
    line = lambda z0, z1, k: [round_at(z, 0) for z in np.linspace(z0, z1, k)]; X.ribbon(line(ring[2] + .012, ring[2] - .062, 9), .0165, .010, .0032, WEB)
    for z in (-.030, -.038): X.ribbon([round_at(ring[2] + z + d, 0) for d in (-.0014, 0, .0014)], .0125, .0128, .0014, RED)
    def biner(top, n, u, v, tall, wide, r, colour, gate):
        P = [top + u * x + v * (y - tall) for x, y in rounded(wide, tall, wide * .92, 6)]; X.tube(P, r, colour, 7, True); g = top + u * wide - v * tall; X.tube([g + v * tall * k for k in (-.30, -.1, .1, .34)], r * 1.55, gate, 8)
    top = round_at(ring[2] - .056, 0); a, n, u, v = spot(top); biner(a + n * .020, n, u, v, h.get('biner', .041), .021, .0036, STEEL, RED); X.done(X.weigh(top))
    X.ribbon(line(ring[2] - .056 - 2 * h.get('biner', .041) + .016, belt + .008, 6), .0155, .0165, .0032, WEB)
    # legs: a loop round each thigh, higher outside, and a strap from the buckle to it
    lx, ly, lz, rise = h['leg']
    for s in (1, -1):
        def thigh(a, dz=0): z = lz + rise * math.sin(a) + dz; return round_at(z, a * s, .14, lx * s, ly)
        def inner(a): # between the legs a ray from outside starts in the other thigh, so it goes from the middle
            q = np.array([lx * s, ly, lz + rise * math.sin(a)]); d = Vector([math.sin(a) * s, -math.cos(a), 0]); hit = tree.ray_cast(Vector(q), d)[0]; return np.array(hit) if hit else thigh(a)
        X.ribbon([inner(a) for a in np.linspace(0, 2 * math.pi, 26, False)], .0205, .0055, .0032, WEB, closed=True); X.ribbon([inner(a) for a in np.linspace(.25, .95, 7)], .0225, .008, .0034, PAD)
        end = inner(.12); X.ribbon(spline([front + [s * .018, 0, -.018], np.array(tree.ray_cast(Vector((s * .05, -1, (belt + lz) / 2)), Vector((0, 1, 0)))[0]), end], 14), .0165, .0085, .0032, WEB)
        for k in (.62, .70): q0 = front * (1 - k) + end * k; X.ribbon([np.array(tree.ray_cast(Vector((q0[0], -1, q0[2] + d)), Vector((0, 1, 0)))[0]) for d in (-.0014, 0, .0014)], .012, .0108, .0014, RED)
        q = inner(.98); a, n, u, v = spot(q); X.tube([a + n * .014 + u * x + v * y for x, y in rounded(.014, .024, .006)], .0032, STEEL, 6, True); X.done(X.weigh(q))
    def clear(a, z0, z1): # how far out something has to hang to miss the hip and thigh all the way down
        d = np.array([math.sin(a), -math.cos(a)]); return max(((round_at(z, a + s)[:2] - [0, Y0]) @ d) for z in np.linspace(z0, z1, 12) for s in (-.09, 0, .09))
    def out_to(q, n, gap): return q + n * max(0, gap - ((q - [0, Y0, 0]) @ n))
    # their right hip: rope in a coil on a clip
    hang = h['hang']; q = round_at(tilt(-hang), -hang); a, n, u, v = spot(q); v = np.array([0, 0, 1.]); n = unit([n[0], n[1], 0]); u = np.cross(v, n); w = X.weigh(q); o = out_to(a + n * .026 - v * .012, n, clear(-hang, belt, belt - .31) + .012); biner(o, n, u, v, .042, .018, .0036, STEEL, RED); k = o - v * .078
    for i, (x, y, l) in enumerate(((0, 0, .215), (.010, .011, .185), (-.009, .012, .160), (.005, -.009, .198))):
        L = l / 2; X.tube([k + u * (x + (.029 + .005 * i) * math.sin(t) * (.55 + .45 * (1 - math.cos(t)) / 2)) + n * (y + .006) - v * (L - L * math.cos(t)) for t in np.linspace(0, 2 * math.pi, 22, False)], .0074, HEMP, 6, True, [150, 116, 78])
    X.tube([k - v * (.028 + .0088 * t / (2 * math.pi)) + u * .0225 * math.cos(t) + n * (.008 + .0205 * math.sin(t)) for t in np.linspace(0, 8 * math.pi, 40)], .0066, HEMP, 6, False, [150, 116, 78]); X.done(w)
    # their left hip: pouch with a spanner in it, and one hanging from an orange clip
    q = round_at(tilt(h['pouch']), h['pouch']); a, n, u, v = spot(q); v = np.array([0, 0, 1.]); n = unit([n[0], n[1], 0]); u = np.cross(v, n); w = X.weigh(q); o = out_to(a + n * .040 - v * .066, n, clear(h['pouch'], belt, belt - .10) + .022); T = rounded(.039, .021, .011, 3); body = [[o + u * x * g + n * y * g + v * z for x, y in T] for z, g in ((.053, .985), (-.024, .99), (-.050, .93), (-.060, .80))]
    X.p.grid(body, [44, 43, 46], True); m = len(X.p.v); from kit import lin; X.p.f.append(tuple(range(m - len(T), m))); X.p.c.append(lin([44, 43, 46])); X.p.grid([[o + u * x * g + n * y * g + v * z for x, y in T] for z, g in ((.044, 1.02), (.046, 1.06), (.056, 1.06), (.057, .96), (.038, .92))], AMBER, True); X.p.add([o + u * x * .92 + n * y * .92 + v * .040 for x, y in T], [tuple(range(len(T)))], [24, 24, 26])
    X.p.grid([[o + v * .066 - n * .026 + u * x + v * z + n * k for x, k in ((-.02, 0), (-.02, .006), (.02, .006), (.02, 0))] for z in (.012, -.03)], [44, 43, 46])
    def spanner(c, u, v, n, long, colour):
        jaw = lambda at, up: [(at[0] + r * math.cos(t), at[1] + up * r * math.sin(t)) for r, ts in ((.0250, np.linspace(math.radians(50), math.radians(-230), 12)), (.0118, np.linspace(math.radians(-218), math.radians(38), 7))) for t in ts]
        for e, up in ((long / 2, 1), (-long / 2, -1)): X.plate(jaw((0, e), up) if up > 0 else jaw((0, e), up)[::-1], c, u, v, n, .0036, colour)
        X.plate([(-.0080, -long / 2 + .018), (.0080, -long / 2 + .018), (.0080, long / 2 - .018), (-.0080, long / 2 - .018)], c, u, v, n, .0021, colour)
    spanner(o + v * .062 - u * .006, u, unit(v + u * .06), n, .125, STEEL); X.done(w)
    q = round_at(tilt(h['clip']), h['clip']); a, n, u, v = spot(q); v = np.array([0, 0, 1.]); n = unit([n[0], n[1], 0]); u = np.cross(v, n); w = X.weigh(q); o = out_to(a + n * .026 - v * .014, n, clear(h['clip'], belt, belt - .25) + .012); biner(o, n, u, v, .040, .018, .0040, AMBER, [200, 92, 26]); spanner(o - v * .160 + n * .003, u, v, n, .132, STEEL); X.done(w)
