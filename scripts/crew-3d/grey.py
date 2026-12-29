"""The face in plain grey, before any painting. blender -b --factory-startup -P grey.py -- person.json SKIN.npz(built without faceShape) OUT.jpg [middle x, height] : front, three quarters, side, mouth open."""
import bpy, sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import face
cfg, src, out = sys.argv[sys.argv.index('--') + 1:][:3]; C = json.load(open(cfg)); S = np.load(src); nv = int(S['nv']); SC = .8825305 if len(sys.argv) < 0 else float(os.environ.get('SCALE', .8825305)); BASE = float(os.environ.get('BASE', .9546))
back = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1) / SC
P = back(S['P']) - [0, 0, BASE]; KEYS = [k[2:] for k in S.files if k.startswith('K_')]; D = {k: back(S['K_' + k]) for k in KEYS}; tri = S['tri']; ex = S['extra']; warp = face.outline(C['faceShape']); Q = warp(P); D = {k: warp(P + D[k]) - Q for k in KEYS}; P = Q
E = np.unique(np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1), axis=0); HB = C['headBigger']; up = lambda z: z + (z - HB['from']) * HB['by']; k = 1 + HB['by']
N, m = face.light(P[:nv], tri, E, [(e['at'][0] * k, up(e['at'][1]), e['half'][0] * k, e['half'][1] * k) for e in C['eyes']], up(C['forehead'])); bp, bf, bm = face.brows(C['browPiece'], P[:nv], tri, D, KEYS); n0 = len(P)
def draw(open_, yaw, W=560):
    A = np.concatenate([P + D['jawOpen'] * open_, np.array(bp) + np.array(bm['jawOpen']) * open_]); T = np.concatenate([tri, ex, np.array(bf) + n0]); shade = np.concatenate([np.ones(len(tri) + len(ex)), np.full(len(bf), .3)]); fn = np.cross(A[T[:, 1]] - A[T[:, 0]], A[T[:, 2]] - A[T[:, 0]]); V = np.zeros_like(A)
    for j in range(3): np.add.at(V, T[:, j], fn)
    V /= np.maximum(np.linalg.norm(V, axis=1, keepdims=True), 1e-12); V[:nv] = V[:nv] * (1 - m[:, None]) + N * m[:, None]; a = np.radians(yaw); R = np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]]); A = A @ R.T; V = V @ R.T; L = np.array([-.35, -.75, .55]); L /= np.linalg.norm(L)
    s = W / .46; X, Y = (A[:, 0] + .23) * s, (A[:, 2] - .5) * s; img = np.full((W, W), .62); zb = np.full((W, W), 9.)
    for f, sh in zip(T, shade):
        x, y = X[f], Y[f]; x0, x1, y0, y1 = int(max(0, x.min())), int(min(W - 1, x.max() + 1)), int(max(0, y.min())), int(min(W - 1, y.max() + 1)); d = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
        if x1 < x0 or y1 < y0 or abs(d) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); b = ((gx - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (gy - y[0])) / d; c = ((x[1] - x[0]) * (gy - y[0]) - (gx - x[0]) * (y[1] - y[0])) / d; a_ = 1 - b - c; dep = a_ * A[f[0], 1] + b * A[f[1], 1] + c * A[f[2], 1]; ok = (a_ >= -.01) & (b >= -.01) & (c >= -.01) & (dep < zb[y0:y1 + 1, x0:x1 + 1])
        nn = a_[..., None] * V[f[0]] + b[..., None] * V[f[1]] + c[..., None] * V[f[2]]; nn /= np.maximum(np.linalg.norm(nn, axis=-1, keepdims=True), 1e-9); l = (.22 + .62 * np.clip(nn @ L, 0, 1)) * sh; img[y0:y1 + 1, x0:x1 + 1][ok] = l[ok]; zb[y0:y1 + 1, x0:x1 + 1][ok] = dep[ok]
    return img
sheet = np.concatenate([draw(0, 0), draw(0, 35), draw(0, 90), draw(1, 0)], 1); h, w = sheet.shape; im = bpy.data.images.new('g', w, h); im.pixels.foreach_set(np.dstack([sheet] * 3 + [np.ones_like(sheet)]).astype(np.float32).ravel()); im.file_format = 'JPEG'; im.filepath_raw = out; im.save(quality=92)
q = P[:nv]; front = (q[:, 1] < .03); print('half width of the face by height:', [(round(z, 3), round(float(np.abs(q[front & (np.abs(q[:, 2] - z) < .004)][:, 0]).max()), 4)) for z in np.arange(.568, .69, .01) if (front & (np.abs(q[:, 2] - z) < .004)).any()])
