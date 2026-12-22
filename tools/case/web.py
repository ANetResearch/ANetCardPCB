"""Export the enclosure for the web viewer.

Writes into --out:
  <id>.json       parts, sequence, harness, artwork and mesh table
  <id>.bin        meshes: int16 positions (scaled to the part's bounding box), int8 normals, uint16 or uint32 indices
  <id>-scan.bin   shells and D-pad as flat facets with a wall thickness value per facet
  <id>-front.svg, -lens.svg, -back.svg    print artwork (paths, millimetres)

Wall thickness is the length of the ray from the facet centre through the solid along the inward
normal. The colours #010101 and #020202 in the artwork stand for the ink and the accent colour.

Usage: python3 tools/case/web.py enclosure/E1 --id e1 --out site-data
"""
import argparse
import concurrent.futures as cf
import json
import math
import os

import manifold3d as m3
import numpy as np
import trimesh
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

from fit import spline  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CREASE = math.cos(math.radians(32))
SCAN = ('front', 'rear', 'dpad', 'cap-a', 'bezel')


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
    r = m.refine_to_length(1.9).to_mesh()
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
    def __init__(self, w, h, x0, y0):
        self.w, self.h, self.x0, self.y0 = w, h, x0, y0     # board-frame origin of the drawing
        self.items = []
        self.fonts = {}

    def font(self, wght, wdth):
        k = (wght, wdth)
        if k not in self.fonts:
            f = TTFont(os.path.join(ROOT, 'site', 'static', 'fonts', 'Archivo.ttf'))
            self.fonts[k] = instantiateVariableFont(f, {'wght': wght, 'wdth': wdth})
        return self.fonts[k]

    def text(self, s, x, y, cap, col='#010101', wght=700, wdth=112, anchor='middle', slant=0.0, track=0.0, spans=None):
        """Text as outlines; cap is the capital height in mm, y the baseline."""
        f = self.font(wght, wdth)
        gs, cm = f.getGlyphSet(), f.getBestCmap()
        capu = f['OS/2'].sCapHeight or 700
        k = cap / capu
        adv = [gs[cm[ord(ch)]].width * k + track for ch in s]
        W = sum(adv) - track
        px = x - (W / 2 if anchor == 'middle' else 0 if anchor == 'start' else W)
        t = math.tan(math.radians(slant))
        by = {}
        for i, ch in enumerate(s):
            pen = SVGPathPen(gs, ntos=lambda q: f'{q:.3f}'.rstrip('0').rstrip('.'))
            gs[cm[ord(ch)]].draw(TransformPen(pen, (k, 0, k * t, -k, px - self.x0, self.h - (y - self.y0))))
            c = col
            for a, b, sc in spans or []:
                if a <= i < b:
                    c = sc
            by.setdefault(c, []).append(pen.getCommands())
            px += adv[i]
        for c, d in by.items():
            self.items.append(f'<path fill="{c}" d="{"".join(d)}"/>')
        return W

    def slashes(self, x, y, h, w, col='#020202', n=3, gap=1.6, lean=0.55):
        for i in range(n):
            a = x + i * gap * w
            pts = [(a, y), (a + w, y), (a + w + h * lean, y + h), (a + h * lean, y + h)]
            self.items.append('<path fill="%s" d="M%sZ"/>' % (col, 'L'.join(f'{p[0] - self.x0:.3f} {self.h - (p[1] - self.y0):.3f}' for p in pts)))

    def raw(self, s):
        self.items.append(s)

    def svg(self):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.w * 24:.0f}" height="{self.h * 24:.0f}" '
                f'viewBox="0 0 {self.w:.3f} {self.h:.3f}">' + ''.join(self.items) + '</svg>')


def brand(a, x, y, cap, anchor='middle'):
    return a.text('ANetCard', x, y, cap, wght=800, wdth=125, slant=12, anchor=anchor, spans=[(4, 8, '#020202')])


def artwork(g):
    d, P = g['data'], g['params']
    W, H = d['size']
    o = 1.8
    out = {}
    f = Art(W + 2 * o, H + 2 * o, -o, -o)
    dx = d['keys']['DPAD'][0]
    w = brand(f, dx - 0.4, 38.6, 2.35)
    f.text('HANDHELD GAME SYSTEM', dx - 0.4 - w / 2, 36.3, 0.84, wght=560, wdth=104, track=0.06, anchor='start')
    f.slashes(dx - 0.4 + w / 2 - 1.55, 36.3, 0.84, 0.30)
    for k in ('SELECT', 'START'):
        f.text(k, d['keys'][k][0], d['keys'][k][1] - 5.05, 1.10, wght=640, wdth=110, track=0.08)
    ax, ay = d['keys']['A']
    bx, by = d['keys']['B']
    f.text('A', ax + 2.2, ay - 9.4, 1.75, wght=720, wdth=110)
    f.text('B', bx + 8.3, by - 7.4, 1.75, wght=720, wdth=110)
    f.slashes(W - 8.2, 1.9, 2.2, 0.75)
    out['front'] = f

    pts = g['window']
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    n = Art(x1 - x0, y1 - y0, x0, y0)
    lx0, lx1, ly0, ly1 = d['lcd']
    cx, cy = (lx0 + lx1) / 2, (ly0 + ly1) / 2
    aw, ah, r = 32.35, 17.39, 1.6
    X, Y = cx - aw / 2 - x0, n.h - (cy + ah / 2 - y0)
    hole = (f'M{X + r:.3f} {Y:.3f}h{aw - 2 * r:.3f}a{r} {r} 0 0 1 {r} {r}v{ah - 2 * r:.3f}a{r} {r} 0 0 1 -{r} {r}h-{aw - 2 * r:.3f}'
            f'a{r} {r} 0 0 1 -{r} -{r}v-{ah - 2 * r:.3f}a{r} {r} 0 0 1 {r} -{r}Z')
    outer = 'M' + 'L'.join(f'{p[0] - x0:.3f} {n.h - (p[1] - y0):.3f}' for p in pts) + 'Z'
    n.raw(f'<path fill="#0a0a0c" fill-rule="evenodd" d="{outer}{hole}"/>')
    n.text('ANetCard', cx, d['LED5'][1] + 2.35, 1.15, col='#a9adb3', wght=760, wdth=125, slant=12, spans=[(4, 8, '#d8463b')])
    out['lens'] = n

    b = Art(W + 2 * o, H + 2 * o, -o, -o)       # drawn as seen from behind: x' = W - x
    m = lambda x: W - x  # noqa: E731
    bx0 = 7.0
    brand(b, bx0, 41.2, 3.1, anchor='start')
    b.text('HANDHELD GAME SYSTEM', bx0, 38.5, 1.10, wght=560, wdth=104, track=0.10, anchor='start')
    b.text('MODEL  YAKA V4.0', bx0 + 1.0, 9.8, 1.0, wght=560, wdth=106, track=0.10, anchor='start')
    b.text('BOARD ' + g['board'].split('-')[-1].split('.')[0] + '   CASE E1', bx0 + 1.0, 7.9, 1.0, wght=560, wdth=106, track=0.10, anchor='start')
    b.text('INPUT  USB-C  5 V', bx0 + 1.0, 6.0, 1.0, wght=560, wdth=106, track=0.10, anchor='start')
    # read area of the NFC coil
    nx, ny = m(P['coil_c'][0]), P['coil_c'][1]
    X, Y = nx + o, b.h - (ny + o)
    arcs = ''.join(f'<path d="M{X - 2.2 + k * 1.5:.2f} {Y - (1.5 + k * .95):.2f}a{2.4 + k * 1.5:.2f} {2.4 + k * 1.5:.2f} 0 0 1 0 {2 * (1.5 + k * .95):.2f}"/>' for k in range(3))
    b.raw(f'<g fill="none" stroke="#010101" stroke-width=".42" stroke-linecap="round">{arcs}</g><circle cx="{X - 3.4:.2f}" cy="{Y:.2f}" r=".62" fill="#010101"/>')
    out['back'] = b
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
    names = [p['id'] for p in parts if p['id'] != 'board']
    meshes, blob = {}, bytearray()
    with cf.ProcessPoolExecutor(6) as ex:
        scans = {n: ex.submit(scan_job, stl(n)) for n in SCAN}
        res = list(ex.map(mesh_job, [stl(n) for n in names]))
        scans = {n: f.result() for n, f in scans.items()}
    for n, (p, nor, idx) in zip(names, res):
        q, lo, s = quant(p)
        e = {'v': len(p), 'i': len(idx), 'lo': [round(float(x), 5) for x in lo], 's': [float(f'{x:.9g}') for x in s], 'p': len(blob)}
        blob += q.tobytes()
        e['n'] = len(blob)
        blob += nor.tobytes()
        blob += b'\0' * (-len(blob) % 4)
        e['x'] = len(blob)
        e['w'] = 2 if len(p) < 65536 else 4
        blob += idx.astype('<u2' if e['w'] == 2 else '<u4').tobytes()
        blob += b'\0' * (-len(blob) % 4)
        meshes[n] = e
    open(os.path.join(a.out, a.id + '.bin'), 'wb').write(blob)
    sm, blob2, wall = {}, bytearray(), {}
    for n, (tri, nor, th, area) in scans.items():
        q, lo, s = quant(tri.reshape(-1, 3))
        e = {'t': len(tri), 'lo': [round(float(x), 5) for x in lo], 's': [float(f'{x:.9g}') for x in s], 'p': len(blob2)}
        blob2 += q.tobytes()
        e['w'] = len(blob2)
        blob2 += np.clip(np.round(th * 50), 0, 255).astype(np.uint8).tobytes()        # 0.02 mm per unit
        blob2 += b'\0' * (-len(blob2) % 4)
        sm[n] = e
        o = np.argsort(th)
        cum = np.cumsum(area[o]) / area.sum()
        ang = 90 - np.degrees(np.arccos(np.clip(np.abs(nor[:, 2]), 0, 1)))
        side = ang < 5
        wall[n] = {'p1': round(float(th[o][np.searchsorted(cum, .01)]), 2), 'p5': round(float(th[o][np.searchsorted(cum, .05)]), 2),
                   'median': round(float(th[o][np.searchsorted(cum, .5)]), 2),
                   'below_0.8_mm2': round(float(area[th < 0.795].sum()), 1), 'above_2.0_mm2': round(float(area[th > 2.0].sum()), 1),
                   'area_mm2': round(float(area.sum()), 0),
                   'side_faces_mm2': round(float(area[side].sum()), 0), 'side_without_draft_mm2': round(float(area[ang < 0.2].sum()), 0)}
    open(os.path.join(a.out, a.id + '-scan.bin'), 'wb').write(blob2)
    art = artwork(g)
    arts = {}
    for k, s in art.items():
        open(os.path.join(a.out, f'{a.id}-{k}.svg'), 'w', encoding='utf-8').write(s.svg())
        arts[k] = {'w': round(s.w, 3), 'h': round(s.h, 3), 'x0': round(s.x0, 3), 'y0': round(s.y0, 3)}
    dens = {'front': 1.10, 'rear': 1.10, 'bezel': 1.10, 'dpad': 1.05, 'cap-a': 1.05, 'cap-b': 1.05, 'slider': 1.05, 'lens': 1.18}
    for p in parts:
        i = g['parts'].get(p['id'])
        if i:
            b = i['bbox']
            p['size'] = [round(b[1] - b[0], 2), round(b[3] - b[2], 2), round(b[5] - b[4], 2)]
            p['z'] = [b[4], b[5]]
            if p['id'] in dens:
                p['mass'] = round(i['volume'] * dens[p['id']] / 1000, 2)
        if p['id'] in wall:
            p['wall'] = wall[p['id']]
    json.dump({'id': a.id, 'board': g['board'], 'params': g['params'], 'data': g['data'], 'speaker_slots': g['speaker_slots'], 'parts': parts, 'steps': seq['steps'],
               'harness': har['harness'], 'wires': wire_lengths(har['harness']), 'meshes': meshes, 'scan': sm, 'art': arts, 'wall': wall},
              open(os.path.join(a.out, a.id + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    os.makedirs(os.path.join(a.dir, 'reports'), exist_ok=True)
    json.dump(wall, open(os.path.join(a.dir, 'reports', 'wall.json'), 'w'), indent=1)
    print(json.dumps(wall, indent=1))
    print('mesh', len(blob), 'scan', len(blob2), {n: (m['v'], m['i'] // 3) for n, m in meshes.items() if m['i'] > 20000})


if __name__ == '__main__':
    main()
