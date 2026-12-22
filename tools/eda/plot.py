"""SVG rendering of a placement (geom.Board plus positions), for review and for the site viewer.

Each component is emitted as <g class="c top|bottom" data-des=... data-fp=... data-x=... data-y=...
data-rot=...> so that a page can attach hover and search behaviour. Units are millimetres; the
SVG Y axis is flipped so that the board reads as seen from the front.

Usage: python3 plot.py <file.epro2> <out.svg> [--plan plan.json] [--zones zones.json] [--axis X]
       [--view front|back] [--title TEXT] [--highlight DES,DES]
"""
import argparse
import html
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geom  # noqa: E402
from geom import TOP, BOTTOM, MULTI  # noqa: E402

COLOURS = {
    'bg': '#0b0d10', 'board': '#12261c', 'edge': '#8fa39a',
    'top_pad': '#e8b04a', 'top_body': '#e8b04a', 'bot_pad': '#4f8fe8', 'bot_body': '#4f8fe8',
    'keep': '#e5484d', 'zone': '#9b8afb', 'axis': '#ffffff', 'text': '#e6e8eb', 'muted': '#8b9096',
}


def d_poly(poly, H, mirror_w=None):
    pts = []
    for x, y in poly:
        X = (mirror_w - x) if mirror_w is not None else x
        pts.append(f'{X:.3f},{H - y:.3f}')
    return 'M' + ' L'.join(pts) + ' Z' if len(poly) >= 3 else ('M' + ' L'.join(pts) if pts else '')


def d_line(run, H, mirror_w=None):
    pts = [f'{((mirror_w - x) if mirror_w is not None else x):.3f},{H - y:.3f}' for x, y in run]
    return 'M' + ' L'.join(pts) if len(pts) >= 2 else ''


def marks_svg(board, lid, H, mw=None, col='#e9e9e2'):
    """Board-level silkscreen (texts, outlines, artwork) of one side. Texts on the back read from the back."""
    X = (lambda x: mw - x) if mw is not None else (lambda x: x)
    back, out = lid == 4, []
    for l, runs, filled in board.marks:
        if l == lid:
            out.append(f'<path d="{" ".join(d_poly(r, H, mw) for r in runs)}" fill="{col}" fill-rule="evenodd"/>' if filled else
                       f'<path d="{d_line(runs, H, mw)}" fill="none" stroke="{col}" stroke-width=".15"/>')
    for l, x, y, t, h, a in board.texts:
        if l == lid:
            n = a if back and mw is None else -a          # back text runs towards +Y at 90 degrees, as in the editor
            flip = ' scale(-1 1)' if back and mw is None else ''
            size = f'font-size="{h * 1.38:.2f}" textLength="{h * 0.64 * len(t):.2f}" lengthAdjust="spacingAndGlyphs"'
            out.append(f'<text transform="translate({X(x):.3f} {H - y:.3f}) rotate({n:g}){flip}" {size}>{html.escape(t)}</text>')
    return f'<g class="mark" fill="{col}" font-family="Archivo, Helvetica, Arial, sans-serif" font-weight="500">{"".join(out)}</g>'


def render(board, place=None, zones=(), out=None, title='', axis=None, view='front', highlight=(),
           labels=None, pad=4.0, scale=12, background=True):
    x0, y0, x1, y1 = board.bounds()
    W, H = x1, y1
    mw = W if view == 'back' else None
    place = place or {}
    near = TOP if view == 'front' else BOTTOM
    far = BOTTOM if view == 'front' else TOP
    groups = {near: [], far: []}
    keeps = []
    labels = labels or {}
    for des, comp in sorted(board.comps.items()):
        x, y, a, l = place.get(des, (comp.x, comp.y, comp.angle, comp.layer))
        g = comp.geometry(x, y, a, l)
        side = g['side']
        pads, th = [], []
        for num, lid, poly in g['pads']:
            (th if lid == MULTI else pads).append(d_poly(poly, H, mw))
        body = [d_poly(p, H, mw) for p in g['body']] if not comp.fp.has_region_body else []
        silk = [d_line(run, H, mw) for run in g['silk']]
        for lid, types, poly in g['keepouts']:
            if 'COMPONENT' in types:
                keeps.append((lid, d_poly(poly, H, mw)))
        cls = 'top' if side == TOP else 'bottom'
        if des in highlight:
            cls += ' hl'
        attrs = (f'class="c {cls}" data-des="{html.escape(des)}" data-fp="{html.escape(comp.fp.title)}" '
                 f'data-x="{x:.3f}" data-y="{y:.3f}" data-rot="{a % 360:g}" data-side="{"T" if side == TOP else "B"}"')
        parts = [f'<g {attrs}>']
        if body:
            parts.append(f'<path class="body" d="{" ".join(body)}"/>')
        if silk:
            parts.append(f'<path class="silk" d="{" ".join(s for s in silk if s)}"/>')
        if pads:
            parts.append(f'<path class="pad" d="{" ".join(pads)}"/>')
        if th:
            parts.append(f'<path class="th" d="{" ".join(th)}"/>')
        parts.append('</g>')
        groups[side].append(''.join(parts))
    out_svg = []
    vb = f'{-pad} {-pad - 6} {W + 2 * pad} {H + 2 * pad + 6}'
    out_svg.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{(W + 2 * pad) * scale:.0f}" '
                   f'height="{(H + 2 * pad + 6) * scale:.0f}" font-family="Archivo, Helvetica, Arial, sans-serif">')
    c = COLOURS
    out_svg.append('<style>'
                   f'.c .body{{fill-opacity:.16;stroke-width:.08}} .c .silk{{fill:none;stroke-width:.07;opacity:.55}}'
                   f'.c .th{{fill:#c9ced4}} .c.top .body{{fill:{c["top_body"]};stroke:{c["top_body"]}}} .c.top .pad{{fill:{c["top_pad"]}}}'
                   f'.c.top .silk{{stroke:{c["top_body"]}}} .c.bottom .body{{fill:{c["bot_body"]};stroke:{c["bot_body"]}}}'
                   f'.c.bottom .pad{{fill:{c["bot_pad"]}}} .c.bottom .silk{{stroke:{c["bot_body"]}}}'
                   '.far{opacity:.38} .c.hl .body{fill-opacity:.5;stroke:#fff;stroke-width:.15}'
                   f'.keep{{fill:{c["keep"]};fill-opacity:.07;stroke:{c["keep"]};stroke-width:.1;stroke-dasharray:.5 .35}}'
                   f'.zone{{fill:{c["zone"]};fill-opacity:.08;stroke:{c["zone"]};stroke-width:.1;stroke-dasharray:1 .5}}'
                   f'.lbl{{fill:{c["text"]};font-size:1.25px;font-weight:600}} .zl{{fill:{c["zone"]};font-size:1.1px}}'
                   '</style>')
    if background:
        out_svg.append(f'<rect x="{-pad}" y="{-pad - 6}" width="{W + 2 * pad}" height="{H + 2 * pad + 6}" fill="{c["bg"]}"/>')
    outline = ' '.join(d_poly(run, H, mw) for run in board.outline)
    out_svg.append(f'<path id="board" d="{outline}" fill="{c["board"]}" stroke="{c["edge"]}" stroke-width="0.18"/>')
    def copper(lid, col):
        out = ''
        fill = ' '.join(d_poly(r, H, mw) for n, l, runs in board.pours if l == lid for r in runs)
        if fill:
            out += f'<path class="pour" d="{fill}" fill="{col}" fill-opacity=".1" fill-rule="evenodd"/>'
        runs = {}
        for n, l, pts, w in board.tracks:
            if l == lid:
                runs.setdefault(round(w, 3), []).append(d_line(pts, H, mw))
        body = ''.join(f'<path d="{" ".join(v)}" stroke-width="{w}"/>' for w, v in sorted(runs.items()))
        tears = ' '.join(d_poly(r, H, mw) for n, l, rs in board.tears if l == lid for r in rs)
        if body:
            out += f'<g class="trk" fill="none" stroke="{col}" stroke-linecap="round" stroke-linejoin="round">{body}<path d="{tears}" fill="{col}" stroke="none"/></g>'
        return out
    if board.tracks:
        out_svg.append(f'<g id="copper-far" opacity=".3">{copper(far, c["bot_pad"] if far == BOTTOM else c["top_pad"])}</g>')
    out_svg.append(f'<g id="far" class="far">{"".join(groups[far])}</g>')
    if board.tracks:
        X = (lambda x: mw - x) if mw is not None else (lambda x: x)
        ring = ''.join(f'<circle cx="{X(x):.3f}" cy="{H - y:.3f}" r="{(d + h) / 4:.3f}" stroke-width="{(d - h) / 2:.3f}"/>' for n, x, y, d, h in board.vias)
        out_svg.append(f'<g id="copper-near" opacity=".8">{copper(near, c["top_pad"] if near == TOP else c["bot_pad"])}</g>'
                       f'<g id="vias" fill="{c["bg"]}" stroke="#c9ced4" opacity=".85">{ring}</g>')
    out_svg.append('<g id="zones">')
    for z in zones:
        if True:
            cls = 'zone' if z['side'] == near else 'zone far'
            out_svg.append(f'<path class="{cls}" d="{d_poly(z["poly"], H, mw)}"/>')
            zx = min(p[0] for p in z['poly']) + 0.8
            zy = max(p[1] for p in z['poly'])
            X = (mw - zx) if mw is not None else zx
            anchor = 'end' if mw is not None else 'start'
            out_svg.append(f'<text class="zl" x="{X:.2f}" y="{H - zy + 1.5:.2f}" text-anchor="{anchor}">'
                           f'{html.escape(z.get("label") or z["name"])}</text>')
    out_svg.append('</g>')
    near_keeps = [d for lid, d in keeps if lid in (near, MULTI)]
    out_svg.append(f'<path id="keepouts" class="keep" d="{" ".join(near_keeps)}"/>')
    out_svg.append(f'<g id="near">{"".join(groups[near])}</g>')
    out_svg.append(marks_svg(board, 3 if near == TOP else 4, H, mw))
    if axis is not None:
        X = (mw - axis) if mw is not None else axis
        out_svg.append(f'<g id="axis"><line x1="{X}" y1="-2.5" x2="{X}" y2="{H + 2.5}" stroke="{c["axis"]}" stroke-width="0.12" stroke-dasharray="1 .6"/>'
                       f'<text x="{X + 0.6}" y="-1.0" fill="{c["axis"]}" font-size="1.3">X = {axis:.3f}</text></g>')
    out_svg.append('<g id="labels">')
    for des, text in labels.items():
        if des not in board.comps:
            continue
        comp = board.comps[des]
        x, y, a, l = place.get(des, (comp.x, comp.y, comp.angle, comp.layer))
        g = comp.geometry(x, y, a, l)
        pts = [p for poly in g['body'] for p in poly] or g['hull']
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        X = (mw - cx) if mw is not None else cx
        out_svg.append(f'<text class="lbl" x="{X:.2f}" y="{H - cy:.2f}" text-anchor="middle">{html.escape(text)}</text>')
    out_svg.append('</g>')
    if title:
        out_svg.append(f'<text x="0" y="{-pad - 2.2}" fill="{c["text"]}" font-size="2.0" font-weight="700">{html.escape(title)}</text>')
    out_svg.append('</svg>')
    s = '\n'.join(out_svg)
    if out:
        with open(out, 'w', encoding='utf-8') as f:
            f.write(s)
    return s


def load_plan(path):
    items = json.load(open(path, encoding='utf-8'))
    return {i['des']: (i['x'], i['y'], i['rot'], i['layer']) for i in items}


if __name__ == '__main__':
    import layout
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('out')
    ap.add_argument('--plan')
    ap.add_argument('--zones')
    ap.add_argument('--axis', type=float)
    ap.add_argument('--view', default='front', choices=['front', 'back'])
    ap.add_argument('--title', default='')
    ap.add_argument('--highlight', default='')
    a = ap.parse_args()
    b = geom.Board(a.src)
    render(b, load_plan(a.plan) if a.plan else None, layout.load_zones(a.zones) if a.zones else (), a.out,
           a.title, a.axis, a.view, set(filter(None, a.highlight.split(','))))
