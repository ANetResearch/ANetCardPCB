#!/usr/bin/env python3
"""R19 placement plan: front-first, dense, orderly layout with battery/speaker safety zones.

Owner brief (2026-12-21, after R18): the ESP32-S3 moves to the front; the battery and the speaker keep an
empty 1.0 mm safety zone and only 0402-class parts stand within 3 mm of the battery; nothing on the front over
the 3.5 mm jack (blade terminals) plus a 1.0 mm margin; V3 density with the front side first. The R18 rules stay:
each IC centred in its block, support parts in pin-ordered rows on a common pitch, shared baselines, orthogonal.

Usage: PYTHONPATH=<shapely> python3 drafts/R19/make_plan.py [--render PREFIX]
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


def mcu(t):
    """Front, right of the screen: ESP32-S3 with crystal, flash, decoupling and the chip-side RF network.

    U1 is rotated 180 deg: pin 1 (LNA_IN) sits on its right side inside the window between the two roller slots,
    the chip-side pi network leaves to the right, the crystal and the VDDA capacitors hang below the pin 53..56
    corner, the flash series resistors form a column on the left (pins 30..35), the flash sits above U1, and the
    EN/BOOT network sits above the upper slot facing the RESET and BOOT keys.
    """
    UX, UY = 71.72, 32.85
    t.at('U1', UX, UY, 180, T, 'ESP32-S3：正面屏幕右侧（与电池不在同一面）；LNA_IN（1 脚）朝右，位于滚轮两定位孔之间')
    ux0, uy0, ux1, uy1 = t.hbox('U1')
    p1 = UY - 2.6                              # pin 1 (LNA_IN) on the right side
    g = 0.30
    rf = '片端 π 匹配：1 脚右侧、两定位孔之间；其后 50 Ω 共面波导至天线馈点处的天线端匹配'
    edge_at(t, 'L5', 0, T, rf, x0=ux1 + g, cy=p1)
    t.turn_pad_to('L5', (ux1, p1))
    l5 = t.hbox('L5')
    edge_at(t, 'C15', 90, T, rf, cx=l5[0] + 0.27, y1=l5[1] - g)
    t.turn_pad_to('C15', (l5[0], p1))
    edge_at(t, 'C14', 90, T, rf, cx=l5[2] - 0.27, y1=l5[1] - g)
    t.turn_pad_to('C14', (l5[2], p1))
    r3 = 'RF_3V3（2、3 脚）：10 µF 紧贴引脚，滤波电感与 100 nF 在定位孔上方'
    c10 = edge_at(t, 'C10', 0, T, r3, x0=ux1 + g, y0=l5[3] + g)
    t.turn_pad_to('C10', (ux1, p1 + 0.6))
    # above the upper roller slot, facing RESET and BOOT
    ys = 33.86 + 0.40                          # upper slot top + hole clearance
    up = '定位孔上方：RF_3V3 滤波、EN 阻容与 BOOT 上拉，正对 RESET 与 BOOT 键'
    x0 = ux1 + g + 0.5
    strip(t, ['L2', 'C5', 'R13'], 90, T, up, y=ys, start=x0, pitch=1.15, align='b')
    up2 = '第二、三行：EN 电容、BOOT 上拉、滚轮上拉与 3V3 储能'
    strip(t, ['C21', 'R10', 'C8'], 90, T, up2, y=ys + 1.75 + g, start=x0, pitch=1.15, align='b')
    strip(t, ['R115', 'R116', 'C11'], 90, T, up2, y=ys + 2 * (1.75 + g), start=x0, pitch=1.15, align='b')
    # bottom: crystal under pins 53/54, VDDA caps beside it, CPU supply caps and crystal parts to the left
    xt = '晶振：53/54 脚正下方，距 U1 下缘 0.9 mm 留出扇出；负载电容与串联电感在其左侧'
    cr = edge_at(t, 'U2', 0, T, xt, cx=UX + 1.3, y1=uy0 - 0.65)
    vd = 'VDDA（55、56 脚）去耦：晶振右侧'
    edge_at(t, 'C6', 90, T, vd, x0=cr[2] + g, y1=uy0 - 0.65)
    t.turn_pad_to('C6', (UX + 2.2, uy0))
    cpu = 'VDD3P3_CPU（46 脚）去耦与晶振外围：晶振左侧，靠近 U1 下缘一行'
    strip(t, ['C9', 'C7', 'C1'], 90, T, cpu, y=uy0 - g, start=cr[0] - g - 0.27, pitch=-1.15, align='t',
          towards=lambda d: (UX - 1.4, uy0))
    strip(t, ['C18', 'L6', 'C17'], 90, T, xt, y=uy0 - g - 1.75 - g, start=cr[0] - g - 0.27, pitch=-0.85, align='t',
          towards=lambda d: (cr[0], (cr[1] + cr[3]) / 2))
    # left column: flash series resistors in pin order (30 HD, 31 WP, 33 CLK, 34 Q, 35 D)
    fl = 'Flash 串阻：U1 左侧一列，按 30～35 脚顺序'
    strip(t, ['R4', 'R6', 'R2', 'R5', 'R3'], 0, T, fl, x=ux0 - g, start=UY + 2.2, pitch=-0.85, axis='y', align='r',
          towards=lambda d: (ux0, UY))
    # top: VDD_SPI caps at the pin-29 corner, VDD3P3_RTC (pin 20), strap resistors
    nr = 'U1 上缘一行：VDD_SPI 去耦（29 脚一角）、启动配置电阻与 VDD3P3_RTC 去耦（20 脚）'
    strip(t, ['C3', 'C2', 'R92', 'R93', 'R94', 'C4'], 90, T, nr, y=uy1 + g, start=ux0 + 0.35, pitch=1.20, align='b',
          towards=lambda d: (t.hbox(d)[0], uy1))
    # flash above
    edge_at(t, 'U4', 0, T, 'Flash：U1 上方，VDD_SPI 去耦在其下缘', cx=UX - 1.5, y0=uy1 + g + 1.75 + g)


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
        t.at(d, 81.90, 10.90 + 0.9 * i, 0, B, mn)


def tf(t):
    """Back, between the battery's safety zone and the speaker lead: TF ESD and pull-ups as a comb on the pins."""
    why = 'TF 卡座下方：ESD 与上拉按卡座引脚一一对齐两行，位于电池安全区与喇叭引线之间（仅低矮件）'
    dx = fr.J1_DX
    # Pin 1 (DAT2) sits over the ESP32's exposed-pad via array (through the board): its pair takes the free
    # column of pin 4 (VDD), so the comb keeps one part pair per column.
    pins = {'CD': 61.75, '8': 62.85, '7': 63.95, '5': 66.15, '1': 67.25, '3': 68.35, '2': 69.45}
    esd = {'8': 'D16', '7': 'D11', '5': 'D12', '3': 'D13', '2': 'D14', '1': 'D15'}
    res = {'CD': 'R109', '8': 'R77', '7': 'R76', '5': 'R9', '3': 'R78', '2': 'R79', '1': 'R103'}
    for k, x in pins.items():
        x += dx
        if k in esd:
            t.at(esd[k], x, 34.20, 90, B, why)
            t.turn_pad_to(esd[k], (x, 38.6))
        t.at(res[k], x, 32.47, 90, B, why)
        t.turn_pad_to(res[k], (x, 38.6))


def mic1(t):
    """Back, above the lower-left microphone: supply decoupling and output filter in a 2 x 2 grid (R18)."""
    why = 'MIC1 供电去耦与输出滤波：麦克风上方 2 × 2（低矮件，位于电池安全区外）'
    for d, x, y in (('C45', 7.33, 4.52), ('R48', 8.23, 4.52), ('C41', 7.33, 6.15), ('C42', 8.23, 6.15)):
        t.at(d, x, y, 90, B, why)


def hp_amp(t):
    """Back, under the headphone jack: inputs face the battery (low 0402 only), charge pump faces the jack."""
    why = '耳机放大器：耳机插座下方；输入耦合电容（0402）朝电池一侧，电荷泵电容朝插座一侧'
    edge_at(t, 'U17', 90, B, why, cx=21.55, y0=33.60)
    u = t.hbox('U17')
    strip(t, ['C124', 'C123', 'C122', 'C121'], 90, B, why, y=u[1] - 0.27, start=20.05, pitch=1.25, align='t')
    side = '耳机放大器电源去耦：3.3 V（左下）、负压（左上），使能下拉与 3.3 V 小电容在右侧'
    c128 = edge_at(t, 'C128', 90, B, side, x1=u[0] - 0.27, y0=33.52)
    c126 = edge_at(t, 'C126', 90, B, side, x1=u[0] - 0.27, y0=c128[3] + 0.27)
    c125 = edge_at(t, 'C125', 0, B, why, x0=c126[2] + 0.27, y0=u[3] + 0.27)
    edge_at(t, 'C127', 0, B, why, x1=u[2] + 0.50, y0=u[3] + 0.27)
    edge_at(t, 'C81', 90, B, side, x0=u[2] + 0.25, y0=u[1] + 0.05)
    edge_at(t, 'R102', 90, B, side, x0=u[2] + 0.25, y1=u[3] - 0.05)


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
    UX, UY = 32.00, 7.80
    why = 'NFC：方向键与 Start/Select 之间（正面）；PN532 发射脚朝下，两路发射匹配梯形网络左右镜像'
    t.at('U13', UX, UY, 0, T, why)
    ax = UX - 0.25                              # pin 5 (TVDD) between TX1 (4) and TX2 (6)
    ys, yh, ym = 2.65, 1.18, 3.75               # series row, shunt row, supply row
    lad = 'NFC 发射匹配：串联件一行（EMC 电感、串联电容、阻尼电阻），并联电容在节点下方'
    # TX1 to the left, TX2 to the right
    l8 = edge_at(t, 'L8', 0, T, lad, x1=ax - 0.15, cy=ys)
    c101 = edge_at(t, 'C101', 0, T, lad, x1=l8[0] - 0.25, cy=ys)
    r67 = edge_at(t, 'R67', 0, T, lad, x1=c101[0] - 0.25, cy=ys)
    l9 = edge_at(t, 'L9', 0, T, lad, x0=ax + 0.15, cy=ys)
    c106 = edge_at(t, 'C106', 0, T, lad, x0=l9[2] + 0.25, cy=ys)
    r68 = edge_at(t, 'R68', 0, T, lad, x0=c106[2] + 0.25, cy=ys)
    for d, xa, xb in (('C103', l8[0], c101[2]), ('C102', c101[0], r67[2]),
                      ('C105', l9[2], c106[0]), ('C104', c106[2], r68[0])):
        t.at(d, (xa + xb) / 2, yh, 90, T, lad)
        t.turn_pad_to(d, ((xa + xb) / 2, ys))
    sup = 'NFC 电源：TVDD、AVDD 滤波电感与去耦，VMID 去耦与接收偏置，位于引脚与匹配网络之间一行'
    c110 = edge_at(t, 'C110', 0, T, sup, x1=ax - 0.60, cy=ym)
    l10 = edge_at(t, 'L10', 0, T, sup, x1=c110[0] - 0.25, cy=ym)
    edge_at(t, 'L11', 0, T, sup, x1=l10[0] - 0.25, cy=ym)
    c114 = edge_at(t, 'C114', 0, T, sup, x0=ax + 0.85, cy=ym)
    c115 = edge_at(t, 'C115', 0, T, sup, x0=c114[2] + 0.25, cy=ym)
    edge_at(t, 'R72', 0, T, sup, x0=c115[2] + 0.25, cy=ym)
    u = t.hbox('U13')
    rx = 'NFC 接收：分压电阻与耦合电容，U13 右下'
    edge_at(t, 'R69', 0, T, rx, x0=u[2] + 0.60, cy=ym + 0.85)
    edge_at(t, 'C107', 0, T, rx, x0=u[2] + 0.60, cy=ym + 1.65)
    xt = 'NFC 晶振负载电容与 SET 配置电阻：U13 右侧一列，按 OSC、SET 引脚顺序'
    strip(t, ['C112', 'C111', 'R70', 'R74', 'R73'], 0, T, xt, x=u[2] + 0.60, start=ym + 2.45, pitch=0.80, axis='y', align='l')
    edge_at(t, 'X1', 0, T, 'NFC 晶振 27.12 MHz：U13 右上角，避开 Start/Select 导电胶', x0=u[2] + 0.35,
            y0=t.hbox('R73')[3] + 0.27)
    lc = 'PN532 左侧：3.3 V 与 VREF 去耦、复位上下拉、DVDD 去耦，按引脚顺序一列'
    strip(t, ['C98', 'C97', 'R71', 'R75', 'C100'], 0, T, lc, x=u[0] - 0.30, start=UY - 3.2, pitch=0.80, axis='y', align='r')
    strip(t, ['C109', 'C113', 'NC'], 0, T, lc, x=u[0] - 0.30 - 1.43 - 0.30, start=UY - 3.2, pitch=0.80, axis='y', align='r')
    tp = 'PN532 上缘：3.3 V 去耦（23 脚）'
    strip(t, ['C108', 'C99'], 0, T, tp, y=u[3] + 0.30, start=UX + 0.60, pitch=1.60, align='b')


def keys(t):
    """Front, above the NFC block: key expander with pull-ups in pin order; status and backlight drivers above the LEDs."""
    why = '按键扩展：NFC 上方、方向键右侧；上拉电阻按引脚顺序排在上方一行'
    t.at('U16', 34.00, 16.95, 0, T, why)
    u = t.hbox('U16')
    strip(t, ['R112', 'R111', 'R100', 'R99', 'R98', 'R97'], 90, T, why, y=u[3] + 0.30,
          start=34.65 - 2.5 * 0.85, pitch=0.85, align='b')
    strip(t, ['R95', 'R96'], 0, T, why, x=u[2] + 0.30, start=u[1] + 0.45, pitch=0.85, axis='y', align='l')
    edge_at(t, 'C120', 0, T, 'U16 去耦：右侧一列末端', x0=u[2] + 0.30, y0=t.hbox('R96')[3] + 0.30)
    up = '充电状态电平转换（左）、屏幕片选上拉与背光驱动（右）：灯链上方一行，与灯链同宽'
    Y = 19.39 + 1.52
    q16 = edge_at(t, 'Q16', 0, T, up, x0=38.85, cy=Y)
    q15 = edge_at(t, 'Q15', 0, T, up, x0=q16[2] + 0.30, cy=Y)
    strip(t, ['C118', 'R91', 'R84', 'R85', 'R86', 'R87'], 90, T, up, y=Y, start=q15[2] + 0.55, pitch=0.85)
    edge_at(t, 'Q10', 0, T, up, x0=t.hbox('R87')[2] + 0.30, cy=Y)


def audio(t):
    """Front, above the screen: ADC, codec on the screen axis and speaker amplifier on one baseline (R18 islands)."""
    Y = 47.30
    why_a = '音频 ADC：屏幕上方左侧；外围件按引脚顺序排成四边等距行，与编解码器、功放同一基线'
    t.at('U12', 37.30, Y, 0, T, why_a)
    island(t, 'U12', {
        'N': {'gap': 0.40, 'rings': [['C85', 'R64', 'C88', 'C87', 'C86', 'C90', 'C93', 'C92'],
                                     ['R42', None, None, None, 'R44', 'R43', None, None]]},
        'S': {'gap': 0.40, 'rings': [['R61', 'R62', 'R11', 'R12', 'C94', 'C82', 'C83', 'R63']]},
        'E': {'rings': [['C91', 'C89', 'R66', 'R65', 'C96', 'C95'], ['R40', 'R41', None, None, None, None]]},
        'W': {'rings': [['C84', 'C80', 'C79', 'C78', 'C77', 'C76'], [None, None, None, None, 'C75', 'C74']]},
    }, why_a)
    why_c = '音频编解码器：屏幕中轴上；输出耦合与串联电阻在上方第二行，供电去耦与模拟地连接点在下方'
    t.at('U10', 47.75, Y, 0, T, why_c)
    island(t, 'U10', {
        'N': {'rings': [['C52', 'C53', 'C65', 'C54', 'C56', 'C64', 'C61', 'R58'],
                        ['C60', 'R47', 'R54', 'R55', 'R46', 'C59']]},
        'S': {'rings': [['R56', 'C66', 'C50', 'C51', 'R50']]},
        'E': {'rings': [['C69', 'C67']]},
        'W': {'rings': [['C49']]},
    }, why_c)
    why_p = '喇叭功放：屏幕上方右侧；输入在左、输出在右，信号自左向右流向喇叭插座'
    t.at('U11', 58.10, Y, 270, T, why_p)
    island(t, 'U11', {
        'W': {'rings': [['R60', 'C58', 'R57', 'R59'], [None, None, 'C48', 'C68']]},
        'E': {'gap': 0.30, 'rings': [['R52', 'C62', 'C57', 'R53']]},
        'N': {'rings': [['C63', 'R51']]},
    }, why_p)
    why_l = '音频 LDO：两颗 TF 卡座定位孔之间，输入在右、输出向左进入音频区'
    t.at('U6', 67.25 + fr.J1_DX, Y, 0, T, why_l)
    island(t, 'U6', {'W': {'rings': [['C25', 'C26']]}, 'E': {'rings': [['C27', 'C24']]}}, why_l)
    why_s = '喇叭输出滤波电容：正对背面喇叭插座两焊盘'
    t.at('C47', 80.48, 43.80, 90, T, why_s)
    t.at('C55', 81.72, 43.80, 90, T, why_s)


def led1(t):
    why = '单颗 RGB 灯：正面右上角，RESET 键与右上螺丝之间（沿用 R17 位置）；C20 靠 4 脚，R7 为 3 脚数据上拉'
    t.at('LED1', 78.50, 44.00, 180, T, why)
    t.at('C20', 76.45, 44.00, 90, T, why)
    t.at('R7', 75.55, 44.00, 90, T, why)


def io_exp(t):
    why = 'IO 扩展：正面右上角，紧邻 TF 卡座检测脚；地址与耳机检测上拉在下方'
    t.at('U3', 75.55, 49.62, 0, T, why)
    island(t, 'U3', {'S': {'shift': -2.10, 'rings': [['R8', 'R101']]}}, why)
    t.at('C19', 72.48, 52.55, 90, T, 'U3 去耦：紧靠 16 脚（电源）')
    why_q = 'VBUS 检测：两颗 TF 卡座定位孔之间，音频 LDO 上方'
    t.at('Q14', 67.25 + fr.J1_DX, 52.05, 0, T, why_q)
    t.at('R110', 69.60 + fr.J1_DX, 52.05, 90, T, why_q)


def usb(t):
    """Front: USB ESD and CC network in the pocket under the chamfer; USB-UART bridge at the left end of the top band."""
    why = 'USB ESD：正面倒角下方、USB-C 数据焊盘内侧，位于耳机插座插片区之外'
    t.at('D3', 10.30, 44.30, 0, T, why)
    cc = 'CC 下拉与 VBUS 检测滤波：ESD 下方一行（与电池采样同排）'
    pack(t, ['R20', 'R15', 'R14', 'C23'], 90, T, cc, x0=t.hbox('C30')[2] + 0.30, y=39.45)
    why_u = 'USB-UART：屏幕左上、耳机插座插片区右侧；数据线自 ESD 进入，串口与自动下载信号向上、向下引出'
    t.at('U9', 28.65, 47.30, 0, T, why_u)
    island(t, 'U9', {'N': {'rings': [['C39', 'R1', None, None, None]]},
                     'S': {'rings': [['R31', 'R32', None, None, None]]}}, why_u)


def charger(t):
    """Front, above the D-pad's left half, over the battery socket: charger with its bulk capacitors."""
    why = '充电：方向键上方左侧，正对背面电池插座；电池电容在下、VBUS 电容在上，编程电阻在左、状态上拉在右'
    t.at('U5', 9.20, 35.20, 0, T, why)
    u = t.hbox('U5')
    edge_at(t, 'C129', 0, T, why, cx=9.20, y1=u[1] - 0.25)
    edge_at(t, 'C130', 0, T, why, cx=9.20, y0=u[3] + 0.25)
    strip(t, ['R89', 'R19'], 0, T, why, x=u[0] - 0.25, start=35.65, pitch=-0.85, axis='y', align='r')
    strip(t, ['R113', 'R114'], 0, T, why, x=u[2] + 0.25, start=35.65, pitch=-0.85, axis='y', align='l')
    bs = '电池电压采样分压与滤波：VBUS 电容上方一行'
    pack(t, ['R27', 'R30', 'C30'], 90, T, bs, x0=6.05, y=39.45)


def power(t):
    """Front, between the D-pad and the jack keep-out: power path and LDO in one row on 4.45 mm; the latch steps
    down the D-pad's diagonal below it; auto-download and the USB diode sit in the strip above the D-pad."""
    X = [13.80, 18.25, 22.70, 27.25]
    YP, YL, YK = 36.90, 33.45, 29.75
    wp = '电源路径：电池/USB 切换管同排，系统 LDO 在排尾，4.45 mm 等距；栅极下拉与 3.3 V 去耦在间隙'
    wl = '电源锁存：主开关 Q1 与 A 键、B 键下拉管沿方向键右上斜边逐级排列；保持管在 LDO 上方'
    for x, d in zip(X, ['Q5', 'Q4', 'Q3', 'U7']):
        t.at(d, x, YP, 0, T, wp)
    gp = [(t.hbox(a)[2] + t.hbox(b)[0]) / 2 for a, b in (('Q5', 'Q4'), ('Q4', 'Q3'), ('Q3', 'U7'))]
    for x, d in zip(gp, ['R22', 'R24', 'C29']):
        t.at(d, x, YP, 90, T, wp)
    t.at('Q2', X[2], YL, 0, T, wl)
    t.at('Q1', X[3] - 0.20, YL, 0, T, wl)
    t.at('R107', (t.hbox('Q2')[2] + t.hbox('Q1')[0]) / 2, YL, 90, T, wl)
    t.at('Q12', X[3] - 0.20, YK, 0, T, wl)
    edge_at(t, 'Q13', 0, T, wl, cx=27.50, y0=t.hbox('U7')[3] + 0.30)
    lo = '自动下载、USB 隔离二极管、保持管下拉与 3.3 V 去耦：方向键上方一行'
    q5 = t.hbox('Q5')
    x = pack(t, ['Q8', 'D4'], 0, T, lo, x0=q5[0] + 0.15, y=q5[1] - 0.30, align='t')
    pack(t, ['R108', 'C28'], 90, T, lo, x0=x + 0.30, y=q5[1] - 0.30, align='t')
    edge_at(t, 'D1', 0, T, '3.3 V 瞬态抑制：屏幕上方、功放下方，接 3.3 V 主干', cx=57.50, y0=42.45)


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
    """R19 rules beyond overlap: within LOW_BAND of the battery only low footprints (mechanical parts excepted)."""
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
    ap.add_argument('--out', default=None, help='write plan-r19.json, moves-r19.csv and summary-r19.json here')
    a = ap.parse_args()
    board = geom.Board(fr.SRC)
    lay, t = build(board)
    for name, fn in BLOCKS:
        if a.upto == 'frame':
            break
        fn(t)
        if a.upto == name:
            break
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
    r18 = {e['des']: e for e in json.load(open(fr.R18_PLAN, encoding='utf-8'))}
    items, rows = [], []
    for des in sorted(lay.place):
        x, y, ang, layer = lay.place[des]
        src = t.why.get(des) or 'R18'
        items.append({'des': des, 'mode': 'origin', 'x': round(x, 4), 'y': round(y, 4), 'layer': layer,
                      'rot': round(ang % 360, 4), 'src': src})
        o = r18[des]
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
        'lattice_pitch_mm': 0.85,
        'placed': len(items), 'moved_from_r18': len(rows),
        'positions': {d: [round(lay.place[d][0], 3), round(lay.place[d][1], 3), lay.place[d][2], 'B' if lay.place[d][3] == BOTTOM else 'T']
                      for d in ('U1', 'U3', 'U5', 'U9', 'U10', 'U11', 'U12', 'U13', 'U15', 'U16', 'U17', 'LED1', 'LED2', 'POWER', 'Speaker', 'NFC', 'MOTOR', 'MIC1', 'MIC2', 'SW3')},
        'remaining_conflicts': final, 'waived': waived,
    }
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, 'plan-r19.json'), 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    with open(os.path.join(a.out, 'moves-r19.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['designator', 'r18_x', 'r18_y', 'r18_rot', 'r18_side', 'x', 'y', 'rot', 'side', 'moved_mm', 'reason'])
        w.writerows(rows)
    with open(os.path.join(a.out, 'summary-r19.json'), 'w', encoding='utf-8') as f:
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
        svg = plot.render(board, place, lay.zones, None, f'R19 {view}', 47.75, view, labels=lab, scale=18)
        svg = svg.replace('font-size:1.25px;font-weight:600', 'font-size:0.42px;font-weight:500')
        if grid:
            svg = svg.replace('</svg>', grid_svg(W, H, view == 'back') + '</svg>')
        with open(f'{prefix}-{view}.svg', 'w', encoding='utf-8') as f:
            f.write(svg)


if __name__ == '__main__':
    main()
