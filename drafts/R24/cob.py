"""R24: the COB lamp is soldered by wire, so its pin-header footprint becomes two rear lands. Starts from the finished R23 board (mm, origin lower-left).

    python3 drafts/R24/cob.py base <folder project>       patch the footprint in a copy of the synchronised base project
    python3 drafts/R24/cob.py route <routes.json> [svg prefix]
    python3 drafts/R24/cob.py args <args.json>
"""
import glob, json, math, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); R23 = os.path.join(os.path.dirname(HERE), 'R23'); sys.path.insert(0, R23)
import finish as F, route as rt, export_args  # noqa: E402
from shapely.geometry import Polygon, box  # noqa: E402
FP, OLD, NEW = '57a9e8db33f7fc8c', 'HDR-TH_2P-P2.54-V-M-1', 'COB-PAD_2P-P2.54'
MIL = 0.0254; LAND = (1.55, 1.8)            # along the 2.54 mm pitch, across it
VIA_X = 3.62                                # beside the lands, so that no solder runs into the holes
# RF: tracks of other nets stay out of the matching network at the antenna (L2)
MATCH = (73.0, 4.0, 79.3, 8.9); MIC = '$3N108'
# COB lamp: 3 V, at most 250 mA, from SYS_3V3 through R106 and Q11 (0.144 ohm at 4.5 V, 0.185 ohm at 2.5 V gate drive).
# 2.2 ohm: (3.3 - 3.0) / (2.2 + 0.16) = 127 mA; 250 mA would need a lamp below 2.82 V at a 3.366 V supply, even without Q11.
R106_OLD, R106_NEW = '1206 ±1% 47Ω', '1206W4F220KT5E'
R106 = {'LCSC Part Name': '厚膜电阻 2.2Ω ±1% 250mW', 'Supplier Part': 'C17947', 'Manufacturer': 'UNI-ROYAL(厚声)', 'Manufacturer Part': R106_NEW, 'JLCPCB Part Class': '',
        'Datasheet': 'https://www.lcsc.com/product-detail/C17947.html', 'Value': '2.2Ω', 'Temperature Coefficient': '±200ppm/℃',
        'Description': '电阻类型:厚膜电阻;阻值:2.2Ω;精度:±1%;功率:250mW;工作电压:200V;温度系数:±200ppm/℃;'}


def edit(kind, b):
    """New body of a footprint record, None to delete it."""
    b = dict(b)
    if kind == 'PAD':
        b.update(layerId=1, hole=None, relativeAngle=None, defaultPad={'padType': 'RECT', 'width': round(LAND[0] / MIL, 3), 'height': round(LAND[1] / MIL, 3), 'radius': 0})
    elif kind in ('POLY', 'FILL'):
        return None                         # outline, body and pins of the header
    elif kind == 'ATTR' and b.get('value') == OLD:
        b['value'] = NEW
    elif kind == 'META':
        b.update(title=NEW, description='COB 灯焊线焊盘，背面，2P，间距 2.54 mm', tags=['PAD'], source='')
    return b


def resistor(kind, line, parent):
    """R106 is the only part of its device: every record of the old value becomes the new one, in the schematic and on the board."""
    head, body = line.split('||', 1); b = json.loads(body[:-1]) if body != '|' else None
    if b and kind == 'META' and b.get('attributes') and b['title'] == R106_OLD:
        b['attributes'].update(R106); b.update(images=[''], source='')
    elif b and kind == 'ATTR' and b.get('parentId') == parent and b.get('key') in R106 and b.get('value'):
        b['value'] = R106[b['key']]
    else:
        return line.replace(R106_OLD, R106_NEW)
    return (head + '||' + json.dumps(b, ensure_ascii=False, separators=(',', ':')) + '|').replace(R106_OLD, R106_NEW)


def base(folder):
    rec = re.compile(r'^(\{"type":"([A-Z_0-9]+)".*?\})\|\|(.*)\|$')
    for path in glob.glob(os.path.join(folder, '**', '*.e*2'), recursive=True):
        lines = open(path, encoding='utf-8').read().split('\n'); inside = False; n = 0
        parent = next((json.loads(rec.match(l)[3])['parentId'] for l in lines if '"value":"R106"' in l and rec.match(l)), None)
        for i, l in enumerate(lines):
            if l.startswith('{"type":"DOCHEAD"'):
                inside = '"docType":"FOOTPRINT"' in l and f'"uuid":"{FP}"' in l; continue
            m = rec.match(l)
            if not m or not m[3]:
                continue
            if parent and (R106_OLD in l or (m[2] == 'ATTR' and f'"parentId":"{parent}"' in l)):
                new = resistor(m[2], l, parent); n += new != l; lines[i] = new; continue
            if inside:
                b = json.loads(m[3]); new = edit(m[2], b)
                if new != b:
                    lines[i] = m[1] + '||' + ('' if new is None else json.dumps(new, ensure_ascii=False, separators=(',', ':'))) + '|'; n += 1
            elif m[2] == 'META' and OLD in m[3]:        # device record: footprint name, no header model
                b = json.loads(m[3]); a = b['attributes']; a['FootprintName'] = a['FootprintName'].replace(OLD, NEW)
                a.update({'3D Model': '', '3D Model Title': '', '3D Model Transform': '', 'Add into BOM': 'no'})
                lines[i] = m[1] + '||' + json.dumps(b, ensure_ascii=False, separators=(',', ':')) + '|'; n += 1
        if n:
            open(path, 'w', encoding='utf-8').write('\n'.join(lines)); print(os.path.basename(path), n, 'records')


def load():
    b, pl, pads, holes, geo = rt.load(); out = []
    for d, num, net, l, poly in pads:
        if d == 'COB':
            c = Polygon(poly).centroid; w, h = LAND[1] / 2, LAND[0] / 2
            l, poly = 1, [(c.x - w, c.y - h), (c.x + w, c.y - h), (c.x + w, c.y + h), (c.x - w, c.y + h)]
        out.append((d, num, net, l, poly))
    return b, pl, out, holes, geo


def route(dst, svg=None):
    d = json.load(open(os.path.join(R23, 'routes.json'))); b, _, pads, holes, _ = load(); st = F.static(b, pads, holes)
    segs = [(s[0], s[1], tuple(s[2]), tuple(s[3]), s[4]) for s in d['segs']]; vias = [tuple(v) for v in d['vias']]
    for net, start, turn in (('$5N100', (2.219, 21.726), (3.105, 20.84)), ('$5N101', (1.377, 19.125), (2.202, 18.3))):
        at = (VIA_X, turn[1])
        segs += [(net, 0, start, turn, 0.305), (net, 0, turn, at, 0.305), (net, 1, at, (2.27, turn[1]), 0.305)]; vias.append((net, *at, 0.5, 0.3))
    segs, vias = clear_match(segs, vias, st, pads)
    tears = F.teardrops(segs, vias, st, [F.track_obj(*s) for s in segs]); bad, opens = F.verify(segs, vias, tears, st, b)
    print('segments', len(segs), 'vias', len(vias), 'teardrops', len(tears), 'violations', len(bad), bad[:6], 'open', opens)
    if bad or opens:
        sys.exit(1)
    json.dump({'segs': segs, 'vias': vias, 'tears': [[n, l, p, r if isinstance(r, str) else ['via', int(r[1])], si] for n, l, _, p, r, si in tears], 'open': {}}, open(dst, 'w'))
    if svg:
        F.svg(b, pads, segs, vias, tears, svg + '-front.svg', 0); F.svg(b, pads, segs, vias, tears, svg + '-back.svg', 1)


def clear_match(segs, vias, st, pads):
    """Lay the bias line of MIC2 again, around the matching network instead of through it."""
    x0, y0, x1, y1 = MATCH; end = (83.614, 10.328); size = lambda q: sum(math.dist(s[2], s[3]) for s in q if s[0] == MIC)
    drop = lambda s: s[0] == MIC and 61.9 < min(s[2][0], s[3][0]) < 82.5 and max(s[2][1], s[3][1]) < 18.9 and not (s[1] == 1 and max(s[2][1], s[3][1]) > 10.4)
    old = size(segs); diag = next(s for s in segs if s[0] == MIC and s[1] == 0 and math.dist(s[3], (61.965, 18.819)) < .01)
    segs = [s for s in segs if not drop(s)]; vias = [v for v in vias if not (v[0] == MIC and 70 < v[1] < 80)]
    block = [F.track_obj('GND', l, (x0 + 0.5, y), (x1 - 0.5, y), 1.0) for l in (0, 1) for y in (y0 + 0.5, (y0 + y1) / 2 - 0.5, (y0 + y1) / 2 + 0.5, y1 - 0.5)]
    guard = [F.track_obj('GND', 0, s[2], s[3], 1.1) for s in segs if s[0] == 'RF_PI' and s[1] == 0]
    world = F.World(st + [F.track_obj(*s) for s in segs] + [F.via_obj(v) for v in vias] + block + guard, 100)
    e = diag[3]; pads_ = box(e[0] - .1, e[1] - .1, e[0] + .1, e[1] + .1); v = box(end[0] - .1, end[1] - .1, end[0] + .1, end[1] + .1)
    hit = F.maze(world, MIC, {0: v, 1: v}, {0: pads_}, 0.127, room=24)
    if not hit:
        sys.exit('no path for ' + MIC)
    k = next(i for i, q in enumerate(hit) if math.dist(q[:2], end) > 0.3)          # leave the existing via on the layer the path takes
    hit = [(*end, hit[k][2])] + list(hit[k:]) + [(*e, hit[-1][2])]; run = hit[0]
    for a, c, t in zip(hit, hit[1:], hit[2:] + [None]):
        if a[2] != c[2]:
            vias.append((MIC, c[0], c[1], 0.5, 0.3)); run = c
        elif t is None or t[2] != c[2] or abs((c[0] - a[0]) * (t[1] - c[1]) - (c[1] - a[1]) * (t[0] - c[0])) > 1e-6:
            if math.dist(run[:2], c[:2]) > 1e-6:
                segs.append((MIC, c[2], tuple(run[:2]), tuple(c[:2]), 0.127))
            run = c
    print(f'{MIC}: {old:.1f} -> {size(segs):.1f} mm')
    return segs, vias


def args(dst):
    export_args.main(os.path.join(HERE, 'routes.json'), dst); a = json.load(open(dst)); r = lambda v: round(v / MIL, 2)
    a['strings'] = [[*s[:3], s[3].replace('R23', 'R24'), *s[4:]] for s in a['strings'] if s[3] != 'MOTOR']
    for t, x, y, h in (('COB', 3.2, 22.35, 0.8), ('+', 1.05, 17.9, 0.8), ('-', 1.05, 20.44, 0.8), ('MOTOR', 6.2, 10.9, 1.0)):       # text on the rear runs toward -X
        a['strings'].append([4, r(x), r(y), t, r(h), 5.9, 0])
    json.dump(a, open(dst, 'w'))


if __name__ == '__main__':
    {'base': base, 'route': route, 'args': args}[sys.argv[1]](*sys.argv[2:])
