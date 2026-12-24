"""The type of a film: subtitles, save slots, statements, closing lines, labels. Writes a HyperFrames project and renders it
as transparent PNG files, which film.py lays over the picture.

    python3 type.py films/save.json 60 zh 16x9 <out folder> [--html]      --html writes the project only

An item:  {"k": "sub", "at": 1.0, "to": 4.8, "zh": "……", "en": "..."}
In subtitles "|" breaks the line in the narrow formats only (16:9 keeps one line, so that the card below stays free); in statements it always does.
"¦" in a subtitle or a fact marks the place where the line may break if it is too long for its format.
"side": true sets a subtitle of 16:9 in the free lower left corner, for pictures in which the product stands at the lower edge.
  sub    spoken words          slot   save slot, typed in pixel letters      ai     the label "AI" of the first seconds
  big    a statement           cap    a fact beside the product              pix    pixel line, like a new record in a game
  end    closing lines below the card (first the call, then small lines); "static": true leaves out their entrance, for a loop
Numbers for every format stand in LAYOUT; there is one place to change a size.
The label is set so that the characters themselves, not only the type size, are at least 5 % of the shorter side (GB 45438-2025).
"""
import html
import json
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.environ.get('LAUNCH_FONTS', '')          # folder with @fontsource-variable/{noto-sans-sc,inter}
PIXEL = os.environ.get('LAUNCH_PIXEL_FONT', '')     # fusion-pixel-12px-proportional-zh_hans.ttf
GSAP = os.environ.get('LAUNCH_GSAP', '')            # gsap.min.js
MARK = os.path.join(HERE, '..', 'art', 'wordmark-light.svg')

SIZE = {'16x9': (1920, 1080), '9x16': (1080, 1920), '1x1': (1080, 1080), '3x4': (1080, 1440), '4x5': (1080, 1350)}
LAYOUT = {  # margin, top of the first row, bottom of the subtitles, subtitle size zh/en, slot size, label size, big size zh/en, closing: top, size zh/en, bottom of the small print
    '16x9': dict(x=84, top=64, sub=40, zh=50, en=47, slot=48, ai=60, big=92, bigen=88, end=668, endzh=76, enden=74, small=30, foot=50, wrap=1740),
    '9x16': dict(x=84, top=262, sub=432, zh=60, en=56, slot=60, ai=60, big=104, bigen=96, end=1036, endzh=84, enden=74, small=34, foot=312, wrap=912),
    '1x1': dict(x=64, top=58, sub=60, zh=46, en=43, slot=48, ai=60, big=80, bigen=74, end=668, endzh=68, enden=64, small=28, foot=42, wrap=950),
    '3x4': dict(x=68, top=70, sub=92, zh=52, en=48, slot=48, ai=60, big=88, bigen=82, end=838, endzh=74, enden=70, small=31, foot=66, wrap=944),
    '4x5': dict(x=68, top=66, sub=84, zh=50, en=46, slot=48, ai=60, big=86, bigen=80, end=796, endzh=72, enden=68, small=30, foot=58, wrap=944),
}
AI = {'zh': 'AI 生成', 'en': 'AI-generated'}


def faces(text):
    """@font-face rules for the characters that are used (the Chinese font comes in about a hundred parts)."""
    out, files = [], []
    for fam, css in (('Noto Sans SC', 'noto-sans-sc'), ('Inter', 'inter')):
        d = os.path.join(FONTS, '@fontsource-variable', css)
        for block in re.findall(r'@font-face\s*\{[^}]+\}', open(os.path.join(d, 'index.css'), encoding='utf-8').read()):
            url = re.search(r'url\(\./files/([^)]+)\)', block)[1]
            r = re.search(r'unicode-range:\s*([^;}]+)', block)
            hit = False
            for part in (r[1].split(',') if r else ['U+0-10FFFF']):
                a, _, b = part.strip()[2:].partition('-')
                lo, hi = int(a.replace('?', '0'), 16), int((b or a).replace('?', 'F'), 16)
                hit = hit or any(lo <= ord(c) <= hi for c in text)
            if hit and 'italic' not in block:
                w = re.search(r'font-weight:\s*([^;]+)', block)
                files.append(os.path.join(d, 'files', url))
                out.append(f'@font-face{{font-family:"{fam}";src:url(fonts/{url}) format("woff2");font-weight:{w[1] if w else "100 900"};{("unicode-range:" + r[1] + ";") if r else ""}}}')
    return '\n'.join(out), files


def esc(s):
    return html.escape(s, quote=False).replace('|', '<br>')


def bind(s):
    """No line ends inside a name."""
    for x in ('3D rendering', 'Game Boy Advance', 'GBA SP', 'with AI'):
        s = s.replace(x, x.replace(' ', '\u00a0'))
    return s


def phrases(s, zh):
    """Small print: Chinese lines break only after a punctuation mark, never inside a word."""
    s = bind(s)
    return ''.join(f'<span class="nb">{html.escape(x, quote=False)}</span>' for x in re.findall('[^。，；：]+[。，；：]?', s)) if zh else html.escape(s, quote=False)


def pieces(x):
    """One line of text; "¦" marks where it may break."""
    gap = '' if re.search('[\u4e00-\u9fff]', x) else ' '
    return gap.join(f'<span class="nb">{html.escape(y, quote=False)}</span>' for y in bind(x).split('¦')) if '¦' in x else html.escape(bind(x), quote=False)


def rows(s):
    """The parts between "|" as rows of their own: a browser balances the lines of a block only when no forced break stands in it."""
    return ''.join(f'<span class="row">{pieces(x)}</span>' for x in s.split('|'))


def letters(s):
    return ''.join('<br>' if c == '|' else f'<i>{html.escape(c, quote=False) if c != " " else "&nbsp;"}</i>' for c in s)


def project(items, seconds, lang, ratio, out, fps=24):
    W, H = SIZE[ratio]
    L = LAYOUT[ratio]
    zh = lang == 'zh'
    sub, big, end = (L['zh'], L['big'], L['endzh']) if zh else (L['en'], L['bigen'], L['enden'])
    clips, motion = [], []
    text = ''.join(str(i.get(lang, '')) for i in items) + AI[lang] + 'ANet Card0123456789.,:;-–—“”‘’…'
    face, files = faces(text)
    n = 0

    def clip(kind, at, to, inner, style=''):
        nonlocal n
        n += 1
        clips.append(f'<div id="c{n}" class="clip {kind}" data-start="{at:.4f}" data-duration="{max(1 / fps, min(to, seconds) - at):.4f}" data-track-index="{n}"{f" style={chr(34)}{style}{chr(34)}" if style else ""}>{inner}</div>')
        return f'#c{n}'
    for i in items:
        k, at, to, s = i['k'], i['at'], i['to'], i.get(lang, '')
        if k == 'sub':
            side = i.get('side') if ratio == '16x9' else None                      # beside the product instead of below it: a left column, lines broken at "|"
            c = clip('sub' + (' side' if side else ''), at, to, f'<p>{rows(s if ratio != "16x9" or side else s.replace("|", "" if zh else " "))}</p>')
            motion.append(f'tl.fromTo("{c} p",{{opacity:0}},{{opacity:1,duration:.22,ease:"none"}},{at:.3f});tl.to("{c} p",{{opacity:0,duration:.22,ease:"none"}},{to - .24:.3f});')
        elif k == 'slot':
            t = ((f'存档 {i["n"]}　' if zh else f'SLOT {i["n"]}  ') if 'n' in i else '') + s
            c = clip('slot', at, to, '<u><u><b></b>' + letters(t) + '</u></u>')
            if i.get('live'):
                motion.append(''.join(f'tl.set("{c} b",{{opacity:{(j + 1) % 2}}},{at + j * .5:.3f});' for j in range(int((to - at) * 2))))
            motion.append(f'tl.set("{c} i",{{opacity:0}},{at:.3f});tl.to("{c} i",{{opacity:1,duration:.001,stagger:.055,ease:"none"}},{at + .05:.3f});')
        elif k == 'pix':
            c = clip('pix', at, to, letters(s), i.get('style', ''))
            motion.append(f'tl.set("{c} i",{{opacity:0}},{at:.3f});tl.to("{c} i",{{opacity:1,duration:.001,stagger:.05,ease:"none"}},{at + .05:.3f});')
        elif k == 'ai':
            px = L['slot'] // 12
            wide = max((sum(1 if ord(x) > 0x2e7f else .56 for x in ((f'存档 {j["n"]}　' if zh else f'SLOT {j["n"]}  ') if 'n' in j else '') + j.get(lang, '')) * L['slot'] + 25 * px
                        for j in items if j['k'] == 'slot' and j['at'] < to and j['to'] > at and j.get(lang)), default=0)
            row = wide + (4.2 if zh else 6.6) * L['ai'] + 40 > W - 2 * L['x']
            clip('ai', at, to, AI[lang], f'top:{L["top"] - 6 + L["slot"] + 8 * px + 16}px' if row else '')
        elif k in ('big', 'cap'):
            lines = s.split('|')
            c = clip(k + ' ' + i.get('on', 'dark') + ' ' + i.get('pos', 'low'), at, to, ''.join(f'<span class="l"><span>{pieces(x)}</span></span>' for x in lines))
            motion.append(f'tl.fromTo("{c} .l>span",{{yPercent:108}},{{yPercent:0,duration:.62,stagger:.09,ease:"power3.out"}},{at + .02:.3f});tl.to("{c}",{{opacity:0,duration:.25,ease:"none"}},{to - .27:.3f});')
        elif k == 'end':
            first, *rest = s
            style = ''
            if ratio in ('16x9', '1x1') and '|' in first:                         # one line if it fits, otherwise two smaller ones a little higher
                one = first.replace('|', '' if zh else ' ')
                if ratio == '16x9' and len(one) * (end if zh else end * .54) < 1500:
                    first = one
                else:
                    style = f'top:{L["end"] - (54 if ratio == "16x9" else 34)}px;font-size:.84em'
            wide = max(len(x) for x in first.split('|')) * (1.03 if zh else .485) * end * (.84 if style else 1)
            fit = f' style="font-size:{end * (W - 2 * L["x"]) / wide:.0f}px"' if wide > W - 2 * L['x'] else ''          # a long line gets smaller letters, not a third row
            c = clip('end', at, to, f'<h1{" class=two" if style else ""}{fit}>{"".join(f"<span class=l><span>{html.escape(x, quote=False)}</span></span>" for x in first.split("|"))}</h1><p class="mark"><img src="mark.svg"></p>' + ''.join(f'<p class="more">{esc(x)}</p>' for x in rest[:-1]), style.split(';')[0])
            f = clip('foot', at, to, phrases(rest[-1].replace('|', '' if zh else ' '), zh)) if rest else None
            d = i.get('delay', .45)
            if i.get('static'):                                                    # the lines stand from the first picture on: a loop shows no entrance
                continue
            motion.append(f'tl.fromTo("{c} h1 .l>span",{{yPercent:108}},{{yPercent:0,duration:.6,stagger:.08,ease:"power3.out"}},{at + d:.3f});'
                          f'tl.fromTo("{c} p",{{opacity:0}},{{opacity:1,duration:.4,stagger:.1,ease:"none"}},{at + d + .4:.3f});' + (f'tl.fromTo("{f}",{{opacity:0}},{{opacity:1,duration:.4,ease:"none"}},{at + d + .5:.3f});' if f else ''))
    px = L['slot'] // 12                                    # one pixel of the pixel font
    cut = 5
    stairs = [(cut * px, 0)] + [q for j in range(cut) for q in (((cut - j) * px, (j + 1) * px), ((cut - j - 1) * px, (j + 1) * px))]     # the cut corner of the card, in steps
    step = ','.join(['100% 0', f'100% calc(100% - {px}px)', f'calc(100% - {px}px) calc(100% - {px}px)', f'calc(100% - {px}px) 100%', f'{px}px 100%', f'{px}px calc(100% - {px}px)', f'0 calc(100% - {px}px)'] + [f'{x}px {y}px' for x, y in reversed(stairs)])
    page = f'''<!doctype html><html lang="{lang}"><head><meta charset="UTF-8"/><script src="lib/gsap.min.js"></script><style>
{face}
@font-face{{font-family:"Fusion Pixel";src:url(fonts/pixel.ttf)}}
html,body{{margin:0;width:{W}px;height:{H}px;overflow:hidden;background:transparent;font-family:{'"Noto Sans SC",Inter' if zh else 'Inter,"Noto Sans SC"'},sans-serif;-webkit-font-smoothing:antialiased}}
i{{font-style:normal}} p,h1{{margin:0}}
.sub{{position:absolute;left:0;right:0;bottom:{L['sub']}px;text-align:center;color:#F6F0E4;font-size:{sub}px;line-height:1.42;font-weight:{500 if zh else 550};letter-spacing:{'.035em' if zh else '-.008em'};text-shadow:0 0 {sub * .7:.0f}px rgba(12,9,6,.62),0 1px 5px rgba(12,9,6,.62)}}
.sub p{{max-width:{L['wrap']}px;margin:0 auto}} .row{{display:block;text-wrap:balance}}{' .sub{{top:864px;bottom:0;display:flex;align-items:center;justify-content:center}}' if ratio == '1x1' else ''} .side{{text-align:left;left:{L['x']}px;bottom:{L['sub'] + 14}px;line-height:1.36}} .side p{{margin:0;max-width:640px}}
.slot,.pix{{position:absolute;left:{L['x']}px;top:{L['top'] - 6}px;font:400 {L['slot']}px/1 "Fusion Pixel";color:#F6F0E4;white-space:nowrap}}
.pix{{top:auto;bottom:{L['sub']}px;text-shadow:{px}px {px}px 0 rgba(12,9,6,.7),0 0 {px * 6}px rgba(12,9,6,.5)}}
.slot u{{display:block;text-decoration:none;background:#F0E4CB;padding:{px}px;clip-path:polygon({step})}} .slot u u{{background:#1B1920;padding:{px * 3}px {px * 6}px {px * 3}px {px * 5}px}}
.slot b{{display:inline-block;width:{px * 5}px;height:{px * 5}px;background:#F0E4CB;margin:0 {px * 5}px {px * 2}px 0;vertical-align:middle}}
.ai{{position:absolute;right:{L['x']}px;top:{L['top'] - 6}px;height:{L['slot'] + 8 * px}px;display:flex;align-items:center;padding:0 {px * 6}px;font-size:{L['ai']}px;line-height:1;font-weight:500;color:#F6F0E4;letter-spacing:{'.02em' if zh else '-.02em'};background:rgba(27,25,32,.52);clip-path:polygon({step.replace('#', '')})}}
.l{{display:block;overflow:hidden;padding:.08em .06em .14em 0;margin-bottom:-.10em}} .l>span{{display:block;text-wrap:balance}} .nb{{white-space:nowrap}}
.big{{position:absolute;left:{L['x']}px;right:{L['x']}px;font-size:{big}px;line-height:1.2;font-weight:{750 if zh else 780};letter-spacing:{'.01em' if zh else '-.035em'}}}
.big.low{{bottom:{L['sub'] + 8}px}} .big.top{{top:{L['top'] + 8}px}} .big.mid{{top:50%;transform:translateY(-50%)}} .big.centre{{top:50%;transform:translateY(-50%);text-align:center}} .big.lowc{{bottom:{L['sub'] + 8}px;text-align:center}}
.dark{{color:#F6F0E4;text-shadow:0 0 {big * .5:.0f}px rgba(12,9,6,.4)}} .light{{color:#1C1B1F}}
.cap{{position:absolute;left:{L['x']}px;right:{L['x']}px;font-size:{sub}px;line-height:1.4;font-weight:{500 if zh else 550};letter-spacing:{'.03em' if zh else '-.01em'}}}
.cap.low{{bottom:{L['sub'] + 6}px}} .cap.top{{top:{L['top'] + 8}px}} .cap.lowc{{bottom:{L['sub'] + 6}px;text-align:center}} .cap.right{{text-align:right;bottom:{L['sub'] + 6}px}}
.end{{position:absolute;left:{L['x']}px;right:{L['x']}px;top:{L['end']}px;text-align:center;color:#1C1B1F}}
.end h1{{font-size:{end}px;line-height:1.2;font-weight:{760 if zh else 780};letter-spacing:{'.012em' if zh else '-.035em'}}}
.end .two{{font-size:{end * .84:.0f}px}} .end .mark{{margin-top:{end * .46:.0f}px}} .end .mark img{{height:{end * .62:.0f}px;display:inline-block}}
.end .more{{text-wrap:balance;margin-top:{end * .24:.0f}px;font-size:{L['small'] * .98:.0f}px;font-weight:500;color:#4A4640;letter-spacing:{'.04em' if zh else '-.005em'}}}
.foot{{position:absolute;left:{L['x']}px;right:{L['x']}px;bottom:{L['foot']}px;text-align:center;text-wrap:balance;font-size:{L['small'] * .9:.0f}px;line-height:1.5;color:#55514B;letter-spacing:{'.02em' if zh else '0'}}}
</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="{seconds}" data-width="{W}" data-height="{H}" data-fps="{fps}">
{chr(10).join(clips)}
</div><script>
const tl=gsap.timeline({{paused:true}});
{chr(10).join(motion)}
window.__timelines=window.__timelines||{{}};window.__timelines["main"]=tl;
</script></body></html>'''
    os.makedirs(os.path.join(out, 'fonts'), exist_ok=True)
    os.makedirs(os.path.join(out, 'lib'), exist_ok=True)
    for f in files:
        shutil.copy(f, os.path.join(out, 'fonts'))
    shutil.copy(PIXEL, os.path.join(out, 'fonts', 'pixel.ttf'))
    shutil.copy(GSAP, os.path.join(out, 'lib', 'gsap.min.js'))
    shutil.copy(MARK, os.path.join(out, 'mark.svg'))
    with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(page)
    return out


def items_of(cut, lang, ratio):
    """Items of a cut that belong to this language and to this ratio ("only": list of ratios)."""
    return [i for i in cut.get('type', []) if (i['k'] == 'ai' or i.get(lang)) and ratio in i.get('only', [ratio])]


def render(items, seconds, lang, ratio, out, workers=3):
    """PNG files 0-based in <out>/png; returns the sorted list. Rendered again only when the project changed."""
    old = open(os.path.join(out, 'index.html'), encoding='utf-8').read() if os.path.exists(os.path.join(out, 'index.html')) else ''
    project(items, seconds, lang, ratio, out)
    png = os.path.join(out, 'png')
    want = round(seconds * 24)
    have = sorted(f for f in os.listdir(png) if f.endswith('.png')) if os.path.isdir(png) else []
    if len(have) >= want and old == open(os.path.join(out, 'index.html'), encoding='utf-8').read():
        return [os.path.join(png, f) for f in have]
    if os.path.isdir(png):
        shutil.rmtree(png)
    r = subprocess.run(['hyperframes', 'render', out, '--format', 'png-sequence', '-o', png, '-w', str(workers), '--no-browser-gpu', '--quiet'], capture_output=True, text=True,
                       env=dict(os.environ, HOME=os.environ.get('LAUNCH_HF_HOME', os.environ['HOME'])))
    have = sorted(f for f in os.listdir(png) if f.endswith('.png')) if os.path.isdir(png) else []
    if len(have) < want:
        raise SystemExit(f'type: {len(have)} of {want} pictures\n{(r.stdout + r.stderr)[-1500:]}')
    return [os.path.join(png, f) for f in have]


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    film = json.load(open(a[0], encoding='utf-8'))
    cut = film['cuts'][a[1]]
    if '--html' in sys.argv:
        print(project(items_of(cut, a[2], a[3]), cut['seconds'], a[2], a[3], a[4]))
    else:
        print(len(render(items_of(cut, a[2], a[3]), cut['seconds'], a[2], a[3], a[4])), 'pictures')
