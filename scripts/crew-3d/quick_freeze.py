"""quick_freeze.py keep WORK SETTINGS.json          : this face is right. From now on nothing above the jaw line may move.
quick_freeze.py check WORK SETTINGS.json [FILE.glb] : compares the last build (or the packed game file) with it and stops if a point, or a face shape such as the open mouth, has moved.
The jaw line runs from the chin at the front to the bottom of the ear. A packed file is scaled to the person's height: that one even scale, and a shift, are taken out first."""
import os, sys, json, numpy as np
sys.dont_write_bytecode = True
what, work, cfg = sys.argv[1:4]; keep = f'{work}/frozen.npz'; C = json.load(open(cfg)); e = C['face']['ear']; S = 'blink smile jawOpen browUp browDown eyeWide mouthNarrow'.split()
def build():
    z = np.load(f'{work}/skin.npz'); i = np.unique(np.concatenate([z['tri'][z['mat'] == 1].ravel(), z['extra'].ravel()])); return z['P'][i], {k: z['K_' + k][i] for k in S}
def above(P): # over the jaw line
    chin = C['chin']; front = P[np.abs(P[:, 1] - chin) < .02][:, 2].max(); back = float(np.mean(e['z'])); return P[:, 1] > np.interp(P[:, 2], [back, front], [e['y'][0], chin]) + .002
if what == 'keep':
    P, K = build(); a = above(P); np.savez(keep, P=P[a], **{'K_' + k: v[a] for k, v in K.items()}); print('face kept:', int(a.sum()), 'points above the jaw line'); sys.exit()
if not os.path.exists(keep): print('face not frozen yet: nothing to compare'); sys.exit()
z = np.load(keep); Q = z['P']; limit = .05
if len(sys.argv) > 4:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from quick_look import Model
    M = Model(sys.argv[4]); P, K = M.P, {k: M.K[k] for k in S if k in M.K}; limit = .25 # the game file rounds its numbers
else: P, K = build()
def near(A, B):
    r = np.empty(len(A), int)
    for a in range(0, len(A), 400): r[a:a + 400] = ((A[a:a + 400, None] - B[None]) ** 2).sum(2).argmin(1)
    return r
k, shift = 1., np.zeros(3)
if len(sys.argv) > 4: # the even scale and the shift
    hq = np.ptp(Q[:, 0]); hp = np.ptp(P[P[:, 1] > P[:, 1].max() - np.ptp(Q[:, 1]) * .9][:, 0]); k = hp / hq; shift = [0, P[:, 1].max() - k * Q[:, 1].max(), P[:, 2].max() - k * Q[:, 2].max()]
    for _ in range(30): n = near(Q * k + shift, P); q0, p0 = Q.mean(0), P[n].mean(0); k = ((Q - q0) * (P[n] - p0)).sum() / ((Q - q0) ** 2).sum(); shift = p0 - k * q0
n = near(Q * k + shift, P); off = np.linalg.norm(Q * k + shift - P[n], axis=1) * 1000; bad = [] if off.max() <= limit else ['points']; print('face above the jaw line:', len(Q), 'points, most moved', round(float(off.max()), 3), 'mm', f'(scale {k:.4f})' if k != 1 else '')
for s in K:
    # a place split for the picture has twins with the same shape, but the two lips lie on each other: the best of all points in the same spot
    d = np.array([np.linalg.norm(K[s][np.linalg.norm(P - P[n[i]], axis=1) < 1e-5] - z['K_' + s][i] * k, axis=1).min() for i in np.nonzero(np.linalg.norm(z['K_' + s], axis=1) > 1e-4)[0]]); m = d.max() * 1000 if len(d) else 0
    if m > max(limit, .3 if len(sys.argv) > 4 else 0): bad.append(f'{s} {m:.2f} mm')
print('FROZEN FACE STILL THE SAME' if not bad else 'STOPPED: the frozen face has moved: ' + ', '.join(bad)); sys.exit(bool(bad))
