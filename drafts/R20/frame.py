"""R20 mechanical frame: fixed parts, sockets, mechanical zones and safety zones (mm, board origin lower-left, Y up).

Owner brief after R19 (2026-12-22):
- R19 packed every block around its IC; leave the room the tracks and vias need (see tools/eda/route_check.py);
- the NFC socket faces the right way (toward the battery) but sits too close to it: move it away.
The R19 rules stay: MCU on the front, 1.0 mm safety zones, only low parts within 3 mm of the battery, jack keep-out.
"""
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

SRC = os.path.join(ROOT, 'drafts', 'R19', 'YaKa-v4.0-R19.epro2')
R19_PLAN = os.path.join(ROOT, 'drafts', 'R19', 'plan-r19.json')

# Battery 62 x 30 x 3.5. With the MCU off the back, the cell moves 1.0 mm right of R18 so that the motor disc,
# its solder pads and MIC1 clear the safety zone at the left end; the right end stays 2.2 mm from the antenna.
BATTERY = (10.0, 0.5, 62.0, 30.0)            # x0, y0, w, h
# Speaker 35 x 20 between the jack body (right edge x 24.5) and the TF socket's shell tabs. R18 left the speaker
# touching the jack. J1 moves 0.32 mm right (the limit set by the speaker socket) and the speaker is centred in the
# 35.77 mm gap: 0.38 mm to the jack and 0.39 mm to J1's solder tabs (1.48 mm to its shell). Below the speaker the safety zone is the full SAFE.
J1_DX = 0.32
SPK_SIDE = 0.30
SPEAKER = (24.88, 33.5, 35.0, 20.0)
SPK_LEAD_Y = SPEAKER[1] + 3.0               # centre line of the speaker lead (3 mm above its lower edge)
LEAD_W = 2.0
WHEEL_Y = 30.0                              # roller centre (unchanged from R18)
SAFE = 1.0                                  # empty safety zone around battery and speaker
LOW_BAND = 3.0                              # within this distance of the battery only low parts
LOW_PARTS = ('C0402', 'R0402', 'R0402_1', 'L0402', 'L0402-RD', 'D0402-BI', 'DFN1006-2L-BI', 'IND-SMD_L1.0-W0.6')
J2_MARGIN = 1.0                             # front keep-out margin around the 3.5 mm jack

# Kept from R18 (screen, keys, screws, antenna, connectors on the edges, LED row, roller, speaker socket).
KEEP_R19 = ['LCD1', 'SW1', 'SW2', 'SW3', 'SW4', 'SCREW1', 'SCREW2', 'SCREW3', 'SCREW4', 'L3', 'J2',
            'USB1', 'MASTER_SW', 'BOOT_KEY', 'RESET_KEY', 'LED3', 'LED4', 'LED5', 'LED6', 'LED7', 'Speaker',
            'MOTOR', 'MIC1', 'COB', 'LED2']
PLUG = 2.75                                 # plug body in front of a socket face
NFC_Y = 18.30                               # socket centre under the roller, clear of its base


NFC_AWAY = 3.0                              # NFC socket: extra distance from the battery over R19
POWER_X = 12.66                             # battery socket pin centre (R18 position): frees 1 mm for the headphone amplifier


def rect(x0, y0, w, h):
    return [(x0, y0), (x0 + w, y0), (x0 + w, y0 + h), (x0, y0 + h)]


def grow(r, m):
    x0, y0, w, h = r
    return (x0 - m, y0 - m, w + 2 * m, h + 2 * m)


def frame(board):
    r19 = {i['des']: (i['x'], i['y'], i['rot'], i['layer']) for i in json.load(open(R19_PLAN, encoding='utf-8'))}
    place = {d: r19[d] for d in KEEP_R19}
    why = {d: 'R19 位置不变' for d in KEEP_R19}
    why['Speaker'] = '喇叭插座：右上角（R18 位置），插口朝下；喇叭引线从喇叭 +X 端（距下沿 3 mm）沿 J1 下方水平引出'
    why['MOTOR'] = '马达：R18 位置；电池右移 1.0 mm 后，机身与焊盘均位于电池安全区之外'
    why['MIC1'] = '左下麦克风：R18 位置，位于电池安全区之外'
    x, y, a, l = r19['J1']
    place['J1'] = (x, y, a, l)
    why['J1'] = 'TF 卡座：R19 位置不变'
    bx, by, bw, bh = BATTERY
    place['POWER'] = (POWER_X, 36.845, 180, BOTTOM)
    why['POWER'] = '电池插座：电池左端上方，插口朝下，电池引线向上插入；较 R19 左移 1.0 mm，为耳机放大器让出扇出空间'
    place['NFC'] = (round(bx + bw + PLUG + 3.6 + NFC_AWAY, 3), NFC_Y, 90, BOTTOM)
    why['NFC'] = f'NFC 读卡线圈插座：滚轮下方，插口朝 −X（方向不变），较 R19 远离电池 {NFC_AWAY:.1f} mm'
    return place, why


def zones():
    """Mechanical zones (back), safety zones (back) and the jack keep-out (front)."""
    bx, by, bw, bh = BATTERY
    sx, sy, sw, sh = SPEAKER
    px = POWER_X
    ny = NFC_Y
    j2 = (13.5, 39.48, 11.0, 14.5)
    z = [
        {'name': 'battery', 'label': f'电池 {bw:g} × {bh:g}', 'side': BOTTOM, 'poly': rect(bx, by, bw, bh)},
        {'name': 'battery safety', 'label': '电池安全区', 'side': BOTTOM, 'poly': rect(*grow(BATTERY, SAFE)),
         'except': ['MOTOR'], 'safety': True},
        {'name': 'speaker', 'label': f'喇叭 {sw:g} × {sh:g}', 'side': BOTTOM, 'poly': rect(sx, sy, sw, sh)},
        {'name': 'speaker safety', 'label': '喇叭安全区', 'side': BOTTOM, 'safety': True,
         'poly': rect(sx - SPK_SIDE, sy - SAFE, sw + 2 * SPK_SIDE, sh + 2 * SAFE)},
        # The lead runs under the roller dial (z 2-4 mm) and above its base (z 0-2 mm, top at wheel + 5.3).
        {'name': 'speaker lead', 'label': '喇叭引线', 'side': BOTTOM, 'except': ['SW3'],
         'poly': rect(sx + sw, SPK_LEAD_Y - LEAD_W / 2 - 0.25, 79.9 - (sx + sw), LEAD_W + 0.5)},
        {'name': 'speaker plug', 'label': '插头', 'side': BOTTOM, 'poly': rect(79.9, 37.75, 2.4, 2.5),
         'except': ['SW3', 'Speaker']},
        {'name': 'battery plug', 'label': '插头', 'side': BOTTOM, 'poly': rect(px - 1.2, by + bh, 2.4, PLUG),
         'except': ['POWER']},
        {'name': 'nfc plug', 'label': '插头', 'side': BOTTOM, 'poly': rect(bx + bw, ny - 1.2, PLUG + NFC_AWAY, 2.4),
         'except': ['NFC']},
        {'name': 'J2 front keep-out', 'label': '耳机插座插片区', 'side': TOP, 'except': ['J2', 'USB1'],
         'poly': rect(*grow(j2, J2_MARGIN))},
    ]
    return z


def battery_distance(hbox):
    """Distance from a part's bounding box to the battery outline (0 when they overlap)."""
    bx, by, bw, bh = BATTERY
    dx = max(bx - hbox[2], hbox[0] - (bx + bw), 0.0)
    dy = max(by - hbox[3], hbox[1] - (by + bh), 0.0)
    return math.hypot(dx, dy)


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
        plot.render(b, full, zs, a.out_prefix + f'-{view}.svg', f'R20 frame {view}', 47.75, view)
