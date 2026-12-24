"""Light, camera and render settings for the ANet Card films and stills.

One unit is 10 mm. The card lies in the XY plane with the display towards +Z when its root is not rotated;
`stand()` puts it upright with the display towards -Y (towards the camera).

The camera is described by what it shows, not by where it stands: azimuth, elevation, roll, focal length and the
share of the picture that the subject fills. `Rig.fit` finds the distance, so one shot works in 16:9, 9:16, 1:1,
4:5 and 3:4 without being composed again.
"""
import math
import os

import bpy
from mathutils import Matrix, Vector

RATIOS = {'16x9': (16, 9), '9x16': (9, 16), '1x1': (1, 1), '4x5': (4, 5), '3x4': (3, 4), '4x3': (4, 3), '21x9': (21, 9), '3x1': (3, 1), '3x2': (3, 2), '2x3': (2, 3)}


def srgb(c, a=1.0):
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v) + (a,)


# ---- timing --------------------------------------------------------------------------------------------------------
def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def bezier(x1, y1, x2, y2):
    """CSS cubic-bezier as a function of time 0..1."""
    def f(t):
        t = clamp(t)
        lo, hi = 0.0, 1.0
        for _ in range(40):
            m = (lo + hi) / 2
            x = 3 * m * (1 - m) ** 2 * x1 + 3 * m * m * (1 - m) * x2 + m ** 3
            if x < t:
                lo = m
            else:
                hi = m
        m = (lo + hi) / 2
        return 3 * m * (1 - m) ** 2 * y1 + 3 * m * m * (1 - m) * y2 + m ** 3
    return f


EASE = {
    'linear': clamp,
    'out': bezier(0.16, 1, 0.3, 1),               # arrives and settles
    'inout': bezier(0.65, 0, 0.35, 1),
    'soft': bezier(0.45, 0.05, 0.25, 1),          # slow camera moves
    'in': bezier(0.55, 0, 1, 0.45),
}


def ramp(t, t0, t1, a=0.0, b=1.0, ease='soft'):
    return a + (b - a) * EASE[ease](clamp((t - t0) / max(1e-6, t1 - t0)))


def track(t, keys, ease='soft'):
    """Value at t from [(time, value[, ease])]; values may be tuples."""
    if t <= keys[0][0]:
        return keys[0][1]
    for a, b in zip(keys, keys[1:]):
        if t <= b[0]:
            k = EASE[b[2] if len(b) > 2 else ease]((t - a[0]) / (b[0] - a[0]))
            if isinstance(a[1], (tuple, list)):
                return tuple(x + (y - x) * k for x, y in zip(a[1], b[1]))
            return a[1] + (b[1] - a[1]) * k
    return keys[-1][1]


# ---- scene ---------------------------------------------------------------------------------------------------------
def reset(fps=24):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = fps
    sc.unit_settings.system = 'NONE'
    return sc


def device(kind='AUTO', gpu=None):
    """Select the renderer's device; returns its name. gpu picks one card on a machine with several."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    if kind in ('AUTO', 'OPTIX', 'CUDA'):
        for k in (['OPTIX', 'CUDA'] if kind == 'AUTO' else [kind]):
            try:
                p.compute_device_type = k
                p.get_devices()
            except Exception:  # noqa: BLE001 - this build or machine has no such device
                continue
            d = [x for x in p.devices if x.type == k]
            if d:
                for x in p.devices:
                    x.use = False
                (d[gpu % len(d)] if gpu is not None else d[0]).use = True
                if gpu is None:
                    for x in d:
                        x.use = True
                sc.cycles.device = 'GPU'
                return k
    sc.cycles.device = 'CPU'
    return 'CPU'


def quality(samples=128, size=1080, ratio='16x9', preview=False, noise=0.012, alpha=False, blur=False, look='AgX - Medium High Contrast', exposure=0.0):
    """size is the short side of the picture in pixels."""
    sc = bpy.context.scene
    c = sc.cycles
    w, h = RATIOS[ratio]
    k = size / min(w, h)
    sc.render.resolution_x, sc.render.resolution_y = int(round(w * k / 2) * 2), int(round(h * k / 2) * 2)
    sc.render.resolution_percentage = 100
    c.samples = samples
    c.use_adaptive_sampling = True
    c.adaptive_threshold = noise if not preview else 0.06
    c.use_denoising = True
    try:
        c.denoiser = 'OPTIX' if sc.cycles.device == 'GPU' and preview else 'OPENIMAGEDENOISE'
        if hasattr(c, 'denoising_use_gpu'):
            c.denoising_use_gpu = sc.cycles.device == 'GPU'
    except TypeError:
        pass
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces = 8, 4, 4, 6, 12
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 6.0
    c.use_light_tree = True
    sc.render.film_transparent = alpha
    sc.render.use_motion_blur = blur
    sc.render.motion_blur_shutter = 0.42
    sc.render.use_persistent_data = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = look
    sc.view_settings.exposure = exposure
    f = sc.render.image_settings
    f.file_format = 'PNG'
    f.color_mode = 'RGBA' if alpha else 'RGB'
    f.color_depth = '16' if alpha else '8'
    f.compression = 30


def world(color='#dfe5ee', strength=0.25, hdri=None, rotation=0.0, visible=False, back=None):
    """Ambient light: one colour, or a CC0 panorama. The camera sees `back` (or the panorama when visible)."""
    w = bpy.data.worlds.new('world')
    bpy.context.scene.world = w
    if not w.use_nodes:
        w.use_nodes = True
    t = w.node_tree
    t.nodes.clear()
    out, bg = t.nodes.new('ShaderNodeOutputWorld'), t.nodes.new('ShaderNodeBackground')
    bg.inputs[1].default_value = strength
    if hdri:
        env, m, c = t.nodes.new('ShaderNodeTexEnvironment'), t.nodes.new('ShaderNodeMapping'), t.nodes.new('ShaderNodeTexCoord')
        env.image = bpy.data.images.load(os.path.abspath(hdri), check_existing=True)
        m.inputs['Rotation'].default_value[2] = math.radians(rotation)
        t.links.new(c.outputs['Generated'], m.inputs[0])
        t.links.new(m.outputs[0], env.inputs[0])
        t.links.new(env.outputs[0], bg.inputs[0])
    else:
        bg.inputs[0].default_value = srgb(color)
    if visible:
        t.links.new(bg.outputs[0], out.inputs[0])
        return w
    path, mix, cam = t.nodes.new('ShaderNodeLightPath'), t.nodes.new('ShaderNodeMixShader'), t.nodes.new('ShaderNodeBackground')
    cam.inputs[0].default_value = srgb(back or '#0b0b0d')
    cam.inputs[1].default_value = 1.0
    t.links.new(path.outputs['Is Camera Ray'], mix.inputs[0])
    t.links.new(bg.outputs[0], mix.inputs[1])
    t.links.new(cam.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs[0])
    return w


def softbox(name, loc, target=(0, 0, 0), size=8.0, size_y=None, power=600.0, color='#ffffff', spread=180.0, camera=False):
    """Rectangular light. Hidden from the camera, seen in reflections."""
    l = bpy.data.lights.new(name, 'AREA')
    l.energy, l.color, l.shape, l.size, l.size_y = power, srgb(color)[:3], 'RECTANGLE', size, size_y or size
    l.spread = math.radians(spread)
    o = bpy.data.objects.new(name, l)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = camera
    return o


def aim(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()


def material(name, color='#ffffff', rough=0.5, metal=0.0, **k):
    m = bpy.data.materials.new(name)
    if not m.use_nodes:
        m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = srgb(color)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    for a, v in k.items():
        p.inputs[a.replace('_', ' ')].default_value = v
    return m


def textured(name, folder, asset, scale=0.05, tint=None, rough=None, bump=1.0, rotation=0.0):
    """Material from a CC0 set of Poly Haven: <asset>_diff, _rough, _nor_gl (jpg). scale: repeats per unit."""
    m = bpy.data.materials.new(name)
    if not m.use_nodes:
        m.use_nodes = True
    t = m.node_tree
    p = t.nodes['Principled BSDF']
    c, mp = t.nodes.new('ShaderNodeTexCoord'), t.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (scale, scale, scale)
    mp.inputs['Rotation'].default_value[2] = math.radians(rotation)
    t.links.new(c.outputs['Object'], mp.inputs[0])

    def tex(kind, space):
        for ext in ('jpg', 'png'):
            f = os.path.join(folder, f'{asset}_{kind}.{ext}')
            if os.path.exists(f):
                n = t.nodes.new('ShaderNodeTexImage')
                n.image = bpy.data.images.load(f, check_existing=True)
                n.image.colorspace_settings.name = space
                t.links.new(mp.outputs[0], n.inputs[0])
                return n
        return None
    d = tex('diff', 'sRGB')
    if d:
        if tint:
            mx = t.nodes.new('ShaderNodeMix')
            mx.data_type, mx.blend_type = 'RGBA', 'MULTIPLY'
            mx.inputs[0].default_value = 1.0
            mx.inputs[7].default_value = srgb(tint)
            t.links.new(d.outputs[0], mx.inputs[6])
            t.links.new(mx.outputs[2], p.inputs['Base Color'])
        else:
            t.links.new(d.outputs[0], p.inputs['Base Color'])
    r = tex('rough', 'Non-Color')
    if r and rough is None:
        t.links.new(r.outputs[0], p.inputs['Roughness'])
    elif rough is not None:
        p.inputs['Roughness'].default_value = rough
    n = tex('nor_gl', 'Non-Color')
    if n and bump:
        nm = t.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = bump
        t.links.new(n.outputs[0], nm.inputs['Color'])
        t.links.new(nm.outputs[0], p.inputs['Normal'])
    return m


def plane(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, shadow_only=False):
    m = bpy.data.meshes.new(name)
    a, b = (size if isinstance(size, (tuple, list)) else (size, size))
    m.from_pydata([(-a / 2, -b / 2, 0), (a / 2, -b / 2, 0), (a / 2, b / 2, 0), (-a / 2, b / 2, 0)], [], [(0, 1, 2, 3)])
    m.uv_layers.new(name='UVMap')
    for i, q in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        m.uv_layers[0].data[i].uv = q
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    if mat:
        m.materials.append(mat)
    o.is_shadow_catcher = shadow_only
    return o


def cyclorama(color='#d9d2c5', floor=0.0, depth=60.0, radius=14.0, width=400.0, rough=0.55, mat=None):
    """Seamless studio background: floor, curve and wall in one sheet."""
    pts = [(-width / 2, -160.0), (depth, 0.0)]
    prof = [(-160.0, 0.0), (depth - radius, 0.0)]
    n = 24
    for i in range(1, n + 1):
        a = math.pi / 2 * i / n
        prof.append((depth - radius + radius * math.sin(a), radius - radius * math.cos(a)))
    prof.append((depth, 220.0))
    v, f = [], []
    for y, z in prof:
        v += [(-width / 2, y, floor + z), (width / 2, y, floor + z)]
    for i in range(len(prof) - 1):
        f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    m = bpy.data.meshes.new('cyclorama')
    m.from_pydata(v, [], f)
    m.shade_smooth()
    o = bpy.data.objects.new('cyclorama', m)
    bpy.context.scene.collection.objects.link(o)
    m.materials.append(mat or material('backdrop', color, rough))
    del pts
    return o


def upright(card, yaw=0.0, lean=0.0, roll=0.0, z=0.0, x=0.0, y=0.0):
    """Card standing, display towards the camera (-Y); yaw turns it about the vertical axis, lean tips it back."""
    card.root.matrix_world = (Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @
                              Matrix.Rotation(math.radians(90 - lean), 4, 'X') @ Matrix.Rotation(math.radians(roll), 4, 'Z'))


def lying(card, yaw=0.0, z=0.0, x=0.0, y=0.0, tilt=0.0):
    """Card on its back on a table."""
    card.root.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.radians(tilt), 4, 'X')


# ---- camera --------------------------------------------------------------------------------------------------------
class Rig:
    """Camera on an orbit about a target. fill: share of the picture width or height taken by the subject box."""

    def __init__(self, lens=70.0, sensor=36.0):
        self.cam = bpy.data.cameras.new('camera')
        self.o = bpy.data.objects.new('camera', self.cam)
        bpy.context.scene.collection.objects.link(self.o)
        bpy.context.scene.camera = self.o
        self.cam.sensor_fit = 'AUTO'
        self.cam.sensor_width = sensor
        self.cam.lens = lens
        self.cam.clip_start, self.cam.clip_end = 0.05, 2000

    def place(self, az, el, dist, target=(0, 0, 0), roll=0.0, lens=None, shift=(0, 0), fstop=None, focus=None, frame=None):
        if lens:
            self.cam.lens = lens
        a, e = math.radians(az), math.radians(el)
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        t = Vector(target)
        self.o.location = t + d * dist
        q = (-d).to_track_quat('-Z', 'Y')
        self.o.rotation_mode = 'QUATERNION'
        self.o.rotation_quaternion = q @ Matrix.Rotation(math.radians(roll), 4, 'Z').to_quaternion()
        self.cam.shift_x, self.cam.shift_y = shift
        self.cam.dof.use_dof = fstop is not None
        if fstop is not None:
            self.cam.dof.aperture_fstop = fstop
            self.cam.dof.focus_distance = (Vector(focus if focus is not None else target) - self.o.location).dot(-d) if focus is not None else dist
            self.cam.dof.aperture_blades = 9
        if frame is not None:
            for p in ('location', 'rotation_quaternion'):
                self.o.keyframe_insert(p, frame=frame)
            for p in ('lens', 'shift_x', 'shift_y'):
                self.cam.keyframe_insert(p, frame=frame)
            if fstop is not None:
                self.cam.dof.keyframe_insert('focus_distance', frame=frame)
                self.cam.dof.keyframe_insert('aperture_fstop', frame=frame)

    def fit(self, points, az, el, target=(0, 0, 0), fill=0.6, fill_h=None, lens=None, roll=0.0):
        """Distance at which the points take `fill` of the width and at most `fill_h` of the height."""
        sc = bpy.context.scene
        rx, ry = sc.render.resolution_x, sc.render.resolution_y
        f = (lens or self.cam.lens) / self.cam.sensor_width
        kx = f * (1 if rx >= ry else rx / ry) if False else f * max(rx, ry) / rx
        ky = f * max(rx, ry) / ry
        a, e, r = math.radians(az), math.radians(el), math.radians(roll)
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        q = (-d).to_track_quat('-Z', 'Y') @ Matrix.Rotation(r, 4, 'Z').to_quaternion()
        inv = q.inverted().to_matrix()
        P = [inv @ (Vector(p) - Vector(target)) for p in points]
        lo, hi = 0.5, 3000.0
        for _ in range(60):
            m = (lo + hi) / 2
            xs = [kx * p.x / max(1e-3, m - p.z) for p in P]
            ys = [ky * p.y / max(1e-3, m - p.z) for p in P]
            big = max(max(xs) - min(xs)) if False else (max(xs) - min(xs)) > fill or (max(ys) - min(ys)) > (fill_h or 0.78)
            if big or min(m - p.z for p in P) <= 0.1:
                lo = m
            else:
                hi = m
        return hi


def check_pictures():
    """Stop before the first frame when a picture is missing: Blender would paint the part magenta and say nothing."""
    bad = [i.filepath for i in bpy.data.images if i.source == 'FILE' and i.users and tuple(i.size) == (0, 0)]
    if bad:
        raise SystemExit('missing pictures: ' + ', '.join(sorted(bad)))


def corners(card, extra=0.0):
    """Corners of the case in world coordinates, for Rig.fit."""
    W, H = 89.2 / 2 + extra, 57.6 / 2 + extra
    return [card.root.matrix_world @ Vector((sx * W * 0.1, sy * H * 0.1, sz * 5.5 * 0.1)) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]


# ---- light sets -----------------------------------------------------------------------------------------------------
def light_day(k=1.0, warm='#fff1dc', cool='#dfeaff'):
    """Bright product light: large key from the upper left, long strip for the edge, soft fill."""
    world('#e9eef6', 0.35 * k, back='#dcd6ca')
    softbox('key', (-16, -14, 22), size=16, power=5200 * k, color=warm)
    softbox('strip', (20, 6, 10), size=3, size_y=26, power=2600 * k, color=cool)
    softbox('top', (0, 10, 26), size=30, size_y=6, power=2400 * k)
    softbox('fill', (10, -26, 6), size=18, power=900 * k, color='#fff8ef')


def light_dusk(k=1.0):
    """Last sun through a window: low warm key, cool sky."""
    world('#8fa6c8', 0.22 * k, back='#1a1714')
    softbox('sun', (-34, 10, 13), size=5, power=16000 * k, color='#ffb469', spread=60)
    softbox('sky', (10, 22, 26), size=24, power=1300 * k, color='#a9c2ee')
    softbox('bounce', (14, -20, 5), size=14, power=420 * k, color='#ffd9ae')


def light_night(k=1.0, rim='#ff6a4d', cool='#6c8dff'):
    """Dark room: two thin edges, the display and the lights do the rest."""
    world('#31405f', 0.05 * k, back='#050507')
    softbox('edge-l', (-22, 12, 8), size=2.4, size_y=26, power=1500 * k, color=cool)
    softbox('edge-r', (24, 14, 10), size=2.0, size_y=26, power=900 * k, color=rim)
    softbox('lamp', (-8, -10, 24), size=7, power=420 * k, color='#ffd7a8')


def gloss(points=9):
    """Glare around bright parts, done in the compositor of the film instead; kept as a hook."""
    return points
