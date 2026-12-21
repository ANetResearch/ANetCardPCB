#!/usr/bin/env python3
"""R17 key search: with the screen fixed at its R16 place, how low can the D-pad go and how high
can A/B go?

Owner brief (2026-12-21, after R16): keep the screen where it is; A/B is at the right-hand limit,
which is good, but should move up a little so that it looks level with the D-pad; the D-pad may
move down a little. The LEDs return to a row under the screen as on the proven V3 (ESP32-C6)
board.

The check is exact (vector distances, not the raster of drafts/R16/search_front.py, which grows
every obstacle by about 0.18 mm). Obstacles are those of the R16 search (board edge, screw heads and
antenna, here with the bounding box of their footprint extent as the editor's keep-out check uses
it; plated holes of USB-C, TF and audio jack; the roller moves), plus the screen module,
the SELECT/START pad at its R16 place and the LED row (V3 pitch and distance from the screen).
Every gap must be at least CLR; the pad must stay inside the board shrunk by EDGE.

For the D-pad (upright) the script scans X and reports the lowest centre. For A/B it scans the
footprint rotation and X and reports, per rotation, the highest midpoint and the X it needs.

With --outline the screws and antenna count with their outline instead (the physical clearance);
R17 takes its D-pad position from that run and accepts the editor's bounding-box item for SCREW3.

Usage: PYTHONPATH=<shapely> python3 drafts/R17/search_keys.py [--outline] [--sweep] [--out FILE]
"""
import argparse
import json
import os
import sys

import numpy as np
from shapely.affinity import rotate, translate
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'drafts', 'R16'))
import search_front as sf  # noqa: E402

SCREEN = (47.75, 32.25)
SS = (47.75, 6.0)
LED_PITCH = 4.0                 # V3: LED7..LED3 at X 32.19..48.19, 4.00 mm apart
LED_BELOW = 4.41                # V3: row centre 4.41 mm below the module's lower edge
LED_SIZE = 2.0                  # WS2812B-2020 body
MODULE_H = 19.39                # module silkscreen frame height
CLR = 0.25
STEP = 0.05
R16_DPAD = (15.0, 19.0)
R16_AB = (71.25, 13.5, 10.0)


def led_row(sx, sy):
    y = sy - MODULE_H / 2 - LED_BELOW
    x0, x1 = sx - 2 * LED_PITCH - LED_SIZE / 2, sx + 2 * LED_PITCH + LED_SIZE / 2
    return box(x0, y - LED_SIZE / 2, x1, y + LED_SIZE / 2), round(y, 3)


class Exact:
    def __init__(self, screen=SCREEN, search=None, outline=False):
        s = self.s = search or sf.Search(move_roller=True)
        sx, sy = screen
        self.row, self.row_y = led_row(sx, sy)
        # The editor checks keep-out regions against a part's bounding box: screws and antenna count
        # with the bounding box of their footprint extent, not their outline.
        fixed = []
        for d in ([] if outline else sf.FIXED_TOP):
            ext = s.b.comps[d].geometry()['extent']
            fixed.append(box(min(p[0] for p in ext), min(p[1] for p in ext), max(p[0] for p in ext), max(p[1] for p in ext)))
        self.obst = unary_union([s.obst, *fixed, s.screen(sx, sy), translate(s.ko['SW2'], sx, SS[1]), self.row])
        self.inner = s.inner

    def ok(self, poly):
        return self.inner.contains(poly) and poly.distance(self.obst) >= CLR - 1e-9

    def highest(self, poly0, x, y_lo, y_hi):
        """Highest Y in [y_lo, y_hi] (STEP grid) at which poly0 moved to (x, Y) is free, or None."""
        best = None
        for y in np.arange(y_lo, y_hi + 1e-9, STEP):
            if self.ok(translate(poly0, x, float(y))):
                best = round(float(y), 3)
            elif best is not None:
                break
        return best

    def lowest(self, poly0, x, y_lo, y_hi):
        for y in np.arange(y_lo, y_hi + 1e-9, STEP):
            if self.ok(translate(poly0, x, float(y))):
                return round(float(y), 3)
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=None)
    ap.add_argument('--outline', action='store_true',
                    help='screws and antenna by outline (physical clearance), not by bounding box')
    ap.add_argument('--sweep', action='store_true',
                    help='screen X from 47.75 down to 45.25 (height kept): lowest D-pad, highest A/B')
    a = ap.parse_args()
    out = a.out or os.path.join(HERE, 'search-keys-r17' + ('-outline' if a.outline else '') + ('-sweep' if a.sweep else '') + '.json')
    if a.sweep:
        return sweep(out, a.outline)
    e = Exact(outline=a.outline)
    s = e.s

    dpad = []
    for x in np.arange(13.5, 16.5 + 1e-9, STEP):
        y = e.lowest(s.ko['SW1'], float(x), 15.0, 21.0)
        if y is not None:
            dpad.append((round(float(x), 3), y))
    d_best = min(dpad, key=lambda t: (t[1], abs(t[0] - R16_DPAD[0])))
    print('D-pad lowest', d_best, 'range of X with a fit', dpad[0][0], dpad[-1][0], flush=True)

    ab = []
    for r in np.arange(4.0, 20.0 + 1e-9, 0.5):
        k = rotate(s.ko['SW4'], float(r), origin=(0, 0))
        best = None
        for x in np.arange(69.0, 73.5 + 1e-9, STEP):
            y = e.highest(k, float(x), 10.0, 18.0)
            if y is not None and (best is None or y > best[1] + 1e-9):
                best = (round(float(x), 3), y)
        row = {'rot': round(float(r), 2), 'ab_line_deg': round(19.1 + float(r), 1), 'highest': best}
        ab.append(row)
        print(json.dumps(row), flush=True)
    feasible = [r for r in ab if r['highest']]
    top = max(feasible, key=lambda r: (r['highest'][1], -abs(r['rot'] - R16_AB[2])))
    res = {'screws': 'outline' if a.outline else 'bounding box', 'screen': SCREEN, 'ss': SS, 'led_row_y': e.row_y, 'led_row_box': [round(v, 3) for v in e.row.bounds],
           'clearance': CLR, 'dpad_lowest': d_best, 'dpad_lowest_by_x': dpad, 'ab_by_rotation': ab, 'ab_highest': top}
    print('A/B highest', json.dumps(top))
    json.dump(res, open(out, 'w'), indent=1)


def sweep(out, outline=False):
    base = sf.Search(move_roller=True)
    rows = []
    for sx in np.arange(47.75, 45.25 - 1e-9, -0.25):
        sx = round(float(sx), 2)
        e = Exact((sx, SCREEN[1]), base, outline)
        dpad = []
        for x in np.arange(13.5, 17.0 + 1e-9, STEP):
            y = e.lowest(base.ko['SW1'], float(x), 14.0, 21.0)
            if y is not None:
                dpad.append((round(float(x), 3), y))
        d = min(dpad, key=lambda t: (t[1], t[0])) if dpad else None
        row_screws = 'outline' if outline else 'bounding box'
        abr = {}
        for r in (8.0, 10.0, 12.0, 14.0):
            k = rotate(base.ko['SW4'], r, origin=(0, 0))
            best = None
            for x in np.arange(69.0, 73.5 + 1e-9, STEP):
                y = e.highest(k, float(x), 10.0, 20.0)
                if y is not None and (best is None or y > best[1] + 1e-9):
                    best = (round(float(x), 3), y)
            abr[r] = best
        row = {'screws': row_screws, 'screen_x': sx, 'off_centre': round(sx - 85.598 / 2, 2), 'dpad_lowest': d, 'ab_highest': abr,
               'level_gap_r10': round(d[1] - abr[10.0][1], 2) if d and abr[10.0] else None}
        rows.append(row)
        print(json.dumps(row), flush=True)
    json.dump(rows, open(out, 'w'), indent=1)


if __name__ == '__main__':
    main()
