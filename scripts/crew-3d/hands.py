"""Another person's left hand, resized to this one's palm and wrist and sewn on at both wrists. For build.py."""
import bpy, bmesh, os, json, numpy as np
from mathutils import Vector, Matrix
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
FINGERS = [f'{f}{i}' for f in ('index', 'middle', 'ring', 'pinky', 'thumb') for i in ('1', '2', '3', '_end')]

def frame(j):
    """Out of the palm or its back, along the fingers, towards the thumb: the same three ways build.py gives the hand joint."""
    y = ((j['middle1'] + j['ring1']) / 2 - j['hand']).normalized(); t = j['index1'] - j['pinky1']; t = (t - y * t.dot(y)).normalized(); return np.array(Matrix((t.cross(y), y, t)))
def rim(bm, at, y, reach):
    """The one open edge loop left near a wrist after a cut."""
    left = {e for e in bm.edges if e.is_boundary and all(np.linalg.norm(np.array(v.co) - at) < reach for v in e.verts)}; best = []
    while left:
        e = left.pop(); loop = [e.verts[0], e.verts[1]]
        while True:
            e = next((q for q in loop[-1].link_edges if q in left), None)
            if e is None: break
            left.discard(e); loop.append(e.other_vert(loop[-1]))
        if len(loop) > len(best): best = loop
    return best[:-1] if best[0] is best[-1] else best
def graft(hi, c, J, JR, raw, log):
    """c: {"raw": other person's file beside this one, "joints": their settings file, "slim": across, "long": along}. Finger joints in J and JR are set to where the new fingers are."""
    here = os.path.dirname(os.path.abspath(__file__)); K = {k: Vector(v) for k, v in json.load(open(f'{here}/{c["joints"]}'))['joints'].items()}
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(os.path.dirname(raw), c['raw'])); new = [o for o in bpy.data.objects if o not in before]
    ob = next(o for o in new if o.type == 'MESH'); T = bmesh.new(); T.from_mesh(ob.data); T.transform(ob.matrix_world); hi.data.materials.append(ob.data.materials[0])
    for o in new: bpy.data.objects.remove(o)
    bmesh.ops.remove_doubles(T, verts=T.verts, dist=1e-6)
    FT = frame(K); wT = np.array(K['hand']); yT = FT[1]; cutT = wT + yT * c.get('cut', .012)
    bmesh.ops.delete(T, geom=[v for v in T.verts if v.co.x < K['hand'].x - .11 or (np.array(v.co) - wT) @ yT < -.03 or v.co.z > K['hand'].z + .05], context='VERTS')
    bmesh.ops.bisect_plane(T, geom=T.verts[:] + T.edges[:] + T.faces[:], plane_co=cutT, plane_no=yT, clear_inner=True)
    rT = np.array([v.co[:] for v in rim(T, cutT, yT, .09)]); middleT = (rT.max(0) + rT.min(0)) / 2; T.verts.index_update()
    uvT = T.loops.layers.uv.active; tv = np.array([v.co[:] for v in T.verts]); tf = [([v.index for v in f.verts], [l[uvT].uv[:] for l in f.loops]) for f in T.faces]; T.free()
    B = bmesh.new(); B.from_mesh(hi.data); bmesh.ops.remove_doubles(B, verts=B.verts, dist=1e-6); uv = B.loops.layers.uv.active
    for m, joints in ((1, J), (-1, JR)):
        out = np.array([m, 1, 1]); FM = frame(joints); wM = np.array(joints['hand']); yM = FM[1]; cut = wM + yM * c.get('cutHere', .0)
        # everything past the wrist goes; the plane only meets this arm because nothing else is that far out ("floor": nothing below this height, for boots that reach out as far as the hands)
        far_ = [v for v in B.verts if v.co.x * m > joints['hand'].x - c.get('from', .06) and v.co.z > c.get('floor', -9)]; g = set(far_); ed = [e for e in B.edges if e.verts[0] in g and e.verts[1] in g]; fc = [f for f in B.faces if all(v in g for v in f.verts)]
        bmesh.ops.bisect_plane(B, geom=far_ + ed + fc, plane_co=cut * out, plane_no=yM * out, clear_outer=True)
        loopM = rim(B, cut * out, yM, c.get('reach', .09)); rM = np.array([v.co[:] for v in loopM]) * out; middle = (rM.max(0) + rM.min(0)) / 2; middle += yM * ((cut - middle) @ yM)
        ext = lambda r, c_, F: np.array([np.abs((r - c_) @ F[k]).max() for k in (0, 2)]); kw = ext(rM, middle, FM) / ext(rT, middleT, FT)
        palm = lambda j: ((j['middle1'] + j['ring1']) / 2 - j['hand']).length; s = palm(joints) / palm(K) * c.get('long', 1); wide = s * c.get('slim', 1)
        def place(p):
            q = (np.atleast_2d(p) - middleT) @ FT.T; b = ss(0, .05, q[:, 1]); return middle + np.stack([q[:, 0] * (kw[0] * (1 - b) + wide * b), q[:, 1] * s, q[:, 2] * (kw[1] * (1 - b) + wide * b)], 1) @ FM
        pts = place(tv) * out; vs = [B.verts.new(p) for p in pts]; made = set()
        for idx, u in tf:
            if m < 0: idx, u = idx[::-1], u[::-1]
            f = B.faces.new([vs[i] for i in idx]); f.material_index = len(hi.data.materials) - 1; made.add(f)
            for l, q in zip(f.loops, u): l[uv].uv = q
        g = set(vs); B.verts.index_update(); edge = [e for e in B.edges if e.is_boundary and e.verts[0] in g]; loopset = set(loopM); edgeM = [e for e in B.edges if e.is_boundary and e.verts[0] in loopset and e.verts[1] in loopset]
        skin = next(l[uv].uv.copy() for v in loopM for l in v.link_loops); got = bmesh.ops.bridge_loops(B, edges=edge + edgeM)
        for f in got['faces']:
            f.material_index = 0
            for l in f.loops: l[uv].uv = skin
        for k in FINGERS: joints[k] = Vector(place(np.array(K[k]))[0])
        log('hand sewn on', 'left' if m > 0 else 'right', 'rims', len(edge), len(edgeM), 'size', round(float(s), 2), 'wrist', kw.round(2).tolist(), 'joined by', len(got['faces']))
    bmesh.ops.recalc_face_normals(B, faces=B.faces); bmesh.ops.triangulate(B, faces=[f for f in B.faces if len(f.verts) > 3]); open_ = sum(e.is_boundary for e in B.edges); B.to_mesh(hi.data); B.free(); hi.data.update(); log('open edges after sewing', open_)
