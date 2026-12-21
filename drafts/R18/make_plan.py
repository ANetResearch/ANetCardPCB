#!/usr/bin/env python3
"""R18 placement plan: a composed, orderly layout on both sides.

Owner brief (2026-12-21, after R17): the placement should look deliberate. Support parts sit in
straight rows on a common lattice, blocks share baselines and gutters, and the board itself should
read as a finished object (black solder mask, ENIG). Electrical rules come first: decoupling next to
its pins, crystal next to its pins, the RF chain short and in line, ESD next to the connector.
Mechanical update: battery 62 x 30 with its lead rising from the left end (board frame) into a 2-pin
socket; speaker 35 x 20 with a 2 mm lead leaving its +X end 3 mm above its lower edge, as on V3.

Usage: PYTHONPATH=<shapely> python3 drafts/R18/make_plan.py [--render PREFIX]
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
    zf = json.load(open(os.path.join(ROOT, 'drafts', 'R17', 'zones.json'), encoding='utf-8'))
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


def mcu(t):
    """Back, right strip: ESP32-S3 with its RF chain, crystal, flash and decoupling, laid out as a module."""
    U = (74.99, 9.59)
    t.at('U1', U[0], U[1], 90, B, 'ESP32-S3：背面右下，左缘贴电池右端，下缘对天线馈点；晶振引脚朝右，Flash 引脚朝上')
    rf = '射频匹配链：串联件一行（y 5.32），并联件一行（y 4.13），馈点 ESD 与 C12 在天线净空内'
    t.at('L5', 77.04, 5.32, 0, B, rf)
    t.at('C16', 75.39, 5.32, 0, B, rf)
    t.at('L4', 74.39, 3.69, 90, B, rf)
    for d, x in (('C15', 78.20), ('C14', 76.20), ('C13', 75.30), ('L1', 73.60)):
        t.at(d, x, 4.13, 90, B, rf)
    t.at('C12', 74.39, 2.35, 0, B, rf)
    t.at('D2', 74.39, 1.25, 0, B, rf)
    t.turn_pad_to('L5', (77.6, 5.9))
    t.turn_pad_to('C16', (76.6, 5.3))
    t.turn_pad_to('L4', (74.9, 5.3))
    for d in ('C15', 'C14', 'C13', 'L1'):
        t.turn_pad_to(d, (t.hbox(d)[0] + 0.27, 6.0))
    # south-east corner and east column (horizontal, inner ends aligned 0.25 mm from U1)
    t.at('C6', 79.25, 6.77, 90, B, 'VDDA（55、56 脚）去耦：右下角')
    t.turn_pad_to('C6', (78.7, 7.2))
    e1 = 'U1 右缘一列：横置，内端对齐；晶振走线从 L6 与 C1 之间通过'
    for d, y in (('L6', 8.00), ('C1', 9.40), ('C8', 10.70), ('C9', 11.75), ('C4', 12.80)):
        w, h, _ = t.size_at(d, 0, B)
        t.at(d, 78.98 + w / 2, y, 0, B, e1)
        t.turn_pad_to(d, (78.7, y))
    # crystal: XTAL_N pin toward U1, load caps on its pins
    xt = '晶振：U1 右侧，53 脚直连，54 脚经 L6；负载电容贴晶振引脚'
    t.at('U2', 82.70, 8.25, 180, B, xt)
    t.at('C18', 84.77, 7.65, 90, B, xt)
    t.at('C17', 81.80, 10.10, 0, B, xt)
    # RF supply and EN filter: two columns west of the matching chain
    rs = 'RF_3V3 储能、滤波电感与 EN 滤波：匹配链左侧两列'
    t.at('C10', 71.75, 4.65, 90, B, rs)
    t.at('C5', 71.75, 2.60, 90, B, rs)
    t.at('L2', 72.78, 4.60, 90, B, rs)
    t.at('C21', 72.78, 2.60, 90, B, rs)
    t.at('R13', 72.20, 1.15, 0, B, rs)
    # north row: VDD_SPI decoupling and flash series resistors in pin order, bulk capacitor at the end
    nr = 'U1 上缘一行：VDD_SPI 去耦与 Flash 串阻按引脚顺序，末端为储能电容'
    t.at('C2', 71.75, 14.46, 90, B, nr)
    for i, d in enumerate(['C3', 'R4', 'R6', 'R2', 'R5', 'R3']):
        t.at(d, 72.75 + 0.9 * i, 14.30, 90, B, nr)
        t.turn_pad_to(d, (t.hbox(d)[0] + 0.27, 13.3))
    t.at('C11', 78.27, 14.46, 90, B, nr)
    # strap resistors in the pocket left of the NFC socket
    st = '启动配置电阻：NFC 插座左下方一行'
    for i, d in enumerate(['R92', 'R93', 'R94']):
        t.at(d, 71.55 + 0.85 * i, 16.40, 90, B, st)
    t.at('C7', 79.30, 14.25, 90, B, nr)
    # flash beside the NFC socket
    t.at('U4', 82.45, 18.87, 270, B, 'Flash：NFC 插座右侧，滚轮下方')
    # microphone 2 at the right edge above the crystal, its local network in a column beside it
    t.at('MIC2', 84.175, 11.93, 0, B, '右下麦克风：右缘，晶振上方')
    mn = 'MIC2 供电去耦、偏置与输出滤波：麦克风左侧一列'
    for i, d in enumerate(['C46', 'R49', 'R45', 'C43', 'C44']):
        t.at(d, 81.90, 10.90 + 0.9 * i, 0, B, mn)


def tf(t):
    """Back, under the TF socket: ESD and pull-ups as a comb aligned 1:1 with the socket pins."""
    why = 'TF 卡座下方：ESD 与上拉按卡座引脚一一对齐，两行（ESD 靠近卡座）'
    pins = {'CD': 61.75, '8': 62.85, '7': 63.95, '5': 66.15, '3': 68.35, '2': 69.45, '1': 70.55}
    esd = {'8': 'D16', '7': 'D11', '5': 'D12', '3': 'D13', '2': 'D14', '1': 'D15'}
    res = {'CD': 'R109', '8': 'R77', '7': 'R76', '5': 'R9', '3': 'R78', '2': 'R79', '1': 'R103'}
    for k, x in pins.items():
        if k in esd:
            t.at(esd[k], x, 34.10, 90, B, why)
            t.turn_pad_to(esd[k], (x, 38.6))
        t.at(res[k], x, 32.00, 90, B, why)
        t.turn_pad_to(res[k], (x, 38.6))
    # wheel pull-ups beside the roller's A and B pads
    for d, y in (('R115', 26.06), ('R116', 34.06)):
        t.at(d, 72.25, y, 0, B, '滚轮上拉：紧贴滚轮 A、B 焊盘左侧')
        t.turn_pad_to(d, (74.1, y))


def mic1(t):
    """Back, above the lower-left microphone: supply decoupling and output filter in a 2 x 2 grid."""
    why = 'MIC1 供电去耦与输出滤波：麦克风上方 2 × 2'
    for d, x, y in (('C45', 7.33, 4.52), ('R48', 8.23, 4.52), ('C41', 7.33, 6.15), ('C42', 8.23, 6.15)):
        t.at(d, x, y, 90, B, why)


def hp_amp(t):
    """Back, under the headphone jack: TPA6132 with input coupling below, charge pump above, supplies beside."""
    why = '耳机放大器：耳机插座下方；输入耦合电容在下，电荷泵在上，电源去耦在两侧'
    t.at('U17', 20.67, 35.25, 90, B, why)
    hrow(t, ['C121', 'C122', 'C123', 'C124'], 18.795, 31.95, 1.25, 90, B, why)
    t.at('C125', 19.40, 38.20, 0, B, why)
    t.at('C127', 21.85, 38.20, 0, B, why)
    t.at('C126', 17.75, 35.25, 90, B, why)
    t.at('C128', 23.60, 35.25, 90, B, why)
    t.at('C81', 23.60, 37.27, 90, B, why)
    t.at('R102', 23.60, 33.22, 90, B, why)


def motor_drv(t):
    """Back, between the power switch and SCREW4: motor switch, flyback diode, snubber and decoupling."""
    why = '马达驱动：拨杆上方、马达焊盘旁'
    t.at('U14', 3.30, 36.65, 0, B, why)
    t.at('Q9', 6.55, 34.55, 0, B, why)
    for i, d in enumerate(['R81', 'R82', 'R83', 'R80']):
        t.at(d, 1.05 + 0.85 * i, 34.30, 90, B, why)
    for i, d in enumerate(['C116', 'C117']):
        t.at(d, 6.20 + 0.85 * i, 32.35, 90, B, why)


def led_row(t):
    """Front, under the screen: one capacitor under each LED, key-logic resistors in the gaps (2.0 mm pitch)."""
    why = '灯链去耦：每颗灯正下方一颗；间隙放 A/B 按键电平电阻，2.0 mm 等距一行'
    seq = ['C38', 'R29', 'C37', 'R26', 'C36', 'R25', 'C35', 'R28', 'C34']
    for i, d in enumerate(seq):
        t.at(d, 39.75 + 2.0 * i, 16.25, 0, T, why)
    # IMU on the screen axis between the two A/B level shifters
    w2 = 'IMU 位于屏幕中轴；两侧为 A/B 按键电平转换管，左右对称'
    t.at('U15', 47.75, 14.10, 0, T, w2)
    t.at('C119', 45.35, 14.10, 90, T, w2)
    t.at('R90', 50.15, 14.10, 90, T, w2)
    t.at('Q7', 41.90, 14.10, 0, T, w2)
    t.at('Q6', 53.60, 14.10, 0, T, w2)


def nfc(t):
    """Front, right of the screen: PN532 on a symmetric lattice; two mirrored transmit ladders below it."""
    why = 'NFC：屏幕右侧；PN532 居中，下方为左右镜像的两路发射匹配梯形网络，读卡线圈插座在其下方背面'
    t.at('U13', 71.00, 36.20, 0, T, why)
    K = [66.50, 67.45, 68.40, 69.35, 70.30, 71.70, 72.65, 73.60, 74.55, 75.50, 76.45]
    rows = {
        31.80: ['C109', 'C113', 'L10', 'C110', 'L8', 'L9', 'C114', 'C115', 'R72', 'L11'],
        29.95: [None, None, None, 'C103', None, None, 'C105', 'R69', 'C107'],
        28.10: [None, None, None, None, 'C101', 'C106'],
        26.25: [None, None, None, 'C102', 'R67', 'R68', 'C104'],
        40.60: [None, None, None, None, None, 'C108', 'C99', 'NC', 'R73', 'R74', 'R70'],
    }
    for y, parts in rows.items():
        for k, d in enumerate(parts):
            if d:
                t.at(d, K[k], y, 90, T, why)
    # left-edge pins: supply, reference, reset and IRQ network in one column on the lattice's first line
    vcol(t, ['C98', 'C97', 'R75', 'R71', 'C100'], K[0], 33.45, 1.65, 90, T, why)
    # crystal between the roller's slots, load capacitors beside it
    t.at('X1', 76.00, 36.00, 90, T, why)
    t.at('C112', 78.25, 35.15, 90, T, why)
    t.at('C111', 78.25, 36.85, 90, T, why)


def audio(t):
    """Front, above the screen: ADC, codec on the screen axis and speaker amplifier on one baseline."""
    Y = 47.30
    why_a = '音频 ADC：屏幕上方左侧；外围件按引脚顺序排成四边等距行，与编解码器、功放同一基线'
    t.at('U12', 35.50, Y, 0, T, why_a)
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
    t.at('U6', 67.25, Y, 0, T, why_l)
    island(t, 'U6', {'W': {'rings': [['C25', 'C26']]}, 'E': {'rings': [['C27', 'C24']]}}, why_l)
    why_s = '喇叭输出滤波电容：正对背面喇叭插座两焊盘'
    t.at('C47', 80.48, 43.80, 90, T, why_s)
    t.at('C55', 81.72, 43.80, 90, T, why_s)


def led1(t):
    """Front, upper right: the single RGB LED with its data pull-up and decoupling capacitor."""
    why = '单颗 RGB 灯：正面右上角，RESET 键与右上螺丝之间（沿用 R17 位置）；C20 靠 4 脚，R7 为 3 脚数据上拉'
    t.at('LED1', 78.50, 44.00, 180, T, why)
    t.at('C20', 76.45, 44.00, 90, T, why)
    t.at('R7', 75.55, 44.00, 90, T, why)


def usb(t):
    """Front, upper left: USB ESD and CC resistors beside the receptacle, USB-UART bridge above the jack."""
    why = 'USB：ESD 紧靠 USB-C 数据焊盘（左入右出），CC 下拉电阻与 VBUS 滤波在其右侧一行'
    t.at('D3', 14.90, 43.30, 90, T, why)
    hrow(t, ['R20', 'R15', 'R14', 'C23'], 17.25, 43.30, 0.85, 90, T, why)
    for d in ('R20', 'R15', 'R14', 'C23'):
        t.turn_pad_to(d, (10.0, 44.0))
    why_u = 'USB-UART：耳机插座右侧；数据线自左侧 ESD 进入，串口与自动下载信号向上、向下引出'
    t.at('U9', 26.75, 47.30, 0, T, why_u)
    island(t, 'U9', {'N': {'rings': [['C39', 'R1', None, None, None]]},
                     'S': {'rings': [[None, None, None, 'R31', 'R32']]}}, why_u)


def charger(t):
    """Front, between the headphone jack's pins: charger with its two bulk capacitors stacked above and below."""
    why = '充电：耳机插座两排插针之间；VBUS 电容在上、电池电容在下，编程与状态电阻在两侧'
    t.at('C130', 19.00, 52.40, 0, T, why)
    t.at('U5', 19.00, 49.45, 0, T, why)
    t.at('C129', 19.00, 46.60, 0, T, why)
    t.at('R89', 17.00, 48.55, 90, T, why)
    t.at('R19', 17.00, 50.35, 90, T, why)
    t.at('R113', 21.00, 48.55, 90, T, why)
    t.at('R114', 21.00, 50.35, 90, T, why)


def power(t):
    """Front, above the D-pad: power latch and power-path MOSFETs on a 4.6 mm lattice, LDO at the end of the row."""
    why_l = '电源锁存：主开关 Q1 与三颗下拉管（A 键、B 键、保持）同排，4.6 mm 等距；系统 LDO 在排尾'
    why_p = '电源路径：电池/USB 切换管同排，正对背面电池插座；USB 隔离二极管与自动下载管在排尾'
    X = [8.00, 12.60, 17.20, 21.80, 26.40]
    YL, YP, YC = 33.95, 37.60, 40.65
    for x, d in zip(X, ['Q1', 'Q2', 'Q12', 'Q13', 'U7']):
        t.at(d, x, YL, 0, T, why_l)
    for x, d in zip(X, ['Q3', 'Q4', 'Q5']):
        t.at(d, x, YP, 0, T, why_p)
    t.at('D4', X[3], YP, 90, T, why_p)
    t.at('Q8', X[4], YP, 0, T, '自动下载：DTR/RTS 交叉驱动 EN 与 IO0')
    gut = [(X[i] + X[i + 1]) / 2 for i in range(4)]
    t.at('R107', gut[0], YL, 90, T, why_l)
    t.at('R108', gut[2], YL, 90, T, why_l)
    t.at('C28', 28.85, YL, 90, T, why_l)
    t.at('R22', gut[0], YP, 90, T, why_p)
    t.at('R24', gut[1], YP, 90, T, why_p)
    t.at('C29', gut[3], YP, 90, T, why_l)
    why_r = '电池采样分压与 3V3 保护：路径管上方一行'
    hrow(t, ['R27', 'R30'], 8.30, YC, 0.85, 90, T, why_r)
    t.at('C30', 10.30, YC, 90, T, why_r)
    t.at('D1', 26.40, YC, 0, T, why_r)


def io_exp(t):
    """Front, upper right corner: IO expander beside the TF socket, VBUS detector between the socket's pegs."""
    why = 'IO 扩展：正面右上角，紧邻 TF 卡座检测脚；地址与耳机检测上拉在下方'
    t.at('U3', 75.55, 49.62, 0, T, why)
    island(t, 'U3', {'S': {'shift': -2.10, 'rings': [['R8', 'R101']]}}, why)
    t.at('C19', 72.48, 52.55, 90, T, 'U3 去耦：紧靠 16 脚（电源）')
    why_q = 'VBUS 检测：两颗 TF 卡座定位孔之间，音频 LDO 上方'
    t.at('Q14', 67.25, 52.05, 0, T, why_q)
    t.at('R110', 69.60, 52.05, 90, T, why_q)


def cob(t):
    """Front, left edge below SCREW4: COB LED driver."""
    why = 'COB 灯驱动：左侧螺丝下方，背面即 COB 焊盘方向'
    t.at('R106', 3.35, 36.10, 0, T, why)
    t.at('Q11', 2.45, 33.15, 0, T, why)
    t.at('R104', 4.80, 33.55, 90, T, why)
    t.at('R105', 5.65, 33.55, 90, T, why)


def keys(t):
    """Front, between the D-pad and Start/Select: key expander, charge-status shifters and backlight switch."""
    why = '按键扩展：方向键与 Start/Select 之间；上拉电阻按引脚顺序排在上方'
    t.at('U16', 33.95, 5.60, 0, T, why)
    island(t, 'U16', {'N': {'pitch': 0.90, 'rings': [['C120', None, None, 'R100', 'R99', 'R98', 'R97']]},
                      'W': {'rings': [[None, None, None, 'R95', 'R96']]}}, why)
    why_q = '充电状态电平转换：按键扩展上方一列，每颗管子右侧为其上拉电阻'
    why_b = '背光开关：屏幕排线下方，基极与限流电阻在右侧'
    QX, RX = 32.30, 35.35
    for d, y in (('Q15', 13.30), ('Q16', 16.75), ('Q10', 20.20)):
        t.at(d, QX, y, 0, T, why_b if d == 'Q10' else why_q)
    hrow(t, ['R111', 'C118'], RX, 13.30, 0.85, 90, T, why_q)
    hrow(t, ['R112', 'R91'], RX, 16.75, 0.85, 90, T, why_q)
    hrow(t, ['R85', 'R86', 'R87'], RX, 20.20, 0.85, 90, T, why_b)
    t.at('R84', 38.30, 21.45, 0, T, why_b)


def misc(t):
    """Charge LED at the back chamfer (as V3), and the BOOT pull-up beside the BOOT key."""
    why = '充电指示灯：背面左上倒角处、USB-C 旁（同 V3，沿用 R17 位置）；串联电阻紧随其后'
    t.at('LED2', 10.86, 51.75, 135, B, why)
    t.at('R18', 12.40, 51.40, 90, B, why)
    t.at('R10', 78.25, 30.05, 90, T, 'BOOT 上拉：滚轮两定位孔之间，与晶振负载电容同列，正对 BOOT 键')


WAIVERS = {('keepout', 'SW1', 'SCREW3'): 'SCREW3 外形为圆（螺帽半径 2.67 mm），十字键导电胶距螺帽 0.52 mm；'
                                        '编辑器按方形包围盒检查，包围盒一角落入导电胶禁布区（同 R17）'}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--render', default=None)
    ap.add_argument('--labels', action='store_true')
    ap.add_argument('--upto', default='all', help='stop after this block (frame, mcu, ...)')
    ap.add_argument('--out', default=None, help='write plan-r18.json, moves-r18.csv and summary-r18.json here')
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
    if a.render:
        render(board, lay, a.render, parked, labels=a.labels)
    if not a.out:
        return
    if parked:
        sys.exit(f'unplaced parts: {sorted(parked)}')
    r17 = {e['des']: e for e in json.load(open(os.path.join(ROOT, 'drafts', 'R17', 'plan-r17.json'), encoding='utf-8'))}
    items, rows = [], []
    for des in sorted(lay.place):
        x, y, ang, layer = lay.place[des]
        src = t.why.get(des) or 'R17'
        items.append({'des': des, 'mode': 'origin', 'x': round(x, 4), 'y': round(y, 4), 'layer': layer,
                      'rot': round(ang % 360, 4), 'src': src})
        o = r17[des]
        d = math.hypot(x - o['x'], y - o['y'])
        if d > 1e-3 or abs((ang - o['rot']) % 360) > 1e-3 or layer != o['layer']:
            rows.append([des, f"{o['x']:.3f}", f"{o['y']:.3f}", f"{o['rot'] % 360:g}", 'B' if o['layer'] == BOTTOM else 'T',
                         f'{x:.3f}', f'{y:.3f}', f'{ang % 360:g}', 'B' if layer == BOTTOM else 'T', f'{d:.2f}', src])
    waived = [list(c) + [WAIVERS[c[:3]]] for c in conf if c[:3] in WAIVERS]
    final = [list(c) for c in conf if c[:3] not in WAIVERS]
    bx, by, bw, bh = fr.BATTERY
    summary = {
        'battery': {'rect': [bx, by, bw, bh], 'plug': 'POWER', 'lead': '电池左端（背视右侧）引线向上插入 2P 插座'},
        'speaker': {'rect': list(fr.SPEAKER), 'plug': 'Speaker',
                    'lead': '喇叭 +X 端、距下沿 3 mm 的 2 mm 引线水平引出，沿 J1 下方进入右上 2P 插座'},
        'blocks': [name for name, _ in BLOCKS],
        'lattice_pitch_mm': 0.85,
        'placed': len(items), 'moved_from_r17': len(rows),
        'positions': {d: [round(lay.place[d][0], 3), round(lay.place[d][1], 3), lay.place[d][2], 'B' if lay.place[d][3] == BOTTOM else 'T']
                      for d in ('U1', 'U3', 'U5', 'U9', 'U10', 'U11', 'U12', 'U13', 'U15', 'U16', 'U17', 'LED1', 'LED2', 'POWER', 'Speaker', 'NFC', 'MOTOR', 'MIC1', 'MIC2', 'SW3')},
        'remaining_conflicts': final, 'waived': waived,
    }
    os.makedirs(a.out, exist_ok=True)
    with open(os.path.join(a.out, 'plan-r18.json'), 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    with open(os.path.join(a.out, 'moves-r18.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['designator', 'r17_x', 'r17_y', 'r17_rot', 'r17_side', 'x', 'y', 'rot', 'side', 'moved_mm', 'reason'])
        w.writerows(rows)
    with open(os.path.join(a.out, 'summary-r18.json'), 'w', encoding='utf-8') as f:
        json.dump(summary, f, ensure_ascii=False, indent=1)
    print('wrote', len(items), 'placements,', len(rows), 'moves; conflicts', len(final), 'waived', len(waived))


BLOCKS = [('mcu', mcu), ('tf', tf), ('mic1', mic1), ('hp', hp_amp), ('motor', motor_drv), ('led', led_row), ('nfc', nfc), ('audio', audio), ('led1', led1), ('usb', usb), ('charger', charger), ('power', power), ('io', io_exp), ('cob', cob), ('keys', keys), ('misc', misc)]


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
        svg = plot.render(board, place, lay.zones, None, f'R18 {view}', 47.75, view, labels=lab, scale=18)
        svg = svg.replace('font-size:1.25px;font-weight:600', 'font-size:0.42px;font-weight:500')
        if grid:
            svg = svg.replace('</svg>', grid_svg(W, H, view == 'back') + '</svg>')
        with open(f'{prefix}-{view}.svg', 'w', encoding='utf-8') as f:
            f.write(svg)


if __name__ == '__main__':
    main()
