"""Blender stages of the page models (case.glb, board.glb). Run headless:

    blender -b --factory-startup -P tools/export_models.py -- raw  --assets <launch assets> --out <work dir>
    blender -b --factory-startup -P tools/export_models.py -- bake --out <work dir> [--samples 768] [--size 1024]

raw   Builds the case parts of E4 (classic style, keys as in e4.json, cross symbol, cut corner) from the design data with the
      mesh builder of launch/studio/blender/product.py, so the page shows the same solids as the films and the
      production files. Writes <out>/case-raw.glb (shell, rear plate, bezel, cover glass, keys, light pipes, screws,
      slider, ports, microSD card, the side roller taken from the board GLB, display quads) and <out>/parts-raw.glb
      (battery, speaker, rubber pads of the cross key and of A/B, brass inserts). Shell and rear plate come in two
      nodes each: what can be seen with the case closed, and "-inner", the ribs and posts that only the open view and
      the Smoke shell show; so the closed card draws less, and the outside keeps finer curves.
bake  Reads <out>/case-simple.glb (written by tools/optimise.mjs after simplification), unwraps shell, rear plate and
      slider into one shared atlas, bakes ambient occlusion in Cycles (CPU, a minute) and writes <out>/case-baked.glb
      with the atlas as glTF occlusion texture, plus <out>/ao.pgm (16 bit) for the clean-up in tools/optimise.mjs.

Frame of every GLB: metres, x to the right, y up, z out of the display (the board frame of the design data), origin
in the middle of the case box. Key nodes carry extras {pivot: [x, y, z]}: the point about which they move.
Order of the whole pipeline: tools/optimise.mjs (its header lists the commands).
"""
import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
STUDIO = os.path.abspath(os.path.join(HERE, '..', '..', 'studio', 'blender'))
MM = 0.001

# style, key set, light symbol and corner of the page card (the four colourways share these solids)
CONFIG = dict(style='classic', keys='sp', symbol='cross', notch='cut')

# part id -> node name, material slot. Keys get a pivot (board frame, mm) from the design data.
CASE = [
    ('front', 'front', 'front'), ('rear', 'rear', 'rear'), ('bezel', 'bezel', 'bezel'), ('lens', 'lens', 'lens'),
    ('dpad', 'key-dpad', 'dpad'), ('cap-a', 'key-a', 'ab'), ('cap-b', 'key-b', 'ab'),
    ('slider', 'slider', 'slider'), ('usb', 'usb', 'metal'), ('usb-tongue', 'usb-tongue', 'black'), ('jack', 'jack', 'black'),
    ('tf-card', 'sd-card', 'sd'),
]
BOARD_PARTS = [('roller', 'roller', 'part-SW3')]   # parts of the board GLB that are seen from outside: the side roller
MERGED = [('lights', 'clear', ['pipes-row', 'pipe-status']), ('screws', 'screw', ['screw-1', 'screw-2', 'screw-3', 'screw-4'])]
PARTS = [('battery', 'battery', 'battery'), ('speaker', 'speaker', 'speaker'), ('rubber-dpad', 'pad-dpad', 'rubber'),
         ('rubber-ab', 'pad-ab', 'rubber')]
PARTS_MERGED = [('inserts', 'brass', ['insert-1', 'insert-2', 'insert-3', 'insert-4'])]
SPLIT = {'front': 'rear', 'rear': 'front'}  # parts cut into outside and inside, and what closes them
# parts whose undersides and hollows are left out
HOLLOW = ('key-dpad', 'key-a', 'key-b', 'key-select', 'key-start', 'ss-base', 'bezel', 'lights', 'lens')
MARGIN = 0.008                              # space between the UV islands (8 texels at 1024)
ANGLE = 66                                  # angle limit of the UV islands
AO_SETS = {'ao': ['front', 'rear', 'slider']}     # keys, bezel and grooves: worked out in the shader (materials.js)


def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    o = dict(stage=a[0] if a else 'raw', assets=os.environ.get('LAUNCH_ASSETS', 'assets'), out='.', samples=768, size=1024, distance=20)
    for k, v in zip(a[1::2], a[2::2]):
        o[k.lstrip('-')] = v
    return o


def newest_board(assets):
    folder = os.path.join(assets, 'board')
    return os.path.join(folder, sorted(f for f in os.listdir(folder) if f.startswith('board-r') and f.endswith('.glb'))[-1])


def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    for m in list(bpy.data.meshes):
        bpy.data.meshes.remove(m)
    for m in list(bpy.data.materials):
        bpy.data.materials.remove(m)


def material(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    return m


# ---- raw -----------------------------------------------------------------------------------------------------------
class Raw:
    def __init__(self, assets):
        sys.path.insert(0, STUDIO)
        import product  # noqa: E402 - the mesh builder of the studio scenes
        self.product = product
        self.assets = assets
        self.dir = os.path.join(assets, 'case')
        self.D = json.load(open(os.path.join(self.dir, 'e4.json'), encoding='utf-8'))
        P = self.D['params']
        W, H = self.D['data']['size']
        self.C = Vector((W / 2, H / 2, (P['front_out'] + P['rear_out']) / 2))
        self.common = open(os.path.join(self.dir, 'e4.bin'), 'rb').read()
        self.objects = []

    def key(self, pid):
        D = self.D
        if pid not in D['varies']:
            return pid if pid in D['meshes'] else None
        same = lambda k: D['same'].get(pid, {}).get(CONFIG[k], CONFIG[k]) if k == 'style' else CONFIG[k]  # noqa: E731
        n = pid + '@' + '-'.join(same(k) for k in D['varies'][pid])
        return n if n in D['meshes'] else None

    def mesh(self, pid, name):
        f = self.key(pid)
        buf = open(os.path.join(self.dir, f"e4-{f.replace('@', '-')}.bin"), 'rb').read() if '@' in f else self.common
        return self.product.mesh_from(buf, self.D['meshes'][f], name)

    def place(self, me, name, slot, pivot_mm=None, weighted=True):
        """Mesh in board millimetres -> object in metres about the case centre; the origin goes to the pivot."""
        o_mm = Vector(pivot_mm) if pivot_mm is not None else self.C
        me.transform(Matrix.Scale(MM, 4) @ Matrix.Translation(-o_mm))
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.location = (o_mm - self.C) * MM
        me.materials.append(material(slot))
        if weighted:
            w = ob.modifiers.new('normals', 'WEIGHTED_NORMAL')
            w.keep_sharp, w.weight = True, 60
        if pivot_mm is not None:
            ob['pivot'] = [round(v, 6) for v in ob.location]
        self.objects.append(ob)
        return ob

    def pivot(self, name):
        k = self.D['data']['keys']
        P = self.D['params']
        return {'key-dpad': (*k['DPAD'], P['cap_rest']), 'key-a': (*k['A'], P['cap_rest']), 'key-b': (*k['B'], P['cap_rest']),
                'key-select': (*k['SELECT'], 3.9), 'key-start': (*k['START'], 3.9)}.get(name)

    def merged(self, name, slot, pids):
        bm = bmesh.new()
        for pid in pids:
            me = self.mesh(pid, pid)
            bm.from_mesh(me)
            bpy.data.meshes.remove(me)
        if name == 'lights':
            # The head of a light pipe has 0.05 mm of play in its window, a hairline that flickers on a screen: the head
            # reaches a hair under the edge of the window instead.
            leds = [Vector(v) for k, v in self.D['data'].items() if k.startswith('LED')]
            for v in bm.verts:
                if v.co.z > 3.45:
                    c = min(leds, key=lambda q: (v.co.xy - q).length)
                    v.co.xy = c + (v.co.xy - c) * (1 + 0.065 / 1.2)
                    v.co.z -= 0.004
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(32))
        return self.place(me, name, slot)

    def from_board(self, path, name, slot, prefix):
        """Mesh of the board GLB (board frame in mm, stored Z-up) whose node names start with prefix, as one object."""
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        new = [o for o in bpy.data.objects if o not in before]
        back = Matrix.Rotation(-math.pi / 2, 4, 'X')    # the importer turned Y-up into Z-up; undo it
        bm = bmesh.new()
        for o in new:
            if o.type == 'MESH' and o.name.startswith(prefix):
                t = o.data.copy()
                t.transform(back @ o.matrix_world)
                bm.from_mesh(t)
                bpy.data.meshes.remove(t)
        for o in new:
            bpy.data.objects.remove(o)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(32))
        return self.place(me, name, slot, weighted=False)

    def split_ss(self):
        """SELECT/START rubber: one moulded part; its two nubs become keys, the membrane stays."""
        k = self.D['data']['keys']
        mid = (k['SELECT'][0] + k['START'][0]) / 2
        cut = 2.2                                   # below the inner face of the shell (front_in 2.7): never seen

        def part(name, keep):
            me = self.mesh('rubber-ss', name)
            bm = bmesh.new()
            bm.from_mesh(me)
            geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, cut), plane_no=(0, 0, 1))
            drop = [f for f in bm.faces if not keep(f.calc_center_median())]
            bmesh.ops.delete(bm, geom=drop, context='FACES')
            bm.to_mesh(me)
            bm.free()
            return me
        base = part('ss-base', lambda c: c.z <= cut)
        sel = part('key-select', lambda c: c.z > cut and c.x < mid)
        sta = part('key-start', lambda c: c.z > cut and c.x >= mid)
        self.place(base, 'ss-base', 'ss')
        self.place(sel, 'key-select', 'ss', self.pivot('key-select'))
        self.place(sta, 'key-start', 'ss', self.pivot('key-start'))

    def split_inner(self, ob, faces, keep=True):
        """Move the given faces of a placed part into a node of their own, <name>-inner (or drop them); both keep the normals
        of the whole."""
        dg = bpy.context.evaluated_depsgraph_get()
        whole = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))           # with the weighted normals applied
        ob.modifiers.clear()
        nor = np.empty(len(whole.loops) * 3, np.float32)
        whole.corner_normals.foreach_get('vector', nor)
        nor = nor.reshape(-1, 3)

        def part(keep, name):
            idx = [p.index for p in whole.polygons if (p.index in faces) != keep]
            loops = [li for i in idx for li in whole.polygons[i].loop_indices]
            vi = [whole.loops[li].vertex_index for li in loops]
            used = sorted(set(vi))
            to = {v: k for k, v in enumerate(used)}
            me = bpy.data.meshes.new(name)
            me.from_pydata([whole.vertices[v].co for v in used], [], [[to[whole.loops[li].vertex_index] for li in whole.polygons[i].loop_indices] for i in idx])
            me.materials.append(ob.data.materials[0])
            me.shade_smooth()
            me.normals_split_custom_set([tuple(nor[li]) for li in loops])
            return me
        outer, inner = part(True, ob.name), part(False, ob.name + '-inner')
        loc = ob.location.copy()
        ob.data = outer
        print(f'  {ob.name}: {len(outer.polygons)} faces outside, {len(inner.polygons)} inside')
        if not keep:
            return
        io = bpy.data.objects.new(ob.name + '-inner', inner)
        bpy.context.scene.collection.objects.link(io)
        io.location = loc
        self.objects.append(io)

    def quads(self):
        """Display (lit area of the module, UV 0..1) and the dark glass of the module around it."""
        x, y = self.D['data']['lit']
        w, h, z = 32.35, 17.39, 2.12
        l, r, lo, hi = self.D['data']['lcd']

        def quad(name, x0, y0, x1, y1, zz, slot):
            me = bpy.data.meshes.new(name)
            me.from_pydata([(x0, y0, zz), (x1, y0, zz), (x1, y1, zz), (x0, y1, zz)], [], [(0, 1, 2, 3)])
            uv = me.uv_layers.new(name='UVMap')
            for i, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
                uv.data[i].uv = q
            return self.place(me, name, slot, weighted=False)
        quad('display', x - w / 2, y - h / 2, x + w / 2, y + h / 2, z, 'display')
        quad('module', l + .3, lo + .3, r - .3, hi - .3, z - 0.01, 'module')

    def export(self, path, objs):
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=False, export_apply=True,
                                  export_extras=True, export_normals=True, export_texcoords=True, export_materials='EXPORT',
                                  export_animations=False, export_cameras=False, export_lights=False)
        tris = sum(len(o.data.polygons) for o in objs)
        print(f'wrote {path}: {len(objs)} objects, {tris} source faces')

    def touch_up(self, name, me):
        """Small changes for the page: what a real part shows and the case data leaves out, and gaps below a pixel."""
        if name == 'bezel':                         # its skirt fills the 0.08 mm of play in the pocket of the shell
            xs, ys = [[v.co[i] for v in me.vertices] for i in (0, 1)]
            cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
            kx, ky = 1 + 0.07 / (max(xs) - cx), 1 + 0.07 / (max(ys) - cy)
            for v in me.vertices:
                if v.co.z < 3.8:
                    v.co.x, v.co.y = cx + (v.co.x - cx) * kx, cy + (v.co.y - cy) * ky
        if name == 'sd-card':                       # the thicker end of a microSD card (1.0 mm), on the label side
            xs, ys, zs = [[v.co[i] for v in me.vertices] for i in (0, 1, 2)]
            bm = bmesh.new()
            bm.from_mesh(me)
            t = bmesh.new()
            bmesh.ops.create_cube(t, size=1)
            for v in t.verts:
                v.co = ((min(xs) + max(xs)) / 2 + v.co.x * (max(xs) - min(xs) - 0.24), max(ys) - 0.75 + v.co.y * 1.5, min(zs) - 0.1 + v.co.z * 0.4)
            bmesh.ops.bevel(t, geom=[e for e in t.edges], offset=0.12, segments=2, profile=0.5, affect='EDGES')
            tm = bpy.data.meshes.new('lip')
            t.to_mesh(tm)
            t.free()
            bm.from_mesh(tm)
            bpy.data.meshes.remove(tm)
            bm.to_mesh(me)
            bm.free()
        return me

    def run(self, out):
        clear()
        for pid, name, slot in CASE:
            self.place(self.touch_up(name, self.mesh(pid, name)), name, slot, self.pivot(name), weighted=slot not in ('metal', 'black', 'lens'))
        for name, slot, pids in MERGED:
            self.merged(name, slot, pids)
        for name, slot, prefix in BOARD_PARTS:
            self.from_board(newest_board(self.assets), name, slot, prefix)
        self.split_ss()
        self.quads()
        by = {o.name: o for o in self.objects}
        hidden = {n: inside_faces(by[n], [by[c]]) for n, c in SPLIT.items()}
        hollow = {n: inside_faces(by[n], [], above=True) for n in HOLLOW}
        for n, faces in hidden.items():
            self.split_inner(by[n], faces)
        for n, faces in hollow.items():
            self.split_inner(by[n], faces, keep=False)
        case = list(self.objects)
        self.export(os.path.join(out, 'case-raw.glb'), case)
        self.objects = []
        for pid, name, slot in PARTS:
            self.place(self.mesh(pid, name), name, slot, weighted=False)
        for name, slot, pids in PARTS_MERGED:
            self.merged(name, slot, pids)
        self.export(os.path.join(out, 'parts-raw.glb'), self.objects)
        for o in case + self.objects:
            b = [o.matrix_world @ Vector(c) for c in o.bound_box]
            lo = [min(v[i] for v in b) / MM for i in range(3)]
            hi = [max(v[i] for v in b) / MM for i in range(3)]
            print(f'  {o.name:12s} faces {len(o.data.polygons):6d}  mm x {lo[0]:7.2f}..{hi[0]:7.2f}  y {lo[1]:7.2f}..{hi[1]:7.2f}  z {lo[2]:6.2f}..{hi[2]:6.2f}')


# ---- bake ----------------------------------------------------------------------------------------------------------
def occlusion_group():
    ng = bpy.data.node_groups.get('glTF Material Output')
    if ng:
        return ng
    ng = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree')
    ng.interface.new_socket(name='Occlusion', in_out='INPUT', socket_type='NodeSocketFloat')
    ng.nodes.new('NodeGroupInput')
    return ng


def save_pgm(img, path):
    """16-bit greyscale, top row first (the orientation of glTF images), for the clean-up in tools/optimise.mjs."""
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    v = np.clip(a.reshape(h, w, 4)[::-1, :, 0], 0, 1)
    with open(path, 'wb') as f:
        f.write(f'P5 {w} {h} 65535\n'.encode())
        f.write((v * 65535 + 0.5).astype('>u2').tobytes())


def inside_faces(ob, closed_by, above=False):
    """Faces of the shell that cannot be seen from any direction when the rear plate is on: the ribs, posts and inner
    walls. They are seen only in the open view and through the Smoke shell. above: from no direction above the horizon (the
    undersides and hollows of the keys, which no view shows)."""
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.transform(ob.matrix_world)
    tree = BVHTree.FromBMesh(bm)
    bm2 = bmesh.new()
    for o in closed_by:
        t = o.data.copy()
        t.transform(o.matrix_world)
        bm2.from_mesh(t)
        bpy.data.meshes.remove(t)
    walls = BVHTree.FromBMesh(bm2) if closed_by else None
    bm2.free()
    n, dirs = 240, []
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n
        r, a = math.sqrt(1 - z * z), math.pi * (3 - math.sqrt(5)) * i
        if not above or z > -0.05:
            dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))

    def sees_out(o, nn):
        return any(d.dot(nn) > 0.12 and tree.ray_cast(o, d, 0.3)[0] is None and (walls is None or walls.ray_cast(o, d, 0.3)[0] is None) for d in dirs)

    inside, thin = set(), []
    for f in bm.faces:
        v = [q.co for q in f.verts]
        longest = max((v[i] - v[i - 1]).length for i in range(len(v)))
        if 2 * f.calc_area() < 3e-5 * longest:          # a sliver (thinner than 0.03 mm): rays from it say nothing
            thin.append(f)
            continue
        c, nn = f.calc_center_median(), f.normal
        pts = [c]
        if longest > 1e-3:                              # a large face may be seen through a hole although its middle is not
            pts += [c.lerp(q, 0.75) for q in v] + [c.lerp((v[i] + v[i - 1]) / 2, 0.75) for i in range(len(v))]
        if not any(sees_out(q + nn * 2e-6, nn) for q in pts):
            inside.add(f.index)
    # slivers go with their neighbours: outside if one of them is
    left = {f.index: f for f in thin}
    out = set()
    while True:
        new = [i for i, f in left.items() if any(g.index not in inside and (g.index not in left or g.index in out) for e in f.edges for g in e.link_faces if g is not f)]
        new = [i for i in new if i not in out]
        if not new:
            break
        out.update(new)
    inside.update(i for i in left if i not in out)
    bm.free()
    return inside


def bake(out, samples, size, distance):
    clear()
    for c in list(bpy.data.cameras) + list(bpy.data.lights):
        bpy.data.batch_remove([c])
    bpy.ops.import_scene.gltf(filepath=os.path.join(out, 'case-simple.glb'), merge_vertices=False, import_shading='NORMALS')
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    if not sc.world:
        sc.world = bpy.data.worlds.new('world')
    sc.world.light_settings.distance = distance * MM
    obs = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
    print('imported', sorted(obs))
    ng = occlusion_group()
    for img_name, names in AO_SETS.items():
        group = [obs[n] for n in names if n in obs]
        bpy.ops.object.select_all(action='DESELECT')
        for o in group:
            o.select_set(True)
            while o.data.uv_layers:
                o.data.uv_layers.remove(o.data.uv_layers[0])
            o.data.uv_layers.new(name='UVMap')
        bpy.context.view_layer.objects.active = group[0]
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_mode(type='FACE')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(ANGLE), island_margin=MARGIN, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        img = bpy.data.images.new(img_name, size, size, alpha=False, float_buffer=True, is_data=True)
        for o in group:
            m = o.active_material
            t = m.node_tree
            n = t.nodes.new('ShaderNodeTexImage')
            n.image = img
            n.name = 'ao'
            t.nodes.active = n
        # The normals of the GLB come from the full-resolution solids; on the simplified triangles they lean away from
        # the faces, and AO rays sent along them start inside the part (dark blotches). Bake with normals of the
        # simplified geometry, then put the original normals back.
        saved = {}
        for o in group:
            me = o.data
            a = np.empty(len(me.loops) * 3, np.float32)
            me.corner_normals.foreach_get('vector', a)
            saved[o.name] = a.reshape(-1, 3)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.select_all(action='DESELECT')
            o.select_set(True)
            bpy.ops.mesh.customdata_custom_splitnormals_clear()
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(30))
        for o in group:
            o.select_set(True)
        bpy.ops.object.bake(type='AO', margin=8, margin_type='ADJACENT_FACES', use_clear=True, target='IMAGE_TEXTURES')
        for o in group:
            o.data.normals_split_custom_set([tuple(v) for v in saved[o.name]])
        save_pgm(img, os.path.join(out, img_name + '.pgm'))
        for o in group:
            m = o.active_material
            t = m.node_tree
            if any(x.type == 'GROUP' and x.node_tree == ng for x in t.nodes):
                continue
            n = t.nodes['ao']
            s = t.nodes.new('ShaderNodeSeparateColor')
            g = t.nodes.new('ShaderNodeGroup')
            g.node_tree = ng
            t.links.new(n.outputs['Color'], s.inputs[0])
            t.links.new(s.outputs[0], g.inputs['Occlusion'])
        print('baked', img_name, [o.name for o in group])
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'case-baked.glb'), export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=False, export_extras=True, export_normals=True, export_texcoords=True,
                              export_materials='EXPORT', export_image_format='AUTO', export_animations=False)
    print('wrote', os.path.join(out, 'case-baked.glb'))


if __name__ == '__main__':
    A = args()
    os.makedirs(A['out'], exist_ok=True)
    if A['stage'] == 'raw':
        Raw(A['assets']).run(A['out'])
    elif A['stage'] == 'bake':
        bake(A['out'], int(A['samples']), int(A['size']), float(A['distance']))
    else:
        raise SystemExit('stage must be raw or bake')
