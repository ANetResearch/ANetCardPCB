#!/usr/bin/env python3
"""R17 placement recipe for YaKa v4.0.

Input : drafts/R16/YaKa-v4.0-R16.epro2 (V4 footprints, R16 placement).
Output: drafts/R17/plan-r17.json (all components, origin mode), moves-r17.csv, summary-r17.json.

Owner brief (2026-12-21, after R16):
  - Keep the screen where it is. A/B is at the right-hand limit, which is good; move it up a little
    so that it looks level with the D-pad, and move the D-pad down a little.
  - Learn from the proven V3 board (ESP32-C6, ProDoc_YaKa-PCB_2026-12-21): the LEDs stay in a row
    under the screen, plus one single LED somewhere at the upper right.

What V3 shows and R17 takes over:
  - LED7..LED3 (one WS2812B-2020 chain) in a row 4.00 mm apart, 4.41 mm below the module's lower
    edge, rotation 180; the charge LED (LED2) on the rear at the chamfer, next to USB-C.
  - A compact RF section: U1 17 mm from the antenna, crystal 7.5 mm from U1, and the matching
    network (L5/C15, C14, C16, L1/C13, L4/C12/D2) in a short chain between them, all on one side.
    R16 had spread that chain over the whole board (C14 and C16 under the screen, U1 48.7 mm from
    the antenna). The only area near the antenna large enough for U1 is the rear strip right of
    the battery, so U1 moves there with LNA_IN facing the antenna, and the chain runs from U1 to
    the antenna feed.
  - An antenna clearance area: no parts on either side close to L3 except its feed parts.

Front (drafts/R17/search_keys.py, exact distances): with the screen fixed, A/B can rise at most
0.10 mm at its rotation (0.60 mm with SW4 at 19.5 deg): its pad is held by the lower-right corner
of the screen and the right edge. A/B stays. By outline the D-pad can go 1.95 mm lower; by the
editor's bounding box of SCREW3 it cannot move. R17 takes 1.50 mm (0.38 mm to the screen, 0.52 mm
to the SCREW3 head) and waives the bounding-box item.

Usage: python3 drafts/R17/make_plan.py [--dry]
"""
import argparse
import csv
import json
import math
import os
import sys

from shapely.geometry import Polygon, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'eda'))
import geom  # noqa: E402
import layout  # noqa: E402
from geom import TOP, BOTTOM  # noqa: E402

SRC = os.path.join(ROOT, 'drafts', 'R16', 'YaKa-v4.0-R16.epro2')
ZONES = os.path.join(ROOT, 'drafts', 'R16', 'zones.json')
REF = os.path.join(ROOT, 'drafts', 'R15', 'YaKa-v4.0-R15.epro2')   # cluster reference (R16 had spread some)
XTAL_NETS = {'XTAL_P', 'XTAL_N', 'XIN_P'}
SUPPLY_NETS = {'SYS_3V3', 'RF_3V3', 'VDD_SPI', 'CODEC_3V3', 'AU_3V3'}
SCREEN = (47.75, 32.25)                   # module centre, unchanged
MODULE_H = 19.39                          # module silkscreen frame height
DPAD = (15.35, 17.5, 0.0)                 # R16 (15.0, 19.0): 1.50 mm lower
AB = (71.25, 13.5, 10.0)                  # unchanged (search_keys.py: at most +0.10 mm)
SS = (47.75, 6.0, 0.0)                    # unchanged
LED_PITCH, LED_BELOW, LED_ROT = 4.0, 4.41, 180.0
LED_ROW = ('LED7', 'LED6', 'LED5', 'LED4', 'LED3')     # chain order, left to right as on V3
LED1_TARGET = (78.5, 44.0)                # single LED: upper right, between RESET_KEY and SCREW1
LED2_V3 = (10.54, 52.07, 135.0, BOTTOM)   # charge LED, rear, at the chamfer next to USB-C (V3)
RF_CHAIN = [                               # (part, position along U1 LNA_IN -> L3 feed)
    ('C15', 0.08), ('L5', 0.22), ('C14', 0.36), ('C16', 0.50),
    ('C13', 0.62), ('L1', 0.64), ('L4', 0.78), ('C12', 0.90), ('D2', 0.92)]
ANT_FEED_PARTS = ['L3', 'L4', 'C12', 'D2', 'SCREW2']
# The editor checks a keep-out region against a part's bounding box. SCREW3 is round (head radius
# 2.67 mm); the lower D-pad pad keeps 0.52 mm from the head but overlaps the corner of its square
# bounding box: one DRC item, waived.
WAIVERS = {('keepout', 'SW1', 'SCREW3'): 'SCREW3 外形为圆（螺帽半径 2.67 mm），十字键导电胶距螺帽 0.52 mm；'
                                        '编辑器按方形包围盒检查，包围盒一角落入导电胶禁布区'}
ANT_GROW = 0.8                            # clearance around the antenna body, both sides
U1_ROOM = 3.5                             # band between the antenna clearance and U1 for the chain
U1_ANGLE = 90                             # rear side: LNA_IN on the lower edge facing the antenna, XTAL pins
                                          # on the right edge facing the free column above MIC2
FIXED = {'SCREW1', 'SCREW2', 'SCREW3', 'SCREW4', 'L3', 'MIC1', 'MIC2'}
KEEP = {'LCD1', 'SW2', 'SW4', 'J1', 'J2', 'USB1', 'POWER', 'MOTOR'}
RIGHT_EDGE = {'SW3', 'BOOT_KEY', 'RESET_KEY', 'NFC', 'Speaker'}   # stay unless the rear strip needs them to move
WHEEL_X = 81.75
FLAT = {'COB'}
BIG_NETS = {'GND', 'AU_GND', 'SYS_3V3', 'AU_3V3', 'VIN', 'VOUT', 'VBUS', 'BAT+', 'VDDIO_1V8', 'VDD_SPI'}
GROUND = {'GND', 'AU_GND'}
TOP_ONLY = {'LED1', 'LED3', 'LED4', 'LED5', 'LED6', 'LED7'}
CLR = 0.25
CLUSTER_R = 9.0                           # mm: a small part follows its nearest IC within this distance (R16)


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
    return best[0] * geom.MIL, best[1] * geom.MIL, best[2] * geom.MIL


def place_by_local_point(local_mm, world, angle, layer):
    dx, dy = local_to_offset(local_mm[0], local_mm[1], angle, layer == BOTTOM)
    return round(world[0] - dx, 4), round(world[1] - dy, 4), angle, layer


def local_to_offset(lx, ly, angle, bottom):
    a = math.radians(angle)
    if bottom:
        ly = -ly
    return lx * math.cos(a) - ly * math.sin(a), lx * math.sin(a) + ly * math.cos(a)


def to_local(px, py, place):
    """World point -> local frame of a placement (inverse of local_to_offset plus origin)."""
    x, y, ang, layer = place
    a = math.radians(ang)
    dx, dy = px - x, py - y
    lx, ly = dx * math.cos(a) + dy * math.sin(a), -dx * math.sin(a) + dy * math.cos(a)
    return (lx, -ly) if layer == BOTTOM else (lx, ly)


def rel_move(p_old, ic_old, ic_new):
    """Where a part keeps its place relative to an IC that moved (and maybe changed side)."""
    lx, ly = to_local(p_old[0], p_old[1], ic_old)
    ox, oy = local_to_offset(lx, ly, ic_new[2], ic_new[3] == BOTTOM)
    flip = ic_old[3] != ic_new[3]
    ang = p_old[2] + (ic_new[2] - ic_old[2]) if not flip else (ic_new[2] + ic_old[2] - p_old[2]) % 360
    side = p_old[3] if not flip else (BOTTOM if p_old[3] == TOP else TOP)
    return round(ic_new[0] + ox, 4), round(ic_new[1] + oy, 4), round(ang % 360, 4), side


def pad_centre(lay, des, net):
    nets = {num: n for (d, num), n in lay.b.pad_nets.items() if d == des}
    pts = [p for num, lid, poly in lay.geom(des)['pads'] if nets.get(str(num)) == net for p in poly]
    return sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)


def pads_centre(lay, des, nets_wanted):
    nets = {num: n for (d, num), n in lay.b.pad_nets.items() if d == des}
    cs = []
    for num, lid, poly in lay.geom(des)['pads']:
        if nets.get(str(num)) in nets_wanted:
            cs.append((sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)))
    return sum(c[0] for c in cs) / len(cs), sum(c[1] for c in cs) / len(cs)


def plug_zone(comp, origin, angle, depth=3.5, width=5.0):
    """Clearance in front of a 1.25 mm wafer's mating face (local -Y), as a rear-side zone."""
    x, y = origin
    face = local_to_offset(0.0, -147.0 * geom.MIL, angle, True)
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
    zf = json.load(open(ZONES, encoding='utf-8'))
    zones = layout.load_zones(ZONES)
    edge = set(zf['edge_parts']) | {'NFC', 'MOTOR', 'BOOT_KEY', 'RESET_KEY'}
    lay = layout.Layout(board, zones, CLR, edge_parts=edge, flat_parts=FLAT)
    start = dict(lay.place)
    why = {}

    # 0. Areas: the LCD module (front) and the antenna clearance (both sides).
    silk = [p for run in lay.geom('LCD1')['silk'] for p in run]
    mx0, mx1 = min(p[0] for p in silk), max(p[0] for p in silk)
    my0, my1 = min(p[1] for p in silk), max(p[1] for p in silk)
    lay.zones.append({'name': 'LCD1 module', 'side': TOP, 'except': ['LCD1'],
                      'poly': layout.rect((mx0 + mx1) / 2, (my0 + my1) / 2, mx1 - mx0, my1 - my0)})
    lh = lay.geom('L3')['hull']
    ax0, ax1 = min(p[0] for p in lh) - ANT_GROW, max(p[0] for p in lh) + ANT_GROW
    ay0, ay1 = min(p[1] for p in lh) - ANT_GROW, max(p[1] for p in lh) + ANT_GROW
    for side in (TOP, BOTTOM):
        lay.zones.append({'name': 'L3 antenna clearance', 'side': side, 'except': list(ANT_FEED_PARTS),
                          'poly': layout.rect((ax0 + ax1) / 2, (ay0 + ay1) / 2, ax1 - ax0, ay1 - ay0)})

    # 1. Front keys: the D-pad moves down; screen, A/B and SELECT/START stay.
    lay.place['SW1'] = (DPAD[0], DPAD[1], DPAD[2], TOP)
    why['SW1'] = (f'十字键导电胶下移 {start["SW1"][1] - DPAD[1]:.2f} mm 至 ({DPAD[0]:.2f}, {DPAD[1]:.2f})：'
                  f'距屏幕 0.38 mm、距 SCREW3 螺帽 0.52 mm；屏幕高度不变')

    # 2. LEDs as on V3: the chain in a row under the screen, the single LED at the upper right,
    #    the charge LED on the rear next to USB-C.
    row_y = round(SCREEN[1] - MODULE_H / 2 - LED_BELOW, 3)
    for i, des in enumerate(LED_ROW):
        x = round(SCREEN[0] + (i - 2) * LED_PITCH, 3)
        lay.place[des] = (x, row_y, LED_ROT, TOP)
        why[des] = (f'WS2812B 灯链第 {i + 1} 颗：屏幕下方一排，间距 {LED_PITCH:.2f} mm，'
                    f'距模组下沿 {LED_BELOW:.2f} mm（同 V3），以屏幕中轴居中')
    # V3's place is 0.71 mm from the chamfer, but the axis-aligned box of the 45-degree part crosses
    # the 0.25 mm edge margin: step inward along the chamfer normal until the edge check passes.
    for k in range(0, 41):
        lay.place['LED2'] = (round(LED2_V3[0] + 0.05 * k * 0.7071, 4), round(LED2_V3[1] - 0.05 * k * 0.7071, 4),
                             LED2_V3[2], LED2_V3[3])
        lay._cache.pop(('LED2', lay.place['LED2']), None)
        if not any(kind in ('edge', 'zone') for kind, p, q, n in lay.conflicts(only={'LED2'}) if 'LED2' in (p, q)):
            break
    d2 = math.hypot(lay.place['LED2'][0] - LED2_V3[0], lay.place['LED2'][1] - LED2_V3[1])
    why['LED2'] = '充电指示灯：背面左上倒角处、USB-C 旁（同 V3' + (f'，向内 {d2:.2f} mm 以满足板边间距）' if d2 > 1e-3 else '）')

    anchors = FIXED | KEEP | set(why)
    x, y, ang, l = lay.place['POWER']
    lay.zones.append(plug_zone('POWER', (x, y), ang))

    # Power switch: back to its R15 height if its slots now clear the lower D-pad pad.
    dp_poly = unary_union([Polygon(p).buffer(0) for lid, t, p in lay.geom('SW1')['keepouts'] if 'COMPONENT' in t])
    x0, y0, ang0, l0 = start['MASTER_SW']
    for dy in sorted([0.25 * k for k in range(-8, 9)], key=lambda d: (abs(d + 1.75), abs(d))):
        pl = (x0, round(y0 + dy, 3), ang0, l0)
        g = board.comps['MASTER_SW'].geometry(*pl)
        holes = unary_union([Polygon(p).buffer(0) for p in g['holes'] + g['slots']])
        lay.place['MASTER_SW'] = pl
        if holes.distance(dp_poly) >= CLR + lay.hole_extra and clear_of(lay, 'MASTER_SW', anchors):
            if dy:
                why['MASTER_SW'] = f'沿左边移动 {dy:+.2f} mm（十字键下移后定位槽仍避开导电胶）'
            break
    anchors |= {'MASTER_SW'}

    # 3. U1 on the rear strip right of the battery, as low as the matching chain allows, LNA_IN
    #    facing the antenna feed. Above it, in this order: the speaker plug's space, the speaker
    #    socket, the roller. The roller moves up the right edge only as far as that needs.
    feed = pad_centre(lay, 'L3', 'ANT_FEED')
    ant_top = max(p[1] for p in lh)
    blockers = anchors - RIGHT_EDGE
    best = None
    for ix in range(0, 41):
        for iy in range(0, 41):
            pl = (round(73.0 + 0.2 * ix, 3), round(6.0 + 0.2 * iy, 3), U1_ANGLE, BOTTOM)
            lay.place['U1'] = pl
            hull = lay.geom('U1')['hull']
            if min(p[1] for p in hull) < ant_top + ANT_GROW + U1_ROOM:
                continue
            pin = pad_centre(lay, 'U1', 'LNA_IN')
            cost = math.hypot(pin[0] - feed[0], pin[1] - feed[1]) + 0.5 * max(p[1] for p in hull)
            if best is not None and cost >= best[0]:
                continue
            if clear_of(lay, 'U1', blockers):
                best = (cost, pl)
    if best is None:
        sys.exit('no place for U1 near the antenna')
    lay.place['U1'] = best[1]
    pin = pad_centre(lay, 'U1', 'LNA_IN')
    why['U1'] = (f'主控移到背面右侧（电池右边的空位），LNA_IN 朝向天线；LNA_IN 至天线馈点 '
                 f'{math.hypot(pin[0] - feed[0], pin[1] - feed[1]):.1f} mm（R16 主控距天线 48.7 mm；V3 为 17.3 mm）')
    anchors |= {'U1'}
    lay._cache.clear()
    u1_poly = Polygon(lay.geom('U1')['hull'])

    # Speaker socket: same X, mating face down, plug space clear of U1.
    sx0, sy0, sang, sl = start['Speaker']
    for k in range(0, 60):
        pl = (sx0, round(sy0 + 0.1 * k, 3), sang, sl)
        lay.place['Speaker'] = pl
        zone = plug_zone('Speaker', pl[:2], sang)
        if Polygon(zone['poly']).distance(u1_poly) >= CLR and clear_of(lay, 'Speaker', blockers | {'U1'}):
            break
    else:
        sys.exit('no place for the speaker socket above U1')
    lay.zones.append(zone)
    if pl != start['Speaker']:
        why['Speaker'] = f'喇叭插座：位于主控上方，插头空间避开主控，较 R16 上移 {pl[1] - sy0:.2f} mm'
    anchors |= {'Speaker'}
    spk_poly = Polygon(lay.geom('Speaker')['hull'])

    # Roller: up the right edge until it clears the speaker socket (wheel X unchanged).
    sw3 = board.comps['SW3']
    wx, wy, wr = wheel_centre_local(sw3)
    y_r16 = start['SW3'][1]
    w0 = None
    for k in range(0, 121):
        yw = round(29.25 + 0.05 * k, 3)
        pl = place_by_local_point((wx, wy), (WHEEL_X, yw), start['SW3'][2], BOTTOM)
        lay.place['SW3'] = pl
        if w0 is None:
            w0 = pl[1]
        if clear_of(lay, 'SW3', blockers | {'U1', 'Speaker'}):
            break
    else:
        sys.exit('no place for the roller')
    if abs(lay.place['SW3'][1] - y_r16) > 1e-3:
        why['SW3'] = (f'轮心 ({WHEEL_X:.2f}, {yw:.2f})，较 R16 上移 {yw - 29.25:.2f} mm：让出背面右侧给主控、'
                      f'喇叭插座及其插头空间；外壳侧窗随之上移')
    anchors |= {'SW3'}

    # Side keys and NFC socket: keep their R16 places unless the roller now meets them.
    for des, ang in (('BOOT_KEY', start['BOOT_KEY'][2]), ('RESET_KEY', start['RESET_KEY'][2])):
        if clear_of(lay, des, anchors):
            anchors |= {des}
            continue
        for k in range(0, 160):
            y = round(start[des][1] + 0.25 * k, 2)
            lay.place[des] = (start[des][0], y, ang, TOP)
            if clear_of(lay, des, anchors):
                why[des] = f'右边缘正面，随滚轮上移 {y - start[des][1]:.2f} mm'
                break
        else:
            sys.exit(f'no place for {des}')
        anchors |= {des}
    if not clear_of(lay, 'NFC', anchors):
        x0, y0 = start['NFC'][0], start['NFC'][1]
        cands = [(x, y) for y in [round(y0 + 0.25 * k, 2) for k in range(-8, 40)] for x in (x0, x0 - 1.0, x0 - 2.0)]
        for (cx, cy) in sorted(cands, key=lambda p: math.hypot(p[0] - x0, p[1] - y0)):
            ok = False
            for ang in (start['NFC'][2], 180, 90, 270, 0):
                lay.place['NFC'] = (cx, cy, ang, BOTTOM)
                if clear_of(lay, 'NFC', anchors):
                    ok = True
                    break
            if ok:
                why['NFC'] = f'NFC 线圈插座：避让上移的滚轮，较 R16 移动 {math.hypot(cx - x0, cy - y0):.2f} mm'
                break
        else:
            sys.exit('no place for the NFC socket')
    anchors |= {'NFC'}
    lay._cache.clear()

    # 4. Matching network as a chain from LNA_IN to the antenna feed.
    pr = partners(board, start)
    for des, t in RF_CHAIN:
        tx, ty = pin[0] + t * (feed[0] - pin[0]), pin[1] + t * (feed[1] - pin[1])
        lay.place[des] = (round(tx, 4), round(ty, 4), start[des][2], BOTTOM)
        res = None
        rip = {e for e in lay.place if e not in anchors and e != des}
        for radius in (2.0, 4.0, 8.0):
            res = lay.legalise(des, radius=radius, pull=(tx, ty), pull_weight=2.0, sides=(BOTTOM, TOP), side_penalty=3.0,
                               ignore=rip)
            if res is not None:
                break
        if res is None:
            sys.exit(f'no place for {des} in the RF chain')
        why[des] = f'天线匹配链：位于 U1 LNA_IN 与天线馈点之间（链上位置 {t:.2f}）'
        anchors.add(des)
    lay._cache.clear()

    # 5. Crystal and flash next to their U1 pins; the small parts of U1, the crystal and the flash keep
    #    their place relative to their IC as in R15 (R16 had spread some), then take the nearest free
    #    spot: crystal parts first, then supply decoupling, then the rest.
    nets_of = {}
    for (d, num), net in board.pad_nets.items():
        if net and net not in GROUND:
            nets_of.setdefault(d, set()).add(net)
    ref = {d: (c.x, c.y, c.angle % 360, c.layer) for d, c in geom.Board(REF).comps.items()}
    ics = {d for d in lay.place if len(board.comps[d].fp.pads) >= 5 and d.startswith('U')}
    owner = {}
    for d in sorted(set(lay.place) - ics - anchors - FIXED):
        if d not in ref or len(board.comps[d].fp.pads) >= 5:
            continue
        x0, y0 = ref[d][0], ref[d][1]
        near = [(math.hypot(ref[q][0] - x0, ref[q][1] - y0), q) for q in ics if q in ref
                if nets_of.get(d, set()) & nets_of.get(q, set())]
        near = [t for t in near if t[0] <= CLUSTER_R]
        if near:
            owner[d] = min(near)[1]
        if nets_of.get(d, set()) & XTAL_NETS:
            owner[d] = 'U2'
    u1c = (lay.place['U1'][0], lay.place['U1'][1])
    for des, nets in (('U2', {'XTAL_P', 'XTAL_N'}), ('U4', {'SPID', 'SPICLK', 'SPIHD', 'SPIWP', 'SPIQ', 'FLASH_CS_N'})):
        px, py = pads_centre(lay, 'U1', nets)
        nx, ny = px - u1c[0], py - u1c[1]
        n = math.hypot(nx, ny) or 1.0
        reach = 2.5 if des == 'U2' else 6.5
        tx, ty = px + nx / n * reach, py + ny / n * reach
        lay.place[des] = (round(tx, 4), round(ty, 4), start[des][2], BOTTOM)
        res = None
        rip = {e for e in lay.place if e not in anchors and e != des}
        for radius in (3.0, 6.0, 10.0):
            res = lay.legalise(des, radius=radius, pull=(px, py), pull_weight=1.0, sides=(BOTTOM, TOP), ignore=rip)
            if res is not None:
                break
        if res is None:
            # no free spot of its size near U1: displace small parts (legalised again in step 8)
            n = len(board.comps[des].fp.pads)
            small = {e for e in lay.place if e not in anchors and e != des and len(board.comps[e].fp.pads) < n}
            lay.place[des] = (round(px, 4), round(py, 4), start[des][2], BOTTOM)
            for radius in (10.0, 20.0, 30.0):
                res = lay.legalise(des, radius=radius, pull=(px, py), pull_weight=1.0, sides=(BOTTOM, TOP), ignore=small)
                if res is not None:
                    break
        if res is None:
            sys.exit(f'no place for {des}')
        d_u1 = math.hypot(lay.place[des][0] - u1c[0], lay.place[des][1] - u1c[1])
        why[des] = ('40 MHz 晶振：位于 U1 的 XTAL 引脚一侧（MIC2 上方）' if des == 'U2' else
                    'SPI Flash：背面右侧已无 SOP-8 的空位，放在 U1 SPI 引脚方向上最近的正面空位（屏幕右侧）') + f'，距 U1 {d_u1:.1f} mm'
        anchors.add(des)
    lay._cache.clear()
    cluster = []

    def rank(d):
        return (0 if nets_of.get(d, set()) & XTAL_NETS else 1 if nets_of.get(d, set()) & SUPPLY_NETS else 2, d)

    for q in ('U2', 'U1', 'U4'):
        for d in sorted((e for e, o in owner.items() if o == q and e not in anchors), key=rank):
            target = rel_move(ref[d], ref[q], lay.place[q])
            lay.place[d] = target
            rip = {e for e in lay.place if e not in anchors and e not in cluster and e != d}
            res = None
            for radius in (3.0, 6.0, 10.0):
                res = lay.legalise(d, radius=radius, pull=target[:2], pull_weight=0.8, sides=(BOTTOM, TOP), ignore=rip)
                if res is not None:
                    break
            cluster.append(d)
    lay._cache.clear()

    # 7. Single LED at the upper right.
    tx, ty = LED1_TARGET
    best = None
    for ix in range(-24, 25):
        for iy in range(-24, 25):
            pl = (round(tx + 0.25 * ix, 3), round(ty + 0.25 * iy, 3), LED_ROT, TOP)
            d = math.hypot(pl[0] - tx, pl[1] - ty)
            if best is not None and d >= best[0]:
                continue
            lay.place['LED1'] = pl
            if clear_of(lay, 'LED1', anchors):
                best = (d, pl)
    lay.place['LED1'] = best[1]
    why['LED1'] = f'单颗 WS2812B：正面右上角，RESET 键与右上螺丝之间 ({best[1][0]:.2f}, {best[1][1]:.2f})'
    anchors.add('LED1')
    lay._cache.clear()

    # 8. Legalise everything else: nearest legal spot with a pull toward signal partners.
    moved = {d: True for d in cluster}
    unresolved = []
    why_rip = []
    for it in range(12):
        cs = [c for c in lay.conflicts() if c[:3] not in WAIVERS]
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
            if res is None and lay.place[d][2] % 90:
                # a diagonal part only tries diagonal angles; retry square to the board
                x, y, ang, l = lay.place[d]
                lay.place[d] = (x, y, round(ang / 90.0) * 90 % 360, l)
                for radius in (8.0, 16.0, 30.0, 45.0):
                    res = lay.legalise(d, radius=radius, pull=pull, pull_weight=0.6, sides=sides)
                    if res is not None:
                        break
                if res is None:
                    lay.place[d] = (x, y, ang, l)
            if res is None:
                n = len(board.comps[d].fp.pads)
                area = Polygon(lay.geom(d)['hull']).area
                small = {e for e in lay.place if e not in anchors and e != d and (len(board.comps[e].fp.pads) < n or (
                    len(board.comps[e].fp.pads) == n and Polygon(lay.geom(e)['hull']).area < area / 2))}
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

    # 9. Clusters of the other ICs: a small part more than 2 mm further from its IC than in R15 takes
    #    its R15 place relative to the IC again, then the nearest legal spot with a pull toward the IC.
    regrouped = []
    for q in sorted({q for q in owner.values()} - {'U1', 'U2', 'U4'}, key=lambda d: (-len(board.comps[d].fp.pads), d)):
        qx, qy = lay.place[q][0], lay.place[q][1]
        for d in sorted((e for e, o in owner.items() if o == q and e not in anchors), key=rank):
            target = rel_move(ref[d], ref[q], lay.place[q])
            x, y, ang, layer = lay.place[d]
            if math.hypot(x - qx, y - qy) <= math.hypot(ref[d][0] - ref[q][0], ref[d][1] - ref[q][1]) + 2.0:
                continue
            old = lay.place[d]
            lay.place[d] = target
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
    waived = [list(c) + [WAIVERS[c[:3]]] for c in final if c[:3] in WAIVERS]
    final = [c for c in final if c[:3] not in WAIVERS]

    items, rows = [], []
    for des in sorted(lay.place):
        x, y, ang, layer = lay.place[des]
        sx0, sy0, sa, sl = start[des]
        d = math.hypot(x - sx0, y - sy0)
        src = why.get(des) or ('cluster' if des in cluster else ('legalised' if des in moved else 'R16'))
        items.append({'des': des, 'mode': 'origin', 'x': round(x, 4), 'y': round(y, 4), 'layer': layer,
                      'rot': round(ang % 360, 4), 'src': src})
        if d > 1e-3 or abs((ang - sa) % 360) > 1e-3 or layer != sl:
            rows.append([des, f'{sx0:.3f}', f'{sy0:.3f}', f'{sa % 360:g}', 'B' if sl == BOTTOM else 'T',
                         f'{x:.3f}', f'{y:.3f}', f'{ang % 360:g}', 'B' if layer == BOTTOM else 'T', f'{d:.2f}', src])
    u = lay.place['U1']

    def dist(p, q):
        return round(math.hypot(lay.place[p][0] - lay.place[q][0], lay.place[p][1] - lay.place[q][1]), 2)

    rf_span = max(math.hypot(lay.place[d][0] - feed[0], lay.place[d][1] - feed[1]) for d, t in RF_CHAIN)
    summary = {'screen': list(SCREEN), 'dpad': list(DPAD), 'ab': list(AB), 'ss': list(SS), 'led_row_y': row_y,
               'led1': list(lay.place['LED1'][:2]), 'u1': list(u), 'u1_l3_mm': dist('U1', 'L3'),
               'lna_in_to_feed_mm': round(math.hypot(pin[0] - feed[0], pin[1] - feed[1]), 2),
               'rf_chain_max_from_feed_mm': round(rf_span, 2), 'u2_u1_mm': dist('U2', 'U1'), 'u4_u1_mm': dist('U4', 'U1'),
               'cluster': cluster, 'moved': len(moved),
               'anchors': sorted(why), 'remaining_conflicts': [list(c) for c in final], 'waived': waived,
               'unresolved': [list(x) for x in unresolved], 'ripup': why_rip, 'regrouped': regrouped}
    print(json.dumps({k: v for k, v in summary.items() if k not in ('anchors', 'cluster')}, ensure_ascii=False)[:4000])
    print('anchors', json.dumps({k: lay.place[k][:2] for k in sorted(why)}, ensure_ascii=False)[:3000], file=sys.stderr)
    tot = sum(float(r[9]) for r in rows if r[10] in ('legalised', 'cluster'))
    print(f'cluster {len(cluster)}, moved {len(moved)} (regrouped {len(regrouped)}), displacement {tot:.1f} mm, rows {len(rows)}')
    if a.dry:
        return
    with open(os.path.join(a.out, 'plan-r17.json'), 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    with open(os.path.join(a.out, 'moves-r17.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['designator', 'r16_x', 'r16_y', 'r16_rot', 'r16_side', 'x', 'y', 'rot', 'side', 'moved_mm', 'reason'])
        w.writerows(rows)
    with open(os.path.join(a.out, 'summary-r17.json'), 'w', encoding='utf-8') as f:
        json.dump(summary, f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
