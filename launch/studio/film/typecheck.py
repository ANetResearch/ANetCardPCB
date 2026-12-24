"""Checks the type layer of all exports in a browser, without rendering a film: where lines break by themselves, what leaves
the picture, which clips touch each other, and how much space stands above the small print.

    python3 typecheck.py ../films/exports.json <scratch folder> [--only=save,keys] [--lines]      --lines prints every line that breaks

A clean run ends with "0 leave the picture, 0 touch". Needs Playwright (LAUNCH_NODE) and a headless Chromium (HYPERFRAMES_BROWSER_PATH).
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import type as ty  # noqa: E402


def share(folder, store):
    """The fonts are the same in every project: one copy, linked, instead of seven megabytes for each page."""
    os.makedirs(store, exist_ok=True)
    for sub in ('fonts', 'lib'):
        for f in os.listdir(os.path.join(folder, sub)):
            a, b = os.path.join(folder, sub, f), os.path.join(store, f)
            if not os.path.exists(b):
                os.link(a, b)
            elif not os.path.samefile(a, b):
                os.remove(a)
                os.link(b, a)


def pages(lists, out, only):
    rows = []
    for name, sets in json.load(open(lists, encoding='utf-8')).items():
        p = os.path.join(os.path.dirname(lists), name + '.json')
        if (only and name not in only) or not os.path.exists(p):
            continue
        film = json.load(open(p, encoding='utf-8'))
        for s in sets if isinstance(sets, list) else [sets]:
            for c in s.get('cuts') or list(film['cuts']):
                for r in s['ratios']:
                    for l in s['langs']:
                        cut = film['cuts'][c]
                        cut = cut['by'][r if r in cut['by'] else '9x16' if '9x16' in cut['by'] else '16x9'] if 'by' in cut else cut
                        i = f'{name}-{c}-{l}-{r}'
                        ty.project(ty.items_of(cut, l, r), cut['seconds'], l, r, os.path.join(out, i))
                        share(os.path.join(out, i), os.path.join(out, 'shared'))
                        rows.append(dict(id=i, page=os.path.join(out, i, 'index.html'), size=ty.SIZE[r]))
    return rows


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    lists, out = os.path.abspath(a[0]), os.path.abspath(a[1])
    os.makedirs(out, exist_ok=True)
    rows = pages(lists, out, set(o['only'].split(',')) if 'only' in o else None)
    todo, found = os.path.join(out, 'pages.json'), os.path.join(out, 'found.json')
    json.dump(rows, open(todo, 'w'))
    subprocess.run(['node', os.path.join(HERE, 'typecheck.mjs'), todo, found], check=True)
    found = json.load(open(found, encoding='utf-8'))
    broken, seen = [f for f in found if f['kind'] == 'row' and len(f['lines']) > 1], {}
    if 'lines' in o:
        for f in broken:
            seen.setdefault((f['clip'], ' / '.join(f['lines'])), []).append(f['id'])
        for (k, t), i in seen.items():
            print(f'{k:5} {t}   [{" ".join(i)}]')
    for f in found:
        if f['kind'] == 'touch':
            print('TOUCH', f['id'], ' | '.join(f['lines']))
        elif f.get('out'):
            print('OUT', f['id'], ' / '.join(f['lines']))
    gaps = sorted((f['gap'], f['id']) for f in found if f['kind'] == 'gap')
    print('space above the small print, smallest:', ', '.join(f'{g} px {i}' for g, i in gaps[:6]))
    out_, touch = sum(1 for f in found if f.get('out')), sum(1 for f in found if f['kind'] == 'touch')
    print(f'{len(rows)} pages, {len(broken)} lines break by themselves, {out_} leave the picture, {touch} touch')
    sys.exit(1 if out_ or touch else 0)


if __name__ == '__main__':
    main()
