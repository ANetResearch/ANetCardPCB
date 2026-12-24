"""Life cards: the 24 scenes as true pixels.

    python3 scenes.py <raw folder> <out folder> [name,name] [--look]
    (raw = drawings of studio/ai/prompts/cards.json and cards-fix.json, in one folder)

Every drawing is cut to the proportions of the scene window (204 x 128, nearly those of the card itself). ONE palette is
shared by all scenes: k-means in OKLab around fixed anchors, the colours of the product (cream, shell grey, wine, ink,
gold) and a few night tones, so that every scene sits on the card in the same light. The drawing is snapped to that
palette at full size, then every cell becomes one pixel: the commonest colour of the cell, unless a clearly darker colour
covers a quarter of it (outlines and windows survive the reduction). In the DETAIL boxes (handwriting, faces) a darker
colour wins already at a tenth of the cell, so that thin strokes stay. Stray single pixels are removed, except dark dots
on a lighter ground (eyes, mouths, buttons). Then the fixes by hand in FIX are painted (rectangles in scene coordinates,
snapped to the palette). Writes <name>.png (indexed) and palette.json; with --look also a 4x preview per scene into
<out>/look/.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../studio/pixel'))
import pixelate as px  # noqa: E402

W, H = 204, 128
ANCHORS = ['#E9E2D3', '#F6F0E4', '#CFC7B8', '#8E2643', '#1C1B1F', '#C8A15A', '#2F3A55', '#3C465F', '#F2B96A', '#FBD46C']
K = 44
NAMES = ['bike', 'braise', 'backseat', 'tooth', 'summer-night', 'moving', 'noodles', 'cardigan', 'letter', 'addressbook', 'train', 'dishes',
         'dog', 'tape', 'handwriting', 'candles', 'paypacket', 'tuesday', 'race', 'snow', 'allotment', 'seawall', 'computer', 'leaving']
CROP = {}            # name: share of the cut-off height taken from the top (0 = keep top, 1 = keep bottom); default 0.5
SOURCE = {'bike': 'bike-far-b'}   # scenes drawn again (cards-fix.json): name -> file name of the raw drawing


def hexrgb(h):
    return [int(h[i:i + 2], 16) for i in (1, 3, 5)]


def cut(im, name):
    w, h = im.size
    ch = round(w * H / W)
    t = round((h - ch) * CROP.get(name, .5))
    return im.crop((0, t, w, t + ch))


def palette(pix, k, anchors, seed=7):
    """k-means in OKLab; the anchors are fixed centres, the others move."""
    g = np.random.default_rng(seed)
    u, n = np.unique(pix.reshape(-1, 3) // 3 * 3 + 1, axis=0, return_counts=True)
    L, w = px.oklab(u), np.sqrt(n)
    A = px.oklab(np.array(anchors, float))
    c = A.copy()
    while len(c) < k:                                       # k-means++ for the free centres
        d = ((L[:, None] - c[None]) ** 2).sum(2).min(1) * w
        c = np.vstack([c, L[g.choice(len(L), p=d / d.sum())]])
    na = len(A)
    for _ in range(40):
        i = ((L[:, None] - c[None]) ** 2).sum(2).argmin(1)
        for j in range(na, k):
            if (i == j).any():
                c[j] = np.average(L[i == j], axis=0, weights=w[i == j])
    i = ((L[:, None] - c[None]) ** 2).sum(2).argmin(1)
    rgb = [np.array(anchors[j], float) if j < na else np.average(u[i == j], axis=0, weights=w[i == j]) for j in range(k) if j < na or (i == j).any()]
    return np.unique(np.round(rgb).astype(np.uint8), axis=0)


# Boxes where thin dark detail matters: (x0, y0, x1, y1, share, step) in scene pixels.
DETAIL = {
    'addressbook': [(62, 53, 139, 92, .10, .12)],                       # the entries on both pages
    'handwriting': [(94, 55, 124, 92, .10, .12)],                       # the lines of the birthday card
}

# Hand fixes, in scene pixels, painted after the reduction. A rectangle (x, y, w, h, '#rrggbb'), snapped to the nearest
# colour of the palette, or a recolouring ('map', x0, y0, x1, y1, {'#from': '#to'}) inside a box. Eyes and mouths where the
# reduction lost them (looked at 4x against the raw drawing), details that the line of a card needs.
DARK, MOUTH, CREAM, SCREEN, LEAD = '#2e2528', '#4d2928', '#f1eadb', '#5f73a8', '#564c4f'
DOOR = {'#37322f': '#564c4f', '#463d38': '#564c4f', '#2e2528': '#463d38', '#564c4f': '#746e70', '#4b4e38': '#5c5f41', '#585b6d': '#746e70'}
FIX = {
    'bike': [(151, 68, 1, 1, DARK), (153, 68, 1, 1, DARK), (152, 71, 1, 1, MOUTH)],          # the girl looks back
    'dog': [(54, 52, 2, 2, DARK), (48, 53, 1, 1, DARK), (50, 57, 3, 1, DARK), (51, 58, 2, 2, '#be7955'),   # nose, eye, mouth, tongue
            (63, 59, 1, 1, DARK), (65, 59, 1, 1, DARK), (64, 61, 2, 1, MOUTH),             # the boy laughs
            (83, 59, 1, 1, DARK), (85, 59, 1, 1, DARK), (84, 61, 2, 1, MOUTH),             # the girl laughs
            (109, 56, 1, 1, DARK), (110, 59, 1, 1, MOUTH), (122, 58, 1, 1, DARK), (123, 60, 1, 1, MOUTH)],   # father, mother
    'paypacket': [(98, 46, 1, 1, DARK), (98, 48, 1, 1, MOUTH)],
    'race': [(26, 43, 4, 1, DARK), (28, 46, 2, 1, MOUTH),                                  # the father in his glasses, laughing
             (66, 44, 1, 1, DARK), (67, 46, 1, 1, MOUTH), (106, 41, 1, 1, DARK), (107, 44, 1, 1, MOUTH),
             (157, 42, 1, 1, DARK), (158, 44, 1, 1, MOUTH)],
    # the stairwell behind the girl one step lighter, so that she reads; pencil marks of heights on the door frame
    'moving': [('map', 157, 47, 183, 99, DOOR, (174, 63, 183, 99)), ('map', 174, 63, 183, 99, {'#564c4f': '#746e70', '#4b4e38': '#5c5f41'}, None)]
              + [('map', 175, 84, 182, 97, {'#746e70': '#67749a', '#585b6d': '#3c465f'}, None), (180, 69, 1, 1, DARK)]   # her jeans, her eye
              + [(184, y, 2, 1, LEAD) for y in (62, 66, 69, 72, 75)],
    'train': [(98, 35, 1, 1, DARK)],
    'computer': [(151, 59, 18, 16, SCREEN)] + [(x0, y, x1 - x0 + 1, 1, CREAM) for y, runs in (     # lines of a BASIC program, then HELLO HELLO ...
        (60, ((152, 153), (155, 160), (162, 166))), (62, ((152, 153), (155, 158), (160, 161))), (64, ((152, 154),)),
        (66, ((152, 156), (158, 162), (164, 167))), (68, ((152, 156), (158, 162), (164, 167))), (70, ((152, 156), (158, 162), (164, 167))),
        (72, ((152, 156), (158, 159)))) for x0, x1 in runs] + [(161, 72, 2, 2, CREAM)],
}


def lut(pal):
    """Nearest palette colour (OKLab) for every RGB value on a 6-bit grid."""
    g = np.arange(2, 256, 4)
    rgb = np.stack(np.meshgrid(g, g, g, indexing='ij'), -1).reshape(-1, 3).astype(float)
    P, L = px.oklab(pal.astype(float)), px.oklab(rgb)
    return np.concatenate([((q[:, None] - P[None]) ** 2).sum(2).argmin(1) for q in np.array_split(L, 16)]).astype(np.uint8)


def reduce(im, name, pal, table, share=.25, step=.24):
    """One pixel per cell: the commonest palette colour, or a darker colour that covers `share` of the cell (in a DETAIL
    box the share and step of the box)."""
    im = cut(im, name)
    im = im.resize((im.width // 2, im.height // 2), Image.BOX)
    a = np.asarray(im.convert('RGB')) // 4
    idx = table[(a[..., 0].astype(int) << 12) | (a[..., 1].astype(int) << 6) | a[..., 2]]
    Lp = px.oklab(pal.astype(float))[:, 0]
    ys, xs = np.linspace(0, idx.shape[0], H + 1).round().astype(int), np.linspace(0, idx.shape[1], W + 1).round().astype(int)
    sh, st = np.full((H, W), share), np.full((H, W), step)
    for x0, y0, x1, y1, s1, s2 in DETAIL.get(name, []):
        sh[y0:y1, x0:x1], st[y0:y1, x0:x1] = s1, s2
    out = np.zeros((H, W), np.int32)
    for j in range(H):
        row = idx[ys[j]:ys[j + 1]]
        for i in range(W):
            c = np.bincount(row[:, xs[i]:xs[i + 1]].ravel(), minlength=len(pal))
            m = c.argmax()
            d = np.nonzero((c >= sh[j, i] * c.sum()) & (Lp < Lp[m] - st[j, i]))[0]
            out[j, i] = d[Lp[d].argmin()] if len(d) else m
    return pal[out]


def tidy(a, keep=.16):
    """Removes single stray pixels (a pixel unlike all eight neighbours takes the commonest colour around it), but keeps a
    dot that is clearly darker than that colour: eyes, mouths, buttons and the dots of handwriting."""
    k = (a[..., 0].astype(int) << 16) + (a[..., 1].astype(int) << 8) + a[..., 2]
    L = px.oklab(a.reshape(-1, 3).astype(float))[:, 0].reshape(k.shape)
    b = a.copy()
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            n = np.delete(k[y - 1:y + 2, x - 1:x + 2].ravel(), 4)
            if k[y, x] in n:
                continue
            v, c = np.unique(n, return_counts=True)
            if c.max() < 5:
                continue
            m = v[c.argmax()]
            if L[y, x] < np.delete(L[y - 1:y + 2, x - 1:x + 2].ravel(), 4)[n == m][0] - keep:
                continue
            b[y, x] = (m >> 16, m >> 8 & 255, m & 255)
    return b


def fix(a, name, pal):
    P = px.oklab(pal.astype(float))
    near = lambda h: pal[((P - px.oklab(np.array([hexrgb(h)], float))) ** 2).sum(1).argmin()]  # noqa: E731
    for f in FIX.get(name, []):
        if f[0] == 'map':
            _, x0, y0, x1, y1, m, ex = f
            box = a[y0:y1, x0:x1].copy()
            for src, dst in m.items():
                hit = (box == np.array(hexrgb(src), np.uint8)).all(-1)
                if ex:
                    ey0, ey1, ex0, ex1 = max(ex[1] - y0, 0), max(ex[3] - y0, 0), max(ex[0] - x0, 0), max(ex[2] - x0, 0)
                    hit[ey0:ey1, ex0:ex1] = False
                box[hit & (a[y0:y1, x0:x1] == np.array(hexrgb(src), np.uint8)).all(-1)] = near(dst)
            a[y0:y1, x0:x1] = box
        else:
            x, y, w, h, col = f
            a[y:y + h, x:x + w] = near(col)
    return a


def main():
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    raw, out = args[0], args[1]
    only = set(args[2].split(',')) if len(args) > 2 else None
    os.makedirs(out, exist_ok=True)
    pf = os.path.join(out, 'palette.json')
    if os.path.exists(pf):                       # the palette is made once; delete palette.json to make it again
        pal = np.array([hexrgb(h) for h in json.load(open(pf))], np.uint8)
    else:
        small = {n: px.shrink(cut(Image.open(os.path.join(raw, SOURCE.get(n, n) + '.png')), n), W) for n in NAMES}
        pal = palette(np.concatenate([s.reshape(-1, 3) for s in small.values()]), K, [hexrgb(h) for h in ANCHORS])
        json.dump(['#%02x%02x%02x' % tuple(c) for c in pal], open(pf, 'w'))
    flat = [int(v) for c in pal for v in c]
    table = lut(pal)
    for n in NAMES:
        if only and n not in only:
            continue
        a = fix(tidy(reduce(Image.open(os.path.join(raw, SOURCE.get(n, n) + ".png")), n, pal, table)), n, pal)
        assert a.shape[:2] == (H, W), (n, a.shape)
        p = Image.new('P', (1, 1))
        p.putpalette(flat + [0] * (768 - len(flat)))
        im = Image.fromarray(a).quantize(palette=p, dither=Image.Dither.NONE)
        assert (np.asarray(im.convert('RGB')) == a).all(), n
        im.save(os.path.join(out, n + '.png'), optimize=True)
        if '--look' in sys.argv:
            os.makedirs(os.path.join(out, 'look'), exist_ok=True)
            Image.fromarray(a).resize((W * 4, H * 4), Image.NEAREST).save(os.path.join(out, 'look', n + '.png'))
    print(len(pal), 'colours')


if __name__ == '__main__':
    main()
