"""ANet Card as a Blender scene, built from the design data of this repository.

Geometry: enclosure/<case>/web (meshes of the case) and a GLB of the board exported by export_board.mjs. Nothing is
modelled by hand, so every picture shows the shape that is sent to production. All parts keep the board frame in
millimetres; one empty, "card", scales them to Blender units (1 unit = 10 mm) and puts the origin in the middle.

    import product
    card = product.build(assets, scheme='warm', symbol='cross')
    card.screen('ui/request.png'); card.lights(1.0); card.glow(6.0); card.explode(0.4); card.press('A', 0.6)
"""
import json
import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

UNIT = 0.1                      # Blender units per millimetre
TRAVEL = 0.75                   # key travel used in the animations, mm


def srgb(c, a=1.0):
    """'#rrggbb' to scene linear."""
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v) + (a,)


# ---- node helpers ------------------------------------------------------------------------------------------------
class Mat:
    """Small builder around a Principled material."""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        if not self.m.use_nodes:
            self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new('ShaderNodeOutputMaterial')
        self.p = self.t.nodes.new('ShaderNodeBsdfPrincipled')
        self.link(self.p.outputs[0], self.out.inputs['Surface'])
        self._obj = None

    def link(self, a, b):
        self.t.links.new(a, b)

    def node(self, kind, **k):
        n = self.t.nodes.new(kind)
        for a, v in k.items():
            setattr(n, a, v)
        return n

    def set(self, **k):
        for a, v in k.items():
            self.p.inputs[a.replace('_', ' ')].default_value = v
        return self

    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.node('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, x in enumerate((a, b, c)):
            if x is None:
                continue
            if hasattr(x, 'links'):
                self.link(x, n.inputs[i])
            else:
                n.inputs[i].default_value = x
        return n.outputs[0]

    def mix(self, fac, a, b):
        n = self.node('ShaderNodeMix', data_type='RGBA')
        for sock, x in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
            if hasattr(x, 'links'):
                self.link(x, sock)
            else:
                sock.default_value = x
        return n.outputs[2]

    @property
    def obj(self):
        """Object coordinates, in millimetres of the board frame."""
        if self._obj is None:
            self._obj = self.node('ShaderNodeTexCoord').outputs['Object']
        return self._obj

    def image(self, path, u, v, extension='CLIP', interpolation='Linear', color='sRGB'):
        n = self.node('ShaderNodeTexImage', extension=extension, interpolation=interpolation)
        n.image = load_image(path)
        n.image.colorspace_settings.name = color
        c = self.node('ShaderNodeCombineXYZ')
        self.link(u, c.inputs[0])
        self.link(v, c.inputs[1])
        self.link(c.outputs[0], n.inputs[0])
        return n

    def planar(self, path, box, mirror=False, flip_axis=None, **k):
        """Image laid over the board plane; box = x0, y0, w, h in millimetres."""
        s = self.node('ShaderNodeSeparateXYZ')
        self.link(self.obj, s.inputs[0])
        x0, y0, w, h = box
        u = self.math('DIVIDE', self.math('SUBTRACT', s.outputs[0], x0), w)
        if mirror:
            u = self.math('SUBTRACT', 1.0, u)
        v = self.math('DIVIDE', self.math('SUBTRACT', s.outputs[1], y0), h)
        return self.image(path, u, v, **k)

    def facing(self, axis, sign, soft=0.6):
        """1 on faces that look along the given axis of the object, 0 elsewhere."""
        g = self.node('ShaderNodeNewGeometry')
        t = self.node('ShaderNodeVectorTransform', vector_type='NORMAL', convert_from='WORLD', convert_to='OBJECT')
        self.link(g.outputs['True Normal'], t.inputs[0])
        s = self.node('ShaderNodeSeparateXYZ')
        self.link(t.outputs[0], s.inputs[0])
        return self.math('GREATER_THAN', self.math('MULTIPLY', s.outputs[axis], sign), soft)

    def grain(self, scale=6.0, strength=0.10, distance=0.02, detail=2.0):
        """Moulded texture as a fine bump. Scale is in features per millimetre."""
        n = self.node('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        self.link(self.obj, n.inputs['Vector'])
        b = self.node('ShaderNodeBump')
        b.inputs['Strength'].default_value = strength
        b.inputs['Distance'].default_value = distance
        self.link(n.outputs[0], b.inputs['Height'])
        self.link(b.outputs[0], self.p.inputs['Normal'])
        self.bump = b
        return self


def load_image(path):
    path = os.path.abspath(path)
    for i in bpy.data.images:
        if i.filepath and os.path.abspath(bpy.path.abspath(i.filepath)) == path:
            return i
    return bpy.data.images.load(path)


# ---- geometry ----------------------------------------------------------------------------------------------------
def mesh_from(buf, e, name):
    """Mesh of enclosure/<case>/web: int16 positions, triangle indices; see tools/case/web.py."""
    q = np.frombuffer(buf, '<i2', e['v'] * 3, e['p']).reshape(-1, 3).astype(np.float64)
    pos = np.array(e['lo']) + (q + 32767) * np.array(e['s'])
    idx = np.frombuffer(buf, '<u2' if e['w'] == 2 else '<u4', e['i'], e['x']).astype(np.int32)
    # one vertex per position: the shading groups are found again from the angle between faces
    key = np.round(pos / 2e-4).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = np.asarray(inv).reshape(-1)
    pos, tri = pos[first], inv[idx].reshape(-1, 3)
    ok = (tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])
    tri = tri[ok]
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(pos))
    m.vertices.foreach_set('co', pos.astype(np.float32).ravel())
    m.loops.add(len(tri) * 3)
    m.loops.foreach_set('vertex_index', tri.ravel().astype(np.int32))
    m.polygons.add(len(tri))
    m.polygons.foreach_set('loop_start', np.arange(0, len(tri) * 3, 3, dtype=np.int32))
    m.update(calc_edges=True)
    m.validate()
    m.shade_smooth()
    m.set_sharp_from_angle(angle=math.radians(32))
    return m


class Card:
    def __init__(self, assets, scheme, symbol, case='e4', rev='r29', board=True, detail=True):
        self.assets = assets
        self.D = json.load(open(os.path.join(assets, 'case', case + '.json'), encoding='utf-8'))
        S = json.load(open(os.path.join(assets, 'art', 'schemes.json'), encoding='utf-8'))[scheme]
        self.scheme, self.style, self.colors, self.symbol, self.case, self.rev = scheme, S['style'], S['colors'], symbol, case, rev
        self.P = self.D['params']
        self.W, self.H = self.D['data']['size']
        self.parts, self.objects = {}, {}
        self.col = bpy.data.collections.new('card-' + scheme)
        bpy.context.scene.collection.children.link(self.col)
        self.root = bpy.data.objects.new('card-' + scheme, None)
        self.col.objects.link(self.root)
        self.body = bpy.data.objects.new('body-' + scheme, None)        # board frame in mm, centred below the root
        self.col.objects.link(self.body)
        self.body.parent = self.root
        mid = (self.P['front_out'] + self.P['rear_out']) / 2
        self.body.matrix_local = Matrix.Scale(UNIT, 4) @ Matrix.Translation((-self.W / 2, -self.H / 2, -mid))
        self.mats = {}
        self._case_parts(detail)
        if board:
            self._board(detail)
        self._screen()

    # ---- files and meshes
    def _file(self, pid):
        D, c = self.D, dict(style=self.style, keys='sp', symbol=self.symbol, notch='cut')
        if pid not in D['varies']:
            return pid if pid in D['meshes'] else None
        same = lambda k: D['same'].get(pid, {}).get(c[k], c[k]) if k == 'style' else c[k]  # noqa: E731
        n = pid + '@' + '-'.join(same(k) for k in D['varies'][pid])
        return n if n in D['meshes'] else None

    def _case_parts(self, detail):
        d = os.path.join(self.assets, 'case')
        common = open(os.path.join(d, self.case + '.bin'), 'rb').read()
        for p in self.D['parts']:
            pid = p['id']
            e = bpy.data.objects.new('p-' + pid, None)
            self.col.objects.link(e)
            e.parent = self.body
            self.parts[pid] = e
            f = self._file(pid)
            if pid == 'board' or not f:
                continue
            buf = open(os.path.join(d, f"{self.case}-{f.replace('@', '-')}.bin"), 'rb').read() if '@' in f else common
            o = bpy.data.objects.new(pid, mesh_from(buf, self.D['meshes'][f], pid))
            self.col.objects.link(o)
            o.parent = e
            o.data.materials.append(self._material(p['slot'], pid))
            if p['slot'] in ('front', 'rear', 'dpad', 'ab', 'bezel', 'ss', 'rubber') or pid == 'slider':
                w = o.modifiers.new('normals', 'WEIGHTED_NORMAL')
                w.keep_sharp = True
                w.weight = 60
            self.objects[pid] = o
        self.parts['tf-card'].hide_render = True
        if 'tf-card' in self.objects:
            self.objects['tf-card'].hide_render = True

    # ---- materials
    def art(self, n):
        return os.path.join(self.assets, 'art', n + '.png')

    def _box(self, key):
        a = self.D['art'][key]
        return a['x0'], a['y0'], a['w'], a['h']

    def _material(self, slot, pid):
        key = slot if slot != 'dpad' or pid == 'dpad' else 'slider'
        if key in self.mats:
            return self.mats[key].m
        c = self.colors
        b = Mat(f'{self.scheme}-{key}')
        self.mats[key] = b
        if key == 'front':
            b.set(Roughness=0.50, IOR=1.50).grain(5.5, 0.16, 0.012)
            base = srgb(c['front'])
            up = b.facing(2, 1)
            for name, k in ((f'{self.scheme}-field', 'field-sp'), (f'{self.scheme}-front', 'front-' + self.style), (f'{self.scheme}-letters', 'ab-sp')):
                if not os.path.exists(self.art(name)):
                    continue
                t = b.planar(self.art(name), self._box(k))
                base = b.mix(b.math('MULTIPLY', t.outputs['Alpha'], up), base, t.outputs['Color'])
            # OFF and ON on the left side: seen from the left x' = H - y, y' = z
            x0, y0, w, h = self._box('side')
            s = b.node('ShaderNodeSeparateXYZ')
            b.link(b.obj, s.inputs[0])
            u = b.math('DIVIDE', b.math('SUBTRACT', b.math('SUBTRACT', self.H, s.outputs[1]), x0), w)
            v = b.math('DIVIDE', b.math('SUBTRACT', s.outputs[2], y0), h)
            t = b.image(self.art(f'{self.scheme}-side'), u, v)
            base = b.mix(b.math('MULTIPLY', t.outputs['Alpha'], b.facing(0, -1)), base, t.outputs['Color'])
            if hasattr(base, 'links'):
                b.link(base, b.p.inputs['Base Color'])
            else:
                b.set(Base_Color=base)
        elif key == 'rear':
            b.set(Roughness=0.52, IOR=1.50).grain(5.5, 0.14, 0.012)
            back = b.facing(2, -1)
            bx = self._box('back')
            # drawings of the rear are seen from behind: x' = W - x
            box = (self.W - bx[0] - bx[2], bx[1], bx[2], bx[3])
            t = b.planar(self.art(f'{self.scheme}-back'), box, mirror=True)
            base = b.mix(b.math('MULTIPLY', t.outputs['Alpha'], back), srgb(c['rear']), t.outputs['Color'])
            g = b.planar(self.art('glow-' + self.symbol), box, mirror=True)
            on = b.math('MULTIPLY', g.outputs['Alpha'], back)
            base = b.mix(on, base, srgb('#f3efe6'))
            b.link(base, b.p.inputs['Base Color'])
            b.set(Emission_Color=srgb('#ffe9c8'))
            self.glow_value = b.node('ShaderNodeValue')
            self.glow_value.outputs[0].default_value = 0.0
            b.link(b.math('MULTIPLY', on, self.glow_value.outputs[0]), b.p.inputs['Emission Strength'])
        elif key == 'bezel':
            b.set(Base_Color=srgb(c['bezel']), Roughness=0.40).grain(6, 0.08, 0.01)
        elif key == 'dpad':
            b.set(Base_Color=srgb(c['dpad']), Roughness=0.42, IOR=1.52).grain(7, 0.10, 0.010)
        elif key == 'slider':
            b.set(Base_Color=srgb(c['dpad']), Roughness=0.45)
        elif key == 'ab':
            b.set(Base_Color=srgb(c['ab']), Roughness=0.16, IOR=1.53, Coat_Weight=0.35, Coat_Roughness=0.05)
        elif key == 'ss':
            b.set(Base_Color=srgb(c['ss']), Roughness=0.62)
        elif key == 'rubber':
            b.set(Base_Color=srgb('#77757c'), Roughness=0.62)
        elif key == 'lens':
            self._lens(b)
        elif key == 'clear':
            b.set(Base_Color=srgb('#f4f5f7'), Roughness=0.35, Emission_Color=srgb('#f6f8ff'))
            self.led_value = b.node('ShaderNodeValue')
            self.led_value.outputs[0].default_value = 0.0
            up = b.facing(2, 1, 0.8)
            b.link(b.math('MULTIPLY', b.math('ADD', b.math('MULTIPLY', up, 0.85), 0.15), self.led_value.outputs[0]), b.p.inputs['Emission Strength'])
        elif key == 'metal':
            b.set(Base_Color=srgb('#c9ccd1'), Metallic=1.0, Roughness=0.28)
        elif key == 'screw':
            b.set(Base_Color=srgb('#26272a'), Metallic=0.85, Roughness=0.34)
        elif key == 'battery':
            b.set(Base_Color=srgb('#b9bec5'), Metallic=0.9, Roughness=0.36)
        elif key == 'copper':
            b.set(Base_Color=srgb('#c9753c'), Metallic=1.0, Roughness=0.3)
        elif key == 'brass':
            b.set(Base_Color=srgb('#c9a04e'), Metallic=1.0, Roughness=0.3)
        elif key == 'ferrite':
            b.set(Base_Color=srgb('#2b2622'), Roughness=0.6)
        elif key == 'foam':
            b.set(Base_Color=srgb('#232427'), Roughness=0.95)
        elif key == 'speaker':
            b.set(Base_Color=srgb('#26282b'), Roughness=0.5)
        elif key == 'plug':
            b.set(Base_Color=srgb('#ece5d3'), Roughness=0.5)
        elif key == 'filament':
            b.set(Base_Color=srgb('#f1d9a2'), Roughness=0.5, Emission_Color=srgb('#ffe2b0'))
            self.fil_value = b.node('ShaderNodeValue')
            self.fil_value.outputs[0].default_value = 0.0
            b.link(self.fil_value.outputs[0], b.p.inputs['Emission Strength'])
        else:
            b.set(Base_Color=srgb('#1a1b1d'), Roughness=0.5)
        return b.m

    def _lens(self, b):
        """Cover glass: printed black border, clear window; the reflection stays on both."""
        k = 'lens-pebble-cut' if self.style == 'pebble' else 'lens-classic-cut'
        t = b.planar(self.art(k), self._box(k))
        b.set(Base_Color=srgb('#08080a'), Roughness=0.06, IOR=1.52)
        tr = b.node('ShaderNodeBsdfTransparent')
        tr.inputs[0].default_value = (0.97, 0.97, 0.975, 1)
        gl = b.node('ShaderNodeBsdfAnisotropic')
        gl.inputs['Roughness'].default_value = 0.03
        fr = b.node('ShaderNodeFresnel')
        fr.inputs[0].default_value = 1.35                       # coated glass
        clear = b.node('ShaderNodeMixShader')
        # the ray is not bent, so the exit face must not reflect: beyond 48 degrees it would turn opaque
        back = b.node('ShaderNodeNewGeometry').outputs['Backfacing']
        b.link(b.math('MULTIPLY', fr.outputs[0], b.math('SUBTRACT', 1.0, back)), clear.inputs[0])
        b.link(tr.outputs[0], clear.inputs[1])
        b.link(gl.outputs[0], clear.inputs[2])
        m = b.node('ShaderNodeMixShader')
        b.link(t.outputs['Alpha'], m.inputs[0])
        b.link(clear.outputs[0], m.inputs[1])
        b.link(b.p.outputs[0], m.inputs[2])
        b.link(m.outputs[0], b.out.inputs['Surface'])

    # ---- board
    def _board(self, detail):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(self.assets, 'board', f'board-{self.rev}.glb'))
        new = [o for o in bpy.data.objects if o not in before]
        back = Matrix.Rotation(-math.pi / 2, 4, 'X')            # the importer turned Y-up into Z-up; undo it
        top = self.parts['board']
        mats = {o: o.matrix_world.copy() for o in new}
        for o in new:
            for c in list(o.users_collection):
                c.objects.unlink(o)
            if o.type != 'MESH' or o.name.startswith(('part-glass', 'screen')):
                continue
            self.col.objects.link(o)
        for o in new:
            if o.type == 'MESH' and not o.name.startswith(('part-glass', 'screen')):
                o.parent = top
                o.matrix_parent_inverse = Matrix.Identity(4)
                o.matrix_local = back @ mats[o]
                self.objects['board:' + o.name] = o
                if detail and o.name.startswith('part-') and len(o.data.vertices) < 6000:
                    w = o.modifiers.new('edge', 'BEVEL')
                    w.width, w.segments, w.limit_method = 0.045, 2, 'ANGLE'
                    w.angle_limit = math.radians(50)
        for o in new:
            if o.type != 'MESH' or o.name.startswith(('part-glass', 'screen')):
                bpy.data.objects.remove(o)
        for m in {s.material for k, o in self.objects.items() if k.startswith('board:') for s in o.material_slots if s.material}:
            self._board_material(m)
        for face, sign in (('top', 1), ('bottom', -1)):
            o = self.objects.get('board:pcb-' + face)
            if o:
                o.data.materials.clear()
                o.data.materials.append(self._pcb(face, sign))

    def _board_material(self, m):
        p = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
        if not p or not m.name.startswith('m-'):
            return
        hexa = '#' + m.name[2:8]
        p.inputs['Base Color'].default_value = srgb(hexa)
        rough = {'#cfd3d8': 0.26, '#1c1c1e': 0.42, '#17181a': 0.38, '#a88a64': 0.55, '#e4e1da': 0.45}.get(hexa)
        if rough:
            p.inputs['Roughness'].default_value = rough
        if '-t0.90' in m.name:
            p.inputs['Metallic'].default_value = 1.0
        p.inputs['Alpha'].default_value = 1.0

    def _pcb(self, face, sign):
        """Black solder mask with gold lands; colours of the drawing select the finish."""
        b = Mat(f'pcb-{face}')
        t = b.planar(self.art('pcb-' + face), (0, 0, self.W, self.H), extension='EXTEND')
        s = b.node('ShaderNodeSeparateColor')
        b.link(t.outputs['Color'], s.inputs[0])
        gold = b.math('MULTIPLY', b.math('SUBTRACT', b.math('SUBTRACT', s.outputs[0], s.outputs[2]), 0.12), 6.0, clamp=True)
        light = b.math('GREATER_THAN', s.outputs[2], 0.45)
        base = b.mix(gold, t.outputs['Color'], srgb('#e2b35a'))
        b.link(base, b.p.inputs['Base Color'])
        b.link(gold, b.p.inputs['Metallic'])
        rough = b.math('ADD', b.math('MULTIPLY', gold, -0.06), b.math('ADD', 0.33, b.math('MULTIPLY', light, 0.25)))
        b.link(rough, b.p.inputs['Roughness'])
        bump = b.node('ShaderNodeBump')
        bump.inputs['Strength'].default_value = 0.35
        bump.inputs['Distance'].default_value = 0.03
        b.link(s.outputs[0], bump.inputs['Height'])
        b.link(bump.outputs[0], b.p.inputs['Normal'])
        return b.m

    # ---- display
    def _screen(self):
        x, y = self.D['data']['lit']
        w, h = 32.35, 17.39                                     # lit area of the module
        z = 2.10 + 0.02
        m = bpy.data.meshes.new('display')
        m.from_pydata([(x - w / 2, y - h / 2, z), (x + w / 2, y - h / 2, z), (x + w / 2, y + h / 2, z), (x - w / 2, y + h / 2, z)], [], [(0, 1, 2, 3)])
        u = m.uv_layers.new(name='UVMap')
        for i, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            u.data[i].uv = q
        o = bpy.data.objects.new('display', m)
        self.col.objects.link(o)
        o.parent = self.parts['board']
        self.objects['display'] = o
        b = Mat('display')
        b.set(Base_Color=(0.002, 0.002, 0.003, 1), Roughness=0.35)
        self.screen_tex = b.node('ShaderNodeTexImage', interpolation='Cubic', extension='EXTEND')
        uv = b.node('ShaderNodeTexCoord')
        b.link(uv.outputs['UV'], self.screen_tex.inputs[0])
        b.link(self.screen_tex.outputs['Color'], b.p.inputs['Emission Color'])
        self.screen_value = b.node('ShaderNodeValue')
        self.screen_value.outputs[0].default_value = 0.0
        b.link(self.screen_value.outputs[0], b.p.inputs['Emission Strength'])
        m.materials.append(b.m)
        self.screen_mat = b
        # the module itself: dark glass over the whole panel
        l, r, lo, hi = self.D['data']['lcd']
        g = bpy.data.meshes.new('module')
        g.from_pydata([(l + .3, lo + .3, z - 0.01), (r - .3, lo + .3, z - 0.01), (r - .3, hi - .3, z - 0.01), (l + .3, hi - .3, z - 0.01)], [], [(0, 1, 2, 3)])
        q = bpy.data.objects.new('module', g)
        self.col.objects.link(q)
        q.parent = self.parts['board']
        k = Mat('module')
        k.set(Base_Color=srgb('#050607'), Roughness=0.08)
        g.materials.append(k.m)
        self.objects['module'] = q

    def screen(self, path, strength=1.6, sequence=None):
        """Picture on the display (320 x 172 or a multiple). sequence = (first frame, count, offset) for frames %04d."""
        if path is None:
            self.screen_value.outputs[0].default_value = 0.0
            return
        img = bpy.data.images.load(os.path.abspath(path), check_existing=True)
        img.colorspace_settings.name = 'sRGB'
        self.screen_tex.image = img
        if sequence:
            img.source = 'SEQUENCE'
            iu = self.screen_tex.image_user
            iu.frame_start, iu.frame_duration, iu.frame_offset = sequence[0], sequence[1], sequence[2] if len(sequence) > 2 else 0
            iu.use_auto_refresh = True
            iu.use_cyclic = False
        self.screen_value.outputs[0].default_value = strength

    # ---- controls, all of them can be keyed
    @staticmethod
    def _key(sock, value, frame):
        sock.default_value = value
        if frame is not None:
            sock.keyframe_insert('default_value', frame=frame)

    def lights(self, v, frame=None):
        self._key(self.led_value.outputs[0], v, frame)

    def glow(self, v, frame=None):
        self._key(self.glow_value.outputs[0], v, frame)
        if hasattr(self, 'fil_value'):
            self._key(self.fil_value.outputs[0], v, frame)

    def brightness(self, v, frame=None):
        self._key(self.screen_value.outputs[0], v, frame)

    def explode(self, t, frame=None, k=1.0, only=None):
        """0 assembled, 1 fully apart, along the directions used by the assembly viewer."""
        for p in self.D['parts']:
            if only and p['id'] not in only:
                continue
            e = self.parts[p['id']]
            e.location = Vector(p['explode']) * t * k
            if frame is not None:
                e.keyframe_insert('location', frame=frame)

    def press(self, key, t, frame=None):
        """Key travel: A, B in Z; UP, DOWN, LEFT, RIGHT tilt the cross about its centre."""
        d = self.D['data']['keys']
        if key in ('A', 'B'):
            e = self.parts['cap-' + key.lower()]
            e.location.z = -TRAVEL * t
            if frame is not None:
                e.keyframe_insert('location', frame=frame)
            return
        e = self.parts['dpad']
        ax = {'UP': (1, 0), 'DOWN': (-1, 0), 'LEFT': (0, 1), 'RIGHT': (0, -1)}[key]
        c = Vector((*d['DPAD'], 1.8))
        a = math.radians(3.0) * t
        R = Matrix.Rotation(-a * ax[0], 4, 'X') @ Matrix.Rotation(-a * ax[1], 4, 'Y')
        m = Matrix.Translation(c + Vector((0, 0, -0.18 * t))) @ R @ Matrix.Translation(-c)
        e.rotation_mode = 'XYZ'
        e.location, e.rotation_euler = m.to_translation(), m.to_euler('XYZ')
        if frame is not None:
            e.keyframe_insert('location', frame=frame)
            e.keyframe_insert('rotation_euler', frame=frame)

    def show(self, names, visible=True):
        for n in names:
            for k, o in self.objects.items():
                if k == n or k.startswith(n + ':'):
                    o.hide_render = not visible


def build(assets, scheme='warm', symbol='cross', **k):
    return Card(assets, scheme, symbol, **k)
