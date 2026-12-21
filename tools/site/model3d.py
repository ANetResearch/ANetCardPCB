"""Data for the WebGL board model on the project site.

The project files carry no 3D models, so the model is built from footprint geometry: the board
outline with its drilled holes and slots, one extruded body per component (component-shape layer,
or the pad hull when no shape is drawn) with a height taken from the package, and copper and
silkscreen drawn as textures on both faces. Key caps, the battery and the speaker are added as
illustrative volumes from the R13 assembly model.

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
from geom import TOP, BOTTOM, MULTI, MIL  # noqa: E402

THICKNESS = 1.6  # mm: 4-layer stack of the project (1.586 mm)

# (pattern on the footprint title, height in mm, colour, finish)
PACKAGES = [
    (r'^LCD-SMD_ZJY', 2.1, '#2a2d31', 'metal'),
    (r'^USB-C', 3.2, '#c9cdd2', 'metal'),
    (r'^TF-SMD', 1.85, '#c9cdd2', 'metal'),
    (r'AUDIO_PJ3528', 2.6, '#18191b', 'plastic'),
    (r'^SW-SMD_SIQ', 1.6, '#2b2d30', 'plastic'),
    (r'^SW-SMD_MK-12', 1.6, '#c9cdd2', 'metal'),
    (r'^SW-SMD_4P-L5.1', 1.5, '#b9bec4', 'metal'),
    (r'^CONN-SMD_2P-P1.25', 3.0, '#efe7d4', 'plastic'),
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
FLAT = re.compile(r'^(EA_AGENT__YAKA_V4_GBA|M3|HDR-TH)')  # contacts, screw holes, solder points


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
            f'<path d="{" ".join(silk)}" fill="none" stroke="#F2F2EE" stroke-width="0.13" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="{" ".join(pads)}" fill="#D2B270"/>'
            f'<path d="{" ".join(rings)}" fill="#D2B270"/>'
            f'<path d="{" ".join(holes)}" fill="#0A0A0A"/>'
            '</svg>')


def key_caps(board):
    """Illustrative key caps placed on the contact groups (heights from the R13 model)."""
    caps = []
    pads = lambda des: [(sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly))  # noqa: E731
                        for _, _, poly in board.comps[des].geometry()['pads']]
    if 'SW1' in board.comps:
        pts = pads('SW1')
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        span = max(max(abs(p[0] - cx), abs(p[1] - cy)) for p in pts)
        caps.append({'kind': 'cross', 'des': 'SW1', 'c': [round(cx, 3), round(cy, 3)], 'size': round(2 * span + 5.0, 2),
                     'arm': 7.0, 'z0': 1.8, 'z1': 5.7, 'color': '#2c2e33'})
    if 'SW4' in board.comps:
        # two contact groups; each is named after its signal net (the other pads are the common supply)
        pads4 = board.comps['SW4'].geometry()['pads']
        nets = {num: board.pad_nets.get(('SW4', num)) for num, _, _ in pads4}
        common = max(set(nets.values()), key=lambda n: list(nets.values()).count(n))
        groups = {}
        for (num, _, poly) in pads4:
            groups.setdefault(num, (sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)))
        signals = sorted({n for n in nets.values() if n != common})
        for sig in signals:
            mine = [groups[k] for k, n in nets.items() if n == sig]
            sx = sum(p[0] for p in mine) / len(mine)
            sy = sum(p[1] for p in mine) / len(mine)
            near = sorted((p for k, p in groups.items() if nets[k] == common), key=lambda p: (p[0] - sx) ** 2 + (p[1] - sy) ** 2)[:2]
            pts = mine + near
            caps.append({'kind': 'round', 'des': 'SW4', 'label': sig, 'c': [round(sum(p[0] for p in pts) / len(pts), 3),
                         round(sum(p[1] for p in pts) / len(pts), 3)], 'r': 4.5, 'z0': 1.8, 'z1': 10.6, 'color': '#E93024'})
    if 'SW2' in board.comps:
        pts = sorted(pads('SW2'))
        mid = sum(p[0] for p in pts) / len(pts)
        for label, grp in (('KEY_SELECT', [p for p in pts if p[0] < mid]), ('KEY_START', [p for p in pts if p[0] >= mid])):
            caps.append({'kind': 'round', 'des': 'SW2', 'label': label, 'c': [round(sum(p[0] for p in grp) / len(grp), 3),
                         round(sum(p[1] for p in grp) / len(grp), 3)], 'r': 2.8, 'z0': 0.7, 'z1': 5.0, 'color': '#2c2e33'})
    return caps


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
        shape_pts = [p for run in c.fp.shape for p in run]
        if des == 'LCD1':
            # the shape layer of this footprint marks the folded FPC; the module is the silkscreen outline
            shape_pts = [p for run in c.fp.silk for p in run]
        if des == 'MOTOR':
            # bonded disc 8 mm, 2.7 mm thick, at the end of the lead (see drafts/R15/make_plan.py)
            f = geom.transform(c.x, c.y, c.angle, c.layer == BOTTOM)
            cx, cy = f(-728.346, 0.0)
            parts.append({'des': des, 'side': 'B' if c.layer == BOTTOM else 'T', 'shape': 'disc', 'c': [round(cx, 3), round(cy, 3)],
                          'r': 4.0, 'h': 2.7, 'color': '#b9bdc2', 'finish': 'metal'})
            continue
        if shape_pts:
            local = geom.convex_hull(shape_pts)
            poly = [geom.transform(c.x, c.y, c.angle, c.layer == BOTTOM)(*p) for p in local]
        else:
            poly = g['hull']
        if len(poly) < 3:
            continue
        item = {'des': des, 'side': 'B' if c.layer == BOTTOM else 'T', 'shape': 'prism', 'poly': rnd(ccw(poly)),
                'h': h, 'color': col, 'finish': fin}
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
                item['wheel'] = {'c': [round(wx, 3), round(wy, 3)], 'r': round(best[2] * MIL, 3), 'z0': 0.3, 'z1': 1.5}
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
        screen = {'c': [round((min(xs) + max(xs)) / 2, 3), round((min(ys) + max(ys)) / 2, 3)], 'w': 32.35, 'h': 17.39}
    data = {'id': rev, 'thickness': THICKNESS, 'width': round(W, 3), 'height': round(H, 3),
            'outline': rnd(outline), 'holes': [rnd(h_) for h_ in holes], 'parts': parts, 'caps': key_caps(board),
            'zones': zones, 'screen': screen}
    with open(os.path.join(out_dir, f'{rev}-3d.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    for name, side in (('top', TOP), ('bottom', BOTTOM)):
        with open(os.path.join(out_dir, f'{rev}-{name}.svg'), 'w', encoding='utf-8') as f:
            f.write(svg_face(board, side, W, H))
    return {'parts': len(parts), 'holes': len(holes), 'caps': len(data['caps'])}


if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('id')
    ap.add_argument('src')
    ap.add_argument('out_dir')
    ap.add_argument('--zones')
    a = ap.parse_args()
    print(build(a.id, a.src, a.zones, a.out_dir))
