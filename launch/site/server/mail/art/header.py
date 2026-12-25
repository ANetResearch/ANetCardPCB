"""Header picture of the mails: the exact cream card on the greige sweep, its display says THANK YOU, the five lights are lit.

    blender -b --factory-startup -P header.py -- --assets DIR --page thanks.png --out header.png [--size 1200] [--spp 640]
        [--studio DIR]

Model, materials, light, tone curve and lens are those of the four colour stills (launch/studio/blender/colour_stills.py);
only the frame (2:1), the place of the card in it, the page on the display and the lights are chosen here, and the lamp on the
sweep behind the card is half as strong: the card is the lightest thing of the picture, as in the opening of the page (measured:
face 222, wall 214 of 255). --page is made by page.mjs. finish.py brings the result to its size and to the ground of the mail.
"""
import argparse
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index('--') + 1:]
STUDIO = ARGS[ARGS.index('--studio') + 1] if '--studio' in ARGS else os.path.join(HERE, '..', '..', '..', '..', 'studio', 'blender')
sys.path.insert(0, os.path.abspath(STUDIO))
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
import colour_stills as cs  # noqa: E402
import product  # noqa: E402
import studio as st  # noqa: E402

st.RATIOS['2x1'] = (2, 1)
LIGHTS = [(39.75, 18.145), (43.75, 18.145), (47.75, 18.145), (51.75, 18.145), (55.75, 18.145), (78.5, 44.0)]        # middle of each window, mm


def single_lights(card):
    """One value for each of the six light windows instead of one for all (as in closing.py)."""
    b = card.mats['clear']
    xyz = b.node('ShaderNodeSeparateXYZ')
    b.link(b.obj, xyz.inputs[0])
    total, values = None, []
    for x, y in LIGHTS:
        near = b.math('MULTIPLY', b.math('LESS_THAN', b.math('ABSOLUTE', b.math('SUBTRACT', xyz.outputs[0], x)), 1.9),
                      b.math('LESS_THAN', b.math('ABSOLUTE', b.math('SUBTRACT', xyz.outputs[1], y)), 1.9))
        v = b.node('ShaderNodeValue')
        v.outputs[0].default_value = 0.0
        values.append(v)
        part = b.math('MULTIPLY', near, v.outputs[0])
        total = part if total is None else b.math('ADD', total, part)
    b.link(b.math('MULTIPLY', b.math('ADD', b.math('MULTIPLY', b.facing(2, 1, 0.8), 0.85), 0.15), total), b.p.inputs['Emission Strength'])
    return values


def frame_camera(rig, card, share, cx, cy, el, fstop):
    """Distance from the share of the width; the shift of the lens puts the card at its place, so the verticals stay straight."""
    sc = bpy.context.scene
    pts = st.corners(card)
    mid = sum((q for q in pts), pts[0] * 0) / len(pts)
    d = rig.fit(pts, 0, el, target=mid, fill=share, fill_h=.97)
    rig.place(0, el, d, target=mid, fstop=fstop, focus=mid)
    w, h = sc.render.resolution_x, sc.render.resolution_y
    for _ in range(3):
        bpy.context.view_layer.update()
        q = [world_to_camera_view(sc, rig.o, p) for p in pts]
        x, y = (min(p.x for p in q) + max(p.x for p in q)) / 2, 1 - (min(p.y for p in q) + max(p.y for p in q)) / 2
        rig.cam.shift_x += (x - cx) * w / max(w, h)
        rig.cam.shift_y += (cy - y) * h / max(w, h)
    bpy.context.view_layer.update()
    q = [world_to_camera_view(sc, rig.o, p) for p in pts]
    print('FRAME', [round(v, 4) for v in (min(p.x for p in q), 1 - max(p.y for p in q), max(p.x for p in q), 1 - min(p.y for p in q))], flush=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--assets', required=True)
    p.add_argument('--studio')
    p.add_argument('--page', required=True, help='picture of the display, 320 x 172 or a multiple')
    p.add_argument('--out', required=True)
    p.add_argument('--size', type=int, default=1200, help='height of the picture')
    p.add_argument('--spp', type=int, default=640)
    p.add_argument('--yaw', type=float, default=22)
    p.add_argument('--el', type=float, default=9)
    p.add_argument('--share', type=float, default=.555, help='share of the width taken by the card')
    p.add_argument('--at', default='.55,.47', help='place of its middle, shares of width and height')
    p.add_argument('--lens', type=float, default=95)
    p.add_argument('--fstop', type=float, default=.16)
    p.add_argument('--lamp', type=float, default=3.0, help='brightness of the five lights')
    p.add_argument('--status', type=float, default=0.0, help='brightness of the status light')
    p.add_argument('--screen', type=float, default=1.5)
    p.add_argument('--wall', type=float, default=.5, help='strength of the lamp that lights only the sweep behind the card')
    p.add_argument('--gpu', type=int)
    a = p.parse_args(ARGS)
    out = os.path.abspath(a.out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    assets = cs.assets_with(a.assets, os.path.dirname(out))
    sc = st.reset()
    st.device('AUTO', a.gpu)
    st.quality(a.spp, a.size, '2x1', preview=a.spp < 60, noise=.006, look='AgX - High Contrast')
    card = product.build(assets, 'page-cream', 'cross', board=True)
    cs.dress(card, cs.LOOKS['cream'])
    card.screen(a.page, a.screen)
    card.glow(0)
    for v, x in zip(single_lights(card), [a.lamp] * 5 + [a.status]):
        v.outputs[0].default_value = x
    st.upright(card, a.yaw, 0, 0, z=2.88 + .02)
    bpy.context.view_layer.update()
    cs.light(1.0)
    bpy.data.objects['wall'].data.energy *= a.wall
    frame_camera(st.Rig(lens=a.lens), card, a.share, *map(float, a.at.split(',')), a.el, a.fstop)
    sc.render.filepath = out
    st.check_pictures()
    bpy.ops.render.render(write_still=True)
    print('HEADER', out, sc.render.resolution_x, sc.render.resolution_y, flush=True)


if __name__ == '__main__':
    main()
