"""Photographs of the poster series "product": the object, its light, its ground and its shadow in one picture.

    python3 plates_shots.py <display pages>                     writes plates.json, the shot list
    python3 year.py year.png                                    the handwriting on the cassette label
    blender -b --factory-startup -P plates.py -- --assets DIR --shots plates.json --only size-stack-zh,nine --out DIR
            [--scale .35] [--spp 64] [--art-extra DIR]          (nine: Sage Pebble needs the textures of art_extra.py)
    python3 finish.py DIR size-stack-zh nine                    JPEG and points for the pages, in ../img
    spec-front, spec-edge: cut-outs, with cutout.py --shadow .62 before finish.py

Shot format, props and materials are those of studio/blender/product_stills.py, which is loaded here without its last line and
stays as it is. A JPEG is written beside every PNG without transparency.
"""
import os
import sys
import types

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = next(d for d in (HERE, os.path.join(HERE, '..', '..', '..', 'studio', 'blender')) if os.path.exists(os.path.join(d, 'product_stills.py')))
sys.path.insert(0, SRC)
ps = types.ModuleType('product_stills')
ps.__file__ = os.path.join(SRC, 'product_stills.py')
exec(compile(open(ps.__file__, encoding='utf-8').read().rsplit('\nmain()', 1)[0], ps.__file__, 'exec'), ps.__dict__)

import bpy  # noqa: E402

render, quality, NOW = ps.render, ps.st.quality, {}


def view(*a, **k):
    """studio.quality, then the view transform of the shot, if it names one ("view", "look")."""
    quality(*a, **k)
    v = bpy.context.scene.view_settings
    if NOW.get('view'):
        v.view_transform, v.look = NOW['view'], NOW.get('look', 'None')
        v.exposure = NOW.get('exposure', 0)


ps.st.quality = view
cassette = ps.cassette


def written(at, yaw=0.0, label='#ece4d2'):
    """The cassette of product_stills.py with flat faces on shell and label (their cut-outs left the shading uneven) and the
    year on the label, written by hand (hand.py): 1988, the tape of the key visual."""
    root, size = cassette(at, yaw, label)
    for o in root.children:
        if o.name.startswith(('cassette-paper', 'cassette-body', 'cassette-head')):
            o.data.polygons.foreach_set('use_smooth', [False] * len(o.data.polygons))
            for m in o.modifiers:
                if m.type == 'BEVEL':
                    m.harden_normals = False
    f = os.path.join(HERE, 'year.png')
    if os.path.exists(f):
        k, x0, base = 1.06, -32.0, 14.9                        # size of the writing, its left edge and the rule it stands on, mm
        w, h, z = 34 * k, 12 * k, size[2] + .13
        top = base + 9.6 * k
        me = bpy.data.meshes.new('cassette-year')
        me.from_pydata([((x) * ps.MM, y * ps.MM, z * ps.MM) for x, y in ((x0, top - h), (x0 + w, top - h), (x0 + w, top), (x0, top))], [], [(0, 1, 2, 3)])
        uv = me.uv_layers.new(name='UVMap')
        for i, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
            uv.data[i].uv = q
        m = bpy.data.materials.new('cassette-year')
        m.use_nodes = True
        t, p = m.node_tree, m.node_tree.nodes['Principled BSDF']
        i = t.nodes.new('ShaderNodeTexImage')
        i.image = bpy.data.images.load(f)
        t.links.new(i.outputs['Color'], p.inputs['Base Color'])
        t.links.new(i.outputs['Alpha'], p.inputs['Alpha'])
        p.inputs['Roughness'].default_value = .5
        me.materials.append(m)
        o = bpy.data.objects.new('cassette-year', me)
        bpy.context.scene.collection.objects.link(o)
        o.parent = root
        o.visible_shadow = False
    return root, size


ps.cassette = written


def halo(b, q):
    """The light of the cross as an eye or a lens sees it at night: warm at the edge, a soft spill around it. q: strength."""
    import numpy as np
    import OpenImageIO as o
    x = b.get_pixels(o.FLOAT)[..., :3]
    lin = np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
    m = np.clip((lin.min(2) - .62) / .3, 0, 1)

    def soft(v, r):                                      # three passes of a box: close to a Gaussian of radius r px
        n = max(1, int(r))
        for _ in range(3):
            for ax in (0, 1):
                c = np.cumsum(np.pad(v, [(n + 1, n) if i == ax else (0, 0) for i in (0, 1)], mode='edge'), axis=ax, dtype=np.float64)
                v = ((c[2 * n + 1:] - c[:-2 * n - 1]) if ax == 0 else (c[:, 2 * n + 1:] - c[:, :-2 * n - 1])) / (2 * n + 1)
        return v
    u = x.shape[1] / 1000 if x.shape[1] < x.shape[0] else x.shape[0] / 1000     # radii in thousandths of the short side
    warm = np.array([1.0, .70, .40])
    lin = lin * (1 - m[..., None] * np.array([0, .045, .14]))
    lin += q * (.55 * soft(m, 2.2 * u) + .34 * soft(m, 9 * u) + .30 * soft(m, 34 * u))[..., None] * warm
    x = np.clip(np.where(lin <= .0031308, lin * 12.92, 1.055 * np.clip(lin, 0, None) ** (1 / 2.4) - .055), 0, 1)
    out = o.ImageBuf(o.ImageSpec(x.shape[1], x.shape[0], 3, o.UINT8))
    out.set_pixels(o.ROI(), np.ascontiguousarray(x.astype('float32')))
    return out


def one(name, s, a):
    NOW.clear()
    NOW.update(s)
    render(name, s, a)
    import OpenImageIO as o
    b = o.ImageBuf(os.path.join(a.out, name + '.png'))
    if s.get('halo'):
        b = halo(b, s['halo'])
    if b.spec().nchannels == 3 or b.spec().alpha_channel < 0:
        b = o.ImageBufAlgo.channels(b, (0, 1, 2))
        b.specmod().attribute('Compression', 'jpeg:94')
        b.write(os.path.join(a.out, name + '.jpg'), 'uint8')


ps.render = one
if __name__ == '__main__':
    ps.main()
