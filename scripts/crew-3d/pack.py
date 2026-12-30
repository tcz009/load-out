"""Second half of build.py: skin, skeleton, face shapes, pictures and Jim's two standing and walking clips into one small GLB.
<blender python> pack.py BUILD_DIR JIM.glb OUT.glb"""
import sys, os, json, struct, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'jim-face'))
from glb import Glb
src, jimf, out = sys.argv[1:4]
S = np.load(f'{src}/skin.npz'); R = json.load(open(f'{src}/rig.json')); NAME, KEYS, B = R['name'], R['keys'], R['bones']; names = list(B); jim = Glb(jimf); JN = jim.j['nodes']
big = 1.
if len(sys.argv) > 4: # heights.json: the whole person made taller or shorter, evenly, before the walk is fitted to the legs
    who, here = sys.argv[4], os.path.dirname(os.path.abspath(__file__)); want = json.load(open(f'{here}/heights.json'))[who]; made = json.load(open(f'{here}/{who}.json')); ys = np.concatenate([S['P'][:, 1]] + ([np.load(f'{src}/kit.npz')['P'][:, 1]] if os.path.exists(f'{src}/kit.npz') else []))
    big = want['top'] / (ys.max() - ys.min()) if 'top' in want else want['skull'] / made['face']['crown']; print('made', round(big, 4), 'times the size it was built')
    S = {k: S[k] * big if k == 'P' or k.startswith('K_') else S[k] for k in S.files}; [b.update(at=[x * big for x in b['at']]) for b in B.values()]
    if R.get('live', {}).get('eyes'): R['live']['eyes'] = [[x * big for x in e] for e in R['live']['eyes']]; R['live']['iris'][0] *= big
qm = lambda a, b: np.array([a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]])
qc = lambda q: np.array([-q[0], -q[1], -q[2], q[3]]); rot = lambda q, v: qm(qm(q, np.array([*v, 0.])), qc(q))[:3]
def mat(q, t=(0, 0, 0)):
    x, y, z, w = q; m = np.eye(4); m[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; m[:3, 3] = t; return m
views, acc = [], []; G = dict(asset=dict(version='2.0', generator='LOAD OUT scripts/crew-3d'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], skins=[], animations=[], extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'])
CT = {np.dtype(np.int8): 5120, np.dtype(np.uint8): 5121, np.dtype(np.int16): 5122, np.dtype(np.uint16): 5123, np.dtype(np.uint32): 5125, np.dtype(np.float32): 5126}
def view(b, **k): views.append(bytes(b)); G.setdefault('bufferViews', []).append(dict(buffer=0, byteLength=len(b), **k)); return len(views) - 1
def put(a, ty, norm=False, mm=False, target=None, pad=0):
    c = a.shape[1] if a.ndim > 1 else 1; raw = np.concatenate([a, np.zeros((len(a), pad), a.dtype)], 1) if pad else a; k = dict(target=target) if target else {}
    if pad: k['byteStride'] = raw.shape[1] * raw.itemsize
    d = dict(bufferView=view(raw.tobytes(), **k), componentType=CT[a.dtype], count=len(a), type=ty)
    if norm: d['normalized'] = True
    if mm: d['min'] = np.atleast_1d(a.min(0)).tolist(); d['max'] = np.atleast_1d(a.max(0)).tolist()
    acc.append(d); return len(acc) - 1
def shape(a):
    """Only the points a face shape really moves."""
    i = np.nonzero(np.abs(a).max(1) > 2e-5)[0]; v = a[i].astype(np.float32)
    d = dict(componentType=5126, count=len(a), type='VEC3', min=np.minimum(a.min(0), 0).tolist(), max=np.maximum(a.max(0), 0).tolist())
    if len(i): d['sparse'] = dict(count=len(i), indices=dict(bufferView=view(i.astype(np.uint16).tobytes()), componentType=5123), values=dict(bufferView=view(v.tobytes())))
    acc.append(d); return len(acc) - 1

# ---- skin: normals first, on the whole person, so nothing shows where the head sheet meets the body sheet
P, tri, ex = S['P'], S['tri'], S['extra']; allt = np.concatenate([tri, ex]); fn = np.cross(P[allt[:, 1]] - P[allt[:, 0]], P[allt[:, 2]] - P[allt[:, 0]]); NN = np.zeros_like(P)
for k in range(3): np.add.at(NN, allt[:, k], fn)
nv = int(S['nv']); rimfix = np.zeros_like(P[:nv])
for k in range(3): np.add.at(rimfix, tri[:, k], fn[:len(tri)])
lids = S['K_blink'][nv:]; lid = np.nonzero(np.abs(lids).max(1) > 1e-7)[0] + nv # folded away they have no face of their own: use the one they have when shut
shut = P + S['K_blink']; fs = np.cross(shut[ex[:, 1]] - shut[ex[:, 0]], shut[ex[:, 2]] - shut[ex[:, 0]]); fs *= np.where(fs[:, 2:3] < 0, -1, 1); LN = np.zeros_like(P)
for k in range(3): np.add.at(LN, ex[:, k], fs)
NN[lid] = LN[lid]
NN[:nv] = rimfix # lips keep their own roundness, whatever is sewn on behind them
NN /= np.maximum(np.linalg.norm(NN, axis=1, keepdims=True), 1e-12)
if 'SN' in S: NN[:nv] = NN[:nv] * (1 - S['SM'][:, None]) + S['SN'] * S['SM'][:, None]; NN /= np.maximum(np.linalg.norm(NN, axis=1, keepdims=True), 1e-12) # the face's creases left out of the light only
gname = list(S['groups']); jointno = np.array([names.index(g) for g in gname]); W = S['W']; order = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, order, 1); j4 = jointno[order]
wb = np.floor(w4 / w4.sum(1, keepdims=True) * 255); wb[:, 0] += 255 - wb.sum(1); j4 = np.where(wb > 0, j4, 0)
def image(kind): G['images'].append(dict(name=f'{NAME}_{kind}', mimeType='image/jpeg', bufferView=view(open(f'{src}/{kind}.jpg', 'rb').read()))); G['textures'].append(dict(sampler=0, source=len(G['images']) - 1)); return dict(index=len(G['textures']) - 1)
for m, part in enumerate(('Body', 'Head')):
    t = tri[S['mat'] == m]; u = S['uvl'][S['mat'] == m]
    if m: t = np.concatenate([t, ex]); u = np.concatenate([u, np.where((ex < nv)[..., None], S['lipuv'], S['extrauv'][np.maximum(ex - nv, 0)])])
    key = np.concatenate([t.reshape(-1, 1), np.round(u.reshape(-1, 2) * 65535)], 1); uq, inv = np.unique(key, axis=0, return_inverse=True); vi = uq[:, 0].astype(int); idx = inv.reshape(-1, 3)
    # draw order that keeps a phone's vertex cache warm: by place
    at = dict(POSITION=put(P[vi].astype(np.float32), 'VEC3', mm=True, target=34962), NORMAL=put(np.round(NN[vi] * 127).astype(np.int8), 'VEC3', norm=True, target=34962, pad=1),
              TEXCOORD_0=put(np.stack([uq[:, 1], 65535 - uq[:, 2]], 1).astype(np.uint16), 'VEC2', norm=True, target=34962), JOINTS_0=put(j4[vi].astype(np.uint8), 'VEC4', target=34962), WEIGHTS_0=put(wb[vi].astype(np.uint8), 'VEC4', norm=True, target=34962))
    pr = dict(attributes=at, indices=put(idx.reshape(-1).astype(np.uint16 if len(vi) < 65536 else np.uint32), 'SCALAR', target=34963), material=m)
    mesh = dict(name=f'{NAME}_{part}', primitives=[pr])
    if m: pr['targets'] = [dict(POSITION=shape(S['K_' + k][vi])) for k in KEYS]; mesh['extras'] = dict(targetNames=KEYS); mesh['weights'] = [0] * len(KEYS)
    c, no, orm = image(f'{part}_colour'), image(f'{part}_normal'), image(f'{part}_orm')
    G['materials'].append(dict(name=f'{NAME}_{part}', doubleSided=bool(m), pbrMetallicRoughness=dict(baseColorTexture=c, metallicRoughnessTexture=orm, metallicFactor=0), normalTexture=no, occlusionTexture=dict(**orm, strength=.8)))
    if R.get('live'): G['materials'][-1]['pbrMetallicRoughness']['metallicFactor'] = 1; G['materials'][-1]['extras'] = dict(live=R['live'] if m else {}) # read by jim-skin.ts: the sheet's metal channel marks skin, and the eyes are drawn live
    G['meshes'].append(mesh); print(part, 'triangles', len(t), 'verts', len(vi))

# ---- hat, headset and so on from kit.py: one small mesh of plain colours, so one draw however many pieces
kit = os.path.exists(f'{src}/kit.npz')
if kit:
    K = np.load(f'{src}/kit.npz'); K = K if big == 1 else type('Kit', (dict,), {'files': K.files})({k: K[k] * big if k in ('P', 'J', 'ring') else K[k] for k in K.files}); o = np.argsort(-K['W'], 1)[:, :4]; w = np.take_along_axis(K['W'], o, 1); jk = jointno[o]; b_ = np.floor(w / w.sum(1, keepdims=True) * 255); b_[:, 0] += 255 - b_.sum(1); jk = np.where(b_ > 0, jk, 0)
    at = dict(POSITION=put(K['P'].astype(np.float32), 'VEC3', mm=True, target=34962), NORMAL=put(np.round(K['N'] * 127).astype(np.int8), 'VEC3', norm=True, target=34962, pad=1), COLOR_0=put(np.concatenate([np.round(K['C'] * 65535), np.full((len(K['C']), 1), 65535)], 1).astype(np.uint16), 'VEC4', norm=True, target=34962), JOINTS_0=put(jk.astype(np.uint8), 'VEC4', target=34962), WEIGHTS_0=put(b_.astype(np.uint8), 'VEC4', norm=True, target=34962))
    G['materials'].append(dict(name=f'{NAME}_Kit', doubleSided=True, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=float(K['rough'])))); kit_mesh = dict(name=f'{NAME}_Kit', primitives=[dict(attributes=at, indices=put(K['T'].reshape(-1).astype(np.uint16), 'SCALAR', target=34963), material=2)]); (lambda pr: 'J' in K.files and (pr.update(targets=[dict(POSITION=shape(K['J']))]), kit_mesh.update(extras=dict(targetNames=['jawOpen']), weights=[0])))(kit_mesh['primitives'][0]); print('Kit triangles', len(K['T']), 'verts', len(K['P']))

# ---- skeleton
rest = {k: (np.array(b['turn']), np.array(b['at'])) for k, b in B.items()}; local = {}
for k, b in B.items():
    if b['parent']: q, t = rest[b['parent']]; local[k] = (qm(qc(q), rest[k][0]), rot(qc(q), rest[k][1] - t))
    else: local[k] = rest[k]
far = os.path.exists(f'{src}/far.npz') # its node goes last, so everything before it stays as it was
G['nodes'] = [dict(name=NAME, children=[1, 2, 3] + ([3 + len(names)] if far else []) + ([3 + len(names) + int(far)] if kit else []))] + [dict(name=f'{NAME}_{p}', mesh=i, skin=0) for i, p in enumerate(('Body', 'Head'))]; G['scenes'][0]['nodes'] = [0]
if R.get('kneesOut'): G['nodes'][0]['extras'] = dict(kneesOut=R['kneesOut']) # read by crew-skin.ts
if 'armsIn' in R: G['nodes'][0].setdefault('extras', {})['armsIn'] = R['armsIn'] # how far the arms come in from Jim's, radians; less with things hung on the hips
if kit and 'ring' in K.files: G['nodes'][0].setdefault('extras', {})['ring'] = K['ring'].round(4).tolist() # chest ring of a harness, where a rope is made fast
if big != 1 and 'skull' in want: G['nodes'][0].setdefault('extras', {})['skull'] = round(made['face']['crown'] * big, 3) # top of the head under the hair, read by quick_reach.mts
for k in names:
    q, t = local[k]; q = q / np.linalg.norm(q); d = dict(name=k, translation=t.round(6).tolist(), rotation=q.round(7).tolist()); ch = [3 + names.index(c) for c in names if B[c]['parent'] == k]
    if ch: d['children'] = ch
    G['nodes'].append(d)
ibm = np.stack([np.linalg.inv(mat(rest[k][0], rest[k][1])).T.reshape(-1) for k in names]).astype(np.float32); G['skins'] = [dict(joints=[3 + i for i in range(len(names))], skeleton=3, inverseBindMatrices=put(ibm, 'MAT4'))]

if far: G['nodes'].append(dict(name=f'{NAME}_Far', mesh=2, skin=0))
if kit: G['nodes'].append(dict(name=f'{NAME}_Kit', mesh=2 + int(far), skin=0))

# ---- Jim's own way of standing and walking: turns only, as every joint has the same axes; hips travel by leg length
jr = {n['name']: n for n in JN if 'name' in n}; leg = lambda g: g('shin.L') + g('foot.L'); ratio = leg(lambda k: np.linalg.norm(local[k][1])) / leg(lambda k: np.linalg.norm(jr[k]['translation'])); print('leg ratio', round(ratio, 3))
def fk(pose, hips):
    w = {}
    for k in names:
        q, t = pose.get(k, local[k][0]), (hips if k == 'hips' else local[k][1]); p = B[k]['parent']; w[k] = (qm(w[p][0], q), w[p][1] + rot(w[p][0], t)) if p else (q, t)
    return w
for clip in ('Idle', 'Walk'):
    a = next(a for a in jim.j['animations'] if a['name'] == clip); chans, sm = [], []; first, hipt = {}, None; tr = {}
    for c in a['channels']:
        nm = JN[c['target']['node']].get('name'); pth = c['target']['path']
        if nm not in names or not (pth == 'rotation' or (nm == 'hips' and pth == 'translation')): continue
        s = a['samplers'][c['sampler']]; t, v = jim.get(s['input']).ravel(), jim.get(s['output']).astype(float); n = min(len(t), 17 if clip == 'Walk' else 2 + int(t[-1] * 6)); pick = np.unique(np.linspace(0, len(t) - 1, n).round().astype(int)); tr[nm, pth] = (t[pick], v[pick])
    t, v = tr['hips', 'translation']; v = local['hips'][1] + (v - np.array(jr['hips']['translation'])) * ratio
    if clip == 'Idle': w = fk({k: x[1][0] for (k, p), x in tr.items() if p == 'rotation'}, v[0]); sink = np.mean([w[f'foot.{s}'][1][1] - rest[f'foot.{s}'][1][1] for s in 'LR']); v[:, 1] -= sink; print('idle hips moved', -sink.round(4))
    tr['hips', 'translation'] = (t, v); times = {}
    for (nm, pth), (t, v) in tr.items():
        tk = t.tobytes(); times.setdefault(tk, None)
        if times[tk] is None: times[tk] = put(t.astype(np.float32), 'SCALAR', mm=True)
        o = put(v.astype(np.float32), 'VEC3') if pth == 'translation' else put(np.round(v / np.linalg.norm(v, axis=1, keepdims=True) * 32767).astype(np.int16), 'VEC4', norm=True)
        sm.append(dict(input=times[tk], output=o, interpolation='LINEAR')); chans.append(dict(sampler=len(sm) - 1, target=dict(node=3 + names.index(nm), path=pth)))
    G['animations'].append(dict(name=clip, samplers=sm, channels=chans))

# ---- the lighter figure from far.py: same bones and pictures, no face shapes
if far:
    F = dict(np.load(f'{src}/far.npz')); F['P'] = F['P'] * big; order = np.argsort(-F['W'], 1)[:, :4]; w4 = np.take_along_axis(F['W'], order, 1); j4 = jointno[order]; wb = np.floor(w4 / w4.sum(1, keepdims=True) * 255); wb[:, 0] += 255 - wb.sum(1); j4 = np.where(wb > 0, j4, 0); parts = []
    for m in (0, 1):
        t, u = F['tri'][F['mat'] == m], F['uvl'][F['mat'] == m]; key = np.concatenate([t.reshape(-1, 1), np.round(u.reshape(-1, 2) * 65535)], 1); uq, inv = np.unique(key, axis=0, return_inverse=True); vi = uq[:, 0].astype(int)
        parts.append(dict(attributes=dict(POSITION=put(F['P'][vi].astype(np.float32), 'VEC3', mm=True, target=34962), NORMAL=put(np.round(F['N'][vi] * 127).astype(np.int8), 'VEC3', norm=True, target=34962, pad=1), TEXCOORD_0=put(np.stack([uq[:, 1], 65535 - uq[:, 2]], 1).clip(0, 65535).astype(np.uint16), 'VEC2', norm=True, target=34962),
            JOINTS_0=put(j4[vi].astype(np.uint8), 'VEC4', target=34962), WEIGHTS_0=put(wb[vi].astype(np.uint8), 'VEC4', norm=True, target=34962)), indices=put(inv.reshape(-1).astype(np.uint16), 'SCALAR', target=34963), material=m)); print('Far', ('Body', 'Head')[m], 'triangles', len(t), 'verts', len(vi))
    G['meshes'].append(dict(name=f'{NAME}_Far', primitives=parts))
if kit: G['meshes'].append(kit_mesh)
blob = b''
for v, b in zip(G['bufferViews'], views): v['byteOffset'] = len(blob); blob += b + b'\0' * (-len(b) % 4)
G['buffers'] = [dict(byteLength=len(blob))]; G['accessors'] = acc; js = json.dumps(G, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(out, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob); print(out, os.path.getsize(out), 'pictures', sum(len(views[i['bufferView']]) for i in G['images']))
