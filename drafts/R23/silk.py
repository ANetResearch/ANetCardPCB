"""R23 silkscreen: removes the V3 leftovers and writes one consistent set of marks (mm, origin lower-left).

- outlines of the battery (62 x 30) and the speaker (35 x 20) at their real places;
- designators of the integrated circuits, crystals, keys and LEDs; the passive parts stay unmarked (assembly uses the
  placement file), because 0402 designators of legible size do not fit between the pads;
- function labels at sockets, switches and microphones, polarity at the battery socket;
- board name and revision, and the V3 mascot, moved from the solder mask to the silkscreen.
Every text keeps 0.15 mm from pads, holes, part bodies and other texts. Output: silk.json (records for inject_routing.py).
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import place as P  # noqa: E402
import mech  # noqa: E402
import epru  # noqa: E402
import numpy as np  # noqa: E402
import shapely  # noqa: E402
from shapely.geometry import LineString, Polygon, box  # noqa: E402
from shapely.ops import unary_union  # noqa: E402

F, B = 3, 4
MIL = 0.0254
H, STROKE = 1.0, 0.15
WIDE = {**{c: 0.72 for c in 'MW@'}, **{c: 0.34 for c in "il1I.-:,'! "}}
STALE = {'STRING': None, 'DIMENSION': None, 'POLY': ('e88', 'e21590', '73e7dd5342d057bd')}
LABEL = {   # part: (text, side)
    'J2': ('PHONES', B), 'USB1': ('USB-C', B), 'POWER': ('BAT', B), 'Speaker': ('SPK', B), 'NFC': ('NFC', B), 'J1': ('TF', B),
    'MIC1': ('MIC1', B), 'MIC2': ('MIC2', B), 'BOOT_KEY': ('BOOT', F), 'RESET_KEY': ('RESET', F), 'L3': ('ANT', F), 'SW3': ('WHEEL', B)}
SHOW = [f'U{i}' for i in range(1, 18)] + ['X1', 'LED1', 'LED2']


def width(t, h):
    return h * sum(WIDE.get(c, 0.65) for c in t)


def text_box(layer, x, y, t, h, a):
    w = width(t, h); s = 1 if layer == F else -1          # texts on the back run toward -X at 0 degrees
    c = {0: (0, 0, s * w, h), 90: (-s * h, 0, 0, w)}[a]
    return box(x + min(c[0], c[2]), y + min(c[1], c[3]), x + max(c[0], c[2]), y + max(c[1], c[3]))


def anchor(layer, x0, y0, t, h, a):
    """Origin of a text whose box has its lower left corner at (x0, y0)."""
    w = width(t, h)
    if a == 0:
        return (x0 if layer == F else x0 + w), y0
    return (x0 + h if layer == F else x0), y0


def main():
    b, lay, _, _ = P.setup(); occ = {F: [], B: []}
    for d, p in lay.place.items():
        g = lay.geom(d); me = F if p[3] == 1 else B
        occ[me] += [Polygon(q).buffer(0) for q in g['body']] + [P.r21.shape(lay, d)]
        occ[me] += [LineString(q).buffer(0.08) for q in g['silk'] if len(q) > 1]
        for n, l, q in g['pads']:
            if l == 12:
                occ[F].append(Polygon(q)); occ[B].append(Polygon(q))
        for q in g['holes'] + g['slots']:
            occ[F].append(Polygon(q).buffer(0)); occ[B].append(Polygon(q).buffer(0))
    occ[F] += [Polygon(z['poly']) for z in lay.zones if 'module' in z['name']]
    bat, spk = P.r21.fr.BATTERY, mech.SPEAKER
    occ[B] += [box(*mech.xyxy(bat)).buffer(0.15), box(*mech.xyxy(spk)).buffer(0.15)]
    board = Polygon(b.outline[0]).buffer(-0.35); strings, edits, missing = [], [], []

    def free(layer, bx):
        return board.contains(bx) and not any(bx.distance(o) < 0.15 for o in occ[layer] if o.bounds[0] - 1 < bx.bounds[2] and o.bounds[2] + 1 > bx.bounds[0])

    def around(layer, target, t, h, reach=2.6):
        """Free place next to the target box, nearest first; horizontal text preferred."""
        x0, y0, x1, y1 = target.bounds; best = None; r = reach + 6
        near = unary_union([o for o in occ[layer] if o.bounds[0] - r < x1 and o.bounds[2] + r > x0 and o.bounds[1] - r < y1 and o.bounds[3] + r > y0])
        for a in (0, 90):
            w = width(t, h); tw, th = (w, h) if a == 0 else (h, w)
            x, y = (v.ravel() for v in np.meshgrid(np.arange(x0 - reach - tw, x1 + reach, 0.15), np.arange(y0 - reach - th, y1 + reach, 0.15)))
            bx = shapely.box(x, y, x + tw, y + th); d = shapely.distance(bx, target)
            c = d + 0.05 * abs(x + tw / 2 - (x0 + x1) / 2) + 0.05 * abs(y + th / 2 - (y0 + y1) / 2) + (0.35 if a else 0)
            ok = (d >= 0.1) & (d <= reach) & shapely.contains_properly(board, bx); ok[ok] = shapely.distance(bx[ok], near) >= 0.15
            if ok.any():
                k = int(np.argmin(np.where(ok, c, 1e9)))
                if best is None or c[k] < best[0]:
                    best = (float(c[k]), float(x[k]), float(y[k]), a, bx[k])
        return best

    def put(layer, x0, y0, t, h=H, a=0, check=True):
        x, y = anchor(layer, x0, y0, t, h, a); bx = text_box(layer, x, y, t, h, a)
        if check and not free(layer, bx):
            print('  overlap', t)
        occ[layer].append(bx); strings.append([layer, round(x, 3), round(y, 3), t, h, STROKE if h < 1.2 else 0.18, a])
        return x, y

    # fixed texts first
    mid = lambda r, t, h: r[0] + r[2] / 2 - width(t, h) / 2
    put(B, mid(bat, 'BATTERY 62 x 30 x 3.5 mm', 1.5), bat[1] + bat[3] / 2, 'BATTERY 62 x 30 x 3.5 mm', 1.5, check=False)
    put(B, mid(spk, 'SPEAKER 35 x 20 mm', 1.5), spk[1] + spk[3] / 2, 'SPEAKER 35 x 20 mm', 1.5, check=False)
    t = 'YaKa v4.0  R23  2026-12'; put(B, mid(bat, t, 1.2), 31.4, t, 1.2)
    put(F, 74.7, 41.0, 'YaKa v4.0', 1.2); put(F, 74.7, 39.6, 'ANet Card R23', 1.0)
    duck = box(73.1, 8.9, 76.9, 13.2); print('mascot free', free(B, duck)); occ[B].append(duck)
    put(B, 2.15 - width('MOTOR', 0.8) / 2, 15.95, 'MOTOR', 0.8)       # below the solder lands, away from ON of the power switch
    # polarity and switch positions
    pad = lambda d, n: Polygon(next(q for m, _, q in lay.geom(d)['pads'] if m == n))
    sw = {n: pad('MASTER_SW', n).centroid.y for n in ('1', '3')}; top = sw['1'] > sw['3']          # lever next to pin 1 joins VIN and VOUT
    todo = [('+', B, pad('POWER', '1'), 1.0), ('-', B, pad('POWER', '2'), 1.0)]
    m = P.r21.shape(lay, 'MASTER_SW').bounds; hi, lo = box(3.2, m[3] - 1.5, m[2], m[3]), box(3.2, m[1], m[2], m[1] + 1.5)
    todo += [('ON', B, hi if top else lo, 0.8)]         # the opposite end has no room for OFF next to the switch
    body = lambda d: unary_union([P.r21.shape(lay, d)] + [Polygon(q).buffer(0) for q in lay.geom(d)['body']])
    todo += [(t, l, body(d), H) for d, (t, l) in LABEL.items()]
    for t, l, g, h in todo:
        r = around(l, g, t, h, 1.5 if t in '+-' else 3.5) or around(l, g, t, 0.8, 1.5 if t in '+-' else 5) or around(l, g, t, 0.8, 9)
        if r:
            hh = min(r[4].bounds[3] - r[4].bounds[1], r[4].bounds[2] - r[4].bounds[0]) if t not in '+-' else h; put(l, r[1], r[2], t, round(hh, 2), r[3])
        else:
            missing.append(t)
    ids = {o['value']: h['id'] for h, o in epru.by_type(b.pcb, 'ATTR') if o.get('key') == 'Designator'}
    shown = 0
    for d in (d for d in SHOW if d in lay.place):
        l = F if lay.place[d][3] == 1 else B; r = around(l, P.r21.shape(lay, d), d, H) or around(l, P.r21.shape(lay, d), d, 0.8, 4)
        if not r:
            missing.append(d); continue
        hh = round(min(r[4].bounds[3] - r[4].bounds[1], r[4].bounds[2] - r[4].bounds[0]), 2)
        x, y = anchor(l, r[1], r[2], d, hh, r[3]); occ[l].append(r[4]); shown += 1
        edits.append(['ATTR', ids.pop(d), {'layerId': l, 'x': round(x / MIL, 2), 'y': round(y / MIL, 2), 'angle': r[3], 'fontSize': round(hh / MIL, 1), 'strokeWidth': 6, 'valueVisible': True, 'origin': 'LEFT_BOTTOM'}])
    edits += [['ATTR', i, {'valueVisible': False}] for i in ids.values()]
    edits.append(['IMAGE', '943046081249b909', {'layerId': B, 'startX': round(76.9 / MIL, 2), 'startY': round(13.2 / MIL, 2), 'width': 149, 'height': 169.2}])
    edits.append(['POLY', 'e104', {'path': mech.outline_path()}])
    delete = [[k, h['id']] for k, only in STALE.items() for h, o in epru.by_type(b.pcb, k) if only is None or h['id'] in only] + [['IMAGE', '1eee7fe2b5b66dad']]
    polys = []
    for r in (bat, spk):
        x0, y0, x1, y1 = (round(v / MIL, 2) for v in mech.xyxy(r)); polys.append([B, 6, [x0, y0, 'L', x1, y0, x1, y1, x0, y1, x0, y0]])
    fp = []
    raw = P.geom.Board(b.path); doc = next(d for d in raw.docs if d['head'].get('docType') == 'FOOTPRINT' and d['head']['uuid'] == mech.FP)
    for (k, _), (h, o) in doc['recs'].items():
        if o and k in ('PAD', 'POLY'):
            n = mech.edit_footprint(k, o)
            if n != o:
                fp.append([k, h['id'], n])
    out = {'edit': edits, 'delete': delete, 'polys': polys, 'footprints': {mech.FP: fp},
           'strings': [[l, round(x / MIL, 2), round(y / MIL, 2), t, round(h / MIL, 1), round(s / MIL, 1), a] for l, x, y, t, h, s, a in strings]}
    json.dump(out, open(os.path.join(HERE, 'silk.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print('strings', len(strings), 'designators shown', shown, 'hidden', len(ids), 'deleted', len(delete), 'no place', missing)
    for s in strings:
        print('  ', 'F' if s[0] == F else 'B', s[1:5], s[6])


if __name__ == '__main__':
    main()
