"""Route R23: writes the router input, runs several seeds in parallel and keeps the best result.

    PYTHONPATH=<shapely> python3 drafts/R23/route.py --budget 60 --fix 40 --seeds 1,2,3 [--out routes.json]
"""
import argparse, json, math, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'eda')); sys.path.insert(0, HERE)
import geom  # noqa: E402
import config as cf  # noqa: E402
import mech  # noqa: E402
from geom import TOP, BOTTOM, MULTI  # noqa: E402
from shapely.geometry import LineString, Point, Polygon, box  # noqa: E402

RES, VIA, DRILL = 0.0765, 0.5, 0.3
C_TRACK, C_TH, C_VIA, C_HOLE, C_EDGE = 0.102, 0.153, 0.153, 0.20, 0.30     # rule copperThickness1oz: 4 / 6 / 6 / 6.9 / 11.8 mil
SRC = os.path.join(ROOT, 'drafts', 'R21', 'YaKa-v4.0-R21.epro2')


def load():
    b = mech.apply(geom.Board(SRC))
    place = {i['des']: (i['x'], i['y'], i['rot'], i['layer']) for i in json.load(open(os.path.join(HERE, 'plan-r23.json'), encoding='utf-8'))}
    pads = []       # (des, num, net, layer 0/1/2, polygon)
    holes = []
    geo = {d: c.geometry(*place[d]) for d, c in b.comps.items()}
    for d, g in sorted(geo.items()):
        for num, lid, poly in g['pads']:
            l = {TOP: 0, BOTTOM: 1, MULTI: 2}.get(lid)
            if l is not None and len(poly) > 2:
                pads.append((d, num, b.pad_nets.get((d, num)) or '', l, poly))
        ep = {b.pad_nets.get((d, n)) for n, _, _ in g['pads']}
        for poly in g['vias']:
            pads.append((d, 'via', 'GND' if 'GND' in ep else '', 2, poly))
        holes += [(d, p) for p in g['slots'] + g['holes'] if not any(q[3] == 2 and Polygon(q[4]).contains(Polygon(p).centroid) for q in pads if q[0] == d)]
    return b, place, pads, holes, geo


def hand():
    segs, vias = [], []
    for net, items in cf.HAND.items():
        net = cf.HAND_NET.get(net, net)
        for it in items:
            if len(it) == 2:
                vias.append((net, *it))
            else:
                l, w, pts = it
                segs += [(net, l, *p, *q, w) for p, q in zip(pts, pts[1:])]
    return segs, vias


def terminals(pads):
    """Terminal list and the decoupling / chain partners."""
    fixed = set(cf.HAND)
    ant = Polygon(cf.ANT_KEEPOUT)
    terms = [i for i, p in enumerate(pads) if p[2] and p[1] != 'via' and p[2] not in fixed and f'{p[0]}.{p[1]}' not in cf.HAND_NET]
    c = {i: Polygon(pads[i][4]).centroid for i in terms}
    isl = Polygon(cf.AU_ISLAND).buffer(1.0)
    par = {}
    caps = [i for i in terms if pads[i][0][0] == 'C' and pads[i][2] in cf.PLANE and pads[i][2] != 'GND']
    for i in terms:
        d, n, net, l, poly = pads[i]
        if d[0] == 'U' and net in ('SYS_3V3',) and Polygon(poly).area < 2:
            near = [(c[i].distance(c[k]), k) for k in caps if pads[k][2] == net and pads[k][3] == l]
            if near and min(near)[0] < 3.2:
                par[i] = min(near)[1]
    # neighbouring plane pads may share a via; supply decoupling capacitors keep their own ground via
    supply = {'SYS_3V3', 'RF_3V3', 'VDD_SPI', 'AU_3V3', 'ADC_3V3', 'CODEC_3V3', 'BAT+', 'VBUS', 'VOUT', 'TVDD', 'AVDD', '$3N139'}
    nets_of = {}
    for p in pads:
        nets_of.setdefault(p[0], set()).add(p[2])
    small = [i for i in terms if pads[i][2] in cf.PLANE and i not in par and pads[i][0][0] in 'CRDLX' and Polygon(pads[i][4]).area < 1
             and not (pads[i][0][0] == 'C' and nets_of[pads[i][0]] & supply)]
    roots = [i for i in terms if pads[i][2] in cf.PLANE and i not in par and i not in small]
    todo = list(small)
    while todo:
        best = None
        for i in todo:
            for k in roots:
                if pads[i][2] == pads[k][2] and pads[i][3] == pads[k][3]:
                    q = c[i].distance(c[k])
                    if q < 1.7 and (best is None or q < best[0]):
                        best = (q, i, k)
        if best is None:
            i = todo.pop(0); roots.append(i)
        else:
            _, i, k = best; par[i] = k; roots.append(i); todo.remove(i)
    # AU_GND pads away from the island are chained to one another and to the island
    far = [i for i in terms if i not in par and pads[i][2] == 'AU_GND' and not isl.contains(c[i])]
    inside = [i for i in terms if pads[i][2] == 'AU_GND' and i not in far and isl.contains(c[i])]
    done = list(inside)
    left = list(far)
    while left:
        d, i, k = min((c[i].distance(c[k]), i, k) for i in left for k in done)
        par[i] = k; done.append(i); left.remove(i)
    return terms, par


def write_input(path, b, pads, holes, terms, par, iters=200):
    x0, y0, x1, y1 = b.bounds()
    W, H = int((x1 - x0) / RES) + 1, int((y1 - y0) / RES) + 1
    nets = sorted({p[2] for p in pads if p[2]})
    idx = {n: i for i, n in enumerate(nets)}
    tid = {i: k for k, i in enumerate(terms)}
    sh = []
    for i, (d, num, net, l, poly) in enumerate(pads):
        ep = d[0] == 'U' and net in cf.PLANE and Polygon(poly).area > 2
        sh.append((idx.get(net, -1), l, 5 if ep else 0, tid.get(i, -1), poly))
    for d, p in holes:
        sh.append((-1, 2, 1, -1, p))
    segs, vias = hand()
    ring = lambda g: list(g.exterior.coords)[:-1]
    for net, l, ax, ay, bx, by, w in segs:
        sh.append((idx[net], 3 if l == 2 else l, 0, -1, ring(LineString([(ax, ay), (bx, by)]).buffer(w / 2 + cf.QUIET.get(net, 0), 3))))
    for net, x, y in vias:
        sh.append((idx[net], 2, 0, -1, ring(Point(x, y).buffer(VIA / 2, 4))))
    sh.append((-1, 2, 2, -1, cf.ANT_KEEPOUT))
    sh.append((idx['RF_PI'], 0, 3, -1, ring(LineString(cf.RF_GUARD_LINE).buffer(cf.RF / 2 + cf.RF_GUARD, 4))))
    l_, y_, r_ = mech.NOTCH; sh.append((-1, 2, 2, -1, ring(box(l_, y_, r_, 55))))
    for run in b.outline:
        sh += [(-1, 2, 4, -1, [p, q]) for p, q in zip(run, run[1:] + run[:1])]
    au, rf = Polygon(cf.AU_ISLAND), Polygon(cf.RF_ISLAND)
    m = 0.42        # via radius plus the plane gap
    board = Polygon(b.outline[0])
    sh.append((idx['SYS_3V3'], 2, 6, -1, ring(box(x0, y0, x1, y1))))
    sh.append((-1, 2, 6, -1, ring(au.buffer(m, join_style=2))))
    sh.append((-1, 2, 6, -1, ring(rf.buffer(m, join_style=2))))
    sh.append((idx['AU_GND'], 2, 6, -1, ring(au.buffer(-m, join_style=2))))
    with open(path, 'w') as f:
        print(RES, x0, y0, W, H, C_TRACK, C_TH, C_VIA, C_HOLE, C_EDGE, VIA, 1.5, iters, file=f)
        print(len(nets), file=f)
        for n in nets:
            print(n, *cf.WIDTH.get(n, cf.SIGNAL), 1 if n in cf.PLANE else 2 if n in cf.INNER else 0, file=f)
        print(len(sh), file=f)
        for net, l, k, t, poly in sh:
            print(net, l, k, t, len(poly), *(f'{v:.4f}' for p in poly for v in p), file=f)
        print(len(par), file=f)
        for a, c in par.items():
            print(tid[a], tid[c], file=f)
    return nets


def exe():
    p = os.path.join(tempfile.gettempdir(), f'r23-route-{os.getuid()}'); src = os.path.join(ROOT, 'tools', 'eda', 'route.cpp')
    if not os.path.exists(p) or os.path.getmtime(p) < os.path.getmtime(src):
        subprocess.run(['g++', '-O3', '-march=native', '-std=c++17', '-w', '-o', p + '.new', src], check=True); os.replace(p + '.new', p)
    return p


def decode(path, nets, pads, terms, s, r):
    """Router output file to the dictionary used by finish.py."""
    out = {'seed': s, 'stats': r, 'segs': [], 'vias': [], 'open': []}
    for ln in open(path):
        k, *v = ln.split()
        if k == 'seg':
            out['segs'].append([nets[int(v[0])], int(v[1]), *map(float, v[2:])])
        elif k == 'via':
            out['vias'].append([nets[int(v[0])], float(v[1]), float(v[2])])
        elif k == 'open':
            p = pads[terms[int(v[1])]]; out['open'].append([p[2], f'{p[0]}.{p[1]}'])
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--budget', type=float, default=60); ap.add_argument('--fix', type=float, default=40)
    ap.add_argument('--seeds', default='1,2,3,4,5,6'); ap.add_argument('--out', default=os.path.join(HERE, 'routes-raw.json'))
    a = ap.parse_args()
    b, place, pads, holes, _ = load()
    terms, par = terminals(pads)
    best = None
    with tempfile.TemporaryDirectory() as td:
        nets = write_input(td + '/in', b, pads, holes, terms, par)
        e = exe()
        ps = [(s, subprocess.Popen([e, td + '/in', f'{td}/o{s.replace(":", "_")}', str(a.budget), '0', str(a.fix), *s.split(':')], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)) for s in a.seeds.split(',')]
        for s, p in ps:
            so, se = p.communicate()
            if p.returncode:
                print(s, 'failed', p.returncode, se[-300:]); continue
            r = json.loads(so); lg = se.strip().splitlines()
            print(s, r, lg[-3], '|', lg[-1])
            print('   ', ' '.join(sorted(f'{pads[terms[int(v[2])]][0]}.{pads[terms[int(v[2])]][1]}' for v in map(str.split, open(f'{td}/o{s.replace(":", "_")}')) if v[0] == 'open')),
                  '\n    sealed:', ' '.join(f'{pads[terms[int(v[1])]][0]}.{pads[terms[int(v[1])]][1]}' for v in map(str.split, open(f'{td}/o{s.replace(":", "_")}')) if v[0] == 'sealed'))
            if best is None or r['open'] < best[0]['open']:
                best = (r, f'{td}/o{s.replace(":", "_")}', s)
        r, path, s = best
        out = decode(path, nets, pads, terms, s, r)
    json.dump(out, open(a.out, 'w'))
    print('terminals', len(terms), 'partners', len(par), 'open', sorted(map(tuple, out['open'])))


if __name__ == '__main__':
    main()
