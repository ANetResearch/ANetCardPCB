"""The four colourways of the page for overseas readers, photographed in the manner of the owner's four-panel reference:
the card stands on a greige sweep, turned a little to the left, soft light from the upper right, matte plastic.

    blender -b --factory-startup -P colour_stills.py -- --assets DIR --out DIR [--only cream,smoke] [--size 1200] [--spp 256] [--ratio 3x2]

Geometry, print and display are the exact model of product.py; only the four colour schemes of the page are made here:
cream, two-tone (grey body, cream front), lilac-grey and smoke (a translucent shell that lets the board be seen).
"""
import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import product  # noqa: E402
import studio as st  # noqa: E402

KEYS = dict(dpad='#27262f', ab='#702743', ss='#716e74', ink='#4b484e')
LOOKS = {
    'cream': dict(KEYS, front='#e3d6c4', rear='#e3d6c4', bezel='#6f696f'),
    'two-tone': dict(KEYS, front='#e3d6c4', rear='#625f66', walls='#625f66', bezel='#6f696f'),
    'lilac-grey': dict(KEYS, front='#887f85', rear='#827a7f', bezel='#5d585e'),
    'smoke': dict(KEYS, front='#a3a3a9', rear='#97969c', bezel='#645f65', ink='#f1efec', clear=True),
}


def assets_with(assets, out):
    """The shared assets plus the four schemes: the prints are those of "warm"; smoke gets light letters."""
    d = os.path.join(out, '_assets')
    os.makedirs(os.path.join(d, 'art'), exist_ok=True)
    for n in os.listdir(assets):
        if n != 'art' and not os.path.lexists(os.path.join(d, n)):
            os.symlink(os.path.join(os.path.abspath(assets), n), os.path.join(d, n))
    for n in os.listdir(os.path.join(assets, 'art')):
        if n != 'schemes.json' and not os.path.lexists(os.path.join(d, 'art', n)):
            os.symlink(os.path.join(os.path.abspath(assets), 'art', n), os.path.join(d, 'art', n))
    s = json.load(open(os.path.join(assets, 'art', 'schemes.json'), encoding='utf-8'))
    for name, c in LOOKS.items():
        s['page-' + name] = dict(s['warm'], colors=dict(s['warm']['colors'], **{k: v for k, v in c.items() if k not in ('clear', 'walls')}))
        for part in ('front', 'letters', 'side', 'back'):
            a, b = os.path.join(assets, 'art', f'warm-{part}.png'), os.path.join(d, 'art', f'page-{name}-{part}.png')
            t = f'{b[:-4]}.{os.getpid()}.png'                    # written aside and moved: another process may read the picture at this moment
            if 'ink' not in c:
                os.symlink(os.path.abspath(a), t)
                os.replace(t, b)
                continue
            img = bpy.data.images.load(os.path.abspath(a))
            import numpy as np
            p = np.empty(len(img.pixels), np.float32)
            img.pixels.foreach_get(p)
            p = p.reshape(-1, 4)
            p[:, :3] = [int(c['ink'][i:i + 2], 16) / 255 for i in (1, 3, 5)]
            img.pixels.foreach_set(p.ravel())
            img.filepath_raw, img.file_format = t, 'PNG'
            img.save()
            os.replace(t, b)
    t = os.path.join(d, 'art', f'schemes.{os.getpid()}.json')
    with open(t, 'w', encoding='utf-8') as f:
        json.dump(s, f)
    os.replace(t, os.path.join(d, 'art', 'schemes.json'))
    return d


def dress(card, look):
    """What a colour scheme cannot say: matte keys, a grey body behind a cream front, the translucent shell."""
    card.mats['ab'].set(Roughness=0.42, Coat_Weight=0.0, IOR=1.48)
    card.mats['dpad'].set(Roughness=0.52)
    card.mats['clear'].set(Base_Color=st.srgb('#e4e1dd'), Roughness=0.34, IOR=1.45, Transmission_Weight=0.62)          # light pipes at rest: milky, not paper white
    for k in ('front', 'rear'):
        b = card.mats[k]                                         # moulded grain on the flat areas only: on a chamfer of half a millimetre it looks like dirt
        n = (2, 1) if k == 'front' else (2, -1)
        flat = b.math('ADD', b.facing(*n, 0.97), b.math('SUBTRACT', 1.0, b.facing(*n, 0.25)), clamp=True)
        b.link(b.math('MULTIPLY', flat, 0.24), b.bump.inputs['Strength'])
        card.mats[k].bump.inputs['Distance'].default_value = 0.016
        card.mats[k].set(Roughness=0.56)
    fr = [n for n in card.mats['lens'].t.nodes if n.type == 'FRESNEL'][0]                 # the window stays black: no haze of the studio on glass and panel
    fr.inputs[0].default_value = 1.12
    for m in (card.screen_mat.p, card.objects['module'].data.materials[0].node_tree.nodes['Principled BSDF']):
        m.inputs['Specular IOR Level'].default_value = 0.0
    if look.get('walls'):
        b = card.mats['front']
        src = b.p.inputs['Base Color'].links[0].from_socket
        z = b.node('ShaderNodeSeparateXYZ')
        b.link(b.obj, z.inputs[0])
        front = b.math('MULTIPLY', b.facing(2, 1, 0.45), b.math('GREATER_THAN', z.outputs[2], 2.6))       # the face and its rounded edge, not the chamfers of the openings
        b.link(b.mix(front, st.srgb(look['walls']), src), b.p.inputs['Base Color'])
    if look.get('clear'):
        for k in ('front', 'rear'):                                                # a frosted sheet: part of the light is scattered in it, the rest goes through and is blurred
            b = card.mats[k]
            b.set(Roughness=0.31, IOR=1.28, Transmission_Weight=0.84, Specular_IOR_Level=0.6)
            t, path = b.node('ShaderNodeBsdfTransparent'), b.node('ShaderNodeLightPath')          # lamps reach the board: no noise from refracted light
            t.inputs[0].default_value = (.86, .855, .85, 1)
            m = b.node('ShaderNodeMixShader')
            b.link(path.outputs['Is Shadow Ray'], m.inputs[0])
            b.link(b.p.outputs[0], m.inputs[1])
            b.link(t.outputs[0], m.inputs[2])
            b.link(m.outputs[0], b.out.inputs['Surface'])

def light(k=1.0):
    ground = '#e6e0dc'
    st.cyclorama(ground, depth=60, radius=26, mat=st.material('ground', ground, 0.72))
    st.world('#efecea', 0.36 * k, back=ground)
    st.softbox('key', (36, -30, 34), size=15, size_y=15, power=34000 * k, color='#fffaf2')
    st.softbox('fill', (-40, -44, 22), size=50, size_y=40, power=1800 * k, color='#f6f4f4')
    st.softbox('top', (6, 14, 46), size=50, size_y=16, power=5200 * k, color='#ffffff')
    st.softbox('wall', (4, 26, 64), target=(0, 62, 20), size=100, size_y=16, power=27000 * k, color='#fffdfb', spread=95)          # the sweep behind the card stays light


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--assets', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--only', default=','.join(LOOKS))
    p.add_argument('--size', type=int, default=1200)
    p.add_argument('--spp', type=int, default=256)
    p.add_argument('--ratio', default='3x2')
    p.add_argument('--yaw', type=float, default=23)
    p.add_argument('--el', type=float, default=9)
    p.add_argument('--fill', type=float, default=.80)
    p.add_argument('--screen', default='ui/boot.png')
    p.add_argument('--k', type=float, default=1.0)
    p.add_argument('--size-share', type=float, default=0, help='camera of the page: 4:3 frame, 22 degrees high, the card takes this share of its width')
    p.add_argument('--name', default='', help='name of the pose, added to the file name')
    p.add_argument('--leds', type=float, default=0)
    p.add_argument('--ev', type=float, default=0.0)
    p.add_argument('--gpu', type=int)
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    os.makedirs(a.out, exist_ok=True)
    assets = assets_with(a.assets, a.out)
    for name in a.only.split(','):
        sc = st.reset()
        st.device('AUTO', a.gpu)
        st.quality(a.spp, a.size, a.ratio, preview=a.spp < 60, look='AgX - High Contrast', exposure=a.ev)
        if LOOKS[name].get('clear'):
            sc.cycles.transmission_bounces, sc.cycles.max_bounces = 12, 16
        card = product.build(assets, 'page-' + name, 'cross', board=True)
        dress(card, LOOKS[name])
        card.screen(os.path.join(assets, a.screen), 1.5)
        card.lights(a.leds)
        card.glow(0)
        st.upright(card, a.yaw, 0, 0, z=2.88 + .02)
        bpy.context.view_layer.update()
        light(a.k)
        rig = st.Rig(lens=95)
        pts = st.corners(card)
        mid = sum((q for q in pts), pts[0] * 0) / len(pts)
        if a.size_share:                                         # the camera of launch/site/src/js/scene/stage.js
            half = math.tan(math.radians(11)) * 4 / 3
            rig.place(0, a.el, 8.92 / (a.size_share * 2 * half), target=mid, lens=18 / half)
        else:
            d = rig.fit(pts, 0, a.el, target=mid, fill=a.fill, fill_h=.84)
            rig.place(0, a.el, d, target=mid, shift=(0.012, -0.01), fstop=16 / 100 * 1.0, focus=mid)
        sc.render.filepath = os.path.join(a.out, f'{name}-{a.name or a.ratio}.png')
        st.check_pictures()
        bpy.ops.render.render(write_still=True)
        print('COLOUR', name, sc.render.filepath, flush=True)


if __name__ == '__main__':
    main()
