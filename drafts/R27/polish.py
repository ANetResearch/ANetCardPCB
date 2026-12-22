"""R27: turns the router output into finished copper. No track is widened to fill a gap: every chain has the width of its net class, with
at most one neck at each end.

    PYTHONPATH=<shapely, numpy> python3 drafts/R27/polish.py raw.json routes.json [svg prefix]
"""
import collections, json, math, sys
import lay27 as L
F, rt, cf = L.F, L.rt, L.cf
from shapely.geometry import LineString, Point, Polygon  # noqa: E402
sys.path.insert(0, L.os.path.join(rt.ROOT, 'tools', 'eda'))
import route_quality as Q  # noqa: E402
VIA = (0.5, 0.3); BEND = float(L.os.environ.get('BEND', '0.8'))


def width(n):
    return cf.WIDTH.get(n, cf.SIGNAL)


def bends(pts):
    c = 0
    for a, b, d in zip(pts, pts[1:], pts[2:]):
        t = abs((math.degrees(math.atan2(d[1] - b[1], d[0] - b[0]) - math.atan2(b[1] - a[1], b[0] - a[0])) + 180) % 360 - 180)
        c += 0 if t < 1 else BEND if t < 50 else 3 * BEND if t < 95 else 40
    return c


def cost(pts):
    return sum(math.dist(p, q) for p, q in zip(pts, pts[1:])) + bends(pts)


def tidy(pts):
    out = [pts[0]]
    for p in pts[1:]:
        if math.dist(p, out[-1]) < 1e-6:
            continue
        if len(out) > 1:
            a, b = out[-2], out[-1]; u, v = (b[0] - a[0], b[1] - a[1]), (p[0] - b[0], p[1] - b[1])
            if abs(u[0] * v[1] - u[1] * v[0]) < 1e-6 * (math.hypot(*u) * math.hypot(*v) + 1e-9) + 1e-9 and u[0] * v[0] + u[1] * v[1] > 0:
                out[-1] = p; continue
        out.append(p)
    return out


def split(segs, vias, pads):
    """Chains between pads, vias and junctions; the tracks routed by hand stay out."""
    free = [(n, l, tuple(p), tuple(q), w) for n, l, p, q, w in segs]; ends = collections.defaultdict(int)
    # cut tracks where another one of the net ends on them
    pts = collections.defaultdict(set)
    for n, l, p, q, w in free:
        pts[n, l] |= {p, q}
    for v in vias:
        for l in (0, 1, 2):
            pts[v[0], l].add((v[1], v[2]))
    cut = []
    for n, l, p, q, w in free:
        d = math.dist(p, q); mid = sorted((math.dist(p, m), m) for m in pts[n, l] if m not in (p, q) and abs(math.dist(p, m) + math.dist(m, q) - d) < 1e-4); run = [p] + [m for _, m in mid] + [q]
        cut += [(n, l, a, b, w) for a, b in zip(run, run[1:]) if math.dist(a, b) > 1e-6]
    uniq = {}
    for n, l, p, q, w in cut:
        k = (n, l, *sorted((p, q))); uniq[k] = max(uniq.get(k, 0), w)
    out = [[n, l, tidy(p)] for n, l, p, _ in Q.chains([(n, l, p, q, w) for (n, l, p, q), w in uniq.items()], vias)]
    # a pad crossed by a chain is a stop as well: the chain ends at the point nearest to the pad centre
    own = collections.defaultdict(list)
    for d, num, n, l, p in pads:
        for k in ((0, 1, 2) if l == 2 else (l,)):
            own[n, k].append(Polygon(p))
    todo, done = out, []
    while todo:
        n, l, t = todo.pop(); ln = LineString(t) if len(t) > 1 else None
        if ln is None or ln.length < 1e-4:
            continue
        for g in own[n, l]:
            if ln.distance(g) > 0 or g.distance(Point(t[0])) < 1e-6 or g.distance(Point(t[-1])) < 1e-6:
                continue
            s = ln.project(g.centroid)
            if 1e-3 < s < ln.length - 1e-3:
                todo += [[n, l, part(t, 0, s)], [n, l, part(t, s, ln.length)]]; break
        else:
            done.append([n, l, t])
    return done


def clear(w, n, l, o, half):
    """Legality of a new piece `o` of a chain; a later revision may ask for more room."""
    return w.worst(LineString(o), half, 'track', n, {l}) > -F.EPS


def smooth(ch, base, vias):
    """Replace parts of a chain by the 45 degree connection with the lowest cost of length and bends."""
    w = F.World(base + [F.via_obj(v) for v in vias], 60000); ids = [[w.add(F.track_obj(n, l, p, q, width(n)[1])) for p, q in zip(t, t[1:])] for n, l, t in ch]
    for sweep in range(6):
        gain = 0
        for k, (n, l, pts) in enumerate(ch):
            main, half = options(n, l, pts)[0][0] / 2, width(n)[1] / 2; e0, e1 = pts[0], pts[-1]
            if main > width(n)[0] / 2 and w.worst(LineString(pts), main, 'track', n, {l}) < 0:
                main = width(n)[0] / 2
            near = lambda o: all(math.dist(p, e0) < 1.5 for p in o) or all(math.dist(p, e1) < 1.5 for p in o)          # only the ends may become narrower
            best = pts; c0 = cost(pts); again = True
            while again and len(best) > 2:
                again = False; cand = None
                for i in range(len(best) - 1):
                    for j in range(len(best) - 1, i + 1, -1):
                        opts = list(F.octi(best[i], best[j]))
                        # slide: the diagonal may also sit between two straight parts
                        a, b = best[i], best[j]; dx, dy = b[0] - a[0], b[1] - a[1]; m = min(abs(dx), abs(dy)); sx, sy = math.copysign(1, dx), math.copysign(1, dy); rest = max(abs(dx), abs(dy)) - m
                        if m > 1e-3 and rest > 0.2:
                            for f in (0.5, 0.2, 0.8):
                                s = rest * f; u = (sx * s, 0) if abs(dx) > abs(dy) else (0, sy * s); p1 = (a[0] + u[0], a[1] + u[1]); opts.append([a, p1, (p1[0] + sx * m, p1[1] + sy * m), b])
                        for o in opts:
                            t = tidy(best[:i] + o + best[j + 1:]); c = cost(t)
                            if c < c0 - 1e-3 and (cand is None or c < cand[0]) and clear(w, n, l, o, half if near(o) else main):
                                cand = (c, t)
                if cand:
                    gain += c0 - cand[0]; c0, best = cand; again = True
            if best is not pts:
                ch[k][2] = best
                for i in ids[k]:
                    w.drop(i)
                ids[k] = [w.add(F.track_obj(n, l, p, q, width(n)[1])) for p, q in zip(best, best[1:])]
        print('  smooth', sweep, round(gain, 1), flush=True)
        if gain < 0.5:
            break
    return ch


def trim(ch, pads):
    """A bend inside the pad where the chain ends serves nothing: the chain ends at that bend instead."""
    own = collections.defaultdict(list); n0 = 0
    for d, num, n, l, p in pads:
        for k in ((0, 1, 2) if l == 2 else (l,)):
            own[n, k].append(Polygon(p).buffer(-0.06))
    for c in ch:
        for _ in (0, 1):
            t = c[2]; g = next((g for g in own[c[0], c[1]] if g.buffer(0.07).contains(Point(t[0]))), None)
            while g is not None and len(t) > 2 and g.contains(Point(t[1])):
                t = t[1:]; n0 += 1
            c[2] = t[::-1]
    print('  bends inside pads removed', n0); return ch


def at(pts, s):
    for p, q in zip(pts, pts[1:]):
        d = math.dist(p, q)
        if s <= d + 1e-9:
            return (p[0] + (q[0] - p[0]) * s / d, p[1] + (q[1] - p[1]) * s / d)
        s -= d
    return pts[-1]


def part(pts, a, b):
    out, s = [at(pts, a)], 0            # the part of a polyline between two lengths
    for p, q in zip(pts, pts[1:]):
        s += math.dist(p, q)
        if a + 1e-6 < s < b - 1e-6:
            out.append(q)
    return tidy(out + [at(pts, b)])


def options(n, l, pts):
    """Main and neck width; the 15 um copper of L16 gets twice the width of the 35 um outer layers for a supply feed."""
    w = width(n); return [(2 * w[0], w[0]), w] if l == 2 and n in L.POWER and not L.NARROW.intersects(LineString(pts)) else [w]


def widths(ch, base, vias):
    """Class width for the whole chain; else one neck at an end, as short as clearance allows; else the neck width throughout."""
    w = F.World(base + [F.via_obj(v) for v in vias], 60000); ids = [[w.add(F.track_obj(n, l, p, q, width(n)[1])) for p, q in zip(t, t[1:])] for n, l, t in ch]; out = [None] * len(ch); stat = collections.Counter()
    order = sorted(range(len(ch)), key=lambda k: -width(ch[k][0])[0])
    for k in order:
        n, l, pts = ch[k]; L_ = sum(math.dist(p, q) for p, q in zip(pts, pts[1:])); runs = [(pts, width(n)[1])]
        for main, neck in options(n, l, pts):
            if main <= neck:
                break
            fits = lambda a, b, w_=main: w.worst(LineString(part(pts, a, b)), w_ / 2, 'track', n, {l}) > 0; hit = None
            steps = [0, 0.3, 0.5, 0.7, 0.9, 1.2, 1.5, 2.0]
            for a, b in sorted(((a, b) for a in steps for b in steps if L_ - a - b > max(0.6, 0.3 * L_) or a + b == 0), key=lambda t: (t[0] + t[1], (t[0] > 0) + (t[1] > 0))):
                if fits(a, L_ - b) and (a + b == 0 or fits(0, L_, neck)):
                    hit = (a, b); break
            if hit:
                a, b = hit; runs = ([(part(pts, 0, a), neck)] if a else []) + [(part(pts, a, L_ - b), main)] + ([(part(pts, L_ - b, L_), neck)] if b else [])
                break
        stat['one width' if len(runs) == 1 else 'necked'] += 1
        for i in ids[k]:
            w.drop(i)
        for p, v in runs:
            for a, b in zip(p, p[1:]):
                w.add(F.track_obj(n, l, a, b, v))
        out[k] = [(n, l, a, b, v) for p, v in runs for a, b in zip(p, p[1:])]
    print('  widths', dict(stat)); return [s for q in out for s in q]


def close(segs, vias, held, limit=0.61):
    """Two vias of one net closer than the drill spacing become one, linked by 45 degree tracks on the layers of the other."""
    held = {tuple(v) for v in held}; out = []
    for v in sorted(vias, key=lambda v: v[:3] not in held):
        k = next((u for u in out if u[0] == v[0] and math.dist(u[1:3], v[1:3]) < limit), None)
        if k is None:
            out.append(v); continue
        for l in {s[1] for s in segs if s[0] == v[0] and min(math.dist(s[2], v[1:3]), math.dist(s[3], v[1:3])) < 0.002}:
            p = next(iter(F.octi(v[1:3], k[1:3]))); segs += [(v[0], l, tuple(a), tuple(c), width(v[0])[1]) for a, c in zip(p, p[1:])]
        print('  merged via', v[:3])
    return segs, out


def loose(segs, vias, pads):
    """Remove tracks that end nowhere and signal vias that join one layer only."""
    a, v = L.r26.prune(segs, vias, pads, {p[2] for p in pads if p[2]} - F.HANDS)
    return a + [s for s in segs if s[0] == 'SYS_3V3' and s[1] == 2 and s not in a], v         # the reserved lane on L16 ends on the pour


def links(segs, vias, base, pads):
    """Two ground vias within 1.6 mm on both sides of the resistors that join audio ground and main ground."""
    w = F.World(base + [F.track_obj(*s) for s in segs] + [F.via_obj(v) for v in vias], 50); au = F.Polygon(cf.AU_ISLAND).buffer(-0.3); far = F.Polygon(cf.AU_ISLAND).buffer(0.55)
    for key in (('R56', '1'), ('R56', '2'), ('R119', '1'), ('R119', '2')):
        d, num, net, l, poly = next(p for p in pads if p[:2] == key); g = Polygon(poly); c = g.centroid; have = sum(v[0] == net and g.distance(Point(v[1:3])) < 1.6 for v in vias)
        for r, k in ((r, k) for r in (0.75, 0.9, 1.05, 1.2, 1.4, 1.6) for k in range(24)):
            if have >= 2:
                break
            p = Point(c.x + r * math.cos(k * math.pi / 12), c.y + r * math.sin(k * math.pi / 12))
            if (au.contains(p) if net == 'AU_GND' else not far.contains(p)) and w.worst(p, 0.25, 'via', net, {0, 1, 2}) > 0.01 and all(math.dist(v[1:3], p.coords[0]) > 0.7 for v in vias) and all(o.geom.distance(p) > 0.36 for o in base if o.kind == 'smd'):
                v = (net, round(p.x, 3), round(p.y, 3), *VIA); vias.append(v); w.add(F.via_obj(v)); have += 1
        print('  ground vias at', '.'.join(key), net, have)


def finish(segs, vias, base, pads, b):
    segs, vias = loose(segs, vias, pads); L.r26.thermal(segs, vias, base, pads); links(segs, vias, base, pads)
    L.r26.WIDTH = collections.defaultdict(lambda: (L.SIG,), {n: tuple(dict.fromkeys(w)) for n, w in cf.WIDTH.items()})
    segs, vias = L.r26.connect(segs, vias, base, pads, b)
    st = [(n, x, y, *VIA) for n, x, y, _, _ in F.stitch(vias, base, [F.track_obj(*s) for s in segs], b)]; print('  stitching vias', len(st))
    return L.r26.connect(segs, vias + st, base, pads, b)


def nudge(segs, vias, base, b):
    """Grid rounding leaves a few micrometres: move such a track sideways. Its width stays."""
    for _ in range(4):
        bad = [v for v in F.verify(segs, vias, [], base, b)[0] if v[0] != 'drill' and v[1] == 'track' and v[0] > -0.006]
        if not bad:
            break
        for d, _, n, kind, _, ref, c in bad:
            i = min((i for i, s in enumerate(segs) if s[0] == n), key=lambda i: LineString(segs[i][2:4]).centroid.distance(Point(c))); _, l, p, q, w = segs[i]; m = LineString([p, q])
            obs = Point(vias[ref][1:3]) if kind == 'via' else LineString(segs[ref][2:4]) if kind == 'track' else next(o.geom for o in base if o.ref == ref)
            f = lambda k: LineString([(p[0] + k * u[0], p[1] + k * u[1]), (q[0] + k * u[0], q[1] + k * u[1])]); h = math.dist(p, q); u = (-(q[1] - p[1]) / h, (q[0] - p[0]) / h); k = 0.001 - d
            k = k if f(k).distance(obs) > m.distance(obs) else -k; new = {e: (e[0] + k * u[0], e[1] + k * u[1]) for e in (p, q)}
            segs = [(s[0], s[1], new.get(s[2], s[2]), new.get(s[3], s[3]), s[4]) if s[0] == n and s[1] == l else s for s in segs]
    return segs


def main(src, dst, svg=None):
    b, _, pads, holes, _ = L.load(); raw = json.load(open(src)); base = F.static(b, pads, holes); hs, hv = rt.hand(); hand = [(n, l, (a, c), (d, e), w) for n, l, a, c, d, e, w in hs]
    vias = sorted({(n, x, y, *VIA) for n, x, y in map(tuple, raw['vias'])} | {(n, x, y, *VIA) for n, x, y in hv}); segs = [(n, l, (a, c), (d, e), w) for n, l, a, c, d, e, w in raw['segs']]
    segs, vias = close(segs, vias, hv); fixed = base + [F.track_obj(*s) for s in hand]; ch = [[n, l, p] for n, l, p in map(tuple, split(segs, vias, pads))]; print('chains', len(ch))
    ch = trim(smooth(trim(ch, pads), fixed, vias), pads); segs = [tuple(s) for s in F.chamfer(widths(ch, fixed, vias) + hand, vias, base)]; vias = [tuple(v) for v in vias]
    segs, vias = finish(nudge(segs, vias, base, b), vias, base, pads, b)
    tears = F.teardrops(segs, vias, base, [F.track_obj(*s) for s in segs]); bad, opens = F.verify(segs, vias, tears, base, b); print('segments', len(segs), 'vias', len(vias), 'violations', len(bad), 'open', len(opens))
    for v in bad[:20]:
        print('  ', v)
    for n, g in sorted(opens.items()):
        print('   open', n, ' | '.join(' '.join(x[:4]) + (f' +{len(x) - 4}' if len(x) > 4 else '') for x in sorted(g, key=len)))
    json.dump({'segs': segs, 'vias': vias, 'tears': [[n, l, p, r if isinstance(r, str) else ['via', int(r[1])], si] for n, l, _, p, r, si in tears], 'open': {}}, open(dst, 'w'))
    if svg:
        F.svg(b, pads, segs, vias, tears, svg + '-front.svg', 0); F.svg(b, pads, segs, vias, tears, svg + '-back.svg', 1)
    m, _ = Q.report(json.load(open(dst)))
    for k, v in m.items():
        print(f'{k:24} {v}')


if __name__ == '__main__':
    main(*sys.argv[1:])
