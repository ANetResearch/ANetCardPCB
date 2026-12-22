"""Shorten the TF clock on the finished board: its long section (R9 to J1.5) is taken out and laid again on the shortest free path.
Also gives the hole of SCREW1 the full clearance: RESET passes it on one 45-degree segment, the TF_CD_N via moves away from it.

    python3 drafts/R23/reclock.py finished.json out.json
"""
import json, math, sys
import finish as F, route as rt
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
NET, WIDTH = 'IO21_TF_SCLK_R', 0.127


def clear_screw1(segs, vias):
    near = lambda p: 82.30 < p[0] < 83.47 and 50.55 < p[1] < 51.88
    segs = [s for s in segs if not (s[0] == 'RESET' and s[1] == 0 and near(s[2]) and near(s[3]))]
    path = [(82.314, 51.867), (82.3847, 51.867), (83.462, 50.7897), (83.462, 50.565)]
    segs += [('RESET', 0, a, c, 0.127) for a, c in zip(path, path[1:])]
    old = next(v for v in vias if v[0] == 'TF_CD_N' and math.dist(v[1:3], (81.089, 48.038)) < 0.03); new = (old[1], 48.003)
    at = lambda q: new if math.dist(q, old[1:3]) < 0.002 else q
    return [(s[0], s[1], at(s[2]), at(s[3]), s[4]) if s[0] == 'TF_CD_N' else s for s in segs], [(v[0], *new, *v[3:]) if v is old else v for v in vias]


def main(src, dst):
    d = json.load(open(src)); b, _, pads, holes, _ = rt.load(); base = F.static(b, pads, holes)
    segs = [(s[0], s[1], tuple(s[2]), tuple(s[3]), s[4]) for s in d['segs']]; vias = [tuple(v) for v in d['vias']]
    pad = lambda r, n: next(Polygon(p[4]) for p in pads if p[0] == r and p[1] == n); size = lambda q: sum(math.dist(s[2], s[3]) for s in q if s[0] == NET)
    keep = [s for s in segs if s[0] == NET and s[1] == 1 and max(s[2][0], s[3][0]) < 67.0 and max(s[2][1], s[3][1]) < 38.7]      # J1.5 to its ESD diode
    old = size(segs); segs = [s for s in segs if s[0] != NET] + keep; vias = [v for v in vias if v[0] != NET]
    world = F.World(base + [F.track_obj(*s) for s in segs] + [F.via_obj(v) for v in vias], 100)
    hit = F.maze(world, NET, {1: pad('R9', '1')}, {1: unary_union([pad('J1', '5'), pad('D12', '1')] + [LineString(s[2:4]).buffer(s[4] / 2) for s in keep])}, WIDTH, room=9)
    if not hit:
        sys.exit('no path')
    run = [hit[0]]
    for u, v, t in zip(hit, hit[1:], hit[2:] + [None]):
        if u[2] != v[2]:
            vias.append((NET, v[0], v[1], 0.5, 0.3)); run = [v]
        elif t is None or t[2] != v[2] or abs((t[0] - v[0]) - (v[0] - u[0])) + abs((t[1] - v[1]) - (v[1] - u[1])) > 1e-6:
            segs.append((NET, v[2], run[0][:2], v[:2], WIDTH)); run = [v]
    segs = F.chamfer(segs, vias, base); segs, vias = clear_screw1(segs, vias); print(f'{NET}: {old:.1f} -> {size(segs):.1f} mm')
    json.dump({'segs': segs, 'vias': vias}, open(dst, 'w'))


if __name__ == '__main__':
    main(*sys.argv[1:])
