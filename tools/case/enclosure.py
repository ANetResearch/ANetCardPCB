"""Parametric enclosure for the ANet Card main board.

The board is read from the project file (.epro2): screw holes, display, keys, LEDs, microphones and
edge connectors are taken from the component positions, so a later board revision can be fitted by
running the script again. Dimensions that belong to the case are in P below.

Frame: board frame in mm. Origin at the lower left corner of the board, X right, Y up, Z = 0 on the
front face of the board and positive towards the user. The rear face of the board is at Z = -1.6.

Output (--out): one STEP and one STL per part, assembly STEP, geometry.json with the values the
checks and the web viewer need.

The body is one piece: front and side walls. The rear is a flat plate that sits in the body. The front exists
in several styles and with three key sets; the rear plate exists with four light symbols. Most styles are
the classic front with a printed surface. Parts that differ are named part@style-keys, part@keys or part@symbol.

Usage: tools/case/build.sh (runs this script, the fit check and the web export)
Requires: cadquery >= 2.4 (tools/case/requirements.txt).
"""
import argparse
import concurrent.futures as cf
import itertools
import json
import math
import os
import sys

import cadquery as cq

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'eda'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'site'))
import geom  # noqa: E402
import model3d  # noqa: E402

P = {
    'board_t': 1.6,         # board thickness
    'gap': 0.40,            # board edge to the inner wall
    'wall': 1.40,           # side wall
    'front_in': 2.70,       # inner face of the front
    'front_out': 3.90,      # outer face of the front (wall 1.20)
    'rear_in': -5.60,       # inner face of the rear plate and the ledge it rests on
    'rear_out': -7.10,      # outer face of the rear plate (1.50)
    'axis': -3.20,          # height of the slanted openings, in line with the USB receptacle
    'edge_r': 2.20, 'edge_rear_r': 1.60,        # outer edge radii of the body
    'plate_d': 0.85, 'plate_gap': 0.07,         # edge of the rear plate outside the board line, and its clearance
    'corner_r': 3.20,       # corner radius of the board
    'chamfer_r': 2.40,      # rounding of the two chamfer corners at the board line
    'corner_out': 6.0, 'chamfer_out': 5.0,      # corner radii of the outside
    'draft': 0.5,           # draft of the outer side walls, degrees
    'draft_in': 0.5,        # draft of inner walls, bosses and pins, degrees
    'battery': (62.0, 30.0, 3.5), 'battery_tape': 0.15,
    'speaker': (35.0, 20.0, 3.5),               # sound leaves through the long side at the top edge
    'coil': (32.0, 26.0, 0.40), 'coil_c': (55.5, 16.0),
    'roller_relief': 0.30,
    # display window: glass, frame
    # lit area of the display: it sits 0.625 mm off the centre of the module, away from the solder tail, as measured on
    # the case of the 3.0 board. Opening: width, height, corner radius and the cut of the upper left corner
    'lcd_shift': 0.625, 'opening': (32.37, 17.74, 3.0, 2.0),
    'glass_m': 1.20, 'lens_t': 0.80, 'tape': 0.10, 'bezel_w': 1.70, 'bezel_top': 4.25,
    # caps rest on the rubber at this height (design manual)
    'cap_rest': 1.80, 'cap_flange': 0.70, 'cap_gap': 0.20, 'cross_gap': 0.25,
    # low-profile set
    'dpad_top': 5.40, 'dpad_half': 10.2, 'dpad_arm': 7.4, 'dpad_flange_r': 11.1,
    'ab_top': 5.60, 'ab_r': 4.40, 'ab_flange_r': 5.70,
    # original AGB set: A/B from the CAD remake by porcinus, D-pad heights from the design manual
    'agb_dpad_top': 5.70, 'agb_dpad_half': 10.4, 'agb_dpad_arm': 7.6, 'agb_dpad_flange': (12.0, 0.90),
    'agb_ab_top': 10.60, 'agb_ab_r': 4.50, 'agb_ab_ear': (6.20, 5.80), 'agb_island': (7.30, 7.20),
    # A/B caps of the AGS (SP): body, flange and ears measured on a community CAD model and on teardown photographs
    # scaled by the pitch of the two keys (13.61 mm); the height is from the photographs only, +-0.3 mm.
    # ears: angle seen from the front and width
    'sp_ab': {'r': 4.00, 'flange_r': 4.65, 'flange': 0.70, 'ear_r': 5.90, 'h': 4.00,
              'ears': {'A': ((40, 1.55), (140, 1.55), (270, 2.35)), 'B': ((90, 1.85), (180, 1.65), (270, 2.35))}},
    # posts of the body that keep the SP caps upright: beside the wide ear, and above A against swapped caps
    'sp_post': {'gap': 0.25, 'w': 0.90, 'r0': 4.75, 'r1': 6.00, 'z': 1.00},
    # slanted openings for speaker and microphones: length, width, pitch, angle
    'slot': (3.5, 0.80, 2.0, 45.0), 'slot_n_speaker': 10, 'slot_n_mic': 4,
    # light pipe YFP1.9K-2.2: body 1.9, ribs 2.2, head 2.4 x 0.3, body length 2.2
    'pipe': {'body': 1.9, 'ribs': 2.2, 'head': 2.4, 'head_t': 0.30, 'L': 2.2, 'tip': 1.4, 'hole': 2.05},
    # socket screw M2 x 8 (head 4.0 x 0.8, 1.3 hex) and heat-set insert M2, 3.5 x 3.0
    'screw': {'d': 2.0, 'L': 8.0, 'head_d': 4.0, 'head_t': 0.80, 'hex': 1.3, 'seat': -5.55, 'pocket_d': 4.6},
    'insert': {'od': 3.5, 'h': 3.0, 'hole': 3.2},
    # rear plate: recess over battery and coil (x, y, radius, floor), groove of the filament, skin left in front of it
    'recess': {'x': (8.6, 73.6), 'y': (0.9, 31.9), 'r': 2.0, 'z': -6.05},
    'filament': {'d': 1.0, 'z': -6.15, 'w': 1.15, 'floor': -6.67},
    'right_gap': 0.60,      # inner wall at the wheel side: the board is pushed there while the lever of the switch passes the rim
}

# appearance of the front; the second row is the classic body with another print
STYLES = ('classic', 'cockpit', 'full', 'pebble', 'ribs',
          'panel', 'stripe', 'dots', 'gauge', 'trace', 'split')
KEYS = ('sp', 'slim', 'agb')                            # AGS A/B caps with the AGB D-pad, low-profile caps, AGB caps
NOTCH = ('cut', 'plain')                              # upper left corner of the display: cut at 45 degrees, or round
SYMBOLS = ('cross', 'smile', 'slash', 'frame')          # light symbol of the rear plate
VARIES = {      # parts that depend on the configuration; every other part is common
    'front': ('style', 'keys'), 'bezel': ('style', 'notch'), 'lens': ('style', 'notch'),
    'pipes-row': ('style',), 'pipe-status': ('style',), 'dpad': ('keys',), 'cap-a': ('keys',), 'cap-b': ('keys',), 'rear': ('symbol',), 'filament': ('symbol',),
}
PLATED = ('cockpit', 'full')                            # styles with one thin dark plate instead of frame and glass
ABSENT = {('bezel', k) for k in PLATED}
EXCLUDED = {('full', 'agb')}                            # the raised island of the AGB caps has no place in the full plate
PRINTED = STYLES[5:]


def same(style, part):
    """Style whose solid is used: printed styles share the classic body, the ribbed body shares its frame and glass."""
    return 'classic' if style in PRINTED or (style == 'ribs' and part != 'front') else style


def solid_name(part, cfg):
    """File name of a part in a configuration, or None when the configuration does not have it."""
    ax = VARIES.get(part)
    if not ax:
        return part
    if 'style' in ax and ((part, cfg['style']) in ABSENT or ('keys' in ax and (cfg['style'], cfg['keys']) in EXCLUDED)):
        return None
    return part + '@' + '-'.join(same(cfg[a], part) if a == 'style' else cfg[a] for a in ax)


# ---------------------------------------------------------------------------------------- 2D helpers
def offset_poly(pts, d):
    """Offset a CCW convex-or-not polygon outwards by d (mitred corners)."""
    n = len(pts)
    out = []
    for i in range(n):
        (x0, y0), (x1, y1), (x2, y2) = pts[i - 1], pts[i], pts[(i + 1) % n]
        a = math.atan2(y1 - y0, x1 - x0)
        b = math.atan2(y2 - y1, x2 - x1)
        n1 = (math.sin(a), -math.cos(a))
        n2 = (math.sin(b), -math.cos(b))
        k = 1 + n1[0] * n2[0] + n1[1] * n2[1]
        out.append((x1 + d * (n1[0] + n2[0]) / k, y1 + d * (n1[1] + n2[1]) / k))
    return out


def rounded(pts, radii, z):
    """Wire of a CCW polygon at height z with a radius at each vertex."""
    n = len(pts)
    seg = []
    for i in range(n):
        p0, p1, p2 = pts[i - 1], pts[i], pts[(i + 1) % n]
        r = radii[i]
        u = (p0[0] - p1[0], p0[1] - p1[1])
        v = (p2[0] - p1[0], p2[1] - p1[1])
        lu, lv = math.hypot(*u), math.hypot(*v)
        u, v = (u[0] / lu, u[1] / lu), (v[0] / lv, v[1] / lv)
        ang = math.acos(max(-1, min(1, u[0] * v[0] + u[1] * v[1])))
        if r <= 1e-6 or abs(ang - math.pi) < 1e-6:
            seg.append((p1, None, p1))
            continue
        t = r / math.tan(ang / 2)
        a = (p1[0] + u[0] * t, p1[1] + u[1] * t)
        b = (p1[0] + v[0] * t, p1[1] + v[1] * t)
        w = (u[0] + v[0], u[1] + v[1])
        lw = math.hypot(*w)
        c = (p1[0] + w[0] / lw * r / math.sin(ang / 2), p1[1] + w[1] / lw * r / math.sin(ang / 2))
        m = (c[0] - w[0] / lw * r, c[1] - w[1] / lw * r)
        seg.append((a, m, b))
    edges = []
    V = lambda p: cq.Vector(p[0], p[1], z)  # noqa: E731
    for i in range(n):
        a, m, b = seg[i]
        if m is not None:
            edges.append(cq.Edge.makeThreePointArc(V(a), V(m), V(b)))
        nx = seg[(i + 1) % n][0]
        if math.hypot(nx[0] - b[0], nx[1] - b[1]) > 1e-6:
            edges.append(cq.Edge.makeLine(V(b), V(nx)))
    return cq.Wire.assembleEdges(edges)


def prism(pts, radii, z0, z1, taper=0.0):
    """Solid between z0 and z1; the profile is exact at z0 and shrinks with taper towards z1."""
    w = rounded(pts, radii, z0)
    return cq.Workplane(obj=cq.Solid.extrudeLinear(w, [], cq.Vector(0, 0, z1 - z0), taper))


def cyl(x, y, r, z0, z1, taper=0.0):
    r1 = r - abs(z1 - z0) * math.tan(math.radians(taper))
    if abs(r - r1) < 1e-9:
        s = cq.Solid.makeCylinder(r, abs(z1 - z0), cq.Vector(x, y, min(z0, z1)))
    else:
        s = cq.Solid.makeCone(r, r1, abs(z1 - z0), cq.Vector(x, y, z0), cq.Vector(0, 0, 1 if z1 > z0 else -1))
    return cq.Workplane(obj=s)


def box(x0, x1, y0, y1, z0, z1):
    return cq.Workplane(obj=cq.Solid.makeBox(x1 - x0, y1 - y0, z1 - z0, cq.Vector(x0, y0, z0)))


def rect(cx, cy, w, h):
    return [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)]


def stadium(cx, cy, length, width, ang, z0, z1):
    """Slot with round ends: overall length and width, axis angle in degrees."""
    pts = rect(0, 0, length, width)
    s = prism(pts, [width / 2 - 1e-3] * 4, z0, z1)
    return s.rotate((0, 0, 0), (0, 0, 1), ang).translate((cx, cy, 0))


def side_slot(c, n, width, height, zc, d0, d1, r=None):
    """Opening through a side wall: centre c on the board edge line, outward normal n, from depth d0 to d1."""
    r = (min(width, height) / 2 - 1e-3) if r is None else r
    pl = cq.Plane(origin=(c[0] + n[0] * d0, c[1] + n[1] * d0, zc), xDir=(-n[1], n[0], 0), normal=(n[0], n[1], 0))
    return cq.Workplane(pl).sketch().rect(width, height).vertices().fillet(r).finalize().extrude(d1 - d0)


def inside(x, y, poly):
    hit = False
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


def union(items):
    s = items[0]
    for i in items[1:]:
        s = s.union(i)
    return s


def cut(s, tools):
    for t in tools:
        s = s.cut(t)
    return s


# -------------------------------------------------------------------------------------- board data
def read_board(path):
    b = geom.Board(path)
    data = {'src': os.path.basename(path)}
    x0, y0, W, H = b.bounds()
    data['size'] = (W, H)
    out = b.outline[0]
    # chamfer at the upper left: the longest edge that is neither horizontal nor vertical
    best = None
    for p, q in zip(out, out[1:] + out[:1]):
        L = math.hypot(q[0] - p[0], q[1] - p[1])
        if min(abs(q[0] - p[0]), abs(q[1] - p[1])) > 1 and (best is None or L > best[0]):
            best = (L, p, q)
    a, c = sorted(best[1:], key=lambda p: p[0])
    data['chamfer'] = [tuple(a), tuple(c)]
    rubber, caps = model3d.agb_keys(b)
    data['rubber'] = rubber
    data['keys'] = {('DPAD' if k['kind'] == 'dpad' else k['label']): tuple(k['c']) for k in caps}
    C = b.comps
    data['screws'] = [(C[k].x, C[k].y) for k in ('SCREW1', 'SCREW2', 'SCREW3', 'SCREW4')]
    lcd = C['LCD1']
    f = geom.transform(lcd.x, lcd.y, lcd.angle, False)
    pts = [f(*p) for run in lcd.fp.silk for p in run]
    pads_ = [q for _, _, poly in lcd.geometry()['pads'] for q in poly]
    tail = sum(p[0] for p in pads_) / len(pads_), sum(p[1] for p in pads_) / len(pads_)
    data['lcd'] = (min(p[0] for p in pts), max(p[0] for p in pts), min(p[1] for p in pts), max(p[1] for p in pts))

    # centre of the lit area: from the solder tail towards the far end of the module
    mx, my = (data['lcd'][0] + data['lcd'][1]) / 2, (data['lcd'][2] + data['lcd'][3]) / 2
    k = (math.copysign(1, mx - tail[0]), 0) if abs(mx - tail[0]) > abs(my - tail[1]) else (0, math.copysign(1, my - tail[1]))
    data['lit'] = (mx + k[0] * P['lcd_shift'], my + k[1] * P['lcd_shift'])

    def centre(des):
        g = C[des].geometry()
        xs = [q[0] for _, _, poly in g['pads'] for q in poly]
        ys = [q[1] for _, _, poly in g['pads'] for q in poly]
        return ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
    for k in ('LED1', 'LED2', 'LED3', 'LED4', 'LED5', 'LED6', 'LED7', 'MIC1', 'MIC2', 'BOOT_KEY', 'RESET_KEY'):
        data[k] = centre(k)
    # parts whose body is not centred on the lands
    data['J2'] = (C['J2'].x if 15 < C['J2'].x < 23 else 19.0, H)
    pads = {n: (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)) for n, _, p in C['J1'].geometry()['pads']}
    data['card'] = (pads['1'][0] - 2.25 - 0.95, H)        # TF PUSH drawing: card centre 3.20 from pin 1
    data['card_front'] = pads['1'][1] - 0.30 + 15.30      # socket opening
    up = {n: (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)) for n, _, p in C['USB1'].geometry()['pads']}
    usb = ((up['5'][0] + up['8'][0]) / 2 + (up['6'][0] + up['7'][0]) / 2) / 2, ((up['5'][1] + up['8'][1]) / 2 + (up['6'][1] + up['7'][1]) / 2) / 2
    data['usb_pads'] = usb
    sw = {n: (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)) for n, _, p in C['MASTER_SW'].geometry()['pads']}
    data['switch_y'] = (sw['4'][1] + sw['7'][1]) / 2
    r3 = {n: (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)) for n, _, p in C['SW3'].geometry()['pads']}
    data['roller'] = (r3['A'][0] + 7.65, (r3['A'][1] + r3['B'][1]) / 2)
    zf = json.load(open(os.path.join(ROOT, 'drafts', 'R23', 'zones.json'), encoding='utf-8'))
    for z in zf['zones']:
        data['battery_c' if z['name'].startswith('Cell') else 'speaker_c'] = tuple(z['rect'][:2])
    return b, data


def obstacles(part_file_parts):
    """Boxes (x0, x1, y0, y1, side, h) of every modelled part, for placing the edge ribs."""
    out = []
    for p in part_file_parts:
        if p['shape'] == 'model':
            for bx in p['boxes']:
                a = math.radians(bx[4])
                hx = abs(bx[2] / 2 * math.cos(a)) + abs(bx[3] / 2 * math.sin(a))
                hy = abs(bx[2] / 2 * math.sin(a)) + abs(bx[3] / 2 * math.cos(a))
                out.append((bx[0] - hx, bx[0] + hx, bx[1] - hy, bx[1] + hy, p['side'], p['h']))
        elif p['shape'] == 'disc':
            c, r = p['c'], p['r']
            out.append((c[0] - r, c[0] + r, c[1] - r, c[1] + r, p['side'], p['h']))
        else:
            xs, ys = [q[0] for q in p['poly']], [q[1] for q in p['poly']]
            out.append((min(xs), max(xs), min(ys), max(ys), p['side'], p['h']))
    return out


# ------------------------------------------------------------------------------------------- parts
def smooth(pts, radii):
    """Open polyline with rounded corners as [('L', a, b) | ('A', a, m, b)]."""
    n, seg, last = len(pts), [], pts[0]
    for i in range(1, n - 1):
        p0, p1, p2, r = pts[i - 1], pts[i], pts[i + 1], radii[i]
        u = (p0[0] - p1[0], p0[1] - p1[1])
        v = (p2[0] - p1[0], p2[1] - p1[1])
        lu, lv = math.hypot(*u), math.hypot(*v)
        u, v = (u[0] / lu, u[1] / lu), (v[0] / lv, v[1] / lv)
        ang = math.acos(max(-1, min(1, u[0] * v[0] + u[1] * v[1])))
        t = r / math.tan(ang / 2)
        a, b = (p1[0] + u[0] * t, p1[1] + u[1] * t), (p1[0] + v[0] * t, p1[1] + v[1] * t)
        w = (u[0] + v[0], u[1] + v[1])
        lw = math.hypot(*w)
        k = r / math.sin(ang / 2) - r
        m = (p1[0] + w[0] / lw * k, p1[1] + w[1] / lw * k)
        if math.hypot(a[0] - last[0], a[1] - last[1]) > 1e-6:
            seg.append(('L', last, a))
        seg.append(('A', a, m, b))
        last = b
    seg.append(('L', last, pts[-1]))
    return seg


def sample(seg, step=0.35):
    """Points along a smooth() path."""
    out = [seg[0][1]]
    for s in seg:
        if s[0] == 'L':
            out.append(s[2])
            continue
        (x0, y0), (x1, y1), (x2, y2) = s[1:]
        d = 2 * (x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1))
        q = [x * x + y * y for x, y in s[1:]]
        cx = (q[0] * (y1 - y2) + q[1] * (y2 - y0) + q[2] * (y0 - y1)) / d
        cy = (q[0] * (x2 - x1) + q[1] * (x0 - x2) + q[2] * (x1 - x0)) / d
        r = math.hypot(x0 - cx, y0 - cy)
        a0, a1, a2 = (math.atan2(y - cy, x - cx) for x, y in s[1:])
        d1 = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        d2 = (a2 - a1 + math.pi) % (2 * math.pi) - math.pi
        n = max(3, int(abs(d1 + d2) * r / step))
        out += [(cx + r * math.cos(a0 + (d1 + d2) * k / n), cy + r * math.sin(a0 + (d1 + d2) * k / n)) for k in range(1, n + 1)]
    return out


def path_length(p):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(p, p[1:]))


class Case:
    def __init__(self, src, board3d):
        self.board, self.d = read_board(src)
        self.obs = obstacles(board3d['parts'])
        W, H = self.d['size']
        (ax, ay), (bx, by) = self.d['chamfer']
        self.W, self.H = W, H
        self.base = [(0, 0), (W, 0), (W, H), (bx, by), (ax, ay)]
        self.rad = [P['corner_r']] * 3 + [P['chamfer_r']] * 2
        s = 1 / math.sqrt(2)
        self.usb_n = (-s, s)
        # point on the chamfer line opposite the USB receptacle
        ux, uy = self.d['usb_pads']
        t = ((ux - ax) * (-self.usb_n[0]) + (uy - ay) * (-self.usb_n[1]))
        self.usb_c = (ux + self.usb_n[0] * t, uy + self.usb_n[1] * t)
        self.outer_d = P['gap'] + P['wall']
        lcd = self.d['lcd']
        self.lcd_c = ((lcd[0] + lcd[1]) / 2, (lcd[2] + lcd[3]) / 2)
        self.lcd_wh = (lcd[1] - lcd[0], lcd[3] - lcd[2])
        self.lit = self.d['lit']
        self.leds = ('LED7', 'LED6', 'LED5', 'LED4', 'LED3')
        # slanted openings: centre of each group on the edge, and the number of slots
        self.groups = {'speaker': (self.d['speaker_c'][0], H, (0, 1), P['slot_n_speaker']),
                       'mic1': (self.d['MIC1'][0], 0.0, (0, -1), P['slot_n_mic']),
                       'mic2': (W - self.d['MIC1'][0], 0.0, (0, -1), P['slot_n_mic'])}
        self.sites = {'T': self.rib_sites('T'), 'B': self.rib_sites('B')}

    def prof(self, d, z0, z1, taper=0.0):
        return prism(offset_poly(self.base, d), [r + d for r in self.rad], z0, z1, taper)

    def body(self, front_r):
        """Outside of the case with both edges rounded; the corners are rounder than an offset of the board."""
        rr = [P['corner_out']] * 3 + [P['chamfer_out']] * 2
        s = prism(offset_poly(self.base, self.outer_d), rr, P['rear_out'], P['front_out'], P['draft'])
        return s.faces('<Z').edges().fillet(P['edge_rear_r']).faces('>Z').edges().fillet(front_r)

    def opening(self, d, notch):
        """Outline over the lit area of the display grown by d, as points and radii."""
        w, h, r, leg = P['opening']
        pts = rect(*self.lit, w, h)
        rr = [r, r, r, r]
        if notch:
            (x, y) = pts[3]
            pts = pts[:3] + [(x + leg, y), (x, y - leg)]
            rr = [r, r, r, 0.7, 0.7]
        return offset_poly(pts, d), [max(0.4, q + d) for q in rr]

    def win(self, d, z0, z1, notch=False):
        """Prism over the display glass, grown by d."""
        pts, r = self.opening(P['glass_m'] + d, notch)
        return prism(pts, [min(q, 3.4 + max(0, d)) for q in r], z0, z1)

    def sight(self, z0, z1):
        """Hole in the front behind the glass: 0.3 mm larger than the printed opening."""
        pts, r = self.opening(0.30, False)
        return prism(pts, r, z0, z1)

    def rib_sites(self, face):
        """Places along the board edge where a 1 mm rib can touch one face of the board (0.7 mm in from the edge)."""
        W, H = self.W, self.H
        sites = []

        def free(x0, x1, y0, y1):
            m = 0.35
            for a0, a1, b0, b1, side, h in self.obs:
                if side == face and a0 < x1 + m and a1 > x0 - m and b0 < y1 + m and b1 > y0 - m:
                    return False
            if face == 'B':
                for c, (w, h, _) in ((self.d['battery_c'], P['battery']), (self.d['speaker_c'], P['speaker'])):
                    if c[0] - w / 2 - 0.5 < x1 and c[0] + w / 2 + 0.5 > x0 and c[1] - h / 2 - 0.5 < y1 and c[1] + h / 2 + 0.5 > y0:
                        return False
            else:
                for r in self.d['rubber']:
                    if r['kind'] == 'sheet':
                        for i in range(9):
                            for j in range(9):
                                if inside(x0 - .3 + (x1 - x0 + .6) * i / 8, y0 - .3 + (y1 - y0 + .6) * j / 8, r['poly']):
                                    return False
            for sx, sy in self.d['screws']:
                if math.hypot(sx - (x0 + x1) / 2, sy - (y0 + y1) / 2) < 5.0:
                    return False
            return True
        inn = 0.70

        def grille(edge, c):
            for x, y, _, count in self.groups.values():
                if edge == ('T' if y > 1 else 'B') and abs(c - x) < count * P['slot'][2] / 2 + 3.2:
                    return True
            return edge == 'L' and abs(c - self.d['switch_y']) < 8.8
        runs = [('B', 'x', 8, W - 8), ('T', 'x', 23, W - 8), ('L', 'y', 8, H - 16), ('R', 'y', 8, H - 8)]
        for edge, ax, lo, hi in runs:
            want = [lo + (hi - lo) * k for k in ((0.15, 0.5, 0.85) if edge == 'B' else (0.25, 0.75))]
            for w in want:
                best = None
                k = -14.0
                while k <= 14.0:
                    c = w + k
                    if lo <= c <= hi:
                        r = {'B': (c - 1, c + 1, -0.1, inn), 'T': (c - 1, c + 1, H - inn, H + .1),
                             'L': (-.1, inn, c - 1, c + 1), 'R': (W - inn, W + .1, c - 1, c + 1)}[edge]
                        if free(*r) and not grille(edge, c) and all(abs(c - s[1]) > 8 for s in sites if s[0] == edge) and (best is None or abs(k) < abs(best[1])):
                            best = (c, k)
                    k += 0.25
                if best:
                    sites.append((edge, round(best[0], 2)))
        return sites

    def ribs(self, face, z_free, z_root):
        out = []
        W, H = self.W, self.H
        inn = 0.70
        for edge, c in self.sites[face]:
            def add(g, z0, z1, i=inn):
                r = {'B': (c - .5, c + .5, -g, i), 'T': (c - .5, c + .5, H - i, H + g),
                     'L': (-g, i, c - .5, c + .5), 'R': (W - i, W + g, c - .5, c + .5)}[edge]
                out.append(box(*r, min(z0, z1), max(z0, z1)))
            if face == 'T':
                add(P['gap'] + 0.3, z_free, z_root)
                if edge in 'BT':
                    add(P['gap'] + 0.1, -1.40, z_free + 0.1, -0.15)     # guides the edge of the board
            else:
                add(P['gap'] - 0.15, z_free, z_root)
        return out

    # ---- side openings
    def slots(self, key, d0, d1):
        x, y, n, count = self.groups[key]
        L, w, pitch, ang = P['slot']
        pl = cq.Plane(origin=(x + n[0] * d0, y + n[1] * d0, P['axis']), xDir=(1, 0, 0), normal=(n[0], n[1], 0))
        # the plane normal decides the sign of its vertical axis; the slots lean the same way on both sides
        a = ang if n[1] < 0 else -ang
        pts = [((k - (count - 1) / 2) * pitch, 0) for k in range(count)]
        return cq.Workplane(pl).pushPoints(pts).slot2D(L, w, a).extrude(d1 - d0)

    def switch_y(self):
        return self.d['switch_y']

    def openings(self):
        """Openings of the side walls, and the inner reliefs that let the board pass on its way in."""
        d, W, H = self.d, self.W, self.H
        o = self.outer_d
        zu = -P['board_t'] - 1.58
        c = []
        c.append(side_slot(self.usb_c, self.usb_n, 9.5, 3.7, zu, -1.0, o + 2, 1.84))
        c.append(side_slot(self.usb_c, self.usb_n, 11.8, 5.6, zu, o - 0.55, o + 2, 2.7))
        c.append(side_slot(self.usb_c, self.usb_n, 10.4, 6.6, zu - 1.2, -1.0, 0.72, 0.3))       # the shell stands 0.49 outside the board
        zj = -P['board_t'] + 1.95 - 2.05
        c.append(cq.Workplane(obj=cq.Solid.makeCylinder(2.75, 6, cq.Vector(d['J2'][0], H - 1, zj), cq.Vector(0, 1, 0))))
        c.append(cq.Workplane(obj=cq.Solid.makeCone(2.75, 3.35, 0.6, cq.Vector(d['J2'][0], H + o - 0.6, zj), cq.Vector(0, 1, 0))))
        c.append(box(d['J2'][0] - 3.6, d['J2'][0] + 3.6, H - 0.5, H + P['plate_d'], P['rear_out'] - 1, 0.65))      # the nose stands 0.75 outside
        cx = d['card'][0]
        c.append(side_slot((cx, H), (0, 1), 12.1, 1.70, -2.42, -1.0, o + 2, 0.5))
        c.append(cq.Workplane(cq.Plane(origin=(cx, H + o - 0.7, -2.42), xDir=(1, 0, 0), normal=(0, 1, 0)))
                 .rect(12.1, 1.70).workplane(offset=0.75).rect(13.7, 3.3).loft(combine=True))
        # power switch: the paddle fills the opening, its flange runs in a recess of the inner wall
        y, zs = d['switch_y'], self.slider_z
        c.append(side_slot((0, y), (-1, 0), 11.0, 4.80, zs, 0, o + 1, 0.9))
        c.append(box(-(P['gap'] + 0.50), -P['gap'] + 0.2, y - 7.65, y + 7.65, P['rear_in'], zs + 2.95))
        rx, ry = d['roller']
        c.append(side_slot((W, ry), (1, 0), 13.4, 2.90, self.wheel_z, 0.1, o + 2, 1.4))
        for k in self.groups:
            c.append(self.slots(k, -0.2, o + 2))
        return c

    slider_z = -2.20
    wheel_z = -4.60

    # ---- front
    def island(self, d, z0, z1, taper=0.0):
        """Stadium around A and B; d is the radius."""
        (ax, ay), (bx, by) = self.d['keys']['A'], self.d['keys']['B']
        L = math.hypot(ax - bx, ay - by)
        ang = math.degrees(math.atan2(ay - by, ax - bx))
        s = prism(rect(0, 0, L + 2 * d, 2 * d), [d - 1e-3] * 4, z0, z1, taper)
        return s.rotate((0, 0, 0), (0, 0, 1), ang).translate(((ax + bx) / 2, (ay + by) / 2, 0))

    def ss_c(self):
        (ax, ay), (bx, by) = self.d['keys']['SELECT'], self.d['keys']['START']
        return (ax + bx) / 2, (ay + by) / 2

    def console(self, d, z0, z1):
        """Plate of the cockpit style: upper half and a tongue between the keys, all corners at 45 degrees."""
        W, H, o = self.W, self.H, self.outer_d
        (cax, cay), (cbx, cby) = self.d['chamfer']
        m = 2.7                                     # distance to the outside
        L, R, T = -o + m, W + o - m, H + o - m
        kx, ky = self.d['keys']['DPAD']
        bx, by = self.d['keys']['B']
        ax, ay = self.d['keys']['A']
        yl, yr = ky + 13.9, ay + 8.3                # lower edges at the left and at the right
        tl, tr = kx + 13.3, bx - 8.3                # sides of the tongue
        c = 6.2
        # chamfer line of the case, moved inwards by m
        k = (cay - cax) - (m - o) * math.sqrt(2)
        pts = [(tl, 0.45), (tr, 0.45), (tr, yr - (tr + 10.5 - tr)), (tr + 10.5, yr), (R, yr), (R, T), (T - k, T), (L, L + k),
               (L, yl), (tl - c, yl), (tl, yl - c)]
        r = [1.2, 1.2, 2.5, 2.5, 2.2, 3.6, 3.0, 3.0, 2.2, 2.5, 2.5]
        return prism(offset_poly(pts, d), [max(0.3, q + d) for q in r], z0, z1)

    def plate(self, style, d, z0, z1):
        """Outline of the thin plate of the styles in PLATED, grown by d."""
        if style == 'cockpit':
            return self.console(d, z0, z1)
        k = self.outer_d - 2.7
        s = prism(offset_poly(self.base, k + d), [P['corner_out'] - 2.7 + d] * 3 + [P['chamfer_out'] - 2.7 + d] * 2, z0, z1)
        s = s.cut(cyl(*self.d['keys']['DPAD'], 12.2 - d, z0 - 1, z1 + 1))
        return cut(s, [cyl(*self.d['keys'][c], 4.85 - d, z0 - 1, z1 + 1) for c in 'AB'])

    def grooves(self, z0, z1):
        """Vertical grooves of the ribbed style, clear of keys, display and lights."""
        n = int(self.W / 2.4) + 1
        s = union([box(self.W / 2 + (k - n / 2) * 2.4 - 0.45, self.W / 2 + (k - n / 2) * 2.4 + 0.45, -3, self.H + 3, z0, z1) for k in range(n + 1)])
        rr = [P['corner_out'] - 2.9] * 3 + [P['chamfer_out'] - 2.9] * 2
        s = s.intersect(prism(offset_poly(self.base, self.outer_d - 2.9), rr, z0 - 1, z1 + 1))
        kx, ky = self.d['keys']['DPAD']
        sx, sy = self.ss_c()
        lx = sum(self.d[k][0] for k in self.leds) / 5
        keep = [cyl(kx, ky, 13.6, z0 - 1, z1 + 1), self.island(8.4, z0 - 1, z1 + 1), stadium(sx, sy - 0.75, 21.0, 9.6, 0, z0 - 1, z1 + 1),
                self.win(P['bezel_w'] + 1.4, z0 - 1, z1 + 1), stadium(lx, self.d['LED5'][1], 23.0, 4.6, 0, z0 - 1, z1 + 1), cyl(*self.d['LED1'], 2.6, z0 - 1, z1 + 1),
                stadium(self.d['keys']['A'][0] - 2.0, 2.6, 22.0, 6.6, 0, z0 - 1, z1 + 1)]
        return cut(s, keep)

    def key_cuts(self, keys, z0, z1, extra=0.0):
        kx, ky = self.d['keys']['DPAD']
        h, a = (P['dpad_half'], P['dpad_arm']) if keys == 'slim' else (P['agb_dpad_half'], P['agb_dpad_arm'])
        g = P['cross_gap'] + extra
        t = [self.cross(kx, ky, h + g, a / 2 + g, 0.8, z0, z1)]
        r = {'slim': P['ab_r'], 'agb': P['agb_ab_r'], 'sp': P['sp_ab']['r']}[keys] + P['cap_gap'] + extra
        t += [cyl(*self.d['keys'][k], r, z0, z1) for k in 'AB']
        return t + [cyl(*self.d['keys'][k], 3.05 + extra, z0, z1) for k in ('SELECT', 'START')]

    def field_outlines(self, keys):
        """Printed fields of the panel style as closed polygons: areas and the openings inside them."""
        kx, ky = self.d['keys']['DPAD']
        sx, sy = self.ss_c()

        def poly(s, z):
            w = s.faces('>Z').wires().vals()
            return [[(round(v.x, 3), round(v.y, 3)) for v in (e.positionAt(k / 60) for k in range(60))] for e in w]
        f = [cyl(kx, ky, 11.95, 0, 1), stadium(sx, sy - 0.75, 19.4, 8.3, 0, 0, 1)]
        if keys != 'agb':
            f.append(self.island(6.25, 0, 1))
        k = self.key_cuts(keys, 0, 1, 0.12)
        if keys == 'agb':
            k = [k[0]] + k[3:]
        h = P['dpad_half'] if keys == 'slim' else P['agb_dpad_half']
        a = (P['dpad_arm'] if keys == 'slim' else P['agb_dpad_arm']) / 2
        g = P['cross_gap'] + 0.12
        x, y, h, a = kx, ky, h + g, a + g
        cross = [(x - a, y - h), (x + a, y - h), (x + a, y - a), (x + h, y - a), (x + h, y + a), (x + a, y + a), (x + a, y + h), (x - a, y + h), (x - a, y + a), (x - h, y + a), (x - h, y - a), (x - a, y - a)]
        return {'areas': [q for s in f for q in poly(s, 1)], 'holes': [cross] + [q for s in k[1:] for q in poly(s, 1)]}

    def plate_top(self, style):
        return P['front_out'] + 0.20 if style in PLATED else P['front_out']

    def pipe_top(self, style):
        """Flush with the front, or just below the thin plate, which covers the light pipes."""
        return self.plate_top(style) - 0.60 if style in PLATED else P['front_out']

    def pipe_cut(self, des, top):
        q = P['pipe']
        x, y = self.d[des]
        return [prism(rect(x, y, q['hole'], q['hole']), [0.15] * 4, 1, 9), prism(rect(x, y, q['head'] + 0.12, q['head'] + 0.12), [0.25] * 4, top - q['head_t'], 9)]

    def front(self, cfg):
        d, style, keys = self.d, cfg['style'], cfg['keys']
        fi, fo, ri, ro = P['front_in'], P['front_out'], P['rear_in'], P['rear_out']
        s = self.body(2.6 if style == 'pebble' else P['edge_r'])
        kx, ky = d['keys']['DPAD']
        A, B = d['keys']['A'], d['keys']['B']
        sx, sy = self.ss_c()
        # ---- surface of the style
        if style == 'ribs':
            s = s.cut(self.grooves(fo - 0.28, fo + 1))
        elif style == 'classic':
            s = s.cut(cyl(kx, ky, 12.60, fo - 0.32, fo + 1).cut(cyl(kx, ky, 12.00, fo - 1, fo + 2)))
            if keys != 'agb':
                s = s.cut(self.island(6.90, fo - 0.32, fo + 1).cut(self.island(6.30, fo - 1, fo + 2)))
            for k in ('SELECT', 'START'):
                x, y = d['keys'][k]
                s = s.cut(cq.Workplane(obj=cq.Solid.makeCone(3.30, 3.85, 0.32, cq.Vector(x, y, fo - 0.30), cq.Vector(0, 0, 1))))
        elif style in PLATED:
            s = s.cut(self.plate(style, 0.08, self.plate_top(style) - 0.60, 9))
        else:
            def dish(x, y, r, h):
                R = (r * r + h * h) / (2 * h)
                return cq.Workplane(obj=cq.Solid.makeSphere(R, cq.Vector(0, 0, 0), cq.Vector(0, 0, 1), -90, 90, 360)).translate((x, y, fo - h + R))
            s = s.cut(dish(kx, ky, 12.7, 0.50))
            if keys != 'agb':
                s = s.cut(dish(*A, 6.7, 0.45)).cut(dish(*B, 6.7, 0.45))
            for k in ('SELECT', 'START'):
                s = s.cut(dish(*d['keys'][k], 3.98, 0.30))
        if keys == 'agb':           # raised island: the original caps stand 8.8 mm on the rubber
            r, top = P['agb_island']
            isl = self.island(r, fo - 0.6, top, 7.0).faces('>Z').edges().fillet(1.0)
            s = s.union(isl)
        # ---- inside
        s = s.cut(self.prof(P['gap'], ro - 1, fi, P['draft_in'] * 0.5))
        side = self.prof(P['gap'], ri, 0.3).translate((P['right_gap'] - P['gap'], 0, 0))
        s = s.cut(side.intersect(box(self.W / 2, self.W + 3, -3, self.H + 3, -9, 3)))
        s = s.cut(self.prof(P['plate_d'], ro - 1, ri))          # seat of the rear plate, with a ledge all around
        lx, ly = self.lcd_c
        lw, lh = self.lcd_wh
        room = prism(rect(lx, ly, lw + 1.0, lh + 1.0), [4.2] * 4, 1, 2.30)
        if style in PLATED:         # the plate carries the glass; the ledge only supports the foam
            s = s.union(self.win(0.6, 2.30, 3.40)).cut(self.sight(1, 9))
        else:
            bw = P['bezel_w'] if style != 'pebble' else 1.1
            s = s.union(self.win(bw + 0.3, 1.90, fi + 0.3).cut(room))
            s = s.cut(self.win(bw + 0.08, 2.80, 9)).cut(self.sight(1, 4))
        # screw bosses on the board, bored for the heat-set inserts
        for x, y in d['screws']:
            s = s.union(cyl(x, y, 2.75, fi + 0.2, 0.0, P['draft_in'] * 0.5))
        # pins for the ears of the rubber pads
        for r in d['rubber']:
            if r['kind'] != 'sheet':
                continue
            for h in r['holes']:
                cx = sum(p[0] for p in h) / len(h)
                cy = sum(p[1] for p in h) / len(h)
                rad = max(math.hypot(p[0] - cx, p[1] - cy) for p in h)
                if math.hypot(cx - kx, cy - ky) < 1:
                    continue            # pivot clearance in the centre of the D-pad sheet
                s = s.union(cyl(cx, cy, rad - 0.25, fi + 0.2, 0.10, P['draft_in']))
        s = union([s] + self.ribs('T', 0.0, fi + 0.2))
        # keys
        if keys == 'agb':
            er, ez = P['agb_ab_ear']
            for q in (A, B):
                s = s.cut(cyl(*q, er, 1.0, ez + 0.15))
        if keys == 'sp':
            q = P['sp_ab']
            for c in (A, B):
                s = s.cut(cyl(*c, q['ear_r'] + 0.25, 1.0, P['cap_rest'] + q['flange'] + 0.15))
            g = P['sp_post']
            x0 = q['ears']['A'][2][1] / 2 + g['gap']
            for x, y in (A, B):
                for k in (x0, -x0 - g['w']):
                    s = s.union(box(x + k, x + k + g['w'], y - g['r1'], y - g['r0'], g['z'], fi + 0.2))
            s = s.union(box(A[0] - g['w'], A[0] + g['w'], A[1] + g['r0'] + 0.15, A[1] + g['r1'], g['z'], fi + 0.2))
        if keys != 'slim':
            fr, ft = P['agb_dpad_flange']
            s = s.cut(cyl(kx, ky, fr + 0.3, 1.0, P['cap_rest'] + ft + 0.15))
        else:
            s = s.cut(cyl(kx, ky, P['dpad_flange_r'] + 0.3, 1.0, fi))
        s = cut(s, self.key_cuts(keys, 1, 12))
        top = self.pipe_top(style)
        for k in self.leds:
            s = cut(s, self.pipe_cut(k, top))
        s = cut(s, self.pipe_cut('LED1', top))
        s = cut(s, self.openings())
        for x, y in d['screws']:
            s = s.cut(cyl(x, y, P['insert']['hole'] / 2, -3, P['insert']['h'] + 0.05))
        return s

    def cross(self, x, y, h, a, r, z0, z1, taper=0.0):
        pts = [(x - a, y - h), (x + a, y - h), (x + a, y - a), (x + h, y - a), (x + h, y + a), (x + a, y + a),
               (x + a, y + h), (x - a, y + h), (x - a, y + a), (x - h, y + a), (x - h, y - a), (x - a, y - a)]
        return prism(pts, [r, r, 0.5, r, r, 0.5, r, r, 0.5, r, r, 0.5], z0, z1, taper)

    # ---- rear plate
    def rear(self, cfg):
        d = self.d
        ri, ro = P['rear_in'], P['rear_out']
        q, f, b = P['screw'], P['filament'], P['recess']
        # cut from the rounded body, so that the edge of the body runs on over the plate
        s = self.body(P['edge_r']).intersect(self.prof(P['plate_d'] - P['plate_gap'], ro - 1, ri))
        s = s.cut(prism([(b['x'][0], b['y'][0]), (b['x'][1], b['y'][0]), (b['x'][1], b['y'][1]), (b['x'][0], b['y'][1])], [b['r']] * 4, b['z'], ri + 1))
        for x, y in d['screws']:
            s = s.union(cyl(x, y, 2.70, ri - 0.2, -P['board_t'], P['draft_in'] * 0.5)).union(cyl(x, y, 3.30, ri - 0.2, q['seat'] + 1.0, 10.0))
        for i, t in enumerate(self.pocket_ribs()):
            if cfg['symbol'] == 'frame' and i in (1, 2):
                continue                                    # the filament passes here
            s = s.union(box(*t, b['z'] - 0.1, ri + 1.5))
        s = union([s] + self.ribs('B', -P['board_t'], ri - 0.2))
        # groove of the filament, open towards the battery, and a pocket for its leads
        depth = ri - f['floor']
        s = s.cut(self.sweep(cfg['symbol'], f['floor'] + depth / 2 + 0.25, f['w'], depth + 0.5))
        pts = self.symbol_path(cfg['symbol'])[0]
        for x, y in (pts[0], pts[-1]):                      # round ends leave room for the length of the filament
            s = s.cut(cyl(x, y, f['w'] / 2, f['floor'], ri + 1))
        y0 = 13.0 if cfg['symbol'] == 'slash' else 17.4
        s = s.cut(box(10.4, 13.2, y0, 21.4, -6.45, ri + 0.5))
        rx, ry = d['roller']
        s = s.cut(cyl(rx, ry, 7.60, -4.0, ri - P['roller_relief']).cut(cyl(*d['screws'][0], 3.4, -9, 0)))
        x, y = d['LED2']                                    # charge light: thin window without a hole
        s = s.cut(cyl(x, y, 1.70, ro + 0.45, ri + 1))
        for x, y in d['screws']:
            s = s.cut(cyl(x, y, 1.15, ro - 1, 0)).cut(cyl(x, y, q['pocket_d'] / 2, ro - 1, q['seat']))
        return s

    def pocket_ribs(self):
        bx, by = self.d['battery_c']
        bw, bh, _ = P['battery']
        sx, sy = self.d['speaker_c']
        sw, sh, _ = P['speaker']
        g, t = 0.30, 0.70
        L, R, T = bx - bw / 2 - g, bx + bw / 2 + g, by + bh / 2 + g
        sl, sr, sb = sx - sw / 2 - g, sx + sw / 2 + g, sy - sh / 2 - g
        return [(L - t, L, 10.0, 16.5), (R, R + t, 3.0, 12.0), (R, R + t, 22.5, 29.0),
                (18.0, 34.0, T, T + t), (48.0, 66.0, T, T + t),
                (sl - t, sl, 41.0, 51.0), (sr, sr + t, 41.0, 51.0), (30.0, 54.0, sb - t, sb)]

    # ---- light symbol: the filament lies in a groove of the rear plate
    def symbol_path(self, name):
        """Corner points and radii of the filament in the board frame, starting at the leads; visible(x, y) tells
        which part of it is left open in the print of the plate."""
        if name == 'smile':
            pts = [(12.6, 19.4), (12.6, 8.6), (16.2, 8.6), (19.4, 4.2), (22.8, 8.6), (36.6, 8.6), (36.6, 28.7), (12.6, 28.7), (12.6, 21.6),
                   (18.4, 21.6), (19.8, 13.4), (30.0, 13.4), (31.2, 17.8)]
            r = [0, 2.0, 2.0, 1.7, 2.0, 3.6, 3.6, 3.6, 2.0, 2.0, 4.0, 4.0, 0]
            hide = lambda x, y, s: 12.7 < x < 25 and 18.0 < y < 24.0  # noqa: E731
        elif name == 'slash':
            dx, h0, h1, g = 13.4, 4.4, 28.4, 6.9
            b0 = 12.6 + dx
            foot, head = lambda k: (b0 + k * g, h0), lambda k: (b0 + k * g - dx, h1)  # noqa: E731
            pts = [(12.2, 13.8), (12.2, h0), foot(0), head(0), head(1), foot(1), foot(2), head(2)]
            r = [0, 2.0, 2.0, 2.5, 2.5, 2.5, 2.5, 0]
            hide = lambda x, y, s: s < 24.0 or not (7.4 < y < 25.4)  # noqa: E731
        elif name == 'cross':
            cx, cy, h, a = 25.4, 16.5, 12.3, 4.4
            pts = [(cx - h, cy + 1.7), (cx - h, cy + a), (cx - a, cy + a), (cx - a, cy + h), (cx + a, cy + h), (cx + a, cy + a), (cx + h, cy + a),
                   (cx + h, cy - a), (cx + a, cy - a), (cx + a, cy - h), (cx - a, cy - h), (cx - a, cy - a), (cx - h, cy - a), (cx - h, cy - 0.4), (cx + 8.4, cy - 0.4)]
            r = [0] + [2.0] * 13 + [0]
            hide = lambda x, y, s: cx - h + 0.1 < x < cx + 9 and abs(y - cy) < 2.5  # noqa: E731
        else:
            pts = [(12.4, 19.4), (12.4, 2.0), (72.6, 2.0), (72.6, 30.1), (12.4, 30.1), (12.4, 21.8), (26.0, 21.8)]
            r = [0, 3.0, 3.0, 3.0, 3.0, 2.0, 0]
            hide = lambda x, y, s: 12.5 < x < 60 and 20.0 < y < 24.0  # noqa: E731
        return pts, r, hide

    def symbol_edges(self, name, z):
        pts, r, _ = self.symbol_path(name)
        V = lambda p: cq.Vector(p[0], p[1], z)  # noqa: E731
        e = [cq.Edge.makeLine(V(s[1]), V(s[2])) if s[0] == 'L' else cq.Edge.makeThreePointArc(V(s[1]), V(s[2]), V(s[3])) for s in smooth(pts, r)]
        return cq.Wire.assembleEdges(e), pts

    def sweep(self, name, z, w, h=None):
        wire, pts = self.symbol_edges(name, z)
        dx, dy = pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]
        L = math.hypot(dx, dy)
        pl = cq.Plane(origin=(pts[0][0], pts[0][1], z), xDir=(-dy / L, dx / L, 0), normal=(dx / L, dy / L, 0))
        k = cq.Workplane(pl)
        k = k.circle(w / 2) if h is None else k.rect(w, h)
        return k.sweep(cq.Workplane(obj=wire))

    def filament(self, cfg):
        f = P['filament']
        return self.sweep(cfg['symbol'], f['z'], f['d'])

    def symbol_data(self, name):
        pts, r, hide = self.symbol_path(name)
        p = sample(smooth(pts, r))
        s, runs, run = 0.0, [], []
        for i, q in enumerate(p):
            if i:
                n = max(1, int(math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) / 0.25))
            else:
                n = 1
            for k in range(1, n + 1):
                t = (p[i - 1][0] + (q[0] - p[i - 1][0]) * k / n, p[i - 1][1] + (q[1] - p[i - 1][1]) * k / n) if i else q
                if i:
                    s += math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) / n
                if hide(t[0], t[1], s):
                    if len(run) > 1:
                        runs.append(run)
                    run = []
                else:
                    run.append((round(t[0], 3), round(t[1], 3)))
        if len(run) > 1:
            runs.append(run)
        if name != 'slash':         # the printed line is closed; the ends of the filament are 2 to 4 mm apart behind it
            x = pts[0][0]
            col = [q[1] for r_ in runs for q in r_ if abs(q[0] - x) < 0.05]
            up = max(col) > pts[0][1] and pts[1][1] < pts[0][1]
            end = min(v for v in col if v > pts[0][1] + 0.5) if up else max(v for v in col if v < pts[0][1] - 0.5)
            runs.append([(x, pts[0][1]), (x, end)])
        return {'length': round(path_length(p), 1), 'min_radius': min(q for q in r if q > 0), 'visible': runs}

    # ---- keys, window and small parts
    def bezel(self, cfg):
        if cfg['style'] == 'pebble':
            s = self.win(1.1, 2.80, P['front_out'] + 0.10).cut(self.win(0, 0, 9, cfg['notch'] == 'cut'))
            return s.faces('>Z').edges().fillet(0.25)
        s = self.win(P['bezel_w'], 2.80, P['bezel_top']).cut(self.win(0, 0, 9, cfg['notch'] == 'cut'))
        return s.faces('>Z').edges().fillet(0.50)

    def lens(self, cfg):
        if cfg['style'] in PLATED:
            top = self.plate_top(cfg['style'])
            s = self.plate(cfg['style'], 0, top - 0.60 + 0.05, top).faces('>Z').edges().chamfer(0.15)
            s = cut(s, [cyl(*self.d['keys'][k], 3.05, 1, 9) for k in ('SELECT', 'START')])
            return s
        z = 2.80 + P['tape']
        s = self.win(-0.08, z, z + P['lens_t'], cfg['notch'] == 'cut')
        return s.faces('>Z').edges().chamfer(0.12)

    def dpad(self, cfg):
        x, y = self.d['keys']['DPAD']
        z0 = P['cap_rest']
        if cfg['keys'] == 'slim':
            r, fl, h, a, top = P['dpad_flange_r'], P['cap_flange'], P['dpad_half'], P['dpad_arm'], P['dpad_top']
        else:
            (r, fl), h, a, top = P['agb_dpad_flange'], P['agb_dpad_half'], P['agb_dpad_arm'], P['agb_dpad_top']
        arm = self.cross(x, y, h, a / 2, 0.7, z0 + fl - 0.1, top, 1.0)
        arm = arm.faces('>Z').edges().fillet(0.75 if cfg['keys'] == 'slim' else 0.6)
        s = cyl(x, y, r, z0, z0 + fl).union(arm)
        if cfg['keys'] != 'slim':   # the original cap has a shallow dish in the centre
            s = s.cut(cq.Workplane(obj=cq.Solid.makeSphere(7.0, cq.Vector(0, 0, 0), cq.Vector(0, 0, 1), -90, 90, 360)).translate((x, y, top + 7.0 - 0.45)))
        s = s.cut(cyl(x, y, 1.6, z0 - 1, z0 + 0.5))
        s = s.cut(self.cross(x, y, h - 1.1, a / 2 - 1.1, 0.4, z0 + 1.2, top - 1.15).cut(cyl(x, y, 3.4, 0, 9)))
        return s

    def ab(self, k, cfg):
        x, y = self.d['keys'][k]
        ox, oy = self.d['keys']['B' if k == 'A' else 'A']
        a = math.degrees(math.atan2(y - oy, x - ox))
        z0 = P['cap_rest']
        if cfg['keys'] == 'agb':    # CAD remake of the original button: axis +Y, base at y = -4.0
            m = cq.importers.importStep(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models', 'agb-a-cap.stp'))
            m = m.rotate((0, 0, 0), (1, 0, 0), 90).rotate((0, 0, 0), (0, 0, 1), a + 90)
            return m.translate((x, y, z0 + 4.0))
        q = P['sp_ab']
        sp = cfg['keys'] == 'sp'
        fl, top, r, fr = (q['flange'], z0 + q['h'], q['r'], q['flange_r']) if sp else (P['cap_flange'], P['ab_top'], P['ab_r'], P['ab_flange_r'])
        s = cyl(x, y, fr, z0, z0 + fl)
        # crowned top: arc from the axis to a rounded shoulder
        body = (cq.Workplane('XZ').moveTo(0, z0 + fl - 0.1).lineTo(r, z0 + fl - 0.1).lineTo(r, top - 1.10)
                .threePointArc((r - 0.18, top - 0.66), (r - 0.62, top - 0.44)).threePointArc((r * 0.45, top - 0.10), (0, top))
                .close().revolve(360, (0, 0, 0), (0, 1, 0)).translate((x, y, 0)))
        s = s.union(body)
        if sp:                      # AGS cap: three ears, keyed; hollow underside with a ring and a pin
            for t, w in q['ears'][k]:
                e = cq.Workplane('XY').box(q['ear_r'] - 3.6, w, fl, centered=(False, True, False)).translate((3.6, 0, z0))
                s = s.union(e.rotate((0, 0, 0), (0, 0, 1), t).translate((x, y, 0)))
            s = s.cut(cyl(x, y, 3.05, z0 - 1, z0 + 2.4).cut(cyl(x, y, 2.3, z0 - 2, z0 + 3)))
            return s.cut(cyl(x, y, 1.5, z0 - 1, z0 + 2.4).cut(cyl(x, y, 0.8, z0 - 2, z0 + 3)))
        ear = cq.Workplane('XY').box(1.0, 1.6, fl, centered=(True, True, False)).translate((P['ab_flange_r'], 0, z0)).rotate((0, 0, 0), (0, 0, 1), a).translate((x, y, 0))
        return s.union(ear)

    def rubber(self, des):
        sheet = next(r for r in self.d['rubber'] if r['kind'] == 'sheet' and r['des'] == des)
        poly = sheet['poly']
        w = cq.Wire.makePolygon([cq.Vector(p[0], p[1], sheet['z0']) for p in poly], close=True)
        s = cq.Workplane(obj=cq.Solid.extrudeLinear(w, [], cq.Vector(0, 0, sheet['z1'] - sheet['z0'])))
        for h in sheet['holes']:
            cx, cy = sum(p[0] for p in h) / len(h), sum(p[1] for p in h) / len(h)
            rad = max(math.hypot(p[0] - cx, p[1] - cy) for p in h)
            s = s.cut(cyl(cx, cy, rad, -1, 3))
        for r in self.d['rubber']:
            if r['des'] == des and r['kind'] == 'dome':
                s = s.union(cyl(*r['c'], r['r'], sheet['z1'] - 0.05, r['z1'], 10))
        if des == 'SW2':
            for k in ('SELECT', 'START'):
                b = cyl(*self.d['keys'][k], 2.80, sheet['z1'] - 0.05, 5.0).faces('>Z').edges().fillet(0.6)
                s = s.union(b)
        for r in self.d['rubber']:
            if r['des'] == des and r['kind'] == 'pill':
                s = s.cut(cyl(*r['c'], r['r'] + 0.5, -1, 0.32))
        return s

    def slider(self):
        """Power switch cap, one piece, pushed through the wall from inside: ribbed paddle, flange that covers the
        opening in both positions, slot for the lever of the switch."""
        y = self.d['switch_y'] + 0.75
        g, o, z = P['gap'], self.outer_d, self.slider_z
        s = box(-(g + 0.40), -(g - 0.06), y - 6.70, y + 6.70, z - 2.75, z + 2.75)
        s = s.union(side_slot((0, y), (-1, 0), 9.2, 4.5, z, g + 0.2, o + 0.45, 0.8).faces('<X').edges().fillet(0.30))
        for k in (-1.5, 0.0, 1.5):      # three ribs across the direction of travel
            t = side_slot((0, y + k), (-1, 0), 0.75, 3.9, z, o + 0.2, o + 1.05, 0.3)
            s = s.union(t.faces('<X').edges().fillet(0.2))
        # open towards the rear: the lever enters while the board is lowered into the body
        return s.cut(box(-1.42, 0.5, y - 0.86, y + 0.86, -9.0, -1.50))

    def pipe(self, des, top):
        """YFP1.9K-2.2, pressed in from outside; the flared head is flush."""
        q = P['pipe']
        x, y = self.d[des]
        zt = top - q['head_t'] - q['L']
        s = prism(rect(x, y, q['body'], q['body']), [0.1] * 4, zt + 0.55, top - q['head_t'] + 0.01)
        tip = cq.Workplane('XY', origin=(x, y, zt)).rect(q['tip'], q['tip']).workplane(offset=0.55).rect(q['body'], q['body']).loft(combine=True)
        head = cq.Workplane('XY', origin=(x, y, top - q['head_t'])).rect(q['ribs'], q['ribs']).workplane(offset=q['head_t']).rect(q['head'], q['head']).loft(combine=True)
        s = s.union(tip).union(head)
        for w, h in ((q['ribs'], 0.35), (0.35, q['ribs'])):
            s = s.union(prism(rect(x, y, w, h), [0.05] * 4, zt + 0.75, top - q['head_t'] - 0.1))
        return s

    def pipes(self, cfg=None):
        return union([self.pipe(k, self.pipe_top(cfg['style'])) for k in self.leds])

    def pipe_status(self, cfg=None):
        return self.pipe('LED1', self.pipe_top(cfg['style']))

    def insert(self, i):
        x, y = self.d['screws'][i]
        q = P['insert']
        s = cyl(x, y, q['od'] / 2 - 0.12, 0.02, q['h'])
        for z in (0.35, q['h'] - 1.05):
            s = s.union(cyl(x, y, q['od'] / 2, z, z + 0.75))
        return s.cut(cyl(x, y, 1.0, -1, 5))

    def screw(self, i):
        x, y = self.d['screws'][i]
        q = P['screw']
        z = q['seat']
        s = cyl(x, y, q['head_d'] / 2, z - q['head_t'], z).faces('<Z').edges().fillet(0.2)
        s = s.union(cyl(x, y, 0.99, z - 0.05, z + q['L']).faces('>Z').edges().chamfer(0.25))
        hx = cq.Workplane('XY', origin=(x, y, z - q['head_t'] - 0.01)).polygon(6, q['hex'] / math.cos(math.pi / 6)).extrude(0.95)
        return s.cut(hx)

    def battery(self):
        x, y = self.d['battery_c']
        w, h, t = P['battery']
        z1 = -P['board_t'] - P['battery_tape']
        s = cq.Workplane(obj=cq.Solid.makeBox(w - 3.0, h, t, cq.Vector(x - w / 2 + 3.0, y - h / 2, z1 - t))).edges('|X').fillet(1.0)
        s = s.union(box(x - w / 2, x - w / 2 + 3.2, y - h / 2 + 1.0, y + h / 2 - 1.0, z1 - 2.4, z1 - 1.0))     # sealed end with the protection board
        return s

    def speaker(self):
        """Flat speaker, sound leaves through the slit in the long side at the top edge of the case."""
        x, y = self.d['speaker_c']
        w, h, t = P['speaker']
        z1 = -P['board_t'] - 0.02
        s = cq.Workplane(obj=cq.Solid.makeBox(w, h, t, cq.Vector(x - w / 2, y - h / 2, z1 - t))).edges('|Z').fillet(1.2)
        s = s.cut(box(x - 10, x + 10, y + h / 2 - 1.6, y + h / 2 + 1, z1 - t + 0.9, z1 - 0.9))
        lid = prism(rect(x, y - 0.6, w - 4, h - 4.4), [2.5] * 4, z1 - t - 1, z1 - t + 0.18)
        return s.cut(lid.cut(prism(rect(x, y - 0.6, w - 5, h - 5.4), [2.0] * 4, z1 - t - 2, z1)))

    def speaker_foam(self):
        """Frame between the sound outlet and the slanted openings; keeps the sound out of the case."""
        x, y = self.d['speaker_c']
        w, h, t = P['speaker']
        z1 = -P['board_t'] - 0.02
        y0, y1 = y + h / 2, self.H + P['gap'] - 0.03
        return box(x - 12.6, x + 12.6, y0 + 0.01, y1, z1 - t, z1).cut(box(x - 11.2, x + 11.2, y0 - 1, y1 + 1, z1 - t + 0.45, z1 - 0.45))

    def coil(self):
        cx, cy = P['coil_c']
        w, h, t = P['coil']
        z = -P['board_t'] - P['battery_tape'] - P['battery'][2]
        ferrite = prism(rect(cx, cy, w, h), [1.5] * 4, z - 0.02, z - 0.22)
        turns = None
        for k in range(4):
            q = 0.7 + k * 1.0
            r = prism(rect(cx, cy, w - 2 * q, h - 2 * q), [1.5] * 4, z - 0.20, z - 0.38).cut(
                prism(rect(cx, cy, w - 2 * q - 1.0, h - 2 * q - 1.0), [1.1] * 4, z - 1, z))
            turns = r if turns is None else turns.union(r)
        return ferrite, turns

    def lcd_foam(self):
        lx, ly = self.lcd_c
        w, h = self.lcd_wh
        return prism(rect(lx, ly, w - .3, h - .3), [3.6] * 4, 2.11, 2.29).cut(self.sight(0, 9))

    def plug(self, des):
        """Mating housing of a 1.25 mm socket: 3.8 mm outside the socket, 1.5 mm inside."""
        c = self.board.comps[des]
        g = {n: (sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)) for n, _, p in c.geometry()['pads']}
        px, py = (g['1'][0] + g['2'][0]) / 2, (g['1'][1] + g['2'][1]) / 2          # contact lands, at the rear of the socket
        mx, my = (g['3'][0] + g['4'][0]) / 2, (g['3'][1] + g['4'][1]) / 2          # anchor lands, near the mouth
        L = math.hypot(mx - px, my - py)
        n = ((mx - px) / L, (my - py) / L)
        mouth = (px + n[0] * 4.88, py + n[1] * 4.88)
        z = -P['board_t'] - 1.80
        s = side_slot(mouth, n, 4.0, 2.5, z, 0.02, 3.80, 0.3)
        return s

    def usb(self):
        n = self.usb_n
        zc = -P['board_t'] - 1.58
        c = self.usb_c
        s = side_slot(c, n, 8.94, 3.16, zc, 0.49 - 7.35, 0.49, 1.5)
        s = s.cut(side_slot(c, n, 8.34, 2.56, zc, 0.49 - 5.6, 1.0, 1.25))
        return s, side_slot(c, n, 6.69, 0.70, zc, 0.49 - 6.0, 0.49 - 0.9, 0.2)

    def jack(self):
        x, H = self.d['J2']
        z = -P['board_t'] + 1.95 - 2.05
        s = box(x - 2.9, x + 2.9, H - 13.75, H - 1.0, z - 2.05, z + 2.05)
        s = s.union(cq.Workplane(obj=cq.Solid.makeCylinder(2.5, 1.85, cq.Vector(x, H - 1.1, z), cq.Vector(0, 1, 0))))
        return s.cut(cq.Workplane(obj=cq.Solid.makeCylinder(1.8, 14, cq.Vector(x, H - 12.5, z), cq.Vector(0, 1, 0))))

    def card(self):
        cx = self.d['card'][0]
        y1 = self.d['card_front'] + 2.50
        z = -P['board_t'] - 0.30
        return prism([(cx - 5.5, y1 - 15), (cx + 5.5, y1 - 15), (cx + 5.5, y1), (cx - 5.5, y1)], [0.6] * 4, z - 0.70, z)

    BUILD = {
        'front': lambda c, k: c.front(k), 'bezel': lambda c, k: c.bezel(k), 'lens': lambda c, k: c.lens(k),
        'dpad': lambda c, k: c.dpad(k), 'cap-a': lambda c, k: c.ab('A', k), 'cap-b': lambda c, k: c.ab('B', k),
        'filament': lambda c, k: c.filament(k), 'rear': lambda c, k: c.rear(k),
        'rubber-dpad': lambda c, k: c.rubber('SW1'), 'rubber-ab': lambda c, k: c.rubber('SW4'), 'rubber-ss': lambda c, k: c.rubber('SW2'),
        'slider': lambda c, k: c.slider(), 'pipes-row': lambda c, k: c.pipes(k), 'pipe-status': lambda c, k: c.pipe_status(k),
        'battery': lambda c, k: c.battery(), 'speaker': lambda c, k: c.speaker(), 'speaker-foam': lambda c, k: c.speaker_foam(),
        'lcd-foam': lambda c, k: c.lcd_foam(),
        'tf-card': lambda c, k: c.card(), 'jack': lambda c, k: c.jack(), 'usb': lambda c, k: c.usb()[0], 'usb-tongue': lambda c, k: c.usb()[1],
        'coil-ferrite': lambda c, k: c.coil()[0], 'coil': lambda c, k: c.coil()[1],
        'plug-battery': lambda c, k: c.plug('POWER'), 'plug-speaker': lambda c, k: c.plug('Speaker'), 'plug-nfc': lambda c, k: c.plug('NFC'),
        **{f'insert-{i + 1}': (lambda c, k, i=i: c.insert(i)) for i in range(4)},
        **{f'screw-{i + 1}': (lambda c, k, i=i: c.screw(i)) for i in range(4)},
    }


def variants(part):
    """[(file name, configuration)] of a part."""
    ax = VARIES.get(part)
    if not ax:
        return [(part, {})]
    vals = {'style': STYLES, 'keys': KEYS, 'symbol': SYMBOLS, 'notch': NOTCH}
    out = []
    for c in itertools.product(*[vals[a] for a in ax]):
        cfg = dict(zip(ax, c))
        n = solid_name(part, {'style': '', 'keys': '', 'symbol': '', 'notch': '', **cfg})
        if n and n not in [q for q, _ in out]:
            out.append((n, cfg))
    return out


CASE = None


def start(src, board3d):
    global CASE
    CASE = Case(src, json.load(open(board3d, encoding='utf-8')))


def make(job):
    name, part, cfg, out = job
    s = Case.BUILD[part](CASE, cfg)
    v = s.val() if s.size() == 1 else cq.Compound.makeCompound(s.vals())
    bb = v.BoundingBox()
    cq.exporters.export(cq.Workplane(obj=v), os.path.join(out, 'step', name + '.step'))
    cq.exporters.export(cq.Workplane(obj=v), os.path.join(out, 'stl', name + '.stl'), tolerance=0.02, angularTolerance=0.12)
    return name, {'solids': len(v.Solids()), 'valid': v.isValid(), 'volume': round(v.Volume(), 2),
                  'bbox': [round(q, 3) for q in (bb.xmin, bb.xmax, bb.ymin, bb.ymax, bb.zmin, bb.zmax)]}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('src')
    ap.add_argument('--board3d', required=True, help='boards/<rev>-3d.json written by tools/site/model3d.py')
    ap.add_argument('--out', required=True)
    ap.add_argument('--only', help='comma separated part or file names, for a quick look')
    a = ap.parse_args()
    start(a.src, a.board3d)
    case = CASE
    for sub in ('step', 'stl'):
        os.makedirs(os.path.join(a.out, sub), exist_ok=True)
    jobs = [(n, p, c, a.out) for p in Case.BUILD for n, c in variants(p)]
    if a.only:
        want = a.only.split(',')
        jobs = [j for j in jobs if j[0] in want or j[1] in want]
    info = {}
    with cf.ProcessPoolExecutor(7, initializer=start, initargs=(a.src, a.board3d)) as ex:
        fut = {ex.submit(make, j): j[0] for j in jobs}
        for f in cf.as_completed(fut):
            try:
                k, i = f.result()
            except Exception as e:  # noqa: BLE001  report every failing part, then stop
                info[fut[f]] = None
                print(f'{fut[f]:24s} FAILED {type(e).__name__}: {e}', flush=True)
                continue
            info[k] = i
            print(f"{k:24s} solids {i['solids']} valid {i['valid']} vol {i['volume']:8.1f} bbox {i['bbox']}", flush=True)
    if any(v is None or not v['valid'] for v in info.values()):
        sys.exit('failed: ' + ', '.join(k for k, v in info.items() if v is None or not v['valid']))
    if a.only:
        return
    json.dump({'board': case.d['src'], 'params': P, 'parts': info, 'rib_sites': case.sites, 'varies': VARIES,
               'styles': STYLES, 'keysets': KEYS, 'printed': PRINTED, 'openings': {k: case.opening(0, k == 'cut') for k in NOTCH}, 'glasses': {k: (lambda o: (o[0], [min(q, 3.4) for q in o[1]]))(case.opening(P['glass_m'] - 0.08, k == 'cut')) for k in NOTCH},
               'symbols': {k: case.symbol_data(k) for k in SYMBOLS},
               'data': {k: v for k, v in case.d.items() if k not in ('rubber',)},
               'usb_c': case.usb_c, 'slot_groups': {k: v[:2] for k, v in case.groups.items()}, 'slider_z': case.slider_z, 'outlines': {k: case.field_outlines(k) for k in KEYS}},
              open(os.path.join(a.out, 'geometry.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
