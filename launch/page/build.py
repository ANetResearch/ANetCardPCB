"""Build the campaign page: Chinese at the root, English under en/.

    python3 build.py <out folder> [--release=<URL of the release files>] [--booklet=<folder with manual-zh-a6.pdf and manual-en-a6.pdf>]

The out folder already holds films/, posters/ and music/ (../media/index.py fills it, and writes ../media/manifest.json, from which
the page takes its lists). Any number of films may be there; the page shows those it finds and names those that are missing. Needs
Python 3.10 or newer with Jinja2, Pillow for the small stills of the films, and ffmpeg for a still from the middle of a film.
Written: index.html, en/index.html, assets/, data/, pictures/, maker/, subtitles/, sounds/, booklet/ (if given). Run check.mjs afterwards.

content/text.txt           every short text of the page in both languages; keys beginning with js. go to the scripts
content/*.json, zh/, en/   films, series, names, notices, platforms, translations of the calendar, longer texts
templates/, styles/, scripts/   the page itself; styles are joined, scripts are copied as modules
marktext.py                turns the plan (Markdown) into HTML with links into the tools of the page
"""
import collections
import datetime
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

import jinja2
from markupsafe import Markup

HERE = os.path.dirname(os.path.abspath(__file__))
LAUNCH = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import marktext  # noqa: E402

SITE = 'https://anetresearch.github.io/ANetCardPCB/launch/'
REPO = 'https://github.com/ANetResearch/ANetCardPCB'
TREE = REPO + '/blob/main/launch/'
SIDES = {'a': ['save', 'films', 'posters', 'cards', 'booklet', 'music', 'sounds', 'making'], 'b': ['plan', 'calendar', 'copy', 'rules', 'downloads']}
RATIOS = ['16x9', '9x16', '3x4', '4x5', '1x1']
ONE = ('zh', 'en')
CARD = {'zh': 'https://card.agentnetwork.org.cn/', 'en': 'https://card.agentnetwork.org.cn/en/'}              # the page of the product, with the waiting list
PUBLISHED = '2026-12-24'                                                                                        # the day on which the films went online
NOTES = []


def note(*a):
    NOTES.append(' '.join(str(x) for x in a))


def read(*p):
    with open(os.path.join(*p), encoding='utf-8') as f:
        return f.read()


def load(*p):
    return json.loads(read(*p))


def write(out, name, data):
    """Write a file whole or not at all."""
    p = os.path.join(out, name)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    data = data.encode() if isinstance(data, str) else data
    with open(p + '.part', 'wb') as f:
        f.write(data)
    os.replace(p + '.part', p)


def compact(d):
    return json.dumps(d, ensure_ascii=False, separators=(',', ':'))


def whole(s):
    """Seconds as a player shows them: 21.5 is 0:21."""
    return int(s + .1)


def clock(s):
    s = int(s)
    return f'{s // 60}:{s % 60:02d}'


def texts():
    """content/text.txt -> {key: {zh, en}}"""
    out, key = collections.OrderedDict(), None
    for n, line in enumerate(read(HERE, 'content', 'text.txt').split('\n'), 1):
        if not line.strip() or line.startswith('#'):
            continue
        m = re.match(r'  (zh|en) (.*)$', line)
        if m and key:
            out[key][m[1]] = m[2].strip() if not key.startswith('js.') else m[2]
        elif re.match(r'[a-z]\w*(\.\w+)*$', line):
            key = line
            if key in out:
                note('text.txt: key twice:', key)
            out[key] = {}
        else:
            raise SystemExit(f'text.txt:{n}: {line}')
    for k, v in out.items():
        if set(v) != {'zh', 'en'}:
            raise SystemExit(f'text.txt: {k} needs zh and en')
    return out


# ---------------------------------------------------------------------------------------------------------------- media

def moment(out, f, second, index):
    """A picture from the middle of a film in place of its cover. Later than three seconds the film shows its label no more: then it is set as on a cover."""
    from PIL import Image
    with tempfile.TemporaryDirectory() as t:
        p = os.path.join(t, 'a.jpg')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(second), '-i', os.path.join(out, f['web']), '-frames:v', '1', '-q:v', '1', p], check=True)
        if f['ai'] and second > 3:
            index.label(p, f['lang'], f['id'])
        with Image.open(p) as a:
            return a.convert('RGB')


def touch_icon(out, avatar):
    """The avatar of the accounts as the icon of the page on the home screen of a phone."""
    try:
        from PIL import Image
        os.makedirs(os.path.join(out, 'assets'), exist_ok=True)
        with Image.open(os.path.join(out, avatar['file'])) as a:
            a.convert('RGB').resize((180, 180), Image.LANCZOS).save(os.path.join(out, 'assets', 'touch-icon.png'), optimize=True)
        return True
    except (ImportError, OSError, TypeError):
        return False


def stills(out, films, lines):
    """Small WebP stills for the wall, with the record on generated content: the cover of the film, or the moment that films.json names
    for a length of it. Without Pillow the covers are used."""
    try:
        from PIL import Image
        sys.path.insert(0, os.path.join(LAUNCH, 'media'))
        import index
    except ImportError:
        note('no Pillow: the wall uses the covers in full size')
        return
    changed = os.path.getmtime(os.path.join(HERE, 'content', 'films.json'))
    for f in films:
        second = lines[f['film']].get('still', {}).get(f['cut']) if f['web'] else None
        if second and not (shutil.which('ffmpeg') and os.path.exists(os.path.join(out, f['web']))):
            note('no ffmpeg or no film, so the cover stands on the wall:', f['id'])
            second = None
        src, dst = os.path.join(out, f['web'] if second else f['cover']), os.path.join(out, 'films', 'small', f['id'] + '.webp')
        if not os.path.exists(src):
            note('no cover:', f['cover'])
            continue
        old, a = max(os.path.getmtime(src), changed if second else 0), None
        for to, box in ((dst.replace('.webp', '-l.webp'), (1120, 960)), (dst, (720, 640))):
            if (to == dst or f['web']) and (not os.path.exists(to) or os.path.getmtime(to) < old):
                os.makedirs(os.path.dirname(to), exist_ok=True)
                if a is None:
                    a = moment(out, f, second, index) if second else Image.open(src).convert('RGB')
                b = a.copy()
                b.thumbnail(box, Image.LANCZOS)
                b.save(to + '.part', 'WEBP', quality=76, method=5, **(dict(xmp=index.xmp(f['id'])) if f['ai'] else {}))
                os.replace(to + '.part', to)
        f['thumb'] = f'films/small/{f["id"]}.webp'
        if f['web']:
            f['big'] = f'films/small/{f["id"]}-l.webp'


def sound_pack(out):
    """../media/sounds, written by ../studio/audio/sounds.py: the masters, the preview and an archive of all go to sounds/, the figures for scripts/sounds.js to data/."""
    src = os.path.join(LAUNCH, 'media', 'sounds')
    if not os.path.exists(os.path.join(src, 'sounds.json')):
        note('no sounds: run studio/audio/sounds.py')
        return None, '[]'
    pack, name, b = load(src, 'sounds.json'), 'ANet-Card-sounds', io.BytesIO()
    with zipfile.ZipFile(b, 'w') as z:                                          # stored, with one fixed date: the same sounds give the same archive
        for f in ['README.md', 'preview.mp3'] + [f'masters/{x["file"]}.flac' for s in pack['sounds'] for x in s['files']]:
            with open(os.path.join(src, f), 'rb') as g:
                d = g.read()
            z.writestr(zipfile.ZipInfo(f'{name}/{f}', (2026, 12, 25, 0, 0, 0)), re.sub(rb'\(\.\./\.\./', b'(' + TREE.encode(), d) if f.endswith('.md') else d)
            if not f.endswith('.md'):
                write(out, 'sounds/' + os.path.basename(f), d)
    write(out, f'sounds/{name}.zip', b.getvalue())
    pack['zip'], pack['mb'] = name + '.zip', round(len(b.getvalue()) / 1e6, 1)
    return pack, compact([[s['name'], s['source'], int(s['scale']), [[f['file'], f['seconds'], round(f['bytes'] / 1000), f['at'], f['shape']] for f in s['files']]] for s in pack['sounds']])


def sound_sheet(pack, lang):
    """What the template draws: groups with the outline of each sound, one bar for three of the figures in "shape"."""
    if not pack:
        return None
    groups = collections.OrderedDict()
    for s in pack['sounds']:
        shape = s['files'][0]['shape']
        v = [max(int(c, 36) for c in shape[i:i + 3]) for i in range(0, len(shape), 3)]
        bars = ''.join(f'M{3 * i + 1} {17 - h}v{2 * h}' for i, h in enumerate(max(1, round(x / 35 * 17)) for x in v))
        g = groups.setdefault(s['group'], dict(id=s['group'].lower(), name=s['group'] if lang == 'en' else s['groupZh'], ai=s['source'] == 'take', rows=[]))
        g['rows'].append(dict(name=s['name'], text=s[lang], file=s['files'][0]['file'], path=bars, w=3 * len(v)))
    return dict(groups=list(groups.values()), first=next(iter(groups.values()))['rows'][0], time=clock(pack['seconds']), zip=pack['zip'], mb=pack['mb'], n=len(pack['sounds']))


def asset_map():
    """Chapter 15 of the plan: what an asset is for, where, paid or not, and its notices. {asset or prefix: {zh: [...], en: [...]}}"""
    out = collections.OrderedDict()
    for lang in ONE:
        part = re.search(r'\n## 15\..*?(?=\n## 16\.)', read(LAUNCH, 'plan', f'plan.{lang}.md'), re.S)
        if not part:
            note('plan: chapter 15 not found in', lang)
            continue
        for row in re.findall(r'^\|(.+)\|\s*$', part[0], re.M)[2:]:
            c = [x.strip() for x in row.split('|')]
            if len(c) != 7:
                note('plan, chapter 15: row with', len(c), 'cells:', row[:60])
                continue
            for i in re.findall(r'`([^`]+)`', c[0]):
                if i.startswith('-'):                                                  # `ad-nanpie-15`、`-19`; `manual-01` to `-08`
                    first = re.findall(r'`([^`]+)`', c[0])[0]
                    i = re.sub(r'-\w+$', '', first) + i
                out.setdefault(i, {})[lang] = [c[1], c[2], c[3], c[4], c[5], c[6]]
    return out


def lookup(table, i):
    """The row of chapter 15 for an asset id: the longest prefix that fits, * included; cards-02 lies between cards-01 and cards-12."""
    best = None
    for k in table:
        p = k[:-1] if k.endswith('*') else k + '-'
        if i.startswith(p) and (best is None or len(k) > len(best)):
            best = k
    if not best:
        m = re.match(r'(cards|manual)-\d\d-', i)
        best = m and next((k for k in table if k.startswith(m[1] + '-01')), None)
    return best


def named(what=re.compile('GBA|Game Boy')):
    """Product posters and films whose own text names GBA: they need the trademark line, and paid placements use the other version."""
    folder = os.path.join(LAUNCH, 'posters', 'product')
    return {p['id'] for p in load(folder, 'posters.json')['items'] if what.search(read(folder, p['page']))} | {'keys-21'}


def about(table, i, lang, gba=()):
    """What chapter 15 says of one asset, in both languages: [use, channels, paid in China, paid abroad, [notices], other duties]."""
    key = lookup(table, i)
    if not key or set(table[key]) != {'zh', 'en'}:
        return None
    fits = lambda k: i.startswith(k[:-1] if k.endswith('*') else k + '-')  # noqa: E731
    row = [k for k in table if table[k] == table[key]]
    plain, gba = lambda s: s.replace('`', ''), re.sub(r'-(zh|en)-\d+x\d+$', '', i) in gba  # noqa: E731

    def own(cell, yes, no):
        """The part of a cell that speaks of this asset: “`a` 可以；`b` 不可” says 可以 for a."""
        m = re.fullmatch(r'(?:可以，|Yes, except )`([^`]+)`(?: 除外)?(?:（(.+)）| \((.+)\))?', cell)
        if m:
            return (no + (f'（{m[2]}）' if m[2] else f' ({m[3]})' if m[3] else '')) if fits(m[1]) else yes
        if re.search(r'提到 GBA 的海报除外|whose text names GBA', cell):
            return {'可以': '不可，请用投放版', 'Yes': 'No; use the ad version'}[yes] if gba else yes
        m = re.fullmatch(r'(?:只用|Only) `([^`]+)`', cell)
        if m and fits(m[1]):
            return yes
        parts = re.split(r'；|; ', cell)
        first = lambda p: (re.match(r'`([^`]+)`', p) or [0, ''])[1]  # noqa: E731
        if any(first(p) in row for p in parts):
            parts = [p for p in parts if first(p) not in row or any(fits(k) for k in re.findall(r'`([^`]+)`', p))]
            parts = [re.sub(r'^(?:`[^`]+`(?:、|, | and )?)+ ?', '', p) if first(p) in row else p for p in parts]
        s = plain(('；' if yes == '可以' else '; ').join(parts))
        return {'可以': '可以', 'yes': 'Yes', 'no': 'No'}.get(s, s)

    out = {}
    english = f'-{lang}-' == '-en-'
    people = english and not re.match(r'(keys|inside|colors|pixel|cards|manual|prod)-', i)                 # the last sentence of the chapter
    for n, yes, no in (('zh', '可以', '不可'), ('en', 'Yes', 'No')):
        what, use, where, cn, abroad, must = table[key][n]
        labels, more = [], []
        for token in re.split(r'[、；;,] ?', re.sub(r'（[^）]*）| \([^)]*\)', '', must)):
            k = next((v for rx, v in ((r'AI ?(人物|people)', 'ai-people'), (r'AI ?(产品|product)', 'ai-product'), (r'^AI$', 'ai'), (r'^(渲染|[Rr]ender)$', 'render')) if re.search(rx, token)), None)
            if 'GBA' in token:
                if gba:
                    labels.append('gba')
            elif not k:
                more.append(plain(token))
            elif (k != 'ai-people' or english) and k not in labels:
                labels.append(k)
        if people and 'ai-people' not in labels:
            labels.append('ai-people')
        cn, abroad = own(cn, yes, no), cn if abroad in ('同左', 'Same') else abroad
        nice = marktext.smart if n == 'en' else (lambda s: s)
        out[n] = [nice(own(use, yes, no)), nice(own(where, yes, no)), nice(cn), nice(own(abroad, yes, no)), labels, nice(('；' if n == 'zh' else '; ').join(more))]
    return out


def uses(calendar, copies):
    """{asset id: [[days], [copy ids]]}: where an asset is used."""
    out = collections.defaultdict(lambda: [[], []])
    for n, e in enumerate(calendar):
        for a in e['assets']:
            out[a][0].append([e['day'], e['channel'], e['copy'] or ''])
    for c in copies:
        for a in c['assets']:
            out[a][1].append(c['id'])
    return out


def media_json(manifest, calendar, copies, srts):
    table, used, known, gba = asset_map(), uses(calendar, copies), [], named()

    def info(i, lang):
        """The same row for many files: a number in a list."""
        a = about(table, i, lang, gba)
        if a and a not in known:
            known.append(a)
        return known.index(a) if a else None
    films = [dict(id=f['id'], film=f['film'], cut=f['cut'], lang=f['lang'], ratio=f['ratio'], s=int(re.match(r'\d+', f['cut'])[0]), t=whole(f['seconds']), web=f['web'], cover=f['cover'], thumb=f.get('thumb') or f['cover'], big=f.get('big'), mb=f['mb'], web_mb=f['web_mb'], master=f['master'],
                  srt=srts.get((f['film'], f['cut'], f['lang'], f['ratio'])), title=f['title'], ai=int(f['ai']), ad=int(f['paid']), info=info(f['id'], f['lang'])) for f in manifest['films']]
    posters = [dict(id=p['id'], series=p['page_series'], name=p['name'], lang=p['lang'], ratio=p['ratio'], w=p['w'], h=p['h'], ww=p['web_w'], wh=p['web_h'], title=p['title'], alt=p['alt'], file=p['file'], thumb=p['thumb'], kb=p['kb'], zip=p['archive'],
                    ai=int(p['series'] not in ('product', 'manual') and not re.search(r'(inside|board)$|^banner', p['name'])),                    # those covers show renderings only
                    info=info(p['id'], p['lang']), **(dict(tz=p['zh']['title'], az=p['zh']['alt']) if p.get('zh') else dict(te=p['en']['title'], ae=p['en']['alt']) if p.get('en') else {})) for p in manifest['posters']]
    ids = {x['id'] for x in films + posters}
    for a in sorted(set(used) - ids):
        note('used in calendar or copy, not in the manifest:', a)
    return films, posters, table, known, {a: u for a, u in used.items() if a in ids}


# ------------------------------------------------------------------------------------------------------------- calendar

def calendar_json(calendar, gated, copies, names, lang):
    """One list per language of the page: titles stay in the language of the text, everything about them is translated. miss: the notices
    of an entry that its text does not hold; fill: 1 the text has blanks for the facts of the day, 2 it is a draft to be rewritten;
    p: the entry waits for the photographs (gate P), shots: which ones."""
    stands = {c['id']: set(c.get('notices') or ()) for c in copies}
    table = load(HERE, 'content', 'calendar.json')[lang]
    nice = marktext.smart if lang == 'en' else (lambda s: s)
    say = lambda e, v: nice(tell(e, v)) if v else v  # noqa: E731
    tell = lambda e, v: v if not v or e['lang'] == lang or v in ('A', 'B', 'C', 'A / B', 'A / C') else table.get(v) or (note('calendar: no', lang, 'for:', v), v)[1]  # noqa: E731
    rows = []
    for e in calendar:
        r = dict(d=e['day'], t=e['time'], z=e['tz'], c=e['channel'], l=e['lang'], k=e['kind'], i=e['title'], copy=e['copy'], own=int(e['copy_status'] == 'owner'), a=e['assets'], goal=say(e, e['goal']), kpi=say(e, e['kpi']), who=say(e, e['who']),
                 aud=say(e, e['audience']), brief=nice(e['brief'][lang]), labels=e['labels'], h=e['hours'], ph=e['phase'])
        for a, b in (('link', 'link'), ('condition', 'if'), ('make', 'make')):
            if e.get(a):
                r[b] = say(e, e[a]) if a != 'link' else e[a]
        if e['paid']:
            r['paid'] = 1
            r['tier'] = ' '.join(str(e[x]) for x in ('test', 'variant') if e.get(x))
        if e['copy_status'] in ('fill-in', 'rewrite'):
            r['fill'] = 1 if e['copy_status'] == 'fill-in' else 2
        if e['gate'] == 'P':
            r['p'] = 1
            if e.get('needs'):
                r['shots'] = e['needs']
        rows.append(r)
    wait, last = [], ''
    for e in gated:
        cond = e['condition'][lang]
        last = cond = last if re.fullmatch(r'同上|(?:same )?as above', cond, re.I) else cond                    # every entry is opened on its own
        wait.append(dict(g=e['anchor'], d=e['day'], c=e['channel'], l=e['lang'], k=e['kind'], i=e['title'], copy=e['copy'], brief=nice(e['brief'][lang]), who=say(e, e['who']), labels=e['labels'], **{'if': nice(cond)}, **({'link': e['link']} if e.get('link') else {}), **({'shots': e['needs']} if e.get('needs') else {})))
    for r in rows + wait:
        if r['l'] == 'en' and r['i']:
            r['i'] = marktext.smart(r['i'])
        miss = [x for x in r['labels'] if x not in stands.get(r['copy'], ())]
        if miss:
            r['miss'] = miss
    n = 0 if lang == 'zh' else 1
    return dict(rows=rows, wait=wait, phases={k: v[n] for k, v in names['phase'].items()}, cities={k: v[n] for k, v in names['city'].items()}, anchors={k: v[n] for k, v in names['anchor'].items()})


# ----------------------------------------------------------------------------------------------------------------- copy

def copy_json(copies, names, text):
    """The texts of one language."""
    groups = {k: re.compile(v[2], re.I) for k, v in names['audience'].items()}
    rows = []
    for c in copies:
        if c['lang'] != text:
            continue
        a = [k for k, rx in groups.items() if rx.search(c['audience'])]
        if not a:
            note('copy: no audience group for', c['id'], c['audience'])
            a = ['all']
        r = dict(id=c['id'], c=c['channel'], k=c['kind'], aud=c['audience'], g=a, t=c['title'], tags=c['tags'], cta=c['cta'], link=c['link'], a=c['assets'], note=c['note'], body=c['body'], n=c['chars'], paid=int(c['paid']))
        if c.get('author'):
            r['by'] = c['author']
        if c.get('posted') and c['posted'] != c['body']:
            r['posted'] = c['posted']
        r['parts'], r['notices'] = c['parts'], c.get('notices') or []
        rows.append(r)
    return rows


def limits(channels, lang):
    """What the reader needs to know about a channel: name, limits, declaration; hash: tags are written #tag; inner: parts that are not posted."""
    n = 0 if lang == 'zh' else 1
    declare = load(HERE, 'content', 'platforms.json')
    out = {}
    for k, c in channels.items():
        if k.startswith('_'):
            continue
        out[k] = dict(name=c['name'][lang], title=c.get('title_max') or 0, body=c.get('body_max') or 0, parts=c.get('parts') or {}, x=int(c.get('count') == 'x-weighted'), hash=int(bool(c.get('tags_in_body'))), human=int(bool(c.get('human_only'))), inner=sorted({y for x in c.get('internal_parts') or () for y in x.split('|')}), say=(declare.get(k) or ['', ''])[n], region=c['region'])
        if k not in declare and k not in ('email', 'crowdfunding', 'press', 'reply', 'ads', 'creator', 'oneliner'):
            note('platforms.json: no declaration for', k)
    return out


# ----------------------------------------------------------------------------------------------------------------- page

def columns(n, ratio, want, least=4):
    """Columns of a contact sheet: as series.json has them for upright pictures, one more for 9:16, one less for 16:9. The same rule is in scripts/posters.js."""
    return max(min(want + {'9x16': 1, '16x9': -1}.get(ratio, 0), n), {'16x9': least - 1, '9x16': 5 if least == 4 else least}.get(ratio, least))


def cover_table(pictures, conf, lang):
    """Covers for films, notes and articles: one row per motif, one column per place; and the single pictures below it."""
    mine, seen = [p for p in pictures if p['page_series'] == 'covers'], set()
    cols = [dict(c, name=c[lang]) for c in conf['places'] if any(p['name'].startswith(c['at']) and p['ratio'] == c['ratio'] and p['lang'] == c['lang'] for p in mine)]
    cols.sort(key=lambda c: c['lang'] != lang)                                                        # the places of the language of the page come first
    rows = []
    for m in conf['motifs']:
        cells = []
        for c in cols:
            p = next((p for p in mine if p['name'] in [c['at'] + n for n in m['names']] and p['ratio'] == c['ratio'] and p['lang'] == c['lang']), None)
            cells.append(dict(place=c['name'], p=p))
            seen.add(p and p['id'])
        if any(c['p'] for c in cells):
            rows.append(dict(name=m[lang], cells=cells))
    rest = [p for p in mine if p['id'] not in seen]
    for p in rest:
        if p['name'].startswith(('thumb-', 'wx-', 'xhs-')):
            note('series.json: no row for cover', p['id'])
    return dict(cols=cols, rows=rows, rest=sorted(rest, key=lambda p: (p['lang'] != lang, p['name'])), n=len(mine))


def tune(d, lang):
    """The melody of the main film as a drawing, one part for each half of the verse: what she sang in ink, what her daughter sang in wine."""
    names = re.findall('.', d['zh']) if lang == 'zh' else d['en'].split()
    w, step, out = 40, 11, [[], []]
    for i, (n, name) in enumerate(zip(d['notes'], names)):
        out[i // 7].append(dict(n=n, x=i % 7 * w, y=2 + (5 - n) * step, w=w * (2 if i % 7 == 6 else 1) - 5, name=name, hers=i >= d['hers']))
    return dict(w=8 * w - 5, h=6 * step + 22, nh=step - 2, parts=out, lines=[2 + step * k + (step - 2) / 2 for k in range(6)])


def record(t, lang, film, line):
    """What search engines read (schema.org): this page, the product it speaks of with its own address, and the main film."""
    code = 'zh-CN' if lang == 'zh' else 'en'
    d = {'@context': 'https://schema.org', '@type': 'WebPage', 'url': SITE + ('en/' if lang == 'en' else ''), 'name': t('meta.title'), 'description': t('meta.description'), 'inLanguage': code,
         'about': {'@type': 'Thing', 'name': 'ANet Card', 'url': CARD[lang], 'description': t('foot.about')},
         'publisher': {'@type': 'Organization', 'name': 'ANetResearch', 'url': REPO.rsplit('/', 1)[0]}, 'license': 'https://creativecommons.org/licenses/by-sa/4.0/'}
    if film:
        d['video'] = {'@type': 'VideoObject', 'name': film['title'], 'description': line, 'thumbnailUrl': SITE + film['cover'], 'contentUrl': SITE + film['web'], 'uploadDate': PUBLISHED, 'duration': f'PT{whole(film["seconds"])}S', 'inLanguage': code}
    return Markup(compact(d).replace('</', '<\\/'))


def main():
    opts = dict((x[2:].split('=', 1) + ['1'])[:2] for x in sys.argv[1:] if x.startswith('--'))
    args = [x for x in sys.argv[1:] if not x.startswith('--')]
    if not args:
        raise SystemExit(__doc__)
    out = os.path.abspath(args[0])
    T, manifest, save, names = texts(), load(LAUNCH, 'media', 'manifest.json'), load(HERE, 'content', 'save.json'), load(HERE, 'content', 'names.json')
    lines, series = load(HERE, 'content', 'films.json'), load(HERE, 'content', 'series.json')['series']
    calendar, gated, copies, channels = load(LAUNCH, 'plan', 'calendar.json'), load(LAUNCH, 'plan', 'gated.json'), load(LAUNCH, 'copy', 'copy.json'), load(LAUNCH, 'copy', 'channels.json')
    labels = load(HERE, 'content', 'labels.json')
    films, pictures = manifest['films'], manifest['posters']
    for x in films + pictures:
        if x['lang'] == 'en':
            x.update({k: marktext.smart(x[k]) for k in ('title', 'alt') if x.get(k)})
    if opts.get('release'):
        for f in films:
            f['master'] = f'{opts["release"]}/{f["id"]}.mp4'
    release = next((f['master'].rsplit('/', 1)[0] for f in films if f.get('master')), REPO + '/releases/download/launch-2026-12')
    named_in = {}                                                                                      # what the pictures of ../posters/world are called in the other language
    for n in ('posters.json', 'covers.json'):
        for x in load(LAUNCH, 'posters', 'world', n)['items']:
            for r in x['ratios']:
                for l in ONE:
                    named_in[x['id'], r, l] = {k: marktext.smart(x[k][l]) if l == 'en' else x[k][l] for k in ('title', 'alt')}
    for p in pictures:
        s = next((s for s in series if p['name'].startswith(tuple(s['names']))), None)
        if not s:
            note('no series for picture', p['id'])
        p['page_series'] = s['id'] if s else 'covers'
        other = 'en' if p['lang'] == 'zh' else 'zh'
        if (p['name'], p['ratio'], other) in named_in:                                                 # these exist in one language only; the other page names them in its own
            p[other] = named_in[p['name'], p['ratio'], other]
    for f in films:
        if f['film'] not in lines:
            note('films.json: no line for', f['film'])
            lines[f['film']] = dict(use='scene' if f['film'].startswith('ad-') else 'idea', zh='', en='')
    stills(out, films, lines)
    touch = touch_icon(out, next((p for p in pictures if p['name'] == 'avatar'), None))

    # subtitles: <film>-<cut>-<lang>.srt, or one for each ratio
    srts, srt_dir = {}, os.path.join(LAUNCH, 'media', 'subtitles')
    for f in films:
        for n in (f'{f["film"]}-{f["cut"]}-{f["lang"]}-{f["ratio"]}.srt', f'{f["film"]}-{f["cut"]}-{f["lang"]}.srt') + tuple(f'{f["film"]}-{f["cut"]}-{f["lang"]}-{r}.srt' for r in ('9x16', '16x9')):
            if os.path.exists(os.path.join(srt_dir, n)):
                srts[f['film'], f['cut'], f['lang'], f['ratio']] = 'subtitles/' + n
                break
        else:
            note('no subtitles for', f['id'])
    for n in sorted(os.listdir(srt_dir)):
        if n.endswith('.srt'):
            write(out, 'subtitles/' + n, open(os.path.join(srt_dir, n), 'rb').read())

    booklet = {}
    folder = opts.get('booklet') or os.path.join(HERE, 'booklet')
    for lang in ONE:
        p = os.path.join(folder, f'manual-{lang}-a6.pdf')
        if os.path.exists(p):
            write(out, f'booklet/ANet-Card-booklet-{lang}.pdf', open(p, 'rb').read())
            booklet[lang] = dict(file=f'booklet/ANet-Card-booklet-{lang}.pdf', mb=round(os.path.getsize(p) / 1e6, 1))

    # styles, scripts, fonts, pictures, maker
    css = '\n'.join(read(HERE, 'styles', n) for n in sorted(os.listdir(os.path.join(HERE, 'styles'))) if n.endswith('.css'))
    js = {n: read(HERE, 'scripts', n) for n in sorted(os.listdir(os.path.join(HERE, 'scripts'))) if n.endswith('.js')}
    fm, pm, table, known, used = media_json(manifest, calendar, copies, srts)
    data = {'media.json': compact(dict(release=release, films=fm, posters=pm, info=known, used=used, lines={k: dict(zh=v['zh'], en=v['en'], use=v['use'], span=v.get('span')) for k, v in lines.items() if k != '_'}, series=[dict(id=s['id'], title=s['title'], row=int(bool(s.get('row'))), cols=s.get('cols')) for s in series]))}
    docs = {}
    for lang in ONE:
        ids = dict(copy={c['id'] for c in copies}, films=[f['id'] for f in fm], posters=[p['id'] for p in pm], lang=lang)
        docs[lang] = marktext.plan(read(LAUNCH, 'plan', f'plan.{lang}.md'), ids, TREE)
        data[f'plan-{lang}.html'] = docs[lang].html
        data[f'calendar-{lang}.json'] = compact(calendar_json(calendar, gated, copies, names, lang))
        data[f'copy-{lang}.json'] = compact(copy_json(copies, names, lang))
        data[f'channels-{lang}.json'] = compact(dict(channels=limits(channels, lang), kinds={k: v[lang == 'en'] for k, v in names['kind'].items()}, labels={k: dict(name=v['name'][lang == 'en'], text=dict(zh=v['zh'], en=v['en'])) for k, v in labels.items()}, extra={k: v[lang == 'en'] for k, v in names['channel'].items()}))
    pack, data['sounds.json'] = sound_pack(out)
    version = hashlib.sha256((css + ''.join(js.values()) + ''.join(data.values())).encode()).hexdigest()[:8]
    for n, s in data.items():
        write(out, 'data/' + n, s)
    write(out, 'assets/page.css', css)
    for n, s in js.items():
        write(out, 'assets/' + n, re.sub(r"(from |import\(|import )'(\./[\w-]+\.js)'", rf"\1'\2?v={version}'", s))
    write(out, 'assets/icon.svg', read(HERE, 'templates', 'icon.svg'))
    fonts = os.path.join(HERE, 'fonts')
    for n in sorted(os.listdir(fonts)):
        if n.endswith(('.woff2', '.txt')):
            write(out, 'assets/fonts/' + n, open(os.path.join(fonts, n), 'rb').read())
    shutil.copy(os.path.join(LAUNCH, 'studio', 'art', 'wordmark-light.svg'), os.path.join(out, 'assets', 'wordmark.svg'))
    for n in sorted(os.listdir(os.path.join(HERE, 'pictures'))):
        if n.endswith(('.avif', '.jpg', '.webp', '.svg')):
            write(out, 'pictures/' + n, open(os.path.join(HERE, 'pictures', n), 'rb').read())
    for base, dirs, files in os.walk(os.path.join(HERE, 'maker')):
        dirs[:] = [d for d in dirs if not d.startswith('__')]
        for n in files:
            if n.endswith(('.js', '.css', '.png', '.json', '.woff2', '.svg', '.txt')) and n != 'demo.js':
                write(out, os.path.relpath(os.path.join(base, n), HERE), open(os.path.join(base, n), 'rb').read())

    env = jinja2.Environment(loader=jinja2.FileSystemLoader([os.path.join(HERE, 'templates'), os.path.join(HERE, 'content')]), autoescape=True, trim_blocks=True, lstrip_blocks=True, undefined=jinja2.StrictUndefined)
    size = lambda b: f'{b / 1e9:.1f}'  # noqa: E731
    pages = {}
    for lang in ONE:
        k = lang == 'en'
        t = lambda key, **a: (T[key][lang].format(**a) if a else T[key][lang])  # noqa: E731,B023
        pick = lambda d: d[lang]  # noqa: E731,B023
        root = '' if lang == 'zh' else '../'
        cut = lambda c: names['cutname'][c][k] if c in names['cutname'] else T['js.sec'][lang].replace('{n}', c)  # noqa: E731,B023

        # the wall: one still per film, in its natural ratio, with all its lengths
        wall, there = [], {(f['film'], f['cut'], f['lang'], f['ratio']): f for f in films}
        for film in [x for x in dict.fromkeys(f['film'] for f in films)]:
            mine = [f for f in films if f['film'] == film and f['lang'] == lang and f['web'] and not f['paid']]
            if not mine:
                continue
            scene = lines[film]['use'] == 'scene'
            best = sorted(mine, key=lambda f: (f['ratio'] != ('9x16' if scene else '16x9'), f['ratio'] not in ('16x9', '9x16'), -f['seconds']))[0]
            cuts = [there.get((film, c, lang, best['ratio'])) or next(f for f in mine if f['cut'] == c) for c in dict.fromkeys(f['cut'] for f in mine)]
            span = lines[film].get('span')
            wall.append(dict(film=film, id=best['id'], ratio=best['ratio'], title=best['title'], line=pick(lines[film]), time=clock(whole(best['seconds'])), thumb=best.get('thumb') or best['cover'], use=lines[film]['use'], span=span,
                             srcset=f'{root}{best["thumb"]} {720 if best["ratio"] == "16x9" else 360}w, {root}{best["big"]} {1120 if best["ratio"] == "16x9" else 540}w' if best.get('big') else '',
                             sizes='(max-width: 639px) 46vw, (max-width: 999px) 30vw, 220px' if scene else '(max-width: 819px) 92vw, 720px',
                             alt=('剧照：' if lang == 'zh' else 'Still from ') + (f'《{best["title"]}》' if lang == 'zh' else best['title']), cuts=[dict(id=c['id'], label=cut(c['cut'])) for c in cuts]))

        # posters: the default view, 3:4 in the language of the page
        sheets = []
        for s in series:
            if s.get('places'):                                                                       # covers and banners: a table among the downloads
                continue
            mine = [p for p in pictures if p['page_series'] == s['id']]
            rows = [p for p in mine if p['lang'] == lang] or mine
            for p in mine:                                                                            # the name of the series is not repeated under every picture
                p['short'] = re.sub(r'^(人生卡片：|Life cards?: |使用说明书 \d/\d · |Instruction Booklet \d/\d · )', '', p['zh']['title'] if lang == 'zh' and p.get('zh') else p['title'])
                p['says'] = p['zh']['alt'] if lang == 'zh' and p.get('zh') else p['alt']
                p['short'] = p['short'][:1].upper() + p['short'][1:]
            if s.get('row'):
                rows = sorted(rows, key=lambda p: RATIOS.index(p['ratio']))
            else:
                have = [r for r in ('3x4', '4x5', '9x16', '1x1', '16x9') if any(p['ratio'] == r for p in rows)]
                rows = [p for p in rows if have and p['ratio'] == have[0]]
            if not rows:
                continue
            a = rows[0]
            cols = [columns(len(rows), a['ratio'], c, least) for c, least in zip(s.get('cols') or (5, 5), (4, 3))]
            zips = []
            for l in ONE:                                                                             # the archives of this series
                if any(p['lang'] == l for p in mine):
                    zips.append(dict(name=T['js.' + l][lang], files=[dict(name=kind, url=f'{release}/pictures-{s["archive"]}-{l}{end}.zip') for kind, end in (('JPG', ''), ('PNG', '-png'))]))
            sheets.append(dict(id=s['id'], title=pick(s['title']), text=pick(s['text']), see=s.get('see'), row=s.get('row'), cols=cols, r=round(a['web_w'] / a['web_h'], 4), rows=[dict(p, r=round(p['web_w'] / p['web_h'], 4)) for p in rows], zips=zips))

        pages8 = [p for p in pictures if p['series'] == 'manual' and p['lang'] == lang and p['ratio'] == '3x4']
        years = [dict(n=y['n'], year=y['year'], when=pick(y['when']), said=pick(y['said']), more=pick(y['more']), at=y['at'], time=clock(y['at']), pics=[dict(file=p['file'].replace('{lang}', lang), alt=pick(p['alt'])) for p in y['pics']]) for y in save['years']]
        steps = [dict(n=y['n'], name=pick(y['name']), said=pick(y['said']), more=pick(y['more']), pics=[dict(file=p['file'].replace('{lang}', lang), alt=pick(p['alt'])) for p in y['pics']]) for y in save['making']]
        chapters = [dict(at=c['at'], span=round(c['to'] - c['at'], 2), time=clock(c['at']), name=pick(c['short'])) for c in save['chapters']]
        wide = {f['cut']: f for f in films if f['film'] == 'save' and f['lang'] == lang and f['ratio'] == '16x9'}

        # calendar and copy: how many per channel, by region
        def groups(rows, key):
            n, order = collections.Counter(r[key] for r in rows), [c for c in channels if not c.startswith('_')]
            reg = dict(cn=('国内', 'China'), all=('通用', 'Everywhere'))
            reg['global'] = ('海外', 'Abroad')
            return [dict(name=reg[g][k], rows=[dict(id=c, name=channels[c]['name'][lang], n=n[c]) for c in order if n[c] and channels[c]['region'] == g]) for g in ('cn', 'global', 'all') if any(n[c] and channels[c]['region'] == g for c in order)]  # noqa: B023

        # rules and downloads
        paid, cell = [], lambda s: Markup(marktext.inline(s, dict(copy=set(), films=[], posters=[], lang=lang), TREE))  # noqa: E731,B023
        for row, v in asset_rows(table, lang):
            ok = lambda s: 'yes' if re.match(r'可以|只用|Yes|Only|只用只有|Adults', s) else 'no' if re.match(r'不|No', s) else ''  # noqa: E731
            paid.append(dict(ids=Markup(marktext.inline(row, dict(copy=set(), films=[f['id'] for f in fm], posters=[p['id'] for p in pm]), TREE)), what=cell(v[0]), cn=cell(v[3]), abroad=cell(v[4]), cn_ok=ok(v[3]), ab_ok=ok(v[4])))
        declare = load(HERE, 'content', 'platforms.json')
        checked = max(c.get('checked', '') for x, c in channels.items() if not x.startswith('_'))
        masters = []
        for film in dict.fromkeys(f['film'] for f in films):
            mine = [f for f in films if f['film'] == film and f['master']]
            rows = [dict(name=f'{cut(c)}，{T["js." + l][lang]}' if lang == 'zh' else f'{cut(c)}, {T["js." + l][lang]}', files=[dict(url=f['master'], ratio=f['ratio'].replace('x', ':'), mb=round(f['mb'])) for r in RATIOS for f in mine if (f['cut'], f['lang'], f['ratio']) == (c, l, r)])
                    for c in dict.fromkeys(f['cut'] for f in mine) for l in (ONE if lang == 'zh' else ONE[::-1]) if any(f['cut'] == c and f['lang'] == l for f in mine)]
            if rows:
                title = next((f['title'] for f in mine if f['lang'] == lang), mine[0]['title'])
                masters.append(dict(title=title, rows=rows, cuts=(' · '.join(cut(c) for c in dict.fromkeys(f['cut'] for f in mine)))))
        archives = []
        for a in dict.fromkeys(s['archive'] for s in series):
            mine = [p for p in pictures if p['series'] == a]
            title = next(pick(s['title']) for s in series if s['archive'] == a) if a != 'world' else ('远方、封面与横幅' if lang == 'zh' else 'Elsewhere, covers and banners')
            archives.append(dict(name=title, n=len(mine), **{l: [dict(name=kind, url=f'{release}/pictures-{a}-{l}{end}.zip') for kind, end in (('JPG', ''), ('PNG', '-png'))] if any(p['lang'] == l for p in mine) else [] for l in ONE}))
        srt = collections.OrderedDict()
        for (film, c, l, r), file in srts.items():
            title = next((f['title'] for f in films if f['film'] == film and f['lang'] == lang), film)
            m = re.search(r'-(16x9|9x16)\.srt$', file)
            srt.setdefault(film, dict(title=title, files={}))['files'][file] = ' '.join(filter(None, [T['js.' + l][lang], cut(c) if len({x[1] for x in srts if x[0] == film}) > 1 else '', m[1].replace('x', ':') if m else '']))
        srt = [dict(title=v['title'], files=[dict(file=f, name=n) for f, n in v['files'].items()]) for v in srt.values()]
        heads = lambda f: [dict(id=i, title=re.sub(r'<[^>]+>', '', h)) for i, h in re.findall(r'<section id="\w+-(\w+)"><h3>(.*?)</h3>', read(HERE, 'content', lang, f))]  # noqa: E731,B023

        count = dict(films=len({f['film'] for f in films}), posters=len(pictures), music=len(manifest['music']), sounds=len(pack['sounds']) if pack else 0, pages=len(pages8), plan=len(docs[lang].chapters), calendar=len(calendar), days=max(e['day'] for e in calendar) - min(e['day'] for e in calendar) + 1,
                     copy=len(copies), rules=len(heads('rules.html')), scenes=len([n for n in os.listdir(os.path.join(HERE, 'maker', 'scenes')) if n.endswith('.png')]), gb=size(sum(f['mb'] for f in films) * 1e6))
        much = {key: t('much.' + key, **count) for key in SIDES['a'] + SIDES['b']}
        ctx = dict(pack=sound_sheet(pack, lang), split_phrases=lambda s: re.findall(r'（[^（）]*）[，。；？]*|[^，。；？（]*[，。；？]+[”’）]*|[^，。；？（]+|.', s), lang=lang, root=root, site=SITE, card=CARD[lang], repo=REPO, tree=TREE, release=release, t=t, sides=SIDES, version=version, labels=labels, years=years, chapters=chapters, steps=steps, much=much, much_n=count,
                   langs=[('zh', T['js.zh'][lang]), ('en', T['js.en'][lang])], ratios=[(r, r.replace('x', ':')) for r in RATIOS], wall=wall, series=sheets, cards_film=next((f for f in wall if f['film'] == 'cards'), None),
                   leaves=[pages8[i:i + 2] for i in range(0, len(pages8), 2)], pages=pages8, page_names=[re.sub(r'^.*?·\s*', '', p['title']) for p in pages8], booklet_pdf=booklet.get(lang),
                   tune=tune(save['tune'], lang), tracks=[dict(file=x['file'], title=x['title'][lang], time=clock(round(x['seconds']))) for x in manifest['music']],
                   chapters_of_plan=docs[lang].chapters, day0='2027-01-18', span=[f(e['day'] for e in calendar) for f in (min, max)], channel_groups=groups(calendar, 'channel'), copy_groups=groups(copies, 'channel'), audiences=[dict(id=a, name=v[k]) for a, v in names['audience'].items()],
                   rule_heads=heads('rules.html'), download_heads=heads('downloads.html'), paid_rows=paid, checked=day(checked, lang), platform_rows=[dict(name=channels[c]['name'][lang], text=v[k]) for c, v in declare.items() if c != '_' and c in channels],
                   masters=dict(n=sum(1 for f in films if f['master']), gb=count['gb'], rows=masters), archives=archives, covers=cover_table(pictures, next(s for s in series if s.get('places')), lang), srt=srt, font_licences=[dict(file=n, name=n[4:-4]) for n in sorted(os.listdir(fonts)) if n.startswith('OFL')],
                   other_cuts=[dict(id=wide[c]['id'], label=cut(c)) for c in ('30', '15', '6') if c in wide], og=next((p for p in pictures if p['name'] == 'og' and p['lang'] == lang), None),
                   record=record(t, lang, wide.get('60'), pick(lines['save'])), touch=touch, preload=[f for f in (['inter.woff2'] if lang == 'en' else ['sans-sc-750.woff2', 'sans-sc-400.woff2', 'pixel.woff2']) if os.path.exists(os.path.join(fonts, f))],
                   js_text=Markup(compact({key[3:]: v[lang] for key, v in T.items() if key.startswith('js.')}).replace('</', '<\\/')))
        pages[lang] = env.get_template('page.html').render(ctx).lstrip()
        write(out, 'index.html' if lang == 'zh' else 'en/index.html', pages[lang])
    letters(pages, fonts)
    print(f'{len(films)} files of {len({f["film"] for f in films})} films, {len(pictures)} pictures, {len(calendar)} entries, {len(copies)} texts; index.html {len(pages["zh"].encode()) // 1000} KB, version {version}')
    for w in dict.fromkeys(NOTES):
        print('note:', w)


def asset_rows(table, lang):
    """The rows of chapter 15 as they stand in the plan: (first cell, cells)."""
    part = re.search(r'\n## 15\..*?(?=\n## 16\.)', read(LAUNCH, 'plan', f'plan.{lang}.md'), re.S)
    for row in re.findall(r'^\|(.+)\|\s*$', part[0] if part else '', re.M)[2:]:
        c = [x.strip() for x in row.split('|')]
        if len(c) == 7:
            yield c[0], c[1:]


def day(iso, lang):
    if not iso:
        return ''
    d = datetime.date.fromisoformat(iso)
    return f'{d.year} 年 {d.month} 月 {d.day} 日' if lang == 'zh' else f'{d.day} {d:%B %Y}'


def letters(pages, fonts):
    """Names the characters of the Chinese page that its fonts do not hold (fonts/make.py writes chars.json)."""
    f = os.path.join(fonts, 'chars.json')
    if not os.path.exists(f):
        note('fonts/chars.json is missing: run fonts/make.py')
        return
    have = set(json.loads(read(f))['zh'])
    text = re.sub(r'<!--sys-->(.*?)<!--/sys-->', lambda m: ''.join(re.findall(r'<h[34].*?</h[34]>', m[1], re.S)), pages['zh'], flags=re.S)   # the rest of it is set in the font of the system
    told = ''.join(re.findall(r'<a [^>]*data-s=[^>]* title="([^"]*)"', pages['zh']))                                                                 # what the display of the sounds says about them
    text = re.sub(r'<select.*?</select>|<[^>]+>', '', text, flags=re.S) + told
    text += ''.join(re.findall(r'<script type="application/json"[^>]*>(.*?)</script>', pages['zh'], re.S)) + read(HERE, 'maker', 'maker.js')
    miss = sorted({c for c in text if '\u2e80' <= c <= '\uffef'} - have)
    if miss:
        note(f'{len(miss)} characters are not in the fonts of the page; run fonts/make.py:', ''.join(miss)[:200])


if __name__ == '__main__':
    main()
