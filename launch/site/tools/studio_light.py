"""Numbers of the studio light for src/js/scene/light.js, taken from the scene of the four colour stills
(launch/studio/blender/colour_stills.py, light()). Run headless:

    blender -b --factory-startup -P tools/studio_light.py -- room  --out <work dir> [--samples 512]
    blender -b --factory-startup -P tools/studio_light.py -- curve --out <work dir>

room   A panorama of everything that lights the card, seen from the place where it stands (Cycles, CPU, a minute), without
       the card. The key is measured and taken out; the rest becomes the TABLE of light.js: 48 x 24 cells, rows from the
       zenith down, the middle column straight behind the card, byte = 255 sqrt(radiance / 2.56), base64. Prints the
       direction and the irradiance of the key (KEY in light.js) and writes <out>/room.txt.
curve  Fits the closed formula of light.js (M1, M2, Q) to the tone curve of the stills, AgX with the look "High Contrast",
       as Blender's own colour configuration computes it. Prints the numbers and the error on the colours of the card in
       steps of 255.
"""
import base64
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
STUDIO = os.path.abspath(os.path.join(HERE, '..', '..', 'studio', 'blender'))
TW, TH, TMAX = 48, 24, 2.56
LUMA = np.array([0.2126, 0.7152, 0.0722])
# base colours of the four colourways (colour_stills.py, LOOKS) and the ground: what the curve has to carry
COLOURS = ('#e3d6c4', '#625f66', '#887f85', '#827a7f', '#a3a3a9', '#97969c', '#27262f', '#702743', '#716e74', '#4b484e',
           '#6f696f', '#5d585e', '#645f65', '#e6e0dc', '#f1efec', '#e4e1dd', '#c9a04e')


def options():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    opt = {'mode': a[0] if a and not a[0].startswith('--') else 'room', 'out': '.', 'samples': 512}
    for i, k in enumerate(a):
        if k == '--out':
            opt['out'] = a[i + 1]
        if k == '--samples':
            opt['samples'] = int(a[i + 1])
    return opt


# ---- the room ------------------------------------------------------------------------------------------------------------
def room(out, samples):
    import OpenImageIO as oiio
    sys.path.insert(0, STUDIO)
    keep, sys.argv = sys.argv, [sys.argv[0], '--']            # the modules of the stills read the command line
    import colour_stills
    import studio
    sys.argv = keep
    sc = studio.reset()
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    sc.cycles.max_bounces, sc.cycles.diffuse_bounces = 8, 4
    colour_stills.light(1.0)
    studio.world('#efecea', 0.36, visible=True)
    for o in bpy.data.objects:
        if o.type == 'LIGHT':
            o.visible_camera = True
    cam = bpy.data.cameras.new('pano')
    eye = bpy.data.objects.new('pano', cam)
    sc.collection.objects.link(eye)
    sc.camera = eye
    cam.type = 'PANO'
    cam.panorama_type = 'EQUIRECTANGULAR'
    eye.location = (0, 0, 2.9)                                 # the middle of the standing card; scene units are 10 mm
    eye.rotation_euler = (math.pi / 2, 0, 0)                   # the middle of the picture looks away from the page's camera
    sc.render.resolution_x, sc.render.resolution_y = 256, 128
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    sc.view_settings.view_transform = 'Raw'
    f = os.path.join(out, 'room.exr')
    sc.render.filepath = f
    bpy.ops.render.render(write_still=True)

    a = np.array(oiio.ImageBuf(f).get_pixels(oiio.FLOAT))[:, :, :3].astype(float)
    h, w, _ = a.shape
    up, round_ = np.meshgrid((0.5 - (np.arange(h) + 0.5) / h) * np.pi, ((np.arange(w) + 0.5) / w - 0.5) * 2 * np.pi, indexing='ij')
    d = np.stack([np.cos(up) * np.sin(round_), np.sin(up), -np.cos(up) * np.cos(round_)], -1)       # the page's axes
    solid = np.cos(up) * (np.pi / h) * (2 * np.pi / w)
    hot = a @ LUMA > 4                                         # the key is the only thing as bright as this
    s = (d * ((a @ LUMA) * solid * hot)[..., None]).sum((0, 1))
    print('key: direction', np.round(s / np.linalg.norm(s), 4), 'irradiance', np.round((a * (solid * hot)[..., None]).sum((0, 1)), 3))
    for _ in range(2):                                         # its soft rim goes with it
        hot = hot | np.roll(hot, 1, 0) | np.roll(hot, -1, 0) | np.roll(hot, 1, 1) | np.roll(hot, -1, 1)
    ring = hot.copy()
    for _ in range(2):
        ring = ring | np.roll(ring, 1, 0) | np.roll(ring, -1, 0) | np.roll(ring, 1, 1) | np.roll(ring, -1, 1)
    a[hot] = np.median(a[ring & ~hot], axis=0)
    fine = np.repeat(np.repeat(a, 3, 0), 3, 1)                 # 384 x 768: whole cells
    cells = fine.reshape(TH, fine.shape[0] // TH, TW, fine.shape[1] // TW, 3).mean((1, 3))
    table = base64.b64encode(np.clip(np.round(255 * np.sqrt(cells / TMAX)), 0, 255).astype(np.uint8).tobytes()).decode()
    with open(os.path.join(out, 'room.txt'), 'w') as g:
        g.write(table + '\n')
    print('room:', len(table), 'characters, radiance', round(float(cells.min()), 3), 'to', round(float(cells.max()), 3), '->', os.path.join(out, 'room.txt'))


# ---- the curve -----------------------------------------------------------------------------------------------------------
def srgb(x):
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - 0.055)


def exact(rgb):
    import PyOpenColorIO as ocio
    cfg = ocio.Config.CreateFromFile(os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles', 'colormanagement', 'config.ocio'))
    t = ocio.GroupTransform([ocio.LookTransform(src='Linear Rec.709', dst='Linear Rec.709', looks='AgX - High Contrast'),
                             ocio.DisplayViewTransform(src='Linear Rec.709', display='sRGB', view='AgX')])
    a = np.array(rgb, np.float32).reshape(1, -1, 3).copy()
    cfg.getProcessor(t).getDefaultCPUProcessor().applyRGB(a)
    return a.reshape(-1, 3)


def unpack(p):
    def rows(q):                                               # each row sums to one: greys stay grey
        m = np.zeros((3, 3))
        m[0, 1], m[0, 2], m[1, 0], m[1, 2], m[2, 0], m[2, 1] = q
        for i in range(3):
            m[i, i] = 1 - m[i].sum()
        return m
    return rows(p[:6]), rows(p[6:12]), p[12:]


def formula(p, c):
    m1, m2, (mid, slope, up, upk, dn, dnk) = unpack(p)
    x = np.log2(np.maximum(c @ m1.T, 1e-6) / 0.18) * 1.4
    u, d = slope * np.maximum(x, 0) / (1 - mid), slope * np.maximum(-x, 0) / mid
    y = mid + (1 - mid) * u / np.power(1 + upk * np.power(u, up), 1 / up) - mid * d / np.power(1 + dnk * np.power(d, dn), 1 / dn)
    return srgb(np.clip(np.power(np.clip(y, 0, 1.2), 2.2) @ m2.T, 0, 1))


def curve(out):
    rng = np.random.default_rng(5)
    alb = np.array([[int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)] for h in COLOURS])
    alb = np.where(alb <= 0.04045, alb / 12.92, ((alb + 0.055) / 1.055) ** 2.4)
    light = np.exp(np.linspace(np.log(0.015), np.log(5), 36))
    c1 = (alb[:, None, :] * light[None, :, None]).reshape(-1, 3)
    c = np.vstack([c1, c1 + rng.uniform(0, 0.08, (len(c1), 1)), rng.uniform(0.02, 1.2, (500, 3))])
    weight = np.concatenate([np.ones(2 * len(c1)), np.full(500, 0.12)])[:, None]
    goal = exact(c)

    def rest(p):
        return ((formula(p, c) - goal) * weight).ravel()

    p = np.array([0.12, 0.05, 0.12, 0.08, 0.09, 0.1, -0.1, -0.03, -0.1, -0.03, -0.1, -0.1, 0.46, 0.17, 1.5, 1.0, 1.5, 1.0])
    r, lam = rest(p), 1e-2
    cost = r @ r
    for _ in range(80):                                        # Levenberg-Marquardt
        jac = np.zeros((len(r), len(p)))
        for j in range(len(p)):
            h = 1e-5 * max(1, abs(p[j]))
            q = p.copy()
            q[j] += h
            jac[:, j] = (rest(q) - r) / h
        a, g, better = jac.T @ jac, jac.T @ r, None
        for _ in range(12):
            q = p - np.linalg.solve(a + lam * np.diag(np.diag(a) + 1e-9), g)
            r2 = rest(q)
            if np.isfinite(r2).all() and r2 @ r2 < cost:
                better = cost - r2 @ r2
                p, r, cost, lam = q, r2, r2 @ r2, lam * 0.3
                break
            lam *= 4
        if better is None or better < 1e-9 * cost:
            break
    n = 2 * len(c1)
    e = np.abs(formula(p, c) - goal)[:n] * 255
    m1, m2, q = unpack(p)
    text = f'M1 {np.round(m1, 4).tolist()}\nM2 {np.round(m2, 4).tolist()}\nQ mid {q[0]:.4f} slope {q[1]:.4f} up {q[2]:.4f} upk {q[3]:.4f} dn {q[4]:.4f} dnk {q[5]:.4f}\nerror on the colours of the card, of 255: mean {e.mean():.2f}, largest {e.max():.2f}\n'
    print(text)
    with open(os.path.join(out, 'curve.txt'), 'w') as g:
        g.write(text)


opt = options()
os.makedirs(opt['out'], exist_ok=True)
if opt['mode'] == 'curve':
    curve(opt['out'])
else:
    room(opt['out'], opt['samples'])
