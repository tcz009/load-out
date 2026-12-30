"""Counts the fingers in a raw model itself, and takes a sixth one off. The maker sometimes grows an extra finger out of the back of a hand: easy to miss by eye, so count first.
<blender python> quick_fingers.py count RAW.glb HEIGHT JOINTS.json PICTURE.jpg              look at the picture: every finger has its colour, in the order printed
<blender python> quick_fingers.py drop  RAW.glb HEIGHT JOINTS.json OUT.glb left:N right:N   the finger with that number is smoothed away into the hand; run the joints step again after it
How it counts: how far every point is from the wrist, walking over the skin. A fingertip is further than all round it, and stands clear of where it joins its neighbour."""
import sys, json, heapq, shutil; sys.dont_write_bytecode = True
from quick_look import *
COLOURS = dict(red=[1, .1, .1], green=[.1, .8, .1], blue=[.15, .3, 1], yellow=[1, .9, .1], magenta=[1, .2, .9], cyan=[.1, .9, .9], orange=[1, .55, .1], white=[1, 1, 1], black=[.05, .05, .05])
def fingers(P, I, J, side, clear=.012):
    m = 1 if side == 'left' else -1; first, same = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True)[1:]; Q = P[first]; same = same.ravel(); T = same[I]
    at = lambda k: np.array(J[side][k]) * [1, 1, 1] if np.sign(J[side][k][0]) == m else np.array(J[side][k]) * [-1, 1, 1]
    w, e = at('hand'), at('forearm'); ax = (w - e) / np.linalg.norm(w - e); al = (Q - w) @ ax; r = Q - w - al[:, None] * ax; on = (al > 0) & (al < .3) & (np.linalg.norm(r, axis=1) < .16) & (Q[:, 0] * m > .12); near = {}
    for t in T[on[T].all(1)]:
        for a, b in ((0, 1), (1, 2), (2, 0)):
            a, b = int(t[a]), int(t[b])
            if a != b: d = float(np.linalg.norm(Q[a] - Q[b])); near.setdefault(a, {})[b] = d; near.setdefault(b, {})[a] = d
    D = {}; heap = [(float(al[v]), v) for v in near if al[v] < .02]; heapq.heapify(heap)
    while heap:
        d, v = heapq.heappop(heap)
        if v in D: continue
        D[v] = d; [heapq.heappush(heap, (d + l, u)) for u, l in near[v].items() if u not in D]
    up, join, tall = {}, {}, {}
    def root(a):
        while up[a] != a: up[a] = up[up[a]]; a = up[a]
        return a
    for v in sorted(D, key=lambda q: -D[q]):
        up[v] = v; rs = sorted({root(u) for u in near[v] if u in up and u != v}, key=lambda q: -D[q])
        if not rs: continue
        up[v] = rs[0]; big = [q for q in rs if D[q] - D[v] > clear]
        if len(big) > 1: [join.setdefault(q, D[v]) for q in big]
        for q in rs[1:]: tall[q] = D[q] - D[v]; up[q] = rs[0]
    out = []
    for tip in sorted(join, key=lambda q: Q[q] @ np.array([0, 0, -1])): # from the thumb side, front to back
        got = {tip}; todo = [tip]
        while todo:
            for u in near[todo.pop()]:
                if u not in got and D[u] > join[tip]: got.add(u); todo.append(u)
        out.append(dict(tip=Q[tip], points=got, long=D[tip] - join[tip], away=float(np.linalg.norm(Q[tip] - w))))
    return out, Q, same, T, near, w, ax
def show(P, I, J, path, N=420):
    row = []
    for side, m in (('left', 1), ('right', -1)):
        F, Q, same, T, near, w, ax = fingers(P, I, J, side); C = np.tile([.8, .62, .52], (len(Q), 1)); [C.__setitem__(list(f['points']), c) for f, c in zip(F, COLOURS.values())]
        print(side, len(F), 'fingers:', ', '.join(f"{i} {c} {f['long'] * 100:.1f} cm" for i, (f, c) in enumerate(zip(F, COLOURS))), flush=True); far = max(f['away'] for f in F); c = w + ax * far * .5; t = T[(np.abs(Q[T] - c).max(2) < far * .8).all(1)]
        for n in ([m, 0, 0], [-m, 0, 0], [0, 0, 1.]):
            n = np.array(n, float); y = ax * -1; n -= y * (n @ y); n /= np.linalg.norm(n); x = np.cross(y, n); k = N / (far * 1.25); L = (Q - c) @ np.stack([x, y, n], 1); who, sh = cover(np.stack([L[:, 0] * k + N / 2, N / 2 - L[:, 1] * k], 1), t, N, N, L[:, 2]); on = who >= 0; fn = np.cross(L[t[:, 1]] - L[t[:, 0]], L[t[:, 2]] - L[t[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
            img = np.full((N, N, 3), .45); img[on] = (C[t[who[on]]] * sh[on][..., None]).sum(1) * (.35 + .65 * np.abs(fn[who[on]] @ [.35, .3, .89]))[:, None]; row.append(img)
    save(path, np.concatenate(row, 1), 88)
def drop(raw, height, J, out, which):
    for turn in range(4): # what is left of a finger's root may still stand up as a ridge between its neighbours: smoothed again until five are counted
        drop_(raw, height, J, out, which); P, I, _, _ = load(out, height); which = []
        for side in ('left', 'right'):
            F = fingers(P, I, J, side)[0]; n = min(range(len(F)), key=lambda i: F[i]['long'])
            if len(F) > 5 and F[n]['long'] < .022: which.append((side, n))
        if not which: break
        raw = out
def drop_(raw, height, J, out, which):
    P, I, uv, tex = load(raw, height); paint = tex.copy(); g = Glb(raw); pr = g.j['meshes'][0]['primitives'][0]['attributes']; R = g.get(pr['POSITION']).astype(float); flat = P.copy()
    known = {}
    for side, n in which:
        if side not in known: known[side] = list(fingers(P, I, J, side)) # counted once a hand, so the numbers stay those of the picture
        F, Q, same, T, near, w, ax = known[side]; S = set(F[n]['points'])
        for _ in range(3 if F[n]['long'] < .022 else 2): S |= {u for v in S for u in near[v]} # a little of the hand round its root goes smooth with it
        S = np.array(sorted(S)); no = {v: i for i, v in enumerate(S)}; A = np.zeros((len(S), len(S))); b = np.zeros((len(S), 3))
        for v, i in no.items():
            for u in near[v]:
                A[i, i] += 1
                if u in no: A[i, no[u]] -= 1
                else: b[i] += Q[u]
        Q2 = Q.copy(); Q2[S] = np.linalg.solve(A, b)
        # the paint too, or the old nail and its shadow stay behind: every point inside gets the colour that runs smoothly between the skin round it
        cu = np.zeros((len(Q), 3)); cn = np.zeros(len(Q)); c = pick(paint, uv[..., 0].ravel(), uv[..., 1].ravel()); np.add.at(cu, T.ravel(), c); np.add.at(cn, T.ravel(), 1); cu /= np.maximum(cn, 1)[:, None]; bc = np.zeros((len(S), 3))
        for v, i in no.items():
            for u in near[v]:
                if u not in no: bc[i] += cu[u]
        cu[S] = np.linalg.solve(A, bc); t = np.isin(T, S).any(1); size = tex.shape[0]; who, sh = cover((uv[t] * size).reshape(-1, 2), np.arange(t.sum() * 3).reshape(-1, 3), size, size); on = who >= 0; col = (cu[T[t]][who[on]] * sh[on][..., None]).sum(1); mine = np.zeros((size, size, 3), np.float32); mine[on] = col; w_ = on.astype(np.float32)
        for _ in range(2): # two dots over the edge of every piece
            big = np.zeros_like(mine); n_ = np.zeros_like(w_)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): big += np.roll(mine, (dy, dx), (0, 1)) * np.roll(w_, (dy, dx), (0, 1))[..., None]; n_ += np.roll(w_, (dy, dx), (0, 1))
            new_ = (w_ == 0) & (n_ > 0); mine[new_] = big[new_] / n_[new_][:, None]; w_[new_] = 1
        paint = np.where(w_[..., None] > 0, mine, paint)
        f = lambda X: np.cross(X[T[t][:, 1]] - X[T[t][:, 0]], X[T[t][:, 2]] - X[T[t][:, 0]]); fn = f(Q2); mean = fn.sum(0); print('   triangles turned over:', int((fn @ mean < 0).sum()), 'of', int(t.sum()))
        known[side][1] = Q2; hit = np.isin(same, S); flat[hit] = Q2[same[hit]]; print(side, 'finger', n, 'smoothed away:', len(S), 'points')
    s = height / (R[:, 1].max() - R[:, 1].min()); new = np.where((flat != P).any(1)[:, None], flat / s + [0, R[:, 1].min(), 0], R).astype('<f4'); N = np.asarray(g.get(pr['NORMAL']), float).copy(); hit = (flat != P).any(1); first, same = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True)[1:]; N[hit] = normals(flat[first], same.ravel()[I])[same.ravel()][hit]
    d = open(raw, 'rb').read(); n, = struct.unpack('<I', d[12:16]); B = bytearray(d[28 + n:])
    for a, v in ((pr['POSITION'], new), (pr['NORMAL'], N.astype('<f4'))): q = g.j['accessors'][a]; bv = g.j['bufferViews'][q['bufferView']]; o = bv.get('byteOffset', 0) + q.get('byteOffset', 0); assert bv.get('byteStride', 12) == 12; B[o:o + v.nbytes] = v.tobytes()
    mt = g.j['materials'][g.j['meshes'][0]['primitives'][0]['material']]; im = g.j['images'][g.j['textures'][mt['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; t = tempfile.mktemp(suffix='.jpg'); save(t, paint, 96); pic = open(t, 'rb').read(); os.remove(t); B += b'\0' * (-len(B) % 4)
    g.j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(pic))); im['bufferView'] = len(g.j['bufferViews']) - 1; im['mimeType'] = 'image/jpeg'; B += pic; B += b'\0' * (-len(B) % 4); g.j['buffers'][0]['byteLength'] = len(B); js = json.dumps(g.j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(out, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(B)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(B)) + b'BIN\0' + bytes(B))
if __name__ == '__main__':
    do, raw, height, joints, out = sys.argv[1:6]; height = float(height); J = json.load(open(joints))
    if do == 'count': P, I, _, _ = load(raw, height); show(P, I, J, out)
    else: drop(raw, height, J, out, [(a.split(':')[0], int(a.split(':')[1])) for a in sys.argv[6:]])
