"""R27: routes the whole board again with tools/eda/route_fine.cpp (one width per net class, costs for bends, vias and direction).

    PYTHONPATH=<shapely, numpy> python3 drafts/R27/wire.py raw.json --budget 90 --fix 60 --refine 120 --seeds 1,2,3
"""
import argparse, json, os, subprocess, sys, tempfile
import lay27 as L
rt, cf = L.rt, L.cf
from shapely.geometry import box  # noqa: E402


def exe():
    p = os.path.join(tempfile.gettempdir(), f'route-fine-{os.getuid()}'); src = os.path.join(rt.ROOT, 'tools', 'eda', 'route_fine.cpp')
    if not os.path.exists(p) or os.path.getmtime(p) < os.path.getmtime(src):
        subprocess.run(['g++', '-O3', '-march=native', '-std=c++17', '-w', '-o', f'{p}.{os.getpid()}', src], check=True); os.replace(f'{p}.{os.getpid()}', p)
    return p


def write(path, data):
    b, _, pads, holes, _ = data; terms, par = rt.terminals(pads); nets = rt.write_input(path, b, pads, holes, terms, par)
    # the matching network admits ground only: add the guard to the shape list
    t = open(path).read().split('\n'); k = 2 + len(nets); n = int(t[k]); g = [(nets.index('GND'), l, 3, -1, list(box(*L.MATCH).exterior.coords)[:-1]) for l in (0, 1)]
    # after the islands, whose zones they override: pockets of the supply layer; and the clearance of the screw holes
    late = [(-1, 2, 6, -1, list(box(*q).exterior.coords)[:-1]) for q in L.POCKETS] + [(-1, 2, 1, -1, p[4]) for p in pads if p[0].startswith('SCREW')]
    fmt = lambda q: [' '.join(map(str, [a, l, c, d, len(p), *(f'{v:.4f}' for e in p for v in e)])) for a, l, c, d, p in q]
    t[k + 1 + n:k + 1 + n] = fmt(late); t[k] = str(n + len(g) + len(late)); t[k + 1:k + 1] = fmt(g); open(path, 'w').write('\n'.join(t))
    return nets, terms, par


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('out'); ap.add_argument('--budget', default='90'); ap.add_argument('--fix', default='60'); ap.add_argument('--refine', default='120'); ap.add_argument('--seeds', default='1,2,3')
    ap.add_argument('--bend', default='0.35'); ap.add_argument('--dir', default='0.15'); ap.add_argument('--via', default='3'); ap.add_argument('--bend0', default='0.08'); ap.add_argument('--dir0', default='0.1'); ap.add_argument('--load', default=''); a = ap.parse_args(); data = L.load(); pads = data[2]
    with tempfile.TemporaryDirectory() as td:
        nets, terms, par = write(td + '/in', data); env = {**os.environ, 'ROUTE_BEND': a.bend, 'ROUTE_DIR': a.dir, 'ROUTE_AXIS': '1', 'ROUTE_PAD': '0.1040', 'ROUTE_BEND0': a.bend0, 'ROUTE_DIR0': a.dir0, 'ROUTE_REFINE': a.refine, 'ROUTE_VIA': a.via}; ps = []
        for s in a.seeds.split(','):
            ps.append((s, subprocess.Popen([exe(), td + '/in', f'{td}/o{s}', a.budget, '0', a.fix, *s.split(':')], stdout=subprocess.PIPE, stderr=open(f'{a.out}.{s}.log', 'w'), text=True, env={**env, 'ROUTE_SAVE': f'{a.out}.{s}.state', **({'ROUTE_LOAD': f'{a.load}.{s}.state'} if a.load else {})})))
        for s, p in ps:
            so = p.communicate()[0]
            if p.returncode:
                print(s, 'failed', p.returncode); continue
            r = json.loads(so); o = rt.decode(f'{td}/o{s}', nets, pads, terms, s, r); json.dump(o, open(f'{a.out}.{s}', 'w')); print(s, r, 'open', o['open'][:12], open(f'{a.out}.{s}.log').read().strip().split('\n')[-1], flush=True)


if __name__ == '__main__':
    main()
