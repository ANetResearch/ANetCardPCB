"""Textures for colourways that studio/art/make_art.py does not make, for product_stills.py --art-extra.

    python3 art_extra.py <out folder>        then: node raster-art.mjs <out folder>/jobs.json

The enclosure viewer (site/static/enclosure.js) combines every style with every colour preset. make_art.py renders one
preset per style; the poster "nine finishes" needs the style "pebble" in the preset "sage" instead of the yellow one
(compliance note 7: no yellow single-colour finish next to the name of that style). Same drawings and colour mapping as
make_art.py; for "pebble" the slim screen frame takes the colour of the body, as in the viewer.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
WEB = os.path.join(REPO, 'enclosure', 'E4', 'web')
BACK = os.environ.get('BACK_SVG', os.path.join(WEB, 'e4-back.svg'))   # rear print as make_art uses it
SAGE = dict(inlay='#73836f', front='#a9b5a0', rear='#a9b5a0', bezel='#5d6a5b', dpad='#33382f', ab='#d9622b', ss='#8a957f', ink='#434b40', accent='#d9622b')
EXTRA = {'sagepebble': ('pebble', dict(SAGE, bezel=SAGE['front']))}


def main():
    out, px = os.path.abspath(sys.argv[1]), 48
    os.makedirs(out, exist_ok=True)
    art = json.load(open(os.path.join(WEB, 'e4.json'), encoding='utf-8'))['art']
    jobs = []
    for name, (style, c) in EXTRA.items():
        cmap = {'#010101': c['ink'], '#020202': c['accent'], '#030303': '#e9e7e2', '#040404': c['inlay']}
        for src, suffix, key in ((f'e4-front-{style}.svg', 'front', f'front-{style}'), ('e4-ab-sp.svg', 'letters', 'ab-sp'), (BACK, 'back', 'back'), ('e4-side.svg', 'side', 'side')):
            jobs.append(dict(src=src if src.startswith('/') else os.path.join(WEB, src), out=os.path.join(out, f'{name}-{suffix}.png'),
                             w=round(art[key]['w'] * px), h=round(art[key]['h'] * px), map=cmap))
    json.dump(jobs, open(os.path.join(out, 'jobs.json'), 'w'), indent=1)
    json.dump({k: dict(style=s, colors=c) for k, (s, c) in EXTRA.items()}, open(os.path.join(out, 'schemes.json'), 'w'), indent=1)
    print(len(jobs), 'jobs')


main()
