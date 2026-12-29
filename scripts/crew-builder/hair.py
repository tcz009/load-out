"""Hair for background people, off the finished crew's own heads and on to the clean one. blender -b --factory-startup -P hair.py -- WORKDIR (after heads.py)"""
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from common import *
OUT = sys.argv[sys.argv.index('--') + 1]; Z = np.load(OUT + '/fits.npz'); F = np.load(OUT + '/faces.npz'); T0, mean = F['T'], F['mean']; tm = tree_of(mean, T0); n_mean = normals(mean, T0)
STYLES = json.load(open(HERE + '/hair.json')); out = {}; sheet = []
from mathutils.kdtree import KDTree
def feel(c): # colour without brightness first, brightness a little
    c = np.maximum(lin(c), 1e-4); return np.stack([np.log(c[:, 1] / c[:, 0]), np.log(c[:, 2] / c[:, 0]), .35 * np.log(c.mean(1))], 1)
for name, c in STYLES.items():
    w = c['from']; me = Crew(w); o = me.mesh['Head']; k, m = Z['km_' + w][0], Z['km_' + w][1:]; col = me.colour('Head'); first, inv = weld(o['P']); P = (o['P'][first] - m) * k + [0, 1.55, .09]; T = inv[o['T']]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; col = col[first]; q = feel(col); S = Z['S_' + w]; ts = tree_of(S, T0)
    crown = P[:, 1] > P[:, 1].max() - .035; cheek = (P[:, 2] > .055) & (np.abs(P[:, 0]) < .06) & (np.abs(P[:, 0]) > .025) & (P[:, 1] > 1.485) & (P[:, 1] < 1.52); hair = [np.median(q[crown], 0)] + [feel(np.array([h]) / 255.)[0] for h in c.get('also', [])]; skin = [np.median(q[cheek], 0)] + [feel(np.array([h]) / 255.)[0] for h in c.get('not', [])]
    near = lambda a: np.min([np.linalg.norm(q - x, axis=1) for x in a], 0); score = near(skin) - near(hair); E = edges(T); score = even(score[:, None], E, 1., c.get('even', 2))[:, 0]
    n = normals(S, T0); far = np.zeros(len(P))
    for i, p in enumerate(P): h, hn, _, d = ts.find_nearest(Vector(p)); far[i] = np.dot(p - np.array(h), np.array(hn))
    inside_face = (np.abs(P[:, 0]) < .072) & (P[:, 2] > .035) & (P[:, 1] < 1.592) & (far < c.get('proud', .006)); on = (score > c.get('least', 0)) & ~inside_face
    for b in c.get('drop', []): on &= ~np.all((P > np.array(b[0])) & (P < np.array(b[1])), axis=1)
    for b in c.get('keep', []): on |= np.all((P > np.array(b[0])) & (P < np.array(b[1])), axis=1)
    TT = T[on[T].sum(1) >= 2]
    # one sound piece, loose scraps left out
    lab = np.arange(len(P))
    while True:
        a = lab[TT].min(1); l2 = lab.copy(); np.minimum.at(l2, TT.ravel(), np.repeat(a, 3)); l2 = l2[l2]
        if (l2 == lab).all(): break
        lab = l2
    count = np.bincount(lab[TT[:, 0]], minlength=len(P)); TT = TT[count[lab[TT[:, 0]]] > c.get('scrap', 60)]; use = np.unique(TT); to = np.full(len(P), -1); to[use] = np.arange(len(use)); H, HT = P[use], to[TT]
    # carried from their head to the clean one, place by place
    kd = KDTree(len(S)); [kd.insert(Vector(p), i) for i, p in enumerate(S)]; kd.balance(); B, BW = np.zeros((len(H), 6), int), np.zeros((len(H), 6))
    for i, p in enumerate(H): f = kd.find_n(Vector(p), 6); B[i] = [x[1] for x in f]; d = np.array([x[2] for x in f]); BW[i] = 1 / (d + .004) ** 2
    BW /= BW.sum(1, keepdims=True); shift = ((mean - S)[B] * BW[..., None]).sum(1); eh = edges(HT); shift = even(shift, eh, 1., 12); H = H + shift
    if 'dome' in c: y, a = c['dome']; lose = H[:, 1] > y - a * (H[:, 0] ** 2 + (H[:, 2] + .02) ** 2 * .6) + .012; HT = HT[lose[HT].sum(1) < 2]
    if 'dome' in c: y, a = c['dome']; top_ = y - a * (H[:, 0] ** 2 + (H[:, 2] + .02) ** 2 * .6); H[:, 1] = np.where(H[:, 1] > top_, top_ + (H[:, 1] - top_) * .12, H[:, 1]) # a bow pressed flat
    if c.get('mirror'): H = H * [-1, 1, 1]; HT = HT[:, ::-1]
    d = {}; [d.__setitem__((a, b), 1) for f in HT for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0]))]; rim = np.zeros(len(H), bool)
    for a, b in d:
        if (b, a) not in d: rim[a] = rim[b] = True
    r = rim.astype(float)
    for _ in range(3): s_ = r.copy(); np.maximum.at(s_, eh[:, 0], r[eh[:, 1]] - .3); np.maximum.at(s_, eh[:, 1], r[eh[:, 0]] - .3); r = s_
    up = c.get('up', .004); H2 = H.copy()
    for i, p in enumerate(H): # the edge goes in under the skin so it meets it in a clean line; the rest stays outside
        h, hn, _, dd = tm.find_nearest(Vector(p)); h, hn = np.array(h), np.array(hn); g = np.dot(p - h, hn)
        if dd < .05: H2[i] = h + (p - h) + hn * (max(g, up) - g if not rim[i] else (-.004 - g if g < c.get('tuck', .02) else 0))
    H = even(H2, eh, .3 * (1 - rim), 1)
    want = c.get('near', 2600); me_ = bpy.data.meshes.new('h'); me_.from_pydata(H.tolist(), [], HT.tolist()); ob = bpy.data.objects.new('h', me_); bpy.context.scene.collection.objects.link(ob); res = {}
    for lod, tris in (('near', want), ('far', c.get('far', 330))):
        md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, tris / len(HT)); md.use_collapse_triangulate = True; lo = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); lo.calc_loop_triangles(); LP = np.array([v.co[:] for v in lo.vertices]); LT = np.array([t.vertices[:] for t in lo.loop_triangles]); ob.modifiers.clear(); res[lod] = (LP, LT)
        if lod == 'far': fulln, th = normals(H, HT), tree_of(H, HT); N = np.array([fulln[HT[th.find_nearest(Vector(p))[2]]].mean(0) for p in LP]); N /= np.linalg.norm(N, axis=1, keepdims=True)
        else: N = normals(LP, LT)
        out |= {f'{name}_{lod}_P': LP, f'{name}_{lod}_T': LT, f'{name}_{lod}_N': N}
    # which skin lies under it, so no bare scalp shows through a gap
    th = tree_of(H, HT); cover = np.zeros(len(mean))
    for i, p in enumerate(mean): h, _, _, dd = th.ray_cast(Vector(p - n_mean[i] * .006), Vector(n_mean[i]), .05); cover[i] = h is not None
    cover *= ~((mean[:, 2] > .03) & (np.abs(mean[:, 0]) < .075) & (mean[:, 1] < 1.60)); cover = even(cover[:, None], edges(T0), 1., 2)[:, 0]; out[name + '_cover'] = cover; print(name, 'from', w, len(HT), '->', len(res['near'][1]), len(res['far'][1]), 'rim', int(rim.sum()))
    hc = np.array(c.get('show', [.25, .16, .1])); sk = np.array([.82, .66, .56]); PP = np.concatenate([mean, res['near'][0]]); TP = np.concatenate([T0, res['near'][1] + len(mean)]); C = np.concatenate([sk + (hc - sk) * np.clip(cover, 0, 1)[:, None], np.tile(hc, (len(res['near'][0]), 1))])
    sheet.append(np.concatenate([draw(PP, TP, C, y, (0, 1.55), .42, 300) for y in (0, 60, 180, 300)], 0))
np.savez(OUT + '/hair.npz', **out); save(np.concatenate(sheet, 1), OUT + '/hair.jpg')
