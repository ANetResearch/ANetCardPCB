"""R28: finishing step of R27, extended by `settle`: vias, junctions and the points where a track enters a pad move by a few tenths of a
millimetre when that removes a short piece, a bend or a detour. Vias added later keep their hole out of solder pads.

    PYTHONPATH=<shapely, numpy>:tools/eda:drafts/R27 python3 drafts/R28/polish.py raw.json routes.json [svg prefix]
"""
import collections, itertools, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(HERE, '..', 'R27'), os.path.join(HERE, '..', '..', 'tools', 'eda')]
import polish as P  # noqa: E402
from shapely.geometry import LineString, Point, Polygon, box  # noqa: E402
from shapely.ops import unary_union  # noqa: E402
L, F, Q, cf = P.L, P.F, P.Q, P.cf
SHORT = 0.6                                                     # mm: price of a piece of no length, falling to zero at 0.3 mm
THIN = box(12.0, 30.6, 24.8, 43.0)                              # headphone corner: the only place where a supply feed on L16 may have 0.5 mm
feed = lambda n, l: l == 2 and n in L.POWER
ACUTE = 8.0                                                     # price of tracks that meet at less than 90 degrees
heading = lambda t: round(math.degrees(math.atan2(t[1][1] - t[0][1], t[1][0] - t[0][0])))
length = lambda t: sum(math.dist(p, q) for p, q in zip(t, t[1:]))


def cost(pts):
    return length(pts) + P.bends(pts) + sum(SHORT * (1 - math.dist(p, q) / 0.3) for p, q in zip(pts, pts[1:]) if math.dist(p, q) < 0.3)


def clear(w, n, l, o, half):
    if not feed(n, l):
        return w.worst(LineString(o), half, 'track', n, {l}) > -F.EPS
    return all(w.worst(LineString(q), 0.25 if THIN.intersects(LineString(q)) else 0.5, 'track', n, {l}) > -F.EPS for q in zip(o, o[1:]))


def slide(w, n, l, t):
    """Move inner straight pieces of a supply feed sideways, by 0.4 mm at most, until they have room for 1.0 mm. Directions stay."""
    room = lambda p, q: min(0.0, w.worst(LineString([p, q]), 0.5, 'track', n, {l}))

    def meet(a, u, b, v):
        d = u[0] * v[1] - u[1] * v[0]
        if abs(d) < 1e-6:
            return None
        k = ((b[0] - a[0]) * v[1] - (b[1] - a[1]) * v[0]) / d; return a[0] + k * u[0], a[1] + k * u[1]
    for _ in range(3):
        moved = False
        for k in range(1, len(t) - 2):
            a, p, q, z = t[k - 1:k + 3]; c = room(p, q)
            if c > -F.EPS or math.dist(p, q) < 0.8:
                continue
            h = math.dist(p, q); u = ((q[0] - p[0]) / h, (q[1] - p[1]) / h); old = [room(a, p), c, room(q, z)]; hit = None
            for i in range(1, 41):
                for d in (0.01 * i, -0.01 * i):
                    m = (p[0] - u[1] * d, p[1] + u[0] * d); p1, q1 = meet(m, u, a, (p[0] - a[0], p[1] - a[1])), meet(m, u, z, (q[0] - z[0], q[1] - z[1]))
                    if not p1 or not q1 or (p1[0] - a[0]) * (p[0] - a[0]) + (p1[1] - a[1]) * (p[1] - a[1]) <= 0 or (q1[0] - z[0]) * (q[0] - z[0]) + (q1[1] - z[1]) * (q[1] - z[1]) <= 0 or (q1[0] - p1[0]) * u[0] + (q1[1] - p1[1]) * u[1] <= 0:
                        continue
                    new = [room(a, p1), room(p1, q1), room(q1, z)]
                    if new[1] > -F.EPS and new[0] >= min(old[0], 0) - 1e-6 and new[2] >= min(old[2], 0) - 1e-6 and all(w.worst(LineString(e), 0.25, 'track', n, {l}) > -F.EPS for e in ((a, p1), (q1, z))):
                        hit = (p1, q1); break
                if hit:
                    break
            if hit:
                t = t[:k] + list(hit) + t[k + 2:]; moved = True
        if not moved:
            break
    return t


def widths(ch, base, vias):
    """Supply feeds on L16: 1.0 mm for every straight piece that has the room, else 0.5 mm. All other chains as in R27."""
    lanes = [c for c in ch if feed(c[0], c[1])]; w = F.World(base + [F.via_obj(v) for v in vias], 60000); ids, out = [], []
    for n, l, t in ch:
        for p, q in zip(t, t[1:]):
            if l == 2:
                ids.append((n, p, q, w.add(F.track_obj(n, l, p, q, 0.5 if feed(n, l) else P.width(n)[1]))))
    for n, l, t in lanes:
        run = []; t = slide(w, n, l, t)
        for p, q in zip(t, t[1:]):
            c = w.worst(LineString([p, q]), 0.5, 'track', n, {l}); run.append(1.0 if c > -0.006 else 0.5)          # `nudge` moves the track by the last micrometres
            if c <= -0.006 and math.dist(p, q) > 2:
                print('  0.5 mm', n, [round(v, 2) for v in (*p, *q)], 'short by', round(-c, 3))
        for k, (p, q) in enumerate(zip(t, t[1:])):
            v = run[k]
            if v == 1.0 and math.dist(p, q) < 0.8 and 0 < k < len(run) - 1 and run[k - 1] == run[k + 1] == 0.5:
                v = 0.5                                         # no short wide piece between two narrow ones
            out.append((n, l, p, q, v)); w.add(F.track_obj(n, l, p, q, v))
    print('  L16 feeds mm', {v: round(sum(math.dist(s[2], s[3]) for s in out if s[4] == v), 1) for v in (1.0, 0.5)})
    return pure_widths([c for c in ch if not feed(c[0], c[1])], base + [F.track_obj(*s) for s in out], vias) + out


pure_widths = P.widths; P.cost, P.clear, P.widths = cost, clear, widths


def settle(ch, vias, base, pads, held):
    vias = [tuple(v) for v in vias]; w = F.World(base, 90000); vid = {v[:3]: w.add(F.via_obj(v)) for v in vias}; held = {tuple(v[:3]) for v in held}
    ids = [[w.add(F.track_obj(n, l, p, q, 0.5 if feed(n, l) else P.width(n)[1])) for p, q in zip(t, t[1:])] for n, l, t in ch]; own = collections.defaultdict(list)
    for d, num, n, l, p in pads:
        for k in ((0, 1, 2) if l == 2 else (l,)):
            own[n, k].append(Polygon(p))
    keep = unary_union([F.Polygon(cf.AU_ISLAND).boundary.buffer(0.6)] + [box(*q).boundary.buffer(0.6) for q in L.POCKETS]); smd = unary_union([g for k, v in own.items() if k[1] < 2 for g in v if g.area < 2])
    feed_line = unary_union([LineString([(a, c), (d, e)]).buffer(v / 2 + 0.75) for n, l, a, c, d, e, v in P.rt.hand()[0] if n in ('RF_PI', 'ANT_PI', 'ANT_FEED', 'LNA_IN')])     # the opening of a via must not reach the ground below the antenna line
    legal = lambda n, l, o, m: P.clear(w, n, l, o, m); stat = collections.Counter(); gain = 0

    def half(n, l, pts):
        for m in [q[0] / 2 for q in P.options(n, l, pts)] + [P.width(n)[1] / 2]:
            if legal(n, l, pts, m):
                return m
        return P.width(n)[1] / 2

    def redo(n, l, pts, p, m, limit):
        """Best paths that start at p instead of pts[0]; `pts` runs away from the point that moves."""
        todo = []
        for j in range(1, min(len(pts), 6)):
            for o in F.octi(p, pts[j]):
                t = P.tidy(list(o) + pts[j + 1:]); c = cost(t)
                if len(t) > 1 and c < limit:
                    todo.append((c, j, o, t))
        out = {}                                                # the best legal path for every direction in which it can leave
        for c, j, o, t in sorted(todo, key=lambda q: q[:2]):
            h = heading(t)
            if h not in out and P.clear(w, n, l, o, m):
                out[h] = (c, t)
                if len(out) == 4:
                    break
        return list(out.values())

    def sharp(grp, ts):
        """Do two tracks of one layer leave the junction at less than 90 degrees?"""
        a = [(ch[k][1], heading(t)) for (k, _), t in zip(grp, ts)]
        return any(a[i][0] == a[j][0] and 1 < abs((a[i][1] - a[j][1] + 180) % 360 - 180) < 80 for i in range(len(a)) for j in range(i))

    def put(k, t):
        n, l = ch[k][:2]; ch[k][2] = t
        for i in ids[k]:
            w.drop(i)
        ids[k] = [w.add(F.track_obj(n, l, p, q, 0.5 if feed(n, l) else P.width(n)[1])) for p, q in zip(t, t[1:])]
    dirty = None
    for sweep in range(5):
        g0 = gain; moved = []; nodes = collections.defaultdict(list)
        for k, (n, l, t) in enumerate(ch):
            for e in (0, -1):
                nodes[n, *t[e]].append((k, e))
        at = {}
        for v in vias:
            at[v[:3]] = [(k, e) for key, q in nodes.items() if key[0] == v[0] and math.dist(key[1:], v[1:3]) < 2e-3 for k, e in q]
        used = {(k, e) for q in at.values() for k, e in q}
        for key, q in [*at.items(), *((k, [x for x in q if x not in used]) for k, q in nodes.items())]:
            n, x, y = key; isvia = key in vid and q is at.get(key)
            if dirty is not None and not any(math.dist((x, y), z) < 1.5 for z in dirty):
                continue
            if not q or len({k for k, _ in q}) < len(q):
                continue
            fixed = key in held or (isvia and (n in ('SYS_3V3', 'AU_GND') or keep.contains(Point(x, y))))         # only the directions may change
            pad = [g for l in {ch[k][1] for k, _ in q} for g in own[n, l] if g.distance(Point(x, y)) < 1e-3]
            if isvia and pad:
                fixed = True; pad = []
            if not isvia and pad:           # each track may enter the pad where it likes
                groups = [([z], unary_union([g for g in own[n, ch[z[0]][1]] if g.distance(Point(x, y)) < 1e-3])) for z in q]
            else:
                if not isvia and len(q) < 3:
                    continue
                groups = [(q, None)]
            for grp, area in groups:
                t0 = [ch[k][2] if e == 0 else ch[k][2][::-1] for k, e in grp]
                if any(math.dist(t[0], (x, y)) > 2e-3 for t in t0):
                    continue
                c0 = sum(map(cost, t0)) + (ACUTE if area is None and sharp(grp, t0) else 0); m = [half(*ch[k][:2], t) for (k, _), t in zip(grp, t0)]; hit = None
                if area is not None:
                    inner = area.buffer(-0.06); c = area.centroid; bx = area.bounds; cand = [(c.x, c.y)] + [(a, d) for a in {c.x, x, *(t[1][0] for t in t0)} for d in {c.y, y, *(t[1][1] for t in t0)}] + [(c.x + i * 0.1, c.y) for i in range(-8, 9)] + [(c.x, c.y + i * 0.1) for i in range(-8, 9)]
                    cand = [z for z in cand if inner.contains(Point(z)) and math.dist(z, (c.x, c.y)) < max(bx[2] - bx[0], bx[3] - bx[1]) / 2]
                else:
                    cand = [(x, y)] + [(x + r * i, y + r * j) for r in (0.05, 0.0765, 0.1, 0.153, 0.2, 0.25, 0.3, 0.4) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j] + [t[1] for t in t0 if math.dist(t[1], (x, y)) < 0.5] + [z for t in t0 for r in t0 if t is not r for z in ((t[1][0], r[1][1]), (t[1][0], y), (x, t[1][1])) if math.dist(z, (x, y)) < 0.5]
                if fixed:
                    cand = [(x, y)]
                for z in cand:
                    if isvia and math.dist(z, (x, y)) > 1e-4 and (w.worst(Point(z), 0.25, 'via', n, {0, 1, 2}) <= 0.001 or smd.distance(Point(z)) < 0.25 or (n != 'GND' and feed_line.contains(Point(z))) or keep.contains(Point(z)) or any(u[0] == n and u[:3] != key and math.dist(u[1:3], z) < 0.61 for u in vias)):
                        continue
                    new, left = [], (hit[0] if hit else c0 - 0.02)
                    for (k, _), t, h in zip(grp, t0, m):
                        q1 = redo(*ch[k][:2], t, z, h, left); new.append(q1)
                        if not q1:
                            break
                        left -= min(u[0] for u in q1)
                    if not all(new):
                        continue
                    for pick in sorted(itertools.product(*new), key=lambda q: sum(u[0] for u in q)):
                        if area is None and sharp(grp, [u[1] for u in pick]):
                            continue
                        c1 = sum(u[0] for u in pick)
                        if c1 < c0 - 0.02 and (hit is None or c1 < hit[0]):
                            hit = (c1, z, [u[1] for u in pick])
                        break
                if hit:
                    moved += [(x, y), *(t[min(len(t) - 1, 1)] for t in t0)]; gain += c0 - hit[0]; stat['via' if isvia else 'pad' if area is not None else 'junction'] += 1
                    for (k, e), t in zip(grp, hit[2]):
                        put(k, t if e == 0 else t[::-1])
                    if isvia:
                        v = next(u for u in vias if u[:3] == key); u = (n, *hit[1], *v[3:]); vias[vias.index(v)] = u; w.drop(vid.pop(key)); vid[u[:3]] = w.add(F.via_obj(u))
        print('  settle', sweep, round(gain - g0, 1), dict(stat), flush=True)
        dirty = moved
        if gain - g0 < 1:
            break
    return ch, vias


def spare(segs, vias, base, pads, b, least=3.0):
    """A 3.3 V track of 3 mm or more that only repeats another connection is removed; the check includes the pours."""
    done = []; cut = True
    while cut:
        cut = False
        for n, l, t in sorted(P.split(segs, vias, pads), key=lambda c: -length(c[2])):
            if n != 'SYS_3V3' or l > 1 or length(t) < least:
                continue
            ln = LineString(t).buffer(2e-3); new = [s for s in segs if not (s[0] == n and s[1] == l and ln.contains(LineString(s[2:4])))]
            if len(new) < len(segs) and not F.verify(new, vias, [], base, b)[1]:
                segs = new; done.append((n, round(length(t), 1), [round(v, 1) for v in (*t[0], *t[-1])])); cut = True; break
    print('  repeated supply tracks removed', done); return segs, vias


def main(src, dst, svg=None):
    b, _, pads, holes, _ = L.load(); pure = P.smooth; hv = P.rt.hand()[1]
    novia = unary_union([Polygon(p[4]) for p in pads if p[3] < 2 and Polygon(p[4]).area < 2]).buffer(0.25); maze = F.maze
    F.maze = lambda *a, **k: maze(*a, **{'novia': novia, **k})

    def smooth(ch, fixed, vias):
        ch = pure(ch, fixed, vias)
        for _ in range(2):
            ch, new = settle(ch, vias, fixed, pads, hv); vias[:] = new; ch = pure(P.trim(ch, pads), fixed, vias)
        ch, new = settle(ch, vias, fixed, pads, hv); vias[:] = new
        return ch
    ready = P.finish

    def finish(segs, vias, base, pads, b):
        return spare(*ready(segs, vias, base, pads, b), base, pads, b)
    # ground via of the crystal: beside the pad instead of in it
    hand = P.rt.hand; b2 = P.F.static(b, pads, holes)

    def moved():
        hs, hv = hand(); hs, hv = list(hs), list(hv); w = F.World(b2 + [F.track_obj(n, l, (a, c), (d, e), v) for n, l, a, c, d, e, v in hs] + [F.via_obj((*v, *P.VIA)) for v in hv], 10); small = novia
        for i, (n, x, y) in enumerate(hv):
            g = next((Polygon(p[4]) for p in pads if p[2] == n and p[3] == 0 and p[:2] == ('U2', '4') and Polygon(p[4]).contains(Point(x, y))), None)
            if g is None:
                continue
            c = min(((math.hypot(u, v), x + u, y + v) for u in [k * 0.05 for k in range(-30, 31)] for v in [k * 0.05 for k in range(-30, 31)] if (u == 0 or v == 0) and not small.contains(Point(x + u, y + v)) and w.worst(Point(x + u, y + v), 0.25, 'via', n, {0, 1, 2}) > 0.01 and w.worst(LineString([(x, y), (x + u, y + v)]), 0.127, 'track', n, {0}) > 0.01), default=None)
            print('  crystal ground via', (x, y), '->', c)
            if c:
                hv[i] = (n, round(c[1], 3), round(c[2], 3)); hs.append((n, 0, x, y, round(c[1], 3), round(c[2], 3), 0.254))
        return hs, hv
    P.rt.hand = moved; P.smooth, P.finish = smooth, finish; P.main(src, dst, svg)


if __name__ == '__main__':
    main(*sys.argv[1:])
