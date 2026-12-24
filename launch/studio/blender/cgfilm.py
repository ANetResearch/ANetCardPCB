"""Product films from the exact model, written as a timeline of data.

    blender -b --factory-startup -P cgfilm.py -- --assets DIR --film keys --ratio 16x9 --out DIR \
        [--spec cgfilms] [--lang zh] [--frames 0-515 | 12,96,140] [--step 4] [--size 480] [--spp 16] [--gpu N] [--work DIR]
    blender -b --factory-startup -P cgfilm.py -- --encode DIR --video out.mp4 [--crf 12] [--fps 24]

A film is a dictionary (see cgfilms.py). All times are seconds of the film, frames are counted from 0 (scene frame =
film frame + 1, so that the PNG files are 0001.png ...). Any value may instead be {"16x9": a, "9x16": b}: it is
resolved for the ratio that is rendered, so one film describes both pictures, composed separately.

  seconds, fps, bpm          length; the music only matters to the author of the film
  set                        'dark' (matte floor, black ground), 'void' (nothing but light), 'end' (the cream paper of
                             the closing); 'floor': height of the floor in units (1 unit = 10 mm)
  cards                      [{"scheme": "warm", "symbol": "cross", "board": true | false | "roller", "yaw": deg, "glow": k}];
                             all share one pose; "yaw" turns one card further about the vertical (so that a card that comes
                             round in a half turn shows its front), "glow" scales the rear cross light of that card
  pcb                        finish of the board drawing: {"mask_rough", "gold_rough", "silk_rough", "coat", "coat_rough"}
  lights                     [{"name", "at": [x, y, z] mm of the board frame, "aim": [x, y, z] mm, "size", "size_y",
                              "power", "color", "spread"}]; "at", "aim" and "power" may be tracks; "world": true puts
                              "at"/"aim" in world units instead
  world                      {"color", "strength", "back"}: ambient light and the colour that the camera sees
  shots                      [{"at": s, "card": pose or track, "camera": camera or track, "lights": {name: {...}}}]
                             a shot lasts until the next one begins; tracks of a shot use film time
  pose                       {"loc": [x, y, z] units, "yaw": deg about the world's vertical, "tilt": deg (0 lying with
                              the display up, 90 standing with the display towards -Y), "roll": deg about the card's normal}
  camera                     {"aim": [x, y, z] mm of the board frame (or "target" in units), "az", "el", "roll" deg,
                              "dist" units or "fill" (share of the width taken by the case), "lens" mm, "shift": [x, y],
                              "fstop" (Blender's: one unit is 10 mm, so 0.5 here is a real macro aperture),
                              "focus": [x, y, z] mm}
  press                      [[key, down at, held for, depth]]: A, B, UP, DOWN, LEFT, RIGHT, SELECT, START; the key reaches
                             the bottom at "down at" (DOWN_T earlier it starts) and is back UP_T after "held for"
  roller                     [[at, "push"]]: the side roller is pushed in (its wheel is a smooth cylinder in the design
                             data, so a turn cannot be seen and is not shown)
  slider                     track 0 (OFF) .. 1 (ON) of the power slider, 1.5 mm of travel
  leds                       {"row": track 0..5 (how many of the five lights are on), "status": track 0..1,
                              "power": track of their brightness}
  screen                     {"image": file below assets/ui or absolute ({lang} is replaced by --lang), "bright": track}
  exposure, look             view transform settings (AgX); the frames are 8 bit PNG with dither, encoded by --encode
                             with Blender's own H.264 writer (BT.709, tv range, yuv420p)
  glow                       track of the rear cross light
  explode                    [{"parts": [...], "track": [[t, 0..1]], "k": 1.0}]: the directions of the assembly viewer, or
                             with "to": [x, y, z] mm of the board frame, the place of the parts at 1 (an exploded view in
                             layers, as product_stills.json "inside"); "objects": names of board parts (e.g.
                             "board:part-LCD1") that move with the group
  screws                     {"turns": n}: the screws turn while their explode value changes
  show                       track of the index of the card that is seen (several cards in one place; the others wait below
                             the floor, and only next to a change do they get keys, so that they cost no motion samples)
  blur                       motion blur (true for fast turns)

A track is [[t, value], [t, value, ease], ...] with ease out of studio.EASE ('soft' by default) or 'step'. Values may be
numbers, lists or dictionaries; a dictionary key that a later key leaves out keeps its last value.

Two corrections of product.py are made here, as in product_stills.py: the board drawing is mapped on the plane of the
imported board mesh (pcb_material; product.Card._pcb misses it and leaves a plain black board), and the front print of
the style "panel" says PERSONAL AGENT TERMINAL instead of HANDHELD GAME SYSTEM (panel_front; written to --work).
"""
import argparse
import importlib
import importlib.util
import math
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

RATIOS = ('16x9', '9x16', '1x1', '3x4', '4x5')
SIZES = {'16x9': (1920, 1080), '9x16': (1080, 1920), '1x1': (1080, 1080), '3x4': (1080, 1440), '4x5': (1080, 1350)}
KEYS = {'UP': (15.375, 23.2), 'DOWN': (15.375, 11.8), 'LEFT': (9.7, 17.513), 'RIGHT': (21.1, 17.513), 'A': (77.27, 16.838), 'B': (65.239, 10.177),
        'SELECT': (43.762, 5.993), 'START': (51.738, 5.993)}
ROLLER = (81.75, 28.40)          # centre of the wheel of SW3, board frame (mm)
SLIDE = 1.5                      # travel of the power slider, mm (docs/topics/enclosure.rst)
RUBBER = 0.55                    # travel of SELECT and START, mm
CAP = 0.75                       # travel of A and B, mm (product.TRAVEL)
TILT, SINK = 5.0, 0.25           # the cross key rocks on its centre: degrees at full travel, and how far the centre goes down (mm)
DOWN_T, UP_T = .07, .12          # seconds of a key going down (it reaches the bottom at its time) and coming back
PUSH = 0.3                       # travel of the side roller when pushed, mm
EPS = 1e-4                       # eased ramps are not exactly 0 before they begin: below this a key is at rest


def travel(st, t, down, held, depth=1.0, t_down=DOWN_T, t_up=UP_T):
    """0..depth: how far a key pressed at `down` and held for `held` seconds is down at film time t."""
    k = depth * (st.ramp(t, down - t_down, down, ease='out') - st.ramp(t, down + held, down + held + t_up, ease='inout'))
    return k if k > EPS else 0.0


# ---- data ------------------------------------------------------------------------------------------------------------
def resolve(v, ratio):
    """Pick the value of one ratio out of {"16x9": a, "9x16": b} everywhere in a structure."""
    if isinstance(v, dict):
        if v and all(k in RATIOS or k == '*' for k in v):
            return resolve(v.get(ratio, v.get('*')), ratio)
        return {k: resolve(x, ratio) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [resolve(x, ratio) for x in v]
    return v


def is_track(v):
    return isinstance(v, list) and v and all(isinstance(k, (list, tuple)) and len(k) >= 2 and isinstance(k[0], (int, float)) for k in v)


def filled(track):
    """Dictionary keys carry over from one key of a track to the next."""
    out, last = [], None
    for k in track:
        v = k[1]
        if isinstance(v, dict):
            v = dict(last or {}, **v) if isinstance(last, dict) else dict(v)
        out.append([k[0], v] + list(k[2:]))
        last = v
    return out


def lerp(a, b, k):
    if isinstance(a, dict):
        return {key: lerp(a[key], b[key], k) if key in b else a[key] for key in set(a) | set(b) if key in a} | {key: b[key] for key in b if key not in a}
    if isinstance(a, (list, tuple)):
        return [lerp(x, y, k) for x, y in zip(a, b)]
    if isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool):
        return a + (b - a) * k
    return a if k < 1 else b


def value(track, t, ease='soft'):
    import studio as st
    if not is_track(track):
        return track
    if t <= track[0][0]:
        return track[0][1]
    for a, b in zip(track, track[1:]):
        if t <= b[0]:
            e = b[2] if len(b) > 2 else ease
            if e == 'step':
                return a[1] if t < b[0] else b[1]
            k = st.EASE[e]((t - a[0]) / max(1e-9, b[0] - a[0]))
            return lerp(a[1], b[1], k)
    return track[-1][1]


def prepare(film, ratio):
    f = resolve(film, ratio)
    last = {}
    for s in f.get('shots', []):                                   # a shot without a pose keeps the pose of the one before
        s['card'] = s.get('card', last)
        last = s['card'][-1][1] if is_track(s['card']) else s['card']
    for s in f.get('shots', []):
        for k in ('card', 'camera'):
            if is_track(s.get(k)):
                s[k] = filled(s[k])
    for l in f.get('lights', []):
        for k, v in list(l.items()):
            if is_track(v):
                l[k] = filled(v)
    return f


# ---- scene -----------------------------------------------------------------------------------------------------------
def rot(axis, deg):
    return Matrix.Rotation(math.radians(deg), 4, axis)


def put(o, M):
    """Sets location and rotation of an object from a matrix, keeping the Euler angles continuous (no jumps at 180 degrees)."""
    loc, q, sc = M.decompose()
    o.location = loc
    o.rotation_euler = q.to_euler('XYZ', o.rotation_euler)
    o.scale = sc


def pose_matrix(p):
    return Matrix.Translation(Vector(p.get('loc', (0, 0, 0)))) @ rot('Z', p.get('yaw', 0)) @ rot('X', p.get('tilt', 0)) @ rot('Z', p.get('roll', 0))


# ---- corrections of product.py (the same as in product_stills.py, which cannot be imported: it runs on import) ---------
def pcb_material(card, face, q=None):
    """Solder mask and gold of the board drawing, mapped on the plane of the imported mesh. The board GLB keeps its meshes
    in glTF axes (x along the board, y through it, z = board y), so the drawing is read at u = x / W, v = z / H."""
    import product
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
    b.link(b.math('ADD', mr, b.math('ADD', b.math('MULTIPLY', gold, gr - mr), b.math('MULTIPLY', light, sr - mr))), b.p.inputs['Roughness'])
    if q.get('coat'):                            # the mask is a lacquer: a clear coat where neither gold nor legend is
        b.link(b.math('MULTIPLY', q['coat'], b.math('SUBTRACT', 1.0, b.math('MAXIMUM', gold, light), clamp=True)), b.p.inputs['Coat Weight'])
        b.p.inputs['Coat Roughness'].default_value = q.get('coat_rough', 0.12)
    bump = b.node('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.25
    bump.inputs['Distance'].default_value = 0.02
    b.link(b.math('ADD', gold, light), bump.inputs['Height'])
    b.link(bump.outputs[0], b.p.inputs['Normal'])
    return b.m


def _pixels(img):
    import numpy as np
    w, h = img.size
    a = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(a)
    return a.reshape(h, w, 4)[::-1].copy()                    # top row first


def _rows(alpha, x1, y0, y1):
    """Bands of rows that carry ink, left part of a drawing."""
    r = (alpha[y0:y1, :x1] > 0.08).sum(1)
    out, start = [], None
    for i, v in enumerate(r):
        if v and start is None:
            start = i
        if not v and start is not None:
            out.append((start + y0, i + y0))
            start = None
    return out


def panel_front(assets, work):
    """The front print of the style "panel" in the rendered assets still carries HANDHELD GAME SYSTEM under the wordmark.
    The product is a terminal (facts.md), so that line is replaced by PERSONAL AGENT TERMINAL, taken from the rear print
    and scaled by the ratio of the two wordmarks. Returns the path of the corrected drawing."""
    import numpy as np
    f = bpy.data.images.load(os.path.join(assets, 'art', 'panel-front.png'))
    b = bpy.data.images.load(os.path.join(assets, 'art', 'panel-back.png'))
    F, B = _pixels(f), _pixels(b)
    H, W = F.shape[:2]
    (fl0, fl1), (fs0, fs1) = _rows(F[:, :, 3], W // 2, 0, H // 2)[:2]
    (bl0, bl1), (bs0, bs1) = _rows(B[:, :, 3], W // 2, 0, H // 2)[:2]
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
    P = _pixels(tmp)
    fx = cols(F, fs0, fs1)
    F[fs0 - m:fs1 + m, fx[0] - m:fx[-1] + m, 3] = 0.0            # the old line goes
    x = int(round(cols(F, fl0, fl1)[0] + (bx[0] - cols(B, bl0, bl1)[0]) * k - m * k))
    y = int(round(fs0 - m * k))
    reg = F[y:y + nh, x:x + nw]
    a = P[:, :, 3:4]
    reg[:, :, :3] = P[:, :, :3] * a + reg[:, :, :3] * (1 - a)
    reg[:, :, 3:4] = a + reg[:, :, 3:4] * (1 - a)
    os.makedirs(work, exist_ok=True)
    path = os.path.join(work, 'panel-front.png')
    img = bpy.data.images.new('panel-front-fixed', W, H, alpha=True)
    img.pixels.foreach_set(F[::-1].ravel())
    img.filepath_raw, img.file_format = path, 'PNG'
    img.save()
    for i in (f, b, tmp, img):
        bpy.data.images.remove(i)
    return path


class Film:
    def __init__(self, film, ratio, assets, lang='zh'):
        import product
        import studio as st
        self.st, self.f, self.ratio, self.assets, self.lang = st, film, ratio, assets, lang
        self.fps = film.get('fps', 24)
        self.frames = int(round(film['seconds'] * self.fps))
        self.cards = []
        specs = self.specs = film.get('cards', [{'scheme': 'warm'}])
        for c in specs:
            card = product.build(assets, c.get('scheme', 'warm'), c.get('symbol', 'cross'), board=c.get('board', True) is True)
            for face in ('top', 'bottom'):                     # the drawing of the board on its plane (see pcb_material)
                o = card.objects.get('board:pcb-' + face)
                if o:
                    o.data.materials.clear()
                    o.data.materials.append(pcb_material(card, face, film.get('pcb')))
            self.cards.append(card)
        src = next((card for card, c in zip(self.cards, specs) if c.get('board', True) is True), None)
        for card, c in zip(self.cards, specs):
            if c.get('board') == 'roller':                     # only the wheel of the side roller, copied from a card with board
                if src is None:
                    raise SystemExit("board='roller' needs one card with board=True")
                for k, so in list(src.objects.items()):
                    if k.startswith('board:part-SW3'):
                        o = bpy.data.objects.new(so.name + '-' + card.scheme, so.data)
                        card.col.objects.link(o)
                        o.parent = card.parts['board']
                        o.matrix_parent_inverse = so.matrix_parent_inverse.copy()
                        o.matrix_basis = so.matrix_basis.copy()
                        card.objects[k] = o
        for card in self.cards:
            self._rig_card(card)
            card.loose = {}                                    # board parts that move with an exploded group: name -> (objects, base matrices)
            for g in film.get('explode', []):
                for n in g.get('objects', []):
                    objs = [o for k, o in card.objects.items() if k == n or k.startswith(n + '-')]
                    card.loose[n] = (objs, {o: o.matrix_basis.copy() for o in objs})
        self.card = self.cards[0]
        self.lights = {}

    # ---- the model, made to move
    def _rig_card(self, card):
        # five lights one by one: a ladder value counts the lit pipes from the left; the status light has its own value
        b = card.mats.get('clear')
        if b:
            p = b.p
            src = p.inputs['Emission Strength'].links[0].from_socket
            s = b.node('ShaderNodeSeparateXYZ')
            b.link(b.obj, s.inputs[0])
            x = s.outputs[0]
            idx = b.math('FLOOR', b.math('DIVIDE', b.math('SUBTRACT', x, 37.75), 4.0))
            card.row_value = b.node('ShaderNodeValue')
            card.row_value.outputs[0].default_value = 0.0
            card.status_value = b.node('ShaderNodeValue')
            card.status_value.outputs[0].default_value = 0.0
            row = b.math('MINIMUM', b.math('MAXIMUM', b.math('SUBTRACT', card.row_value.outputs[0], idx), 0.0), 1.0)
            isrow = b.math('LESS_THAN', x, 66.0)
            f = b.math('ADD', b.math('MULTIPLY', isrow, row), b.math('MULTIPLY', b.math('SUBTRACT', 1.0, isrow), card.status_value.outputs[0]))
            b.link(b.math('MULTIPLY', src, f), p.inputs['Emission Strength'])
            card.led_value.outputs[0].default_value = 1.0
        # SELECT and START are one rubber part: each gets a shape key that pushes its own pill down
        o = card.objects.get('rubber-ss')
        card.ss = {}
        if o:
            o.shape_key_add(name='Basis')
            for name in ('SELECT', 'START'):
                cx, cy = KEYS[name]
                k = o.shape_key_add(name=name, from_mix=False)
                for i, v in enumerate(o.data.vertices):
                    x, y, z = v.co
                    if abs(x - cx) < 4.6 and abs(y - cy) < 4.0 and z > 1.9:
                        w = min(1.0, (z - 1.9) / 0.8)
                        k.data[i].co.z = z - RUBBER * w
                card.ss[name] = k
        # the wheel of the side roller (part of the board): it is pushed in; turning a smooth wheel would not be seen
        card.wheel = [o for n, o in card.objects.items() if n.startswith('board:part-SW3')]
        card.wheel_base = {o: o.matrix_basis.copy() for o in card.wheel}
        # lit parts of the card are seen and light their surroundings through the BSDF only; as sampled lights the large
        # emissive meshes (the rear with its cross, the display) made some frames dark
        for m in list(card.mats.values()) + [card.screen_mat]:
            if hasattr(m.m, 'cycles') and hasattr(m.m.cycles, 'emission_sampling'):
                m.m.cycles.emission_sampling = 'NONE'
        card.base = {pid: e.matrix_basis.copy() for pid, e in card.parts.items()}
        card.explode_dir = {p['id']: Vector(p['explode']) for p in card.D['parts']}
        for e in card.parts.values():
            e.rotation_mode = 'XYZ'

    def point(self, mm, card=None):
        """A point of the board frame (mm) in world units, at the current pose."""
        c = card or self.card
        return c.root.matrix_world @ c.body.matrix_local @ Vector(mm)

    # ---- set
    def build_set(self):
        st, f = self.st, self.f
        name = f.get('set', 'dark')
        w = f.get('world', {})
        if name == 'end':
            st.cyclorama('#ece4d4', floor=f.get('floor', 0.0), rough=.8, depth=150, radius=80)
            st.world(w.get('color', '#fff4e4'), w.get('strength', .40), back=w.get('back', '#ece4d4'))
        else:
            st.world(w.get('color', '#c9d2de'), w.get('strength', .03), back=w.get('back', '#0b0a0a'))
            if name == 'dark':
                m = st.material('floor', f.get('floor_color', '#151413'), f.get('floor_rough', .42))
                st.plane('floor', 600, (0, 0, f.get('floor', -0.55)), mat=m)
        for l in f.get('lights', []):
            o = st.softbox(l['name'], (0, 0, 10), (0, 0, 0), size=l.get('size', 8), size_y=l.get('size_y'), power=1.0, color=l.get('color', '#ffffff'),
                           spread=l.get('spread', 180))
            self.lights[l['name']] = (o, l)

    # ---- one moment
    def shot_of(self, t):
        shots = self.f['shots']
        s = shots[0]
        for x in shots:
            if t + 1e-6 >= x['at']:
                s = x
        return s

    def apply(self, t, shot, seen=0):
        """Puts everything where it is at film time t (seconds), using the camera and pose of `shot`. Of several cards only
        `seen` stands in its place; the others wait below the floor (moving them keeps the render data intact, hiding does not)."""
        f = self.f
        pose = value(shot.get('card', {}), t)
        for i, c in enumerate(self.cards):
            extra = self.specs[i].get('yaw', 0)
            put(c.root, pose_matrix(dict(pose, yaw=pose.get('yaw', 0) + extra)) if i == seen else Matrix.Translation((0, 0, -80)))
        for c in self.cards:
            self._parts(c, t)
            self._lights(c, t)
        if 'screen' in f:
            for c in self.cards:
                c.brightness(value(f['screen'].get('bright', 1.6), t))
        if 'glow' in f:
            for c, s in zip(self.cards, self.specs):
                c.glow(value(f['glow'], t) * s.get('glow', 1.0))
        bpy.context.view_layer.update()
        self._camera(value(shot.get('camera', {}), t))
        for name, (o, l) in self.lights.items():
            l = dict(l, **shot.get('lights', {}).get(name, {}))
            at, aim = Vector(value(l.get('at', (0, 0, 100)), t)), Vector(value(l.get('aim', (42.8, 27, 0)), t))
            if not l.get('world'):
                at, aim = self.point(at), self.point(aim)
            o.location = at
            o.rotation_euler = (aim - at).to_track_quat('-Z', 'Y').to_euler('XYZ', o.rotation_euler)
            o.data.energy = value(l.get('power', 100), t)

    def _parts(self, c, t):
        f = self.f
        loc = {pid: Vector((0, 0, 0)) for pid in c.parts}
        rots = {}
        for g in f.get('explode', []):
            v = value(g['track'], t)
            for pid in g['parts']:
                loc[pid] += Vector(g['to']) * v if 'to' in g else c.explode_dir[pid] * v * g.get('k', 1.0)
                if pid.startswith('screw') and 'screws' in f:
                    rots[pid] = -v * 360 * f['screws'].get('turns', 1.5)
            for n in g.get('objects', []):
                objs, base = c.loose.get(n, ((), {}))
                off = Vector(g.get('to', (0, 0, 0))) * v
                for o in objs:
                    o.matrix_basis = Matrix.Translation(off) @ base[o]
        # every key on its own; the cross key takes the direction that is pressed furthest (it rocks one way at a time)
        caps, cross = {'A': 0.0, 'B': 0.0}, (None, 0.0)
        for key, down, held, *depth in f.get('press', []):
            k = travel(self.st, t, down, held, depth[0] if depth else 1.0)
            if not k:
                continue
            if key in caps:
                caps[key] = max(caps[key], k)
            elif key in ('UP', 'DOWN', 'LEFT', 'RIGHT') and k > cross[1]:
                cross = (key, k)
        for key, k in caps.items():
            loc['cap-' + key.lower()] += Vector((0, 0, -CAP * k))
        if cross[0]:
            rots['dpad'] = cross
        for name, sk in c.ss.items():
            sk.value = max([travel(self.st, t, down, held, depth[0] if depth else 1.0) for key, down, held, *depth in f.get('press', []) if key == name] or [0.0])
        if 'slider' in f:
            loc['slider'] += Vector((0, -SLIDE * value(f['slider'], t), 0))
        push = max([travel(self.st, t, at, .22, 1.0, .05, .10) for at, kind in f.get('roller', []) if kind == 'push'] or [0.0])
        for o in c.wheel:                                          # its matrix mirrors one axis: set it whole
            o.matrix_basis = Matrix.Translation((-PUSH * push, 0, 0)) @ c.wheel_base[o]
        for pid, e in c.parts.items():
            m = Matrix.Translation(loc[pid]) @ c.base[pid]
            if pid == 'dpad' and 'dpad' in rots:
                key, k = rots['dpad']
                cx, cy = c.D['data']['keys']['DPAD']
                ax = {'UP': (1, 0), 'DOWN': (-1, 0), 'LEFT': (0, 1), 'RIGHT': (0, -1)}[key]
                a = TILT * k
                piv = Vector((cx, cy, 1.8))
                R = rot('X', -a * ax[0]) @ rot('Y', -a * ax[1])
                m = Matrix.Translation(loc[pid]) @ Matrix.Translation(piv + Vector((0, 0, -SINK * k))) @ R @ Matrix.Translation(-piv) @ c.base[pid]
            elif pid in rots and pid.startswith('screw'):
                o = c.objects.get(pid)
                if o:
                    bb = [Vector(v) for v in o.bound_box]
                    cx, cy = sum(v.x for v in bb) / 8, sum(v.y for v in bb) / 8
                    m = Matrix.Translation(loc[pid]) @ Matrix.Translation((cx, cy, 0)) @ rot('Z', rots[pid]) @ Matrix.Translation((-cx, -cy, 0)) @ c.base[pid]
            put(e, m)

    def _lights(self, c, t):
        L = self.f.get('leds')
        if not L or not hasattr(c, 'row_value'):
            return
        c.row_value.outputs[0].default_value = value(L.get('row', 0), t)
        c.status_value.outputs[0].default_value = value(L.get('status', 0), t)
        c.led_value.outputs[0].default_value = value(L.get('power', 1.0), t)

    def _camera(self, k):
        cam = self.rig
        tgt = self.point(k['aim']) if 'aim' in k else Vector(k.get('target', (0, 0, 0)))
        lens = k.get('lens', 60)
        if 'dist' in k:
            d = k['dist']
        else:
            pts = self.st.corners(self.card)
            d = cam.fit(pts, k.get('az', 0), k.get('el', 10), tuple(tgt), k.get('fill', .5), k.get('fill_h', .9), lens, k.get('roll', 0))
        focus = tuple(self.point(k['focus'])) if 'focus' in k else None
        prev = cam.o.rotation_quaternion.copy()
        cam.place(k.get('az', 0), k.get('el', 10), d, tuple(tgt), k.get('roll', 0), lens, tuple(k.get('shift', (0, 0))), k.get('fstop'), focus)
        if prev.dot(cam.o.rotation_quaternion) < 0:
            cam.o.rotation_quaternion = -cam.o.rotation_quaternion
        if focus is None and k.get('fstop') is not None:
            cam.cam.dof.focus_distance = d

    # ---- keys for every frame
    def keyframes(self, first, last, blur):
        prefs = bpy.context.preferences.edit
        prefs.keyframe_new_interpolation_type = 'LINEAR'
        offs = (-.25, 0.0, .25) if blur else (0.0,)
        animated = self._animated()
        roots = {c.root: i for i, c in enumerate(self.cards)}
        show = [int(round(value(self.f['show'], n / self.fps))) if 'show' in self.f else 0 for n in range(first, last + 2)]
        for n in range(first, last + 1):
            shot = self.shot_of(n / self.fps)
            seen = show[n - first]                                  # decided once per frame
            # roots of waiting cards get keys only next to a change, so that they stand still (no motion to sample)
            want = {seen} | ({show[n - first - 1]} if n > first else set(range(len(self.cards)))) | {show[n - first + 1]}
            for o in offs:
                t = (n + o) / self.fps
                self.apply(t, shot, seen)
                fr = n + 1 + o
                for obj, paths in animated:
                    if obj in roots and roots[obj] not in want and n != last:
                        continue
                    for p in paths:
                        obj.keyframe_insert(p, frame=fr)

    def _animated(self):
        out = [(self.rig.o, ('location', 'rotation_quaternion')), (self.rig.cam, ('lens', 'shift_x', 'shift_y')), (self.rig.cam.dof, ('focus_distance', 'aperture_fstop'))]
        f = self.f
        moves = any(k in f for k in ('explode', 'press', 'slider', 'roller'))
        for c in self.cards:
            out.append((c.root, ('location', 'rotation_euler')))
            c.root.rotation_mode = 'XYZ'
            if moves:
                out += [(e, ('location', 'rotation_euler')) for e in c.parts.values()]
            if 'roller' in f:
                out += [(o, ('location',)) for o in c.wheel]
            out += [(o, ('location',)) for objs, _ in c.loose.values() for o in objs]
            if any(p[0] in ('SELECT', 'START') for p in f.get('press', [])):
                out += [(sk, ('value',)) for sk in c.ss.values()]
            socks = []
            if is_track(f.get('screen', {}).get('bright')):
                socks.append(c.screen_value.outputs[0])
            if is_track(f.get('glow')):
                socks += [c.glow_value.outputs[0]] + ([c.fil_value.outputs[0]] if hasattr(c, 'fil_value') else [])
            if 'leds' in f and hasattr(c, 'row_value'):
                socks += [c.row_value.outputs[0], c.status_value.outputs[0], c.led_value.outputs[0]]
            out += [(s, ('default_value',)) for s in socks]
        for o, l in self.lights.values():
            if any(is_track(l.get(k)) for k in ('at', 'aim', 'power')) or any(name == o.name for s in f['shots'] for name in s.get('lights', {})):
                out.append((o, ('location', 'rotation_euler')))
                out.append((o.data, ('energy',)))
        return out


def render(a):
    import studio as st
    if a.spec.endswith('.py'):                                   # a file of films elsewhere (tests, variants)
        u = importlib.util.spec_from_file_location('cgspec', a.spec)
        spec = importlib.util.module_from_spec(u)
        u.loader.exec_module(spec)
    else:
        spec = importlib.import_module(a.spec)
    film = prepare(spec.FILMS[a.film], a.ratio)
    sc = st.reset(film.get('fps', 24))
    dev = st.device(a.device, a.gpu)
    W, H = SIZES[a.ratio]
    k = a.size / min(W, H)
    st.quality(a.spp, a.size, a.ratio, preview=a.spp < 24, noise=a.noise, blur=film.get('blur', False) and not a.noblur, exposure=film.get('exposure', 0.0),
               look=film.get('look', 'AgX - Medium High Contrast'))
    sc.render.resolution_x, sc.render.resolution_y = int(round(W * k / 2) * 2), int(round(H * k / 2) * 2)
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'                       # the OptiX denoiser of this build fails its checksum
    import product
    work = a.work or os.path.join(os.path.dirname(os.path.abspath(a.out)), '_art')
    fixed = {'panel-front': panel_front(a.assets, work)} if any(c.get('scheme') == 'panel' for c in film.get('cards', [])) else {}
    art = product.Card.art
    product.Card.art = lambda self, n: fixed.get(n) or art(self, n)
    F = Film(film, a.ratio, a.assets, a.lang)
    if 'screen' in film:
        img = film['screen']['image'].replace('{lang}', a.lang)
        img = img if os.path.isabs(img) else os.path.join(a.assets, 'ui', img)
        for c in F.cards:
            c.screen(img, 0.0)
    F.build_set()
    F.rig = st.Rig(60)
    first, last = 0, F.frames - 1
    pick = None
    if a.frames and ',' in a.frames:                              # single frames: 12,96,140
        pick = sorted({int(x) for x in a.frames.split(',')})
        first, last = pick[0], pick[-1]
    elif a.frames:
        x, _, y = a.frames.partition('-')
        first, last = int(x), int(y or x)
    t0 = time.time()
    F.keyframes(first, last, film.get('blur', False) and not a.noblur)
    print('KEYS', a.film, a.ratio, f'{time.time() - t0:.1f}s', flush=True)
    sc.frame_start, sc.frame_end, sc.frame_step = first + 1, last + 1, a.step
    os.makedirs(a.out, exist_ok=True)
    sc.render.filepath = os.path.join(a.out, '####')
    sc.render.use_overwrite = False
    sc.render.image_settings.color_depth = '16' if a.deep else '8'
    sc.render.image_settings.compression = 15
    t0 = time.time()
    if pick:
        for n in pick:
            sc.frame_set(n + 1)
            sc.render.filepath = os.path.join(a.out, f'{n + 1:04d}')
            bpy.ops.render.render(write_still=True)
    else:
        bpy.ops.render.render(animation=True)
    n = len(pick) if pick else len(range(first, last + 1, a.step))
    print('DONE', a.film, a.ratio, dev, f'{n} frames', f'{time.time() - t0:.0f}s', f'{(time.time() - t0) / max(1, n):.2f}s/frame', flush=True)


def encode_vse(a):
    """PNG frames of one folder to H.264 with Blender's own encoder (constant quality, no sound)."""
    files = sorted(f for f in os.listdir(a.encode) if f.endswith('.png') and f[:4].isdigit())
    sc = bpy.context.scene
    sc.render.fps = a.fps
    img = bpy.data.images.load(os.path.join(a.encode, files[0]))
    w, h = img.size
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    se = sc.sequence_editor_create()
    strips = se.strips if hasattr(se, 'strips') else se.sequences
    s = strips.new_image('frames', os.path.join(a.encode, files[0]), 1, 1)
    for f in files[1:]:
        s.elements.append(f)
    s.colorspace_settings.name = 'sRGB'
    sc.frame_start, sc.frame_end = 1, len(files)
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.sequencer_colorspace_settings.name = 'sRGB'
    sc.render.dither_intensity = 1.0
    im = sc.render.image_settings
    im.media_type = 'VIDEO'
    im.file_format = 'FFMPEG'
    ff = sc.render.ffmpeg
    ff.format, ff.codec = 'MPEG4', 'H264'
    ff.constant_rate_factor, ff.custom_constant_rate_factor = 'CUSTOM', a.crf
    ff.ffmpeg_preset = 'BEST'
    ff.gopsize, ff.use_max_b_frames, ff.max_b_frames = a.fps * 2, True, 2
    ff.audio_codec = 'NONE'
    sc.render.use_sequencer = True
    sc.render.filepath = a.video
    bpy.ops.render.render(animation=True)
    print('VIDEO', a.video, len(files), 'frames', flush=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--assets')
    p.add_argument('--film')
    p.add_argument('--ratio', default='16x9')
    p.add_argument('--out')
    p.add_argument('--spec', default='cgfilms')
    p.add_argument('--lang', default='zh')
    p.add_argument('--frames', default=None)
    p.add_argument('--step', type=int, default=1)
    p.add_argument('--size', type=int, default=1080)
    p.add_argument('--spp', type=int, default=96)
    p.add_argument('--noise', type=float, default=.02)
    p.add_argument('--deep', action='store_true')
    p.add_argument('--noblur', action='store_true')
    p.add_argument('--gpu', type=int, default=None)
    p.add_argument('--device', default='AUTO')
    p.add_argument('--work', default=None, help='folder for corrected drawings (default: _art beside --out)')
    p.add_argument('--encode', default=None)
    p.add_argument('--video', default=None)
    p.add_argument('--crf', type=int, default=12)
    p.add_argument('--fps', type=int, default=24)
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    if a.encode:
        encode_vse(a)
    else:
        render(a)


main()
