"""Check plan/calendar.json, plan/gated.json and the other files of the plan against the films, the posters, the texts and the fact sheet.

    python3 plan/check.py [--d=YYYY-MM-DD] [--today=YYYY-MM-DD]      (D = 2027-01-18 and today = the system date by default)

The plan counts from four days: P, the photographs of units from production are done; D, the first showing of the film Save; O, orders open; L, the first
deliveries. Only D has a date here. calendar.json holds the rows counted from D, gated.json the rows counted from P, O and L. The texts are read from
copy/<lang>/*.md with copy/build.py, so that the result does not wait for copy.json; the rules on stage, prices and links are the ones of that script.

Errors (exit 1):
  - missing fields, bad dates (date must equal D + day), phases other than seed (before D), launch (D), echo (to D+30) and monthly, fewer than 70 items
  - gates: the field "gate" of a calendar row is D (it runs on its day) or P (it needs pictures from the day of photographs). Rows for Hacker News, Hackaday,
    Reddit, V2EX and creators and rows that name pictures in "needs" carry P. The anchor of a gated row is P, O or L, and such a row has no date
  - copy ids that do not follow <lang>-<channel>-<nn>, or that repeat (boosts, reposts and ad variants may reuse an id)
  - asset ids that are neither a film id (film and cut from studio/films/*.json, languages and ratios from
    studio/films/exports.json where the film is listed there) nor a poster of posters/*/posters.json, for items within
    the next 14 days (later items: listed as warnings)
  - labels other than ai, ai-people, ai-product, render, gba; an English item with generated people without "ai-people"; a ready item whose copy text names
    a 3D rendering, Game Boy Advance, AI-generated content or a scene film without the matching label ("render", "gba", "ai", "ai-product"); a label whose
    sentence is missing from the copy text (field "notices" of copy/build.py; a bio has no room for one, the page behind its link carries them)
  - in every row and in every file of plan/: words of the stages that are over (prototype, in development, 样机, 计划价 ...), the FCC sentence, certificates
    that are not confirmed, the gates of the editions before (G0 to G3, E, S, K, C), the old address of the product page, links with parameters
  - words the fact sheet forbids in titles and briefs; words that promise real photographs (实拍, 开箱, unboxing, hands-on) in rows that do not wait for P
  - prices: a row in English may name exactly “USD 39.90”, in its title and its English brief, and so may plan.en.md; Chinese text names none
  - the link of a row leads to the product page of its language, to the campaign page (life cards, downloads) or to GitHub
  - internal business data in any file of plan/ (facts.md, last section: cost, margin, contribution, supplier, legal entity ...)
Listed, not errors: copy ids still to write, owner-written items, pictures planned but not rendered yet (with the date they
are needed), films not exported yet, assets that differ from the head of the copy file. Warnings: texts that differ from copy.json, which make.py and the
page read; phrases that usually belong to the stages before (list HINT of copy/build.py); gated rows counted from D.
"""
import datetime as dt
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
D = dt.date(2027, 1, 18)
TODAY = dt.date.today()
for a in sys.argv[1:]:
    if a.startswith('--d='):
        D = dt.date.fromisoformat(a[4:])
    if a.startswith('--today='):
        TODAY = dt.date.fromisoformat(a[8:])
SOON = TODAY + dt.timedelta(days=14)
sys.path.insert(0, os.path.join(ROOT, 'copy'))
import build as texts  # noqa: E402    copy/build.py: the texts, and the rules on stage, prices and links

NEED = ['day', 'date', 'time', 'tz', 'channel', 'lang', 'copy', 'kind', 'title', 'assets', 'goal', 'kpi', 'who', 'paid', 'phase', 'gate', 'brief', 'labels', 'hours']
NEED_GATED = ['anchor', 'day', 'channel', 'lang', 'copy', 'kind', 'title', 'who', 'brief', 'condition', 'labels']
PHASES = ('seed', 'launch', 'echo', 'monthly')
GATES = ('D', 'P')                    # calendar.json: runs on its day / needs pictures from the day of photographs
ANCHORS = ('P', 'O', 'L')             # gated.json: counted from a day that has no date in this file
LABELS = ('ai', 'ai-people', 'ai-product', 'render', 'gba')
COMMUNITY = ('hackernews', 'hackaday', 'reddit', 'v2ex', 'creator')             # posts there need a photograph of the card itself, so they wait for P
BANNED = ['掌机', '游戏机', '游戏系统', '离线语音', '全部在本地', '加密保存', '记住你', '越来越懂你', '碰一碰', '续航一', '最佳', '最好', '第一款', '首款', '唯一', '顶级',
          'handheld', 'console', 'game device', 'offline ai', 'encrypted', 'remembers you', 'nfc tap', 'best ', 'first ever', 'only device']
PHOTOGRAPHED = ['实拍', '开箱', 'unboxing', 'hands-on']                          # only in rows that wait for P (facts.md, 尚未具备的条件)
OLD_GATE = re.compile(r'(?<![A-Za-z0-9])G[0-3](?![A-Za-z0-9])')
OLD_PATH = re.compile(r'(?<![\w./-])/card/(?:en/|fr/|es/)?(?![\w.-])')                 # the product page as a folder of the project site
PRICE = re.compile(rf'(?:US\$|\$|\bUSD)\s?{texts.AMOUNT}|{texts.AMOUNT}\s?(?:美元|美金|dollars\b)|(?<![\d.])39[.,]9\d?(?!\d)', re.I)      # of the product; what an advertisement may cost is written in yuan
# facts.md, "不写进公开文件的内容": no internal business data in any file of launch/
INTERNAL = re.compile(r'产品成本|物料成本|单位成本|可变成本|成本研究|成本价|低于成本|毛利|单位贡献|盈亏|供应商报价|采购难度|替代件|法律主体|认证费用|'
                      r'cost study|cost-price|below cost|variable cost|unit cost|\bmargins?\b|contribution per|per backer|supplier quote|legal entity|'
                      r'break[- ]even|unit economics|bill of materials|\bBOM\b', re.I)
SCHEMA_RATIOS = {'16x9', '9x16', '1x1', '3x4', '4x5'}
PLANNED_ADS = {'ad-songshou', 'ad-diantou', 'ad-letgo', 'ad-permission'}     # named in SCHEMA.md, no edit list yet

err, warn, info = [], [], []
cal = json.load(open(os.path.join(HERE, 'calendar.json'), encoding='utf-8'))
gated = json.load(open(os.path.join(HERE, 'gated.json'), encoding='utf-8'))

# ---------------------------------------------------------------- films
films = {}
for f in glob.glob(os.path.join(ROOT, 'studio', 'films', '*.json')):
    try:
        d = json.load(open(f, encoding='utf-8'))
    except Exception:
        continue
    if isinstance(d, dict) and 'cuts' in d and 'name' in d:
        films[d['name']] = set(d['cuts'])
exports = {}
ej = os.path.join(ROOT, 'studio', 'films', 'exports.json')
if os.path.exists(ej):
    for name, v in json.load(open(ej, encoding='utf-8')).items():
        groups = v if isinstance(v, list) else [v]
        combos = set()
        for g in groups:
            for c in g.get('cuts', films.get(name, [])) or films.get(name, []):
                for l in g.get('langs', []):
                    for r in g.get('ratios', []):
                        combos.add((c, l, r))
        exports[name] = combos
OUT = os.environ.get('LAUNCH_OUT', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'out'))        # the finished exports, if they are on this machine
rendered_films = {os.path.basename(p)[:-4] for p in glob.glob(os.path.join(OUT, '*.mp4')) if not p.endswith('.video.mp4')}


def film_status(a):
    """'ok', 'planned' (allowed by SCHEMA, edit list or export missing) or None (not a valid film id)."""
    m = re.fullmatch(r'(.+)-(\d+)-(zh|en)-(16x9|9x16|1x1|3x4|4x5)', a)
    if not m:
        return None
    name, cut, lang, ratio = m.groups()
    if name in films:
        if cut not in films[name]:
            return None
        if name in exports:
            return 'ok' if (cut, lang, ratio) in exports[name] else None
        return 'ok' if ratio in SCHEMA_RATIOS else None
    if name in PLANNED_ADS and cut == '19':
        return 'planned'
    return None


# ---------------------------------------------------------------- posters
planned = set()
for pj in glob.glob(os.path.join(ROOT, 'posters', '*', 'posters.json')) + glob.glob(os.path.join(ROOT, 'posters', '*', 'covers.json')):
    for it in json.load(open(pj, encoding='utf-8')).get('items', []):
        planned |= {f'{it["id"]}-{l}-{r}' for l in it.get('langs', []) for r in it.get('ratios', [])}
rendered = {os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(OUT, 'posters', '*', '*.jpg'))}
media = set()
mj = os.path.join(ROOT, 'media', 'manifest.json')
if os.path.exists(mj):
    m = json.load(open(mj, encoding='utf-8'))
    media |= {x['id'] for k in ('films', 'posters', 'music') for x in m.get(k, [])}

# ---------------------------------------------------------------- copy library: the files copy/<lang>/*.md as they are now
lib = {c['id']: c for c in texts.build(texts.LANGS)[0]}
cj = os.path.join(ROOT, 'copy', 'copy.json')
written = {c['id']: c for c in json.load(open(cj, encoding='utf-8'))} if os.path.exists(cj) else {}
stale = sorted(i for i in lib.keys() | written.keys() if any(written.get(i, {}).get(k) != lib.get(i, {}).get(k) for k in ('id', 'title', 'posted', 'assets', 'cta', 'link', 'note')))
if stale:                                                     # plan/make.py and the page read copy.json
    warn.append(f'copy.json holds an older wording of {len(stale)} texts ({", ".join(stale[:4])}{" ..." if len(stale) > 4 else ""}): run copy/build.py, then plan/make.py')
manifest = json.load(open(mj, encoding='utf-8')) if os.path.exists(mj) else None
ALIAS = {'product-key-': 'prod-key-', 'product-cross-': 'prod-cross-', 'product-board-': 'prod-board-', 'product-inside-': 'prod-inside-',
         'product-colors-': 'prod-nine-', 'product-nine-': 'prod-nine-', 'product-back-': 'prod-back-', 'product-size-': 'prod-size-'}


def norm(a):
    for k, v in ALIAS.items():
        if a.startswith(k):
            return v + a[len(k):]
    return a


UNPAID = json.load(open(os.path.join(HERE, 'unpaid.json'), encoding='utf-8'))
PEOPLE = ('save-', 'first-', 'slow-', 'night-', 'ad-', 'life-', 'world-', 'key-')


def strings(v):
    """Every string in a row or a file of the plan: [(path, text)]."""
    if isinstance(v, str):
        return [('', v)]
    rows = v.items() if isinstance(v, dict) else enumerate(v) if isinstance(v, list) else ()
    return [(f'{k}.{p}' if p else str(k), t) for k, x in rows for p, t in strings(x)]


def by_reason(found):
    """[(place, words, reason)] as lines: one per reason, with the words and where they stand."""
    out = {}
    for place, w, why in found:
        out.setdefault(why, {}).setdefault(w.lower(), [w]).append(str(place))
    return [', '.join(f'“{w[:60]}”' + (f' ({", ".join(at[:6])}{f" and {len(at) - 6} more" if len(at) > 6 else ""})' if any(at) else '')
                      for w, *at in ((v[0], *dict.fromkeys(v[1:])) for v in words.values())) + f': {why}' for why, words in out.items()]


def past(t):
    """[(words, reason)]: what a text of the plan still says of the stages, the addresses and the gates that are over."""
    return (texts.stage(t) + texts.links(t) + [(m[0], 'the gates of the plan are P (photographs done), D (first showing), O (orders open), L (first deliveries)') for m in OLD_GATE.finditer(t)]
            + [(m[0], 'the product page has its own address, card.agentnetwork.org.cn') for m in OLD_PATH.finditer(t)])


def row(tag, e, waits):
    """The rules for every row of the plan. waits: it is counted from P or later, or its gate is P, so photographs exist."""
    lang, say = e['lang'], strings({k: v for k, v in e.items() if k not in ('link', 'gate', 'anchor')})
    err.extend(f'{tag}: {x}' for x in by_reason([(k, w, why) for k, t in say for w, why in past(t)] + [('link', u, why) for u, why in texts.links(str(e.get('link') or ''), lang)]))
    warn.extend(f'{tag}: look again at {x}' for x in by_reason([(k, w, why) for k, t in say for w, why in texts.hints(t)]))
    title, brief = e['title'] or '', {k: (e['brief'] or {}).get(k) or '' for k in ('zh', 'en')}
    for k, t in (('title', title), ('brief.zh', brief['zh']), ('brief.en', brief['en'])):
        for m in PRICE.finditer(texts.PRICE_EN.sub('', texts.flat(t)) if lang == 'en' and k != 'brief.zh' else texts.flat(t)):
            err.append(f'{tag}: price “{m[0]}” ({k}): an English row may name exactly “USD 39.90” in its title and its English brief, Chinese text names none')
    txt = f'{title} {brief["zh"]} {brief["en"]}'.lower()
    for b in BANNED + ([] if waits else PHOTOGRAPHED):
        if b in txt and not re.search(r'(没有|不|无|never|no |not )[^。.;；]{0,30}' + re.escape(b), txt):
            err.append(f'{tag}: text contains "{b}"' + (', and the row does not wait for the photographs (gate P)' if b in PHOTOGRAPHED else ''))
    # labels, and their sentences in the text
    lab, c = set(e['labels']), e['copy']
    if lang == 'en' and any(a.startswith(PEOPLE) for a in e.get('assets', [])) and 'ai-people' not in lab:
        err.append(f'{tag}: English item with generated people but no ai-people tag')
    for x in sorted(lab - set(LABELS)):
        err.append(f'{tag}: label "{x}", but the labels are {", ".join(LABELS)}')
    body, has = (lib.get(c) or {}).get('body', ''), (lib.get(c) or {}).get('notices')
    for rx, need in ((r'三维渲染|3D render', 'render'), (r'GBA|Game\s*Boy', 'gba'), (r'人工智能生成|AI 生成|AI-generated|generated with AI', 'ai'),
                     (r'连同其中的产品由人工智能生成|including the product in them, were generated', 'ai-product')):
        if body and re.search(rx, body, re.I) and need not in lab:
            err.append(f'{tag}: copy text needs the "{need}" tag')
    if has is not None and lib[c].get('kind') != 'bio':
        for x in sorted((lab & set(LABELS)) - set(has)):
            if x == 'render' and 'ai-product' in lab and not any(texts.asset_flags(a, manifest)[1] for a in e.get('assets', [])):
                err.append(f'{tag}: tag "render", but the product stands only in scene films here: their one sentence (tag "ai-product") covers it, the tag goes')
            else:
                err.append(f'{tag}: tag "{x}", but the copy text lacks its sentence')


seen = {}
need_render = {}
old_gates = {}
for i, e in enumerate(cal):
    tag = f'{e.get("copy") or e.get("channel")} D{e.get("day", 0):+d}'
    gone = [k for k in NEED if k not in e]
    if gone:
        err.append(f'{tag}: field {", ".join(gone)} missing (the rest of the row is not checked)')
        continue
    try:
        date = dt.date.fromisoformat(e['date'])
    except (TypeError, ValueError):
        err.append(f'{tag}: date {e["date"]!r} is no date YYYY-MM-DD (the rest of the row is not checked)')
        continue
    if date != D + dt.timedelta(days=e['day']):
        err.append(f'{tag}: date {e["date"]} is not D{e["day"]:+d}')
    if e.get('phase') not in PHASES:
        err.append(f'{tag}: phase {e.get("phase")}')
    c = e.get('copy')
    if c is None:
        info.append(('owner', tag))
    else:
        if not re.fullmatch(rf'{e["lang"]}-[a-z0-9]+-\d\d', c):
            err.append(f'{tag}: copy id {c} does not match <lang>-<channel>-<nn>')
        if e['kind'] not in ('boost', 'repost', 'ad'):
            if c in seen:
                err.append(f'{tag}: copy id {c} used twice')
            seen[c] = e
        if c not in lib:
            info.append(('write', c))
        if (c in lib) != (e.get('copy_status') in ('ready', 'fill-in', 'rewrite')):
            err.append(f'{tag}: copy_status {e.get("copy_status")} but the library {"has" if c in lib else "lacks"} {c}; run make.py')
    for a in e.get('assets', []):
        why = e.get('paid') and next((w for k, w in {**UNPAID['all'], **UNPAID['cn' if e['lang'] == 'zh' else 'abroad']}.items() if a.startswith(k)), None)
        if why:
            err.append(f'{tag}: paid row uses {a}: {why} (unpaid.json)')
        fs = film_status(a)
        if fs == 'ok':
            if a not in rendered_films:
                need_render.setdefault(a, e['date'])
        elif fs == 'planned':
            warn.append(f'{tag}: film {a} is named in SCHEMA but not edited yet')
        elif a in planned or a in media:
            if a not in rendered and a not in media:
                need_render.setdefault(a, e['date'])
        else:
            (err if date <= SOON else warn).append(f'{tag} ({e["date"]}): asset {a} is not a known film or poster id')
    # gate, words, prices, links, labels
    if e['gate'] not in GATES:
        old_gates.setdefault(str(e['gate']), []).append(tag)
    elif e['gate'] == 'D' and (e['channel'] in COMMUNITY or e.get('needs')):
        err.append(f'{tag}: gate D, but ' + (f'the row needs photographs ({", ".join(e["needs"])})' if e.get('needs') else f'a post on {e["channel"]} needs a photograph of the card') + ': its gate is P')
    row(tag, e, e['gate'] == 'P')
    # copy-head assets
    if c in lib and lib[c].get('assets') and e['kind'] not in ('ad', 'boost', 'repost'):
        a1, a2 = set(e['assets']), {norm(x) for x in lib[c]['assets']}
        if a1 != a2:
            info.append(('diff', f'{c}: calendar {sorted(a1 - a2)} / copy {sorted(a2 - a1)}'))

if len(cal) < 70:
    err.append(f'only {len(cal)} calendar items, at least 70 required')
for g, tags in old_gates.items():
    err.append(f'gate "{g}" in {len(tags)} rows of calendar.json ({", ".join(tags[:3])}{" ..." if len(tags) > 3 else ""}): the gate of a row is D (runs on its day) or P (needs the photographs)')
for g in gated:
    tag = f'gated {g.get("anchor")}{g.get("day", 0):+d} {g.get("copy") or g.get("channel")} “{str(g.get("title")).replace(": ", ", ")}”'
    gone = [k for k in NEED_GATED if k not in g]
    if gone:
        err.append(f'{tag}: field {", ".join(gone)} missing (the rest of the row is not checked)')
        continue
    if g.get('anchor') == 'D':
        warn.append(f'{tag}: a row counted from D has a date and belongs into calendar.json')
    elif g.get('anchor') not in ANCHORS:
        err.append(f'{tag}: anchor {g.get("anchor")}, but the anchors are P (photographs done), O (orders open) and L (first deliveries)')
    if g.get('date'):
        err.append(f'{tag}: date {g["date"]}, but only D has a date: this row is counted from {g.get("anchor")}')
    if g.get('copy') and g['copy'] not in lib:
        info.append(('write', g['copy']))
    row(tag, g, True)

for f in sorted(glob.glob(os.path.join(HERE, '*'))):
    name = os.path.basename(f)
    if name == 'check.py' or not os.path.isfile(f):
        continue
    lines = list(enumerate(open(f, encoding='utf-8', errors='replace'), 1))
    for n, line in lines:
        m = INTERNAL.search(line)
        if m:
            err.append(f'{name}:{n}: internal business data ("{m[0]}"), not allowed in a public file (facts.md)')
    if name in ('calendar.json', 'gated.json'):               # read row by row above
        continue
    said = strings(json.load(open(f, encoding='utf-8'))) if name.endswith('.json') else [(f'line {n}', line) for n, line in lines]
    found = [(k, w, why) for k, t in said for w, why in past(t)]
    if name.endswith('.md'):                                  # the price of the product; budgets stand in these documents in both currencies
        found += [(k, m[0], 'Chinese text names no price' if 'zh' in name else 'the price is written exactly “USD 39.90”')
                  for k, t in said for m in re.finditer(r'(?<![\d.])39[.,]9\d?(?!\d)', t if 'zh' in name else texts.PRICE_EN.sub('', texts.flat(t)))]
    err.extend(f'{name}: {x}' for x in by_reason(found))
    if name.endswith('.md'):
        warn.extend(f'{name}: look again at {x}' for x in by_reason([(k, w, why) for k, t in said for w, why in texts.hints(t)]))

print(f'calendar: {len(cal)} items ({sum(e["lang"] == "zh" for e in cal)} zh, {sum(e["lang"] == "en" for e in cal)} en), gated: {len(gated)}; today {TODAY}, strict until {SOON}')
print(f'copy library: {len(lib)} items; films with edit lists: {len(films)}; posters planned: {len(planned)}, rendered: {len(rendered)}; films rendered: {len(rendered_films)}')
todo = sorted({x for k, x in info if k == 'write'})
print(f'copy ids to write ({len(todo)}):', ' '.join(todo))
print(f'owner-written items: {sum(k == "owner" for k, _ in info)}')
soon = sorted((d, a) for a, d in need_render.items())
print(f'pictures and films not rendered yet ({len(soon)}), first needed on:')
for d, a in soon:
    print(f'   {d}  {a}' + ('   <- within 14 days' if dt.date.fromisoformat(d) <= SOON else ''))
diffs = [x for k, x in info if k == 'diff']
if diffs:
    print(f'assets that differ from the copy head ({len(diffs)}):')
    for x in diffs:
        print('  ', x)


def grouped(lines):
    """The same message for several rows is one line: the message, then the rows."""
    out = {}
    for x in lines:
        tag, _, msg = x.partition(': ')
        out.setdefault(msg or tag, []).append(tag if msg else '')
    return [msg if not at[0] else f'{at[0]}: {msg}' if len(at) == 1 else f'{len(at)} rows: {msg}. Rows: {", ".join(at)}' for msg, at in out.items()]


for x in grouped(warn):
    print('WARN', x)
for x in grouped(err):
    print('ERROR', x)
print('errors:', len(err))
sys.exit(1 if err else 0)
