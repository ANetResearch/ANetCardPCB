"""R21: R20 with 5 mm of free space in front of the three rear sockets (mm, board origin lower-left, Y up).

Owner brief after R20 (2026-12-22): a mated plug extends up to 5 mm beyond its socket. In R20 only the NFC socket had
that room (5.75 mm); the speaker socket was 2.99 mm from the roller dial and the battery socket 2.74 mm from the cell.

The plan is the R20 plan with the parts in MOVES shifted; everything else stays. The full-width plug areas are checked
as zones, with no exception for the roller or the motor.

    PYTHONPATH=<shapely> python3 drafts/R21/make_plan.py [--out DIR] [--render PREFIX]
"""
import argparse
import csv
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
R20 = os.path.join(ROOT, 'drafts', 'R20')
sys.path.insert(0, R20)
import make_plan as r20  # noqa: E402  (also puts tools/eda on the path)
import frame as fr  # noqa: E402
import geom  # noqa: E402
from geom import BOTTOM, TOP  # noqa: E402
from shapely.geometry import Point, Polygon, box  # noqa: E402
from shapely.ops import unary_union  # noqa: E402

SRC = os.path.join(R20, 'YaKa-v4.0-R20.epro2')
PLAN = os.path.join(R20, 'plan-r20.json')
PLUG = 5.0                                  # free length in front of a socket face
MOUTH = 4.67                                # width of the socket mouth (silkscreen of the 1.25 mm 2P footprint)
FACE = 3.6                                  # socket origin to its face
SOCKETS = {'Speaker': (0, -1), 'POWER': (0, -1), 'NFC': (-1, 0)}

MIC = '随 NFC 插座下移 0.60 mm，与插座焊盘保持间距'
MOVES = {                                   # designator: (dx, dy, reason)
    'Speaker': (0.0, 0.60, '喇叭插座：上移 0.60 mm，接近 SCREW1 螺帽的极限；插口朝下，插头前方净空不小于 5 mm'),
    'SW3': (0.0, -1.60, '滚轮：沿右边下移 1.60 mm，为喇叭插头让出空间；定位孔仍在 A/B 导电胶轮廓之外'),
    'NFC': (0.0, -1.70, 'NFC 插座：随滚轮下移 1.70 mm；开口方向与距电池 5.75 mm 不变'),
    'POWER': (-1.85, 2.60, '电池插座：上移 2.60 mm，插头前方净空不小于 5 mm；左移 1.85 mm，避开耳机插座'),
    'MOTOR': (0.0, -0.30, '马达：下移 0.30 mm，焊盘避开电池插头'),
    'C8': (0.0, -0.93, 'U1 电源去耦：下移 0.93 mm，避开下移后的滚轮定位孔'),
    **{d: (0.0, -0.60, 'MIC2 网络：' + MIC) for d in ('C43', 'C44', 'C46', 'R45', 'R49')},
}

WAIVERS = {**r20.WAIVERS, ('keepout', 'SW4', 'SW3'): '滚轮下定位孔进入 A/B 导电胶禁布区的边缘，但在导电胶实际轮廓之外（见 roller_holes_to_ab_rubber）'}


def shape(lay, des):
    """Pads and body outline of a part as one polygon."""
    c = lay.b.comps[des]
    x, y, a, l = lay.place[des]
    f = geom.transform(x, y, a, l == BOTTOM)
    polys = [Polygon(p).buffer(0) for _, _, p in lay.geom(des)['pads']]
    polys += [Polygon([f(*q) for q in r]).buffer(0) for r in c.fp.shape if len(r) > 2]
    return unary_union(polys)


def plug_rect(place, des):
    x, y = place[des][:2]
    dx, dy = SOCKETS[des]
    fx, fy = x + dx * FACE, y + dy * FACE
    ex, ey = fx + dx * PLUG, fy + dy * PLUG
    wx, wy = abs(dy) * MOUTH / 2, abs(dx) * MOUTH / 2
    x0, x1, y0, y1 = min(fx, ex) - wx, max(fx, ex) + wx, min(fy, ey) - wy, max(fy, ey) + wy
    return fr.rect(x0, y0, x1 - x0, y1 - y0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out')
    ap.add_argument('--render')
    a = ap.parse_args()
    board = geom.Board(SRC)
    lay, _ = r20.build(board)
    old = {i['des']: i for i in json.load(open(PLAN, encoding='utf-8'))}
    items = []
    for d, i in old.items():
        i = dict(i)
        if d in MOVES:
            dx, dy, why = MOVES[d]
            i.update(x=round(i['x'] + dx, 4), y=round(i['y'] + dy, 4), src=why)
        items.append(i)
        lay.place[d] = (i['x'], i['y'], i['rot'], i['layer'])
    lay.zones = [z for z in lay.zones if not z['name'].endswith(' plug')]
    for d in SOCKETS:
        lay.zones.append({'name': d + ' plug', 'label': '插头 5 mm', 'side': BOTTOM, 'poly': plug_rect(lay.place, d), 'except': [d]})
    lay._cache.clear()
    conf = lay.conflicts()
    waived = [list(c) + [WAIVERS[c[:3]]] for c in conf if c[:3] in WAIVERS]
    final = [list(c) for c in conf if c[:3] not in WAIVERS]

    # Free length in front of each socket: the plug width swept from the face to the first obstacle.
    back = {d: shape(lay, d) for d, p in lay.place.items() if p[3] == BOTTOM}
    battery = Polygon(fr.rect(*fr.BATTERY))
    free = {}
    for d, (dx, dy) in SOCKETS.items():
        x, y = lay.place[d][:2]
        fx, fy = x + dx * FACE, y + dy * FACE
        sweep = box(fx - 40, fy - MOUTH / 2, fx, fy + MOUTH / 2) if dx else box(fx - MOUTH / 2, fy - 40, fx + MOUTH / 2, fy)
        hits = []
        for n, s in list(back.items()) + [('battery', battery)]:
            q = s.intersection(sweep)
            if n != d and not q.is_empty:
                hits.append((round(fx - q.bounds[2] if dx else fy - q.bounds[3], 2), n))
        free[d] = min(hits)
        if free[d][0] < PLUG:
            final.append(['plug length', d, *free[d]])
    nut = Point(*lay.place['SCREW1'][:2]).buffer(2.67)
    x, y, ang, _ = lay.place['SW4']
    f = geom.transform(x, y, ang, False)
    rubber = Polygon([f(*p) for p in max(board.comps['SW4'].fp.silk, key=len)]).buffer(0)
    holes = [Polygon(h) for h in lay.geom('SW3')['slots'] + lay.geom('SW3')['holes']]
    gaps = {
        'speaker_socket_to_screw1_nut': back['Speaker'].distance(nut),
        'roller_holes_to_ab_rubber': min(h.distance(rubber) for h in holes),
        'roller_to_nfc_socket': back['SW3'].distance(back['NFC']),
        'battery_socket_to_j2': back['POWER'].distance(Polygon(lay.geom('J2')['hull'])),
        'battery_plug_to_motor_pads': Polygon(plug_rect(lay.place, 'POWER')).distance(back['MOTOR']),
        'nfc_socket_to_battery': back['NFC'].distance(battery),
        'motor_to_screw3_nut': Polygon(lay.geom('MOTOR')['body'][0]).distance(Point(*lay.place['SCREW3'][:2]).buffer(2.67)),
        'nfc_socket_to_c44': back['NFC'].distance(back['C44']),
    }
    gaps = {k: round(v, 2) for k, v in gaps.items()}
    print('free length', free)
    print('gaps', gaps)
    for c in final:
        print('  conflict', c)
    print('conflicts', len(final), 'waived', len(waived), 'moved', len(MOVES))
    if a.render:
        r20.render(board, lay, a.render)
        for v in ('front', 'back'):
            p = f'{a.render}-{v}.svg'
            s = open(p, encoding='utf-8').read().replace(f'R20 {v}', f'R21 {v}')
            open(p, 'w', encoding='utf-8').write(s)
    if a.out:
        with open(os.path.join(a.out, 'plan-r21.json'), 'w', encoding='utf-8') as fh:
            json.dump(items, fh, ensure_ascii=False, indent=1)
        with open(os.path.join(a.out, 'moves-r21.csv'), 'w', encoding='utf-8', newline='') as fh:
            w = csv.writer(fh)
            w.writerow(['designator', 'r20_x', 'r20_y', 'r20_rot', 'r20_side', 'x', 'y', 'rot', 'side', 'moved_mm', 'reason'])
            for i in items:
                if i['des'] in MOVES:
                    o = old[i['des']]
                    s = 'B' if i['layer'] == BOTTOM else 'T'
                    w.writerow([i['des'], f"{o['x']:.3f}", f"{o['y']:.3f}", f"{o['rot']:g}", s, f"{i['x']:.3f}", f"{i['y']:.3f}",
                                f"{i['rot']:g}", s, f"{math.hypot(i['x'] - o['x'], i['y'] - o['y']):.2f}", i['src']])
        with open(os.path.join(a.out, 'summary-r21.json'), 'w', encoding='utf-8') as fh:
            json.dump({'plug_length_mm': PLUG, 'free_length_mm': {d: {'mm': v, 'obstacle': n} for d, (v, n) in free.items()},
                       'gaps_mm': gaps, 'placed': len(items), 'moved_from_r20': sorted(MOVES),
                       'sides': {'front': sum(i['layer'] == TOP for i in items), 'back': sum(i['layer'] == BOTTOM for i in items)},
                       'remaining_conflicts': final, 'waived': waived}, fh, ensure_ascii=False, indent=1)
    if final:
        sys.exit(1)


if __name__ == '__main__':
    main()
