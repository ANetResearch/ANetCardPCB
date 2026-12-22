"""Fit check of the enclosure: interference, clearances and assembly paths.

Every part is loaded as a closed mesh (manifold3d). The board and its components come from the
boards/<rev>-3d.json file of the site, so the check uses the same positions as the viewer.

1. Interference of every pair in the assembled state. Pairs in CONTACT are pressed or glued on
   purpose and are listed with their overlap instead of being counted.
2. Smallest gap between the shells and each component of the board.
3. Assembly paths: each step of sequence.json moves its parts along a straight line into the
   parts installed before; the overlap is sampled along the path.

Usage: python3 tools/case/fit.py enclosure/E1 --board3d boards/r28-3d.json
"""
import argparse
import concurrent.futures as cf
import json
import math
import os
import sys

import manifold3d as m3
import numpy as np
import trimesh

T = 1.6
EPS = 0.02      # mm3: below the tessellation error of curved faces that touch
CONTACT = {     # flexible or bonded pairs, and threads
    frozenset(p) for p in [
        ('screw-1', 'front'), ('screw-2', 'front'), ('screw-3', 'front'), ('screw-4', 'front'),
        ('lcd-foam', 'front'), ('speaker-foam', 'rear'), ('mic1-foam', 'rear'), ('mic2-foam', 'rear'),
        ('pipe-charge', 'rear'), ('pipe-status', 'front'), ('mic1-foam', 'board'), ('mic2-foam', 'board'),
        ('usb', 'board'), ('usb-tongue', 'board'), ('jack', 'board'), ('usb', 'usb-tongue'), ('tf-card', 'board'), ('coil', 'coil-ferrite')]}


def load(path):
    t = trimesh.load(path)
    m = m3.Manifold(m3.Mesh(np.asarray(t.vertices, dtype=np.float32), np.asarray(t.faces, dtype=np.uint32)))
    if m.status() != m3.Error.NoError or m.is_empty():
        sys.exit(f'{path}: {m.status()}')
    return m


def prism(poly, z0, z1, holes=()):
    def cs(q):
        q = np.asarray(q, dtype=np.float64)
        area = np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1])
        return m3.CrossSection(q if area > 0 else q[::-1])
    c = cs(poly)
    for h in holes:
        c = c - cs(h)
    return m3.Manifold.extrude(c, z1 - z0).translate((0, 0, z0))


def board_parts(data):
    """Solids of the board and of every component, in the board frame."""
    out = {}
    pcb = prism(data['outline'], -T, 0.0, data['holes'])
    skip = {'USB1', 'J2'}          # replaced by the detailed bodies of the enclosure model
    for p in data['parts']:
        if p['des'] in skip:
            continue
        s = -1 if p['side'] == 'B' else 1
        z = (lambda a, b: (-T - b, -T - a)) if s < 0 else (lambda a, b: (a, b))
        items = []
        if p['shape'] == 'model':
            for b in p['boxes']:
                z0, z1 = z(b[5], b[6])
                items.append(m3.Manifold.cube((b[2], b[3], z1 - z0), True).rotate((0, 0, b[4])).translate((b[0], b[1], (z0 + z1) / 2)))
            for c in p.get('cyls') or []:
                z0, z1 = z(c[3], c[4])
                items.append(m3.Manifold.cylinder(z1 - z0, c[2], c[2], 24).translate((c[0], c[1], z0)))
        elif p['shape'] == 'disc':
            z0, z1 = z(0, p['h'])
            items.append(m3.Manifold.cylinder(z1 - z0, p['r'], p['r'], 48).translate((p['c'][0], p['c'][1], z0)))
        else:
            z0, z1 = z(-(p.get('sink') or 0), p['h'] - (p.get('sink') or 0))
            items.append(prism(p['poly'], z0, z1))
            if p.get('lever'):
                a = p['lever']
                z0, z1 = z(a[4], a[5])
                items.append(m3.Manifold.cube((a[1] - a[0], a[3] - a[2], z1 - z0)).translate((a[0], a[2], z0)))
            if p.get('wheel'):
                w = p['wheel']
                z0, z1 = z(w['z0'], w['z1'])
                items.append(m3.Manifold.cylinder(z1 - z0, 7.25, 7.25, 96).translate((w['c'][0], w['c'][1], z0)))
        out[p['des']] = m3.Manifold.batch_boolean(items, m3.OpType.Add) if len(items) > 1 else items[0]
    return pcb, out


def wire(pts, r):
    """Tube along the same spline as the viewer (centripetal Catmull-Rom), as hulls of spheres."""
    q = spline(pts)
    ball = [m3.Manifold.sphere(r, 12).translate(tuple(p)) for p in q]
    return m3.Manifold.batch_boolean([m3.Manifold.batch_hull([a, b]) for a, b in zip(ball, ball[1:])], m3.OpType.Add)


def spline(pts, n=8):
    p = [np.array(q, float) for q in pts]
    p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        t = [0.0]
        for k in range(3):
            t.append(t[-1] + max(1e-6, np.linalg.norm(p[i + k] - p[i + k - 1]) ** 0.5))
        for s in np.linspace(t[1], t[2], n, endpoint=False):
            A = [(t[k + 1] - s) / (t[k + 1] - t[k]) * p[i - 1 + k] + (s - t[k]) / (t[k + 1] - t[k]) * p[i + k] for k in range(3)]
            B = [(t[k + 2] - s) / (t[k + 2] - t[k]) * A[k] + (s - t[k]) / (t[k + 2] - t[k]) * A[k + 1] for k in range(2)]
            out.append((t[2] - s) / (t[2] - t[1]) * B[0] + (s - t[1]) / (t[2] - t[1]) * B[1])
    return out + [p[-2]]


def overlap(a, b):
    return (a ^ b).volume()


def hit_box(a, b):
    q = (a ^ b).bounding_box()
    return [round(v, 2) for v in q]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('dir')
    ap.add_argument('--board3d', required=True)
    a = ap.parse_args()
    seq = json.load(open(os.path.join(a.dir, 'sequence.json'), encoding='utf-8'))
    names = sorted(f[:-4] for f in os.listdir(os.path.join(a.dir, 'stl')) if f.endswith('.stl'))
    P = {n: load(os.path.join(a.dir, 'stl', n + '.stl')) for n in names}
    pcb, comps = board_parts(json.load(open(a.board3d, encoding='utf-8')))
    P['board'] = m3.Manifold.batch_boolean([pcb] + list(comps.values()), m3.OpType.Add)
    names.append('board')
    rep = {'interference': [], 'contacts': [], 'gaps': {}, 'paths': []}
    pairs = [(x, y) for i, x in enumerate(names) for y in names[i + 1:]]

    def test(pq):
        x, y = pq
        bx, by = P[x].bounding_box(), P[y].bounding_box()
        if any(bx[k] > by[k + 3] or by[k] > bx[k + 3] for k in range(3)):
            return None
        v = overlap(P[x], P[y])
        return (x, y, round(v, 3), hit_box(P[x], P[y])) if v > EPS else None
    with cf.ThreadPoolExecutor(6) as ex:
        for r in ex.map(test, pairs):
            if r:
                rep['contacts' if frozenset(r[:2]) in CONTACT else 'interference'].append(r)
    # smallest gaps
    for shell in ('front', 'rear'):
        L = []
        with cf.ThreadPoolExecutor(6) as ex:
            for des, g in zip(comps, ex.map(lambda m: P[shell].min_gap(m, 3.0), comps.values())):
                if g < 3.0:
                    L.append((round(g, 3), des))
        rep['gaps'][shell] = sorted(L)[:14]
    for x, y in seq['gap_pairs']:
        rep['gaps'][f'{x} / {y}'] = round(P[x].min_gap(P[y], 5.0), 3)
    # wires: overlap with everything except the two bodies they end in, and developed length
    har = json.load(open(os.path.join(a.dir, 'harness.json'), encoding='utf-8'))['harness']
    ends = {'battery': ('battery', 'plug-battery'), 'speaker': ('speaker', 'plug-speaker'), 'nfc': ('coil', 'coil-ferrite', 'plug-nfc'),
            'motor': ('board',), 'cob': ('board',)}
    rep['wires'] = []
    for h in har:
        for w in h['wires']:
            q = spline(w['pts'])
            L = float(sum(np.linalg.norm(b - c) for b, c in zip(q, q[1:])))
            tube = wire(w['pts'], h['od'] / 2)
            bad = [(n, round(overlap(tube, P[n]), 3)) for n in names if n not in ends[h['id']] and overlap(tube, P[n]) > EPS]
            rep['wires'].append({'harness': h['id'], 'wire': w['name'], 'route': round(L, 1), 'cut': round(L + h['slack'], 0), 'overlap': bad,
                                 'gap_rear': round(P['rear'].min_gap(tube, 5.0), 2)})
    # assembly paths
    placed = []

    def path(job):
        step, mv, obs = job
        d = np.array(mv['dir'], float)
        d /= np.linalg.norm(d)
        body = m3.Manifold.batch_boolean([P[n] for n in mv['parts']], m3.OpType.Add)
        fixed = m3.Manifold.batch_boolean([P[n] for n in obs], m3.OpType.Add) if obs else None
        worst = (0.0, 0.0)
        if fixed is not None:
            base = sum(overlap(P[p], P[o]) for p in mv['parts'] for o in obs if frozenset((p, o)) in CONTACT)
            t = list(np.arange(0.05, 1.0, 0.1)) + list(np.arange(1.0, 14.1, 0.4))
            for s in [q for q in t if q <= mv.get('travel', 99)]:
                v = overlap(body.translate(tuple(-d * s)), fixed) - base
                if v > worst[0]:
                    worst = (v, s)
        return {'step': step, 'parts': mv['parts'], 'dir': mv['dir'], 'max_overlap': round(max(0.0, worst[0]), 3), 'at': round(float(worst[1]), 2)}
    jobs = []
    for st in seq['steps']:
        for mv in st['moves']:
            jobs.append((st['id'], mv, [p for p in placed if p not in mv.get('ignore', [])]))
            placed += mv['parts']
    with cf.ThreadPoolExecutor(6) as ex:
        rep['paths'] = list(ex.map(path, jobs))
    missing = [n for n in names if n not in placed]
    rep['not_in_sequence'] = missing
    os.makedirs(os.path.join(a.dir, 'reports'), exist_ok=True)
    json.dump(rep, open(os.path.join(a.dir, 'reports', 'fit.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('interference', len(rep['interference']))
    for r in rep['interference']:
        print('  ', r)
    print('intended contacts', [(r[0], r[1], r[2]) for r in rep['contacts']])
    for k, v in rep['gaps'].items():
        print('gap', k, v)
    for r in rep['wires']:
        print('wire', r)
    for r in rep['paths']:
        print('path', r)
    print('not in sequence', missing)


if __name__ == '__main__':
    main()
