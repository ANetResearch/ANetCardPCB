#!/usr/bin/env python3
"""Routing figures of the two dense regions: around the MCU and at the power switch-over.

    PYTHONPATH=<shapely, numpy>:tools/eda python3 tools/eda/zone_quality.py LABEL=routes.json ... [--json OUT]
"""
import collections, json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import route_quality as Q  # noqa: E402
from shapely.geometry import LineString  # noqa: E402

ZONES = {'mcu': (58, 22, 85.6, 46), 'power': (0, 26, 31, 43.5)}
inside = lambda p, z: z[0] <= p[0] <= z[2] and z[1] <= p[1] <= z[3]


def measure(path):
    r = json.load(open(path)); segs = [(s[0], s[1], tuple(s[2]), tuple(s[3]), s[4]) for s in r['segs']]; chains = Q.chains(segs, r['vias']); out = {}
    for name, z in ZONES.items():
        s = [x for x in segs if inside(LineString(x[2:4]).centroid.coords[0], z)]; c = [x for x in chains if inside(x[2][0], z) or inside(x[2][-1], z)]; over = 0
        for _, _, p, _ in c:
            dx, dy = abs(p[0][0] - p[-1][0]), abs(p[0][1] - p[-1][1]); over += sum(math.dist(a, b) for a, b in zip(p, p[1:])) - max(dx, dy) - 0.4142 * min(dx, dy)
        out[name] = {'segments': len(s), 'length_mm': round(sum(math.dist(x[2], x[3]) for x in s)), 'short_segments': sum(math.dist(x[2], x[3]) < 0.3 for x in s), 'bends': sum(len(x[2]) - 2 for x in c),
                     'chains': len(c), 'excess_mm': round(over, 1), 'signal_vias': sum(v[0] not in Q.PLANE and inside(v[1:3], z) for v in r['vias'])}
    return out


def main(a):
    dst = a[a.index('--json') + 1] if '--json' in a else None; a = a[:a.index('--json')] if dst else a
    o = {'zones_mm': ZONES, 'excess_mm': 'track length above the shortest 45 degree path, summed over all chains', 'revisions': {k: measure(p) for k, p in (q.split('=') for q in a)}}
    print(json.dumps(o, indent=1))
    if dst:
        json.dump(o, open(dst, 'w'), indent=1)


if __name__ == '__main__':
    main(sys.argv[1:])
