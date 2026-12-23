"""Data for the WebGL board model on the project site.

The library 3D models bound to the parts are not available to the offline editor, so each part is
rebuilt from its bound model title and its footprint: the title carries the vendor dimensions
(for example C0402_L1.0-W0.5-H0.5 or SOT-23-3P_L2.9-W1.3-H1.0-LS2.4-P0.95), and the pads give the
orientation, lead positions and pin 1. Chip parts get end terminations, leaded packages gull-wing
leads, leadless packages edge terminals, and ICs a pin-1 mark. Parts without a usable title
(display, connectors, switches with complex housings) are extruded from the footprint's
component-shape layer with a package height. Copper and silkscreen are drawn as face textures.

The key set is the official AGB (Game Boy Advance) one: silicone rubber pads with conductive pills,
the round-based cross cap, the A/B hard caps and the one-piece START/SELECT bosses. Outlines come
from the footprint keep-out regions, ear holes and heights from the design manual (R10, R13); the
A/B cap mesh is the porcinus CAD model (Apache-2.0, site/static/models/agb-ab-cap.json). Battery
and speaker are illustrative volumes.

Outputs, for revision <id>:
  boards/<id>-3d.json       geometry and parts
  boards/<id>-top.svg       copper and silkscreen of the top face (world frame, transparent)
  boards/<id>-bottom.svg    the same for the bottom face (world frame, not mirrored)
"""
import json
import math
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'eda'))
import geom  # noqa: E402
import plot  # noqa: E402
from geom import TOP, BOTTOM, MULTI, MIL  # noqa: E402

THICKNESS = 1.6  # mm: 4-layer stack of the project (1.586 mm)

# (pattern on the footprint title, height in mm, colour, finish)
PACKAGES = [
    (r'^LCD-SMD_ZJY', 2.1, '#2a2d31', 'metal'),
    (r'^USB-C', 3.2, '#c9cdd2', 'metal'),
    (r'^TF-SMD', 1.85, '#c9cdd2', 'metal'),
    (r'AUDIO_PJ3528', 2.6, '#18191b', 'plastic'),
    (r'^SW-SMD_SIQ', 2.0, '#2b2d30', 'plastic'),
    (r'^SW-SMD_MK-12', 1.4, '#c9cdd2', 'metal'),
    (r'^SW-SMD_4P-L5.1', 1.5, '#b9bec4', 'metal'),
    (r'^CONN-SMD_2P-P1.25', 3.57, '#efe7d4', 'plastic'),
    (r'^MIC-SMD', 1.1, '#b5b9be', 'metal'),
    (r'^CRYSTAL', 0.6, '#c9cdd2', 'metal'),
    (r'^ANT-SMD', 0.6, '#e9e6df', 'plastic'),
    (r'^LED-SMD_4P', 0.8, '#f3f1ea', 'plastic'),
    (r'^LED0402', 0.4, '#f3f1ea', 'plastic'),
    (r'^(SOP|ESOP)-', 1.6, '#151617', 'ic'),
    (r'^(TSSOP|MSOP)-', 1.1, '#151617', 'ic'),
    (r'^(QFN|WQFN|DFN-8|LGA)-', 0.85, '#151617', 'ic'),
    (r'^SOT-', 1.1, '#151617', 'ic'),
    (r'^SOD-', 1.1, '#151617', 'ic'),
    (r'^(DFN1006|D0402)', 0.5, '#151617', 'ic'),
    (r'^C1206', 1.6, '#b39463', 'ceramic'),
    (r'^C0603', 0.8, '#b39463', 'ceramic'),
    (r'^C0402', 0.5, '#b39463', 'ceramic'),
    (r'^R1206', 0.55, '#1b1c1e', 'ic'),
    (r'^R0402', 0.35, '#1b1c1e', 'ic'),
    (r'^(L0402|IND-SMD)', 0.5, '#4a4b4f', 'ic'),
]
FLAT = re.compile(r'^(EA_AGENT__YAKA_V4_GBA|M3|HDR-TH|COB-PAD)')  # contacts, screw holes, solder points


def package(title):
    for pat, h, col, fin in PACKAGES:
        if re.search(pat, title):
            return h, col, fin
    return 1.0, '#26282b', 'ic'


def ccw(poly):
    a = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))
    return poly if a > 0 else poly[::-1]


def rnd(poly, n=3):
    return [[round(x, n), round(y, n)] for x, y in poly]


def svg_face(board, side, W, H):
    """Copper and silkscreen of one face, world frame (Y flipped for SVG), transparent background."""
    pads, rings, holes, silk = [], [], [], []

    def d(poly):
        return 'M' + ' L'.join(f'{x:.3f},{H - y:.3f}' for x, y in poly) + ' Z'

    def line(run):
        return 'M' + ' L'.join(f'{x:.3f},{H - y:.3f}' for x, y in run)

    tracks = {}
    for n, l, pts, w in board.tracks:       # copper under the solder mask: only a faint relief
        if l == side:
            tracks.setdefault(round(w, 3), []).append(line(pts))
    relief = ''.join(f'<path d="{" ".join(v)}" stroke-width="{w}"/>' for w, v in sorted(tracks.items()))
    relief += ''.join(f'<circle cx="{x:.3f}" cy="{H - y:.3f}" r="{dia / 2:.3f}" fill="#fff" stroke="none"/>' for n, x, y, dia, h in board.vias)
    for des, c in board.comps.items():
        g = c.geometry()
        for num, lid, poly in g['pads']:
            if lid == MULTI:
                rings.append(d(poly))
            elif lid == side:
                pads.append(d(poly))
        holes.extend(d(p) for p in g['holes'] + g['slots'])
        if g['side'] == side:
            silk.extend(line(run) for run in g['silk'] if len(run) >= 2)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.3f} {H:.3f}" '
            f'width="{round(W * 40)}" height="{round(H * 40)}">'
            f'<g fill="none" stroke="#fff" stroke-linecap="round" opacity=".09">{relief}</g>'
            f'<path d="{" ".join(silk)}" fill="none" stroke="#F2F2EE" stroke-width="0.13" stroke-linecap="round" stroke-linejoin="round"/>'
            + plot.marks_svg(board, 3 if side == TOP else 4, H, None, '#F2F2EE') +
            f'<path d="{" ".join(pads)}" fill="#D2B270"/>'
            f'<path d="{" ".join(rings)}" fill="#D2B270"/>'
            f'<path d="{" ".join(holes)}" fill="#0A0A0A"/>'
            '</svg>')

DIM = re.compile(r'(?:^|[_-])L(\d+(?:\.\d+)?)-W(\d+(?:\.\d+)?)')
HGT = re.compile(r'[-_]H(\d+(?:\.\d+)?)')
LSP = re.compile(r'-LS(\d+(?:\.\d+)?)')
TIN = ('#cfd3d8', 'metal')
BLACK = ('#17181a', 'ic')
CHIPS = [  # (pattern on the model title, size L x W x H when the title has none, terminal length, body, top coat)
    (r'^C(0402|0603|1206)', None, {'0402': 0.25, '0603': 0.3, '1206': 0.5}, ('#a88a64', 'ceramic'), None),
    (r'^R(0402|0603|1206)', None, {'0402': 0.2, '0603': 0.3, '1206': 0.45}, ('#e4e1da', 'ceramic'), ('#1c1c1e', 'ic')),
    (r'^L0402-RD', (1.0, 0.5, 0.5), 0.22, ('#d9d2bf', 'ceramic'), None),
    (r'^(L0402|IND-SMD)', (1.0, 0.6, 0.6), 0.22, ('#3d3e42', 'ic'), None),
    (r'^D0402', None, 0.22, BLACK, None),
    (r'^DFN1006', (1.0, 0.6, 0.5), 0.22, BLACK, None),
    (r'^LED0402', None, 0.2, ('#f1eee6', 'plastic'), ('#f4dc8a', 'lens')),
    (r'^ANT-SMD', None, 0.45, ('#efeee9', 'ceramic'), None),
]
LEADED = re.compile(r'^(SOT|SOD|SOP|ESOP|TSSOP|MSOP)-')
LEADLESS = re.compile(r'^(QFN|WQFN|DFN-8|LGA|MIC-SMD|CRYSTAL|LED-SMD_4P)')
DEFAULT_H = [(r'^QFN-56', 0.9), (r'^QFN', 0.9), (r'^WQFN', 0.75), (r'^DFN-8', 0.75), (r'^SOD-123FL', 0.98),
             (r'^SOD-123', 1.15), (r'^CRYSTAL', 0.6), (r'^LED-SMD_4P', 0.84)]


class Model:
    """Boxes and cylinders of one part in its local frame (mm), mapped to the world on output."""

    def __init__(self, comp):
        self.c = comp
        self.f = geom.transform(comp.x, comp.y, comp.angle, comp.layer == BOTTOM)
        o, ux = self.f(0, 0), self.f(1 / MIL, 0)
        self.ang = math.degrees(math.atan2(ux[1] - o[1], ux[0] - o[0]))
        self.mats, self.boxes, self.cyls = [], [], []

    def mat(self, m):
        m = list(m)
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def box(self, cx, cy, sx, sy, z0, z1, m):
        """Axis-aligned box in the local frame: centre, size along local X and Y, height range."""
        wx, wy = self.f(cx / MIL, cy / MIL)
        self.boxes.append([round(wx, 3), round(wy, 3), round(sx, 3), round(sy, 3), round(self.ang, 2),
                           round(z0, 3), round(z1, 3), self.mat(m)])

    def cyl(self, cx, cy, r, z0, z1, m):
        wx, wy = self.f(cx / MIL, cy / MIL)
        self.cyls.append([round(wx, 3), round(wy, 3), round(r, 3), round(z0, 3), round(z1, 3), self.mat(m)])

    def height(self):
        return max([b[6] for b in self.boxes] + [cy[4] for cy in self.cyls])


def local_pads(comp):
    out = []
    for num, lid, poly in comp.fp.pads:
        xs, ys = [p[0] * MIL for p in poly], [p[1] * MIL for p in poly]
        out.append({'num': num, 'c': ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2),
                    'lo': (min(xs), min(ys)), 'hi': (max(xs), max(ys))})
    return out


def pin1_dot(m, pads, hx, hy, h, cx=0.0, cy=0.0):
    p1 = next((p for p in pads if p['num'] == '1'), None)
    if p1 is None or min(hx, hy) < 0.9:
        return
    r = min(0.3, 0.12 * min(hx, hy) * 2)
    dx = max(-hx + r + 0.25, min(hx - r - 0.25, p1['c'][0] - cx))
    dy = max(-hy + r + 0.25, min(hy - r - 0.25, p1['c'][1] - cy))
    m.cyl(cx + dx, cy + dy, r, h, h + 0.01, ('#4a4b50', 'plastic'))


def package_model(comp):
    """A Model for parts whose bound 3D model title gives the package, else None."""
    attrs = comp.device.get('attributes') or {}
    title = attrs.get('3D Model Title') or ''
    name = title or comp.fp.title
    pads = local_pads(comp)
    if not pads:
        return None, title
    xs = [p['lo'][0] for p in pads] + [p['hi'][0] for p in pads]
    ys = [p['lo'][1] for p in pads] + [p['hi'][1] for p in pads]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    dm = DIM.search(name) or DIM.search(comp.fp.title)
    hm = HGT.search(name)
    lsm = LSP.search(name)
    m = Model(comp)

    def default_h(fallback):
        if hm:
            return float(hm.group(1))
        for pat, h in DEFAULT_H:
            if re.search(pat, name):
                return h
        return fallback

    for pat, size, term, body, top in CHIPS:
        mm = re.search(pat, name)
        if not mm:
            continue
        if dm:
            L, W = float(dm.group(1)), float(dm.group(2))
            H = default_h(min(W, 0.5))
        elif size:
            L, W, H = size
        else:
            return None, title
        t = term.get(mm.group(1), 0.25) if isinstance(term, dict) else term
        along_x = len(pads) < 2 or abs(pads[0]['c'][0] - pads[1]['c'][0]) >= abs(pads[0]['c'][1] - pads[1]['c'][1])
        sx, sy = (L, W) if along_x else (W, L)
        ax, ay = (1, 0) if along_x else (0, 1)
        if name.startswith('DFN1006'):
            m.box(cx, cy, sx, sy, 0.02, H, body)
            for s in (-1, 1):
                m.box(cx + s * ax * (L / 2 - t / 2), cy + s * ay * (L / 2 - t / 2), t if along_x else W * 0.9,
                      W * 0.9 if along_x else t, 0.0, 0.06, TIN)
            return m, title
        core = (L - 2 * t)
        bx, by = (core, W) if along_x else (W, core)
        m.box(cx, cy, bx, by, 0.0, H * (0.82 if top else 1.0), body)
        if top:
            m.box(cx, cy, bx, by, H * 0.82, H, top)
        for s in (-1, 1):
            m.box(cx + s * ax * (L / 2 - t / 2), cy + s * ay * (L / 2 - t / 2), t if along_x else W + 0.02,
                  W + 0.02 if along_x else t, 0.0, H + 0.01, TIN)
        return m, title

    if title.startswith('SW-SMD_4P') and dm:
        # tact switch: base, metal plate, round actuator; four gull-wing legs
        L, W = float(dm.group(1)), float(dm.group(2))
        H = default_h(1.5)
        LS = float(lsm.group(1)) if lsm else L + 1.4
        span_x = max(abs(p['c'][0] - cx) for p in pads) >= max(abs(p['c'][1] - cy) for p in pads)
        m.box(cx, cy, L, W, 0.0, H * 0.45, ('#1d1e20', 'plastic'))
        m.box(cx, cy, L, W, H * 0.45, H * 0.55, ('#c2c6cb', 'metal'))
        m.cyl(cx, cy, min(L, W) * 0.26, H * 0.55, H, ('#26272a', 'plastic'))
        for p in pads:
            q = (p['c'][0] - cx) if span_x else (p['c'][1] - cy)
            r = (p['c'][1] - cy) if span_x else (p['c'][0] - cx)
            s = 1 if q > 0 else -1
            half = (L if span_x else W) / 2
            length = LS / 2 - half
            u = s * (half + length / 2)
            if span_x:
                m.box(cx + u, cy + r, length, 0.7, 0.0, 0.15, TIN)
            else:
                m.box(cx + r, cy + u, 0.7, length, 0.0, 0.15, TIN)
        return m, title

    if LEADED.match(name) and dm:
        L, W = float(dm.group(1)), float(dm.group(2))
        H = default_h(1.1)
        LS = float(lsm.group(1)) if lsm else W + 1.0
        if len(pads) == 2:
            # two-terminal package: body length along the pad axis, leads out of the ends
            along_x = abs(pads[0]['c'][0] - pads[1]['c'][0]) >= abs(pads[0]['c'][1] - pads[1]['c'][1])
            m.box(cx, cy, L if along_x else W, W if along_x else L, 0.05, H, BLACK)
            flat = 'FL' in name.split('_')[0] or name.startswith('SOD-123FL')
            for p in pads:
                q = (p['c'][0] - cx) if along_x else (p['c'][1] - cy)
                s = 1 if q > 0 else -1
                width = min(W * 0.6, (p['hi'][1] - p['lo'][1]) if along_x else (p['hi'][0] - p['lo'][0]))
                a0, a1 = (L / 2 - 0.3, LS / 2) if flat else (L / 2, LS / 2)
                u, ln = s * (a0 + a1) / 2, a1 - a0
                if along_x:
                    m.box(cx + u, cy, ln, width, 0.0, 0.14, TIN)
                    if not flat:
                        m.box(cx + s * (L / 2 + 0.07), cy, 0.14, width, 0.0, H * 0.45, TIN)
                else:
                    m.box(cx, cy + u, width, ln, 0.0, 0.14, TIN)
                    if not flat:
                        m.box(cx, cy + s * (L / 2 + 0.07), width, 0.14, 0.0, H * 0.45, TIN)
            if not re.search(r'-BI\b|-BI$|_BI', name + comp.fp.title) and name.startswith('SOD'):
                p1 = next((p for p in pads if p['num'] == '1'), pads[0])
                q = (p1['c'][0] - cx) if along_x else (p1['c'][1] - cy)
                s = 1 if q > 0 else -1
                band = L * 0.16
                if along_x:
                    m.box(cx + s * (L / 2 - band * 1.4), cy, band, W, H, H + 0.01, ('#c9cdd2', 'plastic'))
                else:
                    m.box(cx, cy + s * (L / 2 - band * 1.4), W, band, H, H + 0.01, ('#c9cdd2', 'plastic'))
            return m, title
        span_x = max(abs(p['c'][0] - cx) for p in pads) >= max(abs(p['c'][1] - cy) for p in pads)
        bx, by = (W, L) if span_x else (L, W)
        m.box(cx, cy, bx, by, 0.1, H, BLACK)
        foot = min(0.6, (LS - W) / 2 * 0.55)
        hs = H * 0.38
        for p in pads:
            q = (p['c'][0] - cx) if span_x else (p['c'][1] - cy)
            if abs(q) < W / 2 - 0.05:
                # exposed pad under the body
                continue
            r = (p['c'][1] - cy) if span_x else (p['c'][0] - cx)
            s = 1 if q > 0 else -1
            pw = (p['hi'][1] - p['lo'][1]) if span_x else (p['hi'][0] - p['lo'][0])
            lw = max(0.2, min(0.48, pw * 0.75))
            parts_ = [((LS / 2 - foot / 2), foot, 0.0, 0.14),
                      ((W / 2 + (LS / 2 - foot - W / 2 + 0.14) / 2), (LS / 2 - foot - W / 2 + 0.14), hs, hs + 0.14),
                      ((LS / 2 - foot + 0.07), 0.14, 0.0, hs + 0.14)]
            for u, ln, z0, z1 in parts_:
                if ln <= 0:
                    continue
                if span_x:
                    m.box(cx + s * u, cy + r, ln, lw, z0, z1, TIN)
                else:
                    m.box(cx + r, cy + s * u, lw, ln, z0, z1, TIN)
        if min(L, W) >= 2.0:
            pin1_dot(m, pads, bx / 2, by / 2, H, cx, cy)
        return m, title

    if LEADLESS.match(name) and dm:
        L, W = float(dm.group(1)), float(dm.group(2))
        H = default_h(0.85)
        tr = (comp.device.get('attributes') or {}).get('3D Model Transform') or ''
        try:
            tsx, tsy = (float(v) * MIL for v in tr.split(',')[:2])
            along_x = abs(tsx - L) + abs(tsy - W) <= abs(tsx - W) + abs(tsy - L)
        except ValueError:
            along_x = (max(xs) - min(xs)) >= (max(ys) - min(ys)) or L >= W
        bx, by = (L, W) if along_x else (W, L)
        if name.startswith('CRYSTAL'):
            m.box(cx, cy, bx, by, 0.0, 0.22, ('#e3d6b9', 'ceramic'))
            m.box(cx, cy, bx - 0.2, by - 0.2, 0.22, H, ('#c9cdd2', 'metal'))
            return m, title
        if name.startswith('MIC-SMD'):
            m.box(cx, cy, bx, by, 0.0, 0.22, ('#2f5d43', 'ic'))
            m.box(cx, cy, bx - 0.08, by - 0.08, 0.22, H, ('#c9cdd2', 'metal'))
            if 'TL' in name.split('-'):
                m.cyl(cx, cy, 0.28, H, H + 0.01, ('#0d0e0f', 'ic'))
            return m, title
        if name.startswith('LED-SMD_4P'):
            m.box(cx, cy, bx, by, 0.0, H * 0.4, ('#f1eee6', 'plastic'))
            m.box(cx, cy, bx - 0.1, by - 0.1, H * 0.4, H, ('#f4e9c9', 'lens'))
            return m, title
        m.box(cx, cy, bx, by, 0.02, H, BLACK)
        hx, hy = bx / 2, by / 2
        for p in pads:
            (x0, y0), (x1, y1) = p['lo'], p['hi']
            if x0 > cx - hx + 0.35 and x1 < cx + hx - 0.35 and y0 > cy - hy + 0.35 and y1 < cy + hy - 0.35:
                continue  # exposed pad or inner land, hidden under the body
            x0, x1 = max(x0, cx - hx - 0.02), min(x1, cx + hx + 0.02)
            y0, y1 = max(y0, cy - hy - 0.02), min(y1, cy + hy + 0.02)
            if x1 - x0 <= 0.02 or y1 - y0 <= 0.02:
                continue
            m.box((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, 0.0, 0.2, TIN)
        pin1_dot(m, pads, hx, hy, H, cx, cy)
        return m, title
    return None, title


# Official AGB key set (design manual R6, R10, R13 and p.15). Heights above the board's top face, mm.
SHEET = (0.05, 0.70)        # silicone sheet: bottom 0.05 above the board, 0.65 thick
PILL_Z0 = 0.32              # conductive pill, bottom at rest
SUPPORT = 1.80              # cross and A/B caps rest on the rubber at this height
EARS = {                    # positioning holes in the rubber ears, footprint frame (mm): x, y, diameter
    'SW1': [(-0.860, -14.406, 2.4), (-9.930, 10.360, 2.1)],
    'SW4': [(-3.623, 6.231, 3.6), (1.407, -4.569, 2.4)],
    'SW2': [(0.010, 4.750, 2.4)],
}
RUBBER = ('#8f8d95', 'rubber')
PILL = ('#121314', 'ic')
CAP_DARK = '#34323d'
AB_LABEL = {'WAKE_A': 'A', 'WAKE_B': 'B', 'KEY_SELECT': 'SELECT', 'KEY_START': 'START',
            'KEY_UP': '上', 'KEY_DOWN': '下', 'KEY_LEFT': '左', 'KEY_RIGHT': '右'}


def circle(cx, cy, r, n=28):
    return [(cx + r * math.cos(2 * math.pi * k / n), cy + r * math.sin(2 * math.pi * k / n)) for k in range(n)]


def contacts(board, des):
    """Contact groups of a key footprint: {signal net: centre}, each signal pad with its nearby common pads."""
    g = board.comps[des].geometry()
    pads = [(num, sum(q[0] for q in poly) / len(poly), sum(q[1] for q in poly) / len(poly)) for num, _, poly in g['pads']]
    nets = {num: board.pad_nets.get((des, num)) or '' for num, _, _ in pads}
    counts = {}
    for n in nets.values():
        counts[n] = counts.get(n, 0) + 1
    common = max(counts, key=counts.get)
    out = {}
    for sig in sorted(set(nets.values()) - {common, ''}):
        mine = [(x, y) for num, x, y in pads if nets[num] == sig]
        sx, sy = sum(p[0] for p in mine) / len(mine), sum(p[1] for p in mine) / len(mine)
        near = [(x, y) for num, x, y in pads if nets[num] == common and math.hypot(x - sx, y - sy) < 3.5]
        pts = mine + near
        out[sig] = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
    return out


def agb_keys(board):
    """Rubber sheets, domes, pills and caps of the official AGB key set, placed on the key footprints."""
    rubber, caps = [], []
    for des in ('SW1', 'SW4', 'SW2'):
        c = board.comps.get(des)
        if c is None:
            continue
        g = c.geometry()
        outline = [poly for lid, t, poly in g['keepouts'] if 'COMPONENT' in t]
        if not outline:
            continue
        f = geom.transform(c.x, c.y, c.angle, c.layer == BOTTOM)
        holes = [ccw(circle(*f(x / MIL, y / MIL), d / 2)) for x, y, d in EARS.get(des, [])]
        cts = contacts(board, des)
        if des == 'SW1':
            mx = sum(p[0] for p in cts.values()) / len(cts)
            my = sum(p[1] for p in cts.values()) / len(cts)
            holes.append(ccw(circle(mx, my, 2.0)))      # centre clearance, diameter 4
        rubber.append({'kind': 'sheet', 'des': des, 'poly': rnd(ccw(outline[0])), 'holes': [rnd(h) for h in holes],
                       'z0': SHEET[0], 'z1': SHEET[1], 'mat': RUBBER})
        dome_r, pill_r = {'SW1': (3.0, 1.6), 'SW4': (4.2, 2.6), 'SW2': (2.8, 1.5)}[des]
        for net, (x, y) in cts.items():
            rubber.append({'kind': 'pill', 'des': des, 'net': net, 'c': [round(x, 3), round(y, 3)], 'r': pill_r,
                           'z0': PILL_Z0, 'z1': SHEET[1] - 0.05, 'mat': PILL})
            if des != 'SW2':
                rubber.append({'kind': 'dome', 'des': des, 'net': net, 'c': [round(x, 3), round(y, 3)], 'r': dome_r,
                               'z0': SHEET[1], 'z1': SUPPORT, 'mat': RUBBER})
        o, ux = f(0, 0), f(1 / MIL, 0)
        rot = math.degrees(math.atan2(ux[1] - o[1], ux[0] - o[0]))
        if des == 'SW1':
            caps.append({'kind': 'dpad', 'des': des, 'label': '十字键', 'c': [round(mx, 3), round(my, 3)], 'angle': round(rot, 2),
                         'base_r': 12.0, 'base': [SUPPORT, SUPPORT + 0.9], 'span': 24.0, 'arm': 8.0, 'z0': SUPPORT,
                         'z1': SUPPORT + 3.9, 'color': CAP_DARK, 'src': '设计手册 R6/R13：圆底 Ø24 × 0.9，十字 24 × 24、臂宽 8、高 3.0'})
        elif des == 'SW4':
            pts = list(cts.items())
            for net, (x, y) in pts:
                ox, oy = [v for n, v in pts if n != net][0]
                # the single ear of the cap points away from the other key, along the A-B line
                out = math.degrees(math.atan2(y - oy, x - ox))
                caps.append({'kind': 'mesh', 'model': 'agb-ab-cap', 'des': des, 'net': net, 'label': AB_LABEL.get(net, net),
                             'c': [round(x, 3), round(y, 3)], 'angle': round(out + 90.0, 2), 'z0': SUPPORT, 'z1': SUPPORT + 8.8,
                             'color': CAP_DARK, 'src': 'porcinus/Game-Boy-Advance-Parts（Apache-2.0）：Ø9 筒身，轴向 8.80'})
        else:
            for net, (x, y) in cts.items():
                caps.append({'kind': 'boss', 'des': des, 'net': net, 'label': AB_LABEL.get(net, net), 'c': [round(x, 3), round(y, 3)],
                             'r': 2.8, 'z0': SHEET[1], 'z1': 5.0, 'color': '#5d5b66',
                             'src': '设计手册 R10：一体式硅胶，胶片顶面 0.7 + 凸台 4.3 = 5.0'})
    return rubber, caps


def build(rev, src, zones_path, out_dir, wheel_local=None):
    board = geom.Board(src)
    x0, y0, W, H = board.bounds()
    outline = ccw(board.outline[0][:-1] if board.outline[0][0] == board.outline[0][-1] else board.outline[0])
    holes = []
    parts = []
    for des, c in sorted(board.comps.items()):
        g = c.geometry()
        holes.extend(ccw(p) for p in g['holes'] + g['slots'])
        title = c.fp.title
        if FLAT.search(title):
            continue
        h, col, fin = package(title)
        model, model_title = package_model(c)
        if model is not None and model.boxes:
            parts.append({'des': des, 'side': 'B' if c.layer == BOTTOM else 'T', 'shape': 'model', 'pkg': model_title or title,
                          'h': round(model.height(), 3), 'mats': model.mats, 'boxes': model.boxes, 'cyls': model.cyls})
            continue
        shape_pts = [p for run in c.fp.shape for p in run]
        if des == 'LCD1':
            # the shape layer of this footprint marks the folded FPC; the module is the silkscreen outline
            shape_pts = [p for run in c.fp.silk for p in run]
        if des == 'MOTOR':
            # MT0720 coin motor: disc 7 mm, 2.15 mm thick, bonded at the end of its leads
            f = geom.transform(c.x, c.y, c.angle, c.layer == BOTTOM)
            cx, cy = f(-728.346, 0.0)
            parts.append({'des': des, 'side': 'B' if c.layer == BOTTOM else 'T', 'shape': 'disc', 'c': [round(cx, 3), round(cy, 3)],
                          'r': 3.5, 'h': 2.15, 'color': '#b9bdc2', 'finish': 'metal',
                          'pkg': (c.device.get('attributes') or {}).get('3D Model Title') or title})
            continue
        if shape_pts:
            local = geom.convex_hull(shape_pts)
            poly = [geom.transform(c.x, c.y, c.angle, c.layer == BOTTOM)(*p) for p in local]
        else:
            poly = g['hull']
        if len(poly) < 3:
            continue
        item = {'des': des, 'side': 'B' if c.layer == BOTTOM else 'T', 'shape': 'prism', 'poly': rnd(ccw(poly)),
                'h': h, 'color': col, 'finish': fin, 'pkg': model_title or title}
        if des == 'J2' and len(outline) > 40 and any(15 < x < 23 and 39 < y < 40 for x, y in outline):
            # PJ-3528S in the board cut-out: 5.8 x 14.5 x 4.1 mm, 1.95 mm of the height below the lands
            item.update(poly=[[16.1, 40.225], [21.9, 40.225], [21.9, 54.725], [16.1, 54.725]], h=4.1, sink=1.95)
        if des == 'MASTER_SW':
            # MK-12C02: body 2.7 x 6.6 x 1.4 with a lever 1.3 wide, 2.0 mm beyond the body, drawn in one end position
            f = geom.transform(c.x, c.y, c.angle, c.layer == BOTTOM)
            pads = {n: f(sum(p[0] for p in q) / len(q), sum(p[1] for p in q) / len(q)) for n, _, q in c.fp.pads}
            y0 = (pads['4'][1] + pads['7'][1]) / 2
            x1 = max(p[0] for p in poly)
            item.update(poly=rnd([(x1 - 2.7, y0 - 3.3), (x1, y0 - 3.3), (x1, y0 + 3.3), (x1 - 2.7, y0 + 3.3)]),
                        lever=[round(x1 - 4.7, 3), round(x1 - 2.7, 3), round(y0, 3), round(y0 + 1.3, 3), 0.35, 1.05])
        if des == 'LCD1':
            item['screen'] = True
        if title.startswith('SW-SMD_SIQ'):
            # roller wheel: the largest silkscreen arc of the footprint
            best = None
            for run in c.fp.silk:
                if len(run) < 6:
                    continue
                (ax, ay), (bx, by), (qx, qy) = run[0], run[len(run) // 2], run[-1]
                dd = 2 * (ax * (by - qy) + bx * (qy - ay) + qx * (ay - by))
                if abs(dd) < 1e-9:
                    continue
                ux = ((ax * ax + ay * ay) * (by - qy) + (bx * bx + by * by) * (qy - ay) + (qx * qx + qy * qy) * (ay - by)) / dd
                uy = ((ax * ax + ay * ay) * (qx - bx) + (bx * bx + by * by) * (ax - qx) + (qx * qx + qy * qy) * (bx - ax)) / dd
                r = math.hypot(ax - ux, ay - uy)
                if best is None or r > best[2]:
                    best = (ux, uy, r)
            if best:
                wx, wy = geom.transform(c.x, c.y, c.angle, c.layer == BOTTOM)(best[0], best[1])
                item['wheel'] = {'c': [round(wx, 3), round(wy, 3)], 'r': round(best[2] * MIL, 3), 'z0': 2.0, 'z1': 4.0}
                # base 10.3 wide with a rounded nose, below the wheel (SIQ-02FVS3 drawing)
                back = wx - 7.25
                item['poly'] = rnd(ccw([(back, wy - 5.15), (back + 7.2, wy - 5.15), (back + 9.8, wy - 3.3), (back + 11.05, wy - 1.65),
                                        (back + 11.05, wy + 1.65), (back + 9.8, wy + 3.3), (back + 7.2, wy + 5.15), (back, wy + 5.15)]))
        parts.append(item)
    zones = []
    if zones_path:
        zf = json.load(open(zones_path, encoding='utf-8'))
        for z in zf['zones']:
            cx, cy, w, hh = z['rect']
            zones.append({'label': z.get('label', z['name']), 'side': z['side'], 'c': [cx, cy], 'w': w, 'hgt': hh,
                          'h': 3.5, 'kind': 'battery' if z['name'].startswith('Cell') else 'speaker'})
    lcd = board.comps.get('LCD1')
    screen = None
    if lcd is not None:
        pts = [geom.transform(lcd.x, lcd.y, lcd.angle, False)(*p) for run in lcd.fp.silk for p in run]
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        # ZJY-LBS147TC-IG01: 1.47 in, 172 x 320, active area 17.39 x 32.35 mm, landscape on this board
        # the lit area sits 0.625 mm off the centre, away from the solder tail (measured on the case of the 3.0 board)
        mx, my = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        tail = [q[0] for _, _, poly in lcd.geometry()['pads'] for q in poly]
        mx += math.copysign(0.625, mx - sum(tail) / len(tail))
        screen = {'c': [round(mx, 3), round(my, 3)], 'w': 32.35, 'h': 17.39}
    rubber, caps = agb_keys(board)
    data = {'id': rev, 'thickness': THICKNESS, 'width': round(W, 3), 'height': round(H, 3),
            'outline': rnd(outline), 'holes': [rnd(h_) for h_ in holes], 'parts': parts, 'caps': caps, 'rubber': rubber,
            'zones': zones, 'screen': screen}
    with open(os.path.join(out_dir, f'{rev}-3d.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    for name, side in (('top', TOP), ('bottom', BOTTOM)):
        with open(os.path.join(out_dir, f'{rev}-{name}.svg'), 'w', encoding='utf-8') as f:
            f.write(svg_face(board, side, W, H))
    return {'parts': len(parts), 'holes': len(holes), 'caps': len(caps), 'rubber': len(rubber)}


if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('id')
    ap.add_argument('src')
    ap.add_argument('out_dir')
    ap.add_argument('--zones')
    a = ap.parse_args()
    print(build(a.id, a.src, a.zones, a.out_dir))
