"""The film "Life Cards": printed cards in a row on a table, one day of light, and the ANet Card as the last of the row.

    <blender>/5.2/python/bin/python3.13 cardfilm.py faces --faces DIR --lang zh --out DIR         pictures of the cards, frame by frame
    blender -b --factory-startup -P cardfilm.py -- --assets DIR --faces DIR --lang zh --ratio 16x9 --out DIR \
        [--spec cardfilm.json] [--cut full] [--frames 0-900] [--step 1] [--size 1080] [--spp 64] [--gpu N]

The film is written in cardfilm.json: for every language the stations (which card, when the camera arrives, when it leaves)
and a short table for the light. Everything that moves is a function of time in this file, and every frame is keyed, so that a
frame looks the same whether the whole film or only that frame is rendered. One unit is 10 mm; the cards measure 60 x 71.6 mm.

  camera   begins close to one figure of the first picture (`open`: x, y in units from the middle of the card, nearness), draws back,
           glides from card to card (one smooth curve of five parts), drifts and comes 3 % closer while it rests
  light    belongs to the place in the row: morning at the first card, evening at the last. The bars of a window and the
           leaves in front of it are carried along with the sun, so that their shadows stay near the row and wander slowly
  faces    228 x 272 pixels each, drawn by page/maker/maker.js and moved by pixel/memories.py at eight pictures a second
"""
import argparse
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', 'pixel')]
FPS, CELL = 24, 3                                                             # film frames per picture of a face
W, H, CUT, THICK = 6.0, 6.0 * 272 / 228, 6.0 * 18 / 228, .055
PITCH = 10.6
PLACE = [(.06, -1.3), (-.12, .9), (.09, .35), (-.05, -.8), (.11, 1.2), (-.09, -.5), (.02, .6), (.05, -.7)]    # y and turn of each card


def soft(k):
    k = min(1.0, max(0.0, k))
    return k * k * k * (k * (k * 6 - 15) + 10)


def mix(a, b, k):
    return tuple(x + (y - x) * k for x, y in zip(a, b)) if isinstance(a, (list, tuple)) else a + (b - a) * k


def table(keys, p):
    """Value at p in [[p, value], ...], eased between the keys."""
    if p <= keys[0][0]:
        return keys[0][1]
    for (a, u), (b, v) in zip(keys, keys[1:]):
        if p <= b:
            return mix(u, v, soft((p - a) / (b - a)))
    return keys[-1][1]


class Cut:
    def __init__(self, spec, lang, cut):
        self.s = spec['cuts'][cut][lang]
        self.day = spec['day']
        self.lang, self.seconds, self.stations = lang, self.s['seconds'], self.s['stations']
        self.frames = int(round(self.seconds * FPS))
        self.place = [spec['light_of'][str(len(self.stations))][i] if str(len(self.stations)) in spec.get('light_of', {}) else i for i in range(len(self.stations))]

    def at(self, t):
        """Place of the camera in the row, 0 .. n-1, with a slow drift while it rests."""
        S, p = self.stations, 0.0
        for a, b in zip(S, S[1:]):
            p += soft((t - a['leave']) / (b['arrive'] - a['leave']))
        i = min(len(S) - 1, int(p + .5))
        rest = S[i]
        mid = (rest['arrive'] + min(rest['leave'], self.seconds)) / 2
        return p, max(-1.0, min(1.0, (t - mid) / 3.2)) * .010                # drift in units of one pitch

    def close(self, t):
        """0 while the camera travels, 1 in the middle of a rest: used for the small approach."""
        out = 0.0
        for s in self.stations:
            a, b = s['arrive'] - .5, min(s['leave'], self.seconds + 3) + .5
            if a < t < b:
                out = max(out, soft((t - a) / 1.6) * soft((b - t) / .9))
        return out

    def travel(self, t):
        p = self.at(t)[0]
        return math.sin(math.pi * (p - math.floor(p))) ** 2

    def light(self, t):
        p = self.at(t)[0]
        i = min(len(self.place) - 2, int(p))
        q = self.place[i] + (self.place[i + 1] - self.place[i]) * (p - i)
        return {k: table(v, q) for k, v in self.day.items()}, q


# ---- faces: made outside Blender -------------------------------------------------------------------------------------------
def faces(a):
    import OpenImageIO as oiio
    import numpy as np
    import memories
    spec = json.load(open(a.spec))
    for cut in a.cut.split(','):
        c = Cut(spec, a.lang, cut)
        for i, s in enumerate(c.stations):
            if s['card'] == 'device':
                continue
            b = oiio.ImageBuf(os.path.join(a.faces, f'{a.lang}-{s["card"]}.png'))
            face = b.get_pixels(oiio.UINT8)
            d = os.path.join(a.out, f'{a.lang}-{cut}-{i}')
            os.makedirs(d, exist_ok=True)
            t0, t1 = (c.stations[i - 1]['leave'] if i else 0) - .3, (c.stations[i + 1]['arrive'] + .3 if i + 1 < len(c.stations) else c.seconds)
            last = None
            for f in range(c.frames):
                t = min(max(f / FPS, t0), t1)
                k = int(t * FPS / CELL + 1e-6)
                cell = os.path.join(d, f'cell-{k:04d}.png')
                if k != last and not os.path.exists(cell):
                    x = face.copy()
                    x[22:150, 12:216, :3] = memories.frame(s['card'], k * CELL / FPS)
                    o = oiio.ImageBuf(oiio.ImageSpec(x.shape[1], x.shape[0], x.shape[2], 'uint8'))
                    o.set_pixels(oiio.ROI(), np.ascontiguousarray(x))
                    o.write(cell)
                last = k
                n = os.path.join(d, f'{f + 1:04d}.png')
                if os.path.lexists(n):
                    os.unlink(n)
                os.symlink(os.path.basename(cell), n)
            print('FACE', d, len([q for q in os.listdir(d) if q.startswith('cell')]), 'pictures', flush=True)
        z = c.stations[-1]
        if z['card'] == 'device' and a.assets:                              # the recording page counts from the moment the display wakes
            d, src = os.path.join(a.assets, 'ui', f'cards-{a.lang}-{cut}'), z['screen'].replace('{lang}', a.lang)
            os.makedirs(d, exist_ok=True)
            on, many = z['arrive'] + z.get('wake', .1), len(os.listdir(os.path.join(a.assets, 'ui', src)))
            for f in range(c.frames):
                n = os.path.join(d, f'{f + 1:04d}.png')
                if os.path.lexists(n):
                    os.unlink(n)
                os.symlink(os.path.join('..', src, f'{min(many - 1, max(0, int((f / FPS - on) * 6))):04d}.png'), n)


# ---- the scene ---------------------------------------------------------------------------------------------------------------
def build(a, c):
    import bpy
    from mathutils import Matrix, Vector
    import product
    import studio as st
    sc = bpy.context.scene
    tex = os.path.join(a.assets, 'cc0', 'tex')
    st.plane('table', 600, mat=st.textured('table', tex, 'american_walnut_veneer', scale=.03, tint='#c08a5e', bump=.8))

    def paper(name, seq=None):
        m = st.material(name, '#e9e6df', rough=.55)
        t, p = m.node_tree, m.node_tree.nodes['Principled BSDF']
        co, bump = t.nodes.new('ShaderNodeTexCoord'), None
        for scale, k in ((58, .16), (15, .07)):
            n = t.nodes.new('ShaderNodeTexNoise')
            n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, 5
            t.links.new(co.outputs['Object'], n.inputs['Vector'])
            b = t.nodes.new('ShaderNodeBump')
            b.inputs['Strength'].default_value, b.inputs['Distance'].default_value = k, .02
            t.links.new(n.outputs[0], b.inputs['Height'])
            if bump:
                t.links.new(bump.outputs[0], b.inputs['Normal'])
            bump = b
        t.links.new(bump.outputs[0], p.inputs['Normal'])
        if seq:
            i = t.nodes.new('ShaderNodeTexImage')
            i.interpolation, i.extension = 'Closest', 'EXTEND'
            i.image = bpy.data.images.load(os.path.join(seq, '0001.png'))
            i.image.source = 'SEQUENCE'
            i.image.colorspace_settings.name = 'sRGB'
            u = i.image_user
            u.frame_start, u.frame_duration, u.frame_offset, u.use_auto_refresh, u.use_cyclic = 1, c.frames, 0, True, False
            t.links.new(co.outputs['UV'], i.inputs[0])
            t.links.new(i.outputs[0], p.inputs['Base Color'])
        return m
    edge, pencils = paper('edge'), []
    device = None
    for i, s in enumerate(c.stations):
        y, turn = PLACE[i % len(PLACE)]
        if s['card'] == 'device':
            device = product.build(a.assets, s.get('scheme', 'warm'), 'cross')
            st.lying(device, yaw=-turn * 2.2, z=.56, x=i * PITCH + 1.2, y=y)
            continue
        w, h, k = W / 2, H / 2, CUT
        P = [(-w, -h), (w, -h), (w, h), (-w + k, h), (-w, h - k)]
        n = len(P)
        me = bpy.data.meshes.new(f'card{i}')
        me.from_pydata([(x, z, 0) for x, z in P] + [(x, z, THICK) for x, z in P], [],
                       [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(j, (j + 1) % n, (j + 1) % n + n, j + n) for j in range(n)])
        me.materials.append(paper(f'face{i}', os.path.join(a.faces, f'{c.lang}-{a.cut}-{i}')))
        me.materials.append(edge)
        uv = me.uv_layers.new(name='UVMap')
        for f in me.polygons:
            f.material_index = 0 if f.index == 1 else 1
            for l in f.loop_indices:
                v = me.vertices[me.loops[l].vertex_index].co
                uv.data[l].uv = (v.x / W + .5, v.y / H + .5)
        o = bpy.data.objects.new(f'card{i}', me)
        sc.collection.objects.link(o)
        o.location, o.rotation_euler = (i * PITCH, y, .004), (0, 0, math.radians(turn))
    n = len(c.stations)
    # a pencil between two cards, and a cup beyond the row: the size of the cards can be read from them
    green, wood, lead, brass = (st.material('paint', '#8c2f2a', rough=.30), st.material('cedar', '#d8b184', rough=.7), st.material('lead', '#2b2b2e', rough=.4), st.material('ferrule', '#c8a45a', rough=.3, metal=1.0))

    def rod(name, r0, r1, length, at, mat, sides=6):
        bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r0, radius2=r1, depth=length, location=at, rotation=(math.radians(-90), 0, 0))
        o = bpy.context.object
        o.name = name
        o.data.materials.append(mat)
        return o
    px = PITCH * (min(2, n - 2) + .5)
    pen = bpy.data.objects.new('pencil', None)
    sc.collection.objects.link(pen)
    for part in (rod('pencil', .35, .35, 4.6, (0, 0, .33), green), rod('ferrule', .36, .36, 1.0, (0, -2.8, .33), brass, 32), rod('rubber', .33, .33, .6, (0, -3.55, .33), st.material('rubber', '#c98f86', rough=.9), 32),
                 rod('cedar', .345, .09, 1.7, (0, 3.15, .33), wood, 24), rod('lead', .09, .015, .34, (0, 4.17, .33), lead, 16)):
        part.parent = pen
    pen.location, pen.rotation_euler = (px, -.5, 0), (0, 0, math.radians(-13))
    return st, sc, device


def light_rig(st, sc, c):
    import bpy
    g = random.Random(4)
    dark = st.material('gobo', '#000000', rough=1)
    holder = bpy.data.objects.new('window', None)
    leaves = bpy.data.objects.new('leaves', None)
    for o in (holder, leaves):
        sc.collection.objects.link(o)
    leaves.parent = holder
    length = len(c.stations) * PITCH
    bars = []

    def bar(name, size, at, parent):
        o = st.plane(name, 1.0, mat=dark)
        o.scale, o.location, o.parent, o.visible_camera = (size[0], size[1], 1), (at[0], at[1], 0), parent, False
        return o
    for i in range(-2, int(length / 21) + 3):
        bars.append(bar(f'bar{i}', (1.5, 70), (i * 21 + 4.5, 0), holder))
    bar('rail', (length * 3, 1.3), (length / 2, 6.9), holder)
    for i in range(150):
        o = bar(f'leaf{i}', (g.uniform(.5, 1.5), g.uniform(.25, .6)), (g.choice([g.gauss(14, 5), g.gauss(45, 6)]), g.gauss(-2.0, 4.6)), leaves)
        o.rotation_euler = (g.uniform(-.7, .7), g.uniform(-.7, .7), g.uniform(0, 6.3))
    s = bpy.data.lights.new('sun', 'SUN')
    s.angle = math.radians(1.0)
    sun = bpy.data.objects.new('sun', s)
    sc.collection.objects.link(sun)
    sun.rotation_mode = 'QUATERNION'
    k = bpy.data.lights.new('lamp', 'AREA')
    k.shape, k.size = 'DISK', 7.0
    lamp = bpy.data.objects.new('lamp', k)
    sc.collection.objects.link(lamp)
    st.world(color='#ffffff', strength=.5)
    return dict(holder=holder, leaves=leaves, bars=bars, sun=sun, lamp=lamp)


def key_all(a, c, st, sc, R, device, first, last):
    """Keys on every frame; a day passes while the camera goes along the row."""
    from mathutils import Vector
    import bpy
    rig = st.Rig(70)
    w = sc.world.node_tree.nodes
    bg = next(x for x in w if x.type == 'BACKGROUND')
    tall = a.ratio == '9x16'
    dim = max(1, last - first)
    end = len(c.stations) - 1
    for f in range(max(0, first - 1), last + 2):
        t, n = f / FPS, f + 1
        p, drift = c.at(t)
        L, q = c.light(t)
        x = (p + drift) * PITCH
        at_end = soft((p - end + 1) / 1) if c.stations[-1]['card'] == 'device' else 0
        x += at_end * 1.2
        # camera: 18 degrees from the vertical, further away while it travels, closer while it rests
        high = c.travel(t)
        near = c.close(t)
        rest = (24.6 if tall else 32.5)
        rest = rest + ((38 if tall else 36) - rest) * at_end
        dist = rest * (1 + .055 * high - .030 * near)
        el = (77 if tall else 73) - 16 * at_end * (.6 if tall else 1)
        o = c.s['open']                                                        # it begins inside the first picture, close to one figure
        ox, oy, ok = o['tall' if tall else 'wide']
        start = 1 - soft(min(1.0, t / o['until']) ** o['late'])
        dist *= 1 - ok * start
        x += ox * start
        aim = Vector((x, oy * start + mix(-.55 if tall else -.12, -1.0 if tall else -.75, at_end) * (1 - start), .1 + .3 * at_end))
        rig.place(mix(0, 7, at_end) + 1.2 * math.sin(t * .13 + .5), el, dist, aim, fstop=.075 * (1 + (2 if tall else 9) * start), focus=(aim.x, aim.y, .1 + .5 * at_end), frame=n)
        # light
        az, up = math.radians(L['sun'][0]), math.radians(L['sun'][1])
        d = Vector((math.cos(az) * math.cos(up), math.sin(az) * math.cos(up), math.sin(up)))
        far = 60.0
        R['holder'].location = d * far + Vector((L['slide'] + .25 * t, 0, 0))
        R['holder'].keyframe_insert('location', frame=n)
        R['leaves'].location = (.35 * math.sin(t * .9) + .18 * math.sin(t * 2.3 + 1), .22 * math.sin(t * 1.25 + 2), 0)
        R['leaves'].keyframe_insert('location', frame=n)
        R['leaves'].rotation_euler[2] = .012 * math.sin(t * 1.05 + .7)
        R['leaves'].keyframe_insert('rotation_euler', frame=n)
        for b in R['bars']:
            b.rotation_euler[2] = math.radians(L['lean'])
            b.keyframe_insert('rotation_euler', frame=n)
        s = R['sun']
        s.rotation_quaternion = (-d).to_track_quat('-Z', 'Y')
        s.keyframe_insert('rotation_quaternion', frame=n)
        s.data.energy, s.data.color = L['sun'][2], L['warm']
        s.data.keyframe_insert('energy', frame=n)
        s.data.keyframe_insert('color', frame=n)
        lx = (end - 1) * PITCH
        o = R['lamp']
        o.location = (lx - 2, 17, 27)                                     # the display must not mirror it
        st.aim(o, (lx + 6, 0, 0))
        o.data.energy, o.data.color = 2600 * L['lamp'], (1.0, .63, .33)
        o.data.keyframe_insert('energy', frame=n)
        bg.inputs[0].default_value = tuple(L['sky'][:3]) + (1,)
        bg.inputs[1].default_value = L['sky'][3]
        bg.inputs[0].keyframe_insert('default_value', frame=n)
        bg.inputs[1].keyframe_insert('default_value', frame=n)
        if device:
            on = c.stations[-1]['arrive'] + c.stations[-1].get('wake', .1)
            device.brightness(1.5 * soft((t - on) / .35), frame=n)
            device.lights(.45 * soft((t - on - .15) / .3), frame=n)
    for act in bpy.data.actions:                                          # straight lines between the keys: nothing overshoots
        for layer in getattr(act, 'layers', []):
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for cu in bag.fcurves:
                        for k in cu.keyframe_points:
                            k.interpolation = 'LINEAR'
    return dim


def render(a):
    import time
    import bpy
    import studio as st
    spec = json.load(open(a.spec))
    c = Cut(spec, a.lang, a.cut)
    sc = st.reset(FPS)
    dev = st.device('AUTO', a.gpu)
    st.quality(a.spp, a.size, a.ratio, preview=a.spp < 24, noise=.015, blur=not a.noblur, exposure=.12)
    size = {'16x9': (1920, 1080), '9x16': (1080, 1920)}[a.ratio]
    sc.render.resolution_x, sc.render.resolution_y = [int(round(v * a.size / 1080 / 2) * 2) for v in size]
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.render.motion_blur_shutter = .5
    st, sc, device = build(a, c)
    if device and c.stations[-1].get('screen'):
        device.screen(os.path.join(a.assets, 'ui', f'cards-{a.lang}-{a.cut}', '0001.png'), 0.0, sequence=(1, c.frames, 0))
    R = light_rig(st, sc, c)
    first, last = 0, c.frames - 1
    if a.frames:
        x, _, y = a.frames.partition('-')
        first, last = int(x), int(y or x)
    t0 = time.time()
    key_all(a, c, st, sc, R, device, first, last)
    print('KEYS', f'{time.time() - t0:.1f}s', dev, flush=True)
    sc.frame_start, sc.frame_end, sc.frame_step = first + 1, last + 1, a.step
    os.makedirs(a.out, exist_ok=True)
    sc.render.filepath = os.path.join(a.out, '####')
    sc.render.use_overwrite = False
    sc.render.image_settings.compression = 15
    t0 = time.time()
    bpy.ops.render.render(animation=True)
    n = len(range(first, last + 1, a.step))
    print('DONE', a.cut, a.lang, a.ratio, f'{n} frames {time.time() - t0:.0f}s, {(time.time() - t0) / max(1, n):.2f}s/frame', flush=True)


def main():
    v = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser()
    p.add_argument('what', nargs='?', default='render')
    p.add_argument('--assets')
    p.add_argument('--faces', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--spec', default=os.path.join(HERE, 'cardfilm.json'))
    p.add_argument('--cut', default='full')
    p.add_argument('--lang', default='zh')
    p.add_argument('--ratio', default='16x9')
    p.add_argument('--frames', default=None)
    p.add_argument('--step', type=int, default=1)
    p.add_argument('--size', type=int, default=1080)
    p.add_argument('--spp', type=int, default=64)
    p.add_argument('--noblur', action='store_true')
    p.add_argument('--gpu', type=int, default=None)
    a = p.parse_args(v)
    faces(a) if a.what == 'faces' else render(a)


main()
