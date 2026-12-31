"""Where the joints are, with no hand measuring: a raw model (arms held out, fingers apart) is drawn from the front and the side, the Mac's own
body and hand finder reads both, and the depth comes from the middle of the limb. <blender python> quick_joints.py RAW.glb HEIGHT OUT.json POSE_TOOL PICTURES_DIR
Numbers out are metres, x to their left, y up from the soles, z to the front. Look at PICTURES_DIR/joints.jpg before going on."""
import sys, json, subprocess; sys.dont_write_bytecode = True
from quick_look import *
if __name__ == '__main__': raw, height, out, tool, look = sys.argv[1:6]; height = float(height)
def view(P, tri, uv, tex, yaw, mid, tall, size):
    """The picture, and for each dot the nearest and furthest surface."""
    return draw(P, tri, uv, tex, mid[1], tall, yaw, size) if mid[0] == 0 else draw(P - (np.array([mid[0], 0, 0]) if yaw == 0 else np.array([0, 0, mid[0]])), tri, uv, tex, mid[1], tall, yaw, size)
def pose(a, name): f = f'{look}/{name}.jpg'; save(f, a); return json.loads(subprocess.run([tool, f], capture_output=True, text=True).stdout)
def find(P, tri, uv, tex):
    S = 1500; tall = height * 1.06; k = tall / S; X = lambda u: (u - S / 2) * k; Y = lambda v, at=height / 2, s=k: at + (S / 2 - v) * s
    F = pose(view(P, tri, uv, tex, 0, (0, height / 2), tall, S), 'front'); b = {q: (X(v[0]), Y(v[1])) for q, v in F['body'].items()}
    both = lambda n: ((b['left_' + n][0] - b['right_' + n][0]) / 2, (b['left_' + n][1] + b['right_' + n][1]) / 2)
    J = dict(upper_arm=both('shoulder_1_joint'), forearm=both('forearm_joint'), hand=both('hand_joint'), thigh=both('upLeg_joint'), shin=both('leg_joint'), foot=both('foot_joint'))
    # the hand: heights and reach from the front, front to back from the side, on a big picture of the left hand alone
    tip = P[P[:, 0].argmax()]; c = (tip[0] - .06, J['hand'][1] - .07); near = P[tri].mean(1); arm = (near[:, 0] > J['hand'][0] - .13) & (near[:, 1] > .25 * height) & (near[:, 1] < J['forearm'][1] + .02)
    hz = float(P[P[:, 0] > J['hand'][0]][:, 2].mean()); pick_ = lambda d: max(d['hands'], key=lambda h: sum(v[2] for v in h.values())) if d['hands'] else {}
    f1 = pick_(pose(view(P, tri[arm], uv[arm], tex, 0, c, .42, 1000), 'hand-front')); f2 = pick_(pose(view(P, tri[arm], uv[arm], tex, 90, (hz, c[1]), .42, 1000), 'hand-side')); s = .42 / 1000
    def through(a, along): # middle of the limb straight through a point; a: the two known numbers, along: which way to look
        o = [i for i in range(3) if i != along]; T = P[tri]; A, B, C = (T[:, i][:, o] for i in range(3)); q = np.array(a); d = (B[:, 0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (B[:, 1] - A[:, 1]) * (C[:, 0] - A[:, 0]); d = np.where(np.abs(d) < 1e-12, 1e-12, d); w = ((q[0] - A[:, 0]) * (C[:, 1] - A[:, 1]) - (q[1] - A[:, 1]) * (C[:, 0] - A[:, 0])) / d; v = ((B[:, 0] - A[:, 0]) * (q[1] - A[:, 1]) - (B[:, 1] - A[:, 1]) * (q[0] - A[:, 0])) / d; on = (w >= 0) & (v >= 0) & (w + v <= 1)
        return np.sort((T[on, 0] * (1 - w[on] - v[on])[:, None] + T[on, 1] * w[on][:, None] + T[on, 2] * v[on][:, None])[:, along])
    full = {q: [v[0], v[1], float(np.mean(h[[0, -1]])) if len(h := through(v, 2)) else 0.] for q, v in J.items()}
    N = dict(index='I', middle='M', ring='R', pinky='P'); got = {}
    for f, l in N.items():
        for j, n in (('MCP', 1), ('PIP', 2), ('DIP', 3), ('TIP', '_end')): got[f'{f}{n}'] = f'VNHLK{l}{j}'
    got.update(thumb1='VNHLKTCMC', thumb2='VNHLKTMP', thumb3='VNHLKTIP', thumb_end='VNHLKTTIP')
    for q, n in got.items():
        if q[0] == 't' and n in f1: # the thumb shows best from the front
            xx, yy = c[0] + (f1[n][0] - 500) * s, c[1] + (500 - f1[n][1]) * s; h = through((xx, yy), 2)
            if len(h) > 1: full[q] = [xx, yy, float((h[-1] + h[-2]) / 2)]; continue
        if n not in f2: print('NOT FOUND from the side:', q); continue
        zz, yy = hz - (f2[n][0] - 500) * s, c[1] + (500 - f2[n][1]) * s; h = through((yy, zz), 0); h = h[h > J['hand'][0] - .1]
        full[q] = [float((h[-1] + h[-2]) / 2) if len(h) > 1 else (c[0] + (f1[n][0] - 500) * s if n in f1 else J['hand'][0] + .05), yy, zz]
    # each joint to the middle of its own limb: the skin in a thin slice square to the bone
    T = P[tri]; ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); rng = np.random.default_rng(1); i = rng.choice(len(T), 600000, p=ar / ar.sum()); u = np.sqrt(rng.random((600000, 1))); v = rng.random((600000, 1)); dust = T[i, 0] * (1 - u) + T[i, 1] * u * (1 - v) + T[i, 2] * u * v
    def middle(q, on, r, thick, times=6):
        p = np.array(full[q]); d = np.array(full[on[1]]) - np.array(full[on[0]]); d /= np.linalg.norm(d)
        for _ in range(times):
            w = dust - p; al = w @ d; near = w - al[:, None] * d; m = (np.abs(al) < thick) & (np.linalg.norm(near, axis=1) < r)
            if m.sum() > 8:
                if q == 'hand' and r < .1 and np.percentile(np.linalg.norm(near[m], axis=1), 95) > .85 * r: r *= 1.35 # a wide wrist: only one side of it was seen
                p = p + near[m].mean(0)
        full[q] = p.tolist()
    J0 = np.array(full['upper_arm']); full['upper_arm'] = (J0 + .1 * (np.array(full['forearm']) - J0)).tolist()
    for q, on, r, k_ in (('forearm', ('upper_arm', 'hand'), .1, .015), ('hand', ('forearm', 'middle1'), .06, .012), ('shin', ('thigh', 'foot'), .13, .02), ('foot', ('shin', 'foot'), .11, .02)): middle(q, on, r * height / 1.88, k_)
    full['foot'][2] -= .012; full['thigh'][2] = full['shin'][2] * .4 + float(np.median(dust[np.abs(dust[:, 1] - full['thigh'][1]) < .02][:, 2])) * .6
    for f in N: # and each finger joint to the middle of its own finger, seen from the side
        for j in ('2', '3', '_end'):
            x_, y_, z_ = full[f + j]; at = lambda dz: (lambda h: len(h) > 1 and h[-1] > x_ - .022)(through((y_, z_ + dz), 0)); e = []
            for m in (1, -1): e.append(next((m * k_ for k_ in np.arange(.0, .026, .0015) if not at(m * k_)), None))
            if None not in e and e[0] != 0: z_ += (e[0] + e[1]) / 2; h = through((y_, z_), 0); full[f + j] = [float((h[-1] + h[-2]) / 2) if len(h) > 1 else x_, y_, z_]
    # the thumb's joints where the finished crew have them, a half and a quarter of its length along: the finder shares it out in three, and then it cannot close round a bar
    # and its root where theirs is, by the wrist on the palm side: the finder puts it further up the hand, and the end of the thumb then points away from a bar instead of round it
    w, k1 = np.array(full['hand']), {f: np.array(full[f + '1']) for f in ('index', 'middle', 'ring', 'pinky')}; y = sum(k1.values()) / 4 - w; big = np.linalg.norm(y); y /= big; a_ = k1['index'] - k1['pinky']; a_ -= a_ @ y * y; a_ /= np.linalg.norm(a_); full['thumb1'] = (w + big * (.24 * a_ + .14 * y + .10 * np.cross(y, a_))).tolist()
    q = np.array([full[k] for k in ('thumb1', 'thumb2', 'thumb3', 'thumb_end')]); along = np.append(0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1)))
    for k, share in (('thumb2', .49), ('thumb3', .755)): full[k] = [float(np.interp(share * along[-1], along, q[:, i])) for i in range(3)]
    pics = []
    for yaw, at, tall_, big in ((0, (0, height / 2), tall, 1500), (90, (0, height / 2), tall, 1500), (0, c, .42, 1500), (90, (hz, c[1]), .42, 1500)):
        a = view(P, tri if tall_ > 1 else tri[arm], uv if tall_ > 1 else uv[arm], tex, yaw, at, tall_, big)
        for q, v in full.items():
            u = v[0] if yaw == 0 else -v[2]; o = at[0] if yaw == 0 else -at[0]; x, y = int((u - o) / tall_ * big + big / 2), int((at[1] - v[1]) / tall_ * big + big / 2)
            if 8 < x < big - 8 and 8 < y < big - 8: a[y - 7:y + 8, x - 7:x + 8] = {'i': (1, 0, 0), 'm': (0, 1, 0), 'r': (0, .5, 1), 'p': (1, 0, 1), 't': (1, 1, 0)}.get(q[0], (0, 1, 1)); a[y - 3:y + 4, x - 3:x + 4] = 0
        pics.append(a[::2, ::2])
    return full, np.concatenate([np.concatenate(pics[:2], 1), np.concatenate(pics[2:], 1)], 0)
if __name__ == '__main__':
    P, tri, uv, tex = load(raw, height); a, one = find(P, tri, uv, tex); b, two = find(P * [-1, 1, 1], tri[:, ::-1], uv[:, ::-1], tex) # the right side as if in a mirror, so written with +X outwards
    off = lambda d: np.array(d['foot']) - np.array(d['shin'])
    if np.abs(off(a) - off(b)).max() > .02: # a wide trouser leg can hide one ankle: that side takes the other's, measured from its own knee; the one straighter under the knee is right
        good, bad = (a, b) if abs(off(a)[2]) <= abs(off(b)[2]) else (b, a); print('ankle put right on the', 'right' if bad is b else 'left', 'side, was', [round(float(v), 3) for v in bad['foot']]); bad['foot'] = (np.array(bad['shin']) + off(good)).tolist()
    r = lambda d: {q: [round(float(n), 4) for n in v] for q, v in d.items()}; json.dump(dict(left=r(a), right=r(b)), open(out, 'w')); save(f'{look}/joints.jpg', np.concatenate([one, two], 1)); print('joints', len(a), len(b), 'sides differ most by', max((round(float(np.abs(np.array(a[q]) - b[q]).max()), 3), q) for q in a if q in b))
