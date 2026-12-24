"""Export the enclosure for the web viewer.

Writes into --out:
  <id>.json       parts, sequence, harness, artwork and mesh table
  <id>.bin        meshes of the common parts, <id>-<solid>.bin of the others: int16 positions (scaled to the part's bounding box), int8 normals, uint16 or uint32 indices
  <id>-scan-<solid>.bin    shells and keys as flat facets with a wall thickness value per facet
  <id>-<drawing>.svg       print artwork (paths, millimetres)

Wall thickness is the length of the ray from the facet centre through the solid along the inward
normal. The colours #010101, #020202 and #030303 in the artwork stand for the ink, the accent colour
and the light ink on dark plates, #040404 for the printed fields of the panel style.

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

from enclosure import KEYS, NOTCH, PLATED, PRINTED, STYLES, SYMBOLS, VARIES, same, solid_name  # noqa: E402
from fit import spline  # noqa: E402

CREASE = math.cos(math.radians(32))
SCAN = ('front', 'rear', 'dpad', 'cap-a')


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


def ring(a, pts):
    """Closed polygon of the board frame as path data of a drawing."""
    return 'M' + 'L'.join(f'{x - a.x0:.3f} {a.h - (y - a.y0):.3f}' for x, y in pts) + 'Z'


def offset(base, d):
    """Corner points of a CCW polygon moved outwards by d."""
    out = []
    for i, p in enumerate(base):
        a, b = np.subtract(p, base[i - 1]), np.subtract(base[(i + 1) % len(base)], p)
        n1, n2 = (np.array([v[1], -v[0]]) / np.linalg.norm(v) for v in (a, b))
        out.append(np.array(p) + d * (n1 + n2) / (1 + n1 @ n2))
    return out


def pattern(style, f, g):
    """Print of the styles that share the classic body. It stays on the flat part of the front and clear of the keys,
    the grooves around them, the display frame and the light pipes, so that it fits every key set."""
    d, P = g['data'], g['params']
    W, H = d['size']
    A, B, D, S = (np.array(d['keys'][k]) for k in ('A', 'B', 'DPAD', 'SELECT'))
    disc = lambda c, r: contour([(c[0] - r, c[1] - r), (c[0] + r, c[1] - r), (c[0] + r, c[1] + r), (c[0] - r, c[1] + r)], [r - 1e-3] * 4)  # noqa: E731
    u = (A - B) / np.linalg.norm(A - B)
    v = np.array([-u[1], u[0]])
    pill = lambda r: contour([B - u * r - v * r, A + u * r - v * r, A + u * r + v * r, B - u * r + v * r], [r - 1e-3] * 4)  # noqa: E731
    (cax, cay), (cbx, cby) = d['chamfer']
    base = [(0, 0), (W, 0), (W, H), (cbx, cby), (cax, cay)]
    flat = contour(offset(base, -0.75), [3.4] * 3 + [2.4] * 2)
    lit = d['lit']
    w, h = P['opening'][0] / 2 + P['glass_m'] + P['bezel_w'] + 0.45, P['opening'][1] / 2 + P['glass_m'] + P['bezel_w'] + 0.45
    frame = contour([(lit[0] - w, lit[1] - h), (lit[0] + w, lit[1] - h), (lit[0] + w, lit[1] + h), (lit[0] - w, lit[1] + h)], [5.4] * 4)
    pipes = [d[k] for k in ('LED1', 'LED3', 'LED4', 'LED5', 'LED6', 'LED7')]
    mid = (S[0] + d['keys']['START'][0]) / 2                    # room for the words SELECT and START
    label = contour([(mid - 7.4, 0.35), (mid + 6.6, 0.35), (mid + 6.6, 2.9), (mid - 7.4, 2.9)], [0.6] * 4)
    holes = [label, frame, disc(D, 12.75), pill(7.5), disc(S, 4.0), disc(d['keys']['START'], 4.0)] + [disc(c, 1.9) for c in pipes]
    mask = ('<mask id="k" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><path fill="#fff" d="' + ring(f, flat) + '"/><path fill="#000" d="'
            + ''.join(ring(f, q) for q in holes) + '"/></mask>')
    X, Y = lambda x: x - f.x0, lambda y: f.h - (y - f.y0)
    line = lambda pts: 'M' + 'L'.join(f'{X(x):.3f} {Y(y):.3f}' for x, y in pts)  # noqa: E731
    body = []
    if style == 'stripe':           # three bands of the seventies, parallel to the chamfer, over the display and down to A
        for k, c in enumerate(('#010101', '#020202', '#040404')):
            q = (k - 1) * 2.5
            t = math.tan(math.radians(22.5)) * q
            body.append(f'<path fill="none" stroke="{c}" stroke-width="1.7" stroke-linejoin="round" d="{line([(-6, 28.6 - q * math.sqrt(2)), (12.6 + t, 47.2 - q), (66.4 - t, 47.2 - q), (96, 17.6 - q * math.sqrt(2))])}"/>')
        brand(f, D[0] - 11.4, 2.2, 1.5, anchor='start')
    elif style == 'dots':           # halftone that grows towards the lower right corner
        s = 2.1
        for i in range(-2, 64):
            for j in range(-2, 44):
                x, y = (i + (j % 2) / 2) * s, j * s / 2 * 1.0
                t = (x / W * 0.75 + (1 - y / H) * 0.55 - 0.42) / 0.88
                r = 0.92 * max(0.0, min(1.0, t)) ** 0.8
                if r > 0.13:
                    body.append(f'<circle cx="{X(x):.2f}" cy="{Y(y):.2f}" r="{r:.2f}" fill="#040404"/>')
        brand(f, D[0] - 11.4, 37.0, 2.2, anchor='start')
    elif style == 'gauge':          # functional marks: scale around the D-pad, hairlines, numbered lights, one dot of colour
        for k in range(48):
            a = math.radians(k * 7.5)
            r0, r1 = 13.2, 14.6 if k % 6 == 0 else 13.8
            body.append(f'<path fill="none" stroke="#010101" stroke-width="{.30 if k % 6 == 0 else .20}" d="{line([(D[0] + r0 * math.cos(a), D[1] + r0 * math.sin(a)), (D[0] + r1 * math.cos(a), D[1] + r1 * math.sin(a))])}"/>')
        for y in (46.4,):
            body.append(f'<path fill="none" stroke="#010101" stroke-width=".22" d="{line([(11, y), (W - 4.5, y)])}"/>')
        body.append(f'<circle cx="{X(A[0]):.2f}" cy="{Y(A[1] + 11.4):.2f}" r=".95" fill="#020202"/>')
        f.text('ANetCard', 11.2, 47.6, 1.7, anchor='start')
        f.text('YAKA V4.0', W - 4.6, 47.6, 1.0, anchor='end')
        f.text('172 X 320', lit[0] - w + 1.2, 44.4, 0.85, anchor='start')
        f.text('BOARD ' + g['board'].split('-')[-1].split('.')[0], W - 4.6, 1.6, 0.85, anchor='end')
        f.text('POWER', d['LED1'][0] - 2.8, d['LED1'][1] - 0.45, 0.9, anchor='end')
        for i, k in enumerate(('LED7', 'LED6', 'LED5', 'LED4', 'LED3')):
            f.text(str(i + 1), d[k][0], d[k][1] - 3.4, 0.95)
    elif style == 'trace':          # tracks and vias of the board: one bundle from the D-pad over the display to the keys
        for k in range(8):
            q = k * 0.95
            top, x0, x1 = 52.0 - q, 7.2 + q, 75.4 - q
            left = [(x0, 31.5 if k % 2 else 33.4), (x0, 43.2 - q * 0.41), (x0 + (top - 43.2 + q * 0.41), top)]
            right = [(x1 - 9.6 + q * 0.59, top), (x1, top - 9.6 + q * 0.59), (x1, 27.0 if k % 2 else 28.9)]
            col, sw = ('#020202', 0.45) if k == 2 else ('#010101', 0.28)
            n = left + right
            body.append(f'<path fill="none" stroke="{col}" stroke-width="{sw}" stroke-linejoin="round" d="{line(n)}"/>')
            for x, y in (n[0], n[-1]):
                body.append(f'<circle cx="{X(x):.2f}" cy="{Y(y):.2f}" r=".36" fill="none" stroke="{col}" stroke-width=".28"/>')
        brand(f, D[0] - 11.4, 2.2, 1.5, anchor='start')
    elif style == 'split':          # second colour below a 45 degree line that continues the chamfer
        body.append(f'<path fill="#040404" d="{line([(49.0, -8), (118, 61), (118, -8)])}Z"/>')
        body.append(f'<path fill="none" stroke="#020202" stroke-width=".9" d="{line([(46.4, -8), (115.4, 61)])}"/>')
        brand(f, D[0] - 11.4, 37.0, 2.4, anchor='start')
    if body:
        f.items.insert(0, mask + '<g mask="url(#k)">' + ''.join(body) + '</g>')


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
        dark = style in PLATED
        # words under the round keys; SELECT and START are spread so that the two words stay apart
        t = Art(W + 2 * o, H + 2 * o, -o, -o) if dark else f
        ink = '#030303' if dark else '#010101'
        if style in PRINTED:
            pattern(style, f, g)
        yk = 1.52 if style == 'panel' else 1.05
        t.text('SELECT', ssx - 0.75, yk, 1.05, col=ink, anchor='end')
        t.text('START', ssx + 0.75, yk, 1.05, col=ink, anchor='start')
        if style == 'panel':
            w = brand(f, dx + 0.6, 37.6, 2.7)
            f.text('PERSONAL AGENT TERMINAL', dx + 0.6 - w / 2, 35.4, 0.84, anchor='start')
            f.slashes(W - 9.6, 2.0, 2.3, 1.0)
            for keys, o_ in g['outlines'].items():         # printed fields, bounded by the grooves of the body
                n = out['field-' + keys] = Art(W + 2 * o, H + 2 * o, -o, -o)
                hole = ''.join(ring(n, q) for q in o_['holes'])
                n.raw('<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><path fill="#fff" d="M0 0H200V200H0Z"/><path fill="#000" d="' + hole + '"/></mask>')
                n.raw('<path fill="#040404" mask="url(#m)" d="' + ''.join(ring(n, q) for q in o_['areas']) + '"/>')
        if style == 'cockpit':
            brand(t, 14.6, 40.6, 2.45, col='#030303', accent='#d8463b')
            t.text('PERSONAL AGENT TERMINAL', 14.6, 38.4, 0.73, col='#030303')
            t.slashes(71.4, 29.6, 3.0, 1.3, col='#d8463b')
        if style == 'full':
            brand(t, 17.0, 47.2, 1.9, col='#030303', accent='#030303', anchor='start')
            t.text('A', ax + 0.4, ay - 8.4, 1.6, col='#030303')
            t.text('B', bx + 2.4, by - 8.0, 1.6, col='#030303')
        if dark:
            out['plate-' + style] = t
        out['front-' + style] = f

        # display glass: black print on the back, open over the lit area of the display
        for notch in NOTCH if same(style, 'lens') == style else ():
            loops = outline(os.path.join(folder, 'stl', f'lens@{style}-{notch}.stl'), P['front_out'] - 0.1) if dark else [contour(*g['glasses'][notch])]
            lo, hi = np.min([p.min(0) for p in loops], 0), np.max([p.max(0) for p in loops], 0)
            n = Art(hi[0] - lo[0], hi[1] - lo[1], lo[0], lo[1])
            loops.append(contour(*g['openings'][notch]))
            if dark:        # windows over the light pipes
                loops += [np.array([(x - .95, y - .95), (x + .95, y - .95), (x + .95, y + .95), (x - .95, y + .95)]) for x, y in (d[k] for k in ('LED1', 'LED3', 'LED4', 'LED5', 'LED6', 'LED7'))]
            n.raw(f'<path fill="#0a0a0c" fill-rule="evenodd" d="{"".join(ring(n, p) for p in loops)}"/>')
            out[f'lens-{style}-{notch}'] = n

    # letters A and B: farther out when the raised island of the AGB caps is present
    for keys, (a1, a2, b1, b2) in {'sp': (0.6, -10.2, 2.6, -9.0), 'slim': (0.6, -10.2, 2.6, -9.0), 'agb': (1.8, -11.7, 6.2, -9.1)}.items():
        t = out['ab-' + keys] = Art(W + 2 * o, H + 2 * o, -o, -o)
        t.text('A', ax + a1, ay + a2, 1.8)
        t.text('B', bx + b1, by + b2, 1.8)

    b = Art(W + 2 * o, H + 2 * o, -o, -o)       # drawn as seen from behind: x' = W - x
    bx0 = 9.5
    w = brand(b, bx0, 41.4, 3.5, anchor='start')
    b.slashes(bx0 + w + 1.2, 41.4, 2.6, 0.75)
    b.text('PERSONAL AGENT TERMINAL', bx0 - 0.4, 38.6, 1.2, anchor='start')
    out['back'] = b

    nx, ny = W - P['coil_c'][0], P['coil_c'][1] + 1.0       # NFC reading area
    X, Y = nx - b.x0, b.h - (ny - b.y0)
    arcs = ''.join(f'<path d="M{X - 1.6 + k * 1.5:.2f} {Y - (1.5 + k * .95):.2f}a{2.4 + k * 1.5:.2f} {2.4 + k * 1.5:.2f} 0 0 1 0 {2 * (1.5 + k * .95):.2f}"/>' for k in range(3))
    b.raw(f'<g fill="none" stroke="#010101" stroke-width=".55" stroke-linecap="round">{arcs}</g><circle cx="{X - 2.9:.2f}" cy="{Y:.2f}" r=".75" fill="#010101"/>')
    b.text('YAKA V4.0', bx0, 5.6, 1.05, anchor='start')
    b.text('CASE E4   ' + g['board'].split('-')[-1].split('.')[0], bx0 - 0.3, 3.8, 1.05, anchor='start')
    lx, ly = W - d['LED2'][0] - b.x0, b.h - (d['LED2'][1] - b.y0)       # charge light: unprinted flash over the thin window
    b.raw(f'<path fill="#fffaf0" d="M{lx + .35:.2f} {ly - 1.3:.2f}l-1.05 1.5h.75l-.4 1.1 1.05 -1.5h-.75z"/>')
    # light symbol: the line that is engraved free of paint
    for name, sy in g['symbols'].items():
        c = Art(W + 2 * o, H + 2 * o, -o, -o)
        lines = ''.join('<path d="M' + 'L'.join(f'{W - x - c.x0:.3f} {c.h - (y - c.y0):.3f}' for x, y in run) + '"/>' for run in sy['visible'])
        c.raw(f'<g fill="none" stroke="#fff" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round">{lines}</g>')
        if name == 'smile':             # eyes of the smiley, lit through small windows beside the line
            for ex in (21.6, 28.8):
                c.raw(f'<circle cx="{W - ex - c.x0:.2f}" cy="{c.h - (18.6 - c.y0):.2f}" r=".95" fill="#fff"/>')
        out['glow-' + name] = c

    # left side with the power switch, seen from the left: x' = H - y, y' = z
    s = Art(24, 10, H - d['switch_y'] - 12, -7.0)
    zc = g['slider_z']
    s.text('OFF', H - d['switch_y'] - 6.6, zc - 0.55, 1.15, anchor='end')
    s.text('ON', H - d['switch_y'] + 6.6, zc - 0.55, 1.15, anchor='start')
    out['side'] = s
    return out


INK = {'#010101': '#67646a', '#020202': '#a92b5c', '#030303': '#e9e7e2', '#040404': '#bdb8b4'}      # colours of the default scheme


def print_files(g, arts, folder):
    """Files for UV printing at 1:1 in millimetres. The magenta outline marks the edge of the part and is not printed.
    The rear is printed in the body colour with the light symbol and the charge mark left open."""
    d, P = g['data'], g['params']
    W, H = d['size']
    (cax, cay), (cbx, cby) = d['chamfer']
    base = [(0, 0), (W, 0), (W, H), (cbx, cby), (cax, cay)]
    os.makedirs(folder, exist_ok=True)

    def save(name, a, items, dd, mirror=False):
        rr = [P['corner_r'] + dd] * 3 + [P['chamfer_r'] + dd] * 2 if mirror else [P['corner_out']] * 3 + [P['chamfer_out']] * 2
        q = contour(offset(base, dd), rr)
        if mirror:
            q = np.array([(W - x, y) for x, y in q])
        edge = f'<path id="position" fill="none" stroke="#ff00ff" stroke-width=".1" d="{ring(a, q)}"/>'
        body = ''.join(items(ring(a, q)) if callable(items) else items)
        for k, c in INK.items():
            body = body.replace(k, c)
        open(os.path.join(folder, name + '.svg'), 'w', encoding='utf-8').write(
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{a.w:.3f}mm" height="{a.h:.3f}mm" viewBox="0 0 {a.w:.3f} {a.h:.3f}"><g id="print">{body}</g>{edge}</svg>')
    o = P['gap'] + P['wall']
    for style in STYLES:
        if style in PLATED:
            continue
        for keys in KEYS:
            f = arts['front-' + style]
            save(f'uv-front-{style}-{keys}', f, (arts['field-' + keys].items if style == 'panel' else []) + f.items + arts['ab-' + keys].items, o)
    b = arts['back']
    for name in g['symbols']:
        glow = ''.join(arts['glow-' + name].items).replace('#fff', '#000')
        save(f'uv-rear-{name}', b, lambda q, glow=glow: [
            f'<mask id="s" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><path fill="#fff" d="{q}"/>{glow}{b.items[-1].replace("#fffaf0", "#000")}</mask>',
            f'<path fill="#e6ddcc" mask="url(#s)" d="{q}"/>'] + b.items[:-1], P['plate_d'] - P['plate_gap'], True)
    s = arts['side']
    open(os.path.join(folder, 'uv-side.svg'), 'w', encoding='utf-8').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{s.w:.3f}mm" height="{s.h:.3f}mm" viewBox="0 0 {s.w:.3f} {s.h:.3f}">{"".join(s.items).replace("#010101", INK["#010101"])}</svg>')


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
    drawings = artwork(g, a.dir)
    print_files(g, drawings, os.path.join(a.dir, 'print'))
    for k, s in drawings.items():
        open(os.path.join(a.out, f'{a.id}-{k}.svg'), 'w', encoding='utf-8').write(s.svg())
        arts[k] = {'w': round(s.w, 3), 'h': round(s.h, 3), 'x0': round(s.x0, 3), 'y0': round(s.y0, 3)}
    dens = {'front': 1.10, 'rear': 1.20, 'bezel': 1.10, 'dpad': 1.05, 'cap-a': 1.05, 'cap-b': 1.05, 'slider': 1.05, 'lens': 1.18}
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
    json.dump({'id': a.id, 'board': g['board'], 'params': g['params'], 'data': g['data'], 'varies': VARIES, 'styles': STYLES, 'keysets': KEYS, 'notches': NOTCH, 'same': {p: {k: same(k, p) for k in STYLES if same(k, p) != k} for p in VARIES if 'style' in VARIES[p]}, 'plated': PLATED, 'printed': PRINTED, 'parts': parts, 'solids': solids,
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
