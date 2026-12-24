"""Still "Life cards on the table" of the poster series "cards": paper cards, a pencil and the ANet Card on walnut, afternoon light.

    blender -b --factory-startup -P table.py -- --assets DIR --faces DIR --ui DIR --only table-wide-zh,table-tall-zh --out DIR [--scale .4] [--spp 64]

--faces: the pictures of the card maker, <lang>-<scene>.png, 228 x 272 pixels (as for the film, studio/blender/cardfilm.py);
--ui: the display pages, <lang>/rec.png, the recording page at 00:20 (rec/0125.png of studio/ui/pages.py). The posters use
../img/<name>.jpg, JPEG of quality 88. Lengths in mm, x to the right, y up; one unit is 10 mm. The table, the window and the
leaves are those of the film.
"""
import argparse
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = next(d for d in (HERE, os.path.join(HERE, '..', '..', '..', 'studio', 'blender')) if os.path.exists(os.path.join(d, 'studio.py')))
sys.path.insert(0, SRC)
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
import product  # noqa: E402
import studio as st  # noqa: E402

MM = .1
W, H, CUT, THICK = 60.0, 60.0 * 272 / 228, 60.0 * 18 / 228, .55
FACES = {'zh': ['summer-night', 'bike', 'train', 'braise', 'addressbook', 'dishes', 'letter', 'backseat'],
         'en': ['candles', 'dog', 'tape', 'handwriting', 'snow', 'allotment', 'seawall', 'paypacket']}
# wide: the lower left stays bare wood, the place of the label of generated content; tall: the words of the poster stand below the
# card, so the pencil lies across, between the card and the words
LAY = {'wide': dict(ratio='1x1', size=2600, device=dict(at=[10, -10], turn=-5), pencils=[dict(at=[90, -87], turn=31)],
                    at=[(-64, 58, 3), (8, 64, -2), (81, 54, 4), (-77, -18, -4), (105, -25, 3), (37, -87, 2.5), (106, -112, -3)],
                    cam=dict(look=[6, -6], field=202, el=78, lens=85, fnum=11)),
       'tall': dict(ratio='9x16', size=2160, device=dict(at=[5, -10], turn=-5), pencils=[dict(at=[72, -50], turn=84, z=1.2)],
                    at=[(-50, 54, 3), (22, 66, -2), (93, 56, 4), (-80, -28, -4), (93, -24, 3), (-26, 135, 2.5), (50, 145, 3.5), (-98, 130, 4)],
                    cam=dict(look=[3, -58], field=296, el=80, lens=85, fnum=11))}
# view: the transform of the product series (product/tools/plates.py), so that body, keys and card colours are those of the design data
LIGHT = dict(sun=[132, 37, 7.0], warm=[1.0, .87, .70], sky=['#c4d2ea', .33], bars=[-3, 22], rails=[12], leaves=[[-7, -3, 4, 3, 80], [13, 5, 3, 4, 60]],
             view='Khronos PBR Neutral', exposure=-.35)


def shots():
    """table-wide-zh, table-wide-en, table-tall-zh, table-tall-en"""
    return {f'table-{n}-{g}': dict(q, **LIGHT, lang=g, cards=[dict(face=FACES[g][i], at=[x, y], turn=t) for i, (x, y, t) in enumerate(q['at'])]) for g in FACES for n, q in LAY.items()}


def paper(name, face=None):
    m = st.material(name, '#e9e6df', rough=.72)
    t, p = m.node_tree, m.node_tree.nodes['Principled BSDF']
    p.inputs['Specular IOR Level'].default_value = .22             # uncoated board: the dark cards stay dark in the sun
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
    if face:
        i = t.nodes.new('ShaderNodeTexImage')
        i.interpolation, i.extension = 'Closest', 'EXTEND'
        i.image = bpy.data.images.load(face)
        i.image.colorspace_settings.name = 'sRGB'
        t.links.new(co.outputs['UV'], i.inputs[0])
        t.links.new(i.outputs[0], p.inputs['Base Color'])
    return m


def card(name, face, x, y, turn, z, edge, bend=.9):
    """A sheet of heavy paper with the cut corner, slightly bent (mm at the corners), so that light and shadow vary along it."""
    n, w, h = 24, W / 2, H / 2
    me = bpy.data.meshes.new(name)
    v, f, uvs = [], [], []
    for lay in (0, 1):
        for j in range(n + 1):
            for i in range(n + 1):
                px, py = -w + W * i / n, -h + H * j / n
                d = (px + w) + (h - py)                                          # the cut corner at the upper left
                if d < CUT:
                    s = (CUT - d) / 2
                    px, py = px + s, py - s
                q = bend * (.65 * (px / w) ** 2 + .35 * (px / w) * (py / h))
                v.append((px * MM, py * MM, (q + THICK * lay) * MM))
                uvs.append((px / W + .5, py / H + .5))
    k = n + 1
    for j in range(n):
        for i in range(n):
            a = j * k + i
            f.append((a, a + k, a + k + 1, a + 1))
            b = k * k + a
            f.append((b, b + 1, b + k + 1, b + k))
    rim = [i for i in range(k)] + [j * k + n for j in range(1, k)] + [n * k + i for i in range(n - 1, -1, -1)] + [j * k for j in range(n - 1, 0, -1)]
    for a, b in zip(rim, rim[1:] + rim[:1]):
        f.append((a, b, b + k * k, a + k * k))
    me.from_pydata(v, [], f)
    me.materials.append(paper('face-' + name, face))
    me.materials.append(edge)
    uv = me.uv_layers.new(name='UVMap')
    tops = set()
    for i, p in enumerate(me.polygons):
        top = i < 2 * n * n and i % 2 == 1
        p.material_index = 0 if top else 1
        p.use_smooth = top
        for l in p.loop_indices:
            uv.data[l].uv = uvs[me.loops[l].vertex_index]
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = (x * MM, y * MM, z * MM), (0, 0, math.radians(turn))
    return o


def pencil(x, y, turn, color='#74202f', z=0):
    paint, wood, lead, brass, rub = (st.material('paint', color, rough=.30), st.material('cedar', '#d8b184', rough=.7), st.material('lead', '#2b2b2e', rough=.4), st.material('ferrule', '#c8a45a', rough=.3, metal=1.0), st.material('rubber', '#c98f86', rough=.9))

    def rod(name, r0, r1, length, at, mat, sides=6):
        bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r0, radius2=r1, depth=length, location=at, rotation=(math.radians(-90), 0, 0))
        o = bpy.context.object
        o.name = name
        o.data.materials.append(mat)
        return o
    pen = bpy.data.objects.new('pencil', None)
    bpy.context.scene.collection.objects.link(pen)
    for part in (rod('pencil', .35, .35, 9.6, (0, -2.5, .33), paint), rod('ferrule', .36, .36, 1.0, (0, -7.8, .33), brass, 32), rod('rubber', .33, .33, .6, (0, -8.55, .33), rub, 32),
                 rod('cedar', .345, .09, 1.7, (0, 3.15, .33), wood, 24), rod('lead', .09, .015, .34, (0, 4.17, .33), lead, 16)):
        part.parent = pen
    pen.location, pen.rotation_euler = (x * MM, y * MM, z * MM), (0, 0, math.radians(turn))


def window(s):
    """Low sun through a window with one cross and the leaves of a tree in front of it."""
    g, dark = random.Random(s.get('seed', 4)), st.material('gobo', '#000000', rough=1)
    az, up = math.radians(s['sun'][0]), math.radians(s['sun'][1])
    d = Vector((math.cos(az) * math.cos(up), math.sin(az) * math.cos(up), math.sin(up)))
    holder = bpy.data.objects.new('window', None)
    bpy.context.scene.collection.objects.link(holder)
    holder.location = d * 60 + Vector((s.get('slide', (0, 0))[0] * MM, s.get('slide', (0, 0))[1] * MM, 0))
    holder.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()

    def bar(size, at, turn=(0, 0, 0)):
        o = st.plane('bar', 1.0, mat=dark)
        o.scale, o.location, o.rotation_euler, o.parent, o.visible_camera = (size[0], size[1], 1), (at[0], at[1], 0), turn, holder, False
    for x in s.get('bars', [-10.5, 10.5]):
        bar((1.3, 90), (x, 0))
    for y in s.get('rails', [7.5]):
        bar((90, 1.2), (0, y))
    for cx, cy, sx, sy, many in s.get('leaves', []):
        for _ in range(many):
            bar((g.uniform(.5, 1.5), g.uniform(.25, .6)), (g.gauss(cx, sx), g.gauss(cy, sy)), (g.uniform(-.7, .7), g.uniform(-.7, .7), g.uniform(0, 6.3)))
    l = bpy.data.lights.new('sun', 'SUN')
    l.angle, l.energy, l.color = math.radians(s.get('soft', 1.1)), s['sun'][2], tuple(s.get('warm', (1.0, .82, .60)))
    o = bpy.data.objects.new('sun', l)
    bpy.context.scene.collection.objects.link(o)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = (-d).to_track_quat('-Z', 'Y')
    sky = s.get('sky', ['#cfd9ea', .55])
    st.world(color=sky[0], strength=sky[1])


def main():
    p = argparse.ArgumentParser()
    for n in ('--assets', '--faces', '--ui', '--only', '--out'):
        p.add_argument(n, required=True)
    p.add_argument('--scale', type=float, default=1)
    p.add_argument('--spp', type=int)
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    todo = shots()
    for name in a.only.split(','):
        s = todo[name]
        sc = st.reset()
        st.device('OPTIX', None)
        size = int(round(s.get('size', 2160) * a.scale / 2) * 2)
        st.quality(a.spp or s.get('spp', 256), size, s['ratio'])
        v = sc.view_settings
        v.view_transform, v.look, v.exposure = s['view'], 'None', s['exposure']
        st.plane('table', 600, mat=st.textured('table', os.path.join(a.assets, 'cc0', 'tex'), 'american_walnut_veneer', scale=.03, tint=s.get('tint', '#c08a5e'), bump=.8))
        edge = paper('edge')
        for i, c in enumerate(s['cards']):
            card(f'card{i}', os.path.join(a.faces, f'{s["lang"]}-{c["face"]}.png'), c['at'][0], c['at'][1], c.get('turn', 0), c.get('z', .05), edge, c.get('bend', .9))
        q = s['device']
        dev = product.build(a.assets, q.get('scheme', 'warm'), 'cross')
        dev.screen(os.path.join(a.ui, s['lang'], 'rec.png'), 1.5)
        dev.lights(.35)
        st.lying(dev, yaw=q.get('turn', 0), z=q.get('z', .56), x=q['at'][0] * MM, y=q['at'][1] * MM)
        for x in s.get('pencils', []):
            pencil(*x['at'], x.get('turn', 0), x.get('color', '#74202f'), x.get('z', 0))
        window(s)
        cam = bpy.data.cameras.new('camera')
        o = bpy.data.objects.new('camera', cam)
        sc.collection.objects.link(o)
        sc.camera = o
        c = s['cam']
        cam.sensor_fit, cam.sensor_width, cam.lens = 'AUTO', 36.0, c.get('lens', 85)
        el, az = math.radians(c.get('el', 80)), math.radians(c.get('az', 0))
        d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
        t = Vector((c['look'][0] * MM, c['look'][1] * MM, 0))
        o.location = t + d * (c['field'] * cam.lens / 36.0 * MM)
        o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        if c.get('fnum'):
            cam.dof.use_dof, cam.dof.aperture_fstop, cam.dof.focus_distance = True, c['fnum'] / 100.0, (o.location - t).length - .6
        out = os.path.join(a.out, name + '.png')
        sc.render.filepath = out
        bpy.ops.render.render(write_still=True)
        import OpenImageIO as oi
        b = oi.ImageBufAlgo.channels(oi.ImageBuf(out), (0, 1, 2))
        b.specmod().attribute('Compression', 'jpeg:94')
        b.write(os.path.join(a.out, name + '.jpg'), 'uint8')
        json.dump({'name': name, 'width': sc.render.resolution_x, 'height': sc.render.resolution_y}, open(os.path.join(a.out, name + '.json'), 'w'))
        print('PRODUCT', name, out, flush=True)


if __name__ == '__main__':
    main()
