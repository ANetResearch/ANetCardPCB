"""The closing shot of the films: the cream card on the greige sweep of colour_stills.py. One press of A, the five lights
run, the display comes on; the card turns by a few degrees and comes to rest.

    blender -b --factory-startup -P closing.py -- --assets DIR --out DIR --ratio 16x9 [--frames 1,20,60] [--size 1080] [--spp 224]

Frames go to <out>/<ratio>/%04d.png, 24 a second. The times fit the sound of the films: the click of the key at 0.45 s, the
mark while the lights run; the five lights go out from 2.5 s, the status light stays. FRAMING leaves the place for the
type of film/type.py (its LAYOUT: "end" is the top of the closing lines).
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
import colour_stills as cs  # noqa: E402
import product  # noqa: E402
import studio as st  # noqa: E402

FPS, SECONDS = 24, 6.0
# share of the picture width taken by the card, height of its middle and lowest allowed point (shares of the picture height)
FRAMING = {'16x9': (.375, .320, .578), '9x16': (.835, .372, .512), '1x1': (.640, .318, .588), '3x4': (.775, .325, .556), '4x5': (.750, .325, .566)}
LIGHTS = [(39.75, 18.145), (43.75, 18.145), (47.75, 18.145), (51.75, 18.145), (55.75, 18.145), (78.5, 44.0)]        # middle of each window, mm
YAW = (22.5, 17.5)


def single_lights(card):
    """One value for each of the six light windows instead of one for all."""
    b = card.mats['clear']
    xyz = b.node('ShaderNodeSeparateXYZ')
    b.link(b.obj, xyz.inputs[0])
    total, values = None, []
    for x, y in LIGHTS:
        near = b.math('MULTIPLY', b.math('LESS_THAN', b.math('ABSOLUTE', b.math('SUBTRACT', xyz.outputs[0], x)), 1.9), b.math('LESS_THAN', b.math('ABSOLUTE', b.math('SUBTRACT', xyz.outputs[1], y)), 1.9))
        v = b.node('ShaderNodeValue')
        v.outputs[0].default_value = 0.0
        values.append(v)
        part = b.math('MULTIPLY', near, v.outputs[0])
        total = part if total is None else b.math('ADD', total, part)
    up = b.facing(2, 1, 0.8)
    b.link(b.math('MULTIPLY', b.math('ADD', b.math('MULTIPLY', up, 0.85), 0.15), total), b.p.inputs['Emission Strength'])
    return values


def keyed(sock, pairs):
    for t, v in pairs:
        sock.default_value = v
        sock.keyframe_insert('default_value', frame=1 + t * FPS)


def frame_camera(rig, card, ratio, el):
    """Distance from the share of the width; the shift of the lens puts the card at its height, the verticals stay straight."""
    sc = bpy.context.scene
    share, mid_y, low_y = FRAMING[ratio]
    pts = st.corners(card)
    mid = sum((q for q in pts), pts[0] * 0) / len(pts)
    d = rig.fit(pts, 0, el, target=mid, fill=share, fill_h=.95)
    rig.place(0, el, d, target=mid, fstop=.16, focus=mid)
    w, h = sc.render.resolution_x, sc.render.resolution_y
    for _ in range(3):
        bpy.context.view_layer.update()
        q = [world_to_camera_view(sc, rig.o, p) for p in pts]
        x, y = (min(p.x for p in q) + max(p.x for p in q)) / 2, 1 - (min(p.y for p in q) + max(p.y for p in q)) / 2
        low = 1 - min(p.y for p in q)
        dy = min(mid_y - y, low_y - low)
        rig.cam.shift_x += (x - .5) * w / max(w, h)
        rig.cam.shift_y += dy * h / max(w, h)
    return mid, d


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--assets', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--ratio', default='16x9')
    p.add_argument('--frames', default='')
    p.add_argument('--part', default='1/1', help='k/n: only every n-th block of the film, for several GPUs')
    p.add_argument('--size', type=int, default=1080)
    p.add_argument('--spp', type=int, default=224)
    p.add_argument('--look', default='cream')
    p.add_argument('--gpu', type=int)
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    os.makedirs(a.out, exist_ok=True)
    assets = cs.assets_with(a.assets, a.out)
    sc = st.reset(FPS)
    st.device('AUTO', a.gpu)
    st.quality(a.spp, a.size, a.ratio, preview=a.spp < 60, noise=.006, look='AgX - High Contrast')
    card = product.build(assets, 'page-' + a.look, 'cross', board=True)
    cs.dress(card, cs.LOOKS[a.look])
    card.glow(0)
    cs.light(1.0)
    n = int(FPS * SECONDS)
    rig = st.Rig(lens=95)
    st.upright(card, YAW[1], 0, 0, z=2.90)
    bpy.context.view_layer.update()
    frame_camera(rig, card, a.ratio, 9)
    # the slow turn: fast enough to be seen at the cut, at rest before the last picture may have to stand
    card.root.rotation_mode = 'XYZ'
    for f in range(1, n + 1):
        k = min(1.0, (f - 1) / FPS / 4.7)
        st.upright(card, YAW[0] + (YAW[1] - YAW[0]) * (1 - (1 - k) ** 2.4), 0, 0, z=2.90)
        for path in ('location', 'rotation_euler'):
            card.root.keyframe_insert(path, frame=f)
    for t, v in ((0, 0), (.36, 0), (.45, 1), (.60, 1), (.78, 0)):
        card.press('A', v, frame=1 + t * FPS)
    card.screen(os.path.join(assets, 'ui/boot.png'), 0)
    keyed(card.screen_value.outputs[0], ((0, 0), (.78, 0), (.90, 1.5)))
    for i, v in enumerate(single_lights(card)):
        if i < 5:
            keyed(v.outputs[0], ((0, 0), (.46 + .08 * i, 0), (.52 + .08 * i, 2.6), (2.5, 2.6), (3.05, 0)))
        else:
            keyed(v.outputs[0], ((0, 0), (.84, 0), (.90, 2.6)))
    st.check_pictures()
    k, m = map(int, a.part.split('/'))
    todo = [int(x) for x in a.frames.split(',')] if a.frames else [f for f in range(1, n + 1) if (f - 1) * m // n == k - 1]
    for f in todo:
        sc.frame_set(f)
        sc.render.filepath = os.path.join(a.out, a.ratio, f'{f:04d}.png')
        if not os.path.exists(sc.render.filepath):
            bpy.ops.render.render(write_still=True)
    print('CLOSING', a.ratio, a.part, len(todo), flush=True)


main()
