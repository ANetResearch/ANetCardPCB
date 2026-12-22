#!/usr/bin/env python3
"""Trial routing of a placement: how many connections can be completed on the outer (and optional inner) layers.

GND, SYS_3V3, AU_GND, VOUT, VBUS and AU_3V3 pads only need a via to an inner plane; every other net is routed on the signal layers with the project's own rules. The figures compare placements; the tracks are not production routing.

Usage: PYTHONPATH=<shapely> route_check.py BOARD.epro2 [--plan plan.json] [--out PREFIX] [--res 0.0765] [--iters 60]
"""
import argparse
import collections
import json
import os
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import geom  # noqa: E402
from geom import TOP, BOTTOM, MULTI  # noqa: E402

# supply islands of the inner power plane follow the V3 board (VOUT, VBUS, audio 3.3 V around the main 3.3 V area)
PLANES = {'GND', 'SYS_3V3', 'AU_GND', 'VOUT', 'VBUS', 'AU_3V3'}
WIDE = {'VBUS', 'VIN', 'VOUT', 'BAT+', 'OUT_P', 'OUT_N', 'ANT_PI', 'ANT_FEED', 'RF_PI', 'LNA_IN', 'LAN_IN', 'SYS_5V'}


def shapes_of(board, place):
    """Copper, holes and keep-outs at the given placement: (net, layer 0/1/2, kind, terminal, polygon)."""
    nets = sorted(board.nets)
    idx = {n: i for i, n in enumerate(nets)}
    out, terms = [], []
    ant = None
    if 'L3' in board.comps:
        h = (board.comps['L3'].geometry(*place['L3']) if place else board.comps['L3'].geometry())['hull']
        ant = (min(p[0] for p in h) - 0.6, min(p[1] for p in h) - 0.6, max(p[0] for p in h) + 0.6, max(p[1] for p in h) + 0.6)
    for des, comp in sorted(board.comps.items()):
        g = comp.geometry(*place[des]) if place and des in place else comp.geometry()
        for num, lid, poly in g['pads']:
            layer = {TOP: 0, BOTTOM: 1, MULTI: 2}.get(lid)
            if layer is None or len(poly) < 3:
                continue
            net = idx.get(board.pad_nets.get((des, num)) or '', -1)
            t = -1
            # ground pads inside the antenna clearance are tied by hand at its border
            near = nets[net] == 'GND' and ant and all(ant[0] <= x <= ant[2] and ant[1] <= y <= ant[3] for x, y in poly) if net >= 0 else False
            if net >= 0 and not near:
                t = len(terms)
                terms.append((des, num, nets[net]))
            out.append((net, layer, 0, t, poly))
        ep = {board.pad_nets.get((des, n)) for n, _, _ in g['pads']}
        for poly in g['vias']:
            out.append((idx.get('GND', -1) if 'GND' in ep else -1, 2, 0, -1, poly))
        for poly in g['slots']:
            out.append((-1, 2, 1, -1, poly))
        if des == 'L3' and g['hull']:
            xs, ys = [p[0] for p in g['hull']], [p[1] for p in g['hull']]
            m = 0.6
            feed = next((idx[n] for n in ('ANT_FEED', 'RF_ANT') if n in idx), -1)
            if feed >= 0:
                out.append((feed, 2, 3, -1, [(min(xs) - m, min(ys) - m), (max(xs) + m, min(ys) - m), (max(xs) + m, max(ys) + m), (min(xs) - m, max(ys) + m)]))
    for run in board.outline:
        for a, b in zip(run, run[1:] + run[:1]):
            out.append((-1, 2, 1, -1, [a, b]))
    return nets, terms, out


def run(board, place=None, res=0.0765, iters=60, width=0.127, wide=0.305, clr=0.102, via=0.5, via_cost=1.5, clr_hole=0.30, budget=60.0, inner=0):
    # with these defaults the track pitch (width + clearance = 0.229) is a whole number of grid steps
    nets, terms, shapes = shapes_of(board, place)
    x0, y0, x1, y1 = board.bounds()
    W, H = int((x1 - x0) / res) + 1, int((y1 - y0) / res) + 1
    exe = os.path.join(tempfile.gettempdir(), f'route_check-{os.getuid()}')
    src = os.path.join(HERE, 'route_check.cpp')
    if not os.path.exists(exe) or os.path.getmtime(exe) < os.path.getmtime(src):
        tmp = f'{exe}.{os.getpid()}'
        subprocess.run(['g++', '-O3', '-march=native', '-std=c++17', '-o', tmp, src], check=True)
        os.replace(tmp, exe)
    with tempfile.TemporaryDirectory() as td:
        inp, outp = os.path.join(td, 'in'), os.path.join(td, 'out')
        with open(inp, 'w') as f:
            print(res, x0, y0, W, H, clr, clr_hole, via, via_cost, iters, file=f)
            print(len(nets), file=f)
            for n in nets:
                print(n.replace(' ', '_'), wide if n in WIDE - PLANES else width, int(n in PLANES), file=f)
            print(len(shapes), file=f)
            for net, layer, kind, t, poly in shapes:
                print(net, layer, kind, t, len(poly), *(f'{v:.4f}' for p in poly for v in p), file=f)
        r = subprocess.run([exe, inp, outp, str(budget), str(inner), str(budget * 0.6)], check=True, timeout=900, capture_output=True, text=True)
        res_ = json.loads(r.stdout)
        res_['log'] = r.stderr.strip().splitlines()
        res_.update(open_pads=[], tracks=[], via_at=[], heat=[])
        for ln in open(outp):
            k, *v = ln.split()
            if k == 'open':
                d, num, net = terms[int(v[1])]
                res_['open_pads'].append([net, f'{d}.{num}'])
            elif k == 'seg':
                res_['tracks'].append([nets[int(v[0])], int(v[1]), *map(float, v[2:])])
            elif k == 'via':
                res_['via_at'].append([nets[int(v[0])], float(v[1]), float(v[2])])
            else:
                res_['heat'].append([int(v[0]), *map(float, v[1:])])
    con = sum(len([1 for t in terms if t[2] == n]) - (0 if n in PLANES else 1) for n in nets)
    res_['connections'] = con
    res_['completion'] = round(1 - res_['open'] / con, 4)
    return res_


def svg(board, place, r, path):
    x0, y0, x1, y1 = board.bounds()
    H = y1 - y0
    _, terms, shapes = shapes_of(board, place)
    pt = lambda p: ' '.join(f'{x - x0:.3f},{H - (y - y0):.3f}' for x, y in p)
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 {x1 - x0 + 2:.2f} {H + 2:.2f}"><rect x="-1" y="-1" width="100%" height="100%" fill="#0b0d10"/>']
    o += [f'<polygon points="{pt(run)}" fill="#10161a" stroke="#8a9" stroke-width=".1"/>' for run in board.outline]
    for layer in (3, 2, 1, 0):
        col, dim = {0: ('#d8504a', '#7a4a20'), 1: ('#4a7fe0', '#24406e'), 2: ('#3fae6a', 'none'), 3: ('#b48be0', 'none')}[layer]
        o += [f'<polygon points="{pt(p)}" fill="{dim}"/>' for n, l, k, t, p in shapes if layer < 2 and k == 0 and l in (layer, 2) and len(p) > 2]
        o += [f'<line x1="{a - x0:.2f}" y1="{H - b + y0:.2f}" x2="{c - x0:.2f}" y2="{H - d + y0:.2f}" stroke="{col}" stroke-width="{w}" stroke-linecap="round" opacity=".85"/>'
              for n, l, a, b, c, d, w in r['tracks'] if l == layer]
    o += [f'<circle cx="{x - x0:.2f}" cy="{H - y + y0:.2f}" r=".25" fill="#bbb" stroke="#222" stroke-width=".12"/>' for n, x, y in r['via_at']]
    bad = {tuple(q) for q in map(tuple, r['open_pads'])}
    o += [f'<polygon points="{pt(shp[4])}" fill="#ff0" stroke="#ff0" stroke-width=".35"/>' for shp in shapes if shp[3] >= 0 and (terms[shp[3]][2], f'{terms[shp[3]][0]}.{terms[shp[3]][1]}') in bad]
    o.append('</svg>')
    open(path, 'w', encoding='utf-8').write('\n'.join(o))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('board')
    ap.add_argument('--plan')
    ap.add_argument('--out')
    ap.add_argument('--res', type=float, default=0.0765)
    ap.add_argument('--iters', type=int, default=60)
    ap.add_argument('--width', type=float, default=0.127, help='signal track width')
    ap.add_argument('--budget', type=float, default=60.0, help='seconds of negotiation before the rest is legalised')
    ap.add_argument('--inner', type=int, default=0, help='inner signal layers besides the planes: 0 for 4 layers, 1 or 2 for 6 layers')
    a = ap.parse_args()
    b = geom.Board(a.board)
    place = None
    if a.plan:
        place = {i['des']: (i['x'], i['y'], i['rot'], i['layer']) for i in json.load(open(a.plan, encoding='utf-8'))}
    r = run(b, place, a.res, a.iters, a.width, budget=a.budget, inner=a.inner)
    print(json.dumps({k: r[k] for k in ('nets', 'connections', 'open', 'completion', 'ripped', 'vias', 'length_mm')}))
    print(' '.join('/'.join(l.split()[2:]) for l in r['log']))
    by = collections.defaultdict(list)
    for n, p in r['open_pads']:
        by[n].append(p)
    for n in sorted(by):
        print('  open', n, *by[n])
    if a.out:
        svg(b, place, r, a.out + '.svg')
        json.dump(r, open(a.out + '.json', 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
