"""Is the neck shut? The finished skin seen from all round, standing, head turned both ways, nodding and looking up: no daylight and no inside of the neck may show where the clean head meets the raw body. Stops the build if any does.
<blender python> quick_neck.py BUILD_DIR SETTINGS.json [PICTURE.jpg]"""
import sys, os, json, numpy as np
from quick_look import *
out, C = sys.argv[1], json.load(open(sys.argv[2])); d = np.load(f'{out}/skin.npz'); P0, T, m, W, G = d['P'], d['tri'], d['mat'], d['W'], list(d['groups']); bones = json.load(open(f'{out}/bones.json')); SZ, tall = 420, .26

if os.path.exists(f'{out}/kit.npz'): k = np.load(f'{out}/kit.npz'); T = np.concatenate([T, k['T'] + len(P0)]); m = np.concatenate([m, np.full(len(k['T']), 2)]); P0 = np.concatenate([P0, k['P']]); W = np.concatenate([W, k['W']]) # a hat shuts the open crown
cut = C['cut']; low, high = min(cut['front'][0], cut['back'][0]) - .02, max(cut['front'][0], cut['side'], cut['back'][0]) + .012; mid = (low + high) / 2; T_, m_ = T, m
keep = (np.abs(P0[T][:, :, 1] - mid).min(1) < .22) & (np.abs(P0[T][:, :, 0]).max(1) < .3); T, m = T[keep], m[keep]
def turn(axis, deg): a = np.radians(deg); x, y, z = axis; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K
def pose(yaw, nod):
    """Head and neck share a turn as in the game: a third in the neck."""
    n, h = np.array(bones['neck']['at']), np.array(bones['head']['at']); A = turn((0, 1, 0), yaw / 3) @ turn((1, 0, 0), nod / 3); B = turn((0, 1, 0), yaw * 2 / 3) @ turn((1, 0, 0), nod * 2 / 3); wn, wh = W[:, G.index('neck')][:, None], W[:, G.index('head')][:, None]
    Pn = (P0 - n) @ A.T + n; Ph = ((P0 - h) @ B.T + h - n) @ A.T + n; return P0 * (1 - wn - wh) + Pn * wn + Ph * wh
def outside(empty):
    """Background that reaches the edge of the picture."""
    o = np.zeros_like(empty); o[0], o[-1], o[:, 0], o[:, -1] = empty[0], empty[-1], empty[:, 0], empty[:, -1]
    while 1:
        q = o.copy(); q[1:] |= o[:-1]; q[:-1] |= o[1:]; q[:, 1:] |= o[:, :-1]; q[:, :-1] |= o[:, 1:]; q &= empty
        if (q == o).all(): return o
        o = q
worst, total, pics = 0, 0, []
for name, yaw, nod in (('standing', 0, 0), ('head left', 45, 0), ('head right', -45, 0), ('nodding', 0, 25), ('looking up', 0, -18)):
    P = pose(yaw, nod); most = 0; row = []
    for round_ in range(0, 360, 30):
        for up in (0,) if round_ % 90 else (0, 30):
            a, b = np.radians(round_), np.radians(up); r = np.array([np.cos(a), 0, -np.sin(a)]); to = np.array([np.sin(a) * np.cos(b), np.sin(b), np.cos(a) * np.cos(b)]); u = np.cross(to, r); s = SZ / tall; o = np.array([0, mid, 0]); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]) @ to
            see = (f > 0) | (m > 0); t, back = T[see], (f[see] <= 0) & (m[see] == 1); who = cover(np.stack([((P - o) @ r) * s + SZ / 2, SZ / 2 - ((P - o) @ u) * s], 1), t, SZ, SZ, P @ to)[0]; empty = who < 0; hole = empty & ~outside(empty); inner = ~empty & back[np.maximum(who, 0)] # the body is drawn from outside only, so its far side does not close a hole
            yy = mid + (SZ / 2 - np.arange(SZ) - .5) / s / np.cos(b); band = ((yy > low) & (yy < high))[:, None]; bad = (hole | inner) & band; n_ = int(bad.sum()); total += n_; most = max(most, n_)
            if up == 0 and round_ % 60 == 0: pic = np.where(empty[..., None], .55, np.where((m[see][np.maximum(who, 0)] == 1)[..., None], [.8, .6, .5], [.5, .6, .8])); row.append(np.where(bad[..., None], [1, 0, 0], pic))
    print('neck', name, 'most open dots in one view', most, 'good' if most <= 3 else 'OPEN'); worst = max(worst, most); pics.append(np.concatenate(row, 1))
if len(sys.argv) > 3: save(sys.argv[3], np.concatenate(pics, 0)[::2, ::2])
if worst > 3: raise SystemExit(f'STOPPED: the neck is open, {worst} dots of about 0.6 mm in one view')
