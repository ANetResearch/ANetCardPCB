"""Rebuild <out>/index.json of the series from posters.json and the rendered files; report missing and orphaned files.

    python3 index.py <out folder> [--delete-orphans]

Entries are written as render.mjs writes them (id, series, name, lang, ratio, w, h, title, alt). Ids that posters.json no
longer lists are dropped from the index; with --delete-orphans their PNG and JPEG files are removed as well.
"""
import json
import os
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
out = os.path.abspath(sys.argv[1])
lst = json.load(open(os.path.join(HERE, '..', 'posters.json'), encoding='utf-8'))
want, rows, missing = set(), [], []
for it in lst['items']:
    for lang in it['langs']:
        for ratio in it['ratios']:
            i = f"{it['id']}-{lang}-{ratio}"
            want.add(i)
            png = os.path.join(out, i + '.png')
            if not (os.path.exists(png) and os.path.exists(os.path.join(out, i + '.jpg'))):
                missing.append(i)
                continue
            w, h = Image.open(png).size
            rows.append(dict(id=i, series=lst['series'], name=it['id'], lang=lang, ratio=ratio, w=w, h=h, title=it['title'][lang], alt=it['alt'][lang]))
orphans = sorted(f for f in os.listdir(out) if f.endswith(('.png', '.jpg')) and f.rsplit('.', 1)[0] not in want)
if '--delete-orphans' in sys.argv:
    for f in orphans:
        os.remove(os.path.join(out, f))
json.dump(sorted(rows, key=lambda r: r['id']), open(os.path.join(out, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
small = [r['id'] for r in rows if min(r['w'], r['h']) < 2160]
print(f"{len(rows)} entries, {len(missing)} missing, {len(orphans)} orphan files{' deleted' if '--delete-orphans' in sys.argv else ''}, {len(small)} below scale 2")
for k, v in (('missing', missing), ('orphan', orphans), ('below scale 2', small)):
    if v:
        print(k + ':', ' '.join(v))
