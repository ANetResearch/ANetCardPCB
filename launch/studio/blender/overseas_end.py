"""Last scene of the film "Small things count.": the cream card alone on the greige sweep of colour_stills.py.

    blender -b --factory-startup -P overseas_end.py -- --assets DIR --ui DIR --out DIR --ratio 16x9 [--cut end15] [--lang fr]
        [--frames 1,40,190] [--part 1/2] [--size 1080] [--spp 192]

Hold, talk, let go, written. The picture begins close to the A key: one sees it go down and the gap around it close. The five lights
answer the four notes of the sound mark while the camera goes back until the card stands whole beside the type; A comes up, the lights
go out, and the entry stands on the display. Light, materials and colours are those of the reference still (colour_stills.py).

--ui: the folder "ui" of films/overseas/pages.py. <cut>.json there holds the times, and for every frame the six light values and, for each
language, the page and its brightness. The pages themselves lie beside it.
The film exists in three languages; only the written page differs. "en" is rendered in full; for another language (--lang) only the
window of the display is rendered (black around it), from the first page that differs to the end: <out>/<cut>-<ratio>-<lang>/%04d.png and
boxes-<k>.json with the place of the window in each frame (films/overseas/pictures.py lays it in). Frames of "en": <out>/<cut>-<ratio>/%04d.png.
FRAMING leaves the place for the type: landscape beside the card at the left, portrait above it.
24 frames a second, 16 bit. Afterwards the same command with --pack writes the folder as one file, <folder>.mkv (H.265, 10 bit).
"""
import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
from mathutils import Vector  # noqa: E402
import colour_stills as cs  # noqa: E402
import product  # noqa: E402
import studio as st  # noqa: E402

FPS = 24
# at rest: share of the picture width taken by the card, place of its middle (shares of width and height), height of the camera (degrees)
FRAMING = {'16x9': (.490, .694, .500, 9.0), '9x16': (.850, .500, .592, 9.5)}
YAW = 21.0                                       # of the card
# at the beginning: point of the front in the middle of the picture (mm of the board), millimetres across the picture, azimuth, elevation
NEAR = {'16x9': ((62.5, 20.5), 49.0, -25.0, 16.0), '9x16': ((62.0, 21.0), 43.0, -25.0, 16.0)}
CREEP = .024                                     # share of the way that is left for a slow movement during the whole scene
FSTOP = .42, .16                                 # near, at rest: near the card the display would be lost in the blur otherwise
FRONT = 4.0                                      # height of the front face over the board, mm
LIGHTS = [(39.75, 18.145), (43.75, 18.145), (47.75, 18.145), (51.75, 18.145), (55.75, 18.145), (78.5, 44.0)]        # middle of each window, mm
LAMP, SCREEN = 3.2, 1.5                          # brightness of lights and display
DOWN, UP = (0, .06, .30, .72, 1.0), (1.0, .62, .18, .03, 0)       # key travel, frame by frame: the last value stands at "press", the first at "release"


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


def rest(rig, card, ratio):
    """Distance at rest from the share of the width; the lens shift puts the card at its place, so the verticals stay straight."""
    sc = bpy.context.scene
    share, cx, cy, el = FRAMING[ratio]
    pts = st.corners(card)
    mid = sum((q for q in pts), pts[0] * 0) / len(pts)
    d = rig.fit(pts, 0, el, target=mid, fill=share, fill_h=.95)
    rig.place(0, el, d, target=mid, fstop=FSTOP[1], focus=mid)
    w, h = sc.render.resolution_x, sc.render.resolution_y
    for _ in range(3):
        bpy.context.view_layer.update()
        q = [world_to_camera_view(sc, rig.o, p) for p in pts]
        x, y = (min(p.x for p in q) + max(p.x for p in q)) / 2, 1 - (min(p.y for p in q) + max(p.y for p in q)) / 2
        rig.cam.shift_x += (x - cx) * w / max(w, h)
        rig.cam.shift_y += (cy - y) * h / max(w, h)
    return mid, d, el, (rig.cam.shift_x, rig.cam.shift_y)


def way(t, a, b, end):
    """0 near, 1 at rest: a soft S from a to b that settles longer than it starts (the entry is written while the display is still large),
    and a little that goes on during the whole scene, so that the picture never stands dead."""
    k = min(1.0, max(0.0, (t - a) / (b - a))) ** .75
    k = k ** 3 * (k * (k * 6 - 15) + 10)
    slow = min(1.0, max(0.0, (t + .5) / (end + .5)))
    return (1 - CREEP) * k + CREEP * (1 - (1 - slow) ** 1.6)


def camera(rig, card, ratio, D):
    """One movement: the frame opens around a fixed point of the picture, as when somebody steps back from what he has just done."""
    sc = bpy.context.scene
    mid, d1, el1, shift = rest(rig, card, ratio)
    point, across, az0, el0 = NEAR[ratio]
    M = card.body.matrix_world
    near, key = M @ Vector((*point, FRONT)), M @ Vector((77.27, 16.84, FRONT + 1.5))
    w, h = sc.render.resolution_x, sc.render.resolution_y
    d0 = across * product.UNIT * rig.cam.lens / rig.cam.sensor_width * max(w, h) / w
    for f in range(0, int(D['seconds'] * FPS) + 2):
        u = 1 - way((f - 1) / FPS, *D['back'], D['seconds'])
        d = math.exp(math.log(d1) + (math.log(d0) - math.log(d1)) * u)
        s = (d1 - d) / (d1 - d0)
        rig.place(az0 * u, el1 + (el0 - el1) * u, d, target=mid + (near - mid) * s, shift=(shift[0] * (1 - s), shift[1] * (1 - s)), fstop=FSTOP[1] * (FSTOP[0] / FSTOP[1]) ** s, focus=mid + (key - mid) * s, frame=f)
    straight(rig.o, rig.cam)


def straight(*things):
    """Keyed on every frame: straight between them."""
    for q in things:
        if q.animation_data and q.animation_data.action:
            act = q.animation_data.action
            for c in act.fcurves if hasattr(act, 'fcurves') else [c for l in act.layers for s in l.strips for b in s.channelbags for c in b.fcurves]:
                for key in c.keyframe_points:
                    key.interpolation = 'LINEAR'


def window(card, w, h, margin=.012):
    """The cover glass in the picture, in pixels, with a margin: here the pages differ between the languages."""
    sc, m = bpy.context.scene, card.objects['display'].matrix_world
    q = [world_to_camera_view(sc, sc.camera, m @ Vector((x, y, 2.12))) for x in (48.375 - 17.6, 48.375 + 17.6) for y in (32.25 - 10.1, 32.25 + 10.1)]
    x, y = [p.x * w for p in q], [(1 - p.y) * h for p in q]
    k = margin * max(w, h) * .25
    return [int(max(0, math.floor(min(x) - k))), int(max(0, math.floor(min(y) - k))), int(min(w, math.ceil(max(x) + k))), int(min(h, math.ceil(max(y) + k)))]


def pack(folder, w, h):
    """The frames of a folder as one H.265 file, 10 bit, nearly without loss (a tenth of the size of the pictures): Blender's sequencer does it."""
    names = sorted(f for f in os.listdir(folder) if f.endswith('.png') and f[:4].isdigit())
    st.reset(FPS)
    sc = bpy.context.scene
    ed = sc.sequence_editor_create()
    strip = ed.strips.new_image('frames', os.path.join(folder, names[0]), channel=1, frame_start=1)
    for f in names[1:]:
        strip.elements.append(f)
    strip.frame_final_duration = len(names)
    sc.frame_start, sc.frame_end = 1, len(names)
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage, r.fps, r.fps_base = w, h, 100, FPS, 1
    r.use_sequencer, r.use_compositing, r.use_border = True, False, False
    sc.display_settings.display_device = 'sRGB'
    sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure, sc.view_settings.gamma = 'Standard', 'None', 0, 1
    sc.sequencer_colorspace_settings.name = 'sRGB'
    strip.colorspace_settings.name = 'sRGB'
    if hasattr(r.image_settings, 'media_type'):
        r.image_settings.media_type = 'VIDEO'
    r.image_settings.file_format = 'FFMPEG'
    r.ffmpeg.format, r.ffmpeg.codec, r.ffmpeg.constant_rate_factor, r.ffmpeg.custom_constant_rate_factor, r.ffmpeg.ffmpeg_preset, r.ffmpeg.gopsize = 'MKV', 'H265', 'CUSTOM', 10, 'GOOD', 24
    r.image_settings.color_depth, r.image_settings.color_mode = '10', 'RGB'
    r.filepath, r.use_file_extension = folder + '.mkv', False
    bpy.ops.render.render(animation=True)
    print('PACKED', names[0], names[-1], len(names), os.path.getsize(folder + '.mkv'), flush=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--assets', required=True)
    p.add_argument('--ui', required=True)
    p.add_argument('--out', required=True)
    p.add_argument('--ratio', default='16x9')
    p.add_argument('--cut', default='end')
    p.add_argument('--lang', default='en')
    p.add_argument('--frames', default='')
    p.add_argument('--part', default='1/1', help='k/n: the k-th of n blocks, for several GPUs')
    p.add_argument('--size', type=int, default=1080)
    p.add_argument('--spp', type=int, default=192)
    p.add_argument('--gpu', type=int)
    p.add_argument('--pack', action='store_true', help='no rendering: write the frames that lie in the folder as one film')
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    out = os.path.join(a.out, f'{a.cut}-{a.ratio}' + ('' if a.lang == 'en' else '-' + a.lang))
    if a.pack:
        rw, rh = map(int, a.ratio.split('x'))
        k = a.size / min(rw, rh)
        return pack(out, round(rw * k), round(rh * k))
    os.makedirs(out, exist_ok=True)
    assets = cs.assets_with(a.assets, a.out)
    D = json.load(open(os.path.join(a.ui, a.cut + '.json'), encoding='utf-8'))
    n, press, release = round(D['seconds'] * FPS), round(D['press'] * FPS) + 1, round(D['release'] * FPS) + 1       # frame numbers begin with 1
    sc = st.reset(FPS)
    sc.frame_start, sc.frame_end = 1, n
    st.device('AUTO', a.gpu)
    st.quality(a.spp, a.size, a.ratio, preview=a.spp < 60, noise=.005, blur=a.spp >= 60, look='AgX - High Contrast')
    sc.render.image_settings.color_depth = '16'
    card = product.build(assets, 'page-cream', 'cross', board=True)
    cs.dress(card, cs.LOOKS['cream'])
    card.glow(0)
    cs.light(1.0)
    st.upright(card, YAW, 0, 0, z=2.88 + .02)
    bpy.context.view_layer.update()
    camera(st.Rig(lens=95), card, a.ratio, D)
    for i, v in enumerate(DOWN):
        card.press('A', v, frame=press - len(DOWN) + 1 + i)
    for i, v in enumerate(UP):
        card.press('A', v, frame=release + i)
    straight(card.parts['cap-a'])
    values = single_lights(card)
    for m in (card.mats['clear'], card.screen_mat):               # small bright faces: sampled by the paths, not as lamps (no dark frames)
        if hasattr(m.m, 'cycles') and hasattr(m.m.cycles, 'emission_sampling'):
            m.m.cycles.emission_sampling = 'NONE'
    pages = D['pages'][a.lang]
    card.screen(os.path.join(a.ui, pages[0][0]), SCREEN)
    st.check_pictures()
    first = 1 if a.lang == 'en' else 1 + next(i for i, (x, y) in enumerate(zip(pages, D['pages']['en'])) if x != y)
    k, m = map(int, a.part.split('/'))
    todo = [int(x) for x in a.frames.split(',')] if a.frames else [f for f in range(first, n + 1) if (f - first) * m // (n + 1 - first) == k - 1]
    w, h = sc.render.resolution_x, sc.render.resolution_y
    where = {}
    for f in todo:
        path = os.path.join(out, f'{f:04d}.png')
        sc.frame_set(f)
        if a.lang != 'en':
            where[f] = q = window(card, w, h)
            sc.render.use_border, sc.render.use_crop_to_border = True, False
            sc.render.border_min_x, sc.render.border_max_x = q[0] / w, q[2] / w
            sc.render.border_min_y, sc.render.border_max_y = 1 - q[3] / h, 1 - q[1] / h
        if os.path.exists(path):
            continue
        for v, x in zip(values, D['leds'][f - 1]):
            v.outputs[0].default_value = x * LAMP
        page, bright = pages[f - 1]
        card.screen(os.path.join(a.ui, page), SCREEN * bright)
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
    if where:
        with open(os.path.join(out, f'boxes-{k}.json'), 'w') as q:
            json.dump(where, q)
    print('END', a.cut, a.ratio, a.lang, a.part, len(todo), flush=True)


if __name__ == '__main__':
    main()
