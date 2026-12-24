"""Line drawings of ANet Card for the instruction booklet, from the exact model (studio/blender/product.py).

    blender -b --factory-startup -P lineart.py -- --assets DIR --out DIR --view front [--px 24] [--pass lines|mask]

Views are orthographic and true to scale (third-angle projection):
  front, back, top (the upper edge, seen from above, front face down), bottom, left, right; iso is a perspective view.
--px is pixels per millimetre. Each run writes <view>-lines.png (black lines on white, Freestyle) or <view>-mask.png
(flat colours per part group, no anti-aliasing) and <view>.json with the mapping from board millimetres to pixels.
Nothing here is drawn by hand: every line is an edge or a silhouette of the production meshes.
"""
import argparse
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../../../studio/blender'))
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
import product  # noqa: E402

p = argparse.ArgumentParser()
p.add_argument('--assets', required=True)
p.add_argument('--out', required=True)
p.add_argument('--view', default='front')
p.add_argument('--px', type=float, default=24.0)
p.add_argument('--pass', dest='kind', default='lines')
p.add_argument('--crease', type=float, default=140.0)
p.add_argument('--thick', type=float, default=3.0)
p.add_argument('--thin', type=float, default=1.8)
p.add_argument('--az', type=float, default=-28.0)
p.add_argument('--el', type=float, default=24.0)
p.add_argument('--lens', type=float, default=90.0)
p.add_argument('--press', default=None)
p.add_argument('--caps', default='ROUND')
p.add_argument('--tf', type=float, default=0.0, help='TF card pulled out by this many mm (0: hidden, as in the product scenes)')
p.add_argument('--name', default=None)
p.add_argument('--ui', default=None, help='picture for the display (pass screen)')
a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = 1 if a.kind == 'mask' else 16 if a.kind == 'screen' else 4
sc.cycles.use_denoising = False
sc.cycles.use_adaptive_sampling = False
sc.cycles.max_bounces = 0
sc.view_settings.view_transform = 'Standard'
sc.view_settings.look = 'None'
sc.render.film_transparent = a.kind in ('mask', 'screen')
sc.render.filter_size = 0.01 if a.kind == 'mask' else 1.2
f = sc.render.image_settings
f.file_format, f.color_mode, f.color_depth = 'PNG', 'RGBA' if a.kind in ('mask', 'screen') else 'RGB', '8'

card = product.build(a.assets, 'warm', 'cross', board=False)
if a.press:
    card.press(a.press, 1.0)
for o in list(card.objects.values()):
    if o.name in ('display',):
        o.hide_render = True
if a.tf and 'tf-card' in card.objects:
    card.parts['tf-card'].hide_render = False
    card.objects['tf-card'].hide_render = False
    card.parts['tf-card'].location = Vector((0, a.tf, 0))
if a.view == 'stand':                          # upright on its lower edge, display towards -Y, as on a table
    card.root.matrix_world = Matrix.Rotation(math.radians(90), 4, 'X')

# ---- flat materials -------------------------------------------------------------------------------------------------
GROUP = {                                      # part id -> mask colour (sRGB 0..255); everything else is the body
    'cap-a': (255, 0, 0), 'cap-b': (200, 0, 0), 'dpad': (0, 255, 0), 'rubber-ss': (255, 255, 0),
    'lens': (0, 0, 255), 'module': (0, 0, 160), 'bezel': (0, 128, 255), 'pipes-row': (0, 255, 255), 'pipe-status': (0, 160, 160),
    'slider': (255, 0, 255), 'usb': (255, 128, 0), 'usb-tongue': (255, 128, 0), 'jack': (128, 0, 255), 'tf-card': (255, 128, 128),
    'screw-1': (128, 64, 0), 'screw-2': (128, 64, 0), 'screw-3': (128, 64, 0), 'screw-4': (128, 64, 0),
    'rear': (96, 96, 96), 'filament': (255, 255, 255),
}


def flat(name, rgb, strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputMaterial')
    e = t.nodes.new('ShaderNodeEmission')
    lin = [(c / 255) / 12.92 if c / 255 <= 0.04045 else ((c / 255 + 0.055) / 1.055) ** 2.4 for c in rgb]
    e.inputs['Color'].default_value = (*lin, 1)
    e.inputs['Strength'].default_value = strength
    t.links.new(e.outputs[0], out.inputs['Surface'])
    return m


def holdout():
    m = bpy.data.materials.new('holdout')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    t.links.new(t.nodes.new('ShaderNodeHoldout').outputs[0], t.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    return m


white = flat('white', (255, 255, 255))
hold = holdout() if a.kind == 'screen' else None
for pid, o in card.objects.items():
    if o.type != 'MESH':
        continue
    if a.kind == 'screen':
        if pid == 'display':
            continue
        m = hold
    else:
        m = white if a.kind == 'lines' else flat('g-' + pid, GROUP.get(pid, (180, 180, 180)))
    o.data.materials.clear()
    o.data.materials.append(m)
    o.visible_shadow = False
if a.kind == 'screen':
    # only the display shows, with the page on it; the case in front of it still hides what it hides
    for k in ('lens', 'module'):
        if k in card.objects:
            card.objects[k].hide_render = True
    d = card.objects['display']
    d.hide_render = False
    d.data.materials.clear()
    m = bpy.data.materials.new('page')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    tex = t.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(os.path.abspath(a.ui))
    tex.interpolation = 'Cubic'
    tex.extension = 'EXTEND'
    uv = t.nodes.new('ShaderNodeTexCoord')
    e = t.nodes.new('ShaderNodeEmission')
    t.links.new(uv.outputs['UV'], tex.inputs[0])
    t.links.new(tex.outputs['Color'], e.inputs['Color'])
    t.links.new(e.outputs[0], t.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    d.data.materials.append(m)
if a.kind == 'lines':
    # the cover glass is transparent in life; for the drawing it is a surface, so the display below does not add lines
    card.objects['module'].hide_render = True

world = bpy.data.worlds.new('w')
sc.world = world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs['Color'].default_value = (1, 1, 1, 1)
bg.inputs['Strength'].default_value = 1.0

# ---- camera ---------------------------------------------------------------------------------------------------------
W, H = card.W, card.H                         # board size, mm; the root sits at the centre of the board
mid = (card.P['front_out'] + card.P['rear_out']) / 2
VIEWS = {   # forward, up, image size in mm (w, h)
    'front': ((0, 0, -1), (0, 1, 0), (96, 64)),
    'back': ((0, 0, 1), (0, 1, 0), (96, 64)),
    'top': ((0, -1, 0), (0, 0, -1), (96, 20)),
    'bottom': ((0, 1, 0), (0, 0, 1), (96, 20)),
    'left': ((1, 0, 0), (0, 1, 0), (20, 64)),
    'right': ((-1, 0, 0), (0, 1, 0), (20, 64)),
}
cam = bpy.data.cameras.new('cam')
co = bpy.data.objects.new('cam', cam)
sc.collection.objects.link(co)
sc.camera = co
cam.clip_start, cam.clip_end = 0.01, 200
info = {'view': a.view, 'px_per_mm': a.px, 'board': [W, H], 'mid_z': mid}
if a.view in VIEWS:
    fw, up, (wm, hm) = VIEWS[a.view]
    fw, up = Vector(fw), Vector(up)
    right = fw.cross(up)
    R = Matrix((right, up, -fw)).transposed()
    co.matrix_world = Matrix.Translation(-fw * 10) @ R.to_4x4()
    cam.type = 'ORTHO'
    cam.ortho_scale = max(wm, hm) * product.UNIT
    sc.render.resolution_x, sc.render.resolution_y = int(round(wm * a.px)), int(round(hm * a.px))
    # board mm (x, y, z) -> pixel: centre of the image is the centre of the board at mid z
    info.update(size=[sc.render.resolution_x, sc.render.resolution_y], right=list(right), up=list(up),
                origin=[W / 2, H / 2, mid], note='px = size/2 + px_per_mm * dot(p - origin, right); py = size/2 - px_per_mm * dot(p - origin, up)')
else:
    cam.type = 'PERSP'
    cam.lens = a.lens
    cam.sensor_width = 36
    sc.render.resolution_x, sc.render.resolution_y = int(round(120 * a.px)), int(round(90 * a.px))
    az, el = math.radians(a.az), math.radians(a.el)
    # the card lies face up (+Z); the camera looks from the front edge (-Y), above, turned by az
    d = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    dist = 120 * product.UNIT / 2 / (36 / 2 / a.lens) * 0.92
    co.location = d * dist
    co.rotation_mode = 'QUATERNION'
    co.rotation_quaternion = (-d).to_track_quat('-Z', 'Y')
    info.update(size=[sc.render.resolution_x, sc.render.resolution_y], az=a.az, el=a.el, lens=a.lens)
    # project a few points of the board so that callouts can find them
    from bpy_extras.object_utils import world_to_camera_view
    bpy.context.view_layer.update()
    body = card.body.matrix_world
    D, P = card.D['data'], card.P
    top, bot, lft, rgt, ax = 55.76, -1.79, -1.79, 87.38, P['axis']
    pts = {k: (v[0], v[1], 5.0) for k, v in D['keys'].items()}
    pts.update({'lit': (*D['lit'], 2.1), 'LED1': (*D['LED1'], 3.9), 'LED5': (*D['LED5'], 3.9), 'LED3': (*D['LED3'], 3.9), 'LED7': (*D['LED7'], 3.9),
                'jack': (D['J2'][0], top, ax), 'speaker': (41.81, top, ax), 'tf': (D['card'][0], top + a.tf, ax),
                'tfslot': (D['card'][0], top, ax), 'usb': (5.229 - 1.3, 49.171 + 1.3, ax), 'slider': (lft, D['switch_y'], -2.2),
                'roller': (rgt, D['roller'][1], ax), 'mic1': (7.8, bot, ax), 'mic2': (77.79, bot, ax)})
    proj = {}
    for k2, v in pts.items():
        q = world_to_camera_view(sc, co, body @ Vector(v))
        proj[k2] = [round(q.x * sc.render.resolution_x, 1), round((1 - q.y) * sc.render.resolution_y, 1)]
    info['points'] = proj

# ---- Freestyle ------------------------------------------------------------------------------------------------------
if a.kind == 'lines':
    sc.render.use_freestyle = True
    sc.render.line_thickness_mode = 'ABSOLUTE'
    vl = sc.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(a.crease)
    fs.use_culling = False
    fs.use_smoothness = True
    for ls in list(fs.linesets):
        fs.linesets.remove(ls)

    def lineset(name, thick, **sel):
        ls = fs.linesets.new(name)
        ls.select_by_visibility = True
        ls.visibility = 'VISIBLE'
        ls.select_by_edge_types = True
        for k in ('select_silhouette', 'select_border', 'select_crease', 'select_contour', 'select_external_contour',
                  'select_material_boundary', 'select_suggestive_contour', 'select_ridge_valley', 'select_edge_mark'):
            setattr(ls, k, sel.get(k, False))
        st = ls.linestyle
        st.color = (0, 0, 0)
        st.thickness = thick
        st.thickness_position = 'CENTER'
        st.caps = a.caps
        st.chaining = 'PLAIN'
        st.use_same_object = True
        return ls

    lineset('outline', a.thick, select_external_contour=True, select_silhouette=True, select_border=True)
    lineset('inner', a.thin, select_crease=True, select_contour=True)

os.makedirs(a.out, exist_ok=True)
name = f"{a.name or a.view}-{a.kind}"
sc.render.filepath = os.path.join(a.out, name + '.png')
bpy.ops.render.render(write_still=True)
json.dump(info, open(os.path.join(a.out, (a.name or a.view) + '.json'), 'w'), indent=1)
print('LINEART', sc.render.filepath, sc.render.resolution_x, sc.render.resolution_y)
