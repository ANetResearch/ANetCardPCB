"""RF and differential-pair check of R23 on the finished routing. Writes reports/rf-check.json.

    python3 drafts/R23/rf_check.py routes.json
Impedances come from tools/eda/field2d.py (cross-section with the pour beside the line, mask and copper thickness).
"""
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', '..', 'tools', 'eda'))
import finish as F, route as rt, config as cf, mech, field2d as fd  # noqa: E402
from shapely.geometry import LineString, Point, Polygon, box  # noqa: E402
from shapely.ops import unary_union  # noqa: E402
RF = ('LNA_IN', 'RF_PI', 'ANT_PI', 'ANT_FEED')


def main(src):
    r = json.load(open(src)); b, place, pads, holes, _ = rt.load(); base = F.static(b, pads, holes); out = {}
    segs = [tuple(s) for s in r['segs']]; vias = [tuple(v) for v in r['vias']]
    objs = [F.Obj(o.net, o.kind, o.layers, o.area(), o.ref) for o in base + [F.track_obj(*s) for s in segs] + [F.via_obj(v) for v in vias]]
    out['z0'] = {'rf_line_ohm': round(float(fd.z0(cf.RF, 0.254)[0]), 1), 'usb_pair_ohm': round(float(fd.z0(cf.USB_W, 0.254, cf.USB_G)[0]), 1)}
    lines = {}
    for n in RF:
        s = [q for q in segs if q[0] == n]
        lines[n] = {'mm': round(sum(math.dist(q[2], q[3]) for q in s), 2), 'widths_mm': sorted({round(q[4], 3) for q in s}), 'vias': sum(v[0] == n for v in vias)}
    out['rf_nets'] = lines
    main_line = unary_union([LineString([q[2], q[3]]) for q in segs if q[0] == 'RF_PI' and q[1] == 0])
    # reference plane L15: only via clearances interrupt it (0.254 mm around foreign vias); none may reach under the line
    holes15 = [(v[0], Point(v[1], v[2]).buffer(v[3] / 2 + 0.254)) for v in vias if v[0] not in ('GND', 'RF_PI')] + [(q[2], Polygon(q[4]).buffer(0.254)) for q in pads if q[3] == 2 and q[2] != 'GND'] \
        + [('hole', Polygon(p).buffer(0.254)) for _, p in holes]
    strip = main_line.buffer(cf.RF / 2 + 0.2104)
    out['l15_openings_under_rf_line'] = [n for n, g in holes15 if g.intersects(strip)]
    near = sorted((round(q.geom.distance(main_line.buffer(cf.RF / 2)), 3), q.kind, q.net) for q in objs if 0 in q.layers and q.net not in ('RF_PI', 'GND') and q.kind != 'edge' and q.geom.distance(main_line) < 1.5)
    out['nearest_foreign_copper_to_rf_line'] = near[:6]
    gv = [Point(v[1], v[2]) for v in vias if v[0] == 'GND']; L = main_line.length if main_line.geom_type == 'LineString' else sum(g.length for g in main_line.geoms)
    from shapely.ops import linemerge
    ml = linemerge(main_line); pts = [ml.interpolate(t) for t in [i * 0.25 for i in range(int(L / 0.25) + 1)]]
    out['rf_line_mm'] = round(L, 2); out['ground_via_distance_mm'] = {'max': round(max(min(p.distance(g) for g in gv) for p in pts), 2), 'mean': round(sum(min(p.distance(g) for g in gv) for p in pts) / len(pts), 2)}
    for name, (x, y) in (('V_RF', cf.V_RF), ('V_ANT', cf.V_ANT)):
        d = sorted(round(g.distance(Point(x, y)), 2) for g in gv)[:4]; h, dd = 1.6, 0.305      # via with its return vias as a coaxial approximation
        ind = 0.2 * h * math.log((sum(d) / 4) * 2 / dd); cap = 1.41 * 4.4 * (h / 25.4) * (0.5 / 25.4) / ((2 * cf.RF_VIA_OPENING - 0.5) / 25.4); ex = cap - ind / 2.5
        out[name] = {'return_vias_mm': d, 'inductance_nh': round(ind, 2), 'capacitance_pf': round(cap, 2), 'z_ohm': round(math.sqrt(ind / cap * 1000), 1), 'excess_pf': round(ex, 2), 'return_loss_db_2450mhz': round(-20 * math.log10(abs(2 * math.pi * 2.45e9 * ex * 1e-12 * 25) + 1e-6), 1)}
    win = box(*mech.ANT_WINDOW).intersection(Polygon(b.outline[0]))
    inside = {(o.net, o.kind, o.ref if o.kind != 'track' else '') for o in objs if o.net and o.kind != 'edge' and o.geom.intersection(win).area > 1e-4}
    pours = [z.net for z in F.pour_pieces(objs, b) if z.geom.intersection(win).area > 1e-3]
    out['antenna_window'] = {'size_mm': [6.3, 4.0], 'copper_inside': sorted(map(str, inside)), 'pours_inside': pours, 'battery_to_window_mm': round(mech.ANT_WINDOW[0] - 72.0, 2), 'to_right_board_edge_mm': round(85.6 - mech.ANT_WINDOW[2], 2)}
    pair = {}
    for a, c in (('USBOUT_D_P', 'USBOUT_D_N'), ('USBIN_D_P', 'USBIN_D_N')):
        ln = [round(sum(math.dist(q[2], q[3]) for q in segs if q[0] == n), 2) for n in (a, c)]; pair[a[:-4]] = {'mm': ln, 'skew_mm': round(abs(ln[0] - ln[1]), 2), 'skew_ps': round(abs(ln[0] - ln[1]) * 5.8), 'vias': [sum(v[0] == n for v in vias) for n in (a, c)]}
    out['usb'] = pair
    print(json.dumps(out, indent=1)); json.dump(out, open(os.path.join(HERE, 'reports', 'rf-check.json'), 'w'), indent=1)


if __name__ == '__main__':
    main(sys.argv[1])
