"""Close view of the display while a request is answered: read, move to "Allow", confirm, sent. For the ad "Permission".

    blender -b --factory-startup -P askshot.py -- --assets DIR --lang en --ratio 9x16 --out DIR [--frames 0-71] [--step 1] [--spp 64]

The card lies on a painted bedside table at night; only a little window light and the display itself. The pages are
assets/ui/ask2-<lang>/<focus>-<seconds left>.png and sent-<seconds left>.png, made by ui/pages.py. The clip has 3 seconds.
--plan long: the version of the film "2 a.m.", 5.2 seconds; the choice moves at 0.98 s and the answer is sent at 3.13 s, on the
sounds of the film. The clock goes on from the first shot of that film (film/cards.json, night): 4:52 when the display lights up
at 0.6 s of the film, 4:45 when this shot begins at 7.9 s.
"""
import argparse
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
import product  # noqa: E402
import studio as st  # noqa: E402

FPS, LENGTH = 24, 72
PAGES = [(0, '0-292'), (18, '0-291'), (27, '1-291'), (42, '1-290'), (50, 'sent-290')]      # first frame of every page
LONG = [(0, '0-285'), (17, '0-284'), (24, '1-284'), (41, '1-283'), (65, '1-282'), (75, 'sent-282')]


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--assets', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--lang', default='en')
    p.add_argument('--ratio', default='9x16')
    p.add_argument('--scheme', default='warm')
    p.add_argument('--frames', default=None)
    p.add_argument('--plan', default='short', choices=['short', 'long'])
    p.add_argument('--step', type=int, default=1)
    p.add_argument('--size', type=int, default=1080)
    p.add_argument('--spp', type=int, default=64)
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    pages, length = (LONG, 125) if a.plan == 'long' else (PAGES, LENGTH)
    sc = st.reset(FPS)
    st.device()
    st.quality(a.spp, a.size, a.ratio, noise=.015, exposure=.2)
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    paint = st.material('paint', '#bdbab2', rough=.46)
    t = paint.node_tree
    n, b = t.nodes.new('ShaderNodeTexNoise'), t.nodes.new('ShaderNodeBump')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = 1.4, 9
    b.inputs['Strength'].default_value, b.inputs['Distance'].default_value = .25, .05
    t.links.new(n.outputs[0], b.inputs['Height'])
    t.links.new(b.outputs[0], t.nodes['Principled BSDF'].inputs['Normal'])
    st.plane('table', 200, mat=paint)
    c = product.build(a.assets, a.scheme, 'cross')
    st.lying(c, yaw=-6, z=.56)
    st.world(color='#5b74b4', strength=.10)
    st.softbox('window', (-26, 22, 20), (0, 0, 0), 14, 20, 3400, '#a4b4e2')
    st.softbox('lamp', (30, 30, 14), (0, 0, 0), 5, 5, 1100, '#ffb272')
    seq = os.path.join(a.out, 'pages')
    os.makedirs(seq, exist_ok=True)
    for f in range(length):
        page = [q for s, q in pages if f >= s][-1]
        o = os.path.join(seq, f'{f + 1:04d}.png')
        if os.path.lexists(o):
            os.unlink(o)
        os.symlink(os.path.abspath(os.path.join(a.assets, 'ui', f'ask2-{a.lang}', page + '.png')), o)
    c.screen(os.path.join(seq, '0001.png'), 2.4, sequence=(1, length, 0))
    c.lights(.35)
    bpy.context.view_layer.update()
    lit = c.objects['display'].matrix_world @ c.objects['display'].data.vertices[0].co
    far = c.objects['display'].matrix_world @ c.objects['display'].data.vertices[2].co
    mid = (lit + far) / 2
    rig = st.Rig(85)
    tall = a.ratio == '9x16'
    for f in range(length):
        x = f / FPS * LENGTH / length                       # the same small way of the camera, whatever the length
        k = 1 - .035 * x / 3
        rig.place(-5 + 1.0 * x + .25 * math.sin(x * 2.1), 58, (15.6 if tall else 12.6) * k, (mid.x + .02 * math.sin(x * 1.7), mid.y - (.35 if tall else .32 if a.plan == 'long' else .1), mid.z), fstop=.16, focus=tuple(mid), frame=f + 1)
    first, last = (int(v) for v in (a.frames or f'0-{length - 1}').split('-'))
    sc.frame_start, sc.frame_end, sc.frame_step = first + 1, last + 1, a.step
    sc.render.filepath = os.path.join(a.out, '####')
    sc.render.use_overwrite = False
    st.check_pictures()
    bpy.ops.render.render(animation=True)
    print('DONE', a.lang, a.ratio, flush=True)


main()
