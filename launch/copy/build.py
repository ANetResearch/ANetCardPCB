"""Check the copy library and write copy.json for the campaign page.

    python3 build.py                 check copy/zh and copy/en, write copy/copy.json
    python3 build.py --lang zh       check one language only (copy.json still holds every item that passes the parser)
    python3 build.py --strict        asset ids missing from media/manifest.json are errors, not warnings
    python3 build.py --list          print one line per item: id, lengths, title
    python3 build.py --check         check only; copy.json is not written

Checks, per file copy/<lang>/<channel>-<nn>-<name>.md:
  * YAML head: required keys and types, id = <lang>-<channel>-<nn> and agrees with the file name and folder;
  * channel and kind exist in channels.json; region fits the language;
  * lengths: title, posted text (body plus tags where the platform shows them in the text), parts (`## name`),
    minimum length of articles; X counts weighted characters, keys ending in "words" count words;
  * ids unique; asset ids follow the patterns of SCHEMA.md (films <film>-<cut>-<lang>-<ratio>, posters
    <series>-<name>-<lang>-<ratio>, covers and headers <wx|xhs|thumb|og|github|avatar|header|banner>-<name>-<lang>-<ratio>) and, when media/manifest.json exists, are listed there; before the manifest exists,
    films are looked up in studio/films/<film>.json and exports.json, posters in posters/<series>/posters.json;
  * links: an English item that leads to the campaign page leads to its English half (/launch/en/), and no link to that
    page carries counting parameters, because the page counts nothing;
  * banned words: the terms facts.md forbids (parsed from its 不得/不可以/不使用 lines) plus the fixed lists below,
    absolute terms of the Advertising Law, prices (except on channels with "price_allowed"), scarcity, platform slang,
    exclamation marks, emoji;
  * notices: render notice and AI notice when the assets need them, in English items also the notice on generated people
    (NY GBL 396-b), the scene-card notice for the live ad films (their
    card was drawn by the video model), the Nintendo line when GBA or Game Boy is named, the Anthropic line when Claude
    is named, the FCC line in English items that invite a pledge or reservation; paid items name no third-party mark and
    use no film cut or poster that shows one (keys-21, prod-key, prod-cross).
    In reply libraries every answer is checked on its own;
  * the note speaks to the person who posts: file names of the sources belong into the field "source";
  * internal business wording (cost, margin, suppliers, sourcing difficulty, open commercial decisions) anywhere in a
    file, head and notes included (facts.md, 不写进公开文件的内容).
copy.json names for every item the notices found in the posted text (field "notices"); plan/check.py compares them with the
labels of the calendar. Errors stop the build (exit 1) and nothing is written. Warnings are printed; copy.json (a list of items, SCHEMA.md) keeps
the warnings of each item in its field "warnings". Files in copy/<lang>/ that are not <name>.md are reported.
"""
import argparse
import json
import os
import re
import sys
import unicodedata

import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
LAUNCH = os.path.dirname(HERE)
FACTS = os.path.join(LAUNCH, 'brief', 'facts.md')
MANIFEST = os.path.join(LAUNCH, 'media', 'manifest.json')
OUT = os.path.join(HERE, 'copy.json')
LANGS = ('zh', 'en')

HEAD = {'id': str, 'channel': str, 'kind': str, 'audience': str, 'title': str, 'assets': list, 'tags': list, 'cta': str,
        'link': str, 'paid': bool, 'note': str}
KINDS = {'note', 'post', 'thread', 'video', 'article', 'ad', 'reply', 'email', 'press', 'store', 'bio', 'faq'}

# assets (SCHEMA.md)
FILM_CUTS = {'save': {'60', '30', '15', '6'}, 'first': {'22'}, 'slow': {'25'}, 'night': {'22'}, 'keys': {'21', '21ad'},
             'inside': {'30'}, 'colors': {'12'}, 'pixel': {'21'}, 'cards': {'45'}}
AD_CUTS = {'15', '19', '20'}                                   # SCHEMA.md: "ads: 15, 19 or 20"
ADS = {'zh': {'ad-shengao', 'ad-manman', 'ad-guangbo', 'ad-cundang', 'ad-daole', 'ad-songshou', 'ad-diantou'},
       'en': {'ad-saveit', 'ad-nanpie', 'ad-getthere', 'ad-letgo', 'ad-permission'}}
MARKED_CUTS = {('keys', '21')}                                 # cuts whose captions name Nintendo marks (films/make_cg.py)
MARKED_POSTERS = {'prod-key', 'prod-cross'}              # posters that print GBA / Game Boy Advance (posters/product)
UNPAID = json.load(open(os.path.join(HERE, '..', 'plan', 'unpaid.json'), encoding='utf-8'))     # what may not be used in paid placements
RATIOS = ('16x9', '9x16', '1x1', '3x4', '4x5')
SERIES = ('key', 'life', 'cards', 'manual', 'prod', 'world')   # the posters of the folder product/ carry the short prefix prod-
FILM_RE = re.compile(r'(?!cards-(?:0\d|1[0-2])-)(?P<film>ad-[a-z]+|[a-z]+)-(?P<cut>\d+(?:ad)?)-(?P<lang>zh|en)-(?P<ratio>' + '|'.join(RATIOS) + r')')
POSTER_RE = re.compile(r'(?P<series>' + '|'.join(SERIES) + r')-(?P<name>[a-z0-9]+(?:-[a-z0-9]+)*)-(?P<lang>zh|en)-(?P<ratio>' + '|'.join(RATIOS) + r')')
COVER_RE = re.compile(r'(?P<series>wx|xhs|thumb|og|github|avatar|header|banner)(?:-(?P<name>[a-z0-9]+(?:-[a-z0-9]+)*))?-(?P<lang>zh|en)-(?P<ratio>' + '|'.join(RATIOS) + r'|\d+x\d+)')   # posters/world/covers.json
# which assets need which notice, unless media/manifest.json says so itself (fields "ai" and "render")
FILM_AI = {'save', 'first', 'slow', 'night', 'pixel', 'cards'}          # generated people or scenes, synthetic narration; ads too
POSTER_AI = {'key', 'life', 'cards', 'world'}                  # manual and prod are drawn and rendered (media/index.py)
POSTER_RENDER = {'key', 'life', 'manual', 'prod', 'world'}
POSTER_NO_PRODUCT = {'life-door'}                              # pictures known to show no product (door frames 1988 / 2026)
FILMS_DIR = os.path.join(LAUNCH, 'studio', 'films')            # edit lists: <film>.json with its cuts, exports.json
POSTERS_DIR = os.path.join(LAUNCH, 'posters')                  # posters/<series>/posters.json

NOTICE = {
    'zh': {'render': (r'三维渲染', r'开发阶段', r'以实物为准'), 'ai': (r'人工智能生成',),
           'adcard': (r'卡片由人工智能(画出|生成)',),
           'nintendo': (r'任天堂的商标', r'没有关联'), 'anthropic': (r'Anthropic\s*的商标',), 'fcc': ()},
    'en': {'render': (r'3D render', r'in development'), 'ai': (r'AI-generated',),
           'people': (r'AI-generated people|\bpeople\b[^.\n]{0,90}\bgenerated\b|\bgenerated\b[^.\n]{0,60}\bpeople\b',),
           'adcard': (r'\bcards?\b[^.]{0,80}\b(generated|drawn)\b',),
           'nintendo': (r'trademarks? of Nintendo', r'not affiliated'), 'anthropic': (r'trademark of Anthropic',),
           'fcc': (r'has not been authorized as required by the rules of the Federal Communications Commission',)},
}
PEOPLE = re.compile(r'ad-|(save|first|slow|night)-\d|(key|life|world)-|thumb-(save|first|slow|night|getthere|nanspie)-')      # assets with generated people, the same rule as in plan/make.py
SOURCE_NAME = re.compile(r'\b[\w/-]+\.(js|mjs|py|json|md|rst|html|css)\b')          # not in a note: the person who posts has no use for it
# notices as they are found in a posted text, under the names of the labels in plan/calendar.json
FOUND = {'ai': r'人工智能生成|AI 生成|AI-generated|generated (with|by) (an )?AI', 'render': r'三维渲染|3D render', 'gba': r'任天堂的商标|trademarks? of Nintendo',
         'fcc': r'has not been authorized as required by the rules of the Federal Communications Commission',
         'ai-people': r'AI-generated people|\bpeople\b[^.\n]{0,90}\bgenerated\b|\bgenerated\b[^.\n]{0,60}\bpeople\b',
         'ai-product': r'卡片[^。\n]{0,30}(由人工智能|为生成|模型画出)|\bcards?\b[^.\n]{0,80}\b(generated|drawn)\b'}
SOFT = set()                                                   # (lang, notice) pairs reported as warnings instead of errors
# facts.md, 不写进公开文件的内容: no cost, margin, supplier or sourcing judgements, open commercial decisions, anywhere in a file
INTERNAL = {'zh': re.compile(r'成本|毛利|单位贡献|盈亏|供应商|报价|采购难度|库存有限|替代件|认证费用|法律主体|价格是否维持'),
            'en': re.compile(r'\b(new[- ]old[- ]stock|stock (of [a-z ]+ )?is limited|limited stock|unit cost|below cost|gross margin|'
                             r'contribution margin|supplier quotes?|sourcing risk|certification fees?|legal entity)\b', re.I)}
NINTENDO = re.compile(r'GBA|Game\s*Boy|任天堂|Nintendo', re.I)
THIRD = re.compile(r'GBA|Game\s*Boy|任天堂|Nintendo|Claude|Anthropic|Bluetooth|蓝牙|Playdate|Braun', re.I)
CLAUDE = re.compile(r'Claude')
PLEDGE = re.compile(r'\b(pre-?orders?|reserv(e|ation)s?|pledges?|back (it|us|the project|ANet Card))\b', re.I)

# fixed lists; facts.md adds its own terms (see facts_terms)
BANNED = {
    'zh': [
        '掌机', '游戏机', '游戏系统', '游戏主机', '游戏设备', '任天堂授权', '任天堂官方', '官方授权', '授权款', '联名', '可以运行游戏', '兼容游戏',
        '碰一碰', '灵魂融合', '贴贴',
        '全部在本地', '离线语音', '数据不离开设备', '加密保存', '本地运行', '完全本地', '记住你', '越来越懂你', '懂你',
        '实拍', '开箱', '上手', '自动批准', '开源固件', '固件开源', '防走失', '陪护', '认知改善', '预防老年痴呆',
        '3C认证', 'CE认证', 'FCC认证', '已通过认证', 'CMIIT', '蓝牙', 'Bluetooth',
        '最佳', '最好', '最强', '最高级', '最先进', '最便宜', '国家级', '首款', '唯一', '顶级', '极致', '全网', '史上', '独家', '无敌', '100%',
        '限量', '限时', '预售', '首发价', '早鸟', '抢购', '秒杀', '售罄', '现货', '发货', '上市时间', '原价', '折扣', '优惠',
        '家人们', '宝子', '绝绝子', '姐妹们', '集美', 'yyds', '闭眼入', '冲鸭', '天花板', '神器', '黑科技', '颠覆', '革命性', '划时代',
        '温馨', '美好', '感动', '治愈',
    ],
    'en': [
        'handheld', 'console', 'game device', 'gaming device', 'game system', 'play games', 'runs games', 'Nintendo-licensed',
        'officially licensed', 'licensed by Nintendo', 'offline voice', 'fully local', 'never leaves', 'stays on your device',
        'encrypted', 'remembers you', 'gets to know you', 'unboxing', 'hands-on', 'real photo', 'auto-approve', 'automatically approve',
        'open-source firmware', 'open source firmware', 'best-in-class', "world's first", 'revolutionary', 'game-changing',
        'game changer', 'the best', 'limited edition', 'sold out', 'hurry', 'last chance', 'early bird', 'Bluetooth',
        'heartwarming', 'magical', 'unleash', 'supercharge', 'seamless',
    ],
}
ABSOLUTE = {'zh': [re.compile(r'第一(?![次颗个天年句步页条行张遍声件回位口份种段批代下趟首辆道笔封双部场台盘把只间站排层块届])'), re.compile(r'最(?![后近初先终早])')],
            'en': [re.compile(r'\b(best|first-ever|only one|number one|#1)\b', re.I)]}
PRICE = {'zh': re.compile(r'[¥￥$]\s*\d|\d+(?:\.\d+)?\s*(?:元|块钱|美元|美金|USD|RMB)'),
         'en': re.compile(r'(?:US\$|\$|USD|€|EUR|£|GBP)\s*\d|\d+(?:\.\d+)?\s*(?:USD|dollars|euros)\b', re.I)}
STYLE = {
    'zh': [(re.compile(r'不是[^。！？\n]{0,24}?而是'), '“不是……而是……”句式'), (re.compile(r'赋能|打造|助力|沉浸式|满满|氛围感|仪式感|宝藏|神仙|种草|安利|狠狠|谁懂|破防|陪伴|守护|温暖|珍贵|意义非凡'), '空泛或营销用语'),
           (re.compile(r'[~～]'), '波浪号'), (re.compile(r'？{2,}|。{2,}'), '重复标点')],
    'en': [(re.compile(r"\bnot (just|only) [^.]{0,40}\bbut\b", re.I), '"not just X but Y"'),
           (re.compile(r'\b(elevate|empower|delve|game-?changer|journey|unlock|cherish|treasured?|precious)\b', re.I), 'empty or advertising word')],
}
EXCLAIM = re.compile(r'[!！]')
EMOJI = re.compile('[\U0001F000-\U0001FAFF\u2600-\u27BF\u2B50\u2B55\u231A\u231B\u23E9-\u23F3\uFE0F\U0001F1E6-\U0001F1FF]')
URL = re.compile(r'https?://\S+')


def facts_terms():
    """Terms facts.md forbids: quoted terms in lines that say 不得 / 不使用 / 不可以, and the list after 不得称为 / 不可以说."""
    out = set()
    if not os.path.exists(FACTS):
        return out
    for line in open(FACTS, encoding='utf-8'):
        if not re.search(r'不得|不可以|不使用|不称为', line):
            continue
        for m in re.finditer(r'不得称为([^。|]+)', line):
            out.update(x.strip() for x in re.split(r'[、，,]', m[1]) if x.strip())
        for m in re.finditer(r'不可以说：([^\n]+)', line):
            for x in re.split(r'[、；;]', m[1]):
                x = x.strip(' 。“”')
                x = re.sub(r'等.*$', '', x)
                if 1 < len(x) <= 12:
                    out.add(x)
        if re.search(r'不得宣传|不使用|不得出现|不得提及', line):
            out.update(q for q in re.findall(r'“([^”]{2,14})”', line))
    # plain words in a forbidden list, and facts that may be said (“目前没有‘只存不传’的开关”)
    out = {t.strip('“”‘’ ') for t in out} - {'合作', '只存不传'}
    return {t for t in out if t and not re.search(r'[A-Za-z]{2,}\s[A-Za-z]', t)}


def width_x(text):
    """X's weighted length: URLs 23, code points outside the light ranges 2."""
    n = 0
    for u in URL.findall(text):
        n += 23
    text = URL.sub('', text)
    for ch in text:
        c = ord(ch)
        n += 1 if (c <= 4351 or 8192 <= c <= 8205 or 8208 <= c <= 8223 or 8242 <= c <= 8247) else 2
    return n


def length(text, how):
    text = unicodedata.normalize('NFC', text)
    if how == 'x-weighted':
        return width_x(text)
    if how == 'words':
        return len(text.split())
    return len(text)


def per_lang(v, lang):
    return v.get(lang, v.get('zh')) if isinstance(v, dict) else v


def parse(path):
    raw = open(path, encoding='utf-8').read().replace('\r\n', '\n')
    m = re.match(r'---\n(.*?)\n---\n?(.*)\Z', raw, re.S)
    if not m:
        raise ValueError('no YAML head between --- lines')
    head = yaml.safe_load(m[1]) or {}
    if not isinstance(head, dict):
        raise ValueError('YAML head is not a mapping')
    return head, m[2].strip('\n')


def sections(body):
    """Split at lines `## name`; returns [(name, text)], the text before the first header has the name ''."""
    out, name, buf = [], '', []
    for line in body.split('\n'):
        m = re.match(r'##\s+(.+?)\s*$', line)
        if m and not line.startswith('###'):
            out.append((name, '\n'.join(buf).strip()))
            name, buf = m[1], []
        else:
            buf.append(line)
    out.append((name, '\n'.join(buf).strip()))
    return [(n, t) for n, t in out if n or t]


def part_limit(parts, name):
    """Limit of the part key that matches a section name best (exact, then as first or last word; longest wins)."""
    best, size = None, -1
    for key, lim in parts.items():
        for alt in key.split('|'):
            if alt == '*' and size < 0:
                best, size = (key, lim), 0
            elif name == alt or name.startswith(alt + ' ') or name.endswith(' ' + alt):
                if len(alt) > size:
                    best, size = (key, lim), len(alt)
    return best


def has(text, pats):
    return all(re.search(p, text, re.I) for p in pats)


class Report:
    def __init__(self):
        self.err, self.warn = [], []

    def e(self, where, msg):
        self.err.append(f'{where}: {msg}')

    def w(self, where, msg):
        self.warn.append(f'{where}: {msg}')


def asset_flags(aid, manifest):
    """(ai, render, scene card drawn by a model) for one asset id."""
    if manifest is not None:
        for row in manifest.get('films', []) + manifest.get('posters', []):
            if row.get('id') == aid and ('ai' in row or 'render' in row):
                return bool(row.get('ai')), bool(row.get('render')), bool(row.get('model_card'))
    m = FILM_RE.fullmatch(aid)
    if m and (m['film'] in FILM_CUTS or m['film'].startswith('ad-')):
        ad = m['film'].startswith('ad-')
        return (m['film'] in FILM_AI or ad), True, ad
    m = POSTER_RE.fullmatch(aid)
    if m:
        return m['series'] in POSTER_AI, m['series'] in POSTER_RENDER and f"{m['series']}-{m['name']}" not in POSTER_NO_PRODUCT, False
    if COVER_RE.fullmatch(aid):                                  # posters/world/covers.js: the board is a rendering, the bicycle and the pixel road show no product
        return not re.search(r'-(inside|board)-', aid), not re.search(r'-(first|pixel|getthere|nanspie)-', aid), False
    return False, False, False


def planned():
    """What the studio plans before media/manifest.json exists: {film: {cut: {(lang, ratio)} or None}}, {poster id}, {prod alias}."""
    films, posters = {}, set()
    exports = {}
    p = os.path.join(FILMS_DIR, 'exports.json')
    if os.path.exists(p):
        for f, v in json.load(open(p, encoding='utf-8')).items():
            rows = v if isinstance(v, list) else [v]
            exports[f] = {(lg, r) for row in rows for lg in row.get('langs', []) for r in row.get('ratios', [])}
    if os.path.isdir(FILMS_DIR):
        for fn in os.listdir(FILMS_DIR):
            if fn.endswith('.json') and fn not in ('exports.json', 'dialogue.json'):
                try:
                    d = json.load(open(os.path.join(FILMS_DIR, fn), encoding='utf-8'))
                except ValueError:
                    continue
                if isinstance(d, dict) and isinstance(d.get('cuts'), dict):
                    films[fn[:-5]] = {c: exports.get(fn[:-5]) for c in d['cuts']}
    if os.path.isdir(POSTERS_DIR):
        for s in os.listdir(POSTERS_DIR):
            for name in ('posters.json', 'covers.json'):
                p = os.path.join(POSTERS_DIR, s, name)
                if not os.path.exists(p):
                    continue
                try:
                    d = json.load(open(p, encoding='utf-8'))
                except ValueError:
                    continue
                for it in (d.get('items', []) if isinstance(d, dict) else d):
                    for lg in it.get('langs', []):
                        for r in it.get('ratios', []):
                            posters.add(f"{it['id']}-{lg}-{r}")
    return films, posters


def check_asset(aid, lang, where, rep, manifest, strict, known, plan):
    m = FILM_RE.fullmatch(aid)
    if m and not (m['film'] in FILM_CUTS or m['film'].startswith('ad-')):
        m = None                                                 # a poster such as cards-06-zh-3x4 or life-1995-zh-1x1
    if m:
        f, cut = m['film'], m['cut']
        if f.startswith('ad-'):
            if f not in ADS['zh'] | ADS['en']:                   # every ad exists with Chinese and English subtitles
                rep.e(where, f'unknown ad film {f}')
            if cut not in AD_CUTS:
                rep.e(where, f'{aid}: ad cuts are {sorted(AD_CUTS)} (SCHEMA.md, films/make_ads.py)')
        elif cut not in FILM_CUTS[f]:
            rep.e(where, f'{aid}: cut {cut} is not one of {sorted(FILM_CUTS[f])}')
    elif not (POSTER_RE.fullmatch(aid) or COVER_RE.fullmatch(aid)):
        rep.e(where, f'asset id {aid!r} matches neither <film>-<cut>-<lang>-<ratio> nor <series>-<name>-<lang>-<ratio> nor a cover')
        return
    g = (m or POSTER_RE.fullmatch(aid) or COVER_RE.fullmatch(aid))['lang']
    if g != lang:
        rep.w(where, f'{aid}: asset language {g} in a {lang} item')
    if known is not None:
        if aid not in known:
            (rep.e if strict else rep.w)(where, f'{aid} is not (yet) in media/manifest.json')
        return
    films, posters = plan
    if m:
        cuts = films.get(m['film'])
        if cuts is None:
            rep.w(where, f'{aid}: no edit list studio/films/{m["film"]}.json yet')
        elif m['cut'] not in cuts:
            rep.w(where, f'{aid}: studio/films/{m["film"]}.json has no cut {m["cut"]} (cuts {sorted(cuts)})')
        elif cuts[m['cut']] is not None and (m['lang'], m['ratio']) not in cuts[m['cut']]:
            rep.w(where, f'{aid}: studio/films/exports.json plans no {m["lang"]} {m["ratio"]} for {m["film"]}')
    elif aid not in posters:
        pm = POSTER_RE.fullmatch(aid)
        rep.w(where, f'{aid}: no such poster in posters/{"product" if pm["series"] == "prod" else pm["series"]}/posters.json yet (to be made)')


def check_words(text, lang, where, rep, terms, headers_free, price_ok=False):
    probe = text
    if headers_free:                                             # questions of a reply library are the readers' words
        probe = '\n'.join(l for l in text.split('\n') if not l.startswith('## '))
    probe_l = probe.lower()
    for t in sorted(terms):
        if (t.lower() in probe_l) if lang == 'en' else (t in probe):
            rep.e(where, f'banned term “{t}”')
    for rx in ABSOLUTE[lang]:
        for m in rx.finditer(probe):
            s = probe[max(0, m.start() - 6):m.end() + 6].replace('\n', ' ')
            rep.e(where, f'absolute term “{m[0]}” in “{s}”')
    for m in ([] if price_ok else PRICE[lang].finditer(probe)):
        rep.e(where, f'price “{m[0]}”: prices stand only on the overseas crowdfunding page')
    if EXCLAIM.search(probe):
        rep.e(where, 'exclamation mark')
    if EMOJI.search(probe):
        rep.e(where, 'emoji or pictograph')
    for rx, what in STYLE[lang]:
        for m in rx.finditer(probe):
            rep.w(where, f'style: {what} “{m[0]}”')


def check_notices(text, need, lang, where, rep):
    for k in need:
        if not has(text, NOTICE[lang][k]):
            label = {'render': 'render notice (画面为三维渲染……)', 'ai': 'AI notice (含人工智能生成内容)',
                     'adcard': 'scene-card notice: the card in the live ad scenes was drawn by the video model '
                               '(情景中的卡片由人工智能画出……片尾的产品画面为三维渲染)',
                     'people': 'notice on generated people (Contains AI-generated people.)',
                     'nintendo': 'Nintendo trademark line', 'anthropic': 'Anthropic trademark line', 'fcc': 'FCC notice (47 CFR 2.803)'}[k]
            (rep.w if (lang, k) in SOFT else rep.e)(where, f'missing {label}')


def plain(text):
    """Text as read: without Markdown marks (headings, emphasis, bullets of lists) and without line breaks."""
    out = []
    for line in text.split('\n'):
        line = re.sub(r'^\s*(#{1,6}\s+|[-*>]\s+|\d+[.)]\s+)', '', line)
        out.append(re.sub(r'[*_`]', '', line).strip())
    return re.sub(r' {2,}', ' ', ''.join(out))


def build(langs, strict=False, listing=False):
    rep = Report()
    channels = json.load(open(os.path.join(HERE, 'channels.json'), encoding='utf-8'))
    channels = {k: v for k, v in channels.items() if not k.startswith('_')}
    manifest = json.load(open(MANIFEST, encoding='utf-8')) if os.path.exists(MANIFEST) else None
    known = None if manifest is None else {r['id'] for r in manifest.get('films', []) + manifest.get('posters', [])}
    terms = {'zh': set(BANNED['zh']) | facts_terms(), 'en': set(BANNED['en'])}
    plan = planned() if manifest is None else None
    items, seen = [], {}
    for lang in LANGS:
        folder = os.path.join(HERE, lang)
        if not os.path.isdir(folder):
            continue
        for fn in sorted(os.listdir(folder)):
            check = lang in langs
            r = rep if check else Report()
            if fn.upper().startswith('README') or fn.startswith('.') or os.path.isdir(os.path.join(folder, fn)):
                continue
            if not fn.endswith('.md'):
                r.w(f'{lang}/{fn}', 'not a .md file: not read, not in copy.json')
                continue
            where = f'{lang}/{fn}'
            w0 = len(r.warn)
            try:
                head, body = parse(os.path.join(folder, fn))
            except (ValueError, yaml.YAMLError) as ex:
                r.e(where, f'cannot read head: {ex}')
                continue
            for k, t in HEAD.items():
                v = head.get(k)
                if v is None and t in (str,) and k in ('title', 'note', 'cta', 'audience'):
                    head[k] = v = ''
                if v is None and t is list:
                    head[k] = v = []
                if not isinstance(v, t):
                    r.e(where, f'head “{k}” must be {t.__name__}, is {type(v).__name__}')
            extra = set(head) - set(HEAD) - {'series', 'order', 'seconds', 'lang', 'author', 'digest', 'day', 'source'}
            if extra:
                r.w(where, f'unknown head keys {sorted(extra)}')
            iid, ch = str(head.get('id', '')), str(head.get('channel', ''))
            fm = re.fullmatch(r'([a-z0-9]+)-(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md', fn)
            if not fm:
                r.e(where, 'file name must be <channel>-<nn>-<name>.md in lower case')
            elif iid != f'{lang}-{fm[1]}-{fm[2]}':
                r.e(where, f'id {iid!r} must be {lang}-{fm[1]}-{fm[2]} (from the file name)')
            if fm and ch != fm[1]:
                r.e(where, f'channel {ch!r} differs from the file name ({fm[1]})')
            if iid in seen:
                r.e(where, f'id {iid} also used by {seen[iid]}')
            seen[iid] = where
            c = channels.get(ch)
            if c is None:
                r.e(where, f'channel {ch!r} not in channels.json')
                continue
            if c['region'] != 'all' and (c['region'] == 'cn') != (lang == 'zh'):
                r.w(where, f'channel {ch} is a {c["region"]} channel')
            kind = head.get('kind')
            if kind not in KINDS:
                r.e(where, f'kind {kind!r} is not one of {sorted(KINDS)}')
            elif kind not in c.get('kinds', [kind]):
                r.w(where, f'kind {kind} is unusual for {ch} ({c.get("kinds")})')
            paid = head.get('paid') is True
            if c.get('paid_only') and not paid:
                r.e(where, f'{ch} items are paid: set paid: true')
            how = c.get('count', 'chars')
            title = str(head.get('title') or '')
            tmax = per_lang(c.get('title_max'), lang)
            if tmax == 0 and title:
                r.w(where, f'{ch} has no title field; the title is only for the library')
            elif tmax and length(title, 'chars') > tmax:
                r.e(where, f'title {length(title, "chars")} > {tmax} characters: {title}')
            elif tmax and not title:
                r.e(where, 'title is empty')
            tags = [str(t) for t in head.get('tags') or []]
            for t in tags:
                if t.startswith('#') or ' ' in t.strip():
                    r.e(where, f'tag {t!r}: without # and without spaces')
                if THIRD.search(t):
                    r.e(where, f'tag {t!r} names a third-party mark')
            tmx = c.get('tags_max')
            if tmx is not None and len(tags) > tmx:
                (r.w if tmx == 0 else r.e)(where, f'{len(tags)} tags > {tmx}')
            if c.get('tags_chars_max') and len(','.join(tags)) > c['tags_chars_max']:
                r.e(where, f'tags longer than {c["tags_chars_max"]} characters')
            posted = body
            if c.get('tags_in_body') and tags:
                posted = body + '\n\n' + ' '.join(c.get('tag_style', '#{tag}').format(tag=t) for t in tags)
            total = (title + '\n' + posted) if c.get('total_includes_title') else posted
            n = length(total, how)
            bmax, bmin = per_lang(c.get('body_max'), lang), per_lang(c.get('body_min'), lang)
            parts = c.get('parts') or {}
            secs = sections(body) if parts else []
            if not (c.get('thread_parts') and len(secs) > 1) and bmax and n > bmax:
                r.e(where, f'{n} > {bmax} ({how}) for the posted text')
            if bmin:
                main = body
                if c.get('body_min_part'):
                    alts = c['body_min_part'].split('|')
                    main = next((tx for nm, tx in sections(body) if nm in alts), body)
                n_min = length(plain(main), how)
                if n_min < bmin:
                    r.e(where, f'{n_min} < {bmin} ({how}, text without marks and line breaks{", part " + c["body_min_part"] if c.get("body_min_part") else ""}): too short for {ch}')
            plen = {}
            for name, text in secs:
                if not name:
                    continue
                pl = part_limit(parts, name)
                if pl is None:
                    r.w(where, f'part “{name}” has no limit in channels.json')
                    continue
                key, lim = pl
                lim = per_lang(lim, lang)
                k_how = 'words' if key.endswith('words') else how
                pn = length(text, k_how)
                plen[name] = pn
                if pn > lim:
                    r.e(where, f'part “{name}”: {pn} > {lim} ({k_how})')
            fold = c.get('fold_at')
            first = body.split('\n\n')[0]
            if fold and length(first, how) > fold:
                r.w(where, f'first paragraph {length(first, how)} characters: the feed shows only the first {fold}')
            # assets
            assets = [str(a) for a in head.get('assets') or []]
            for a in assets:
                check_asset(a, lang, where, r, manifest, strict, known, plan)
            need_ai = need_render = need_card = False
            for a in assets:
                ai, rd, mc = asset_flags(a, manifest)
                need_ai |= ai
                need_render |= rd
                need_card |= mc
                fm_, pm_ = FILM_RE.fullmatch(a), POSTER_RE.fullmatch(a)
                why = paid and next((w for k, w in {**UNPAID['all'], **UNPAID['cn' if lang == 'zh' else 'abroad']}.items() if a.startswith(k)), None)
                if why:
                    r.e(where, f'paid item uses {a}: {why} (plan/unpaid.json)')
                if paid and fm_ and (fm_['film'], fm_['cut']) in MARKED_CUTS:
                    r.e(where, f'paid item uses {a}: this cut shows third-party marks; use a paid cut without them ({fm_["film"]}-{fm_["cut"]}ad-…)')
                elif paid and pm_ and f"{pm_['series']}-{pm_['name']}" in MARKED_POSTERS:
                    r.e(where, f'paid item uses {a}: this poster prints third-party marks')
            ratio = c.get('ratio')
            if assets and ratio in RATIOS:
                m = FILM_RE.fullmatch(assets[0]) or POSTER_RE.fullmatch(assets[0])
                if m and m['ratio'] != ratio:
                    r.w(where, f'cover {assets[0]} is {m["ratio"]}, {ch} wants {ratio}')
            if not assets and ratio and kind in ('note', 'video'):
                r.w(where, 'no assets for a picture or film channel')
            link = str(head.get('link') or '')
            if link and not re.fullmatch(r'https://\S+', link):
                r.e(where, f'link {link!r} must be an https URL')
            for u in re.findall(r'https://anetresearch\.github\.io/ANetCardPCB/launch/[^\s)\]"”，。；]*', link + '\n' + body):
                if '?' in u:
                    r.e(where, f'{u}: the campaign page counts nothing, so its links carry no parameters')
                if lang == 'en' and '/launch/en/' not in u:
                    r.e(where, f'{u}: an English text leads to the English page, …/launch/en/')
            # words and notices
            internal = set(c.get('internal_parts') or [])
            shown = posted
            if internal:
                shown = '\n\n'.join(f'## {nm}\n{tx}' if nm else tx for nm, tx in sections(posted) if nm not in internal)
            public = '\n'.join([title, shown, str(head.get('cta') or '')])
            check_words(public, lang, where, r, terms[lang], kind in ('reply', 'faq'), price_ok=bool(c.get('price_allowed')))
            for m_ in INTERNAL[lang].finditer(open(os.path.join(folder, fn), encoding='utf-8').read()):
                r.e(where, f'internal business wording “{m_[0]}” (facts.md: not in public files; neutral example: 按键件的供应方案在样机阶段确认)')
            if paid and THIRD.search(public):
                r.e(where, f'paid item names a third-party mark: {THIRD.search(public)[0]}')
            need = []
            if need_render:
                need.append('render')
            if need_ai:
                need.append('ai')
            if need_card:
                need.append('adcard')
            if lang == 'en' and any(PEOPLE.match(a) for a in assets):
                need.append('people')
            if SOURCE_NAME.search(str(head.get('note') or '')):
                r.e(where, f'the note names a source file ({SOURCE_NAME.search(head["note"])[0]}): move that sentence into "source"')
            if kind in ('reply', 'faq') and secs:
                for name, text in secs:
                    w = f'{where} [{name or "intro"}]'
                    if NINTENDO.search(text) and not paid:
                        check_notices(text, ['nintendo'], lang, w, r)
                    if CLAUDE.search(text) and not paid:
                        check_notices(text, ['anthropic'], lang, w, r)
                check_notices(posted, need, lang, where, r)
            else:
                if NINTENDO.search(public) and not paid:
                    need.append('nintendo')
                if CLAUDE.search(public) and not paid:
                    need.append('anthropic')
                if lang == 'en' and (ch == 'crowdfunding' or PLEDGE.search(public)):
                    need.append('fcc')
                check_notices(posted, need, lang, where, r)
            if c.get('human_only') and 'human_only' not in str(head.get('note')) and '本人' not in str(head.get('note')) and 'owner' not in str(head.get('note')).lower():
                r.w(where, f'{ch} accepts no AI-written text: the note must tell the poster to write it in their own words')
            item = dict(id=iid, lang=lang, channel=ch, channel_name=c['name'].get(lang, c['name']['en']), kind=kind,
                        audience=head.get('audience', ''), title=title, assets=assets, tags=tags, cta=head.get('cta', ''),
                        link=link, paid=paid, note=head.get('note', ''), body=body, posted=posted, chars=n, count=how,
                        parts=plen, file=f'copy/{lang}/{fn}', notices=[k for k, rx in FOUND.items() if re.search(rx, posted, re.I)], warnings=[x.split(': ', 1)[1] for x in r.warn[w0:]])
            for k in ('series', 'order', 'seconds', 'author', 'digest', 'day', 'source'):
                if k in head:
                    item[k] = head[k]
            items.append(item)
            if listing and check:
                print(f'{iid:28} {n:5} {how:10} {title}')
    order = list(channels)
    items.sort(key=lambda x: (LANGS.index(x['lang']), order.index(x['channel']) if x['channel'] in order else 99, x['id']))
    return items, rep


def main():
    ap = argparse.ArgumentParser(description='Check the copy library and write copy.json (see the head of this file).')
    ap.add_argument('--lang', choices=LANGS, help='check one language only')
    ap.add_argument('--strict', action='store_true', help='asset ids missing from media/manifest.json are errors')
    ap.add_argument('--list', action='store_true', help='print one line per item')
    ap.add_argument('--check', action='store_true', help='check only; copy.json is not written')
    a = ap.parse_args()
    langs = (a.lang,) if a.lang else LANGS
    items, rep = build(langs, strict=a.strict, listing=a.list)
    for w in rep.warn:
        print('warning', w)
    for e in rep.err:
        print('ERROR  ', e)
    per = {}
    for x in items:
        per.setdefault((x['lang'], x['channel']), 0)
        per[(x['lang'], x['channel'])] += 1
    for lang in LANGS:
        row = [f'{ch} {n}' for (lg, ch), n in per.items() if lg == lang]
        if row:
            print(lang, sum(n for (lg, _), n in per.items() if lg == lang), 'items:', ', '.join(row))
    print(len(rep.err), 'errors,', len(rep.warn), 'warnings')
    if rep.err:
        sys.exit(1)
    if a.check:
        return
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    print('wrote', os.path.relpath(OUT, LAUNCH), len(items), 'items')


if __name__ == '__main__':
    main()
