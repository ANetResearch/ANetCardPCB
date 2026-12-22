#!/usr/bin/env python3
"""Pin-to-pin routed lengths of the buses (series resistors included) and their skew.

    python3 tools/eda/bus_skew.py routes.json plan-dir
Lengths follow the copper: shortest path through tracks and vias (1.6 mm board, vias counted with the layer spacing).
"""
import collections, heapq, itertools, json, math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'drafts', os.environ.get('REV', 'R23')))
from shapely.geometry import LineString, Point, Polygon  # noqa: E402

DZ = {(0, 1): 1.6, (0, 2): 1.35, (1, 2): 0.21}
SERIES = {'R9', 'R2', 'R3', 'R4', 'R5', 'R6', 'R65', 'R66'}


def graph(route, pads):
    E = collections.defaultdict(dict)
    link = lambda a, b, d: (E[a].__setitem__(b, min(d, E[a].get(b, 1e9))), E[b].__setitem__(a, min(d, E[b].get(a, 1e9))))
    key = lambda n, p, l: (n, round(p[0], 2), round(p[1], 2), l)
    by = collections.defaultdict(lambda: ([], [], []))
    for s in route['segs']:
        by[s[0]][0].append(s)
    for v in route['vias']:
        by[v[0]][1].append(v)
    for p in pads:
        by[p[2]][2].append(p)
    for n, (S, V, P) in by.items():
        if n in ('', 'GND', 'AU_GND', 'SYS_3V3'):
            continue
        pts = [(tuple(e), s[1]) for s in S for e in s[2:4]] + [((v[1], v[2]), l) for v in V for l in (0, 1, 2)]
        for s in S:
            L = LineString(s[2:4])
            on = sorted({(round(L.project(Point(p)), 3), key(n, p, l)) for p, l in pts if l == s[1] and L.distance(Point(p)) < s[4] / 2 + .01})
            for (a, x), (c, y) in zip(on, on[1:]):
                link(x, y, c - a)
        for v in V:
            for a, c in itertools.combinations((0, 1, 2), 2):
                link(key(n, v[1:3], a), key(n, v[1:3], c), DZ[a, c])
        for p in P:
            g = Polygon(p[4]).buffer(.02); on = [key(n, q, l) for q, l in pts if (p[3] == 2 or l == p[3]) and g.contains(Point(q))]
            for k in on:
                link((p[0], str(p[1])), k, 0.0)
    for r in SERIES:
        link((r, '1'), (r, '2'), 0.6)
    return E


def dist(E, a, b):
    D = {a: 0}; c = itertools.count(); h = [(0, next(c), a)]
    while h:
        d, _, x = heapq.heappop(h)
        if x == b:
            return d
        if d > D[x]:
            continue
        for y, w in E[x].items():
            if d + w < D.get(y, 1e9):
                D[y] = d + w; heapq.heappush(h, (d + w, next(c), y))
    return float('nan')


GROUPS = {   # name: (MCU pin, load pin) per signal; the first one is the clock
    'LCD SPI (LCD1)': {'SCLK': ('U1.17', 'LCD1.9'), 'MOSI': ('U1.16', 'LCD1.10'), 'CS': ('U1.15', 'LCD1.8'), 'DC': ('U1.23', 'LCD1.7')},
    'TF SPI (J1)': {'SCLK': ('U1.27', 'J1.5'), 'MOSI': ('U1.24', 'J1.3'), 'MISO': ('U1.44', 'J1.7'), 'CS': ('U1.48', 'J1.2')},
    'Flash (U4)': {'CLK': ('U1.33', 'U4.6'), 'D': ('U1.35', 'U4.5'), 'Q': ('U1.34', 'U4.2'), 'HD': ('U1.30', 'U4.7'), 'WP': ('U1.31', 'U4.3'), 'CS': ('U1.32', 'U4.1')},
    'I2S codec (U10)': {'BCLK': ('U1.19', 'U10.6'), 'WS': ('U1.18', 'U10.8'), 'DOUT': ('U1.22', 'U10.9'), 'MCLK': ('U1.43', 'U10.2')},
    'I2S ADC (U12)': {'BCLK': ('U1.19', 'U12.9'), 'WS': ('U1.18', 'U12.10'), 'DIN': ('U1.21', 'U12.11'), 'MCLK': ('U1.43', 'U12.5')},
    **{f'I2C {u}': {'SCL': ('U1.14', f'{u}.{c}'), 'SDA': ('U1.13', f'{u}.{d}')} for u, c, d in (('U3', 1, 2), ('U10', 1, 19), ('U12', 4, 3), ('U13', 27, 28), ('U15', 13, 14), ('U16', 1, 2))},
}


def report(route, pads):
    E = graph(route, pads); pin = lambda s: tuple(s.split('.', 1)); out = {}
    for g, sig in GROUPS.items():
        L = {k: round(dist(E, pin(a), pin(b)), 2) for k, (a, b) in sig.items()}; clk = next(iter(L.values()))
        out[g] = {'mm': L, 'max_minus_min': round(max(L.values()) - min(L.values()), 2), 'worst_to_clock': round(max(abs(v - clk) for v in L.values()), 2)}
    return out


if __name__ == '__main__':
    import route as rt
    b, _, pads, holes, _ = rt.load()
    for g, r in report(json.load(open(sys.argv[1])), pads).items():
        print(f"{g:18} span {r['max_minus_min']:6.2f} mm, to clock {r['worst_to_clock']:6.2f} mm = {r['worst_to_clock'] * 6.1:5.0f} ps  {r['mm']}")
