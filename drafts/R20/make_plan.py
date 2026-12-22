#!/usr/bin/env python3
"""R20 placement plan: a layout that can be routed.

R19 packed the support parts 0.35 mm from the ICs; a trial router completes only 84 % of it (V3, which was routed
by hand, reaches 99.5 % with the same rules). R20 gives every fine-pitch IC a fan-out channel of about 0.95 mm (one via
plus clearances) before the first row, spaces the rows at 0.95-1.0 mm so that a track passes between two parts,
and assigns the parts to the slots of those rows by wire length (slots.py). Orthogonal rows and shared baselines stay.

Usage: PYTHONPATH=<shapely> python3 drafts/R20/make_plan.py [--render PREFIX] [--out DIR]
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
sys.path.insert(0, HERE)
import geom  # noqa: E402
import layout  # noqa: E402
import frame as fr  # noqa: E402
import tidy  # noqa: E402
import slots as sl  # noqa: E402
from geom import TOP, BOTTOM  # noqa: E402

PARK = (-80.0, -80.0)
B, T = BOTTOM, TOP


def build(board):
    zf = json.load(open(os.path.join(HERE, 'zones.json'), encoding='utf-8'))
    zones = [dict(z) for z in fr.zones()]
    lay = layout.Layout(board, zones, 0.25,
                        edge_parts=set(zf['edge_parts']) | {'NFC', 'MOTOR', 'BOOT_KEY', 'RESET_KEY', 'Speaker', 'POWER', 'COB'},
                        flat_parts={'COB'})
    # motor body as a circle plus its lead (R15 convention)
    mfp = board.comps['MOTOR'].fp
    cxm, rm = -728.346, 157.48
    mfp.override_body = [[(cxm + rm * math.cos(2 * math.pi * k / 40), rm * math.sin(2 * math.pi * k / 40)) for k in range(40)],
                         [(cxm + rm * 0.9, -49.2), (49.2, -49.2), (49.2, 49.2), (cxm + rm * 0.9, 49.2)]] + [poly for _, _, poly in mfp.pads]
    t = tidy.Tidy(lay)
    fixed, why = fr.frame(board)
    for d in board.comps:
        lay.place[d] = (PARK[0], PARK[1], 0, TOP)
    for d, p in fixed.items():
        t.put(d, *p, why=why.get(d))
    lay._cache.clear()
    # LCD module (front) and antenna clearance (both sides)
    lcd = lay.geom('LCD1')
    silk = [p for run in lcd['silk'] for p in run]
    mx0, mx1 = min(p[0] for p in silk), max(p[0] for p in silk)
    my0, my1 = min(p[1] for p in silk), max(p[1] for p in silk)
    lay.zones.append({'name': 'LCD1 module', 'label': 'LCD 模组', 'side': TOP, 'except': ['LCD1'],
                      'poly': fr.rect(mx0, my0, mx1 - mx0, my1 - my0)})
    lh = lay.geom('L3')['hull']
    ax0, ax1 = min(p[0] for p in lh) - 0.8, max(p[0] for p in lh) + 0.8
    ay0, ay1 = min(p[1] for p in lh) - 0.8, max(p[1] for p in lh) + 0.8
    for side in (TOP, BOTTOM):
        lay.zones.append({'name': 'L3 antenna clearance', 'label': '天线净空', 'side': side,
                          'except': ['L3', 'L4', 'C12', 'D2', 'SCREW2', 'L1', 'C13', 'C14', 'C15'], 'poly': fr.rect(ax0, ay0, ax1 - ax0, ay1 - ay0)})
    return lay, t


# ----------------------------------------------------------------------------- blocks
def vcol(t, parts, x, y0, pitch, rot, side, why, up=True):
    """Parts stacked in a column, centres from (x, y0) upward (or downward)."""
    for i, d in enumerate(parts):
        t.at(d, x, y0 + (i if up else -i) * pitch, rot, side, why)


def hrow(t, parts, x0, y, pitch, rot, side, why, right=True):
    """Parts in a row, centres from (x0, y) rightward (or leftward)."""
    for i, d in enumerate(parts):
        t.at(d, x0 + (i if right else -i) * pitch, y, rot, side, why)


def island(t, ic, spec, why, side=None, pitch=0.85, gap=0.35):
    """Frame an IC with rows of two-pad parts, ordered by pin, on a uniform pitch.

    spec: {edge: {'rings': [[...], [...]], 'gap': mm, 'shift': mm, 'pitch': mm}} for edge in N, S, E, W.
    N/S rings run left to right, E/W rings run top to bottom; None leaves a lattice slot empty.
    Parts on N/S stand vertical, parts on E/W lie horizontal; inner ends of each ring are aligned.
    """
    side = t.lay.place[ic][3] if side is None else side
    x0, y0, x1, y1 = t.hbox(ic)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    for edge, e in spec.items():
        off = e.get('gap', gap)
        pt = e.get('pitch', pitch)
        sh = e.get('shift', 0.0)
        rot = 90 if edge in 'NS' else 0
        for ring in e['rings']:
            n = len(ring)
            longest = 0.0
            for i, d in enumerate(ring):
                if d is None:
                    continue
                w, h, _ = t.size_at(d, rot, side)
                ln = h if edge in 'NS' else w
                longest = max(longest, ln)
                a = (i - (n - 1) / 2) * pt
                if edge == 'N':
                    px, py = cx + sh + a, y1 + off + ln / 2
                elif edge == 'S':
                    px, py = cx + sh + a, y0 - off - ln / 2
                elif edge == 'E':
                    px, py = x1 + off + ln / 2, cy + sh - a
                else:
                    px, py = x0 - off - ln / 2, cy + sh - a
                t.at(d, px, py, rot, side, why)
                t.turn_pad_to(d, (cx, cy))
            off += longest + e.get('ring_gap', gap)



def edge_at(t, d, rot, side, why, x0=None, x1=None, y0=None, y1=None, cx=None, cy=None):
    """Place a part so that its hull edges (or centre) land on the given coordinates."""
    w, h, bb = t.size_at(d, rot, side)
    if cx is None:
        cx = x0 + w / 2 if x0 is not None else x1 - w / 2
    if cy is None:
        cy = y0 + h / 2 if y0 is not None else y1 - h / 2
    t.at(d, cx, cy, rot, side, why)
    return t.hbox(d)


def strip(t, parts, rot, side, why, x=None, y=None, start=0.0, pitch=0.85, axis='x', align='c', towards=None):
    """A straight row (axis x) or column (axis y) on a uniform pitch; `align` picks the edge shared by all parts
    across the row ('b'/'t' for rows, 'l'/'r' for columns, 'c' for centres); None leaves a slot empty."""
    out = []
    for i, d in enumerate(parts):
        if d is None:
            continue
        w, h, _ = t.size_at(d, rot, side)
        p = start + i * pitch
        if axis == 'x':
            cy = {'c': y, 'b': y + h / 2, 't': y - h / 2}[align]
            t.at(d, p, cy, rot, side, why)
        else:
            cx = {'c': x, 'l': x + w / 2, 'r': x - w / 2}[align]
            t.at(d, cx, p, rot, side, why)
        if towards:
            t.turn_pad_to(d, towards(d))
        out.append(d)
    return out


def pack(t, parts, rot, side, why, x0, y, gap=0.30, align='c'):
    """A row packed from x0 with a constant edge gap, centres on y (or edges, see strip)."""
    x = x0
    for d in parts:
        w, h, _ = t.size_at(d, rot, side)
        cy = {'c': y, 'b': y + h / 2, 't': y - h / 2}[align]
        t.at(d, x + w / 2, cy, rot, side, why)
        x += w + gap
    return x - gap


FLASH_ROT, U12_ROT, U10_ROT = (int(v) for v in os.environ.get('R20_ROT', '0,180,180').split(','))
CH = 0.95        # fan-out channel between IC pads and the first row: one 0.5 mm via plus clearances and a track


def mcu(t):
    """Front, right of the screen: ESP32-S3 turned so that the flash pins face the flash (above) and LNA_IN faces the
    antenna (below); the 50 ohm line runs straight down the front between the A and B contacts."""
    UX, UY = 71.72, 32.85
    t.at('U1', UX, UY, 90, T, 'ESP32-S3：正面屏幕右侧；Flash 引脚朝上正对 Flash，LNA_IN（1 脚）朝下正对天线')
    ux0, uy0, ux1, uy1 = t.hbox('U1')
    g = 0.30
    px = [p for p in t.pads('U1') if p[0] == '1'][0][2]
    rf = '片端 π 匹配：1 脚正下方；其后 50 Ω 微带线在正面 A、B 触点之间直下天线'
    l5 = edge_at(t, 'L5', 90, T, rf, cx=px, y1=uy0 - g)
    t.turn_pad_to('L5', (px, uy0))
    for d, y in (('C15', l5[3] - 0.27), ('C14', l5[1] + 0.27)):
        edge_at(t, d, 0, T, rf, x1=l5[0] - g, cy=y)
        t.turn_pad_to(d, (px, y))
    edge_at(t, 'C10', 90, T, 'RF_3V3（2、3 脚）：10 µF 紧贴引脚', x0=l5[2] + 0.45, y1=uy0 - g)
    t.turn_pad_to('C10', (px + 0.6, uy0))
    edge_at(t, 'U4', FLASH_ROT, T, 'Flash：U1 正上方，与 U1 之间留一行串阻和两条扇出通道', cx=70.60, y0=uy1 + CH + 1.43 + 0.70)
    edge_at(t, 'U2', 0, T, '晶振：U1 左下角 53/54 脚下方', x0=66.50, y1=t.hbox('C14')[1] - 0.48)
    why = 'U1 外围：距引脚 0.95 mm 的扇出通道之外成行，槽位按连线最短分配'
    for d, y, q in (('C6', 32.60, 30.0), ('C9', 36.00, 34.4)):
        t.at(d, 66.75, y, 90, T, 'U1 左侧去耦：VDDA（55、56 脚）与 VDD3P3_CPU（46 脚），紧邻引脚')
        t.turn_pad_to(d, (ux0, q))
    xt = '晶振串联电感与负载电容：全部位于射频线左侧，晶振走线不跨越射频线'
    print('xtal', sl.assign(t, [(['L6', 'C17', 'C18'], [(66.75, 30.55, 90), (70.75, 25.45, 90), (67.25, 23.50, 0), (68.50, 23.85, 0)])], T,
                            weights={'XIN_P': 3, 'XTAL_P': 3, 'XTAL_N': 3}, why=xt))
    parts = ['C7', 'C1', 'R93', 'R94', 'R2', 'R3', 'R4', 'R5', 'R6', 'C2', 'C3', 'C4', 'R92',
             'L2', 'C5', 'R13', 'C21', 'R10', 'C8', 'R115', 'R116', 'C11']
    yn, ys = uy1 + CH + 0.72, uy0 - CH - 0.72
    slots = (sl.row(yn, 66.60, 10, 1.05) + sl.row(ys, 72.00, 4, 1.10)
             + [(x, y, 90) for y in (35.10, 37.05) for x in (76.40, 77.45, 78.50)]
             + [(x, y, 0) for x in (76.95, 78.70) for y in (28.75, 29.75, 30.75)])
    anchors = {'C7': ('U1', '46'), 'C1': ('U1', '46'), 'C4': ('U1', '20'), 'C8': ('U1', '20')}
    print('mcu', sl.assign(t, [(parts, slots)], T, anchors,
                           {'XIN_P': 3, 'XTAL_P': 3, 'XTAL_N': 3, 'VDD_SPI': 2, 'RF_3V3': 2}, why=why))


def rf_ant(t):
    """Back, at the antenna feed: antenna-side pi network and feed ESD (R18 positions)."""
    why = '天线端 π 匹配与馈点 ESD：背面天线馈点旁（同 R18）；经 50 Ω 传输线接正面片端匹配'
    t.at('C16', 75.39, 5.32, 0, B, why)
    t.turn_pad_to('C16', (76.6, 5.3))
    t.at('L4', 74.39, 3.69, 90, B, why)
    t.turn_pad_to('L4', (74.9, 5.3))
    for d, x in (('C13', 75.30), ('L1', 73.60)):
        t.at(d, x, 4.13, 90, B, why)
        t.turn_pad_to(d, (t.hbox(d)[0] + 0.27, 6.0))
    t.at('C12', 74.39, 2.35, 0, B, why)
    t.at('D2', 74.39, 1.25, 0, B, why)


def mic2(t):
    """Back, right edge: the second microphone with its network in one column."""
    t.at('MIC2', 84.175, 11.93, 0, B, '右下麦克风：右缘（R18 位置）')
    mn = 'MIC2 供电去耦、偏置与输出滤波：麦克风左侧一列'
    for i, d in enumerate(['C46', 'R49', 'R45', 'C43', 'C44']):
        t.at(d, 81.90, 8.55 + 0.95 * i, 0, B, mn)


def tf(t):
    """Back, between the battery's safety zone and the speaker lead: TF ESD and pull-ups as a comb on the pins."""
    why = 'TF 卡座下方：ESD 与上拉按卡座引脚顺序成两行，整组位于主控左缘以外，不占主控下方的走线层（仅低矮件）'
    order = ['CD', '8', '7', '5', '3', '2', '1']
    esd = {'8': 'D16', '7': 'D11', '5': 'D12', '3': 'D13', '2': 'D14', '1': 'D15'}
    res = {'CD': 'R109', '8': 'R77', '7': 'R76', '5': 'R9', '3': 'R78', '2': 'R79', '1': 'R103'}
    for i, k in enumerate(order):
        x = 60.75 + 1.00 * i
        if k in esd:
            t.at(esd[k], x, 34.30, 90, B, why)
            t.turn_pad_to(esd[k], (x, 38.6))
        t.at(res[k], x, 32.47, 90, B, why)
        t.turn_pad_to(res[k], (x, 38.6))


def mic1(t):
    """Back, above the lower-left microphone: supply decoupling and output filter in a 2 x 2 grid (R18)."""
    why = 'MIC1 供电去耦与输出滤波：麦克风上方 2 × 2（低矮件，位于电池安全区外）'
    for d, x, y in (('C45', 7.33, 4.52), ('R48', 8.23, 4.52), ('C41', 7.33, 6.15), ('C42', 8.23, 6.15)):
        t.at(d, x, y, 90, B, why)


def hp_amp(t):
    """Back, under the headphone jack: inputs face the battery (0402 only), bulk capacitors stand in two side columns."""
    why = '耳机放大器：耳机插座下方；四周留扇出通道，输入耦合电容（0402）朝电池一侧'
    edge_at(t, 'U17', 90, B, why, cx=20.75, y0=34.02)
    u = t.hbox('U17')
    lo = '耳机放大器输入耦合、小电容与使能下拉：朝电池一侧一行（0402 级）'
    pack(t, ['C124', 'C123', 'C122', 'C121', 'C81', 'R102'], 90, B, lo, x0=17.25, y=33.32, gap=0.27, align='t')
    side = '耳机放大器电荷泵与电源电容：左右两列，与引脚之间留扇出通道'
    c128 = edge_at(t, 'C128', 90, B, side, x1=u[0] - 0.72, y0=33.60)
    edge_at(t, 'C126', 90, B, side, x1=u[0] - 0.72, y0=c128[3] + 0.27)
    c127 = edge_at(t, 'C127', 90, B, side, x1=24.25, y0=33.75)
    edge_at(t, 'C125', 90, B, side, x1=24.25, y0=c127[3] + 0.27)


def motor_drv(t):
    """Back, between the power switch and SCREW4: motor switch, flyback diode, snubber and decoupling (R18)."""
    why = '马达驱动：拨杆上方、马达焊盘旁'
    t.at('U14', 3.30, 36.65, 0, B, why)
    t.at('Q9', 6.55, 34.55, 0, B, why)
    for i, d in enumerate(['R81', 'R82', 'R83', 'R80']):
        t.at(d, 1.05 + 0.85 * i, 34.30, 90, B, why)
    for i, d in enumerate(['C116', 'C117']):
        t.at(d, 6.20 + 0.85 * i, 32.35, 90, B, why)


def misc(t):
    why = '充电指示灯串联电阻：背面左上倒角处 LED2 旁（同 R18）'
    t.at('R18', 12.40, 51.40, 90, B, why)


def led_row(t):
    """Front, under the screen: one capacitor under each LED, key-logic resistors in the gaps (2.0 mm pitch)."""
    why = '灯链去耦：每颗灯正下方一颗；间隙放 A/B 按键电平电阻，2.0 mm 等距一行'
    seq = ['C38', 'R29', 'C37', 'R26', 'C36', 'R25', 'C35', 'R28', 'C34']
    for i, d in enumerate(seq):
        t.at(d, 39.75 + 2.0 * i, 16.25, 0, T, why)
    w2 = 'IMU 位于屏幕中轴；两侧为 A/B 按键电平转换管，左右对称'
    t.at('U15', 47.75, 14.10, 0, T, w2)
    t.at('C119', 45.35, 14.10, 90, T, w2)
    t.at('R90', 50.15, 14.10, 90, T, w2)
    t.at('Q7', 41.90, 14.10, 0, T, w2)
    t.at('Q6', 53.60, 14.10, 0, T, w2)


def nfc(t):
    """Front, between the D-pad and Start/Select: PN532 with transmit pins down; mirrored ladders below it."""
    UX, UY = 32.40, 8.10
    why = 'NFC：方向键与 Start/Select 之间（正面）；PN532 发射脚朝下，两路发射匹配梯形网络左右镜像'
    t.at('U13', UX, UY, 0, T, why)
    ax = UX - 0.25                              # pin 5 (TVDD) between TX1 (4) and TX2 (6)
    ys, yh, ym = 2.60, 1.13, 3.72               # series row, shunt row, supply row (0.7 mm channel to the pins)
    lad = 'NFC 发射匹配：串联件一行（EMC 电感、串联电容、阻尼电阻），并联电容在节点下方'
    l8 = edge_at(t, 'L8', 0, T, lad, x1=ax - 0.25, cy=ys)
    c101 = edge_at(t, 'C101', 0, T, lad, x1=l8[0] - 0.30, cy=ys)
    r67 = edge_at(t, 'R67', 0, T, lad, x1=c101[0] - 0.30, cy=ys)
    l9 = edge_at(t, 'L9', 0, T, lad, x0=ax + 0.25, cy=ys)
    c106 = edge_at(t, 'C106', 0, T, lad, x0=l9[2] + 0.30, cy=ys)
    r68 = edge_at(t, 'R68', 0, T, lad, x0=c106[2] + 0.30, cy=ys)
    for d, xa, xb in (('C103', l8[0], c101[2]), ('C102', c101[0], r67[2]),
                      ('C105', l9[2], c106[0]), ('C104', c106[2], r68[0])):
        t.at(d, (xa + xb) / 2, yh, 90, T, lad)
        t.turn_pad_to(d, ((xa + xb) / 2, ys))
    sup = 'NFC 电源：TVDD、AVDD 滤波电感与去耦，VMID 去耦与接收偏置，引脚与匹配网络之间一行'
    c110 = edge_at(t, 'C110', 0, T, sup, x1=ax - 0.95, cy=ym)
    l10 = edge_at(t, 'L10', 0, T, sup, x1=c110[0] - 0.40, cy=ym)
    edge_at(t, 'L11', 0, T, sup, x1=l10[0] - 0.40, cy=ym)
    c114 = edge_at(t, 'C114', 0, T, sup, x0=ax + 1.00, cy=ym)
    c115 = edge_at(t, 'C115', 0, T, sup, x0=c114[2] + 0.40, cy=ym)
    u = t.hbox('U13')
    edge_at(t, 'X1', 0, T, 'NFC 晶振 27.12 MHz：U13 右上角', x0=u[2] + 0.15, y0=12.45)
    side = 'PN532 左右两侧：距引脚留扇出通道的整列，槽位按连线最短分配'
    west = ['C98', 'C97', 'R71', 'R75', 'C100', 'C109', 'C113', 'C108']
    east = ['C112', 'C111', 'R70', 'R74', 'R73', 'R69', 'C107', 'NC', 'R72']
    print('nfc', sl.assign(t, [
        (west, sl.col(u[0] - CH - 0.72, 4.85, 4) + sl.col(u[0] - CH - 0.72 - 1.85, 4.85, 2) + sl.col(24.00, 1.05, 4)),
        (east, sl.col(u[2] + 0.70 + 0.72, 4.75, 8, 0.93) + [(c115[2] + 0.40 + 0.72, ym, 0)])], T,
        {'C98': ('U13', '40'), 'C108': ('U13', '40')}, {'OSCIN': 2, 'OSCOUT': 2, 'RX': 2}, why=side))


def keys(t):
    """Front, above the NFC block: key expander with pull-ups; status and backlight drivers above the LEDs, moved right."""
    why = '按键扩展：NFC 上方、方向键右侧；上拉电阻在上方一行与右侧一列，留扇出通道'
    t.at('U16', 33.10, 16.40, 0, T, why)
    u = t.hbox('U16')
    print('keys', sl.assign(t, [
        (['R112', 'R111', 'R100', 'R99', 'R98', 'R97'], sl.row(u[3] + 0.70 + 0.63, 33.10 - 2.375, 6)),
        (['R95', 'R96', 'C120', 'C99'], sl.col(u[2] + 0.75 + 0.72, 16.00, 4, 1.15))], T,
        {'C120': ('U16', '16'), 'C99': ('U13', '23')}, why=why))
    up = '充电状态电平转换、屏幕片选上拉与背光驱动：灯链上方一行，右移以给按键扩展让出通道'
    Y = 19.39 + 1.52
    q16 = edge_at(t, 'Q16', 0, T, up, x0=40.60, cy=Y)
    q15 = edge_at(t, 'Q15', 0, T, up, x0=q16[2] + 0.60, cy=Y)
    edge_at(t, 'Q10', 0, T, up, x0=q15[2] + 0.95 + 5 * 1.05 + 0.90, cy=Y)
    print('bl', sl.assign(t, [(['C118', 'R91', 'R84', 'R85', 'R86', 'R87'], sl.row(Y, q15[2] + 0.95, 6, 1.05))], T, why=up))


def audio(t):
    """Front, above the screen: ADC, codec on the screen axis and speaker amplifier on one baseline."""
    Y = 47.90
    t.at('U12', 36.75, Y, U12_ROT, T, '音频 ADC：屏幕上方左侧，与编解码器、功放同一基线')
    t.at('U10', 47.75, Y, U10_ROT, T, '音频编解码器：屏幕中轴上')
    t.at('U11', 58.40, Y, 270, T, '喇叭功放：屏幕上方右侧；输入在左、输出在右，信号自左向右流向喇叭插座')
    why_l = '音频 LDO：两颗 TF 卡座定位孔之间，输入在右、输出向左进入音频区'
    t.at('U6', 67.25 + fr.J1_DX, 47.30, 0, T, why_l)
    edge_at(t, 'D1', 0, T, '3.3 V 瞬态抑制：屏幕上方、功放下方，接 3.3 V 主干', cx=57.50, y0=42.35)
    why_s = '喇叭输出滤波电容：正对背面喇叭插座两焊盘'
    t.at('C47', 80.48, 43.80, 90, T, why_s)
    t.at('C55', 81.72, 43.80, 90, T, why_s)
    strip(t, ['C25', 'C26'], 0, T, why_l, x=64.40, start=46.75, pitch=1.1, axis='y')
    strip(t, ['C27', 'C24'], 0, T, why_l, x=70.75, start=46.30, pitch=1.1, axis='y')
    adc = (['C%d' % i for i in range(74, 97) if i != 81] + ['R40', 'R41', 'R42', 'R43', 'R44', 'R61', 'R62', 'R63', 'R64', 'R65', 'R66', 'R11', 'R12'])
    codec = ['C49', 'C50', 'C51', 'C52', 'C53', 'C54', 'C56', 'C59', 'C60', 'C61', 'C64', 'C65', 'C66', 'C67', 'C69',
             'R46', 'R47', 'R50', 'R54', 'R55', 'R56', 'R58']
    amp = ['R60', 'C58', 'R57', 'R59', 'C48', 'C68', 'R52', 'C62', 'C57', 'R53', 'C63', 'R51']
    a, c, p = t.hbox('U12'), t.hbox('U10'), t.hbox('U11')
    ya = 42.72
    sa = (sl.row(a[3] + CH + 0.72, 36.75 - 1.9, 5) + sl.row(a[1] - CH - 0.72, 36.75 - 2.375, 6)
          + sl.col(a[0] - CH - 0.72, ya, 12) + sl.col(a[2] + CH + 0.72, ya, 12))
    sc = (sl.row(c[3] + CH + 0.72, 47.75 - 1.9, 5) + sl.row(c[1] - CH - 0.72, 47.75 - 1.9, 5)
          + sl.col(c[0] - CH - 0.72, Y - 2.5, 6, 1.0) + sl.col(c[2] + CH + 0.72, Y - 2.5, 6, 1.0))
    sp = sl.col(p[0] - 0.60 - 0.72, Y - 2.0, 5, 1.0) + sl.col(p[2] + 0.60 + 0.72, Y - 2.6, 3, 1.0) + sl.row(p[3] + CH + 0.72, 58.4 - 1.5, 4, 1.0)
    why = {d: 'ADC 外围：距引脚 0.95 mm 扇出通道之外的行列，槽位按连线最短分配' for d in adc}
    why.update({d: '编解码器外围：距引脚 0.95 mm 扇出通道之外的行列，槽位按连线最短分配' for d in codec})
    why.update({d: '功放外围：输入侧与输出侧各一列，电源去耦在上方，槽位按连线最短分配' for d in amp})
    print('audio', sl.assign(t, [(adc, sa), (codec, sc), (amp, sp)], T, {}, why=why))


def led1(t):
    why = '单颗 RGB 灯：正面右上角，RESET 键与右上螺丝之间（沿用 R17 位置）；C20 靠 4 脚，R7 为 3 脚数据上拉'
    t.at('LED1', 78.50, 44.00, 180, T, why)
    t.at('C20', 76.45, 44.00, 90, T, why)
    t.at('R7', 75.55, 44.00, 90, T, why)


def io_exp(t):
    why = 'IO 扩展：正面右上角，紧邻 TF 卡座检测脚'
    t.at('U3', 75.55, 49.62, 0, T, why)
    t.at('C19', 71.75, 52.80, 0, T, 'U3 去耦：左侧，靠近 16 脚（电源）')
    t.at('R101', 71.75, 51.88, 0, T, '耳机检测上拉：U3 左侧一列')
    t.at('R8', 71.75, 50.96, 0, T, '地址上拉：U3 左侧一列')
    why_q = 'VBUS 检测：两颗 TF 卡座定位孔之间，音频 LDO 上方'
    t.at('Q14', 66.40 + fr.J1_DX, 52.05, 0, T, why_q)
    t.at('R110', 69.20 + fr.J1_DX, 52.05, 90, T, why_q)


def usb(t):
    """Front: USB ESD and CC network in the pocket under the chamfer; USB-UART bridge at the left end of the top band."""
    why = 'USB ESD：正面倒角下方、USB-C 数据焊盘内侧，位于耳机插座插片区之外'
    t.at('D3', 10.30, 44.30, 0, T, why)
    cc = 'CC 下拉与 VBUS 检测滤波：ESD 下方一行（与电池采样同排）'
    pack(t, ['R20', 'R15', 'R14', 'C23'], 90, T, cc, x0=t.hbox('C30')[2] + 0.30, y=39.68)
    why_u = 'USB-UART：屏幕左上、耳机插座插片区右侧；数据线自 ESD 进入，串口与自动下载信号向上、向下引出'
    t.at('U9', 28.65, 47.95, 0, T, why_u)
    island(t, 'U9', {'N': {'gap': 0.60, 'pitch': 1.0, 'rings': [['C39', 'R1', None, None, None]]},
                     'S': {'gap': 0.60, 'pitch': 1.0, 'rings': [['R31', 'R32', None, None, None]]}}, why_u)


def charger(t):
    """Front, above the D-pad's left half, over the battery socket: charger with its bulk capacitors."""
    why = '充电：方向键上方左侧，正对背面电池插座；电池电容在下、VBUS 电容在上，编程电阻在左、状态上拉在右'
    t.at('U5', 9.05, 35.45, 0, T, why)
    u = t.hbox('U5')
    edge_at(t, 'C129', 0, T, why, cx=9.05, y1=u[1] - 0.45)
    edge_at(t, 'C130', 0, T, why, cx=9.05, y0=u[3] + 0.30)
    strip(t, ['R89', 'R19'], 0, T, why, x=u[0] - 0.78, start=35.95, pitch=-1.0, axis='y', align='r')
    strip(t, ['R113', 'R114'], 0, T, why, x=u[2] + 0.55, start=35.95, pitch=-1.0, axis='y', align='l')
    bs = '电池电压采样分压与滤波：VBUS 电容上方一行'
    pack(t, ['R27', 'R30', 'C30'], 90, T, bs, x0=6.05, y=39.68)


def power(t):
    """Front, between the D-pad and the jack keep-out: power path and LDO in one row on 4.45 mm; the latch steps
    down the D-pad's diagonal below it; auto-download and the USB diode sit in the strip above the D-pad."""
    X = [13.80, 18.25, 22.70, 27.25]
    YP, YL, YK = 36.90, 33.45, 29.75
    wp = '电源路径：电池/USB 切换管同排，系统 LDO 在排尾，4.45 mm 等距；栅极电阻在下一行，管间留走线通道'
    wl = '电源锁存：主开关 Q1 与 A 键、B 键下拉管沿方向键右上斜边逐级排列；保持管在 LDO 上方'
    for x, d in zip(X, ['Q5', 'Q4', 'Q3', 'U7']):
        t.at(d, x, YP, 0, T, wp)
    t.at('C29', (t.hbox('Q3')[2] + t.hbox('U7')[0]) / 2, YP, 90, T, wp)
    t.at('Q2', X[2], YL, 0, T, wl)
    t.at('Q1', X[3] - 0.20, YL, 0, T, wl)
    t.at('R107', (t.hbox('Q2')[2] + t.hbox('Q1')[0]) / 2, YL, 90, T, wl)
    t.at('Q12', X[3] - 0.20, YK, 0, T, wl)
    edge_at(t, 'Q13', 0, T, wl, cx=27.50, y0=t.hbox('U7')[3] + 0.27)
    lo = '自动下载、USB 隔离二极管、保持管下拉与 3.3 V 去耦：方向键上方一行'
    q5 = t.hbox('Q5')
    x = pack(t, ['Q8', 'D4'], 0, T, lo, x0=q5[0] + 0.15, y=q5[1] - 0.30, align='t')
    pack(t, ['R22', 'R24'], 90, T, wp, x0=x + 0.30, y=q5[1] - 0.30, gap=0.40, align='t')
    strip(t, ['R108', 'C28'], 90, T, lo, y=(t.hbox('R31')[1] + t.hbox('R31')[3]) / 2, start=29.70, pitch=1.0)


def cob(t):
    why = 'COB 灯驱动：左侧螺丝下方，背面即 COB 焊盘方向（同 R18）'
    t.at('R106', 3.35, 36.10, 0, T, why)
    t.at('Q11', 2.45, 33.15, 0, T, why)
    t.at('R104', 4.80, 33.55, 90, T, why)
    t.at('R105', 5.65, 33.55, 90, T, why)


# BLOCKS_MORE

WAIVERS = {('keepout', 'SW1', 'SCREW3'): 'SCREW3 外形为圆（螺帽半径 2.67 mm），十字键导电胶距螺帽 0.52 mm；'
                                        '编辑器按方形包围盒检查，包围盒一角落入导电胶禁布区（同 R17）'}


MECHANICAL = {'MOTOR', 'MIC1', 'MIC2', 'POWER', 'NFC', 'MASTER_SW', 'J1', 'J2', 'USB1', 'SW3', 'Speaker', 'COB',
              'SCREW1', 'SCREW2', 'SCREW3', 'SCREW4', 'L3'}


def back_report(lay, t, parked=()):
    """Back-side parts by distance to the battery outline (nearest first)."""
    rows = []
    for d, (x, y, a, l) in lay.place.items():
        if d in parked or l != BOTTOM:
            continue
        rows.append((round(fr.battery_distance(t.hbox(d)), 3), d, lay.b.comps[d].fp.title))
    return sorted(rows)


def extra_checks(lay, t, parked=()):
    """R19/R20 rules beyond overlap: within LOW_BAND of the battery only low footprints (mechanical parts excepted)."""
    out = []
    for dist, d, fp in back_report(lay, t, parked):
        if dist < fr.LOW_BAND and d not in MECHANICAL and fp not in fr.LOW_PARTS:
            out.append(('low band', d, dist, fp))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--render', default=None)
    ap.add_argument('--labels', action='store_true')
    ap.add_argument('--upto', default='all', help='stop after this block (frame, mcu, ...)')
    ap.add_argument('--out', default=None, help='write plan-r20.json, moves-r20.csv and summary-r20.json here')
    a = ap.parse_args()
    board = geom.Board(fr.SRC)
    lay, t = build(board)
    t.count = {}
    for name, fn in BLOCKS:
        if a.upto == 'frame':
            break
        before = dict(lay.place)
        fn(t)
        for d in lay.place:
            t.count[d] = t.count.get(d, 0) + (lay.place[d] != before[d])
        if a.upto == name:
            break
    twice = [d for d, n in t.count.items() if n > 1]
    if twice:
        sys.exit(f'parts placed by two blocks: {twice}')
    lay._cache.clear()
    parked = {d for d, p in lay.place.items() if p[0] == PARK[0]}
    conf = [c for c in lay.conflicts() if not ({c[1], c[2]} & parked)]
    print('placed', len(board.comps) - len(parked), 'parked', len(parked))
    for c in conf:
        print('  conflict', c)
    checks = extra_checks(lay, t, parked)
    for c in checks:
        print('  check', c)
    if a.render:
        render(board, lay, a.render, parked, labels=a.labels)
    if not a.out:
        return
    if parked:
        sys.exit(f'unplaced parts: {sorted(parked)}')
    r19 = {e['des']: e for e in json.load(open(fr.R19_PLAN, encoding='utf-8'))}
    items, rows = [], []
    for des in sorted(lay.place):
        x, y, ang, layer = lay.place[des]
        src = t.why.get(des) or 'R19'
        items.append({'des': des, 'mode': 'origin', 'x': round(x, 4), 'y': round(y, 4), 'layer': layer,
                      'rot': round(ang % 360, 4), 'src': src})
        o = r19[des]
        d = math.hypot(x - o['x'], y - o['y'])
        if d > 1e-3 or abs((ang - o['rot']) % 360) > 1e-3 or layer != o['layer']:
            rows.append([des, f"{o['x']:.3f}", f"{o['y']:.3f}", f"{o['rot'] % 360:g}", 'B' if o['layer'] == BOTTOM else 'T',
                         f'{x:.3f}', f'{y:.3f}', f'{ang % 360:g}', 'B' if layer == BOTTOM else 'T', f'{d:.2f}', src])
    waived = [list(c) + [WAIVERS[c[:3]]] for c in conf if c[:3] in WAIVERS]
    final = [list(c) for c in conf if c[:3] not in WAIVERS] + [list(c) for c in checks]
    sides = {'front': sum(1 for p in lay.place.values() if p[3] == TOP), 'back': sum(1 for p in lay.place.values() if p[3] == BOTTOM)}
    back = back_report(lay, t)
    near = [r for r in back if r[0] < fr.LOW_BAND]
    j2 = [z for z in lay.zones if z['name'] == 'J2 front keep-out'][0]
    l5 = t.hbox('L5')
    c16 = t.hbox('C16')
    rf_len = abs(l5[2] - c16[2]) + abs((l5[1] + l5[3]) / 2 - (c16[1] + c16[3]) / 2)
    bx, by, bw, bh = fr.BATTERY
    summary = {
        'battery': {'rect': [bx, by, bw, bh], 'plug': 'POWER', 'lead': '电池左端（背视右侧）引线向上插入 2P 插座'},
        'speaker': {'rect': list(fr.SPEAKER), 'plug': 'Speaker',
                    'lead': '喇叭 +X 端、距下沿 3 mm 的 2 mm 引线水平引出，沿 J1 下方进入右上 2P 插座'},
        'safety_zone_mm': fr.SAFE, 'low_band_mm': fr.LOW_BAND, 'low_parts': list(fr.LOW_PARTS),
        'speaker_side_gap_mm': fr.SPK_SIDE, 'j1_shift_mm': fr.J1_DX,
        'j2_front_keepout': {'margin_mm': fr.J2_MARGIN, 'poly': [list(p) for p in j2['poly']], 'except': j2.get('except', [])},
        'sides': sides,
        'back_within_low_band': [[d, dist, fp] for dist, d, fp in near],
        'back_nearest_ic': next(([d, dist, fp] for dist, d, fp in back if d not in MECHANICAL and fp not in fr.LOW_PARTS), None),
        'rf_feed_line_estimate_mm': round(rf_len, 1),
        'blocks': [name for name, _ in BLOCKS],
        'fanout_channel_mm': CH, 'lattice_pitch_mm': 0.95, 'nfc_socket_to_battery_mm': round(fr.battery_distance(t.hbox('NFC')), 2),
        'placed': len(items), 'moved_from_r19': len(rows),
        'positions': {d: [round(lay.place[d][0], 3), round(lay.place[d][1], 3), lay.place[d][2], 'B' if lay.place[d][3] == BOTTOM else 'T']
                      for d in ('U1', 'U3', 'U5', 'U9', 'U10', 'U11', 'U12', 'U13', 'U15', 'U16', 'U17', 'LED1', 'LED2', 'POWER', 'Speaker', 'NFC', 'MOTOR', 'MIC1', 'MIC2', 'SW3')},
        'remaining_conflicts': final, 'waived': waived,
    }
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, 'plan-r20.json'), 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    with open(os.path.join(a.out, 'moves-r20.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['designator', 'r19_x', 'r19_y', 'r19_rot', 'r19_side', 'x', 'y', 'rot', 'side', 'moved_mm', 'reason'])
        w.writerows(rows)
    with open(os.path.join(a.out, 'summary-r20.json'), 'w', encoding='utf-8') as f:
        json.dump(summary, f, ensure_ascii=False, indent=1)
    print('wrote', len(items), 'placements,', len(rows), 'moves; conflicts', len(final), 'waived', len(waived))


BLOCKS = [('mcu', mcu), ('rf_ant', rf_ant), ('mic2', mic2), ('tf', tf), ('mic1', mic1), ('hp', hp_amp),
          ('motor', motor_drv), ('misc', misc), ('led', led_row), ('nfc', nfc), ('keys', keys), ('audio', audio),
          ('led1', led1), ('io', io_exp), ('charger', charger), ('usb', usb), ('power', power), ('cob', cob)]


def grid_svg(W, H, back):
    """Millimetre grid overlay (labels every 5 mm) for design renders."""
    out = ['<g id="grid" stroke="#7fb4ff" fill="#7fb4ff">']
    for i in range(0, int(W) + 1):
        X = (W - i) if back else i
        w = 0.06 if i % 5 == 0 else 0.02
        out.append(f'<line x1="{X}" y1="0" x2="{X}" y2="{H}" stroke-width="{w}" opacity=".35"/>')
        if i % 5 == 0:
            out.append(f'<text x="{X}" y="{H + 1.6}" font-size="1.0" text-anchor="middle" stroke="none" opacity=".8">{i}</text>')
    for j in range(0, int(H) + 1):
        Y = H - j
        w = 0.06 if j % 5 == 0 else 0.02
        out.append(f'<line x1="0" y1="{Y}" x2="{W}" y2="{Y}" stroke-width="{w}" opacity=".35"/>')
        if j % 5 == 0:
            out.append(f'<text x="-0.6" y="{Y + 0.35}" font-size="1.0" text-anchor="end" stroke="none" opacity=".8">{j}</text>')
    out.append('</g>')
    return ''.join(out)


def render(board, lay, prefix, parked=(), grid=True, labels=False):
    import plot
    x0, y0, W, H = board.bounds()
    place = dict(lay.place)
    for view in ('front', 'back'):
        lab = {d: d for d in place if d not in parked} if labels else None
        svg = plot.render(board, place, lay.zones, None, f'R20 {view}', 47.75, view, labels=lab, scale=18)
        svg = svg.replace('font-size:1.25px;font-weight:600', 'font-size:0.42px;font-weight:500')
        if grid:
            svg = svg.replace('</svg>', grid_svg(W, H, view == 'back') + '</svg>')
        with open(f'{prefix}-{view}.svg', 'w', encoding='utf-8') as f:
            f.write(svg)


if __name__ == '__main__':
    main()
