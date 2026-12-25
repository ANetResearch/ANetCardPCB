"""Cut the faces of the Chinese page down to the characters it uses.

Usage (fontTools and brotli on PYTHONPATH):
    python3 subset-zh.py <@fontsource-variable/noto-sans-sc> <fusion-pixel-12px-proportional-zh_hans.ttf>
    python3 subset-zh.py --check          are all characters of the copy in the fonts? (no fontTools needed)

han-head.woff2       Noto Sans SC, wght 900: the headlines. Commas and full stops are narrower than a full square, as a compositor sets them at this size
han-400, han-700     Noto Sans SC: the fixed words on the display of the card (js/screen.js). What a visitor says is drawn with the fonts of the system
fusion-pixel-12-zh   Fusion Pixel 12: the slots ("存档 5"), the thanks, and what stands over the games
han-og.ttf           Noto Sans SC, wght 900, not published: the headline on the share picture (build.mjs)
zh.json              the characters of each file, for src/languages.mjs (the build stops when a headline has a character that its face has not) and for the
                     display (js/os/strings-zh.js: regular, bold); lsb: the room left of the ink of each headline character, for template/parts.mjs, hang()

The characters come from the texts: ../../copy/zh.json, meta-, mail- and privacy-zh.json, and ../../js/os/strings-zh.js. Running text is not cut: it is set
in the Chinese face of the reader's system (styles/zh.css). Noto Sans SC: OFL-NotoSansSC.txt. Fusion Pixel: OFL-FusionPixel*.txt.
"""
import glob
import io
import json
import os
import re
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..')
HAN = re.compile(r'[\u2e80-\u9fff\uff00-\uffef]')
MARKS = '，。、：；？！（）《》“”‘’…—·'
STAMP = 3850070400                                 # 1 January 2026, as fonts count: the same bytes from the same characters
# in the headline face only, thousandths of an em: the most room beside the ink of a character; of a mark, the room before its ink and its width
SIDE = 72
NARROW = {'，': (50, 500), '、': (50, 500), '。': (50, 560), '：': (120, 500), '；': (100, 500), '？': (30, 800)}


def read(*p):
    with open(os.path.join(SRC, *p), encoding='utf-8') as f:
        return f.read()


def leaves(o, path=''):
    if isinstance(o, dict):
        for k, v in o.items():
            yield from leaves(v, f'{path}.{k}' if path else k)
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from leaves(v, f'{path}.{i}')
    else:
        yield path, str(o)


# the keys of the copy that are set in the headline face (styles/zh.css): type.css .h1 .h2 .word, and the titles of the small pages
HEAD = {'zh': r'\.headline$|^gesture\.(beats\.|pageLabel$)|^kindred\.facts\.2$', 'meta-zh': r'headline$', 'mail-zh': r'^(pages|action)\..*\.title$', 'privacy-zh': r'^title$'}
# the keys that the display of the card draws in the Chinese of the firmware
SCREEN = r'^(hero\.demo|gesture\.page|asks\.demo|kindred\.screen|colours\.names)\.'


def wanted():
    copy = {n: dict(leaves(json.loads(read('copy', f'{n}.json')))) for n in HEAD}
    strings = re.sub(r'^\s*//.*$', '', read('js', 'os', 'strings-zh.js'), flags=re.M)
    han = lambda s: {c for c in s if HAN.match(c)}
    head = han(''.join(v for n, rx in HEAD.items() for k, v in copy[n].items() if re.search(rx, k))) | set('，。、？')
    screen = han(strings + ''.join(v for k, v in copy['zh'].items() if re.search(SCREEN, k))) | set(MARKS)
    pixel = han(''.join(re.findall(r'/\* pixel \*/(.*?)/\* end \*/', strings, re.S)) + ''.join(v for k, v in copy['zh'].items() if k.endswith('.slot'))) | set('，。')
    # the bold face draws titles, the menu, the names of colours and the words in display type; which ones is not worth a list of its own: all the
    # fixed words but the long lines
    bold = han(''.join(re.findall(r'/\* bold \*/(.*?)/\* end \*/', strings, re.S)) + ''.join(v for k, v in copy['zh'].items() if re.search(r'^hero\.demo\.\d+\.title$|^gesture\.page\.title$|^colours\.names\.', k)))
    return {'head': head, 'regular': screen, 'bold': bold, 'pixel': pixel}


def check(want):
    have = json.loads(open(os.path.join(HERE, 'zh.json'), encoding='utf-8').read())
    bad = {n: ''.join(sorted(s - set(have.get(n, '')))) for n, s in want.items() if s - set(have.get(n, ''))}
    print('missing: ' + ', '.join(f'{n}: {s}' for n, s in bad.items()) if bad else 'all characters are in the fonts')
    return 1 if bad else 0


def main():
    want = wanted()
    if '--check' in sys.argv:
        sys.exit(check(want))
    noto, fusion = sys.argv[1:3]
    from fontTools import merge, subset
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer

    def cut(font, cps, keep=()):
        o = subset.Options()
        o.layout_features, o.hinting, o.notdef_outline, o.name_IDs = list(keep), False, True, [0, 1, 2, 4, 5, 6, 13, 14]
        o.drop_tables += ['vhea', 'vmtx', 'BASE', 'STAT', 'GSUB', 'GPOS']
        s = subset.Subsetter(o)
        s.populate(unicodes=cps)
        s.subset(font)
        return font

    where = [(p, set(TTFont(p).getBestCmap())) for p in sorted(glob.glob(os.path.join(noto, 'files', '*-wght-normal.woff2')))]

    def instance(chars, wght, tmp):
        left, parts = {ord(c) for c in chars}, []
        for p, have in where:
            mine = have & left
            if mine:
                f = instancer.instantiateVariableFont(cut(TTFont(p), mine), {'wght': wght})
                f.flavor = None
                parts.append(os.path.join(tmp, f'{wght}-{len(parts)}.ttf'))
                f.save(parts[-1])
                left -= mine
        if left:
            sys.exit('not in Noto Sans SC: ' + ''.join(map(chr, sorted(left))))
        f = merge.Merger().merge(parts)
        f['OS/2'].usWeightClass = wght
        family = {900: 'Han Head'}.get(wght, 'Han Display')          # as in styles/zh.css; the build asks for the og file by it (languages.mjs, face): no figure in it, the renderer of SVG would not read it
        for n, name in ((1, family), (2, 'Regular'), (4, f'{family} {wght}'), (6, f'{family.replace(" ", "")}-{wght}')):
            f['name'].setName(name, n, 3, 1, 0x409)
        f['head'].created = f['head'].modified = STAMP
        return f

    def save(font, name, woff2=True):
        font.flavor = 'woff2' if woff2 else None
        font.recalcTimestamp = False
        buf = io.BytesIO()
        font.save(buf)
        with open(os.path.join(HERE, name), 'wb') as f:
            f.write(buf.getvalue())
        print(name, len(buf.getvalue()), 'bytes')

    def narrow(font):
        """Large type: a mark moves close to the character it follows and loses half of the empty square behind it; characters with much air come closer."""
        hmtx, glyf = font['hmtx'], font['glyf']            # 1000 units to the em

        def stand(g, left, width):
            glyf[g].coordinates.translate((left - glyf[g].xMin, 0))
            glyf[g].recalcBounds(glyf)
            hmtx[g] = (width, left)
        for c, g in font.getBestCmap().items():
            if chr(c) in NARROW:
                stand(g, *NARROW[chr(c)])
            elif c >= 0x4e00:                               # 日, 自, 己, 名 have twice the air of the others
                left, right = min(SIDE, glyf[g].xMin), min(SIDE, hmtx[g][0] - glyf[g].xMax)
                stand(g, left, left + glyf[g].xMax - glyf[g].xMin + right)
        return font

    with tempfile.TemporaryDirectory() as t:
        head = narrow(instance(want['head'], 900, t))
        cmap, glyf = head.getBestCmap(), head['glyf']
        lsb = {chr(c): glyf[g].xMin for c, g in sorted(cmap.items()) if chr(c) >= '\u4e00' and hasattr(glyf[g], 'xMin')}
        save(head, 'han-head.woff2')
        save(instance(want['regular'], 400, t), 'han-400.woff2')
        save(instance(want['bold'], 700, t), 'han-700.woff2')
        first = json.loads(read('copy', 'zh.json'))['hero']['headline']
        save(narrow(instance({c for c in first if HAN.match(c)}, 900, t)), 'han-og.ttf', woff2=False)
    pf = cut(TTFont(fusion), [ord(c) for c in want['pixel']])
    pf['head'].created = pf['head'].modified = STAMP
    save(pf, 'fusion-pixel-12-zh.woff2')
    with open(os.path.join(HERE, 'zh.json'), 'w', encoding='utf-8') as f:
        line = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
        f.write('{\n' + ',\n'.join(f'"{n}": {line(v)}' for n, v in [*((n, ''.join(sorted(s))) for n, s in want.items()), ('lsb', lsb)]) + '\n}')
        f.write('\n')


if __name__ == '__main__':
    main()
