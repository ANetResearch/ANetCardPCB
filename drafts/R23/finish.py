"""Turn the router output into finished copper: straighten to clean 45 degree paths, widen where there is room, enlarge and
stitch vias, add teardrops, and verify clearance and connectivity independently of the router.

    PYTHONPATH=<shapely> python3 drafts/R23/finish.py routes-raw.json [--out routes.json] [--svg PREFIX]
"""
import argparse, collections, json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import route as rt  # noqa: E402
import config as cf  # noqa: E402
import bus_skew as bus  # noqa: E402
import numpy as np  # noqa: E402
import shapely  # noqa: E402
from shapely import STRtree  # noqa: E402
from shapely.geometry import LineString, Point, Polygon, MultiPoint  # noqa: E402
from shapely.ops import unary_union  # noqa: E402

EPS = 0.0002
PAIRS = ('USBIN_D_P', 'USBIN_D_N', 'OUT_P', 'OUT_N', 'ADC_MIC1_P', 'ADC_MIC1_N', 'ADC_MIC2_P', 'ADC_MIC2_N', 'ADC_MIC3_P', 'ADC_MIC3_N', '$3N56', '$3N57', '$3N33', '$3N31')
# clearance by object type (rule copperThickness1oz): track, smd, th, via, hole, edge
CL = {('track', 'track'): .1016, ('smd', 'track'): .1031, ('th', 'track'): .1524, ('track', 'via'): .1524, ('via', 'via'): .1524,
      ('smd', 'via'): .1524, ('th', 'via'): .1524, ('hole', 'track'): .176, ('hole', 'via'): .176, ('edge', 'track'): .2997, ('edge', 'via'): .2997,
      ('tear', 'track'): .2997, ('smd', 'tear'): .1524, ('tear', 'th'): .1524, ('tear', 'via'): .1524, ('tear', 'tear'): .1524, ('edge', 'tear'): .2997, ('hole', 'tear'): .2997}
cl = lambda a, b: CL[tuple(sorted((a, b)))]
HANDS = {cf.HAND_NET.get(n, n) for n in cf.HAND if n not in cf.HAND_NET}
SIG_MAX = 0.203
WMAX = {'BAT+': 0.8, 'VIN': 0.8, 'VOUT': 0.8, 'VBUS': 0.6, 'AU_3V3': 0.5, 'GND': 0.4, 'SYS_3V3': 0.4, 'AU_GND': 0.5, '$3N31': 0.127, '$3N33': 0.127, **{n: 0.4 for n in ('$3N132', '$3N133', 'OUT_P', 'OUT_N', '$3N139', '$5N87')},
        **{n: 0.305 for n in ('ADC_3V3', 'CODEC_3V3', 'RF_3V3', 'VDD_SPI', 'TVDD', 'AVDD', 'VREF', 'HPVDD', 'HPVSS', 'CPP', 'CPN', 'HP_L', 'HP_R', '$4N41', '$4N35', '$4N48', '$4N49', '$4N47',
                           '$4N15', '$4N14', '$3N53', 'LEDK', '$5N40', '$5N8', '$5N41', '$5N100', '$5N101')}}


KINDS = ['track', 'smd', 'th', 'via', 'hole', 'edge', 'tear']
CM = np.zeros((7, 7))
for (_a, _b), _v in CL.items():
    CM[KINDS.index(_a), KINDS.index(_b)] = CM[KINDS.index(_b), KINDS.index(_a)] = _v


class Obj:
    """Copper as a centre line (track), a point (via) or an area, with a radius around it."""
    __slots__ = ('net', 'kind', 'layers', 'geom', 'ref', 'r')

    def __init__(s, net, kind, layers, geom, ref=None, r=0.0):
        s.net, s.kind, s.layers, s.geom, s.ref, s.r = net, kind, layers, geom, ref, r

    def area(s):
        return s.geom.buffer(s.r, 16) if s.r else s.geom


NETID = collections.defaultdict(lambda: len(NETID) + 1); NETID['']


class World:
    """Clearance engine over flat arrays; objects can be added and removed."""

    def __init__(s, objs, room=30000):
        n = len(objs) + room
        s.objs = []; s.g = np.empty(n, object); s.bb = np.full((n, 4), 1e9); s.net = np.zeros(n, int); s.kind = np.zeros(n, int)
        s.lay = np.zeros(n, int); s.r = np.zeros(n); s.q = np.zeros(n); s.n = 0
        for o in objs:
            s.add(o)

    def add(s, o):
        i = s.n; s.n += 1; s.objs.append(o); s.g[i] = o.geom; x0, y0, x1, y1 = o.geom.bounds
        s.bb[i] = (x0 - o.r, y0 - o.r, x1 + o.r, y1 + o.r); s.net[i] = NETID[o.net]; s.kind[i] = KINDS.index(o.kind)
        s.lay[i] = sum(1 << l for l in o.layers); s.r[i] = o.r; s.q[i] = cf.QUIET.get(o.net, 0.051 if o.net in PAIRS else 0) if o.kind == 'track' else 0
        return i

    def drop(s, i):
        s.bb[i] = 1e9; s.lay[i] = 0

    def near(s, geom, r, m=0.45):
        x0, y0, x1, y1 = geom.bounds; m += r; b = s.bb[:s.n]
        return np.nonzero((b[:, 0] < x1 + m) & (b[:, 2] > x0 - m) & (b[:, 1] < y1 + m) & (b[:, 3] > y0 - m))[0]

    def worst(s, geom, r, kind, net, layers, skip=None):
        """Smallest spare clearance to foreign copper (negative: violation)."""
        c = s.near(geom, r); k = KINDS.index(kind); me = NETID[net]
        hard = (s.kind[c] == 4) | (s.kind[c] == 5)
        c = c[((s.net[c] != me) | (me == NETID['']) | hard) & (s.lay[c] & sum(1 << l for l in layers) > 0)]
        if skip is not None:
            c = c[c != skip]
        if not len(c):
            return 9.0
        return float((shapely.distance(s.g[c], geom) - s.r[c] - r - CM[k, s.kind[c]] - np.where(s.net[c] == me, 0, s.q[c])).min())


def static(b, pads, holes):
    out = []
    for d, num, net, l, poly in pads:
        out.append(Obj(net, 'hole' if d.startswith('SCREW') else 'th' if l == 2 else 'smd', {0, 1, 2} if l == 2 else {l}, Polygon(poly).buffer(0), f'{d}.{num}'))
    out += [Obj('', 'hole', {0, 1, 2}, Polygon(p), d) for d, p in holes]
    ring = b.outline[0]
    out.append(Obj('', 'edge', {0, 1, 2}, LineString(list(ring) + [ring[0]])))
    out.append(Obj('', 'hole', {0, 1, 2}, Polygon(cf.ANT_KEEPOUT).buffer(-0.17), 'antenna'))   # hand-routed feed and antenna ground are exempt
    return out


def chains(segs):
    """Join the router's segments into polylines: [net, layer, [points], [widths]]."""
    out = []
    for net, l, ax, ay, bx, by, w in segs:
        a, c = (round(ax, 3), round(ay, 3)), (round(bx, 3), round(by, 3))
        if a == c:
            continue
        if out and out[-1][0] == net and out[-1][1] == l and out[-1][2][-1] == a:
            out[-1][2].append(c); out[-1][3].append(w)
        else:
            out.append([net, l, [a, c], [w]])
    return out


def octi(a, c):
    """The two shortest 45 degree connections between two points."""
    dx, dy = c[0] - a[0], c[1] - a[1]
    m = min(abs(dx), abs(dy)); sx, sy = math.copysign(1, dx), math.copysign(1, dy)
    if m < 1e-6 or abs(abs(dx) - abs(dy)) < 1e-6:
        return [[a, c]]
    return [[a, (a[0] + sx * m, a[1] + sy * m), c], [a, (c[0] - sx * m, c[1] - sy * m), c]]


def via_obj(v, i=None):
    n, x, y, d, h = v
    return Obj(n, 'via', {0, 1, 2}, Point(x, y), i, d / 2)


def track_obj(n, l, p, q, w, i=None):
    return Obj(n, 'track', {l}, LineString([p, q]), i, w / 2)


def straighten(chs, base, vias):
    fixed = collections.defaultdict(set)
    for net, l, pts, _ in chs:
        fixed[net].add(pts[0]); fixed[net].add(pts[-1])
    # split polylines where another one joins in the middle
    work = []
    for net, l, pts, ws in chs:
        cur, cw = [pts[0]], []
        for p, q, w in zip(pts, pts[1:], ws):
            L = math.dist(p, q)
            mid = sorted((math.dist(p, f), f) for f in fixed[net] if f not in (p, q) and abs(math.dist(p, f) + math.dist(f, q) - L) < 1e-3)
            for _, f in mid:
                cur.append(f); cw.append(w); work.append([net, l, cur, cw]); cur, cw = [f], []
            cur.append(q); cw.append(w)
            if q in fixed[net] and q != pts[-1]:
                work.append([net, l, cur, cw]); cur, cw = [q], []
        if len(cur) > 1:
            work.append([net, l, cur, cw])
    live = World(base + [via_obj(v) for v in vias])
    mine = [[live.add(track_obj(n, l, p, q, w)) for p, q, w in zip(pts, pts[1:], ws)] for n, l, pts, ws in work]
    for sweep in range(3):
        moved = 0
        for k, (net, l, pts, ws) in enumerate(work):
            if net in HANDS or len(pts) < 3:
                continue
            w = max(ws); w = w if live.worst(LineString(pts), w / 2, 'track', net, {l}) > -EPS else None
            i = 0; np, nw = [pts[0]], []
            while i < len(pts) - 1:
                for j in range(len(pts) - 1, i + 1, -1):
                    ww = w or min(ws[i:j]); old = sum(math.dist(p, q) for p, q in zip(pts[i:j], pts[i + 1:j + 1]))
                    best = None
                    for c in octi(pts[i], pts[j]):
                        ln = sum(math.dist(p, q) for p, q in zip(c, c[1:]))
                        if ln <= old + 1e-6 and len(c) <= j - i + (ln < old - 1e-3) and live.worst(LineString(c), max(ww, max(ws[i:j])) / 2, 'track', net, {l}) > -EPS:
                            turn = 0
                            if len(np) > 1:
                                a0 = math.atan2(np[-1][1] - np[-2][1], np[-1][0] - np[-2][0]); a1 = math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0])
                                turn = abs((a1 - a0 + math.pi) % (2 * math.pi) - math.pi)
                            if turn < 1.6 and (best is None or turn < best[0]):
                                best = (turn, c, max(ww, max(ws[i:j])))
                    if best:
                        if len(best[1]) - 1 < j - i or old - sum(math.dist(p, q) for p, q in zip(best[1], best[1][1:])) > 1e-3:
                            moved += 1
                        np += best[1][1:]; nw += [best[2]] * (len(best[1]) - 1); i = j
                        break
                else:
                    np.append(pts[i + 1]); nw.append(ws[i]); i += 1
            # drop collinear points
            q, qw = [np[0]], []
            for a, c, ww in zip(np, np[1:], nw):
                if len(q) > 1 and abs((q[-1][0] - q[-2][0]) * (c[1] - a[1]) - (q[-1][1] - q[-2][1]) * (c[0] - a[0])) < 1e-6 and abs(qw[-1] - ww) < 1e-6 and (q[-1][0] - q[-2][0]) * (c[0] - a[0]) + (q[-1][1] - q[-2][1]) * (c[1] - a[1]) > 0:
                    q[-1] = c
                elif math.dist(a, c) > 1e-6:
                    q.append(c); qw.append(ww)
            work[k][2], work[k][3] = q, qw
            for i in mine[k]:
                live.drop(i)
            mine[k] = [live.add(track_obj(net, l, p, c, ww)) for p, c, ww in zip(q, q[1:], qw)]
        print('  straighten', sweep, moved)
        if not moved:
            break
    return work


def widen(work, base, vias):
    segs = [[n, l, p, q, w] for n, l, pts, ws in work for p, q, w in zip(pts, pts[1:], ws)]
    world = World(base + [via_obj(v) for v in vias]); ids = [world.add(track_obj(*s)) for s in segs]; grown = 0
    # ground first, straight to the 8 mil minimum of the GND rule
    for i, (n, l, p, q, w) in enumerate(segs):
        if n in ('GND', 'AU_GND') and w < 0.2034 and world.worst(LineString([p, q]), 0.1017, 'track', n, {l}) > 0:
            segs[i][4] = 0.2034; world.drop(ids[i]); ids[i] = world.add(track_obj(n, l, p, q, 0.2034)); grown += 1
    for step in range(14):
        n0 = grown
        for i, (n, l, p, q, w) in enumerate(segs):
            top = WMAX.get(n, max(cf.WIDTH.get(n, cf.SIGNAL)[0], SIG_MAX))
            if n in HANDS or w >= top - 1e-6:
                continue
            nw = min(top, w + 0.0508)
            if world.worst(LineString([p, q]), nw / 2, 'track', n, {l}) > 0:
                segs[i][4] = nw; world.drop(ids[i]); ids[i] = world.add(track_obj(n, l, p, q, nw)); grown += 1
        if grown == n0:
            break
    print('  widening steps', grown)
    return segs, [track_obj(*s) for s in segs]


def tune(segs, vias, base, pads):
    """Lengthen the short nets of cf.TUNE with chamfered meanders until they match their clock (pin to pin)."""
    segs = [tuple(s) for s in segs]; world = World(base + [via_obj(v) for v in vias], len(segs) + 5000); ids = [world.add(track_obj(*s)) for s in segs]
    pin = lambda q: tuple(q.split('.', 1)); C = 0.2
    todo = list(cf.TUNE)
    while todo:
        group, sig, ref = todo.pop(0)
        length = lambda k: bus.dist(bus.graph({'segs': [s for s in segs if s[0] in nets], 'vias': [v for v in vias if v[0] in nets]}, [p for p in pads if p[2] in nets]), *map(pin, bus.GROUPS[group][k]))
        ends = {pin(q) for k in (sig, ref) for q in bus.GROUPS[group][k]}
        nets = {p[2] for p in pads if (p[0], p[1]) in ends}; nets |= {n for n in ('IO21_TF_SCLK', 'IO21_TF_SCLK_R') if 'IO21_TF_SCLK' in nets}
        mine = next(p[2] for p in pads if (p[0], p[1]) == pin(bus.GROUPS[group][sig][0])); goal, now = length(ref), length(sig); first = now
        if now - goal > 0.6 and (group, ref, sig) not in cf.TUNE:
            todo.insert(0, (group, ref, sig)); cf.TUNE = cf.TUNE + [(group, ref, sig)]; continue         # the clock is the shorter one
        dead = set()
        while goal - now > 0.6:
            best = None
            for i, (n, l, p, q, w) in enumerate(segs):
                L = math.dist(p, q)
                if n != mine or L < 1.4 or (p, q) in dead:
                    continue
                u = ((q[0] - p[0]) / L, (q[1] - p[1]) / L); own = [LineString(t[2:4]) for k, t in enumerate(segs) if k != i and t[0] == n and t[1] == l]
                for A in (2.4, 2.0, 1.6, 1.2, 0.9, 0.6):
                    gain = 2 * A - 2.343 * C
                    if gain > goal - now + 0.3 or (best and gain <= best[0]):
                        continue
                    for a in np.arange(0.2, L - 1.2, 0.1):
                        for sd in (1, -1):
                            at = lambda x, y: (p[0] + u[0] * x - u[1] * y * sd, p[1] + u[1] * x + u[0] * y * sd)
                            b = [at(a, 0), at(a + C, C), at(a + C, A - C), at(a + 2 * C, A), at(a + 2 * C + 0.2, A), at(a + 3 * C + 0.2, A - C), at(a + 3 * C + 0.2, C), at(a + 4 * C + 0.2, 0)]
                            ln = LineString(b)
                            if world.worst(ln, w / 2 + 0.03, 'track', n, {l}) > 0 and all(o.distance(LineString(b[1:-1])) > 0.38 + w for o in own):
                                best = (gain, i, b); break
                        if best and best[0] == gain:
                            break
            if not best:
                break
            _, i, b = best; n, l, p, q, w = segs[i]; world.drop(ids[i]); new = [(n, l, c, d, w) for c, d in zip([p] + b, b + [q]) if math.dist(c, d) > 1e-6]
            keep = list(segs); old = now; segs[i:i + 1] = new; ids[i:i + 1] = [world.add(track_obj(*s)) for s in new]; now = length(sig)
            if now < old + 0.1:             # a branch, not the path between the two pins
                for k in ids[i:i + len(new)]:
                    world.drop(k)
                ids[i:i + len(new)] = [world.add(track_obj(*keep[i]))]; segs = keep; now = old; dead.add((p, q))
        print(f'  tune {group} {sig}: {first:.2f} -> {now:.2f} mm, {ref} {goal:.2f} mm')
    return segs


def big_vias(vias, base, objs):
    """0.61 / 0.305 mm where it fits, otherwise 0.50 / 0.30 mm."""
    vias = [list(v) for v in vias]; w = World(base + objs, 5000); ids = [w.add(via_obj(v)) for v in vias]
    pads = STRtree([o.geom for o in base])
    for i, (n, x, y, d, h) in enumerate(vias):
        p = Point(x, y)
        if n in ('RF_PI', 'ANT_FEED'):
            continue
        if w.worst(p, 0.305, 'via', n, {0, 1, 2}) <= 0 or any(math.hypot(v[1] - x, v[2] - y) < 0.61 for k, v in enumerate(vias) if k != i):
            continue
        if any(base[k].kind == 'smd' and base[k].net == n and d / 2 <= base[k].geom.distance(p) < 0.32 for k in pads.query(p.buffer(0.4))):
            continue
        vias[i][3:] = [0.61, 0.305]; w.drop(ids[i]); ids[i] = w.add(via_obj(vias[i]))
    return [tuple(v) for v in vias]


def stitch(vias, base, objs, b, pitch=2.0):
    """Ground vias joining the outer ground pours to L15, on a grid, clear of all foreign copper; denser along the RF line."""
    w = World(base + objs + [via_obj(v) for v in vias], 3000); new = []; same = STRtree([o.geom for o in base])
    board = Polygon(b.outline[0]).buffer(-0.7); ant = Polygon(cf.ANT_KEEPOUT).buffer(0.35)
    au, inner, own = Polygon(cf.AU_ISLAND).buffer(0.6), Polygon(cf.AU_ISLAND).buffer(-0.5), [(x, y) for n, x, y, d, h in vias]
    cand = []
    y0 = 9.6
    for k in range(11):       # fence on both sides of the 50 ohm line
        for s in (-1, 1):
            cand.append((70.15 + s * 0.75, 27.0 - k * 1.2, 0.9))
    for k in range(10):
        t = 0.4 + k * 1.0
        for s in (-1, 1):
            cand.append((70.15 + 0.7071 * t + s * 0.53, 14.05 - 0.7071 * t + s * 0.53, 0.8))
    x0, yb, x1, y1 = b.bounds()
    y = yb + 1.0
    while y < y1:
        x = x0 + 1.0
        while x < x1:
            cand.append((x, y, pitch * 0.8)); x += pitch
        y += pitch
    x0, yb, x1, y1 = inner.bounds; n = int((x1 - x0) / 0.8)
    cand += [(x0 + 0.8 * i, yb + 0.8 * k, 1.3) for k in range(int((y1 - yb) / 0.8) + 1) for i in range(n + 1)]
    for x, y, sep in cand:
        p = Point(x, y)
        if not board.contains(p) or ant.contains(p) or (au.contains(p) and not inner.contains(p)) or any(math.hypot(x - a, y - c) < sep for a, c in own):
            continue
        net = 'AU_GND' if inner.contains(p) else 'GND'
        if w.worst(p, 0.305, 'via', net, {0, 1, 2}) > (0.02 if net == 'AU_GND' else 0.10) and not any(base[i].kind in ('smd', 'th') and base[i].geom.distance(p) < 0.405 for i in same.query(p.buffer(0.45))):
            new.append((net, round(x, 3), round(y, 3), 0.61, 0.305)); own.append((x, y))
    return new


def teardrops(segs, vias, base, objs):
    """Teardrops where a track enters a pad or a via that is clearly wider than the track."""
    ends = [(o, o.geom) for o in base if o.kind in ('smd', 'th') and o.net]
    vo = [via_obj(v, i) for i, v in enumerate(vias)]; disc = [o.area() for o in vo]
    tree = STRtree([o.geom for o, _ in ends]); vt = STRtree(disc); world = World(base + objs + vo)
    out = []
    for si, (n, l, p, q, w) in enumerate(segs):
        for a, c in ((p, q), (q, p)):
            pt = Point(a)
            hit = [Obj(n, 'via', {0, 1, 2}, disc[i], i) for i in vt.query(pt) if vo[i].net == n and disc[i].distance(pt) < 1e-6] or \
                  [ends[i][0] for i in tree.query(pt) if ends[i][0].net == n and l in ends[i][0].layers and ends[i][0].geom.distance(pt) < 1e-6]
            if not hit:
                continue
            o = hit[0]; L = math.dist(a, c)
            if L < 1e-6:
                continue
            u = ((c[0] - a[0]) / L, (c[1] - a[1]) / L); nrm = (-u[1], u[0])
            out_pt = LineString([a, c]).difference(o.geom)
            if out_pt.is_empty or out_pt.length < 0.12:
                continue
            t0 = L - out_pt.length if out_pt.geom_type == 'LineString' else None
            if t0 is None:
                continue
            # width of the pad across the track, measured a little inside the pad
            ip = (a[0] + u[0] * (t0 - 0.06), a[1] + u[1] * (t0 - 0.06))
            half = []
            for s in (1, -1):
                r = LineString([ip, (ip[0] + s * nrm[0] * 2, ip[1] + s * nrm[1] * 2)]).intersection(o.geom)
                half.append(r.length if not r.is_empty and r.geom_type == 'LineString' else 0)
            hw = min(min(half), 0.35, w / 2 + 0.25)
            if hw < w / 2 + 0.03:
                continue
            for ln in (0.45, 0.32, 0.22):
                e = min(t0 + ln, L)
                if e - t0 < 0.15:
                    continue
                tip = (a[0] + u[0] * e, a[1] + u[1] * e)
                poly = [(ip[0] + nrm[0] * hw, ip[1] + nrm[1] * hw), (tip[0] + nrm[0] * w / 2, tip[1] + nrm[1] * w / 2),
                        (tip[0] - nrm[0] * w / 2, tip[1] - nrm[1] * w / 2), (ip[0] - nrm[0] * hw, ip[1] - nrm[1] * hw)]
                g = Polygon(poly)
                if world.worst(g, 0, 'tear', n, {l}) > 0:
                    world.add(Obj(n, 'tear', {l}, g)); out.append((n, l, g, poly, o.ref if o.kind != 'via' else ('via', o.ref), si)); break
    return out


def pour_pieces(objs, b):
    """Separate pieces of every pour: outer layers GND with AU_GND over the audio section; L16 SYS_3V3 with its two islands.

    10 mil to foreign copper, as in the project rules; necks under 0.2 mm do not count."""
    ring = Polygon(b.outline[0]).buffer(-0.3); au, rf = Polygon(cf.AU_ISLAND).intersection(ring), Polygon(cf.RF_ISLAND).intersection(ring)
    ant = Polygon(cf.ANT_KEEPOUT)
    zones = [(0, 'AU_GND', au), (1, 'AU_GND', au), (0, 'GND', ring.difference(au.buffer(0.254))), (1, 'GND', ring.difference(au.buffer(0.254))),
             (2, 'AU_GND', au), (2, 'GND', rf), (2, 'SYS_3V3', ring.difference(au.buffer(0.254)).difference(rf.buffer(0.254)))]
    out = []
    for l, net, z in zones:
        cut = unary_union([o.geom.buffer(0.254, 4) for o in objs if l in o.layers and o.net != net and o.kind != 'edge' and o.ref != 'antenna'])
        a = z.difference(ant).difference(cut).buffer(-0.1, 4).buffer(0.1, 4)
        for g in getattr(a, 'geoms', [a]):
            if g.area > 0.05:
                out.append(Obj(net, 'pour', {l}, g, f'pour {net} L{l}'))
    return out


def verify(segs, vias, tears, base, b):
    objs = base + [Obj(n, 'track', {l}, LineString([p, q]).buffer(w / 2, 16), i) for i, (n, l, p, q, w) in enumerate(segs)] \
        + [Obj(n, 'via', {0, 1, 2}, Point(x, y).buffer(d / 2, 24), i) for i, (n, x, y, d, h) in enumerate(vias)] \
        + [Obj(t[0], 'tear', {t[1]}, t[2]) for t in tears]
    tree = STRtree([o.geom for o in objs]); bad = []
    for i, o in enumerate(objs):
        if o.kind in ('smd', 'th', 'hole', 'edge'):
            continue
        for k in tree.query(o.geom.buffer(0.31)):
            q = objs[k]
            if q.ref == 'antenna' and o.net in ('ANT_FEED', 'GND', 'ANT_PI'):
                continue
            if k == i or not (o.layers & q.layers) or (o.net == q.net and o.net):
                continue
            d = o.geom.distance(q.geom) - cl(o.kind, q.kind)
            if d < -EPS and (q.kind in ('smd', 'th', 'hole', 'edge') or k > i):
                bad.append((round(d, 4), o.kind, o.net, q.kind, q.net, q.ref, tuple(round(v, 2) for v in o.geom.centroid.coords[0])))
    for i, v in enumerate(vias):
        for u in vias[i + 1:]:
            if math.hypot(v[1] - u[1], v[2] - u[2]) < (v[4] + u[4]) / 2 + 0.2997:
                bad.append(('drill', v[:3], u[:3]))
    # connectivity: supply islands join vias of plane nets
    par = {}
    def find(x):
        while par.setdefault(x, x) != x:
            par[x] = par[par[x]]; x = par[x]
        return x
    cop = [o for o in objs if o.net and o.kind in ('smd', 'th', 'track', 'via')]
    t2 = STRtree([o.geom for o in cop])
    for i, o in enumerate(cop):
        for k in t2.query(o.geom, predicate='intersects'):
            if k > i and cop[k].net == o.net and o.layers & cop[k].layers:
                par[find(i)] = find(int(k))
    for i, o in enumerate(cop):
        if o.kind in ('via', 'th') and o.net == 'GND':          # L15 is one unbroken ground plane
            par[find(i)] = find('plane-GND')
    for k, z in enumerate(pour_pieces(objs, b)):
        for i in t2.query(z.geom, predicate='intersects'):
            if cop[i].net == z.net and cop[i].layers & z.layers:      # pads join the pour directly (rule connType DIRECT)
                par[find(int(i))] = find(('pour', k))
    groups = collections.defaultdict(lambda: collections.defaultdict(list))
    for i, o in enumerate(cop):
        if o.kind in ('smd', 'th') and not str(o.ref).endswith('.via'):
            groups[o.net][find(i)].append(o.ref)
    opens = {n: list(g.values()) for n, g in groups.items() if len(g) > 1}
    return bad, opens


def svg(b, pads, segs, vias, tears, path, layer=None):
    x0, y0, x1, y1 = b.bounds(); H = y1 - y0
    f = lambda pts: ' '.join(f'{x - x0:.3f},{H - y + y0:.3f}' for x, y in pts)
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 {x1 - x0 + 2:.2f} {H + 2:.2f}"><rect x="-1" y="-1" width="100%" height="100%" fill="#0b0d10"/>',
         f'<polygon points="{f(b.outline[0])}" fill="#10161a" stroke="#8a9" stroke-width=".1"/>']
    col = ['#d8504a', '#4a7fe0', '#3fae6a']; dim = ['#8a5a28', '#2b4f86', '#777']
    for l in (2, 1, 0) if layer is None else (layer,):
        o += [f'<polygon points="{f(p)}" fill="{dim[k]}"/>' for d, n, net, k, p in pads if k == l or (k == 2 and l < 2)]
        o += [f'<line x1="{p[0] - x0:.3f}" y1="{H - p[1] + y0:.3f}" x2="{q[0] - x0:.3f}" y2="{H - q[1] + y0:.3f}" stroke="{col[l]}" stroke-width="{w:.3f}" stroke-linecap="round" opacity=".9"/>' for n, k, p, q, w in segs if k == l]
        o += [f'<polygon points="{f(t[3])}" fill="{col[l]}" opacity=".9"/>' for t in tears if t[1] == l]
    o += [f'<circle cx="{x - x0:.3f}" cy="{H - y + y0:.3f}" r="{d / 2:.3f}" fill="#c9c9c9"/><circle cx="{x - x0:.3f}" cy="{H - y + y0:.3f}" r="{h / 2:.3f}" fill="#111"/>' for n, x, y, d, h in vias]
    open(path, 'w', encoding='utf-8').write('\n'.join(o) + '</svg>')


def maze(world, net, start, goal, width, step=0.1, room=6.0, novia=None):
    """Shortest 45 degree path with vias from the copper `start` to the copper `goal` (dicts layer -> area) in a small window."""
    import heapq
    x0, y0, x1, y1 = unary_union([g for g in start.values() if g]).bounds; x0 -= room; y0 -= room; x1 += room; y1 += room
    nx, ny = int((x1 - x0) / step) + 1, int((y1 - y0) / step) + 1
    xs, ys = np.meshgrid(x0 + step * np.arange(nx), y0 + step * np.arange(ny), indexing='ij'); pts = shapely.points(xs.ravel(), ys.ravel())
    for d in (start, goal):
        for l in d:
            if d[l]:
                shapely.prepare(d[l])
    inside = lambda d: {l: shapely.contains(d[l], pts) if d.get(l) else np.zeros(len(pts), bool) for l in (0, 1, 2)}
    A, G = inside(start), inside(goal); ok, vok = {}, {}

    def free(i, l):
        if (i, l) not in ok:
            ok[i, l] = A[l][i] or G[l][i] or world.worst(pts[i], width / 2 + 0.005, 'track', net, {l}) > 0
        return ok[i, l]

    def via(i):
        if i not in vok:
            vok[i] = (novia is None or not novia.contains(pts[i])) and world.worst(pts[i], 0.25, 'via', net, {0, 1, 2}) > 0.005
        return vok[i]
    dist, prev, heap = {}, {}, []
    for l in (0, 1, 2):
        for i in np.nonzero(A[l])[0]:
            dist[int(i), l] = 0; heap.append((0, int(i), l))
    heapq.heapify(heap); done = set()
    while heap:
        d, i, l = heapq.heappop(heap)
        if (i, l) in done:
            continue
        done.add((i, l))
        if G[l][i]:
            path = [(i, l)]
            while path[-1] in prev:
                path.append(prev[path[-1]])
            return [(float(xs.ravel()[k]), float(ys.ravel()[k]), m) for k, m in reversed(path)]
        a, c = divmod(i, ny)
        for da, dc in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            if 0 <= a + da < nx and 0 <= c + dc < ny:
                k = i + da * ny + dc; nd = d + step * math.hypot(da, dc)
                if nd < dist.get((k, l), 1e9) and free(k, l):
                    dist[k, l] = nd; prev[k, l] = (i, l); heapq.heappush(heap, (nd, k, l))
        for m in (0, 1, 2):
            if m != l and d + 1.5 < dist.get((i, m), 1e9) and via(i):
                dist[i, m] = d + 1.5; prev[i, m] = (i, l); heapq.heappush(heap, (d + 1.5, i, m))
    return None


def bridges(segs, vias, base, b):
    """Join pour pieces of one net that supply tracks on L16 separate: wide straight bridges on an outer layer, a via group at each end."""
    for net, w in (('SYS_3V3', 1.0), ('AU_GND', 0.6)):
        failed = set()
        for rnd in range(24):
            objs = base + [track_obj(*s) for s in segs] + [via_obj(v) for v in vias]; world = World(objs, 100)
            solid = [Obj(o.net, o.kind, o.layers, o.area(), o.ref) for o in objs]; pcs = [z for z in pour_pieces(solid, b) if z.net == net]
            cop = [o for o in solid if o.net == net]; nodes = cop + pcs; tree = STRtree([o.geom for o in nodes]); par = list(range(len(nodes)))

            def find(x):
                while par[x] != x:
                    par[x] = par[par[x]]; x = par[x]
                return x
            for i, o in enumerate(nodes):
                for k in tree.query(o.geom, predicate='intersects'):
                    if o.layers & nodes[k].layers:
                        par[find(i)] = find(int(k))
            used = {find(i) for i, o in enumerate(cop) if o.kind in ('smd', 'th')}
            grp = collections.defaultdict(list)
            for i, o in enumerate(pcs):
                if find(len(cop) + i) in used and 2 in o.layers:
                    grp[find(len(cop) + i)].append(o.geom)
            loose = [k for k in used if k not in grp]
            if loose:
                print('  bridge: no L16 copper for', net, [o.ref for i, o in enumerate(cop) if find(i) in loose and o.kind == 'smd'][:6])
            if len(grp) < 2:
                break
            size = lambda g: sum(x.area for x in g); mark = lambda g: tuple(round(v) for v in unary_union(g).centroid.coords[0])
            gs = sorted(grp.values(), key=lambda g: -size(g)); pick = [g for g in gs if mark(g) not in failed and g is not gs[0]]
            if not pick:
                break
            gs.remove(pick[-1]); gs.append(pick[-1]); small = unary_union(gs[-1]); rest = unary_union([x for g in gs[:-1] for x in g])
            best = None; big = small.area > 8; ends = {}
            for name, area in (('a', small), ('b', rest.intersection(small.buffer(9)))):
                x0, y0, x1, y1 = area.bounds; ends[name] = []
                for x in np.arange(x0, x1, 0.3):
                    for y in np.arange(y0, y1, 0.3):
                        p = Point(x, y)
                        if area.contains(p) and world.worst(p, 0.305, 'via', net, {0, 1, 2}) > 0.01 and not any(math.hypot(v[1] - x, v[2] - y) < 0.95 for v in vias) \
                                and all(o.geom.distance(p) > 0.41 for o in cop if o.kind == 'smd' and abs(o.geom.centroid.x - x) < 3 and abs(o.geom.centroid.y - y) < 3):
                            ends[name].append((float(x), float(y)))
                ends[name] += [(v[1], v[2]) for v in vias if v[0] == net and area.buffer(0.5).contains(Point(v[1], v[2]))]
            cand = sorted((math.dist(p, q), p, q) for p in ends['a'] for q in ends['b'] if math.dist(p, q) < 9)
            made = []; have = {(v[1], v[2]) for v in vias if v[0] == net}
            for width in ((w, w * 0.7, 0.4, 0.254) if not big else (w, w * 0.7, 0.5)):
                for k_, (d, p, q) in enumerate(cand[:12000 if big else 3000]):
                    if made and k_ > 6000:
                        break
                    if any(math.dist(e, f) < 0.95 for m in made for e in (p, q) for f in (m[0][0], m[0][-1])):
                        continue
                    for path in ([[p, q]] if big else octi(p, q)):
                        l = next((l for l in (1, 0) if world.worst(LineString(path), width / 2, 'track', net, {l}) > 0), None)
                        if l is not None:
                            made.append((path, l, width)); break
                    if len(made) == (3 if big else 1):
                        break
                if len(made) == (3 if big else 1):
                    break
            if not made:
                key = next(k for k, g in grp.items() if g is gs[-1]); layer = lambda keys, l: unary_union([o.geom for i, o in enumerate(nodes) if l in o.layers and find(i) in keys]) or None
                hit = None
                for width, room in ((0.254, 6), (0.152, 6), (0.254, 14), (0.127, 14)):
                    hit = maze(world, net, {l: layer({key}, l) for l in (0, 1, 2)}, {l: layer(set(grp) - {key}, l) for l in (0, 1, 2)}, width, room=room)
                    if hit:
                        break
                if not hit:
                    print('  bridge: no path for', net, [round(v, 1) for v in small.bounds], flush=True); failed.add(mark(gs[-1])); continue
                run = [hit[0]]
                for u, v, t in zip(hit, hit[1:], hit[2:] + [None]):
                    if u[2] != v[2]:
                        vias.append((net, v[0], v[1], 0.5, 0.3)); run = [v]
                    elif t is None or t[2] != v[2] or abs((t[0] - v[0]) - (v[0] - u[0])) + abs((t[1] - v[1]) - (v[1] - u[1])) > 1e-6:
                        segs.append((net, v[2], run[0][:2], v[:2], width)); run = [v]
                print('  bridge', net, 'maze', [tuple(round(v, 2) for v in h) for h in (hit[0], hit[-1])], 'width', width, flush=True); continue
            for path, l, width in made:
                segs += [(net, l, a, c, width) for a, c in zip(path, path[1:])]
                vias += [(net, *e, 0.61, 0.305) for e in (path[0], path[-1]) if e not in have]
                print('  bridge', net, 'L' + '12'[l], [round(v, 2) for e in path for v in e], 'width', width, 'joins', round(small.area, 1), 'mm2')
    return segs, vias


def merge_close(vias, ch, limit=0.6):
    """Drop a via of the same net that sits closer than the drill spacing to another one and link their tracks on both layers."""
    out = []
    for v in vias:
        k = next((u for u in out if u[0] == v[0] and math.hypot(u[1] - v[1], u[2] - v[2]) < limit), None)
        if k is None:
            out.append(v); continue
        for l in sorted({c[1] for c in ch if c[0] == v[0] and (math.dist(c[2][0], v[1:3]) < .002 or math.dist(c[2][-1], v[1:3]) < .002)}):
            ch.append([v[0], l, [(v[1], v[2]), (k[1], k[2])], [0.2]])
        print('  merged via', v[:3])
    return out


def chamfer(segs, vias, base, cut=0.3):
    """Replace corners sharper than 135 degrees between two tracks by a 45 degree cut, where clearances allow."""
    segs = [list(s) for s in segs]; ends = collections.defaultdict(list); done = 0
    for i, (n, l, p, q, w) in enumerate(segs):
        ends[n, l, round(p[0], 3), round(p[1], 3)].append((i, 2)); ends[n, l, round(q[0], 3), round(q[1], 3)].append((i, 3))
    world = World(base + [track_obj(*s) for s in segs] + [via_obj(v) for v in vias]); held = {(v[0], round(v[1], 3), round(v[2], 3)) for v in vias}
    pads = [o for o in base if o.kind in ('smd', 'th')]
    for (n, l, x, y), e in list(ends.items()):
        if len(e) != 2 or n in HANDS or (n, x, y) in held or any(o.net == n and l in o.layers and o.geom.distance(Point(x, y)) < 0.02 for o in pads):
            continue
        (i, a), (k, c) = e; u, v = segs[i][5 - a], segs[k][5 - c]; lu, lv = math.dist(u, (x, y)), math.dist(v, (x, y))
        cos = ((u[0] - x) * (v[0] - x) + (u[1] - y) * (v[1] - y)) / (lu * lv)
        if cos < math.cos(math.radians(133)):
            continue
        for c0 in (cut, cut / 2, cut / 4):
            d = min(c0, 0.45 * lu, 0.45 * lv)
            pu, pv = (x + (u[0] - x) * d / lu, y + (u[1] - y) * d / lu), (x + (v[0] - x) * d / lv, y + (v[1] - y) * d / lv); w = min(segs[i][4], segs[k][4])
            if d >= 0.03 and world.worst(LineString([pu, pv]), w / 2, 'track', n, {l}) > -EPS:
                segs[i][a] = pu; segs[k][c] = pv; segs.append([n, l, pu, pv, w]); done += 1; break
    print('  chamfered corners', done)
    return [tuple(s) for s in segs]


def drop_thin(segs, vias, base, b, limit=0.2032):
    """Remove ground tracks under the 8 mil minimum of the GND rule where the pours alone keep every pad connected."""
    keep = list(range(len(segs))); gone = 0
    for net in ('GND', 'AU_GND'):
        objs = [Obj(o.net, o.kind, o.layers, o.area(), o.ref) for o in base + [track_obj(*s, i) for i, s in enumerate(segs)] + [via_obj(v) for v in vias]]
        nodes = [o for o in objs if o.net == net] + [z for z in pour_pieces(objs, b) if z.net == net] + ([Obj(net, 'plane', {3}, Polygon(b.outline[0]), None)] if net == 'GND' else [])
        tree = STRtree([o.geom for o in nodes]); edges = []
        for i, o in enumerate(nodes):
            for k in tree.query(o.geom, predicate='intersects'):
                q = nodes[k]
                if k > i and (o.layers & q.layers or (q.kind == 'plane' and o.kind in ('via', 'th'))):
                    edges.append((i, int(k)))
        thin = [i for i, o in enumerate(nodes) if o.kind == 'track' and segs[o.ref][4] < limit]

        def groups(out):
            par = list(range(len(nodes)))

            def find(x):
                while par[x] != x:
                    par[x] = par[par[x]]; x = par[x]
                return x
            for i, k in edges:
                if i not in out and k not in out:
                    par[find(i)] = find(k)
            return len({find(i) for i, o in enumerate(nodes) if o.kind in ('smd', 'th', 'via') and i not in out})
        out, n0 = set(), groups(set())
        for i in thin:
            if groups(out | {i}) == n0:
                out.add(i)
        gone += len(out); dead = {nodes[i].ref for i in out}; keep = [k for k in keep if k not in dead]
        print('  thin', net, 'tracks', len(thin), 'covered by the pour', len(out))
    return [segs[k] for k in keep]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('raw'); ap.add_argument('--out'); ap.add_argument('--svg'); a = ap.parse_args()
    b, place, pads, holes, _ = rt.load(); raw = json.load(open(a.raw))
    base = static(b, pads, holes); hs, hv = rt.hand()
    vias = [(n, x, y, rt.VIA, rt.DRILL) for n, x, y in {tuple(v) for v in map(tuple, raw['vias'])}] + [(n, x, y, rt.VIA, rt.DRILL) for n, x, y in hv]
    ch = chains(raw['segs']) + [[n, l, [(ax, ay), (bx, by)], [w]] for n, l, ax, ay, bx, by, w in hs]
    ch.sort(key=lambda c: c[0])
    vias = merge_close(vias, ch)
    work = straighten(ch, base, vias)
    segs, objs = widen(work, base, vias)
    segs = tune(segs, vias, base, pads); objs = [track_obj(*s) for s in segs]
    vias = big_vias(vias, base, objs)
    if os.environ.get('FIN_CACHE'):
        import pickle; pickle.dump((segs, vias, base, b), open(os.environ['FIN_CACHE'], 'wb'))
    segs = [tuple(s) for s in segs]; segs, vias = bridges(segs, vias, base, b); objs = [track_obj(*s) for s in segs]
    vias += stitch(vias, base, objs, b)
    if verify(segs, vias, [], base, b)[1]:         # a stitching via may cut a narrow piece of a supply pour
        print('  second pass of bridges', flush=True); segs, vias = bridges([tuple(s) for s in segs], vias, base, b)
    segs = chamfer(drop_thin(segs, vias, base, b), vias, base); objs = [track_obj(*s) for s in segs]
    tears = teardrops(segs, vias, base, objs)
    bad, opens = verify(segs, vias, tears, base, b)
    for _ in range(3):      # rounding of the routing grid leaves a few micrometres: narrow those segments
        slim = {}
        for i, (n, l, p, q, w) in enumerate(segs):
            m = tuple(round(v, 2) for v in LineString([p, q]).centroid.coords[0])
            for v in bad:
                if v[0] != 'drill' and v[1] == 'track' and v[2] == n and math.dist(v[-1], m) < 0.03:
                    slim[i] = max(slim.get(i, 0), -v[0] + 0.002)
        if not slim:
            break
        for i, d in slim.items():
            n, l, p, q, w = segs[i]; segs[i] = (n, l, p, q, max(0.1016, w - 2 * d))
        bad, opens = verify(segs, vias, tears, base, b)
    L = sum(math.dist(p, q) for n, l, p, q, w in segs)
    print('segments', len(segs), 'vias', len(vias), 'teardrops', len(tears), 'length', round(L), 'violations', len(bad), 'open nets', len(opens))
    for v in sorted(bad, key=str)[:20]:
        print('  ', v)
    for n, g in sorted(opens.items()):
        print('   open', n, ' | '.join(' '.join(x[:4]) + (f' +{len(x) - 4}' if len(x) > 4 else '') for x in sorted(g, key=len)))
    if a.out:
        json.dump({'segs': segs, 'vias': vias, 'tears': [[n, l, poly, ref if isinstance(ref, str) else ['via', int(ref[1])], si] for n, l, _, poly, ref, si in tears], 'open': opens}, open(a.out, 'w'))
    if a.svg:
        svg(b, pads, segs, vias, tears, a.svg + '-top.svg', 0); svg(b, pads, segs, vias, tears, a.svg + '-bottom.svg', 1)


if __name__ == '__main__':
    main()
