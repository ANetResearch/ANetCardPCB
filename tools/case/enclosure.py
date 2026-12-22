"""Parametric enclosure for the ANet Card main board.

The board is read from the project file (.epro2): screw holes, display, keys, LEDs, microphones and
edge connectors are taken from the component positions, so a later board revision can be fitted by
running the script again. Dimensions that belong to the case are in P below.

Frame: board frame in mm. Origin at the lower left corner of the board, X right, Y up, Z = 0 on the
front face of the board and positive towards the user. The rear face of the board is at Z = -1.6.

Output (--out): one STEP and one STL per part, assembly STEP, geometry.json with the values the
checks and the web viewer need.

Usage: python3 tools/case/enclosure.py drafts/R28/YaKa-v4.0-R28.epro2 --out enclosure/E1
Requires: cadquery >= 2.4 (tools/case/requirements.txt).
"""
import argparse
import concurrent.futures as cf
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
    'rear_in': -5.60,       # inner face of the rear
    'rear_out': -6.80,      # outer face of the rear (wall 1.20)
    'split': -3.20,         # parting plane: through the USB, jack, card and switch openings
    'edge_r': 2.20,         # outer edge radius
    'corner_r': 3.20,       # corner radius of the board; the outer wall adds gap and wall
    'chamfer_r': 2.40,      # rounding of the two chamfer corners at the board line
    'draft': 1.0,           # draft of the outer side walls, degrees
    'draft_in': 0.5,        # draft of inner walls, bosses and pins, degrees
    'lip_t': 0.60, 'lip_h': 1.00, 'lip_gap': 0.10,
    'battery': (62.0, 30.0, 3.5), 'battery_tape': 0.15,
    'speaker': (35.0, 20.0, 3.5), 'speaker_foam': 0.50,
    'coil': (32.0, 26.0, 0.40), 'coil_c': (55.5, 16.0),
    'coil_relief': 0.35, 'roller_relief': 0.30,
    'lens_t': 0.80, 'tape': 0.10, 'bezel_w': 1.50, 'bezel_top': 4.20,
    'cap_rest': 1.80,       # caps rest on the rubber at this height (design manual)
    'cap_flange': 0.70,
    'dpad_top': 5.40, 'dpad_half': 10.2, 'dpad_arm': 7.4, 'dpad_flange_r': 11.1,
    'ab_top': 5.60, 'ab_r': 4.40, 'ab_flange_r': 5.70,
    'cap_gap': 0.20,        # radial clearance of the A/B caps in the front
    'cross_gap': 0.25,
}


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
    data['lcd'] = (min(p[0] for p in pts), max(p[0] for p in pts), min(p[1] for p in pts), max(p[1] for p in pts))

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
        self.sites = {'T': self.rib_sites('T'), 'B': self.rib_sites('B')}

    def prof(self, d, z0, z1, taper=0.0):
        return prism(offset_poly(self.base, d), [r + d for r in self.rad], z0, z1, taper)

    # screen window: the frame hugs the module at the top and runs down over the LED row
    def window(self):
        x0, x1, y0, y1 = self.d['lcd']
        cx = (x0 + x1) / 2
        half = (x1 - x0) / 2 + 1.36 + P['bezel_w']
        top = y1 + 1.05 + P['bezel_w']
        led = self.d['LED5'][1]
        bot = led - 1.25 - P['bezel_w']
        c = 8.0
        pts = [(cx - half + c, bot), (cx + half - c, bot), (cx + half, bot + c), (cx + half, top), (cx - half, top), (cx - half, bot + c)]
        return pts, [2.2, 2.2, 2.2, 2.6, 2.6, 2.2]

    def win(self, d, z0, z1):
        pts, r = self.window()
        return prism(offset_poly(pts, d), [max(0.4, q + d) for q in r], z0, z1)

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
                        if free(*r) and all(abs(c - s[1]) > 8 for s in sites if s[0] == edge) and (best is None or abs(k) < abs(best[1])):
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
            def add(g, z0, z1):
                r = {'B': (c - .5, c + .5, -g, inn), 'T': (c - .5, c + .5, H - inn, H + g),
                     'L': (-g, inn, c - .5, c + .5), 'R': (W - inn, W + g, c - .5, c + .5)}[edge]
                out.append(box(*r, min(z0, z1), max(z0, z1)))
            if face == 'T':
                add(P['gap'] + 0.3, z_free, z_root)
            else:           # above the lip the rib faces the inner wall of the front half
                add(P['gap'] - 0.15, z_free, z_root)
                add(P['gap'] + 0.12, P['split'] + P['lip_h'] - 0.05, z_root)
        return out

    def switch_recess(self):
        y = self.d['switch_y']
        g = P['gap']
        return box(-(g + 0.70), -g + 0.2, y - 5.3, y + 5.3, -3.75, -0.85)

    def openings(self):
        """Cutters shared by both halves: every side opening crosses the parting plane."""
        d, W, H = self.d, self.W, self.H
        o = self.outer_d
        zu = -P['board_t'] - 1.58
        c = []
        c.append(side_slot(self.usb_c, self.usb_n, 9.5, 3.7, zu, -1.0, o + 2, 1.84))
        c.append(side_slot(self.usb_c, self.usb_n, 11.8, 5.6, zu, o - 0.55, o + 2, 2.7))
        zj = -P['board_t'] + 1.95 - 2.05
        c.append(cq.Workplane(obj=cq.Solid.makeCylinder(2.75, 6, cq.Vector(d['J2'][0], H - 1, zj), cq.Vector(0, 1, 0))))
        c.append(cq.Workplane(obj=cq.Solid.makeCone(2.75, 3.35, 0.6, cq.Vector(d['J2'][0], H + o - 0.6, zj), cq.Vector(0, 1, 0))))
        c.append(box(d['J2'][0] - 3.2, d['J2'][0] + 3.2, H - 0.5, H + P['gap'] + 0.55, -4.05, 0.65))
        cx = d['card'][0]
        c.append(side_slot((cx, H), (0, 1), 12.1, 1.70, -2.42, -1.0, o + 2, 0.5))
        lead = (cq.Workplane(cq.Plane(origin=(cx, H + o - 0.7, -2.42), xDir=(1, 0, 0), normal=(0, 1, 0)))
                .rect(12.1, 1.70).workplane(offset=0.75).rect(13.7, 3.3).loft(combine=True))
        c.append(lead)
        y = d['switch_y']
        c.append(side_slot((0, y), (-1, 0), 7.5, 1.90, -2.30, 0, o + 2, 0.94))
        c.append(self.switch_recess())
        rx, ry = d['roller']
        c.append(box(W - 1.0, W + 6, ry - 6.6, ry + 6.6, -5.90, P['split']))
        return c

    def grooves(self):
        """Service openings: three slanted grooves; the outer two carry the pin holes of RESET and BOOT."""
        bx, by = self.d['BOOT_KEY']
        rx, ry = self.d['RESET_KEY']
        a, L = 30.0, 6.2
        z = P['front_out']
        out, holes = [], []
        sh = -0.95      # the groove centre sits left of the pin hole so that both ends stay on the flat face
        for x, y in ((bx, by), ((bx + rx) / 2, (by + ry) / 2), (rx, ry)):
            out.append(stadium(x + sh * math.cos(math.radians(a)), y + sh * math.sin(math.radians(a)), L, 1.3, a, z - 0.5, z + 1))
        for x, y in ((bx, by), (rx, ry)):
            holes.append(cyl(x, y, 0.65, 0.5, z + 1))
        return out, holes

    def front(self):
        d = self.d
        fi, fo, sp = P['front_in'], P['front_out'], P['split']
        o = self.outer_d
        s = self.prof(o, sp, fo, P['draft']).faces('>Z').edges().fillet(P['edge_r'])
        s = s.cut(self.prof(P['gap'], sp - 1, fi, P['draft_in'] * 0.5))
        # rebate for the lip of the rear half
        s = s.cut(self.prof(P['gap'] + 0.05 + P['lip_t'] + P['lip_gap'], sp - 1, sp + P['lip_h'] + 0.10))
        # window seat: ledge under the lens and the frame
        # 0.9 mm thick; 0.5 mm over the display module, where the lens backs it
        x0, x1, y0, y1 = d['lcd']
        lx, ly = (x0 + x1) / 2, (y0 + y1) / 2
        seat = self.win(0.80, 1.90, fi + 0.3).cut(prism(rect(lx, ly, x1 - x0 + 1.0, y1 - y0 + 1.0), [4.2] * 4, 1, 2.30))
        s = s.union(seat)
        s = s.cut(self.win(0.08, 2.80, 9))
        s = s.cut(prism(rect(lx, ly, 33.4, 18.4), [2.6] * 4, 1, 4))
        for k in ('LED3', 'LED4', 'LED5', 'LED6', 'LED7'):
            s = s.cut(prism(rect(d[k][0], d[k][1], 2.9, 2.3), [0.4] * 4, 1, 4))
        # bosses: shoulder on the board, spigot in the hole at two opposite corners
        for i, (x, y) in enumerate(d['screws']):
            s = s.union(cyl(x, y, 2.35 + 0.02, fi + 0.2, 0.0, P['draft_in']))
            if i in (0, 2):
                s = s.union(cyl(x, y, 1.50, 0.1, -1.30, P['draft_in']))
        # pins for the ears of the rubber pads
        for r in d['rubber']:
            if r['kind'] != 'sheet':
                continue
            for h in r['holes']:
                cx = sum(p[0] for p in h) / len(h)
                cy = sum(p[1] for p in h) / len(h)
                rad = max(math.hypot(p[0] - cx, p[1] - cy) for p in h)
                if math.hypot(cx - d['keys']['DPAD'][0], cy - d['keys']['DPAD'][1]) < 1:
                    continue            # pivot clearance in the centre of the D-pad sheet
                s = s.union(cyl(cx, cy, rad - 0.25, fi + 0.2, 0.10, P['draft_in']))
        s = union([s] + self.ribs('T', 0.0, fi + 0.2))
        # key openings
        kx, ky = d['keys']['DPAD']
        g = P['cross_gap']
        s = s.cut(self.cross(kx, ky, P['dpad_half'] + g, P['dpad_arm'] / 2 + g, 0.8, 1, 9))
        for k in 'AB':
            s = s.cut(cyl(*d['keys'][k], P['ab_r'] + P['cap_gap'], 1, 9))
        for k in ('SELECT', 'START'):
            s = s.cut(cyl(*d['keys'][k], 3.05, 1, 9))
        # surface lines: ring around the D-pad, contour around A and B
        ring = cyl(kx, ky, 11.85, fo - 0.25, fo + 1).cut(cyl(kx, ky, 11.40, fo - 1, fo + 2))
        s = s.cut(ring)
        (axx, ayy), (bxx, byy) = d['keys']['A'], d['keys']['B']
        L = math.hypot(axx - bxx, ayy - byy)
        ang = math.degrees(math.atan2(ayy - byy, axx - bxx))
        mid = ((axx + bxx) / 2, (ayy + byy) / 2)
        cap = stadium(*mid, L + 2 * 6.40, 2 * 6.40, ang, fo - 0.25, fo + 1).cut(stadium(*mid, L + 2 * 5.95, 2 * 5.95, ang, fo - 1, fo + 2))
        s = s.cut(cap)
        gr, ph = self.grooves()
        s = cut(s, gr + ph)
        # status light pipe
        s = s.cut(cyl(*d['LED1'], 1.10, 1, 9)).cut(cyl(*d['LED1'], 1.60, 1, fi + 0.02))
        s = cut(s, self.openings())
        for i, (x, y) in enumerate(d['screws']):
            s = s.cut(cyl(x, y, 0.85, -3, 3.0))
        return s

    def cross(self, x, y, h, a, r, z0, z1, taper=0.0):
        pts = [(x - a, y - h), (x + a, y - h), (x + a, y - a), (x + h, y - a), (x + h, y + a), (x + a, y + a),
               (x + a, y + h), (x - a, y + h), (x - a, y + a), (x - h, y + a), (x - h, y - a), (x - a, y - a)]
        return prism(pts, [r, r, 0.5, r, r, 0.5, r, r, 0.5, r, r, 0.5], z0, z1, taper)

    def rear(self):
        d = self.d
        ri, ro, sp = P['rear_in'], P['rear_out'], P['split']
        o = self.outer_d
        s = self.prof(o, sp, ro, P['draft']).faces('<Z').edges().fillet(P['edge_r'])
        s = s.cut(self.prof(P['gap'], sp + 1, ri, P['draft_in'] * 0.5))
        lip = self.prof(P['gap'] + 0.05 + P['lip_t'], sp - 0.6, sp + P['lip_h']).cut(self.prof(P['gap'] + 0.05, sp - 1, sp + 2))
        s = s.union(lip)
        # screw bosses, clamp the board against the front bosses
        for x, y in d['screws']:
            s = s.union(cyl(x, y, 2.70, ri - 0.2, -P['board_t'], P['draft_in']))
        # battery and speaker locating ribs
        for r in self.pocket_ribs():
            s = s.union(box(*r, ri - 0.2, ri + 1.5))
        # microphone tubes
        for k in ('MIC1', 'MIC2'):
            s = s.union(cyl(*d[k], 1.90, ri - 0.2, -3.15, P['draft_in']))
        s = union([s] + self.ribs('B', -P['board_t'], ri - 0.2))
        # reliefs
        cx, cy = P['coil_c']
        cw, ch, _ = P['coil']
        s = s.cut(prism(rect(cx, cy, cw + 0.8, ch + 0.8), [1.5] * 4, ri + 0.01, ri - P['coil_relief']))
        rx, ry = d['roller']
        clip = self.prof(P['gap'], sp, ro)
        s = s.cut(cyl(rx, ry, 7.85, ri + 0.01, ri - P['roller_relief']).intersect(clip))
        s = s.cut(box(self.W - 1.0, self.W + 1.2, ry - 6.6, ry + 6.6, sp - 0.01, -2.0))       # the wheel passes the lip while closing
        s = s.cut(box(cx + cw / 2, self.d['battery_c'][0] + P['battery'][0] / 2 + 1.8, cy - 2.0, cy + 2.2, ri - P['coil_relief'], ri + 0.01))     # coil tail
        s = cut(s, self.openings())
        # speaker slots, microphone ports, charge light, screw holes
        for x, y in self.speaker_slots():
            s = s.cut(stadium(x, y, 9.5, 1.3, 30.0, ro - 1, ri + 0.5))
        for k in ('MIC1', 'MIC2'):
            s = s.cut(cyl(*d[k], 0.75, ri + 0.2, 0)).cut(cyl(*d[k], 0.50, ro - 1, 0))
        s = s.cut(cyl(*d['LED2'], 0.80, ro - 1, 0))
        for x, y in d['screws']:
            s = s.cut(cyl(x, y, 1.15, ro - 1, 0)).cut(cyl(x, y, 2.20, ro - 1, -5.30))
        return s

    def speaker_slots(self):
        cx, cy = self.d['speaker_c']
        return [(cx + (k - 2) * 1.2, cy + (k - 2) * 3.0) for k in range(5)]

    def pocket_ribs(self):
        bx, by = self.d['battery_c']
        bw, bh, _ = P['battery']
        sx, sy = self.d['speaker_c']
        sw, sh, _ = P['speaker']
        g, t = 0.30, 0.70
        L, R, T = bx - bw / 2 - g, bx + bw / 2 + g, by + bh / 2 + g
        sl, sr, sb = sx - sw / 2 - g, sx + sw / 2 + g, sy - sh / 2 - g
        return [(L - t, L, 10.0, 22.0), (R, R + t, 3.0, 12.0), (R, R + t, 22.5, 29.0),
                (18.0, 34.0, T, T + t), (48.0, 66.0, T, T + t),
                (sl - t, sl, 41.0, 52.0), (sr, sr + t, 41.0, 52.0), (30.0, 54.0, sb - t, sb)]

    # ---- keys, window and small parts
    def bezel(self):
        w = P['bezel_w']
        s = self.win(0, 2.80, P['bezel_top']).cut(self.win(-w, 0, 9))
        return s.faces('>Z').edges().fillet(0.35)

    def lens(self):
        z = 2.80 + P['tape']
        s = self.win(-P['bezel_w'] - 0.08, z, z + P['lens_t'])
        return s.faces('>Z').edges().chamfer(0.12)

    def dpad(self):
        x, y = self.d['keys']['DPAD']
        z0, fl = P['cap_rest'], P['cap_flange']
        base = cyl(x, y, P['dpad_flange_r'], z0, z0 + fl)
        arm = self.cross(x, y, P['dpad_half'], P['dpad_arm'] / 2, 0.7, z0 + fl - 0.1, P['dpad_top'], 1.0)
        arm = arm.faces('>Z').edges().fillet(0.55)
        s = base.union(arm)
        dish = cq.Workplane(obj=cq.Solid.makeSphere(9.0, cq.Vector(0, 0, 0), cq.Vector(0, 0, 1), -90, 90, 360)).translate((x, y, P['dpad_top'] + 9.0 - 0.45))
        s = s.cut(dish)
        s = s.cut(cyl(x, y, 1.6, z0 - 1, z0 + 0.5))
        core = P['dpad_half'] - 1.1, P['dpad_arm'] / 2 - 1.1
        s = s.cut(self.cross(x, y, core[0], core[1], 0.4, z0 + 1.2, P['dpad_top'] - 1.15).cut(cyl(x, y, 3.4, 0, 9)))
        return s

    def ab(self, k):
        x, y = self.d['keys'][k]
        z0, fl, top = P['cap_rest'], P['cap_flange'], P['ab_top']
        r = P['ab_r']
        s = cyl(x, y, P['ab_flange_r'], z0, z0 + fl)
        # crowned top: arc from the axis to a rounded shoulder
        body = (cq.Workplane('XZ').moveTo(0, z0 + fl - 0.1).lineTo(r, z0 + fl - 0.1).lineTo(r, top - 1.10)
                .threePointArc((r - 0.18, top - 0.66), (r - 0.62, top - 0.44)).threePointArc((r * 0.45, top - 0.10), (0, top))
                .close().revolve(360, (0, 0, 0), (0, 1, 0)).translate((x, y, 0)))
        s = s.union(body)
        # anti-rotation key on the side away from the other cap
        ox, oy = self.d['keys']['B' if k == 'A' else 'A']
        a = math.degrees(math.atan2(y - oy, x - ox))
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
        """Cap of the power switch: fork over the lever, flange behind the wall, ribbed knob outside."""
        y = self.d['switch_y'] + 0.75
        g, o = P['gap'], self.outer_d
        zc = -2.30
        fl = box(-(g + 0.60), -g + 0.02, y - 4.3, y + 4.3, zc - 1.25, zc + 1.25)
        neck = side_slot((0, y), (-1, 0), 5.2, 1.60, zc, g + 0.3, o + 0.70, 0.75)
        neck = neck.faces('<X').edges().fillet(0.2)
        s = fl.union(neck)
        for k in (-1.4, -0.7, 0, 0.7, 1.4):
            s = s.cut(box(-(o + 1.0), -(o + 0.45), y + k - 0.15, y + k + 0.15, zc - 2, zc + 2))
        # fork, open towards the rear: the lever enters while the board is lowered into the front half
        return s.cut(box(-1.55, 0.5, y - 0.78, y + 0.78, zc - 3, zc + 0.75))

    def pipe_front(self):
        x, y = self.d['LED1']
        fi, fo = P['front_in'], P['front_out']
        return cyl(x, y, 1.05, fi - 0.1, fo + 0.02).union(cyl(x, y, 1.55, fi - 0.55, fi - 0.02)).faces('>Z').edges().fillet(0.2)

    def pipe_rear(self):
        x, y = self.d['LED2']
        return cyl(x, y, 0.77, P['rear_out'] - 0.02, -3.0).union(cyl(x, y, 1.30, P['rear_in'] + 0.02, P['rear_in'] + 0.6))

    def screw(self, i):
        x, y = self.d['screws'][i]
        s = cyl(x, y, 1.90, -6.60, -5.30).union(cyl(x, y, 0.98, -5.35, 2.70))
        s = s.faces('<Z').edges().fillet(0.35)
        for a in (0, 90):
            s = s.cut(cq.Workplane('XY').box(2.2, 0.55, 0.8).rotate((0, 0, 0), (0, 0, 1), a + 45).translate((x, y, -6.60)))
        return s

    def battery(self):
        x, y = self.d['battery_c']
        w, h, t = P['battery']
        z1 = -P['board_t'] - P['battery_tape']
        s = cq.Workplane(obj=cq.Solid.makeBox(w - 3.0, h, t, cq.Vector(x - w / 2 + 3.0, y - h / 2, z1 - t))).edges('|X').fillet(1.0)
        s = s.union(box(x - w / 2, x - w / 2 + 3.2, y - h / 2 + 1.0, y + h / 2 - 1.0, z1 - 2.4, z1 - 1.0))     # sealed end with the protection board
        return s

    def speaker(self):
        x, y = self.d['speaker_c']
        w, h, t = P['speaker']
        z1 = -P['board_t'] - 0.02
        s = cq.Workplane(obj=cq.Solid.makeBox(w, h, t, cq.Vector(x - w / 2, y - h / 2, z1 - t))).edges('|Z').fillet(1.2)
        cone = prism(rect(x, y, w - 5, h - 5), [6.0] * 4, z1 - t - 1, z1 - t + 0.5)
        dome = prism(rect(x, y, w - 13, h - 11), [4.0] * 4, z1 - t + 0.15, z1 - t + 0.6)
        return s.cut(cone).union(dome)

    def speaker_foam(self):
        x, y = self.d['speaker_c']
        w, h, t = P['speaker']
        z = -P['board_t'] - 0.02 - t
        return prism(rect(x, y, w - 0.4, h - 0.4), [1.2] * 4, P['rear_in'] + 0.01, z).cut(prism(rect(x, y, w - 4.4, h - 4.4), [5.5] * 4, -9, 0))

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

    def mic_foam(self, k):
        x, y = self.d[k]
        return cyl(x, y, 1.80, -3.14, -2.62).cut(cyl(x, y, 0.8, -4, 0))

    def lcd_foam(self):
        x0, x1, y0, y1 = self.d['lcd']
        lx, ly = (x0 + x1) / 2, (y0 + y1) / 2
        return prism(rect(lx, ly, x1 - x0 - .3, y1 - y0 - .3), [3.6] * 4, 2.11, 2.29).cut(prism(rect(lx, ly, 33.4, 18.4), [2.6] * 4, 0, 9))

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

    # ---- connector bodies for the viewer, following the vendor drawings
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
        'front': lambda c: c.front(), 'rear': lambda c: c.rear(), 'bezel': lambda c: c.bezel(), 'lens': lambda c: c.lens(),
        'dpad': lambda c: c.dpad(), 'cap-a': lambda c: c.ab('A'), 'cap-b': lambda c: c.ab('B'),
        'rubber-dpad': lambda c: c.rubber('SW1'), 'rubber-ab': lambda c: c.rubber('SW4'), 'rubber-ss': lambda c: c.rubber('SW2'),
        'slider': lambda c: c.slider(), 'pipe-status': lambda c: c.pipe_front(), 'pipe-charge': lambda c: c.pipe_rear(),
        'battery': lambda c: c.battery(), 'speaker': lambda c: c.speaker(), 'speaker-foam': lambda c: c.speaker_foam(),
        'lcd-foam': lambda c: c.lcd_foam(), 'mic1-foam': lambda c: c.mic_foam('MIC1'), 'mic2-foam': lambda c: c.mic_foam('MIC2'),
        'tf-card': lambda c: c.card(), 'jack': lambda c: c.jack(), 'usb': lambda c: c.usb()[0], 'usb-tongue': lambda c: c.usb()[1],
        'coil-ferrite': lambda c: c.coil()[0], 'coil': lambda c: c.coil()[1],
        'plug-battery': lambda c: c.plug('POWER'), 'plug-speaker': lambda c: c.plug('Speaker'), 'plug-nfc': lambda c: c.plug('NFC'),
        'screw-1': lambda c: c.screw(0), 'screw-2': lambda c: c.screw(1), 'screw-3': lambda c: c.screw(2), 'screw-4': lambda c: c.screw(3),
    }


CASE = None


def start(src, board3d):
    global CASE
    CASE = Case(src, json.load(open(board3d, encoding='utf-8')))


def make(job):
    k, out = job
    s = Case.BUILD[k](CASE)
    v = s.val() if s.size() == 1 else cq.Compound.makeCompound(s.vals())
    bb = v.BoundingBox()
    step = os.path.join(out, 'step', k + '.step')
    cq.exporters.export(cq.Workplane(obj=v), step)
    cq.exporters.export(cq.Workplane(obj=v), os.path.join(out, 'stl', k + '.stl'), tolerance=0.02, angularTolerance=0.12)
    return k, {'solids': len(v.Solids()), 'valid': v.isValid(), 'volume': round(v.Volume(), 2),
               'bbox': [round(q, 3) for q in (bb.xmin, bb.xmax, bb.ymin, bb.ymax, bb.zmin, bb.zmax)]}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('src')
    ap.add_argument('--board3d', required=True, help='boards/<rev>-3d.json written by tools/site/model3d.py')
    ap.add_argument('--out', required=True)
    ap.add_argument('--only', help='comma separated part names, for a quick look')
    a = ap.parse_args()
    start(a.src, a.board3d)
    case = CASE
    for sub in ('step', 'stl'):
        os.makedirs(os.path.join(a.out, sub), exist_ok=True)
    names = a.only.split(',') if a.only else sorted(Case.BUILD, key=lambda k: k not in ('front', 'rear'))
    info = {}
    with cf.ProcessPoolExecutor(6, initializer=start, initargs=(a.src, a.board3d)) as ex:
        for k, i in ex.map(make, [(k, a.out) for k in names]):
            info[k] = i
            print(f"{k:14s} solids {i['solids']} valid {i['valid']} vol {i['volume']:8.1f} bbox {i['bbox']}", flush=True)
    if a.only:
        return
    asm = cq.Assembly(name='ANetCard')
    for k in names:
        asm.add(cq.importers.importStep(os.path.join(a.out, 'step', k + '.step')), name=k)
    asm.export(os.path.join(a.out, 'step', 'assembly.step'))
    pts, r = case.window()
    json.dump({'board': case.d['src'], 'params': P, 'parts': info, 'rib_sites': case.sites, 'window': pts,
               'data': {k: v for k, v in case.d.items() if k not in ('rubber',)},
               'usb_c': case.usb_c, 'speaker_slots': case.speaker_slots()},
              open(os.path.join(a.out, 'geometry.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
