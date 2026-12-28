"""Give the two inventory toilets a real door, an inside and open fork pockets.

Reads the approved closed model, keeps its outside art, id and size, and swaps
the solid block in the middle for walls, a floor and a seat. The door and
everything screwed to it hang from one node called Door, on the hinge line, so
a job can swing it. Runners underneath leave two clear channels for forks.
Original generic game art: no brand, not a manufacturer's drawing.

Blender --background --python scripts/bake-toilet-doors.py
"""
import bpy, subprocess, sys, tempfile
from math import pi
from mathutils import Vector
from pathlib import Path
root = Path(__file__).resolve().parents[1]
FOLDER = 'public/assets/festival-kit/models/'
# The closed originals, from the commit before this script first ran.
SOURCE = '3bcc389'
# half width, half depth of the walls, wall centre depth, door plane, hinge x, runners
KIT = {
    'welfare-portable-wc': dict(hx=.51, back=-.61, front=.50, door=.59, hinge=-.47, runners=[-.43, 0, .43], z0=-.62, z1=.50),
    'welfare-access-wc': dict(hx=.86, back=-.97, front=.68, door=.76, hinge=-.81, runners=[-.77, -.43, 0, .43, .77], z0=-.99, z1=.68),
}


def bake(ident, k):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    raw = subprocess.check_output(['git', 'show', SOURCE + ':' + FOLDER + ident + '.glb'], cwd=root)
    tmp = Path(tempfile.mkdtemp()) / (ident + '.glb')
    tmp.write_bytes(raw)
    bpy.ops.import_scene.gltf(filepath=str(tmp))
    mats = {}
    for i, m in enumerate(bpy.data.materials):
        m.name = m.name or 'M' + str(i)
    parts = [o for o in bpy.data.objects if o.type == 'MESH']

    def bounds(o):
        q = [o.matrix_world @ Vector(c) for c in o.bound_box]
        # Blender x, -y, z are the game's x, z, y.
        lo = [min(p[0] for p in q), min(p[2] for p in q), min(-p[1] for p in q)]
        hi = [max(p[0] for p in q), max(p[2] for p in q), max(-p[1] for p in q)]
        return lo, hi

    teal = frame = dark = pale = grey = sign = None
    door, body = [], []
    for o in parts:
        lo, hi = bounds(o)
        size = [hi[i] - lo[i] for i in range(3)]
        m = o.data.materials[0]
        big = size[1] > 1.95 and size[2] > .9
        if big:
            teal = m
            bpy.data.objects.remove(o)
            continue
        if size[1] < .2 and lo[1] < .02:  # base plate and old runners
            if size[0] > .5:
                frame = m
            else:
                dark = m
            if size[0] > .5 or size[0] < .2:
                bpy.data.objects.remove(o)
                continue
        if abs(lo[2] - k['front']) < .03 and size[0] > .8 and size[1] > 1.8 and hi[2] < k['door'] - .02:
            bpy.data.objects.remove(o)  # solid sheet that stood behind the door
            continue
        if lo[1] > 2.05:
            pale = pale or m
        if lo[2] >= k['front'] + .02 and lo[1] > .15 and hi[1] < 2.05:
            door.append(o)
        else:
            body.append(o)

    def paint(name, col, rough=.6, metal=0):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        p = m.node_tree.nodes['Principled BSDF']
        p.inputs['Base Color'].default_value = (*col, 1)
        p.inputs['Roughness'].default_value = rough
        p.inputs['Metallic'].default_value = metal
        return m
    lining, seat, paper = paint('Lining', (.62, .68, .68)), paint('SeatBlack', (.02, .023, .027), .45), paint('Paper', (.9, .9, .86), .9)

    def box(m, x0, x1, y0, y1, z0, z1, round=.012, to=body):
        bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, -(z0 + z1) / 2, (y0 + y1) / 2))
        o = bpy.context.object
        o.scale = (x1 - x0, z1 - z0, y1 - y0)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        if round:
            b = o.modifiers.new('Edge', 'BEVEL')
            b.width = min(round, .45 * min(x1 - x0, y1 - y0, z1 - z0))
            b.segments = 2
            bpy.ops.object.modifier_apply(modifier='Edge')
        o.data.materials.append(m)
        to.append(o)
        return o

    def tube(m, x, y, z, r, length, axis='x', to=body, n=20):
        rot = {'x': (0, pi / 2, 0), 'y': (0, 0, 0), 'z': (pi / 2, 0, 0)}[axis]
        bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=length, location=(x, -z, y), rotation=rot)
        bpy.context.object.data.materials.append(m)
        to.append(bpy.context.object)

    hx, back, front, z0, z1 = k['hx'], k['back'], k['front'], k['z0'], k['z1']
    FLOOR = .165
    for x in k['runners']:
        w = .048 if abs(x) < .5 and len(k['runners']) == 3 or abs(x) < .5 else .05
        box(dark, x - w, x + w, 0, .112, z0 + .02, z1)
    box(frame, -hx - .04, hx + .04, .108, FLOOR, z0 - .02, z1 + .02)
    # Walls: painted outside, pale inside.
    t = .03
    for s in (-1, 1):
        a, b = sorted((s * hx, s * (hx - t)))
        box(teal, a, b, FLOOR - .005, 2.16, back, front)
        a, b = sorted((s * (hx - t), s * (hx - t - .008)))
        box(lining, a, b, FLOOR, 2.13, back + t, front - .01, 0)
        a, b = sorted((s * hx, s * (abs(k['hinge']) + .015)))
        box(frame, a, b, FLOOR, 2.10, front - .03, k['door'] - .055)
        a, b = sorted((s * hx, s * (abs(k['hinge']) - .023)))  # the stop it shuts against: no light round the edge
        box(frame, a, b, FLOOR, 2.10, front - .03, k['door'] - .066, .004)
    box(teal, -hx, hx, FLOOR - .005, 2.16, back, back + t)
    box(lining, -hx + t, hx - t, FLOOR, 2.13, back + t, back + t + .008, 0)
    box(frame, -hx, hx, 2.03, 2.16, front - .03, k['door'] - .055)
    box(frame, -hx, hx, FLOOR, .215, front - .03, k['door'] - .055)
    box(lining, -hx + t, hx - t, 2.125, 2.135, back + t, front - .03, 0)
    box(dark, -hx + t, hx - t, FLOOR, FLOOR + .008, back + t, front - .03, 0)
    # The bench across the back with its seat and lid, and the paper.
    wide = hx > .7
    sx = -.32 if wide else 0
    deep, high = (.52, .47) if wide else (.47, .45)
    box(lining, sx - (.42 if wide else hx - t), sx + (.42 if wide else hx - t), FLOOR, FLOOR + high, back + t, back + t + deep, .03)
    cz, sy = back + t + deep - .24, FLOOR + high
    bpy.ops.mesh.primitive_torus_add(major_radius=.165, minor_radius=.028, major_segments=28, minor_segments=8, location=(sx, -cz, sy + .012))
    ring = bpy.context.object
    ring.scale = (1, 1.15, .7)
    ring.data.materials.append(seat)
    body.append(ring)
    tube(seat, sx, sy + .004, cz, .14, .012, 'y', n=28)
    lid = box(seat, sx - .19, sx + .19, sy + .03, sy + .44, back + t + .045, back + t + .07, .02)
    side = hx - t
    tube(paper, side - .07, .92, cz + .30, .055, .11, 'z')
    box(frame, side - .02, side, .86, .98, cz + .22, cz + .38, .01)
    if wide:  # rails either side of the seat
        for y in (.86,):
            tube(paint('Rail', (.75, .8, .82), .3, .7), side - .07, y, cz + .03, .016, .5, 'z')
            tube(bpy.data.materials['Rail'], sx, sy + .5, back + t + .06, .016, .7, 'x')
    box(lining, side - .13, side, 1.12, 1.3, cz + .2, cz + .36, .02)  # hand gel

    def smooth_join(objs, name, parent, origin):
        by = {}
        for o in objs:
            by.setdefault(o.data.materials[0].name, []).append(o)
        for mname, group in by.items():
            bpy.ops.object.select_all(action='DESELECT')
            for o in group:
                mw = o.matrix_world.copy()
                o.data = o.data.copy()  # the originals share one block of mesh between parts
                o.parent = None
                o.matrix_world = mw
                textured = any(n.type == 'TEX_IMAGE' for n in o.data.materials[0].node_tree.nodes)
                if not textured:
                    while o.data.uv_layers:
                        o.data.uv_layers.remove(o.data.uv_layers[0])
                o.select_set(True)
            bpy.context.view_layer.objects.active = group[0]
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            if len(group) > 1:
                bpy.ops.object.join()
            j = bpy.context.object
            j.name = name + '-' + mname
            j.data.transform(__import__('mathutils').Matrix.Translation(-origin))
            j.parent = parent
            j.location = (0, 0, 0)

    top = bpy.data.objects.new(ident, None)
    bpy.context.collection.objects.link(top)
    shell = bpy.data.objects.new('Body', None)
    leaf = bpy.data.objects.new('Door', None)
    for o in (shell, leaf):
        bpy.context.collection.objects.link(o)
        o.parent = top
    pivot = Vector((k['hinge'], -(k['door'] - .05), 0))
    leaf.location = pivot
    # The back of the door is pale too, with a coat hook.
    dz = k['door'] - .06
    box(lining, k['hinge'] + .03, -k['hinge'] - .03, .26, 2.0, dz - .012, dz + .002, .004, door)
    tube(seat, 0, 1.68, dz - .035, .012, .05, 'z', door)
    box(seat, .30 if not wide else .64, .36 if not wide else .70, 1.0, 1.1, dz - .035, dz - .008, .008, door)
    smooth_join(body, 'Body', shell, Vector((0, 0, 0)))
    smooth_join(door, 'Leaf', leaf, pivot)
    keep = {top, shell, leaf} | set(shell.children) | set(leaf.children)
    for o in list(bpy.data.objects):
        if o not in keep:
            bpy.data.objects.remove(o)
    bpy.ops.export_scene.gltf(filepath=str(root / FOLDER / (ident + '.glb')), export_format='GLB', export_yup=True, export_apply=True, export_animations=False)
    print('BAKED', ident, len(shell.children), len(leaf.children), sum(len(o.data.polygons) for o in keep if o.type == 'MESH'))



def bake_urinal(ident='welfare-urinal-pod'):
    """The pod has no door. Its solid foot becomes a deck on runners, same size."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    raw = subprocess.check_output(['git', 'show', SOURCE + ':' + FOLDER + ident + '.glb'], cwd=root)
    tmp = Path(tempfile.mkdtemp()) / (ident + '.glb')
    tmp.write_bytes(raw)
    bpy.ops.import_scene.gltf(filepath=str(tmp))
    foot = next(o for o in bpy.data.objects if o.type == 'MESH' and max((o.matrix_world @ Vector(c))[2] for c in o.bound_box) < .3)
    paint, parent, name = foot.data.materials[0], foot.parent, foot.name
    bpy.data.objects.remove(foot)

    def slab(x0, x1, z0, z1, d, edge):
        bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, 0, (z0 + z1) / 2))
        o = bpy.context.object
        o.scale = (x1 - x0, d, z1 - z0)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        b = o.modifiers.new('Edge', 'BEVEL')
        b.width, b.segments = edge, 2
        bpy.ops.object.modifier_apply(modifier='Edge')
        o.data.materials.append(paint)
        return o
    made = [slab(-.825, .825, .11, .22, 1.65, .02)]
    for x, w in ((0, .048), (-.43, .048), (.43, .048), (-.77, .05), (.77, .05)):
        made.append(slab(x - w, x + w, 0, .114, 1.61, .012))
    bpy.ops.object.select_all(action='DESELECT')
    for o in made:
        o.select_set(True)
    bpy.context.view_layer.objects.active = made[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    j = bpy.context.object
    j.name = name
    if parent:
        mw = j.matrix_world.copy()
        j.parent = parent
        j.matrix_world = mw
    bpy.ops.export_scene.gltf(filepath=str(root / FOLDER / (ident + '.glb')), export_format='GLB', export_yup=True, export_apply=True, export_animations=False)
    print('BAKED', ident)


# Name one after -- to bake only that one.
only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
for ident, k in KIT.items():
    if not only or ident in only:
        bake(ident, k)
if not only or 'welfare-urinal-pod' in only:
    bake_urinal()
