#!/usr/bin/env python3
"""Checks a routed project against the capabilities published by JLCPCB (multilayer, 1 oz outer copper, black solder mask).

    PYTHONPATH=<shapely> python3 tools/eda/jlc_dfm.py project.epro2 [--json OUT]

Limits (read 2026-12-22):
  https://jlcpcb.com/capabilities/pcb-capabilities
  https://jlcpcb.com/capabilities/pcb-assembly-capabilities
  https://jlcpcb.com/help/article/minimum-spacing-for-smd-components
  https://jlcpcb.com/help/article/how-to-add-edge-rails-fiducials-for-pcb-assembly-order
"""
import argparse, collections, json, math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geom  # noqa: E402
import epru  # noqa: E402
from shapely import STRtree  # noqa: E402
from shapely.geometry import LineString, Point, Polygon  # noqa: E402

MIL = geom.MIL; OUTER = (geom.TOP, geom.BOTTOM); LAYERS = (1, 2, 15, 16)
KINDS = ['chip', 'QFN', 'SOP', 'SOT', 'module', 'other']
SPACE = {('chip', 'chip'): 0.18, ('chip', 'QFN'): 1.0, ('chip', 'SOP'): 0.4, ('chip', 'SOT'): 0.2, ('QFN', 'QFN'): 1.0, ('QFN', 'SOP'): 1.0, ('QFN', 'SOT'): 1.0, ('SOP', 'SOP'): 0.5, ('SOP', 'SOT'): 0.4, ('SOT', 'SOT'): 0.4}


def kind(c):
    t = c.fp.title.upper()
    if re.match(r'D\d|LED|MIC', c.des):
        return 'other'
    if re.search(r'QFN|LGA|DFN', t) or c.des in ('U1', 'U10', 'U12', 'U13', 'U15', 'U17', 'U5'):
        return 'QFN'
    if re.search(r'SOIC|SOP|MSOP|TSSOP|ESOP', t):
        return 'SOP'
    if re.search(r'SOT|SC-70', t):
        return 'SOT'
    if re.match(r'[RCL]\d', c.des) and re.search(r'0402|0603|0805|1206', t):
        return 'chip'
    return 'other'


class Report(list):
    def add(self, item, value, limit, ok, note='', where=()):
        self.append({'item': item, 'value': value, 'limit': limit, 'ok': bool(ok), 'note': note, 'where': list(where)[:20]})


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('epro2'); ap.add_argument('--json'); a = ap.parse_args(); b = geom.Board(a.epro2); R = Report(); pads, holes, bodies = [], [], {}
    for d, c in b.comps.items():
        g = c.geometry(); bodies[d] = (kind(c), g)
        for n, l, p in g['pads']:
            if len(p) > 2:
                pads.append((d, n, b.pad_nets.get((d, n)) or '', l, Polygon(p).buffer(0)))
        plated = [p for p in pads if p[0] == d and p[3] == geom.MULTI]
        for h in g['holes']:
            h = Polygon(h)
            own = next((p for p in plated if p[4].buffer(.01).contains(h.centroid) and p[4].area > h.area * 1.05), None)      # copper no larger than the hole: a plain hole
            holes.append((d, own[2] if own else '', h, own))
    tr = [(n, l, LineString(p), w) for n, l, p, w in b.tracks if math.dist(*p) > 1e-6]; vias = [(n, Point(x, y), d, h) for n, x, y, d, h in b.vias]
    w = min(t[3] for t in tr); R.add('线宽', round(w, 3), 0.09, w >= 0.09, '成品公差 ±20%')
    # copper to copper of different nets on one layer
    cop = [(n, l, g.buffer(q / 2, 8), 'track') for n, l, g, q in tr] + [(n, l, v.buffer(d / 2, 16), 'via') for n, v, d, h in vias for l in LAYERS] + [(p[2] or f'{p[0]}.{p[1]}', l, p[4], 'pad' if p[3] != geom.MULTI else 'th') for p in pads for l in (LAYERS if p[3] == geom.MULTI else (p[3],))]
    cop += [(n, l, Polygon(r[0]).buffer(0), 'tear') for n, l, r in b.tears if r and len(r[0]) > 2]; best = {}
    for l in LAYERS:
        q = [c for c in cop if c[1] == l]; tree = STRtree([c[2] for c in q])
        for i, c in enumerate(q):
            for k in tree.query(c[2].buffer(0.25)):
                if k > i and q[k][0] != c[0]:
                    t = tuple(sorted((c[3], q[k][3]))); d = c[2].distance(q[k][2]); m = c[2].centroid
                    if d < best.get(t, (9,))[0]:
                        best[t] = (d, c[0], q[k][0], round(m.x, 2), round(m.y, 2), l)
    for t, lim, name in ((('track', 'track'), 0.09, '走线间距'), (('pad', 'track'), 0.10, '焊盘到走线'), (('pad', 'pad'), 0.15, '贴片焊盘之间（异网）')):
        v = best.get(t, (9,)); R.add(name, round(v[0], 3), lim, v[0] >= lim - 5e-4, where=[v[1:]])
    # poured copper to everything: only the smallest value per layer
    # holes
    R.add('过孔孔径 / 外径', f"{min(v[3] for v in vias):.2f} / {min(v[2] for v in vias):.2f}", '0.20 / 0.45（免加价）', min(v[3] for v in vias) >= .2 and min(v[2] for v in vias) >= .45); R.add('阻焊塞孔的过孔外径', round(max(v[2] for v in vias), 2), '不大于 0.50', max(v[2] for v in vias) <= .5001)
    pts = [v[1] for v in vias]; vt = STRtree(pts); d = min((pts[i].distance(pts[k]) - (vias[i][3] + vias[k][3]) / 2 for i in range(len(pts)) for k in vt.query(pts[i].buffer(1.0)) if k > i), default=9); R.add('过孔孔边间距', round(d, 3), 0.20, d >= .2)
    near = {}
    for l in LAYERS:
        q = [c for c in cop if c[1] == l]; tree = STRtree([c[2] for c in q])
        for tag, items in (('via', [(n, v.buffer(h / 2, 16)) for n, v, dd, h in vias]), ('pth', [(h[1], h[2]) for h in holes if h[3]]), ('npth', [(h[0], h[2]) for h in holes if not h[3]])):
            for n, g in items:
                for k in tree.query(g.buffer(0.5)):
                    if q[k][0] != n and q[k][3] == 'track':
                        dd = g.distance(q[k][2])
                        if dd < near.get(tag, (9,))[0]:
                            near[tag] = (dd, n, q[k][0], round(g.centroid.x, 2), round(g.centroid.y, 2), l)
    for tag, lim, name in (('via', .20, '过孔孔边到走线'), ('pth', .28, '插件孔边到走线'), ('npth', .20, '非金属化孔到走线')):
        if tag in near:
            R.add(name, round(near[tag][0], 3), lim, near[tag][0] >= lim, where=[near[tag][1:]])
    ring = sorted((round(h[3][4].exterior.distance(h[2]) if h[3][4].contains(h[2]) else -1, 3), h[0], h[3][1]) for h in holes if h[3]); R.add('插件焊环', ring[0][0] if ring else '-', '0.15（推荐 0.20）', not ring or ring[0][0] >= .15, where=ring[:6])
    # board edge
    edge = [LineString(list(r) + [r[0]]) for r in b.outline]; e = min((g.distance(c[2]), c[3], c[0]) for g in edge for c in cop if c[3] != 'tear'); R.add('铜到板边（铣边）', round(e[0], 3), 0.20, e[0] >= .2 - 5e-4, where=[e[1:]])
    # solder mask: opening equals the pad
    m = min((p[4].distance(q[4]), f'{p[0]}.{p[1]}', f'{q[0]}.{q[1]}') for l in OUTER for ps in [[p for p in pads if p[3] in (l, geom.MULTI)]] for t in [STRtree([p[4] for p in ps])] for i, p in enumerate(ps) for k in t.query(p[4].buffer(.3)) if k > i for q in [ps[k]] if p[4].distance(q[4]) > 1e-3); R.add('阻焊桥（黑色）', round(m[0], 3), 0.13, m[0] >= .13, where=[m[1:]])
    # vias and pads
    smd = [p for p in pads if p[3] in OUTER]; st = STRtree([p[4] for p in smd]); inside, close = collections.Counter(), 0; ins = []
    for n, v, dd, h in vias:
        q = [smd[k] for k in st.query(v.buffer(.7))]; ov = [p for p in q if p[4].distance(v) < h / 2]
        if ov:
            mate = sorted(p[4].area for p in smd if p[0] == ov[0][0]); big = ov[0][4].area > 3 * mate[len(mate) // 2] and len(mate) > 5 or ov[0][4].area > 2; inside['散热焊盘' if big else '小焊盘'] += 1
            if not big:
                ins.append((f'{ov[0][0]}.{ov[0][1]}', round(v.x, 2), round(v.y, 2)))
        elif any(p[4].distance(v) - dd / 2 < .35 for p in q):
            close += 1
    R.add('孔落在小焊盘内的过孔', inside['小焊盘'], 0, inside['小焊盘'] == 0, '会吸走焊锡，除非树脂塞孔并电镀填平', ins); R.add('外缘距焊盘不足 0.35 mm 的过孔', close, '推荐为 0', close == 0, '按官方对阻焊塞孔的建议统计'); R.add('散热焊盘内的过孔', inside['散热焊盘'], '-', True, '开窗散热孔')
    # silkscreen
    lines, texts = [], []
    for doc in b.docs:
        for (t, _), (h, q) in doc['recs'].items():
            if q and t == 'POLY' and q.get('layerId') in (3, 4) and q.get('width'):
                lines.append(q['width'] * MIL)
    for h, q in list(epru.by_type(b.pcb, 'STRING')) + [x for x in epru.by_type(b.pcb, 'ATTR') if x[1].get('key') == 'Designator' and x[1].get('valueVisible')]:
        if q.get('layerId') in (3, 4):
            texts.append(((q.get('fontSize') or 40) * MIL, (q.get('strokeWidth') or 0) * MIL, q.get('text') or q.get('value')))
    R.add('丝印线宽', round(min(lines), 3) if lines else '-', 0.15, not lines or min(lines) >= .1495, f'{sum(x < .1495 for x in lines)} 条低于下限'); lo = [t for t in texts if t[0] < .995]; R.add('丝印字高', round(min(t[0] for t in texts), 2), 1.0, not lo, f'{len(lo)} 处低于下限', [t[2] for t in lo])
    # assembly
    x0, y0, x1, y1 = b.bounds(); sides = {bodies[d][1]['side'] for d in bodies if any(p[0] == d and p[3] != geom.MULTI for p in pads)}; R.add('单板尺寸', f'{x1 - x0:.1f} × {y1 - y0:.1f}', '标准型 70 × 70 起', min(x1 - x0, y1 - y0) >= 70, '加 5 mm 工艺边并拼板后满足')
    rim = [LineString(list(q) + [q[0]]) for q in b.outline]; lim = {}
    for d, (k, g) in bodies.items():
        q = [Polygon(x).buffer(0) for x in g['body'] if len(x) > 2] + [p[4] for p in pads if p[0] == d]
        if q:
            lim[d] = min(o.distance(x) for o in q for x in rim)
    e = sorted((round(v, 2), d) for d, v in lim.items() if v < 2.5); R.add('元件到板边', e[0][0] if e else '-', '2.5（无工艺边时）', not e, f'{len(e)} 个元件小于 2.5 mm，需加工艺边', e[:12])
    by = collections.defaultdict(list); [by[p[0]].append(p) for p in smd]; gap = collections.defaultdict(list); ds = [d for d in by if bodies[d][0] != 'other']
    for i, d in enumerate(ds):
        for k in ds[i + 1:]:
            pa, pb = by[d], by[k]; same = [q for p in pa for q in [min(p[4].distance(z[4]) for z in pb if z[3] == p[3])] ] if {p[3] for p in pa} & {p[3] for p in pb} else []
            if same and min(same) < 1.2:
                key = next((x for x in ((bodies[d][0], bodies[k][0]), (bodies[k][0], bodies[d][0])) if x in SPACE), None)
                if key:
                    gap[key].append((round(min(same), 3), d, k))
    for key, v in sorted(gap.items()):
        v.sort(); R.add('贴片间距 ' + ' 与 '.join(key), v[0][0], f'推荐 {SPACE[key]}', v[0][0] >= SPACE[key] - 5e-4, f'{sum(x[0] < SPACE[key] - 5e-4 for x in v)} 对低于推荐值', v[:8])
    pitch = min((p[4].centroid.distance(q[4].centroid), d) for d in by if d.startswith('U') for p in by[d] for q in by[d] if p[1] != q[1]); R.add('IC 引脚间距', round(pitch[0], 3), '0.35（标准型）', pitch[0] >= .35, where=[pitch[1]])
    for r in R:
        print('通过' if r['ok'] else '注意', r['item'], r['value'], '| 限值', r['limit'], '|', r['note'], r['where'][:6] if not r['ok'] or r['item'] in ('走线间距', '焊盘到走线') else '')
    if a.json:
        json.dump({'source': 'jlcpcb.com capabilities, 2026-12-22', 'items': R}, open(a.json, 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
