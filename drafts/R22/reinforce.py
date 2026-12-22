"""Supply improvements on a finished routing: parallel copper and vias from the 3.3 V
regulator to the main SYS_3V3 copper. Teardrops are rebuilt and the result is verified.

    python3 drafts/R22/reinforce.py finished.json --out routes.json
"""
import argparse, json, math
import finish as F, route as rt
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

NET = 'SYS_3V3'


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('--out'); ap.add_argument('--svg'); a = ap.parse_args()
    f = json.load(open(a.src)); b, _, pads, holes, _ = rt.load(); base = F.static(b, pads, holes)
    segs = [(s[0], s[1], tuple(s[2]), tuple(s[3]), s[4]) for s in f['segs']]; vias = [tuple(v) for v in f['vias']]
    tears = [(n, l, Polygon(p), p, r, i) for n, l, p, r, i in f['tears']]
    pad = next(Polygon(p[4]) for p in pads if p[0] == 'U7' and p[1] == '5'); cap = next(Polygon(p[4]) for p in pads if p[0] == 'C29' and p[2] == NET)
    smd = unary_union([o.geom for o in base if o.kind == 'smd' and 0 in o.layers]).buffer(0.31)
    made = []

    def lay(hit, w, net):
        run = [hit[0]]
        for u, v, t in zip(hit, hit[1:], hit[2:] + [None]):
            if u[2] != v[2]:
                vias.append((net, v[0], v[1], 0.5, 0.3)); run = [v]
            elif t is None or t[2] != v[2] or abs((t[0] - v[0]) - (v[0] - u[0])) + abs((t[1] - v[1]) - (v[1] - u[1])) > 1e-6:
                segs.append((net, v[2], run[0][:2], v[:2], w)); run = [v]

    def grow(start, goal_of, widths, count, room):
        done = 0
        while done < count:
            objs = base + [F.track_obj(*s) for s in segs] + [F.via_obj(v) for v in vias] + [F.Obj(t[0], 'tear', {t[1]}, t[2]) for t in tears]
            world = F.World(objs, 50); solid = [F.Obj(o.net, o.kind, o.layers, o.area(), o.ref) for o in objs]
            pcs = [z.geom for z in F.pour_pieces(solid, b) if z.net == NET and 2 in z.layers]
            novia = unary_union([Point(v[1], v[2]).buffer(0.63) for v in vias] + [smd]); goal = goal_of(pcs).difference(novia)
            for w in widths:
                hit = F.maze(world, NET, start, {2: goal.buffer(-0.3)}, w, room=room, novia=novia)
                if hit:
                    break
            if not hit:
                break
            lay(hit, w, NET)
            done += 1; made.append((w, [round(c, 2) for c in (*hit[0][:2], *hit[-1][:2])])); print('path', made[-1], 'length', round(sum(math.dist(p[:2], q[:2]) for p, q in zip(hit, hit[1:])), 2), flush=True)
        return done
    big = lambda pcs: max(pcs, key=lambda g: g.area)
    near = lambda pcs: unary_union([g for g in pcs if g.distance(pad) < 2 and g.area < 200])
    grow({0: unary_union([pad, cap])}, big, (0.5, 0.4, 0.3), 2, 7)               # regulator straight to the main copper
    grow({0: unary_union([pad, cap])}, near, (0.5, 0.4, 0.3), 1, 4)              # second via into the copper next to the regulator
    segs = F.chamfer(segs, vias, base)
    tears = F.teardrops(segs, vias, base, [F.track_obj(*s) for s in segs])
    bad, opens = F.verify(segs, vias, tears, base, b)
    print('segments', len(segs), 'vias', len(vias), 'teardrops', len(tears), 'violations', bad, 'open', opens)
    if a.out and not bad and not opens:
        json.dump({'segs': segs, 'vias': vias, 'tears': [[n, l, poly, ref if isinstance(ref, str) else ['via', int(ref[1])], si] for n, l, _, poly, ref, si in tears], 'open': {}}, open(a.out, 'w'))
    if a.svg:
        F.svg(b, pads, segs, vias, tears, a.svg + '-front.svg', 0); F.svg(b, pads, segs, vias, tears, a.svg + '-back.svg', 1)


if __name__ == '__main__':
    main()
