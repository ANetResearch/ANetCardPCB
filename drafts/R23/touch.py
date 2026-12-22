"""Last step of the routing: removes the micrometre roundings that remain against the clearance rules, rebuilds the teardrops
and writes the result only when it has no violation and no open connection.

    python3 drafts/R23/touch.py finished.json drafts/R23/routes.json [svg prefix]
"""
import json, math, sys
import finish as F, route as rt
from shapely.geometry import LineString, Point


def main(src, dst, svg=None):
    d = json.load(open(src)); b, _, pads, holes, _ = rt.load(); base = F.static(b, pads, holes); shape = {o.ref: o.geom for o in base}
    segs = [(s[0], s[1], tuple(s[2]), tuple(s[3]), s[4]) for s in d['segs']]; vias = [tuple(v) for v in d['vias']]
    for _ in range(5):
        tears = F.teardrops(segs, vias, base, [F.track_obj(*s) for s in segs]); bad, opens = F.verify(segs, vias, tears, base, b)
        print('violations', len(bad), 'open', len(opens), bad[:4])
        for v in bad:
            if v[0] == 'drill' or v[0] < -0.02:
                continue                    # not a rounding: left for the final check to reject
            c = Point(v[-1]); own = lambda items, f: min((i for i, s in enumerate(items) if s[0] == v[2]), key=lambda i: f(items[i]).distance(c))
            if v[1] == 'track':             # narrow the segment
                i = own(segs, lambda s: LineString(s[2:4]).centroid); segs[i] = (*segs[i][:4], round(segs[i][4] + 2 * v[0] - 0.004, 4))
            elif v[1] == 'via':             # move the via and the track ends on it away from the obstacle
                i = own(vias, lambda s: Point(s[1:3])); n, x, y, dia, h = vias[i]; q = shape[v[5]].centroid if v[5] in shape else c
                k = math.hypot(x - q.x, y - q.y) or 1; new = (x + (x - q.x) / k * (0.002 - v[0]), y + (y - q.y) / k * (0.002 - v[0])); vias[i] = (n, *new, dia, h)
                at = lambda p: new if math.dist(p, (x, y)) < 0.002 else p
                segs = [(s[0], s[1], at(s[2]), at(s[3]), s[4]) if s[0] == n else s for s in segs]
        if not bad:
            break
    print('segments', len(segs), 'vias', len(vias), 'teardrops', len(tears), 'violations', len(bad), 'open', opens)
    if bad or opens:
        sys.exit(1)
    json.dump({'segs': segs, 'vias': vias, 'tears': [[n, l, p, r if isinstance(r, str) else ['via', int(r[1])], si] for n, l, _, p, r, si in tears], 'open': {}}, open(dst, 'w'))
    if svg:
        F.svg(b, pads, segs, vias, tears, svg + '-front.svg', 0); F.svg(b, pads, segs, vias, tears, svg + '-back.svg', 1)


if __name__ == '__main__':
    main(*sys.argv[1:])
