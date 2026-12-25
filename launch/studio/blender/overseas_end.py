"""Last scene of the film "Small things count.": the cream card alone on the greige sweep of colour_stills.py.

    blender -b --factory-startup -P overseas_end.py -- --assets DIR --ui DIR --out DIR --ratio 16x9 [--frames 1,40,264] [--part 1/2]
        [--size 1080] [--spp 320]

The card stands and shows its clock. A goes down and stays down: the five lights fill from the middle, the display changes to
the talk page and its clock runs; lights and rings follow what the card hears (the sound mark of the film, then the quiet
room). Meanwhile the camera goes round the card by a few degrees and comes to rest. Light, materials and colours are those of
the reference still (colour_stills.py).
--ui: lock.png, the pages %04d.png and end.json (six light values for every frame) of films/overseas/pages.py.
FRAMING leaves the place for the type: landscape beside the card at the left, portrait above it; below the card in both is room
for the small print.
Frames go to <out>/<ratio>/%04d.png, 24 a second, 8 bit with dither. For a slow line, --pack writes them again as JPEG
(quality 97, 4:4:4) into <out>/<ratio>-jpg and renders nothing.
"""
import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
import colour_stills as cs  # noqa: E402
import product  # noqa: E402
import studio as st  # noqa: E402

FPS = 24
# share of the picture width taken by the card at rest, place of its middle (shares of width and height), height of the camera (deg)
FRAMING = {'16x9': (.435, .705, .475, 9.0), '9x16': (.800, .500, .590, 9.5)}
YAW = 21.0                                       # of the card, at rest
AZ = (-4.2, 0.0)                                 # way of the camera around the card, degrees
PUSH = (1.045, 1.0)                              # distance, as a factor of the distance at rest
REST = 7.6                                       # seconds until the camera stands still
LIGHTS = [(39.75, 18.145), (43.75, 18.145), (47.75, 18.145), (51.75, 18.145), (55.75, 18.145), (78.5, 44.0)]        # middle of each window, mm
LAMP, SCREEN = 3.2, 1.5                          # brightness of lights and display


def single_lights(card):
    """One value for each of the six light windows instead of one for all (as in closing.py)."""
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
    b.link(b.math('MULTIPLY', b.math('ADD', b.math('MULTIPLY', b.facing(2, 1, 0.8), 0.85), 0.15), total), b.p.inputs['Emission Strength'])
    return values


def way(t):
    """0..1 along the camera's path: starts gently before the cut, long soft end."""
    k = min(1.0, max(0.0, (t + .6) / (REST + .6)))
    return 1 - (1 - k) ** 2.6


def frame_camera(rig, card, ratio):
    """Distance at rest from the share of the width; the lens shift puts the card at its place, so the verticals stay straight."""
    sc = bpy.context.scene
    share, cx, cy, el = FRAMING[ratio]
    pts = st.corners(card)
    mid = sum((q for q in pts), pts[0] * 0) / len(pts)
    d = rig.fit(pts, AZ[1], el, target=mid, fill=share, fill_h=.95)
    rig.place(AZ[1], el, d, target=mid, fstop=.16, focus=mid)
    w, h = sc.render.resolution_x, sc.render.resolution_y
    for _ in range(3):
        bpy.context.view_layer.update()
        q = [world_to_camera_view(sc, rig.o, p) for p in pts]
        x, y = (min(p.x for p in q) + max(p.x for p in q)) / 2, 1 - (min(p.y for p in q) + max(p.y for p in q)) / 2
        rig.cam.shift_x += (x - cx) * w / max(w, h)
        rig.cam.shift_y += (cy - y) * h / max(w, h)
    return mid, d, el, (rig.cam.shift_x, rig.cam.shift_y)


def pack(folder):
    import OpenImageIO as oiio
    os.makedirs(folder + '-jpg', exist_ok=True)
    names = sorted(f for f in os.listdir(folder) if f.endswith('.png') and f[:4].isdigit())
    for f in names:
        b = oiio.ImageBuf(os.path.join(folder, f))
        b.specmod().attribute('CompressionQuality', 97)
        b.specmod().attribute('jpeg:subsampling', '4:4:4')
        b.write(os.path.join(folder + '-jpg', f[:4] + '.jpg'))
    print('PACKED', len(names), flush=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--assets', required=True)
    p.add_argument('--ui', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--ratio', default='16x9')
    p.add_argument('--frames', default='')
    p.add_argument('--part', default='1/1', help='k/n: the k-th of n blocks, for several GPUs')
    p.add_argument('--size', type=int, default=1080)
    p.add_argument('--spp', type=int, default=320)
    p.add_argument('--gpu', type=int)
    p.add_argument('--pack', action='store_true')
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    if a.pack:
        return pack(os.path.join(a.out, a.ratio))
    os.makedirs(os.path.join(a.out, a.ratio), exist_ok=True)
    assets = cs.assets_with(a.assets, a.out)
    D = json.load(open(os.path.join(a.ui, 'end.json'), encoding='utf-8'))
    n, press = int(D['seconds'] * FPS), D['press']
    sc = st.reset(FPS)
    sc.frame_start, sc.frame_end = 1, n
    st.device('AUTO', a.gpu)
    st.quality(a.spp, a.size, a.ratio, preview=a.spp < 60, noise=.005, blur=a.spp >= 60, look='AgX - High Contrast')
    sc.render.dither_intensity = 1.0
    card = product.build(assets, 'page-cream', 'cross', board=True)
    cs.dress(card, cs.LOOKS['cream'])
    card.glow(0)
    cs.light(1.0)
    st.upright(card, YAW, 0, 0, z=2.88 + .02)
    bpy.context.view_layer.update()
    rig = st.Rig(lens=95)
    mid, d, el, shift = frame_camera(rig, card, a.ratio)
    for f in range(0, n + 2):
        k = way((f - 1) / FPS)
        rig.place(AZ[0] + (AZ[1] - AZ[0]) * k, el, d * (PUSH[0] + (PUSH[1] - PUSH[0]) * k), target=mid, shift=shift, fstop=.16, focus=mid, frame=f)
    if rig.o.animation_data:                                      # the path is keyed on every frame: straight between them
        for q in (rig.o, rig.cam):
            act = q.animation_data.action
            curves = act.fcurves if hasattr(act, 'fcurves') else [c for l in act.layers for s in l.strips for b in s.channelbags for c in b.fcurves]
            for c in curves:
                for key in c.keyframe_points:
                    key.interpolation = 'LINEAR'
    for t, v in ((0, 0), (press - .07, 0), (press, 1)):           # the key reaches the bottom at `press` and is held
        card.press('A', v, frame=1 + t * FPS)
    values = single_lights(card)
    for m in (card.mats['clear'], card.screen_mat):               # small bright faces: sampled by the paths, not as lamps (no dark frames)
        if hasattr(m.m, 'cycles') and hasattr(m.m.cycles, 'emission_sampling'):
            m.m.cycles.emission_sampling = 'NONE'
    lock = os.path.join(a.ui, 'lock.png')
    card.screen(lock, SCREEN)
    st.check_pictures()
    k, m = map(int, a.part.split('/'))
    todo = [int(x) for x in a.frames.split(',')] if a.frames else [f for f in range(1, n + 1) if (f - 1) * m // n == k - 1]
    for f in todo:
        out = os.path.join(a.out, a.ratio, f'{f:04d}.png')
        if os.path.exists(out):
            continue
        sc.frame_set(f)
        t = (f - 1) / FPS - press
        for v, x in zip(values, D['leds'][f - 1]):
            v.outputs[0].default_value = x * LAMP
        # the talk page comes right after the press, through a short dark moment as the firmware changes pages
        page = os.path.join(a.ui, f'{f - 1:04d}.png')
        card.screen(page if t >= .10 and os.path.exists(page) else lock, SCREEN * (1 if t < .02 else max(0.0, 1 - (t - .02) / .06) if t < .10 else min(1.0, (t - .10) / .10 + .25)))
        sc.render.filepath = out
        bpy.ops.render.render(write_still=True)
    print('END', a.ratio, a.part, len(todo), flush=True)


if __name__ == '__main__':
    main()
