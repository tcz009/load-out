"""Shared by the scripts that make the parts for background people: reading a finished crew file, smooth bends, and quick pictures without a graphics card."""
import bpy, os, sys, glob, json, tempfile, numpy as np
sys.dont_write_bytecode = True; HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'jim-face')); sys.path.insert(0, os.path.join(ROOT, 'scripts', 'crew-3d'))
from glb import Glb
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
lin = lambda c: np.where((a := np.asarray(c, float)) <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where((a := np.clip(c, 0, 1)) <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
def picture(data, ext='.jpg'):
    f = tempfile.NamedTemporaryFile(suffix=ext, delete=False); f.write(bytes(data)); f.close(); im = bpy.data.images.load(f.name); im.colorspace_settings.name = 'Non-Color'
    w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); os.unlink(f.name); return a.reshape(h, w, 4)[::-1, :, :3].copy() # row 0 is the top, as v is in a game file
def save(a, path, q=92):
    a = np.asarray(a, np.float32); a = np.dstack([a] * 3) if a.ndim == 2 else a; h, w = a.shape[:2]; im = bpy.data.images.new('o', w, h); im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.concatenate([a[::-1], np.ones((h, w, 1), np.float32)], 2).ravel()); im.file_format = 'PNG' if path.endswith('png') else 'JPEG'; im.filepath_raw = path; im.save(quality=q); bpy.data.images.remove(im)
def quat(q): x, y, z, w = q; return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
class Crew:
    """One finished person: P, N, UV, T (triangles), W (weights by joint) for each mesh, in the game's own space."""
    def __init__(s, who):
        s.who = who; s.file = glob.glob(f'{ROOT}/public/assets/models/crew/{who}-*.glb')[0]; s.cfg = json.load(open(f'{ROOT}/scripts/crew-3d/{who}.json')); g = s.g = Glb(s.file); J = g.j; nodes = J['nodes']; skin = J['skins'][0]; s.names = [nodes[i]['name'] for i in skin['joints']]
        par = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}; s.parent = [s.names.index(nodes[par[i]]['name']) if par.get(i) in skin['joints'] else -1 for i in skin['joints']]; s.R, s.O = [], []; s.local = []
        for k, i in enumerate(skin['joints']):
            r, t = quat(nodes[i].get('rotation', [0, 0, 0, 1])), np.array(nodes[i].get('translation', [0, 0, 0.])); s.local.append((nodes[i].get('rotation', [0, 0, 0, 1]), t.tolist())); p = s.parent[k]; s.R.append(s.R[p] @ r if p >= 0 else r); s.O.append(s.O[p] + s.R[p] @ t if p >= 0 else t)
        s.R, s.O = np.array(s.R), np.array(s.O); s.mesh = {}
        for m in J['meshes']:
            for pr in m['primitives']:
                a = pr['attributes']; mat = J['materials'][pr['material']]['name'].split('_')[1]; part = m['name'].split('_')[1]; key = part if part != 'Far' else 'Far' + mat; o = {}
                acc = J['accessors']; o['P'] = g.get(a['POSITION']).astype(float); st = lambda i, c, t: np.frombuffer(bytes(g.views[acc[i]['bufferView']]), t).reshape(acc[i]['count'], -1)[:, :c]
                o['N'] = st(a['NORMAL'], 3, np.int8) / 127.; o['T'] = g.get(pr['indices']).reshape(-1, 3).astype(int); j, w = g.get(a['JOINTS_0']).astype(int), g.get(a['WEIGHTS_0']) / 255.; o['W'] = np.zeros((len(j), len(s.names))); [np.add.at(o['W'], (np.arange(len(j)), j[:, k]), w[:, k]) for k in range(4)]
                if 'TEXCOORD_0' in a: o['UV'] = g.get(a['TEXCOORD_0']) / 65535.
                if 'COLOR_0' in a: o['C'] = g.get(a['COLOR_0'])[:, :3] / 65535.
                s.mesh[key] = o
        s.at = lambda n: s.O[s.names.index(n)]; Jo = s.cfg['joints']; s.k = (s.at('head')[1] - s.at('hips')[1]) / (Jo['head'][2] - Jo['hips'][2]); s.z0 = Jo['hips'][2] - s.at('hips')[1] / s.k
        HB = s.cfg.get('headBigger')
        if HB: s.k = (s.at('spine')[1] - s.at('hips')[1]) / (Jo['spine'][2] - Jo['hips'][2]); s.z0 = Jo['hips'][2] - s.at('hips')[1] / s.k
        s.big = lambda x, z: (x * (1 + HB['by']), z + (z - HB['from']) * HB['by']) if HB else (x, z)
    def raw(s, x, z): x, z = s.big(x, z); return np.array([x * s.k, (z - s.z0) * s.k]) # a place in person.json, seen from the front, to the game's metres
    def image(s, part, kind): J = s.g.j; return picture(s.g.views[next(i for i in J['images'] if i['name'].endswith(f'{part}_{kind}'))['bufferView']])
    def colour(s, key):
        o = s.mesh[key]; im = s.image('Head' if 'Head' in key else 'Body', 'colour'); h, w = im.shape[:2]; return im[np.clip((o['UV'][:, 1] * h).astype(int), 0, h - 1), np.clip((o['UV'][:, 0] * w).astype(int), 0, w - 1)]
def normals(P, T):
    f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); n = np.zeros_like(P); [np.add.at(n, T[:, k], f) for k in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def weld(P, eps=4e-5):
    _, first, inv = np.unique(np.round(P / eps).astype(np.int64), axis=0, return_index=True, return_inverse=True); return first, inv.ravel()
def bend(a, b, soft=1e-5):
    """The smooth move that takes every point of a to the same point of b."""
    a, b = np.array(a, float), np.array(b, float); n = len(a); K = np.linalg.norm(a[:, None] - a[None], axis=2); H = np.hstack([np.ones((n, 1)), a]); M = np.block([[K + np.eye(n) * soft, H], [H.T, np.zeros((4, 4))]]); w = np.linalg.lstsq(M, np.vstack([b - a, np.zeros((4, 3))]), rcond=None)[0]
    return lambda q: np.concatenate([c + np.linalg.norm(c[:, None] - a[None], axis=2) @ w[:n] + np.hstack([np.ones((len(c), 1)), c]) @ w[n:] for c in np.array_split(q, max(1, len(q) // 4000))])
def edges(T): e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.sort(e, 1); return np.unique(e, axis=0)
def even(q, E, w, times, by=.5):
    I, O = np.concatenate([E[:, 0], E[:, 1]]), np.concatenate([E[:, 1], E[:, 0]]); n = np.maximum(np.bincount(I, minlength=len(q)), 1)[:, None]; w = (np.broadcast_to(w, len(q)) * by)[:, None]
    for _ in range(times): q = q + (np.stack([np.bincount(I, q[O, k], len(q)) for k in range(q.shape[1])], 1) / n - q) * w
    return q
tree_of = lambda P, T: BVHTree.FromPolygons([Vector(p) for p in P], [tuple(int(i) for i in t) for t in T])
def draw(P, T, col, yaw=0, mid=(0, 1.6), tall=.5, W=420, H=None, N=None):
    """A quick picture: soft daylight, no graphics card."""
    H = H or W; a = np.radians(yaw); R = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]]); A = P @ R.T; N = (normals(P, T) if N is None else N) @ R.T; s = H / tall; X = A[:, 0] * s + W / 2 - mid[0] * s; Y = H / 2 - (A[:, 1] - mid[1]) * s; Z = A[:, 2]
    img = np.zeros((H, W, 3)) + [.66, .76, .82]; zb = np.full((H, W), -9.); L = np.array([-.4, .5, .75]); L /= np.linalg.norm(L); col = np.broadcast_to(col, (len(P), 3))
    for f in T:
        x, y = X[f], Y[f]; x0, x1, y0, y1 = int(max(0, x.min())), int(min(W - 1, x.max() + 1)), int(max(0, y.min())), int(min(H - 1, y.max() + 1)); d = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
        if x1 < x0 or y1 < y0 or abs(d) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); b = ((gx - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (gy - y[0])) / d; c = ((x[1] - x[0]) * (gy - y[0]) - (gx - x[0]) * (y[1] - y[0])) / d; q = 1 - b - c; dep = q * Z[f[0]] + b * Z[f[1]] + c * Z[f[2]]; ok = (q >= -.01) & (b >= -.01) & (c >= -.01) & (dep > zb[y0:y1 + 1, x0:x1 + 1])
        if not ok.any(): continue
        n = q[..., None] * N[f[0]] + b[..., None] * N[f[1]] + c[..., None] * N[f[2]]; n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9); l = .34 + .72 * np.clip(n @ L, 0, 1); k = q[..., None] * col[f[0]] + b[..., None] * col[f[1]] + c[..., None] * col[f[2]]; img[y0:y1 + 1, x0:x1 + 1][ok] = (k * l[..., None])[ok]; zb[y0:y1 + 1, x0:x1 + 1][ok] = dep[ok]
    return np.clip(img, 0, 1)
