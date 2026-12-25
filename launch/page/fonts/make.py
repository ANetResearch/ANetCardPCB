"""Cut the fonts of the page down to the characters it uses, and write them as WOFF2.

    python3 make.py [--check]

sans-sc-400, sans-sc-750   Noto Sans SC (OFL 1.1), two weights, Chinese page only
inter                      Inter (OFL 1.1), variable weight, Latin; also the middle dot between Chinese words, which is too wide in Noto Sans SC
inter-key                  Inter Black Italic, only A and B, the letters on the two keys
pixel                      Fusion Pixel 12 px (OFL 1.1, TakWolf), the labels in pixel letters
Characters come from ../content, ../templates, ../scripts and ../maker/maker.js, from the titles in ../../media/manifest.json, from the table of
the sounds (../../media/sounds/sounds.json) and from the headings of the plan. chars.json keeps what the files hold; build.py compares it with the page and names what is missing.
Texts of the plan, the calendar, the copy library, the rules and the downloads use the fonts of the system; only their headings are cut. Needs fontTools; the fonts come from LAUNCH_FONTS
(node_modules with @fontsource-variable) and LAUNCH_PIXEL_FONT, as for the films (../../studio/README.md). WOFF2 needs the module brotli; without it brotli.py
in this folder calls Node.js.
"""
import glob
import json
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.dirname(HERE)
LATIN = ''.join(map(chr, range(0x20, 0x7F))) + '\u00a0©·×–—‘’“”…−→←↑↓≥≤°éèàçñüö¿¡€£§•½'
PIXEL = ''.join(map(chr, range(0x20, 0x7F))) + '×·　：，。、？▶◀▲▼■□'


def read(*p):
    with open(os.path.join(PAGE, *p), encoding='utf-8') as f:
        return f.read()


def wanted():
    """Characters of the two Chinese weights and of the pixel labels."""
    s = ''.join(read('content', f) for f in sorted(os.listdir(os.path.join(PAGE, 'content'))) if f.endswith(('.txt', '.json')) and f not in ('calendar.json', 'platforms.json'))
    s += read('content', 'zh', 'idea.html') + read('content', 'zh', 'making.html') + ''.join(''.join(re.findall(r'<h[34].*?</h[34]>', read('content', 'zh', f))) for f in ('rules.html', 'downloads.html'))
    for d in ('templates', 'scripts'):
        s += ''.join(read(d, f) for f in sorted(os.listdir(os.path.join(PAGE, d))) if f.endswith(('.html', '.js')))
    s += ''.join(c for c in read('maker', 'maker.js') if ord(c) > 0x2E7F)     # the maker of life cards takes over the fonts of the page
    m = json.loads(read('..', 'media', 'manifest.json'))
    s += ''.join(r['title'] for r in m['films'] + m['posters'] if r['lang'] == 'zh') + ''.join(r['title']['zh'] for r in m['music'])
    s += ''.join(x['zh'] + x['groupZh'] for x in json.loads(read('..', 'media', 'sounds', 'sounds.json'))['sounds'])
    s += ''.join(x['title']['zh'] for x in json.loads(read('..', 'posters', 'world', 'posters.json'))['items'])      # English pictures, named in Chinese on the Chinese page
    s += ''.join(x for x in read('..', 'plan', 'plan.zh.md').split('\n') if x.startswith('#'))
    for n in json.loads(read('content', 'films.json')):                       # films that are not finished yet have a title already
        if os.path.exists(os.path.join(PAGE, '..', 'studio', 'films', n + '.json')):
            s += json.loads(read('..', 'studio', 'films', n + '.json'))['title']['zh']
    zh = {c for c in s if ord(c) > 0x7F or c in LATIN}
    p = ''
    for f in ('save.json',):
        p += json.dumps(json.loads(read('content', f)), ensure_ascii=False)
    p += ''.join(v for k, v in re.findall(r'^([a-z][\w.]*)\n  zh (.*)$', read('content', 'text.txt'), re.M) if k.startswith(('nav.', 'hero.play', 'slots.menu', 'making.menu', 'index.')) or '.pix' in k)
    return {c for c in zh | set(LATIN) if c not in '\n\r\t·'}, {c for c in p if '\u2e80' <= c <= '\u9fff'} | set(PIXEL)


def main():
    zh, px = wanted()
    f = os.path.join(HERE, 'chars.json')
    if '--check' in sys.argv:
        old = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {'zh': '', 'pixel': ''}
        a, b = sorted(zh - set(old['zh'])), sorted(px - set(old['pixel']))
        print('missing in the text font:', ''.join(a) or '-', '| in the pixel font:', ''.join(b) or '-')
        return
    try:
        import brotli  # noqa: F401
    except ImportError:
        sys.path.insert(0, HERE)
    sys.path[:] = [p for p in sys.path if os.path.abspath(p or '.') != HERE] + [HERE]
    from fontTools import merge, subset
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    src = os.path.join(os.environ['LAUNCH_FONTS'], '@fontsource-variable')

    def cut(font, cps, keep=()):
        o = subset.Options()
        o.layout_features, o.hinting, o.notdef_outline, o.name_IDs = list(keep), False, True, [0, 1, 2, 13, 14]
        o.drop_tables += ['vhea', 'vmtx', 'BASE', 'STAT'] + ([] if keep else ['GSUB', 'GPOS'])
        s = subset.Subsetter(o)
        s.populate(unicodes=cps)
        s.subset(font)
        return font

    def save(font, name):
        font.flavor = 'woff2'
        font.save(os.path.join(HERE, name + '.woff2'))
        print(name, os.path.getsize(os.path.join(HERE, name + '.woff2')) // 1000, 'KB', flush=True)

    slices, left = [], {ord(c) for c in zh}
    for p in sorted(glob.glob(src + '/noto-sans-sc/files/*-wght-normal.woff2')):
        have = set(TTFont(p).getBestCmap()) & left
        if have:
            slices.append((p, have))
            left -= have
    if left - {0x3000, 0x2060}:
        print('not in Noto Sans SC:', ''.join(chr(c) for c in sorted(left)))
    with tempfile.TemporaryDirectory() as t:
        for w in (400, 750):
            parts = []
            for p, have in slices:
                a = instancer.instantiateVariableFont(cut(TTFont(p), have), {'wght': w})
                a.flavor = None
                parts.append(os.path.join(t, f'{w}-{len(parts)}.ttf'))
                a.save(parts[-1])
            save(merge.Merger().merge(parts), f'sans-sc-{w}')
    save(cut(TTFont(src + '/inter/files/inter-latin-wght-normal.woff2'), [ord(c) for c in LATIN], ('kern', 'calt', 'ccmp', 'locl', 'mark', 'mkmk', 'tnum', 'case')), 'inter')
    save(instancer.instantiateVariableFont(cut(TTFont(src + '/inter/files/inter-latin-wght-italic.woff2'), [65, 66]), {'wght': 900}), 'inter-key')
    pf = os.environ['LAUNCH_PIXEL_FONT']
    save(cut(TTFont(pf), [ord(c) for c in px]), 'pixel')
    if os.path.exists(os.path.join(os.path.dirname(pf), 'OFL.txt')):
        shutil.copy(os.path.join(os.path.dirname(pf), 'OFL.txt'), os.path.join(HERE, 'OFL-fusion-pixel.txt'))
    for n, d in (('inter', 'inter'), ('noto-sans-sc', 'noto-sans-sc')):
        if os.path.exists(f'{src}/{d}/LICENSE'):
            shutil.copy(f'{src}/{d}/LICENSE', os.path.join(HERE, f'OFL-{n}.txt'))
    json.dump({'zh': ''.join(sorted(zh)), 'latin': LATIN, 'pixel': ''.join(sorted(px))}, open(f, 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
