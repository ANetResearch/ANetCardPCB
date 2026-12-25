"""Write the texture jobs for the 3D scenes from the case artwork of the enclosure (tools/case/web.py).

Every colour scheme gets its own set of PNG files; the drawings themselves stay the ones that are sent to the UV
printer. Two are different, because they name a drawing and a board instead of the product: the back comes from
back-launch.svg beside this file (marks.py), with the conformity marks of the certified product in place of its two lines,
and the front of the look Gauge is written into <out folder> with “PERSONAL AGENT TERMINAL” in their place (gauge_front).

Usage: python3 make_art.py <out folder> [px per mm]
Then:  node raster.mjs <out folder>/jobs.json
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))

CASE = 'E4'
WEB = os.path.join(REPO, 'enclosure', CASE, 'web')
# scheme -> (style, colours) as in site/static/enclosure.js
SCHEMES = {
    'warm': ('classic', dict(inlay='#bdb8b4', front='#e6ddcc', rear='#e6ddcc', bezel='#85838a', dpad='#34333b', ab='#97285a', ss='#8c8b90', ink='#67646a', accent='#a92b5c')),
    'mist': ('ribs', dict(inlay='#8f8a91', front='#b7b0b5', rear='#b7b0b5', bezel='#7b7980', dpad='#34333b', ab='#97285a', ss='#8c8b90', ink='#5d5a62', accent='#97285a')),
    'indigo': ('dots', dict(inlay='#6f67b3', front='#51489a', rear='#51489a', bezel='#2f2c4a', dpad='#a9a6bd', ab='#a9a6bd', ss='#a9a6bd', ink='#d5d2ea', accent='#ffffff')),
    'lemon': ('pebble', dict(inlay='#d99a00', front='#f2b90f', rear='#f2b90f', bezel='#f2b90f', dpad='#2a2a2c', ab='#2a2a2c', ss='#f2b90f', ink='#3a3320', accent='#3a3320')),
    'sage': ('split', dict(inlay='#73836f', front='#a9b5a0', rear='#a9b5a0', bezel='#5d6a5b', dpad='#33382f', ab='#d9622b', ss='#8a957f', ink='#434b40', accent='#d9622b')),
    'sand': ('stripe', dict(inlay='#b08a63', front='#d8c4a6', rear='#d8c4a6', bezel='#6b5a49', dpad='#3b332c', ab='#d9562b', ss='#8b7a66', ink='#5b4c3e', accent='#d9562b')),
    'anet': ('trace', dict(inlay='#34363b', front='#1d1e21', rear='#1d1e21', bezel='#35363b', dpad='#2b2c30', ab='#e02c20', ss='#55565c', ink='#c9cbd0', accent='#ee3a2d')),
    'gauge': ('gauge', dict(inlay='#bdb8b4', front='#e6ddcc', rear='#e6ddcc', bezel='#85838a', dpad='#34333b', ab='#d9562b', ss='#8c8b90', ink='#55525a', accent='#d9562b')),
    'panel': ('panel', dict(inlay='#bdb8b4', front='#e6ddcc', rear='#e6ddcc', bezel='#85838a', dpad='#34333b', ab='#97285a', ss='#8c8b90', ink='#67646a', accent='#a92b5c')),
}

LINE = re.compile(r'<path fill="#010101" d="M([\d.]+) ([\d.]+)[^"]*"/>')        # one line of lettering, set as outlines, and its first point


def right(path):
    """The right edge of a line of lettering (absolute M, L, H, V, Q)."""
    x = []
    for c, n in re.findall(r'([MLHQ])([^A-Za-z"]*)', path.split(' d="')[1]):
        n = [float(v) for v in re.findall(r'\d*\.?\d+', n)]
        x += n if c == 'H' else n[::2]
    return max(x)


def gauge_front(out):
    """The front of the look Gauge: the line at the upper right comes from the back drawing (capitals of 1.2 mm there, 1.0 mm here),
    the number of the board at the lower right is left out."""
    front, back = (open(os.path.join(WEB, n), encoding='utf-8').read() for n in ('e4-front-gauge.svg', 'e4-back.svg'))

    def one(text, here):
        m = [m for m in LINE.finditer(text) if here(float(m[1]), float(m[2]))]
        assert len(m) == 1, len(m)
        return m[0][0], float(m[0][2])
    drawing, base = one(front, lambda x, y: x > 70 and y < 9)
    board, _ = one(front, lambda x, y: x > 70 and y > 53)
    line, low = one(back, lambda x, y: x < 15 and 16 < y < 18)
    k = 1 / 1.2
    new = f'<g transform="translate({right(drawing) - k * right(line):.3f} {base - k * low:.3f}) scale({k:.5f})">{line}</g>'
    p = os.path.join(out, 'front-gauge-launch.svg')
    with open(p, 'w', encoding='utf-8') as f:
        f.write(front.replace(drawing, new).replace(board, ''))
    return p


def main():
    out = os.path.abspath(sys.argv[1])
    px = float(sys.argv[2]) if len(sys.argv) > 2 else 48
    os.makedirs(out, exist_ok=True)
    art = json.load(open(os.path.join(WEB, 'e4.json'), encoding='utf-8'))['art']
    jobs = []

    def job(src, name, key, cmap):
        jobs.append(dict(src=src, out=os.path.join(out, name + '.png'), w=round(art[key]['w'] * px), h=round(art[key]['h'] * px), map=cmap))
    f = lambda k: os.path.join(WEB, f'e4-{k}.svg')  # noqa: E731
    for name, (style, c) in SCHEMES.items():
        cmap = {'#010101': c['ink'], '#020202': c['accent'], '#030303': '#e9e7e2', '#040404': c['inlay']}
        job(gauge_front(out) if style == 'gauge' else f('front-' + style), f'{name}-front', 'front-' + style, cmap)
        job(f('ab-sp'), f'{name}-letters', 'ab-sp', cmap)
        if style == 'panel':
            job(f('field-sp'), f'{name}-field', 'field-sp', cmap)
        job(os.path.join(HERE, 'back-launch.svg'), f'{name}-back', 'back', cmap)
        job(f('side'), f'{name}-side', 'side', cmap)
    lens = 'lens-classic-cut'
    job(f(lens), 'lens-classic-cut', lens, {})
    job(f('lens-pebble-cut'), 'lens-pebble-cut', 'lens-pebble-cut', {})
    for s in ('cross', 'smile', 'slash', 'frame'):
        job(f('glow-' + s), 'glow-' + s, 'glow-' + s, {})
    json.dump(jobs, open(os.path.join(out, 'jobs.json'), 'w'), indent=1)
    json.dump({k: dict(style=s, colors=c) for k, (s, c) in SCHEMES.items()}, open(os.path.join(out, 'schemes.json'), 'w'), indent=1)
    print(len(jobs), 'jobs', re.sub(r'\D.*', '', str(px)), 'px/mm')


main()
