"""One still of the card, described on the command line; the base of posters and of plates for composited scenes.

    blender -b --factory-startup -P still.py -- --assets DIR --out f.png --set table-day --pose stand --yaw -14 \
        --az 6 --el 9 --lens 60 --fill .36 --shift 0 .08 --screen ui.png --ratio 16x9 --size 1152 --spp 96 [--alpha]

--fill is the share of the picture width taken by the card; --shift moves the card in the frame (picture widths).
With --alpha only the card (with its reflections) is kept; --shadow writes the table's shadow as a second file.
"""
import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import product  # noqa: E402
import studio as st  # noqa: E402

p = argparse.ArgumentParser()
p.add_argument('--assets', required=True)
p.add_argument('--out', required=True)
p.add_argument('--scheme', default='warm')
p.add_argument('--symbol', default='cross')
p.add_argument('--set', default='table-day')
p.add_argument('--pose', default='stand')
p.add_argument('--yaw', type=float, default=0)
p.add_argument('--lean', type=float, default=0)
p.add_argument('--roll', type=float, default=0)
p.add_argument('--tilt', type=float, default=0)
p.add_argument('--az', type=float, default=0)
p.add_argument('--el', type=float, default=8)
p.add_argument('--camroll', type=float, default=0)
p.add_argument('--lens', type=float, default=60)
p.add_argument('--fill', type=float, default=.4)
p.add_argument('--fillh', type=float, default=.8)
p.add_argument('--shift', type=float, nargs=2, default=(0, 0))
p.add_argument('--target', type=float, nargs=3, default=None)
p.add_argument('--fstop', type=float, default=None)
p.add_argument('--focus', type=float, nargs=3, default=None)
p.add_argument('--screen', default=None)
p.add_argument('--glow', type=float, default=0)
p.add_argument('--leds', type=float, default=0)
p.add_argument('--bright', type=float, default=1.5)
p.add_argument('--press', default=None)
p.add_argument('--explode', type=float, default=0)
p.add_argument('--ratio', default='16x9')
p.add_argument('--size', type=int, default=1080)
p.add_argument('--spp', type=int, default=96)
p.add_argument('--exposure', type=float, default=0)
p.add_argument('--k', type=float, default=1)
p.add_argument('--alpha', action='store_true')
p.add_argument('--noboard', action='store_true')
p.add_argument('--gpu', type=int, default=None)
p.add_argument('--device', default='AUTO')
a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])

sc = st.reset()
dev = st.device(a.device, a.gpu)
st.quality(a.spp, a.size, a.ratio, preview=a.spp < 40, alpha=a.alpha, exposure=a.exposure)
card = product.build(a.assets, a.scheme, a.symbol, board=not a.noboard)
if a.screen:
    card.screen(a.screen, a.bright)
card.lights(a.leds)
card.glow(a.glow)
if a.press:
    card.press(a.press, 1.0)
if a.explode:
    card.explode(a.explode)
H, T = 2.88, .55
if a.pose == 'stand':
    st.upright(card, a.yaw, a.lean, a.roll, z=H * math.cos(math.radians(a.lean)) + T * math.sin(math.radians(a.lean)))
elif a.pose == 'lie':
    st.lying(card, a.yaw, z=T, tilt=a.tilt)
elif a.pose == 'back':
    st.upright(card, a.yaw + 180, a.lean, a.roll, z=H)
else:
    st.upright(card, a.yaw, a.lean, a.roll, z=H)
cc0 = os.path.join(a.assets, 'cc0')
tex = os.path.join(cc0, 'tex')
hdr = lambda n: os.path.join(cc0, 'hdri', n + '.hdr')  # noqa: E731
table = None
if a.set.startswith('table'):
    table = st.plane('table', (160, 110), (0, 30, 0), mat=st.textured('wood', tex, 'wood_table_worn', .055, bump=.7))
if a.set == 'table-day':
    st.world(hdri=hdr('wooden_lounge'), strength=.32 * a.k, rotation=200, back='#b8ad9c')
    st.softbox('window', (-34, 4, 20), size=16, size_y=20, power=9000 * a.k, color='#ffe9cb', spread=120)
    st.softbox('front', (8, -34, 16), size=20, power=900 * a.k, color='#e8eefc')
elif a.set == 'table-dusk':
    st.world(hdri=hdr('comfy_cafe'), strength=.12 * a.k, rotation=40, back='#1b2230')
    st.softbox('lamp', (-9, 8, 26), size=5, power=2600 * a.k, color='#ffc98a')
    st.softbox('sky', (-34, 20, 16), size=22, power=900 * a.k, color='#7f9ddb')
elif a.set == 'day':
    st.cyclorama('#d8d1c4')
    st.light_day(a.k)
elif a.set == 'night':
    st.cyclorama('#0c0d10', rough=.35)
    st.light_night(a.k)
elif a.set == 'void':
    st.world(hdri=hdr('studio_small_09'), strength=.55 * a.k, rotation=120, back='#0a0a0c')
    st.softbox('key', (-16, -14, 22), size=14, power=3800 * a.k, color='#fff1dc')
    st.softbox('strip', (20, 8, 8), size=3, size_y=26, power=2400 * a.k, color='#dfeaff')
rig = st.Rig(a.lens)
pts = st.corners(card)
target = a.target or tuple(sum(q[i] for q in pts) / 8 for i in range(3))
d = rig.fit(pts, a.az, a.el, target, a.fill, a.fillh, a.lens, a.camroll)
rig.place(a.az, a.el, d, target, a.camroll, a.lens, tuple(-x for x in a.shift), a.fstop, a.focus)
if a.alpha and table:
    table.is_shadow_catcher = True
sc.render.filepath = a.out
bpy.ops.render.render(write_still=True)
print('STILL', dev, a.out, 'distance', round(d, 2))
