"""R30: the two interrupt lines on the finished board of R29, laid by hand along the existing bundles and checked by the clearance engine.

    PYTHONPATH=<shapely, numpy>:tools/eda:drafts/R27 python3 drafts/R30/board.py routes.json [svg prefix]

Every track of R29 that is not listed here keeps its place. A new path replaces the old one between the same two ends (OLD: net, layer, first and
last point of the chain in R29). Vias are listed with their old and their new place.
"""
import collections, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import lay30 as N, lay27 as L  # noqa: E402
F, rt, cf = L.F, L.rt, L.cf
from shapely.geometry import LineString, Point, Polygon  # noqa: E402
sys.path.insert(0, os.path.join(rt.ROOT, 'tools', 'eda'))
import route_quality as Q  # noqa: E402
R29 = os.path.join(HERE, '..', 'R29', 'routes.json'); T, B = 0, 1
VIA = (0.5, 0.3); SIG, SUP = 0.127, 0.254

NEW = [      # net, layer, width, points
    # NFC interrupt: one via at U13, then on the back all the way to the via that GPIO3 already had
    (N.IRQ, T, SIG, [(32.65, 11.39), (32.65, 12.0), (32.4, 12.25)]),
    (N.IRQ, B, SIG, [(32.4, 12.25), (32.72, 12.57), (39.57, 12.57), (42.2, 15.2), (45.0, 15.2), (46.77, 13.43), (52.48, 13.43), (53.35, 14.3), (53.35, 17.45), (60.29, 24.39),
                     (71.83, 24.39), (72.67, 25.23), (72.67, 28.184), (72.166, 28.688)]),
    # motion interrupt: round R90 on the front, then on the back between MOTOR_CTRL and LCD_CS_N
    (N.INT, T, SIG, [(49.012, 13.85), (49.4, 13.85), (49.615, 14.065), (49.615, 15.2), (49.815, 15.4), (50.6, 15.4), (51.76, 14.24), (51.76, 13.65), (52.98, 12.43), (59.048, 12.43)]),
    (N.INT, B, SIG, [(59.048, 12.43), (65.148, 18.53), (73.13, 18.53), (79.45, 24.85), (79.45, 32.95), (78.42, 33.98)]),
    (N.INT, T, SIG, [(78.42, 33.98), (78.1845, 34.2155), (76.0345, 34.2155), (75.6, 34.65), (75.228, 34.65)]),
    # U15 pins 6 and 7 share the ground via of pin 7, so that the NFC line passes below the sensor without a step
    ('GND', T, SUP, [(47.75, 12.991), (48.2715, 12.4695)]),
    # C99 turned round
    ('SYS_3V3', T, SUP, [(33.66, 11.3985), (33.66, 12.07), (33.125, 12.07)]), ('GND', T, SUP, [(34.5, 12.1), (35.08, 12.1)]),
    # R116 turned round
    ('SYS_3V3', T, SUP, [(76.45, 34.654), (77.45, 34.654)]), ('IO47_WHEEL_B', T, SIG, [(75.888, 35.45), (76.45, 35.45)])]
OLD = [      # net, layer, both ends in R29, new points
    ('IO17_LCD_DC', T, (75.353, 33.431), (77.418, 33.584), [(75.353, 33.431), (77.101, 33.431), (77.19, 33.52)]),
    ('IO17_LCD_DC', B, (77.418, 33.584), (62.654, 20.808), [(77.19, 33.52), (78.412, 32.298), (78.412, 25.169), (74.894, 21.649), (71.604, 21.649), (70.457, 20.502), (62.96, 20.502), (62.654, 20.808)]),
    ('IO19_WHEEL_SW', T, (75.228, 34.25), (78.106, 33.584), [(75.228, 34.25), (75.5, 34.25), (75.764, 33.986), (77.434, 33.986), (77.9, 33.52)]),
    ('IO19_WHEEL_SW', B, (78.106, 33.584), (78.96, 25.122), [(77.9, 33.52), (78.96, 32.46), (78.96, 25.122)]),
    ('IO47_WHEEL_B', T, (76.27, 34.196), (76.27, 34.654), None),
    ('IO47_WHEEL_B', B, (74.74, 33.048), (76.27, 34.196), [(74.74, 33.048), (75.888, 34.196), (75.888, 35.45)]),
    ('SYS_3V3', T, (76.5, 35.496), (77.341, 34.654), None),
    ('IO0_BOOT_N', B, (70.507, 30.397), (81.243, 28.84), [(70.507, 30.397), (70.863, 30.753), (72.522, 30.753), (73.364, 31.595), (74.821, 31.595), (74.972, 31.746), (74.972, 32.332), (78.76, 36.12), (80.28, 36.12), (81.243, 35.157), (81.243, 28.84)]),
    ('IO7_RGB_SINGLE', B, (74.358, 31.059), (80.325, 35.293), [(74.358, 31.059), (74.667, 31.059), (75.203, 31.595), (75.203, 32.203), (78.885, 35.885), (79.733, 35.885), (80.325, 35.293)]),
    ('IO10_LCD_CS_N', B, (60.818, 20.502), (78.489, 24.556), [(60.818, 20.502), (61.85, 19.47), (73.403, 19.47), (78.489, 24.556)]),
    ('IO5_KEY_B', B, (71.222, 22.644), (72.904, 28.535), [(71.222, 22.644), (72.94, 24.362), (72.94, 28.575)]), ('IO5_KEY_B', T, (72.72, 29.223), (72.904, 28.535), [(72.72, 29.223), (72.72, 28.795), (72.94, 28.575)]),
    ('RF_3V3', B, (65.637, 25.754), (72.293, 27.846), [(65.637, 25.754), (69.206, 25.754), (71.298, 27.846), (72.2, 27.846)]),
    ('GND', T, (72.419, 27.005), (72.981, 27.005), [(72.2, 27.005), (72.981, 27.005)]),
    ('GND', T, (42.278, 15.07), (42.916, 15.07), [(43.0, 14.2), (43.0, 14.9)]),
    ('GND', T, (37.562, 13.005), (38.403, 13.005), [(37.562, 13.07), (38.403, 13.07)]),
    ('GND', T, (69.224, 24.05), (69.0, 24.6), None), ('GND', T, (69.35, 25.4), (69.35, 24.05), [(69.35, 25.4), (69.35, 23.92)]),
    ('GND', T, (47.736, 13.311), (47.736, 13.6935), None), ('GND', T, (32.283, 12.087), (32.8185, 12.087), None), ('SYS_3V3', T, (33.67, 12.087), (34.1955, 12.087), None), ('SYS_3V3', T, (33.66, 11.3985), (33.66, 12.087), None)]
MOVED = [    # net, old place, new place; None: new or removed
    (N.IRQ, None, (32.4, 12.25)), (N.INT, None, (59.048, 12.43)), (N.INT, None, (78.42, 33.98)),
    ('IO17_LCD_DC', (77.418, 33.584), (77.19, 33.52)), ('IO19_WHEEL_SW', (78.106, 33.584), (77.9, 33.52)), ('IO47_WHEEL_B', (76.27, 34.196), (75.888, 35.45)), ('RF_3V3', (72.293, 27.846), (72.2, 27.846)),
    ('GND', (32.283, 12.087), (35.08, 12.1)), ('GND', (47.736, 13.6935), None), ('SYS_3V3', (34.1955, 12.087), (33.125, 12.07)), ('GND', (72.419, 27.005), (72.2, 27.005)), ('GND', (42.278, 15.07), (43.0, 14.2)), ('GND', (37.562, 13.005), (37.562, 13.07)),
    ('GND', (69.224, 24.05), (69.35, 23.92)), ('IO5_KEY_B', (72.904, 28.535), (72.94, 28.575)),
    # ground fence beside the 50 ohm line and stitching vias that stood in the way
    ('GND', (70.95, 24.3), (70.95, 25.42)), ('GND', (70.95, 19.9), (70.95, 19.94)), ('GND', (69.35, 18.8), (69.35, 18.998)), ('GND', (61.0, 15.0), (60.96, 15.04)), ('GND', (63.0, 17.0), (62.96, 17.04))]


def near(p, q, d=0.03):
    return math.dist(p, q) < d


def copper(pads):
    r = json.load(open(R29)); n = lambda x: N.NAME.get(x, x); segs = [(n(s[0]), s[1], tuple(s[2]), tuple(s[3]), s[4]) for s in r['segs']]; vias = [(n(v[0]), *v[1:]) for v in r['vias']]; log = []
    # a chain between two given points: walk along the tracks of the net on its layer
    for net, l, a, c, pts in OLD:
        mine = [i for i, s in enumerate(segs) if s and s[0] == net and s[1] == l]; seen = {}; todo = [(i, ()) for i in mine if near(segs[i][2], a) or near(segs[i][3], a)]; hit = None
        todo = [(i, segs[i][3] if near(segs[i][2], a) else segs[i][2], (i,)) for i, _ in todo]
        while todo and hit is None:
            i, end, way = todo.pop(0)
            if near(end, c):
                hit = way; break
            for k in mine:
                if k not in way and k not in seen and (near(segs[k][2], end) or near(segs[k][3], end)):
                    seen[k] = 1; todo.append((k, segs[k][3] if near(segs[k][2], end) else segs[k][2], (*way, k)))
        if hit is None:
            sys.exit(f'no chain {net} {a} {c}')
        w = segs[hit[0]][4]; old = sum(math.dist(*segs[i][2:4]) for i in hit); log.append((net, 'FB'[l], round(old, 2), round(sum(math.dist(p, q) for p, q in zip(pts, pts[1:])), 2) if pts else 0))
        for i in hit:
            segs[i] = None
        segs += [(net, l, p, q, w) for p, q in zip(pts, pts[1:])] if pts else []
    segs = [s for s in segs if s] + [(n_, l, p, q, w) for n_, l, w, t in NEW for p, q in zip(t, t[1:])]
    for net, a, c in MOVED:
        if a:
            k = [i for i, v in enumerate(vias) if v[0] == net and near(v[1:3], a)]
            if len(k) != 1:
                sys.exit(f'via {net} {a}: {len(k)} found')
            vias.pop(k[0])
        if c:
            vias.append((net, *c, *VIA))
    return segs, vias, log


def main(dst, svg=None):
    b, _, pads, holes, _ = L.load(); base = F.static(b, pads, holes); segs, vias, log = copper(pads); tears = F.teardrops(segs, vias, base, [F.track_obj(*s) for s in segs]); bad, opens = F.verify(segs, vias, tears, base, b)
    for x in log:
        print('  ', *x)
    for net in (N.IRQ, N.INT):
        s = [q for q in segs if q[0] == net]; print(net, 'front', round(sum(math.dist(*q[2:4]) for q in s if q[1] == 0), 1), 'mm, back', round(sum(math.dist(*q[2:4]) for q in s if q[1] == 1), 1), 'mm,', sum(v[0] == net for v in vias), 'vias')
    print('segments', len(segs), 'vias', len(vias), 'teardrops', len(tears), 'violations', len(bad), 'open', len(opens))
    for v in bad[:30]:
        print('  ', v)
    for n, g in sorted(opens.items()):
        print('   open', n, ' | '.join(' '.join(x[:4]) + (f' +{len(x) - 4}' if len(x) > 4 else '') for x in sorted(g, key=len)))
    json.dump({'segs': segs, 'vias': vias, 'tears': [[n, l, p, r if isinstance(r, str) else ['via', int(r[1])], si] for n, l, _, p, r, si in tears], 'open': {}}, open(dst, 'w'))
    if svg:
        F.svg(b, pads, segs, vias, tears, svg + '-front.svg', 0); F.svg(b, pads, segs, vias, tears, svg + '-back.svg', 1)


if __name__ == '__main__':
    main(*sys.argv[1:])
