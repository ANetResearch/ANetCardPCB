"""Checks of the finished routing of R30 with its own board data. Results go to drafts/R30/reports.

    PYTHONPATH=<shapely, numpy>:tools/eda:drafts/R27 python3 drafts/R30/checks.py [timing|rf|supply|quality|clearance ...]

timing, rf   drafts/R23/timing.py and rf_check.py        supply   tools/eda/supply_drop.py
quality      tools/eda/route_quality.py and zone_quality.py against R29        clearance   distances and connections, engine of drafts/R23/finish.py
"""
import importlib.util, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.dirname(HERE); sys.path[:0] = [HERE, os.path.join(D, '..', 'tools', 'eda')]
import lay30 as N, lay27 as L  # noqa: E402
from shapely.geometry import Polygon  # noqa: E402
F, rt = L.F, L.rt; BOARD = L.load(); rt.load = L.load = lambda: BOARD; ROUTES = os.path.join(HERE, 'routes.json'); OLD = os.path.join(D, 'R29', 'routes.json'); out = lambda n: os.path.join(HERE, 'reports', n)


def r23(name):
    s = importlib.util.spec_from_file_location(name, os.path.join(D, 'R23', name + '.py')); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); m.HERE = HERE; m.main(ROUTES)


def supply():
    import supply_drop as S
    S.main(ROUTES, os.path.join(D, 'R27'), 'lay27', '--json', out('supply-drop.json'))


def quality():
    import route_quality as Q, zone_quality as Z
    r = {k: Q.report(json.load(open(p)))[0] for k, p in (('R29', OLD), ('R30', ROUTES))}; json.dump(r, open(out('route-quality.json'), 'w'), indent=1); z = {k: Z.measure(p) for k, p in (('R29', OLD), ('R30', ROUTES))}; json.dump(z, open(out('zone-quality.json'), 'w'), indent=1)
    for k in r['R30']:
        print(f'{k:24}{str(r["R29"][k]):>70}{str(r["R30"][k]):>70}')
    print(json.dumps(z, indent=1))


def clearance():
    r = json.load(open(ROUTES)); b, _, pads, holes, _ = L.load(); base = F.static(b, pads, holes); segs, vias = [(s[0], s[1], tuple(s[2]), tuple(s[3]), s[4]) for s in r['segs']], [tuple(v) for v in r['vias']]
    tears = [(n, l, Polygon(p), p, ref, si) for n, l, p, ref, si in r['tears']]; bad, opens = F.verify(segs, vias, tears, base, b); lens = {n: {k: round(sum(((q[2][0] - q[3][0]) ** 2 + (q[2][1] - q[3][1]) ** 2) ** .5 for q in segs if q[0] == n and q[1] == l), 1) for k, l in (('front_mm', 0), ('back_mm', 1))} | {'vias': sum(v[0] == n for v in vias)} for n in (N.IRQ, N.INT)}
    json.dump({'rules': 'drafts/R23/finish.py', 'violations': len(bad), 'open_nets': len(opens), 'segments': len(segs), 'vias': len(vias), 'teardrops': len(tears), 'interrupt_lines': lens}, open(out('clearance.json'), 'w'), indent=1); print('violations', len(bad), 'open', len(opens), lens)
    assert not bad and not opens


if __name__ == '__main__':
    for a in sys.argv[1:] or ['timing', 'rf', 'supply', 'quality', 'clearance']:
        {'timing': lambda: r23('timing'), 'rf': lambda: r23('rf_check'), 'supply': supply, 'quality': quality, 'clearance': clearance}[a]()
