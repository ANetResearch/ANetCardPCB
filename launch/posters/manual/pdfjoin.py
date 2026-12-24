"""Join the eight A6 pages written by pdf.mjs into one PDF per language and check that every font is embedded.

    python3 manual/pdfjoin.py <out folder> [zh,en]
"""
import json
import os
import sys

from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject

A6 = (297.64, 419.53)        # 105 x 148 mm in points; Chromium rounds the paper up to about 105.2 x 148.2 mm

TITLE = {'zh': 'ANet Card 终端 使用说明书：怎样存下一段声音', 'en': 'ANet Card Instruction Booklet: How to save a voice'}


def fonts(reader):
    """(name, embedded) of every font in the file."""
    seen = {}
    for page in reader.pages:
        res = page.get('/Resources') or {}
        for f in (res.get('/Font') or {}).values():
            f = f.get_object()
            if f.get('/Subtype') == '/Type3':       # Chromium writes variable fonts as Type 3: the glyph outlines are in the file
                seen['Type3 (Inter, Noto Sans SC as outlines)'] = True
                continue
            d = f.get('/FontDescriptor')
            if d is None and '/DescendantFonts' in f:
                d = f['/DescendantFonts'][0].get_object().get('/FontDescriptor')
            d = d.get_object() if d is not None else {}
            seen[str(f.get('/BaseFont'))] = any(k in d for k in ('/FontFile', '/FontFile2', '/FontFile3'))
    return seen


out, langs = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'zh,en').split(',')
for lang in langs:
    parts = json.load(open(os.path.join(out, f'.parts-{lang}.json')))
    w = PdfWriter()
    for f in parts:
        for p in PdfReader(f).pages:
            x0, y0, x1, y1 = (float(v) for v in p.mediabox)
            box = RectangleObject([x0, y1 - A6[1], x0 + A6[0], y1])     # keep the upper left corner, where the layout starts
            p.mediabox = box
            p.cropbox = box
            p.trimbox = box
            w.add_page(p)
    w.add_metadata({'/Title': TITLE[lang], '/Author': 'ANet Research', '/Subject': 'Instruction booklet, 8 pages, A6',
                    '/Keywords': 'ANet Card; product in development; line drawings rendered from the 3D design data'})
    dst = os.path.join(out, f'manual-{lang}-a6.pdf')
    with open(dst, 'wb') as fh:
        w.write(fh)
    for f in parts:
        os.remove(f)
    os.remove(os.path.join(out, f'.parts-{lang}.json'))
    r = PdfReader(dst)
    box = r.pages[0].mediabox
    fs = fonts(r)
    print(dst, len(r.pages), 'pages', f'{float(box.width) / 72 * 25.4:.1f} x {float(box.height) / 72 * 25.4:.1f} mm',
          f'{os.path.getsize(dst) / 1e6:.1f} MB', 'fonts:', ', '.join(f"{k}{'' if v else ' (NOT EMBEDDED)'}" for k, v in fs.items()))
