"""light_check.py OLD.glb NEW.glb : proves that only the light figure's head differs. Every other block of data, and all the settings, must be the same byte for byte."""
import sys, json, struct
def load(f): b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), b[28 + n:]
(A, a), (B, b) = load(sys.argv[1]), load(sys.argv[2]); part = next(m for m in A['meshes'] if m['name'].endswith('_Far'))['primitives'][1]; free = {*part['attributes'].values(), part['indices']}; views = {A['accessors'][i]['bufferView'] for i in free}; wrong = []; same = 0
cut = lambda G, d, i: d[G['bufferViews'][i].get('byteOffset', 0):][:G['bufferViews'][i]['byteLength']]
if any(q.get('bufferView') in views for i, q in enumerate(A['accessors']) if i not in free): wrong.append('the light head shares data with something else')
for i in range(max(len(A['bufferViews']), len(B['bufferViews']))):
    if i in views: continue
    if cut(A, a, i) != cut(B, b, i): wrong.append(f'block {i}')
    same += A['bufferViews'][i]['byteLength']
for k in set(A) | set(B):
    x, y = json.loads(json.dumps(A.get(k))), json.loads(json.dumps(B.get(k)))
    if k == 'buffers': continue
    if k == 'bufferViews': x, y = [[{p: q for p, q in v.items() if p not in (('byteOffset', 'byteLength') if i in views else ('byteOffset',))} for i, v in enumerate(z)] for z in (x, y)]
    if k == 'accessors': x, y = [[{p: q for p, q in v.items() if i not in free or p not in ('count', 'min', 'max')} for i, v in enumerate(z)] for z in (x, y)]
    if x != y: wrong.append(k)
print(sys.argv[2].split('/')[-1], 'SAME but for the light head:' if not wrong else 'STOPPED, also differs: ' + ', '.join(wrong), same, 'bytes compared, pictures', len(A['images'])); sys.exit(bool(wrong))
