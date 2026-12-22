"""R23 placement: the R22 plan with the mechanical and RF corrections of this revision (mm, origin lower-left, Y up).

Owner brief (2026-12-22): cut the board for the headphone jack, give the speaker and the battery room for assembly, check
the bus lengths, the antenna and the RF impedance. Writes plan-r23.json, moves-r23.csv and zones.json next to this file.

- J2 datasheet (PJ-3528S rev A2): body 5.8 mm, 8.6 mm over the lands, cut-out 6.30 mm wide. The 11 mm outline used so far
  was too wide; the speaker moves 0.57 mm left into the middle of the real gap between the jack and the TF socket.
- Antenna datasheet (KH-RFECA3216060A1T, type 2): 6.3 x 4.0 mm free of copper on all layers. The matching network leaves it.
"""
import csv, importlib.util, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
s = importlib.util.spec_from_file_location('r21plan', os.path.join(ROOT, 'drafts', 'R21', 'make_plan.py'))
r21 = importlib.util.module_from_spec(s); s.loader.exec_module(r21)
import geom  # noqa: E402
from geom import TOP, BOTTOM  # noqa: E402
from shapely.geometry import Polygon, box  # noqa: E402
sys.path.insert(0, HERE)
import mech  # noqa: E402

HP = '耳机放大器组：整体左移 0.95 mm，为喇叭左端让出 1 mm 装配间隙'
RF = '天线端匹配：移出 6.3 × 4.0 mm 天线净空区，串联件成一直线，并联件上下交错'
SET = {  # designator: (x, y, rot, layer, reason)
    'C16': (77.10, 6.15, 180, BOTTOM, RF), 'L4': (75.20, 6.15, 0, BOTTOM, RF),
    'C13': (76.15, 4.97, 270, BOTTOM, RF), 'L1': (76.15, 7.33, 90, BOTTOM, RF),
    'C12': (73.95, 4.97, 270, BOTTOM, RF), 'D2': (73.95, 7.40, 270, BOTTOM, RF),
    'R9': (74.40, 34.40, 0, BOTTOM, 'TF 时钟串联电阻：由卡座侧移至 U1 引脚旁（源端），消除约 50 mm 绕线'),
}
SHIFT = {d: (-0.95, 0.0, HP) for d in ('U17', 'C121', 'C122', 'C123', 'C124', 'C125', 'C126', 'C127', 'C128', 'C81', 'R102')}


def setup():
    fr = r21.fr
    fr.SPEAKER = mech.SPEAKER; fr.SPK_SIDE = mech.SPK_SIDE
    b = geom.Board(os.path.join(ROOT, 'drafts', 'R21', 'YaKa-v4.0-R21.epro2')); mech.apply(b)
    lay, _ = r21.r20.build(b)
    old = {i['des']: i for i in json.load(open(os.path.join(ROOT, 'drafts', 'R22', 'plan-r22.json'), encoding='utf-8'))}
    items = []
    for d, i in old.items():
        i = dict(i)
        if d in SET:
            x, y, r, l, why = SET[d]; i.update(x=x, y=y, rot=r, layer=l, src=why)
        elif d in SHIFT:
            dx, dy, why = SHIFT[d]; i.update(x=round(i['x'] + dx, 4), y=round(i['y'] + dy, 4), src=why)
        items.append(i); lay.place[d] = (i['x'], i['y'], i['rot'], i['layer'])
    lay.zones = [z for z in lay.zones if not z['name'].endswith(' plug') and z['name'] not in ('J2 front keep-out', 'L3 antenna clearance')]
    for d in r21.SOCKETS:
        lay.zones.append({'name': d + ' plug', 'label': '插头 5 mm', 'side': BOTTOM, 'poly': r21.plug_rect(lay.place, d), 'except': [d]})
    x0, y0, x1, y1 = mech.JACK
    lay.zones.append({'name': 'J2 front keep-out', 'label': '耳机插座开槽区', 'side': TOP, 'except': ['J2', 'USB1'], 'poly': r21.fr.rect(x0 - 1, 38.48, x1 - x0 + 2, y1 - 38.48)})
    ax0, ay0, ax1, ay1 = mech.ANT_WINDOW
    for side in (TOP, BOTTOM):
        lay.zones.append({'name': 'antenna window', 'label': '天线净空 6.3 × 4.0', 'side': side, 'except': ['L3', 'SCREW2'], 'poly': r21.fr.rect(ax0, max(ay0, 0), ax1 - ax0, ay1 - max(ay0, 0))})
    lay._cache.clear()
    return b, lay, old, items


def main():
    b, lay, old, items = setup()
    bad = [c for c in lay.conflicts() if c[:3] not in r21.WAIVERS]
    for d in list(SET):
        for n, _, p in lay.geom(d)['pads']:
            q = Polygon(p).bounds; print(f"{d}.{n:3} {b.pad_nets.get((d, n))!s:16} x {q[0]:.2f}-{q[2]:.2f}  y {q[1]:.2f}-{q[3]:.2f}")
    print('conflicts', bad)
    spk, bat = box(*mech.xyxy(mech.SPEAKER)), box(*mech.xyxy(r21.fr.BATTERY)); near = {'speaker': [], 'battery': []}
    for d, p in lay.place.items():
        if p[3] == BOTTOM:
            g = r21.shape(lay, d)
            for k, z in (('speaker', spk), ('battery', bat)):
                if g.distance(z) < 3:
                    near[k].append((round(g.distance(z), 2), d))
    for k in near:
        print(k, sorted(near[k])[:14])
    json.dump(items, open(os.path.join(HERE, 'plan-r23.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump({k: sorted(v) for k, v in near.items()}, open(os.path.join(HERE, 'reports', 'assembly-clearance.json'), 'w'), indent=1)
    with open(os.path.join(HERE, 'moves-r23.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f); w.writerow(['designator', 'r22_x', 'r22_y', 'r22_rot', 'r22_side', 'x', 'y', 'rot', 'side', 'moved_mm', 'reason'])
        sd = lambda i: 'B' if i['layer'] == 2 else 'T'
        for i in items:
            if i['des'] in SET or i['des'] in SHIFT:
                o = old[i['des']]
                w.writerow([i['des'], f"{o['x']:.3f}", f"{o['y']:.3f}", f"{o['rot']:g}", sd(o), f"{i['x']:.3f}", f"{i['y']:.3f}", f"{i['rot']:g}", sd(i),
                            f"{math.hypot(i['x'] - o['x'], i['y'] - o['y']):.2f}", i['src']])


if __name__ == '__main__':
    main()
