#!/usr/bin/env python3
"""Where the two long board edges can carry breakaway tabs: stretches without a part body or pad within DEPTH mm of the edge.

    PYTHONPATH=<shapely> python3 tools/eda/panel_edges.py project.epro2 [DEPTH=3.0] [LENGTH=5.0]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geom  # noqa: E402
from shapely.geometry import Polygon, box  # noqa: E402
from shapely.ops import unary_union  # noqa: E402


def main(path, depth=3.0, length=5.0):
    b = geom.Board(path); depth, length = float(depth), float(length); out = Polygon(max(b.outline, key=lambda r: Polygon(r).area)); x0, y0, x1, y1 = b.bounds(); body = {}
    for d, c in b.comps.items():
        g = c.geometry(); q = [Polygon(p).buffer(0) for p in g['body'] if len(p) > 2] + [Polygon(p[2]).buffer(0) for p in g['pads'] if len(p[2]) > 2]; body[d] = unary_union(q)
    for name, band in (('top', box(x0, y1 - depth, x1, y1)), ('bottom', box(x0, y0, x1, y0 + depth))):
        used = sorted((max(x0, i.bounds[0]), i.bounds[2], d) for d, g in body.items() for i in [g.intersection(band)] if not i.is_empty); x, free = x0, []
        for a, c, _ in used + [(x1, x1, '')]:
            if a - x >= length and out.buffer(1e-3).contains(box(x, band.bounds[1] + 0.01, a, band.bounds[3])):
                free.append((round(x, 1), round(a, 1)))
            x = max(x, c)
        print(name, 'free for tabs', free)
    print('overhang mm', {d: [round(v, 2) for v in (x0 - g.bounds[0], y0 - g.bounds[1], g.bounds[2] - x1, g.bounds[3] - y1)] for d, g in body.items() if g.bounds[0] < x0 or g.bounds[1] < y0 or g.bounds[2] > x1 or g.bounds[3] > y1})


if __name__ == '__main__':
    main(*sys.argv[1:])
