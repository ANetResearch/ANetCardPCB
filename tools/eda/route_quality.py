#!/usr/bin/env python3
"""Geometric quality of a finished routing: what a reviewer sees, as numbers. Needs shapely for nothing; plain Python.

    python3 tools/eda/route_quality.py routes.json [--json out.json] [--list]

A track is split at pads, vias and junctions into chains. Reported: widths in use, width changes inside chains, short segments,
directions off the 45 degree grid, bends and sharp bends, staircases (two opposite 45 degree bends closer than 1 mm), detours
(chain length against the shortest 45 degree path of its ends), acute junctions, loose ends, via sizes and signal vias.
"""
import argparse
import collections
import json
import math

PLANE = ('GND', 'SYS_3V3', 'AU_GND')


def key(p):
    return round(p[0], 3), round(p[1], 3)


def chains(segs, vias):
    at = collections.defaultdict(list)
    for i, (n, l, p, q, w) in enumerate(segs):
        at[n, l, key(p)].append(i); at[n, l, key(q)].append(i)
    stop = {(v[0], key(v[1:3])) for v in vias}; seen, out = set(), []

    def walk(i, end):
        path = []
        while True:
            n, l, p, q, w = segs[i]; k = key(end)
            nb = [j for j in at[n, l, k] if j != i]
            if len(at[n, l, k]) != 2 or (n, k) in stop or not nb or nb[0] in seen:
                return path
            i = nb[0]; seen.add(i); a, b = segs[i][2], segs[i][3]; end = b if key(a) == k else a; path.append((i, end))
    for i, (n, l, p, q, w) in enumerate(segs):
        if i in seen or math.dist(p, q) < 1e-6:
            continue
        seen.add(i); f, r = walk(i, q), walk(i, p)
        pts = [e for _, e in reversed(r)] + [p, q] + [e for _, e in f]; ws = [segs[j][4] for j, _ in reversed(r)] + [w] + [segs[j][4] for j, _ in f]
        out.append((n, l, pts, ws))
    return out


def report(r, ends=0.02):
    segs = [(s[0], s[1], tuple(s[2]), tuple(s[3]), round(s[4], 4)) for s in r['segs']]; vias = r['vias']; C = chains(segs, vias); m = collections.OrderedDict(); L = [math.dist(s[2], s[3]) for s in segs]
    where = collections.defaultdict(list); w = collections.Counter(s[4] for s in segs)
    ang = lambda a, b: math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    m['segments'] = len(segs); m['length_mm'] = round(sum(L)); m['widths'] = len(w); m['width_list'] = {str(k): v for k, v in sorted(w.items())}
    m['width_changes'] = m['bends_45'] = m['bends_sharp'] = m['staircases'] = m['detours'] = m['off_grid'] = 0
    for n, l, pts, ws in C:
        turns = []
        for i in range(1, len(pts) - 1):
            t = (ang(pts[i], pts[i + 1]) - ang(pts[i - 1], pts[i]) + 180) % 360 - 180
            if abs(ws[i] - ws[i - 1]) > 1e-4:
                m['width_changes'] += 1; where['width_changes'].append((n, l, key(pts[i])))
            if abs(t) > 50:
                m['bends_sharp'] += 1; where['bends_sharp'].append((n, l, key(pts[i])))
            elif abs(t) > 1:
                m['bends_45'] += 1
            if abs(t) > 1:
                turns.append((i, t))
        for (i, a), (j, b) in zip(turns, turns[1:]):
            if a * b < 0 and sum(math.dist(pts[k], pts[k + 1]) for k in range(i, j)) < 1.0:
                m['staircases'] += 1; where['staircases'].append((n, l, key(pts[i])))
        d = sum(math.dist(p, q) for p, q in zip(pts, pts[1:])); dx, dy = abs(pts[0][0] - pts[-1][0]), abs(pts[0][1] - pts[-1][1]); best = max(dx, dy) + 0.4142 * min(dx, dy)
        if d > 1.25 * best + 1.0:
            m['detours'] += 1; where['detours'].append((n, l, key(pts[0]), key(pts[-1]), round(d, 1), round(best, 1)))
        for p, q in zip(pts, pts[1:]):
            a = ang(p, q) % 45
            if math.dist(p, q) > 0.02 and min(a, 45 - a) > 1:
                m['off_grid'] += 1; where['off_grid'].append((n, l, key(p)))
    m['short_segments'] = sum(x < 0.3 for x in L); m['very_short_segments'] = sum(x < 0.1 for x in L)
    at = collections.defaultdict(list)
    for n, l, p, q, _ in segs:
        at[n, l, key(p)].append(ang(p, q)); at[n, l, key(q)].append(ang(q, p))
    ac = [k for k, a in at.items() if len(a) > 2 and any(1 < abs((x - y + 180) % 360 - 180) < 80 for i, x in enumerate(a) for y in a[:i])]
    m['acute_junctions'] = len(ac); where['acute_junctions'] = ac
    m['via_sizes'] = {f'{k[0]}/{k[1]}': v for k, v in collections.Counter((round(v[3], 3), round(v[4], 3)) for v in vias).items()}; m['vias'] = len(vias); m['signal_vias'] = sum(v[0] not in PLANE for v in vias)
    multi = [c for c in C if c[0] not in PLANE]; m['bends_per_signal_chain'] = round(sum(len(c[2]) - 2 for c in multi) / max(1, len(multi)), 2)
    return m, where


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('routes', nargs='+'); ap.add_argument('--json'); ap.add_argument('--list', action='store_true'); a = ap.parse_args(); all_ = {}
    for f in a.routes:
        m, where = report(json.load(open(f))); all_[f] = m
        if a.list:
            for k, v in where.items():
                print(k, v[:40])
    for k in next(iter(all_.values())):
        print(f'{k:24}', *(f'{str(m[k]):>40}' for m in all_.values()))
    if a.json:
        json.dump(all_, open(a.json, 'w'), indent=1)


if __name__ == '__main__':
    main()
