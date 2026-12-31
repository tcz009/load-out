"""Lambden Palace: the game's own made-up old London theatre. Blender, in the background:
Blender -b --factory-startup -P scripts/bake-lambden-palace.py -- OUT_DIR [shots]
Every shape and texture is generated here. Nothing is copied from a real building.
"""
import bpy, math, random, sys, os
import numpy as np
from math import pi, sin, cos
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
A = sys.argv[sys.argv.index('--')+1:]; OUT = A[0]; SHOTS = 'shots' in A
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(166); R = np.random.default_rng(166)

# ---------- small seamless textures ----------
def noise(n, cells, seed):
    r = np.random.default_rng(seed); g = r.random((cells, cells)); t = np.arange(n)*cells/n
    i = t.astype(int); f = t-i; f = f*f*(3-2*f); j = (i+1) % cells
    a = g[np.ix_(i, i)]*(1-f)[None]+g[np.ix_(i, j)]*f[None]; b = g[np.ix_(j, i)]*(1-f)[None]+g[np.ix_(j, j)]*f[None]
    return a*(1-f)[:, None]+b*f[:, None]
def courses(n, cols, rows, joint, cols_rgb, joint_rgb, seed, chip=0., soft=2., wobble=.9, corners=False):
    """Running-bond courses: colour and height, both seamless."""
    r = np.random.default_rng(seed); y, x = np.mgrid[0:n, 0:n]; ch = n/rows; cw = n/cols
    row = (y/ch).astype(int); xs = (x+(row % 2)*cw/2) % n; col = (xs/cw).astype(int)
    dx = np.minimum(xs % cw, cw-xs % cw); dy = np.minimum(y % ch, ch-y % ch)
    d = np.minimum(dx, dy)+(noise(n, 64, seed+1)-.5)*joint*wobble
    face = np.clip((d-joint)/soft, 0, 1)
    pick = r.integers(0, len(cols_rgb), (rows, cols)); tone = 1+(r.random((rows, cols))-.5)*.22
    c = np.array(cols_rgb)[pick[row, col]]*tone[row, col][..., None]
    c = c*(.86+.2*noise(n, 32, seed+2)+.14*noise(n, 8, seed+3)-.03)[..., None]
    c = c*(1+.10*np.clip((ch*.35-(y % ch))/(ch*.35), 0, 1))[..., None]       # light top edge
    c = c*(1-.16*np.clip(((y % ch)-ch*.7)/(ch*.3), 0, 1))[..., None]          # dirt low down
    if chip:
        m = (noise(n, 24, seed+5) > 1-chip) & (d < ch*.32)
        if corners: m &= (dx+dy < ch*.3)
        c[m] = np.array(joint_rgb)*1.12; face = np.where(m, face*.35, face)
    return np.array(joint_rgb)*(1-face[..., None])+c*face[..., None], face
def image(name, rgb, q=82):
    n, m = rgb.shape[:2]; im = bpy.data.images.new(name, m, n); px = np.ones((n, m, 4), np.float32)
    px[..., :3] = np.clip(rgb, 0, 1)[::-1]; im.pixels.foreach_set(px.ravel())
    p = os.path.join(OUT, name+'.jpg'); im.filepath_raw = p; im.file_format = 'JPEG'
    bpy.context.scene.render.image_settings.quality = q; im.save(filepath=p, quality=q); bpy.data.images.remove(im)
    return bpy.data.images.load(p)
def normal(name, h, strength):
    h = h.reshape(h.shape[0]//2, 2, h.shape[1]//2, 2).mean((1, 3))
    gx = (np.roll(h, -1, 1)-np.roll(h, 1, 1))*strength; gy = (np.roll(h, 1, 0)-np.roll(h, -1, 0))*strength
    v = np.dstack([-gx, -gy, np.ones_like(h)]); v /= np.linalg.norm(v, axis=2, keepdims=True); im = image(name, v*.5+.5, 80)
    im.colorspace_settings.name = 'Non-Color'; return im
def srgb(h): return [int(h[i:i+2], 16)/255 for i in (0, 2, 4)]
c, h = courses(512, 8, 24, 1.1, [srgb(k) for k in ('d79a4c', 'c98a40', 'e0a95c', 'cf9147', 'b97a3a', 'd8a052')], srgb('a58a68'), 3, .1)
brick = image('lambden-brick', c), normal('lambden-brick-n', h, 1.3)
c, h = courses(512, 6, 12, 1.3, [srgb(k) for k in ('12695f', '0f5f58', '177469', '0d564f')], srgb('8f866c'), 11, .32, 3., .15, True)
tile = image('lambden-tile', c), normal('lambden-tile-n', h, .8)
c, h = courses(512, 8, 12, .8, [srgb(k) for k in ('2f7478', '276669', '3a8285', '2c6c74', '34787a')], srgb('17393d'), 23, .04, 3.)
slate = image('lambden-slate', c), normal('lambden-slate-n', h, 1.2)
g = noise(256, 6, 31)*.10+noise(256, 48, 32)*.10+noise(256, 128, 33)*.06; pits = noise(256, 40, 34) > .90
c = np.array(srgb('e6d3ae'))*(.86+g)[..., None]; c[pits] *= .86; stone = image('lambden-stone', c), None
c, h = courses(256, 2, 4, .9, [srgb('a59a8c'), srgb('978d82'), srgb('b0a596')], srgb('6d665e'), 41); paving = image('lambden-paving', c), None
# What shows behind the glass: a warm foyer, swagged curtains and soft lamps.
n = 256; y, x = np.mgrid[0:n, 0:n]/(n-1.); warm = np.array(srgb('dc9440')); glow = .34+.66*np.exp(-((x-.5)**2/.10+(y-.42)**2/.16))
c = warm*glow[..., None]
for by in (.62, .84): c *= (1-.32*np.exp(-((y-by-.05*np.cos((x-.5)*3))/.018)**2))[..., None]
edge = .13+.10*np.clip(1-y*1.5, 0, 1)**1.5
for s in (x, 1-x):
    m = np.clip((edge-s)/.012, 0, 1)[..., None]; f = (.55+.45*np.sin(s*150))[..., None]; c = c*(1-m)+np.array(srgb('74224a'))*(.55+.6*f)*m
top = .12+.045*np.abs(np.sin(x*pi*5)); m = np.clip((top-y)/.01, 0, 1)[..., None]; c = c*(1-m)+np.array(srgb('6c1f45'))*(.6+.5*(y/top))[..., None]*m
for lx, ly, lr in ((.5, .30, .030), (.445, .33, .022), (.555, .33, .022), (.28, .52, .02), (.72, .52, .02), (.5, .56, .02)):
    d = np.hypot(x-lx, y-ly); c += np.array([1., .82, .5])*(np.exp(-(d/lr)**2)*.9+np.exp(-(d/(lr*3))**2)*.35)[..., None]
foyer = image('lambden-foyer', c, 84), None

# ---------- materials ----------
SCALE = {}; V = {}; F = {}; M = {}; SM = {}
def mat(name, col, rough=.7, metal=0., emit=0., tex=None, size=3., bump=.8):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*col, 1); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = tex[0]; nt.links.new(t.outputs[0], p.inputs['Base Color'])
        if emit: nt.links.new(t.outputs[0], p.inputs['Emission Color'])
        if tex[1]:
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = tex[1]; k = nt.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value = bump
            nt.links.new(t.outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], p.inputs['Normal'])
        SCALE[name] = size
    elif emit: p.inputs['Emission Color'].default_value = (*col, 1)
    if emit: p.inputs['Emission Strength'].default_value = emit
    M[name] = m; V[name] = []; F[name] = []; SM[name] = []; return name
def lin(h): return tuple(((k+.055)/1.055)**2.4 if k > .04 else k/12.92 for k in srgb(h))
BRICK = mat('Honey brick', (1, 1, 1), .88, tex=brick); TILE = mat('Teal glazed tile', (1, 1, 1), .4, tex=tile, bump=.5)
SLATE = mat('Blue-green slate', (1, 1, 1), .6, tex=slate); STONE = mat('Cream stone', (1, 1, 1), .82, tex=stone, size=2.)
PAVE = mat('Pavement', (1, 1, 1), .92, tex=paving, size=2.4); RUB = mat('Rubbed red brick', lin('b9673a'), .85)
GOLD = mat('Gold leaf', lin('e9ae3c'), .32, .55); PLUM = mat('Plum paint', lin('5b1f39'), .42); DARK = mat('Dark iron', lin('2a2630'), .5, .3)
FOYER = mat('Foyer glow', (1, 1, 1), .5, emit=.75, tex=foyer, size=1.); BULB = mat('Canopy bulbs', lin('ffc766'), .4, emit=2.2); CREAM = mat('Canopy cream', lin('f6dfae'), .6)
FACE = mat('Sign letters', lin('ffe6a6'), .5, emit=.7); GREY = mat('Pigeon grey', lin('8b93a3'), .8); NECK = mat('Pigeon dark', lin('3e4a55'), .55)
UV = {}
def mesh(m, v, f, smooth=False, uv=None):
    o = len(V[m]); V[m] += [tuple(p) for p in v]; k = len(F[m]); F[m] += [tuple(o+i for i in p) for p in f]; SM[m] += [smooth]*len(f)
    if uv:
        for i, q in enumerate(uv): UV[(m, k+i)] = q
def box(m, x, y, z, w, d, h, c=0.):
    """Centre and size; c is a chamfer that catches the light like a worn edge."""
    X, Y, Z = w/2, d/2, h/2
    if not c:
        mesh(m, [(x+a*X, y+b*Y, z+e*Z) for a, b, e in ((-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1))],
             [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); return
    # front face inset, back left square: only edges a player sees are worn
    f = [(-X+c, -Y, -Z+c), (X-c, -Y, -Z+c), (X-c, -Y, Z-c), (-X+c, -Y, Z-c)]; r = [(-X, -Y+c, -Z), (X, -Y+c, -Z), (X, -Y+c, Z), (-X, -Y+c, Z)]; b = [(-X, Y, -Z), (X, Y, -Z), (X, Y, Z), (-X, Y, Z)]
    q = [(0, 1, 2, 3)]
    for i in range(4): j = (i+1) % 4; q += [(4+i, 4+j, j, i), (8+i, 8+j, 4+j, 4+i)]
    mesh(m, [(x+a, y+e, z+g) for a, e, g in f+r+b], q)
def flat(m, outer, holes=(), y=0., axis=None, uv=False):
    """A wall in the x/z plane with openings cut right through. axis=+1/-1 lays it on a side wall at x=y."""
    loops = [outer]+[list(reversed(q)) for q in holes]; pts = [p for q in loops for p in q]
    tris = tessellate_polygon([[Vector((a, b, 0)) for a, b in q] for q in loops])
    out = []
    for t in tris:
        a, b, c = (pts[i] for i in t); area = (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); out.append(tuple(t) if area > 0 else tuple(reversed(t)))
    if axis is None: mesh(m, [(a, y, b) for a, b in pts], out, uv=[[pts[i] for i in t] for t in out] if uv else None)
    else: mesh(m, [(y, a*axis, b) for a, b in pts], out)
def reveal(m, loop, y0, y1, axis=None, x=0.):
    """Depth of an opening: the wall thickness seen round its edge."""
    n = len(loop); P = lambda p, d: (p[0], d, p[1]) if axis is None else (x-axis*(d-y0), p[0]*axis, p[1])
    v = [P(p, y0) for p in loop]+[P(p, y1) for p in loop]; f = [(i, i+n, (i+1) % n+n, (i+1) % n) for i in range(n)]
    a, b, c = (Vector(v[k]) for k in f[0][:3]); mid = sum((Vector(q) for q in v), Vector())/len(v)
    if (b-a).cross(c-a).dot(mid-a) < 0: f = [q[::-1] for q in f]      # the edge is seen from inside the opening
    mesh(m, v, f)
def slab(m, loop, y0, y1):
    """A solid cut-out: front at y0, back at y1, with its edge."""
    flat(m, loop, y=y0); n = len(loop)
    mesh(m, [(a, y0, b) for a, b in loop]+[(a, y1, b) for a, b in loop], [(i, i+n, (i+1) % n+n, (i+1) % n) for i in range(n)])
def tube(m, pts, r, n=6, smooth=True, closed=False):
    pts = [Vector(p) for p in pts]; vs = []; N = len(pts)
    for i, p in enumerate(pts):
        d = ((pts[(i+1) % N]-pts[i-1]) if closed else (pts[min(i+1, N-1)]-pts[max(i-1, 0)])).normalized(); u = d.cross(Vector((0, 1, 0)))
        if u.length < .05: u = d.cross(Vector((1, 0, 0)))
        u.normalize(); w = d.cross(u); vs += [p+r*(u*cos(2*pi*k/n)+w*sin(2*pi*k/n)) for k in range(n)]
    mesh(m, vs, [(i*n+k, ((i+1) % N)*n+k, ((i+1) % N)*n+(k+1) % n, i*n+(k+1) % n) for i in range(N if closed else N-1) for k in range(n)], smooth)
def ball(m, x, y, z, r, n=7, k=4, s=(1, 1, 1)):
    vs = [(x, y, z+r*s[2])]+[(x+r*s[0]*sin(pi*j/k)*cos(2*pi*i/n), y+r*s[1]*sin(pi*j/k)*sin(2*pi*i/n), z+r*s[2]*cos(pi*j/k)) for j in range(1, k) for i in range(n)]+[(x, y, z-r*s[2])]
    f = [(0, 1+i, 1+(i+1) % n) for i in range(n)]+[(1+j*n+i, 1+(j+1)*n+i, 1+(j+1)*n+(i+1) % n, 1+j*n+(i+1) % n) for j in range(k-2) for i in range(n)]
    e = len(vs)-1; f += [(e, e-n+(i+1) % n, e-n+i) for i in range(n)]; mesh(m, vs, f, True)
def lamp(m, x, y, z, r):
    """Half a round bulb, facing the street."""
    n = 8; k = 2; q = []
    for j in range(k):
        t = pi/2*j/k; q += [(r*cos(t)*cos(2*pi*i/n), r*cos(t)*sin(2*pi*i/n), r*sin(t)) for i in range(n)]
    q.append((0, 0, r)); f = [(j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i) for j in range(k-1) for i in range(n)]+[((k-1)*n+i, (k-1)*n+(i+1) % n, k*n) for i in range(n)]
    mesh(m, [(x+a, y-c, z+b) for a, b, c in q], f, True)
def rect(x, z0, z1, w): return [(x-w/2, z0), (x+w/2, z0), (x+w/2, z1), (x-w/2, z1)]
def arch(x, z0, w, spring, rise=None, n=12):
    rise = w/2 if rise is None else rise
    return [(x-w/2, z0), (x+w/2, z0)]+[(x+w/2*cos(pi*i/n), spring+rise*sin(pi*i/n)) for i in range(n+1)]
def voussoirs(m, x, spring, rx, rz, th, y, d, n, key=0., a0=0., a1=pi):
    """Separate arch stones with a hair of shadow between them."""
    for i in range(n):
        a, b = a0+(a1-a0)*(i+.025)/n, a0+(a1-a0)*(i+.975)/n; k = key if i == n//2 else 0; q = []
        for t in (a, b): q.append((x+rx*cos(t), spring+rz*sin(t)))
        for t in (b, a): q.append((x+(rx+th+k)*cos(t), spring+(rz+th+k)*sin(t)))
        slab(m, [q[0], q[3], q[2], q[1]], y-(.07 if k else 0), y+d)
def shell(m, x, z, r, y, ribs=7, d=.09, half=pi):
    """Fan of rounded ribs, the theatre's own badge."""
    w = half/ribs; a0 = pi/2-half/2
    for i in range(ribs):
        a = a0+w*(i+.5); u = (cos(a), sin(a)); v = (-u[1], u[0]); L = r*(.9+.1*sin(pi*(i+.5)/ribs)); hw = L*math.tan(w/2)*.94
        P = lambda s, t, o: (x+u[0]*s+v[0]*t, y-o, z+u[1]*s+v[1]*t)
        mesh(m, [P(r*.12, 0, 0), P(L*.82, hw*.82, 0), P(L*.96, hw*.55, 0), P(L, 0, 0), P(L*.96, -hw*.55, 0), P(L*.82, -hw*.82, 0), P(L*.8, 0, d), P(r*.2, 0, d*.5)],
             [(0, 7, 6, 1), (1, 6, 2), (2, 6, 3), (3, 6, 4), (4, 6, 5), (5, 6, 7, 0)], True)
    ball(m, x, y-d*.3, z+r*.06, r*.14, 8, 4, (1, .6, 1))
def ledge(x, z, w, y=-5.6, out=.3, h=.34):
    box(STONE, x, y-out*.35, z-h*.28, w, out*.7+.2, h*.44, .03); box(STONE, x, y-out*.5, z+h*.2, w+.16, out+.2, h*.5, .045)

# ---------- ground ----------
box(PAVE, 0, 0, .1, 22, 17., .2); box(STONE, 0, -8.42, .12, 22, .21, .24, .03)

# ---------- street front, tiled ----------
WY, TY = -5.6, -6.2; DOORS = [(-8, 1.75), (-4, 2.35), (0, 2.35), (4, 2.35), (8, 1.75)]
HEAD = lambda w: (3.05+w*.25, w*.25)      # flat, wide arches: where the curve starts and how far it rises
loops = [arch(x, .2, w, *HEAD(w)) for x, w in DOORS]
flat(TILE, [(-10.3, .2), (10.3, .2), (10.3, 5.15), (-10.3, 5.15)], loops, TY)
for s in (-1, 1): flat(TILE, [(-6.2, .2), (-4.6, .2), (-4.6, 5.15), (-6.2, 5.15)] if s > 0 else [(4.6, .2), (6.2, .2), (6.2, 5.15), (4.6, 5.15)], y=s*10.3, axis=s)
for (x, w), q in zip(DOORS, loops):
    reveal(STONE, q, TY, TY+.62); y = TY+.55; sp, ri = HEAD(w)
    voussoirs(STONE, x, sp, w/2, ri, .42, TY-.12, .2, 9, .14)
    for s in (-1, 1):
        box(STONE, x+s*(w/2+.21), TY-.02, (3.06+sp)/2, .5, .24, sp-3.08, .03)
        for k, z in enumerate((1.05, 1.75, 2.42)): box(STONE, x+s*(w/2+.21), TY-.02, z+.31, .42 if k % 2 else .5, .24, .66, .03)
        box(STONE, x+s*(w/2+.23), TY-.05, .62, .6, .32, .84, .05)
    # fanlight glow, bars, then the doors themselves
    fan = [(x-w/2, 2.72), (x+w/2, 2.72)]+[(x+w/2*cos(pi*i/12), sp+ri*sin(pi*i/12)) for i in range(13)]
    flat(FOYER, fan, y=y); K = F[FOYER]
    for a in (pi*.25, pi*.5, pi*.75): tube(PLUM, [(x, y-.06, 2.9), (x+(w/2)*cos(a), y-.06, sp-.02+ri*sin(a))], .035, 4, False)
    box(PLUM, x, y-.06, 2.72, w, .2, .16, .03); leaves = 2 if w > 2 else 1; lw = w/leaves
    flat(DARK, rect(x, .2, 2.7, w), y=y+.03)
    for i in range(leaves):
        cx = x-w/2+lw*(i+.5); g0, g1 = 1.42, 2.42
        flat(PLUM, rect(cx, .2, 2.66, lw-.03), [rect(cx, g0, g1, lw-.42), rect(cx, .62, 1.18, lw-.42)], y-.12)
        reveal(PLUM, rect(cx, g0, g1, lw-.42), y-.12, y); flat(FOYER, rect(cx, g0, g1, lw-.42), y=y-.01)
        reveal(PLUM, rect(cx, .62, 1.18, lw-.42), y-.12, y-.07); flat(PLUM, rect(cx, .62, 1.18, lw-.42), y=y-.07); box(PLUM, cx, y-.09, .9, lw-.62, .05, .36, .025)
        box(PLUM, cx, y-.07, (g0+g1)/2+.12, lw-.42, .04, .035); box(PLUM, cx, y-.07, (g0+g1)/2, .035, .04, g1-g0)
        box(GOLD, cx, y-.135, .34, lw-.1, .03, .24, .01)
        hx = cx+(lw/2-.13)*((1 if i == 0 else -1) if leaves == 2 else (1 if x < 0 else -1)); tube(GOLD, [(hx, y-.13, 1.15), (hx, y-.22, 1.2), (hx, y-.22, 1.72), (hx, y-.13, 1.77)], .028, 5)
for a, b in ((-10.3, -9.4), (-6.65, -5.65), (-2.35, -1.65), (1.65, 2.35), (5.65, 6.65), (9.4, 10.3)):
    box(STONE, (a+b)/2, TY-.03, .55, b-a, .26, .7, .05); box(STONE, (a+b)/2, TY-.01, 1.95, b-a, .1, .22, .02)

# ---------- upper front in brick ----------
def fan_outline(gr=0.):
    """One big window shaped like a scallop shell."""
    q = [(-5.05-gr, 7.75-gr*0), (5.05+gr, 7.75)]; lobes = 7
    for i in range(lobes):
        a0, a1 = pi*i/lobes, pi*(i+1)/lobes; p, e = [(5.05*cos(t), 10.35+4.45*sin(t)) for t in (a0, a1)]
        mx, mz = (p[0]+e[0])/2, (p[1]+e[1])/2; L = math.hypot(p[0]-e[0], p[1]-e[1])/2; ax = math.atan2(p[1]-e[1], p[0]-e[0])
        for k in range(1 if i else 0, 9 if i == lobes-1 else 8):
            t = pi*k/8; u, w = (L+gr)*cos(t), (L*.52+gr)*sin(t); s = -1 if True else 1
            q.append((mx+u*cos(ax)-w*sin(ax)*-s*-1, mz+u*sin(ax)+w*cos(ax)*1) if False else (mx+u*cos(ax)+w*math.sin(-ax), mz+u*sin(ax)+w*cos(ax)))
        if i < lobes-1 and not gr: q.append(e)
    return q
def clean(q):
    o = []
    for p in q:
        if not o or math.hypot(p[0]-o[-1][0], p[1]-o[-1][1]) > .02: o.append(p)
    return o
BIG = clean(fan_outline()); SIDE = [(s*7.55, z) for s in (-1, 1) for z in (8.1, 12.45)]; WINS = [arch(x, z, 1.6, z+2.35, .22, 6) for x, z in SIDE]
flat(BRICK, [(-9.9, 5.1), (9.9, 5.1), (9.9, 16.5), (-9.9, 16.5)], [BIG]+WINS, WY)
reveal(STONE, BIG, WY, WY+.75)
# scalloped stone frame, lobe by lobe
n = len(BIG); cxz = (0, 10.6)
def push(p, d):
    if p[1] < 10.36: return (p[0]+(d if p[0] > 0 else -d), p[1])
    v = (p[0]*.9, p[1]-9.4); L = math.hypot(*v); return (p[0]+v[0]/L*d, p[1]+v[1]/L*d)
top = BIG[1:]+[BIG[0]]
for d0, d1, y0 in ((0, .24, WY-.2), (.24, .56, WY-.3)):
    a = [push(p, d0) for p in top]; b = [push(p, d1) for p in top]; m = len(a)
    vs = [(p[0], y0, p[1]) for p in a]+[(p[0], y0, p[1]) for p in b]+[(p[0], WY+.05, p[1]) for p in b]+[(p[0], WY+.05, p[1]) for p in a]
    mesh(STONE, vs, [(i, i+m, i+1+m, i+1) for i in range(m-1)]+[(i+m, i+2*m, i+1+2*m, i+1+m) for i in range(m-1)]+[(i+3*m, i, i+1, i+1+3*m) for i in range(m-1)])
box(STONE, 0, WY-.24, 7.56, 11.5, .75, .38, .06); box(STONE, 0, WY-.3, 15.62, .62, .5, 1.05, .07)
# glow well back in the opening, ribs in front of it
lo, hi = min(p[1] for p in BIG), max(p[1] for p in BIG); flat(FOYER, BIG, y=WY+.72, uv=True)
for i, f in enumerate(F[FOYER]):
    if (FOYER, i) in UV and not isinstance(UV[(FOYER, i)], tuple): UV[(FOYER, i)] = tuple(((a+5.1)/10.2, (b-lo)/(hi-lo)) for a, b in UV[(FOYER, i)])
def edge(a):
    """How far from the hub to the window's edge in this direction."""
    d = (cos(a), sin(a)); best = 0; o = (0, 7.95)
    for p, q in zip(BIG, BIG[1:]+BIG[:1]):
        e = (q[0]-p[0], q[1]-p[1]); den = d[0]*e[1]-d[1]*e[0]
        if abs(den) < 1e-9: continue
        w = (p[0]-o[0], p[1]-o[1]); t = (w[0]*e[1]-w[1]*e[0])/den; u = (w[0]*d[1]-w[1]*d[0])/den
        if t > 0 and -1e-6 <= u <= 1+1e-6: best = max(best, t)
    return best
rays = [pi*(i+.5)/14 for i in range(14)]
for a in rays:
    L = edge(a); c, s = cos(a), sin(a); w = .075; q = [(c*.75-s*w, 7.95+s*.75+c*w), (c*.75+s*w, 7.95+s*.75-c*w), (c*L+s*w*1.3, 7.95+s*L-c*w*1.3), (c*L-s*w*1.3, 7.95+s*L+c*w*1.3)]
    slab(STONE, [q[0], q[1], q[2], q[3]], WY+.16, WY+.36)
for f in (.42, .72): tube(DARK, [(cos(a)*edge(a)*f, WY+.3, 7.95+sin(a)*edge(a)*f) for a in [.02]+rays+[pi-.02]], .04, 5)
slab(STONE, [(1.0*cos(pi*i/12), 7.75+1.0*sin(pi*i/12)) for i in range(13)], WY+.05, WY+.4); shell(GOLD, 0, 7.8, .86, WY+.05, 9)
for (x, z), q in zip(SIDE, WINS):
    reveal(BRICK, q, WY, WY+.42); y = WY+.4; k = len(F[FOYER]); flat(FOYER, q, y=y, uv=True)
    for i in range(k, len(F[FOYER])): UV[(FOYER, i)] = tuple(((a-x+.8)/1.6, .08+(b-z)/2.65*.84) for a, b in UV[(FOYER, i)])
    for s in (-1, 1): box(PLUM, x+s*.75, y-.08, z+1.2, .1, .16, 2.4)
    for dx in (-.27, .27): box(PLUM, x+dx, y-.07, z+1.25, .05, .06, 2.5)
    for dz, h in ((.05, .1), (.82, .05), (1.3, .13), (1.9, .05), (2.45, .1)): box(PLUM, x, y-.08, z+dz, 1.5, .1 if h < .06 else .16, h)
    voussoirs(RUB, x, z+2.35, .82, .24, .42, WY-.06, .12, 9, 0, .0, pi); box(STONE, x, WY-.16, z-.14, 2.1, .5, .28, .045)
for s in (-1, 1):
    for x in (9.55, 5.95):
        w = .74 if x > 9 else .62; box(BRICK, s*x, WY-.13, 11.8, w, .3, 9.2)
        for z, e, h in ((7.5, .22, .55), (11.6, .12, .3), (15.35, .16, .3), (15.75, .3, .22)): box(STONE, s*x, WY-.16, z, w+e, .4+e*.5, h, .04)
    ledge(s*7.55, 11.6, 2.6, out=.2, h=.26)
ledge(0, 5.32, 20.7, TY, .3, .36); ledge(0, 16.45, 20.0, out=.55, h=.55)
for i in range(38):
    x = -9.6+i*.519
    if abs(x) > 4.9: box(STONE, x, WY-.2, 16.05, .2, .3, .2)

# ---------- stepped gable ----------
steps = [(4.75, 17.1), (4.05, 17.75), (3.4, 18.35), (2.75, 18.95), (2.1, 19.5), (1.45, 20.05)]
q = [(-4.75, 16.4), (4.75, 16.4)]
for i, (w, z) in enumerate(steps): q += [(w, z)]+([(steps[i+1][0], z)] if i < 5 else [])
q += [(-a, b) for a, b in reversed(q[2:])]; slab(BRICK, q, WY-.14, WY+.75)
for i, (w, z) in enumerate(steps):
    i0 = steps[i+1][0] if i < 5 else 0; cw = w-i0+.16
    for s in ((-1, 1) if i < 5 else (0,)):
        box(STONE, s*(i0+cw/2-.04) if s else 0, WY+.3, z+.07, cw if s else 2*w+.24, 1.15, .2, .045)
        if s: box(STONE, s*(i0+.09), WY-.17, z+.36, .2, .14, .42)
slab(STONE, [(1.25*cos(pi*i/14), 17.25+1.25*sin(pi*i/14)) for i in range(15)], WY-.24, WY-.1); voussoirs(STONE, 0, 17.25, 1.12, 1.12, .22, WY-.32, .2, 11); box(STONE, 0, WY-.24, 17.12, 2.9, .3, .24, .04); shell(GOLD, 0, 17.3, .98, WY-.25, 9, .12)
box(STONE, 0, WY+.3, 20.3, 2.75, 1.1, .3, .06)

# ---------- roof ----------
r0, r1, zt = -5.45, -3.35, 19.75
mesh(SLATE, [(-9.75, r0, 16.65), (9.75, r0, 16.65), (9.75, r1, zt), (-9.75, r1, zt)], [(0, 1, 2, 3)]); mesh(DARK, [(-9.75, r1, zt), (9.75, r1, zt), (9.75, 7.7, zt), (-9.75, 7.7, zt)], [(0, 1, 2, 3)])
tube(SLATE, [(-9.75, r1, zt+.03), (9.75, r1, zt+.03)], .13, 6)
for s in (-1, 1):
    p = [(r0-.35, 16.5), (7.7, 16.5), (7.7, zt+.25), (r1-.1, zt+.25)]; x0, x1 = s*9.72, s*10.02
    if s < 0: x0, x1 = x1, x0
    vs = [(x0, *k) for k in p]+[(x1, *k) for k in p]; mesh(BRICK, vs, [(3, 2, 1, 0), (4, 5, 6, 7)]+[(i, (i+1) % 4, (i+1) % 4+4, i+4) for i in range(4)])
    L = math.hypot(r1-r0+.25, zt+.25-16.5); t = math.atan2(zt+.25-16.5, r1-r0+.25)
    for k in range(6):   # coping stones up the slope
        a, b = L*(k+.02)/6, L*(k+.98)/6; P = lambda u, o: (r0-.35+u*cos(t)-o*sin(t), 16.5+u*sin(t)+o*cos(t))
        v = [(xx, *P(u, o)) for xx in (s*9.87-.27, s*9.87+.27) for u, o in ((a, -.05), (b, -.05), (b, .16), (a, .16))]
        mesh(STONE, v, [(0, 1, 2, 3)[::-1] if False else (3, 2, 1, 0), (4, 5, 6, 7), (3, 7, 6, 2), (0, 4, 7, 3), (1, 2, 6, 5)])
    box(STONE, s*9.87, r0-.4, 16.95, .72, .8, .7, .05); box(STONE, s*9.87, r1+.1, zt+.45, .66, .7, .5, .05); ball(STONE, s*9.87, r1+.1, zt+.98, .3, 10, 6)
    for x in (4.95+.55, 7.9):
        z = 18.15; y = r0+(z-16.65)*(r1-r0)/(zt-16.65); N = 20; f = y-.74; C = [(s*x+.62*cos(2*pi*i/N), z+.62*sin(2*pi*i/N)) for i in range(N)]
        O = [(s*x+.86*cos(2*pi*i/N), z+.86*sin(2*pi*i/N)) for i in range(N)]
        flat(STONE, O, [C], f); reveal(STONE, C, f, f+.3); mesh(STONE, [(a, f, b) for a, b in O]+[(a, y+.75, b) for a, b in O], [(i, i+N, (i+1) % N+N, (i+1) % N) for i in range(N)], True)
        k = len(F[FOYER]); flat(FOYER, C, y=f+.28, uv=True)
        for i in range(k, len(F[FOYER])): UV[(FOYER, i)] = tuple((.3+(a-s*x+.62)/3.1, .45+(b-z+.62)/3.1) for a, b in UV[(FOYER, i)])
        box(PLUM, s*x, f+.2, z, .06, .06, 1.24); box(PLUM, s*x, f+.2, z, 1.24, .06, .06)
        for dx, dz in ((0, .86), (0, -.86), (.86, 0), (-.86, 0)): box(STONE, s*x+dx, f-.02, z+dz, .3, .22, .3, .04)
    box(BRICK, s*6.6, 4.2, 20.5, 1.7, 1., 1.9); box(STONE, s*6.6, 4.2, 21.5, 1.95, 1.25, .2, .04)
    for dx in (-.5, 0, .5): tube(RUB, [(s*6.6+dx, 4.2, 21.6), (s*6.6+dx, 4.2, 22.15)], .17, 8)

# ---------- side walls ----------
for s in (-1, 1):
    W2 = [(y, z) for y in (-3., .6, 4.2) for z in (1.6, 6.3, 10.9)]; Y = lambda y: y*s
    hol = [[(Y(y)+a, b) for a, b in ((-.75, z), (.75, z), (.75, z+2.3), (-.75, z+2.3))] for y, z in W2]
    o = sorted([Y(WY), Y(7.7)]); flat(BRICK, [(o[0], .2), (o[1], .2), (o[1], 16.5), (o[0], 16.5)], hol, y=s*9.9, axis=s)
    for (y, z), q in zip(W2, hol):
        reveal(STONE, q, 0, .35, axis=s, x=s*9.9); x = s*9.6
        v = [(x, a*s, b) for a, b in q]; mesh(FOYER, v, [(0, 1, 2, 3)], uv=[((.1, .1), (.9, .1), (.9, .9), (.1, .9))])
        for dy in (-.25, .25): box(PLUM, x+s*.05, y+dy, z+1.15, .06, .05, 2.3)
        for dz in (.03, .75, 1.5, 2.27): box(PLUM, x+s*.05, y, z+dz, .08, 1.5, .07)
        box(STONE, s*9.98, y, z-.12, .4, 1.9, .24); box(STONE, s*9.94, y, z+2.45, .16, 1.9, .3)
    for z, h in ((5.3, .3), (16.35, .4)): box(STONE, s*9.98, 1.05, z, .36, 13.3, h)
    box(STONE, s*9.95, 1.05, .55, .2, 13.3, .7); tube(DARK, [(s*10.05, 2.4, .3), (s*10.05, 2.4, 16.1)], .07, 6)
mesh(BRICK, [(9.9, 7.7, .2), (-9.9, 7.7, .2), (-9.9, 7.7, zt), (9.9, 7.7, zt)], [(0, 1, 2, 3)])

# ---------- canopy ----------
CY, C0, C1 = -8.12, -10.1, 9.4; bays = 5; bw = (C1-C0)/bays
mesh(STONE, [(C0, CY, 5.78), (C1, CY, 5.78), (C1, TY, 5.62), (C0, TY, 5.62)], [(3, 2, 1, 0)]); mesh(DARK, [(C0, CY, 6.25), (C1, CY, 6.25), (C1, TY, 6.6), (C0, TY, 6.6)], [(0, 1, 2, 3)])
for i in range(bays):
    a, b = C0+bw*i, C0+bw*(i+1); c = (a+b)/2; big = .2 if i == 2 else 0; N = 14
    up = lambda t: 6.35+(.52+big)*sin(pi*t)**1.4; dn = lambda t: 5.62+.14*sin(pi*t*2)**2
    tp = [(a+bw*k/N, up(k/N)) for k in range(N+1)]; bt = [(a+bw*k/N, dn(k/N)) for k in range(N+1)]
    slab(CREAM, bt+tp[::-1], CY-.12, CY+.06); tube(GOLD, [(x, CY-.13, z+.03) for x, z in tp], .075, 6); tube(GOLD, [(x, CY-.13, z) for x, z in bt], .05, 5)
    shell(GOLD, c, 5.98, .46+big*.5, CY-.12, 7, .1); ball(GOLD, c, CY-.08, up(.5)+.16, .15, 8, 5)
for i in range(bays+1):
    x = C0+bw*i; box(GOLD, x, CY-.08, 6.0, .2, .26, .95, .04); ball(GOLD, x, CY-.08, 6.66, .2, 8, 5)
    if i in (0, bays): tube(GOLD, [(x, TY, 4.5), (x, TY-.5, 4.75), (x, CY+.5, 5.35), (x, CY+.1, 5.62)], .09, 6)
for s, x in ((-1, C0), (1, C1)): mesh(CREAM, [(x, CY-.1, 5.62), (x, TY, 5.62), (x, TY, 6.62), (x, CY-.1, 6.35)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)])
for y in (-7.86, -7.3, -6.74):      # three straight rows, every bulb in line with the one behind
    for k in range(19): ball(BULB, C0+.55+(C1-C0-1.1)*k/18, y, 5.78-(y-CY)*.0833-.09, .11, 8, 5)

# ---------- upright sign ----------
SX, SY, s0, s1 = 10.28, -7.05, 7.3, 15.3; sw = .66
q = lambda w: [(SX+w*cos(t), s0+w*sin(t)*.8) for t in np.linspace(-pi, 0, 9)]+[(SX+w*cos(t), s1+w*sin(t)) for t in np.linspace(0, pi, 9)]
slab(GOLD, q(sw+.05), SY-.16, SY+.16); slab(PLUM, q(sw-.05), SY-.19, SY-.1); Q = q(sw-.13); per = []
for a, b in zip(Q, Q[1:]+Q[:1]):
    L = math.hypot(b[0]-a[0], b[1]-a[1]); per += [(a[0]+(b[0]-a[0])*k/max(1, round(L/.34)), a[1]+(b[1]-a[1])*k/max(1, round(L/.34))) for k in range(max(1, round(L/.34)))]
last = None
for p in per:
    if last and math.hypot(p[0]-last[0], p[1]-last[1]) < .2: continue
    lamp(BULB, p[0], SY-.19, p[1], .075); last = p
for z in (8.1, 14.5):      # iron brackets: wall plate, arm and a curled stay
    box(DARK, 9.72, WY-.33, z-.15, .3, .1, 1.); tube(DARK, [(9.72, WY-.3, z+.2), (SX, SY+.12, z+.2)], .06, 6)
    tube(DARK, [(9.72, WY-.36, z-.5), (9.86, WY-.7, z-.42), (10.02, WY-1.0, z-.1), (SX-.12, SY+.2, z+.16)], .04, 5)
for i, ch in enumerate('LAMBDEN'):
    bpy.ops.object.text_add(location=(SX, SY-.2, s1-.1-i*1.3), rotation=(pi/2, 0, 0)); o = bpy.context.object; t = o.data; t.body = ch; t.align_x = 'CENTER'; t.align_y = 'CENTER'; t.size = 1.02; t.extrude = .05; t.resolution_u = 3
    bpy.ops.object.convert(target='MESH'); w = o.matrix_world; mesh(FACE, [w @ v.co for v in o.data.vertices], [tuple(p.vertices) for p in o.data.polygons]); bpy.data.objects.remove(o)

# ---------- the gold lamb ----------
def lamb(x, y, z, s):
    P = []
    def b(cx, cy, cz, r, sc=(1, 1, 1)): bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=r, location=(cx, cy, cz)); bpy.context.object.scale = sc; P.append(bpy.context.object)
    def limb(p, q, r0, r1):
        p, q = Vector(p), Vector(q); d = q-p; bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=r0, radius2=r1, depth=d.length, location=(p+q)/2); o = bpy.context.object; o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); P.append(o)
    b(0, 0, 1.02, .47, (1.35, .92, .92)); b(.36, 0, 1.08, .43, (1, .92, 1.02)); b(-.40, 0, 1.03, .43, (1, .95, 1)); limb((.42, 0, 1.15), (.66, 0, 1.42), .36, .27)
    b(.76, 0, 1.55, .285, (1, .94, .98)); limb((.80, 0, 1.52), (1.02, 0, 1.43), .2, .14); b(1.0, 0, 1.435, .145, (1, 1, .9))
    for sy in (-1, 1): b(.70, sy*.40, 1.60, .2, (.55, 1.3, .3)); b(.985, sy*.165, 1.60, .044)
    b(.68, 0, 1.79, .19, (1.1, 1, .65)); limb((-.74, 0, 1.2), (-.93, 0, .86), .11, .09); b(-.93, 0, .85, .1)
    for lx, ly, kx in ((.42, .19, .03), (.40, -.19, .1), (-.42, .19, -.09), (-.44, -.19, .0)): limb((lx, ly, .85), (lx+kx, ly, .36), .16, .082); limb((lx+kx, ly, .42), (lx+kx*.4, ly, .1), .082, .07); limb((lx+kx*.4+.02, ly, .16), (lx+kx*.4+.03, ly, 0), .084, .1)
    bpy.ops.object.select_all(action='DESELECT')
    for o in P: o.select_set(True)
    bpy.context.view_layer.objects.active = P[0]; bpy.ops.object.join(); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .026; bpy.ops.object.modifier_apply(modifier='r'); m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 4; m.factor = .5; bpy.ops.object.modifier_apply(modifier='s')
    for v in o.data.vertices:   # wool in tight curls on the body and neck, smooth face and legs
        p = v.co; w = max(0, min(1, (p.z-.62)/.1))*max(0, min(1, (.60+.7*max(0, p.z-1.62)-p.x)/.08))*(1 if abs(p.y) < .26 or p.z < 1.42 else 0)
        k = sin(p.x*29+1.3*sin(p.z*17))*sin(p.y*29+1.1*sin(p.x*15))*sin(p.z*29+sin(p.y*19)); v.co = p+v.normal*(.06*abs(k)**.45*w)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 3600/sum(len(f.vertices)-2 for f in o.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
    lo = min(v.co.z for v in o.data.vertices); hi = max(v.co.z for v in o.data.vertices); k = s/(hi-lo)
    mesh(GOLD, [(x+v.co.x*k, y+v.co.y*k, z+(v.co.z-lo)*k) for v in o.data.vertices], [tuple(f.vertices) for f in o.data.polygons], True); bpy.data.objects.remove(o)
lamb(-.12, WY+.3, 20.44, 2.29)

# ---------- pigeons ----------
def pigeon(x, y, z, a, peck=False, legs=False):
    s = 1.15; T = lambda p: (x+s*(p[0]*cos(a)-p[1]*sin(a)), y+s*(p[0]*sin(a)+p[1]*cos(a)), z+s*p[2])
    def b(m, c, r, sc, n=9, k=6): i = len(V[m]); ball(m, *c, r, n, k, sc); V[m][i:] = [T(p) for p in V[m][i:]]
    b(GREY, (0, 0, .19), .13, (1.55, .85, .9)); hx, hz = (.27, .12) if peck else (.2, .40); b(NECK, (.15, 0, .23 if peck else .29), .085, (1, .85, 1.35 if not peck else .9)); b(GREY, (hx, 0, hz), .062, (1.1, .9, 1), 8, 5)
    i = len(V[NECK]); mesh(NECK, [(-.12, -.07, .21), (-.12, .07, .21), (-.42, .055, .11), (-.42, -.055, .11), (-.15, 0, .13)], [(0, 1, 2, 3)[::-1], (0, 3, 4)[::-1], (3, 2, 4)[::-1], (2, 1, 4)[::-1]]); V[NECK][i:] = [T(p) for p in V[NECK][i:]]
    i = len(V[NECK]); mesh(NECK, [(hx+.05, -.018, hz), (hx+.05, .018, hz), (hx+.12, 0, hz-.03), (hx+.05, 0, hz+.02)], [(0, 1, 2), (0, 2, 3), (2, 1, 3)]); V[NECK][i:] = [T(p) for p in V[NECK][i:]]
    if legs:  # the one on the pavement is seen close to: it stands up, on two thin legs with a foot
        for e in (-.045, .045):
            i = len(V[NECK]); q = [(.03, e-.011, .1), (.03, e+.011, .1), (.012, e, .1), (.03, e-.011, -.065), (.03, e+.011, -.065), (.012, e, -.065)]
            mesh(NECK, q, [(0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]); mesh(NECK, [(-.02, e, -.062), (.1, e-.035, -.062), (.1, e+.035, -.062)], [(0, 1, 2)]); V[NECK][i:] = [T(p) for p in V[NECK][i:]]
for p in ((-6.2, -6.0, 16.72, .3), (-5.6, -5.95, 16.72, 2.7), (6.7, -6.0, 16.72, 2.9), (-4.7, -6.05, 7.74, .5, True), (5.2, -6.0, 7.74, 2.6), (3.75, -5.4, 17.94, .2), (-8.4, -6.0, 16.72, 3.4), (.9, -5.6, 20.44, 2.4), (-7.3, -7.7, .28, .8, False, True)): pigeon(*p)

# ---------- meshes, texture lay-out and export ----------
objs = []
for name in V:
    if not F[name]: continue
    d = bpy.data.meshes.new(name); d.from_pydata(V[name], [], F[name]); d.update(); d.polygons.foreach_set('use_smooth', SM[name]); d.materials.append(M[name])
    if name in SCALE:
        u = d.uv_layers.new(name='UVMap').data; k = SCALE[name]
        for p in d.polygons:
            own = UV.get((name, p.index)); a = p.normal; b = max(range(3), key=lambda i: abs(a[i])); slope = name == SLATE
            for j, li in enumerate(p.loop_indices):
                c = d.vertices[d.loops[li].vertex_index].co
                if own: u[li].uv = own[j]
                elif slope: u[li].uv = (c.x/k, math.hypot(c.y-r0, c.z-16.65)/k)
                else: u[li].uv = ((c.y if b == 0 else c.x)/k, (c.y if b == 2 else c.z)/k)
    o = bpy.data.objects.new(name, d); bpy.context.collection.objects.link(o); objs.append(o)
tris = sum(len(p.vertices)-2 for o in objs for p in o.data.polygons); pts = np.array([v.co for o in objs for v in o.data.vertices]); lo, hi = pts.min(0), pts.max(0)
out = os.path.join(OUT, 'lambden-palace.glb'); bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_image_format='AUTO', export_tangents=False)
print('LAMBDEN tris', tris, 'parts', len(objs), 'size', (hi-lo).round(2), 'low', lo.round(2), 'high', hi.round(2), 'bytes', os.path.getsize(out)); print({o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in objs})
if SHOTS:
    s = bpy.context.scene; s.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in s.render.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
    s.eevee.taa_render_samples = 32; s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; b = s.world.node_tree.nodes['Background']; b.inputs[0].default_value = (.55, .68, .9, 1); b.inputs[1].default_value = .75
    l = bpy.data.lights.new('Sun', 'SUN'); l.energy = 3.6; l.angle = math.radians(1.5); l.color = (1, .93, .82); o = bpy.data.objects.new('Sun', l); bpy.context.collection.objects.link(o); o.rotation_euler = Vector((13, 24, -20)).to_track_quat('-Z', 'Y').to_euler()
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(co); s.camera = co; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    def shot(name, pos, at, w, h, ortho=None, lens=50, clear=False):
        co.location = pos; co.rotation_euler = (Vector(at)-co.location).to_track_quat('-Z', 'Y').to_euler(); c.type = 'ORTHO' if ortho else 'PERSP'; c.ortho_scale = ortho or 1; c.lens = lens
        s.render.resolution_x, s.render.resolution_y = w, h; s.render.film_transparent = clear; s.render.image_settings.file_format = 'PNG' if clear else 'JPEG'; s.render.image_settings.color_mode = 'RGBA' if clear else 'RGB'; s.render.filepath = os.path.join(OUT, name); bpy.ops.render.render(write_still=True)
    shot('lambden-palace.png', (20, -50, 22), (0, -.8, 10.9), 512, 512, 29.5, clear=True); shot('front.jpg', (0, -60, 12), (0, 0, 11.2), 1000, 1000, lens=82); shot('corner.jpg', (30, -44, 9), (0, -1, 10.6), 1000, 1000, lens=62); shot('door.jpg', (4, -20, 2.2), (0, -6, 4.8), 1000, 700, lens=38); shot('lamb.jpg', (9, -22, 21), (0, -5, 19), 1000, 700, lens=62)
