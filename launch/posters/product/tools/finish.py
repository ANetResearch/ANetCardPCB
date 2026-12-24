"""finish.py <render folder> <names...>: what the pages load. JPEG of quality 88 and the renderer's JSON, reduced to what the pages
read (size, outlines; points and boxes of the exploded view), written to ../img. Cut-outs (web/<name>.webp of cutout.py) are copied.
"""
import json
import os
import shutil
import sys

from PIL import Image

IMG = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'img')
src, names = sys.argv[1], sys.argv[2:]


def r1(v):
    return [round(q, 1) for q in v]


for n in names:
    web = os.path.join(src, 'web', n)
    if os.path.exists(web + '.webp'):
        for e in ('.webp', '.crop.json'):
            shutil.copy(web + e, os.path.join(IMG, n + e))
    else:
        Image.open(os.path.join(src, n + '.jpg')).convert('RGB').save(os.path.join(IMG, n + '.jpg'), quality=88, optimize=True, progressive=True, subsampling=0)
    d = json.load(open(os.path.join(src, n + '.json')))
    o = {k: d[k] for k in ('name', 'width', 'height', 'px_per_mm') if k in d}
    o['cards'] = []
    for c in d['cards']:
        q = {'scheme': c['scheme'], 'outline': [r1(p) for p in c['outline']]}
        if c.get('points'):
            q['points'] = {k: r1(v) for k, v in c['points'].items()}
        if n.startswith('apart'):
            q['parts'] = {k: {'box': [r1(p) for p in v['box']]} for k, v in c['parts'].items()}
        o['cards'].append(q)
    json.dump(o, open(os.path.join(IMG, n + '.json'), 'w'), separators=(',', ':'))
    print(n, os.path.getsize(os.path.join(IMG, n + ('.webp' if os.path.exists(web + '.webp') else '.jpg'))) // 1024, 'KB')
