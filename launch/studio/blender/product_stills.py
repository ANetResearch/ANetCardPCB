"""Product stills for the poster series "product": macros, exploded view, board, nine finishes, rear light, true size.

    blender -b --factory-startup -P product_stills.py -- --assets DIR --shots product_stills.json --only key-3x2[,key-9x16] \
        --out DIR [--scale .25] [--spp 32]

Every entry of product_stills.json describes one picture: cards (scheme, pose, position in millimetres), props (cassette,
bank card), the light set and the camera. The camera is aimed at a point of a card in its own board frame (millimetres,
z = 3.9 is the front face of the case) and set by azimuth, elevation, lens and the field it shows (millimetres along the
longer side of the picture), or by an orthographic field. "fnum" is the f-number of a real camera at this scale: the scene
is built at 1 unit = 10 mm, so Blender gets fnum / 100 and the depth of field is the one of a real macro lens.
Beside every picture a JSON file lists the picture position of named points (keys, corners, parts, props), so that the
posters can set captions and leader lines on the exact places. Uses product.py and studio.py without changing them, with
two corrections made here: the board drawing is mapped on the plane of the imported board mesh (pcb_material), and the
front print of the style "panel" says PERSONAL AGENT TERMINAL instead of HANDHELD GAME SYSTEM (panel_front).
The shot list is written by posters/product/tools/shots.py; cut-outs ("alpha") are cropped and turned into WebP
(tools/cutout.py) on the render machine before they are fetched.
More keys of a shot: "pcb" (roughness of mask, gold and legend, clear coat of the mask), "lights" (extra soft sources),
"world" (strength of the ambient light), and per card "drop" (rest the lowest visible point on the paper).
--art-extra DIR adds colour schemes that make_art.py does not make (posters/product/tools/art_extra.py): the assets are
linked into <out>/_assets with the extra textures and one merged schemes.json, the shared folder stays untouched.
"""
import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
import product  # noqa: E402
import studio as st  # noqa: E402

MM = 0.1                                   # units per millimetre


def args():
    p = argparse.ArgumentParser()
    p.add_argument('--assets', required=True)
    p.add_argument('--shots', required=True)
    p.add_argument('--only', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--scale', type=float, default=1.0)
    p.add_argument('--spp', type=int, default=None)
    p.add_argument('--gpu', type=int, default=None)
    p.add_argument('--device', default='AUTO')
    p.add_argument('--art-extra', default=None, help='folder with more colour schemes: schemes.json and <scheme>-*.png')
    return p.parse_args(sys.argv[sys.argv.index('--') + 1:])


def overlay(assets, extra, out):
    """Assets with more colour schemes, without touching the shared folder: links to every asset, the extra art files
    beside them and one schemes.json with both lists. Returns the folder to pass to product.build."""
    import shutil
    d = os.path.join(out, '_assets')
    if os.path.isdir(d):
        shutil.rmtree(d)
    os.makedirs(os.path.join(d, 'art'))
    for n in os.listdir(assets):
        if n != 'art':
            os.symlink(os.path.join(assets, n), os.path.join(d, n))
    for src in (os.path.join(assets, 'art'), extra):
        for n in os.listdir(src):
            if n != 'schemes.json' and not os.path.exists(os.path.join(d, 'art', n)):
                os.symlink(os.path.abspath(os.path.join(src, n)), os.path.join(d, 'art', n))
    schemes = json.load(open(os.path.join(assets, 'art', 'schemes.json'), encoding='utf-8'))
    schemes.update(json.load(open(os.path.join(extra, 'schemes.json'), encoding='utf-8')))
    json.dump(schemes, open(os.path.join(d, 'art', 'schemes.json'), 'w'), indent=1)
    return d


# ---- geometry helpers (millimetres in, units out) ----------------------------------------------------------------
def rrect(w, h, r, seg=10):
    """Corner points of a rounded rectangle centred on 0, counter-clockwise."""
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def stadium(w, h, seg=24):
    r = h / 2
    pts = []
    for cx, a0 in ((w / 2 - r, -90), (-w / 2 + r, 90)):
        for i in range(seg + 1):
            a = math.radians(a0 + 180 * i / seg)
            pts.append((cx + r * math.cos(a), r * math.sin(a)))
    return pts


def circle(r, n=64):
    return [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def prism(name, pts, z0, z1, mat, at=(0, 0), bevel=0.0, parent=None):
    """Closed prism from a 2D outline (mm); bevel in mm on the sharp edges."""
    n = len(pts)
    v = [((x + at[0]) * MM, (y + at[1]) * MM, z0 * MM) for x, y in pts] + [((x + at[0]) * MM, (y + at[1]) * MM, z1 * MM) for x, y in pts]
    f = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    m = bpy.data.meshes.new(name)
    m.from_pydata(v, [], f)
    m.update(calc_edges=True)
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    m.materials.append(mat)
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = bevel * MM, 3, 'ANGLE', math.radians(40)
        b.harden_normals = True
    m.shade_smooth()
    m.set_sharp_from_angle(angle=math.radians(40))
    if parent:
        o.parent = parent
    return o


def cut(o, cutter):
    b = o.modifiers.new('cut', 'BOOLEAN')
    b.operation, b.solver, b.object = 'DIFFERENCE', 'EXACT', cutter
    cutter.hide_render = True
    cutter.hide_viewport = True
    return o


def mat(name, color, rough=0.5, metal=0.0, coat=0.0, alpha=None, transmission=0.0):
    m = st.material(name, color, rough, metal)
    p = m.node_tree.nodes['Principled BSDF']
    if coat:
        p.inputs['Coat Weight'].default_value = coat
        p.inputs['Coat Roughness'].default_value = 0.08
    if transmission:
        p.inputs['Transmission Weight'].default_value = transmission
    if alpha is not None:
        p.inputs['Alpha'].default_value = alpha
    return m


def text(name, body, size, at, z, material, parent=None, align='LEFT'):
    c = bpy.data.curves.new(name, 'FONT')
    c.body, c.size, c.align_x = body, size * MM, align
    o = bpy.data.objects.new(name, c)
    bpy.context.scene.collection.objects.link(o)
    o.location = (at[0] * MM, at[1] * MM, z * MM)
    c.materials.append(material)
    if parent:
        o.parent = parent
    return o


# ---- props -------------------------------------------------------------------------------------------------------
def cassette(at, yaw=0.0, label='#e9dfc6'):
    """Compact cassette, 100.4 x 63.8 x 12 mm, lying, label side up. A generic shell without any mark."""
    root = bpy.data.objects.new('cassette', None)
    bpy.context.scene.collection.objects.link(root)
    shell = mat('cassette-shell', '#1b1b1e', 0.36)
    inner = mat('cassette-inner', '#0c0c0d', 0.6)
    paper = mat('cassette-label', label, 0.82)
    ink = mat('cassette-ink', '#2a2a2e', 0.7)
    red = mat('cassette-red', '#8e2643', 0.7)
    tape = mat('cassette-tape', '#3a2618', 0.42, coat=0.2)
    hubm = mat('cassette-hub', '#efece4', 0.4)
    screw = mat('cassette-screw', '#8d8f94', 0.3, 1.0)
    glass = bpy.data.materials.new('cassette-window')       # clear window: lets light and shadow rays through, reflects at grazing angles
    glass.use_nodes = True
    t = glass.node_tree
    t.nodes.clear()
    out, mix, tr, gl, fr = (t.nodes.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeMixShader', 'ShaderNodeBsdfTransparent', 'ShaderNodeBsdfGlossy', 'ShaderNodeFresnel'))
    tr.inputs[0].default_value = (0.93, 0.92, 0.90, 1)
    gl.inputs['Roughness'].default_value = 0.03
    fr.inputs[0].default_value = 1.49
    t.links.new(fr.outputs[0], mix.inputs[0])
    t.links.new(tr.outputs[0], mix.inputs[1])
    t.links.new(gl.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs['Surface'])
    W, H, T = 100.4, 63.8, 12.0
    wy, ww, wh, hx = 3.0, 62.0, 17.0, 21.25                     # window: centre y, size; hubs at +-hx
    body = prism('cassette-body', rrect(W, H, 2.2), 0, T, shell, bevel=0.6, parent=root)
    hole = prism('cassette-cutter', stadium(ww + 1.2, wh + 1.2), T - 2.2, T + 1, shell, at=(0, wy), parent=root)
    cut(body, hole)
    prism('cassette-floor', stadium(ww + 1.2, wh + 1.2), T - 2.4, T - 2.2, inner, at=(0, wy), parent=root)
    for x, r in ((-hx, 19.5), (hx, 13.0)):                     # tape packs and hubs, seen through the window
        prism('cassette-pack', circle(r, 96), T - 2.2, T - 1.6, tape, at=(x, wy), parent=root)
        ring = prism('cassette-hubring', circle(10.6, 64), T - 1.6, T - 1.2, hubm, at=(x, wy), bevel=0.15, parent=root)
        bore = prism('cassette-bore', circle(6.4, 48), T - 3, T, hubm, at=(x, wy), parent=root)
        cut(ring, bore)
        for k in range(6):
            a = 2 * math.pi * k / 6
            tooth = prism('cassette-tooth', [(-0.7, 0), (0.7, 0), (0.7, 1.6), (-0.7, 1.6)], T - 1.6, T - 1.25, hubm, parent=root)
            tooth.matrix_local = Matrix.Translation(((x + 4.9 * math.cos(a)) * MM, (wy + 4.9 * math.sin(a)) * MM, 0)) @ Matrix.Rotation(a - math.pi / 2, 4, 'Z')
    prism('cassette-glass', stadium(ww + 1.2, wh + 1.2), T - 0.9, T - 0.5, glass, at=(0, wy), parent=root)
    lab = prism('cassette-paper', rrect(90.0, 47.0, 1.2), T, T + 0.1, paper, at=(0, 5.0), parent=root)
    cut(lab, prism('cassette-labelcut', stadium(ww + 3.0, wh + 3.0), T - 1, T + 1, paper, at=(0, wy), parent=root))
    prism('cassette-band', [(-45, 0), (45, 0), (45, 1.1), (-45, 1.1)], T + 0.1, T + 0.12, red, at=(0, 24.2), parent=root)
    for y in (19.0, 14.6):
        prism('cassette-rule', [(-40, 0), (40, 0), (40, 0.22), (-40, 0.22)], T + 0.1, T + 0.12, ink, at=(0, y), parent=root)
    for y in (-10.2, -14.6):
        prism('cassette-rule', [(-40, 0), (40, 0), (40, 0.22), (-40, 0.22)], T + 0.1, T + 0.12, ink, at=(0, y), parent=root)
    text('cassette-A', 'A', 5.0, (-41.5, 19.6), T + 0.12, ink, parent=root)
    # head area: a raised trapezoid along the lower edge with the openings of the shell
    prism('cassette-head', [(-36.5, -31.9), (36.5, -31.9), (32.0, -20.4), (-32.0, -20.4)], T, T + 0.5, shell, bevel=0.3, parent=root)
    for x in (-24.0, 24.0):
        prism('cassette-hole', circle(1.7, 32), T + 0.5, T + 0.52, inner, at=(x, -27.4), parent=root)
    for x in (-10.5, 0.0, 10.5):
        prism('cassette-slot', [(-2.6, -1.4), (2.6, -1.4), (2.6, 1.4), (-2.6, 1.4)], T + 0.5, T + 0.52, inner, at=(x, -28.2), parent=root)
    for x, y in ((-45.6, 27.0), (45.6, 27.0), (-45.6, -27.0), (45.6, -27.0), (0.0, -24.0)):
        prism('cassette-screw', circle(1.55, 32), T + (0.5 if y == -24.0 else 0), T + (0.75 if y == -24.0 else 0.25), screw, at=(x, y), bevel=0.12, parent=root)
        for a in (0, 90):
            s = prism('cassette-recess', [(-1.0, -0.18), (1.0, -0.18), (1.0, 0.18), (-1.0, 0.18)], 0, 0.03, inner, parent=root)
            s.matrix_local = Matrix.Translation((x * MM, y * MM, (T + (0.76 if y == -24.0 else 0.26)) * MM)) @ Matrix.Rotation(math.radians(a), 4, 'Z')
    root.matrix_world = Matrix.Translation((at[0] * MM, at[1] * MM, 0)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z')
    return root, (W, H, T)


def bankcard(at, yaw=0.0, color='#3a4250'):
    """Bank card of ID-1 size, 85.60 x 53.98 x 0.76 mm, corner radius 3.18 mm: plain, with a contact chip, no marks."""
    root = bpy.data.objects.new('bankcard', None)
    bpy.context.scene.collection.objects.link(root)
    W, H, T = 85.60, 53.98, 0.76
    prism('bank-body', rrect(W, H, 3.18, 12), 0, T, mat('bank-body', color, 0.42, coat=0.25), bevel=0.12, parent=root)
    gold = mat('bank-chip', '#d6b46a', 0.24, 1.0)
    line = mat('bank-chipline', '#5d4a26', 0.5, 0.6)
    cx, cy = -W / 2 + 10.25 + 5.7, H / 2 - 19.23 - 4.4
    prism('bank-chip', rrect(11.4, 8.8, 1.3), T, T + 0.04, gold, at=(cx, cy), bevel=0.02, parent=root)
    for x in (-1.9, 1.9):
        prism('bank-line', [(-0.13, -4.4), (0.13, -4.4), (0.13, 4.4), (-0.13, 4.4)], T + 0.04, T + 0.05, line, at=(cx + x, cy), parent=root)
    for x in (-3.8, 3.8):
        for y in (-1.45, 1.45):
            prism('bank-line', [(-1.9, -0.13), (1.9, -0.13), (1.9, 0.13), (-1.9, 0.13)], T + 0.04, T + 0.05, line, at=(cx + x, cy + y), parent=root)
    prism('bank-line', [(-1.9, -0.13), (1.9, -0.13), (1.9, 0.13), (-1.9, 0.13)], T + 0.04, T + 0.05, line, at=(cx, cy + 1.2), parent=root)
    root.matrix_world = Matrix.Translation((at[0] * MM, at[1] * MM, 0)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z')
    return root, (W, H, T)


# ---- light sets --------------------------------------------------------------------------------------------------
def paper_material(color, rough=0.86, fibre=0.06):
    m = bpy.data.materials.new('paper')
    m.use_nodes = True
    t = m.node_tree
    p = t.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = st.srgb(color)
    p.inputs['Roughness'].default_value = rough
    c, n, b = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeBump')
    n.inputs['Scale'].default_value = 60.0
    n.inputs['Detail'].default_value = 6.0
    n.inputs['Roughness'].default_value = 0.62
    b.inputs['Strength'].default_value = fibre
    b.inputs['Distance'].default_value = 0.004
    t.links.new(c.outputs['Object'], n.inputs['Vector'])
    t.links.new(n.outputs[0], b.inputs['Height'])
    t.links.new(b.outputs[0], p.inputs['Normal'])
    return m


def light_set(s, k):
    kind = s.get('set', 'paper')
    paper = s.get('paper', '#d9d0bf')
    key = s.get('key', [-38, 22, 46])            # position of the key light, cm
    if kind == 'paper':                          # cream paper sweep, a window-sized softbox, a white bounce
        st.cyclorama(paper, depth=s.get('wall', 70), radius=24, mat=paper_material(paper))
        st.world('#f1ebe0', 0.30 * k, back=paper)
        st.softbox('key', tuple(key), size=s.get('key_size', 60), size_y=s.get('key_size_y', 44), power=s.get('key_power', 40000) * k, color='#fff3e2')
        st.softbox('bounce', tuple(s.get('bounce', [40, -36, 18])), size=56, size_y=40, power=s.get('bounce_power', 5000) * k, color='#fff8f0')
        if s.get('top_power', 8000):
            st.softbox('top', tuple(s.get('top', [6, 26, 64])), size=70, size_y=30, power=s.get('top_power', 8000) * k, color='#fbf6ee')
        if s.get('rim'):
            st.softbox('rim', tuple(s['rim']), size=8, size_y=60, power=s.get('rim_power', 6000) * k, color='#e9efff')
    elif kind == 'flat':                         # straight from above: one wide overhead source, soft shadow towards the lower right
        st.plane('paper', (400, 400), (0, 0, 0), mat=paper_material(paper))
        st.world(s.get('world_color', '#f1ebe0'), s.get('world', 0.34) * k, back=paper)
        st.softbox('key', tuple(key), size=s.get('key_size', 80), size_y=s.get('key_size_y', 60), power=s.get('key_power', 50000) * k, color='#fff4e4')
        st.softbox('fill', (30, -30, 70), size=90, size_y=90, power=s.get('fill_power', 10000) * k, color='#f6f4f0')
        if s.get('rake'):
            st.softbox('rake', tuple(s['rake']), size=10, size_y=70, power=s.get('rake_power', 9000) * k, color='#fff1dc')
        if s.get('over_power'):
            st.softbox('over', (0, 0, 90), size=s.get('over_size', 140), power=s['over_power'] * k, color='#fbf7f0')
    elif kind == 'dark':                         # the rear in the dark: the cross does most of the work
        m = paper_material(s.get('paper', '#141416'), rough=s.get('rough', 0.42), fibre=0.03)
        st.cyclorama(s.get('paper', '#141416'), depth=s.get('wall', 80), radius=30, mat=m)
        st.world('#2a3040', 0.02 * k, back='#050506')
        st.softbox('rim', tuple(s.get('rim', [26, 30, 30])), size=40, size_y=10, power=s.get('rim_power', 2400) * k, color='#cfd8ea')
        st.softbox('front', tuple(s.get('front', [-20, -60, 30])), size=60, size_y=40, power=s.get('front_power', 900) * k, color='#ffe6c8')
    else:
        raise SystemExit('unknown set ' + kind)
    for i, q in enumerate(s.get('lights', [])):  # extra sources of a shot, e.g. a strip that draws the top edge of the rear
        sz = q.get('size', [20, 20])
        st.softbox(f'extra-{i}', tuple(q['at']), target=tuple(q.get('to', (0, 0, 0))), size=sz[0], size_y=sz[1], power=q.get('power', 1000) * k,
                   color=q.get('color', '#ffffff'))
    for f in s.get('flags', []):                 # black cards: seen only in reflections, they keep glass and gloss dark
        o = st.plane('flag', (f[3], f[4] if len(f) > 4 else f[3]), tuple(f[:3]), mat=st.material('flag', '#050505', 0.9))
        st.aim(o, (0, 0, 0))
        o.rotation_euler.x += math.pi
        o.visible_camera = o.visible_diffuse = o.visible_shadow = False


# ---- cards -------------------------------------------------------------------------------------------------------
def pixels(img):
    import numpy as np
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1].copy()                    # top row first


def rows(alpha, x1, y0, y1):
    """Bands of rows that carry ink, left part of a drawing."""
    import numpy as np
    r = (alpha[y0:y1, :x1] > 0.08).sum(1)
    out, start = [], None
    for i, v in enumerate(r):
        if v and start is None:
            start = i
        if not v and start is not None:
            out.append((start + y0, i + y0))
            start = None
    return out


def panel_front(assets, out):
    """The front print of the style "panel" carries the line HANDHELD GAME SYSTEM under the wordmark, as the enclosure
    artwork does. The campaign names the product a terminal (make_art.py changed the rear only), so the line is replaced
    by PERSONAL AGENT TERMINAL, taken from the rear print and scaled by the ratio of the two wordmarks."""
    import numpy as np
    f = bpy.data.images.load(os.path.join(assets, 'art', 'panel-front.png'))
    b = bpy.data.images.load(os.path.join(assets, 'art', 'panel-back.png'))
    F, B = pixels(f), pixels(b)
    H, W = F.shape[:2]
    (fl0, fl1), (fs0, fs1) = rows(F[:, :, 3], W // 2, 0, H // 2)[:2]
    (bl0, bl1), (bs0, bs1) = rows(B[:, :, 3], W // 2, 0, H // 2)[:2]
    cols = lambda A, y0, y1: np.nonzero((A[y0:y1, :W // 2, 3] > 0.08).sum(0))[0]  # noqa: E731
    k = (fl1 - fl0) / (bl1 - bl0)
    bx = cols(B, bs0, bs1)
    m = 6
    patch = B[bs0 - m:bs1 + m, bx[0] - m:bx[-1] + m]
    ph, pw = patch.shape[:2]
    nh, nw = int(round(ph * k)), int(round(pw * k))
    tmp = bpy.data.images.new('patch', pw, ph, alpha=True)
    tmp.pixels.foreach_set(patch[::-1].ravel())
    tmp.scale(nw, nh)
    P = pixels(tmp)
    fx = cols(F, fs0, fs1)
    F[fs0 - m:fs1 + m, fx[0] - m:fx[-1] + m, 3] = 0.0            # the old line goes
    x = int(round(cols(F, fl0, fl1)[0] + (bx[0] - cols(B, bl0, bl1)[0]) * k - m * k))
    y = int(round(fs0 - m * k))
    reg = F[y:y + nh, x:x + nw]
    a = P[:, :, 3:4]
    reg[:, :, :3] = P[:, :, :3] * a + reg[:, :, :3] * (1 - a)
    reg[:, :, 3:4] = a + reg[:, :, 3:4] * (1 - a)
    os.makedirs(os.path.join(out, 'art'), exist_ok=True)
    path = os.path.join(out, 'art', 'panel-front.png')
    img = bpy.data.images.new('panel-front-fixed', W, H, alpha=True)
    img.pixels.foreach_set(F[::-1].ravel())
    img.filepath_raw, img.file_format = path, 'PNG'
    img.save()
    for i in (f, b, tmp, img):
        bpy.data.images.remove(i)
    return path


def pcb_material(card, face, q=None):
    """Solder mask and gold of the board drawing, as product.Card._pcb, but mapped on the plane of the imported mesh.

    The board GLB keeps its meshes in glTF axes: x along the board, y through it, z = board y. Card._pcb reads object
    x and y, so its drawing never reaches the board (the pictures showed a plain black board); here u = x / W, v = z / H.
    q (optional, from the shot): mask_rough, gold_rough, silk_rough, coat (clear coat of the mask). Without it the values
    are the ones of the exploded view."""
    q = q or {}
    b = product.Mat(f'pcb-{face}-mapped')
    s = b.node('ShaderNodeSeparateXYZ')
    b.link(b.obj, s.inputs[0])
    t = b.image(card.art('pcb-' + face), b.math('DIVIDE', s.outputs[0], card.W), b.math('DIVIDE', s.outputs[2], card.H), extension='EXTEND')
    c = b.node('ShaderNodeSeparateColor')
    b.link(t.outputs['Color'], c.inputs[0])
    gold = b.math('MULTIPLY', b.math('SUBTRACT', b.math('SUBTRACT', c.outputs[0], c.outputs[2]), 0.12), 6.0, clamp=True)
    light = b.math('GREATER_THAN', c.outputs[2], 0.45)
    b.link(b.mix(gold, t.outputs['Color'], product.srgb('#e2b35a')), b.p.inputs['Base Color'])
    b.link(gold, b.p.inputs['Metallic'])
    mr, gr, sr = q.get('mask_rough', 0.36), q.get('gold_rough', 0.28), q.get('silk_rough', 0.66)
    rough = b.math('ADD', mr, b.math('ADD', b.math('MULTIPLY', gold, gr - mr), b.math('MULTIPLY', light, sr - mr)))
    b.link(rough, b.p.inputs['Roughness'])
    if q.get('coat'):                            # the mask is a lacquer: a clear coat where neither gold nor legend is
        b.link(b.math('MULTIPLY', q['coat'], b.math('SUBTRACT', 1.0, b.math('MAXIMUM', gold, light), clamp=True)), b.p.inputs['Coat Weight'])
        b.p.inputs['Coat Roughness'].default_value = q.get('coat_rough', 0.12)
    bump = b.node('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.25
    bump.inputs['Distance'].default_value = 0.02
    b.link(b.math('ADD', gold, light), bump.inputs['Height'])
    b.link(bump.outputs[0], b.p.inputs['Normal'])
    return b.m


def place_card(card, c):
    x, y, z = (v * MM for v in (list(c.get('at', [0, 0])) + [0])[:3])
    pose, yaw = c.get('pose', 'lie'), c.get('yaw', 0)
    if pose == 'lie':                            # on its back, front up; rear face at the given height
        card.root.matrix_world = Matrix.Translation((x, y, z + 0.55)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ \
            Matrix.Rotation(math.radians(c.get('tilt', 0)), 4, 'X') @ Matrix.Rotation(math.radians(c.get('roll', 0)), 4, 'Y')
    elif pose in ('stand', 'back'):              # upright on its lower edge, front (stand) or rear (back) towards -Y
        st.upright(card, yaw + (180 if pose == 'back' else 0), c.get('lean', 0), 0, z=z + 2.88, x=x, y=y)
    elif pose == 'float':                        # free in the air: rotations about X, Y, Z in this order
        card.root.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ \
            Matrix.Rotation(math.radians(c.get('pitch', 0)), 4, 'Y') @ Matrix.Rotation(math.radians(c.get('tilt', 0)), 4, 'X')
    elif pose == 'edge':                         # lying on the table, seen on its upper edge: the edge faces +Z
        card.root.matrix_world = Matrix.Translation((x, y, z + 2.88 + 0.03)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ \
            Matrix.Rotation(math.radians(90), 4, 'X')
    bpy.context.view_layer.update()


def card_point(card, p):
    return card.body.matrix_world @ Vector(p)


def bounds(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs if o.type in ('MESH', 'CURVE', 'FONT') and not o.hide_render for c in o.bound_box]
    if not pts:
        return None
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def parents(o):
    out = []
    while o.parent:
        o = o.parent
        out.append(o)
    return out


def descendants(o):
    out = []
    for c in o.children:
        out.append(c)
        out += descendants(c)
    return out


# ---- camera ------------------------------------------------------------------------------------------------------
def camera(s, cards):
    c = s['cam']
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('camera')
    o = bpy.data.objects.new('camera', cam)
    sc.collection.objects.link(o)
    sc.camera = o
    cam.sensor_fit, cam.sensor_width, cam.clip_start, cam.clip_end = 'AUTO', 36.0, 0.05, 3000

    def where(q):
        if isinstance(q, dict):
            return card_point(cards[q.get('card', 0)], q['at'])
        return Vector(q) * MM
    t = where(c['look'])
    az, el = math.radians(c.get('az', 0)), math.radians(min(c.get('el', 20), 89.999))
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    lens = c.get('lens', 100)
    if c.get('ortho'):
        cam.type, cam.ortho_scale = 'ORTHO', c['ortho'] * MM
        dist = 120.0
    else:
        cam.lens = lens
        dist = c['field'] * lens / 36.0 * MM
    o.location = t + d * dist
    o.rotation_mode = 'QUATERNION'
    if c.get('el', 20) >= 89.9:                  # straight down: picture up is +Y, turned by the azimuth
        o.rotation_quaternion = Matrix.Rotation(az, 4, 'Z').to_quaternion() @ Matrix.Rotation(math.radians(c.get('roll', 0)), 4, 'Z').to_quaternion()
    else:
        o.rotation_quaternion = (-d).to_track_quat('-Z', 'Y') @ Matrix.Rotation(math.radians(c.get('roll', 0)), 4, 'Z').to_quaternion()
    cam.shift_x, cam.shift_y = c.get('shift', (0, 0))
    if c.get('fnum'):
        f = where(c.get('focus', c['look']))
        cam.dof.use_dof = True
        cam.dof.aperture_fstop = c['fnum'] / 100.0
        cam.dof.aperture_blades = 9
        cam.dof.focus_distance = (f - o.location).dot(-d)
    bpy.context.view_layer.update()
    return o


def project(cam, p):
    sc = bpy.context.scene
    v = world_to_camera_view(sc, cam, p)
    return [round(v.x * sc.render.resolution_x, 1), round((1 - v.y) * sc.render.resolution_y, 1)]


# ---- one picture -------------------------------------------------------------------------------------------------
KEYS = {'A': (77.27, 16.838, 5.6), 'B': (65.239, 10.177, 5.6), 'DPAD': (15.375, 17.513, 5.4), 'SELECT': (43.762, 5.993, 4.4), 'START': (51.738, 5.993, 4.4),
        'LIT': (48.375, 32.25, 4.0), 'LED': (47.75, 18.145, 4.0), 'STATUS': (78.5, 44.0, 4.0)}


def render(name, s, a):
    sc = st.reset()
    st.device(a.device, a.gpu)
    size = int(round(s.get('size', 2160) * a.scale / 2) * 2)
    st.quality(a.spp or s.get('spp', 256), size, s.get('ratio', '16x9'), preview=(a.spp or 999) < 40, exposure=s.get('exposure', 0),
               look=s.get('look', 'AgX - Medium High Contrast'), alpha=s.get('alpha', False))
    cards = []
    for c in s.get('cards', []):
        card = product.build(a.assets, c.get('scheme', 'warm'), c.get('symbol', 'cross'), board=c.get('board', True))
        for face in ('top', 'bottom'):
            o = card.objects.get('board:pcb-' + face)
            if o:
                o.data.materials.clear()
                o.data.materials.append(pcb_material(card, face, s.get('pcb')))
        if c.get('screen'):
            card.screen(os.path.join(a.assets, c['screen']), c.get('bright', 1.5))
        card.lights(c.get('leds', 0))
        card.glow(c.get('glow', 0))
        for k, v in (c.get('press') or {}).items():
            card.press(k, v)
        if c.get('explode'):
            card.explode(c['explode'], k=1.0)
        for n, v in (c.get('move') or {}).items():          # extra offsets of single parts, mm in the board frame
            card.parts[n].location = card.parts[n].location + Vector(v)
        for n, v in (c.get('layers') or {}).items():        # exploded view in layers: absolute offsets, mm in the board frame
            card.parts[n].location = Vector(v)
        if c.get('only_board'):
            for k, o in card.objects.items():
                o.hide_render = not (k.startswith('board:') or k in c.get('keep', []))
        for n in c.get('hide', []):
            for k, o in card.objects.items():
                if k == n or k.startswith(n + ':') or (n.endswith('*') and k.startswith(n[:-1])):
                    o.hide_render = True
        place_card(card, c)
        if c.get('drop'):                        # let what is shown rest on the paper: its lowest visible point at z = 0
            b = bounds([o for o in descendants(card.root) if not o.hide_render and not any(p.hide_render for p in parents(o))])
            if b:
                card.root.matrix_world = Matrix.Translation((0, 0, -b[0].z + c.get('drop_gap', 0.0) * MM)) @ card.root.matrix_world
                bpy.context.view_layer.update()
        cards.append(card)
    props = {}
    for q in s.get('props', []):
        if q['kind'] == 'cassette':
            props[q.get('id', 'cassette')] = cassette(q['at'], q.get('yaw', 0))
        elif q['kind'] == 'bankcard':
            props[q.get('id', 'bankcard')] = bankcard(q['at'], q.get('yaw', 0), q.get('color', '#3a4250'))
    light_set(s, s.get('k', 1.0))
    if s.get('alpha'):                           # only the objects and their shadow on the paper are kept
        for o in bpy.data.objects:
            if o.name.startswith(('paper', 'cyclorama')):
                o.is_shadow_catcher = s.get('shadow', True)
                o.visible_camera = s.get('shadow', True)
    bpy.context.view_layer.update()
    cam = camera(s, cards)
    out = os.path.join(a.out, name + '.png')
    sc.render.filepath = out
    info = {'name': name, 'width': sc.render.resolution_x, 'height': sc.render.resolution_y, 'cards': [], 'props': {}}
    for i, card in enumerate(cards):
        W, H = card.W, card.H
        o = card.P['gap'] + card.P['wall']
        e = {'scheme': card.scheme, 'keys': {k: project(cam, card_point(card, v)) for k, v in KEYS.items()},
             'outline': [project(cam, card_point(card, (x, y, 3.9))) for x, y in ((-o, -o), (W + o, -o), (W + o, H + o), (-o, H + o))],
             'parts': {}, 'points': {k: project(cam, card_point(card, v)) for k, v in (s.get('points') or {}).items()}}
        for pid, emp in card.parts.items():
            b = bounds([x for x in descendants(emp) if not x.hide_render])
            if b:
                lo, hi = b
                e['parts'][pid] = {'c': project(cam, (lo + hi) / 2), 'box': [project(cam, Vector((x, y, z))) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]}
        info['cards'].append(e)
    for pid, (root, (W, H, T)) in props.items():
        bpy.context.view_layer.update()
        info['props'][pid] = {'outline': [project(cam, root.matrix_world @ Vector((x * MM, y * MM, T * MM))) for x, y in ((-W / 2, -H / 2), (W / 2, -H / 2), (W / 2, H / 2), (-W / 2, H / 2))]}
    if cam.data.type == 'ORTHO':
        info['px_per_mm'] = round(max(info['width'], info['height']) / (cam.data.ortho_scale / MM), 4)
    bpy.ops.render.render(write_still=True)
    json.dump(info, open(os.path.join(a.out, name + '.json'), 'w'), indent=1)
    print('PRODUCT', name, out, flush=True)


def main():
    a = args()
    os.makedirs(a.out, exist_ok=True)
    if a.art_extra:
        a.assets = overlay(a.assets, a.art_extra, a.out)
    fixed = {'panel-front': panel_front(a.assets, a.out)}
    art = product.Card.art
    product.Card.art = lambda self, n: fixed.get(n) or art(self, n)
    shots = json.load(open(a.shots, encoding='utf-8'))
    for name in a.only.split(','):
        render(name, shots[name], a)


main()
