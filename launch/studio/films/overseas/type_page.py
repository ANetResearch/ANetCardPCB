"""The type of "Small things count.": one page in the design of the landing page, captured picture by picture with transparency.

    python3 type_page.py <cut> <lang> <ratio> <out folder> [--scale=2/3] [--labels] [--html]        --html writes the page only

Fonts, colours and weights are those of launch/site (its tokens.css is part of the page, its two font files are used as they
are). A diary line stands here as it stands there: save slot in the pixel face, a short title, the line. The person says the
line, so it comes sentence by sentence, never more than two rows. Slot, title and the first row of words keep one place in the
whole film: the eye always knows where the next sentence begins. Type changes with a picture and stands complete at once.

What is said and when stands in edit.json; where it stands and how large it is stands in LAYOUT below. Numbers are pixels of the
1080 line picture. --scale=2/3 draws the page again for 1280 x 720 (nothing is scaled down as a picture, therefore the pixel
face keeps its whole multiples: 3 x 12 px there, 2 x 12 px here).

In a line "|" is a break in both formats, "¦" a break in the portrait format only; {"16x9": 0.95} after it makes it a little smaller there.

--labels adds the two notices on generated content for platforms that ask for them in the picture ("label" and "aside" in edit.json): the
first one during the first seconds, its characters at least 5 percent of the short side high, then the small one until the last scene.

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
# title, tag: size of title and pixel face (a multiple of 12); row: title beside the slot instead of below it;
# head: size of the closing line, its top; name, more: size of the name and of the address below it;
# label: size of the first notice, gap: its distance from the words; aside: size of the small one, corner, aside_top: where it stands (--labels)
LAYOUT = {
    '16x9': dict(x=96, foot=54, say=46, title=35, tag=36, row=False, head=108, head_top=345, name=38, more=33,
                 label=58, gap=20, aside=24, corner='left', aside_top=24),
    '9x16': dict(x=72, foot=374, say=57, title=43, tag=36, row=True, head=114, head_top=244, name=44, more=38,
                 label=58, gap=35, aside=36, corner='right', aside_top=24),
}
# Portrait: what must be read stands between 250 and 1550 pixels, because platforms lay their buttons and captions over the rest.
TIGHT = {('16x9', 'es'): (58, -.060)}                                           # size and tracking of the longest notice: it ends before the loaf begins
INK, PAPER = '#1C1B1F', '#F8F6F3'
LSB = {'A': 4, 'V': 4, 'U': 49, 'L': 49}                                       # left margin of a headline's first letter, thousandths of an em (site: parts.mjs)


def edit():
    return json.load(open(os.path.join(HERE, 'edit.json'), encoding='utf-8'))


def esc(s):
    return html.escape(s, quote=False)


def rows(s, ratio):
    s = s.replace('¦', '|' if ratio == '9x16' else ' ')
    return ''.join(f'<span class="l">{esc(x.strip())}</span>' for x in s.split('|'))


def page(E, cut, lang, ratio, k=1.0, labels=False):
    """The page as text. k: scale of all lengths; labels: with the notices on generated content."""
    W, H = SIZE[ratio]
    L, C = LAYOUT[ratio], E['cuts'][cut]
    p = lambda v: f'{round(v * k, 3):g}px'                                     # noqa: E731
    clips, go, n = [], [], 0
    frame = lambda t: round(t * FPS) / FPS                                     # type and picture change with the same frame   # noqa: E731

    def clip(kind, at, to, inner, style=''):
        nonlocal n
        n += 1
        at, to = frame(at), frame(min(to, C['seconds']))
        clips.append(f'<div id="c{n}" class="clip {kind}" data-start="{at:.6f}" data-duration="{to - at:.6f}" data-track-index="{n}"{f" style={chr(34)}{style}{chr(34)}" if style else ""}>{inner}</div>')
        return f'#c{n}'

    show = lambda q, at, d: go.append(f'tl.fromTo("{q}",{{opacity:0}},{{opacity:1,duration:{d},ease:"none"}},{frame(at):.6f});')   # noqa: E731

    first = 0
    if labels:
        first, last = E['label_until'], C['entries'][-1][2]
        clip('label', 0, first, f'<span class="l">{esc(E["label"][lang])}</span>')
        clip('aside l', first, last, esc(E['aside'][lang]))
    cuts = {round(v['at'], 3) for v in C['video']}                             # at a cut type comes and goes with the picture
    for scene, at, to in C['entries']:                                         # an entry keeps its slot in every cut
        s, at = E['scenes'][scene], max(at, first)
        title = f'<span class="title l">{esc(s[lang])}</span>'
        tag = f'<span class="tag"><span>{esc(E["slot"][lang])} {list(E["scenes"]).index(scene) + 1}</span><span>{esc(s["time"])}</span></span>'
        c = clip('entry', at, to, f'<div class="meta">{tag}{title if L["row"] else ""}</div>' + ('' if L['row'] else title))
        if round(at, 3) not in cuts:
            show(c, at, .3)
    for at, to, s, *own in C['lines'][lang]:
        f = own[0].get(ratio, 1) if own else 1                                 # a row that is a little too long for its place
        clip('say', at, to, rows(s, ratio), f'font-size:{p(L["say"] * f)}' if f != 1 else '')
    q, e = E['close'], C['close']
    c = clip('close', e['head'], C['seconds'], f'<h1 style="--lsb:{LSB.get(q["head"][lang][0], 49) / 1000}">' + ''.join(f'<span class="o"><span class="l">{esc(x)}</span></span>' for x in q['head'][lang].split('|')) + '</h1>'
             f'<div class="more"><p class="name l">{esc(q["name"])}</p><p class="address l">{esc(q["address"])}</p></div>')
    go.append(f'tl.fromTo("{c} h1 .l",{{yPercent:106}},{{yPercent:0,duration:.6,stagger:.10,ease:"power3.out"}},{frame(e["head"]):.6f});')
    show(f'{c} .more', e['more'], .4)
    px = L['tag'] / 12
    size, track = TIGHT.get((ratio, lang), (L['label'], -.042))
    css = f'''
@font-face{{font-family:Inter;src:url(fonts/inter-var.woff2) format("woff2");font-weight:400 850}}
@font-face{{font-family:"Fusion Pixel";src:url(fonts/fusion-pixel-12.woff2) format("woff2")}}
*{{box-sizing:border-box}} html,body{{margin:0;width:{p(W)};height:{p(H)};overflow:hidden;background:transparent}}
body{{font-family:var(--font);font-optical-sizing:auto;font-kerning:normal;font-synthesis:none;-webkit-font-smoothing:antialiased;color:{PAPER}}}
i{{font-style:normal}} p,h1{{margin:0}} .clip{{position:absolute}} .l{{white-space:nowrap}}
.label,.entry,.say,.close{{left:{p(L['x'])}}}
.say{{top:{p(H - L['foot'] - 2 * 1.21 * L['say'])};font-size:{p(L['say'])};line-height:{p(1.21 * L['say'])};font-weight:560;letter-spacing:-.019em;{shadow(L['say'] * k)}}}
.say .l{{display:block;width:max-content}}
.entry{{bottom:{p(L['foot'] + 2 * 1.21 * L['say'] + 14)};{shadow(L['title'] * k)}}}
.meta{{display:flex;align-items:center;gap:{p(22)};height:{p(20 * px)}}}
.tag{{display:inline-flex;align-items:center;gap:{p(12 * px)};height:{p(20 * px)};padding:{p(2 * px)} {p(6 * px)};border-radius:{p(2 * px)};font:400 {p(12 * px)}/{p(16 * px)} "Fusion Pixel";
 letter-spacing:0;font-kerning:none;font-variant:none;text-transform:uppercase;white-space:nowrap;color:{PAPER};background:{INK};text-shadow:none;-webkit-font-smoothing:none}}
.title{{display:block;font-size:{p(L['title'])};line-height:1.22;font-weight:var(--w-h3);letter-spacing:var(--track-h3);color:rgb(248 246 243/.92);{'' if L['row'] else f"margin-top:{p(10)};"}}}
.aside{{{L['corner']}:{p(24)};top:{p(L['aside_top'])};padding:{p(L['aside'] * .30)} {p(L['aside'] * .52)} {p(L['aside'] * .34)};border-radius:{p(4)};font-size:{p(L['aside'])};line-height:1.2;font-weight:500;letter-spacing:.004em;
 color:#F6F3F0;background:rgb(28 27 31/.58)}}
.label{{bottom:{p(L['foot'] + 2 * 1.21 * L['say'] + L['gap'])};font-size:{p(size)};line-height:1.21;font-weight:680;letter-spacing:{track}em;{shadow(size * k)}}}
.close{{top:{p(L['head_top'])};color:{INK}}}
.close h1{{font-size:{p(L['head'])};font-weight:var(--w-h1);line-height:1;letter-spacing:var(--track-h1);margin-left:calc(var(--lsb)*-1em + {p(1)})}}
.close .o{{display:block;overflow:hidden;padding:.04em .08em .17em 0;margin:-.04em 0 -.19em}} .close .o .l{{display:block;width:max-content}}
.name{{margin-top:{p(L['head'] * .46)};font-size:{p(L['name'])};line-height:1.3;font-weight:760;letter-spacing:-.02em}}
.address{{margin-top:{p(L['more'] * .22)};font-size:{p(L['more'])};line-height:1.42;font-weight:560;letter-spacing:-.010em;color:{INK}}}'''
    return f'''<!doctype html><html lang="{lang}"><head><meta charset="UTF-8"/><script src="lib/gsap.min.js"></script><link rel="stylesheet" href="tokens.css"/><style>{css}
</style></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="{C['seconds']}" data-width="{round(W * k)}" data-height="{round(H * k)}" data-fps="{FPS}">
{chr(10).join(clips)}
</div><script>
const tl=gsap.timeline({{paused:true}});
{chr(10).join(go)}
window.__timelines={{main:tl}};
</script></body></html>'''


def tokens(s):
    """The design tokens of the landing page that the type uses, with their values."""
    css = open(os.path.join(SITE, 'styles', 'tokens.css'), encoding='utf-8').read()
    return {v: re.findall(v + r'\s*:\s*([^;]+);', css) for v in sorted(set(re.findall(r'var\((--[\w-]+)\)', s)))}


def shadow(size):
    """Soft and wide, so that it is not seen as a shadow."""
    return f'text-shadow:0 0 {size * .62:.1f}px rgb(18 14 11/.42),0 {size * .02:.1f}px {size * .10:.1f}px rgb(18 14 11/.40);'


def project(E, cut, lang, ratio, out, k=1.0, labels=False):
    os.makedirs(os.path.join(out, 'fonts'), exist_ok=True)
    os.makedirs(os.path.join(out, 'lib'), exist_ok=True)
    for f in ('inter-var.woff2', 'fusion-pixel-12.woff2'):
        shutil.copy(os.path.join(SITE, 'assets', 'fonts', f), os.path.join(out, 'fonts', f))
    shutil.copy(os.path.join(SITE, 'styles', 'tokens.css'), out)
    shutil.copy(GSAP, os.path.join(out, 'lib', 'gsap.min.js'))
    s = page(E, cut, lang, ratio, k, labels)
    with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(s)
    return s


def render(E, cut, lang, ratio, out, k=1.0, labels=False):
    """PNG files in <out>/png, one for every film frame (equal ones are links). Captured again only when the page has changed."""
    png, done = os.path.join(out, 'png'), os.path.join(out, 'done.html')
    s, want = project(E, cut, lang, ratio, out, k, labels), round(E['cuts'][cut]['seconds'] * FPS)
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
    args = (edit(), a[0], a[1], a[2], a[3], q[0] / q[1] if len(q) > 1 else q[0], 'labels' in o)
    print(len(project(*args)) if 'html' in o else len(render(*args)))
