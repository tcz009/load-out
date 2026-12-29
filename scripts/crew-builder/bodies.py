"""Clothes for background people, off the finished crew's own bodies and on to one plain frame. blender -b --factory-startup -P bodies.py -- WORKDIR [piece...]
Each piece (top with its arms and hands, trousers, boots) is fitted to Terry's joints, so any top goes with any trousers and any boots. Pictures keep only light and
dark and which stuff is where (skin, cloth, vest, tape...), so every colour is free. garments.json says who each piece comes from."""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
args = sys.argv[sys.argv.index('--') + 1:]; OUT = args[0]; ONLY = args[1:]; G = json.load(open(HERE + '/garments.json')); KIND = ['skin', 'cloth', 'second', 'vest', 'tape', 'trousers', 'patch', 'boots', 'sole']; SIZE = {'top': (1024, 640), 'bottom': (640, 384), 'boots': (384, 384)}
C0 = Crew('terry'); names = C0.names; ix = names.index; CHILD = {'hips': 'spine', 'spine': 'chest', 'chest': 'neck', 'neck': 'head', 'clavicle': 'upper_arm', 'upper_arm': 'forearm', 'forearm': 'forearm_twist', 'forearm_twist': 'hand', 'thigh': 'shin', 'shin': 'foot'}
stem = lambda n: n.split('.')[0]; side = lambda n: '.' + n.split('.')[1] if '.' in n else ''
TORSO = [i for i, n in enumerate(names) if stem(n) in ('hips', 'spine', 'chest', 'clavicle')]
THIGH = [i for i, n in enumerate(names) if stem(n) == 'thigh']
def feel(c): c = np.maximum(lin(c), 8e-4); return np.stack([np.log(c[..., 1] / c[..., 0]), np.log(c[..., 2] / c[..., 0]), .45 * np.log(c.mean(-1))], -1)
def whole(c):
    """Body and the scraps of collar on the head's picture, as one lot of triangles."""
    P, N, UV, T, W, im = [], [], [], [], [], []; n = 0
    for k, key in enumerate(('Body', 'Head')):
        o = c.mesh[key]; T_ = o['T']; P.append(o['P']); N.append(o['N']); UV.append(o['UV']); W.append(o['W']); T.append(T_ + n); im.append(np.full(len(T_), k)); n += len(o['P'])
    return [np.concatenate(a) for a in (P, N, UV, T, W, im)]
def sizes(c, P, W):
    """How wide and deep the body is at three heights, and how thick arms and legs are."""
    out = {}; t = W[:, TORSO].sum(1) > .75
    for b, y in (('hips', c.at('thigh.L')[1]), ('spine', c.at('spine')[1]), ('chest', c.at('chest')[1] + (c.at('upper_arm.L')[1] - c.at('chest')[1]) * .35)):
        near = (W[:, TORSO + THIGH].sum(1) > .75 if b == 'hips' else W[:, TORSO].sum(1) > .5) & (np.abs(P[:, 1] - y) < .035); q = P[near]
        if len(q) > 12: out[b] = (np.percentile(np.abs(q[:, 0]), 95), (np.percentile(q[:, 2], 96) - np.percentile(q[:, 2], 4)) / 2, (np.percentile(q[:, 2], 96) + np.percentile(q[:, 2], 4)) / 2)
    for b in ('upper_arm', 'forearm', 'thigh', 'shin'):
        i = names.index(b + '.L'); a, e = c.O[i], c.at(CHILD[b] + '.L'); d = (e - a) / np.linalg.norm(e - a); near = W[:, i] > .6; q = P[near] - a
        if len(q) > 12: out[b] = np.median(np.linalg.norm(q - (q @ d)[:, None] * d, axis=1))
    return out
BODY = sizes(C0, *(lambda w: (w[0], w[4]))(whole(C0)))
FRAME = {**BODY, 'hips': (.168, .118, -.012), 'spine': (.160, .112, -.012), 'chest': (.172, .118, -.018), 'upper_arm': .05, 'forearm': .037, 'thigh': .082, 'shin': .06}; print('terry', {k: np.round(v, 3).tolist() for k, v in BODY.items()})
def refit(c, P, N, W, loose, own, log):
    """From one person's joints to the plain frame's: bones to the same place and length, thickness to what is asked."""
    V, M = np.zeros_like(P), np.zeros_like(N); hand = np.linalg.norm(C0.at('middle1.L') - C0.at('hand.L')) / np.linalg.norm(c.at('middle1.L') - c.at('hand.L')); foot = np.linalg.norm((C0.at('toe.L') - C0.at('foot.L'))[[0, 2]]) / np.linalg.norm((c.at('toe.L') - c.at('foot.L'))[[0, 2]]); hand = float(np.clip(hand, .8 * C0.k / c.k, 1.15 * C0.k / c.k)); foot *= loose.get('foot', 1); log += [('hand', round(hand, 2)), ('foot', round(foot, 2))]
    for i, n in enumerate(names):
        w = W[:, i:i + 1]
        if w.max() <= 0: continue
        s, S = stem(n), side(n); d = P - c.O[i]; turn = C0.R[i] @ c.R[i].T
        if s in ('hips', 'spine', 'chest', 'clavicle', 'neck', 'head'):
            b = {'clavicle': 'chest', 'neck': 'chest', 'head': 'chest'}.get(s, s); own_ = own.get(b) or own.get('hips') or own.get('chest'); want = FRAME[b]; l = loose.get(b, loose.get('body', 1)); rx, rz = want[0] / own_[0] * l, want[1] / own_[1] * l; k = CHILD.get(s); L = np.linalg.norm(C0.at(k + (S if k == 'upper_arm' else '')) - C0.O[i]) / np.linalg.norm(c.at(k + (S if k == 'upper_arm' else '')) - c.O[i]) if k else hand
            if s == 'clavicle': q = C0.O[i] + (d * [L, rz, rz]); 
            else: q = np.stack([P[:, 0] * rx, C0.O[i][1] + d[:, 1] * L, want[2] + (P[:, 2] - own_[2]) * rz], 1)
            m = N / [rx, L, rz]
        elif s in CHILD:
            u = c.at(CHILD[s] + S) - c.O[i]; l0 = np.linalg.norm(u); u /= l0; L = np.linalg.norm(C0.at(CHILD[s] + S) - C0.O[i]) / l0; b = {'forearm_twist': 'forearm'}.get(s, s); r = FRAME[b] / own[b] * loose.get(b, 1) if b in own else hand; a = (d @ u)[:, None] * u
            if s in ('forearm', 'forearm_twist'): # down to the wrist it takes the size of the hand
                t = ss(.35, 1., ((P - c.at('forearm' + S)) @ u) / np.linalg.norm(c.at('hand' + S) - c.at('forearm' + S)))[:, None]; r = r * (1 - t) + hand * t * loose.get('wrist', 1)
            q = C0.O[i] + ((d - a) * r + a * L) @ turn.T; m = N @ turn.T
        else: r = foot if s in ('foot', 'toe') else hand; q = C0.O[i] + (d * r) @ turn.T; m = N @ turn.T
        V += w * q; M += w * m
    return V, M / np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-9)
def raster(uv, T, w, h, each):
    """Calls each(rows, cols, triangle, weights) for all points of a picture a triangle covers."""
    X, Y = uv[..., 0] * w - .5, uv[..., 1] * h - .5
    for i in range(len(T)):
        x, y = X[i], Y[i]; x0, x1, y0, y1 = int(max(0, np.floor(x.min()))), int(min(w - 1, np.ceil(x.max()))), int(max(0, np.floor(y.min()))), int(min(h - 1, np.ceil(y.max()))); d = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
        if x1 < x0 or y1 < y0 or abs(d) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); b = ((gx - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (gy - y[0])) / d; c = ((x[1] - x[0]) * (gy - y[0]) - (gx - x[0]) * (y[1] - y[0])) / d; a = 1 - b - c; e = .75 / max(1, min(np.ptp(x), np.ptp(y))) + .02; ok = (a >= -e) & (b >= -e) & (c >= -e)
        if ok.any(): each(gy[ok], gx[ok], i, np.stack([a[ok], b[ok], c[ok]], 1))
def sample(im, uv): h, w = im.shape[:2]; x, y = np.clip(uv[:, 0] * w - .5, 0, w - 1.001), np.clip(uv[:, 1] * h - .5, 0, h - 1.001); i, j = x.astype(int), y.astype(int); f, g = (x - i)[:, None], (y - j)[:, None]; im = im.reshape(h, w, -1); return (im[j, i] * (1 - f) + im[j, i + 1] * f) * (1 - g) + (im[j + 1, i] * (1 - f) + im[j + 1, i + 1] * f) * g
def spread(a, on, times):
    a, on = a.copy(), on.copy()
    for _ in range(times):
        for ax, s in ((0, 1), (0, -1), (1, 1), (1, -1)): m = np.roll(on, s, ax) & ~on; a[m] = np.roll(a, s, ax)[m]; on |= m
    return a
def loops(T):
    d = {}; [d.__setitem__((a, b), 1) for f in T for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0]))]; nxt = {}; [nxt.setdefault(b, []).append(a) for a, b in d if (b, a) not in d]; out = []
    while nxt:
        a = next(iter(nxt)); loop = [a]; b = nxt[a].pop(); 
        if not nxt[a]: del nxt[a]
        while b != a and b in nxt: loop.append(b); c = nxt[b].pop(); (nxt.pop(b) if not nxt[b] else 0); b = c
        out.append(loop)
    return out
report = {}
people = {}
for name, g in G.items():
    if ONLY and name not in ONLY: continue
    part = g['part']; c = people.setdefault(g['from'], None) or Crew(g['from']); people[g['from']] = c; P, N, UV, T, W, im = whole(c); pics = [[c.image(p, k) for p in ('Body', 'Head')] for k in ('colour', 'normal', 'orm')]
    # ---- what each triangle is made of
    refs = [(KIND.index(k), feel(np.array(v, float) / 255)) for k, vs in g['stuff'].items() for v in vs]; codes = np.array([r[0] for r in refs]); at = np.array([r[1] for r in refs])
    what = lambda col: codes[np.linalg.norm(feel(col)[..., None, :] - at, axis=-1).argmin(-1)]
    cen = P[T].mean(1); tw = W[T].mean(1); bar = np.array([[1 / 3] * 3, [.6, .2, .2], [.2, .6, .2], [.2, .2, .6]]); uvs = (UV[T][:, None] * bar[None, :, :, None]).sum(2); cols = np.zeros((len(T), 4, 3))
    for k in (0, 1): m = im == k; cols[m] = sample(pics[0][k], uvs[m].reshape(-1, 2)).reshape(-1, 4, 3)
    lab = what(cols); mine = np.array([KIND.index(k) for k in g['mine']]); votes = np.isin(lab, mine).mean(1)
    Tall = np.unique(T[im == 0]); first, inv = weld(P); Tw = inv[T]; nw = len(first); e = np.sort(np.concatenate([Tw[:, [0, 1]], Tw[:, [1, 2]], Tw[:, [2, 0]]]), 1); tri = np.tile(np.arange(len(T)), 3); o = np.lexsort((e[:, 1], e[:, 0])); e, tri = e[o], tri[o]; same = (e[1:] == e[:-1]).all(1); pairs = np.stack([tri[1:][same], tri[:-1][same]], 1)
    votes = even(votes[:, None], pairs, 1., g.get('even', 3))[:, 0]; arm = np.array([stem(n) in ('upper_arm', 'forearm', 'forearm_twist', 'hand') or n.startswith(('thumb', 'index', 'middle', 'ring', 'pinky')) for n in names]); arms = tw[:, arm].sum(1) > .4; y = cen[:, 1]
    on = votes > .5; hem = c.raw(0, c.cfg['hem'])[1] + g.get('lift', 0); lo, hi = g.get('between', [hem - .035, hem + .035]); on = np.where(y < lo, (part != 'top') & ((y > .3) | on), np.where(y > hi, part == 'top', on)) if part != 'boots' else on & (y < hi)
    if part == 'bottom' and 'over' in g: on &= y > g['over']
    on = on | arms if part == 'top' else on & ~arms
    if part == 'top': on &= ~((im == 1) & ((y > c.raw(0, c.cfg['chin'])[1] + g.get('collar', -9)) | ~np.isin(lab, [1, 2, 3, 4]).all(1))); on &= ~((im == 0) & (even((lab == 0).mean(1)[:, None], pairs, 1., 2)[:, 0] > .6) & ~arms & (np.abs(cen[:, 0]) < .12) & (y > c.at('chest')[1]))
    for b in g.get('drop', []): on &= ~np.all((cen > b[0]) & (cen < b[1]), axis=1)
    nbr = np.zeros(len(T)); np.add.at(nbr, pairs[:, 0], on[pairs[:, 1]]); np.add.at(nbr, pairs[:, 1], on[pairs[:, 0]]); on = np.where(nbr >= 2, True, on & (nbr > 0)) if part != 'boots' else on
    use = Tw[on]; lab_ = np.arange(nw)
    while True:
        a = lab_[use].min(1); l2 = lab_.copy(); np.minimum.at(l2, use.ravel(), np.repeat(a, 3)); l2 = l2[l2]
        if (l2 == lab_).all(): break
        lab_ = l2
    cnt = np.bincount(lab_[use[:, 0]], minlength=nw); big = cnt[lab_[use[:, 0]]] > g.get('scrap', 80); TT = use[big]; keepT = np.nonzero(on)[0][big]; uv3, src = UV[T[keepT]], im[keepT]; v = np.unique(TT); to = np.full(nw, -1); to[v] = np.arange(len(v)); TT = to[TT]; PP, NN, WW = P[first][v], normals(P[first], Tw)[v], W[first][v]; log = []
    own = sizes(c, P[Tall], W[Tall]); own = {k: v for k, v in own.items() if np.ndim(v) == 0 or v[1] > .07}; own.setdefault('chest', own.get('spine')); PP, NN = refit(c, PP, NN, WW, g.get('loose', {}), own, log)
    # ---- open ends: made even, then turned in so nobody sees an edge or a gap
    small = [l for l in loops(TT) if len(l) <= 14]
    if small: # little holes where a colour was misread
        cu_ = {}; [cu_.setdefault(int(TT[i, k]), (uv3[i, k], src[i])) for i in range(len(TT)) for k in range(3)]; fT, fU, fS = [], [], []
        for l in small:
            for i in range(1, len(l) - 1): fT.append((l[0], l[i], l[i + 1])); q0 = cu_[l[0]]; fU.append([q0[0]] * 3); fS.append(q0[1])
        TT = np.vstack([TT, fT]); uv3 = np.concatenate([uv3, np.array(fU)]); src = np.concatenate([src, fS])
    ends = [l for l in loops(TT) if len(l) > 14]; hemy = min([PP[l][:, 1].mean() for l in ends if len(l) > 30] or [.8]); addP, addW, addT, addUV, addS = [], [], [], [], []; n = len(PP)
    corner = {}; [corner.setdefault(int(TT[i, k]), uv3[i, k]) for i in range(len(TT)) for k in range(3)]; srcv = {}; [srcv.setdefault(int(q), int(src[i])) for i in range(len(TT)) for q in TT[i]]
    for l in ends:
        q = PP[l]; m = len(l)
        for _ in range(6): q = q * .5 + (np.roll(q, 1, 0) + np.roll(q, -1, 0)) * .25
        PP[l] = q; mid = q.mean(0); up = (1 if mid[1] < 1.0 else -1) if part == 'top' else (1 if mid[1] > .5 else -1) if part == 'bottom' else 1; deep = g.get('deep', {'top': .025, 'bottom': .06, 'boots': .05}[part]) if not (part == 'top' and mid[1] > 1) else .02; inn = {'top': .02, 'bottom': .022, 'boots': .022}[part] if not (part == 'top' and mid[1] > 1) else .012
        d = q - mid; d[:, 1] = 0; r = np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6); rings = [(q - d / r * np.minimum(inn, r * .5) + [0, up * deep, 0], WW[l])]
        if part == 'boots': # a plain sock going up inside the trouser leg
            c_ = q[:, [0, 2]].mean(0); d_ = q[:, [0, 2]] - c_; d_ = d_ / np.maximum(np.linalg.norm(d_, axis=1, keepdims=True), 1e-6) * .04 + c_; hy = max(mid[1], .15); rings = [(np.stack([d_[:, 0], np.full(m, hy + k), d_[:, 1]], 1), WW[l]) for k in (.0, .05)]
        elif part == 'top' and mid[1] < 1: rings[0][0][:, 1] = np.median(q[:, 1]) + deep
        elif part == 'bottom' and up < 0: PP[l, 1] = q[:, 1] * .2 + np.median(q[:, 1]) * .8; q = PP[l]; rings[0][0][:, 1] = np.median(q[:, 1]) + .02
        if part == 'bottom' and up > 0: # the waist goes on up under whatever is worn over it
            a_ = np.arctan2(q[:, 2] + .012, q[:, 0]); rings = []; hw = np.zeros((1, WW.shape[1])); hw[0, ix('hips')] = 1
            for t in (.2, .5, 1.): e = ss(0, 1, t); want = np.stack([np.cos(a_) * .146, np.full(m, 1.0), np.sin(a_) * .098 - .012], 1); rings.append(((q * (1 - e) + want * e) * [1, 0, 1] + (q * (1 - t) + want * t) * [0, 1, 0], WW[l] * (1 - e) + hw * e))
        last = list(l)
        for q2, w2 in rings:
            addP += q2.tolist(); addW += w2.tolist()
            for i in range(m): a, b = i, (i + 1) % m; cu, cb = corner[l[a]], corner[l[b]]; addT += [(last[b], last[a], n + a), (last[b], n + a, n + b)]; addUV += [[cb, cu, cu], [cb, cu, cb]]; addS += [srcv[l[a]]] * 2
            last = [n + i for i in range(m)]; n += m
    core = len(TT)
    if addP: PP = np.vstack([PP, addP]); WW = np.vstack([WW, addW]); TT = np.vstack([TT, addT]); uv3 = np.concatenate([uv3, np.array(addUV)]); src = np.concatenate([src, addS])
    if part == 'boots': # flat on the floor
        ank = C0.at('foot.L')[1]; lo_ = PP[:, 1].min(); PP[:, 1] = np.where(PP[:, 1] < ank, (PP[:, 1] - lo_) * ank / (ank - lo_), PP[:, 1])
    # ---- its own picture: islands packed again, light and dark kept, colour taken out
    w, h = SIZE[part]; me = bpy.data.meshes.new(name); me.from_pydata(PP.tolist(), [], TT.tolist()); me.uv_layers.new(name='uv'); flip = uv3.copy(); flip[..., 1] = 1 - flip[..., 1]; flip[..., 0] = flip[..., 0] * h / w + src[:, None] * 2; me.uv_layers[0].data.foreach_set('uv', flip.reshape(-1).astype(np.float32)); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    for o_ in bpy.context.view_layer.objects: o_.select_set(False)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=False, scale=True, margin_method='ADD', margin=.006, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    nu = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', nu); nu = nu.reshape(-1, 3, 2).astype(float); nu[..., 1] = 1 - nu[..., 1]; nu *= .975; nu[core:] = [1 - 7 / w, 1 - 7 / h]; okk = np.array([p.vertices[:] for p in me.polygons]); assert (okk == TT).all()
    col, nor, orm, place, done = np.zeros((h, w, 3)), np.zeros((h, w, 3)) + [.5, .5, 1], np.ones((h, w, 3)), np.zeros((h, w, 3)), np.zeros((h, w), bool); armw = np.zeros((h, w)); aw = WW[:, arm].sum(1); handw = np.zeros((h, w)); finger = np.array([n.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')) for n in names]); hw_ = WW[:, finger].sum(1)
    def each(r, q, i, b):
        u = b @ uv3[i]; s = src[i]; col[r, q] = sample(pics[0][s], u); nor[r, q] = sample(pics[1][s], u); orm[r, q] = sample(pics[2][s], u); place[r, q] = b @ PP[TT[i]]; armw[r, q] = b @ aw[TT[i]]; handw[r, q] = b @ hw_[TT[i]]; done[r, q] = True
    raster(nu[:core], TT[:core], w, h, each); L = what(col); allow = np.isin(L, mine); L = np.where(allow, L, mine[0])
    if part == 'top': sk = mine[mine != 0]; L = np.where((L == 0) & (armw < .3), sk[0], L); L = np.where(handw > .75, 0, L); L = np.where((armw > .55) & np.isin(L, [2, 3, 4]), 1, L)
    for box in g.get('paint', []): L[np.all((place > box[1]) & (place < box[2]), axis=-1) & np.isin(L, [KIND.index(k) for k in box[3]] if len(box) > 3 else mine)] = KIND.index(box[0])
    for _ in range(3): votes_ = np.stack([sum(np.roll(np.roll((L == k) & done, i, 0), j, 1).astype(np.int16) for i in (-2, -1, 0, 1, 2) for j in (-2, -1, 0, 1, 2)) for k in range(len(KIND))]); L = np.where(done, votes_.argmax(0), L)
    todo = done & np.isin(L, [2, 3, 4, 6]) # small stray marks go back to the cloth round them
    while todo.any():
        r0, c0 = np.argwhere(todo)[0]; k = L[r0, c0]; stack, got = [(r0, c0)], []; todo[r0, c0] = False
        while stack:
            a, b = stack.pop(); got.append((a, b))
            for q in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= q[0] < h and 0 <= q[1] < w and todo[q] and L[q] == k: todo[q] = False; stack.append(q)
        if len(got) < g.get('stray', 420): got = np.array(got); L[got[:, 0], got[:, 1]] = 1 if part == 'top' else mine[0]
    lum = lin(col) @ np.array([.3, .5, .2]); shade = np.ones((h, w)); keep = g.get('keep', {})
    for k in np.unique(L[done]): m = (L == k) & done; md_ = np.percentile(lum[m], 60); p = keep.get(KIND[k], .75 if md_ > .04 else .45); shade[m] = np.clip((np.maximum(lum[m], 1e-4) / max(md_, 1e-4)) ** p, .25, 1.7)
    odd = done & ~np.isin(what(col), mine); shade[odd] = np.minimum(shade[odd], 1.); shade *= (1 - .55 * (1 - orm[..., 0])); plain, vis = L.copy(), L.copy(); plain[np.isin(plain, [3, 4])] = 1
    if g.get('vest'): # a hi-vis vest put on over this top: painted by place, and the cloth under it stands off a little
        v_ = {**dict(low=hemy - .004, neck=1.16, open=.007, arm=.36), **(g['vest'] if isinstance(g['vest'], dict) else {})}; X, Y, Zz = np.abs(place[..., 0]), place[..., 1], place[..., 2]; body = done & np.isin(L, [1, 2]) & (armw < v_['arm']) & (Y > v_['low']); front = Zz > -.01
        body &= ~(front & (X < v_['open'] + np.maximum(0, Y - v_['neck']) * .62)); body &= ~(~front & (Y > 1.325)); band = lambda a, b: (Y > a) & (Y < b); lo_ = v_['low']; tape = body & (band(lo_ + .06, lo_ + .105) | band(lo_ + .19, lo_ + .235) | ((X > .072) & (X < .112) & (Y > lo_ + .235))); vis[body] = 3; vis[tape] = 4
    elif g.get('coat'): vis = np.where((L == 1), 3, L)
    L[-14:, -14:] = plain[-14:, -14:] = vis[-14:, -14:] = {'top': 1, 'bottom': 5, 'boots': 6}[part]; done[-14:, -14:] = True; shade[-14:, -14:] = {'top': .45, 'bottom': .85, 'boots': 1.}[part]; nor[-14:, -14:] = [.5, .5, 1]
    out = {}; pad = lambda a: spread(a, done, 5)
    save(pad(srgb(np.clip(shade / 2, 0, 1))), f'{OUT}/{name}_shade.jpg', 86); save(pad(nor), f'{OUT}/{name}_normal.jpg', 88); save(np.dstack([pad(plain), pad(vis), np.zeros((h, w))]) * 16 / 255., f'{OUT}/{name}_stuff.png'); save(pad(col), f'{OUT}/{name}_colour.jpg')
    # ---- two sizes: one to stand near, one for a crowd
    me.uv_layers[0].data.foreach_set('uv', nu.reshape(-1).astype(np.float32)); full = tree_of(PP, TT); fn = normals(PP, TT); data = {}
    for lod, want in zip(('near', 'far'), g['tris']):
        vg = ob.vertex_groups.new(name=lod); aw_ = WW[:, [stem(n)[:5] in ('hand', 'thumb', 'index', 'middl', 'ring1', 'ring2', 'ring3', 'ring', 'pinky') or n.startswith(('ring', 'pinky', 'index', 'middle', 'thumb')) for n in names]].sum(1); [vg.add([i], 1. - g.get('hands', .004) * float(aw_[i]), 'REPLACE') for i in range(len(PP))]
        md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, want / len(TT)); md.vertex_group = lod; md.vertex_group_factor = 1; md.use_collapse_triangulate = True; low = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); low.calc_loop_triangles(); LP = np.array([q.co[:] for q in low.vertices]); LT = np.array([t.vertices[:] for t in low.loop_triangles]); LL = np.array([t.loops[:] for t in low.loop_triangles]); u = np.empty(len(low.loops) * 2); low.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 2)[LL]; ob.modifiers.clear()
        LW, LN = np.zeros((len(LP), WW.shape[1])), np.zeros((len(LP), 3))
        for i, p in enumerate(LP):
            a_, _, f, _ = full.find_nearest(Vector(p)); a, b, d = PP[TT[f]]; v0, v1, v2 = b - a, d - a, np.array(a_) - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; q = d00 * d11 - d01 * d01 or 1e-12; s, t = (d11 * d20 - d01 * d21) / q, (d00 * d21 - d01 * d20) / q; k = np.clip([1 - s - t, s, t], 0, 1); k /= k.sum(); LW[i] = k @ WW[TT[f]]; LN[i] = k @ fn[TT[f]]
        data |= {lod + '_P': LP, lod + '_T': LT, lod + '_UV': u, lod + '_W': LW, lod + '_N': LN / np.maximum(np.linalg.norm(LN, axis=1, keepdims=True), 1e-9)}
    np.savez(f'{OUT}/{name}.npz', **data); own2 = sizes(C0, PP, WW); print(name, part, 'from', c.who, len(TT), '->', len(data['near_T']), len(data['far_T']), 'ends', [(len(l), PP[l][:, 1].mean().round(2)) for l in ends], log, 'size', {k: np.round(v, 3).tolist() for k, v in own2.items()}, 'y', PP[:, 1].min().round(3), PP[:, 1].max().round(3), 'stuff', {KIND[k]: int((L[done] == k).sum()) for k in np.unique(L[done])})
    tint = {0: [.80, .60, .50], 1: [.30, .42, .62], 2: [.9, .9, .88], 3: [.95, .85, .15], 4: [.75, .76, .78], 5: [.45, .42, .36], 6: [.2, .2, .22], 7: [.55, .36, .2], 8: [.15, .15, .16]}; pic = np.array([tint[i] for i in range(9)])[vis] * shade[..., None]
    vc = np.zeros((len(data['near_P']), 3)); uvn = data['near_UV']; vc[data['near_T'].ravel()] = sample(pic, uvn.reshape(-1, 2)); tall = {'top': (1.08, .85), 'bottom': (.5, 1.05), 'boots': (.12, .32)}[part]
    vf = np.zeros((len(data['far_P']), 3)); vf[data['far_T'].ravel()] = sample(pic, data['far_UV'].reshape(-1, 2))
    save(np.concatenate([draw(data['near_P'], data['near_T'], vc, yaw, (0, tall[0]), tall[1], 300, 400) for yaw in (0, 60, 180)] + [draw(data['far_P'], data['far_T'], vf, 20, (0, tall[0]), tall[1], 300, 400, data['far_N'])], 1), f'{OUT}/p_{name}.jpg')
