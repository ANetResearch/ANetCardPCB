"""Fit check of the enclosure: interference, clearances and assembly paths.

Every part is loaded as a closed mesh (manifold3d). The board and its components come from the
boards/<rev>-3d.json file of the site, so the check uses the same positions as the viewer.

1. Interference of every pair in the assembled state. Pairs in CONTACT are pressed or glued on
   purpose and are listed with their overlap instead of being counted.
2. Smallest gap between the shells and each component of the board.
3. Assembly paths: each step of sequence.json moves its parts along a straight line into the
   parts installed before; the overlap is sampled along the path. The board enters tilted, wheel first,
   and is laid flat: that path is sampled as a rotation followed by a slide.

The checks run for every front style with both key sets, and for every light symbol. Results are kept
per pair of solids, with the first configuration that has the pair.

Usage: python3 tools/case/fit.py <work folder> --board3d boards/r28-3d.json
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

from enclosure import KEYS, NOTCH, PRINTED, STYLES, SYMBOLS, solid_name  # noqa: E402

T = 1.6
EPS = 0.02      # mm3: below the tessellation error of curved faces that touch
CONTACT = {     # flexible, pressed or bonded pairs, and threads
    frozenset(p) for p in [
        ('lcd-foam', 'front'), ('speaker-foam', 'front'), ('pipe-status', 'front'), ('pipes-row', 'front'),
        ('usb', 'board'), ('usb-tongue', 'board'), ('jack', 'board'), ('usb', 'usb-tongue'), ('tf-card', 'board'), ('coil', 'coil-ferrite')]
    + [(f'insert-{i}', 'front') for i in range(1, 5)] + [(f'insert-{i}', f'screw-{i}') for i in range(1, 5)]}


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


G = {}          # solids and tables of the worker process


def setup(folder, board3d):
    pcb, comps = board_parts(json.load(open(board3d, encoding='utf-8')))
    G.update(dir=folder, solids={'board': m3.Manifold.batch_boolean([pcb] + list(comps.values()), m3.OpType.Add)}, comps=comps, memo={},
             seq=json.load(open(os.path.join(folder, 'sequence.json'), encoding='utf-8')),
             har=json.load(open(os.path.join(folder, 'harness.json'), encoding='utf-8'))['harness'])


def solid(name):
    if name not in G['solids']:
        G['solids'][name] = load(os.path.join(G['dir'], 'stl', name + '.stl'))
    return G['solids'][name]


def memo(key, fn):
    if key not in G['memo']:
        G['memo'][key] = fn()
    return G['memo'][key]


def covered(*names):
    """True when an earlier configuration has the same solids side by side."""
    return any(k.issuperset(names) for k in G['known'])


def pair(x, y):
    if covered(x, y):
        return 0.0
    a, b = solid(x), solid(y)
    p, q = a.bounding_box(), b.bounding_box()
    if any(p[k] > q[k + 3] or q[k] > p[k + 3] for k in range(3)):
        return 0.0
    return memo(('v',) + tuple(sorted((x, y))), lambda: overlap(a, b))


def slide(mv, files, obs, step):
    """Largest overlap while the parts travel in along a straight line, pair by pair."""
    d = np.array(mv['dir'], float)
    d /= np.linalg.norm(d)
    way = [q for q in list(np.arange(0.05, 1.0, 0.15)) + list(np.arange(1.0, 14.1, 0.5)) if q <= mv.get('travel', 99)]
    if not any(files.get(p) for p in mv['parts']):
        return None
    hinge = mv.get('hinge')
    if hinge:
        A_, X_ = zip(*hinge['way'])
        # finely where the parts are close to their place, then the slide along the tilted board, then straight up
        way = [('r', q) for q in (0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6.5, A_[-1])] + [('s', q) for q in (1.0, 2.0, 3.0, hinge['slide'])] + [('u', q) for q in (2.0, 5.0, 9.0, 14.0)]

    def place(m, s):
        if not hinge:
            return m.translate(tuple(-d * s))
        kind, v = s
        deg = v if kind == 'r' else A_[-1]
        a = math.radians(deg)
        m = m.translate((-hinge['x'], 0, -hinge['z'])).rotate((0, -deg, 0)).translate((hinge['x'] + float(np.interp(deg, A_, X_)), 0, hinge['z']))
        k = v if kind == 's' else hinge['slide'] if kind == 'u' else 0.0
        return m.translate((-k * math.cos(a), 0, -k * math.sin(a) - (v if kind == 'u' else 0.0)))

    def run(a, b, soft):
        A, B = solid(a), solid(b)
        p, q = A.bounding_box(), B.bounding_box()
        far = np.zeros(3) if hinge else -d * way[-1]
        if not hinge and any(min(p[k], p[k] + far[k]) > q[k + 3] or q[k] > max(p[k + 3], p[k + 3] + far[k]) for k in range(3)):
            return 0.0, 0.0
        # pressed and bonded pairs overlap on purpose: their overlap in the end position is allowed all the way
        base = (pair(a, b) if soft else 0.0) + mv.get('press', 0.0)
        return max(((overlap(place(A, s), B) - base, s if not hinge else (s[1] if s[0] == 'r' else A_[-1] + s[1])) for s in way), default=(0.0, 0.0))
    worst = (0.0, 0.0, '')
    for p in mv['parts']:
        for o in obs:
            a, b = files.get(p), files.get(o)
            if not a or not b or covered(a, b):
                continue
            v, at = memo(('p', a, b, tuple(mv['dir'])), lambda: run(a, b, frozenset((p, o)) in CONTACT))
            if v > worst[0]:
                worst = (v, at, o)
    return {'step': step, 'parts': mv['parts'], 'dir': mv['dir'], 'max_overlap': round(worst[0], 3), 'at': round(float(worst[1]), 2), 'with': worst[2]}


def check(job):
    """All checks for a list of configurations; pairs that an earlier configuration covers are left out."""
    known, cfgs = job
    G['known'] = [set(k) for k in known]
    out = []
    seq, har = G['seq'], G['har']
    ids = [p for st in seq['steps'] for mv in st['moves'] for p in mv['parts']]
    for cfg in cfgs:
        files = {p: ('board' if p == 'board' else solid_name(p, cfg)) for p in ids}
        have = [p for p in ids if files[p]]
        rep = {'config': cfg, 'interference': [], 'contacts': [], 'gaps': {}, 'paths': [], 'wires': []}
        for i, x in enumerate(have):
            for y in have[i + 1:]:
                v = pair(files[x], files[y])
                if v > EPS:
                    row = (x, y, round(v, 3), hit_box(solid(files[x]), solid(files[y])))
                    rep['contacts' if frozenset((x, y)) in CONTACT else 'interference'].append(row)
        for shell in ('front', 'rear'):
            f = files[shell]
            if covered(f):
                continue
            rep['gaps'][shell] = memo(('g', f), lambda: sorted((round(g, 3), des) for des, g in ((k, solid(f).min_gap(m, 1.5)) for k, m in G['comps'].items()) if g < 1.5)[:14])
        for x, y in seq['gap_pairs']:
            if files.get(x) and files.get(y) and not covered(files[x], files[y]):
                rep['gaps'][f'{x} / {y}'] = memo(('m', files[x], files[y]), lambda: round(solid(files[x]).min_gap(solid(files[y]), 5.0), 3))
        ends = {'battery': ('battery', 'plug-battery'), 'speaker': ('speaker', 'plug-speaker'), 'nfc': ('coil', 'coil-ferrite', 'plug-nfc'),
                'motor': ('board',), 'cob': ('board', 'filament')}
        for h in har:
            for w in h['wires']:
                def one():
                    q = spline(w['pts'])
                    return float(sum(np.linalg.norm(b - c) for b, c in zip(q, q[1:]))), wire(w['pts'], h['od'] / 2)
                L, tube = memo(('w', h['id'], w['name']), one)
                bad = [(n, v) for n in have if n not in ends[h['id']] and not covered(files[n]) for v in [round(memo(('t', h['id'], w['name'], files[n]), lambda: overlap(tube, solid(files[n]))), 3)] if v > EPS]
                rep['wires'].append({'harness': h['id'], 'wire': w['name'], 'route': round(L, 1), 'cut': round(L + h['slack'], 0), 'overlap': bad})
        placed = []
        for st in seq['steps']:
            for mv in st['moves']:
                r = slide(mv, files, [p for p in placed if p not in mv.get('ignore', [])], st['id'])
                if r:
                    rep['paths'].append(r)
                placed += mv['parts']
        for c in seq.get('checks', []):
            rep['paths'].append(slide(c, files, c['against'], c['title']))
        out.append(rep)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('dir')
    ap.add_argument('--board3d', required=True)
    a = ap.parse_args()
    # one worker per front style and key set; the first also covers the other light symbols
    # printed styles share every solid with the classic style and are not repeated
    jobs = [[{'style': s, 'keys': k, 'symbol': SYMBOLS[0], 'notch': NOTCH[0]}] for s in STYLES if s not in PRINTED for k in KEYS]
    jobs = [j for j in jobs if solid_name('front', j[0])]
    base = {'style': STYLES[0], 'keys': KEYS[0], 'symbol': SYMBOLS[0], 'notch': NOTCH[0]}
    jobs += [[{**base, 'symbol': y}] for y in SYMBOLS[1:]] + [[{**base, 'notch': NOTCH[1]}]]
    seq = json.load(open(os.path.join(a.dir, 'sequence.json'), encoding='utf-8'))
    parts = [p for st in seq['steps'] for mv in st['moves'] for p in mv['parts']]
    sets = [[solid_name(p, c) if p != 'board' else p for p in parts] for (c,) in jobs]
    sets = [[n for n in q if n] for q in sets]
    with cf.ProcessPoolExecutor(7, initializer=setup, initargs=(a.dir, a.board3d)) as ex:
        reps = [r for rs in ex.map(check, [(sets[:i], j) for i, j in enumerate(jobs)]) for r in rs]
    ids = {p['id'] for p in json.load(open(os.path.join(a.dir, 'parts.json'), encoding='utf-8'))['parts']}
    seq = json.load(open(os.path.join(a.dir, 'sequence.json'), encoding='utf-8'))
    missing = sorted(ids - {p for st in seq['steps'] for mv in st['moves'] for p in mv['parts']})
    os.makedirs(os.path.join(a.dir, 'reports'), exist_ok=True)
    json.dump({'configurations': reps, 'not_in_sequence': missing}, open(os.path.join(a.dir, 'reports', 'fit.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    seen = set()
    for r in reps:
        tag = '-'.join(r['config'].values())
        print(tag, 'interference', len(r['interference']), 'blocked paths', sum(p['max_overlap'] > EPS for p in r['paths']), 'wire overlaps', sum(bool(w['overlap']) for w in r['wires']))
        for k, L in (('hit', r['interference']), ('contact', [(c[0], c[1], c[2]) for c in r['contacts']]), ('path', [p for p in r['paths'] if p['max_overlap'] > EPS]),
                     ('wire', [w for w in r['wires'] if w['overlap']]), ('gap', list(r['gaps'].items()))):
            for x in L:
                if (k, str(x)) not in seen:
                    seen.add((k, str(x)))
                    print('  ', k, x)
    print('not in sequence', missing)


if __name__ == '__main__':
    main()
