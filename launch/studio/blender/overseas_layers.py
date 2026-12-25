"""Layers of the exact card for the film "overseas": the cream card of the page in the light of five rooms.

    blender -b --factory-startup -P overseas_layers.py -- --assets DIR --out DIR [--shots ../films/overseas/layers.json]
        [--only bread,train] [--scale 2.5] [--spp 256] [--test]

The five rooms are the stills of the page. Their cameras are known (shots.json, film/cameras), so one set of layers fits the
landscape and the portrait frame of a room; the place of the still in each frame is an affine transform (films/overseas).
The files are those of shot.py --mode layers (base, led, scr, shade, <name>.json) and are read by film/comp.py.
A shot in the list:
  pose, lean, yaw, az, el, lens, fill, shift, support     as in shots.json: they repeat the camera of the still
  camera        a solved camera instead (film/cameras)
  place         {"px": [x, y], "scale": px per mm, "of": [w, h]}: the camera keeps its direction and lens but moves until the
                foot of the card stands at this point of the still at this scale. Used where the drawn device had a wrong size.
  light         {"world": [colour, strength], "boxes": [{"at": [x, y, z], "size": [w, h], "power": W, "color": c, "spread": deg}]}
  catch         true: the thing behind the card receives its shadow too (clean plate without a drawn device)
"""
import argparse
import json
import math
import os
import sys
import time
import types

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
import colour_stills as cs  # noqa: E402
import product  # noqa: E402
import studio as st  # noqa: E402


def shot_tools():
    """props() and the constants of shot.py; the file starts its own main() when it is imported, so that line is left out."""
    text = open(os.path.join(HERE, 'shot.py'), encoding='utf-8').read()
    m = types.ModuleType('shot')
    m.__file__ = os.path.join(HERE, 'shot.py')
    exec(compile(text[:text.rindex('\nmain()')], m.__file__, 'exec'), m.__dict__)
    return m


def stand(card, s):
    """The poses of shot.py."""
    r = math.radians(s.get('lean', 0))
    if s['pose'] == 'lean':
        st.upright(card, s.get('yaw', 0), s.get('lean', 0), 0, z=2.88 * math.cos(r) + .55 * math.sin(r))
    else:
        card.root.matrix_world = Matrix.Rotation(math.radians(s.get('yaw', 0)), 4, 'Z') @ Matrix.Rotation(math.radians(90 - s.get('lean', 0)), 4, 'X') @ Matrix.Rotation(math.radians(s.get('roll', 0)), 4, 'Z')
    bpy.context.view_layer.update()


def camera(card, s, folder):
    sc = bpy.context.scene
    rig = st.Rig(s.get('lens', 60))
    pts = st.corners(card)
    target = [sum(q[i] for q in pts) / 8 for i in range(3)]
    d = rig.fit(pts, s.get('az', 0), s.get('el', 10), target, s.get('fill', .4), .9, s.get('lens', 60), 0)
    rig.place(s.get('az', 0), s.get('el', 10), d, tuple(target), 0, s.get('lens', 60), tuple(-v for v in s.get('shift', (0, 0))), s.get('fstop'), None)
    cam = sc.camera
    bpy.context.view_layer.update()
    if s.get('camera'):
        c = json.load(open(os.path.join(folder, s['camera'])))
        cam.data.type, cam.data.sensor_fit, cam.data.sensor_width = 'PERSP', 'HORIZONTAL', 36
        cam.data.lens = c['focal'] / c['width'] * 36
        cam.data.shift_x, cam.data.shift_y = -c.get('cx', 0) / c['width'], c.get('cy', 0) / c['width']
        cam.matrix_world = card.objects['display'].matrix_world @ Matrix(c['matrix'])
    if s.get('place'):
        q = s['place']
        (u, v), (w, h) = q['px'], q['of']
        f = cam.data.lens / 36 * w
        ray = Vector(((u - w / 2 + cam.data.shift_x * w) / f, (h / 2 - v + cam.data.shift_y * w) / f, -1))
        z = f / q['scale'] / 10                                  # distance in cm at which one mm is `scale` pixels
        foot = card.root.matrix_world @ Vector((0, -2.88, -.55))
        R = cam.matrix_world.to_3x3().normalized()
        cam.rotation_mode = 'QUATERNION'
        cam.location = foot - R @ (ray * z)
        print('PLACE camera', [round(c, 2) for c in cam.location], 'height', round(cam.location.z - foot.z, 2), 'cm', flush=True)
    cam.data.dof.use_dof = False
    bpy.context.view_layer.update()
    return cam, pts


def lights(s):
    colour, k = s['light']['world']
    st.world(colour, k, back='#000000')
    return [st.softbox(f'box{i}', b['at'], b.get('to', (0, 0, 2)), b['size'][0], b['size'][1], b['power'], b.get('color', '#ffffff'), b.get('spread', 150)) for i, b in enumerate(s['light']['boxes'])]


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--assets', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--shots', default=os.path.join(HERE, '../films/overseas/layers.json'))
    p.add_argument('--only', default='')
    p.add_argument('--scale', type=float, default=2.5)
    p.add_argument('--spp', type=int, default=256)
    p.add_argument('--test', action='store_true')
    p.add_argument('--gpu', type=int)
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    os.makedirs(a.out, exist_ok=True)
    tools = shot_tools()
    shots = json.load(open(a.shots, encoding='utf-8'))['shots']
    assets = cs.assets_with(a.assets, a.out)
    white = os.path.join(a.out, 'white.png')
    for name in a.only.split(',') if a.only else shots:
        s, t0 = shots[name], time.time()
        sc = st.reset()
        st.device('AUTO', a.gpu)
        st.quality(a.spp, 1080, '3x2', noise=.008)
        W, H = tools.RATIO['3x2']
        sc.render.resolution_x, sc.render.resolution_y = round(W * a.scale), round(H * a.scale)
        card = product.build(assets, 'page-cream', 'cross', board=True)
        cs.dress(card, cs.LOOKS['cream'])
        if not os.path.exists(white):
            i = bpy.data.images.new('white', 8, 8)
            i.pixels = [1.0] * 256
            i.filepath_raw, i.file_format = white, 'PNG'
            i.save()
        card.screen(white, 0)
        card.lights(0)
        card.glow(0)
        stand(card, s)
        cam, pts = camera(card, s, os.path.dirname(os.path.abspath(a.shots)))
        lamps = lights(s)
        table = None
        if s['pose'] == 'lean':
            table = st.plane('table', (300, 260), (0, 60, 0), mat=st.material('table', s.get('table', '#6d5540'), .75))
        support = tools.props(card, s)
        bpy.context.view_layer.update()
        st.check_pictures()
        w, h = sc.render.resolution_x, sc.render.resolution_y

        def px(q):
            v = world_to_camera_view(sc, cam, q)
            return [round(v.x * w, 3), round((1 - v.y) * h, 3)]
        root = card.objects['display'].matrix_world
        info = dict(shot=name, width=w, height=h, lit=[px(root @ Vector((x, y, 2.12))) for x, y in tools.LIT],
                    leds=[px(root @ Vector((x, y, 3.9))) for x, y in tools.LEDS], keys={n: px(root @ Vector((x, y, 5.0))) for n, (x, y) in tools.KEYS.items()},
                    outline=[px(q) for q in pts])
        sc.render.film_transparent = True
        xs, ys = [q[0] for q in info['outline']], [q[1] for q in info['outline']]
        m = s.get('margin', .06) * max(w, h)
        info['crop'] = q = [int(max(0, min(xs) - m)), int(max(0, min(ys) - m)), int(math.ceil(min(w, max(xs) + m))), int(math.ceil(min(h, max(ys) + m)))]
        sc.render.use_border = sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_max_x = q[0] / w, q[2] / w
        sc.render.border_min_y, sc.render.border_max_y = 1 - q[3] / h, 1 - q[1] / h
        base = os.path.join(a.out, name)

        def render(kind, exr=True):
            i = sc.render.image_settings
            if exr:
                i.file_format, i.color_mode, i.color_depth, i.exr_codec = 'OPEN_EXR', 'RGBA', '16', 'DWAA'
            else:
                i.file_format, i.color_mode, i.color_depth = 'PNG', 'RGBA', '8'
            sc.render.filepath = f'{base}-{kind}.{"exr" if exr else "png"}'
            t = time.time()
            bpy.ops.render.render(write_still=True)
            print('SHOT', name, kind, f'{time.time() - t:.0f}s', flush=True)

        for o in support:
            o.is_holdout = True
        if table:
            table.visible_camera = False                         # its colour still falls on the card from below
        json.dump(info, open(base + '.json', 'w'))
        if a.test:
            render('test', False)
            continue
        render('base')
        world, dark = sc.world, bpy.data.worlds.new('dark')
        dark.use_nodes = True
        dark.node_tree.nodes['Background'].inputs[1].default_value = 0
        for o in lamps:
            o.hide_render = True
        sc.world = dark
        card.lights(1.0)
        render('led')
        card.lights(0)
        card.brightness(1.0)
        render('scr')
        card.brightness(0)
        for o in lamps:
            o.hide_render = False
        sc.world = world
        if table:
            table.visible_camera, table.is_shadow_catcher = True, True
            if s.get('catch'):
                for o in support:
                    o.is_holdout, o.is_shadow_catcher = False, True
            for o in card.objects.values():
                if o.type == 'MESH':
                    o.visible_camera = False
            render('shade')
        print('DONE', name, f'{time.time() - t0:.0f}s', flush=True)


if __name__ == '__main__':
    main()
