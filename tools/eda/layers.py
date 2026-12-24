#!/usr/bin/env python3
"""One picture per copper layer and per silkscreen of a board, drawn from the design file: poured copper with its real
outline, tracks at their real width, teardrops, pads, vias and holes.

    python3 tools/eda/layers.py <file.epro2> <out folder> [--name yaka-r29]

Writes <name>-1-top.svg, -2-gnd.svg, -3-power.svg, -4-bottom.svg, -5-silk-top.svg and -6-silk-bottom.svg, 1 mm = 1 unit. Every
layer is seen from the front, as in a stack of films; only the silkscreen of the back is mirrored so that it can be read. The
colours are those of the board itself, black mask and gold. Poured copper is drawn darker than the tracks in it, although both
are one piece of metal, so that a reader can follow a track through an area.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import geom  # noqa: E402
import plot  # noqa: E402
from geom import BOTTOM, MULTI, TOP  # noqa: E402

GROUND, EDGE, POUR, TRACK, PAD, VIA, SILK = '#100f0d', '#5d5648', '#4a3b20', '#d6ae62', '#f0d9a4', '#f7ecd2', '#ece6d8'
COPPER = ((TOP, '1-top'), (15, '2-gnd'), (16, '3-power'), (BOTTOM, '4-bottom'))


def ring(x, y, r):
    return f'M{x - r:.3f},{y:.3f} a{r:.3f},{r:.3f} 0 1 0 {2 * r:.3f},0 a{r:.3f},{r:.3f} 0 1 0 {-2 * r:.3f},0 Z'


def frame(board, body, pad=1.0):
    x0, y0, x1, y1 = board.bounds()
    w, h = x1 - x0 + 2 * pad, y1 - y0 + 2 * pad
    edge = ' '.join(plot.d_line(r, y1) for r in board.outline)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0 - pad:.3f} {-pad:.3f} {w:.3f} {h:.3f}" width="{w * 40:.0f}" height="{h * 40:.0f}">'
            f'<rect x="{x0 - pad:.3f}" y="{-pad:.3f}" width="{w:.3f}" height="{h:.3f}" fill="{GROUND}"/>{body}'
            f'<path d="{edge}" fill="none" stroke="{EDGE}" stroke-width=".12"/></svg>')


def copper(board, layer):
    H = board.bounds()[3]
    out = []
    for net, lid, runs in board.pours:
        if lid == layer:
            out.append(f'<path data-net="{net}" d="{" ".join(plot.d_poly(r, H) for r in runs)}" fill="{POUR}" fill-rule="evenodd"/>')
    for net, lid, runs in board.tears:
        if lid == layer:
            out.append(f'<path d="{" ".join(plot.d_poly(r, H) for r in runs)}" fill="{TRACK}"/>')
    width = {}
    for net, lid, pts, w in board.tracks:
        if lid == layer:
            width.setdefault(round(w, 4), []).append(plot.d_line(pts, H))
    for w, ds in sorted(width.items(), reverse=True):
        out.append(f'<path d="{" ".join(ds)}" fill="none" stroke="{TRACK}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>')
    pads, through, holes = [], [], []
    for c in board.comps.values():
        g = c.geometry()
        for _, lid, poly in g['pads']:
            if lid == layer:
                pads.append(plot.d_poly(poly, H))
            elif lid == MULTI:
                through.append(plot.d_poly(poly, H))
        through += [plot.d_poly(p, H) for p in g['vias']]
        holes += [plot.d_poly(p, H) for p in g['holes'] + g['slots']]
    out.append(f'<path d="{" ".join(pads + through)}" fill="{PAD}"/>')
    out.append(f'<path d="{" ".join(ring(x, H - y, d / 2) for _, x, y, d, _ in board.vias)}" fill="{VIA}"/>')
    holes += [ring(x, H - y, k / 2) for _, x, y, _, k in board.vias]
    out.append(f'<path d="{" ".join(holes)}" fill="{GROUND}"/>')
    return frame(board, ''.join(out))


def silk(board, lid):
    x0, _, W, H = board.bounds()
    mw = W + x0 if lid == 4 else None
    side, out = (TOP if lid == 3 else BOTTOM), []
    for c in board.comps.values():
        g = c.geometry()
        if g['side'] == side:
            out.append(f'<path d="{" ".join(plot.d_poly(p, H, mw) for _, l, p in g["pads"] if l in (side, MULTI))}" fill="{POUR}"/>')
            out.append(f'<path d="{" ".join(plot.d_line(r, H, mw) for r in g["silk"])}" fill="none" stroke="{SILK}" stroke-width=".13"/>')
    svg = frame(board, ''.join(out) + plot.marks_svg(board, lid, H, mw, SILK))
    if mw is None:
        return svg
    edge = ' '.join(plot.d_line(r, H) for r in board.outline)                  # the back is mirrored, its outline too
    return svg.replace(edge, ' '.join(plot.d_line(r, H, mw) for r in board.outline))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('out')
    ap.add_argument('--name', default='board')
    a = ap.parse_args()
    b = geom.Board(a.src)
    os.makedirs(a.out, exist_ok=True)
    todo = [(n, copper(b, layer)) for layer, n in COPPER] + [('5-silk-top', silk(b, 3)), ('6-silk-bottom', silk(b, 4))]
    for n, svg in todo:
        with open(os.path.join(a.out, f'{a.name}-{n}.svg'), 'w', encoding='utf-8') as f:
            f.write(svg)
    for layer, n in COPPER:
        print(n, sum(t[1] == layer for t in b.tracks), 'track pieces,', sum(p[1] == layer for p in b.pours), 'poured areas')


if __name__ == '__main__':
    main()
