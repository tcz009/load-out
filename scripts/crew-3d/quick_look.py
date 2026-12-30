"""Plain-sums help for quick.py: pictures in and out, a game model read back into whole skin, and a small painter that draws a head
without a browser or Blender, so a face can be looked at in two seconds. No light setup to trust here: always finish with shoot.mjs."""
import os, sys, struct, subprocess, tempfile, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'jim-face'))
from glb import Glb
def image(path):
    """Any picture as rows of red, green, blue, 0 to 1, top row first."""
    t = tempfile.mktemp(suffix='.bmp'); subprocess.run(['sips', '-s', 'format', 'bmp', path, '--out', t], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); d = open(t, 'rb').read(); os.remove(t)
    at, = struct.unpack('<I', d[10:14]); w, h, _, bits = struct.unpack('<iiHH', d[18:30]); n = bits // 8; row = (w * n + 3) // 4 * 4; a = np.frombuffer(d, np.uint8, row * abs(h), at).reshape(abs(h), row)[:, :w * n].reshape(abs(h), w, n)[..., 2::-1]
    return (a[::-1] if h > 0 else a).astype(np.float32) / 255
def save(path, a, q=90):
    a = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); h, w = a.shape[:2]; row = (w * 3 + 3) // 4 * 4; b = np.zeros((h, row), np.uint8); b[:, :w * 3] = a[::-1, :, ::-1].reshape(h, -1); t = tempfile.mktemp(suffix='.bmp')
    open(t, 'wb').write(b'BM' + struct.pack('<IHHI', 54 + b.size, 0, 0, 54) + struct.pack('<IiiHHIIiiII', 40, w, h, 1, 24, 0, b.size, 2835, 2835, 0, 0) + b.tobytes()); subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', str(q), t, '--out', path], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); os.remove(t)
class Model:
    """The head (or body) of a finished crew file as one skin: points that were split for the picture are joined again, but never the two lips."""
    def __init__(s, path, part='Head'):
        g = s.glb = Glb(path); m = s.mesh = next(m for m in g.j['meshes'] if m['name'].endswith('_' + part)); p = m['primitives'][0]; at = p['attributes']; get = lambda i: g.get(i).astype(float)
        P = get(at['POSITION']); s.keys = m.get('extras', {}).get('targetNames', []); K = [get(t['POSITION']) for t in p.get('targets', [])]; uv = get(at['TEXCOORD_0']) / 65535; W = get(at['WEIGHTS_0']) / 255; J = get(at['JOINTS_0']).astype(int); I = g.get(p['indices']).reshape(-1, 3).astype(int)
        names = [g.j['nodes'][i]['name'] for i in g.j['skins'][0]['joints']]; w = np.zeros((len(P), len(names))); [np.add.at(w, (np.arange(len(P)), J[:, k]), W[:, k]) for k in range(4)]
        lipside = np.round(np.concatenate([P] + K + [w * .01], 1), 5); _, first, back = np.unique(lipside, axis=0, return_index=True, return_inverse=True); back = back.ravel()
        s.P, s.K, s.W, s.bones = P[first], {k: a[first] for k, a in zip(s.keys, K)}, w[first], names; s.tri = back[I]; s.uv = uv[I]; s.material = g.j['materials'][p['material']]; ok = (s.tri[:, 0] != s.tri[:, 1]) & (s.tri[:, 1] != s.tri[:, 2]) & (s.tri[:, 0] != s.tri[:, 2]); s.tri, s.uv = s.tri[ok], s.uv[ok]
    def picture(s, kind='colour'):
        i = next(k for k, m in enumerate(s.glb.j['images']) if m['name'].endswith(f'{s.mesh["name"].split("_")[-1]}_{kind}')); t = tempfile.mktemp(suffix='.jpg'); open(t, 'wb').write(bytes(s.glb.views[s.glb.j['images'][i]['bufferView']])); a = image(t); os.remove(t); return a
def load(raw, height):
    """A raw model stood on the floor at its real height."""
    g = Glb(raw); p = g.j['meshes'][0]['primitives'][0]; a = p['attributes']; P = g.get(a['POSITION']).astype(float); uv = g.get(a['TEXCOORD_0']).astype(float); I = g.get(p['indices']).reshape(-1, 3).astype(int); m = g.j['materials'][p['material']]
    lo, hi = P[:, 1].min(), P[:, 1].max(); P[:, 1] -= lo; P *= height / (hi - lo); t = tempfile.mktemp(suffix='.png'); im = g.j['images'][g.j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; open(t, 'wb').write(bytes(g.views[im['bufferView']])); tex = image(t); os.remove(t); return P, I, uv[I], tex
def normals(P, tri):
    f = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]]); N = np.zeros_like(P); [np.add.at(N, tri[:, k], f) for k in range(3)]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
def cover(XY, tri, w, h, Z=None):
    """For every dot of a w by h sheet the triangle seen there (-1 for none) and its place in it. XY in dots, bigger Z nearer."""
    who = np.full((h, w), -1, np.int32); deep = np.full((h, w), -1e9, np.float32); share = np.zeros((h, w, 3), np.float32)
    T = XY[tri] if XY.ndim == 2 else XY; ar = (T[:, 1, 0] - T[:, 0, 0]) * (T[:, 2, 1] - T[:, 0, 1]) - (T[:, 1, 1] - T[:, 0, 1]) * (T[:, 2, 0] - T[:, 0, 0])
    lo = np.floor(T.min(1)).astype(int); hi = np.ceil(T.max(1)).astype(int) + 1
    for i in np.nonzero(np.abs(ar) > 1e-9)[0]:
        x0, y0, x1, y1 = max(lo[i, 0], 0), max(lo[i, 1], 0), min(hi[i, 0], w), min(hi[i, 1], h)
        if x1 <= x0 or y1 <= y0: continue
        gx = np.arange(x0, x1) + .5; gy = (np.arange(y0, y1) + .5)[:, None]; a, b, c = T[i]; u = ((b[0] - gx) * (c[1] - gy) - (b[1] - gy) * (c[0] - gx)) / ar[i]; v = ((c[0] - gx) * (a[1] - gy) - (c[1] - gy) * (a[0] - gx)) / ar[i]; t = 1 - u - v; on = (u >= -1e-4) & (v >= -1e-4) & (t >= -1e-4)
        if Z is not None: z = u * Z[tri[i, 0]] + v * Z[tri[i, 1]] + t * Z[tri[i, 2]]; on &= z > deep[y0:y1, x0:x1]
        if not on.any(): continue
        if Z is not None: deep[y0:y1, x0:x1][on] = z[on]
        who[y0:y1, x0:x1][on] = i; q = share[y0:y1, x0:x1]; q[on] = np.stack([u + 0 * gy, v + 0 * gx, t], -1)[on]
    return who, share
def pick(tex, u, v):
    h, w = tex.shape[:2]; x = np.clip(u * w - .5, 0, w - 1.001); y = np.clip(v * h - .5, 0, h - 1.001); a, b = x.astype(int), y.astype(int); r, t = (x - a)[..., None], (y - b)[..., None]
    return (tex[b, a] * (1 - r) + tex[b, a + 1] * r) * (1 - t) + (tex[b + 1, a] * (1 - r) + tex[b + 1, a + 1] * r) * t
def draw(P, tri, uv, tex, at, tall, yaw=0, size=700, clay=False, live=None, N=None, flat=False):
    """Square on, from the front (yaw 0) or their left (90). at: the height in the middle."""
    a = np.radians(yaw); right = np.array([np.cos(a), 0, -np.sin(a)]); to = np.array([np.sin(a), 0, np.cos(a)]); k = size / tall; XY = np.stack([(P @ right) * k + size / 2, (at - P[:, 1]) * k + size / 2], 1); who, sh = cover(XY, tri, size, size, P @ to)
    N = normals(P, tri) if N is None else N; on = who >= 0; t = tri[who[on]]; s = sh[on]; n = (N[t] * s[..., None]).sum(1); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); n *= np.where((n @ to)[:, None] < 0, -1, 1)
    L = lambda v: np.clip(n @ (np.array(v[0]) * right + np.array([0, v[1], 0]) + np.array(v[2]) * to) / np.linalg.norm(v), 0, 1); light = .42 + .5 * L((-.5, .6, .7)) + .22 * L((.7, .1, .4))
    c = np.full((len(t), 3), .62) if clay else pick(tex, *(uv[who[on]] * s[..., None]).sum(1).T)
    if live and not clay:
        q = (P[t] * s[..., None]).sum(1)
        for e in live['eyes']:
            r = np.hypot(q[:, 0] - e[0], q[:, 1] - e[1]) / live['iris'][0]; inside = (np.hypot((q[:, 0] - e[2]) / e[4], (q[:, 1] - e[3]) / e[5]) < .97) & (q[:, 2] > 0) & (c.min(1) > .55); c = np.where((inside & (r < 1))[:, None], np.array(live['colour']) ** .45 * np.where(r < live['iris'][1], .1, 1)[:, None], c)
    out = np.full((size, size, 3), .5); out[on] = c if flat else c * light[:, None]; return out
