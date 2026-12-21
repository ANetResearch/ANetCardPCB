#!/usr/bin/env python3
"""R15 placement recipe for YaKa v4.0.

Input : drafts/R14/YaKa-v4.0-R14-draft.epro2 (V4 footprints after ECO, R13 coordinates).
Output: drafts/R15/plan-r15.json (all components, origin mode) and drafts/R15/moves-r15.csv.

Design intent (owner, 2026-12-21): GBA-style front. The screen moves slightly to the right
and never upward; SELECT/START sit on the screen's vertical axis; D-pad left, A/B right.

Usage: python3 drafts/R15/make_plan.py [--shift 2.0]
"""
import argparse
import csv
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'eda'))
import geom  # noqa: E402
import layout  # noqa: E402
from geom import TOP, BOTTOM, MIL  # noqa: E402

SRC = os.path.join(ROOT, 'drafts', 'R14', 'YaKa-v4.0-R14-draft.epro2')
LCD_CENTRE_R13 = (42.799, 43.36)
LCD_BBOX_OFFSET = 8.70          # module centre is 8.70 mm from the footprint origin along local +Y
MOTOR_BODY_R13 = (5.41, 11.43)  # R13 'Motor' (body centre, bottom side)
FIXED = {'SW1', 'SW4', 'U1', 'U13', 'L3', 'NFC', 'MIC1', 'MIC2', 'X1', 'BOOT_KEY',
         'SCREW1', 'SCREW2', 'SCREW3', 'SCREW4'}
FLAT = {'COB'}
BIG_NETS = {'GND', 'AU_GND', 'SYS_3V3', 'AU_3V3', 'VIN', 'VOUT', 'VBUS', 'BAT+', 'VDDIO_1V8', 'VDD_SPI'}


def l48_centre(comp):
    pts = [p for run in comp.fp.shape for p in run] or [p for _, _, poly in comp.fp.pads for p in poly]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return (min(xs) + max(xs)) / 2 * MIL, (min(ys) + max(ys)) / 2 * MIL


def local_to_offset(lx, ly, angle, bottom):
    a = math.radians(angle)
    if bottom:
        ly = -ly
    return lx * math.cos(a) - ly * math.sin(a), lx * math.sin(a) + ly * math.cos(a)


def place_by_local_point(comp, local_mm, world, angle, layer):
    """Origin such that the footprint-local point `local_mm` lands on `world`."""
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


GROUND = {'GND', 'AU_GND'}
# Front-only parts: indicator LEDs light the front; RF matching stays on the antenna's side.
TOP_ONLY = {d for d in ('LED1', 'LED2', 'LED3', 'LED4', 'LED5', 'LED6', 'LED7', 'C12', 'C16', 'L4', 'L5')}


def partners(board, start):
    """Signal partners per part; for parts on power and ground nets only, the nearest IC
    (at its R13 position) that shares a non-ground net, which is the part it decouples."""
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


MOTOR_HARD = ['J2', 'USB1', 'MASTER_SW', 'J1', 'SW3', 'NFC', 'SCREW1', 'SCREW2', 'SCREW3', 'SCREW4', 'MIC1', 'MIC2']


def motor_search(lay, motor):
    """Best origin and angle for the leaded motor (body circle 18.5 mm from its pads), rear side.

    Hard obstacles: board edge, rear mechanical zones and the large rear parts in MOTOR_HARD.
    Everything else is legalised around the motor afterwards. Cost: distance of the body
    centre from the R13 motor position.
    """
    r = lay.r
    hard = ~lay.allowed.copy()
    for z in lay.zones:
        if z['side'] == BOTTOM:
            r.paint(hard, r.crop([z['poly']], grow=lay.clr / 2))
    for e in MOTOR_HARD:
        r.paint(hard, lay.masks(e)['body'].get(BOTTOM))
    H, W = hard.shape
    Fh = np.fft.rfft2(hard.astype(np.float32))
    comp = lay.b.comps[motor]
    best = None
    for ang in range(0, 360, 5):
        g = comp.geometry(0, 0, ang, BOTTOM)
        r0, c0, mk = r.crop(g['body'], grow=lay.clr / 2)
        K = np.zeros((H, W), dtype=np.float32)
        K[:mk.shape[0], :mk.shape[1]] = mk
        ch = np.fft.irfft2(Fh * np.conj(np.fft.rfft2(K)), s=(H, W))
        ii, jj = np.nonzero(ch < 0.5)
        if ii.size == 0:
            continue
        ox = (jj - c0) * r.res
        oy = -(ii - r0) * r.res
        cx_off, cy_off = local_to_offset(-728.346 * MIL, 0.0, ang, True)
        bx, by = ox + cx_off, oy + cy_off
        dist = np.hypot(bx - MOTOR_BODY_R13[0], by - MOTOR_BODY_R13[1])
        k = int(np.argmin(dist))
        cand = (float(dist[k]), float(ox[k]), float(oy[k]), ang, float(dist[k]), 0.0, (float(bx[k]), float(by[k])))
        if best is None or cand[0] < best[0]:
            best = cand
    return best


def plug_zone(comp, origin, angle, depth=3.5, width=5.0):
    """Clearance in front of a 1.25 mm wafer's mating face (local -Y), as a rear-side zone."""
    x, y = origin
    face = local_to_offset(0.0, -147.0 * MIL, angle, True)
    nx, ny = local_to_offset(0.0, -1.0, angle, True)
    cx, cy = x + face[0] + nx * depth / 2, y + face[1] + ny * depth / 2
    w, h = (depth, width) if abs(nx) > 0.5 else (width, depth)
    return {'name': f'{comp} plug', 'side': BOTTOM, 'poly': layout.rect(cx, cy, w, h), 'except': [comp]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--shift', type=float, default=2.0, help='screen shift to the right, mm (never upward)')
    ap.add_argument('--clearance', type=float, default=0.25)
    ap.add_argument('--out', default=HERE)
    ap.add_argument('--dry', action='store_true')
    a = ap.parse_args()
    assert a.shift >= 0

    board = geom.Board(SRC)
    # Leaded motor: the footprint draws a straight 18.5 mm lead. Model the occupied area as the
    # 8 mm bonded disc, a 2.5 mm lead corridor and the two hand-solder pads (not the convex hull).
    mfp = board.comps['MOTOR'].fp
    cxm, rm = -728.346, 157.48
    disc = [(cxm + rm * math.cos(2 * math.pi * k / 40), rm * math.sin(2 * math.pi * k / 40)) for k in range(40)]
    lead = [(cxm + rm * 0.9, -49.2), (49.2, -49.2), (49.2, 49.2), (cxm + rm * 0.9, 49.2)]
    mfp.override_body = [disc, lead] + [poly for _, _, poly in mfp.pads]
    zf = json.load(open(os.path.join(HERE, 'zones.json'), encoding='utf-8'))
    zones = layout.load_zones(os.path.join(HERE, 'zones.json'))
    edge = set(zf['edge_parts']) | {'NFC', 'MOTOR'}
    lay = layout.Layout(board, zones, a.clearance, edge_parts=edge, flat_parts=FLAT)
    start = dict(lay.place)
    why = {}

    # 1. Screen: right by `shift`, same height (R13 Y = 43.36; the module top is 0.92 mm from the board edge).
    lcd_x = LCD_CENTRE_R13[0] + a.shift
    lay.place['LCD1'] = (round(lcd_x - LCD_BBOX_OFFSET, 4), LCD_CENTRE_R13[1], 270, TOP)
    why['LCD1'] = f'屏幕中心 ({lcd_x:.3f}, {LCD_CENTRE_R13[1]})，较 R13 右移 {a.shift:.2f} mm，高度不变'

    # 2. SELECT/START on the screen axis: centre of the contact group on X = lcd_x.
    sw2 = board.comps['SW2']
    xs = [p[0] for _, _, poly in sw2.fp.pads for p in poly]
    off = (min(xs) + max(xs)) / 2 * MIL
    lay.place['SW2'] = (round(lcd_x - off, 4), 6.15, 0, TOP)
    why['SW2'] = f'两键触点组中心位于屏幕中轴 X = {lcd_x:.3f}'

    # 3. Rear connectors and mechanical parts at their R13 zones, with checked orientation.
    lay.place['J1'] = (68.3, 43.892, 0, BOTTOM)
    why['J1'] = 'R13 J1 区域左移 0.7 mm，避让 NFC 插座；背面，卡口朝上边'
    x, y, ang, l = lay.place['NFC']
    lay.place['NFC'] = (81.1, y, ang, l)
    why['NFC'] = 'R13 位置左移 0.3 mm：插座焊盘距右边 0.32 mm（规则 0.254 mm）'
    x, y, ang, l = lay.place['U13']
    lay.place['U13'] = (x, round(y - 0.25, 4), ang, l)
    why['U13'] = 'R13 位置下移 0.25 mm，避让 TF 卡座的定位柱槽孔（贯穿板材）'
    x, y, ang, l = lay.place['X1']
    lay.place['X1'] = (round(x + 0.35, 4), y, ang, l)
    why['X1'] = 'R13 位置右移 0.35 mm，避让 TF 卡座的定位柱槽孔（贯穿板材）'
    j2 = board.comps['J2']
    lay.place['J2'] = (19.0, round(53.975 - 342.52 * MIL, 4), 0, BOTTOM)
    why['J2'] = 'R13 J2 区域；背面，插口朝上边并与板边齐平'
    sw3 = board.comps['SW3']
    wx, wy, wr = wheel_centre_local(sw3)
    lay.place['SW3'] = place_by_local_point(sw3, (wx, wy), (81.75, 18.0), 90, BOTTOM)
    why['SW3'] = f'轮心位于 R13 Dial (81.75, 18.00)，轮缘越出右边 {81.75 + wr - 85.598:.2f} mm'
    lay.place['MASTER_SW'] = (2.413, 28.956, 90, BOTTOM)
    why['MASTER_SW'] = 'R13 开关区域；背面，拨杆朝左边（沿用 V3 原点）'
    # The leaded motor can only sit with its pads where R13 put Socket0 (see motor_search), so the
    # battery socket takes Socket1's place and the speaker socket moves to the free rear-right pocket.
    sockets = (('POWER', (8.35, 35.7), 270, 'R13 Socket1 区域；背面，插口朝 +X（电池引线来自电芯左端）'),
               ('Speaker', (77.6, 30.0), 0, '滚轮与 NFC 插座之间的右后方空位；插口朝 +Y，引线经 J1 下方向左通往喇叭'))
    for des, centre, ang, text in sockets:
        c = board.comps[des]
        lay.place[des] = place_by_local_point(c, l48_centre(c), centre, ang, BOTTOM)
        why[des] = text
    lay.place['USB1'] = (8.419, 45.981, 45, BOTTOM)
    why['USB1'] = '沿用 V3 原点（接口前端越出倒角 0.49 mm）；R13 USB_proxy 仅为包络中心'
    cob = board.comps['COB']
    p1 = [poly for num, lid, poly in cob.fp.pads if num == '1'][0]
    p2 = [poly for num, lid, poly in cob.fp.pads if num == '2'][0]
    c1 = (sum(p[0] for p in p1) / len(p1) * MIL, sum(p[1] for p in p1) / len(p1) * MIL)
    c2 = (sum(p[0] for p in p2) / len(p2) * MIL, sum(p[1] for p in p2) / len(p2) * MIL)
    for ang in (0, 90, 180, 270):
        o = place_by_local_point(cob, c1, (6.0, 18.0), ang, BOTTOM)
        dx, dy = local_to_offset(c2[0], c2[1], ang, True)
        if abs(o[0] + dx - 6.0) < 0.05 and abs(o[1] + dy - 20.54) < 0.05:
            lay.place['COB'] = o
            break
    why['COB'] = 'R13 COB0/COB1：1 脚 (6.00, 18.00)，2 脚 (6.00, 20.54)；仅铜皮'
    lay._cache.clear()

    # 4. Motor: rigid footprint (body circle 18.5 mm from the solder pads); search on the rear.
    best = motor_search(lay, 'MOTOR')
    if best:
        _, ox, oy, ang, dist, soft, body = best
        lay.place['MOTOR'] = (round(ox, 3), round(oy, 3), ang, BOTTOM)
        lead = math.degrees(math.atan2(oy - body[1], ox - body[0])) % 360
        why['MOTOR'] = f'机身中心 ({body[0]:.2f}, {body[1]:.2f})，距 R13 Motor {dist:.2f} mm；引线沿 {lead:.0f}° 方向到焊盘'
    for des in ('POWER', 'Speaker'):
        x, y, ang, l = lay.place[des]
        lay.zones.append(plug_zone(des, (x, y), ang))
    # COB (two plated holes, copper only) clears the motor lead before the passives are legalised.
    lay._cache.clear()
    small = {e for e in lay.place if e not in FIXED and e not in why}
    res = lay.legalise('COB', radius=6.0, rotations=(0, 180), ignore=small)
    if res:
        why['COB'] = f'避让马达引线，距 R13 COB0/COB1 {math.hypot(res[0] - 6.0, res[1] - 19.27):.2f} mm；仅铜皮'
    limited = {}
    anchors = FIXED | set(why)

    # 5. Legalise everything else, nearest legal spot with a pull toward signal partners.
    pr = partners(board, start)
    moved = {}
    unresolved = []
    why_rip = []
    for it in range(8):
        cs = lay.conflicts()
        if not cs:
            break
        movers = set()
        for kind, p, q, n in cs:
            if kind in ('zone', 'edge'):
                if q not in anchors:
                    movers.add(q)
                continue
            if kind == 'keepout':
                if q not in anchors:
                    movers.add(q)
                continue
            cand = [d for d in (p, q) if d not in anchors]
            if not cand:
                unresolved.append((kind, p, q, n))
                continue
            if len(cand) == 2:
                area = lambda d: (len(board.comps[d].fp.pads) + (1000 if d.startswith('U') else 0), d)
                cand.sort(key=area)
            movers.add(cand[0])
        order = sorted(movers, key=lambda d: (-len(board.comps[d].fp.pads), d))
        progress = 0
        for d in order:
            ps = [lay.place[e] for e in sorted(pr.get(d, ())) if e in lay.place]
            pull = (sum(p[0] for p in ps) / len(ps), sum(p[1] for p in ps) / len(ps)) if ps else None
            if d in limited:
                res = lay.legalise(d, radius=limited[d], rotations=(0, 180))
            else:
                passive = len(board.comps[d].fp.pads) <= 3 and d[0] in 'CRLDQ'
                sides = (TOP, BOTTOM) if passive and d not in TOP_ONLY else None
                res = lay.legalise(d, radius=8.0, pull=pull, pull_weight=0.6, sides=sides)
                if res is None:
                    res = lay.legalise(d, radius=16.0, pull=pull, pull_weight=0.6, sides=sides)
                if res is None:
                    res = lay.legalise(d, radius=30.0, pull=pull, pull_weight=0.6, sides=sides)
                if res is None:
                    # rip-up: ignore smaller movable parts, they are legalised in the next pass
                    n = len(board.comps[d].fp.pads)
                    small = {e for e in lay.place if e not in anchors and e != d and len(board.comps[e].fp.pads) < n}
                    res = lay.legalise(d, radius=10.0, pull=pull, pull_weight=0.35, ignore=small)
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
    final = lay.conflicts()
    # Reviewed exceptions between fixed parts (see NOTES.md): bounding-box-only or tight, non-overlapping fits.
    waivers = {
        ('keepout', 'SW4', 'LCD1'): '编辑器按 LCD 包围盒判定；模组为圆角（R 3.8 mm），实际外形不进入 A/B 禁布区',
        ('keepout', 'SW4', 'SW2'): '两组按键的包围盒相交；SW2 禁布区与 SW4 禁布区相距 1.98 mm，SW4 焊盘距 SW2 禁布区 6.54 mm',
        ('keepout', 'SW2', 'SW4'): '两组按键的包围盒相交；SW2 焊盘距 SW4 禁布区 5.26 mm',
        ('keepout', 'SW1', 'SCREW3'): '固定孔包围盒距十字键禁布区 0.011 mm，只在 0.05 mm 建模余量内相交；编辑器 DRC 不报此项',
        ('body', 'USB1', 'SCREW4'): 'R13 机械位置；外形相距 0.08 mm，焊盘相距 1.18 mm',
        ('body', 'USB1', 'J2'): 'R13 机械位置；外形相距 0.07 mm，焊盘相距 1.93 mm',
    }
    waived = [list(c) + [waivers[c[:3]]] for c in final if c[:3] in waivers]
    final = [c for c in final if c[:3] not in waivers]

    items = []
    rows = []
    for des in sorted(lay.place):
        x, y, ang, layer = lay.place[des]
        sx, sy, sa, sl = start[des]
        d = math.hypot(x - sx, y - sy)
        src = why.get(des) or ('legalised' if des in moved else 'R13')
        items.append({'des': des, 'mode': 'origin', 'x': round(x, 4), 'y': round(y, 4), 'layer': layer,
                      'rot': round(ang % 360, 4), 'src': src})
        if des in why or des in moved:
            rows.append([des, f'{sx:.3f}', f'{sy:.3f}', f'{sa % 360:g}', 'B' if sl == BOTTOM else 'T',
                         f'{x:.3f}', f'{y:.3f}', f'{ang % 360:g}', 'B' if layer == BOTTOM else 'T', f'{d:.2f}', src])
    summary = {'shift': a.shift, 'lcd_centre': [round(lcd_x, 3), LCD_CENTRE_R13[1]], 'moved': len(moved),
               'anchors': sorted(why), 'remaining_conflicts': [list(c) for c in final],
               'unresolved': [list(u) for u in unresolved], 'ripup': why_rip, 'waived': waived}
    print(json.dumps({k: v for k, v in summary.items() if k != 'anchors'}, ensure_ascii=False)[:3000])
    tot = sum(float(r[9]) for r in rows if r[10] == 'legalised')
    print(f'legalised parts: {len(moved)}, total displacement {tot:.1f} mm')
    if a.dry:
        return
    with open(os.path.join(a.out, 'plan-r15.json'), 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    with open(os.path.join(a.out, 'moves-r15.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['designator', 'r13_x', 'r13_y', 'r13_rot', 'r13_side', 'x', 'y', 'rot', 'side', 'moved_mm', 'reason'])
        w.writerows(rows)
    with open(os.path.join(a.out, 'summary-r15.json'), 'w', encoding='utf-8') as f:
        json.dump(summary, f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
