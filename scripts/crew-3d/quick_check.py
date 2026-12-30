"""Four faults that got through by eye, measured straight after the body step; the build stops on any of them.
<blender python> quick_check.py RAW.glb HEIGHT WORKDIR [PICTURE.jpg]
1 fingers: each points where the finished crew's do. 2 wrist: the joint is in the middle of the arm. 3 thumb: its joints are shared out as the crew's are. 4 paint: the figure shows what the raw model shows."""
import sys, json, numpy as np
from quick_look import load, draw, save
raw, H, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]; B = json.load(open(f'{out}/bones.json')); D = np.load(f'{out}/body.npz'); P, tri, uvl = D['P'], D['tri'], D['uvl'].copy(); uvl[..., 1] = 1 - uvl[..., 1]; bad = []
# measured on Colin, Jake, Lee, Maya and the medic, with a degree to spare; the DJ's little finger (-25) is left out
RANGE = dict(index=(-3, 8), middle=(-8, 4), ring=(-14, 0), pinky=(-16, -4)); LOOSE = .010; BLOTCH = .006 # metres; per cent of the picture
for s in 'LR':
    at = lambda q: np.array(B[f'{q}.{s}']['at']); k = {f: at(f + '1') for f in RANGE}; w = at('hand'); y = (k['middle'] + k['ring']) / 2 - w; y /= np.linalg.norm(y); a = k['index'] - k['pinky']; a -= a @ y * y; a /= np.linalg.norm(a)
    lean = {f: float(np.degrees(np.arctan2((at(f + '2') - k[f]) @ a, (at(f + '2') - k[f]) @ y))) for f in RANGE}; off = [f for f, (lo, hi) in RANGE.items() if not lo <= lean[f] <= hi]; print(f'fingers {s}:', *(f'{f} {v:.0f}' for f, v in lean.items()), 'degrees', 'WRONG: ' + ' '.join(off) if off else 'good'); bad += [f'{f} {s} leans' for f in off]
    t = [np.linalg.norm(at(f'thumb{i + 1}') - at(f'thumb{i}')) for i in (1, 2)]; r = t[1] / t[0]; print(f'thumb {s}: second part {r:.2f} of the first', 'good' if .4 < r < .75 else 'WRONG'); bad += [f'thumb {s}'] * int(not .4 < r < .75) # the finished crew .50 to .67
    d = w - at('forearm'); d /= np.linalg.norm(d); u = a - a @ d * d; u /= np.linalg.norm(u); v = np.cross(d, u); q = P - w; q = q[(np.abs(q @ d + .015) < .012) & (np.hypot(q @ u, q @ v) < .1)]
    miss = float(np.hypot(*[(c.min() + c.max()) / 2 for c in (q @ u, q @ v)])) if len(q) > 5 else 9.; print(f'wrist {s}: {miss * 100:.1f} cm from the middle', 'good' if miss <= LOOSE else 'WRONG'); bad += [f'wrist {s}'] * int(miss > LOOSE)
RP, RT, RU, RX = load(raw, H); far = min(abs(B[f'hand.{s}']['at'][0]) for s in 'LR') - .02; keep = lambda V, T: np.abs(V[T][:, :, 0]).max(1) < far # the hands were turned on purpose
i, j = keep(RP, RT), keep(P, tri); n = m = 0; pics = []
for yaw in (0, 90, 180, 270):
    A, C = (draw(V, T, U, RX, H * .5, H * 1.02, yaw=yaw, size=900, flat=True) for V, T, U in ((RP, RT[i], RU[i]), (P, tri[j], uvl[j]))); d = np.abs(A - C).max(2) > .25; e = d.copy()
    rim = np.abs(RP[RT][:, :, 0]).max(1) > far - .06; edge = np.abs(draw(RP, RT[rim], RU[rim], RX, H * .5, H * 1.02, yaw=yaw, size=900, flat=True) - .5).max(2) > .002; e &= ~edge # where the arms are cut off for this comparison
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1): e &= np.roll(d, (dy, dx), (0, 1)) # only blotches, not the edge of a stripe a dot further on
    n += e.sum(); m += (np.abs(A - .5).max(2) > .002).sum(); pics.append(np.where(e[..., None], [1, 0, 1], C))
blotch = 100 * n / m; print(f'paint: {blotch:.4f} per cent differs from the raw model', 'good' if blotch <= BLOTCH else 'WRONG'); bad += ['paint'] * int(blotch > BLOTCH)
if len(sys.argv) > 4: save(sys.argv[4], np.concatenate(pics, 1))
if bad: sys.exit('STOPPED: ' + ', '.join(bad))
