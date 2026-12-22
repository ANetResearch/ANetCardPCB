"""R28: placement plan and editor arguments. The parts stay where R27 put them.

    python3 drafts/R28/export.py plan
    python3 drafts/R28/export.py args <args.json> <synchronised R27 folder project>
"""
import json, math, os, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.dirname(HERE); sys.path[:0] = [os.path.join(D, 'R27'), os.path.join(D, '..', 'tools', 'eda')]
import importlib.util as _u; _s = _u.spec_from_file_location("export27", os.path.join(D, "R27", "export.py")); r27 = _u.module_from_spec(_s); _s.loader.exec_module(r27)      # same file name as this one
import lay27 as L  # noqa: E402
import geom  # noqa: E402
from shapely.geometry import LineString, Polygon, box  # noqa: E402
sys.path.insert(0, os.path.join(D, 'R23')); MIL = geom.MIL; WIDE = {**{c: 0.72 for c in 'MW@'}, **{c: 0.34 for c in "il1I.-:,'! "}}


def plan():
    shutil.copy(os.path.join(D, 'R27', 'plan-r27.json'), os.path.join(HERE, 'plan-r28.json'))


def extent(layer, x, y, t, h, a):
    w = h * sum(WIDE.get(c, 0.65) for c in t); s = 1 if layer == 3 else -1; c = (0, 0, s * w, h) if a % 180 == 0 else (-s * h, 0, 0, w)
    return box(x + min(c[0], c[2]), y + min(c[1], c[3]), x + max(c[0], c[2]), y + max(c[1], c[3]))


def legible(a, folder_board):
    """Texts lower than 1.0 mm, the smallest height JLCPCB prints reliably, get 1.0 mm at the nearest free place."""
    b = folder_board; occ = {3: [], 4: []}; low = []
    for d, c in b.comps.items():
        g = c.geometry(); me = 4 if c.bottom else 3; occ[me] += [Polygon(q).buffer(0) for q in g['body'] if len(q) > 2] + [LineString(q).buffer(0.08) for q in g['silk'] if len(q) > 1]
        for n, l, q in g['pads']:
            for k in ((3, 4) if l == 12 else (3,) if l == 1 else (4,)):
                occ[k].append(Polygon(q).buffer(0))
        for q in g['holes'] + g['slots']:
            occ[3].append(Polygon(q).buffer(0)); occ[4].append(Polygon(q).buffer(0))
    for l, p, _ in b.marks:
        for run in (p if isinstance(p[0], list) else [p]):
            if len(run) > 1:
                occ[l].append(LineString(run).buffer(0.1))
    texts = [('S', i, s[0], s[1] * MIL, s[2] * MIL, s[3], s[4] * MIL, s[6]) for i, s in enumerate(a['strings'])]
    texts += [('E', i, e[2]['layerId'], e[2]['x'] * MIL, e[2]['y'] * MIL, a['names'][e[1]], e[2]['fontSize'] * MIL, e[2]['angle']) for i, e in enumerate(a['edit']) if e[0] == 'ATTR' and e[2].get('valueVisible') and 'fontSize' in e[2]]
    for t in texts:
        (low if t[6] < 0.9995 else occ[t[2]]).append(t if t[6] < 0.9995 else extent(*t[2:]))
    board = Polygon(max(b.outline, key=lambda r: Polygon(r).area)).buffer(-0.3)
    for k, i, l, x, y, t, h, ang in low:
        best = None
        for u in range(-24, 25):
            for v in range(-24, 25):
                p = (x + u * 0.1, y + v * 0.1); q = extent(l, *p, t, 1.0, ang); r = math.hypot(u, v)
                if (best is None or r < best[0]) and board.contains(q) and all(q.distance(o) >= 0.15 for o in occ[l] if o.bounds[0] - 1 < q.bounds[2] and o.bounds[2] + 1 > q.bounds[0]):
                    best = (r, p, q)
        print(f'  {t} {h:.2f} mm ->', f'1.0 mm, moved {best[0] / 10:.1f} mm' if best else 'no room')
        if best:
            occ[l].append(best[2]); X, Y = (round(c / MIL, 2) for c in best[1])
            if k == 'S':
                a['strings'][i][1:3] = [X, Y]; a['strings'][i][4] = 39.4
            else:
                a['edit'][i][2].update(x=X, y=Y, fontSize=39.4)
        else:
            occ[l].append(extent(l, x, y, t, h, ang))


def args(dst, folder):
    r27.HERE = HERE; r27.args(dst, folder); a = json.load(open(dst)); import glob
    a['strings'] = [[*s[:3], s[3].replace('R27', 'R28'), *s[4:]] for s in a['strings']]; a['names'] = {}
    for l in open(glob.glob(os.path.join(folder, '**', '*.epcb2'), recursive=True)[0], encoding='utf-8'):
        if l.startswith('{"type":"ATTR"') and '"key":"Designator"' in l:
            h, b = l.rstrip()[:-1].split('||', 1); a['names'][json.loads(h)['id']] = json.loads(b)['value']
    legible(a, geom.Board(os.path.join(D, 'R27', 'YaKa-v4.0-R27.epro2'))); del a['names']; json.dump(a, open(dst, 'w'))


if __name__ == '__main__':
    {'plan': plan, 'args': args}[sys.argv[1]](*sys.argv[2:])
