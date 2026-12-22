#!/usr/bin/env python3
"""Copper resistance between two pads of a net, solved on the track network (pads and vias join; pours are left out, so the value is an upper bound).

    PYTHONPATH=<shapely, numpy> python3 tools/eda/supply_drop.py routes.json <folder of the board module> <board module> [--json out.json]
"""
import collections, json, math, sys
import numpy as np
from shapely.geometry import LineString, Polygon

SHEET = {0: 0.0175 / 0.035, 1: 0.0175 / 0.035, 2: 0.0175 / 0.0152}   # mohm per square: 35 um outer, 15.2 um inner copper
VIA = 0.0175 * 1.6 / (math.pi * 0.3 * 0.020)                         # mohm: 0.3 mm hole, 20 um plating, full board thickness
PATHS = [('BAT+', 'POWER.1', 'Q3.3', 1.0, 'battery to the battery switch'), ('VIN', 'Q3.2', 'Q1.2', 1.0, 'battery switch to the power switch'), ('VIN', 'Q4.2', 'Q1.2', 1.0, 'USB supply to the power switch'), ('VIN', 'MASTER_SW.2', 'Q1.2', 0.1, 'slide switch'),
         ('VOUT', 'Q1.3', 'U7.1', 0.8, 'power switch to the 3.3 V regulator'), ('VOUT', 'Q1.3', 'U6.1', 0.15, 'power switch to the audio regulator'), ('VOUT', 'Q1.3', 'R51.1', 1.0, 'power switch to the speaker amplifier'),
         ('VBUS', 'USB1.11', 'D4.2', 1.0, 'USB socket to the diode'), ('AU_3V3', 'U6.5', 'U17.14', 0.1, 'audio regulator to the headphone amplifier')]


def rise(i, l, w):
    """Temperature rise of a track after the IPC-2221 chart formula, still air, no help from planes: an upper bound."""
    area = w * (0.0152 if l == 2 else 0.035) / 0.00064516; return (abs(i) / ((0.024 if l == 2 else 0.048) * area ** 0.725)) ** (1 / 0.44)


def resistance(net, a, b, segs, vias, pads, amps=None, hot=None):
    own = [(f'{p[0]}.{p[1]}', {0, 1, 2} if p[3] == 2 else {p[3]}, Polygon(p[4]).buffer(0.01)) for p in pads if p[2] == net]; mine = [s for s in segs if s[0] == net]; vs = [v for v in vias if v[0] == net]
    ends = collections.defaultdict(set)
    for _, l, p, q, _ in mine:
        ends[l] |= {tuple(p), tuple(q)}
    node = {}

    def at(l, p):
        for name, ls, g in own:
            if l in ls and g.intersects(LineString([p, (p[0] + 1e-6, p[1])])):
                return name
        for i, v in enumerate(vs):
            if math.dist(v[1:3], p) <= v[3] / 2 + 1e-3:
                return 'via', i, l
        return l, round(p[0], 2), round(p[1], 2)
    edges = []
    for _, l, p, q, w in mine:
        d = math.dist(p, q); run = [tuple(p)] + [m for _, m in sorted((math.dist(p, m), m) for m in ends[l] if 1e-4 < math.dist(p, m) < d - 1e-4 and abs(math.dist(p, m) + math.dist(m, q) - d) < 1e-4)] + [tuple(q)]
        edges += [(at(l, u), at(l, v), SHEET[l] * math.dist(u, v) / w, (l, w, u, v)) for u, v in zip(run, run[1:]) if math.dist(u, v) > 1e-6]
    for i, v in enumerate(vs):
        edges += [(('via', i, k), ('via', i, m), VIA * f) for k, m, f in ((0, 2, 0.87), (2, 1, 0.13))]
        for name, ls, g in own:
            if g.intersects(LineString([v[1:3], (v[1] + 1e-6, v[2])])):
                edges += [(name, ('via', i, l), 1e-3) for l in ls]
    edges += [(own[i][0], own[k][0], 1e-3) for i in range(len(own)) for k in range(i) if own[i][1] & own[k][1] and own[i][2].intersects(own[k][2])]      # pads that overlap
    for e in edges:
        for n in e[:2]:
            node.setdefault(n, len(node))
    if a not in node or b not in node:
        return None
    n = len(node); G = np.eye(n) * 1e-12
    for u, v, r, *_ in edges:
        i, k = node[u], node[v]
        if i != k:
            g = 1 / max(r, 1e-6); G[i, i] += g; G[k, k] += g; G[i, k] -= g; G[k, i] -= g
    I = np.zeros(n); I[node[a]], I[node[b]] = 1, -1; U = np.linalg.solve(G, I); r = U[node[a]] - U[node[b]];
    if hot is not None and r < 1e6:
        for u, v, q, *t in edges:
            if t:
                i = (U[node[u]] - U[node[v]]) / q * amps; hot.append((round(float(rise(i, t[0][0], t[0][1])), 1), 'L' + str({0: 1, 1: 2, 2: 16}[t[0][0]]), t[0][1], round(float(abs(i)), 2), round(math.dist(t[0][2], t[0][3]), 2), [round(x, 2) for x in t[0][2]], [round(x, 2) for x in t[0][3]]))
    return round(float(r), 1) if r < 1e6 else None


def main(routes, folder, module, *rest):
    sys.path.insert(0, folder); pads = __import__(module).load()[2]; r = json.load(open(routes)); out = []
    for net, a, b, i, what in PATHS:
        own = sorted(f'{k[0]}.{k[1]}' for k in pads if k[2] == net); q = [x if x in own else next(p for p in own if p.startswith(x.split('.')[0] + '.')) for x in (a, b)]
        hot = []; v = resistance(net, *q, r['segs'], r['vias'], pads, i, hot); hot = sorted((h for h in hot if h[4] > 0.4), reverse=True)[:3]; out.append({'net': net, 'from': q[0], 'to': q[1], 'mohm': v, 'amps': i, 'drop_mv': v and round(v * i, 1), 'path': what, 'hottest': hot}); print(f"{net:8}{q[0]:14}{q[1]:10}{str(v):>8} mohm {str(out[-1]['drop_mv']):>7} mV at {i} A   {what}   hottest {hot}")
    if rest[:1] == ('--json',):
        json.dump(out, open(rest[1], 'w'), indent=1)


if __name__ == '__main__':
    main(*sys.argv[1:])
