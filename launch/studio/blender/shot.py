"""Render one camera of the campaign as separate layers in scene-linear light.

    blender -b --factory-startup -P shot.py -- --assets DIR --out DIR --shots shots.json --only c3-16x9 \
        [--mode test|ref|layers] [--scale 1.0] [--spp 64] [--gpu N]

Modes
  test     small picture for framing (about 480 px)
  ref      the whole picture with table and props, as PNG: the reference that the image model builds the scene around
  layers   OpenEXR half float, only the part of the picture that holds the card:
             base    the card under the lights of the set, display and lights off (RGBA, premultiplied)
             led     only the six lights, at strength 1
             scr     only the display, showing white at strength 1: the area, the glass above it and its light on the case
             shade   the shadow of the card on the table (alpha)
             press-<KEY>-<n>  the card with a key at n/4 of its travel, cropped to that key
           and <shot>.json: size, crop, the corners of the lit area, lights, keys and the outline in picture coordinates

The film tool adds the layers (light is additive), shows any picture on the display and applies the same view transform
as Blender. So one camera needs one render, however long the shot is and however many languages it has.

A shot in the JSON file:
  {"set": "table-day", "pose": "lean", "lean": 21, "yaw": -16, "az": 4, "el": 13, "lens": 58, "fill": 0.34,
   "shift": [0.17, -0.12], "ratio": "16x9", "support": {"kind": "recorder", "x": 6}, "things": [...], "deep": 60,
   "scheme": "warm", "fstop": 4, "press": ["A"]}
Instead of the framing (az, el, lens, fill, shift) a solved camera can be given: "camera": "file.json" from pose.py.
"""
import argparse
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
import product  # noqa: E402
import studio as st  # noqa: E402

RATIO = {'16x9': (1920, 1080), '9x16': (1080, 1920), '1x1': (1080, 1080), '3x4': (1080, 1440), '4x5': (1080, 1350), '21x9': (2520, 1080), '3x2': (1620, 1080), '2x3': (1080, 1620)}
KEYS = {'UP': (15.375, 23.2), 'DOWN': (15.375, 11.8), 'LEFT': (9.7, 17.513), 'RIGHT': (21.1, 17.513), 'A': (77.27, 16.838), 'B': (65.239, 10.177), 'SELECT': (43.762, 5.993), 'START': (51.738, 5.993)}
LIT = ((48.375 - 16.175, 32.25 + 8.695), (48.375 + 16.175, 32.25 + 8.695), (48.375 + 16.175, 32.25 - 8.695), (48.375 - 16.175, 32.25 - 8.695))
LEDS = ((39.75, 18.145), (43.75, 18.145), (47.75, 18.145), (51.75, 18.145), (55.75, 18.145), (78.5, 44.0))


def args():
    p = argparse.ArgumentParser()
    p.add_argument('--assets', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--shots', required=True)
    p.add_argument('--only', required=True)
    p.add_argument('--mode', default='test')
    p.add_argument('--scale', type=float, default=1.0)
    p.add_argument('--spp', type=int, default=64)
    p.add_argument('--gpu', type=int, default=None)
    p.add_argument('--device', default='AUTO')
    p.add_argument('--screen', default=None)
    p.add_argument('--layers', default='')
    return p.parse_args(sys.argv[sys.argv.index('--') + 1:])


def rounded_box(name, size, loc, rot=0.0, r=.35, mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=(0, 0, math.radians(rot)))
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True, location=False, rotation=False)
    b = o.modifiers.new('round', 'BEVEL')
    b.width, b.segments = r, 5
    bpy.ops.object.shade_smooth()
    if mat:
        o.data.materials.append(mat)
    return o


def ball(name, r, loc, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=loc)
    o = bpy.context.object
    o.name, o.scale = name, r
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    return o


def cylinder(name, r, h, loc, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=r, depth=h, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    b = o.modifiers.new('round', 'BEVEL')
    b.width, b.segments, b.limit_method = min(.12, r * .1), 3, 'ANGLE'
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    return o


def props(card, s):
    """Life-size stand-ins (centimetres). They fix the scale of the scene, give the right shadow and support the card;
    the image model draws the real thing in their place.
    support   what the card leans on: {"kind": "recorder"|"jar"|"books", "x": shift along its front, "yaw": extra turn}
    things    [{"kind": "cassette"|"glass"|"person"|"sleeper"|"plate"|"box"|"cylinder", "at": [x, y], ...}] measured on the table
              from the point below the card; y runs away from the camera"""
    out = []
    M = lambda n, c, **k: st.material(n, c, **k)  # noqa: E731
    yaw = s.get('yaw', 0)
    top = card.root.matrix_world @ Vector((0, 2.6, -.72))                 # the upper rear edge touches here
    q = s.get('support')
    if q:
        turn = yaw + q.get('yaw', 0)
        R = Matrix.Rotation(math.radians(turn), 3, 'Z')
        at = lambda x, y, z: tuple(Vector((top.x, top.y, 0)) + R @ Vector((x, y, 0)) + Vector((0, 0, z)))  # noqa: E731
        if q['kind'] == 'recorder':                                       # portable recorder of the eighties: 255 x 150 x 60 mm
            w, d, h, x = 25.5, 15.0, 6.0, q.get('x', 6)
            out.append(rounded_box('recorder', (w, d, h), at(x, d / 2 + .10, h / 2), turn, .45, M('recorder', '#161618', rough=.42)))
            for i in range(6):                                            # piano keys along the front edge
                out.append(rounded_box(f'key{i}', (2.0, 1.9, .9), at(x + 1.0 + i * 2.1, 1.35, h + .30), turn, .12, M('keys', '#26262a', rough=.35)))
            out.append(rounded_box('window', (10.6, 6.6, .5), at(x + 6.2, 7.6, h + .05), turn, .2, M('window', '#4a4d52', rough=.15)))
            out.append(rounded_box('speaker', (9.6, 10.6, .3), at(x - 6.4, 8.0, h + .05), turn, .2, M('speaker', '#2c2c30', rough=.8)))
        elif q['kind'] == 'jar':
            r, h = q.get('size', (6.5, 17))
            out.append(cylinder('jar', r, h, (top.x + q.get('x', 0), top.y + r + .06, h / 2), M('jar', '#d9d6cc', rough=.25)))
        elif q['kind'] == 'box':
            w, d, h = q['size']
            out.append(rounded_box('support', (w, d, h), at(q.get('x', 3), d / 2 + .10, h / 2), turn, q.get('r', .8), M('support', q.get('color', '#8d8478'), rough=.8)))
        elif q['kind'] == 'books':                                        # 210 x 148 mm, lying
            z = 0
            for i, (h, c) in enumerate(((2.7, '#5d3a33'), (2.2, '#c8bfa9'), (1.9, '#39434b'))):
                out.append(rounded_box(f'book{i}', (21 - i * .7, 14.8 - i * .5, h), at(q.get('x', 4) + .3 * i, 7.5 + .1, z + h / 2), turn + 3 * i - 2, .08, M(f'book{i}', c, rough=.7)))
                z += h
    grey = lambda: M('figure', '#8f8a84', rough=.8)  # noqa: E731
    for t in s.get('things', ()):
        x, y = t['at']
        z, k = t.get('z', 0), t['kind']
        if k == 'cassette':                                               # 100.4 x 63.8 x 12 mm, lying or leaning beside the card
            if t.get('pose') == 'lean':                                   # at = [distance along the front of the support, 0]
                r = math.radians(t.get('lean', 24))
                turn = yaw + (q or {}).get('yaw', 0)
                F = Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Rotation(math.radians(90) - r, 4, 'X')
                touch = F @ Vector((0, 3.0, -.45))
                R = Matrix.Rotation(math.radians(turn), 4, 'Z')
                P = Vector((top.x, top.y, 0)) + (R @ Vector((x, 0, 0))) - Vector((touch.x, touch.y, 0))
                F = Matrix.Translation((P.x, P.y, 3.19 * math.cos(r) + .45 * math.sin(r))) @ F
            else:
                F = Matrix.Translation((x, y, z + .45)) @ Matrix.Rotation(math.radians(t.get('yaw', 0)), 4, 'Z')
            for n, size, c, col, rough in (('cassette', (10.04, 6.38, .9), (0, 0, 0), '#26262a', .35), ('thick', (7.0, 1.5, 1.2), (0, -2.4, 0), '#2c2c30', .35),
                                           ('label', (8.8, 4.0, .02), (0, .75, .46), '#e5dcc4', .8), ('hub', (3.6, 1.1, .02), (0, .35, .48), '#3a3a3e', .3)):
                o = rounded_box(n, size, c, 0, min(.12, size[2] * .45), M(n, col, rough=rough))
                o.matrix_world = F @ o.matrix_world
                out.append(o)
        elif k == 'glass':
            r, h = t.get('size', (3.1, 9.5))
            out.append(cylinder('glass', r, h, (x, y, z + h / 2), M('tea', t.get('color', '#a4673a'), rough=.2)))
        elif k == 'plate':
            out.append(cylinder('plate', t.get('size', (9, 1.6))[0], t.get('size', (9, 1.6))[1], (x, y, z + .8), M('plate', '#e8e4da', rough=.3)))
        elif k == 'person':                                               # sits behind the table: head 23 cm, shoulders 44 cm, hands on the table
            if t.get('turn'):                                             # a person in profile at the side of the table: only head and upper body
                e = 1 if t['turn'] > 0 else -1
                h = t.get('head', 42)
                out.append(ball('head', (9.6, 7.8, 11.6), (x, y, z + h), grey()))
                out.append(ball('chest', (13, 19, 24), (x + e * 4, y, z + h - 34), M('cloth', '#5a5f5c', rough=.9)))
                out.append(ball('fore', (14, 4.6, 4.2), (x - e * 14, y - 6, z + 4.2), M('cloth', '#5a5f5c', rough=.9)))
                out.append(ball('hand', (6.0, 4.3, 3.0), (x - e * 27, y - 7, z + 4.0), grey()))
                continue
            h = t.get('head', 31)                                         # height of the middle of the head: 46 upright, 31 leaning on the elbows
            f = (46 - h) * 1.1
            out.append(ball('head', (7.8, 9.6, 11.6), (x, y - 2 - f, z + h), grey()))
            out.append(cylinder('neck', 5.4, 12, (x, y + 2 - f * .8, z + h - 12), grey(), (math.radians(-24), 0, 0)))
            out.append(ball('chest', (21, 12, 22), (x, y + 4 - f * .4, z + h - 34), M('cloth', '#5a5f5c', rough=.9)))
            for e in (-1, 1):
                out.append(ball('upper', (5.6, 8, 14), (x + e * 19, y - 2 - f * .5, z + h - 24), M('cloth', '#5a5f5c', rough=.9)))
                out.append(ball('fore', (4.6, 13, 4.2), (x + e * 13, y - 16 - f * .5, z + 4.2), M('cloth', '#5a5f5c', rough=.9)))
                out.append(ball('hand', (4.3, 6.0, 3.0), (x + e * 5.2, y - 27 - f * .5, z + 4.0), grey()))
        elif k == 'sleeper':                                              # lies on the side behind the night table
            out.append(ball('head', (11.5, 9.5, 8.0), (x, y, z + 8), grey()))
            out.append(ball('pillow', (30, 18, 7), (x - 4, y + 6, z - 3), M('linen', '#cfc9bd', rough=.9)))
            out.append(ball('body', (46, 24, 17), (x + 48, y + 8, z + 4), M('cloth', '#3c3f3d', rough=.9)))
        elif k == 'box':
            out.append(rounded_box('box', t['size'], (x, y, z + t['size'][2] / 2), t.get('yaw', 0), t.get('r', .2), M('box' + t.get('color', ''), t.get('color', '#777777'), rough=.7)))
        elif k == 'cylinder':
            out.append(cylinder('cyl', t['size'][0], t['size'][1], (x, y, z + t['size'][1] / 2), M('cyl' + t.get('color', ''), t.get('color', '#777777'), rough=.4)))
    return out


def build_set(name, assets, k, deep=0):
    cc0 = os.path.join(assets, 'cc0')
    tex = os.path.join(cc0, 'tex')
    hdr = lambda n: os.path.join(cc0, 'hdri', n + '.hdr')  # noqa: E731
    table, lights = None, []
    n0 = set(bpy.data.objects)
    if name.startswith('table'):
        wood = {'table-night': 'dark_wood'}.get(name, 'wood_table_worn')
        far = deep if deep else 130                                       # the table ends behind the card, a person sits there
        table = st.plane('table', (260, far + 60), (0, (far - 60) / 2, 0), mat=st.textured('wood', tex, wood, .055, bump=.7))
    if name == 'table-day':
        st.world(hdri=hdr('wooden_lounge'), strength=.32 * k, rotation=200, back='#b8ad9c')
        st.softbox('window', (-34, 4, 20), size=16, size_y=20, power=9000 * k, color='#ffe9cb', spread=120)
        st.softbox('front', (8, -34, 16), size=20, power=900 * k, color='#e8eefc')
    elif name == 'table-back':          # the window behind the card: long shadows towards the camera
        st.world(hdri=hdr('wooden_lounge'), strength=.42 * k, rotation=200, back='#b8ad9c')
        st.softbox('window', (-30, 34, 22), size=18, size_y=20, power=11000 * k, color='#ffe9cb', spread=120)
        st.softbox('front', (4, -34, 20), size=26, power=2100 * k, color='#f2efe8')
    elif name == 'table-dusk':
        st.world(hdri=hdr('comfy_cafe'), strength=.12 * k, rotation=40, back='#1b2230')
        st.softbox('lamp', (-9, 14, 34), size=6, power=4200 * k, color='#ffc98a')
        st.softbox('sky', (-34, 20, 16), size=22, power=700 * k, color='#7f9ddb')
        st.softbox('front', (6, -30, 22), size=22, power=420 * k, color='#ffd9ae')
    elif name == 'table-night':
        st.world('#31405f', .06 * k, back='#07080b')
        st.softbox('moon', (-26, 26, 22), size=10, power=620 * k, color='#88a4e0')
        st.softbox('street', (30, 30, 18), size=5, power=300 * k, color='#ffb46b')
        st.softbox('front', (-8, -26, 24), size=16, power=90 * k, color='#a9bce6')
    elif name == 'day':
        st.cyclorama('#d8d1c4')
        st.light_day(k)
    elif name == 'cream':
        st.cyclorama('#e6dfd0', rough=.7)
        st.light_day(k)
    elif name == 'end':                 # closing shot: warm paper, even light from above, one soft key from the left
        st.cyclorama('#ece4d4', rough=.8, depth=150, radius=80)
        st.world('#fff4e4', .40 * k, back='#ece4d4')
        st.softbox('top', (0, 4, 62), size=70, power=25000 * k, color='#fff6ea', spread=170)
        st.softbox('key', (-42, -52, 46), size=22, power=24000 * k, color='#fff0dc', spread=150)
    elif name == 'dusk':
        st.cyclorama('#2a2420', rough=.45)
        st.light_dusk(k)
    elif name == 'night':
        st.cyclorama('#0c0d10', rough=.35)
        st.light_night(k)
    elif name == 'void':
        st.world(hdri=hdr('studio_small_09'), strength=.55 * k, rotation=120, back='#0a0a0c')
        st.softbox('key', (-16, -14, 22), size=14, power=3800 * k, color='#fff1dc')
        st.softbox('strip', (20, 8, 8), size=3, size_y=26, power=2400 * k, color='#dfeaff')
    elif name == 'hand':                # held in the hands, room behind out of focus: soft window from the left
        st.world(hdri=hdr('wooden_lounge'), strength=.55 * k, rotation=200, back='#8d8474')
        st.softbox('window', (-30, -4, 26), size=16, size_y=20, power=7600 * k, color='#ffe9cb', spread=130)
        st.softbox('front', (10, -34, 10), size=22, power=700 * k, color='#e8eefc')
    lights = [o for o in set(bpy.data.objects) - n0 if o.type == 'LIGHT']
    return table, lights


def main():
    a = args()
    s = json.load(open(a.shots, encoding='utf-8'))['shots'][a.only]
    t0 = time.time()
    sc = st.reset()
    dev = st.device(a.device, a.gpu)
    W, H = RATIO[s['ratio']]
    k = {'test': 480 / max(W, H)}.get(a.mode, a.scale)
    st.quality(a.spp if a.mode != 'test' else 16, round(min(W, H) * k), s['ratio'], preview=a.mode == 'test', noise=.012 if a.mode != 'test' else .05, exposure=s.get('exposure', 0))
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = round(W * k), round(H * k), 100
    card = product.build(a.assets, s.get('scheme', 'warm'), s.get('symbol', 'cross'), board=s.get('board', False))
    lean = s.get('lean', 0)
    HH, T = 2.88, .55
    if s['pose'] == 'lean':
        r = math.radians(lean)
        st.upright(card, s.get('yaw', 0), lean, 0, z=HH * math.cos(r) + T * math.sin(r))
    elif s['pose'] == 'lie':
        st.lying(card, s.get('yaw', 0), z=T, tilt=s.get('tilt', 0))
    elif s['pose'] == 'back':
        st.upright(card, s.get('yaw', 0) + 180, lean, 0, z=HH)
    elif s['pose'] == 'free':
        card.root.matrix_world = Matrix.Rotation(math.radians(s.get('yaw', 0)), 4, 'Z') @ Matrix.Rotation(math.radians(90 - lean), 4, 'X') @ Matrix.Rotation(math.radians(s.get('roll', 0)), 4, 'Z')
    bpy.context.view_layer.update()
    if s.get('explode'):
        card.explode(s['explode'])
    white = os.path.join(a.assets, 'ui', 'white.png')
    if not os.path.exists(white):
        i = bpy.data.images.new('white', 8, 8)
        i.pixels = [1.0] * 256
        i.filepath_raw, i.file_format = white, 'PNG'
        i.save()
    screen = a.screen or s.get('screen')
    if screen and not os.path.isabs(screen):
        screen = os.path.join(a.assets, 'ui', screen)
    card.screen(screen or white, s.get('bright', 1.6))
    card.lights(s.get('leds', 0))
    card.glow(s.get('glow', 0))
    table, lights = build_set(s.get('set', 'table-day'), a.assets, s.get('k', 1), s.get('deep', 0))
    support = props(card, s)

    rig = st.Rig(s.get('lens', 60))
    pts = st.corners(card)
    target = s.get('target') or [sum(q[i] for q in pts) / 8 for i in range(3)]
    if s.get('aim'):                    # a point of the card in board coordinates (mm)
        x, y, z = s['aim']
        target = list(card.root.matrix_world @ Vector(((x - 42.799) / 10, (y - 26.9875) / 10, (z + 1.6) / 10)))
    d = s.get('dist') or rig.fit(pts, s.get('az', 0), s.get('el', 10), target, s.get('fill', .4), s.get('fillh', .9), s.get('lens', 60), s.get('camroll', 0))
    focus = s.get('focus')
    if focus:
        x, y, z = focus
        focus = tuple(card.root.matrix_world @ Vector(((x - 42.799) / 10, (y - 26.9875) / 10, (z + 1.6) / 10)))
    rig.place(s.get('az', 0), s.get('el', 10), d, tuple(target), s.get('camroll', 0), s.get('lens', 60), tuple(-v for v in s.get('shift', (0, 0))), s.get('fstop'), focus)
    bpy.context.view_layer.update()
    cam = sc.camera
    if s.get('camera'):                 # camera solved from a picture (pose.py): the card stands in its own frame
        c = json.load(open(os.path.join(os.path.dirname(os.path.abspath(a.shots)), s['camera'])))
        cam.data.type, cam.data.sensor_fit, cam.data.sensor_width = 'PERSP', 'HORIZONTAL', 36
        cam.data.lens = c['focal'] / c['width'] * 36
        cam.data.shift_x, cam.data.shift_y = -c.get('cx', 0) / c['width'], c.get('cy', 0) / c['width']
        cam.matrix_world = card.objects['display'].matrix_world @ Matrix(c['matrix'])
        cam.data.dof.use_dof = False
        bpy.context.view_layer.update()
    w, h = sc.render.resolution_x, sc.render.resolution_y

    def px(p):
        v = world_to_camera_view(sc, cam, p)
        return [round(v.x * w, 3), round((1 - v.y) * h, 3)]

    disp = card.objects['display'].matrix_world
    root = card.objects['display'].matrix_world
    info = dict(shot=a.only, width=w, height=h, lit=[px(disp @ Vector((x, y, 2.12))) for x, y in LIT],
                leds=[px(root @ Vector((x, y, 3.9))) for x, y in LEDS], keys={n: px(root @ Vector((x, y, 5.0))) for n, (x, y) in KEYS.items()},
                outline=[px(q) for q in pts], distance=round(d, 3), device=dev)
    os.makedirs(a.out, exist_ok=True)
    base = os.path.join(a.out, a.only)

    def render(path, exr=False):
        i = sc.render.image_settings
        if exr:
            i.file_format, i.color_mode, i.color_depth, i.exr_codec = 'OPEN_EXR', 'RGBA', '16', 'DWAA'
        else:
            i.file_format, i.color_mode, i.color_depth = 'PNG', 'RGB', '8'
        sc.render.filepath = path
        t = time.time()
        bpy.ops.render.render(write_still=True)
        print('SHOT', os.path.basename(path), f'{time.time() - t:.0f}s', flush=True)

    if a.mode in ('test', 'ref'):
        json.dump(info, open(base + ('.json' if a.mode == 'ref' else '-test.json'), 'w'))
        render(base + ('-ref.png' if a.mode == 'ref' else '-test.png'))
        print('DONE', a.only, f'{time.time() - t0:.0f}s')
        return

    # ---- layers
    sc.render.film_transparent = True
    xs, ys = [q[0] for q in info['outline']], [q[1] for q in info['outline']]
    m = s.get('margin', .06) * max(w, h)
    x0, x1, y0, y1 = max(0, min(xs) - m), min(w, max(xs) + m), max(0, min(ys) - m), min(h, max(ys) + m)
    x0, y0, x1, y1 = int(x0), int(y0), int(math.ceil(x1)), int(math.ceil(y1))
    info['crop'] = [x0, y0, x1, y1]

    def crop(q):
        sc.render.use_border = sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_max_x = q[0] / w, q[2] / w
        sc.render.border_min_y, sc.render.border_max_y = 1 - q[3] / h, 1 - q[1] / h
    crop(info['crop'])
    want = set(a.layers.split(',')) if a.layers else {'base', 'led', 'scr', 'shade', 'press'}
    world = sc.world
    dark = bpy.data.worlds.new('dark')
    dark.use_nodes = True
    dark.node_tree.nodes['Background'].inputs[1].default_value = 0
    info['bright'] = s.get('bright', 1.6)
    for o in support:
        o.is_holdout = True
    if table:
        table.hide_render = True
    card.lights(0)
    card.glow(0)
    card.brightness(0)
    if table:                           # its colour still falls on the card from below
        table.hide_render = False
        table.visible_camera = False
    json.dump(info, open(base + '.json', 'w'))
    if 'base' in want:
        render(base + '-base.exr', True)
    if 'press' in want:
        for key in s.get('press', []):
            x, y = info['keys'][key]
            r = s.get('press_r', .075) * max(w, h)
            q = [int(max(0, x - r)), int(max(0, y - r)), int(min(w, x + r)), int(min(h, y + r))]
            crop(q)
            for n in (1, 2, 3, 4):
                card.press(key, n / 4)
                render(f'{base}-press-{key}-{n}.exr', True)
            card.press(key, 0)
            info.setdefault('press', {})[key] = q
            json.dump(info, open(base + '.json', 'w'))
        crop(info['crop'])
    hidden = [o for o in lights if not o.hide_render]
    for o in hidden:
        o.hide_render = True
    sc.world = dark
    if 'led' in want:
        card.lights(1.0)
        card.glow(s.get('glow1', 0))
        render(base + '-led.exr', True)
        card.lights(0)
        card.glow(0)
    if 'scr' in want:
        card.screen(white, 1.0)
        render(base + '-scr.exr', True)
        card.brightness(0)
    for o in hidden:
        o.hide_render = False
    sc.world = world
    if 'shade' in want and table:
        table.visible_camera = True
        table.is_shadow_catcher = True
        for o in card.objects.values():
            if o.type == 'MESH':
                o.visible_camera = False
        sc.cycles.samples = max(32, a.spp // 2)
        render(base + '-shade.exr', True)
    json.dump(info, open(base + '.json', 'w'))
    print('DONE', a.only, f'{time.time() - t0:.0f}s')


main()
