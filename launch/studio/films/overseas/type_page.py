"""The type of "Small things count.": one page in the design of the landing page, captured picture by picture with transparency.

    python3 type_page.py <cut> <lang> <ratio> <out folder> [--scale=2/3] [--html]        --html writes the page only

Fonts, colours and weights are those of launch/site (its tokens.css is part of the page, its two font files are used as they
are). A diary line stands here as it stands there: save slot in the pixel face, a short title, the line. The person says the
line, so it comes sentence by sentence, never more than two rows. Slot, title and the first row of words keep one place in the
whole film: the eye always knows where the next sentence begins.

What is said and when stands in edit.json; where it stands and how large it is stands in LAYOUT below. Numbers are pixels of the
1080 line picture. --scale=2/3 draws the page again for 1280 x 720 (nothing is scaled down as a picture, therefore the pixel
face keeps its whole multiples: 3 x 12 px there, 2 x 12 px here).

In a line "|" is a break in both formats, "¦" a break in the portrait format only; {"16x9": 0.95} after it makes it a little smaller there.
The first label is set so that its characters, from the top of the d to the foot of the g, are at least 5 percent of the short side
high; the small print of the closing has capitals of at least 1.9 percent.

Capture: film/bin/capture.cjs, which takes only the pictures that change (HYPERFRAMES_BROWSER_PATH or CHROME, LAUNCH_NODE,
LAUNCH_GSAP as for the other films).
"""
import html
import json
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(HERE, '..', '..', '..', 'site', 'src')
CAPTURE = os.path.join(HERE, '..', '..', 'film', 'bin', 'capture.cjs')
GSAP = os.environ.get('LAUNCH_GSAP', '')
FPS = 24
SIZE = {'16x9': (1920, 1080), '9x16': (1080, 1920)}

# x: left edge of all type; foot: distance of the second row of words from the lower edge; say: size of the words;
# title, tag: size of title and pixel face (a multiple of 12); row: title beside the slot instead of below it; label: size of the first label;
# aside: size of the quiet label, corner: where it stands, clear of every head (on the page it is the upper right corner);
# head: size of the closing line, its top; name: size of name and price; small: size of the small print, its foot (or its top), its width
LAYOUT = {
    '16x9': dict(x=96, foot=54, say=46, title=35, tag=36, row=False, label=57, aside=24, corner='left',
                 head=124, head_top=262, name=34, small=29, small_foot=52, small_wide=1190),
    '9x16': dict(x=72, foot=150, say=57, title=43, tag=36, row=True, label=60, aside=27, corner='right',
                 head=136, head_top=236, name=38, small=29, small_foot=120, small_wide=936),
}
# the cut for advertising in portrait: everything between 250 and about 1530 pixels, because platforms lay their buttons over the rest
# (the French and Spanish translation of the last notice goes on to 1600); the card stands higher there, see "shift" in edit.json
LAYOUT_OF = {('15', '9x16'): dict(foot=392, head_top=250, head=116, name=36, small_top=1296)}
INK, PAPER = '#1C1B1F', '#F8F6F3'
LSB = {'A': 4, 'V': 4, 'U': 49, 'L': 49}                                       # left margin of a headline's first letter, thousandths of an em (site: parts.mjs)


def edit():
    return json.load(open(os.path.join(HERE, 'edit.json'), encoding='utf-8'))


def esc(s):
    return html.escape(s, quote=False)


def rows(s, ratio):
    s = s.replace('¦', '|' if ratio == '9x16' else ' ')
    return ''.join(f'<span class="l">{esc(x.strip())}</span>' for x in s.split('|'))


def letters(s):
    return ''.join(f'<i>{esc(c) if c != " " else "&nbsp;"}</i>' for c in s)


def layout(cut, ratio):
    return dict(LAYOUT[ratio], **LAYOUT_OF.get((cut, ratio), {}))


def page(E, cut, lang, ratio, k=1.0):
    """The page as text. k: scale of all lengths."""
    W, H = SIZE[ratio]
    L, C = layout(cut, ratio), E['cuts'][cut]
    p = lambda v: f'{round(v * k, 3):g}px'                                     # noqa: E731
    clips, go, n = [], [], 0
    frame = lambda t: round(t * FPS) / FPS                                     # type and picture change with the same frame   # noqa: E731

    def clip(kind, at, to, inner, style=''):
        nonlocal n
        n += 1
        at, to = frame(at), frame(min(to, C['seconds']))
        clips.append(f'<div id="c{n}" class="clip {kind}" data-start="{at:.6f}" data-duration="{to - at:.6f}" data-track-index="{n}"{f" style={chr(34)}{style}{chr(34)}" if style else ""}>{inner}</div>')
        return f'#c{n}'

    show = lambda q, at, d=.17: go.append(f'tl.fromTo("{q}",{{opacity:0}},{{opacity:1,duration:{d},ease:"none"}},{at:.3f});')   # noqa: E731
    hide = lambda q, at, d=.13: go.append(f'tl.to("{q}",{{opacity:0,duration:{d},ease:"none"}},{at - d:.3f});')              # noqa: E731

    cuts = {round(v['at'], 3) for v in C['video'] if not v.get('fade')}           # at a straight cut type comes and goes with the picture
    a, z = C['label']
    c = clip('label', a, z, f'<span class="l">{esc(E["label"][lang])}</span>')
    hide(c + ' .l', z, .25)
    c = clip('aside l', z, C['entries'][-1][2], esc(E['aside'][lang]))
    show(c, z, .25)
    hide(c, C['entries'][-1][2])
    for i, (scene, at, to) in enumerate(C['entries']):
        s = E['scenes'][scene]
        title = f'<span class="title l">{esc(s[lang])}</span>'
        tag = f'<span class="tag"><span>{letters(E["slot"][lang] + " " + str(i + 1))}</span><span>{letters(s["time"])}</span></span>'
        c = clip('entry', at, to, f'<div class="meta">{tag}{title if L["row"] else ""}</div>' + ('' if L['row'] else title))
        if round(at, 3) not in cuts:
            show(f'{c} .tag', at, .2)
        go.append(f'tl.set("{c} .tag i",{{opacity:0}},{at:.3f});tl.to("{c} .tag i",{{opacity:1,duration:.001,stagger:{1 / FPS:.4f},ease:"none"}},{at + .04:.3f});')
        show(f'{c} .title', at + .29, .25)
        if round(to, 3) not in cuts:
            hide(c, to)
    for at, to, s, *own in C['lines'][lang]:
        f = own[0].get(ratio, 1) if own else 1                                 # a row that is a little too long for its place
        c = clip('say', at, to, rows(s, ratio), f'font-size:{p(L["say"] * f)}' if f != 1 else '')
        show(c, at)
        if round(to, 3) not in cuts:
            hide(c, to)
    q, e = E['close'], C['close']
    c = clip('close', e['head'], C['seconds'], f'<h1 style="--lsb:{LSB.get(q["head"][lang][0], 49) / 1000}">' + ''.join(f'<span class="o"><span class="l">{esc(x)}</span></span>' for x in q['head'][lang].split('|')) + '</h1>'
             f'<p class="name l">{esc(q["name"])}</p><p class="price l">{esc(q["price"][lang])}</p>')
    go.append(f'tl.fromTo("{c} h1 .l",{{yPercent:106}},{{yPercent:0,duration:.55,stagger:.10,ease:"power3.out"}},{e["head"]:.3f});')
    show(f'{c} .name', e['name'], .35)
    show(f'{c} .price', e['name'] + .08, .35)
    c = clip('small', e['small'], C['seconds'], ''.join(f'<p><span class="l"{" lang=" + chr(34) + "en" + chr(34) if i == "en" else ""}>{esc(x)}</span></p>' for i, x in q['small'][lang]))
    if e.get('small_fade', .35):
        show(c, e['small'], e.get('small_fade', .35))
    px = L['tag'] / 12
    css = f'''
@font-face{{font-family:Inter;src:url(fonts/inter-var.woff2) format("woff2");font-weight:400 850}}
@font-face{{font-family:"Fusion Pixel";src:url(fonts/fusion-pixel-12.woff2) format("woff2")}}
*{{box-sizing:border-box}} html,body{{margin:0;width:{p(W)};height:{p(H)};overflow:hidden;background:transparent}}
body{{font-family:var(--font);font-optical-sizing:auto;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;color:{PAPER}}}
i{{font-style:normal}} p,h1{{margin:0}} .clip{{position:absolute}} .l{{white-space:nowrap}}
.label,.entry,.say,.close,.small{{left:{p(L['x'])}}}
.say{{top:{p(H - L['foot'] - 2 * 1.21 * L['say'])};font-size:{p(L['say'])};line-height:{p(1.21 * L['say'])};font-weight:560;letter-spacing:-.019em;{shadow(L['say'] * k)}}}
.say .l{{display:block;width:max-content}}
.entry{{bottom:{p(L['foot'] + 2 * 1.21 * L['say'] + 14)};{shadow(L['title'] * k)}}}
.meta{{display:flex;align-items:center;gap:{p(22)};height:{p(20 * px)}}}
.tag{{display:inline-flex;align-items:center;gap:{p(12 * px)};height:{p(20 * px)};padding:{p(2 * px)} {p(6 * px)};border-radius:{p(2 * px)};font:400 {p(12 * px)}/{p(16 * px)} "Fusion Pixel";
 letter-spacing:0;font-kerning:none;font-variant:none;text-transform:uppercase;white-space:nowrap;color:{PAPER};background:{INK};text-shadow:none;-webkit-font-smoothing:none}}
.title{{display:block;font-size:{p(L['title'])};line-height:1.22;font-weight:var(--w-h3);letter-spacing:var(--track-h3);color:rgb(248 246 243/.92);{'' if L['row'] else f"margin-top:{p(10)};"}}}
.aside{{{L['corner']}:{p(26)};top:{p(26)};padding:{p(L['aside'] * .30)} {p(L['aside'] * .52)} {p(L['aside'] * .34)};border-radius:{p(4)};font-size:{p(L['aside'])};line-height:1.2;font-weight:500;letter-spacing:.004em;
 color:#F6F3F0;background:rgb(28 27 31/.58)}}
.label{{bottom:{p(L['foot'] + 2 * 1.21 * L['say'] + 8)};font-size:{p(L['label'])};line-height:1.21;font-weight:700;letter-spacing:-.036em;{shadow(L['label'] * k)}}}
.close{{top:{p(L['head_top'])};color:{INK}}}
.close h1{{font-size:{p(L['head'])};font-weight:var(--w-h1);line-height:1;letter-spacing:var(--track-h1);margin-left:calc(var(--lsb)*-1em + {p(1)})}}
.close .o{{display:block;overflow:hidden;padding:.04em .08em .17em 0;margin:-.04em 0 -.19em}} .close .o .l{{display:block;width:max-content}}
.name{{margin-top:{p(L['head'] * .40)};font-size:{p(L['name'] * 1.12)};line-height:1.3;font-weight:760;letter-spacing:-.02em}}
.price{{margin-top:{p(4)};font-size:{p(L['name'])};line-height:1.35;font-weight:520;letter-spacing:-.008em;color:#3A3634}}
.small{{{'top:' + p(L['small_top']) if 'small_top' in L else 'bottom:' + p(L['small_foot'])};width:{p(L['small_wide'])};font-size:{p(L['small'])};line-height:1.34;font-weight:460;letter-spacing:-.002em;color:#3A3634}}
.small .l{{display:block;white-space:normal;text-wrap:balance}} .small p+p{{margin-top:{p(L['small'] * .42)}}}'''
    return f'''<!doctype html><html lang="{lang}"><head><meta charset="UTF-8"/><script src="lib/gsap.min.js"></script><link rel="stylesheet" href="tokens.css"/><style>{css}
</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="{C['seconds']}" data-width="{round(W * k)}" data-height="{round(H * k)}" data-fps="{FPS}">
{chr(10).join(clips)}
</div><script>
const tl=gsap.timeline({{paused:true}});
{chr(10).join(go)}
window.__timelines={{main:tl}};
</script></body></html>'''


def shadow(size):
    """Soft and wide, so that it is not seen as a shadow."""
    return f'text-shadow:0 0 {size * .62:.1f}px rgb(18 14 11/.42),0 {size * .02:.1f}px {size * .10:.1f}px rgb(18 14 11/.40);'


def project(E, cut, lang, ratio, out, k=1.0):
    os.makedirs(os.path.join(out, 'fonts'), exist_ok=True)
    os.makedirs(os.path.join(out, 'lib'), exist_ok=True)
    for f in ('inter-var.woff2', 'fusion-pixel-12.woff2'):
        shutil.copy(os.path.join(SITE, 'assets', 'fonts', f), os.path.join(out, 'fonts', f))
    shutil.copy(os.path.join(SITE, 'styles', 'tokens.css'), out)
    shutil.copy(GSAP, os.path.join(out, 'lib', 'gsap.min.js'))
    s = page(E, cut, lang, ratio, k)
    with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(s)
    return s


def render(E, cut, lang, ratio, out, k=1.0):
    """PNG files in <out>/png, one for every film frame (equal ones are links). Captured again only when the page has changed."""
    png, done = os.path.join(out, 'png'), os.path.join(out, 'done.html')
    s, want = project(E, cut, lang, ratio, out, k), round(E['cuts'][cut]['seconds'] * FPS)
    s += open(os.path.join(out, 'tokens.css'), encoding='utf-8').read()
    have = sorted(f for f in os.listdir(png) if f.endswith('.png')) if os.path.isdir(png) else []
    if len(have) == want and os.path.exists(done) and open(done, encoding='utf-8').read() == s:
        return [os.path.join(png, f) for f in have]
    if os.path.isdir(png):
        shutil.rmtree(png)
    r = subprocess.run(['node', CAPTURE, 'render', out, '--format', 'png-sequence', '-o', png], capture_output=True, text=True)
    have = sorted(f for f in os.listdir(png) if f.endswith('.png')) if os.path.isdir(png) else []
    if len(have) != want:
        raise SystemExit(f'type: {len(have)} of {want} pictures\n{(r.stdout + r.stderr)[-1500:]}')
    with open(done, 'w', encoding='utf-8') as f:
        f.write(s)
    print(f'type {cut} {lang} {ratio} x{k:.2f}: {r.stdout.strip()}', flush=True)
    return [os.path.join(png, f) for f in have]


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    o = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    q = [float(x) for x in re.split('/', o.get('scale', '1'))]
    args = (edit(), a[0], a[1], a[2], a[3], q[0] / q[1] if len(q) > 1 else q[0])
    print(len(project(*args)) if 'html' in o else len(render(*args)))
