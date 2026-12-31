"""Is the neck shut? The finished skin seen from all round, standing, head turned both ways, nodding and looking up: no daylight and no inside of the neck may show where the clean head meets the raw body. Stops the build if any does.
<blender python> quick_neck.py BUILD_DIR SETTINGS.json [PICTURE.jpg]"""
import sys, os, json, numpy as np
from quick_look import *
out, C = sys.argv[1], json.load(open(sys.argv[2])); d = np.load(f'{out}/skin.npz'); P0, T, m, W, G = d['P'], d['tri'], d['mat'].copy(), d['W'], list(d['groups']); LIP = np.zeros(len(T), bool); LIP[d['lip'] if 'lip' in d else []] = True; bones = json.load(open(f'{out}/bones.json')); SZ, tall = 420, .26

if 'hat' in C and os.path.exists(f'{out}/kit.npz'): k = np.load(f'{out}/kit.npz'); T = np.concatenate([T, k['T'] + len(P0)]); m = np.concatenate([m, np.full(len(k['T']), 2)]); LIP = np.concatenate([LIP, np.zeros(len(k['T']), bool)]); P0 = np.concatenate([P0, k['P']]); W = np.concatenate([W, k['W']]) # a hat shuts the open crown; earrings and glasses shut nothing, and the holes in them are no daylight
cut = C['cut']; low, high = min(cut['front'][0], cut['back'][0]) - .02, max(cut['front'][0], cut['side'], cut['back'][0]) + .012; mid = (low + high) / 2; T_, m_ = T, m
keep = (P0[T][:, :, 1] > mid - 1).any(1); T, m, LIP = T[keep], m[keep], LIP[keep] # the whole trunk stays, or a look from below goes up through a body that is not there
def turn(axis, deg): a = np.radians(deg); x, y, z = axis; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def pose(yaw, nod):
    """Head and neck share a turn as in the game: a third in the neck."""
    n, h = np.array(bones['neck']['at']), np.array(bones['head']['at']); A = turn((0, 1, 0), yaw / 3) @ turn((1, 0, 0), nod / 3); B = turn((0, 1, 0), yaw * 2 / 3) @ turn((1, 0, 0), nod * 2 / 3); wn, wh = W[:, G.index('neck')][:, None], W[:, G.index('head')][:, None]
    Pn = (P0 - n) @ A.T + n; Ph = ((P0 - h) @ B.T + h - n) @ A.T + n; return P0 * (1 - wn - wh) + Pn * wn + Ph * wh
def outside(empty):
    """Background that reaches the edge of the picture."""
    o = np.zeros_like(empty); o[0], o[-1], o[:, 0], o[:, -1] = empty[0], empty[-1], empty[:, 0], empty[:, -1]
    while 1:
        q = o.copy(); q[1:] |= o[:-1]; q[:-1] |= o[1:]; q[:, 1:] |= o[:, :-1]; q[:, :-1] |= o[:, 1:]; q[1:, 1:] |= o[:-1, :-1]; q[:-1, :-1] |= o[1:, 1:]; q[1:, :-1] |= o[:-1, 1:]; q[:-1, 1:] |= o[1:, :-1]; q &= empty
        if (q == o).all(): return o
        o = q
# no small tear anywhere in the skin of the head either
w_ = np.unique(np.round(d['P'], 5), axis=0, return_inverse=True)[1].ravel()[d['tri'][d['mat'] == 1]]; e_ = np.sort(np.concatenate([w_[:, [0, 1]], w_[:, [1, 2]], w_[:, [2, 0]]]), 1); e_ = e_[e_[:, 0] != e_[:, 1]]; q_, n_ = np.unique(e_, axis=0, return_counts=True); near_ = {}; torn = 0; seen_ = set()
for a, b in q_[n_ == 1]: near_.setdefault(a, []).append(b); near_.setdefault(b, []).append(a)
for a in near_:
    stack, one_ = [a], 0
    while stack:
        b = stack.pop()
        if b not in seen_: seen_.add(b); one_ += 1; stack += near_[b]
    torn += 0 < one_ < 12
print('tears in the head', torn)
if torn: raise SystemExit(f'STOPPED: {torn} tears in the head')
def thick(a):
    """How wide a patch of dots is at its widest, in dots: the biggest square that fits in it."""
    k = 0
    while a.any(): k += 1; a = a[1:, 1:] & a[:-1, 1:] & a[1:, :-1] & a[:-1, :-1]
    return k
worst, total, shown, pics = 0, 0, 0, []; crease = 0
for name, yaw, nod in (('standing', 0, 0), ('head left', 45, 0), ('head right', -45, 0), ('nodding', 0, 25), ('looking up', 0, -18)):
    P = pose(yaw, nod); most = lips = 0; fold_ = 0; row = []
    for round_ in range(0, 360, 30):
        for up in (0,) if round_ % 90 else (0, 30, -30):
            a, b = np.radians(round_), np.radians(up); r = np.array([np.cos(a), 0, -np.sin(a)]); to = np.array([np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)]); u = np.cross(to, r); s = SZ / tall; o = np.array([0, mid, 0]); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) @ to
            see = (f > 0) | (m > 0); t, back = T[see], (f[see] <= 0) & (m[see] == 1); who = cover(np.stack([((P - o) @ r) * s + SZ / 2, SZ / 2 - ((P - o) @ u) * s], 1), t, SZ, SZ, P @ to)[0]; empty = who < 0; hole = empty & ~outside(empty); inner = ~empty & (back & (P0[t][:, :, 1].mean(1) < high + .04))[np.maximum(who, 0)] # the body is drawn from outside only, so its far side does not close a hole
            yy = mid + (SZ / 2 - np.arange(SZ) - .5) / s / np.cos(b); band = ((yy > low) & (yy < high))[:, None]; bad = (hole | inner) & band; wide_ = thick(inner & band); fold_ = max(fold_, wide_); n_ = int((hole & band).sum()); total += n_; most = max(most, n_); where = [(name, round_, up, 'daylight' if hole[v, u_] else 'inside of the head', np.round(P0[t[who[v, u_]]].mean(0), 3).tolist() if who[v, u_] >= 0 else ['across', round(float((u_ + .5 - SZ / 2) / s), 4), 'up the picture', round(float((SZ / 2 - v - .5) / s), 4)]) for v, u_ in np.argwhere(bad)[:6]] if n_ > 3 else []; [print('   ', *w_) for w_ in where]; lipped = ~empty & LIP[see][np.maximum(who, 0)]; lips = max(lips, thick(lipped))
            if up == 0 and round_ % 60 == 0: pic = np.where(empty[..., None], .55, np.where((m[see][np.maximum(who, 0)] == 1)[..., None], [.8, .6, .5], [.5, .6, .8])); row.append(np.where(bad[..., None], [1, 0, 0], np.where(lipped[..., None], [1, .9, 0], pic)))
    print('neck', name, 'most open dots in one view', most, 'good' if most <= 3 else 'OPEN', '| skin seen from its inside, widest in dots', fold_, '| hidden lip, widest in dots', lips); worst = max(worst, most); shown = max(shown, lips); crease = max(crease, fold_); pics.append(np.concatenate(row, 1))
if len(sys.argv) > 3: save(sys.argv[3], np.concatenate(pics, 0)[::2, ::2])
if worst > 3: raise SystemExit(f'STOPPED: the neck is open, {worst} dots of about 0.6 mm in one view')
# one dot is 0.6 mm: a hairline crease in the skin when the head nods, or the lip's own edge in the colour of the skin, is no opening; anything wider is
if crease > 1: raise SystemExit(f'STOPPED: the inside of the neck shows, {crease} dots wide')
if shown > 2: raise SystemExit(f'STOPPED: the hidden lip shows, {shown} dots wide')
