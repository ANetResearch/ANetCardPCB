"""R18 mechanical frame: fixed parts, sockets and mechanical zones (mm, board origin lower-left, Y up)."""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'eda'))
import geom  # noqa: E402
import layout  # noqa: E402
from geom import TOP, BOTTOM  # noqa: E402

SRC = os.path.join(ROOT, 'drafts', 'R17', 'YaKa-v4.0-R17.epro2')
R17_PLAN = os.path.join(ROOT, 'drafts', 'R17', 'plan-r17.json')

# Owner data (2026-12-21): battery 62 x 30, lead from its left end (board frame; right as seen from
# the back) up into a 2-pin socket; speaker 35 x 20, lead leaves its +X end 3 mm above its lower edge,
# 2 mm thick, horizontally into a 2-pin socket (as on V3).
# The battery sits 2.25 mm left of centre: the right strip then holds the ESP32-S3 left of SCREW2 with
# the NFC socket above it (the reader coil stays on the battery's right half, under A, as in the R13
# assembly model).
BATTERY = (9.0, 0.5, 62.0, 30.0)            # x0, y0, w, h
SPEAKER = (24.5, 33.5, 35.0, 20.0)
SPK_LEAD_Y = SPEAKER[1] + 3.0               # centre line of the speaker lead
LEAD_W = 2.0
WHEEL_Y = 30.0                              # roller centre (R16 29.25, R17 30.75)

# Kept from R17 (screen, keys, screws, antenna, connectors on the edges, LED row).
KEEP_R17 = ['LCD1', 'SW1', 'SW2', 'SW4', 'SCREW1', 'SCREW2', 'SCREW3', 'SCREW4', 'L3', 'J1', 'J2',
            'USB1', 'MASTER_SW', 'BOOT_KEY', 'RESET_KEY', 'LED3', 'LED4', 'LED5', 'LED6', 'LED7']
PLUG = 2.75                                 # plug body in front of a socket face
MOTOR_BODY = (4.5, 11.43)                   # centre of the 8 mm motor disc
MOTOR_ANGLE = 82                            # pads 18.5 mm from the disc centre along this angle
NFC_Y = 19.45                               # highest position under the roller


def rect(x0, y0, w, h):
    return [(x0, y0), (x0 + w, y0), (x0 + w, y0 + h), (x0, y0 + h)]


def frame(board):
    r17 = {i['des']: (i['x'], i['y'], i['rot'], i['layer']) for i in json.load(open(R17_PLAN, encoding='utf-8'))}
    place = {d: r17[d] for d in KEEP_R17}
    why = {d: 'R17 位置不变' for d in KEEP_R17}
    place['SW3'] = (77.2461, round(WHEEL_Y + 0.0573, 4), 90, BOTTOM)
    why['SW3'] = f'轮心 (81.75, {WHEEL_Y:.2f})：喇叭引线从 J1 下方经过，需在滚轮底座之上'
    place['Speaker'] = (81.1, 43.85, 180, BOTTOM)
    why['Speaker'] = '喇叭插座：右上角，插口朝下；喇叭引线从喇叭 +X 端（距下沿 3 mm）沿 J1 下方水平引出，向上插入'
    bx, by, bw, bh = BATTERY
    place['POWER'] = (round(bx + 3.66, 3), 36.845, 180, BOTTOM)
    why['POWER'] = '电池插座：位于电池左端上方（同 V3，距电池左端 3.66 mm），插口朝下，电池引线向上插入'
    place['NFC'] = (round(bx + bw + PLUG + 3.6, 3), NFC_Y, 90, BOTTOM)
    why['NFC'] = 'NFC 读卡线圈插座：滚轮下方，插口朝 −X，线圈引线绕过电池右端水平插入'
    a = math.radians(MOTOR_ANGLE)
    place['MOTOR'] = (round(MOTOR_BODY[0] + 18.5 * math.cos(a), 3), round(MOTOR_BODY[1] + 18.5 * math.sin(a), 3),
                      MOTOR_ANGLE, BOTTOM)
    why['MOTOR'] = (f'马达：机身圆心 ({MOTOR_BODY[0]:.2f}, {MOTOR_BODY[1]:.2f})，仍在屏左侧原马达区域；'
                    f'引线方向 {MOTOR_ANGLE}°，焊盘位于拨杆右侧')
    place['MIC1'] = (7.805, 2.125, 0, BOTTOM)
    why['MIC1'] = '左下麦克风：电池左移后竖放于 SCREW3 右侧，靠近下边'
    place['COB'] = (2.27, 19.57, 90, BOTTOM)
    why['COB'] = 'COB 两孔：左边缘，避让马达引线'
    return place, why


def zones(place=None):
    """Mechanical zones on the back: battery, speaker, the speaker lead and the three plug bodies."""
    bx, by, bw, bh = BATTERY
    sx, sy, sw, sh = SPEAKER
    px = bx + 3.66
    ny = NFC_Y
    z = [
        {'name': 'battery', 'label': f'电池 {bw:g} × {bh:g}', 'side': BOTTOM, 'poly': rect(bx, by, bw, bh)},
        {'name': 'speaker', 'label': f'喇叭 {sw:g} × {sh:g}', 'side': BOTTOM, 'poly': rect(sx, sy, sw, sh)},
        # The lead runs under the roller dial (z 2-4 mm) and above its base (z 0-2 mm, top at wheel + 5.3).
        {'name': 'speaker lead', 'label': '喇叭引线', 'side': BOTTOM, 'except': ['SW3'],
         'poly': rect(sx + sw, SPK_LEAD_Y - LEAD_W / 2 - 0.25, 79.9 - (sx + sw), LEAD_W + 0.5)},
        {'name': 'speaker plug', 'label': '插头', 'side': BOTTOM, 'poly': rect(79.9, 37.75, 2.4, 2.5),
         'except': ['SW3', 'Speaker']},
        {'name': 'battery plug', 'label': '插头', 'side': BOTTOM, 'poly': rect(px - 1.2, by + bh, 2.4, PLUG),
         'except': ['POWER']},
        {'name': 'nfc plug', 'label': '插头', 'side': BOTTOM, 'poly': rect(bx + bw, ny - 1.2, PLUG, 2.4),
         'except': ['NFC']},
    ]
    return z


if __name__ == '__main__':
    import argparse
    import plot
    ap = argparse.ArgumentParser()
    ap.add_argument('out_prefix')
    a = ap.parse_args()
    b = geom.Board(SRC)
    place, _ = frame(b)
    full = {d: place.get(d, (-60.0, -60.0, 0, TOP)) for d in b.comps}
    zs = zones()
    for view in ('front', 'back'):
        plot.render(b, full, zs, a.out_prefix + f'-{view}.svg', f'R18 frame {view}', 47.75, view)
