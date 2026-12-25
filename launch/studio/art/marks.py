"""Draw the conformity marks on the back of the case for renders and for the model of the landing page.

The marks belong to certified units made by the company. They are therefore a drawing of their own and are not part of
the print files of the open case (enclosure/E4): a board or case built from the published files does not carry them.

Shapes: the FCC mark and the CCC mark are drawn after their published geometry, RoHS is plain lettering in Inter Black.
No number is drawn: FCC ID, CCC factory code and the like are added when the owner names them.

Writes  marks.svg        the three marks alone, in the frame of the back drawing (seen from behind, millimetres)
        back-launch.svg  the back of the launch renders: wordmark, line, NFC mark, charge mark and the three marks

Usage: python3 marks.py [out folder, default: this folder]
"""
import os
import re
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = os.path.dirname(os.path.abspath(__file__))
BACK = os.path.join(HERE, '..', '..', '..', 'enclosure', 'E4', 'web', 'e4-back.svg')
INK = '#010101'                 # stands for the ink colour of the scheme, as in all drawings of the case
LEFT, BOTTOM, HEIGHT, GAP = 11.15, 52.0, 4.4, 2.92        # millimetres: as wide as the line under the wordmark, on the line of the lower screws
CAP = 2.05                      # capital height of the lettering


def fcc(x, y, h):
    """Box of the mark in its own units: 11.78 .. 489.9 by 10.78 .. 405.22."""
    k = h / 394.44
    return (f'<g transform="translate({x:.4f} {y:.4f}) scale({k:.6f}) translate(-11.78 -10.78)">'
            f'<path fill="none" stroke="{INK}" stroke-width="40" d="M403.762 263.297a92.5 92.5 0 1 1-1.029-107.241m70.528 155.687a177.218 177.218 0 1 1-1.973-205.46"/>'
            f'<path fill="{INK}" d="M134 190H51.78V57.47h97.51l30-40H11.78V400l40-26.7V230H134Z"/></g>'), 478.1 * k


def ccc(x, y, h):
    """An ellipse of 230 x 180 with a line of 7, three letters C with a line of 16."""
    k = h / 187
    c = 'a41 43.5 0 0 0 0 87'
    return (f'<g transform="translate({x:.4f} {y:.4f}) scale({k:.6f}) translate(-1.5 -6.5)">'
            f'<path fill="none" stroke="{INK}" stroke-width="7" d="M5 100a115 90 0 1 0 230 0a115 90 0 1 0 -230 0z"/>'
            f'<path fill="none" stroke="{INK}" stroke-width="16" d="M100 56{c}M138 56{c}M176 56{c}"/></g>'), 237 * k


def lettering(s, x, base, cap):
    f = instantiateVariableFont(TTFont(os.path.join(HERE, '..', 'ui', 'fonts', 'Inter.ttf')), {'wght': 900, 'opsz': 14}, inplace=True)
    gs, cm, k = f.getGlyphSet(), f.getBestCmap(), cap / f['OS/2'].sCapHeight
    d, px = '', x
    for i, ch in enumerate(s):
        g = gs[cm[ord(ch)]]
        if i == 0:              # the first stem stands on the edge
            px -= f['hmtx'][cm[ord(ch)]][1] * k
        pen = SVGPathPen(gs, ntos=lambda q: f'{q:.3f}'.rstrip('0').rstrip('.'))
        g.draw(TransformPen(pen, (k, 0, 0, -k, px, base)))
        d += pen.getCommands()
        px += g.width * k
    return f'<path fill="{INK}" d="{d}"/>', px - x


def marks():
    top, x, out = BOTTOM - HEIGHT, LEFT, []
    for draw in (fcc, ccc):
        s, w = draw(x, top, HEIGHT)
        out.append(s)
        x += w + GAP
    s, w = lettering('RoHS', x, top + HEIGHT / 2 + CAP / 2, CAP)
    out.append(s)
    return ''.join(out), x + w


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else HERE
    os.makedirs(out, exist_ok=True)
    back = open(BACK, encoding='utf-8').read()
    head = re.match(r'<svg[^>]*>', back).group(0)
    body = back[len(head):back.rindex('</svg>')]
    # the two lines at the lower left name the drawing, not the product: the launch renders carry the marks in their place
    parts = re.findall(r'<g .*?</g>|<(?:path|circle)[^>]*/>', body)
    first = lambda p: re.search(r' d="M([\d.]+)[ ,]([\d.]+)', p)  # noqa: E731
    keep = [p for p in parts if not (p.startswith('<path') and first(p) and float(first(p).group(1)) < 25 and float(first(p).group(2)) > 47)]
    assert len(parts) - len(keep) == 2, (len(parts), len(keep))
    m, end = marks()
    for name, inner in (('marks', m), ('back-launch', ''.join(keep) + m)):
        open(os.path.join(out, name + '.svg'), 'w', encoding='utf-8').write(head + inner + '</svg>\n')
    print(f'marks: x {LEFT:.2f} .. {end:.2f} mm, y {BOTTOM - HEIGHT:.2f} .. {BOTTOM:.2f} mm')


if __name__ == '__main__':
    main()
