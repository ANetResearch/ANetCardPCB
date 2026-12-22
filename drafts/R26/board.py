"""R26: places the new and moved parts of the audit and routes the changed nets on the finished R24 board (mm, origin lower-left).

    PYTHONPATH=<shapely, numpy> python3 drafts/R26/board.py route <routes.json> <plan.json> [svg prefix]
    python3 drafts/R26/board.py args <args.json> <synchronised folder project>
"""
import collections, copy, glob, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.dirname(HERE)
sys.path[:0] = [os.path.join(D, 'R24')]
import cob  # noqa: E402
import geom  # noqa: E402
import mech  # noqa: E402
F, rt = cob.F, cob.rt
from shapely.geometry import LineString, Point, Polygon, box  # noqa: E402
from shapely.ops import unary_union  # noqa: E402

# part: (x, y, rotation, reason, part it copies the land pattern from)
NEW = {'C130': (9.4, 37.0, 0, 'S1：VBUS 1 µF，紧邻 U5 8 脚', 'C61'), 'R117': (10.95, 37.6, 90, 'S1：VBUS 泄放电阻 2.2 kΩ', 'R11'),
       'C131': (73.68, 45.22, 0, 'P1：Flash 电源脚旁 100 nF', 'C2'), 'R119': (62.42, 49.2, 90, 'P3：功放旁的第二处音频地连接', 'R56'),
       'R118': (73.7, 26.0, 0, '滚轮按压上拉，靠近滚轮', 'R116')}
MOVE = {'C99': (33.25, 12.1, 0, 'P4：移至 U13 23 脚旁'), 'C97': (28.0, 7.95, 0, 'P4：移至 U13 39 脚旁'), 'C63': (61.15, 49.77, 0, 'P3：移近 U11 电源脚')}
NETS = {('Q5', '1'): 'VBUS', ('C130', '1'): 'VBUS', ('C130', '2'): 'GND', ('R117', '1'): 'VBUS', ('R117', '2'): 'GND', ('C131', '1'): 'VDD_SPI', ('C131', '2'): 'GND',
        ('R119', '1'): 'GND', ('R119', '2'): 'AU_GND', ('R118', '1'): 'IO19_WHEEL_SW', ('R118', '2'): 'SYS_3V3', ('SW3', 'S'): 'IO19_WHEEL_SW', ('U1', '25'): 'IO19_WHEEL_SW'}
WIDTH = {'VBUS': (0.305, 0.254, 0.203), '$6N72': (0.203, 0.152, 0.127), '$3N139': (0.4, 0.305, 0.203), 'SYS_3V3': (0.254, 0.203, 0.152), 'VREF': (0.203, 0.152), 'VDD_SPI': (0.254, 0.203, 0.152),
         'GND': (0.254, 0.2032), 'AU_GND': (0.305, 0.2032)}
AIM = {'C130': ('U5', '8'), 'R117': ('C130', '1'), 'C131': ('U4', '8'), 'R119': ('U11', '7'), 'R118': ('SW3', 'S'), 'C99': ('U13', '23'), 'C97': ('U13', '39'), 'C63': ('U11', '6')}
LAYERS = {geom.TOP: 0, geom.BOTTOM: 1, geom.MULTI: 2}


def load():
    b, place, pads, holes, geo = cob.load(); place = dict(place)
    for d, (x, y, r, _, src) in NEW.items():
        c = copy.copy(b.comps[src]); c.des = d; b.comps[d] = c; place[d] = (x, y, r, 1)
    for d, (x, y, r, _) in MOVE.items():
        place[d] = (x, y, r, 1)
    b.pad_nets.update(NETS); touched = {**NEW, **MOVE}; pads = [(d, n, NETS.get((d, n), net), l, p) for d, n, net, l, p in pads if d not in touched]
    for d in touched:
        x, y, r, l = place[d]; best = None
        for rot in (r, r + 180):
            g = b.comps[d].geometry(x, y, rot, l); ps = [(d, n, b.pad_nets.get((d, n)) or '', LAYERS[k], p) for n, k, p in g['pads'] if k in LAYERS]
            aim = next(p for p in pads if (p[0], p[1]) == AIM[d]); dist = min(Polygon(p[4]).distance(Polygon(aim[4])) for p in ps if p[2] == aim[2])
            if best is None or dist < best[0]:
                best = (dist, rot, ps, g)
        place[d] = (x, y, best[1], l); pads += best[2]; geo[d] = best[3]; print(d, 'to', '.'.join(AIM[d]), round(best[0], 2), 'mm between pads, rotation', best[1])
    return b, place, pads, holes, geo


def prune(segs, vias, pads, nets):
    """Remove track ends of these nets that no longer reach a pad, a via or another track; then vias left with one layer."""
    area = collections.defaultdict(list)
    for d, n, net, l, p in pads:
        if net in nets:
            area[net].append(({0, 1, 2} if l == 2 else {l}, Polygon(p).buffer(.01)))
    while True:
        copper = [(s[0], {s[1]}, LineString(s[2:4]).buffer(s[4] / 2 + .005), i) for i, s in enumerate(segs) if s[0] in nets]
        copper += [(v[0], {0, 1, 2}, Point(v[1:3]).buffer(v[3] / 2), -1) for v in vias if v[0] in nets] + [(n, ls, g, -2) for n, q in area.items() for ls, g in q]
        tree = F.STRtree([c[2] for c in copper])
        reach = lambda net, l, pt, me=None: any(copper[k][0] == net and l in copper[k][1] and (me is None or copper[k][3] != me) for k in tree.query(pt, predicate='intersects'))
        dead = {i for i, s in enumerate(segs) if s[0] in nets and not all(reach(s[0], s[1], Point(e), i) for e in s[2:4])}
        on = lambda v: {l for k in tree.query(Point(v[1:3]), predicate='intersects') if copper[k][0] == v[0] and copper[k][3] != -1 for l in copper[k][1]}
        gone = [v for v in vias if v[0] in nets and v[0] not in ('GND', 'AU_GND', 'SYS_3V3') and len(on(v)) < 2]
        if not dead and not gone:
            return segs, vias
        segs = [s for i, s in enumerate(segs) if i not in dead]; vias = [v for v in vias if v not in gone]


def pieces(net, segs, vias, pads, pours):
    """Connected copper of a net as [ {layer: area}, names of pads ]."""
    items = [({l}, LineString([p, q]).buffer(w / 2), None) for n, l, p, q, w in segs if n == net] + [({0, 1, 2}, Point(v[1:3]).buffer(v[3] / 2), None) for v in vias if v[0] == net]
    items += [({0, 1, 2} if l == 2 else {l}, Polygon(p), None if num == 'via' else f'{d}.{num}') for d, num, n, l, p in pads if n == net] + [(o.layers, o.geom, None) for o in pours if o.net == net]
    par = list(range(len(items)))

    def find(i):
        while par[i] != i:
            par[i] = par[par[i]]; i = par[i]
        return i
    tree = F.STRtree([g for _, g, _ in items])
    for i, (ls, g, _) in enumerate(items):
        for k in tree.query(g, predicate='intersects'):
            if k > i and ls & items[k][0]:
                par[find(i)] = find(int(k))
    if net == 'GND':                                    # one plane on L15 joins all vias
        v = [i for i, (ls, _, _) in enumerate(items) if len(ls) == 3]
        for i in v[1:]:
            par[find(i)] = find(v[0])
    out = collections.defaultdict(lambda: [collections.defaultdict(list), []])
    for i, (ls, g, name) in enumerate(items):
        q = out[find(i)]; [q[0][l].append(g) for l in ls]; q[1] += [name] if name else []
    return [({l: unary_union(g) for l, g in a.items()}, names) for a, names in out.values()]


def path_to(segs, vias, net, hit, width):
    run = hit[0]
    for a, c, t in zip(hit, hit[1:], hit[2:] + [None]):
        if a[2] != c[2]:
            vias.append((net, c[0], c[1], 0.5, 0.3)); run = c
        elif t is None or t[2] != c[2] or abs((c[0] - a[0]) * (t[1] - c[1]) - (c[1] - a[1]) * (t[0] - c[0])) > 1e-6:
            if math.dist(run[:2], c[:2]) > 1e-6:
                segs.append((net, c[2], tuple(run[:2]), tuple(c[:2]), width))
            run = c


def connect(segs, vias, st, pads, b):
    for _ in range(5):              # the check with the pours is slow: join every open net, then check once more
        objs = st + [F.track_obj(*s) for s in segs] + [F.via_obj(v) for v in vias]; bad, opens = F.verify(segs, vias, [], st, b); print('open nets:', {n: sorted(v, key=len)[:-1] for n, v in opens.items()}, 'violations', bad[:4])
        if not opens:
            return segs, vias
        pours = F.pour_pieces([F.Obj(o.net, o.kind, o.layers, o.area(), o.ref) for o in objs], b)        # full copper areas: the pours keep clear of the track edge
        for net in sorted(opens, key=lambda n: (n != 'VDD_SPI', n != 'IO19_WHEEL_SW', n in ('SYS_3V3', 'GND', 'AU_GND'), n)):
            while True:
                P = [q for q in pieces(net, segs, vias, pads, pours) if q[1]]; P.sort(key=lambda q: ('U1.25' not in q[1], len(q[1])))
                if len(P) < 2:
                    break
                start, goal = P[0], {l: unary_union([q[0][l] for q in P[1:] if l in q[0]]) for l in (0, 1, 2)}; world = F.World(st + [F.track_obj(*s) for s in segs] + [F.via_obj(v) for v in vias], 200)
                for w in WIDTH.get(net, (0.152, 0.127)):
                    hit = F.maze(world, net, dict(start[0]), goal, w, room=9 if net == 'IO19_WHEEL_SW' else 7)
                    if hit:
                        break
                if not hit:
                    sys.exit(f'no path for {net}: {start[1]}')
                n = len(vias); path_to(segs, vias, net, hit, w); print(f'  {net}: {start[1][:4]} joined, {w} mm wide, {len(vias) - n} vias')
    sys.exit('not finished')


def ground(segs, vias, st, pads, b):
    """A short track to a ground via for every new or moved part, so that none depends on a neck of the pour."""
    for d, n, net, l, poly in [p for p in pads if p[0] in {**NEW, **MOVE} and p[2] in ('GND', 'AU_GND')]:
        objs = st + [F.track_obj(*s) for s in segs] + [F.via_obj(v) for v in vias]; g = Polygon(poly); own = [v for v in vias if v[0] == net and Point(v[1:3]).distance(g) < 4]
        disc = unary_union([Point(v[1:3]).buffer(v[3] / 2) for v in own]); back = unary_union([o.geom for o in F.pour_pieces([o for o in objs if o.geom.distance(g) < 6], b) if o.net == net and 1 in o.layers and o.geom.area > 3])
        goal = {0: disc, 1: disc.union(back)}; world = F.World(objs, 20)
        for w in (0.254, 0.2032):
            hit = F.maze(world, net, {l: g}, goal, w, room=3)
            if hit:
                break
        if not hit:
            sys.exit(f'no ground path for {d}.{n}')
        k = len(vias); path_to(segs, vias, net, hit, w); print(f'  {d}.{n} {net}: {w} mm track, {len(vias) - k} new via')
    return segs, vias


def thermal(segs, vias, st, pads):
    """More ground vias at the charger, the NFC controller and the 3.3 V regulator."""
    w = F.World(st + [F.track_obj(*s) for s in segs] + [F.via_obj(v) for v in vias], 200); poly = {(p[0], p[1]): Polygon(p[4]) for p in pads}; smd = [Polygon(p[4]) for p in pads if p[3] == 0]
    for key, want, near, step in ((('U5', '9'), 2, 0, 0.05), (('U13', '41'), 9, 0, 0.1), (('U7', '2'), 6, 4.5, 0.1), (('U6', '2'), 3, 2.6, 0.1)):
        g = poly[key]; zone = g.buffer(near) if near else g.buffer(-0.1); x0, y0, x1, y1 = zone.bounds; c = g.centroid; n = 0
        pts = [Point(x0 + i * step, y0 + k * step) for i in range(int((x1 - x0) / step) + 1) for k in range(int((y1 - y0) / step) + 1)]
        pts = sorted((p for p in pts if zone.contains(p) and (near == 0 or all(q.distance(p) > 0.36 for q in smd))), key=lambda p: p.distance(c) if near else (round(-p.distance(c), 2), p.x))
        for p in pts:
            if n >= want:
                break
            if w.worst(p, 0.25, 'via', 'GND', {0, 1, 2}) > 0.01 and all(math.hypot(v[1] - p.x, v[2] - p.y) > (0.72 if near == 0 else 0.7) for v in vias):
                v = ('GND', round(p.x, 3), round(p.y, 3), 0.5, 0.3); vias.append(v); w.add(F.via_obj(v)); n += 1
        print('ground vias added at', '.'.join(key), n)
    return vias


def route(dst, plan, svg=None):
    r = json.load(open(os.path.join(D, 'R24', 'routes.json'))); b, place, pads, holes, _ = load(); st = F.static(b, pads, holes)
    segs = [(s[0], s[1], tuple(s[2]), tuple(s[3]), s[4]) for s in r['segs']]; vias = [tuple(v) for v in r['vias']]; before = len(segs), len(vias)
    q5 = Polygon(next(p[4] for p in pads if p[:2] == ('Q5', '1')))
    segs = [s for s in segs if not (s[0] == '$6N72' and s[1] == 0 and LineString(s[2:4]).buffer(s[4] / 2).distance(q5) < 0.12)]
    segs = [s for s in segs if not (s[0] == 'IO12_LCD_SCLK' and s[1] == 0 and min(s[2][0], s[3][0]) > 71.7 and min(s[2][1], s[3][1]) > 43.6)]      # passes between C131 and the flash, laid around them below
    b48 = lambda q: 74.05 < q[0] < 76.2 and 33.5 < q[1] < 35.1                                                    # pull-up end of the roller line B: makes room for GPIO19
    segs = [s for s in segs if not (s[0] == 'IO48_WHEEL_B' and b48(s[2]) and b48(s[3]))]; vias = [v for v in vias if not (v[0] == 'IO48_WHEEL_B' and b48(v[1:3]))]
    base = F.World(st, 10); hit = [s for s in segs if base.worst(LineString(s[2:4]), s[4] / 2, 'track', s[0], {s[1]}) < -0.002]; hv = [v for v in vias if base.worst(Point(v[1:3]), v[3] / 2, 'via', v[0], {0, 1, 2}) < -0.002]
    lands = unary_union([Polygon(p[4]) for p in pads if p[0] in {**NEW, **MOVE}]); hit = [s for s in hit if lands.distance(LineString(s[2:4])) < 0.6]; hv = [v for v in hv if lands.distance(Point(v[1:3])) < 0.8]; print('crossed by the new lands:', sorted({s[0] for s in hit}), 'vias', [v[:3] for v in hv])
    segs = [s for s in segs if s not in hit]; vias = [v for v in vias if v not in hv]
    plane = {'GND', 'AU_GND', 'SYS_3V3'}; old = [(p[2], Polygon(p[4]).buffer(.03)) for p in cob.load()[2] if p[0] in {*MOVE, 'C130'}]; new = [(p[2], Polygon(p[4])) for p in pads]
    stub = lambda s: s[0] in plane and s[1] == 0 and any(n == s[0] and g.contains(Point(e)) for n, g in old for e in s[2:4]) and not any(n == s[0] and g.contains(Point(e)) for n, g in new for e in s[2:4])
    segs = [s for s in segs if not stub(s)]; nets = {'$6N72', 'VBUS', '$3N139', 'VREF', 'VDD_SPI', 'IO48_WHEEL_B'} | {s[0] for s in hit} - plane
    segs, vias = prune(segs, vias, pads, nets); print('kept', len(segs), len(vias), 'of', before)
    segs, vias = connect(segs, vias, st, pads, b); vias = thermal(segs, vias, st, pads); segs, vias = ground(segs, vias, st, pads, b); segs, vias = connect(segs, vias, st, pads, b)
    tears = F.teardrops(segs, vias, st, [F.track_obj(*s) for s in segs]); bad, opens = F.verify(segs, vias, tears, st, b)
    print('segments', len(segs), 'vias', len(vias), 'teardrops', len(tears), 'violations', len(bad), bad[:8], 'open', opens)
    if svg:
        F.svg(b, pads, segs, vias, tears, svg + '-front.svg', 0); F.svg(b, pads, segs, vias, tears, svg + '-back.svg', 1)
    if bad or opens:
        sys.exit(1)
    json.dump({'segs': segs, 'vias': vias, 'tears': [[n, l, p, q if isinstance(q, str) else ['via', int(q[1])], si] for n, l, _, p, q, si in tears], 'open': {}}, open(dst, 'w'))
    old = {i['des']: i for i in json.load(open(os.path.join(D, 'R25', 'plan-r25.json'), encoding='utf-8'))}
    for d, v in {**NEW, **MOVE}.items():
        x, y, rot, l = place[d]; old[d] = {**old.get(d, old['C99']), 'des': d, 'x': x, 'y': y, 'rot': rot % 360, 'layer': l, 'mode': 'origin', 'src': v[3]}
    json.dump(list(old.values()), open(plan, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


def args(dst, folder):
    """Editor arguments; `folder` is the synchronised project, whose new parts get hidden designators like the other small parts."""
    cob.export_args.main(os.path.join(HERE, 'routes.json'), dst); full = json.load(open(dst)); cob.args(dst); a = json.load(open(dst))
    a.update({k: full[k] for k in ('segs', 'vias', 'tears')}); a['strings'] = [[*s[:3], s[3].replace('R24', 'R26'), *s[4:]] for s in a['strings']]
    ids = {}
    for l in open(glob.glob(os.path.join(folder, '**', '*.epcb2'), recursive=True)[0], encoding='utf-8'):
        if l.startswith('{"type":"ATTR"') and '"key":"Designator"' in l:
            h, b = l.rstrip()[:-1].split('||', 1); ids[json.loads(b)['value']] = json.loads(h)['id']
    a['edit'] = [e for e in a['edit'] if e[0] != 'ATTR' or e[1] in ids.values()] + [['ATTR', ids[d], {'valueVisible': False}] for d in NEW]; json.dump(a, open(dst, 'w'))


if __name__ == '__main__':
    {'route': route, 'args': args}[sys.argv[1]](*sys.argv[2:])
