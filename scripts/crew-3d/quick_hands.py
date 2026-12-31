"""Gives a raw model the hands of another of our own new people: for a raw hand with too many fingers. Works on a copy. Left goes to left, right to right.
<blender python> quick_hands.py RAW.glb HEIGHT JOINTS.json DONOR.glb DONOR_HEIGHT DONOR_JOINTS.json OUT.glb OUT_JOINTS.json left:I,P right:I,P [sew]
sew: for a bare wrist, where no sleeve hides the join: both arms are cut straight, the new wrist takes the old one's shape and colour over 4 cm, and the two edges are sewn together.
I and P: the numbers of the index and the little finger in the picture of quick_fingers.py count, on the model that gets the hands (the donor has five, so 1 and 4).
The new hand is turned and sized to the old one, starts 3 cm inside the sleeve, takes the old hand's skin colour, and brings its finger joints with it: no joints step after this."""
import sys; sys.dont_write_bytecode = True
from quick_fingers import *
KEEP, S = .92, 2048 # the old sheet is squeezed into the top 92 parts, the hands are painted in the strip under it
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
ratio = lambda c: c / np.maximum(c @ [.3, .59, .11], .02)[..., None]
def hand(P, I, J, side, i, p):
    F, Q, same, T, near, w, ax = fingers(P, I, J, side); a = F[p]['tip'] - F[i]['tip']; a = a - ax * (a @ ax); a /= np.linalg.norm(a); return dict(F=F, w=w, ax=ax, R=np.stack([a, ax, np.cross(a, ax)], 1), long=max(f['away'] for f in F), tips=[f['tip'] for f in F])
def joined(P, I, on, tips):
    """Of the triangles marked on, the piece the fingertips belong to."""
    first, same = np.unique(np.round(P, 5), axis=0, return_index=True, return_inverse=True)[1:]; Q = P[first]; T = same.ravel()[I[on]]; lab = np.arange(len(Q))
    while True:
        low = lab[T].min(1); new = lab.copy(); [np.minimum.at(new, T[:, k], low) for k in range(3)]; new = new[new]
        if (new == lab).all(): break
        lab = new
    used = np.unique(T); want = {lab[used[np.linalg.norm(Q[used] - t, axis=1).argmin()]] for t in tips}; return np.nonzero(on)[0][np.isin(lab[T[:, 0]], list(want))]
def clip(X, d): # triangles as corners with everything they carry (n, 3, k); only the part where d > 0 is kept
    out = [X[(d > 0).all(1)]]
    for want in (1, 2):
        s = (d > 0).sum(1) == want; A, e = X[s], d[s]
        if not len(A): continue
        lone = (e > 0).argmax(1) if want == 1 else (e <= 0).argmax(1); r = np.arange(len(A)); a, b, c = (A[r, (lone + k) % 3] for k in range(3)); da, db, dc = (e[r, (lone + k) % 3][:, None] for k in range(3)); ab = a + (b - a) * (da / (da - db)); ac = a + (c - a) * (da / (da - dc))
        out += [np.stack([a, ab, ac], 1)] if want == 1 else [np.stack([ab, b, c], 1), np.stack([ab, c, ac], 1)]
    return np.concatenate(out)
def ring(X, w, R, at): # the points of a straight cut, in order round the arm: angle, how far out, place
    q = X.reshape(-1, X.shape[2])[:, :3]; l = (q - w) @ R; q = np.unique(np.round(q[np.abs(l[:, 1] - at) < 1e-6], 6), axis=0); l = (q - w) @ R; m = (l.min(0) + l.max(0)) / 2; a = np.arctan2(l[:, 2] - m[2], l[:, 0] - m[0]); o = np.argsort(a); return a[o], np.hypot(l[:, 0] - m[0], l[:, 2] - m[2])[o], q[o], m
def pictures(g): # every picture of the raw, by what it is for
    m = g.j['materials'][g.j['meshes'][0]['primitives'][0]['material']]; q = m['pbrMetallicRoughness']; out = {}
    for k, t in (('colour', q.get('baseColorTexture')), ('orm', q.get('metallicRoughnessTexture')), ('normal', m.get('normalTexture'))):
        if t: n = g.j['textures'][t['index']]['source']; f = tempfile.mktemp(suffix='.png'); open(f, 'wb').write(bytes(g.views[g.j['images'][n]['bufferView']])); out[k] = (n, image(f)); os.remove(f)
    return out
def write(out, g, P, N, U, I, pics):
    j = json.loads(json.dumps(g.j)); B = bytearray(); V = []
    def add(b, **k): V.append(dict(buffer=0, byteOffset=len(B), byteLength=len(b), **k)); B.extend(b); B.extend(b'\0' * (-len(B) % 4)); return len(V) - 1
    pr = j['meshes'][0]['primitives'][0]; acc = [dict(bufferView=add(P.astype('<f4').tobytes(), target=34962), componentType=5126, count=len(P), type='VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()), dict(bufferView=add(N.astype('<f4').tobytes(), target=34962), componentType=5126, count=len(P), type='VEC3'), dict(bufferView=add(U.astype('<f4').tobytes(), target=34962), componentType=5126, count=len(P), type='VEC2'), dict(bufferView=add(I.astype('<u4').tobytes(), target=34963), componentType=5125, count=I.size, type='SCALAR')]
    pr['attributes'] = dict(POSITION=0, NORMAL=1, TEXCOORD_0=2); pr['indices'] = 3; j['accessors'] = acc; done = {n: a for n, a in pics.values()}
    for n, im in enumerate(j['images']):
        if n in done: f = tempfile.mktemp(suffix='.jpg'); save(f, done[n], 95); b = open(f, 'rb').read(); os.remove(f); im['mimeType'] = 'image/jpeg'
        else: b = bytes(g.views[im['bufferView']])
        im['bufferView'] = add(b)
    j['bufferViews'] = V; j['buffers'] = [dict(byteLength=len(B))]; js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); open(out, 'wb').write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(B)) + struct.pack('<I', len(js)) + b'JSON' + js + struct.pack('<I', len(B)) + b'BIN\0' + bytes(B))
def change(raw, height, J, donor, dh, DJ, which, sew=False):
    P, I, uv, tex = load(raw, height); g = Glb(raw); D, DI, duv, dtex = load(donor, dh); U = np.zeros((len(P), 2)); U[I] = uv; U[:, 1] *= KEEP; pics = pictures(g); gone = np.zeros(len(I), bool); adds = []; soup = []; J = json.loads(json.dumps(J)); cent = P[I].mean(1); rc = pick(tex, uv[..., 0].mean(1), uv[..., 1].mean(1)); dc = pick(dtex, duv[..., 0].mean(1), duv[..., 1].mean(1)); dcent = D[DI].mean(1); top = int(S * KEEP); sheet = {}
    for k, (n, a) in pics.items():
        y, x = np.mgrid[:top, :S]; b = np.zeros((S, S, 3), np.float32); b[:top] = pick(a, (x + .5) / S, (y + .5) / top); b[top:] = [.5, .5, 1] if k == 'normal' else [1, .6, 0]; sheet[k] = b
    for no, (side, i, p) in enumerate(which):
        m = 1 if side == 'left' else -1; A = hand(P, I, J, side, i, p); B = hand(D, DI, DJ, side, 1, 4); k = A['long'] / B['long']; R = A['R'] @ B['R'].T; to = lambda q: (q - B['w']) @ R.T * k + A['w']
        al = (cent - A['w']) @ A['ax']; far = np.linalg.norm(cent - A['w'] - al[:, None] * A['ax'], axis=1); there = (cent[:, 0] * m > 0) & (far < (.2 if sew else .13)) & (al < A['long'] * 1.25); deep = there & (al > .45 * A['long']); flesh = np.median(rc[deep], 0); skin = np.linalg.norm(ratio(rc) - ratio(flesh), axis=1) < .3
        off = there & ((al > .25 * A['long']) | (skin & (al > -.025) & (rc.mean(1) > .3 * flesh.mean()))); own_ = np.zeros(len(I), bool); own_[joined(P, I, off, A['tips'])] = True; off &= own_ | (al > .25 * A['long']) # a pale mark on the cuff is not skin: only what hangs on to the hand goes
        if sew: # cut straight 1 cm above the wrist
            arm = joined(P, I, there & (al > -.09), A['tips']); arm_ = np.zeros(len(I), bool); arm_[arm] = True; off = arm_ & (al > -.03); X = np.concatenate([P[I[off]], np.stack([uv[off][..., 0], uv[off][..., 1] * KEEP], -1)], 2); X = clip(X, -.01 - (X[..., :3] - A['w']) @ A['ax']); ta, tr, tq, tm = ring(X, A['w'], A['R'], -.01); soup.append(X); wc = np.median(rc[arm_ & (np.abs(al + .02) < .012)], 0)
            ix = np.nonzero(arm_ & (al > -.09))[0]; xy = np.stack([uv[ix][..., 0] * S, uv[ix][..., 1] * top], -1); who, sh = cover(xy.reshape(-1, 2), np.arange(len(ix) * 3).reshape(-1, 3), S, S); hit = who >= 0; up = (((P[I[ix]] - A['w']) @ A['ax'])[who[hit]] * sh[hit]).sum(1); k_ = (ss(-.07, -.014, up) * .9)[:, None]; sheet['colour'][hit] = sheet['colour'][hit] * (1 - k_) + wc * k_ # the arm's own paint fades into the wrist's colour too: hairs that stop dead show the join
        gone |= off
        bl = (dcent - B['w']) @ B['ax']; bf = np.linalg.norm(dcent - B['w'] - bl[:, None] * B['ax'], axis=1); on = (dcent[:, 0] * m > 0) & (bf < .13) & (bl > -.03 / k) & (bl < B['long'] * 1.2); on = joined(D, DI, on, B['tips']); gain = flesh / np.median(dc[on][bl[on] > .45 * B['long']], 0); t = DI[on]; q = to(D); duv_ = duv[on]
        if sew: # the new wrist, cut 4 mm further down, bent to the old one's outline
            X = np.concatenate([q[t], duv_], 2); X = clip(X, (X[..., :3] - A['w']) @ A['ax'] + .006); da, dr, dq, dm = ring(X, A['w'], A['R'], -.006); c = X[..., :3].reshape(-1, 3); l = (c - A['w']) @ A['R']; k_ = (1 - ss(-.006, .036, l[:, 1]))[:, None]; m_ = np.array([dm[0], 0, dm[2]]); an = np.arctan2(l[:, 2] - dm[2], l[:, 0] - dm[0]); big = np.interp(an, ta, tr, period=2 * np.pi) / np.interp(an, da, dr, period=2 * np.pi); l2 = l.copy(); l2[:, [0, 2]] = (l[:, [0, 2]] - dm[[0, 2]]) * big[:, None] + tm[[0, 2]]; c = c + (l2 - l) @ A['R'].T * k_; duv_ = X[..., 3:]; q, back_ = np.unique(np.round(c, 6), axis=0, return_inverse=True); t = back_.ravel().reshape(-1, 3); on = np.arange(len(t)); ok_ = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); t, duv_ = t[ok_], duv_[ok_]
            ln = (q - A['w']) @ A['R']; e = np.nonzero(np.abs(ln[:, 1] + .006) < 2e-6)[0]; ea = np.arctan2(ln[e, 2] - tm[2], ln[e, 0] - tm[0]); e = e[np.argsort(ea)]; ea = np.sort(ea); i_, j_, seam = 0, 0, []; na, nb = len(tq), len(e); s0 = int(np.argmin(np.abs(ea - ta[0]))); e = np.roll(e, -s0); ea = np.unwrap(np.roll(ea, -s0)); ta_ = np.append(ta, ta[0] + 2 * np.pi); ea_ = np.append(ea, ea[0] + 2 * np.pi)
            while i_ < na or j_ < nb: # the seam, like a zip
                if j_ >= nb or (i_ < na and ta_[i_ + 1] <= ea_[j_ + 1]): seam.append([tq[i_ % na], q[e[j_ % nb]], tq[(i_ + 1) % na]]); i_ += 1
                else: seam.append([tq[i_ % na], q[e[j_ % nb]], q[e[(j_ + 1) % nb]]]); j_ += 1
            seam = np.array(seam); cs = seam.mean(1); nn = np.cross(seam[:, 1] - seam[:, 0], seam[:, 2] - seam[:, 0]); lm = (cs - A['w']) @ A['R'] - tm; wrong = (nn * ((lm * [1, 0, 1]) @ A['R'].T)).sum(1) < 0; seam[wrong] = seam[wrong][:, ::-1]
        if not sew: # inside a cuff the new wrist is no thicker than the old one was, and sits where it sat: or it comes out through the sleeve
            lo_ = (cent - A['w']) @ A['R']; o_ = there & skin & (np.abs(al - .006) < .014); lq = (q - A['w']) @ A['R']; u_ = np.unique(t); w_n = u_[np.abs(lq[u_, 1] - .006) < .014]; mid_ = lambda v: (np.quantile(v, .95, 0) + np.quantile(v, .05, 0)) / 2; half_ = lambda v: (np.quantile(v, .95, 0) - np.quantile(v, .05, 0)) / 2
            if o_.sum() > 8 and len(w_n) > 8:
                co, ro, cn, rn = mid_(lo_[o_][:, [0, 2]]), half_(lo_[o_][:, [0, 2]]), mid_(lq[w_n][:, [0, 2]]), half_(lq[w_n][:, [0, 2]]); f_ = np.minimum(ro / rn, 1) * .97; g_ = 1 - ss(.0, .04, lq[:, 1]); tight = 1 - .2 * ss(.0, -.02, lq[:, 1]); l2 = lq.copy(); l2[:, [0, 2]] += (((lq[:, [0, 2]] - cn) * f_ * tight[:, None] + co) - lq[:, [0, 2]]) * g_[:, None]; q = q + (l2 - lq) @ A['R'].T; print(side, 'wrist fitted to the cuff: thickness', np.round(f_, 2), 'moved mm', np.round((co - cn) * 1000, 1))
        n = np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]]); back = n @ A['R'][:, 2]; f = back * np.sign(np.median((to(D[t].mean(1)) * 0 + [m, 0, 0]) @ A['R'][:, 2])) > 0
        # paint: the back of the hand and the palm, each seen square on, side by side in the strip
        N = normals(q, t); L = (q - A['w']) @ A['R']; lo, hi = L[np.unique(t)].min(0), L[np.unique(t)].max(0); V2 = np.zeros((len(t), 3, 2)); V2[..., 0] = (L[t][..., 1] - lo[1]) / (hi[1] - lo[1]) * 496 + 8; V2[..., 1] = (L[t][..., 0] - lo[0]) / (hi[0] - lo[0]) * (S - top - 16) + 10
        for s_ in (0, 1):
            mine = np.nonzero(f == bool(s_))[0]; V2[mine, :, 0] += 512 * (no * 2 + s_); xy = V2[mine] + [0, top]; who, sh = cover(xy.reshape(-1, 2), np.arange(len(mine) * 3).reshape(-1, 3), S, S); hit = who >= 0; c = pick(dtex, *(duv_[mine][who[hit]] * sh[hit][..., None]).sum(1).T) * gain
            if sew: far_ = (1 - ss(-.004, .04, (L[t[mine][who[hit]]][..., 1] * sh[hit]).sum(1)))[:, None]; c = c * (1 - far_) + wc * far_
            strip = np.zeros((S, S, 3), np.float32); w_ = hit.astype(np.float32); strip[hit] = c; x0 = 512 * (no * 2 + s_)
            for _ in range(40): # skin colour out past the edges, so no seam shows from far away
                z = np.zeros_like(strip[top:, x0:x0 + 512]); y_ = np.zeros((S - top, 512), np.float32)
                for d in ((0, 1), (0, -1), (1, 0), (-1, 0)): z += np.roll(strip[top:, x0:x0 + 512] * w_[top:, x0:x0 + 512, None], d, (0, 1)); y_ += np.roll(w_[top:, x0:x0 + 512], d, (0, 1))
                new = (w_[top:, x0:x0 + 512] == 0) & (y_ > 0); strip[top:, x0:x0 + 512][new] = z[new] / y_[new][:, None]; w_[top:, x0:x0 + 512][new] = 1
            sheet['colour'][top:, x0:x0 + 512] = np.where(w_[top:, x0:x0 + 512, None] > 0, strip[top:, x0:x0 + 512], flesh)
        nv = [q[t].reshape(-1, 3), N[t].reshape(-1, 3), ((V2 + [0, top]) / S).reshape(-1, 2)]; key, first, same = np.unique(np.round(np.concatenate([nv[0], nv[2]], 1), 6), axis=0, return_index=True, return_inverse=True); adds.append([a[first] for a in nv] + [same.ravel().reshape(-1, 3)])
        if sew: # the seam is painted from one plain spot of wrist, in the corner of this hand's strip
            y0, x0 = S - 9, 512 * (no * 2) + 1; sheet['colour'][y0:y0 + 8, x0:x0 + 8] = wc; soup.append(np.concatenate([seam, np.tile([(x0 + 4) / S, (y0 + 4) / S], (len(seam), 3, 1))], 2))
        d_ = lambda v: np.array(v) * [1 if np.sign(v[0]) == m else -1, 1, 1]
        for q_ in J[side]:
            if q_.rstrip('123').replace('_end', '') in ('index', 'middle', 'ring', 'pinky', 'thumb'): J[side][q_] = (to(d_(DJ[side][q_])) * [1 if np.sign(J[side]['hand'][0]) == m else -1, 1, 1]).tolist()
        print(side, 'hand changed: size', round(k, 3), 'colour', gain.round(2), 'taken off', int(off.sum()), 'put on', len(on), 'triangles')
    if soup: X = np.concatenate(soup).reshape(-1, 5); key, same = np.unique(np.round(X, 6), axis=0, return_inverse=True); i_ = same.ravel().reshape(-1, 3); adds.append([key[:, :3], normals(key[:, :3], i_), key[:, 3:], i_])
    I2 = I[~gone]; used = np.unique(I2); no = np.zeros(len(P), int); no[used] = np.arange(len(used)); N0 = normals(P, I); parts = [[P[used], N0[used], U[used], no[I2]]] + adds; at = 0; Is = []
    for a in parts: Is.append(a[3] + at); at += len(a[0])
    return g, *(np.concatenate([a[k] for a in parts]) for k in range(3)), np.concatenate(Is), {k: (pics[k][0], sheet[k]) for k in pics}, J
if __name__ == '__main__':
    raw, height, joints, donor, dh, dj, out, oj = sys.argv[1:9]; sew = sys.argv[-1] == 'sew'; which = [(a.split(':')[0], *map(int, a.split(':')[1].split(','))) for a in sys.argv[9:] if ':' in a]; *r, J = change(raw, float(height), json.load(open(joints)), donor, float(dh), json.load(open(dj)), which, sew); write(out, *r); json.dump(J, open(oj, 'w'))
