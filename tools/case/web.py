"""Export the enclosure for the web viewer.

Writes into --out:
  <id>.json       parts, sequence, harness, artwork and mesh table
  <id>.bin        meshes of the common parts, <id>-<solid>.bin of the others: int16 positions (scaled to the part's bounding box), int8 normals, uint16 or uint32 indices
  <id>-scan-<solid>.bin    shells and keys as flat facets with a wall thickness value per facet
  <id>-<drawing>.svg       print artwork (paths, millimetres)

Wall thickness is the length of the ray from the facet centre through the solid along the inward
normal. The colours #010101, #020202 and #030303 in the artwork stand for the ink, the accent colour
and the light ink on dark plates.

Usage: python3 tools/case/web.py <work folder> --id e2 --out site-data
"""
import argparse
import concurrent.futures as cf
import itertools
import json
import math
import os

import manifold3d as m3
import numpy as np
import trimesh
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

from enclosure import KEYS, NOTCH, STYLES, SYMBOLS, VARIES, solid_name  # noqa: E402
from fit import spline  # noqa: E402

CREASE = math.cos(math.radians(32))
SCAN = ('front', 'rear', 'dpad', 'cap-a', 'badge')


def creased(t):
    """Indexed mesh with one vertex per (position, smoothing group)."""
    v, f = np.asarray(t.vertices), np.asarray(t.faces)
    fn, area = np.asarray(t.face_normals), np.asarray(t.area_faces)
    inc = [[] for _ in range(len(v))]
    for i, tri in enumerate(f):
        for k in tri:
            inc[k].append(i)
    pos, nor, idx, seen = [], [], np.empty(len(f) * 3, dtype=np.uint32), {}
    c = 0
    for i, tri in enumerate(f):
        for k in tri:
            near = inc[k]
            d = fn[near] @ fn[i]
            sel = np.asarray(near)[d >= CREASE]
            n = (fn[sel] * area[sel][:, None]).sum(0)
            L = np.linalg.norm(n)
            n = n / L if L > 0 else fn[i]
            q = tuple(np.round(n * 127).astype(int))
            key = (int(k), q)
            j = seen.get(key)
            if j is None:
                j = seen[key] = len(pos)
                pos.append(v[k])
                nor.append(q)
            idx[c] = j
            c += 1
    return np.asarray(pos), np.asarray(nor, dtype=np.int8), idx


def quant(p):
    lo, hi = p.min(0), p.max(0)
    s = np.maximum(hi - lo, 1e-6) / 65534.0
    return (np.round((p - lo) / s) - 32767).astype('<i2'), lo, s


def mesh_job(path):
    t = trimesh.load(path)
    t.merge_vertices(digits_vertex=5)
    return creased(t)


def scan_job(path):
    t = trimesh.load(path)
    m = m3.Manifold(m3.Mesh(np.asarray(t.vertices, dtype=np.float32), np.asarray(t.faces, dtype=np.uint32)))
    r = m.refine_to_length(2.6).to_mesh()
    v, f = np.asarray(r.vert_properties)[:, :3].astype(float), np.asarray(r.tri_verts)
    tri = v[f]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    L = np.linalg.norm(n, axis=1)
    ok = L > 1e-7
    tri, n = tri[ok], n[ok] / L[ok][:, None]
    c = tri.mean(1)
    th = np.empty(len(c))
    far = 12.0
    for i in range(len(c)):
        h = m.ray_cast(tuple(c[i] - n[i] * 0.004), tuple(c[i] - n[i] * far))
        th[i] = h[0].distance * (far - 0.004) + 0.004 if h else far
    area = L[ok] / 2
    return tri, n, th, area


class Art:
    """Print artwork in millimetres. All lettering is Inter Black Italic, converted to outlines."""
    FONT = None

    def __init__(self, w, h, x0, y0):
        self.w, self.h, self.x0, self.y0 = w, h, x0, y0     # board-frame origin of the drawing
        self.items = []

    def text(self, s, x, y, cap, col='#010101', anchor='middle', track=0.0, spans=None):
        """Text as outlines; cap is the capital height in mm, y the baseline."""
        if Art.FONT is None:
            Art.FONT = TTFont(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts', 'Inter-BlackItalic.ttf'))
        f = Art.FONT
        gs, cm = f.getGlyphSet(), f.getBestCmap()
        k = cap / f['OS/2'].sCapHeight
        adv = [gs[cm[ord(ch)]].width * k + track for ch in s]
        W = sum(adv) - track
        px = x - (W / 2 if anchor == 'middle' else 0 if anchor == 'start' else W)
        by = {}
        for i, ch in enumerate(s):
            pen = SVGPathPen(gs, ntos=lambda q: f'{q:.3f}'.rstrip('0').rstrip('.'))
            gs[cm[ord(ch)]].draw(TransformPen(pen, (k, 0, 0, -k, px - self.x0, self.h - (y - self.y0))))
            c = col
            for a, b, sc in spans or []:
                if a <= i < b:
                    c = sc
            by.setdefault(c, []).append(pen.getCommands())
            px += adv[i]
        for c, d in by.items():
            self.items.append(f'<path fill="{c}" d="{"".join(d)}"/>')
        return W

    def slashes(self, x, y, h, w, col='#020202', n=3, gap=1.6, lean=1.0):
        for i in range(n):
            a = x + i * gap * w
            pts = [(a, y), (a + w, y), (a + w + h * lean, y + h), (a + h * lean, y + h)]
            self.items.append('<path fill="%s" d="M%sZ"/>' % (col, 'L'.join(f'{p[0] - self.x0:.3f} {self.h - (p[1] - self.y0):.3f}' for p in pts)))

    def raw(self, s):
        self.items.append(s)

    def svg(self):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.w * 24:.0f}" height="{self.h * 24:.0f}" '
                f'viewBox="0 0 {self.w:.3f} {self.h:.3f}">' + ''.join(self.items) + '</svg>')


def brand(a, x, y, cap, anchor='middle', **k):
    return a.text('ANetCard', x, y, cap, anchor=anchor, spans=[(4, 8, k.pop('accent', '#020202'))], **k)


def contour(pts, radii):
    """Polygon of a CCW outline with rounded corners."""
    out = []
    n = len(pts)
    for i in range(n):
        p0, p1, p2 = (np.array(pts[(i + k) % n], float) for k in (-1, 0, 1))
        u, v = p0 - p1, p2 - p1
        u, v = u / np.linalg.norm(u), v / np.linalg.norm(v)
        ang = math.acos(max(-1, min(1, float(u @ v))))
        t, w = radii[i] / math.tan(ang / 2), (u + v) / np.linalg.norm(u + v)
        c = p1 + w * radii[i] / math.sin(ang / 2)
        a, b = p1 + u * t - c, p1 + v * t - c
        a0 = math.atan2(a[1], a[0])
        turn = (math.atan2(b[1], b[0]) - a0 + math.pi) % (2 * math.pi) - math.pi
        out += [c + radii[i] * np.array([math.cos(a0 + turn * k / 10), math.sin(a0 + turn * k / 10)]) for k in range(11)]
    return np.array(out)


def outline(stl, z):
    """Outer and inner contours of a solid at height z, as SVG path data in the board frame."""
    t = trimesh.load(stl)
    sec = t.section(plane_origin=[0, 0, z], plane_normal=[0, 0, 1])
    return [np.asarray(e)[:, :2] for e in sec.discrete]


def artwork(g, folder):
    d, P = g['data'], g['params']
    W, H = d['size']
    o = P['gap'] + P['wall']
    out = {}
    ax, ay = d['keys']['A']
    bx, by = d['keys']['B']
    dx = d['keys']['DPAD'][0]
    ssx = (d['keys']['SELECT'][0] + d['keys']['START'][0]) / 2
    for style in g['styles']:
        f = Art(W + 2 * o, H + 2 * o, -o, -o)
        dark = style == 'cockpit'
        # words under the round keys; SELECT and START are spread so that the two words stay apart
        cap = 1.05
        t = Art(W + 2 * o, H + 2 * o, -o, -o) if dark else f
        ink = '#030303' if dark else '#010101'
        t.text('SELECT', ssx - 0.75, 1.05 if style != 'panel' else 1.52, cap, col=ink, anchor='end')
        t.text('START', ssx + 0.75, 1.05 if style != 'panel' else 1.52, cap, col=ink, anchor='start')
        if style == 'panel':
            w = brand(f, dx + 0.6, 37.6, 2.7)
            f.text('HANDHELD GAME SYSTEM', dx + 0.6 - w / 2, 35.4, 0.92, anchor='start')
            f.slashes(W - 9.6, 2.0, 2.3, 1.0)
        if style == 'cockpit':
            brand(t, 14.6, 40.6, 2.45, col='#030303', accent='#d8463b')
            t.text('HANDHELD GAME SYSTEM', 14.6, 38.4, 0.80, col='#030303')
            t.slashes(71.4, 29.6, 3.0, 1.3, col='#d8463b')
            out['plate'] = t
        out['front-' + style] = f

        # display glass: black print on the back, open over the lit area of the display
        for notch in NOTCH:
            loops = outline(os.path.join(folder, 'stl', f'lens@cockpit-{notch}.stl'), P['front_out'] - 0.1) if dark else [contour(*g['glasses'][notch])]
            lo, hi = np.min([p.min(0) for p in loops], 0), np.max([p.max(0) for p in loops], 0)
            n = Art(hi[0] - lo[0], hi[1] - lo[1], lo[0], lo[1])
            loops.append(contour(*g['openings'][notch]))
            if dark:        # windows over the light pipes
                loops += [np.array([(x - .95, y - .95), (x + .95, y - .95), (x + .95, y + .95), (x - .95, y + .95)]) for x, y in (d[k] for k in ('LED1', 'LED3', 'LED4', 'LED5', 'LED6', 'LED7'))]
            path = ''.join('M' + 'L'.join(f'{x - lo[0]:.3f} {n.h - (y - lo[1]):.3f}' for x, y in p) + 'Z' for p in loops)
            n.raw(f'<path fill="#0a0a0c" fill-rule="evenodd" d="{path}"/>')
            out[f'lens-{style}-{notch}'] = n

    # letters A and B: farther out when the raised island of the AGB caps is present
    for keys, (a1, a2, b1, b2) in {'slim': (0.6, -10.2, 2.6, -9.0), 'agb': (1.8, -11.7, 6.2, -9.1)}.items():
        t = out['ab-' + keys] = Art(W + 2 * o, H + 2 * o, -o, -o)
        t.text('A', ax + a1, ay + a2, 1.8)
        t.text('B', bx + b1, by + b2, 1.8)

    b = Art(W + 2 * o, H + 2 * o, -o, -o)       # drawn as seen from behind: x' = W - x
    bx0 = 9.5
    w = brand(b, bx0, 41.4, 3.5, anchor='start')
    b.slashes(bx0 + w + 1.2, 41.4, 2.6, 0.75)
    b.text('HANDHELD GAME SYSTEM', bx0 - 0.4, 38.6, 1.2, anchor='start')
    out['back'] = b

    # rear plate as seen from behind: type, NFC reading area and the open line of the light symbol
    q = P['badge']
    x0, x1, y0, y1 = *q['x'], *q['y']
    for name, sy in g['symbols'].items():
        a = Art(x1 - x0, y1 - y0, W - x1, y0)
        nx, ny = W - P['coil_c'][0], P['coil_c'][1] + 1.6
        X, Y = nx - a.x0, a.h - (ny - y0)
        arcs = ''.join(f'<path d="M{X - 1.6 + k * 1.5:.2f} {Y - (1.5 + k * .95):.2f}a{2.4 + k * 1.5:.2f} {2.4 + k * 1.5:.2f} 0 0 1 0 {2 * (1.5 + k * .95):.2f}"/>' for k in range(3))
        a.raw(f'<g fill="none" stroke="#010101" stroke-width=".55" stroke-linecap="round">{arcs}</g><circle cx="{X - 2.9:.2f}" cy="{Y:.2f}" r=".75" fill="#010101"/>')
        tx = a.x0 + 6.4
        a.text('YAKA V4.0', tx, 9.9, 1.05, anchor='start')
        a.text('CASE E2   ' + g['board'].split('-')[-1].split('.')[0], tx - 0.3, 8.1, 1.05, anchor='start')
        out['badge-' + name] = a
        c = Art(x1 - x0, y1 - y0, W - x1, y0)
        lines = ''.join('<path d="M' + 'L'.join(f'{W - x - c.x0:.3f} {c.h - (y - y0):.3f}' for x, y in run) + '"/>' for run in sy['visible'])
        c.raw(f'<g fill="none" stroke="#fff" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">{lines}</g>')
        if name == 'smile':             # eyes of the smiley, lit through small windows beside the line
            for ex in (21.6, 28.8):
                c.raw(f'<circle cx="{W - ex - c.x0:.2f}" cy="{c.h - (18.6 - y0):.2f}" r=".95" fill="#fff"/>')
        out['glow-' + name] = c

    # left side with the power switch, seen from the left: x' = H - y, y' = z
    s = Art(24, 10, H - d['switch_y'] - 12, -7.0)
    zc = g['slider_z']
    s.text('OFF', H - d['switch_y'] - 6.6, zc - 0.55, 1.15, anchor='end')
    s.text('ON', H - d['switch_y'] + 6.6, zc - 0.55, 1.15, anchor='start')
    out['side'] = s
    return out


def wire_lengths(harness):
    out = []
    for h in harness:
        for w in h['wires']:
            q = spline(w['pts'])
            L = float(sum(np.linalg.norm(b - c) for b, c in zip(q, q[1:])))
            out.append({'harness': h['id'], 'wire': w['name'], 'route': round(L, 1), 'cut': round(L + h['slack'], 0)})
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('dir')
    ap.add_argument('--id', default='e1')
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    rd = lambda n: json.load(open(os.path.join(a.dir, n), encoding='utf-8'))  # noqa: E731
    g, parts, seq, har = rd('geometry.json'), rd('parts.json')['parts'], rd('sequence.json'), rd('harness.json')
    stl = lambda n: os.path.join(a.dir, 'stl', n + '.stl')  # noqa: E731
    vals = {'style': STYLES, 'keys': KEYS, 'symbol': SYMBOLS, 'notch': NOTCH}

    def files(part):
        got = []
        for c in itertools.product(*[vals[x] for x in vals]):
            n = solid_name(part, dict(zip(vals, c)))
            if n and n not in got:
                got.append(n)
        return got
    names = [n for p in parts if p['id'] != 'board' for n in files(p['id'])]
    scan = [n for p in SCAN for n in files(p)]
    meshes, blob = {}, bytearray()
    with cf.ProcessPoolExecutor(6) as ex:
        scans = {n: ex.submit(scan_job, stl(n)) for n in scan}
        res = list(ex.map(mesh_job, [stl(n) for n in names]))
        scans = {n: f.result() for n, f in scans.items()}
    # common parts share one file; parts that depend on the configuration are loaded on demand
    for n, (p, nor, idx) in zip(names, res):
        one = bytearray() if '@' in n else blob
        q, lo, s = quant(p)
        e = {'v': len(p), 'i': len(idx), 'lo': [round(float(x), 5) for x in lo], 's': [float(f'{x:.9g}') for x in s], 'p': len(one)}
        one += q.tobytes()
        e['n'] = len(one)
        one += nor.tobytes()
        one += b'\0' * (-len(one) % 4)
        e['x'] = len(one)
        e['w'] = 2 if len(p) < 65536 else 4
        one += idx.astype('<u2' if e['w'] == 2 else '<u4').tobytes()
        one += b'\0' * (-len(one) % 4)
        meshes[n] = e
        if one is not blob:
            open(os.path.join(a.out, f"{a.id}-{n.replace('@', '-')}.bin"), 'wb').write(one)
    open(os.path.join(a.out, a.id + '.bin'), 'wb').write(blob)
    sm, wall, total = {}, {}, 0
    for n, (tri, nor, th, area) in scans.items():
        q, lo, s = quant(tri.reshape(-1, 3))
        one = bytearray(q.tobytes())
        e = {'t': len(tri), 'lo': [round(float(x), 5) for x in lo], 's': [float(f'{x:.9g}') for x in s], 'p': 0, 'w': len(one)}
        one += np.clip(np.round(th * 50), 0, 255).astype(np.uint8).tobytes()        # 0.02 mm per unit
        open(os.path.join(a.out, f"{a.id}-scan-{n.replace('@', '-')}.bin"), 'wb').write(one)
        total += len(one)
        sm[n] = e
        o = np.argsort(th)
        cum = np.cumsum(area[o]) / area.sum()
        ang = 90 - np.degrees(np.arccos(np.clip(np.abs(nor[:, 2]), 0, 1)))
        wall[n] = {'p1': round(float(th[o][np.searchsorted(cum, .01)]), 2), 'p5': round(float(th[o][np.searchsorted(cum, .05)]), 2),
                   'median': round(float(th[o][np.searchsorted(cum, .5)]), 2),
                   'below_0.8_mm2': round(float(area[th < 0.795].sum()), 1), 'above_2.0_mm2': round(float(area[th > 2.0].sum()), 1),
                   'area_mm2': round(float(area.sum()), 0),
                   'side_faces_mm2': round(float(area[ang < 5].sum()), 0), 'side_without_draft_mm2': round(float(area[ang < 0.2].sum()), 0)}
    arts = {}
    for k, s in artwork(g, a.dir).items():
        open(os.path.join(a.out, f'{a.id}-{k}.svg'), 'w', encoding='utf-8').write(s.svg())
        arts[k] = {'w': round(s.w, 3), 'h': round(s.h, 3), 'x0': round(s.x0, 3), 'y0': round(s.y0, 3)}
    dens = {'front': 1.10, 'rear': 1.10, 'bezel': 1.10, 'badge': 1.20, 'inlay': 1.20, 'dpad': 1.05, 'cap-a': 1.05, 'cap-b': 1.05, 'slider': 1.05, 'lens': 1.18}
    solids = {}
    for p in parts:
        for n in files(p['id']) if p['id'] != 'board' else []:
            i = g['parts'][n]
            b = i['bbox']
            e = solids[n] = {'size': [round(b[1] - b[0], 2), round(b[3] - b[2], 2), round(b[5] - b[4], 2)], 'z': [b[4], b[5]]}
            if p['id'] in dens:
                e['mass'] = round(i['volume'] * dens[p['id']] / 1000, 2)
            if n in wall:
                e['wall'] = wall[n]
    json.dump({'id': a.id, 'board': g['board'], 'params': g['params'], 'data': g['data'], 'varies': VARIES, 'styles': STYLES, 'keysets': KEYS, 'notches': NOTCH, 'parts': parts, 'solids': solids,
               'symbols': {k: {'length': v['length'], 'min_radius': v['min_radius']} for k, v in g['symbols'].items()}, 'steps': seq['steps'],
               'harness': har['harness'], 'wires': wire_lengths(har['harness']), 'meshes': meshes, 'scan': sm, 'art': arts},
              open(os.path.join(a.out, a.id + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    os.makedirs(os.path.join(a.dir, 'reports'), exist_ok=True)
    json.dump(wall, open(os.path.join(a.dir, 'reports', 'wall.json'), 'w'), indent=1)
    for n, w in wall.items():
        print(n, w)
    print('mesh', len(blob), 'scan', total)


if __name__ == '__main__':
    main()
