"""Check plan/calendar.json and plan/gated.json against the films, the posters, the copy library and the fact sheet.

    python3 plan/check.py [--d=YYYY-MM-DD] [--today=YYYY-MM-DD]      (D = 2027-01-18 and today = the system date by default)

Errors (exit 1):
  - missing fields, bad dates (date must equal D + day), unknown phases, fewer than 70 items
  - copy ids that do not follow <lang>-<channel>-<nn>, or that repeat (boosts, reposts and ad variants may reuse an id)
  - asset ids that are neither a film id (film and cut from studio/films/*.json, languages and ratios from
    studio/films/exports.json where the film is listed there) nor a poster of posters/*/posters.json, for items within
    the next 14 days (later items: listed as warnings)
  - notice tags: an English item that shows or describes the product without "fcc"; an English item with generated people
    without "ai-people"; a ready item whose copy text names a 3D rendering, Game Boy Advance or AI-generated content without
    the matching tag ("render", "gba", "ai"); a tag whose sentence is missing from the copy text (field "notices" of
    copy/copy.json; a bio has no room for one, the page behind its link carries them)
  - words the fact sheet forbids in titles and briefs; a price in a calendar item
  - internal business data in any file of plan/ (facts.md, last section: cost, margin, contribution, supplier, legal entity ...)
Listed, not errors: copy ids still to write, owner-written items, pictures planned but not rendered yet (with the date they
are needed), films not exported yet, assets that differ from the head of the copy file.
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

NEED = ['day', 'date', 'time', 'tz', 'channel', 'lang', 'copy', 'kind', 'title', 'assets', 'goal', 'kpi', 'who', 'paid', 'phase', 'brief', 'labels', 'hours']
PHASES = {'seed', 'launch', 'echo', 'monthly'}
BANNED = ['掌机', '游戏机', '游戏系统', '离线语音', '全部在本地', '加密保存', '记住你', '越来越懂你', '碰一碰', '续航一', '最佳', '最好', '第一款', '首款', '唯一', '顶级',
          'handheld', 'console', 'game device', 'offline ai', 'encrypted', 'remembers you', 'nfc tap', 'best ', 'first ever', 'only device', '实拍', '开箱', 'unboxing', 'hands-on']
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

# ---------------------------------------------------------------- copy library (copy.json and the heads of copy/<lang>/*.md)
lib = {}
cj = os.path.join(ROOT, 'copy', 'copy.json')
if os.path.exists(cj):
    lib = {c['id']: c for c in json.load(open(cj, encoding='utf-8'))}
for f in glob.glob(os.path.join(ROOT, 'copy', '*', '*.md')):
    t = open(f, encoding='utf-8').read()
    mm = re.match(r'---\n(.*?)\n---\n?(.*)', t, re.S)
    if not mm:
        continue
    head, body = mm.groups()
    i = re.search(r'^id:\s*(\S+)', head, re.M)
    if not i or i[1] in lib:
        continue
    a = re.search(r'^assets:\s*\[(.*?)\]', head, re.M)
    lib[i[1]] = {'id': i[1], 'body': body, 'assets': [x.strip() for x in a[1].split(',') if x.strip()] if a else []}
ALIAS = {'product-key-': 'prod-key-', 'product-cross-': 'prod-cross-', 'product-board-': 'prod-board-', 'product-inside-': 'prod-inside-',
         'product-colors-': 'prod-nine-', 'product-nine-': 'prod-nine-', 'product-back-': 'prod-back-', 'product-size-': 'prod-size-'}


def norm(a):
    for k, v in ALIAS.items():
        if a.startswith(k):
            return v + a[len(k):]
    return a


NO_DEVICE = ('cards-', 'life-door', 'life-first-', 'life-1995', 'life-2003', 'thumb-first', 'thumb-getthere', 'avatar')
UNPAID = json.load(open(os.path.join(HERE, 'unpaid.json'), encoding='utf-8'))
PEOPLE = ('save-', 'first-', 'slow-', 'night-', 'ad-', 'life-', 'world-', 'key-')

seen = {}
need_render = {}
for i, e in enumerate(cal):
    tag = f'{e.get("copy") or e.get("channel")} D{e.get("day", 0):+d}'
    for k in NEED:
        if k not in e:
            err.append(f'{tag}: field {k} missing')
    date = dt.date.fromisoformat(e['date'])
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
        if c in seen and e['kind'] not in ('boost', 'repost', 'ad') and seen[c]['kind'] not in ('boost', 'repost', 'ad'):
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
    # notices
    lab = set(e.get('labels', []))
    if e['lang'] == 'en':
        dev = any(not a.startswith(NO_DEVICE) for a in e['assets']) or (not e['assets'] and e['channel'] != 'reddit') or 'render' in lab
        if dev and 'fcc' not in lab and not (e['copy'] == 'en-reddit-03'):
            err.append(f'{tag}: English item shows or describes the product but has no fcc tag')
        if any(a.startswith(PEOPLE) for a in e['assets']) and 'ai-people' not in lab:
            err.append(f'{tag}: English item with generated people but no ai-people tag')
    body = (lib.get(c) or {}).get('body', '') if c else ''
    for rx, need in ((r'三维渲染|3D render', 'render'), (r'GBA|Game\s*Boy', 'gba'), (r'人工智能生成|AI 生成|AI-generated', 'ai')):
        if body and re.search(rx, body, re.I) and need not in lab:
            err.append(f'{tag}: copy text needs the "{need}" tag')
    has = (lib.get(c) or {}).get('notices') if c else None
    if has is not None and lib[c].get('kind') != 'bio':
        for l in sorted(lab - set(has)):
            err.append(f'{tag}: tag "{l}", but the copy text lacks its sentence')
    # words
    txt = (e.get('title', '') + ' ' + e['brief']['zh'] + ' ' + e['brief']['en']).lower()
    for b in BANNED:
        if b in txt and not re.search(r'(没有|不|无|never|no |not )[^。.;；]{0,30}' + re.escape(b), txt):
            err.append(f'{tag}: text contains "{b}"')
    if re.search(r'39\.90|\$\s?\d|美元|USD\s?\d', txt):
        err.append(f'{tag}: a price in a calendar item')
    # copy-head assets
    if c in lib and lib[c].get('assets') and e['kind'] not in ('ad', 'boost', 'repost'):
        a1, a2 = set(e['assets']), {norm(x) for x in lib[c]['assets']}
        if a1 != a2:
            info.append(('diff', f'{c}: calendar {sorted(a1 - a2)} / copy {sorted(a2 - a1)}'))

if len(cal) < 70:
    err.append(f'only {len(cal)} calendar items, at least 70 required')
for g in gated:
    if g.get('anchor') not in ('E', 'S', 'K', 'C'):
        err.append(f'gated {g.get("title")}: anchor {g.get("anchor")}')

for f in sorted(glob.glob(os.path.join(HERE, '*'))):
    if os.path.basename(f) == 'check.py' or not os.path.isfile(f):
        continue
    for n, line in enumerate(open(f, encoding='utf-8', errors='replace'), 1):
        m = INTERNAL.search(line)
        if m:
            err.append(f'{os.path.basename(f)}:{n}: internal business data ("{m[0]}"), not allowed in a public file (facts.md)')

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
for x in warn:
    print('WARN', x)
for x in err:
    print('ERROR', x)
print('errors:', len(err))
sys.exit(1 if err else 0)
