#!/usr/bin/env python3
"""R16 placement recipe for YaKa v4.0.

Input : drafts/R15/YaKa-v4.0-R15.epro2 (V4 footprints, R15 placement).
Output: drafts/R16/plan-r16.json (all components, origin mode), moves-r16.csv, summary-r16.json.

Owner brief (2026-12-21):
  - The screen stays as low and as central as possible; a small rise above the delivered
    project's height (module centre Y = 31.75) is acceptable. R15 had moved it up 11.61 mm.
  - A/B follows the GBA convention: A (WAKE_A, pads 1-4) upper right. A/B and the D-pad may be
    moved and rotated; official AGB rubber pads, buttons and caps are used.
The front arrangement comes from search_front.py (lowest screen, then most central). It needs the
roller to move up the right edge: at its R13 place the roller's mounting slots sit where the A/B
pad has to go, and the screen would have to rise at least 7.0 mm.

Usage: python3 drafts/R16/make_plan.py [--dry]
"""
import argparse
import csv
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'eda'))
import geom  # noqa: E402
import layout  # noqa: E402
from geom import TOP, BOTTOM, MIL  # noqa: E402

SRC = os.path.join(ROOT, 'drafts', 'R15', 'YaKa-v4.0-R15.epro2')
V3_LCD = (29.020, 31.750)                 # module centre in the delivered project
LCD_BBOX_OFFSET = 8.70                    # module centre is 8.70 mm from the footprint origin (local +Y)
# Front arrangement (search_front.py, roller movable): lowest screen, then closest to the board centre.
SCREEN = (47.75, 32.25)
DPAD = (15.0, 19.0, 0.0)                  # cross upright; 0.26 mm clear of the SCREW3 bounding box
AB = (71.25, 13.5, 10.0)                  # footprint rotation 10: A/B line 29.1 deg, A upper right
SS = (47.75, 6.0, 0.0)                    # SELECT/START centred on the screen axis
WHEEL_X = 81.75                           # roller wheel centre X (unchanged), rim 0.35 mm past the edge
FIXED = {'SCREW1', 'SCREW2', 'SCREW3', 'SCREW4', 'L3', 'MIC1', 'MIC2'}
REAR_KEEP = ('J1', 'J2', 'USB1', 'POWER', 'MOTOR', 'NFC', 'Speaker', 'MASTER_SW', 'COB')
FLAT = {'COB'}
BIG_NETS = {'GND', 'AU_GND', 'SYS_3V3', 'AU_3V3', 'VIN', 'VOUT', 'VBUS', 'BAT+', 'VDDIO_1V8', 'VDD_SPI'}
GROUND = {'GND', 'AU_GND'}
TOP_ONLY = {'LED1', 'LED2', 'LED3', 'LED4', 'LED5', 'LED6', 'LED7', 'C12', 'C16', 'L4', 'L5'}
CLR = 0.25
CLUSTER_R = 9.0                           # mm: a small part follows its nearest IC within this distance (R15)


def local_to_offset(lx, ly, angle, bottom):
    a = math.radians(angle)
    if bottom:
        ly = -ly
    return lx * math.cos(a) - ly * math.sin(a), lx * math.sin(a) + ly * math.cos(a)


def place_by_local_point(comp, local_mm, world, angle, layer):
    dx, dy = local_to_offset(local_mm[0], local_mm[1], angle, layer == BOTTOM)
    return round(world[0] - dx, 4), round(world[1] - dy, 4), angle, layer


def wheel_centre_local(comp):
    """Centre of the roller wheel arcs of SIQ-02FVS3 (largest-radius silkscreen arc), mm."""
    best = None
    for run in comp.fp.silk:
        if len(run) < 6:
            continue
        (x0, y0), (x1, y1), (x2, y2) = run[0], run[len(run) // 2], run[-1]
        d = 2 * (x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1))
        if abs(d) < 1e-9:
            continue
        ux = ((x0 * x0 + y0 * y0) * (y1 - y2) + (x1 * x1 + y1 * y1) * (y2 - y0) + (x2 * x2 + y2 * y2) * (y0 - y1)) / d
        uy = ((x0 * x0 + y0 * y0) * (x2 - x1) + (x1 * x1 + y1 * y1) * (x0 - x2) + (x2 * x2 + y2 * y2) * (x1 - x0)) / d
        r = math.hypot(x0 - ux, y0 - uy)
        if best is None or r > best[2]:
            best = (ux, uy, r)
    return best[0] * MIL, best[1] * MIL, best[2] * MIL


def l48_centre(comp):
    pts = [p for run in comp.fp.shape for p in run] or [p for _, _, poly in comp.fp.pads for p in poly]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return (min(xs) + max(xs)) / 2 * MIL, (min(ys) + max(ys)) / 2 * MIL


def plug_zone(comp, origin, angle, depth=3.5, width=5.0):
    """Clearance in front of a 1.25 mm wafer's mating face (local -Y), as a rear-side zone."""
    x, y = origin
    face = local_to_offset(0.0, -147.0 * MIL, angle, True)
    nx, ny = local_to_offset(0.0, -1.0, angle, True)
    cx, cy = x + face[0] + nx * depth / 2, y + face[1] + ny * depth / 2
    w, h = (depth, width) if abs(nx) > 0.5 else (width, depth)
    return {'name': f'{comp} plug', 'side': BOTTOM, 'poly': layout.rect(cx, cy, w, h), 'except': [comp]}


def partners(board, start):
    """Signal partners per part; for parts on power and ground nets only, the nearest IC that
    shares a non-ground net (the part it decouples)."""
    nets_of = {}
    for (d, num), net in board.pad_nets.items():
        if net:
            nets_of.setdefault(d, set()).add(net)
    out = {}
    for des in board.comps:
        ps = set()
        for net in nets_of.get(des, ()):
            if net in BIG_NETS:
                continue
            members = board.nets.get(net, set())
            if 2 <= len(members) <= 8:
                ps |= members - {des}
        if not ps:
            x0, y0 = start[des][0], start[des][1]
            ics = {m for net in nets_of.get(des, set()) - GROUND for m in board.nets.get(net, ())
                   if m != des and (m.startswith('U') or m in ('USB1', 'J1', 'J2', 'LCD1'))}
            if ics:
                ps = {min(sorted(ics), key=lambda m: math.hypot(start[m][0] - x0, start[m][1] - y0))}
        out[des] = ps
    return out


def clear_of(lay, des, others):
    """True if `des` has no conflict with any part in `others` (or with zones and the edge)."""
    lay._cache.pop((des, lay.place[des]), None)
    for kind, p, q, n in lay.conflicts(only={des}):
        if kind in ('zone', 'edge') and q == des:
            return False
        if des in (p, q) and ({p, q} - {des}) & set(others):
            return False
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=HERE)
    ap.add_argument('--dry', action='store_true')
    a = ap.parse_args()

    board = geom.Board(SRC)
    mfp = board.comps['MOTOR'].fp
    cxm, rm = -728.346, 157.48
    disc = [(cxm + rm * math.cos(2 * math.pi * k / 40), rm * math.sin(2 * math.pi * k / 40)) for k in range(40)]
    lead = [(cxm + rm * 0.9, -49.2), (49.2, -49.2), (49.2, 49.2), (cxm + rm * 0.9, 49.2)]
    mfp.override_body = [disc, lead] + [poly for _, _, poly in mfp.pads]
    zf = json.load(open(os.path.join(HERE, 'zones.json'), encoding='utf-8'))
    zones = layout.load_zones(os.path.join(HERE, 'zones.json'))
    edge = set(zf['edge_parts']) | {'NFC', 'MOTOR', 'BOOT_KEY', 'RESET_KEY'}
    lay = layout.Layout(board, zones, CLR, edge_parts=edge, flat_parts=FLAT)
    start = dict(lay.place)
    why = {}

    # 1. Front: screen, D-pad, A/B, SELECT/START.
    sx, sy = SCREEN
    lay.place['LCD1'] = (round(sx - LCD_BBOX_OFFSET, 4), sy, 270, TOP)
    why['LCD1'] = (f'屏幕中心 ({sx:.2f}, {sy:.2f})：较原始工程 (V3) 高 {sy - V3_LCD[1]:.2f} mm、距上边 '
                   f'{53.975 - sy - 9.695:.2f} mm；较板中心右移 {sx - 85.598 / 2:.2f} mm（R15 为上移 11.61 mm）')
    lay.place['SW1'] = (DPAD[0], DPAD[1], DPAD[2], TOP)
    why['SW1'] = f'官方十字键导电胶 (含定位耳) 位于屏幕左侧，十字保持正向；中心 ({DPAD[0]:.2f}, {DPAD[1]:.2f})'
    lay.place['SW4'] = (AB[0], AB[1], AB[2], TOP)
    why['SW4'] = (f'按 GBA 习惯 A (WAKE_A) 在右上、B 在左下；官方 A/B 导电胶较原版方向转 {AB[2]:.0f}°，'
                  f'两键连线 {19.1 + AB[2]:.1f}°（R15 为 205.88°，A 在左下）')
    lay.place['SW2'] = (SS[0], SS[1], SS[2], TOP)
    why['SW2'] = f'SELECT/START 触点组中心位于屏幕中轴 X = {sx:.2f}'
    # The LCD module lies flat on the front; the footprint's body is only its FPC, so the module
    # outline (silkscreen frame) becomes a front-side area where no other part may sit, as in the
    # delivered project.
    silk = [p for run in lay.geom('LCD1')['silk'] for p in run]
    mx0, mx1 = min(p[0] for p in silk), max(p[0] for p in silk)
    my0, my1 = min(p[1] for p in silk), max(p[1] for p in silk)
    lay.zones.append({'name': 'LCD1 module', 'side': TOP, 'except': ['LCD1'],
                      'poly': layout.rect((mx0 + mx1) / 2, (my0 + my1) / 2, mx1 - mx0, my1 - my0)})

    # 2. Roller: up the right edge until its mounting slots clear the A/B pad (wheel X unchanged).
    sw3 = board.comps['SW3']
    wx, wy, wr = wheel_centre_local(sw3)
    ab_ko = [poly for lid, t, poly in lay.geom('SW4')['keepouts'] if 'COMPONENT' in t]
    from shapely.geometry import Polygon  # noqa: E402  (only needed for this distance check)
    from shapely.ops import unary_union  # noqa: E402
    ab_poly = unary_union([Polygon(p).buffer(0) for p in ab_ko])
    for k in range(0, 121):
        yw = round(18.0 + 0.25 * k, 2)
        pl = place_by_local_point(sw3, (wx, wy), (WHEEL_X, yw), 90, BOTTOM)
        g = sw3.geometry(*pl)
        holes = unary_union([Polygon(p).buffer(0) for p in g['holes'] + g['slots']])
        if holes.distance(ab_poly) >= CLR + lay.hole_extra:
            lay.place['SW3'] = pl
            why['SW3'] = (f'轮心 ({WHEEL_X:.2f}, {yw:.2f})，较 R13 上移 {yw - 18.0:.2f} mm：原位的定位槽落在 A/B 导电胶内；'
                          f'轮缘越出右边 {WHEEL_X + wr - 85.598:.2f} mm，外壳侧窗随之上移')
            break
    else:
        sys.exit('no roller position clears the A/B pad')

    # 3. Side keys (development BOOT / RESET): right edge, front side, just above the A/B pad.
    bb = ab_poly.bounds
    for des, ang in (('RESET_KEY', 270), ('BOOT_KEY', 90)):
        c = board.comps[des]
        for k in range(0, 120):
            y = round(bb[3] - 3.0 + 0.25 * k, 2)
            lay.place[des] = (82.372, y, ang, TOP)
            others = [e for e in ('SW4', 'LCD1', 'RESET_KEY', 'BOOT_KEY', 'SCREW1', 'SW3') if e != des]
            if clear_of(lay, des, others):
                why[des] = f'右边缘正面，位于 A/B 导电胶上方（R15 位于 A/B 右侧，与新的 A/B 位置重叠）'
                break
        del c

    # 4. Rear parts that now meet the roller or the D-pad pad: speaker socket, NFC socket, power switch.
    anchors_now = set(why) | FIXED | {'J1', 'J2', 'USB1', 'POWER', 'MOTOR'}
    moved_rear = {}
    for des, cands, ang_opts, text in (
            ('Speaker', [(x, y) for y in [round(10.0 + 0.5 * k, 2) for k in range(40)] for x in (77.6, 76.6, 78.6, 75.6)],
             (0, 90, 180, 270), '滚轮上移后的右后方空位；插口前方留 3.5 mm 插头空间'),
            ('NFC', [(x, y) for y in [round(39.8 + 0.5 * k, 2) for k in range(-10, 14)] for x in (81.1, 80.1)],
             (180, 90, 270, 0), 'NFC 线圈插座：避让上移的滚轮'),
    ):
        c = board.comps[des]
        if clear_of(lay, des, anchors_now | {'SW3'}):
            continue
        x0, y0 = start[des][0], start[des][1]
        best = None
        for (cx, cy) in sorted(cands, key=lambda p: math.hypot(p[0] - x0, p[1] - y0)):
            for ang in ang_opts:
                if des == 'Speaker':
                    pl = place_by_local_point(c, l48_centre(c), (cx, cy), ang, BOTTOM)
                else:
                    pl = (cx, cy, ang, BOTTOM)
                lay.place[des] = pl
                zone = plug_zone(des, pl[:2], ang) if des == 'Speaker' else None
                if zone:
                    lay.zones.append(zone)
                ok = clear_of(lay, des, anchors_now | {'SW3'})
                if zone and ok:
                    zr = Polygon(zone['poly'])
                    for e in anchors_now | {'SW3'}:
                        m = lay.geom(e)
                        if lay.place[e][3] == BOTTOM and Polygon(m['hull']).intersects(zr):
                            ok = False
                if zone:
                    lay.zones.remove(zone)
                if ok:
                    best = (pl, zone)
                    break
            if best:
                break
        if best is None:
            sys.exit(f'no place for {des}')
        lay.place[des] = best[0]
        moved_rear[des] = best[1]
        why[des] = text
    for des in ('POWER', 'Speaker'):
        x, y, ang, l = lay.place[des]
        lay.zones.append(plug_zone(des, (x, y), ang))

    # Power switch: along the left edge, nearest to its place, slots clear of the D-pad pad.
    ms = board.comps['MASTER_SW']
    x0, y0, ang0, l0 = start['MASTER_SW']
    dp_poly = unary_union([Polygon(p).buffer(0) for lid, t, p in lay.geom('SW1')['keepouts'] if 'COMPONENT' in t])
    for dy in sorted([0.25 * k for k in range(-60, 61)], key=abs):
        pl = (x0, round(y0 + dy, 3), ang0, l0)
        g = ms.geometry(*pl)
        holes = unary_union([Polygon(p).buffer(0) for p in g['holes'] + g['slots']])
        lay.place['MASTER_SW'] = pl
        if holes.distance(dp_poly) >= CLR + lay.hole_extra and clear_of(lay, 'MASTER_SW', anchors_now | {'Speaker', 'NFC'}):
            if dy:
                why['MASTER_SW'] = f'沿左边移动 {dy:+.2f} mm：定位槽避开十字键导电胶；拨杆仍朝左边'
            break
    lay._cache.clear()

    # 5. Front parts displaced by the screen: the ICs that sat between R15's buttons and screen move
    #    as a band to the strip above the new screen (relative placement kept), each together with
    #    its cluster: the small parts on either side that share a net with it and had it as their
    #    nearest such IC within CLUSTER_R in R15 (crystal, decoupling, pull-ups). Other parts left
    #    under the screen are placed by the legaliser.
    ew, eh = 36.54, 19.64
    s_x0, s_x1 = sx - ew / 2 - 0.12, sx + ew / 2 + 0.12
    s_y0, s_y1 = sy - eh / 2 - 0.12, sy + eh / 2 + 0.12
    r15_screen_bottom = 43.36 - eh / 2 - 0.12
    shift = s_y1 - s_y0 + CLR
    movable = {d for d in lay.place if d not in why and d not in FIXED and d not in REAR_KEEP + ('J1', 'J2', 'USB1')}
    ics = {d for d in movable if len(board.comps[d].fp.pads) >= 5}
    band_ics = []
    for des in sorted(ics):
        x, y, ang, l = lay.place[des]
        if l != TOP:
            continue
        hull = lay.geom(des)['hull']
        hx0, hx1 = min(p[0] for p in hull), max(p[0] for p in hull)
        hy0, hy1 = min(p[1] for p in hull), max(p[1] for p in hull)
        if hx1 < s_x0 - 1.0 or hx0 > s_x1 + 1.0:
            continue
        if hy1 > s_y0 - CLR and hy0 < r15_screen_bottom + 0.5 and y + shift < 53.6:
            band_ics.append(des)
    nets_of = {}
    for (d, num), net in board.pad_nets.items():
        if net and net not in GROUND:
            nets_of.setdefault(d, set()).add(net)
    owner = {}
    for d in sorted(movable - ics):
        x0, y0 = start[d][0], start[d][1]
        near = [(math.hypot(start[q][0] - x0, start[q][1] - y0), q) for q in ics
                if nets_of.get(d, set()) & nets_of.get(q, set())]
        near = [t for t in near if t[0] <= CLUSTER_R]
        if near:
            owner[d] = min(near)[1]
    banded = list(band_ics) + sorted(d for d, q in owner.items() if q in band_ics)
    for des in banded:
        x, y, ang, l = lay.place[des]
        if y + shift < 53.6:
            lay.place[des] = (x, round(y + shift, 4), ang, l)
    lay._cache.clear()

    # 6. Legalise everything else: nearest legal spot with a pull toward signal partners.
    anchors = FIXED | set(why) | {'J1', 'J2', 'USB1', 'POWER', 'MOTOR', 'NFC', 'Speaker', 'MASTER_SW'}
    pr = partners(board, start)
    moved = {}
    unresolved = []
    why_rip = []
    for it in range(10):
        cs = lay.conflicts()
        if not cs:
            break
        movers = set()
        for kind, p, q, n in cs:
            if kind in ('zone', 'edge', 'keepout'):
                if q not in anchors:
                    movers.add(q)
                continue
            cand = [d for d in (p, q) if d not in anchors]
            if not cand:
                unresolved.append((kind, p, q, n))
                continue
            if len(cand) == 2:
                cand.sort(key=lambda d: (len(board.comps[d].fp.pads) + (1000 if d.startswith('U') else 0), d))
            movers.add(cand[0])
        order = sorted(movers, key=lambda d: (-len(board.comps[d].fp.pads), d))
        progress = 0
        for d in order:
            ps = [lay.place[e] for e in sorted(pr.get(d, ())) if e in lay.place]
            pull = (sum(p[0] for p in ps) / len(ps), sum(p[1] for p in ps) / len(ps)) if ps else None
            passive = len(board.comps[d].fp.pads) <= 3 and d[0] in 'CRLDQ'
            sides = (TOP, BOTTOM) if passive and d not in TOP_ONLY else None
            res = None
            for radius in (8.0, 16.0, 30.0):
                res = lay.legalise(d, radius=radius, pull=pull, pull_weight=0.6, sides=sides)
                if res is not None:
                    break
            if res is None:
                n = len(board.comps[d].fp.pads)
                small = {e for e in lay.place if e not in anchors and e != d and len(board.comps[e].fp.pads) < n}
                res = lay.legalise(d, radius=12.0, pull=pull, pull_weight=0.35, ignore=small)
                if res is not None:
                    why_rip.append(d)
            if res is None:
                unresolved.append(('nofit', d, '', 0))
                continue
            moved[d] = True
            progress += 1
        lay._cache.clear()
        if not progress:
            break
    # 7. Clusters: when an IC has moved, its small parts follow with their R15 offset (crystal,
    #    decoupling, pull-ups), then take the nearest legal spot with a strong pull toward the IC.
    regrouped = []
    for q in sorted({q for q in owner.values()}, key=lambda d: (-len(board.comps[d].fp.pads), d)):
        qx, qy = lay.place[q][0], lay.place[q][1]
        if math.hypot(qx - start[q][0], qy - start[q][1]) < 1.0:
            continue
        for d in sorted(e for e, o in owner.items() if o == q and e not in anchors):
            rx, ry = start[d][0] - start[q][0], start[d][1] - start[q][1]
            x, y, ang, layer = lay.place[d]
            if math.hypot(x - qx, y - qy) <= math.hypot(rx, ry) + 2.0:
                continue
            old = lay.place[d]
            lay.place[d] = (round(qx + rx, 4), round(qy + ry, 4), start[d][2], start[d][3])
            lay._cache.clear()
            passive = len(board.comps[d].fp.pads) <= 3 and d[0] in 'CRLDQ'
            sides = (TOP, BOTTOM) if passive and d not in TOP_ONLY else None
            res = None
            for radius in (8.0, 12.0):
                res = lay.legalise(d, radius=radius, pull=(qx, qy), pull_weight=0.8, sides=sides)
                if res is not None:
                    break
            if res is None or lay.conflicts(only={d}):
                lay.place[d] = old
                lay._cache.clear()
                continue
            regrouped.append(d)
            moved[d] = True
    lay._cache.clear()
    final = lay.conflicts()
    waivers = {}
    waived = [list(c) + [waivers[c[:3]]] for c in final if c[:3] in waivers]
    final = [c for c in final if c[:3] not in waivers]

    items, rows = [], []
    for des in sorted(lay.place):
        x, y, ang, layer = lay.place[des]
        sx0, sy0, sa, sl = start[des]
        d = math.hypot(x - sx0, y - sy0)
        src = why.get(des) or ('legalised' if des in moved else ('banded' if des in banded else 'R15'))
        items.append({'des': des, 'mode': 'origin', 'x': round(x, 4), 'y': round(y, 4), 'layer': layer,
                      'rot': round(ang % 360, 4), 'src': src})
        if d > 1e-3 or abs((ang - sa) % 360) > 1e-3 or layer != sl:
            rows.append([des, f'{sx0:.3f}', f'{sy0:.3f}', f'{sa % 360:g}', 'B' if sl == BOTTOM else 'T',
                         f'{x:.3f}', f'{y:.3f}', f'{ang % 360:g}', 'B' if layer == BOTTOM else 'T', f'{d:.2f}', src])
    summary = {'screen': list(SCREEN), 'rise_vs_v3': round(sy - V3_LCD[1], 2), 'dpad': list(DPAD), 'ab': list(AB),
               'ss': list(SS), 'banded': banded, 'moved': len(moved), 'anchors': sorted(why),
               'remaining_conflicts': [list(c) for c in final], 'unresolved': [list(u) for u in unresolved],
               'ripup': why_rip, 'waived': waived, 'regrouped': regrouped}
    print(json.dumps({k: v for k, v in summary.items() if k not in ('anchors', 'banded')}, ensure_ascii=False)[:4000])
    print('anchors', {k: why[k][:60] for k in sorted(why)})
    tot = sum(float(r[9]) for r in rows if r[10] == 'legalised')
    print(f'banded {len(banded)}, legalised {len(moved)} (regrouped {len(regrouped)}), total legalised displacement {tot:.1f} mm, rows {len(rows)}')
    if a.dry:
        return
    with open(os.path.join(a.out, 'plan-r16.json'), 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    with open(os.path.join(a.out, 'moves-r16.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['designator', 'r15_x', 'r15_y', 'r15_rot', 'r15_side', 'x', 'y', 'rot', 'side', 'moved_mm', 'reason'])
        w.writerows(rows)
    with open(os.path.join(a.out, 'summary-r16.json'), 'w', encoding='utf-8') as f:
        json.dump(summary, f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
